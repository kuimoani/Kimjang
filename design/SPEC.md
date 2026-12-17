# Kimjang Specification v0.1

[JSON Schema](../schema/kimjang.schema.json) checks the parsed document. See [CLI usage](../README.md) for options. The specification uses major.minor versions. During 0.x, document breaking changes and increment the minor version. Tools version independently and report their supported specification. YAML files need no version field.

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
| Project | At least one field | project, desc, rules, features |
| Feature | name | id, desc, rules, cases, examples, features |
| Rule | A string or an object with text | Optional desc on objects |
| Case | name | desc, given, when, then |
| Example | input and expected | Any JSON values, including arrays and objects |
| External feature | name and file | id, desc |
| Detail file | At least one field | rules, cases, examples, features |

Text fields must contain a non-space character. Omit unused lists. Structural lists must contain at least one item. Data values may include empty arrays, false, zero and null. Unknown keys fail validation.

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

Use Orders/Search to distinguish the second search. Keep product-search stable when renaming or moving the first. Only add an id for references or history. The schema checks that it is a nonblank string. Uniqueness scope, reference syntax, inheritance and aggregation are deferred.

### External files (experimental)

Keep name and optional id and desc in the parent. Use file with a relative path ending in .yml and forward slashes. Resolve it from the containing file. Place all rules, cases, examples and children in the detail file. Keep references inside the entry directory and avoid cycles. The schema root validates the project and #/$defs/detail validates each detail file.

## Maturity

| Level | CLI value | Direct content of this feature |
| --- | --- | --- |
| Level 0 | feature | A named feature without rules |
| Level 1 | rule | At least one rule and no complete evidence |
| Level 2 | case | At least one rule and one complete case or example |

A complete case has name, given, when and then. Evidence counts complete cases plus example rows. Evidence without rules still leaves a feature at Level 0. Project rules and children do not increase a feature's level. Detail files supply the feature's own content. Without a target, low maturity does not cause failure.

## Validation boundaries

Use JSON-compatible data, unique string keys and finite numbers. Avoid YAML aliases. Quote dates and ambiguous strings such as yes, no, on and off. Use plain decimal numbers and lowercase true, false and null for portability. Python uses PyYAML and jsonschema. Node.js uses yaml and Ajv. Parser-specific scalars and diagnostics can differ.

The schema checks field names, types and structure. kjlint resolves references and scores features. People and agents assess meaning and conflicts. Tests compare actual behavior against expectations. Level 2 does not establish correctness or test coverage.

## Comparing specifications

Run `kjlint project.yml --compare outputs/001-editor/project.yml --json` to compare the creation snapshot with the current project. Each side resolves its own references. A successful report lists the current root and reachable files in `files`. The Skill copies those files when creating an Output. The CLI is read-only.

- `changes` lists additions, removals and edits from the snapshot to the current spec. Paths use JSON Pointer and zero-based list indices. Mapping order, comments and moving identical content into a detail file do not count as changes. Reordering a list can produce multiple changes.
- An empty list means equal content. Invalid input on either side yields `null` and exit code 1. Diagnostics from the snapshot carry `source: baseline`. Feature selection and maturity targets do not narrow the comparison.
- `--advice` adds suggestions for repeated rule text and conflicting expected values for identical example inputs within a feature. Differences and suggestions alone do not change the exit code.
