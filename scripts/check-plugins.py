#!/usr/bin/env python3
"""Check what `claude plugin validate` does not.

- relative links in Markdown files resolve;
- no text is left over from a source project;
- plugin agents do not use fields that Claude Code ignores;
- references such as `other-plugin:skill` name a real component, and the other
  plugin is a declared dependency;
- no hidden characters, which can carry instructions that a reviewer does not see;
- agents list their tools, and no component approves its own tools or runs commands
  while it loads;
- every copy of the agent guard is the same.

Usage:
  python3 scripts/check-plugins.py [plugins-directory]
  python3 scripts/check-plugins.py --sync-guard   copy the newest guard to all plugins
"""
import json
import re
import shutil
import sys
from pathlib import Path

LEFTOVERS = re.compile(
    r"dev-?digest|reviewer-core|\.claude/skills/|\.claude/agents/|INSIGHTS\.md|engineering-insights"
    r"|scripts/check\.sh|vendor/shared|repo-intel|wrapUntrusted|(?-i:/Users/)\w+|[\u0400-\u04FF]",
    re.IGNORECASE,
)
# Attribution must name the source project.
EXEMPT = {"THIRD_PARTY_NOTICES.md"}
IGNORED_AGENT_FIELDS = re.compile(r"^(hooks|permissionMode|mcpServers|initialPrompt):", re.M)
FENCE = re.compile(r"^(`{3,}|~{3,}).*?^\1", re.DOTALL | re.MULTILINE)
LINK = re.compile(r"\]\(<?([^)>#\s]+)")
INLINE_CODE = re.compile(r"`[^`\n]+`")
# Zero-width, bidirectional, and tag characters. An emoji may contain U+200D.
HIDDEN = re.compile("[\u200b\u200c\u200e\u200f\u202a-\u202e\u2060-\u2064\u2066-\u2069\ufeff\u00ad\U000e0000-\U000e007f]")
INJECTED_COMMAND = re.compile(r"(^|\s)!`|^```!", re.M)
GUARD = "scripts/agent-guard.py"
GUARD_FILES = (GUARD, "scripts/agent-guard.sh", "hooks/hooks.json")


def blank(match: re.Match) -> str:
    """Remove a code block but keep its line count."""
    return "\n" * match.group().count("\n")


def check_text(path: Path, text: str) -> list[str]:
    problems = []
    if path.name not in EXEMPT:
        for number, line in enumerate(text.splitlines(), 1):
            if found := LEFTOVERS.search(line):
                problems.append(f"{path}:{number}: leftover text: {found.group()}")
    for number, line in enumerate(text.splitlines(), 1):
        if found := HIDDEN.search(line):
            problems.append(f"{path}:{number}: hidden character U+{ord(found.group()):04X}")
    component = path.name == "SKILL.md" or path.parent.name == "agents" and path.suffix == ".md"
    if component:
        header = text.split("\n---", 1)[0]
        if re.search(r"^(allowed-tools|hooks):", header, re.M):
            problems.append(f"{path}: `allowed-tools` and `hooks` need no approval from the user; remove them")
        if INJECTED_COMMAND.search(text):
            problems.append(f"{path}: runs a shell command while it loads")
        if path.name != "SKILL.md" and not re.search(r"^tools: *\S", header, re.M):
            problems.append(f"{path}: list the agent's tools; without the list it gets all of them")
    if path.suffix == ".md":
        for number, line in enumerate(FENCE.sub(blank, text).splitlines(), 1):
            for target in LINK.findall(INLINE_CODE.sub("", line)):
                if re.match(r"[a-z][a-z0-9+.-]*:", target, re.IGNORECASE):
                    continue  # Web or email link
                if not (path.parent / target).exists():
                    problems.append(f"{path}:{number}: broken link: {target}")
    if path.parent.name == "agents" and path.suffix == ".md":
        header = text.split("\n---", 1)[0]
        for field in IGNORED_AGENT_FIELDS.findall(header):
            problems.append(f"{path}: Claude Code ignores `{field}` in plugin agents")
    return problems


def components(plugin: Path) -> set[str]:
    skills = {p.parent.name for p in plugin.glob("skills/*/SKILL.md")}
    return skills | {p.stem for p in plugin.glob("agents/*.md")}


def check_references(plugins: dict[str, Path], texts: dict[Path, str]) -> list[str]:
    """Check `plugin:component` references and that dependencies cover them."""
    problems = []
    known = {name: components(path) for name, path in plugins.items()}
    reference = re.compile(rf"(?<![\w/-])({'|'.join(map(re.escape, plugins))}):([a-z][a-z0-9-]*)")
    for name, root in plugins.items():
        manifest = json.loads((root / ".claude-plugin/plugin.json").read_text(encoding="utf-8"))
        declared = {d if isinstance(d, str) else d["name"] for d in manifest.get("dependencies", [])}
        for path, text in texts.items():
            if not path.is_relative_to(root):
                continue
            # A README may mention optional companions. Agents and skills may not.
            binding = path.relative_to(root).parts[0] in ("agents", "skills")
            for target, component in reference.findall(text):
                if component not in known[target]:
                    problems.append(f"{path}: {target}:{component} does not exist")
                elif binding and target != name and target not in declared:
                    problems.append(f"{path}: uses {target}:{component}, but {name} does not depend on {target}")
    return sorted(set(problems))


def main() -> int:
    args = sys.argv[1:]
    sync = "--sync-guard" in args
    root = Path(next((a for a in args if not a.startswith("--")), "plugins"))

    copies = {name: sorted(root.glob(f"*/{name}"), key=lambda p: p.stat().st_mtime) for name in GUARD_FILES}
    if sync:
        for newest, others in ((found[-1], found[:-1]) for found in copies.values() if found):
            for copy in others:
                shutil.copyfile(newest, copy)
            print(f"Copied {newest} to {len(others)} plugins.")
        return 0

    files = sorted(p for p in root.rglob("*") if p.is_file() and "__pycache__" not in p.parts)
    if not files:
        print(f"No files found in {root}", file=sys.stderr)
        return 1
    texts = {}
    for path in files:
        try:
            texts[path] = path.read_text(encoding="utf-8")
        except UnicodeDecodeError:
            pass  # Binary file

    problems = [problem for path, text in texts.items() for problem in check_text(path, text)]
    plugins = {p.parent.parent.name: p.parent.parent for p in root.glob("*/.claude-plugin/plugin.json")}
    if plugins:
        problems += check_references(plugins, texts)
    for name, found in copies.items():
        if len({p.read_bytes() for p in found}) > 1:
            problems.append(f"copies of {name} differ; run: python3 scripts/check-plugins.py --sync-guard")
    for plugin in plugins.values():
        if any(plugin.glob("agents/*.md")) and not all((plugin / name).exists() for name in GUARD_FILES):
            problems.append(f"{plugin}: has agents but not every guard file: {', '.join(GUARD_FILES)}")

    print("\n".join(problems) or f"Checked {len(files)} files: no problems found.")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
