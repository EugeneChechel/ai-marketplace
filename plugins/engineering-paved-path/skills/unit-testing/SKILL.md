---
name: unit-testing
description: "Rules for unit tests that stay deterministic and readable: a fixed clock, cleanup after every test, test doubles only at I/O boundaries, language-model calls only through a fake, no snapshots of dynamic output, and a comment that states the expected behaviour before each assertion. Use when writing, extending, or reviewing a unit test, or when a test is flaky because of time, leaked mocks, or snapshot churn. Examples use Vitest and TypeScript. Not for integration tests against a real database or end-to-end tests. For React components and hooks, combine with react-testing-library."
---

# Unit testing

Rules for unit tests. The examples use Vitest. In Jest, replace `vi` with `jest` where an equivalent exists. For another runner, keep the rule and use its own mechanism.

**The project comes first.** Read its testing guide, its test configuration, and two or three neighbouring tests before you write. Follow their file names, locations, and helpers. If a project rule contradicts one here, follow the project.

Related skills:

- `engineering-paved-path:react-testing-library` for component and hook tests.
- `engineering-paved-path:onion-architecture` for which layer to test and which fakes it needs (rule OA-T1).

## 1. Fixed clock

A test never depends on the real time. Anything that reads `Date.now()`,
`new Date()`, timers or durations runs on a frozen clock.

```ts
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-01-15T10:00:00Z'));
});
afterEach(() => vi.useRealTimers());
```

- Advance time explicitly (`vi.advanceTimersByTime`, `await vi.advanceTimersByTimeAsync`), never with real `setTimeout` waits or `sleep`.
- Use an ISO timestamp with `Z`, so the result does not depend on the machine's time zone.
- A time threshold (`>= 7 days`, `> 30s`, a TTL) is pinned from both sides against the frozen clock: one case exactly at the limit and one just short of it (1 ms or 1 unit less). "1 day old" does not test a 7-day limit; `>=` turning into `>` must make a test fail.
  ```ts
  // isTokenExpired: expired when age >= TOKEN_TTL_MS (frozen clock from the block above)
  const NOW = new Date('2026-01-15T10:00:00Z').getTime();
  it('expires exactly at the TTL', () => {
    // a token exactly TOKEN_TTL_MS old is expired (pins >=)
    expect(isTokenExpired({ issuedAt: new Date(NOW - TOKEN_TTL_MS) })).toBe(true);
  });
  it('is still valid 1 ms before the TTL', () => {
    // a token 1 ms younger than the TTL is not expired
    expect(isTokenExpired({ issuedAt: new Date(NOW - TOKEN_TTL_MS + 1) })).toBe(false);
  });
  ```
- If the code accepts a `now` / clock parameter, pass a fixed value instead of faking timers.
- With RTL + fake timers: `userEvent.setup({ advanceTimers: vi.advanceTimersByTime })`.

## 2. Cleanup after every test

No test leaves state for the next one. Check whether the runner's configuration
already restores mocks and globals (`restoreMocks`, `unstubGlobals`, `unstubEnvs`
in Vitest). If it does not, clean up explicitly:

```ts
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
```

- Build fakes, stores and harnesses fresh in `beforeEach` or a `harness()` factory, never as shared module-level mutable state.
- Stub globals only with `vi.stubGlobal` / `vi.stubEnv` (not by assigning `globalThis.fetch` or `process.env.X`), so they can be undone.
- A server or connection opened in a test is closed in `afterEach` / `afterAll` (`await app.close()`).
- Temporary files and dirs go into `os.tmpdir()` and are removed in `afterEach`.
- Order independence: every test passes when run alone (`-t`) and in any order.

## 3. Doubles only at I/O boundaries

Replace only what crosses the process boundary: network, language models,
third-party APIs, database, file system, clock, randomness. Run your own code for real.

- Reuse the project's existing fakes. If a module depends on an interface, use an in-memory implementation of it.
- In a client, mock at the network level or at the single module that performs requests, never your own components, hooks, context, or helpers.
- Domain helpers get no doubles at all. Needing a mock there means the code is not domain.
- Never `vi.mock` a module of the same package to reach internals, never assert on private state or call order of internals. Assert on returned values, rendered output or calls that cross a boundary.
- If a needed fake does not exist, add it next to the existing fakes so that other tests can reuse it. If the code offers no place to inject it, report that instead of patching internals.

## 4. Language models only through a fake

No test calls a real model, and no test needs a key. This section applies only if
the code calls a language model.

```ts
// FakeLlm stands for the project's own fake: it returns fixed output and records calls
const llm = new FakeLlm({ structured: fixture });
// failure path
const failing = new FakeLlm({ error: new Error('503') });
```

