# Testing per ring

Each ring can be tested at its own seam. Match the test to the ring (OA-T1).

| Ring | Test kind | Doubles |
|---|---|---|
| Domain | plain unit | none |
| Contracts | schema or shape | none |
| Adapters | unit | stubbed transport, no network |
| Application | service unit | in-memory store, fake unit of work, fakes for other ports |
| Repositories, SQL, transactions | integration | none: a real database, for example in a container |
| Routes | integration through the framework's injection | fakes for external systems, real database |
| Architecture | static check | none |

- A domain test that needs a double means that the code isn't domain. Move it outward, or pass the dependency as a parameter.
- Never call a real third-party service or language model.
- Keep tests that need a database separate, by name or directory, so that the unit suite runs without it. Follow the project's convention.
- Every new transaction gets an integration test that fails midway and asserts a rollback.

For the unit tests themselves, use `engineering-paved-path:unit-testing`.
