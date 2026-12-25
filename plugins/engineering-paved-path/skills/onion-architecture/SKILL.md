---
name: onion-architecture
description: "Onion (ports and adapters, hexagonal) architecture rules for TypeScript backends: which layer code belongs to and which way imports may point. Covers domain helpers, ports, application services and transaction boundaries, routes, repositories, adapters, and the composition root, with citable rule IDs (OA-*). Use when adding, moving, splitting, or reviewing a backend module, route, service, repository, adapter, port, or job handler, when wiring an external SDK, or when asking where backend code should go. Applies to projects that use or are adopting layered architecture. Examples use Fastify and Drizzle. Not for framework API details (fastify-best-practices), ORM syntax (drizzle-orm-patterns), or frontend code (frontend-ui-architecture)."
---

# Onion Architecture

Which ring code lives in, and which way its imports point. Every rule has an ID and a severity so that a plan or review can cite it ("OA-R1, CRITICAL").

- **CRITICAL**: breaks the dependency rule. Fix before merging.
- **HIGH**: will spread coupling. Fix in the same change.
- **MEDIUM**: hurts consistency. Fix when you touch the file.

**The one rule:** source dependencies point **inward only**. An inner ring never names anything from an outer ring: no type, no import, no table, no SDK.

## Before you apply it

1. **Check that it fits.** These rules suit a backend with business logic and external systems. If the project deliberately uses another architecture, follow that one and do not report its choices as violations. Do not restructure a small script or a thin CRUD service unless asked.
2. **Map the names.** The paths below are a typical layout, not a requirement. Read `CLAUDE.md`, `README.md`, architecture decision records, and one complete existing module, then translate each ring to the project's own directories. The ring matters, not the file name.
3. **Project rules win.** If a documented project rule contradicts one here, follow the project and mention the difference.

**Out of scope:** Fastify APIs → `fastify-best-practices`. Drizzle syntax → `drizzle-orm-patterns`. Tables and indexes → `postgresql-table-design`. Schemas → `zod`. Web client → `frontend-ui-architecture`.

## The rings in a typical layout

```
 Infrastructure  modules/<m>/routes.ts, job handlers (driving)
                 modules/<m>/repository.ts, src/db, src/adapters/* (driven)
                 src/app.ts, src/container.ts = composition root
   Application   modules/<m>/service.ts: use cases, transaction boundaries,
                 application errors
     Ports       modules/<m>/ports.ts, or a shared ports file: interfaces for
                 stores, external systems, clock, unit of work
       Domain    modules/<m>/{helpers,constants,types}.ts, shared contracts
```

## Where does X go? (decision table)

| You are adding… | Ring | Put it in | Rule |
|---|---|---|---|
| A new module | all rings | a copy of the shape of the best existing module | — |
| An HTTP endpoint | Infrastructure (driving) | `modules/<m>/routes.ts`, which calls the service | F1 |
| A business scenario ("cancel order") | Application | a method in `modules/<m>/service.ts` | A1 |
| A rule, formula, or derivation (status, score, price) | Domain | a pure function in `modules/<m>/helpers.ts` | D1 |
| A threshold or default | Domain | `modules/<m>/constants.ts` | D1 |
| A database query or upsert | Infrastructure (driven) | `modules/<m>/repository.ts` | R1–R4 |
| Several writes that must succeed together | Application owns it, infrastructure executes it | a unit of work in the service, with repository methods that accept the transaction | A3, R3 |
| A fake store for a service unit test | Port | an interface in `modules/<m>/ports.ts` that the repository implements | P3, T1 |
| A new external system or SDK | Port + adapter | an interface in the inner ring, the implementation in `src/adapters/<x>/`, and a fake | P1–P3 |
| A background job | Infrastructure (driving) | a handler whose body is one use-case call | F5 |
| An API payload type | Domain contract | the project's shared contracts | D2 |
| Something two modules need | Shared kernel | a shared directory, or a facade exposed by the owning module | B1 |
| The choice of implementation for a port | Composition root | `src/container.ts` | C1 |

## Rules

### Dependency rule (L)
- **OA-L1 · CRITICAL.** Imports point inward: `routes / repository / adapters → service → ports → domain`. An outer ring may import any inner ring. The reverse is never allowed.
- **OA-L2 · CRITICAL.** Domain files import nothing from the web framework, the ORM, database drivers, SDKs, the database directory, adapters, the container, or the module's routes, service, or repository.
- **OA-L3 · CRITICAL.** A core package that is shared by several applications never imports an application. Its side effects go through injected ports.

### Domain (D)
- **OA-D1 · HIGH.** Domain logic is pure functions or value objects: same input, same output, no I/O. The current time, random IDs, and configuration arrive as parameters.
- **OA-D2 · CRITICAL.** Contracts depend on nothing except a schema library. Database row types never leave the infrastructure ring. Repositories map rows to domain types or DTOs.

### Application (A)
- **OA-A1 · HIGH.** One public service method is one use case. It loads through ports or repositories, calls domain functions, persists, and returns a DTO. It holds no SQL, no HTTP, and no SDK calls.
- **OA-A2 · HIGH.** Services receive their collaborators through the constructor, built in the composition root. They do not look them up in a container inside methods, and routes do not construct them.
- **OA-A3 · HIGH.** The use case owns the transaction boundary, through a unit-of-work port. Routes never open a transaction, a repository method never opens one for a multi-step workflow, and no network call runs inside one. See [references/drizzle.md](references/drizzle.md).
- **OA-A4 · MEDIUM.** Services throw application errors (not found, validation, external service). They don't set HTTP status codes or reply objects.