- Model output is a fixed fixture in the test or in a fixtures directory, never generated.
- Assert on what the code does with the output (results, status, error) and, when it matters, on the request sent (`llm.calls`), not on the fake itself.
- When the code skips the model (empty input, cache hit, guard clause), assert that `llm.calls` is empty. The returned default alone does not prove that no call was made.

## 5. No snapshots of dynamic output

- Do not use `toMatchSnapshot` / `toMatchInlineSnapshot` on output that contains time, ids, UUIDs, random values, costs, durations, paths or model text.
- Assert on the fields that define the behaviour: `toEqual` on a projected object, `toMatchObject`, `expect.any(String)` for ids.
- Prompt builders and formatters (`buildPrompt`, markdown renderers) get no snapshot either: write the expected string literally with `toBe`, or assert the lines that matter with `toContain` / `toMatch`. A snapshot hides the expectation and gets regenerated with `-u` instead of reviewed.
- Never update snapshots to turn a test green (`vitest -u`).

## 6. Comment with the expected behaviour before every assertion

Each `expect` (or tight group of `expect`s on the same fact) is preceded by a
one-line comment that states the behaviour in domain terms, so a failure reads
as a broken requirement.

```ts
// a finding outside the reviewed lines is dropped
expect(result.findings).toHaveLength(1);

// the run is marked failed and keeps the provider error
expect(run.status).toBe('failed');
expect(run.error).toContain('503');
```

The comment sits on the line directly above the `expect`, after the arrange/act
code, never at the top of the `it` body with setup in between. A comment that
opens the test describes the test, not the assertion:

```ts
// ✗ comment is separated from the assertion by setup
it('trims the headline', async () => {
  // headline is trimmed
  const llm = new FakeLlm({ structured: { headline: '  Hi  ', risk: 'low' } });
  const result = await summarizeFindings(llm, 'm', findings);
  expect(result.headline).toBe('Hi');
});

// ✓ comment directly above the expect it explains
it('trims the headline', async () => {
  const llm = new FakeLlm({ structured: { headline: '  Hi  ', risk: 'low' } });
  const result = await summarizeFindings(llm, 'm', findings);
  // the model's headline is returned without surrounding whitespace
  expect(result.headline).toBe('Hi');
});
```

The comment says *what must hold*, not *what the code does* ("checks length"
is not a behaviour). If you cannot write it, the assertion is not needed.

This rule slips most in long files. Typical misses:

- the comment is above `it(...)` or above the act line (`const result = …`), not above the `expect`;
- one comment covers a run of `expect`s on *different* facts (model, schema name, messages): split
  them, one comment per fact;
- `await expect(...).rejects…` and an `expect` that follows another without a blank line get no comment.

Lines that only pull out a value for the assertion go *above* the comment, so the comment touches
the `expect`:

```ts
// ✗ the extraction line separates the comment from the expect
// the LLM is called with the requested model
const call = llm.calls[0];
expect(call.model).toBe('gpt-4-turbo');

// ✓ extract first, then comment, then expect
const call = llm.calls[0];
// the LLM is called with the requested model
expect(call.model).toBe('gpt-4-turbo');
```

Assert a rejection with `.rejects`, never with `try`/`catch` or `.then(ok, fail)`. Those push the
`expect` into a nested block away from its comment, and a `throw new Error('should have thrown')`
inside `try` is caught by its own `catch`:

```ts
// ✗ the comment sits above try; the expects in catch have none
try {
  await summarizeFindings(llm, 'm', findings);
  throw new Error('should have thrown');
} catch (err) {
  expect(err).toBeInstanceOf(SummaryError);
}

// ✓ one promise, each rejection fact commented directly above its expect
const result = summarizeFindings(llm, 'm', findings);
// a provider failure is wrapped in SummaryError
await expect(result).rejects.toBeInstanceOf(SummaryError);
// the wrapper keeps the provider error as its cause
await expect(result).rejects.toMatchObject({ cause: providerError });
```

**Final pass, before you reply:** go through the file top to bottom and, for every line containing
`expect(`, look at the line directly above it. It must be a `//` behaviour comment, or another
`expect` on the same fact under that comment. If it is code, a blank line or `it(`, add or move the
comment.

## Checklist before finishing

- [ ] Clock frozen wherever time is read; real timers restored; time thresholds pinned at and just under the limit.
- [ ] `afterEach` undoes mocks, globals, envs, apps, temp files.
- [ ] Doubles only at I/O boundaries; own code runs for real.
- [ ] Language model only through a fake, with fixed fixtures.
- [ ] No snapshot of dynamic output.
- [ ] Every assertion has a behaviour comment on the line directly above it (not at the top of the test, not above the act line): checked with the final pass from section 6.
- [ ] The test fails if the behaviour is removed (name the regression).
- [ ] Ran the new tests, then the module's test suite and type check, with the project's own commands.
