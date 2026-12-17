# Kimjang

**People discover what they want from software by using it. Kimjang helps them carry those discoveries into the next version.**

When an AI coding agent rewrites a module, which behavior must survive? Kimjang treats the current YAML specification as the single source of truth for agreed requirements. Implementations are replaceable. Prototype incomplete features, compare alternatives, and capture the decisions future versions must preserve.

## Start with Kimjang Skill v0.1

Codex and Claude Code use the same [Skill](skills/kimjang/SKILL.md) and five task references. We recommend GPT 6 Sol (low) or higher for Codex and Sonnet 5.5 (low) or higher for Claude Code. When supported and permitted, the Skill delegates verification to an independent subagent. Otherwise the current agent runs the checks and reports any gaps.

Choose your agent and extract the ZIP to **one** of these directories. The ZIP includes the `kimjang/` folder. The project path starts at the repository root.

| Skill | All projects for this user | This project only |
| --- | --- | --- |
| [Codex](kits/kimjang-codex.zip) | `~/.agents/skills/` | `./.agents/skills/` |
| [Claude Code](kits/kimjang-claude-code.zip) | `~/.claude/skills/` | `./.claude/skills/` |

Check that the selected directory contains `kimjang/SKILL.md`. Compare existing installations before overwriting them. For a shared setup, commit the project-scoped Skill to your repository.

### Requirements for kjlint

The Skill checks the runtime on first use and does not install software automatically. Choose one of the following.

- **Node.js 20+** (recommended). The bundled CLI needs no npm install.
- **Python 3.10+**. Run `python -m pip install -r scripts/requirements.txt` from the extracted `kimjang/` directory to install PyYAML and jsonschema.

You can prototype without a runtime. The agent reports skipped lint checks as NOT TESTED.

### First request

Open a new session in your project and try one of these prompts.

- Codex — `$kimjang Build a simple notepad that runs in a browser.`
- Claude Code — `/kimjang Build a simple notepad that runs in a browser.`

“Save every edit automatically” gives the agent enough information to update the rule directly. “Try a Save button in version B” stays local to that version. The agent asks about open workflow choices before implementation and checks what to preserve after a trial. Routine implementation details stay in the code.

### How the agent checks a build

After building or changing software, the agent checks each version against the current rules, cases and examples. It tests behavior, fixes confirmed violations in scope and reruns affected checks. If a new decision is needed, it asks. See the [verification workflow](skills/kimjang/SKILL.md#verify-each-implementation).

To review an existing version, ask “Verify this build against project.yml without changing the implementation or the specification.” The report compares expected and observed behavior per item. PASS requires a matching observation. FAIL indicates a mismatch. NOT TESTED includes the reason evidence is missing. Features without agreed criteria stay open.

See the [specification](design/SPEC.md), [changelog](CHANGELOG.md) and [MIT License](LICENSE).

## Try it locally

Open the [homepage](docs/index.html) and follow the [Introduction](docs/introduction.html), [Installation](docs/installation.html) and [notepad Quickstart](docs/quickstart.html). Compare manual saving with autosave, then choose a rule and verify both versions in the browser. Read [Concepts](docs/concepts.html), learn how to [compare builds in outputs/](docs/outputs.html) or explore the [four tutorials](docs/examples.html). Capture a sorting rule in the [to-do list](docs/tasks.html), quantify lift in [Flappy Cat](docs/sky.html), test a sequence of edits in [Pixel Paint](docs/pixel.html), then compare two upgrade paths under identical conditions in [Sprout Guard](docs/grove.html). Each page runs independently. Selections update the local YAML preview and test results. Reload to reset the demo.

## For contributors

[project.yml](project.yml) describes Kimjang itself. The [design files](design/) hold the specification, navigation rules and [website requirements](design/pages.yml). The implementation lives in [cli/](cli/), [schema/](schema/) and [skills/](skills/). Edit the [website sources](website/README.md) and [examples](examples/) to change the documentation. The build generates `docs/` and `kits/`.


The [Python](cli/python/kjlint.py) and [Node.js](cli/node/kjlint.js) CLIs also run independently. Install the dependencies for your runtime, then use `--help` for filters and output options.

```sh
python -m pip install -r cli/python/requirements.txt
npm ci --prefix cli/node --ignore-scripts
```

### Package Skills and plugins

Install the dependencies above for both runtimes and run these commands from the repository root.

```sh
npm ci --prefix scripts/kits --ignore-scripts
python scripts/package_kits.py
```

The build creates two standalone Skills in `kits/` and two plugin ZIPs in `kits/plugins/`. Each plugin wraps the exact files of its corresponding Skill under `skills/kimjang/` with the MIT license, a README and the host manifest. Codex uses [Agent Plugins](https://developers.openai.com/plugins/build/plugins) at `plugin.json`. Claude Code uses [its manifest](https://code.claude.com/docs/en/plugins-reference) at `.claude-plugin/plugin.json`. Building only writes local archives.

For development installs from a checkout, `python scripts/install_skill.py --agent codex` or `--agent claude-code` installs the source Skill with both CLIs. Configure the local runtime dependencies separately.

## Maintain the site

The static site opens locally in English. It also supports Korean, Simplified Chinese, Japanese, Brazilian Portuguese, Spanish, Russian, French and German. Follow the [website guide](website/README.md) for translation and browser checks.

```sh
python scripts/build_site.py
python scripts/build_site.py --check
```

After editing a Skill, CLI, schema, license or example, run `python scripts/build_site.py --refresh-tools` before checking. This rebuilds both Skills and both plugin archives, compares CLI output across the source and packaged runtimes and updates the rendered transcripts. The build uses only this repository. Include generated files with the corresponding source changes.

The GitHub Pages publishing source is the `docs/` directory on the selected branch. The build does not change repository settings.

## Run tests

```sh
python -m unittest discover -s tests -v
npm test --prefix cli/node
node --test tests/tutorials.test.cjs
```

The Python suite exercises both CLIs, parity, release packages, documentation, translations and a clean site build. [Versioning](CHANGELOG.md#compatibility) keeps the specification and tool releases independent.
