# Kimjang Specification v0.5

[JSON Schema](assets/kimjang.schema.json) checks the parsed document. See [CLI usage](kjlint.html) for options. The specification uses major.minor versions. During 0.x, document breaking changes and increment the minor version. Tools version independently and report their supported specification. Every project.yml declares the specification version independently of the app and Skill versions.

## Start small

Start with these two fields. Quote the specification version. Use a provisional name if needed. Field order is a convention.

```yaml
kimjang: "0.5"
project: Today
```

Use strings first. Expand one entry to a named object only when adding detail.

```yaml
kimjang: "0.5"
project: Demo
features:
  - Sorting
  - name: Completion
    rules:
      - Keep completed items visible.
      - name: Keep the list order stable.
        rules:
          - Marking an item complete leaves it in position.
        tests:
          - name: Finish the first item
            input: Complete A in the list A, B.
            expected: A remains first and marked complete.
```

## Document structure

Write UTF-8 YAML in `project.yml`. Each string entry in `features` or `rules` means exactly `{name: <string>}`. A rule name should express the full requirement on its own.

| Location | Required | Optional |
| --- | --- | --- |
| Project | kimjang (string `"0.5"`), project (nonblank string) | desc, stack, styles, rules, features, history |
| Feature | name | id, desc, stack, styles, rules, tests, features |
| Rule | name | desc, rules, tests |
| Test | name, input, expected | desc |

Text fields must contain a non-space character. Omit unused lists. Structural lists must contain at least one item. Data values may include empty arrays, false, zero and null. Unknown keys fail validation.

### Technology stack

`stack` is an optional list of nonblank strings. Use a technology name or describe how it is used. Omit the key when undecided. A project stack supplies defaults for the project. A feature can add technologies at its own scope, including in nested features or files under `features/`.

```yaml
kimjang: "0.5"
project: Arcade
stack:
  - Deno
  - Hono
  - SQLite for server storage
  - Lit
features:
  - name: Game view
    stack:
      - Phaser
```

The agent chooses unspecified technologies. Resolve incompatible choices or consequential ambiguity with the user. An explicit trial can use a different stack. Put hard requirements in `rules`. The linter checks the list and its entries. It cannot infer technical compatibility.

The shared stack gives defaults. The local stack in each Output records technologies actually used at each scope, including agent choices. Preserve the app's stack unless asked to migrate. A stack key inside test data is ordinary application data.

### Styles and visual references

Use an optional `styles` list of nonblank strings on the project or any feature, including nested and file-based features. Omit unused lists. Keep appearance in ordinary rules if that reads better. Styles enter Spec Diff.

```yaml
kimjang: "0.5"
project: Garden
styles:
  - Use dark green outlines.
features:
  - name: Status badge
    desc: Indicate whether a plant has been watered.
    styles:
      - "Match only the color of the [leaf](references/mark.svg)."
      - Draw a rectangle with square corners.
```

Use a plain path or a Markdown link in text. Quote YAML strings starting with a link. There is no required folder or link field. Place shared material in `references/` next to the root project.yml and local material next to an Output's project.yml in its own `references/`. Keep runtime assets in app/.

Resolve paths from the file that mentions them. For example, `features/badge.yml` reaches the shared mark via `../references/mark.svg`. From `outputs/001-badge/project.yml`, use `../../references/mark.svg` for that shared image or `references/mark.svg` for a local image. Update paths on moves. A path change appears as a text change during comparison.

kjlint validates list structure. It does not open the linked material. The agent checks the rendered screen against the requested attributes only. Report observable mismatches and unavailable checks separately. Leave matters of taste for the user.

### Output specifications

The root project.yml and its optional features/ tree describe the main implementation. Each requested alternative under outputs/ has its own complete project.yml and optional features/ beside app/. Each carries its own version and project name. Default to the main name for alternatives and explain differences in desc. Feature files and history.yml have no header. Write descriptive text in the user's language for a new project unless instructed otherwise. Preserve an existing specification's language and the English field names.

For example, two games can share the same engine and scoring requirements. A voxel version can add a camera feature that a sprite version does not need. The following is an excerpt from the voxel version:

```yaml
kimjang: "0.5"
project: Demo
features:
  - name: Rendering
    rules:
      - Draw the player as a voxel model.
  - name: Camera
    rules:
      - Rotate a quarter turn when the player presses R.
```

When evolving a version, update its affected requirements and tests alongside the application. A fix that restores specified behavior needs no rule change. Keep other versions intact. Capture only agreed common decisions in the root. Branch or use version control to retain earlier states. A local difference does not by itself override a mandatory shared constraint.

### Change history

Record meaningful completed changes in an optional top-level `history` list, oldest first. Each item is a nonblank string. Keep at least one project field alongside inline history. For a longer log, move the entire list to a sibling `history.yml` with no other keys. Use one location per project. History is metadata and has no effect on counts or Spec Diff.

