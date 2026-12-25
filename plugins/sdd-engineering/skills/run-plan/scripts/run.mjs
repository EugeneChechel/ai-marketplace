#!/usr/bin/env node
// Does the routine steps of run-plan, so that Claude does not spend tokens on them: checks the
// starting conditions, keeps the state, runs the project's checks, and saves agent reports.
// It never commits, approves, or decides anything.
//
// Usage: node run.mjs <command>
//   inspect <plan> [--run-dir <dir>]             report what stops the run or needs an answer
//   start <plan> --check <command>... [--run-dir <dir>] [--max-rounds N] [--no-checkpoints]
//   check <run-dir>                              run the checks and compare them with the baseline
//   save <run-dir> <agent> [--what <label>] [--stdin]   save the agent's last report
//   stage <run-dir> <stage> [--parts <text>] [--round N] [--accept <text>]... [--skip <text>]...
//   status <run-dir> plan|spec <status>          change a status line
//   final <run-dir>                              say what the final verification can carry over
//
// Exit code: 0 done, 1 stopped or a check failed that passed in the baseline, 2 wrong usage.
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  appendFileSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, readlinkSync, realpathSync,
  statSync, writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import { parseArgs } from "node:util";

const AGENTS = {
  implementer: "sdd-engineering:implementer",
  "plan-verifier": "sdd-engineering:plan-verifier",
  "architecture-reviewer": "architecture-review:architecture-reviewer",
};
const NEXT_STATUS = { plan: { approved: "implemented", implemented: "verified" }, spec: { approved: "implemented" } };
const MAX_LINES = 200;
const SECRET = /AKIA[0-9A-Z]{16}|gh[pousr]_\w{30,}|github_pat_\w{30,}|sk-[\w-]{20,}|xox[abprs]-[\w-]{10,}|eyJ[\w-]{10,}\.[\w.-]+|(?<=:\/\/)[^\s/@:]+:[^\s/@]+(?=@)/g;
const ANSI = /\u001b\[[0-9;?]*[A-Za-z]/g;

class Stop extends Error {
  constructor(message, code = 1) {
    super(message);
    this.code = code;
  }
}

const hash = (text) => createHash("sha256").update(text).digest("hex").slice(0, 16);
const git = (...args) =>
  execFileSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: 1e9, stdio: ["ignore", "pipe", "pipe"] });
const gitOk = (...args) => spawnSync("git", args, { cwd: root }).status === 0;
const fromRoot = (path) => relative(root, resolve(path)).split(sep).join("/");

let root;
try {
  root = execFileSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  process.chdir(realpathSync(process.cwd()));
  root = realpathSync(root);
} catch {
  console.error("STOP: this is not a Git repository. The workflow needs diffs.");
  process.exit(1);
}

// ---------- plan and spec ----------

const statusOf = (text) => /^Status:[ \t]*(.+?)[ \t]*$/m.exec(text)?.[1];

/** A hash that ignores the status line and ticked boxes, which the run itself changes. */
const contentHash = (path) =>
  hash(readFileSync(join(root, path), "utf8").replace(/^Status:.*$/m, "Status:").replace(/^(\s*- \[)[xX]\]/gm, "$1 ]"));

