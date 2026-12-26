# Plan: Orders export
Status: approved
Date: 2026-01-15
Spec: specs/orders-export.md

## 1. Goal and definition of done
Export orders as CSV text.
- [ ] DoD-1 `ordersToCsv` returns the header and one line per order (AC-1 → step 1)
- [ ] DoD-2 `ordersToCsv` throws `too_many_orders` above 10,000 orders (AC-2 → step 1)
- [ ] DoD-3 Unit tests cover AC-1, AC-2, and EC-1 (step 2)

## 2. Requirements
| ID | Requirement (one line) | Problem | Resolved by |
|---|---|---|---|
| AC-1 | CSV with header | none | step 1 |
| AC-2 | limit | none | step 1 |

## 4. Contracts
- C-1 `ordersToCsv(orders: {id, total}[]): string`, lines joined with `\n`, no trailing newline. The error has `code === "too_many_orders"`.

## 5. Steps
### Step 1. Export function
- Type: API
- Files: src/orders-csv.mjs (new)
- Requirements: AC-1, AC-2
- Do: export `ordersToCsv` as in C-1.
- Rules: CLAUDE.md → ARCH-1, ARCH-2
- Check: `node --check src/orders-csv.mjs` → exit code 0
- Depends on: none

### Step 2. Tests
- Type: TEST
- Files: test/orders-csv.test.mjs (new)
- Requirements: AC-1, AC-2
- Do: cover the header and rows, no orders, exactly 10,000, and 10,001 orders.
- Rules: test/orders.test.mjs is the model
- Check: `npm test` → all pass
- Depends on: 1

## 6. Checks
| Name | Command | Directory | When |
|---|---|---|---|
| tests | `npm test` | . | after each part |

## 7. Execution
- Parts: one part

## 9. Out of scope
- O-1 Other formats

## 10. Open questions and assumptions
None
