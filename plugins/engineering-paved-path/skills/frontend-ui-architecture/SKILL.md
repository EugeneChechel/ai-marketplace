---
name: frontend-ui-architecture
description: "Code organization rules for React and Next.js frontends: where files go and how they import each other. Covers route-private and shared components, component folders, constants, helpers, API types, the data layer (request module, query hooks, key factories, invalidation), state placement, import boundaries, barrels, styling tokens, and user-facing text, with citable rule IDs (FUA-*). Use when creating, moving, splitting, or reviewing frontend files, adding a page, component, hook, constant, or helper, or when asking where frontend code should go. Examples use the Next.js App Router and TanStack Query. Not for hook and render correctness (react-best-practices), Next.js APIs (next-best-practices), or tests (react-testing-library)."
---

# Frontend UI Architecture

Where frontend code lives and which way imports flow. Each rule has an ID and a severity so that a plan or review can cite it ("FUA-D3, HIGH").

- **CRITICAL**: breaks a module boundary or the data layer. Fix before merging.
- **HIGH**: will spread drift. Fix in the same change.
- **MEDIUM**: hurts consistency. Fix when you touch the file.

## Before you apply it

1. **Map the names.** The layout below is typical, not required. Read `CLAUDE.md`, `README.md`, architecture decision records, and one complete existing feature, then translate each role to the project's directories.
2. **Skip what doesn't apply.** Rules N1–N2 need the Next.js App Router. D2 and D3 assume a query cache such as TanStack Query. S1 needs design tokens, and S3 needs an i18n library. Don't introduce any of these just to satisfy a rule.
3. **Project rules win.** If a documented project rule contradicts one here, follow the project and mention the difference.

**Out of scope:** hook and render correctness → `react-best-practices`. Next.js APIs → `next-best-practices`. Tests → `react-testing-library`. Schemas → `zod`.

## A typical layout

```
src/
  app/                          routing only, plus code private to a route
    <route>/page.tsx            thin entry: params → <RouteView/>
    <route>/_components/<Name>/ components used by this route only
  components/<name>/            UI shared by two or more routes
  lib/api.ts                    the only module that sends requests
  lib/hooks/<domain>.ts         data hooks and the key factory, one file per API domain
  lib/<topic>.ts                shared utilities, domain helpers, config, providers
  ui/ or a package              design system: primitives and tokens
messages/<locale>/<ns>.json     user-facing text, if the project uses i18n
```

## Where does X go? (decision table)

| You are adding… | Put it in | Rule |
|---|---|---|
| A new screen | `app/<route>/page.tsx` + `app/<route>/_components/<Route>View/` | P1 |
| A component used by one route | `app/<route>/_components/<Name>/` | P2 |
| The same component, now needed by a second route | move it to `components/<name>/` | P3 |
| A constant for one component | `<Name>/constants.ts` | C1 |
| A pure domain function (sort, count, derive) | `<Name>/helpers.ts`, or `lib/<topic>.ts` once shared | C2 |
| A generic formatter or URL builder | `lib/<topic>.ts` | C3 |
| App-wide configuration | `lib/<topic>.ts` | C4 |
| A type for an API payload | nowhere new: import the shared or generated contract | C5 |
| A call to a new API endpoint | `lib/hooks/<domain>.ts` | D1–D3 |
| UI-only state | the lowest component that needs it | D5 |
| State that survives reload or can be shared | URL search params | D5 |
| A behaviour hook (keyboard, resize) | `<Name>/use-<thing>.ts`, or `lib/use-<thing>.ts` once shared | P6 |
| Text that the user sees | the message files | S3 |
| Styling | the project's styling system, with its tokens | S1 |

## Rules

### Placement (P)
- **FUA-P1 · HIGH.** A page file stays thin: it reads the route parameters and renders one view. It doesn't orchestrate queries, invalidate caches, or hold loading and error markup. That belongs in the view.
- **FUA-P2 · MEDIUM.** Code used by a single route lives under that route. A component's own children go in its nested `_components/`.
- **FUA-P3 · HIGH.** Promote code when a second consumer appears, not before. Components move to `components/`, functions to `lib/`.
- **FUA-P4 · MEDIUM.** A component folder holds the component, its test, and an `index.ts` with a named re-export, plus `constants.ts`, `helpers.ts`, `types.ts`, and `use-<thing>.ts` when needed.
- **FUA-P5 · MEDIUM.** Each file exports one public component. Small private parts may stay in the same file until they have their own state or tests.
- **FUA-P6 · MEDIUM.** The shared data hooks directory contains data hooks only. Behaviour hooks live next to the component that owns them.

