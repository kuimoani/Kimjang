"""Exercise both independent CLIs against the same files."""
import json
import re
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
VERSION = 'kimjang: "0.5"\n'
HEADER = VERSION + 'project: Demo\n'
COMMANDS = ([sys.executable, ROOT / "cli/python/kjlint.py"], ["node", ROOT / "cli/node/kjlint.js"])


def run_both(*args):
    return [subprocess.run([*cmd, *args], cwd=ROOT, capture_output=True) for cmd in COMMANDS]


class ParityTests(unittest.TestCase):
    def test_reports(self):
        for args in ([], ["--feature", "Implementation and experiments/Capture"],
                     ["examples/sky/project.yml", "--feature", "Lift"]):
            with self.subTest(args=args):
                a, b = run_both(*args, "--json")
                self.assertEqual(a.returncode, b.returncode)
                self.assertEqual(json.loads(a.stdout), json.loads(b.stdout))

    def test_terminal_output(self):
        a, b = run_both()
        self.assertEqual(a.returncode, 0)
        self.assertEqual(a.stdout.splitlines(), b.stdout.splitlines())

    def test_color_output(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        spec = Path(folder.name) / "project.yml"
        spec.write_text(
            HEADER + "features:\n"
            "  - name: Sort\n"
            "  - name: Bookmark\n"
            "    rules: [Show saved articles]\n"
            "  - name: Search\n"
            "    rules: [Ignore case]\n"
            "    tests: [{name: Fold, input: Kimjang, expected: kimjang}]\n",
            encoding="utf-8",
        )
        for args in ([], ["--feature", "Missing"]):
            plain = run_both(str(spec), *args)
            colored = run_both(str(spec), *args, "--color", "always")
            self.assertEqual(colored[0].stdout.splitlines(), colored[1].stdout.splitlines())
            for raw, ansi in zip(plain, colored):
                self.assertEqual(raw.returncode, ansi.returncode)
                self.assertNotIn(b"\x1b", raw.stdout)
                self.assertEqual(re.sub(rb"\x1b\[[0-9;]+m", b"", ansi.stdout), raw.stdout)
                if not args:
                    for token in (b"36mSort", b"36mBookmark", b"36mSearch"):
                        self.assertIn(b"\x1b[1;" + token + b"\x1b[0m", ansi.stdout)
                self.assertIn(b"31mFAIL" if args else b"32mPASS", ansi.stdout)
                if args:
                    self.assertIn(b"31mSELECT", ansi.stdout)
        for result in run_both("--json", "--color", "always"):
            self.assertNotIn(b"\x1b", result.stdout)
            self.assertTrue(json.loads(result.stdout)["ok"])
        for result in run_both("--color", "never"):
            self.assertNotIn(b"\x1b", result.stdout)
            self.assertEqual(result.returncode, 0)
        for result in run_both("--color", "bad"):
            self.assertEqual(result.returncode, 2)

    def test_errors(self):
        with tempfile.TemporaryDirectory() as folder:
            file = Path(folder) / "project.yml"
            for text, code in [
                ("features: [", "YAML"),
                ("desc: first\ndesc: second", "YAML"),
                ("features: [{name: X, file: missing.yml}]", "SCHEMA"),
                ("features: [{name: X, unknown: true}]", "SCHEMA"),
                ("features: [{name: X, rules: [false]}]", "SCHEMA"),
                ("features: [{name: X, file: project.yml}]", "SCHEMA"),
            ]:
                file.write_text(HEADER + text, encoding="utf-8")
                for r in run_both(file, "--json"):
                    with self.subTest(text=text, command=r.args[0]):
                        self.assertEqual(r.returncode, 1)
                        self.assertEqual(json.loads(r.stdout)["diagnostics"][0]["code"], code)
