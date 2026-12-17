"""Run the public CLIs against real snapshots, split files and advisory inputs."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from zipfile import ZipFile

import yaml

ROOT = Path(__file__).resolve().parents[1]
CLIS = [(sys.executable, ROOT / 'cli/python/kjlint.py'), ('node', ROOT / 'cli/node/kjlint.js')]


class SpecDiffTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.current = self.root / 'project.yml'
        self.snapshot = self.root / 'outputs/001-timer/project.yml'
        self.snapshot.parent.mkdir(parents=True)

    def reports(self, *args, status=0, commands=CLIS):
        results = []
        for cmd in commands:
            result = subprocess.run([*cmd, self.current, *args, '--json'], cwd=self.root, capture_output=True)
            self.assertEqual(result.returncode, status, (cmd, result.stderr, result.stdout[:500]))
            results.append(json.loads(result.stdout))
        for report in results[1:]:
            self.assertEqual(report, results[0])
        return results[0]

    def test_nested_files_and_packaged_diff(self):
        for folder, minutes in [(self.root, 10), (self.snapshot.parent, 5)]:
            (folder / 'spec/nested').mkdir(parents=True)
            (folder / 'project.yml').write_text('features: [{name: Timer, file: spec/main.yml}]')
            (folder / 'spec/main.yml').write_text('features: [{name: Start, file: nested/start.yml}]')
            (folder / 'spec/nested/start.yml').write_text(f'rules: [Start at {minutes} minutes]')
        (self.root / 'unrelated.yml').write_text('not: included')
        commands = list(CLIS)
        for agent in ['codex', 'claude-code']:
            scripts = self.root / agent / 'kimjang/scripts'
            with ZipFile(ROOT / f'kits/kimjang-{agent}.zip') as kit:
                kit.extractall(self.root / agent)
            commands.extend([(sys.executable, scripts / 'kjlint.py'), ('node', scripts / 'kjlint.mjs')])
        report = self.reports('--compare', self.snapshot, '--advice', commands=commands)
        self.assertEqual(report['files'], ['project.yml', 'spec/main.yml', 'spec/nested/start.yml'])
        self.assertEqual(report['changes'], [dict(kind='change', path='/features/0/features/0/rules/0',
                                                 before='Start at 5 minutes', after='Start at 10 minutes')])
        self.assertEqual(report['advice'], [])
        self.assertEqual(self.reports('--compare', self.snapshot)['changes'], report['changes'])
        self.assertEqual((self.snapshot.parent / 'spec/nested/start.yml').read_text(), 'rules: [Start at 5 minutes]')

    def test_real_pages_refactor(self):
        detail = (ROOT / 'design/pages.yml').read_bytes()
        page = yaml.safe_load(detail)
        self.snapshot.write_text(json.dumps({'features': [dict(name='Pages', **page)]}))
        self.current.write_text('features: [{name: Pages, file: pages.yml}]')
        (self.root / 'pages.yml').write_bytes(detail)
        report = self.reports('--compare', self.snapshot, '--advice')
        self.assertEqual(report['changes'], [])
        self.assertEqual(report['features'][0]['rules'], len(page['rules']))
        self.assertEqual(report['features'][0]['evidence'], len(page['cases']))
        page['cases'][0]['then'] = 'Changed outcome'
        (self.root / 'pages.yml').write_text(json.dumps(page))
        self.assertEqual(self.reports('--compare', self.snapshot)['changes'][0]['path'],
                         '/features/0/cases/0/then')

    def test_conflict_advice_is_optional_and_nonblocking(self):
        self.current.write_text('features: [{name: Input, file: input.yml}]')
        (self.root / 'input.yml').write_text(
            'rules: [Show result, {text: Show result}]\nexamples:\n'
            '  - {input: {x: 1, z: true}, expected: false}\n'
            '  - {input: {z: true, x: 1}, expected: 0}\n'
            '  - {input: {x: 1, z: 1}, expected: 1}\n')
        self.assertNotIn('advice', self.reports())
        report = self.reports('--advice', '--target', 'case')
        self.assertTrue(report['ok'])
        self.assertEqual(report['diagnostics'], [])
        self.assertEqual([(d['code'], d['file'], d['line']) for d in report['advice']],
                         [('DUPLICATE_RULE', 'input.yml', 1), ('CONFLICTING_EXAMPLE', 'input.yml', 4)])

    def test_added_removed_and_typed_values(self):
        self.current.write_text('features: [{name: Item, examples: [{input: false, expected: null}]}]')
        self.snapshot.write_text('desc: Old\nfeatures: [{name: Item, examples: [{input: 0, expected: null}]}]')
        diff = self.reports('--compare', self.snapshot)['changes']
        self.assertEqual(diff, [dict(kind='remove', path='/desc', before='Old'),
                                dict(kind='change', path='/features/0/examples/0/input', before=0, after=False)])
        self.current.write_text('project: New\ndesc: Old')
        self.assertEqual(self.reports('--compare', self.snapshot)['changes'][-1],
                         dict(kind='add', path='/project', after='New'))

    def test_invalid_reference_does_not_look_equal(self):
        self.current.write_text('project: Timer')
        for invalid in ('missing.yml', 'project.yml', '../outside.yml'):
            self.snapshot.write_text('features: [{name: Timer, file: ' + invalid + '}]')
            report = self.reports('--compare', self.snapshot, status=1)
            self.assertIsNone(report['changes'])
            self.assertEqual(report['diagnostics'][0]['source'], 'baseline')
        self.current.write_text(self.snapshot.read_text())
        self.snapshot.write_text('project: Timer')
        self.assertIsNone(self.reports('--compare', self.snapshot, status=1)['changes'])

    def test_maturity_target_is_independent_of_diff(self):
        self.current.write_text('features: [{name: Timer}, {name: Bell}]')
        self.snapshot.write_text('features: [{name: Timer}]')
        flags = ['--feature', 'Timer', '--target', 'case', '--compare', self.snapshot]
        report = self.reports(*flags, status=1)
        self.assertEqual(report['changes'], [dict(kind='add', path='/features/1', after={'name': 'Bell'})])
        self.snapshot.write_text('features: [{name: Timer, file: missing.yml}]')
        report = self.reports(*flags, status=1)
        self.assertIsNone(report['changes'])
        self.assertEqual([d['code'] for d in report['diagnostics']], ['TARGET', 'REF'])
