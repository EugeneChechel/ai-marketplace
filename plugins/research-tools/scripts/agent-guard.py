#!/usr/bin/env python3
"""PreToolUse hook that limits what this plugin's own agents can change.

Claude Code ignores `hooks` and `permissionMode` in plugin agents, so the plugin
registers this hook for every session. It acts only when `agent_type` names an
agent of this plugin, and lets every other call through.

Exit 0 allows the call. Exit 2 blocks it and shows the reason to the agent.
An internal error blocks the call for this plugin's agents only. agent-guard.sh
starts this script and does the same when Python is missing.

This is a guard rail against mistakes, not a sandbox.

The same file ships in every plugin that has agents. Edit one copy, then run
`python3 scripts/check-plugins.py --sync-guard` in the marketplace repository.
"""
import fnmatch
import ipaddress
import json
import os
import re
import sys
from pathlib import Path
from urllib.parse import urlsplit

ROLES = {
    "researcher": "readonly",
    "architecture-reviewer": "readonly",
    "implementation-planner": "readonly",
    "plan-verifier": "readonly",
    "spec-creator": "spec-writer",
    "implementer": "implementer",
}

PLUGIN_ROOT = Path(__file__).resolve().parent.parent
LINTER = PLUGIN_ROOT / "skills" / "spec-writing" / "scripts" / "lint-spec.mjs"
FILE_TOOLS = {"Edit", "Write", "MultiEdit", "NotebookEdit"}

READ_COMMANDS = {
    "[", "basename", "cat", "cd", "cmp", "comm", "cut", "date", "diff", "dirname",
    "du", "echo", "egrep", "false", "fgrep", "find", "git", "grep", "head", "jq",
    "ls", "nl", "printf", "pwd", "readlink", "realpath", "rg", "sed", "sort",
    "stat", "tail", "test", "tr", "tree", "true", "type", "uniq", "wc", "which",
}
GIT_READ = {
    "blame", "branch", "cat-file", "check-ignore", "config", "describe", "diff",
    "diff-tree", "for-each-ref", "grep", "log", "ls-files", "ls-tree", "merge-base",
    "name-rev", "reflog", "remote", "rev-list", "rev-parse", "shortlog", "show",
    "show-ref", "stash", "status", "tag", "worktree",
}
# The implementer may also stage, move, and delete files that its plan names.
GIT_IMPLEMENT = {"add", "mv", "rm"}

# Files that usually hold credentials. Names ending in .example and similar are templates.
SECRET_FILE = re.compile(
    r"\.env(\..+)?|\.envrc|\.netrc|\.npmrc|\.pypirc|\.pgpass|\.git-credentials|\.htpasswd"
    r"|id_(rsa|dsa|ecdsa|ed25519)(_sk)?|.+\.(pem|key|p12|pfx|jks|keystore|kdbx)|credentials\.json"
    r"|service-account.*\.json|\.credentials\.json", re.I)
TEMPLATE_FILE = re.compile(r".+\.(example|sample|template|dist|defaults?)", re.I)
SECRET_DIRS = {".ssh", ".aws", ".gnupg", ".kube", ".azure"}
SECRET_CONFIG = {"gcloud", "gh"}
SECRET_SAMPLES = (".env", ".env.local", ".netrc", ".npmrc", ".ssh", ".aws", ".git-credentials", "id_rsa", "id_ed25519")
SECRET_TEXT = re.compile(
    r"AKIA[0-9A-Z]{16}|gh[pousr]_\w{30,}|github_pat_\w{30,}|sk-[\w-]{20,}|xox[abprs]-[\w-]{10,}"
    r"|AIza[\w-]{30,}|eyJ[\w-]{10,}\.eyJ|PRIVATE KEY")
MAX_URL = 500

SPEC_STATUS = re.compile(r"^Status:[ \t]*(.*?)[ \t]*$", re.M)
SUPERSEDED = re.compile(r"Status: superseded by SPEC-\d{2,}")
SPEC_LISTS = {"README.md", "GLOSSARY.md"}


