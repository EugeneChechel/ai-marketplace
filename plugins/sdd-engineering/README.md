# sdd-engineering

Spec Driven Development for Claude Code. You describe a feature. Specialized agents write the spec, plan the work, build it, and check the result against the spec. You approve every step that matters.

It works in any Git repository and with any language.

## Install

```
/plugin install sdd-engineering@gene-ai-tools
```

This also installs its dependencies:

| Plugin | Used for |
|---|---|
| [engineering-paved-path](../engineering-paved-path) | technology and architecture skills for the agents |
| [research-tools](../research-tools) | `researcher`, for questions that come up in the spec |
| [architecture-review](../architecture-review) | `architecture-reviewer`, for the review stage |

**Requirements:** Git, Python 3.9 or later as `python3`, and Node.js 18 or later.

## How it works

```mermaid
flowchart LR
  U[Feature request] --> SC[spec-creator]
  SC -.->|research requests| R[researcher]
  R -.->|report| SC
  SC -->|draft spec| G1{{You approve}}
  G1 --> P[implementation-planner]
  P -->|draft plan| G2{{You approve}}
  G2 --> I
  subgraph run-plan
    I[implementer] --> C[plan-verifier: completeness]
    C --> AR[architecture-reviewer + code review]
    AR --> G3{{You choose fixes}}
    G3 -.->|fix| I
    G3 --> V[plan-verifier: final]
    V -.->|gaps| G3
  end
  V -->|verified| W[workflow-retro, optional]
```

Three ideas make it work:

- **Files, not chat history.** The spec and plan are files in your repository. Each agent starts with fresh context and reads them.
- **The author does not review the work.** Reviewers don't see the author's reasoning, and every claim needs evidence.
- **You decide.** Agents never approve a spec or plan, choose which findings to fix, or push code.

## Walkthrough

### 1. Write the spec

```
Use sdd-engineering:spec-creator to analyze this feature:
customers can export their orders as a CSV file.
```

The agent reads your code and returns questions and proposals, each with a recommendation. It may also ask for research, which Claude can run in parallel. Answer the questions:

```
Q-1: A. Q-2: up to 10,000 orders. P-1, P-3: yes. P-2: no, make it a non-goal.
Write the spec.
```

You get `specs/orders-export.md` with criteria that can be checked:

```
- [ ] AC-3 IF the export has more than 10,000 orders, THEN the API shall
      return 422 too_many_orders. (verify: integration)
```

Read it, ask for changes, then say: `Approve the spec.`

### 2. Plan the work

```
Use sdd-engineering:implementation-planner with specs/orders-export.md.
Save the plan.
```

The plan has steps with files, rules, and checks, and connects each criterion to a step. Review it, then say: `Approve the plan.`

### 3. Build and verify

Create a feature branch, then:

```
/sdd-engineering:run-plan docs/plans/2026-01-15-orders-export.md
```

Claude builds the plan in parts, checks that nothing is missing, runs the reviews, and shows you the findings. You choose what to fix. The run ends when each criterion has evidence, and the plan becomes `verified`.

### 4. Learn from the run (optional)

```
/sdd-engineering:workflow-retro --deep
```

This shows cost, time, and rework, and suggests improvements.

**Small change?** You don't need all of this. For a refactoring or a clear bug fix, start at step 2 with a task description. For a one-line fix, just ask Claude.

## What is included

| Component | What it does | Returns | May write |
|---|---|---|---|
| `spec-creator` agent | finds gaps, writes the spec | questions, then a draft spec | Markdown in `specs/` |
| `implementation-planner` agent | reviews requirements, plans the work | a draft plan, or questions | nothing |
| `implementer` agent | carries out plan steps or chosen fixes | a report with check results | project files, no commits |
| `plan-verifier` agent | checks the code against the plan and spec | an evidence matrix and verdict | nothing |
| `/sdd-engineering:run-plan` | runs an approved plan from start to finish | a verified plan and all reports | reports, statuses, local commits |
| `/sdd-engineering:workflow-retro` | analyzes a finished run | scores and proposals | the retro ledger |
| `spec-writing` skill | template, rules, and linter for specs | used by `spec-creator` | nothing |

