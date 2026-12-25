// Tests for the spec linter. Run: node --test scripts/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

const LINT = resolve(import.meta.dirname, "../plugins/sdd-engineering/skills/spec-writing/scripts/lint-spec.mjs");

const VALID = `# Spec: Orders export
Spec ID: SPEC-01
Status: draft
Supersedes: none
Related: none · Design: none · UI: no

## Problem and user
Customers copy orders by hand.

## Goals and non-goals
**Goals**
- G-1 Export orders

**Non-goals**
- NG-1 PDF export

## User stories
- US-1 As a customer, I want an export, so that I can do my accounting. (G-1 → AC-1, AC-2)

## Acceptance criteria
- [ ] AC-1 WHEN the customer requests an export, the API shall return a CSV file. (verify: integration)
- [ ] AC-2 IF the export has more than 10,000 orders, THEN the API shall return 422 too_many_orders. (verify: integration, contract)

## Edge cases
- EC-1 No orders → a file with only the header (→ AC-1)

## Non-functional requirements
- NFR-1 performance: 10,000 orders export within 5 s (verify: integration)
- NFR-2 cost: n/a: no paid service
- NFR-3 security: the file holds only the customer's own orders (verify: integration)
- NFR-4 compatibility: n/a: new route
- NFR-5 observability: each export writes one log line with the row count (verify: integration)
- NFR-6 testing: tests call no external service (verify: unit)

## Data and communication
None: one route reads the local database.

## Untrusted inputs
None: the route takes no input.

## Open questions
None: everything is decided.
`;

function lint(files, ...args) {
  const root = mkdtempSync(join(tmpdir(), "lint-spec-"));
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, name)), { recursive: true });
    writeFileSync(join(root, name), text);
  }
  const run = spawnSync(process.execPath, [LINT, ...args], { cwd: root, encoding: "utf8" });
  return { code: run.status, out: run.stdout + run.stderr };
}
const spec = (text) => lint({ "specs/orders-export.md": text }, "--strict", "specs/orders-export.md");

test("accepts a valid spec and index", () => {
  const { code, out } = lint({
    "specs/orders-export.md": VALID,
    "specs/billing/refunds.md": VALID.replace("SPEC-01", "SPEC-02"),
    "specs/README.md": "- [Export](orders-export.md): SPEC-01, x\n- [Refunds](billing/refunds.md): SPEC-02, x\n",
    "specs/GLOSSARY.md": "- order\n",
  }, "--strict");
  assert.equal(code, 0, out);
  assert.match(out, /2 spec\(s\), 0 error\(s\), 0 warning\(s\)/);
});

test("accepts a specs directory in another place", () => {
  const { code, out } = lint({ "docs/specs/orders-export.md": VALID }, "--specs-dir", "docs/specs", "docs/specs/orders-export.md");
  assert.equal(code, 0, out);
});

test("prints the next ID, also before the first spec exists", () => {
  assert.equal(lint({}, "--next-id").out.trim(), "SPEC-01");
  assert.equal(lint({ "specs/a.md": VALID.replace("SPEC-01", "SPEC-09") }, "--next-id").out.trim(), "SPEC-10");
});

for (const [name, change, code] of [
  ["a lowercase trigger", ["WHEN the customer", "When the customer"], "ears-trigger"],
  ["IF without THEN", ["orders, THEN the", "orders, the"], "ears-if-then"],
  ["a missing shall", ["API shall return a CSV", "API returns a CSV"], "ears-shall"],
  ["a missing verification hint", ["file. (verify: integration)", "file."], "verify"],
  ["a gap in the numbering", ["AC-2 IF", "AC-3 IF"], "ac-numbering"],
  ["an orphan criterion", ["AC-1, AC-2)", "AC-1)"], "trace-orphan"],
  ["an unknown status", ["Status: draft", "Status: done"], "header"],
  ["missing UI requirements", ["UI: no", "UI: yes"], "nfr-coverage"],
  ["a missing NFR category", ["- NFR-2 cost: n/a: no paid service\n", ""], "nfr-coverage"],
  ["implementation details", ["Customers copy", "src/orders/export.ts makes customers copy"], "impl-detail"],
  ["a broken link", ["Customers copy", "[Customers](nope.md) copy"], "link"],
  ["a renamed section", ["## Edge cases", "## Corner cases"], "sections"],
]) {
  test(`reports ${name}`, () => {
    assert.ok(VALID.includes(change[0]), "the test must change the spec");
    const { code: exit, out } = spec(VALID.replace(...change));
    assert.equal(exit, 1, out);
    assert.match(out, new RegExp(`ERROR ${code} `));
  });
}

test("reports a spec that the index does not list", () => {
  const { code, out } = lint({ "specs/orders-export.md": VALID, "specs/README.md": "# Specs\n" });
  assert.equal(code, 1);
  assert.match(out, /must be listed exactly once/);
});
