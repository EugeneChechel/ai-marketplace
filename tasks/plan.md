# Implementation Plan: Marketplace Catalog Site — V1

Source spec: [SPEC.md](../SPEC.md)

Tasks with acceptance criteria: [todo.md](todo.md)

## Overview

Build a catalog generator that turns the repository into static data, then a small browser app that searches it. The first phase delivers a thin working path from repository to deployed page. Later phases widen it: all artifact types, better search, artifact pages, access disclosure, and the second language.

## Architecture Decisions

- **One shared contract.** `site/src/catalog-types.ts` defines the generated data. The generator and the app both import it, so a mismatch fails the type check.
- **The generator takes a root directory.** The same code runs on the real repository and on fixture marketplaces.
- **Parse, then emit.** Parsing returns artifacts and problems. Only the command-line entry prints problems and sets the exit code, so every failure is unit-testable.
- **Content is rendered and sanitized at build time.** The browser ships no Markdown parser or sanitizer.
- **The search index is built in the browser** from `catalog.json`. This avoids shipping a second, larger file. Task 13 measures whether it meets the budget.
- **Search is a pure module.** It takes a query and filters and returns ranked results without touching the DOM.
- **The URL is the only view state.** Query, filters, route, and explicit language are read from and written to the hash.
- **Translation from the first screen.** UI strings go through the translation function starting in Task 2. Ukrainian text arrives in Task 12, so no screen needs rewriting.

## Dependency Graph

```
1 Scaffold + plugin/skill catalog
├── 2 Card list ── 3 CI and deploy
└── 4 Remaining artifact types ── 5 Fixture marketplace

2 + 5 ── 6 English search
         ├── 7 Ukrainian search
         └── 8 Filters and URL state
             ├── 9 Artifact pages ── 10 Access disclosure
             └── 11 Empty result and issue form

8 + 9 + 10 + 11 ── 12 Ukrainian interface
7 + 12 ── 13 Quality budgets
3 + 13 ── 14 Documentation and launch check
```

Execution order is the task order, 1 to 14. After Task 8, Tasks 7, 9, and 11 are independent of each other and can run in parallel.

## Phases

| Phase | Tasks | Result |
|---|---|---|
| 1. Thin path | 1–3 | The real catalog is listed on a page that CI can deploy |
| 2. Full catalog | 4–5 | All six artifact types are parsed; fixtures exist |
| 3. Search | 6–8 | Search in both languages with filters and shareable links |
| 4. Artifact pages | 9–10 | Full content and access disclosure |
| 5. Completion | 11–14 | Empty result, Ukrainian interface, budgets, docs |

## Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Plugin format differs from the spec's assumptions, such as inline hooks or custom paths | High | Check the official plugin reference at the start of Tasks 4 and 10; report unrecognized components instead of dropping them |
| The access block misses something and gives false confidence | High | One fixture covers every access type; the block states its limits; unknown components are always shown |
| The Ukrainian dictionary misses common wording | High | Write the 20 expected queries before the dictionary; use stems rather than full words |
| Short stems match unrelated words | Medium | Longest stem wins; tests include words that must not match |
| Untrusted Markdown runs a script | High | Sanitize at build time, add a Content Security Policy, and test with an injection fixture |
| Asset paths break under `/ai-marketplace/` | Medium | Browser tests run against the production build at that base path |
| Full-text data exceeds the size budget | Medium | Measure in Task 13; if it fails, cap `searchText` per artifact after agreeing on a spec change |

## Prerequisites

- **Node.js:** done. Version 24 LTS is pinned in `site/.nvmrc`; run `nvm use` in `site/`.
- **GitHub Pages:** done. The source is set to **GitHub Actions**.

## Open Questions

None.
