# gene-ai-tools-stable

> **Stable channel.** This branch holds the last verified release of every plugin. New versions appear on [`main`](https://github.com/EugeneChechel/ai-marketplace) first.

A [Claude Code](https://code.claude.com/docs) plugin marketplace.

## Quick start

In a Claude Code session, add the marketplace and install a plugin:

```
/plugin marketplace add EugeneChechel/ai-marketplace#stable
/plugin install sdd-engineering@gene-ai-tools-stable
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

Auto-update is off by default. To turn it on, run `/plugin`, open **Marketplaces**, select `gene-ai-tools-stable`, and enable auto-update.

To update manually, run these commands in your shell:

```bash
claude plugin marketplace update gene-ai-tools-stable
claude plugin update sdd-engineering@gene-ai-tools-stable
```

## Security

Plugins can run code with your user privileges. Review a plugin before you install it. To report a vulnerability, see [SECURITY.md](SECURITY.md).

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[GNU Affero General Public License v3.0](LICENSE)