class Blocked(Exception):
    pass


# ---------- secrets, web, and skills ----------

def is_secret(path, glob=False):
    parts = [p for p in re.split(r"[/\\]", path) if p]
    if not parts:
        return False
    pairs = list(zip(parts, parts[1:]))
    if any(p in SECRET_DIRS for p in parts) or (".docker", "config.json") in pairs or any(
            a == ".config" and b in SECRET_CONFIG for a, b in pairs):
        return True
    name = parts[-1]
    if glob and name[0] in ".i[?{" and re.search(r"[*?\[{]", name) and len(name.strip("*?")) > 0 \
            and any(fnmatch.fnmatchcase(sample, name) for sample in SECRET_SAMPLES):
        return True
    return bool(SECRET_FILE.fullmatch(name)) and not TEMPLATE_FILE.fullmatch(name)


def check_secret_words(words):
    """Check the arguments of one command. `words` starts with the command name."""
    names = [w for w, _ in words]
    search = names[:1] and names[0] in ("grep", "egrep", "fgrep", "rg", "jq") or names[:2] == ["git", "grep"]
    if search and not any(re.match(r"-[a-zA-Z]*[ef]|--(regexp|file)", w) for w in names):
        # The first plain argument is a search pattern such as `item.key`.
        start = 2 if names[0] == "git" else 1
        pattern = next((i for i in range(start, len(words)) if not names[i].startswith("-")), None)
        words = [w for i, w in enumerate(words) if i != pattern]
    for word, quoted in words:
        if quoted and re.search(r"[\s(]", word):
            continue  # Text or code, not a path
        # Also look inside `HEAD:.env`, `--file=.env`, and `@.env`.
        for piece in [word, *re.split(r"[:=@,{}]", word)]:
            if is_secret(piece, glob=not quoted):
                raise Blocked(f"{piece} may hold credentials. If the task needs it, ask the user.")


def check_read_tool(tool, data):
    paths = [data.get("file_path"), data.get("path"), data.get("glob")]
    if tool == "Glob":
        paths.append(data.get("pattern"))
    for path in paths:
        if path and not path.startswith("!") and is_secret(path, glob=True):
            raise Blocked(f"{path} may hold credentials. If the task needs it, ask the user.")


def check_web(tool, data):
    text = data.get("url") if tool == "WebFetch" else data.get("query")
    text = text or ""
    if SECRET_TEXT.search(text):
        raise Blocked("the request contains something that looks like a credential.")
    if tool != "WebFetch":
        return
    if len(text) > MAX_URL:
        raise Blocked(f"the URL is longer than {MAX_URL} characters. Do not send data in a URL.")
    url = urlsplit(text)
    host = (url.hostname or "").rstrip(".").lower()
    if url.scheme != "https" or url.username or url.password:
        raise Blocked("only https URLs without a user name or password are allowed.")
    try:
        ipaddress.ip_address(host)
        numeric = True
    except ValueError:
        numeric = bool(re.fullmatch(r"[\d.]+|0x[\da-f]+", host))
    if numeric or "." not in host or host.endswith((".local", ".internal", ".localhost", ".lan", ".home.arpa")):
        raise Blocked("only public web sites are allowed, not IP addresses or internal hosts.")


def check_skill(data):
    """Skills can run commands while they load, so read-only agents use known plugins only."""
    plugin, colon, _ = (data.get("skill") or "").partition(":")
    if not colon or plugin not in (plugin_name(), "engineering-paved-path"):
        raise Blocked("this agent loads only skills of its own plugin and of engineering-paved-path. "
                      "Read a project skill as a file instead.")


# ---------- shell parsing ----------

def check_expansion(command, i):
    if command[i] == "`" or command.startswith("$(", i):
        raise Blocked("command substitution is not allowed. Run the inner command on its own.")
    if re.match(r"\$(\{|(?!(HOME|PWD)\b)[A-Za-z_])", command[i:]):
        raise Blocked("shell variables are not allowed, because they can hold credentials. Write the value.")