function readPlan(argument) {
  if (!argument) throw new Stop("name the plan", 2);
  const plan = fromRoot(argument);
  if (plan.startsWith("..") || !existsSync(join(root, plan))) throw new Stop(`no plan at ${argument} in this repository`);
  const text = readFileSync(join(root, plan), "utf8");
  const line = /^Spec:[ \t]*(.*)$/m.exec(text)?.[1] ?? "";
  const named = /[^\s`()[\]]+\.md/.exec(line)?.[0];
  if (named && !existsSync(join(root, named))) throw new Stop(`the plan names a spec that does not exist: ${named}`);
  return {
    plan,
    spec: named ?? null,
    status: statusOf(text),
    slug: basename(plan, ".md").replace(/^\d{4}-\d{2}-\d{2}-/, ""),
  };
}

// ---------- code ----------

const list = (...args) => git(...args, "-z").split("\0").filter(Boolean);
const inside = (path, dir) => path === dir || path.startsWith(`${dir}/`);

/** Identifies the code as it is on disk, committed or not, without the plan, spec, and run directory. */
function fingerprint({ plan, spec }, runDir) {
  const digest = createHash("sha256");
  for (const path of [...new Set(list("ls-files", "--cached", "--others", "--exclude-standard"))].sort()) {
    if (path === plan || path === spec || inside(path, runDir)) continue;
    const file = join(root, path);
    const info = lstatSync(file, { throwIfNoEntry: false });
    if (!info) continue;
    let content;
    if (info.isSymbolicLink()) content = readlinkSync(file);
    else if (info.isDirectory())
      content = execFileSync("git", ["-C", file, "rev-parse", "HEAD"]) + execFileSync("git", ["-C", file, "status", "--porcelain"]);
    else content = readFileSync(file);
    digest.update(`${path}\0${info.mode & 0o111 ? "x" : "-"}\0${createHash("sha256").update(content).digest("hex")}\n`);
  }
  return digest.digest("hex").slice(0, 16);
}

function defaultBranch() {
  const remote = spawnSync("git", ["symbolic-ref", "--short", "refs/remotes/origin/HEAD"], { cwd: root, encoding: "utf8" });
  if (remote.status === 0) return [remote.stdout.trim().replace(/^origin\//, "")];
  return ["main", "master"];
}

// ---------- state ----------

const stateFile = (runDir) => join(root, runDir, "state.json");

function load(argument) {
  if (!argument) throw new Stop("name the run directory", 2);
  const runDir = fromRoot(argument);
  if (!existsSync(stateFile(runDir))) throw new Stop(`no state in ${argument}. Use \`start\` first.`);
  if (isTracked(runDir)) throw new Stop(`Git tracks ${runDir}, so its state did not come from your run. Do not use it.`);
  return { runDir, state: JSON.parse(readFileSync(stateFile(runDir), "utf8")) };
}

const isTracked = (runDir) => !runDir.startsWith("..") && list("ls-files", "--", runDir).length > 0;
const store = (runDir, state) => writeFileSync(stateFile(runDir), `${JSON.stringify(state, null, 2)}\n`);

function changedDocuments(state) {
  return ["plan", "spec"].filter(
    (kind) => state[kind] && (!existsSync(join(root, state[kind])) || contentHash(state[kind]) !== state.hashes[kind]),
  );
}

/** Refuses to continue when what the user approved has changed. */
function requireApproved(state) {
  for (const kind of changedDocuments(state))
    throw new Stop(`the ${kind} ${state[kind]} changed after approval. Show the user the difference and ask for approval again.`);
}

/** Writes the next numbered file of the run and returns its path. */
function write(runDir, name, text) {
  const dir = join(root, runDir);
  const last = Math.max(-1, ...readdirSync(dir).map((file) => Number(/^(\d+)-/.exec(file)?.[1] ?? -1)));
  const path = `${runDir}/${String(last + 1).padStart(2, "0")}-${name}.md`;
  writeFileSync(join(root, path), `${text.trim().replace(SECRET, "[redacted]")}\n`, { flag: "wx" });
  return path;
}

// ---------- commands ----------

