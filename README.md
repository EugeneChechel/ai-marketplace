# gene-ai-tools

A [Claude Code](https://code.claude.com/docs) plugin marketplace.

## Quick start

In a Claude Code session, add the marketplace and install a plugin:

```
/plugin marketplace add EugeneChechel/ai-marketplace
/plugin install hello-world@gene-ai-tools
```

If you don't have a GitHub SSH key and cloning fails, set `CLAUDE_CODE_PLUGIN_PREFER_HTTPS=1` before starting Claude Code.

## Plugins

| Plugin | Description |
| :- | :- |
| [hello-world](plugins/hello-world) | Minimal example plugin with a single greeting skill |

## Updates

Auto-update is off by default. To turn it on, run `/plugin`, open **Marketplaces**, select `gene-ai-tools`, and enable auto-update.

To update manually, run these commands in your shell:

```bash
claude plugin marketplace update gene-ai-tools
claude plugin update hello-world@gene-ai-tools
```

## Security

Plugins can run code with your user privileges. Review a plugin before you install it. To report a vulnerability, see [SECURITY.md](SECURITY.md).

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[GNU Affero General Public License v3.0](LICENSE)
