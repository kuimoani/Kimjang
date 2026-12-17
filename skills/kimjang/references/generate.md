# Build

Read the current specification using [Specification](specification.md). Respect agreed behavior. Ask before changing an established workflow if a trade-off remains unresolved.

## First build

1. If there is no spec, write the user's goal in the root `project.yml`. A single `desc` is enough. Keep this run's instructions (such as how many alternatives to build) out of the product description.
2. Choose reversible defaults in the app so the user can try it now. Keep assumptions out of every YAML field, including rules, cases and examples. Even a common default shared by every version is still a trial.
3. Show the result first. After the user tries it, ask one focused question only if changing a default in future versions would matter to them. For example, “I used 25 minutes of focus and 5 minutes of rest. Which times should future versions keep?” Skip minor details and decisions already made or deferred. Capture only what they confirm.

## Choose the operation

- **Generate** creates a new Output per requested alternative. Keep inputs and unrelated conditions stable.
- **Evolve** edits the chosen Output's `app/` in place. Use the request or clear context. Ask when unsure. Never assume the newest folder is selected. Only branch when asked to compare alternatives or preserve the original.
- When improving an existing feature with incomplete requirements, use [Reverse Capture](specification.md#reverse-capture) on the affected behavior first. A code change alone does not authorize documenting the whole app.
- For an existing project outside this layout, respect its structure. Never move it into an Output without a request.

## Before every Evolve

1. Compare the chosen creation Snapshot to the current root after any agreed Capture. Use [Spec Diff](specification.md#spec-diff) before writing to any Output, even when branching.
2. Check the relevant behavior in the selected app. A Snapshot records the spec at creation. The app can have changed since then. If comparison is unavailable, disclose the gap, never invent a Snapshot and ask if you cannot establish impact.
3. Decide separately for each difference, including when branching:
   - **Explicit scope** — Follow the user's instruction to include or exclude a change. Do not ask again.
   - **Already applied** — If the app meets the current requirement, continue without asking.
   - **Unrelated** — Preserve the existing behavior and briefly mention the remaining difference with the result. For example, “I enlarged the digits. This version still runs for 25 minutes. The current spec says 50.”
   - **Unclear** — If a difference affects the request and the intended scope is unclear, or you cannot tell whether it affects the work, explain the relevant alternatives and **wait** for an answer before the affected edit or branch.
4. With no unresolved decision, proceed immediately. Keep all Snapshots and other Outputs intact. Tell the verifier which differences are outside the request. Do not repair them or change the root to remove them.

## Create an Output

For Generate and requested branches only:

1. Use a fresh directory directly under `outputs/`. Default to the next unused number and a short label, such as `001-piano`. Never overwrite or merge into an existing destination.
2. Copy the root `project.yml` and **only** its reachable detail files beside `app/`. Keep their exact contents and relative paths. Use the validated `files` list from [Lint](specification.md#lint). If unavailable, follow explicit links from each containing file. Check for missing files, cycles, paths escaping the root, symlinks and collisions with `app/` before writing. Resolve problems with the user instead of skipping files.
3. Verify the copy against the root, including references. Keep it unchanged even after in-place edits. It records the shared spec at creation, not the exact code or branch exceptions.
4. Put the runnable project and its tests in `app/`. For a branch, start from the selected app, never its old Snapshot. Keep deployment independent of the surrounding files. Do not create an output index, lineage fields, selected-version file or verification YAML.

## Implement and check

- Separate domain logic from interface code where practical so it can run without the interface. Implement the rule for changing inputs. Examples are checks of that rule.
- Apply [Capture Review](specification.md#capture-review) to feedback. Keep provisional behavior out of shared YAML. Let users try the result before asking about any remaining choices.

Continue to Review in SKILL.md as soon as the builds are ready.
