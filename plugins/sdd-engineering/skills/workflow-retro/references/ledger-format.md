# Ledger entry format

The ledger only grows: add the newest entry at the bottom. Each entry has a readable part and **one** line of JSON in an HTML comment, which `ledger.mjs` reads.

```markdown
## YYYY-MM-DD · <workflow> · <slug>

- **Mode:** in-context | deep · **Run directory:** <path | none>
- **Agents:** <n> · **Tokens:** <n | n/a> · **Cost:** <$ | n/a> · **Cache hit:** <% | n/a>
- **Time:** total <m> · agents <m> · waiting for the user <m>
- **Outcome:** <one line>

| # | Agent | Purpose | Tokens | Cost | Tools | Duration | Result |
|---|---|---|---|---|---|---|---|

**Scores:** Outcome 5 · First pass 4 · Cost 3 · Handoff 4 · Flow 5 · Friction 3 · Human load 5 · Review precision n/a

**Went well:** <list>
**Difficulties:** <list with evidence>
**Misses:** <list>

**Follow-ups:**
- `<ref>`: applied | not_applied | rejected | superseded: <metric before → after | not measurable yet>

**Proposals:**
- P1 `<target>`: <change>. Evidence: <…>. Metric: <…>. Effect: <…>. Effort: S | M | L

<!-- retro-data {"date":"YYYY-MM-DD", …} -->
```

## retro-data

One line of valid JSON. Use `null` for unknown values. Never invent numbers.

```json
{
  "date": "2026-01-15", "workflow": "run-plan", "slug": "orders-export", "mode": "deep",
  "totals": { "agents": 5, "tokens": 6089304, "cost_usd": 4.66, "cache_hit": 0.95,
              "wall_min": 47.2, "agents_min": 29.0, "parallel_saving_min": 4, "user_wait_min": 12.4 },
  "scores": { "outcome": 5, "first_pass": 4, "cost": 3, "handoff": 4, "flow": 5, "friction": 3,
              "human_load": 5, "review_precision": 0.8 },
  "agents": [
    { "type": "sdd-engineering:implementer", "purpose": "steps 1-5", "tokens": 3107741, "cost_usd": 1.60,
      "tool_uses": 42, "duration_min": 9.2, "spawn_overhead": 25665, "hook_denials": 1,
      "result": "ok", "rework": false }
  ],
  "reviewers": [ { "reviewer": "code-review", "accepted": 3, "rejected": 1, "deferred": 0 } ],
  "proposals": [ { "id": "P1", "target": "CLAUDE.md", "summary": "…",
                   "metric": "implementer hook_denials", "effort": "S" } ],
  "followups": [ { "ref": "2026-01-10/run-plan/gift-cards#P2", "status": "applied", "effect": "…" } ]
}
```

- `result`: `ok`, `blocked`, `questions` (asked for clarification), or `failed`.
- `rework`: `true` if the agent ran in `Mode: fix`, or again because of its own gap.
- `reviewers`: `code-review`, `security-review`, `architecture-reviewer`, or `plan-verifier`.
- A proposal's reference is `<date>/<workflow>/<slug>#<id>`. Any follow-up status except `not_applied` closes it.
