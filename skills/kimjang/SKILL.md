---
name: kimjang
description: Use Kimjang to build and verify software, combine features from different versions (Selective Merge), discover requirements in existing apps (Reverse Capture), or write, refactor and lint project.yml and specs/.
metadata:
  version: "0.3.0"
---

# Kimjang Skill v0.3.0

Read the root project.yml and discover its optional [specs/ tree](references/specification.md#feature-files) for agreed behavior and the optional [stack](references/specification.md#stack) when present. A project.yml inside an Output is its creation Snapshot. Never edit it. Write project files in English by default and reply in the user's language. Resolve skill resources from this SKILL.md directory.

For feedback on requirements or a working version, follow [Capture Review](references/specification.md#capture-review) even during a build. Check scope before editing and check the resulting changes before reporting. A request to discuss, review or verify alone is read-only.

On first use in a workspace, check the [kjlint runtime](references/specification.md#lint) before relying on it. Reuse a working setup for this session. Do not install software automatically. Missing tools never block prototyping.

## Choose the task

- **Specification Refactoring**. To split, consolidate or reorganize requirements, follow [Refactor](references/specification.md#specification-refactoring). Review alone is read-only. Keep apps and creation Snapshots intact.

- **Selective Merge**. To combine parts of several versions, follow [Selective Merge](references/generate.md#selective-merge) first. Edit a named target in place. If the request combines peers or asks for a separate version, keep the originals and create a new Output. Preview alone is read-only.

- **Reverse Capture**. To adopt Kimjang in an existing app, find unrecorded behavior or extract requirements from code, follow [Reverse Capture](references/specification.md#reverse-capture). It works without project.yml. Review alone writes nothing. Never turn observed behavior into a rule without a user decision.

- **Generate or Evolve**. Follow [Build](references/generate.md). Keep trials out of shared YAML. Record each new build’s actual stack in its creation Snapshot. Use a [Capture Checkpoint](references/specification.md#capture-checkpoint) only for important open choices. Always compare before editing or branching. Ask about a difference only when its impact or the relevant scope is unclear. Verify the builds in the same request once scope is clear.
- **Review or verify only**. Follow the requested scope. Leave the implementation and specification unchanged. A review alone can stop after [Review](references/review.md).
- **Write, Capture or lint**. Read [Specification](references/specification.md). Apply clear decisions without a separate approval step. Never require a maturity level before prototyping.

## Verify each implementation

1. Read [Review](references/review.md) and list what each version must do.
2. **Delegate verification** to one independent subagent when supported and allowed. Give it the absolute paths to [Verify](references/verify.md), the YAML and every output. For merges include the requested behaviors, source observations, exclusions and interaction checks. Ask it to follow Verify, run the checks and return evidence without changing the builds or spec. Pass on user constraints. Wait for its results. The verifier must not delegate again.
3. If delegation is unavailable, fails or leaves gaps, read [Verify](references/verify.md) and run those checks yourself. A blocked tool should stop only the checks that require it.
4. For implementation requests, follow [Repair](references/repair.md) for failures and retest. For verification only, report failures without repairs.

Report what ran, expected and observed outcomes, and evidence for each version. Separate PASS, FAIL and NOT TESTED. Identify who performed verification. Report unresolved gaps even when lint passes.
