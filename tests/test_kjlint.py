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
        spec = (ROOT / "design/SPEC.md").read_text(encoding="utf-8")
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
        result = kjlint.Lint(ROOT / "project.yml").run("case", "kjlint")
        self.assertTrue(result["ok"], result)
        self.assertEqual(result["features"][0]["level"], 2)

    def test_public_examples(self):
        examples = ROOT / "examples"
        for path in examples.glob("*/project.yml"):
            with self.subTest(example=path.parent.name):
                self.assertTrue(kjlint.Lint(path).run()["ok"])
        result = kjlint.Lint(examples / "sky/project.yml").run("case")
        self.assertEqual([f["level"] for f in result["features"]], [2, 0])
        self.assertEqual([e["code"] for e in result["diagnostics"]], ["TARGET"])

    def test_seed(self):
        self.assertTrue(self.lint("desc: Try it")["ok"])
        self.assertFalse(self.lint("desc: Try it", target="rule")["ok"])
        result = self.lint("features: [{name: Search}]")
        self.assertTrue(result["ok"])
        self.assertEqual(result["features"][0]["level"], 0)

    def test_partial_and_complete(self):
        text = "features:\n  - name: Search\n    rules: [Search items]\n    cases:\n      - name: Results\n        given: Input\n        when: Search"
        result = self.lint(text, target="case")
        self.assertEqual(result["features"][0]["level"], 1)
        self.assertEqual(result["features"][0]["incomplete"], 1)
        self.assertEqual(result["diagnostics"][0]["line"], 2)
        self.assertTrue(self.lint(text + "\n        then: Results", target="case")["ok"])

    def test_false_values(self):
        for expected in ("null", "false", "0", "[]"):
            text = "features:\n  - name: A\n    rules: [R]\n    examples:\n      - input: []\n        expected: " + expected
            self.assertTrue(self.lint(text, target="case")["ok"])
            self.assertEqual(self.lint(text.replace("rules: [R]", ""))["features"][0]["level"], 0)

    def test_invalid_data(self):
        for text, code in [
            ("project: A\nproject: B", "YAML"), ("[", "YAML"), ("", "YAML"),
            ("features: [{name: A, rules: [a], rules: [b]}]", "YAML"),
            ("features: [{name: A, rulse: [X]}]", "SCHEMA"),
            ("features: [{name: A, examples: [{input: 1}]}]", "SCHEMA"),
            ("features: [{name: A, file: a.yml, rules: [A]}]", "SCHEMA"),
            ("features: [{name: A, file: missing.yml}]", "SCHEMA"),
            ("features: [{name: A, file: ../outside.yml}]", "SCHEMA"),
            ("features: [{name: A, file: project.yml}]", "SCHEMA")
        ]:
            with self.subTest(text=text):
                self.assertEqual(self.lint(text)["diagnostics"][0]["code"], code)

    def test_detail_and_selector(self):
        text = "features: [{name: B, features: [{name: search}]}]"
        detail = self.root / "specs/a.yml"
        detail.parent.mkdir()
        detail.write_text("name: A\nfeatures: [{name: search, id: query, rules: [R]}]")
        for selector in ("A/search", "query"):
            result = self.lint(text, target="rule", selector=selector)
            self.assertTrue(result["ok"])
            self.assertEqual(result["features"][0]["file"], "specs/a.yml")
        self.assertEqual(self.lint(text, selector="search")["diagnostics"][0]["code"], "SELECT")
        detail.write_text("name: A\nfeatures: [{name: inner, file: project.yml}]")
        self.assertEqual(self.lint(text)["diagnostics"][0]["code"], "SCHEMA")

    def test_cli(self):
        self.path.write_text("features: [{name: Search}]", encoding="utf-8")
        for target, status in [("feature", 0), ("case", 1)]:
            result = subprocess.run([sys.executable, kjlint.__file__, "--json",
                                     "--target", target], cwd=self.root, capture_output=True)
            self.assertEqual(result.returncode, status)
            self.assertEqual(json.loads(result.stdout)["ok"], not status)
