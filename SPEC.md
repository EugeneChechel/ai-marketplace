# Spec: Marketplace Catalog Site — V1

Status: approved (2026-12-24)

## Objective

Build a static site on GitHub Pages where anyone can search the contents of this marketplace, see what each artifact does and what it can access, and copy the command that installs it.

**Users:** public Claude Code users who read English or Ukrainian.

**Why:** today the only way to discover an artifact is to read the README table or browse the repository. Neither shows individual skills, agents, or hooks.

**Address:** `https://eugenechechel.github.io/ai-marketplace/`

### User stories

1. I describe what I need in plain words, in English or Ukrainian, and see matching artifacts as cards.
2. I open an artifact and read its full content before I install anything.
3. I see which hooks, MCP servers, scripts, and tool permissions a plugin declares.
4. When nothing matches, I can request the missing skill in a prefilled GitHub issue.

### Assumptions

- The site has no backend, no accounts, no analytics, and no runtime calls to third parties.
- Every plugin lives in this repository under `plugins/`, as `CONTRIBUTING.md` requires.
- Artifact content is shown in its original English. Only the interface is translated.

## Requirements

### R1. Catalog generation

A build script reads `.claude-plugin/marketplace.json` and every plugin it lists, then writes the data the site uses. The repository is the only source of truth, and generated files are never committed.

| Artifact type | Default source inside the plugin |
|---|---|
| `plugin` | `.claude-plugin/plugin.json`, `README.md`, `CHANGELOG.md` |
| `skill` | `skills/*/SKILL.md` |
| `agent` | `agents/*.md` |
| `command` | `commands/*.md` |
| `hook` | `hooks/hooks.json` |
| `mcp` | `.mcp.json` |

- Component paths and inline definitions declared in `plugin.json` are also read.
- README and changelog text belongs to the plugin artifact and does not get its own card.
- Each hook event in a plugin is one `hook` artifact. Each MCP server is one `mcp` artifact.
- Artifact ids are stable: `<plugin>` for a plugin and `<plugin>/<type>/<name>` for everything else.
- The build fails with the file path and reason when:
  - a listed plugin is missing or its source is outside `./plugins/`;
  - a plugin, skill, agent, or command has no description;
  - a manifest or frontmatter block cannot be parsed;
  - two artifacts have the same id.
- A plugin directory that is not listed in `marketplace.json` produces a warning and is not published.

Output is split so that the first load stays small:

- `catalog.json`: metadata and search text for all artifacts.
- `content/<id>.json`: rendered content for one artifact, loaded when it is opened.

```ts
interface Artifact {
  id: string;
  type: "plugin" | "skill" | "agent" | "command" | "hook" | "mcp";
  name: string;
  plugin: string;
  version: string; // from plugin.json
  description: string; // generated from the event or server name for hook and mcp
  category?: string; // from the marketplace entry
  keywords: string[]; // from plugin.json
  sourcePath: string; // repository-relative
  searchText: string; // plain text of the content
}
```

### R2. Search

- Search runs in the browser and updates as the user types.
- Matching is by keyword. An artifact appears if it matches at least one meaningful word; artifacts that match more words rank higher, and a word in the name, keywords, or description counts twice.
- Field weight, highest first: name, keywords, description, full text.
- Words match by prefix. Words of five or more characters also tolerate a small typo.
- Filler words in both languages are ignored, including the "I need a skill for" pattern. If only filler words remain, the full list is shown.
- An empty query shows all artifacts, with plugins first and then alphabetically.

**Ukrainian queries.** Repository content is English, so each Ukrainian word is expanded through a dictionary, `site/data/synonyms.uk.json`:

- An entry maps a Ukrainian word stem to one or more English terms.
- The longest matching stem wins, so inflected forms of a word share one entry.
- Apostrophe variants (`'`, `’`, `ʼ`) are treated as the same character.
- The V1 dictionary covers at least 100 stems for common development tasks.
- Mixed-language queries work.

### R3. Cards and filters

