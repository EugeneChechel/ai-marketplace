# engineering-paved-path

Shared engineering skills for TypeScript projects. Each skill holds rules, examples, and common mistakes for one topic, and Claude loads it when the task matches.

Use the plugin on its own, or as a base for other plugins. [sdd-engineering](../sdd-engineering) and [architecture-review](../architecture-review) depend on it.

## Install

```
/plugin install engineering-paved-path@gene-ai-tools
```

It has no dependencies.

## Quick start

Work as usual. For example:

```
Add an endpoint that cancels an order and refunds the payment.
```

Claude picks the skills that fit, such as `fastify-best-practices` for the route and `security` for input handling.

## Skills

| Skill | Use it for |
|---|---|
| **Frontend** | |
| `react-best-practices` | components, hooks, state, performance |
| `next-best-practices` | Next.js App Router, checked against the installed version's documentation |
| `frontend-ui-architecture` | where frontend files go and how they import each other |
| **Backend** | |
| `fastify-best-practices` | routes, plugins, validation, error handling |
| `onion-architecture` | backend layers, import direction, transactions, ports and adapters |
| `drizzle-orm-patterns` | schemas, queries, relations, migrations |
| `postgresql-table-design` | data types, indexes, constraints |
| **Testing** | |
| `unit-testing` | deterministic, readable unit tests |
| `react-testing-library` | component and hook tests |
| **Any code** | |
| `security` | OWASP Top 10:2025, input handling, authentication, secrets |
| `typescript-expert` | advanced types, `tsconfig`, compiler performance |
| `zod` | validation schemas and type inference |
| `mermaid-diagram` | diagrams in Markdown |

## Choose a skill yourself

Use its full name:

```
/engineering-paved-path:onion-architecture Where should the refund logic go?
```

Claude can miss a skill when a request only hints at the topic. For work that depends on a skill, such as a security review, use its full name.

## Build on it

From another plugin's agent or skill, refer to it as `engineering-paved-path:<skill>`, and declare the dependency in `plugin.json`:

```json
"dependencies": [{ "name": "engineering-paved-path", "version": "^1.0.0" }]
```

## Adapting to your project

- **Your rules win.** The architecture skills tell Claude to read your project's documentation and existing modules first, and to map their example paths to your layout.
- **Rules have IDs.** `onion-architecture` uses `OA-*`, `frontend-ui-architecture` uses `FUA-*`, and `next-best-practices` uses `NX-*`, so plans and reviews can cite them.
- **Automated checks are optional.** The architecture skills include example dependency-cruiser configurations. Nothing is installed in your project without your approval.

The plugin contains no hooks, MCP servers, or executable scripts, and its skills don't pre-approve any tools.

## Credits

Several skills are adapted from open-source projects. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). For releases, see [CHANGELOG.md](CHANGELOG.md).
