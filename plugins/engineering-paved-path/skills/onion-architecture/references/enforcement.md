# Enforcement with dependency-cruiser

[dependency-cruiser](https://github.com/sverweij/dependency-cruiser) can check the import rules automatically. If the project already has an architecture check, use that one. Otherwise, propose this configuration to the user. Don't add the dependency or a CI step without approval.

Replace the path patterns with the project's own layout.

```js
// .dependency-cruiser.cjs
const DOMAIN = '^src/modules/[^/]+/(helpers|constants|types|domain)(\\.ts$|/)';
const ROUTES = '^src/modules/[^/]+/routes\\.ts$';
const PERSISTENCE = '^src/(db/|modules/[^/]+/repository(\\.ts$|/))';
const ADAPTERS = '^src/adapters/';
const ROOT = '^src/(app|server|container)\\.ts$';
const FRAMEWORKS = 'node_modules/(fastify|@fastify|drizzle-orm|postgres)/';
const SDKS = 'node_modules/(openai|@anthropic-ai|@octokit|stripe)/';   // the project's SDKs

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    { name: 'oa-domain-pure', comment: 'OA-L2', severity: 'error',
      from: { path: DOMAIN },
      to: { path: [FRAMEWORKS, SDKS, '^src/(db|adapters)/', ROOT, '^src/modules/[^/]+/(routes|service|repository)'] } },
    { name: 'oa-orm-only-in-persistence', comment: 'OA-R1', severity: 'error',
      from: { path: '^src/', pathNot: [PERSISTENCE, ADAPTERS, ROOT] },
      to: { path: ['node_modules/(drizzle-orm|postgres)/', '^src/db/'] } },
    { name: 'oa-routes-thin', comment: 'OA-F1', severity: 'error',
      from: { path: ROUTES }, to: { path: '^src/modules/[^/]+/repository' } },
    { name: 'oa-sdk-only-in-adapters', comment: 'OA-P1', severity: 'error',
      from: { path: '^src/', pathNot: [ADAPTERS] }, to: { path: SDKS } },
    { name: 'oa-adapters-no-app', comment: 'OA-P2', severity: 'error',
      from: { path: ADAPTERS }, to: { path: '^src/modules/[^/]+/(routes|service|repository)' } },
    { name: 'oa-no-cross-module', comment: 'OA-B1', severity: 'error',
      from: { path: '^src/modules/([^/]+)/' },
      to: { path: '^src/modules/[^/]+/', pathNot: ['^src/modules/$1/', '^src/modules/_shared/'] } },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    exclude: { path: ['\\.test\\.ts$', '/test/'] },
    tsPreCompilationDeps: true,          // type-only imports count too
    tsConfig: { fileName: 'tsconfig.json' },
  },
};
```

Run it with `npx depcruise src --config .dependency-cruiser.cjs`. Before you trust a green result, add one forbidden import and confirm that the check fails. A wrong path pattern also passes.

## Adopting it in an existing project

Record the current violations once with `depcruise-baseline`, then run the check with `--ignore-known`. The baseline may only shrink. When a new violation appears, fix the import instead of regenerating the baseline (OA-T2).

## What it cannot see

Imports are only part of the rules. Review these by hand: business conditions in routes (F1), several use cases in one method (A1), transaction boundaries (A3), port shape (P2), hand-built error bodies (F4), and repository naming (R2).
