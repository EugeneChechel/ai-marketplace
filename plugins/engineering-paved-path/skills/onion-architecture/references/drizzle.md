# Drizzle as the driven adapter

The database is a tool that the core uses. The ORM lives only in the outer ring. The same split applies to Prisma, Kysely, or TypeORM.

## Who may import the ORM (OA-R1)

| Allowed | Not allowed |
|---|---|
| repositories | routes |
| `src/db/*` (schema, client, migrations, seed) | services, including row types |
| database-backed adapters, such as a job queue | `helpers.ts`, `constants.ts`, `types.ts` |
| the composition root | shared contracts and core packages |

## Repository shape (OA-R2)

```ts
import { and, eq } from 'drizzle-orm';
import type { Db } from '../../db/client.js';
import * as t from '../../db/schema.js';
import { executor } from '../../db/tx.js';
import type { TxHandle } from '../../unit-of-work.js';
import type { OrderStore } from './ports.js';
import type { Order } from './types.js';

function toOrder(row: typeof t.orders.$inferSelect): Order { … }   // the row type stops here

export class OrdersRepository implements OrderStore {
  constructor(private readonly db: Db) {}

  async findOrder(customerId: string, orderId: string): Promise<Order | undefined> {
    const [row] = await this.db.select().from(t.orders)
      .where(and(eq(t.orders.customerId, customerId), eq(t.orders.id, orderId)));
    return row ? toOrder(row) : undefined;
  }

  /** Part of a multi-write use case, so it accepts the transaction. */
  async markCancelled(orderId: string, at: Date, tx?: TxHandle): Promise<void> {
    await executor(this.db, tx).update(t.orders)
      .set({ status: 'cancelled', cancelledAt: at }).where(eq(t.orders.id, orderId));
  }
}
```

- Names describe intent, not SQL.
- In a multi-tenant system, the tenant or owner ID is always a parameter.
- Raw SQL, vendor operators, and upserts stay inside the method (OA-R4).

## Transactions (OA-A3, OA-R3)

| Piece | Ring |
|---|---|
| `UnitOfWork` interface and an opaque `TxHandle` type | port, with no ORM import |
| the ORM implementation and `executor(db, tx)`, which returns the open transaction or the pool | infrastructure |
| wiring | composition root |
| a fake that calls the function directly | tests |

```ts
// port
declare const txBrand: unique symbol;
export interface TxHandle { readonly [txBrand]: true }
export interface UnitOfWork { run<T>(work: (tx: TxHandle) => Promise<T>): Promise<T> }
```

- An error thrown inside `run` rolls everything back.
- Pass `tx` through **every** call in the unit, reads included. A read on the pool doesn't see the transaction's own writes.
- Make network calls before or after `run`, never inside, because the transaction holds a pooled connection.
- Map unique and foreign-key violations to application errors in the repository when the caller can act on them.
- Cover each new transaction with an integration test that fails midway and asserts that nothing was written.

Use the project's existing transaction mechanism if it has one. Don't add a second.

## Sources

- Drizzle, [Transactions](https://orm.drizzle.team/docs/transactions)
- Sentry, [Atomic repositories in Clean Architecture and TypeScript](https://blog.sentry.io/atomic-repositories-in-clean-architecture-and-typescript)
