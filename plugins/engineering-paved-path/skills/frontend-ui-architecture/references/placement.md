# Placement: folders, promotion, thin pages

The examples use an orders app. Translate the paths to the project's layout.

## Component folder (P4)

```
OrdersTable/
  OrdersTable.tsx          # the component, one public export
  OrdersTable.test.tsx
  index.ts                 # export { OrdersTable } from "./OrdersTable";
  constants.ts             # STATUS_ORDER, LATE_AFTER_DAYS
  helpers.ts               # visibleOrders(), countByStatus(): pure, no React
  types.ts                 # optional: view-model types shared inside this folder
  use-table-shortcuts.ts   # optional: behaviour hook owned by this component
  _components/             # optional: children used only here
```

Create only the files that you need. A component with no constants has no `constants.ts`.

## Naming

Follow the project's convention. If there is none:

| Thing | Convention | Example |
|---|---|---|
| Component folder and file | PascalCase | `OrdersTable/OrdersTable.tsx` |
| Shared component folder | kebab-case | `components/status-badge/StatusBadge.tsx` |
| `lib` file | kebab-case, by topic | `lib/format-money.ts` |
| Behaviour hook | `use-<thing>.ts` | `use-table-shortcuts.ts` |
| Constant | UPPER_SNAKE | `LATE_AFTER_DAYS` |

## Promotion (P3)

```
used by one component           → inside that component
used by several in one route    → that route's _components/
used by two or more routes      → components/<name>/ (UI) or lib/<topic>.ts (functions, hooks)
used by frontend and backend    → the shared contract package
```

## Thin page (P1, N1)

```tsx
// app/orders/[id]/page.tsx: a Server Component
import { OrderView } from "./_components/OrderView";

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;        // synchronous in older Next.js versions
  return <OrderView orderId={id} />;
}
```

```
_components/OrderView/
  OrderView.tsx            # "use client": layout, loading, error, and empty states
  use-order-state.ts       # composes data hooks and URL state for this screen
  helpers.ts
  OrderView.test.tsx
```

The page shrinks to a few lines, orchestration gets a place where it can be tested, and `"use client"` begins at the view. If the app reads data in Server Components, the page may await that data and pass it to the view.
