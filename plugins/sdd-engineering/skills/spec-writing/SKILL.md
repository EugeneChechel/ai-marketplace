---
name: spec-writing
description: "Rules, template, checklists, and linter for feature specs in Spec Driven Development: EARS acceptance criteria, requirement quality, traceability, non-functional requirements, and what belongs in a spec instead of a plan. Use when writing, changing, reviewing, or linting a spec in a specs/ directory. The spec-creator agent loads it. Not for implementation plans or code."
user-invocable: false
---

# Spec writing

A spec says what the system must do, why, and how to check it. It leaves the how to the plan.

## Steps

1. **Analyze** with [references/analysis-checklist.md](references/analysis-checklist.md).
2. **Write** requirements in EARS form: [references/ears.md](references/ears.md).
3. **Check** each requirement and the spec as a whole: [references/quality-checklist.md](references/quality-checklist.md).
4. **Lint** and fix every error.

## Files

- `<specs>/<feature>.md` or `<specs>/<area>/<feature>.md`, in kebab-case. The directory must be named `specs`.
- `<specs>/README.md`: the index. It lists every spec once: `- [<Name>](<path>.md): SPEC-NN, <one sentence>`.
- `<specs>/GLOSSARY.md`: one term per line. Use these terms in every spec.

A project that already has another spec format keeps it. Apply the rules for requirements, skip the linter, and say so in the report.

## Status

| Status | Set by | Meaning |
|---|---|---|
| `draft` | `spec-creator` | proposed |
| `approved` | main session, after the user agrees | ready for planning |
| `implemented` | main session, after final verification | built and checked |
| `superseded by SPEC-NN` | `spec-creator` | replaced by a new spec |

To clarify an approved spec without changing a decision, the main session sets it back to `draft` and adds the line `Revision: R<n> · <YYYY-MM-DD> · <reason>` after line 5. A changed decision needs a new spec with `Supersedes:`.

## Template

Use exactly these header lines and sections, in this order. A section without content says `None:` and why.

```markdown
# Spec: <Feature name>
Spec ID: SPEC-NN
Status: draft
Supersedes: <SPEC-NN (path) | none>
Related: <SPEC-NN (path), … | none> · Design: <link or path | none> · UI: <yes | no>

## Problem and user
Who has the problem, what happens today (with evidence), and what changes for them.

## Goals and non-goals
**Goals**
- G-1 …

**Non-goals**
- NG-1 <what we deliberately leave out, and why>

## User stories
- US-1 As a <role>, I want <capability>, so that <outcome>. (G-1 → AC-1, AC-2)

## Acceptance criteria
- [ ] AC-1 WHEN <trigger>, the <system> shall <response>. (verify: unit)

## Edge cases
- EC-1 <condition> → <expected behavior> (→ AC-n | NG-n)

## Non-functional requirements
- NFR-1 performance: <measurable requirement> (verify: integration)
- NFR-2 cost: n/a: <reason>

## Data and communication
| Data | Owner and source of truth | Contract (route, event, schema) | Notes (freshness, limits) |
|---|---|---|---|

For more than one hop, add a Mermaid `sequenceDiagram`: who calls whom, what is asynchronous, and what happens when a party is down.

## Untrusted inputs
| Input | Why it is untrusted | Required handling | AC |
|---|---|---|---|

## Open questions
- Q-1 <question>: <blocking | non-blocking>: <user | researcher | planner>: <recommendation>
```

Put long rule tables under `### Reference` at the end of "Acceptance criteria".

## Linter

It only reads files. Run it from the project root. It needs Node.js 18 or later.

```bash
node "${CLAUDE_SKILL_DIR}/scripts/lint-spec.mjs" --next-id                # next free SPEC-NN
node "${CLAUDE_SKILL_DIR}/scripts/lint-spec.mjs" --strict specs/<file>.md  # a new or changed spec
node "${CLAUDE_SKILL_DIR}/scripts/lint-spec.mjs"                          # all specs and the index
```

Add `--specs-dir <path>` if the directory is not `specs/` in the project root. With `--strict`, missing verification hints, traceability gaps, missing NFR categories, and implementation details are errors instead of warnings.
