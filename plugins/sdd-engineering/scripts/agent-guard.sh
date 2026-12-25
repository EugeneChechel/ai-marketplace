#!/bin/sh
# Starts agent-guard.py. Claude Code lets a call through when a hook fails to start,
# so this wrapper blocks this plugin's agents when Python is missing or broken.
# Calls from the main session never start Python.
input=$(cat)
case $input in
  *'"agent_type"'*) ;;
  *) exit 0 ;;
esac
printf '%s' "$input" | python3 -I "$(dirname "$0")/agent-guard.py"
status=$?
[ "$status" -eq 0 ] && exit 0
[ "$status" -eq 2 ] && exit 2
if printf '%s' "$input" | grep -Eq '"agent_type" *: *"[^"]*:(researcher|architecture-reviewer|implementation-planner|plan-verifier|spec-creator|implementer)"'; then
  echo "agent-guard: Python 3.9 or later is required as python3. Calls are blocked until it is installed." >&2
  exit 2
fi
exit 0
