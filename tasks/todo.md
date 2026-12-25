# Tasks: Marketplace Catalog Site — V1

Plan: [plan.md](plan.md). Spec: [SPEC.md](../SPEC.md).

Commands run from `site/`. Every task also ends with `npm run typecheck`, `npm run lint`, `npm test`, and `npm run build` passing. Lock files, configuration created by the scaffold, and test files are not counted in the scope estimate.

## Phase 1: Thin path

### - [x] Task 1: Generate a catalog of plugins and skills

Scaffold `site/` and write the first version of the generator with the shared types.

- **Acceptance:**
  - [x] All commands in the spec exist and Node.js is pinned in `.nvmrc`.
  - [x] `npm run catalog` lists `hello-world` and `hello-world/skill/hello` with correct metadata.
  - [x] Every R1 build failure that applies to plugins and skills has a test and names the file.
- **Verify:** `npm run catalog && npm test`
- **Depends on:** none
- **Files:** `site/package.json`, `site/scripts/build-catalog.ts`, `site/scripts/parse-plugin.ts`, `site/src/catalog-types.ts`, `.gitignore`
- **Scope:** M

### - [x] Task 2: Show the catalog as cards

- **Acceptance:**
  - [x] The page shows a card for each artifact, in the default order from R2, with loading and error states.
  - [x] Buttons copy the install and marketplace commands and confirm the copy.
  - [x] All interface text comes from `en.json`.
- **Verify:** `npm run test:e2e`, plus a visual check in light and dark themes at 320 px
- **Depends on:** 1
- **Files:** `site/index.html`, `site/src/main.ts`, `site/src/views/search-view.ts`, `site/src/i18n/i18n.ts`, `site/src/styles.css`
- **Scope:** M

### - [ ] Task 3: Check pull requests and deploy from main

- **Acceptance:**
  - [ ] Pull requests run all checks and never deploy.
  - [ ] A push to `main` deploys, and only the deploy job has Pages permissions.
  - [x] The footer links to the commit the site was built from.
- **Verify:** workflow run on a pull request; browser tests pass at the `/ai-marketplace/` base path
- **Depends on:** 2
- **Files:** `.github/workflows/site.yml`, `site/vite.config.ts`, `site/src/views/footer.ts`
- **Scope:** S

### Checkpoint A

- [x] The production build shows the real `hello-world` artifacts.
- [x] `claude plugin validate . --strict` still passes.
- [ ] Human review of the look and layout.

## Phase 2: Full catalog

### - [ ] Task 4: Parse agents, commands, hooks, and MCP servers

Agents are done. Commands, hooks, MCP servers, and custom component paths remain.

- **Acceptance:**
  - [ ] All six types follow the id rules and source locations in R1.
  - [ ] Paths and inline definitions in `plugin.json` are read; unrecognized components are recorded.
  - [ ] The remaining R1 failures and the unlisted-plugin warning have tests.
- **Verify:** `npm test`, after comparing the parser with the official plugin reference
- **Depends on:** 1
- **Files:** `site/scripts/parse-plugin.ts`, `site/scripts/parse-components.ts`, `site/scripts/parse-config.ts`, `site/src/catalog-types.ts`
- **Scope:** M

### - [ ] Task 5: Create the fixture marketplace and expected queries

- **Acceptance:**
  - [ ] The valid fixture has at least 30 realistic artifacts, covers all types, and builds without errors.
  - [ ] One fixture plugin uses every access type in R5, and one contains a script injection.
  - [ ] There are at least 20 English and 20 Ukrainian queries, each with an expected artifact.
- **Verify:** `npm test`
- **Depends on:** 4
- **Files:** `site/tests/fixtures/marketplace/`, `site/tests/fixtures/queries.en.json`, `site/tests/fixtures/queries.uk.json`
- **Scope:** M (many small fixture files)

### Checkpoint B

- [ ] The generator passes on the real repository and the fixture.
- [ ] Human review of the Ukrainian queries: are they what real users would type?

## Phase 3: Search

### - [x] Task 6: Search in English

- **Acceptance:**
  - [x] Results follow the R2 rules for matching, ranking, typos, filler words, and empty queries.
  - [x] Cards highlight matches safely and show an excerpt for full-text matches.
  - [x] At least 90% of the English queries return the expected artifact in the top three. Tested with 20 queries on the real catalog, until the fixture from Task 5 exists.
- **Verify:** `npm test && npm run test:e2e`
- **Depends on:** 2, 5
- **Files:** `site/src/search/search.ts`, `site/src/search/normalize.ts`, `site/src/search/highlight.ts`, `site/data/stop-words.en.json`, `site/src/views/search-view.ts`
- **Scope:** M

### - [ ] Task 7: Search in Ukrainian

- **Acceptance:**
  - [ ] The dictionary has at least 100 stems; longest-stem and apostrophe rules are tested.
  - [ ] At least 90% of the Ukrainian queries return the expected artifact in the top three.
  - [ ] Mixed-language queries work, and tests cover words that must not match.
