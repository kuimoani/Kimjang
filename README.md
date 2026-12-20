<p align="center">
  <a href="https://kuimoani.github.io/Kimjang/"><img src="docs/assets/mark.svg" width="84" height="84" alt="Kimjang home"></a>
</p>

<h1 align="center">Kimjang</h1>

<p align="center">
  <strong>Build with AI. Record requirements as you discover them. Test the behavior you want to keep.</strong>
</p>

<p align="center">
  <a href="CHANGELOG.md"><img alt="Kimjang v0.5" src="https://img.shields.io/badge/Kimjang-v0.5-276749?labelColor=183E33"></a>
  <a href="#documentation"><img alt="Documentation in 9 languages" src="https://img.shields.io/badge/docs-9_languages-B4472B?labelColor=183E33"></a>
  <a href="LICENSE"><img alt="MIT License" src="https://img.shields.io/badge/license-MIT-276749?labelColor=183E33"></a>
</p>

<p align="center">
  <a href="https://kuimoani.github.io/Kimjang/">Website</a> ·
  <a href="https://kuimoani.github.io/Kimjang/en/introduction.html">Introduction</a> ·
  <a href="https://kuimoani.github.io/Kimjang/en/quickstart.html"><strong>Try the Quickstart</strong></a> ·
  <a href="#install-the-skill">Install</a> ·
  <a href="https://kuimoani.github.io/Kimjang/en/examples.html">Examples</a>
</p>

## If AI is the compiler, what’s our source code?

You discover what you want by trying the software. When you start a new chat, how does the next coding agent know which behavior to preserve?

In Kimjang, your prompt describes what to build next. **The specification starts in `project.yml` and describes the main app’s agreed behavior.** Together they give the agent its source code.

Use the [Kimjang Skill](skills/kimjang/SKILL.md) with Codex or Claude Code to develop one app. When a decision is hard, ask for alternatives in `outputs/`. Try them side by side and bring only the changes you choose into the main app. The next agent can test a new implementation against those same requirements.

