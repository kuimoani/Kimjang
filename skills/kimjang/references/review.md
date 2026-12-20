# Review

For a [comparison](outputs.md#discovery), report differences in chat only. For a build, check the requested target, its spec and its app.

For a [Merge Preview](generate.md#selective-merge), inspect the sources and report the proposed combination without writing. For a built merge, include the user's selected behaviors and their interactions in the checks even when the source YAML is unchanged.

For an inventory of existing behavior or gaps in the spec, follow [Reverse Capture](specification.md#reverse-capture) in read-only mode. Keep new candidates separate from checks of agreed requirements.

If the user only wants to review proposed requirements, follow [Capture Review](specification.md#capture-review) without editing files. For an implementation review, continue below.

Read the project rules, requested features and relevant [feature files](specification.md#feature-files). Report missing parents and duplicate names. Read string entries as names. Traverse nested features and rules and keep the owning path for each test. Do not descend into test data.

Before inspecting code, derive expected outcomes for each version from its own YAML and the request. Identify the intended scope and any agreed exceptions. Compare by meaning and scope. Report unexplained conflicts separately. List each applicable rule and test. Include visual directions from styles and ordinary rules. Identify the specific attributes to check against [references](specification.md#styles-and-references). Separate compound behaviors and list intent without agreed criteria separately.

For each affected limit, identify the nearest accepted and rejected inputs. Note which outcomes are confirmed and which are already covered by tests. Counts cannot establish boundary coverage.

Compare the implementation to that list. Look for missing behavior and constant results that only match one example. If the request includes implementation or verification, return to SKILL.md for the independent check. Source inspection alone cannot establish a behavioral pass.
