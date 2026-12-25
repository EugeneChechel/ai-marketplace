import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { afterEach, beforeEach, test } from "node:test";

const SCRIPT = resolve(import.meta.dirname ?? ".", "../plugins/sdd-engineering/skills/run-plan/scripts/run.mjs");
const PLAN = "docs/plans/2026-01-15-export.md";
const SPEC = "specs/export.md";
const RUN = ".sdd/runs/export";
const CHECK = "node check.js";
let repo;

const write = (path, text) => {
  mkdirSync(dirname(join(repo, path)), { recursive: true });
  writeFileSync(join(repo, path), text);
};
const read = (path) => readFileSync(join(repo, path), "utf8");
const git = (...args) => execFileSync("git", args, { cwd: repo, encoding: "utf8" });
const commit = () => {
  git("add", "-A");
  git("commit", "-qm", "change");
};
const state = () => JSON.parse(read(`${RUN}/state.json`));

function run(args, { input, cwd = repo } = {}) {
  const env = { ...process.env, CLAUDE_CONFIG_DIR: join(repo, ".git/config-dir"), CLAUDE_CODE_SESSION_ID: "session-1" };
  const { status, stdout, stderr } = spawnSync("node", [SCRIPT, ...args], { cwd, env, input, encoding: "utf8" });
  return { code: status, out: stdout + stderr };
}
const start = (...args) => run(["start", PLAN, "--check", CHECK, ...args]);

/** Stores an agent transcript the way Claude Code does. */
function transcript(id, agentType, messages, time = 1000) {
  const dir = ".git/config-dir/projects/some-project/session-1/subagents";
  write(`${dir}/agent-${id}.meta.json`, JSON.stringify({ agentType }));
  const file = `${dir}/agent-${id}.jsonl`;
  write(file, messages.map((message) => JSON.stringify({ type: "assistant", message })).join("\n"));
  utimesSync(join(repo, file), time, time);
}
const report = (text, id = "m1") => ({ id, stop_reason: "end_turn", content: [{ type: "text", text }] });

beforeEach(() => {
  repo = mkdtempSync(join(tmpdir(), "run-plan-"));
  git("init", "-q", "-b", "main");
  git("config", "user.email", "test@example.com");
  git("config", "user.name", "Test");
  git("config", "commit.gpgsign", "false");
  write(PLAN, `# Plan: Export\nStatus: approved\nSpec: ${SPEC}\n\n- [ ] DoD-1 works\n`);
  write(SPEC, "# Spec: Export\nStatus: approved\n\n- [ ] AC-1 works\n");
  write("check.js", 'console.log("fine");\n');
  commit();
  git("switch", "-qc", "feature");
});
afterEach(() => rmSync(repo, { recursive: true, force: true }));

test("inspect: a clean approved plan on a feature branch is ready", () => {
  const { code, out } = run(["inspect", PLAN]);
  assert.equal(code, 0);
  assert.match(out, /READY/);
  assert.equal(existsSync(join(repo, ".sdd")), false);
});

test("inspect: stops for a draft or verified plan", () => {
  for (const status of ["draft", "verified", "implemented"]) {
    write(PLAN, read(PLAN).replace(/^Status:.*$/m, `Status: ${status}`));
    const { code, out } = run(["inspect", PLAN]);
    assert.equal(code, 1, status);
    assert.match(out, /STOP/);
  }
});

test("inspect: asks about the default branch and other changes", () => {
  git("switch", "-q", "main");
  write("new file.js", "");
  const { code, out } = run(["inspect", PLAN]);
  assert.equal(code, 0);
  assert.match(out, /ASK: "main" is the default branch/);
  assert.match(out, /ASK: other uncommitted changes: new file\.js/);
  assert.doesNotMatch(out, /READY/);
});