[![One YAML specification leads to multiple builds. Try them, test each one, and capture the behavior to preserve in the next iteration.](docs/assets/kimjang-loop.svg)](https://kuimoani.github.io/Kimjang/en/concepts.html)

## Try it in your browser

The [**interactive Quickstart**](https://kuimoani.github.io/Kimjang/en/quickstart.html) lets you compare two designs and two ways to save a note. No installation required.

1. **Choose a design.** Type in either notepad. Paper uses yellow lined paper. Night uses light text on a navy background. Both save only when you press Save.
2. **Try a different behavior.** Keep your chosen design and compare manual save with autosave. Change the meeting from **3 PM** to **4 PM**, then reopen both notepads without pressing Save.

| A · Manual save | B · Autosave |
| --- | --- |
| **3 PM** — You can discard accidental edits. | **4 PM** — You keep the latest change. |

Suppose you choose **Night** and **autosave**. The Quickstart records those choices in the root `project.yml`. If you also want future builds to use the same web technologies, add `stack` as shown here.

```yaml
kimjang: "0.5"
project: Notepad
stack: [HTML, CSS, JavaScript]
styles:
  - Use light text on plain navy paper.
features:
  - name: Save
    rules:
      - Reopening the notepad shows the saved note.
      - name: Save automatically after each edit.
        tests:
          - name: Reopen after changing the meeting time
            input: Change “Friday meeting at 3 PM” to “Friday meeting at 4 PM” and reopen without pressing Save.
            expected: The notepad shows “Friday meeting at 4 PM”.
```

Only `kimjang` and `project` are required. The quoted version identifies the YAML format. Start a feature or rule with a string, then give it a `name` when you add details or [tests](SPEC.md#tests).

[`stack`](SPEC.md#technology-stack) sets the default technologies, [`styles`](SPEC.md#styles-and-visual-references) describes the design, and `features` defines how the app behaves. You can switch back to Paper by changing just `styles`. The same autosave test still applies.

Still comparing designs? Keep each design in its own Output’s `project.yml` until you choose one. [See how two timers share a countdown but display it differently.](https://kuimoani.github.io/Kimjang/en/pomodoro.html#timer-styles)

## Install the Skill

Download the ZIP for your agent and extract it into **one** of the directories below. The ZIP already contains the `kimjang/` folder. For a project install, start at the repository root.

| Download | All projects | This project only |
| --- | --- | --- |
| [Codex Skill ↓](https://kuimoani.github.io/Kimjang/assets/kimjang-codex.zip) | `~/.agents/skills/` | `./.agents/skills/` |
| [Claude Code Skill ↓](https://kuimoani.github.io/Kimjang/assets/kimjang-claude-code.zip) | `~/.claude/skills/` | `./.claude/skills/` |

Check for `kimjang/SKILL.md` in the directory you chose. Review any existing installation before replacing it.

**Runtime for [kjlint](https://kuimoani.github.io/Kimjang/en/kjlint.html)**

- **Node.js 20+** (recommended) runs the bundled CLI without `npm install`.
- **Python 3.10+** requires PyYAML and jsonschema. Run `python -m pip install -r scripts/requirements.txt` inside the extracted `kimjang/` folder.

The Skill checks for a runtime on first use and leaves installation to you. Without a runtime, you can still prototype. The agent reports skipped checks as `NOT TESTED`.

### Your first request

Open a new session in your project. Use the invocation for your agent.

| Agent | Prompt |
| --- | --- |
| Codex | `$kimjang Build a browser notepad that looks like yellow lined paper. Save when I press Save and restore my note when I reopen the HTML file.` |
| Claude Code | `/kimjang Build a browser notepad that looks like yellow lined paper. Save when I press Save and restore my note when I reopen the HTML file.` |

We recommend GPT 6 Sol (low) or higher for Codex and Sonnet 5.5 (low) or higher for Claude Code. See the [installation guide](https://kuimoani.github.io/Kimjang/en/installation.html) for details.

### What happens next

On first explicit use for development, Kimjang adds one scoped reminder to your active project instructions (usually `AGENTS.md` or `CLAUDE.md`). This helps a new session pick up the workflow alongside other skills. Ask for one-time use to skip this step. Reviews alone leave files untouched.

Substantial tasks end with a [Task Report](skills/kimjang/SKILL.md#task-report) in chat. The agent asks before a blocked step and groups other open choices so you can answer them together.

| Step | What the agent does |
| --- | --- |
| **Generate** | Builds the main app by default. Ask for a separate comparison to create an Output with its own specification. |
| **Evolve** | “Add a save indicator to B” edits B in place. Ask to preserve B or compare alternatives to create a separate version. |
| **[Selective Merge](https://kuimoani.github.io/Kimjang/en/guides.html#selective-merge)** | “Bring B’s shortcuts into the main app” updates the main app and its spec. B stays intact. Ask for a Merge Preview to see the plan without edits. |
| **Capture** | Records confirmed requirements in the owning feature. “Always save as I type” becomes a rule for future builds. |

**[Specification Refactoring](skills/kimjang/references/specification.md#specification-refactoring)** keeps a growing spec readable. Start with one file. Ask “Move the editor feature into its own file and preserve the behavior.” The Skill checks that the resolved spec stays the same. A file such as `features/editor.yml` owns the features in `features/editor/`. See [feature files](SPEC.md#feature-files).

**[Reverse Capture](skills/kimjang/references/specification.md#reverse-capture)** works with existing projects, even without a spec. Ask “Start using Kimjang here” for a small feature outline, or “Check how Undo works and compare it with the spec. Don't edit files” for a read-only review. Confirm the behavior you want future builds to preserve. Current behavior alone does not establish intent.

Each [Output](skills/kimjang/references/outputs.md) keeps its app in a folder such as `outputs/001-editor/app/`, with its own [specification](SPEC.md#output-specifications) in `outputs/001-editor/project.yml` and optional `features/`. Editing an alternative never makes it the default. Name it again to keep working there.

**[Capture Review](https://kuimoani.github.io/Kimjang/en/guides.html#capture-review)** checks that the spec matches your feedback. If you mix a lasting decision with an experiment or leave a choice unclear, the agent briefly separates the outcomes. A single clear decision can go straight into the spec. Ask for a review only to preview a change without editing files.

**How do you know it works?** kjlint checks the structure of the specification and reports rule and test counts. After each build, the agent [tests the implementation](skills/kimjang/SKILL.md#verify-each-implementation), fixes confirmed violations in scope and reruns the checks. An independent subagent verifies the work when available and permitted.

For a read-only review, ask *“Verify this build against project.yml without changing any files.”* The agent reports `PASS`, `FAIL` or `NOT TESTED` with the evidence or reason for each result.

## Interactive examples

| Tutorial | Decision to explore |
| --- | --- |
| [Today’s tasks](https://kuimoani.github.io/Kimjang/en/tasks.html) | Try two task orders and capture the one to keep. |
| [Pomodoro Timer](https://kuimoani.github.io/Kimjang/en/pomodoro.html) | Change one timer and check both against their own specifications. |
| [Pixel Paint](https://kuimoani.github.io/Kimjang/en/pixel.html) | Reproduce an Undo failure, fix the copy and rerun the test. |
| [Flappy Cat](https://kuimoani.github.io/Kimjang/en/sky.html) | Use Reverse Capture to preserve the feel of an existing game. |
| [Brick Breaker](https://kuimoani.github.io/Kimjang/en/bricks.html) | Merge three builds and decide whether two balls share a combo. |
| [Sprout Guard](https://kuimoani.github.io/Kimjang/en/grove.html) | Split a growing specification and verify behavior across files. |

## Documentation

[English](https://kuimoani.github.io/Kimjang/en/) · [한국어](https://kuimoani.github.io/Kimjang/ko/) · [简体中文](https://kuimoani.github.io/Kimjang/zh-CN/) · [日本語](https://kuimoani.github.io/Kimjang/ja/) · [Português (Brasil)](https://kuimoani.github.io/Kimjang/pt-BR/) · [Español](https://kuimoani.github.io/Kimjang/es/) · [Русский](https://kuimoani.github.io/Kimjang/ru/) · [Français](https://kuimoani.github.io/Kimjang/fr/) · [Deutsch](https://kuimoani.github.io/Kimjang/de/)

Read the [YAML specification](SPEC.md), see how to [compare versions in `outputs/`](https://kuimoani.github.io/Kimjang/en/outputs.html), or browse the [changelog](CHANGELOG.md). To explore offline, open `docs/index.html` from a local checkout.

## For contributors

Kimjang’s own requirements start in [project.yml](project.yml). Feature files live in [specs/](specs/). See [SPEC.md](SPEC.md) for the format and [schema/](schema/) for the JSON Schema. Install both runtimes’ dependencies from the repository root to test [Python](cli/python/kjlint.py) and [Node.js](cli/node/kjlint.js) together.

```sh
python -m pip install -r cli/python/requirements.txt
npm ci --prefix cli/node --ignore-scripts
```

### Package Skills and plugins

Build the [Skills](skills/kimjang/) and plugin archives locally.

```sh
npm ci --prefix scripts/kits --ignore-scripts
python scripts/package_kits.py
```

Each ZIP in [kits/plugins/](kits/plugins/) wraps the corresponding [standalone Skill](kits/) with a README, the MIT license and a [Codex](https://developers.openai.com/plugins/build/plugins) or [Claude Code](https://code.claude.com/docs/en/plugins-reference) manifest.

For a development install, run `python scripts/install_skill.py --agent codex` or use `--agent claude-code`. The source Skill requires local CLI dependencies.

### Maintain the site

Edit the [website sources](website/README.md) and [examples](examples/). GitHub Pages serves the generated files in `docs/`.

```sh
python scripts/build_site.py
python scripts/build_site.py --check
```

After changing a Skill, CLI, schema, license or example, run `python scripts/build_site.py --refresh-tools` before `--check`. Commit the updated packages, CLI transcripts and site files with their sources.

### Run tests

```sh
python -m unittest discover -s tests -v
npm test --prefix cli/node
node --test tests/tutorials.test.cjs
```

The Python suite checks CLI parity, packages, translations and a clean site build. The [specification and tools](CHANGELOG.md#compatibility) have independent release cycles.

---

Kimjang (김장) is the Korean tradition of making and sharing kimchi together. The project takes its name from the way people bring different skills to the same task.

[MIT License](LICENSE) · [Kimjang contributors](https://github.com/kuimoani/Kimjang/graphs/contributors)
