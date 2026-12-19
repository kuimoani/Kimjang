# Kimjang Specification v0.3

[JSON Schema](schema/kimjang.schema.json) checks the parsed document. See [CLI usage](README.md) for options. The specification uses major.minor versions. During 0.x, document breaking changes and increment the minor version. Tools version independently and report their supported specification. YAML files need no version field.

## Start small

A single line in project.yml is enough.

```yaml
desc: I want to see what I finished today.
```

Keep each feature in the same list as it matures.

```yaml
project: Task list
desc: I want to see what I finished today.
features:
  - name: Completion
    rules:
      - Keep completed items visible.
    cases:
      - name: Finish the only task
        given: One unfinished item is on the list.
        when: Mark it complete.
        then: One item remains visible and marked complete.
  - name: Sorting
```

## Document structure

Write UTF-8 YAML in .yml files. The entry point is project.yml. Use a list for features. The desc field records intent. Rules record decisions. Cases and examples describe expectations. Actual results belong to the implementation under test.

| Location | Required | Available fields |
| --- | --- | --- |
| Project | At least one field | project, desc, stack, styles, rules, features |
| Feature | name | id, desc, stack, styles, rules, cases, examples, features |
| Rule | A string or an object with text | Optional desc on objects |
| Case | name | desc, given, when, then |
| Example | input and expected | Any JSON values, including arrays and objects |

Text fields must contain a non-space character. Omit unused lists. Structural lists must contain at least one item. Data values may include empty arrays, false, zero and null. Unknown keys fail validation.

### Technology stack

`stack` is an optional list of nonblank strings. Use a technology name or describe how it is used. Omit the key when undecided. A project stack supplies defaults for the project. A feature can add technologies at its own scope, including in nested features or files under `features/`.

```yaml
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

The agent chooses unspecified technologies. Resolve incompatible choices or consequential ambiguity with the user. An explicit trial can use a different stack. Put hard requirements in `rules`. Stack entries have no effect on maturity. The linter checks the list and its entries. It cannot infer technical compatibility.

The shared stack gives defaults. The local stack in each Output records technologies actually used at each scope, including agent choices. Preserve the app's stack unless asked to migrate. A stack key inside example data is ordinary application data.

### Styles and visual references

Use an optional `styles` list of nonblank strings on the project or any feature, including nested and file-based features. Omit unused lists. Keep appearance in ordinary rules if that reads better. Styles enter Spec Diff and do not affect maturity.

```yaml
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

The root project.yml and its optional features/ tree describe the main implementation. Each requested alternative under outputs/ has its own complete project.yml and optional features/ beside app/. Both use this same format. Write descriptive text in the user's language for a new project unless instructed otherwise. Preserve an existing specification's language and the English field names.

For example, two games can share the same engine and scoring requirements. A voxel version can add a camera feature that a sprite version does not need. The following is an excerpt from the voxel version:

```yaml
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

Record meaningful completed changes in an optional top-level `history` list, oldest first. Each item is a nonblank string. Keep at least one project field alongside inline history. For a longer log, move the entire list to a sibling `history.yml` with no other keys. Use one location per project. History is metadata and has no effect on feature maturity or Spec Diff.

For example, a short log can stay in `project.yml`. To split it out, move only the `history` field and its entries to `history.yml`.

```yaml
project: Venue
history:
  - Added group admission.
  - Displayed remaining seats during admission.
```

### Incomplete cases

```yaml
features:
  - name: Sorting
    cases:
      - name: Order after completion
        given: Only the second item is complete.
```

This case is valid work in progress. It does not count as complete until when and then are supplied. Each example needs both input and expected. If the outcome is open, start a named case.

### Identity

```yaml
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

## Maturity

| Level | CLI value | Direct content of this feature |
| --- | --- | --- |
| Level 0 | feature | A named feature without rules |
| Level 1 | rule | At least one rule and no complete evidence |
| Level 2 | case | At least one rule and one complete case or example |

A complete case has name, given, when and then. Evidence counts complete cases plus example rows. Evidence without rules still leaves a feature at Level 0. Project rules and children do not increase a feature's level. Without a target, low maturity does not cause failure.

## Validation boundaries

Use JSON-compatible data, unique string keys and finite numbers. Avoid YAML aliases. Quote dates and ambiguous strings such as yes, no, on and off. Use plain decimal numbers and lowercase true, false and null for portability. Python uses PyYAML and jsonschema. Node.js uses yaml and Ajv. Parser-specific scalars and diagnostics can differ.

The schema checks field names, types and structure. kjlint resolves the feature tree and scores features. People and agents assess meaning and conflicts. Tests compare actual behavior against expectations. Level 2 does not establish correctness or test coverage.

## Comparing specifications

Run `kjlint project.yml --compare outputs/001-editor/project.yml --json` to compare a version with the root. Each side resolves its own specification. The CLI is read-only. A successful report lists the current root and discovered files in `files`. A local-only feature appears as a removal in this direction. Inspect the request and app before deciding whether anything should change.

- `changes` lists additions, removals and edits from the baseline to the current spec. Paths use JSON Pointer and zero-based list indices. An edit or addition uses the current index. A removal uses the old index, including its ancestors. Siblings match by name. Reordering features, moving intact features between inline and file storage, comments and mapping order do not affect the comparison. Other arrays remain ordered. Renaming or reparenting a feature changes its logical path.
- An empty list means equal content. Invalid input on either side yields `null` and exit code 1. Diagnostics from the baseline carry `source: baseline`. Feature selection and maturity targets do not narrow the comparison.
- `--advice` adds suggestions for repeated rule text and conflicting expected values for identical example inputs within a feature. Differences and suggestions alone do not change the exit code.
