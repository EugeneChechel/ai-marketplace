# Retro rubric

Score each dimension from 1 to 5, with one line of evidence. Write `n/a` if the run gives no evidence.

| Dimension | 5 means | 1 means | Evidence |
|---|---|---|---|
| **Outcome** | goal met, every gate passed | goal missed or half done | statuses, verdicts, checks |
| **First pass** | no fix rounds | several rounds, the same gap reopened | `Mode: fix` runs, items not passed |
| **Cost** | tokens fit the result, cache hit at least 90% | one agent uses most tokens for little output | tokens and cost per agent |
| **Handoff** | paths passed, nothing read twice without need | large files read by 3 or more agents, reports pasted | duplicated reads, prompt sizes |
| **Flow** | right order, independent work in parallel | steps skipped, or run one by one without need | launch order and times |
| **Friction** | no tool errors or blocked calls | repeated blocks, retries, `BLOCKED` | error samples, clarification requests |
| **Human load** | only planned gates, clear questions | many unplanned corrections | user messages outside gates |
| **Review precision** | at least 80% of findings accepted | most findings rejected as noise | accepted / (accepted + rejected) |

## Reading the signals

- **Blocked call:** the agent tried something its role does not allow. Is the instruction unclear, or the guard too strict?
- **Long run, small output:** which facts could the main session have passed?
- **Duplicated reads:** normal for the plan and spec. A problem when an agent works out again what a report already says.
- **Misses:** a verifier gap is an implementer miss. A user correction of the spec is an analysis miss.
- **Start cost:** the size of an agent's first prompt. Several starts of the same agent multiply it.
- **Time:** if the sum of agent times is much larger than their combined span, parallel work paid off. Waiting time includes time when the user was away.
- **Cost:** compare agents on different models by cost, not by tokens.
- **Follow-ups:** an applied proposal whose metric did not move is a finding too.
- Compare a workflow only with earlier runs of the same workflow.