def parse(command, strict):
    """Split a command into segments: lists of (word, quoted) plus redirects.

    With `strict`, constructs that hide what will run raise Blocked.
    """
    segments, words, redirects = [], [], []
    word, quoted, started, expect_target = "", False, False, None
    i, n = 0, len(command)

    def end_word():
        nonlocal word, quoted, started, expect_target
        if started:
            if expect_target is not None:
                redirects.append((expect_target, word))
                expect_target = None
            else:
                words.append((word, quoted))
        word, quoted, started = "", False, False

    def end_segment():
        nonlocal words, redirects, expect_target
        end_word()
        if words or redirects:
            segments.append((words, redirects))
        words, redirects, expect_target = [], [], None

    while i < n:
        c = command[i]
        if c == "'":
            end = command.find("'", i + 1)
            if end < 0:
                raise Blocked("the command has an unclosed quote.")
            word += command[i + 1:end]
            quoted = started = True
            i = end + 1
            continue
        if c == '"':
            i += 1
            while i < n and command[i] != '"':
                if command[i] == "\\" and i + 1 < n:
                    word += command[i + 1]
                    i += 2
                    continue
                if strict:
                    check_expansion(command, i)
                word += command[i]
                i += 1
            if i >= n:
                raise Blocked("the command has an unclosed quote.")
            quoted = started = True
            i += 1
            continue
        if c == "\\" and i + 1 < n:
            if command[i + 1] != "\n":
                word += command[i + 1]
                started = True
            i += 2
            continue
        if strict:
            check_expansion(command, i)
            if command.startswith(("<(", ">(", "$'", '$"'), i):
                raise Blocked("this shell syntax is not allowed. Use plain arguments.")
        if c in " \t\r":
            end_word()
        elif c == "#" and not started:
            while i < n and command[i] != "\n":
                i += 1
            continue
        elif c in "<>" or (c == "&" and command.startswith("&>", i)):
            # A number right before the operator is a file descriptor, not a word.
            if started and not quoted and word.isdigit():
                word, started = "", False
            end_word()
            match = re.match(r"&>>?|>>|>\||>&|<<<|<<-?|<&|<>|[<>]", command[i:])
            expect_target = match.group()
            i += len(expect_target)
            continue
        elif c in ";|&\n()":
            end_segment()
        else:
            word += c
            started = True
        i += 1
    end_segment()
    return segments


def check_redirects(redirects):
    for operator, target in redirects:
        if operator in ("<", "<<", "<<-", "<<<", "<&"):
            continue
        if target == "/dev/null" or (operator == ">&" and re.fullmatch(r"\d+|-", target)):
            continue
        raise Blocked("output redirection writes a file. Return the text in your report instead.")


def positional(args):
    return [a for a in args if not a.startswith("-")]


