# Build

Read the current specification using [Specification](specification.md). Apply [Stack](specification.md#stack) at the project and relevant feature scopes. Respect agreed behavior. Ask before changing an established workflow if a trade-off remains unresolved.

## First build

1. If there is no spec, write the user's goal in the root `project.yml`. A single `desc` is enough. Keep this run's instructions (such as how many alternatives to build) out of the product description.
2. Choose reversible defaults in the app so the user can try it now. Keep assumptions out of shared YAML, including rules, cases and examples. Even a common default shared by every version is still a trial.
3. Show the result first. Follow [Capture Checkpoint](specification.md#capture-checkpoint) for pending choices. After the user tries it, ask one focused question only if changing a default in future versions would matter to them. For example, “I used 25 minutes of focus and 5 minutes of rest. Which times should future versions keep?” Skip minor details and decisions already made or deferred. Capture only what they confirm.

## Choose the operation

- **Selective Merge** combines selected parts of existing versions. Use the [merge procedure](#selective-merge) to choose the destination before using Generate or Evolve.

- **Generate** creates a new Output per requested alternative. Keep inputs and unrelated conditions stable.
- **Evolve** edits the chosen Output's `app/` in place. Use the request or clear context. Ask when unsure. Never assume the newest folder is selected. Only branch when asked to compare alternatives or preserve the original.
- When improving an existing feature with incomplete requirements, use [Reverse Capture](specification.md#reverse-capture) on the affected behavior first. A code change alone does not authorize documenting the whole app.
- For an existing project outside this layout, respect its structure. Never move it into an Output without a request.

## Selective Merge

1. **Identify the destination.** “Add B’s shortcuts to A” or “Make A behave like B” edits A in place. “Combine A’s layout and B’s shortcuts” creates a new Output, even if you use A as the base. A request to preserve, compare or make another version also creates a new Output. Never overwrite a peer just because you chose it as the implementation base. Ask if the target or sources cannot be identified.
2. **Check each source.** Resolve the current spec. Compare each available creation Snapshot to it using [Spec Diff](specification.md#spec-diff). Use [Reverse Capture](specification.md#reverse-capture) to check the selected behaviors in the actual apps, including the target before editing. Note a representative input and result per part. For “B feels easier”, distinguish plausible reasons with a concrete example. Do not guess which difference matters.
3. **Resolve scope before editing.** For a new combined product, use current shared requirements for unselected behavior. For an in-place edit or a preserved copy of a named target, follow [Evolve](#before-every-evolve) for unrelated differences. Never import unrelated settings from a donor. If a selected behavior conflicts with the current spec or another selection, respect explicit instructions, including local exceptions. Otherwise show the alternatives for the same action and wait for the unresolved decision before writing affected files.
4. **Merge Preview**. On request or for a consequential conflict, briefly show the destination, what comes from each source, which current rules apply and the open choice. Ask one focused question only if needed. For a preview alone, stop without edits. For a clear build, proceed without a separate approval or a routine preview.
5. **Keep Merge separate from Capture.** A combination is local by default. Apply [Capture Review](specification.md#capture-review) to explicit lasting decisions before taking a new Snapshot. Recheck affected comparisons after Capture. Keep provenance and previews in chat. Never add merge metadata to YAML.
6. **Build.** Prefer a suitable base app. Preserve selected details, reuse compatible code and recreate incompatible parts from the observed behavior. Respect an explicit rebuild request. Keep the result runnable independently of donors. Follow [Create an Output](#create-an-output) for a new destination. Otherwise edit only the target app. Leave other apps and all existing Snapshots intact.
7. **Verify.** Follow [implementation checks](../SKILL.md#verify-each-implementation). Check each part and how they work together. After the trial, ask only about consequential choices still open.

For example, if the root says 50 minutes and A uses 25, a new timer combining A’s layout and B’s chart uses 50. If the user asks for A’s timer behavior, ask which duration they mean unless they already specified it. When adding B’s chart to A in place, leave an unrelated 25-minute setting alone and mention it.

## Before every Evolve

1. Compare the chosen creation Snapshot to the current root after any agreed Capture. Use [Spec Diff](specification.md#spec-diff) before writing to any Output, even when branching.
2. Check the relevant behavior in the selected app. A Snapshot records the spec at creation. The app can have changed since then. If the reason for a difference is unknown, describe what you observed without assuming a deliberate exception or a regression. If comparison is unavailable, disclose the gap, never invent a Snapshot and ask if you cannot establish impact.
3. Decide separately for each difference, including when branching:
   - **Explicit scope** — Follow the user's instruction to include or exclude a change. Do not ask again.
   - **Already applied** — If the app meets the current requirement, continue without asking.
   - **Unrelated** — Preserve the existing behavior and briefly mention the remaining difference with the result. For example, “I enlarged the digits. This version still runs for 25 minutes. The current spec says 50.”
   - **Unclear** — If a difference affects the request and the intended scope is unclear, or you cannot tell whether it affects the work, explain the relevant alternatives and **wait** for an answer before the affected edit or branch.
4. With no unresolved decision, proceed immediately. Keep all Snapshots and other Outputs intact. Tell the verifier which differences are outside the request. Do not repair them or change the root to remove them.

Keep the selected app’s actual technology for edits and branches unless a change is requested. Widen gaps in a Godot build without asking to switch to the shared Phaser default. If “bring everything up to date” could imply a migration, clarify that scope first. After a requested in-place migration, the existing Snapshot still describes the original build.

## Create an Output

For Generate, requested branches and merges with a new destination:

1. Use a fresh directory directly under `outputs/`. Default to the next unused number and a short label, such as `001-piano`. Never overwrite or merge into an existing destination.
2. Start from the current project.yml and every discovered feature file in specs/. Use the validated JSON files list from [Lint](specification.md#lint). Without the CLI, follow [Feature files](specification.md#feature-files). Stop on an invalid tree or links. Preserve relative paths. Exclude unrelated files.
3. Build the runnable project and tests in `app/`. For a branch, start from the selected app, never its old Snapshot. Keep deployment independent of the surrounding files.
4. Before sealing this new Output, write its creation Snapshot alongside app/. Preserve all shared requirements. Only project and feature `stack` fields may differ. Record the technologies actually used, including agent choices when the root had no stack. Replace incompatible defaults for this variant, keep compatible choices, and avoid listing transitive dependencies. Never write trial choices to the shared project.
5. Lint the Snapshot and compare it with the current project. Account for every technology difference against the new app. Verify all other fields and the complete spec file tree are unchanged. Avoid reformatting unrelated content. Freeze the Snapshot. Never rewrite it during Evolve or Capture. Do not add a registry, lineage fields, selected-version file or verification YAML.

## Implement and check

- Separate domain logic from interface code where practical so it can run without the interface. Implement the rule for changing inputs. Examples are checks of that rule.
- Apply [Capture Review](specification.md#capture-review) to feedback. Keep provisional behavior out of shared YAML. Let users try the result before asking about any remaining choices.

Continue to Review in SKILL.md as soon as the builds are ready.
