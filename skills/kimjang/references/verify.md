# Verify

Use only the current YAML, requested outputs and user constraints as the basis for this check. Do not delegate further. Leave the builds and specification intact. Respect any limit on writing tests.

For each new Output, check the actual runtime, frameworks and relevant feature technologies against its creation Snapshot. Compare with the shared spec at creation. Only project and feature `stack` fields may differ. A field named stack inside example data is ordinary data. Verify mandatory technology rules. For existing apps, report relevant technology differences without assuming a migration. Check that edits preserve historical Snapshots.

For a [Selective Merge](generate.md#selective-merge), test the result against the applicable current requirements and the requested combination. Replay each source example on the result and exercise at least one path across the combined parts. Check retained target behavior, exclusions, untouched donors and Snapshots, and independence from donor files. For example, use a keyboard shortcut to pause the timer and check that the imported progress display also stops. Report any unavailable baseline separately.

1. Read the current project and feature rules, cases and examples including nested features. Include the [specs/ tree](specification.md#feature-files) and report invalid or missing inputs. Split compound rules into observable checks. Derive expectations from the specification before examining outputs.
2. **Run a test on real application logic first.** Load every Example input and expected value from YAML at test time. Run each Case with the stated conditions and action. Check additional inputs and boundaries derived from rules. Start from a clean state for independent cases. Check repeated use separately where relevant.
3. Exercise each version. Use the actual entry point or import the real module. If the UI is unavailable, use a runtime with minimal substitutes for unavailable dependencies. Do not reimplement the application as the test subject. Assert expected results, exit nonzero on failure and confirm the test detects a wrong result using an isolated control.
4. Verify visible and audible effects directly when required. Compare what is happening with what is displayed at two or more points in time. A label alone proves only its own text. If a tool fails, finish all independent checks.
5. Return evidence in the conversation. Identify the Output path, Rule, Case or Example, input or action, expected and observed results, command or method, and status. Include test paths when available. Separate differences deferred by the user from failures to repair. Do not write a verification file or reuse a previous pass after code or requirements change.

PASS requires an observed match. FAIL means a mismatch or confirmed missing required behavior. NOT TESTED means insufficient evidence. Give the reason and the missing check. A description with no agreed criteria gets no score. Lint, syntax checks and the existence of UI elements do not prove behavior.

Flag known differences outside the requested edit separately. Report the observed behavior and the current requirement briefly. Keep them out of automatic repair. A successful scoped edit does not imply full conformance.