def check_git(args, allowed):
    rest = list(args)
    while rest and rest[0].startswith("-"):
        if rest[0] == "-C" and len(rest) > 1:
            rest = rest[2:]
        elif rest[0] in ("--no-pager", "-P", "--version"):
            rest = rest[1:]
        else:
            raise Blocked(f"the Git option {rest[0]} is not allowed.")
    if not rest:
        return
    sub, args = rest[0], rest[1:]
    if sub not in allowed:
        raise Blocked(f"`git {sub}` is not allowed for this agent.")
    for a in args:
        if a == "--":
            break
        if re.match(r"--(out?$|outp|out?=|op|ext|textc)", a):
            raise Blocked(f"the option {a} can write a file or run a program.")
    names = positional(args)
    text = " ".join(args)
    listing = {
        "stash": names[:1] in (["list"], ["show"]),
        "worktree": names[:1] == ["list"],
        "remote": not names or names[0] in ("show", "get-url"),
        "reflog": not names or names[0] not in ("expire", "delete", "drop"),
        "config": (any(a in ("--get", "--get-all") for a in args) or names[:1] == ["get"])
        and not re.search(r"extraheader|token|password|secret|credential", text, re.I),
        "branch": not re.search(r"(^| )(-[a-zA-Z]*[dDmMcCfu]|--(del|mov|cop|for|set|uns|edi|cre|tra))", " ".join(args))
        and (not names or any(a.startswith(("-l", "--list", "--contains", "--merged", "--no-merged", "--points-at", "--sort", "--format")) for a in args)),
        "tag": not re.search(r"(^| )(-[a-zA-Z]*[dfamsuF]|--(del|for|ann|sig|mes|fil|loc))", " ".join(args))
        and (not names or any(a.startswith(("-l", "--list", "--contains", "--points-at", "--merged")) for a in args)),
        "grep": not any(re.match(r"-[a-zA-Z]*O|--open", a) for a in args),
        "rm": not any(re.match(r"-[a-zA-Z]*f|--force", a) for a in args),
    }
    if not listing.get(sub, True):
        raise Blocked(f"this form of `git {sub}` changes the repository, runs a program, or can show credentials.")


def check_read_command(name, args):
    if name == "git":
        check_git(args, GIT_READ)
    elif name == "find" and any(re.match(r"-(delete|exec|ok|fprint|fls)", a) for a in args):
        raise Blocked("`find` may not delete, run commands, or write files.")
    elif name == "rg" and any(re.match(r"--(pre$|pre=|hostname-bin)", a) for a in args):
        raise Blocked("this `rg` option runs a program.")
    elif name == "sort" and any(re.match(r"-[a-zA-Z]*o|--o|--c", a) for a in args):
        raise Blocked("this `sort` option writes a file or runs a program.")
    elif name == "tree" and any(re.match(r"-[a-zA-Z]*o|--output", a) for a in args):
        raise Blocked("`tree -o` writes a file.")
    elif name == "uniq" and len([a for a in positional(args) if not a.isdigit()]) > 1:
        raise Blocked("the second `uniq` argument is an output file.")
    elif name == "sed":
        options = [a for a in args if a.startswith("-")]
        scripts = positional(args)
        address = r"(\d+|\$|/[^/]*/)"
        printing = rf"{address}(,\+?{address})?p"
        if not options or any(o not in ("-n", "-E", "-ne", "-nE", "-En", "-e") for o in options) \
                or not scripts or not re.fullmatch(rf"{printing}(;\s*{printing})*", scripts[0]):
            raise Blocked("only `sed -n '<lines>p'` is allowed, for example `sed -n '10,40p' file`.")


def is_linter(words, cwd):
    if len(words) < 2 or words[0][0] != "node":
        return False
    script = Path(words[1][0])
    script = script if script.is_absolute() else Path(cwd or ".") / script
    return script.resolve() == LINTER.resolve()


def check_readonly_bash(command, cwd, allow_linter=False):
    for words, redirects in parse(command, strict=True):
        check_redirects(redirects)
        if not words or (allow_linter and is_linter(words, cwd)):
            continue
        name, args = words[0][0], [w for w, _ in words[1:]]
        check_secret_words(words + [(target, False) for _, target in redirects])
        if any(not q and re.match(r"[-{].*\{?.*,.*\}", w) and "{" in w for w, q in words):
            raise Blocked("write each option in full instead of using braces.")
        if name not in READ_COMMANDS:
            hint = "; `node <spec-writing>/scripts/lint-spec.mjs` is also allowed" if allow_linter else ""
            raise Blocked(
                f"`{name}` is not on the list of read commands. Use Read, Grep, Glob, or commands "
                f"such as ls, cat, rg, find, git log, git diff{hint}. "
                "If you need a check to run, ask for its output in your report."
            )
        check_read_command(name, args)


