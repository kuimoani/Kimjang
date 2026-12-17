# Review

For a [Merge Preview](generate.md#selective-merge), inspect the sources and report the proposed combination without writing. For a built merge, include the user's selected behaviors and their interactions in the checks even when the shared YAML is unchanged.

For an inventory of existing behavior or gaps in the spec, follow [Reverse Capture](specification.md#reverse-capture) in read-only mode. Keep new candidates separate from checks of agreed requirements.

If the user only wants to review proposed requirements, follow [Capture Review](specification.md#capture-review) without editing files. For an implementation review, continue below.

Read the project rules, requested features and relevant referenced YAML. Resolve each file from its containing document, report missing files and stop cycles. Check nested features and preserve their paths.

Before inspecting code, derive expected outcomes from the current YAML. List each Rule, Case and Example per version. Separate the observable behaviors in compound rules. A different design still has to meet the same requirements. List intent without agreed criteria separately.

Compare the implementation to that list. Look for missing behavior and constant results that only match one example. If the request includes implementation or verification, return to SKILL.md for the independent check. Source inspection alone cannot establish a behavioral pass.
