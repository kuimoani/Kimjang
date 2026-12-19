# Verify

Use the shared YAML, target specifications, requested outputs and user constraints. Do not delegate further. Leave builds and specifications intact. Respect limits on writing tests.

For each target compare the complete local specification with the root. Check the actual stack, distinctive local behaviors and applicable shared rules. Confirm that only scoped decisions were captured. Do not infer a waiver from a diff. Report unexplained discrepancies separately. Test the expected behavior even when the agent edited the YAML. Check unselected apps and specifications for accidental edits. A field named stack in example data remains ordinary data.

For a [Selective Merge](generate.md#selective-merge), test the result against the applicable current requirements and the requested combination. Replay each source example on the result and exercise at least one path across the combined parts. Check retained target behavior, exclusions, untouched donors and their specifications, and independence from donor files. For example, use a keyboard shortcut to pause the timer and check that the imported progress display also stops. Report any unavailable baseline separately.

1. Read the current project and feature rules, cases and examples including nested features. Include the [specs/ tree](specification.md#feature-files) and report invalid or missing inputs. Split compound rules into observable checks. Derive expectations from the specification before examining outputs.
2. **Run a test on real application logic first.** Load every Example input and expected value from YAML at test time. Run each Case with the stated conditions and action. Check additional inputs and boundaries derived from rules. Start from a clean state for independent cases. Check repeated use separately where relevant.
3. Exercise each version. Use the actual entry point or import the real module. If the UI is unavailable, use a runtime with minimal substitutes for unavailable dependencies. Do not reimplement the application as the test subject. Assert expected results, exit nonzero on failure and confirm the test detects a wrong result using an isolated control.
4. Follow [Visual Verification](#visual-verification) for appearance. Verify visible and audible effects directly when required. Compare what is happening with what is displayed at two or more points in time. A label alone proves only its own text. If a tool fails, finish all independent checks.
5. Return evidence in the conversation. Identify the Output path, Rule, Case or Example, input or action, expected and observed results, command or method, and status. Include test paths when available. Separate differences deferred by the user from failures to repair. Do not write a verification file or reuse a previous pass after code or requirements change.

PASS requires an observed match. FAIL means a mismatch or confirmed missing required behavior. NOT TESTED means insufficient evidence. Give the reason and the missing check. A description with no agreed criteria gets no score. Lint, syntax checks and the existence of UI elements do not prove behavior.

Flag known differences outside the requested edit separately. Report the observed behavior and the current requirement briefly. Keep them out of automatic repair. A successful scoped edit does not imply full conformance.

## Visual Verification

1. For each Output, identify the state to reproduce and the agreed criteria in styles, rules and the request. Use [Styles and references](specification.md#styles-and-references) to find the relevant material. Compare only requested aspects. A missing reference does not block checks that have their own explicit criteria.
2. Run the app and inspect the rendered screen in the requested state. Use screenshots, rendered element bounds, sampled colors or equivalent evidence. For changes over time check multiple states. Source code, a CSS declaration or a successful lint alone cannot prove a match.
3. Report the state, attribute, expectation, observation and method per version. PASS and FAIL require observable criteria. Mark a blocked comparison NOT TESTED with the reason, including when the screen or necessary reference is unavailable. Do not infer an exact tolerance or a similarity score.
4. Describe subjective choices separately for [Decision Review](../SKILL.md#decision-review). Ask only about consequential open choices after the user can try them. During verification alone leave files unchanged. Return objective failures to the implementing agent for [Repair](repair.md) and repeat the same observation.
