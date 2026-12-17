# Specification and Capture

Start with a project name or a single desc. Use a list of named features. Each can have an id, desc, rules, cases, examples and nested features. Use ids for stable references when needed. Resolve file links relative to their containing YAML. Stop cycles and report missing files. Project rules apply across outputs. Read relevant parents without assuming rule inheritance.

Write a rule as text or as an object with text and optional desc. A complete named case has given, when and then. An example has input and expected. Treat embedded code as explanatory text. See the installed schema at `scripts/schema/kimjang.schema.json`.

## Capture decisions

Record a clear requirement directly in the relevant feature. Update the existing rule in place, preserve ids and keep related cases and examples consistent. If the requirement already holds, leave it alone. Skip ordinary details. Choosing a version does not select every behavior in it.

Before changing how people use the software, ask about unresolved changes to an established workflow. For a first build, let people try reversible defaults without recording them. After they try the result, ask only about important choices that remain open for future versions. A passing lint report cannot answer that question.

### Capture Review

1. Check the requested action. For discussion, review or verification alone, leave files unchanged and describe any proposal as a proposal.
2. Split the feedback into individual decisions. Compare each with the relevant YAML, including referenced files.
   - **Confirmed** — Apply the agreed behavior at its stated scope without asking again.
   - **Trial** — Keep a one-off change in the requested output only.
   - **Open** — Keep undecided choices out of the spec. Respect an explicit deferral. If the scope is ambiguous, ask one focused question about that part. For conflicting decisions, show both outcomes for the same input. Continue independent work.
3. Compare your edits with the starting files. Check for missing decisions, stale cases and unintended changes. Correct only your own mistakes. Keep trials, open questions and the review itself out of YAML. Run lint after YAML changes.
4. Keep this check internal for a single clear scope. For mixed scopes or a decision requiring judgment, briefly report only the relevant outcomes in the user's language. Distinguish changes you verified from proposals or trials still to run. A focused question can be the whole review. Do not add a second approval step.

Example after updating the rule and building the trial

- Recorded in project.yml — Click anywhere on a photo to select it.
- B only — Larger previews.
- Still open — How many photos can be selected.

## Spec Diff

Always compare before an edit or branch. Follow [Before every Evolve](generate.md#before-every-evolve) to decide whether a question is needed.

Use the available [CLI](#lint) with the current root first and the creation Snapshot as baseline:

```text
node "<SKILL_DIR>/scripts/kjlint.mjs" project.yml --compare outputs/001-piano/project.yml --json
```

Use the same arguments with Python. Compare from Snapshot to root. Map array indices in `changes` to names in the expanded spec. An empty list means equal content. Missing or null changes mean the result is unavailable. If the CLI is unavailable, compare the complete YAML manually, resolving references recursively. Never assume a match.

When splitting a specification, keep a temporary copy of the original and all references. Preserve names, ids, order, rules, cases, examples and descriptions. Run the comparison with `--advice`. Expect zero changes for a layout-only refactor. Review duplicate rules and conflicting examples without blocking on advice alone.

## Lint

Resolve SKILL_DIR from the directory containing SKILL.md, including when installed in a plugin. Use absolute paths. Check the runtime once per session and retry detection if the environment changes.

1. Check `node --version`. With Node.js 20+ and the bundled `scripts/kjlint.mjs`, use the first command below. No npm install is needed.
2. Otherwise check `python --version` (or `python3`, or `py` on Windows). For Python 3.10+, confirm that `python "<SKILL_DIR>/scripts/kjlint.py" --version` succeeds. Use the same interpreter for the second command.
3. A source installation can also use the third command with Node.js 20+ and dependencies already installed under `scripts/node/`. Check that CLI with `--version` first.
4. If no CLI is ready, say what is missing in the user's language. For the packaged Skill, suggest Node.js 20+ or Python 3.10+ with `python -m pip install -r "<SKILL_DIR>/scripts/requirements.txt"`. For a source install, the Node.js setup is `npm ci --prefix "<SKILL_DIR>/scripts/node" --ignore-scripts`. Give the relevant command with the real path. Never install automatically. Mark any skipped lint check NOT TESTED and continue independent work.

Run one available CLI after editing YAML or on a lint request. Report validation errors from that CLI. Do not switch runtimes to bypass a failing check. A successful JSON report lists the source paths in `files`, relative to the entry directory.

```text
node "<SKILL_DIR>/scripts/kjlint.mjs" "<PROJECT>/project.yml" --json
python "<SKILL_DIR>/scripts/kjlint.py" "<PROJECT>/project.yml" --json
node "<SKILL_DIR>/scripts/node/kjlint.js" "<PROJECT>/project.yml" --json
```

Report errors with the path, line and suggested correction. Use --feature and --target only when relevant. Level 0 means no rules, Level 1 means rules without a complete case or example, Level 2 means rules with at least one complete case or example. Use the full labels. An unmet target does not prevent implementation. Lint measures the specification separately from behavior.
