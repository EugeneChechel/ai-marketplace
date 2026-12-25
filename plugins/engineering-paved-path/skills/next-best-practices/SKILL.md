---
name: next-best-practices
description: "How to write and review Next.js App Router code against the documentation of the installed version. Use when adding or changing pages, layouts, Server or Client Components, Server Actions, route handlers, caching, metadata, or next.config, and when debugging hydration or build errors. Not for general React rules (react-best-practices) or file placement (frontend-ui-architecture)."
---

# Next.js Best Practices

Next.js changes its APIs and defaults between major versions, so remembered patterns are often wrong for the project at hand. Look the API up first, then apply the review rules below.

## 1. Find the documentation for the installed version

1. Read the installed version from `node_modules/next/package.json`. In a monorepo, look from the application's directory.
2. Open the matching documentation:

   | Installed version | Documentation |
   |---|---|
   | 16.2 or later | Bundled in `node_modules/next/dist/docs/`. If `llms.txt` exists there, search it by topic, then open the matching path. |
   | Earlier, with `.next-docs/` in the project | `.next-docs/` |
   | Earlier, without it | <https://nextjs.org/docs>. Select the project's major version, because the default pages describe the latest one. Without web access, rely on the installed type definitions and existing project code, and say so. |

3. Follow the project's `AGENTS.md` or `CLAUDE.md` if it has Next.js instructions.

Always look these up. They have changed between major versions:

- caching defaults, `use cache`, and revalidation;
- synchronous or asynchronous `params`, `searchParams`, `cookies()`, and `headers()`;
- the middleware or proxy file convention;
- `next/image` and `next.config` options.

Do not upgrade Next.js or run a codemod unless the task asks for it.

## 2. Rules

Each rule has a severity so that a review can cite it.

### Server and Client Components

- **NX-1 · HIGH.** Components are Server Components unless they need state, effects, event handlers, or browser APIs. Put `"use client"` on the smallest component that needs it, not on the page.
- **NX-2 · CRITICAL.** Secrets, database access, and private SDKs never reach a client module. Mark such modules with `import "server-only"`.
- **NX-3 · HIGH.** Props passed from a Server to a Client Component must be serializable. Functions are not, except Server Actions. Pass only the fields that the client needs, because every prop is visible in the browser.
- **NX-4 · HIGH.** A Client Component is never an `async` function.
- **NX-5 · MEDIUM.** To place server-rendered content inside a Client Component, pass it as `children` instead of importing it.

### Data

- **NX-6 · HIGH.** Read data in Server Components when the app owns the data source. Do not call the app's own route handler from a Server Component. Call the shared function instead.
- **NX-7 · HIGH.** Start independent requests together with `Promise.all`, or stream them with separate `<Suspense>` boundaries. Avoid sequential awaits.
- **NX-8 · CRITICAL.** Treat every Server Action and route handler as a public endpoint. Check authentication and authorization and validate input inside it, even if the page is already protected.
- **NX-9 · HIGH.** State the caching intent of each data read, and revalidate after each mutation. Never cache user-specific data in a shared cache.
- **NX-10 · MEDIUM.** Use Server Actions for mutations from the app's own UI, and route handlers for webhooks, external clients, and non-UI responses. If the project has a separate backend, follow its existing approach and do not mix the two.

### Routing and errors

- **NX-11 · HIGH.** `redirect()` and `notFound()` work by throwing. Call them outside `try`, or rethrow them from `catch`.
- **NX-12 · MEDIUM.** Give routes that load data a `loading` or `<Suspense>` state, an `error` boundary, and a `not-found` state where the entity can be missing.
- **NX-13 · MEDIUM.** A component that uses `useSearchParams` in a statically rendered route needs a `<Suspense>` boundary above it.

### Rendering and assets

- **NX-14 · HIGH.** The first client render must match the server HTML. Do not read time, randomness, locale, or browser storage during render. Invalid HTML nesting also causes hydration errors.
- **NX-15 · MEDIUM.** Use `next/link` for internal navigation, `next/image` for content images with known dimensions, and `next/font` for fonts.
- **NX-16 · MEDIUM.** Export metadata from server files. Pages with dynamic content generate their own title and description.

## 3. Before you finish

- [ ] Each version-dependent API was checked in the documentation for the installed version.
- [ ] The project's type check, lint, and tests pass.
- [ ] `next build` passes if the change affects routing, rendering mode, caching, or configuration.
- [ ] No secret or server-only module is reachable from a `"use client"` file.
