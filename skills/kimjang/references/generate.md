# Build

Read the current specification using [Specification](specification.md). Find the decisions already made and distinguish them from choices left open. If a new choice changes how the user works, ask before committing to it. Use reversible defaults for ordinary details.

## Choose the operation

- **Generate** creates a new Output per requested alternative. Keep inputs and unrelated conditions stable.
- **Evolve** edits the chosen Output's `app/` in place. Use the request or clear context. Ask when unsure. Never assume the newest folder is selected. Only branch when asked to compare alternatives or preserve the original.
- For an existing project outside this layout, respect its structure. Never move it into an Output without a request.

## Before every Evolve

1. Compare the chosen creation Snapshot to the current root after any agreed Capture. Use [Spec Diff](specification.md#spec-diff) before writing to any Output, even when branching.
2. For any difference, show the feature names and old → new values for all changes. Ask which changes to apply with the requested edit and **wait**. Do this even if the app already implements a change or a previous request covered it. A diff describes requirements, not the code.
3. If a Snapshot is missing or unreadable, report the gap and agree on scope before proceeding. Never reconstruct a historical file from today's requirements. If both specs match, continue without a diff question.
4. Apply only the confirmed scope. Preserve unrelated behavior, all Snapshots and other Outputs. Keep deferred requirements visible in the verification report. Never edit the root to hide a difference.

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