function inspect([argument], options) {
  const info = readPlan(argument);
  const runDir = fromRoot(options["run-dir"] ?? join(root, ".sdd/runs", info.slug));
  const stops = [];
  const asks = [];
  const branch = git("branch", "--show-current").trim();
  const resuming = existsSync(stateFile(runDir));

  if (!info.status) stops.push("the plan has no `Status:` line.");
  else if (info.status === "verified") stops.push("the plan is already verified. The run is finished.");
  else if (info.status !== "approved" && !(info.status === "implemented" && resuming))
    stops.push(`the plan has status "${info.status}". The user must approve it first.`);
  if (!gitOk("rev-parse", "HEAD")) stops.push("the repository has no commit yet.");
  if (isTracked(runDir)) stops.push(`Git tracks files in ${runDir}. They came with the repository, not from your run.`);
  if (!branch) asks.push("HEAD is detached. Create a feature branch.");
  else if (defaultBranch().includes(branch)) asks.push(`"${branch}" is the default branch. Create a feature branch.`);

  console.log(`Plan: ${info.plan} (${info.status}) · Spec: ${info.spec ?? "none"} · Branch: ${branch || "none"} · Run directory: ${runDir}`);
  // --untracked-files=all lists files, not directories. A renamed file is followed by its old path.
  const dirty = list("status", "--porcelain", "--untracked-files=all", "--no-renames")
    .map((line) => line.slice(3))
    .filter((path) => !inside(path, runDir));
  const documents = dirty.filter((path) => path === info.plan || path === info.spec);
  const others = dirty.filter((path) => !documents.includes(path));
  if (documents.length) console.log(`Uncommitted plan or spec: ${documents.join(", ")}`);

  if (resuming && !stops.length) {
    const { state } = load(join(root, runDir));
    if (state.plan !== info.plan) stops.push(`${runDir} belongs to another plan: ${state.plan}.`);
    for (const kind of changedDocuments(state))
      asks.push(`the ${kind} changed after approval. Show the difference and ask for approval again, then use \`start --restart\`.`);
    if (state.code !== fingerprint(state, runDir)) asks.push(`the code changed since the stage "${state.stage}" was recorded.`);
    console.log(`RESUME: confirm the stage and check commands with the user.\n${JSON.stringify(state, null, 2)}`);
  } else if (others.length) {
    asks.push(`other uncommitted changes: ${others.slice(0, 20).join(", ")}${others.length > 20 ? ` and ${others.length - 20} more` : ""}`);
  }
  if (!resuming && existsSync(join(root, runDir, "state.md")))
    asks.push(`${runDir}/state.md is from version 1.0.0 and cannot be resumed. Start again, or use another --run-dir.`);

  for (const line of stops) console.log(`STOP: ${line}`);
  for (const line of asks) console.log(`ASK: ${line}`);
  if (!stops.length && !asks.length) console.log("READY");
  return stops.length ? 1 : 0;
}

function start([argument], options) {
  const info = readPlan(argument);
  const runDir = fromRoot(options["run-dir"] ?? join(root, ".sdd/runs", info.slug));
  const checks = options.check ?? [];
  const maxRounds = Number(options["max-rounds"] ?? 3);
  if (!checks.length) throw new Stop("name at least one --check", 2);
  if (!Number.isInteger(maxRounds) || maxRounds < 0) throw new Stop("--max-rounds needs a whole number", 2);
  if (info.status !== "approved") throw new Stop(`the plan has status "${info.status}", not "approved".`);
  if (isTracked(runDir)) throw new Stop(`Git tracks files in ${runDir}. Use another --run-dir.`);
  if (existsSync(stateFile(runDir)) && !options.restart)
    throw new Stop(`${runDir} already has a run. Resume it, or use --restart after the user agrees.`);
  const checkpoints = !options["no-checkpoints"];
  if (checkpoints && list("status", "--porcelain", "--", ...[info.plan, info.spec].filter(Boolean)).length)
    throw new Stop("commit the plan and spec first.");

  mkdirSync(join(root, runDir), { recursive: true });
  ignore(runDir);
  const state = {
    plan: info.plan,
    spec: info.spec,
    hashes: { plan: contentHash(info.plan), spec: info.spec && contentHash(info.spec) },
    base: git("rev-parse", "HEAD").trim(),
    checkpoints,
    maxRounds,
    round: 0,
    directory: relative(root, process.cwd()) || ".",
    checks,
    baseline: null,
    stage: "implement",
    parts: "",
    checkpoint: git("rev-parse", "HEAD").trim(),
    code: "",
    reports: [],
    accepted: [],
    skipped: [],
  };
  state.baseline = runChecks(runDir, state, "checks-baseline");
  state.code = fingerprint(state, runDir);
  store(runDir, state);
  console.log(`Run directory: ${runDir} · Base: ${state.base}`);
  return 0;
}

/** Keeps the run directory out of Git without changing .gitignore. */
function ignore(runDir) {
  if (runDir.startsWith("..") || gitOk("check-ignore", "-q", `${runDir}/state.json`)) return;
  const exclude = resolve(root, git("rev-parse", "--git-path", "info/exclude").trim());
  mkdirSync(dirname(exclude), { recursive: true });
  appendFileSync(exclude, `\n/${runDir.startsWith(".sdd/runs/") ? ".sdd/runs" : runDir}/\n`);
}

