# Security Policy

## Report a vulnerability

Do not open a public issue. Use [private vulnerability reporting](https://github.com/EugeneChechel/ai-marketplace/security/advisories/new) and include the plugin name, its version, and steps to reproduce.

## Supported versions

Only the latest version of each plugin receives security fixes.

## Agentic risks

We review the plugins against the [OWASP Top 10 for Agentic Applications 2026](https://genai.owasp.org). These measures reduce the risks. They do not remove them.

| Risk | What we do | What remains |
|---|---|---|
| ASI01 Agent goal hijack | Agents treat files, web pages, and reports as data. The user approves specs, plans, and fixes. | A model can still follow a hidden instruction. The hook limits the damage. |
| ASI02 Tool misuse | Each agent lists its tools. A hook limits shell commands, files, and web requests. | `implementer` needs a shell, so a determined command can avoid the hook. |
| ASI03 Identity and privilege abuse | Agents cannot open files that usually hold credentials, use `sudo`, or change Claude Code settings. | Agents run with the user's account. The hook knows secrets by file name, and a recursive search can still show their lines. |
| ASI04 Supply chain | GitHub Actions use commit SHAs. CI checks plugin references, hidden characters, and commands that run while a skill loads. New packages need an exact version. | Installed plugins follow this repository. Review updates before you install them. |
| ASI05 Unexpected code execution | Only `implementer` runs project code. Check commands come from the project or an approved plan and are shown first. Commands that download, delete, deploy, or connect need approval. | Project scripts run without a sandbox. Use a container or Claude Code's sandbox for code that you do not trust. |
| ASI06 Memory and context poisoning | `run-plan` ignores saved state that came with the repository, and asks again if an approved plan changed. Changes to agent instructions need approval. | The user decides whether the content of `CLAUDE.md` and the retro ledger is trustworthy. |
| ASI07 Insecure communication between agents | Agents do not talk to each other. The main session passes file paths, and reports have a fixed format. | Reports are not signed. Another process of the same user can change them. |
| ASI08 Cascading failures | Separate agents check the work. Fix rounds have a limit, and the run stops at failed gates. | `--auto-fix all` removes one decision by the user. |
| ASI09 Human trust in agents | Findings need evidence, and skipped or unverified checks are always shown. | Read the diff before you merge it. |
| ASI10 Rogue agents | Agents cannot start other agents, push, or approve their own work. The hook blocks if it fails. | Reports and Claude Code transcripts are the only log. They are not tamper-proof. |