For example, a short log can stay in `project.yml`. To split it out, move only the `history` field and its entries to `history.yml`.

```yaml
kimjang: "0.5"
project: Venue
history:
  - Added group admission.
  - Displayed remaining seats during admission.
```

### Tests

Add a regression test to its owning rule when a specific input helps reproduce a failure or clarifies a boundary. Put tests that span rules on a feature. Do not add tests to reach a quota. Preserve the purpose in `name` and optionally `desc`. For a sequence, describe the starting state and action in `input` and the observable outcome in `expected`. Both fields accept JSON-compatible data. Keys inside these values belong to the application. Actual results belong to the implementation check.

Rename old rule `text` fields to `name`. Name old `examples` and retain their input and expected values. Convert complete `cases` by preserving the setup and action in the input and the outcome in expected. Resolve missing outcomes before migration. Do not invent expectations.

### Identity

```yaml
kimjang: "0.5"
project: Demo
features:
  - name: Products
    features:
      - name: Search
        id: product-search
      - name: Sort
  - name: Orders
    features:
      - name: Search
```

Use Orders/Search to distinguish the second search. Keep product-search stable when renaming or moving the first. Only add an id for references or history. The schema checks that it is a nonblank string. ID uniqueness scope, reference syntax, inheritance and aggregation are deferred.

### Feature files

Start with `project.yml`. Use the adjacent `features/` directory for new projects. An existing `specs/` directory is also supported. If both exist, resolve the ambiguity before linting. A project can mix inline features and files. Loading a different entry filename reads that document alone.

```text
project.yml                   project: Shop
features/
  orders.yml                  name: Orders
  orders/
    search.yml                name: Search
    search/
      filters.yml             name: Filters
  products.yml                name: Products
```

Each `.yml` inside `features/` contains one complete feature at the top level, including its name and any inline children. Validate it against `#/$defs/feature`. Validate `project.yml` against the schema root. No extra fields or links are needed.

- A folder belongs to the sibling file with the same stem. For example, `orders/search.yml` defines a child of `orders.yml`. A directory without a matching file is an error. Use ordinary files and directories, without symbolic links or junctions.
- The YAML name determines the logical path, such as `Orders/Search/Filters`. Siblings must have distinct names, even with different ids. Resolve collisions by changing the name or parent. Keep the same name under different parents when useful.
- Read inline children first, then files in UTF-8 filename order. Files with other extensions do not contribute features. No project-wide search is performed. Keep other projects and output directories outside `features/`.

### Migrating a linked v0.1 specification

Make an isolated copy of the complete current specification. Combine each old header (name, id, desc) with its body. Move the complete feature into `features/` or keep it inline. Remove the old `file` key and check for incoming links. To split a nested feature into a file, give its parent a file too. Compare the migrated project with the copy before making other changes. A layout-only migration must yield `changes: []`.

Keep legacy linked baselines intact. Only the baseline of `--compare` accepts the old format. If it contains a `file` reference, only explicitly linked files belong to that baseline, even when a directory was named `specs/`. Paths remain relative to the containing file and within the entry directory. Do not mix linked and auto-discovered formats.

## Structure report

The CLI reports feature paths with recursive rule and test counts. Each feature counts its own tests and those on its rules, excluding child features. The overall summary also includes project rules and their tests. With `--feature` the summary covers only the selected row. Zero counts are valid. There is no maturity score or `--target`. Lint never executes the tests.

## Validation boundaries

Use JSON-compatible data, unique string keys and finite numbers. Avoid YAML aliases. Quote numbers outside the safe integer range, dates and ambiguous strings such as yes, no, on and off. Use plain decimal numbers and lowercase true, false and null for portability. Python uses PyYAML and jsonschema. Node.js uses yaml and Ajv. Parser-specific scalars and diagnostics can differ.

The schema checks field names, types and structure. kjlint resolves the feature tree and counts rules and tests. People and agents assess meaning and conflicts. Tests compare actual behavior against expectations.

## Comparing specifications

Run `kjlint project.yml --compare outputs/001-editor/project.yml --json` to compare a version with the root. Each side resolves its own specification. The CLI is read-only. A successful report lists the current root and discovered files in `files`. A local-only feature appears as a removal in this direction. Inspect the request and app before deciding whether anything should change.

- `changes` lists additions, removals and edits from the baseline to the current spec. Paths use JSON Pointer and zero-based list indices. An edit or addition uses the current index. A removal uses the old index, including its ancestors. Siblings match by name. Reordering features, moving intact features between inline and file storage, comments and mapping order do not affect the comparison. String and name-only forms compare equally. Other arrays remain ordered. Renaming or reparenting a feature changes its logical path.
- An empty list means equal content. Invalid input on either side yields `null` and exit code 1. Diagnostics from the baseline carry `source: baseline`. Feature selection does not narrow the comparison.
- `--advice` adds suggestions for repeated rule text and conflicting expected values for identical test inputs within the same feature or rule. Differences and suggestions alone do not change the exit code.