test("inspect: rejects a state that came with the repository", () => {
  write(`${RUN}/state.json`, "{}");
  git("add", "-f", RUN);
  commit();
  const { code, out } = run(["inspect", PLAN]);
  assert.equal(code, 1);
  assert.match(out, /STOP: Git tracks files/);
  assert.equal(run(["check", RUN]).code, 1);
  assert.equal(start("--restart").code, 1);
});

test("a directory without Git stops", () => {
  const dir = mkdtempSync(join(tmpdir(), "no-git-"));
  const { code, out } = run(["inspect", PLAN], { cwd: dir });
  rmSync(dir, { recursive: true });
  assert.equal(code, 1);
  assert.match(out, /not a Git repository/);
});

test("start: records the run, the baseline, and hides the run directory from Git", () => {
  const { code, out } = start("--max-rounds", "2");
  assert.equal(code, 0, out);
  assert.deepEqual(state().baseline, { [CHECK]: 0 });
  assert.equal(state().maxRounds, 2);
  assert.equal(state().base, git("rev-parse", "HEAD").trim());
  assert.match(read(`${RUN}/00-checks-baseline.md`), /Exit code: 0[^]*fine/);
  assert.equal(git("status", "--short"), "");
  assert.equal(start().code, 1, "a second start needs --restart");
});

test("start: needs an approved, committed plan and a check", () => {
  assert.equal(run(["start", PLAN]).code, 2);
  write(SPEC, `${read(SPEC)}more\n`);
  assert.match(start().out, /commit the plan and spec first/);
  assert.equal(start("--no-checkpoints").code, 0);
});

