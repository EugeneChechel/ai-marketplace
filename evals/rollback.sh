#!/usr/bin/env bash
# Rehearses an update and a rollback in a temporary project with a temporary Claude Code
# configuration. Your own plugins and settings are not touched. Calls no model.
#
# Usage: evals/rollback.sh [stable version] [latest version]
# Prints the install paths of the stable plugins at the end, ready for the smoke eval.
set -euo pipefail

repo=EugeneChechel/ai-marketplace
stable=${1:-1.0.0}
latest=${2:-1.1.0}
work=$(mktemp -d)
export CLAUDE_CONFIG_DIR="$work/config" CLAUDE_CODE_PLUGIN_PREFER_HTTPS=1
mkdir -p "$work/project" && cd "$work/project" && git init -q

# expect <marketplace> <version>: only plugins of this marketplace are installed, all of them
# are enabled and free of errors, and sdd-engineering has this version.
expect() {
  claude plugin list --json > "$work/list.json"
  jq -r '.[] | select(.id | contains("@gene-ai-tools")) | "  \(.id) \(.version) enabled=\(.enabled) errors=\((.errors // []) | length)"' "$work/list.json"
  jq -e --arg market "$1" --arg version "$2" '
    [.[] | select(.id | contains("@gene-ai-tools"))]
    | length == 4
      and all(.[]; (.id | endswith("@" + $market)) and .enabled and ((.errors // []) == []))
      and any(.[]; .id == "sdd-engineering@" + $market and .version == $version)' "$work/list.json" > /dev/null \
    || { echo "FAIL: expected sdd-engineering $2 and its three dependencies from $1"; exit 1; }
}

echo "== Add both channels"
claude plugin marketplace add "$repo#stable"
claude plugin marketplace add "$repo"

echo "== Start on stable"
claude plugin install sdd-engineering@gene-ai-tools-stable --scope project
expect gene-ai-tools-stable "$stable"

echo "== Move to latest"
claude plugin uninstall sdd-engineering@gene-ai-tools-stable --scope project --prune --yes
claude plugin install sdd-engineering@gene-ai-tools --scope project
expect gene-ai-tools "$latest"

echo "== Roll back to stable"
claude plugin uninstall sdd-engineering@gene-ai-tools --scope project --prune --yes
claude plugin install sdd-engineering@gene-ai-tools-stable --scope project
expect gene-ai-tools-stable "$stable"

echo "PASS: rolled back from $latest to $stable. Installed plugins:"
jq -r '.[] | select(.id | endswith("@gene-ai-tools-stable")) | .installPath' "$work/list.json"
