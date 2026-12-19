"""Check independent release versions and the generated public tree."""
import json
from pathlib import Path
import re
import sys
import tempfile
import unittest

import yaml

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
sys.path.insert(0, str(ROOT / "cli/python"))
import build_site
import kjlint
import render_navigation


class ReleaseTests(unittest.TestCase):
    def test_release_ignores_future_drafts(self):
        log = "## Unreleased · v1.0\n## v0.9.1 · 2026-12-18 (KST)\n## v0.8 · 2026-12-17 (UTC)"
        self.assertEqual(render_navigation.release_version(log), "v0.9.1")
        with self.assertRaises(ValueError):
            render_navigation.release_version("## Unreleased · v1.0")

    def test_supported_spec_and_tool_versions(self):
        def read(name):
            return (ROOT / name).read_text(encoding="utf-8")

        schema = json.loads(read("schema/kimjang.schema.json"))
        title = re.search(r"^# Kimjang Specification v(\d+\.\d+)$", read("SPEC.md"), re.M)
        self.assertIsNotNone(title)
        spec = title[1]
        self.assertEqual(schema["title"], "Kimjang Project v" + spec)
        self.assertEqual(spec, kjlint.SPEC)
        release = render_navigation.release_version(read("CHANGELOG.md"))
        self.assertIn(f'badge/Kimjang-{release}-', read("README.md"))
        self.assertIn(f">{release}</a>", read("docs/index.html"))
        for spec_path in (ROOT / "SPEC.md", ROOT / "docs/SPEC.md"):
            # Paths in example YAML belong to that example's project, not this manual.
            prose = re.sub(r"^```yaml\n.*?^```$", "", read(spec_path), flags=re.M | re.S)
            for link in re.findall(r"\]\(([^)#]+)", prose):
                if "://" not in link:
                    self.assertTrue((spec_path.parent / link).is_file(), (spec_path, link))
        for page in (ROOT / "docs").rglob("spec.html"):
            article = read(page).split("<article", 1)[1].split("</article>", 1)[0]
            self.assertIn(f'v{spec} ↗</a>', article)
            self.assertNotIn("{specversion}", article)
            self.assertIn('href="https://github.com/kuimoani/Kimjang/blob/main/SPEC.md"', article)
            with self.subTest(edition=page.parent.name):
                section = article.split('<section id="styles">')[1].split("</section>")[0]
                demo = yaml.safe_load(re.search(r"<pre>(.*?)</pre>", section, re.S)[1])
                self.assertEqual(len(demo["styles"]), 1)
                badge, = demo["features"]
                self.assertEqual(len(badge["styles"]), 2)
                self.assertIn("](references/mark.svg)", badge["styles"][0])
                mark = re.search(r'<img src="([^"]+)"', section)[1]
                self.assertEqual((page.parent / mark).resolve(), ROOT / "docs/assets/mark.svg")
                self.assertTrue((page.parent / mark).is_file())

        package = json.loads(read("cli/node/package.json"))
        lock = json.loads(read("cli/node/package-lock.json"))
        self.assertEqual(kjlint.VERSION, package["version"])
        self.assertEqual(lock["version"], package["version"])
        self.assertEqual(lock["packages"][""]["version"], package["version"])
        skill = read("skills/kimjang/SKILL.md")
        version = yaml.safe_load(skill.split("---", 2)[1])["metadata"]["version"]
        self.assertIn(f"# Kimjang Skill v{version}\n", skill)
        self.assertIn(f"Kimjang Skill v{version} ", read("project.yml"))
        for install in (ROOT / "docs").rglob("installation.html"):
            with self.subTest(edition=install.parent.name):
                self.assertIn(f'guides.html#capture-review">Kimjang Skill v{version} ', read(install))
                guide = read(install.with_name("guides.html"))
                self.assertEqual(guide.count('id="capture-review"'), 1)

    def test_timer_style_examples(self):
        shared = yaml.safe_load((ROOT / "examples/pomodoro/project.yml").read_text(encoding="utf-8"))
        self.assertNotIn("styles", shared)
        for page in (ROOT / "docs").rglob("pomodoro.html"):
            with self.subTest(edition=page.parent.name):
                html = page.read_text(encoding="utf-8")
                files = {name: yaml.safe_load(text) for name, text in
                         re.findall(r'<pre id="([\w-]+)"[^>]*>(.*?)</pre>', html, re.S)}
                self.assertEqual(files["updated-root"], shared)
                self.assertNotIn("styles", files["initial-root"])
                self.assertEqual(files["orbit-spec"], files["updated-orbit"])
                self.assertEqual(files["bar-spec"], files["initial-bar"])
                self.assertNotEqual(files["orbit-spec"]["styles"], files["bar-spec"]["styles"])
                for name, minutes in (("initial-root",25), ("initial-bar",25), ("initial-orbit",25),
                                      ("updated-root",50), ("updated-orbit",50)):
                    spec = files[name]
                    self.assertEqual(spec["project"], shared["project"])
                    focus = spec["features"][0]
                    self.assertIn(f"{minutes} minutes", focus["rules"][0])
                    self.assertEqual(focus["examples"][0]["expected"], f"{minutes}:00")
                    if not name.endswith("-root"):
                        self.assertEqual(spec["stack"], ["HTML", "CSS", "JavaScript"])
                        self.assertEqual(len(spec["styles"]), 1)
                        self.assertIn("5 minutes", spec["features"][1]["rules"][0])
                self.assertEqual(files["initial-orbit"]["styles"], files["updated-orbit"]["styles"])

    def test_clean_build(self):
        with tempfile.TemporaryDirectory() as tmp:
            site = Path(tmp).resolve()
            build_site.generate(site)
            self.assertEqual(build_site.inventory(site), build_site.inventory(ROOT / "docs"))

    def test_unknown_files_are_preserved(self):
        with tempfile.TemporaryDirectory() as tmp:
            base = Path(tmp).resolve()
            target = base / "docs"
            target.mkdir()
            draft = target / "draft.txt"
            draft.write_text("draft", encoding="utf-8")
            with self.assertRaisesRegex(SystemExit, "Unexpected files"):
                build_site.sync(base / "empty", target)
            self.assertEqual(draft.read_text(encoding="utf-8"), "draft")