test("check: separates new failures from old ones and hides secrets", () => {
  start();
  write("check.js", 'console.error("token ghp_" + "a".repeat(36)); process.exit(3);\n');
  const { code, out } = run(["check", RUN]);
  assert.equal(code, 1);
  assert.match(out, /exit 3 \(NEW FAILURE/);
  assert.match(out, /\[redacted\]/);
  assert.doesNotMatch(out + read(`${RUN}/01-checks.md`), /ghp_a/);

  commit();
  start("--restart");
  assert.equal(run(["check", RUN]).code, 0, "failed in the baseline too");
});

test("check: shortens long output and says so", () => {
  write("check.js", "for (let i = 1; i <= 1000; i++) console.log(`line ${i}`);\n");
  commit();
  start();
  const text = read(`${RUN}/00-checks-baseline.md`);
  assert.match(text, /line 50\n\[… 800 lines left out …\]\nline 851\n/);
  assert.match(text, /line 1000/);
});

test("check: runs in the directory of the start", () => {
  write("app/check.js", 'console.log("inner");\n');
  commit();
  run(["start", `../${PLAN}`, "--check", CHECK], { cwd: join(repo, "app") });
  assert.match(read(`${RUN}/00-checks-baseline.md`), /Directory: app[^]*inner/);
});

test("save: copies the newest report of the agent, word for word", () => {
  start();
  transcript("a", "sdd-engineering:implementer", [report("old")], 1000);
  transcript("b", "sdd-engineering:implementer", [report("ignored", "m0"), report("# Report\n`$HOME` 'x'", "m1")], 2000);
  transcript("c", "sdd-engineering:plan-verifier", [report("other agent")], 3000);
  transcript("d", "evil:implementer", [report("other plugin")], 4000);
  const { code, out } = run(["save", RUN, "implementer", "--what", "steps-1-2"]);
  assert.equal(code, 0, out);
  assert.equal(read(`${RUN}/01-implementer-steps-1-2.md`), "# Report\n`$HOME` 'x'\n");
  assert.match(run(["save", RUN, "implementer"]).out, /already saved/);
});

test("save: reads a handed-back report and joins split messages", () => {
  start();
  transcript("a", "sdd-engineering:implementer", [
    { id: "m1", content: [{ type: "tool_use", name: "SubagentHandback", input: { message: "handed back" } }] },
    report("done", "m2"),
  ]);
  run(["save", RUN, "implementer"]);
  assert.equal(read(`${RUN}/01-implementer.md`), "handed back\n");
  transcript("b", "sdd-engineering:plan-verifier", [report("one"), report("two")]);
  run(["save", RUN, "plan-verifier"]);
  assert.equal(read(`${RUN}/02-plan-verifier.md`), "one\ntwo\n");
});

test("save: refuses an unfinished or missing report, and accepts text by hand", () => {
  start();
  assert.match(run(["save", RUN, "implementer"]).out, /no transcript/);
  transcript("a", "sdd-engineering:implementer", [{ id: "m1", stop_reason: "tool_use", content: [{ type: "text", text: "Reading" }] }]);
  assert.match(run(["save", RUN, "implementer"]).out, /no finished report/);
  assert.equal(run(["save", RUN, "findings", "--what", "../x", "--stdin"], { input: "x" }).code, 2);
  assert.equal(run(["save", RUN, "findings", "--what", "round0", "--stdin"], { input: "| ID |" }).code, 0);
  assert.equal(read(`${RUN}/01-findings-round0.md`), "| ID |\n");
});

test("status: moves only forward and keeps the approval valid", () => {
  start();
  assert.equal(run(["status", RUN, "plan", "verified"]).code, 1);
  assert.equal(run(["status", RUN, "plan", "implemented"]).code, 0);
  assert.match(read(PLAN), /^Status: implemented$/m);
  write(PLAN, read(PLAN).replace("[ ]", "[x]"));
  assert.equal(run(["stage", RUN, "completeness"]).code, 0);
  assert.equal(run(["status", RUN, "spec", "verified"]).code, 1);
});

test("a plan or spec that changed after approval stops the run", () => {
  start();
  write(SPEC, `${read(SPEC)}- [ ] AC-2 more\n`);
  for (const args of [["check", RUN], ["stage", RUN, "review"], ["final", RUN], ["status", RUN, "plan", "implemented"]]) {
    const { code, out } = run(args);
    assert.equal(code, 1, args[0]);
    assert.match(out, /changed after approval/);
  }
  assert.match(run(["inspect", PLAN]).out, /ASK: the spec changed after approval/);
});

test("resume: shows the state, and asks when the code changed", () => {
  start();
  run(["stage", RUN, "fix", "--round", "1", "--parts", "1-2 done", "--accept", "AR-2: later", "--skip", "security-review: unavailable"]);
  const { out } = run(["inspect", PLAN]);
  assert.match(out, /RESUME[^]*"stage": "fix"[^]*AR-2: later[^]*security-review/);
  assert.doesNotMatch(out, /ASK/);
  write("check.js", "\n");
  assert.match(run(["inspect", PLAN]).out, /ASK: the code changed since/);
});

test("final: carries results over only when code, plan, and spec are the same", () => {
  start();
  assert.match(run(["final", RUN]).out, /^FULL/);
  write("src.js", "1\n");
  transcript("a", "sdd-engineering:plan-verifier", [report("COMPLETE")]);
  run(["save", RUN, "plan-verifier", "--what", "completeness"]);
  const carried = /Previous report: `\.sdd\/runs\/export\/01-plan-verifier-completeness\.md`\. Delta: none\./;
  assert.match(run(["final", RUN]).out, carried);
  run(["status", RUN, "plan", "implemented"]);
  commit();
  assert.match(run(["final", RUN]).out, carried, "a commit or a status does not change the code");
  write("src.js", "2\n");
  assert.match(run(["final", RUN]).out, /^FULL/);
  write("src.js", "1\n");
  write("extra.js", "");
  assert.match(run(["final", RUN]).out, /^FULL/, "a new file");
});

test("final: does not carry over a report that was typed by hand", () => {
  start();
  run(["save", RUN, "plan-verifier", "--what", "completeness", "--stdin"], { input: "COMPLETE" });
  assert.match(run(["final", RUN]).out, /^FULL/);
});
