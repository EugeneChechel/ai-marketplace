# architecture-review

An agent that checks a change against your architecture rules. Every finding names a rule, a file, a line, and a quote. It changes nothing, and it leaves style, tests, and security to other tools.

## Install

```
/plugin install architecture-review@gene-ai-tools
```

This also installs [engineering-paved-path](../engineering-paved-path), because the agent uses two of its skills as rule sets. [sdd-engineering](../sdd-engineering) installs both automatically.

## Quick start

Tell the agent what to review:

```
Use architecture-review:architecture-reviewer on main...HEAD.
```

```
Use architecture-review:architecture-reviewer on my uncommitted changes.
```

The agent cannot run commands that execute code. If your project has an import check, ask Claude to run it first and pass on the result:

```
Run `npm run lint:boundaries`, save the output to a file, and give it to
architecture-review:architecture-reviewer together with the range main...HEAD.
```

After you fix something, ask for a repeat review with the previous report and the new commits. The agent marks each old finding `RESOLVED` or `OPEN` and looks only at what changed.

## Where the rules come from

The agent uses these sources, in this order of priority:

1. Rules in your request.
2. Your project: `CLAUDE.md` or `AGENTS.md`, architecture decision records, and import checker configuration.
3. Shared skills, only if they fit your code:

| Skill | Rules | For |
|---|---|---|
| `engineering-paved-path:onion-architecture` | `OA-*` | layered backends |
| `engineering-paved-path:frontend-ui-architecture` | `FUA-*` | React and Next.js |

Your rules override the shared ones. If nothing applies, the verdict is `INCOMPLETE`. The agent never invents a rule.

To add your own rules, write them in `CLAUDE.md`. Short IDs make findings easy to discuss:

```markdown
## Architecture rules
- ARCH-1 (HIGH): only `src/billing` imports the payment SDK.
- ARCH-2 (MEDIUM): features import each other only through their `index.ts`.
```

## What it checks

Module boundaries, dependency direction, shared contracts, cohesion, and data flow.

## Reading the result

| Verdict | Meaning |
|---|---|
| `PASS` | no confirmed serious violation in this change. Smaller findings may be listed |
| `FAIL` | the change introduces at least one CRITICAL or HIGH violation |
| `INCOMPLETE` | no rules apply, or part of the change could not be read |

Each finding is `introduced` or `pre_existing`, so old problems don't block new work. "Rejected candidates" shows what looked wrong but was not.

## Safety and requirements

- **Read-only.** The agent has no editing tools, and a hook allows only shell commands from a list of read commands. It also blocks files that usually hold credentials, such as `.env`. The hook ignores your own session and other agents. It prevents mistakes and is not a sandbox.
- Python 3.9 or later as `python3`, for the hook. Without it, the hook blocks this plugin's agent.
- Git, to review ranges and uncommitted changes.

See [CHANGELOG.md](CHANGELOG.md) for releases.
