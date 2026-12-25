# research-tools

An agent that finds the answer to one specific question and proves it. It searches your repository, the web, or both, and changes nothing.

## Install

```
/plugin install research-tools@gene-ai-tools
```

It has no dependencies. [sdd-engineering](../sdd-engineering) installs it automatically.

## Quick start

Ask Claude to use the agent, and give it a question that a fact can answer:

```
Use research-tools:researcher to find every place where we retry failed HTTP
requests, and how many attempts each one makes.
```

```
Use research-tools:researcher to check whether our file upload limit matches
the current Amazon S3 multipart limits. Use the official documentation only.
```

Run several at once for independent questions:

```
Run three researchers in parallel: rate limits of the GitHub REST API,
rate limits of the GraphQL API, and how our client handles HTTP 429.
```

## A good question

| Tell it | Example |
|---|---|
| What to find | "Which jobs write to the `orders` table?" |
| Where to look | this repository, official documentation, or both |
| The limits | the `billing` package, version 5, the last 6 months |
| What counts as an answer | a list of `file:line`, yes or no, a comparison table |

If the question is unclear, the agent returns clarifying questions instead of guessing. If a detail has an obvious default, it uses the default and says so.

## What you get

| Section | Content |
|---|---|
| Short answer | 1 to 3 sentences |
| Conclusions | each with a confidence level and links to evidence |
| Evidence | `file:line`, commits, or quotes from sources |
| Sources | title, URL, type, and date or version |
| Contradictions | where sources disagree, and which is more reliable |
| Not found | what it looked for, where, and what would settle it |

"Not found" is always there, so you can tell "it doesn't exist" from "nobody looked".

## Safety

- **Read-only.** The agent has no editing tools, and a hook allows only shell commands from a list of read commands, such as `rg`, `cat`, and `git log`. The hook ignores your own session and other agents.
- **Credentials.** The hook blocks files that usually hold credentials, such as `.env` and `~/.ssh`, and web requests that contain something that looks like a credential.
- **Web.** Only public `https` sites are allowed, no IP addresses or internal hosts, and no long URLs that could carry data out.
- **What remains.** The agent reads your code and the web in one session. A malicious page could still try to make it send a short piece of your code in a URL. For confidential code, ask for repository research and external research separately, and check the web permission prompts.
- The hook prevents mistakes. It is not a sandbox.

## Requirements

- Python 3.9 or later as `python3`, for the hook. Without it, the hook blocks this plugin's agent.
- Web access, for external research.

## Limits

- It answers questions. It does not write code or make decisions for you.
- For a long report that compares many sources, ask several narrow questions and let Claude combine the answers.

See [CHANGELOG.md](CHANGELOG.md) for releases.
