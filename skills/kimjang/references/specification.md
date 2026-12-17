# Specification and Capture

Start with a project name or a single desc. Use a list of named features. Each can have an id, desc, rules, cases, examples and nested features. Use ids for stable references when needed. Resolve file links relative to their containing YAML. Stop cycles and report missing files. Project rules apply across outputs. Read relevant parents without assuming rule inheritance.

Write a rule as text or as an object with text and optional desc. A complete named case has given, when and then. An example has input and expected. Treat embedded code as explanatory text. See the installed schema at `scripts/schema/kimjang.schema.json`.

## Capture decisions

Record a clear requirement directly in the relevant feature. Update an existing rule in place and preserve ids during renames. Skip ordinary details and keep trials local. Leave history and unselected alternatives out of YAML. Choosing a layout does not select every behavior in that version. If agreed requirements conflict, show both results for the same input and defer only that decision.

Before changing how people use the software, ask about unresolved trade-offs. After they try the result, ask which distinctive choices should carry over if the scope is unclear. A passing lint report cannot answer that question.

## Lint

Resolve SKILL_DIR from the directory containing SKILL.md, including when installed in a plugin. Use absolute paths. Check the runtime once per session and retry detection if the environment changes.

1. Check `node --version`. With Node.js 20+ and the bundled `scripts/kjlint.mjs`, use the first command below. No npm install is needed.
2. Otherwise check `python --version` (or `python3`, or `py` on Windows). For Python 3.10+, confirm that `python "<SKILL_DIR>/scripts/kjlint.py" --version` succeeds. Use the same interpreter for the second command.
3. A source installation can also use the third command with Node.js 20+ and dependencies already installed under `scripts/node/`. Check that CLI with `--version` first.
4. If no CLI is ready, say what is missing in the user's language. For the packaged Skill, suggest Node.js 20+ or Python 3.10+ with `python -m pip install -r "<SKILL_DIR>/scripts/requirements.txt"`. For a source install, the Node.js setup is `npm ci --prefix "<SKILL_DIR>/scripts/node" --ignore-scripts`. Give the relevant command with the real path. Never install automatically. Mark any skipped lint check NOT TESTED and continue independent work.

Run one available CLI after editing YAML or on a lint request. Report validation errors from that CLI. Do not switch runtimes to bypass a failing check.

```text
node "<SKILL_DIR>/scripts/kjlint.mjs" "<PROJECT>/project.yml" --json
python "<SKILL_DIR>/scripts/kjlint.py" "<PROJECT>/project.yml" --json
node "<SKILL_DIR>/scripts/node/kjlint.js" "<PROJECT>/project.yml" --json
```

Report errors with the path, line and suggested correction. Use --feature and --target only when relevant. Level 0 means no rules, Level 1 means rules without a complete case or example, Level 2 means rules with at least one complete case or example. Use the full labels. An unmet target does not prevent implementation. Lint measures the specification separately from behavior.
