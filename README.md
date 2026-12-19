<p align="center">
  <a href="https://kuimoani.github.io/Kimjang/"><img src="docs/assets/mark.svg" width="84" height="84" alt="Kimjang home"></a>
</p>

<h1 align="center">Kimjang</h1>

<p align="center">
  <strong>Compare AI-generated prototypes. Capture the behavior you want to keep in YAML.</strong>
</p>

<p align="center">
  <a href="CHANGELOG.md"><img alt="Kimjang v0.4" src="https://img.shields.io/badge/Kimjang-v0.4-276749?labelColor=183E33"></a>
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

In Kimjang, your prompt describes what to build next. **The specification starts in `project.yml` and records what every version must do.** Together they give the agent its source code.

Use the [Kimjang Skill](skills/kimjang/SKILL.md) with Codex or Claude Code to build alternatives in `outputs/`. Try them side by side, then capture the behavior you want to keep. The next agent can test a new implementation against those same requirements.

[![One YAML specification leads to multiple builds. Try them, test each one, and capture the behavior to preserve in the next iteration.](docs/assets/kimjang-loop.svg)](https://kuimoani.github.io/Kimjang/en/concepts.html)

## Try it in your browser

In the [**interactive Quickstart**](https://kuimoani.github.io/Kimjang/en/quickstart.html), two notepads show a meeting at **3 PM**. Change it to **4 PM** and reopen both without pressing Save. No installation required.

| A · Manual save | B · Autosave |
| --- | --- |
| **3 PM** — You can discard accidental edits. | **4 PM** — You keep the latest change. |

If you prefer B’s saving behavior, the agent can capture it in YAML. Future versions can change the layout while this rule and its test case stay the same.

```yaml
project: Notepad
features:
  - name: Autosave
    rules:
      - Save each edit automatically.
    cases:
      - name: Reopen an edited note
        given: The saved note says "Friday meeting at 3 PM".
        when: I change it to "Friday meeting at 4 PM" and reopen the notepad without pressing Save.
        then: The note says "Friday meeting at 4 PM".
```

For visual work, describe the shared look or a feature's appearance in [styles](SPEC.md#styles-and-visual-references) or ordinary rules. Link only the material you need, such as a color sample in `references/`. The agent checks the running app and asks about subjective choices. [Compare a ring and a bar](https://kuimoani.github.io/Kimjang/en/pomodoro.html#timer-styles) driven by the same countdown, with the styling stored in each Output.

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
| Codex | `$kimjang Build a browser notepad. Let me compare a Save button with autosave.` |
| Claude Code | `/kimjang Build a browser notepad. Let me compare a Save button with autosave.` |

We recommend GPT 6 Sol (low) or higher for Codex and Sonnet 5.5 (low) or higher for Claude Code. See the [installation guide](https://kuimoani.github.io/Kimjang/en/installation.html) for details.

### What happens next

On first explicit use for development, Kimjang adds one scoped reminder to your active project instructions (usually `AGENTS.md` or `CLAUDE.md`). This helps a new session pick up the workflow alongside other skills. Ask for one-time use to skip this step. Reviews alone leave files untouched.

Substantial tasks end with a [Task Report](skills/kimjang/SKILL.md#task-report) in chat. The agent asks before a blocked step and groups other open choices so you can answer them together.

| Step | What the agent does |
| --- | --- |
| **Generate** | Builds alternatives from the same requirements. The agent tries defaults in the app, leaves them out of YAML and asks about important open choices after you try the result. |
| **Evolve** | “Add a save indicator to B” edits B in place. Ask to preserve B or compare alternatives to create a separate version. |
| **[Selective Merge](https://kuimoani.github.io/Kimjang/en/guides.html#selective-merge)** | “Add B’s shortcuts to A” edits A. “Combine A’s layout and B’s shortcuts” creates a new Output and keeps both originals. Ask for a Merge Preview to see the plan without edits. |
| **Capture** | Records confirmed requirements in the owning feature. “Always save as I type” becomes a rule for future builds. |

**[Specification Refactoring](skills/kimjang/references/specification.md#specification-refactoring)** keeps a growing spec readable. Start with one file. Ask “Move the editor feature into its own file and preserve the behavior.” The Skill checks that the resolved spec stays the same. A file such as `specs/editor.yml` owns the features in `specs/editor/`. See [feature files and migration](SPEC.md#feature-files).

**[Reverse Capture](skills/kimjang/references/specification.md#reverse-capture)** works with existing projects, even without a spec. Ask “Start using Kimjang here” for a small feature outline, or “Check how Undo works and compare it with the spec. Don't edit files” for a read-only review. Confirm the behavior you want future builds to preserve. Current behavior alone does not establish intent.

Each [Output](skills/kimjang/references/generate.md) keeps its runnable app in `outputs/001-editor/app/` and its [current specification](SPEC.md#output-specifications) in the adjacent `project.yml` and optional `specs/`. Describe distinctive choices with ordinary rules and features. Update the selected version as you work. Only shared decisions go into the root. Branch or use version control to preserve an earlier state.

**[Capture Review](https://kuimoani.github.io/Kimjang/en/guides.html#capture-review)** checks that the spec matches your feedback. If you mix a lasting decision with an experiment or leave a choice unclear, the agent briefly separates the outcomes. A single clear decision can go straight into the spec. Ask for a review only to preview a change without editing files.

**How do you know it works?** kjlint checks the structure and maturity of each feature in the spec. After each build, the agent [tests the implementation](skills/kimjang/SKILL.md#verify-each-implementation), fixes confirmed violations in scope and reruns the checks. An independent subagent verifies the work when available and permitted.

For a read-only review, ask *“Verify this build against project.yml without changing any files.”* The agent reports `PASS`, `FAIL` or `NOT TESTED` with the evidence or reason for each result.

## Interactive examples

| Tutorial | Decision to explore |
| --- | --- |
| [Today’s tasks](https://kuimoani.github.io/Kimjang/en/tasks.html) | Try two task orders and capture the one to keep. |
| [Pomodoro Timer](https://kuimoani.github.io/Kimjang/en/pomodoro.html) | Compare two local specifications with the shared rule before editing a timer. |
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
