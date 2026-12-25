# Import boundaries and barrels

## Direction (I2, I3)

| From \ To | `app` | `components` | `lib` | design system |
|---|---|---|---|---|
| `app/<route>` | own subtree only | ✅ | ✅ | ✅ |
| `components` | ❌ | ✅ | ✅ | ✅ |
| `lib` | ❌ | ❌ | ✅ | ✅ |
| design system | ❌ | ❌ | ❌ | ✅ |

`lib` may use the design system only to set up providers. If it needs anything else to render, that code belongs in `components`.

## Paths (I1)

```ts
// ✅
import { StatusBadge } from "@/components/status-badge";
import { useOrder } from "@/lib/hooks/orders";
import { visibleOrders } from "./helpers";

// ❌
import { StatusBadge } from "../../../../components/status-badge";
```

## Barrels (I4)

- ✅ A component's `index.ts` re-exports that one component.
- ❌ An `export *` file that collects many modules. It hides where code comes from, invites import cycles, and can load every module that it re-exports.

## Example automated check

If the project already has an architecture check, use that one. Otherwise, propose this [dependency-cruiser](https://github.com/sverweij/dependency-cruiser) configuration to the user. Don't add the dependency without approval. Adjust the paths first.

```js
// .dependency-cruiser.cjs
/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    { name: 'fua-lib-direction', comment: 'FUA-I2', severity: 'error',
      from: { path: '^src/lib/' }, to: { path: '^src/(components|app)/' } },
    { name: 'fua-components-direction', comment: 'FUA-I2', severity: 'error',
      from: { path: '^src/components/' }, to: { path: '^src/app/' } },
    { name: 'fua-route-private', comment: 'FUA-I3', severity: 'error',
      from: { path: '^src/app/([^/\\[(]+)/' },
      to: { path: '^src/app/.+/_components/', pathNot: '^src/app/$1/' } },
    { name: 'no-circular', severity: 'error', from: {}, to: { circular: true } },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.json' },
  },
};
```

`fua-route-private` compares top-level routes, such as `orders` and `users`. Check these by hand: imports between nested routes of the same section, and imports from a top-level route group `(name)` or dynamic segment `[name]`, whose brackets have a special meaning in the pattern. Before you trust a green result, add one forbidden import and confirm that the check fails.