WRAPPERS = {"command", "env", "exec", "nohup", "sudo", "time", "xargs"}
SHELLS = {"bash", "dash", "sh", "zsh"}
GIT_WRITE_TEXT = re.compile(
    r"\bgit(\s+-\S+(\s+[^-\s]\S*)?)*?\s+"
    r"(am|checkout|cherry-pick|clean|commit|merge|pull|push|rebase|reset|restore|revert|stash|switch)\b"
)
LOCAL_URL = re.compile(r"(https?://)?(localhost|127\.0\.0\.1|\[::1\]|0\.0\.0\.0)([:/?].*)?")
NETWORK = {"dig", "ftp", "host", "nc", "ncat", "netcat", "nslookup", "ping", "rsync", "scp", "sftp",
           "socat", "ssh", "telnet"}
AGENTS = {"aider", "claude", "codex", "copilot", "cursor-agent", "gemini", "opencode"}
FILE_COMMANDS = {"chmod", "cp", "dd", "install", "ln", "mv", "perl", "rm", "sed", "tee", "touch", "truncate"}
EXACT_VERSION = re.compile(r"(@[^/@]+/)?[^@/]+@(npm:.+@)?v?\d+\.\d+\.\d+[\w.+-]*")


def check_packages(name, args):
    """A new dependency needs an exact version, so that the plan and the user can check it."""
    if name not in ("npx", "bunx", "npm", "pnpm", "yarn", "bun", "pip", "pip3"):
        return
    if any(re.match(r"--(registry|index-url|extra-index-url)", a) for a in args):
        raise Blocked("another package registry is the user's decision.")
    options = ("-w", "--workspace", "--filter", "-F", "--prefix", "-C", "--dir", "--cwd")
    names = positional([a for i, a in enumerate(args) if i == 0 or args[i - 1] not in options])
    if name in ("npx", "bunx") or names[:1] in (["dlx"], ["exec"], ["x"]):
        if name == "bunx" or names[:1] == ["dlx"] or any(a in ("-y", "--yes") for a in args[:3]):
            raise Blocked("this can download and run a package that the project does not contain.")
    elif name in ("npm", "pnpm", "yarn", "bun") and names[:1] and names[0] in ("add", "i", "in", "install"):
        for package in names[1:]:
            if not package.startswith((".", "/", "file:", "workspace:")) and not EXACT_VERSION.fullmatch(package):
                raise Blocked(f"install {package} with the exact version from the plan, for example name@1.2.3.")
    elif name in ("pip", "pip3") and names[:1] == ["install"] and "-r" not in args:
        for package in names[1:]:
            if not package.startswith((".", "/")) and "==" not in package:
                raise Blocked(f"install {package} with the exact version from the plan, for example name==1.2.3.")


def check_implementer_command(name, args, cwd):
    if name == "sudo":
        raise Blocked("commands with administrator rights are left to the user.")
    if name in AGENTS:
        raise Blocked("starting another agent is left to the main session.")
    if name in NETWORK:
        raise Blocked(f"`{name}` connects to another machine. Leave that to the user.")
    if name in ("curl", "wget"):
        urls = [a for a in args if "://" in a or LOCAL_URL.fullmatch(a)]
        if not urls or not all(LOCAL_URL.fullmatch(u) for u in urls):
            raise Blocked(f"`{name}` may only call a server on this machine.")
    if name in FILE_COMMANDS and (name not in ("sed", "perl") or any(re.match(r"-[a-zA-Z]*i|--in-place", a) for a in args)):
        for target in positional(args):
            check_protected(target, cwd)
    check_packages(name, args)


