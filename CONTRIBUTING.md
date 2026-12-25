# Contributing

## Add a plugin

1. Copy `plugins/hello-world` to `plugins/<your-plugin>`.
2. Update `name`, `version`, and `description` in its `.claude-plugin/plugin.json`, then replace the example skill, README, and changelog.
3. Add an entry to `.claude-plugin/marketplace.json`. Its `name` must match the name in `plugin.json`, and its `source` must be `./plugins/<your-plugin>`.
4. Add the plugin to the table in `README.md`.

## Rules

- Write all file content in English.
- Use kebab-case for plugin and skill names.
- Set `version` only in `plugin.json`, never in the marketplace entry.
- Keep everything a plugin needs inside its own directory. Refer to bundled files as `${CLAUDE_PLUGIN_ROOT}/...` in hooks and MCP configuration.
- Put executables in `scripts/`, not in a top-level `bin/` directory.
- Refer to another plugin's component by its full name, `plugin:component`, and list that plugin under `dependencies`.
- Do not hard-code paths or names of one project. Read them from the request or the project's `CLAUDE.md`, and give a default.
- Claude Code ignores `hooks` and `permissionMode` in plugin agents. To limit an agent, add it to `ROLES` in `agent-guard.py`, then run `python3 scripts/check-plugins.py --sync-guard`.
- Pin GitHub Actions to a full commit SHA, and write the version in a comment. List every tool that an agent may use under `tools`.
- Do not use Git LFS or commit secrets.
- Review skills, hooks, and MCP configuration as carefully as executable code.

## Test locally

Load a plugin for one session without installing it:

```bash
claude --plugin-dir ./plugins/<your-plugin>
```

Validate the marketplace and the plugin:

```bash
claude plugin validate . --strict
claude plugin validate ./plugins/<your-plugin> --strict
```

Check links, leftover text from a source project, and references between plugins. Then run the script tests:

```bash
python3 scripts/check-plugins.py
python3 scripts/test_agent_guard.py
node --test scripts/*.test.mjs
```

## Release a change

1. Increase `version` in the plugin's `plugin.json` following [semantic versioning](https://semver.org). Users do not receive changes until the version changes.
2. Update the plugin's `CHANGELOG.md`.
3. After the change is merged, tag the release from `main`. Tag dependencies before the plugins that need them:

   ```bash
   claude plugin tag ./plugins/<your-plugin> --push
   ```

## Rename or remove a plugin

Changing a plugin's `name` breaks existing installs. Add a top-level `renames` map to `marketplace.json` that maps the old name to the new one, or to `null` if the plugin was removed. Never delete old `renames` entries.