function runChecks(runDir, state, name) {
  const results = {};
  const sections = [];
  const summary = [];
  for (const command of state.checks) {
    const { status, signal, stdout, stderr } = spawnSync(command, {
      cwd: join(root, state.directory), shell: true, encoding: "utf8", maxBuffer: 1e9, stdio: ["ignore", "pipe", "pipe"],
    });
    const code = status ?? signal ?? "not started";
    const lines = `${stdout ?? ""}${stderr ?? ""}`.replace(ANSI, "").trimEnd().split("\n");
    const cut = lines.length - MAX_LINES;
    const shown = cut > 0 ? [...lines.slice(0, 50), `[… ${cut} lines left out …]`, ...lines.slice(50 + cut)] : lines;
    results[command] = code;
    const isNew = code !== 0 && state.baseline?.[command] === 0;
    summary.push(`${command}: exit ${code}${isNew ? " (NEW FAILURE, passed in the baseline)" : ""}`);
    if (code !== 0) summary.push(...lines.slice(-30).map((line) => `  ${line}`));
    sections.push(`## \`${command}\`\nDirectory: ${state.directory}\nExit code: ${code}\n\n~~~~\n${shown.join("\n")}\n~~~~`);
  }
  const head = git("rev-parse", "HEAD").trim();
  const path = write(runDir, name, `# Checks\nCommit: ${head} · Code: ${fingerprint(state, runDir)}\n\n${sections.join("\n\n")}`);
  console.log(`${summary.join("\n").replace(SECRET, "[redacted]")}\nSaved: ${path}`);
  return results;
}

function check([argument]) {
  const { runDir, state } = load(argument);
  requireApproved(state);
  const results = runChecks(runDir, state, "checks");
  return state.checks.some((command) => results[command] !== 0 && state.baseline[command] === 0) ? 1 : 0;
}

/** Finds the last report of an agent in the transcripts of this session. */
function lastReport(agent, saved) {
  const session = process.env.CLAUDE_CODE_SESSION_ID;
  const byHand = "Save the report with --stdin instead.";
  if (!session || !/^[\w-]+$/.test(session)) throw new Stop(`the session is unknown. ${byHand}`);
  const projects = join(process.env.CLAUDE_CONFIG_DIR || join(homedir(), ".claude"), "projects");
  const found = [];
  for (const project of existsSync(projects) ? readdirSync(projects) : []) {
    const dir = join(projects, project, session, "subagents");
    if (!existsSync(dir)) continue;
    for (const file of readdirSync(dir).filter((name) => name.endsWith(".meta.json"))) {
      const transcript = join(dir, file.replace(/\.meta\.json$/, ".jsonl"));
      if (JSON.parse(readFileSync(join(dir, file), "utf8")).agentType === AGENTS[agent] && existsSync(transcript))
        found.push({ id: basename(transcript, ".jsonl"), transcript, time: statSync(transcript).mtimeMs });
    }
  }
  const latest = found.sort((a, b) => b.time - a.time)[0];
  if (!latest) throw new Stop(`no transcript of ${agent} in this session. ${byHand}`);
  if (saved.some(({ id }) => id === latest.id)) throw new Stop(`the last report of ${agent} is already saved. ${byHand}`);

  const messages = readFileSync(latest.transcript, "utf8").split("\n").filter(Boolean).flatMap((line) => {
    try {
      const row = JSON.parse(line);
      return row.type === "assistant" ? [row.message] : [];
    } catch {
      return [];
    }
  });
  const handback = messages.at(-1)?.content?.find?.(({ type, name }) => type === "tool_use" && name === "SubagentHandback")
    ?? messages.at(-2)?.content?.find?.(({ type, name }) => type === "tool_use" && name === "SubagentHandback");
  // One message can be stored as several rows, one for each part.
  const final = messages.filter(({ id }) => id === messages.at(-1)?.id);
  const text = handback?.input?.message
    ?? (final.at(-1)?.stop_reason === "end_turn"
      ? final.flatMap(({ content }) => content).filter(({ type }) => type === "text").map((part) => part.text).join("\n")
      : "");
  if (!text.trim()) throw new Stop(`${agent} has no finished report. ${byHand}`);
  return { id: latest.id, text };
}