- **Verify:** `npm test`
- **Depends on:** 6
- **Files:** `site/src/search/synonyms.ts`, `site/data/synonyms.uk.json`, `site/data/stop-words.uk.json`, `site/src/search/normalize.ts`
- **Scope:** M

### - [x] Task 8: Filter results and share them by URL

- **Acceptance:**
  - [x] Type and category filters combine as described in R3.
  - [x] Opening a copied URL restores the query and filters; Back and Forward work.
  - [x] The result count is visible and announced to screen readers.
- **Verify:** `npm run test:e2e`
- **Depends on:** 6
- **Files:** `site/src/router.ts`, `site/src/views/filters.ts`, `site/src/views/search-view.ts`, `site/src/search/search.ts`
- **Scope:** M

### Checkpoint C

- [ ] User story 1 works in both query languages against the fixture.
- [ ] Human review of search quality with their own queries.

## Phase 4: Artifact pages

### - [ ] Task 9: Open an artifact page

- **Acceptance:**
  - [ ] Pages show everything listed in R4, and unknown ids show the "not found" view.
  - [ ] Relative links and images resolve to the repository.
  - [ ] The injection fixture renders without running its script, and the Content Security Policy is active.
- **Verify:** `npm test && npm run test:e2e`
- **Depends on:** 5, 8
- **Files:** `site/scripts/render-content.ts`, `site/scripts/build-catalog.ts`, `site/src/views/artifact-view.ts`, `site/src/router.ts`, `site/index.html`
- **Scope:** M

### - [ ] Task 10: Show what a plugin can access

- **Acceptance:**
  - [ ] Every access type in the fixture plugin is detected and listed.
  - [ ] Environment variable values never appear in generated files.
  - [ ] The limits notice, the "No declared access found" state, and links from other artifact pages are present.
- **Verify:** `npm test && npm run test:e2e`, after comparing detection with the official plugin reference
- **Depends on:** 9
- **Files:** `site/scripts/detect-access.ts`, `site/scripts/build-catalog.ts`, `site/src/catalog-types.ts`, `site/src/views/access-view.ts`, `site/src/views/artifact-view.ts`
- **Scope:** M

### Checkpoint D

- [ ] User stories 2 and 3 work against the fixture and the real repository.
- [ ] Human review of the access block wording.

## Phase 5: Completion

### - [ ] Task 11: Request a missing skill

- **Acceptance:**
  - [ ] An empty result offers to clear active filters and to request a skill.
  - [ ] The button opens the issue form with the query prefilled and correctly encoded, including Ukrainian text.
  - [ ] The page says that the issue will be public.
- **Verify:** `npm run test:e2e` checks the URL; the form itself is checked on GitHub after the merge
- **Depends on:** 8
- **Files:** `.github/ISSUE_TEMPLATE/skill-request.yml`, `site/src/views/empty-view.ts`, `site/src/views/search-view.ts`
- **Scope:** S

### - [ ] Task 12: Add the Ukrainian interface

- **Acceptance:**
  - [ ] Language selection, the switch, and `lang` attributes follow R7.
  - [ ] Every string is translated, plural forms are correct, and a key mismatch fails the build.
  - [ ] The layout holds at 320 px with Ukrainian text.
- **Verify:** `npm test && npm run test:e2e`
- **Depends on:** 8, 9, 10, 11
- **Files:** `site/src/i18n/uk.json`, `site/src/i18n/i18n.ts`, `site/src/i18n/language-switch.ts`, `site/src/router.ts`
- **Scope:** M

### - [ ] Task 13: Enforce the quality budgets

- **Acceptance:**
  - [ ] CI fails when a size or search-time budget from R8 is exceeded, measured with 200 generated artifacts.
  - [ ] axe-core finds no WCAG A or AA violations in either language or theme, and every story works by keyboard.
  - [ ] Line coverage of at least 90% is enforced for `scripts/` and `src/search/`.
- **Verify:** `npm test && npm run test:e2e`; break one budget on purpose and confirm the failure
- **Depends on:** 7, 12
- **Files:** `site/scripts/check-budgets.ts`, `site/tests/e2e/accessibility.spec.ts`, `site/vitest.config.ts`, `.github/workflows/site.yml`
- **Scope:** M

### - [ ] Task 14: Document and prepare the launch

- **Acceptance:**
  - [ ] `README.md` links to the site.
  - [ ] `CONTRIBUTING.md` has the language exception and explains site checks for plugin authors.
  - [ ] Every success criterion in the spec is checked, with anything unverified listed.
- **Verify:** run the copied commands in a clean Claude Code configuration
- **Depends on:** 3, 13
- **Files:** `README.md`, `CONTRIBUTING.md`, `SPEC.md`
- **Scope:** S

### Checkpoint E: Launch

- [x] The owner has set the Pages source to **GitHub Actions**.
- [ ] After the merge, the live site works and the issue form opens with the query filled in.
