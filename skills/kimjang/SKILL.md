---
name: kimjang
description: Use Kimjang to build and verify software, combine features from different versions (Selective Merge), discover requirements in existing apps (Reverse Capture), or write, refactor and lint project.yml and specs/.
metadata:
  version: "0.4.0"
---

# Kimjang Skill v0.4.0

Read the root project.yml and its [specs/ tree](references/specification.md#feature-files) for shared requirements. Each Output has its own current specification beside app/. Read both scopes. Follow [Scope and language](references/specification.md#scope-and-language) and reply in the user's language. Resolve skill resources from this SKILL.md directory.

For reference material or visual requirements, follow [Styles and references](references/specification.md#styles-and-references). Include [Visual Verification](references/verify.md#visual-verification) even when the request uses ordinary rules without a styles list.

For feedback on requirements or a working version, follow [Capture Review](references/specification.md#capture-review) even during a build. Check scope before editing and check the resulting changes before reporting. A request to discuss, review or verify alone is read-only.

On first use in a workspace, check the [kjlint runtime](references/specification.md#lint) before relying on it. Reuse a working setup for this session. Do not install software automatically. Missing tools never block prototyping.

## Project Activation

When the user explicitly uses Kimjang to start or change a project or its requirements, apply the following once, without asking again. A question, preview, lint, review or verification alone never activates a project. Respect a one-off request, a restricted edit scope or an opt-out. Automatic Skill selection or finding YAML alone does not authorize activation.

1. Read the active instructions for the target project. In Codex use its root `AGENTS.md` (or an active `AGENTS.override.md`). In Claude Code use its active project instructions, including an existing `CLAUDE.md`, `.claude/CLAUDE.md` or shared `AGENTS.md`. If absent, create only the local default, `AGENTS.md` for Codex or `CLAUDE.md` for Claude Code. Never edit global, personal, parent or Output instructions. Do not follow symlinks.
2. If equivalent guidance is active, leave it untouched. If scope or precedence is unclear or a team rule conflicts, ask before the affected edit. Otherwise add only this standalone bullet in a suitable general section or at the end, outside code blocks. Preserve existing text, formatting and other Skill instructions.

   ```text
   - Use the `kimjang` Skill alongside other relevant skills when defining requirements or building, changing or verifying this project's software.
   ```

3. Check the diff and mention the changed path once. If unwritable, report the limitation and continue independent work. Never copy this workflow into the project instructions. Follow other relevant skills in their own domains. Do not take over unrelated tasks.

Use [Decision Review](#decision-review) throughout the task and finish substantive work with a [Task Report](#task-report).

## Choose the task

- **Specification Refactoring**. To split, consolidate or reorganize requirements, follow [Refactor](references/specification.md#specification-refactoring). Review alone is read-only. Keep apps and unrelated specifications intact.

- **Selective Merge**. To combine parts of several versions, follow [Selective Merge](references/generate.md#selective-merge) first. Edit a named target in place. If the request combines peers or asks for a separate version, keep the originals and create a new Output. Preview alone is read-only.

- **Reverse Capture**. To adopt Kimjang in an existing app, find unrecorded behavior or extract requirements from code, follow [Reverse Capture](references/specification.md#reverse-capture). It works without project.yml. Review alone writes nothing. Never turn observed behavior into a rule without a user decision.

- **Generate or Evolve**. Follow [Build](references/generate.md). Keep trials out of shared YAML. Follow [Update the Output specification](references/generate.md#update-the-output-specification) for each target, including its actual [stack](references/specification.md#stack). Use a [Capture Checkpoint](references/specification.md#capture-checkpoint) only for important open choices. Always compare before editing or branching. Ask about a difference only when its impact or the relevant scope is unclear. Verify the builds in the same request once scope is clear.
- **Review or verify only**. Follow the requested scope. Leave the implementation and specification unchanged. A review alone can stop after [Review](references/review.md).
- **Write, Capture or lint**. Read [Specification](references/specification.md). Apply clear decisions without a separate approval step. Never require a maturity level before prototyping.

## Verify each implementation

1. Read [Review](references/review.md) and list what each version must do.
2. **Delegate verification** to one independent subagent when supported and allowed. Give it the absolute paths to [Verify](references/verify.md), the shared and local YAML, agreed exceptions and every output. For merges include the requested behaviors, source observations, exclusions and interaction checks. Ask it to follow Verify, run the checks and return evidence without changing the builds or spec. Pass on user constraints. Wait for its results. The verifier must not delegate again.
3. If delegation is unavailable, fails or leaves gaps, read [Verify](references/verify.md) and run those checks yourself. A blocked tool should stop only the checks that require it.
4. For implementation requests, follow [Repair](references/repair.md) for failures and retest. For verification only, report failures without repairs.

Report what ran, expected and observed outcomes, and evidence for each version. Separate PASS, FAIL and NOT TESTED. Identify who performed verification. Report unresolved gaps even when lint passes. Put subjective choices in Decision Review, outside the test scores.

## Task Report

End substantive work with a short handoff in the user's language, in chat only. Lead with the request and outcome in one sentence. Use these labels in order, omitting empty sections. For a simple answer or tiny edit, respond directly. Respect any requested format.

- **Done** — What changed, where to try it, and any temporary defaults. Separate **Open** work from completed work and say what blocked it.
- **Specification** — Which decisions were captured and which were only tried. Combine with Capture Review to avoid repetition.
- **Checks** — Group checks with the same outcome, retaining the evidence required above. Keep skipped checks and failures visible.
- **Next** — Give a concrete action and reason for each item. **Required** only for unmet obligations in the agreed scope, **Recommended** for a useful follow-up, **Optional** for an enhancement. Never manufacture more work.
- **Decisions** — Include the outstanding questions below only when needed. No report files or workflow metadata in YAML.

## Decision Review

- **Ask now** if the answer gates safe progress, changes an established workflow, resolves a material conflict or determines an irreversible action. Explain the consequences before that step. Pause only dependent work. Never guess permission.
- **Ask together at the end** about independent consequential choices that can wait, including what to keep after a trial. Continue with reversible local defaults where appropriate. Use one numbered question per decision in the final reply, not separate interactive prompts. For each, compare lettered options in a compact table with the effect and trade-off. Mark a recommendation and explain why it fits. Show how to reply once, e.g. `1-A, 2-B`, or in free text.
- Accept partial answers. Apply only clear decisions in scope. Leave unanswered choices open. A recommendation is never consent. Skip routine details, settled or explicitly deferred questions. Do not repeat a question already answered during the task.
