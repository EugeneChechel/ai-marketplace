# The rings, with examples

The examples use an `orders` module. Translate the paths to the project's layout.

## 1. Domain (innermost)

Contracts and business rules in pure TypeScript, plus a schema library if the project uses one.

**Good** (pure, `now` is a parameter):

```ts
// modules/orders/helpers.ts
export function isCancellable(order: Order, now: Date): boolean {
  return order.status === 'paid' && now.getTime() - order.paidAt.getTime() < CANCEL_WINDOW_MS;
}
```

**Bad** (a domain helper that knows the table, OA-L2 and OA-D2):

```ts
// modules/orders/helpers.ts
import * as t from '../../db/schema.js';
export function toOrder(row: typeof t.orders.$inferSelect): Order { … }
```

Fix: move `toOrder` next to the repository. It is a persistence mapper.

## 2. Ports

Interfaces that the core *needs*, in the core's words rather than the tool's.

```ts
// modules/orders/ports.ts
export interface OrderStore {
  findOrder(customerId: string, orderId: string): Promise<Order | undefined>;
  markCancelled(orderId: string, at: Date, tx?: TxHandle): Promise<void>;
}
export interface PaymentGateway {
  refund(paymentId: string, amount: Money): Promise<RefundReceipt>;
}
```

A repository does not need an interface by default. Add one when a unit test needs a fake store or a second implementation exists.

## 3. Application

Use cases. They orchestrate ports and domain functions and own the transaction.

```ts
// modules/orders/service.ts
export class OrdersService {
  constructor(private readonly deps: {
    orders: OrderStore; refunds: RefundStore; payments: PaymentGateway; uow: UnitOfWork; now: () => Date;
  }) {}

  async cancel(customerId: string, orderId: string): Promise<OrderDto> {
    const { orders, refunds, payments, uow, now } = this.deps;
    const order = await orders.findOrder(customerId, orderId);
    if (!order) throw new NotFoundError('order');
    const at = now();
    if (!isCancellable(order, at)) throw new ValidationError('order cannot be cancelled');  // domain rule
    const receipt = await payments.refund(order.paymentId, order.total);                     // network first
    await uow.run(async (tx) => {                                                            // then a short transaction
      await orders.markCancelled(order.id, at, tx);
      await refunds.insert(order.id, receipt, tx);
    });
    return toOrderDto({ ...order, status: 'cancelled' });
  }
}
```

The example shows ring boundaries only. A real refund also needs an idempotency key and a way to recover when the transaction fails after the refund succeeds.

**Bad:** the same steps inside a route handler, or `import { eq } from 'drizzle-orm'` in the service.

## 4. Infrastructure (outermost)

| Kind | Files | Direction |
|---|---|---|
| Driving (calls the core) | routes, job handlers, event consumers | translates a request or message into a service call |
| Driven (called by the core) | repositories, `src/db`, `src/adapters` | implements a port or a repository |
| Composition root | `src/app.ts`, `src/container.ts` | the only place that knows every concrete class |

## Is it domain? A quick test

A file is domain if you can unit-test it by calling the function, with no doubles, no database, no keys, and no fake clock. Otherwise it belongs further out.

## Sources

- Jeffrey Palermo, [The Onion Architecture](https://jeffreypalermo.com/2008/07/the-onion-architecture-part-1/)
- Alistair Cockburn, [Hexagonal Architecture](https://alistair.cockburn.us/hexagonal-architecture/)
- Herberto Graça, [Explicit Architecture](https://herbertograca.com/2017/11/16/explicit-architecture-01-ddd-hexagonal-onion-clean-cqrs-how-i-put-it-all-together/)
