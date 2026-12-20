# Build

## First build

Start with the main `project.yml`. Write both required fields, `kimjang: "0.5"` and a nonblank `project`. No other field is required. The number of requested trials is a task instruction. Design work alone requires no app, Output, history or empty folders.

For a single build, implement directly in the main project. Use `app/` by default for new code. Respect existing directory layouts, team instructions, package boundaries and build commands. Apply the [stack](specification.md#stack) of the target. Choose reversible defaults for unspecified details. Document actual technologies and requested behavior in the target spec. Leave provisional tuning and incidental choices out of requirements.

## Choose the operation

Use [Decision Review](../SKILL.md#decision-review) when a change would affect an established behavior and the intended outcome is unclear.

- **Generate** builds main by default. For “two alternatives to my app”, preserve main and build two [Outputs](#create-an-output). For a first comparison of N alternatives with no main app, keep the root design and generate exactly N peers. Do not also build a default or choose a winner.
- **Evolve** improves main in place. A specific request for B edits only B. Follow [Before every Evolve](#before-every-evolve). Branch only for an explicitly requested alternative or preserved copy.
- **Selective Merge** applies a chosen result or combination to main unless the user specifies a different destination. For an old registry-based workspace check [Legacy projects](outputs.md#legacy-projects).

## Selective Merge

1. **Identify the destination and scope.** “Use B as it is” adopts the whole version into main. “Use B’s look” adopts only appearance. “Combine A’s shortcuts and B’s chart” applies both to main. “Add B’s shortcuts to A” edits A only. “Try that combination separately” creates a fresh Output. Keep sources intact. Preview alone never writes.
2. **Inspect.** Read each relevant spec and implementation. Use [Spec Diff](specification.md#spec-diff) to compare source and destination and [Reverse Capture](specification.md#reverse-capture) for the selected behavior. A design-only donor supplies requirements, not tested code. Identify what to keep, what to replace, what is experimental and what conflicts.
3. **Resolve risk.** Before a major rewrite, technology change, data migration or loss of behavior, explain the impact and confirm unresolved choices. Check recoverability including uncommitted work. Never assume Git can restore it. If the user explicitly chose the scope and the change is safe, proceed without routine reapproval.
4. **Integrate.** Preserve destination behavior outside scope. Prefer compatible code and assets. For incompatible stacks, reproduce the selected behavior in the destination stack unless a migration is requested. For full adoption preserve project identity and reconcile prior requirements. Never swap directories, copy an entire workspace over main or overwrite team configuration. Keep builds independent of donor paths. Update relevant tests and rebase references.
5. **Capture and verify.** Use [Capture Review](specification.md#capture-review) in the destination for agreed changes only. Preserve its own history. Check the selected behaviors together, including regressions and untouched donors, using [implementation checks](../SKILL.md#verify-each-implementation). Record a concise [history](outputs.md#history) entry for the integrated result, not the donor's past.

## Before every Evolve

Read the target's own spec and check the relevant app first. Compare it against the request. An older experiment has no obligation to match main. If scope is explicit, respect it. Preserve unrelated differences and mention important ones briefly. If a difference affects the change and the intended outcome is unclear, ask before the affected edit. Use [Reverse Capture](specification.md#reverse-capture) for missing expectations. Keep the actual stack unless the user requests a change.

## Create an Output

1. Use a fresh direct child of `outputs/`, normally the next free number and a short label such as `001-paper`. Never overwrite a destination or nest an outputs tree. Keep comparison inputs and unrelated conditions stable.
2. Start from the requested source or main. Give each alternative its own complete `project.yml`, [features/ tree](specification.md#feature-files) when needed and runnable `app/` for a build. Default to the main project name. Distinguish each alternative in its optional `desc` and record relevant rules, styles, tests and actual stack. Preserve requested differences. Keep an existing legacy `specs/` tree readable during migration. Do not duplicate history or copy Git state, caches, secrets or unrelated files.
3. Keep runtime assets in the implementation. Follow [Styles and references](specification.md#styles-and-references). Copy necessary local materials so an alternative does not depend on a sibling. Update only the destination.

## Update the target specification

Edit the owning rules, styles, tests in place. Keep names and ids stable. Never regenerate an existing spec from another version. A bug fix may require no rule change. Apply [Capture Review](specification.md#capture-review) and [lint](specification.md#lint) each changed tree independently. No automatic synchronization.

## Implement and check

Separate logic from UI when practical. Implement the rule for changing inputs. Examples are checks of that rule. Run [Review](review.md) and [verification](../SKILL.md#verify-each-implementation). Check the final [summary and history](outputs.md#history) and lint any final YAML changes. After the user tries the result, use [Capture Checkpoint](specification.md#capture-checkpoint) only for important open decisions.
