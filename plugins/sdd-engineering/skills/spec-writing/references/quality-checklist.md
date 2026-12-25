# Requirement quality checklist

Based on the characteristics of good requirements in ISO/IEC/IEEE 29148.

## Each requirement

| Characteristic | Question | Typical fix |
|---|---|---|
| Necessary | Does a goal or story need it? | Remove it, or add the story |
| Singular | Is it one behavior? | Split it |
| Unambiguous | Is there only one way to read it? | Use a number, state, or exact text |
| Verifiable | Can a test or command prove it? | Rewrite it, or make it an NFR with a number |
| Feasible | Is it possible with today's data and contracts? | Open question, or research |
| Free of implementation | Does it say what, not how? | See the table below |
| Traceable | Does something refer to it? | Add `→ AC-n` |
| Consistent | Does it agree with other criteria, specs, and decisions? | Resolve it, or ask |

## The spec as a whole

- **Complete:** every UI state, error, and "neighbor is down" case is a criterion, an edge case that points to one, or a non-goal.
- **Bounded:** non-goals name what users may expect but will not get.
- **Focused:** one feature. If parts can ship separately, write separate specs and link them in `Related:`.
- **Honest:** what is undecided is an open question with a recommendation.

## Traceability

`G-n → US-n → AC-n → (verify: …)`, without gaps:

- every goal has a user story;
- every user story names its goal and criteria: `(G-1 → AC-1, AC-2)`;
- every edge case points to a criterion or a non-goal;
- every untrusted input points to a criterion.

## Non-functional requirements

Format: `- NFR-n <category>: <requirement> (verify: <level>)`, or `- NFR-n <category>: n/a: <reason>`.

| Category | Mandatory | Measurable example |
|---|---|---|
| `performance` | yes | `The order list shows 50 orders within 1 s.` |
| `cost` | yes | `Opening the page makes no paid API call.` |
| `security` | yes | `Error responses contain no stack trace or file path.` |
| `compatibility` | yes | `Orders created before this feature still open.` |
| `observability` | yes | `Each failed import writes one log line with its reason.` |
| `testing` | yes | `Tests call no real payment provider.` |
| `accessibility` | with `UI: yes` | `Every control works with the keyboard alone.` |
| `languages` | with `UI: yes` | `All new text exists in every supported language.` |
| `rate-limit`, `usability` | no | `A user can start 5 imports per minute.` |

Architecture and code structure are not NFRs.

## Spec or plan?

| Belongs in the spec | Belongs in the plan |
|---|---|
| behavior, states, errors, limits | files, folders, classes, functions, hooks |
| user workflow and state diagrams | component layout, layers, dependency injection |
| communication between services, and what happens when one is down | repositories, query keys, caching strategy |
| contracts at the boundary: route, meaning of fields, error codes, events | columns, indexes, migrations |
| constraints that the user decided, as AC or NFR | libraries, algorithms, step order |

If an undecided "how" matters, make it an open question for the planner.

## Diagrams

A diagram illustrates requirements and never replaces them. Each important transition needs a criterion. Put the user workflow under "Problem and user", states above the criteria, and communication under "Data and communication".
