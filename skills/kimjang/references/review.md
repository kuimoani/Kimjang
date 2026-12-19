# Review

For a [Merge Preview](generate.md#selective-merge), inspect the sources and report the proposed combination without writing. For a built merge, include the user's selected behaviors and their interactions in the checks even when the shared YAML is unchanged.

For an inventory of existing behavior or gaps in the spec, follow [Reverse Capture](specification.md#reverse-capture) in read-only mode. Keep new candidates separate from checks of agreed requirements.

If the user only wants to review proposed requirements, follow [Capture Review](specification.md#capture-review) without editing files. For an implementation review, continue below.

Read the project rules, requested features and relevant [feature files](specification.md#feature-files). Report missing parents and duplicate names. Check nested features and preserve their paths.

Before inspecting code, derive expected outcomes for each version from the shared and local YAML and the request. Identify shared obligations, approved exceptions and local requirements. Compare by meaning and scope. Report unexplained conflicts separately. List each applicable Rule, Case and Example. Include visual directions from styles and ordinary rules. Identify the specific attributes to check against [references](specification.md#styles-and-references). Separate compound behaviors and list intent without agreed criteria separately.

Compare the implementation to that list. Look for missing behavior and constant results that only match one example. If the request includes implementation or verification, return to SKILL.md for the independent check. Source inspection alone cannot establish a behavioral pass.
