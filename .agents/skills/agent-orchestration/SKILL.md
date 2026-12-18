---
name: agent-orchestration
description: Coordinate independent implementation and review tasks with OpenCode subagents when the user explicitly requests delegation.
---

# Agent orchestration for OpenCode

Use this workflow when the user asks for subagents, or when repository instructions explicitly require delegation. This is a coordinator skill: the main agent owns scope, integration, verification, and the final report.

This local adaptation is inspired by the agent-orchestration workflow at [Claude Skills](https://www.claudeskills.xyz/workflows/agent-orchestration) and the upstream `Dispatching Parallel Agents` / `Subagent-Driven Development` guides. The upstream page does not document an OpenCode installation path, so this skill adapts the principles to OpenCode rather than assuming Claude Code commands exist.

The upstream `Dispatching Parallel Agents` `SKILL.md` is preserved at [../dispatching-parallel-agents/SKILL.md](../dispatching-parallel-agents/SKILL.md) with its MIT license. This OpenCode-specific skill is the operational entry point for this repository.

## 1. Establish the work boundary

Before dispatching:

- Confirm the user authorized implementation and delegation.
- Inspect the current branch, dirty files, and project instructions. Treat untracked or unrelated changes as user work.
- Convert the request into concrete outcomes and acceptance checks.
- Split work by independent feature area and assign non-overlapping file ownership.
- Keep coupled architecture and shared-state decisions with the coordinator.
- Do not delegate a vague “fix everything” task. Define what “everything” means from the user’s request and the reviewed findings.

Prefer one agent per independent feature area. Do not send several agents to edit the same file or solve the same problem in parallel.

## 2. Write self-contained task prompts

Each prompt should include:

1. The user goal and relevant product context.
2. The exact files or subsystem the agent owns.
3. Constraints, including files and behavior it must not change.
4. Expected behavior and acceptance criteria.
5. Test commands or verification steps.
6. A report contract: files changed, behavior changed, checks run, concerns, and anything deferred.

Use an explicitly requested model when available. Check model availability rather than guessing IDs. If a provider rejects a request, report that and only retry with an available alternative that still fits the user’s request.

Agents must not spawn their own agents or commit unless the user explicitly authorizes it.

## 3. Dispatch and continue safely

- Launch independent tasks together.
- Do not poll or repeatedly check a running child. Continue on a non-overlapping task; if none remains, return a concise status and resume when the harness reports results.
- Do not edit an agent-owned file while that agent is working. Send a scoped follow-up or wait for its result before integrating.
- Preserve existing user changes; never reset or clean the working tree to make parallel edits easier.

## 4. Review and integrate every result

When an agent reports completion:

- Read the actual diff; a completion summary is not a substitute for review.
- Check that changes stayed within the assigned files and preserve existing behavior.
- Look for mismatched labels, fake or unavailable actions, inaccessible controls, and duplicated entry points.
- Resolve conflicts centrally. Do not accept conflicting changes simply because each agent reports success.
- Keep useful verification evidence, but rerun checks after the combined changes.

## 5. Verify the integrated result

At minimum, run the project’s relevant tests, typecheck, and whitespace/diff checks. Run a production build when it is safe and supported. Use a browser for responsive or visual work when available; distinguish actual-device testing from an emulated viewport.

The coordinator owns the final verification. Report failures and warnings accurately; do not claim a whole-app review when only the entry flow or selected components were inspected.

## 6. Finish with a useful report

Summarize:

- The user-visible outcome, grouped by feature area.
- Files changed and any user-owned files left untouched.
- Tests and visual checks actually run.
- Known limitations or incomplete features.
- Any next decisions that require the user.

Do not claim an upstream skill was installed verbatim when only this OpenCode adaptation was added.
