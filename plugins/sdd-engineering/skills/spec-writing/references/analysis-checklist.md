# Analysis checklist

Each finding becomes a question `Q-n` (the user decides) or a proposal `P-n` (you recommend), with evidence (`path:line`, a document, or a design file) and a recommendation. Write "none" for an empty group. Never invent findings.

## 1. Design gaps

- Screens that show only the ideal state.
- Elements without behavior: where does a click lead, what does a button do?
- Text and numbers that the data cannot provide, or fields that no contract has.
- States that one screen shows and another leaves out.

## 2. UI states

Check each screen or component:

| State | Question |
|---|---|
| Ideal | Which fields, in what order, and how are they shortened? |
| Empty | No data yet, or nothing found? Each needs its own text and next action |
| Loading | What does the user see, and what still works? |
| Load error | Which message, is there a retry, what stays visible? |
| Action error | Where does it appear, and is the user's input kept? |
| Partial | Does the UI say honestly what is missing and how to repair it? |
| Stale | How does the user see that data is old, and refresh it? |
| Large | Long lists, long names, huge numbers, zero: limit, pages, or "N more"? |
| Live | What happens when an update arrives during a user action? |

## 3. Corner cases

Invalid and boundary input. Limits on size, count, and rate. Repeated and parallel actions. Cancel. Missing credentials. An external service that is down or slow. An empty source. Another user's or tenant's data. Entities that were deleted or changed meanwhile.

## 4. Communication between modules

- Who owns each piece of data, and where is the source of truth?
- Which routes, schemas, events, jobs, or tools change, and who uses them?
- In what order do calls happen, and which are asynchronous?
- What happens when a neighbor is down or returns an older format?
- Does it need a paid call, such as a language model? Default: no.

## 5. User experience

Visible status. The user's own words. Undo and cancel. Consistency with existing screens. Prevention of errors and lost input. Fewer steps. Honest empty and partial states with a next action. Each proposal states what it adds to the scope.

## 6. Accessibility and languages (UI only)

WCAG 2.2 AA: keyboard reach and order, visible focus, names for icon-only controls, contrast, and no meaning by color alone. Translated text, number and date formats, and plurals, if the project supports several languages.

## 7. Untrusted inputs and security

User text, uploads, URLs, file and branch names, third-party API responses, and language model output. For each: validation, escaping, size limits, and separation from instructions if it reaches a model. Who may do this? Can secrets or internal paths leak into output?

## 8. Non-functional requirements

Performance (a number), cost (paid calls per action), compatibility (old data and clients), observability (which log line or metric proves it works), and testing (which external services tests must replace).