### Ports and adapters (P)
- **OA-P1 · CRITICAL.** Every external system (third-party API, language model, message broker, file storage, secrets) sits behind a port, and its SDK is imported only in its adapter. Pure in-process libraries are not external systems.
- **OA-P2 · HIGH.** The port is shaped by what the core needs, not by the SDK. An adapter returns domain types, validates foreign payloads, and maps SDK failures to application errors. Adapters never import routes, services, or repositories.
- **OA-P3 · HIGH.** A new port ships with a fake and a way to inject it, so that tests need no network.

### Web framework, the driving adapter (F)
- **OA-F1 · CRITICAL.** Routes are transport only: validate input, resolve the caller's identity, call one service method, choose a status code. No ORM, no database schema, no repository import, no business condition.
- **OA-F2 · HIGH.** One module is one encapsulated plugin or router. App-wide infrastructure (error handler, security headers, CORS, rate limit) lives at the root. Modules don't extend the application instance for one another.
- **OA-F3 · MEDIUM.** Hooks and middleware carry only cross-cutting concerns (authentication, rate limit, logging), never business rules.
- **OA-F4 · HIGH.** Errors reach the client only through one root error handler that maps application errors to a common response shape. Routes don't build their own error bodies.
- **OA-F5 · MEDIUM.** Job handlers and event streams are driving adapters too. They call a use case and never query tables directly.

### Database, the driven adapter (R)
- **OA-R1 · CRITICAL.** The ORM, the database driver, and the database schema are imported only by repositories, the database directory, database-backed adapters, and the composition root.
- **OA-R2 · HIGH.** A repository speaks the domain language (`findOpenOrders(customerId)`) and returns domain types or DTOs. The row mapper lives next to the repository, not in a domain helper.
- **OA-R3 · HIGH.** Repository methods that may be part of a larger write accept a transaction handle, so that a use case can run them together.
- **OA-R4 · MEDIUM.** Raw SQL, vendor-specific operators, and upserts stay inside repository methods with intention-revealing names.

### Module boundaries (B)
- **OA-B1 · HIGH.** A module never imports another module's internal files. Share through a shared directory, shared contracts, or a facade that the owning module exposes. Only the owner writes to its tables.

### Composition root (C)
- **OA-C1 · HIGH.** Only the composition root chooses concrete classes for ports. Everything else depends on interfaces.

### Tests (T)
- **OA-T1 · HIGH.** Test each ring at its own seam. Domain: plain unit tests, no doubles. Application: fakes for ports. Repositories and routes with SQL: integration tests on a real database. See [references/testing.md](references/testing.md).
- **OA-T2 · MEDIUM.** If the project has an automated architecture check, it is part of the suite. Fix a new violation instead of adding it to a baseline.

## Rationalizations (and why they don't hold)

| "It's fine because…" | Reality | Do instead |
|---|---|---|
| "It's just one query, a repository is overkill" | Handlers that start with one query grow, then get copied | One repository method now (F1, R1) |
| "It's only a type import, not a runtime dependency" | A row type still couples the core to the table shape | Map to a domain type in the repository (D2) |
| "The service already has the container" | That is a service locator, and the service can no longer be tested with fakes | Inject the port (A2, C1) |
| "Two writes, what could fail?" | A delete followed by a failed insert loses data | One unit of work per multi-write use case (A3) |
| "I'll wrap the whole use case, API call included, in the transaction" | It holds a pooled connection for the whole network round trip | Network first, then a short transaction (A3) |
| "I need this constant from the other module" | Cross-module imports join modules into one | Shared directory or facade (B1) |
| "It's a pure library, so it needs a port" | Ports are for things that a test must fake or that you may replace | Use it directly (P1) |

## Workflow

1. **Before adding a file:** find its row in the decision table, and check whether a helper, port, or repository method already exists.
2. **Before adding an import:** ask which ring each file is in. If the import points outward, define a port inward and implement it outward.
3. **Before finishing:** go through the checklist, then run the project's type check, tests, and architecture check if there is one.

When the existing code already breaks a rule, don't rewrite it as a side effect. Keep new code compliant and report the old violation separately.

## Review checklist

- [ ] No ORM, database schema, or repository import in routes (F1, R1)
- [ ] Routes only parse, call one service method, and set the status (F1)
- [ ] Domain files import no framework, ORM, SDK, database, or adapter (L2)
- [ ] No row type outside the infrastructure ring (D2)
- [ ] New external calls go through a port, an adapter, and a fake (P1–P3)
- [ ] Multi-write use cases run in one unit of work, with no network call inside (A3, R3)
- [ ] Services get collaborators through the constructor, wired in the composition root (A2, C1)
- [ ] Services throw application errors and never touch the reply (A4, F4)
- [ ] No import of another module's internals (B1)
- [ ] The architecture check, if present, passes with no new violations (T2)

## References

Read only the one that matches the task:

- [references/layers.md](references/layers.md): each ring with good and bad examples
- [references/fastify.md](references/fastify.md): thin routes, encapsulation, errors, jobs
- [references/drizzle.md](references/drizzle.md): repositories, row mapping, transactions
- [references/ports-adapters.md](references/ports-adapters.md): adding a port, adapter, and fake step by step
- [references/testing.md](references/testing.md): which test goes with which ring
- [references/enforcement.md](references/enforcement.md): an example dependency-cruiser configuration for these rules
