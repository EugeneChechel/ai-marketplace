# gene-ai-tools

A [Claude Code](https://code.claude.com/docs) plugin marketplace.

## Quick start

In a Claude Code session, add the marketplace and install a plugin:

```
/plugin marketplace add EugeneChechel/ai-marketplace
/plugin install sdd-engineering@gene-ai-tools
```

If you don't have a GitHub SSH key and cloning fails, set `CLAUDE_CODE_PLUGIN_PREFER_HTTPS=1` before starting Claude Code.

## Plugins

| Plugin | Description | Installs with it |
| :- | :- | :- |
| **[sdd-engineering](plugins/sdd-engineering)** | Spec Driven Development workflow: agents that write the spec, plan, implement, and verify, with your approval at every gate | the three plugins below |
| [architecture-review](plugins/architecture-review) | A read-only agent that reviews a diff against your architecture rules and reports only confirmed violations | `engineering-paved-path` |
| [research-tools](plugins/research-tools) | A read-only research agent that answers one question from a repository or the web, with evidence and sources | none |
| [engineering-paved-path](plugins/engineering-paved-path) | Shared engineering skills for TypeScript projects: React, Next.js, Fastify, Drizzle, PostgreSQL, architecture, testing, and security | none |
| [hello-world](plugins/hello-world) | Minimal example plugin with a single greeting skill | none |

Start with `sdd-engineering` for the whole workflow. The other plugins also work on their own.

## Updates

Auto-update is off by default. To turn it on, run `/plugin`, open **Marketplaces**, select `gene-ai-tools`, and enable auto-update.

To update manually, run these commands in your shell:

```bash
claude plugin marketplace update gene-ai-tools
claude plugin update sdd-engineering@gene-ai-tools
```

## Channels

| Channel | Marketplace name | Add it with | `sdd-engineering` |
| :- | :- | :- | :- |
| Latest | `gene-ai-tools` | `/plugin marketplace add EugeneChechel/ai-marketplace` | 1.1.0 |
| Stable | `gene-ai-tools-stable` | `/plugin marketplace add EugeneChechel/ai-marketplace#stable` | 1.0.0 |

Latest gets every release first. Stable moves only to a release that has proved itself, so it is the version to return to when a new one causes problems.

**Roll back to stable.** Run these commands in your shell, then restart Claude Code. If you installed the plugin for one project, add `--scope project` or `--scope local` to the `install` and `uninstall` commands.

```bash
claude plugin marketplace add EugeneChechel/ai-marketplace#stable
claude plugin uninstall sdd-engineering@gene-ai-tools --prune --yes
claude plugin install sdd-engineering@gene-ai-tools-stable
claude plugin list
```

`--prune` also removes the dependencies that came from the latest channel. Do not keep both channels enabled at once: every agent and hook would load twice. Finish or restart an open `run-plan` first, because 1.0.0 cannot resume a run that 1.1.0 started.

What a run costs, before and after 1.1.0: [docs/COST-BASELINE.md](docs/COST-BASELINE.md).

## Security

Plugins can run code with your user privileges. Review a plugin before you install it. To report a vulnerability, see [SECURITY.md](SECURITY.md).

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[GNU Affero General Public License v3.0](LICENSE)
