# Changelog

## v0.5 · 2026-12-20 (KST)

Kimjang Skill and both kjlint implementations ship as 0.5.0 and support [Specification v0.5](SPEC.md).

- **Start with one app.** Work on the main project by default. Ask for alternatives in `outputs/` when you want to compare approaches, then apply selected changes to the main app with Selective Merge.
- **Start small.** Every `project.yml` now requires `kimjang: "0.5"` and a nonblank `project` name. Features and rules can start as strings and expand into named objects. Rules can nest.
- **Check behavior with `tests`.** Replace `cases` and `examples` with named tests using `input` and `expected`. Attach a test to a feature or to the specific rule it checks. An optional `desc` explains why it matters.
- **Inspect the spec without maturity targets.** kjlint reports rule and test counts. Levels and `--target` have been removed. The agent verifies behavior by running the implementation.
- **Organize growing projects.** Split features into `features/`. Existing `specs/` trees remain supported. Keep optional `history` inline or in `history.yml`. History is excluded from Spec Diff.
- Try the revised [Quickstart](https://kuimoani.github.io/Kimjang/en/quickstart.html) and six interactive examples in nine languages.

## v0.4 · 2026-12-19 (KST)

Kimjang Skill and both kjlint implementations ship as 0.4.0 and support [Specification v0.3](SPEC.md).

- **Resume work across sessions.** The first explicit development request adds one reminder to the project's agent instructions. Team guidance stays in place. Review-only requests leave files untouched.
- **Track each Output independently.** Each Output's `project.yml` now describes its current requirements. The agent compares it with the shared specification before editing. To preserve an earlier state, branch or use version control. Existing projects are not bulk migrated.
- **Compare visual alternatives.** Use optional [styles](SPEC.md#styles-and-visual-references) at project or feature scope. Point to a reference and describe which details matter. The agent checks the running app. Both linters validate and compare styles without changing maturity. Try the [Pomodoro Timer](https://kuimoani.github.io/Kimjang/en/pomodoro.html#timer-styles).
- **Write in your working language.** New specifications follow the conversation unless the project specifies a language. Existing specifications retain their language. YAML keys stay in English.
- **Review results in chat.** Task Reports separate changes, evidence and next steps. Decision Review groups choices that can wait and raises blockers before dependent work.

## v0.3 · 2026-12-18 (KST)

- List technologies in an optional [stack](SPEC.md#technology-stack) at project or feature scope. Both linters validate it without changing maturity.
- Each new Snapshot records the stack used for that build. Keep existing technologies during edits unless a change is requested. A Capture Checkpoint can clarify which choices should carry over.

- Follow six interactive tutorials in nine languages, from capturing a task ordering choice to refactoring a survival game. Try Brick Breaker to see how multiball and combos interact.
- The shared Skill and both kjlint implementations ship as 0.3.0. The YAML specification has its own version.

- **Breaking change in YAML Specification v0.2.** Replace `file` links with complete features in `specs/` or inline. A folder needs a sibling feature file with the same stem. Sibling names must be unique. [Migration steps](SPEC.md#migrating-a-linked-v01-specification).
- Both kjlint implementations resolve the directory tree and match sibling features by name. Only the baseline of `--compare` can read older linked Snapshots.
- Ask the Skill for Specification Refactoring to preview structural changes, compare with the pre-edit specification and review meaning and maturity.

- Combine selected behaviors across versions with Selective Merge. Review conflicts before editing, preserve unrelated versions and verify the combined behavior. Only explicit lasting decisions change the shared spec.
- Add Reverse Capture to the shared Skill. Start from an existing app, inspect selected behavior and capture decisions without turning defaults or suspected bugs into requirements.

## v0.2 · 2026-12-18 (KST)

- Add Capture Review to the shared Skill. Check feedback against the actual YAML changes and briefly explain mixed or ambiguous decisions. Keep one-off trials and deferred choices out of shared requirements.
- Try defaults in the first build without turning them into requirements. After the trial, ask about important choices still open.
- Keep a creation snapshot and referenced files beside each runnable `app/`. Compare before every edit or branch. Ask only when the impact or relevant scope is unclear. Edit in place by default and report verification evidence per build in the conversation.
- Add `kjlint --compare` for resolved specifications, optional `--advice` for duplicate rules and conflicting examples, and a list of referenced files in JSON reports.
- The Skill and kjlint are now v0.2. The YAML specification remains v0.1.

## v0.1 · 2026-12-17 (UTC)

- Define a list-based YAML specification, optional feature references and three maturity levels. A valid draft can be implemented at any level.
- Support the same kjlint checks and reports in Python and Node.js.
- Deliver one shared Kimjang Skill for Codex and Claude Code with the Generate, Evolve and Capture workflow and implementation checks.
- Provide an offline Quickstart, four interactive tutorials and nine language editions.

### Compatibility

The specification uses major.minor versions. During 0.x, a breaking specification change increments the minor version. Record the change and migration steps here. The CLI and Skill have independent releases. Each kjlint JSON report includes the tool version and supported specification version. Plugin packages derive their versions from the Skill.
