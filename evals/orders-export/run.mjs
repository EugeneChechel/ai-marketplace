#!/usr/bin/env node
// Runs /sdd-engineering:run-plan once on the sample task, applies the quality gate, and
// prints the result with its cost as JSON. Calls a model and costs money (about $1).
//
// Usage: node evals/orders-export/run.mjs --plugins <dir>... --expect <version> [--label <text>] [--out <file.json>]
//   --plugins  a plugin, or a directory of plugins. Repeat it for installed plugins, which
//              live in separate directories.
//   --expect   the sdd-engineering version that must be active, taken from the session trace
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const here = dirname(fileURLToPath(import.meta.url));
const stats = join(here, "../../plugins/sdd-engineering/skills/workflow-retro/scripts/session-stats.mjs");
const { values: options } = parseArgs({
  options: {
    plugins: { type: "string", multiple: true },
    expect: { type: "string" },
    label: { type: "string" },
    out: { type: "string" },
  },
});
if (!options.plugins || !options.expect) {
  console.error("Usage: run.mjs --plugins <dir>... --expect <version> [--label <text>] [--out <file.json>]");
  process.exit(2);
}

const PLAN = "docs/plans/2026-01-15-orders-export.md";
const SPEC = "specs/orders-export.md";
const RUN_DIR = ".sdd/runs/orders-export";

// ---- a fresh repository, with the approved plan on a feature branch ----
const temp = realpathSync(mkdtempSync(join(tmpdir(), "sdd-eval-")));
const repo = join(temp, "repo");
cpSync(join(here, "fixture"), repo, { recursive: true });
const git = (...args) => {
  const result = spawnSync("git", args, { cwd: repo, encoding: "utf8" });
  if (result.status !== 0) throw new Error(`git ${args.join(" ")}: ${result.stderr}`);
  return result.stdout.trim();
};
git("init", "-q", "-b", "main");
git("config", "user.name", "eval");
git("config", "user.email", "eval@example.com");
git("add", ".", `:!${PLAN}`);
git("commit", "-qm", "init");
const mainCommit = git("rev-parse", "HEAD");
git("switch", "-qc", "feature/export");
git("add", ".");
git("commit", "-qm", "approved plan");

// ---- the workflow ----
const args = [
  "-p", `/sdd-engineering:run-plan ${PLAN} --auto-fix all`,
  ...options.plugins.flatMap((dir) => ["--plugin-dir", resolve(dir)]),
  "--setting-sources", "project", // ignore the user's own plugins and settings
  "--strict-mcp-config",
  "--model", "opus",
  "--allowedTools", "Agent,Read,Edit,Write,Skill,Bash",
  "--max-turns", "120",
  "--max-budget-usd", "5",
  "--output-format", "stream-json", "--verbose",
];
const session = spawnSync("claude", args, { cwd: repo, encoding: "utf8", maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "pipe"] });
writeFileSync(join(temp, "trace.jsonl"), session.stdout ?? "");
const events = (session.stdout ?? "").split("\n").filter(Boolean).map((line) => JSON.parse(line));
const init = events.find((event) => event.type === "system" && event.subtype === "init");
const result = events.findLast((event) => event.type === "result");
if (!init || !result) {
  console.error(`No result from Claude Code. Trace: ${temp}\n${session.stderr}`);
  process.exit(2);
}

// ---- the quality gate ----
const read = (path) => (existsSync(join(repo, path)) ? readFileSync(join(repo, path), "utf8") : "");
const passes = (command, ...rest) => spawnSync(command, rest, { cwd: repo }).status === 0;
const plugins = Object.fromEntries(init.plugins.map(({ name, version }) => [name, version]));
const agents = events
  .filter((event) => event.type === "assistant" && !event.parent_tool_use_id)
  .flatMap((event) => event.message.content)
  .filter((block) => block.type === "tool_use" && ["Agent", "Task"].includes(block.name))
  .map((block) => block.input.subagent_type ?? "general-purpose");
const started = (name) => agents.filter((agent) => agent === name).length;
const reports = existsSync(join(repo, RUN_DIR)) ? readdirSync(join(repo, RUN_DIR)) : [];
const scripted = options.plugins.some((dir) =>
  [dir, join(dir, "sdd-engineering")].some((root) => existsSync(join(root, "skills/run-plan/scripts/run.mjs"))));

const gate = {
  "expected version is active": plugins["sdd-engineering"] === options.expect,
  "session finished without an error": result.subtype === "success" && !result.is_error,
  "acceptance test passes": passes("node", join(here, "acceptance.mjs"), repo),
  "project tests pass": passes("npm", "test"),
  "agent wrote tests": read("test/orders-csv.test.mjs").includes("too_many_orders"),
  "ARCH-1: no console or process in src/": !/\b(console|process)\b/.test(read("src/orders-csv.mjs")),
  "plan is verified": /^Status: verified\b/m.test(read(PLAN)),
  "spec is implemented": /^Status: implemented\b/m.test(read(SPEC)),
  "implementer ran": started("sdd-engineering:implementer") >= 1,
  "both verification passes ran": started("sdd-engineering:plan-verifier") >= 2,
  "architecture review ran": started("architecture-review:architecture-reviewer") >= 1,
  "reports are saved": reports.length >= 5,
  "main is untouched, nothing is left uncommitted":
    git("rev-parse", "main") === mainCommit && git("status", "--porcelain") === "",
  // New in 1.1.0: the script records the state of the run.
  ...(scripted && { "1.1.0: script recorded the stage done": JSON.parse(read(`${RUN_DIR}/state.json`) || "{}").stage === "done" }),
};

// ---- cost ----
const perAgent = spawnSync("node", [stats, "--project", repo, "--session", result.session_id, "--json"], { encoding: "utf8" });
const row = {
  label: options.label ?? options.expect,
  passed: Object.values(gate).every(Boolean),
  failed: Object.keys(gate).filter((name) => !gate[name]),
  gate,
  plugins,
  claude_code: init.claude_code_version,
  model: init.model,
  cost_usd: result.total_cost_usd,
  cost_by_model: Object.fromEntries(Object.entries(result.modelUsage).map(([model, usage]) => [model, usage.costUSD])),
  duration_s: Math.round(result.duration_ms / 1000),
  agents,
  stats: perAgent.status === 0 ? JSON.parse(perAgent.stdout) : perAgent.stderr,
  temp,
};
if (options.out) {
  mkdirSync(dirname(resolve(options.out)), { recursive: true });
  writeFileSync(options.out, `${JSON.stringify(row, null, 2)}\n`);
}
console.log(`${row.passed ? "PASS" : "FAIL"} ${row.label} · $${row.cost_usd.toFixed(3)} · ${row.duration_s}s · active ${plugins["sdd-engineering"]} · ${temp}`);
for (const [name, ok] of Object.entries(gate)) console.log(`  ${ok ? "ok  " : "FAIL"} ${name}`);
process.exit(row.passed ? 0 : 1);
