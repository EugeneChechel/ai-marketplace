# Spec: SDD Engineering plugins

Status: approved (2026-12-25)

## Objective

Publish the Spec Driven Development (SDD) workflow from [dev-digest](https://github.com/EugeneChechel/dev-digest) as four plugins that work in any repository. `sdd-engineering` is the plugin users install. The other three are reusable, work on their own, and are installed automatically as its dependencies.

**Source:** `.claude/agents/` and `.claude/skills/` in dev-digest, branch `feature/L08`.

## Plugins

| Plugin | Role | Contents | Depends on |
|---|---|---|---|
| `engineering-paved-path` | dependency | shared engineering skills | none |
| `research-tools` | dependency | agent `researcher` | none |
| `architecture-review` | dependency | agent `architecture-reviewer` | `engineering-paved-path` `^1.0.0` |
| `sdd-engineering` | main | agents `spec-creator`, `implementation-planner`, `implementer`, `plan-verifier`; skills `run-plan`, `workflow-retro`, `spec-writing` | the three above, each `^1.0.0` |

All four start at version `1.0.0`.

```
plugins/
  engineering-paved-path/
    .claude-plugin/plugin.json
    skills/<skill>/SKILL.md
    README.md  CHANGELOG.md  THIRD_PARTY_NOTICES.md
  research-tools/
    .claude-plugin/plugin.json
    agents/researcher.md
    hooks/hooks.json  scripts/agent-guard.py
    README.md  CHANGELOG.md
  architecture-review/
    .claude-plugin/plugin.json
    agents/architecture-reviewer.md
    hooks/hooks.json  scripts/agent-guard.py
    README.md  CHANGELOG.md
  sdd-engineering/
    .claude-plugin/plugin.json          # declares the three dependencies
    agents/{spec-creator,implementation-planner,implementer,plan-verifier}.md
    skills/{run-plan,workflow-retro,spec-writing}/
    hooks/hooks.json  scripts/agent-guard.py
    evals/
    README.md  CHANGELOG.md
```

## Where each skill goes

A skill used by more than one plugin, or useful without SDD, goes to `engineering-paved-path`. A skill that only makes sense inside the SDD process stays in `sdd-engineering`. No skill is copied into two plugins.

### `engineering-paved-path`

| Skill | Used by | Work needed |
|---|---|---|
| `react-best-practices` | planner, implementer | copy |
| `react-testing-library` | implementer | copy |
| `fastify-best-practices` | planner, implementer | copy |
| `zod`, `typescript-expert`, `drizzle-orm-patterns`, `postgresql-table-design` | planner, implementer | copy |
| `mermaid-diagram` | spec-creator | copy |
| `security` | spec-creator, planner, implementer | copy, then remove the assumption of an Express and MongoDB stack |
| `onion-architecture` | planner, implementer, architecture-reviewer | generalize: keep the `OA-*` rules, remove DevDigest modules, paths, and the `new-module.mjs` generator |
| `frontend-ui-architecture` | planner, implementer, architecture-reviewer | generalize: keep the `FUA-*` rules, remove DevDigest paths, `check.mjs`, and templates |
| `unit-testing` | implementer | generalize: remove DevDigest mocks and paths |
| `next-best-practices` | planner, implementer | write a new one, see [Licensing](#licensing) |

### `sdd-engineering`

| Skill | Invoked by | Notes |
|---|---|---|
| `run-plan` | user only | executes an approved plan |
| `workflow-retro` | user only | analyzes a finished run, keeps its two scripts and three reference files |
| `spec-writing` | `spec-creator` | EARS, quality, and analysis checklists; hidden from the user menu |

`spec-writing` is not on the original component list. It is included because `spec-creator` takes its rules from it.

## How the parts work together

```mermaid
flowchart LR
  U[Feature request] --> SC[spec-creator]
  SC -.->|research requests| R[researcher]
  R -.->|report| SC
  SC -->|spec: draft| G1{{User approves}}
  G1 --> P[implementation-planner]
  P -->|plan: draft| G2{{User approves}}
  G2 --> I
  subgraph run-plan
    I[implementer] --> C[plan-verifier: completeness]
    C --> AR[architecture-reviewer + code review]
    AR --> G3{{User picks fixes}}
    G3 -.->|fix| I
    G3 --> V[plan-verifier: final]
    V -.->|gaps| G3
  end
  V -->|verified| W[workflow-retro, optional]
```

- Agents never call each other. The main session passes file paths between them and asks the user at each gate.
- `run-plan` starts only from an `approved` plan. The user starts the spec and plan stages by asking for the agent; the README gives ready-to-use prompts.
- `run-plan` keeps reports and resumable state in the run folder, and makes `wip(<slug>)` commits unless `--no-checkpoints` is set. It never pushes.
- The main session runs the project's checks and saves the output. Reviewers read that output, so they need no permission to run code.
- A plan becomes `verified` when final verification passes and every blocking finding is fixed or accepted by the user.

## Changes from dev-digest

1. **English only.** Agents are translated, including the strings they exchange: `Status:`, `Mode: steps | fix`, `Pass: completeness | final`.
2. **Explicit inputs instead of DevDigest paths.** Each value comes from the `run-plan` argument or agent prompt, then from an `## SDD` section in the project's `CLAUDE.md`, then from the default:

   | Input | Default |
   |---|---|
   | Specs directory (must be named `specs`) | `specs/` |
   | Plans directory | `docs/plans/` |
   | Run folder | `.sdd/runs/<slug>/` |
   | Check commands | none: the main session proposes commands from the project files and asks |
   | Architecture rules | `CLAUDE.md`, plus the paved-path architecture skills that match the stack |
   | Retro ledger | `docs/retro/ledger.md` |

3. **Namespaced references.** Skills and agents are called by full name, for example `engineering-paved-path:react-best-practices` and `research-tools:researcher`. Agents load skills on demand through the `Skill` tool, so an unrelated stack costs no context.
4. **Bundled files** are found through `${CLAUDE_SKILL_DIR}`, never `.claude/skills/`. `session-stats.mjs` must also find agent and skill definitions inside installed plugins.
5. **Guards move to plugin hooks.** Claude Code ignores `hooks` and `permissionMode` in plugin agents, so copying the agents as they are would silently remove their write protection. Each plugin with agents therefore ships a `PreToolUse` hook:
   - It acts only when `agent_type` is one of the plugin's own agents, and otherwise allows the call at once.
   - `researcher`, `architecture-reviewer`, `implementation-planner`, and `plan-verifier` can only read.
   - `spec-creator` can write only Markdown files under a `specs/` directory.
   - `implementer` cannot commit, push, or run destructive Git commands.
   - An internal error blocks the call for the plugin's own agents.
   - `agent-guard.py` is the same file in all three plugins, and CI checks that the copies match. `agent-guard.sh` starts it and blocks the plugin's agents if Python 3 is missing.
   - No agent can open files that usually hold credentials. `researcher` can open only public `https` sites. `implementer` cannot change specs, plans, or Claude Code settings, or connect to other machines.
   - [SECURITY.md](../../SECURITY.md#agentic-risks) maps these measures to the OWASP Top 10 for Agentic Applications.
6. **Step types become generic:** `UI`, `API`, `DATA`, `CONTRACT`, `CONFIG`, `TEST`, `DOCS`. `TEST` and `DOCS` are new. They replace the `test-writer` and `doc-writer` agents, which are not in this release.
7. **`architecture-reviewer` works without SDD.** It takes its rules from the inputs above and from the `onion-architecture` and `frontend-ui-architecture` skills, so `architecture-review` depends on `engineering-paved-path`. A project rule overrides a skill. If no rule fits, it returns `INCOMPLETE` instead of inventing rules.

**Not moved:** product specs, secrets, caches, run history, DevDigest-specific instructions, `/sdd`, `/new-spec`, `engineering-insights`, `scripts/check.sh`, the cross-vendor review, and the design-bundle reader.

## Documentation and versions

Every plugin has a `README.md` and a `CHANGELOG.md` with its releases. The `sdd-engineering` README covers:

1. Installation, and which dependencies come with it.
2. The workflow diagram and what each agent and skill does, reads, returns, and may write.
3. A full example from feature request to `verified`, with the prompt for each stage.
4. The inputs table and an example `## SDD` section for `CLAUDE.md`.
5. Statuses, user gates, and how to resume or retry a run.
6. Requirements (Python 3, Node.js, Git) and known limits. The guard prevents mistakes; it is not a sandbox.

The root `README.md` table lists all four plugins and marks which one to install.

## Registration and release

- `.claude-plugin/marketplace.json` gets four entries with `name`, `source`, `description`, and `category`. `version` stays in `plugin.json`, as `CONTRIBUTING.md` requires.
- The plugin owner is recorded as `author`. `plugin.json` has no `owner` field, and strict validation rejects it.
- After the merge, tag from `main` with `claude plugin tag --push`: `engineering-paved-path` and `research-tools`, then `architecture-review`, then `sdd-engineering`. Version ranges resolve against these tags, so an untagged dependency release does not reach users.
- A breaking change in a dependency needs a major version and a new `sdd-engineering` release with a wider range.

## Licensing

- Most third-party skills come from MIT repositories recorded in dev-digest's `skills-lock.json`. `THIRD_PARTY_NOTICES.md` lists each skill's source, copyright, and license text.
- `security`, `react-best-practices`, `react-testing-library`, and `mermaid-diagram` have no recorded source. They arrived in dev-digest's first commit, under its MIT license (© 2026 Ivan Lapa). Their notice cites that license.
- `next-best-practices` is **not copied**. GitHub detects no license in its source, `vercel-labs/next-skills`, which has also retired the skill in favor of documentation bundled with Next.js 16.2 and later. We write a short skill of our own that points to that documentation.

## Validation

| Check | How | Where |
|---|---|---|
| Manifests | `claude plugin validate --strict` for the marketplace and each plugin | CI, already in place |
| Installation | install every plugin; `sdd-engineering` brings its three dependencies, `architecture-review` brings one | CI, already in place |
| References | every `plugin:component` reference exists, and agents and skills refer only to declared dependencies | CI, new |
| No leftovers | no `DevDigest`, `dev-digest`, `reviewer-core`, `.claude/skills/`, or Cyrillic text in the four plugins; attribution in notices is exempt | CI, new |
| Agent fields | no `hooks` or `permissionMode` in plugin agents. Strict validation does not report them | CI, new |
| Guard | table test of allowed and blocked calls per agent, and of calls from the main session; the three copies match | CI, new |
| Local load | `claude --plugin-dir ./plugins` loads all plugins | manual |
| Namespaces | an eval confirms that skills and agents are available by namespaced name | manual, before release |
| Full chain | spec → plan → implement → review → verify on a small sample repository that is not DevDigest | manual, before release |

Evals call a model and cost money, so they do not run in CI. Existing dev-digest evals move only for the components that move, converted to the `claude plugin eval` format.

## Success criteria

- [ ] `/plugin install sdd-engineering@gene-ai-tools` in a clean setup installs and enables all four plugins.
- [ ] Each dependency also installs and works without `sdd-engineering`.
- [ ] The full chain reaches `verified` on the sample repository.
- [ ] A write attempt by each read-only agent is blocked, and the main session is unaffected.
- [ ] All CI checks above pass.
- [ ] A new user can complete the README example without reading any agent file.

## Implementation order

1. `engineering-paved-path`: copied skills and notices, then the generalized ones.
2. `agent-guard.py` with its test, then `research-tools` and `architecture-review`.
3. `sdd-engineering`: agents, `spec-writing`, `run-plan`, `workflow-retro`.
4. READMEs, changelogs, marketplace entries, and CI checks.
5. Evals, the full-chain run, and release tags.

## Risks

- **Generalizing is the largest part of the work.** `onion-architecture` and `frontend-ui-architecture` mention DevDigest in most of their files.
- **Evals with dependencies are unproven.** We have not confirmed that `claude plugin eval` loads a plugin's dependencies. If it does not, the namespace check runs through `claude -p` with `--plugin-dir ./plugins`.
- **The catalog site does not show agents yet.** That is Task 4 in `tasks/todo.md`. Until then, the site shows the new plugins and their skills only.

## Decisions (confirmed 2026-12-25)

1. **Tests and docs:** `implementer` writes them through the `TEST` and `DOCS` steps. The alternative is to move `test-writer` and `doc-writer` too, which gives more independent tests but adds two agents to generalize.
2. **Extra shared skills:** `zod`, `typescript-expert`, `drizzle-orm-patterns`, `postgresql-table-design`, and `mermaid-diagram` are included beyond the original list, because the agents already use them.
3. **Next.js skill:** we write our own instead of copying an unlicensed one.
