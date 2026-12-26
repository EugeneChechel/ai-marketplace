# Cost baseline

What one run of `sdd-engineering` costs on one small task, before and after one optimization.

Measured on 2026-12-26 with the released tags `sdd-engineering--v1.0.0` and `sdd-engineering--v1.1.0`.

## Result

| | 1.0.0 (baseline) | 1.1.0 (optimized) | Change |
|---|---|---|---|
| Runs that passed the quality gate | 3 of 3 | 3 of 3 | none |
| **Cost per successful workflow** | **$1.16** | **$0.98** | **−15%** |
| Range | $1.13–$1.19 | $0.98–$0.99 | no overlap |
| Mean duration | 180 s | 137 s | −24% |

Cost per successful workflow is the cost of all runs divided by the number of runs that passed. A failed run would raise it.

## The task

[`evals/orders-export`](../evals/orders-export/fixture) is a small JavaScript repository with an approved spec and plan: add a function that exports orders as CSV and rejects more than 10,000 orders, with tests. The plan has two steps.

Each run starts from a new copy of the repository and executes:

```
/sdd-engineering:run-plan docs/plans/2026-01-15-orders-export.md --auto-fix all
```

This covers implementation, the completeness check, architecture and code review, and final verification. It does **not** cover writing the spec and the plan.

## Baseline: where the money goes

Mean cost per run:

| Participant | Model | 1.0.0 | 1.1.0 |
|---|---|---|---|
| Main session (coordinates the run) | Opus 5.6 | $0.60 | $0.41 |
| `implementer` | Sonnet 5.6 | $0.06 | $0.07 |
| `plan-verifier`, completeness | Opus 5.6 | $0.11 | $0.13 |
| `architecture-reviewer` | Opus 5.6 | $0.10 | $0.10 |
| Built-in code review | Opus 5.6 | $0.15 | $0.15 |
| `plan-verifier`, final | Opus 5.6 | $0.14 | $0.13 |

In 1.0.0, the main session took half of the cost and wrote about 11,700 output tokens per run. Much of that was routine text: agent reports typed again into files, the state file, and check output.

## The optimization

Version 1.1.0 moves that routine work into a script, [`run.mjs`](../plugins/sdd-engineering/skills/run-plan/scripts/run.mjs). It saves reports word for word, keeps the state, and runs the checks.

- Main session output fell from about 11,700 to 4,600 tokens (−60%), and its cost by 32%.
- Total tokens rose by about 10%, because the main session makes a few more calls. These are mostly cache reads, which cost a fraction of output tokens.
- Version 1.1.0 also lets the final verification reuse earlier results. That shows no clear saving here: $0.14 and $0.13.
- Models, agents, and review stages are the same in both versions.

## Quality gate

A cheaper run counts only if it passes every check in [`run.mjs`](../evals/orders-export/run.mjs):

- **The right version ran.** The session trace shows the expected `sdd-engineering` version.
- **The code is correct.** An [acceptance test](../evals/orders-export/acceptance.mjs) that the agents never see passes, the project's own tests pass, and the agent wrote tests.
- **The rules hold.** No `console` or `process` in `src/`, and named exports only.
- **No stage was skipped.** The implementer, both verification passes, and the architecture review ran, and their reports are saved.
- **The workflow finished.** The plan is `verified`, the spec is `implemented`, `main` is untouched, and nothing is uncommitted.
- **New in 1.1.0:** the script recorded the stage `done`.

Accept a future optimization only if every run passes the gate and the cost per successful workflow falls.

## Run it again

```bash
node evals/orders-export/run.mjs --plugins plugins --expect 1.1.0 --out result.json
```

One run takes about 3 minutes. It uses your Claude account and stops at $5. To measure an older release, extract it first:

```bash
mkdir -p /tmp/sdd-1.0.0 && git archive sdd-engineering--v1.0.0 plugins | tar -x -C /tmp/sdd-1.0.0
node evals/orders-export/run.mjs --plugins /tmp/sdd-1.0.0/plugins --expect 1.0.0
```

The raw numbers are in [`results/`](../evals/orders-export/results/2026-12-26-1.0.0-vs-1.1.0.json).

## Limits

- **One small task, three runs per version.** A larger plan costs more, and its saving may differ.
- **Costs are Claude Code's estimates** at API list prices, not billing data. On a subscription, you do not pay this amount per run.
- **The six runs ran at the same time**, so they may have shared some prompt cache. A single 1.0.0 run just before them cost $1.29. Compare only runs that were made in the same way.
- Setup: Claude Code 2.1.358, main session on Opus 5.6, no user settings or other user plugins.