- A card shows type, name, description, plugin, version, and the matched text highlighted. A long description is shortened, with a button that shows the rest. When the match is not visible, the card shows a short excerpt.
- Until artifact pages exist (R4), the name links to the source on GitHub.
- A copy button copies `/plugin install <plugin>@gene-ai-tools`. The marketplace name comes from `marketplace.json`.
- The page also shows the one-time `/plugin marketplace add EugeneChechel/ai-marketplace` command.
- Users can filter by type and category. Several values within one filter widen the results; the two filters combined narrow them.
- The result count is visible and announced to screen readers.
- Query, filters, and explicitly chosen language are stored in the URL, so a link reproduces the same view.

### R4. Artifact page

- Shows metadata, install command, full rendered content, and a link to the source file on GitHub.
- Skills and commands show how to invoke them, for example `/hello-world:hello`.
- A plugin page lists its artifacts and changelog. Any other page links to its plugin.
- Relative links and images in the content resolve to the repository.
- Pages use hash routes, such as `#/artifact/hello-world/skill/hello`, because GitHub Pages has no rewrite rules. Unknown ids show a "not found" view with a link to search.

### R5. Access disclosure

Each plugin page has a "What this plugin can access" block. Other artifact pages link to it, since installation is per plugin. It lists:

- hooks: event, matcher, and command or handler;
- MCP servers: launch command or remote URL, and names of environment variables, never their values;
- executable files bundled with the plugin;
- tools pre-approved through `allowed-tools`, by skill or command;
- agent tools, stating that an agent without a `tools` list inherits all available tools;
- shell commands that a skill or command runs when it loads;
- any other component declared in `plugin.json` that the generator does not recognize.

The block states that it lists what was detected in the files and is not a security audit. When nothing is found, it says "No declared access found". The site never calls a plugin "safe" or "verified".

### R6. Empty result

- When nothing matches, the page offers to clear filters if any are active, and to request a skill.
- The request button opens a GitHub issue form, `.github/ISSUE_TEMPLATE/skill-request.yml`, with the query prefilled.
- Nothing is sent until the user submits the issue on GitHub. The page says that the issue will be public.

### R7. Two languages

- The interface is available in English and Ukrainian, with a visible switch.
- Language is chosen in this order: URL, saved choice, browser language, English.
- Interface strings live in `en.json` and `uk.json`. A missing or extra key fails the build.
- Counts use correct plural forms through `Intl.PluralRules`.
- The page `lang` attribute follows the interface language, and artifact content is marked `lang="en"`.

`CONTRIBUTING.md` requires all file content to be in English. V1 adds a narrow exception for `site/src/i18n/uk.json`, `site/data/*.uk.json`, and `site/tests/fixtures/queries.uk.json`.

### R8. Quality

- **Accessibility:** WCAG 2.2 AA, full keyboard operation, light and dark themes from the system setting.
- **Responsive:** usable from 320 px wide.
- **Performance:** with 200 fixture artifacts, JavaScript is at most 60 KB gzipped, `catalog.json` is at most 300 KB gzipped, and a search takes under 50 ms at the 95th percentile in the benchmark on the CI runner.
- **Security:** Markdown is rendered and sanitized at build time. A Content Security Policy allows scripts only from the site itself. The query is never inserted as HTML.

### R9. Delivery

- Pull requests run the catalog build, type check, lint, tests, and site build. They never deploy.
- A push to `main` runs the same checks and then deploys with the official GitHub Pages actions.
- Only the deploy job gets `pages: write` and `id-token: write`.
- The footer shows the commit the site was built from.
- The existing `validate.yml` workflow is unchanged.

**Manual step for the repository owner:** in **Settings → Pages**, set the source to **GitHub Actions**.

## Tech Stack

- Vite and TypeScript in strict mode, with no UI framework
- MiniSearch for search
- A YAML parser, a Markdown renderer, and an HTML sanitizer, used only at build time
- Vitest for unit tests; Playwright with axe-core for browser tests
- ESLint and Prettier
- Node.js 24 LTS

