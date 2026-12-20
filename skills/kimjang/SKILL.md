---
name: kimjang
description: Use Kimjang to build and verify software from project.yml, explore optional alternatives, apply selected changes (Selective Merge), discover requirements in existing apps (Reverse Capture), or refactor and lint features/.
metadata:
  version: "0.5.0"
---

# Kimjang Skill v0.5.0

Start with the main project's `project.yml` and its [features/ tree](references/specification.md#feature-files). This is the default target in every conversation. A single specification is enough. Preserve an existing source layout. For a new implementation use `app/` by default. Follow [Scope and language](references/specification.md#scope-and-language) and reply in the user's language. Resolve Skill resources from this SKILL.md directory.

Start every main and alternative `project.yml` with `kimjang: "0.5"` and `project: <name>`. Use the requested or established name, or choose a short working name without interrupting the user. Keep feature files and `history.yml` header-free. Never stamp an incompatible spec as current.

Write `features` and `rules` as **strings first**. Expand a string in place to `name` only when adding detail. Rules may contain rules. For [tests](references/specification.md#tests) use `name`, optional `desc`, `input` and `expected` on the owning rule or feature. No score or test quota. [Check older syntax](references/specification.md#earlier-formats) before editing existing YAML.

Read [Alternatives](references/outputs.md) when comparing versions, editing an experiment or adopting an older layout. Only create Outputs on request. Apply selected results to the main project through [Selective Merge](references/generate.md#selective-merge). Never switch the default, create a registry or sync specifications. If a legacy registry exists and no main app is identifiable, [resolve the transition](references/outputs.md#legacy-projects) before editing.

For reference material or visual requirements, follow [Styles and references](references/specification.md#styles-and-references). Include [Visual Verification](references/verify.md#visual-verification) even when the request uses ordinary rules without a styles list.

For feedback on requirements or a working version, follow [Capture Review](references/specification.md#capture-review) even during a build. Check scope before editing and check the resulting changes before reporting. A request to discuss, review or verify alone is read-only.

On first use, check the [kjlint runtime](references/specification.md#lint). Use the bundled kjlint v0.5 for feature discovery and history validation. Reuse a working setup. Do not install software automatically. Missing tools never block prototyping.

## Project Activation

When the user explicitly uses Kimjang to start, adopt or change a project, including its requirements, apply the following once without asking again. A question, preview, lint, review or verification alone never activates a project. Respect a one-off request, a restricted scope or opt-out. Automatic Skill selection or finding YAML alone does not authorize activation.

1. Read the active instructions for the target project. In Codex use its root `AGENTS.md` (or an active `AGENTS.override.md`). In Claude Code use its active project instructions, including an existing `CLAUDE.md`, `.claude/CLAUDE.md` or shared `AGENTS.md`. If absent, create only the local default, `AGENTS.md` for Codex or `CLAUDE.md` for Claude Code. Never edit global, personal, parent or Output instructions. Do not follow symlinks.
2. If equivalent guidance is active in any language, leave it untouched. If scope or precedence is unclear or a team rule conflicts, ask before the affected edit. Otherwise add one standalone bullet like the one below, in the requested language or the team's instruction language. For a new file default to the user's language. Keep `kimjang` literal. Preserve existing text, formatting and other Skill instructions. Use a suitable general section or the end, outside code blocks.

   ```text
   - Use the `kimjang` Skill alongside other relevant skills when defining requirements or building, changing or verifying this project's software.
   ```

3. Check the diff and mention the changed path once. If unwritable, report the limitation and continue independent work. Never copy this workflow into the project instructions. Follow other relevant skills in their own domains. Do not take over unrelated tasks.

On first adoption, also [check the existing project](references/specification.md#existing-projects), even if a reminder already exists. Keep comparisons read-only. Report remaining gaps without expanding the requested edits.

Use [Decision Review](#decision-review) throughout the task and finish substantive work with a [Task Report](#task-report).

## Choose the task

- **Compare alternatives**. [Discover Outputs](references/outputs.md#discovery) by folder. Compare them with the main project in chat. Preference alone does not authorize applying changes.

- **Specification Refactoring**. To split, consolidate or reorganize requirements, follow [Refactor](references/specification.md#specification-refactoring). Review alone is read-only. Keep apps and unrelated specifications intact.

- **Selective Merge**. Follow [Selective Merge](references/generate.md#selective-merge) to apply a whole alternative, a particular feature or style, or a combination. Default to the main project. Honor an explicit destination or a request for a separate trial. Preview alone is read-only.

- **Reverse Capture**. To adopt Kimjang in an existing app, find unrecorded behavior or extract requirements from code, follow [Reverse Capture](references/specification.md#reverse-capture). It works without project.yml. Review alone writes nothing. Never turn observed behavior into a rule without a user decision.

- **Generate or Evolve**. Follow [Build](references/generate.md) on the main project unless the user targets an alternative. Respect [stack](references/specification.md#stack) and the requested scope. Use a [Capture Checkpoint](references/specification.md#capture-checkpoint) for important open choices. Verify the result, then check its [description and history](references/outputs.md#history).
- **Review or verify only**. Follow the requested scope. Leave the implementation and specification unchanged. A review alone can stop after [Review](references/review.md).
- **Write, Capture or lint**. Read [Specification](references/specification.md). Apply clear decisions without a separate approval step. Build as soon as a useful first version is possible.

## Verify each implementation

1. Read [Review](references/review.md) and list what each version must do. Check both sides of confirmed limits. During scoped development, [capture useful tests](references/specification.md#tests) for confirmed behavior before testing.
2. **Delegate verification** to one independent subagent when supported and allowed. Give it the absolute paths to [Verify](references/verify.md), each target specification and app, relevant source versions and agreed exceptions. For merges include the requested behaviors, source observations, exclusions and interaction checks. Ask it to follow Verify, run the checks and return evidence without changing the builds or spec. Pass on user constraints. Wait for its results. The verifier must not delegate again.
3. If delegation is unavailable, fails or leaves gaps, read [Verify](references/verify.md) and run those checks yourself. A blocked tool should stop only the checks that require it.
4. For implementation requests, follow [Repair](references/repair.md) for failures and retest. For verification only, report failures without repairs.
5. During development, review any new boundary or transition the checks revealed. Apply the same [capture criteria](references/specification.md#tests) and run affected checks again if expectations changed. Only the implementing agent updates specifications.

Report what ran, expected and observed outcomes, and evidence for each version. Separate PASS, FAIL and NOT TESTED. Identify who performed verification. Report unresolved gaps even when lint passes. Put subjective choices in Decision Review, outside the test scores.

## Task Report

End substantive work with a short handoff in the user's language, in chat only. Lead with the request and outcome in one sentence. Use these labels in order, omitting empty sections. For a simple answer or tiny edit, respond directly. Respect any requested format.

- **Done** — What changed, where to try it, and any temporary defaults. Separate **Open** work from completed work and say what blocked it.
- **Specification** — Which decisions were captured and which were only tried. Combine with Capture Review to avoid repetition.
- **Checks** — Group checks with the same outcome, retaining the evidence required above. Keep skipped checks and failures visible.
- **Next** — Give a concrete action and reason for each item. **Required** only for unmet obligations in the agreed scope, **Recommended** for a useful follow-up, **Optional** for an enhancement. Never manufacture more work.
- **Decisions** — Include the outstanding questions below only when needed. Keep reports in chat. Never store them in history or specifications.

## Decision Review

- **Ask now** if the answer gates safe progress, changes an established workflow, resolves a material conflict or determines an irreversible action. Explain the consequences before that step. Pause only dependent work. Never guess permission.
- **Ask together at the end** about independent consequential choices that can wait, including what to keep after a trial. Continue with reversible local defaults where appropriate. Use one numbered question per decision in the final reply, not separate interactive prompts. For each, compare lettered options in a compact table with the effect and trade-off. Mark a recommendation and explain why it fits. Show how to reply once, e.g. `1-A, 2-B`, or in free text.
- Accept partial answers. Apply only clear decisions in scope. Leave unanswered choices open. A recommendation is never consent. Skip routine details, settled or explicitly deferred questions. Do not repeat a question already answered during the task.