def check_implementer_bash(command, cwd, depth=0):
    if depth > 3:
        raise Blocked("the command nests too many shells.")
    if ("$(" in command or "`" in command) and GIT_WRITE_TEXT.search(command):
        raise Blocked("commits, pushes, and Git commands that discard work are left to the main session.")
    for words, redirects in parse(command, strict=False):
        check_secret_words(words + [(target, False) for _, target in redirects])
        for operator, target in redirects:
            if ">" in operator:
                check_protected(target, cwd)
        plain = [w for w, _ in words]
        while plain and (re.match(r"[A-Za-z_]\w*=", plain[0]) or os.path.basename(plain[0]) in WRAPPERS):
            if os.path.basename(plain[0]) == "sudo":
                break
            plain = plain[1:]
            while plain and plain[0].startswith("-"):
                plain = plain[1:]
        if not plain:
            continue
        name, args = os.path.basename(plain[0]), plain[1:]
        text = " ".join(plain)
        if name in SHELLS and any(re.fullmatch(r"-[a-z]*c", a) for a in args):
            index = next(i for i, a in enumerate(args) if re.fullmatch(r"-[a-z]*c", a))
            check_implementer_bash(" ".join(args[index + 1:index + 2]), cwd, depth + 1)
        elif name == "eval":
            check_implementer_bash(" ".join(args), cwd, depth + 1)
        elif name == "git":
            check_git(args, GIT_READ | GIT_IMPLEMENT)
            if positional(args)[:1] in (["mv"], ["rm"]):
                for target in positional(args)[1:]:
                    check_protected(target, cwd)
        elif name == "gh":
            raise Blocked("GitHub changes are left to the user.")
        elif name in ("npm", "pnpm", "yarn", "bun") and "publish" in args:
            raise Blocked("publishing is left to the user.")
        elif name in ("docker", "docker-compose") and re.search(r"\bdown\b.*(\s-v\b|--volumes)|\b(volume|system)\s+(rm|prune)", text):
            raise Blocked("this command deletes data volumes.")
        elif name == "rm" and any(re.search(r"(^|/)\.git/?$", a) or a in ("/", "~", ".", "..", "*", "./") for a in args):
            raise Blocked("this command deletes the repository.")
        check_implementer_command(name, args, cwd)


# ---------- file tools ----------

def roots(cwd):
    found = [os.environ.get("CLAUDE_PROJECT_DIR"), cwd]
    return [Path(r).resolve() for r in found if r]


def inside(path, cwd):
    """Return the path relative to the project, or None when it is outside."""
    if not path:
        return None
    full = Path(path)
    full = (full if full.is_absolute() else Path(cwd or ".") / full).resolve()
    for root in roots(cwd):
        if full.is_relative_to(root):
            return full, full.relative_to(root)
    return None


def edits(tool, data):
    if tool == "MultiEdit":
        return [(e.get("old_string") or "", e.get("new_string") or "") for e in data.get("edits") or []]
    return [(data.get("old_string") or "", data.get("new_string") or "")]


def check_spec_file(tool, data, cwd):
    located = inside(data.get("file_path"), cwd)
    if tool == "NotebookEdit" or not located:
        raise Blocked("spec-creator writes only Markdown files in a `specs/` directory of this project.")
    full, relative = located
    if "specs" not in relative.parts[:-1] or full.suffix != ".md":
        raise Blocked(f"spec-creator writes only Markdown files in a `specs/` directory, not {relative}.")
    exists = full.is_file()

    if full.name in SPEC_LISTS:
        if tool == "Write" and exists:
            raise Blocked(f"add lines to {relative} with Edit. Do not rewrite it.")
        if tool != "Write":
            for old, new in edits(tool, data):
                kept = new.splitlines()
                if any(line.strip() and line not in kept for line in old.splitlines()):
                    raise Blocked(f"keep every existing line of {relative} and only add new ones.")
        return

    found = SPEC_STATUS.search(full.read_text(encoding="utf-8")) if exists else None
    status = found.group(1) if found else None
    if tool == "Write":
        if exists and status != "draft":
            raise Blocked(f"{relative} has status {status!r}. Write a new spec that supersedes it.")
        written = SPEC_STATUS.search(data.get("content") or "")
        if not written or written.group(1) != "draft":
            raise Blocked("a new spec needs the line `Status: draft`. The user approves it later.")
        return
    if not exists:
        raise Blocked(f"{relative} does not exist. Create it with Write.")
    for old, new in edits(tool, data):
        if status == "draft":
            if any(s != "draft" for s in SPEC_STATUS.findall(new)):
                raise Blocked("keep `Status: draft`. The user approves the spec later.")
            if "Status:" in old and "Status:" not in new:
                raise Blocked("keep the `Status:` line.")
        elif old.strip() != f"Status: {status}" or not SUPERSEDED.fullmatch(new.strip()):
            raise Blocked(
                f"{relative} has status {status!r}. You may only change that line to "
                "`Status: superseded by SPEC-NN`."
            )