Exact versions are chosen during implementation and pinned in `package-lock.json`.

## Commands

Run from `site/`:

```bash
npm ci                 # install dependencies
npm run catalog        # generate catalog data from the repository
npm run dev            # generate the catalog and start the dev server
npm run build          # generate the catalog and build into dist/
npm run preview        # serve the production build
npm run typecheck      # tsc --noEmit
npm run lint           # ESLint and Prettier checks
npm test               # Vitest
npm run test:e2e       # Playwright and axe-core
```

## Project Structure

```
site/
  scripts/             → catalog generator (Node.js)
  src/
    search/            → query normalization, synonyms, ranking
    views/             → search and artifact views
    i18n/              → en.json, uk.json, language selection
  data/                → synonyms.uk.json and stop-word lists
  tests/
    fixtures/          → sample marketplaces, valid and invalid
    unit/
    e2e/
.github/
  workflows/site.yml
  ISSUE_TEMPLATE/skill-request.yml
```

Changes outside these paths are limited to `.gitignore`, a site link in `README.md`, and the language exception in `CONTRIBUTING.md`.

## Code Style

Small pure functions, named exports, kebab-case file names, and no `any`. Only view modules touch the DOM.

```ts
export function expandToken(token: string, synonyms: SynonymEntry[]): string[] {
  const match = synonyms
    .filter(({ stem }) => token.startsWith(stem))
    .sort((a, b) => b.stem.length - a.stem.length)[0];

  return match ? [token, ...match.terms] : [token];
}
```

## Testing Strategy

| Level | Covers |
|---|---|
| Unit | Every artifact type, each build failure in R1, access detection, query normalization, synonyms, ranking, translation key parity |
| Search quality | At least 20 English and 20 Ukrainian queries with an expected artifact, run against fixtures |
| Browser | The four user stories, URL restore, language switch, keyboard use, axe-core in both languages and themes |

The real marketplace has one plugin, so search is tested against a fixture marketplace of at least 30 artifacts covering all types. Performance uses a generated set of 200. Line coverage for `scripts/` and `src/search/` is at least 90%.

## Boundaries

- **Always:** generate data from the repository; add both translations with each new string; treat artifact content as untrusted; run all checks before a commit.
- **Ask first:** add a runtime dependency; change plugin or marketplace file formats; edit `validate.yml`; make the site call an external service.
- **Never:** put secrets or API keys in the site; collect user data; run plugin code during the build; describe a plugin as safe; commit generated files.

## Success Criteria

- [ ] Every component of every listed plugin has a card, including `hello-world` and its `hello` skill.
- [ ] A new plugin merged to `main` appears on the site with no change under `site/`.
- [ ] For at least 90% of the search-quality queries in each language, the expected artifact is in the top three results.
- [ ] The copied commands install `hello-world` in a clean Claude Code setup.
- [ ] A fixture plugin that uses every access type in R5 has each one listed.
- [ ] An empty result opens the GitHub issue form with the query filled in.
- [ ] A shared URL restores the query, filters, and language.
- [ ] A fixture containing a script injection renders without running it.
- [ ] axe-core reports no WCAG A or AA violations, and the R8 performance budgets pass in CI.

## Out of Scope (Deferred)

- **Bundle builder** (several plugins to one `settings.json` fragment): needs more plugins to be useful.
- **"What's new" feed and RSS:** needs release history.
- **Catalog search skill for Claude Code:** depends on a stable `catalog.json`, which is internal in V1.
- **Comments through GitHub Discussions:** Discussions is disabled, and this adds a third-party script.
- **Semantic search in the browser:** the model download is too large for V1.
- **Prerendered artifact pages for search engines:** hash routes are enough for V1.
- **Translated artifact content:** needs a translation process for authors.

Not planned: an AI chat, because a static site cannot protect an API key, and custom ratings or install counts, because there is nowhere to store them.

## Open Questions

None block planning. Approving this spec also approves the Ukrainian-language file exception in R7.
