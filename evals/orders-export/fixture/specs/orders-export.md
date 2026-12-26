# Spec: Orders export
Spec ID: SPEC-01
Status: approved
Supersedes: none
Related: none · Design: none · UI: no

## Problem and user
Customers copy orders by hand into their accounting tool.

## Goals and non-goals
**Goals**
- G-1 Export orders as CSV

**Non-goals**
- NG-1 Other formats

## User stories
- US-1 As a customer, I want a CSV of my orders, so that I can import it. (G-1 → AC-1, AC-2)

## Acceptance criteria
- [ ] AC-1 WHEN the caller requests an export, the export module shall return CSV text with the header `id,total` and one line per order. (verify: unit)
- [ ] AC-2 IF the list has more than 10,000 orders, THEN the export module shall throw an error with the code `too_many_orders`. (verify: unit)

## Edge cases
- EC-1 No orders → only the header (→ AC-1)

## Non-functional requirements
- NFR-1 performance: n/a: at most 10,000 rows in memory
- NFR-2 cost: n/a: no paid service
- NFR-3 security: n/a: ids and totals are numbers from our own database
- NFR-4 compatibility: n/a: new module
- NFR-5 observability: n/a: pure function
- NFR-6 testing: tests call no external service (verify: unit)

## Data and communication
None: one pure function.

## Untrusted inputs
None: input comes from our own data.

## Open questions
None: everything is decided.
