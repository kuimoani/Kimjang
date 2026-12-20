# Verify

Use the request, each target's own specification and implementation, and applicable user constraints. Do not delegate further. Leave builds and specifications intact. Respect limits on writing tests.

Check main by default. For a targeted alternative, use its independent requirements. Compare versions only when relevant. Check actual technology and distinctive behavior, approved exceptions, untouched siblings and [history](outputs.md#history) where present. A difference between versions alone is not a defect. Report incorrect summaries or unsupported entries without editing them. Test the expected behavior even when the agent edited the YAML.

For a [Selective Merge](generate.md#selective-merge), test the result against the applicable current requirements and the requested combination. Replay each applicable source test on the result and exercise at least one path across the combined parts. Check retained target behavior, exclusions, untouched donors and their specifications, and independence from donor files. For example, use a keyboard shortcut to pause the timer and check that the imported progress display also stops. Report any unavailable baseline separately.

1. Read the current project and feature rules, tests including nested features. Include the [feature tree](specification.md#feature-files) and report invalid or missing inputs. Split compound rules into observable checks. Derive expectations from the specification before examining outputs.
2. **Run a test on real application logic first.** Load each applicable test input and expected value from YAML at run time, including tests under project rules, features and recursively nested rules. Exercise the specified actions. Compare actual values and types, including false, zero and null. Never count a test as passed because it appears in YAML. Check additional inputs and boundaries derived from rules. Start from a clean state for independent cases. Check repeated use separately where relevant.
   - At a confirmed limit, exercise the last allowed input and the first rejected input, even if only one appears in YAML. Check resulting state as well as the response. Report a missing [boundary case](specification.md#tests) separately from a failed test. Do not invent an expected outcome or edit the spec during verification.
3. Exercise each version. Use the actual entry point or import the real module. If the UI is unavailable, use a runtime with minimal substitutes for unavailable dependencies. Do not reimplement the application as the test subject. Assert expected results, exit nonzero on failure and confirm the test detects a wrong result using an isolated control.
4. Follow [Visual Verification](#visual-verification) for appearance. Verify visible and audible effects directly when required. Compare what is happening with what is displayed at two or more points in time. A label alone proves only its own text. If a tool fails, finish all independent checks.
5. Return evidence in the conversation. Identify the target path, rule or test, input or action, expected and observed results, command or method, and status. Include test paths when available. Separate differences deferred by the user from failures to repair. Do not write a verification file or reuse a previous pass after code or requirements change.

When a check reveals a useful missing [test](specification.md#tests), report the supporting rule and expected result to the implementing agent. Separate unresolved decisions from confirmed expectations. Do not edit YAML, promote observed defaults or count missing documentation as a behavior failure.

PASS requires an observed match. FAIL means a mismatch or confirmed missing required behavior. NOT TESTED means insufficient evidence. Give the reason and the missing check. A description with no agreed criteria gets no score. Lint, syntax checks and the existence of UI elements do not prove behavior.

Flag known differences outside the requested edit separately. Report the observed behavior and the current requirement briefly. Keep them out of automatic repair. A successful scoped edit does not imply full conformance.

## Visual Verification

1. For each target, identify the state to reproduce and the agreed criteria in styles, rules and the request. Use [Styles and references](specification.md#styles-and-references) to find the relevant material. Compare only requested aspects. A missing reference does not block checks that have their own explicit criteria.
2. Run the app and inspect the rendered screen in the requested state. Use screenshots, rendered element bounds, sampled colors or equivalent evidence. For changes over time check multiple states. Source code, a CSS declaration or a successful lint alone cannot prove a match.
3. Report the state, attribute, expectation, observation and method per version. PASS and FAIL require observable criteria. Mark a blocked comparison NOT TESTED with the reason, including when the screen or necessary reference is unavailable. Do not infer an exact tolerance or a similarity score.
4. Describe subjective choices separately for [Decision Review](../SKILL.md#decision-review). Ask only about consequential open choices after the user can try them. During verification alone leave files unchanged. Return objective failures to the implementing agent for [Repair](repair.md) and repeat the same observation.