Only you can start `run-plan` and `workflow-retro`.

## Set it up for your project

Everything has a default. To change one, add this section to your project's `CLAUDE.md`:

```markdown
## SDD
- Specs: specs/
- Plans: docs/plans/
- Checks:
  - `npm run typecheck`
  - `npm test`
  - `npm run lint`
- Architecture rules: docs/architecture.md
- Retro ledger: docs/retro/ledger.md
```

| Setting | Default | Notes |
|---|---|---|
| Specs | `specs/` | the directory must be named `specs`, for example `docs/specs/` |
| Plans | `docs/plans/` | |
| Checks | none | without them, Claude proposes commands and asks before running them |
| Architecture rules | `CLAUDE.md`, decision records, and the matching architecture skills | your rules override the skills |
| Retro ledger | `docs/retro/ledger.md` | |

Naming your checks is the most useful setting: the reviewers rely on their output.

### Options for `run-plan`

| Option | Effect |
|---|---|
| `--auto-fix blocking` | fix serious findings without asking. `all` adds the others, except nits |
| `--max-rounds N` | stop and ask after N fix rounds. Default: 3 |
| `--no-checkpoints` | make no commits during the run |
| `--run-dir <dir>` | keep reports elsewhere. Default: `.sdd/runs/<plan>/` |

## Statuses

| Status | Spec | Plan |
|---|---|---|
| `draft` | proposed | proposed |
| `approved` | you agreed, planning can start | you agreed, `run-plan` can start |
| `implemented` | built and verified | code is written, not yet verified |
| `verified` | not used | every item has evidence, and no serious finding is open |
| `superseded by SPEC-NN` | replaced | not used |

## When something goes wrong

| Situation | What to do |
|---|---|
| The session ended in the middle | run the same `run-plan` command again. It continues from the saved state |
| A step is `BLOCKED` | read the reason. Revise the plan, or accept the step as it is |
| A finding is `DISPUTED` | the implementer thinks that the finding is wrong and shows why. You decide |
| The spec turns out to be wrong | say so. Claude reopens it, `spec-creator` changes it, and you approve it again |
| The same finding returns after two fixes | the run stops and asks you |

## Safety

Claude Code ignores permission settings inside plugin agents, so this plugin limits its agents with a hook:

- `implementation-planner` and `plan-verifier` can only read.
- `spec-creator` can write only Markdown in a `specs/` directory, and cannot approve a spec.
- `implementer` cannot:
  - commit, push, publish, or discard work with Git;
  - change specs, plans, or Claude Code settings, or edit files outside the project with its editing tools;
  - connect to other machines with commands such as `curl` and `ssh`, start other agents, or use `sudo`;
  - install a package without an exact version.
- No agent can open files that usually hold credentials, such as `.env` and `~/.ssh`.

The hook ignores your own session and other agents. Your permission settings still apply, so Claude may ask before an agent edits a file. **The hook prevents mistakes. It is not a sandbox:** `implementer` runs shell commands, including your project's scripts, with your privileges, and those scripts can do what the hook blocks. For code that you do not trust, work in a container or turn on Claude Code's sandbox.

`run-plan` asks before it commits changes to agent instructions, CI, or dependencies that the plan does not name. It commits locally on a feature branch as `wip(<plan>): …`, and never pushes. The run directory stays out of Git.

## Limits

- **Cost.** A full run starts at least five agents, some on a large model. Use it for work that deserves a spec.
- **Code review** uses Claude Code's built-in `code-review` and `security-review` skills. If one is unavailable, the run says so.
- **Tests come from the same agent as the code.** The plan orders them, and `plan-verifier` checks that they prove the criteria.
- **Python is required.** Without `python3`, the hook blocks the plugin's agents.

See [CHANGELOG.md](CHANGELOG.md) for releases.