### Constants, helpers, config, types (C)
- **FUA-C1 · MEDIUM.** Business thresholds, orderings, and key maps never appear as literals in JSX. Name them in `constants.ts`.
- **FUA-C2 · HIGH.** Domain rules are **pure functions**: no React imports, no hooks, unit-testable. Components and hooks call them and never re-implement them inline.
- **FUA-C3 · MEDIUM.** Shared utilities are named by topic. Never create a catch-all `utils.ts` or `helpers.ts` in `lib/`. Look for an existing helper first.
- **FUA-C4 · MEDIUM.** App-wide configuration has one home. Components don't read environment variables directly.
- **FUA-C5 · CRITICAL.** API types come from the shared or generated contract. Never redefine a contract locally. Props types stay in the component file.

### Data layer and business logic (D)
- **FUA-D1 · CRITICAL.** Only the request module sends requests. Components never call `fetch` or the API client directly.
- **FUA-D2 · HIGH.** Each API domain has one hooks file with its queries, its mutations, and a **query-key factory**. No inline key arrays.
- **FUA-D3 · HIGH.** Cache invalidation lives **inside mutation hooks**. Pages and components don't use the query client. If a component needs "refresh after X", expose a hook for it.
- **FUA-D4 · HIGH.** Layer the code: request module (transport, error normalization) → data hooks (cache, polling) → helpers (pure rules) → component (render, events).
- **FUA-D5 · MEDIUM.** Server data lives only in the query cache. Never copy it into component state or context. UI state stays in the lowest owner, shareable state goes in the URL, and context is for cross-cutting concerns such as theme.
- **FUA-D6 · CRITICAL.** Use one data approach per app and don't mix them: a separate backend over HTTP, or server-side data access in the framework. With a separate backend, the frontend holds no database client, private SDK, or secret. Rules that must be enforced run on the server.

### Next.js App Router (N)
- **FUA-N1 · MEDIUM.** Pages and layouts are Server Components by default. `"use client"` starts at the view or lower.
- **FUA-N2 · MEDIUM.** Use `_folder` for code that must not be routable, and `(group)` for layouts that must not change the URL.

### Imports and boundaries (I)
- **FUA-I1 · MEDIUM.** Import code outside the current component folder through the path alias. Use relative paths only inside the folder.
- **FUA-I2 · CRITICAL.** Dependencies point one way: design system ← `lib` ← `components` ← `app`. `lib` never imports from `components` or `app`, and `components` never imports from `app`.
- **FUA-I3 · HIGH.** Never import another route's private components. Promote them first (P3).
- **FUA-I4 · MEDIUM.** A component's `index.ts` is its public API. Don't add `export *` aggregators.
- **FUA-I5 · HIGH.** The design system contains no application features. Add a primitive to it deliberately, not as a side effect.

### Styling and text (S)
- **FUA-S1 · MEDIUM.** Use the project's styling system with its design tokens. No raw color values in components.
- **FUA-S2 · MEDIUM.** Use inline `style` only for values computed at runtime, unless inline styles are the project's convention. Don't introduce a second styling approach.
- **FUA-S3 · HIGH.** If the project uses i18n, all user-visible text goes through it, including errors, empty states, and accessible labels. Add each key for every supported locale.

## Workflow

1. **Before adding a file:** find its row in the decision table, and check whether something similar already exists.
2. **For a feature that spans backend and frontend:** build the contract first, then the backend, the data hooks, and the screen. Use `onion-architecture` for the backend.
3. **When moving code:** update every import. Don't leave a re-export in the old place.
4. **Before finishing:** go through the checklist, then run the project's type check, lint, tests, and architecture check if there is one.

When the existing code already breaks a rule, don't rewrite it as a side effect. Keep new code compliant and report the old violation separately.

## Review checklist

- [ ] The page is thin (P1)
- [ ] New code sits at the right level: route, shared components, or `lib` (P2, P3)
- [ ] No cross-route private imports, and imports point toward the design system (I2, I3)
- [ ] No requests outside the request module, and no inline query keys (D1, D2)
- [ ] No query client in components or pages (D3)
- [ ] Domain rules are pure functions, and constants are named (C1, C2)
- [ ] No locally redefined API types (C5)
- [ ] Styling uses tokens and one approach (S1, S2)
- [ ] All user-visible text goes through i18n, if the project uses it (S3)

## References

Read only the one that matches the task:

- [references/placement.md](references/placement.md): component folders, naming, promotion, thin pages
- [references/data-layer.md](references/data-layer.md): key factories, invalidation, logic and state placement
- [references/boundaries.md](references/boundaries.md): import direction, barrels, and an example automated check
