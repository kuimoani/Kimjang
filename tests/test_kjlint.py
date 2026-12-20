import json
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import unittest

from jsonschema import Draft202012Validator
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "cli" / "python"))
import kjlint


VERSION = 'kimjang: "0.5"\n'
HEADER = VERSION + 'project: Demo\n'


class LintTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.path = self.root / "project.yml"

    def lint(self, text, **options):
        self.path.write_text(text, encoding="utf-8")
        return kjlint.Lint(self.path).run(**options)

    def test_examples_in_spec(self):
        Draft202012Validator.check_schema(json.loads(kjlint.SCHEMA.read_text(encoding="utf-8")))
        spec = (ROOT / "SPEC.md").read_text(encoding="utf-8")
        examples = re.findall(r'\x60{3}yaml\n(.*?)\x60{3}', spec, re.S)
        self.assertTrue(examples)
        for example in examples:
            self.assertTrue(self.lint(example)["ok"], example)

    def test_published_splits_keep_the_same_requirements(self):
        (self.root / "specs").mkdir()
        baseline = self.root / "before/project.yml"
        baseline.parent.mkdir()
        for path in (ROOT / "website/locales").glob("*.json"):
            with self.subTest(language=path.stem):
                messages = json.loads(path.read_text(encoding="utf-8"))
                def text(key):
                    return messages[key] if path.stem == "ko" else messages[key]["text"]
                baseline.write_text(text("spec24"), encoding="utf-8")
                (self.root / "specs/count.yml").write_text(text("spec40"), encoding="utf-8")
                report = self.lint(text("spec39"), compare=baseline)
                self.assertTrue(report["ok"], report["diagnostics"])
                self.assertEqual(report["changes"], [])

    def test_self(self):
        result = kjlint.Lint(ROOT / "project.yml").run(selector="kjlint")
        self.assertTrue(result["ok"], result)
        self.assertGreater(result["features"][0]["tests"], 0)

    def test_public_examples(self):
        examples = ROOT / "examples"
        for path in examples.glob("*/project.yml"):
            with self.subTest(example=path.parent.name):
                self.assertTrue(kjlint.Lint(path).run()["ok"])
        result = kjlint.Lint(examples / "sky/project.yml").run()
        self.assertEqual([f["tests"] for f in result["features"]], [1, 0])

    def test_seed(self):
        self.assertTrue(self.lint(HEADER)["ok"])
        result = self.lint(HEADER + "features: [Search]")
        self.assertEqual(result["summary"], {"features": 1, "rules": 0, "tests": 0})
        self.assertNotIn("level", result["features"][0])

    def test_required_test_fields(self):
        for missing in ("name", "input", "expected"):
            row = {"name": "Empty", "input": None, "expected": False}
            del row[missing]
            result = self.lint(json.dumps({"kimjang": "0.5", "project": "Demo", "rules": [{"name": "Check", "tests": [row]}]}))
            self.assertFalse(result["ok"])
            self.assertIn(missing, result["diagnostics"][0]["message"])

    def test_false_values(self):
        for expected in ("null", "false", "0", "[]", "''"):
            text = HEADER + "features:\n  - name: A\n    tests:\n      - name: Empty\n        input: []\n        expected: " + expected
            self.assertEqual(self.lint(text)["features"][0]["tests"], 1)

    def test_project_headers(self):
        for bad in ('project: Missing', 'kimjang: "0.5"', 'kimjang: 0.5\nproject: Numeric',
                    'kimjang: "0.6"\nproject: Future', 'kimjang: "0.5"\nproject: "  "'):
            with self.subTest(bad=bad):
                self.assertFalse(self.lint(bad)["ok"])
        self.assertTrue(self.lint('project: Demo\nkimjang: "0.5"')["ok"])

    def test_invalid_data(self):
        for text, code in [
            ("project: A\nproject: B", "YAML"), ("[", "YAML"), ("", "YAML"),
            (HEADER + "features: [{name: A, rules: [a], rules: [b]}]", "YAML"),
            (HEADER + "features: [{name: A, rulse: [X]}]", "SCHEMA"),
            (HEADER + "features: [{name: A, examples: [{input: 1}]}]", "SCHEMA"),
            (HEADER + "features: [{name: A, file: a.yml, rules: [A]}]", "SCHEMA"),
            (HEADER + "features: [{name: A, file: missing.yml}]", "SCHEMA"),
            (HEADER + "features: [{name: A, file: ../outside.yml}]", "SCHEMA"),
            (HEADER + "features: [{name: A, file: project.yml}]", "SCHEMA")
        ]:
            with self.subTest(text=text):
                self.assertEqual(self.lint(text)["diagnostics"][0]["code"], code)

    def test_detail_and_selector(self):
        text = HEADER + "features: [{name: B, features: [{name: search}]}]"
        detail = self.root / "specs/a.yml"
        detail.parent.mkdir()
        detail.write_text("name: A\nfeatures: [{name: search, id: query, rules: [R]}]")
        for selector in ("A/search", "query"):
            result = self.lint(text, selector=selector)
            self.assertTrue(result["ok"])
            self.assertEqual(result["features"][0]["file"], "specs/a.yml")
        self.assertEqual(self.lint(text, selector="search")["diagnostics"][0]["code"], "SELECT")
        detail.write_text("name: A\nfeatures: [{name: inner, file: project.yml}]")
        self.assertEqual(self.lint(text)["diagnostics"][0]["code"], "SCHEMA")

    def test_cli(self):
        self.path.write_text(HEADER + "features: [{name: Search}]", encoding="utf-8")
        result = subprocess.run([sys.executable, kjlint.__file__, "--json", "--target", "case"],
                                cwd=self.root, capture_output=True)
        self.assertEqual(result.returncode, 2)
        self.assertIn(b"--target", result.stderr)
