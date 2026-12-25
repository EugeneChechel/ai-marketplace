# Changelog

## 1.1.0

- `run-plan` costs less: a script now checks the starting conditions, keeps the state, runs the checks, and saves agent reports word for word. Claude no longer types them again.
- The final verification carries over results from the completeness pass if the code, plan, and spec have not changed since.
- A plan or spec that changes after approval now stops the run in the script, not only in the instructions.
- The state file is now `state.json`. Finish a run that you started with 1.0.0 before you update, or start it again.

## 1.0.0

- Initial version.
- Agents: `spec-creator`, `implementation-planner`, `implementer`, `plan-verifier`.
- Skills: `run-plan`, `workflow-retro`, and `spec-writing` with a spec linter.
- A hook that limits what each agent can read, change, and send.
- Requires `engineering-paved-path`, `research-tools`, and `architecture-review`, each `^1.0.0`.
