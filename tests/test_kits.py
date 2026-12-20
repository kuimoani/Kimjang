"""Verify the public archives away from the checkout and its node_modules."""
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import yaml
import re
import unittest
from zipfile import ZipFile


ROOT = Path(__file__).resolve().parents[1]
VERSION = 'kimjang: "0.5"\n'
HEADER = VERSION + 'project: Demo\n'
AGENTS = {"codex": ".agents", "claude-code": ".claude"}


def skill_version():
    front = (ROOT / "skills/kimjang/SKILL.md").read_text(encoding="utf8").split("---", 2)[1]
    return yaml.safe_load(front)["metadata"]["version"]


class PortableTests(unittest.TestCase):
    def test_feature_history_and_boundary_review_in_both_skills(self):
        for agent in AGENTS:
            with self.subTest(agent=agent), tempfile.TemporaryDirectory() as tmp:
                root = Path(tmp)
                with ZipFile(ROOT / f"kits/kimjang-{agent}.zip") as kit:
                    kit.extractall(root)
                skill = root / "kimjang"
                refs = skill / "references"
                entry = (skill / "SKILL.md").read_text(encoding="utf8")
                self.assertIn("references/outputs.md", entry)
                self.assertIn("both sides of confirmed limits", entry)
                self.assertIn("last allowed input", (refs / "verify.md").read_text(encoding="utf8"))
                guide = (refs / "outputs.md").read_text(encoding="utf8")
                history = yaml.safe_load(re.search(r"```yaml\n(.+?)\n```", guide, re.S)[1])
                self.assertEqual(set(history), {"history"})
                (root / "history.yml").write_text(yaml.safe_dump(history))
                spec = root / "project.yml"
                spec.write_text(VERSION + "project: Venue\nfeatures: [{name: Admission}]\n")
                (root / "features").mkdir()
                (root / "features/group.yml").write_text("name: Group\nrules: [Admit four together]\n")
                reports = []
                for runtime, script in (("node", "kjlint.mjs"), (sys.executable, "kjlint.py")):
                    result = subprocess.run([runtime, skill / "scripts" / script, spec, "--json"],
                                            cwd=root, check=True, capture_output=True)
                    reports.append(json.loads(result.stdout))
                self.assertEqual(reports[0], reports[1])
                self.assertEqual(reports[0]["files"], ["project.yml", "history.yml", "features/group.yml"])
                self.assertEqual([f["name"] for f in reports[0]["features"]], ["Admission", "Group"])

    def test_project_workflow_in_both_downloads(self):
        for agent in AGENTS:
            with self.subTest(agent=agent), ZipFile(ROOT / f"kits/kimjang-{agent}.zip") as kit:
                entry = kit.read("kimjang/SKILL.md").decode()
                activation = entry.split("## Project Activation\n", 1)[1].split("\n## ", 1)[0]
                reminder, = re.findall(r"```text\n(.*?)\n *```", activation, re.S)
                self.assertEqual(len(reminder.splitlines()), 1)
                self.assertIn("`kimjang`", reminder)
                self.assertIn("other relevant skills", reminder)
                self.assertNotIn("kjlint", reminder)
                for term in ("AGENTS.md", "CLAUDE.md", "equivalent guidance", "never activates"):
                    self.assertIn(term, activation)
                report, review = entry.split("## Task Report\n", 1)[1].split("## Decision Review\n", 1)
                for priority in ("Required", "Recommended", "Optional"):
                    self.assertIn(priority, report)
                for term in ("Ask now", "Ask together", "1-A, 2-B", "partial answers"):
                    self.assertIn(term, review)
                for name in ("specification", "generate"):
                    self.assertIn("../SKILL.md#decision-review", kit.read(f"kimjang/references/{name}.md").decode())
                self.assertFalse(any(Path(path).name in ("AGENTS.md", "CLAUDE.md") for path in kit.namelist()))

    def assert_feedback_prompts(self, prompt):
        spec = (ROOT / "skills/kimjang/references/specification.md").read_text(encoding="utf-8")
        capture = spec[spec.index("## Capture decisions"):spec.index("## Lint")].strip()
        self.assertIn(capture, prompt)
        self.assertIn("Before changing how people use the software", capture)
        self.assertIn("After they try the result", capture)
        self.assertIn("A passing lint report cannot answer", capture)

    def run_lint(self, directory, tool, expected=0, *args):
        result = subprocess.run(
            ["node", str(tool), "project.yml", "--json", *args], cwd=directory,
            capture_output=True, env={**os.environ, "NODE_PATH": ""},
        )
        self.assertEqual(result.returncode, expected, result.stderr[-1000:])
        self.assertEqual(result.stderr, b"")
        return json.loads(result.stdout)

    def test_shared_workflow(self):
        source = ROOT / "skills/kimjang"
        refs = {"generate", "outputs", "review", "repair", "verify", "specification"}
        for agent in AGENTS:
            filename = f"kimjang-{agent}.zip"
            archive = ROOT / "kits" / filename
            self.assertEqual(archive.read_bytes(), (ROOT / "docs/assets" / filename).read_bytes())
            with self.subTest(agent=agent), ZipFile(archive) as kit:
                metadata = yaml.safe_load(kit.read("kimjang/SKILL.md").decode().split("---", 2)[1])
                self.assertEqual(metadata["name"], "kimjang")
                self.assertEqual(metadata["metadata"]["version"], skill_version())
                self.assertIn(b"Delegate verification** to one independent subagent", kit.read("kimjang/SKILL.md"))
                self.assertIn(b"kjlint runtime", kit.read("kimjang/SKILL.md"))
                for name in ["SKILL.md", *(f"references/{ref}.md" for ref in refs)]:
                    self.assertEqual(kit.read("kimjang/"+name), (source / name).read_bytes())

    def test_stack_in_portable_skills(self):
        for agent in AGENTS:
            with self.subTest(agent=agent), tempfile.TemporaryDirectory() as tmp:
                folder = Path(tmp)
                with ZipFile(ROOT / f"kits/kimjang-{agent}.zip") as kit:
                    kit.extractall(folder)
                skill = folder / "kimjang"
                self.assertIn("specification.md#capture-checkpoint", (skill / "SKILL.md").read_text(encoding="utf8"))
                spec = folder / "project.yml"
                spec.write_text(HEADER + "stack: [Deno]\nfeatures: [{name: View, stack: [Phaser]}]", encoding="utf8")
                snapshot = folder / "trial.yml"
                snapshot.write_text(HEADER + "stack: [Deno]\nfeatures: [{name: View, stack: [Godot]}]", encoding="utf8")
                for runtime, script in (("node", "kjlint.mjs"), (sys.executable, "kjlint.py")):
                    result = subprocess.run([runtime, skill / "scripts" / script, spec, "--compare", snapshot, "--json"],
                                            cwd=folder, check=True, capture_output=True)
                    report = json.loads(result.stdout)
                    self.assertEqual(report["features"][0]["tests"], 0)
                    self.assertEqual(report["changes"], [dict(kind="change", path="/features/0/stack/0",
                                                              before="Godot", after="Phaser")])

    def test_visual_workflow_in_portable_skills(self):
        for agent in AGENTS:
            with self.subTest(agent=agent), tempfile.TemporaryDirectory() as tmp:
                root = Path(tmp)
                with ZipFile(ROOT / f"kits/kimjang-{agent}.zip") as kit:
                    kit.extractall(root)
                skill = root / "kimjang"
                entry = (skill / "SKILL.md").read_text(encoding="utf8")
                self.assertIn("references/specification.md#styles-and-references", entry)
                self.assertIn("references/verify.md#visual-verification", entry)
                verify = (skill / "references/verify.md").read_text(encoding="utf8")
                visual = verify.split("## Visual Verification", 1)[1]
                for term in ("rendered", "NOT TESTED", "Decision Review", "Repair"):
                    self.assertIn(term, visual)
                (root / 'project.yml').write_text(
                    HEADER + 'styles: [Dark border]\nfeatures: [{name: Badge, styles: [Green]}]\n')
                report = self.run_lint(root, skill / 'scripts/kjlint.mjs')
                self.assertEqual(report['features'][0]['tests'], 0)
                self.assertEqual(report['spec'], '0.5')
                python = subprocess.check_output([sys.executable, skill / 'scripts/kjlint.py',
                                                  'project.yml', '--json'], cwd=root)
                self.assertEqual(json.loads(python), report)

    def test_capture_review_entry_points(self):
        for agent in AGENTS:
            with self.subTest(agent=agent), ZipFile(ROOT / f"kits/kimjang-{agent}.zip") as kit:
                spec = kit.read("kimjang/references/specification.md").decode()
                self.assertEqual(spec.count("### Capture Review\n"), 1)
                for name in ("SKILL.md", "references/generate.md", "references/review.md"):
                    route = kit.read("kimjang/" + name).decode()
                    self.assertIn("specification.md#capture-review)", route, name)

    def test_reverse_capture_routes_in_both_skills(self):
        for agent in AGENTS:
            with self.subTest(agent=agent), ZipFile(ROOT / f"kits/kimjang-{agent}.zip") as kit:
                for name in ("SKILL.md", "references/review.md", "references/generate.md"):
                    self.assertIn(b"specification.md#reverse-capture)", kit.read("kimjang/" + name))
                instructions = kit.read("kimjang/references/specification.md").decode()
                self.assertEqual(instructions.count("## Reverse Capture\n"), 1)

    def test_selective_merge_routes_in_both_skills(self):
        for agent in AGENTS:
            with self.subTest(agent=agent), ZipFile(ROOT / f"kits/kimjang-{agent}.zip") as kit:
                build = kit.read("kimjang/references/generate.md").decode()
                self.assertEqual(build.count("## Selective Merge\n"), 1)
                for name in ("SKILL.md", "references/review.md", "references/specification.md", "references/verify.md"):
                    self.assertIn(b"generate.md#selective-merge)", kit.read("kimjang/" + name))
                for link in ("specification.md#reverse-capture", "specification.md#spec-diff", "specification.md#capture-review", "../SKILL.md#verify-each-implementation"):
                    self.assertIn(link + ")", build.split("## Selective Merge", 1)[1].split("## Before every Evolve", 1)[0])

    def test_spec_refactoring_in_both_skills(self):
        for agent in AGENTS:
            with self.subTest(agent=agent), ZipFile(ROOT / f"kits/kimjang-{agent}.zip") as kit:
                entry = kit.read("kimjang/SKILL.md").decode()
                spec = kit.read("kimjang/references/specification.md").decode()
                build = kit.read("kimjang/references/generate.md").decode()
                self.assertIn("specification.md#specification-refactoring)", entry)
                self.assertIn("## Specification Refactoring", spec)
                self.assertIn("## Feature files", spec)
                self.assertIn("changes: []", spec)
                self.assertIn("specification.md#feature-files)", build)
                self.assertIn("features/", build)
                self.assertIn("legacy `specs/`", spec)

    def test_skill_archives(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            project = root / "new project"
            project.mkdir()
            spec = project / "project.yml"
            for agent, home in (("codex", "CODEX_HOME"), ("claude-code", "CLAUDE_CONFIG_DIR")):
                with self.subTest(agent=agent):
                    install = root / agent / "skills"
                    cmd = [sys.executable, str(ROOT / "scripts/install_skill.py"), "--agent", agent]
                    env = {**os.environ, home: str(root / agent)}
                    subprocess.run(cmd, env=env, check=True, capture_output=True)
                    folder = install / "kimjang"
                    self.assertEqual((folder / "agents/openai.yaml").exists(), agent=="codex")
                    files = {p.relative_to(install).as_posix():p.read_bytes()
                             for p in folder.rglob("*") if p.is_file()}
                    retry = subprocess.run(cmd, env=env, capture_output=True)
                    self.assertNotEqual(retry.returncode, 0)
                    self.assertIn(b"Skill already exists", retry.stderr)
                    for path, data in files.items():
                        self.assertEqual((install / path).read_bytes(), data)
                    with ZipFile(ROOT / f"kits/kimjang-{agent}.zip") as kit:
                        self.assertEqual(set(kit.namelist()), set(files) | {
                            "kimjang/scripts/kjlint.mjs", "kimjang/scripts/kimjang.schema.json"})
                        for path, data in files.items():
                            self.assertEqual(kit.read(path), data)
                        self.assertEqual(kit.read("kimjang/scripts/kimjang.schema.json"),
                                         kit.read("kimjang/scripts/schema/kimjang.schema.json"))
                        kit.extractall(root / agent / "unpacked")
                    release = root / agent / "unpacked/kimjang"
                    for md in release.rglob("*.md"):
                        for link in re.findall(r"\]\(([^)]+)\)", md.read_text(encoding="utf8")):
                            path, _, anchor = link.partition("#")
                            target = md.parent / path if path else md
                            self.assertTrue(target.is_file(), link)
                            if anchor:
                                headings = re.findall(r"^#+ (.+)$", target.read_text(encoding="utf8"), re.M)
                                self.assertIn(anchor, [h.lower().replace(" ", "-") for h in headings], link)
                    self.assert_feedback_prompts((release / "references/specification.md").read_text(encoding="utf8"))
                    for body, code in [("features: [{name: Search}]", 0),
                                       ("features: [{name: Search, unknown: true}]", 1)]:
                        spec.write_text(HEADER + body+"\n", encoding="utf-8")
                        report = self.run_lint(project, release / "scripts/kjlint.mjs", code)
                        self.assertEqual(report["ok"], code==0)
                        python = subprocess.run(
                            [sys.executable, str(release / "scripts/kjlint.py"), "project.yml", "--json"],
                            cwd=project, capture_output=True)
                        self.assertEqual(python.returncode, code, python.stderr)
                        self.assertEqual(json.loads(python.stdout), report)

    def test_installation_paths_and_downloads(self):
        installation = (ROOT / "docs/installation.html").read_text(encoding="utf-8")
        names = {f"kimjang-{agent}.zip" for agent in AGENTS}
        self.assertEqual(set(re.findall(r'href="assets/([^"]+\.zip)"', installation)), names)
        for folder in (ROOT / "docs/assets", ROOT / "kits"):
            self.assertEqual({p.name for p in folder.glob("*.zip")}, names)
        registry = json.loads((ROOT / "skills/registry.json").read_text(encoding="utf-8"))
        self.assertEqual({item["id"]: item["home"] for item in registry}, AGENTS)
        self.assertIn("Node.js 20", installation)
        self.assertIn("Python 3.10", installation)
        self.assertIn("python -m pip install -r scripts/requirements.txt", installation)
        with tempfile.TemporaryDirectory() as tmp:
            for agent, home in AGENTS.items():
                for scope in ("~", "."):
                    with self.subTest(agent=agent, scope=scope):
                        self.assertIn(f"<code>{scope}/{home}/skills/</code>", installation)
                        root = Path(tmp) / ("user" if scope == "~" else "project")
                        folder = root / home / "skills"
                        with ZipFile(ROOT / f"docs/assets/kimjang-{agent}.zip") as archive:
                            archive.extractall(folder)
                        skill = folder / "kimjang"
                        self.assertTrue((skill / "SKILL.md").is_file())
                        self.assertTrue((skill / "scripts/requirements.txt").is_file())
                        self.assertTrue((skill / "scripts/schema/kimjang.schema.json").is_file())
                        self.assertFalse((root / "AGENTS.md").exists())
                        self.assertFalse((root / "project.yml").exists())

    def test_plugin_archives(self):
        names = {f"kimjang-{agent}-plugin.zip" for agent in AGENTS}
        folder = ROOT / "kits/plugins"
        self.assertEqual({p.name for p in folder.glob("*.zip")}, names)
        for agent in AGENTS:
            with self.subTest(agent=agent), tempfile.TemporaryDirectory() as tmp:
                path = "plugin.json" if agent == "codex" else ".claude-plugin/plugin.json"
                with ZipFile(ROOT / f"kits/kimjang-{agent}.zip") as direct:
                    skill = {"skills/" + name: direct.read(name) for name in direct.namelist()}
                with ZipFile(folder / f"kimjang-{agent}-plugin.zip") as plugin:
                    self.assertEqual(set(plugin.namelist()), set(skill) | {path, "README.md", "LICENSE"})
                    self.assertEqual(plugin.read("LICENSE"), (ROOT / "LICENSE").read_bytes())
                    metadata = json.loads(plugin.read(path))
                    self.assertEqual(metadata["name"], "kimjang")
                    version = skill_version()
                    self.assertEqual(metadata["version"], version + ".0" if version.count(".") == 1 else version)
                    if agent == "codex":
                        self.assertEqual(metadata["$schema"], "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json")
                    for name, data in skill.items():
                        self.assertEqual(plugin.read(name), data, name)
                    plugin.extractall(tmp)
                root = Path(tmp)
                scripts = root / "skills/kimjang/scripts"
                spec = root / "project.yml"
                spec.write_text(HEADER + "features: [{name: Search}]\n", encoding="utf-8")
                for options, code in [([], 0), (["--feature", "Missing"], 1)]:
                    report = self.run_lint(root, scripts / "kjlint.mjs", code, *options)
                    self.assertEqual(report["summary"]["tests"], 0)
                    if code:
                        self.assertEqual(report["diagnostics"][0]["code"], "SELECT")
                    python = subprocess.run(
                        [sys.executable, str(scripts / "kjlint.py"), "project.yml", "--json", *options],
                        cwd=root, capture_output=True)
                    self.assertEqual(python.returncode, code, python.stderr)
                    self.assertEqual(json.loads(python.stdout), report)
