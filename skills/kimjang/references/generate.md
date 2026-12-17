# Build

Read the current specification using [Specification](specification.md). Find the decisions already made and distinguish them from choices left open. If a new choice changes how the user works, ask before committing to it. Use reversible defaults for ordinary details.

- Generate the requested alternatives from the same requirements. Preserve prior outputs. Keep inputs consistent when comparing versions.
- Evolve from the selected version. Preserve unrelated behavior and keep the previous version available.
- Separate domain logic from interface code where practical so it can run without the interface. Implement the rule for changing inputs. Examples are checks of that rule.
- Apply [Capture Review](specification.md#capture-review) to feedback. Keep provisional behavior out of shared YAML. Let users try the result before asking about any remaining choices.

Continue to Review in SKILL.md as soon as the builds are ready.