function save([argument, agent], options) {
  const { runDir, state } = load(argument);
  if (!agent || !/^[\w-]+$/.test(`${agent}${options.what ?? ""}`)) throw new Stop("name the agent; labels use letters, digits, and hyphens", 2);
  if (!options.stdin && !AGENTS[agent]) throw new Stop(`use --stdin for "${agent}". Known agents: ${Object.keys(AGENTS).join(", ")}`, 2);
  const { id, text } = options.stdin ? { id: null, text: readFileSync(0, "utf8") } : lastReport(agent, state.reports);
  if (!text.trim()) throw new Stop("the report is empty", 2);
  const path = write(runDir, options.what ? `${agent}-${options.what}` : agent, text);
  state.reports.push({
    path, agent, what: options.what ?? null, id, code: fingerprint(state, runDir),
    documents: hash(`${contentHash(state.plan)}${state.spec ? contentHash(state.spec) : ""}`),
  });
  store(runDir, state);
  console.log(`Saved: ${path}`);
  return 0;
}

function stage([argument, name], options) {
  const { runDir, state } = load(argument);
  if (!name) throw new Stop("name the stage", 2);
  requireApproved(state);
  const round = Number(options.round ?? state.round);
  if (!Number.isInteger(round)) throw new Stop("--round needs a whole number", 2);
  Object.assign(state, {
    stage: name, round, parts: options.parts ?? state.parts,
    accepted: [...state.accepted, ...(options.accept ?? [])], skipped: [...state.skipped, ...(options.skip ?? [])],
    checkpoint: git("rev-parse", "HEAD").trim(), code: fingerprint(state, runDir),
  });
  store(runDir, state);
  console.log(`Stage: ${name} · Round: ${round} of ${state.maxRounds} · Range: ${state.checkpoints ? `${state.base}...HEAD` : "working-tree"}`);
  return 0;
}

function status([argument, kind, next]) {
  const { state } = load(argument);
  if (!NEXT_STATUS[kind] || !next) throw new Stop("use: status <run-dir> plan|spec <status>", 2);
  if (!state[kind]) throw new Stop(`the run has no ${kind}`);
  requireApproved(state);
  const file = join(root, state[kind]);
  const text = readFileSync(file, "utf8");
  const current = statusOf(text);
  if (current !== next) {
    if (NEXT_STATUS[kind][current] !== next) throw new Stop(`the ${kind} cannot go from "${current}" to "${next}".`);
    writeFileSync(file, text.replace(/^Status:.*$/m, `Status: ${next}`));
  }
  console.log(`${state[kind]}: ${next}`);
  return 0;
}

function final([argument]) {
  const { runDir, state } = load(argument);
  requireApproved(state);
  const previous = state.reports.filter(({ agent, what }) => agent === "plan-verifier" && what?.startsWith("completeness")).at(-1);
  const documents = hash(`${contentHash(state.plan)}${state.spec ? contentHash(state.spec) : ""}`);
  // Only a report that came straight from the transcript can be carried over.
  const same = previous?.id && previous.code === fingerprint(state, runDir) && previous.documents === documents;
  console.log(same ? `Previous report: \`${previous.path}\`. Delta: none.` : "FULL: the code changed since the completeness pass, or its report is not usable. Check every item.");
  return 0;
}

const COMMANDS = { inspect, start, check, save, stage, status, final };

try {
  const text = { type: "string" };
  const flag = { type: "boolean" };
  const { positionals: [name, ...rest], values } = parseArgs({
    allowPositionals: true,
    options: {
      "run-dir": text, "max-rounds": text, what: text, parts: text, round: text, restart: flag, stdin: flag, "no-checkpoints": flag,
      check: { ...text, multiple: true }, accept: { ...text, multiple: true }, skip: { ...text, multiple: true },
    },
  });
  if (!Object.hasOwn(COMMANDS, name ?? "")) throw new Stop(`use one of: ${Object.keys(COMMANDS).join(", ")}`, 2);
  process.exitCode = COMMANDS[name](rest, values);
} catch (error) {
  const usage = error.code?.startsWith?.("ERR_PARSE_ARGS");
  console.error(`STOP: ${error.message}`);
  process.exitCode = usage ? 2 : Number.isInteger(error.code) ? error.code : 1;
}