def check_protected(path, cwd):
    """Keep the implementer away from its own limits and from what the user approved."""
    if not path:
        return
    full = Path(path)
    full = (full if full.is_absolute() else Path(cwd or ".") / full).resolve()
    located = inside(path, cwd)
    parts = located[1].parts if located else full.parts[-1:]
    if ".git" in parts:
        raise Blocked("implementer does not change the `.git` directory.")
    if ".sdd" in parts:
        raise Blocked("implementer does not change run reports or state. Return the report as text.")
    if ".claude" in parts or full.name in (".mcp.json", ".claude.json"):
        raise Blocked("implementer does not change Claude Code settings, hooks, agents, or skills.")
    if is_secret(str(full)):
        raise Blocked(f"{full.name} may hold credentials. The user edits it.")
    if full.suffix != ".md":
        return
    if "specs" in parts[:-1]:
        raise Blocked("implementer does not change specs. Report the problem instead.")
    if full.is_file():
        with full.open(encoding="utf-8", errors="replace") as file:
            head = file.read(2000)
        if re.match(r"\s*# Plan:", head) and SPEC_STATUS.search(head):
            raise Blocked("implementer does not change plans. Report the problem instead.")


def check_implementer_file(data, cwd):
    path = data.get("file_path") or data.get("notebook_path")
    if not inside(path, cwd):
        raise Blocked("implementer changes only files inside the project.")
    check_protected(path, cwd)


# ---------- entry point ----------

def plugin_name():
    manifest = PLUGIN_ROOT / ".claude-plugin" / "plugin.json"
    return json.loads(manifest.read_text(encoding="utf-8"))["name"]


def check(event, role):
    tool, data, cwd = event.get("tool_name"), event.get("tool_input") or {}, event.get("cwd") or ""
    if tool in FILE_TOOLS:
        if role == "readonly":
            raise Blocked("this agent only reads. Put the change into your report.")
        if role == "spec-writer":
            check_spec_file(tool, data, cwd)
        else:
            check_implementer_file(data, cwd)
    elif tool in ("Read", "Grep", "Glob"):
        check_read_tool(tool, data)
    elif tool in ("WebFetch", "WebSearch"):
        check_web(tool, data)
    elif tool == "Skill":
        if role != "implementer":
            check_skill(data)
    elif tool == "Bash":
        command = data.get("command") or ""
        if role == "implementer":
            check_implementer_bash(command, cwd)
        else:
            check_readonly_bash(command, cwd, allow_linter=role == "spec-writer")


def main():
    raw = sys.stdin.read()
    try:
        event = json.loads(raw)
        plugin, _, agent = (event.get("agent_type") or "").partition(":")
        if not agent or plugin != plugin_name():
            return 0
        if agent not in ROLES:
            raise Blocked(f"agent-guard has no rules for the agent {agent!r}.")
        check(event, ROLES[agent])
        return 0
    except Blocked as reason:
        message = str(reason)
    except Exception as error:  # Fail closed, but never for calls outside this plugin.
        names = "|".join(ROLES)
        if not re.search(rf'"agent_type"\s*:\s*"{re.escape(PLUGIN_ROOT.name)}:|"agent_type"\s*:\s*"[\w-]+:({names})"', raw):
            return 0
        message = f"internal error ({type(error).__name__}: {error})."
    print(f"agent-guard: {message}", file=sys.stderr)
    return 2


if __name__ == "__main__":
    sys.exit(main())
