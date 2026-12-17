# Kimjang Specification v0.2

[JSON Schema](assets/kimjang.schema.json) checks the parsed document. See [CLI usage](kjlint.html) for options. The specification uses major.minor versions. During 0.x, document breaking changes and increment the minor version. Tools version independently and report their supported specification. YAML files need no version field.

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
| Project | At least one field | project, desc, stack, rules, features |
| Feature | name | id, desc, stack, rules, cases, examples, features |
| Rule | A string or an object with text | Optional desc on objects |
| Case | name | desc, given, when, then |
| Example | input and expected | Any JSON values, including arrays and objects |

Text fields must contain a non-space character. Omit unused lists. Structural lists must contain at least one item. Data values may include empty arrays, false, zero and null. Unknown keys fail validation.

### Technology stack

`stack` is an optional list of nonblank strings. Use a technology name or describe how it is used. Omit the key when undecided. A project stack supplies defaults for the project. A feature can add technologies at its own scope, including in nested features or files under `specs/`.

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

A new Output preserves all shared content and paths except that its project and feature stacks describe the technologies actually used for this build, including agent choices. Keep each creation Snapshot immutable. Spec Diff reports stack differences as ordinary data. When continuing an app, preserve its actual stack unless the user requests a change. Ask before a migration if the intended scope is unclear. Treat the same key in example inputs and expected values as ordinary application data.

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

Start with `project.yml`. Its optional sibling `specs/` is the only discovery directory. A project can mix inline features and files. Loading a different entry filename reads that document alone.

```text
project.yml                   project: Shop
specs/
  orders.yml                  name: Orders
  orders/
    search.yml                name: Search
    search/
      filters.yml             name: Filters
  products.yml                name: Products
```

Each `.yml` inside `specs/` contains one complete feature at the top level, including its name and any inline children. Validate it against `#/$defs/feature`. Validate `project.yml` against the schema root. No extra fields or links are needed.

- A folder belongs to the sibling file with the same stem. For example, `orders/search.yml` defines a child of `orders.yml`. A directory without a matching file is an error. Use ordinary files and directories, without symbolic links or junctions.
- The YAML name determines the logical path, such as `Orders/Search/Filters`. Siblings must have distinct names, even with different ids. Resolve collisions by changing the name or parent. Keep the same name under different parents when useful.
- Read inline children first, then files in UTF-8 filename order. Files with other extensions do not contribute features. No project-wide search is performed. Keep other projects and output directories outside `specs/`.

### Migrating a linked v0.1 specification

Make an isolated copy of the complete current specification. Combine each old header (name, id, desc) with its body. Move the complete feature into `specs/` or keep it inline. Remove the old `file` key and check for incoming links. To split a nested feature into a file, give its parent a file too. Compare the migrated project with the copy before making other changes. A layout-only migration must yield `changes: []`.

Never rewrite old creation Snapshots. Only the baseline of `--compare` accepts the old format. If it contains a `file` reference, only explicitly linked files belong to that Snapshot, even when a directory was named `specs/`. Paths remain relative to the containing file and within the entry directory. Do not mix linked and auto-discovered formats.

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

Run `kjlint project.yml --compare outputs/001-editor/project.yml --json` to compare the creation snapshot with the current project. Each side resolves its own specification. A successful report lists the current root and discovered files in `files`. The Skill uses that file list to preserve paths and requirements in a new Output, recording the actual [stack](#technology-stack) at creation. The CLI is read-only.

- `changes` lists additions, removals and edits from the snapshot to the current spec. Paths use JSON Pointer and zero-based list indices. An edit or addition uses the current index. A removal uses the old index, including its ancestors. Siblings match by name. Reordering features, moving intact features between inline and file storage, comments and mapping order do not affect the comparison. Other arrays remain ordered. Renaming or reparenting a feature changes its logical path.
- An empty list means equal content. Invalid input on either side yields `null` and exit code 1. Diagnostics from the snapshot carry `source: baseline`. Feature selection and maturity targets do not narrow the comparison.
- `--advice` adds suggestions for repeated rule text and conflicting expected values for identical example inputs within a feature. Differences and suggestions alone do not change the exit code.
