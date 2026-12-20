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


VERSION = 'kimjang: "0.5"\n'
HEADER = VERSION + 'project: Demo\n'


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

    def test_split_features_and_history_preserve_meaning(self):
        group = 'name: Group\nrules: [Admit four together]\ntests: [{name: Check, input: 8, expected: 12}]\n'
        self.snapshot.write_text(VERSION + 'project: Venue\nhistory: [Initial trial]\nfeatures:\n'
                                 '  - name: Admission\n  - name: Group\n'
                                 '    rules: [Admit four together]\n    tests: [{name: Check, input: 8, expected: 12}]\n')
        self.current.write_text(VERSION + 'project: Venue\nfeatures: [{name: Admission}]\n')
        folder = self.root / 'features'
        folder.mkdir()
        detail = folder / 'group.yml'
        detail.write_text(group)
        (self.root / 'history.yml').write_text('history: [Newer entry]\n')
        result = self.reports('--compare', self.snapshot)
        self.assertEqual(result['files'], ['project.yml', 'history.yml', 'features/group.yml'])
        self.assertEqual([(r['name'], r['rules']) for r in result['features']], [('Admission', 0), ('Group', 1)])
        self.assertEqual(result['changes'], [])
        self.reports('--feature', 'Group')
        detail.write_text(group.replace('12', '13'))
        diff = self.reports('--compare', self.snapshot)['changes']
        self.assertEqual(len(diff), 1)
        self.assertEqual((diff[0]['before'], diff[0]['after']), (12, 13))
        (folder / 'group').mkdir()
        (folder / 'group/limit.yml').write_text('name: Limit\n')
        result = self.reports('--feature', 'Group/Limit')
        self.assertEqual(result['features'][0]['file'], 'features/group/limit.yml')
        (self.root / 'specs').mkdir()
        self.assertEqual(self.reports(status=1)['diagnostics'][0]['code'], 'DIR')

    def test_boundary_checks_are_optional(self):
        rule = 'features:\n  - name: Upload\n    rules: [Allow files up to 10 MB]\n    tests:\n'
        rejected = '      - {name: Check, input: 11, expected: rejected}\n'
        accepted = '      - {name: Check, input: 10, expected: accepted}\n'
        for count, examples in enumerate([rejected, rejected + accepted], start=1):
            self.current.write_text(HEADER + rule + examples)
            report = self.reports()
            feature, = report['features']
            self.assertEqual((feature['rules'], feature['tests']), (1, count))

    def test_recursive_rules_and_application_data(self):
        self.snapshot.write_text(HEADER + "features: [Login, {name: Cart, rules: [Total]}]")
        self.current.write_text(HEADER + "features: [{name: Login}, {name: Cart, rules: [{name: Total}]}]")
        self.assertEqual(self.reports("--compare", self.snapshot)["changes"], [])
        self.current.write_text(HEADER + """rules: [Global]
features:
  - Login
  - name: Cart
    rules:
      - name: Total
        rules:
          - name: Tax
            tests:
              - name: Zero
                desc: Round once
                input: {features: [Raw], rules: [X]}
                expected: false
    features: [Coupon]
    tests: [{name: Reset, input: null, expected: 0}]
""")
        result = self.reports("--compare", self.snapshot)
        self.assertEqual(result["summary"], dict(features=3, rules=3, tests=2))
        self.assertEqual(result["features"][1]["rules"], 2)
        self.assertEqual(result["features"][1]["tests"], 2)
        edits = {item["path"]: item["after"] for item in result["changes"]}
        payload = edits["/features/1/rules/0/rules"][0]["tests"][0]["input"]
        self.assertEqual(payload, {"features": ["Raw"], "rules": ["X"]})
        self.assertNotIn("target", result)
        self.assertFalse(any("level" in f for f in result["features"]))

    def test_deep_rules_and_numeric_payloads(self):
        rule = "Leaf"
        for _ in range(120):
            rule = {"name": "Child", "rules": [rule]}
        self.current.write_text(json.dumps({"kimjang": "0.5", "project": "Demo", "rules": [rule]}))
        self.assertEqual(self.reports()["summary"]["rules"], 121)
        for value in (r'"\uFEFF"', r'"\u0085"', r'"\u001F"'):
            self.current.write_text(HEADER + "features: [" + value + "]")
            self.assertEqual(self.reports(status=1)["diagnostics"][0]["code"], "SCHEMA")
        template = "rules: [{name: A, tests: [{name: Compare, input: NUM, expected: false}]}]"
        self.current.write_text(HEADER + template.replace("NUM", "1e2"))
        self.snapshot.write_text(HEADER + template.replace("NUM", '"1e2"'))
        self.assertEqual(self.reports("--compare", self.snapshot)["changes"][0]["after"], 100)
        self.current.write_text(HEADER + template.replace("NUM", "9007199254740993"))
        self.assertIsNone(self.reports("--compare", self.snapshot, status=1)["changes"])

    def test_history_errors_are_not_silent(self):
        for body in ('history: [Log]', 'project: X\nhistory: []', 'project: X\nhistory: text',
                     'project: X\nhistory: ["  "]', 'project: X\nhistory: [42]',
                     'project: Demo\nfeatures: [{name: Group, history: [Log]}]'):
            with self.subTest(body=body):
                self.current.write_text(VERSION + body)
                self.assertEqual(self.reports(status=1)['diagnostics'][0]['code'], 'SCHEMA')
        self.current.write_text(VERSION + 'project: X\nhistory: [Change]')
        sidecar = self.root / 'history.yml'
        sidecar.write_text('history: [Other]')
        self.assertEqual(self.reports(status=1)['diagnostics'][0]['code'], 'HISTORY')
        self.current.write_text(VERSION + 'project: X')
        for body in ('history: [Log]\nproject: X', 'history: []', 'history: [false]'):
            sidecar.write_text(body)
            self.assertEqual(self.reports(status=1)['diagnostics'][0]['file'], 'history.yml')
        sidecar.write_text('history: [Valid]')
        self.snapshot.write_text(VERSION + 'project: X\nhistory: [Original]')
        (self.snapshot.parent / 'history.yml').write_text('history: [Other]')
        report = self.reports('--compare', self.snapshot, status=1)
        self.assertIsNone(report['changes'])
        self.assertEqual(report['diagnostics'][0]['source'], 'baseline')

    def test_output_rules_and_local_feature_evolve_independently(self):
        shared = HEADER + 'desc: 작은 정원을 꾸민다.\nstack: [Phaser]\nrules: [식물에 물을 준다.]\n'
        self.current.write_text(shared, encoding="utf8")
        sibling = self.root / 'outputs/002-sprite/project.yml'
        sibling.parent.mkdir()
        sibling.write_text(shared + 'features: [{name: 화면, rules: [Sprite]}]\n', encoding="utf8")
        before = {p: p.read_bytes() for p in (self.current, sibling)}
        self.snapshot.write_text(shared + 'features: [{name: 화면, rules: [Voxel]}]\n', encoding="utf8")
        folder = self.snapshot.parent / 'specs'
        folder.mkdir()
        camera = folder / 'camera.yml'
        for key in ['R', 'F']:
            camera.write_text(f'name: 카메라\nrules: [{key} 키로 회전한다.]\n', encoding="utf8")
            original = camera.read_bytes()
            changes = self.reports('--compare', self.snapshot)['changes']
            # The root has no features key yet, so the whole list is one difference.
            self.assertEqual([(c['kind'], c['path']) for c in changes], [('remove', '/features')])
            self.assertEqual({f['name']: f['rules'] for f in changes[0]['before']},
                             {'화면': [{'name': 'Voxel'}], '카메라': [{'name': f'{key} 키로 회전한다.'}]})
            self.assertEqual(camera.read_bytes(), original)
        self.assertEqual(before, {p: p.read_bytes() for p in before})
        # Capture just the camera rule. The sprite build still lacks that feature.
        self.current.write_text(shared + 'features: [{name: 카메라, rules: [F 키로 회전한다.]}]\n', encoding='utf8')
        remaining = self.reports('--compare', self.snapshot)['changes']
        self.assertEqual([c['before']['name'] for c in remaining], ['화면'])
        differences = self.reports('--compare', sibling)['changes']
        self.assertIn(('add', '카메라'), [(c['kind'], c.get('after', {}).get('name')) for c in differences])
        self.assertEqual(sibling.read_bytes(), before[sibling])

    def test_stack_at_root_and_nested_feature_scopes(self):
        self.current.write_text(HEADER + """stack: [Deno, Hono, SQLite for server storage, Lit]
features:
  - name: Browser
    stack: [TypeScript]
    features:
      - name: Play
        stack: [Phaser]
""", encoding='utf-8')
        self.assertEqual([f['rules'] for f in self.reports()['features']], [0, 0])
        self.snapshot.write_bytes(self.current.read_bytes())
        folder = self.root / 'specs/browser'
        folder.mkdir(parents=True)
        project = yaml.safe_load(self.current.read_bytes())
        browser = project.pop('features')[0]
        play = browser.pop('features')[0]
        self.current.write_text(yaml.safe_dump(project), encoding='utf-8')
        (folder.parent / 'browser.yml').write_text(yaml.safe_dump(browser), encoding='utf-8')
        (folder / 'play.yml').write_text(yaml.safe_dump(play), encoding='utf-8')
        self.assertEqual(self.reports('--compare', self.snapshot)['changes'], [])
        play['stack'] = ['Canvas']
        (folder / 'play.yml').write_text(yaml.safe_dump(play), encoding='utf-8')
        self.assertEqual(self.reports('--compare', self.snapshot)['changes'],
                         [dict(kind='change', path='/features/0/features/0/stack/0',
                               before='Phaser', after='Canvas')])

    def test_stack_variants_leave_shared_rules_and_counts_intact(self):
        base = {'kimjang': '0.5', 'project': 'Trial', 'features': [{'name': 'Play', 'rules': ['Clear one gate.'],
                'tests': [{'name': 'Score', 'input': {'stack': [1]}, 'expected': 1}]}]}
        self.current.write_text(yaml.safe_dump(base), encoding='utf-8')
        for engine in ('Phaser', 'Godot', 'Unity'):
            self.snapshot.write_text(yaml.safe_dump(dict(base, stack=[engine])), encoding='utf-8')
            report = self.reports('--compare', self.snapshot)
            self.assertEqual(report['features'][0]['rules'], 1)
            self.assertEqual(report['changes'], [dict(kind='remove', path='/stack', before=[engine])])
        self.current.write_text(yaml.safe_dump(dict(base, stack=['Godot'])), encoding='utf-8')
        changes = self.reports('--compare', self.snapshot)['changes']
        self.assertEqual(changes, [dict(kind='change', path='/stack/0', before='Unity', after='Godot')])

    def test_invalid_stack_diagnostics(self):
        for value in ('[]', 'Deno', '{runtime: Deno}', '[null]', '[42]', '["  "]',
                      r'["\ufeff"]', r'["\u0085"]', r'["\u001c"]', '[{engine: Godot}]'):
            with self.subTest(stack=value):
                self.current.write_text(HEADER + 'stack: ' + value, encoding='utf-8')
                report = self.reports(status=1)
                self.assertFalse(report['ok'])
                self.assertIn('technolog', report['diagnostics'][0]['message'])
        self.current.write_text(HEADER + 'features: [{name: Browser, stack: [false]}]', encoding='utf-8')
        self.assertFalse(self.reports(status=1)['ok'])

    def test_styles_in_shared_and_local_feature_files(self):
        base = VERSION + """project: Garden
styles: [Dark outlines]
features:
  - name: Badge
    styles: ['Match only the [leaf](references/mark.svg) color.']
    tests: [{name: Check, input: {styles: [1]}, expected: true}]
  - name: Timer
    styles: [White digits]
    rules: [Show seconds]
"""
        for entry, color in ((self.current, 'Green'), (self.snapshot, 'Blue')):
            entry.write_text(base, encoding='utf-8')
            folder = entry.parent / 'specs'
            folder.mkdir()
            (folder / 'tray.yml').write_text(
                'name: Tray\nfeatures:\n  - name: Icon\n'
                f'    styles: [{color}, Follow ../references/icon.png]\n'
                '    rules: [Show the count]\n    tests: [{name: Check, input: 3, expected: 3}]\n',
                encoding='utf-8')
        # Referenced files need not exist for structural lint. No other YAML is loaded.
        (self.root / 'styles.yml').write_text('invalid: [')
        (self.root / 'references').mkdir()
        (self.root / 'references/notes.yml').write_text('invalid: [')
        report = self.reports('--compare', self.snapshot)
        self.assertEqual([f['rules'] for f in report['features']], [0, 1, 0, 1])
        self.assertEqual(report['files'], ['project.yml', 'specs/tray.yml'])
        self.assertEqual(report['changes'], [dict(kind='change',
            path='/features/2/features/0/styles/0', before='Blue', after='Green')])
        self.assertEqual(self.reports('--feature', 'Badge')['summary']['tests'], 1)

    def test_styles_reject_invalid_values_and_reserved_fields(self):
        invalid = ['[]', 'red', 'null', '{color: red}', '[false]', '[123]',
                   '["  "]', r'["\ufeff"]', '[{color: red}]']
        for value in invalid:
            with self.subTest(value=value):
                self.current.write_text(HEADER + 'styles: ' + value, encoding='utf-8')
                diagnostic = self.reports(status=1)['diagnostics'][0]
                self.assertTrue(diagnostic['path'].startswith('/styles'))
                self.assertIn('style', diagnostic['message'])
        self.current.write_text(HEADER + 'features: [{name: View, styles: [null]}]', encoding='utf-8')
        self.assertEqual(self.reports(status=1)['diagnostics'][0]['path'], '/features/0/styles/0')
        for name in ('references', 'files', 'file'):
            self.current.write_text(HEADER + f'{name}: [sample.png]', encoding='utf-8')
            self.assertEqual(self.reports(status=1)['diagnostics'][0]['code'], 'SCHEMA')

    def test_nested_files_and_packaged_diff(self):
        (self.root / 'specs/timer').mkdir(parents=True)
        self.current.write_text(VERSION + 'project: Clock')
        (self.root / 'specs/timer.yml').write_text('name: Timer')
        (self.root / 'specs/timer/start.yml').write_text('name: Start\nrules: [Start at 10 minutes]')
        folder = self.snapshot.parent
        (folder / 'spec/nested').mkdir(parents=True)
        self.snapshot.write_text(VERSION + 'project: Clock\nfeatures: [{name: Timer, file: spec/main.yml}]')
        (folder / 'spec/main.yml').write_text('features: [{name: Start, file: nested/start.yml}]')
        (folder / 'spec/nested/start.yml').write_text('rules: [Start at 5 minutes]')
        (self.root / 'unrelated.yml').write_text('not: included')
        commands = list(CLIS)
        for agent in ['codex', 'claude-code']:
            scripts = self.root / agent / 'kimjang/scripts'
            with ZipFile(ROOT / f'kits/kimjang-{agent}.zip') as kit:
                kit.extractall(self.root / agent)
            commands.extend([(sys.executable, scripts / 'kjlint.py'), ('node', scripts / 'kjlint.mjs')])
        report = self.reports('--compare', self.snapshot, '--advice', commands=commands)
        self.assertEqual(report['files'], ['project.yml', 'specs/timer.yml', 'specs/timer/start.yml'])
        self.assertEqual(report['changes'], [dict(kind='change', path='/features/0/features/0/rules/0/name',
                                                 before='Start at 5 minutes', after='Start at 10 minutes')])
        self.assertEqual(report['advice'], [])
        self.assertEqual(self.reports('--compare', self.snapshot)['changes'], report['changes'])
        self.assertEqual((self.snapshot.parent / 'spec/nested/start.yml').read_text(), 'rules: [Start at 5 minutes]')

    def test_real_pages_refactor(self):
        import shutil

        folder = self.root / 'specs'
        shutil.copytree(ROOT / 'specs/pages', folder / 'pages')
        shutil.copyfile(ROOT / 'specs/pages.yml', folder / 'pages.yml')
        page = yaml.safe_load((folder / 'pages.yml').read_bytes())
        page['features'] = [yaml.safe_load(f.read_bytes()) for f in sorted((folder / 'pages').glob('*.yml'), reverse=True)]
        self.snapshot.write_text(json.dumps({'kimjang': '0.5', 'project': 'Demo', 'features': [page]}))
        self.current.write_text(VERSION + 'project: Demo')
        report = self.reports('--compare', self.snapshot, '--advice')
        self.assertEqual(report['changes'], [])
        self.assertEqual(len(report['features']), 1 + len(page['features']))
        self.assertEqual(report['features'][0]['rules'], len(page['rules']))
        nav = folder / 'pages/navigation.yml'
        data = yaml.safe_load(nav.read_bytes())
        data['tests'][0]['expected'] = 'Changed outcome'
        nav.write_text(json.dumps(data))
        diff = self.reports('--compare', self.snapshot)['changes']
        self.assertEqual(len(diff), 1)
        self.assertTrue(diff[0]['path'].endswith('/tests/0/expected'))

    def test_conflict_advice_is_optional_and_nonblocking(self):
        self.current.write_text(VERSION + 'project: Demo')
        (self.root / 'specs').mkdir()
        (self.root / 'specs/input.yml').write_text('name: Input\n'
            'rules: [Show result, {name: Show result}]\ntests:\n'
            '  - {name: Check, input: {x: 1, z: true}, expected: false}\n'
            '  - {name: Check, input: {z: true, x: 1}, expected: 0}\n'
            '  - {name: Check, input: {x: 1, z: 1}, expected: 1}\n')
        self.assertNotIn('advice', self.reports())
        report = self.reports('--advice')
        self.assertTrue(report['ok'])
        self.assertEqual(report['diagnostics'], [])
        self.assertEqual([(d['code'], d['file'], d['line']) for d in report['advice']],
                         [('DUPLICATE_RULE', 'specs/input.yml', 2), ('CONFLICTING_TEST', 'specs/input.yml', 5)])

    def test_added_removed_and_typed_values(self):
        self.current.write_text(HEADER + 'features: [{name: Item, tests: [{name: Check, input: false, expected: null}]}]')
        self.snapshot.write_text(HEADER + 'desc: Old\nfeatures: [{name: Item, tests: [{name: Check, input: 0, expected: null}]}]')
        diff = self.reports('--compare', self.snapshot)['changes']
        self.assertEqual(diff, [dict(kind='remove', path='/desc', before='Old'),
                                dict(kind='change', path='/features/0/tests/0/input', before=0, after=False)])
        self.current.write_text(VERSION + 'project: New\ndesc: Old')
        self.assertIn(dict(kind='change', path='/project', before='Demo', after='New'),
                      self.reports('--compare', self.snapshot)['changes'])

    def test_invalid_reference_does_not_look_equal(self):
        self.current.write_text(VERSION + 'project: Timer')
        for invalid in ('missing.yml', 'project.yml', '../outside.yml'):
            self.snapshot.write_text(HEADER + 'features: [{name: Timer, file: ' + invalid + '}]')
            report = self.reports('--compare', self.snapshot, status=1)
            self.assertIsNone(report['changes'])
            self.assertEqual(report['diagnostics'][0]['source'], 'baseline')
        self.current.write_text(self.snapshot.read_text())
        self.snapshot.write_text(VERSION + 'project: Timer')
        self.assertIsNone(self.reports('--compare', self.snapshot, status=1)['changes'])

    def test_filter_is_independent_of_diff(self):
        self.current.write_text(HEADER + 'features: [{name: Timer}, {name: Bell}]')
        self.snapshot.write_text(HEADER + 'features: [{name: Timer}]')
        flags = ['--feature', 'Timer', '--compare', self.snapshot]
        report = self.reports(*flags)
        self.assertEqual(report['changes'], [dict(kind='add', path='/features/1', after={'name': 'Bell'})])
        self.snapshot.write_text(HEADER + 'features: [{name: Timer, file: missing.yml}]')
        report = self.reports(*flags, status=1)
        self.assertIsNone(report['changes'])
        self.assertEqual([d['code'] for d in report['diagnostics']], ['REF'])

    def test_discovery_boundaries_and_logical_paths(self):
        self.current.write_text(HEADER + 'features: [{name: Options}]')
        self.snapshot.write_text(HEADER + 'features: [{name: Options}]')
        folder = self.root / 'specs'
        (folder / 'editor/count').mkdir(parents=True)
        for path in ('workflows', 'examples', 'outputs/002', 'app'):
            (self.root / path).mkdir(parents=True)
            (self.root / path / 'project.yml').write_text('invalid: [')
        (folder / 'ignore.yaml').write_text('invalid: [')
        (folder / 'README.md').write_text('invalid: [')
        (folder / 'editor.yml').write_text('name: Text\nfeatures: [{name: Options}]')
        (folder / 'editor/count.yml').write_text('name: Count')
        (folder / 'editor/count/words.yml').write_text('name: Words\nrules: [Split on whitespace]')
        r = self.reports('--feature', 'Text/Count/Words')
        self.assertEqual(r['files'], ['project.yml', 'specs/editor.yml', 'specs/editor/count.yml',
                                     'specs/editor/count/words.yml'])
        self.assertEqual(r['features'][0]['rules'], 1)
        self.assertEqual(self.reports('--feature', 'Text/Options')['features'][0]['rules'], 0)
        self.assertEqual(self.reports('--compare', self.snapshot)['changes'][0]['kind'], 'add')

    def test_duplicate_siblings_and_orphans(self):
        self.current.write_text(HEADER + 'features: [{name: Count, id: first}]')
        folder = self.root / 'specs'
        folder.mkdir()
        (folder / 'other.yml').write_text('name: Count\nid: second')
        self.snapshot.write_text(VERSION + 'project: Old')
        r = self.reports('--compare', self.snapshot, status=1)
        self.assertIsNone(r['changes'])
        self.assertEqual(r['diagnostics'][0]['code'], 'DUPLICATE')
        self.assertEqual(r['diagnostics'][0]['file'], 'specs/other.yml')
        self.current.write_text(VERSION + 'project: Demo')
        (folder / 'orphan').mkdir()
        (folder / 'orphan/ignored.yml').write_text('name: Ignored')
        r = self.reports(status=1)
        self.assertEqual(r['diagnostics'][0]['code'], 'DIR')
        self.assertIn('orphan.yml', r['diagnostics'][0]['message'])
        (folder / 'orphan.yml').write_text('name: Parent\nfeatures: [{name: Ignored}]')
        self.assertEqual(self.reports(status=1)['diagnostics'][0]['code'], 'DUPLICATE')

    def test_snapshot_discovers_its_own_tree_and_preserves_test_data_order(self):
        self.current.write_text(VERSION + 'project: Clock')
        self.snapshot.write_text(VERSION + 'project: Clock')
        for base in (self.root, self.snapshot.parent):
            (base / 'specs').mkdir()
            (base / 'specs/a.yml').write_text('name: First\ntests: [{name: Check, input: {features: [2, 1]}, expected: [3]}]')
            (base / 'specs/b.yml').write_text('name: Second')
        (self.root / 'specs/a.yml').rename(self.root / 'specs/z.yml')
        self.assertEqual(self.reports('--compare', self.snapshot)['changes'], [])
        (self.root / 'specs/z.yml').write_text('name: First\ntests: [{name: Check, input: {features: [1, 2]}, expected: [3]}]')
        r = self.reports('--compare', self.snapshot)
        self.assertEqual(len(r['changes']), 2)
        self.assertEqual(r['changes'][0]['path'], '/features/1/tests/0/input/features/0')
        (self.snapshot.parent / 'specs/b.yml').write_text('name: First')
        r = self.reports('--compare', self.snapshot, status=1)
        self.assertIsNone(r['changes'])
        self.assertEqual(r['diagnostics'][0]['source'], 'baseline')

    def test_reject_link_in_specs(self):
        self.current.write_text(VERSION + 'project: Demo')
        (self.root / 'specs').mkdir()
        try:
            (self.root / 'specs/outside.yml').symlink_to(self.current)
        except OSError:
            self.skipTest('File symlinks unavailable')
        self.assertEqual(self.reports(status=1)['diagnostics'][0]['code'], 'DIR')

    def test_removal_uses_old_parent_even_after_a_move_to_disk(self):
        self.snapshot.write_text(HEADER + 'features: [{name: A, desc: old, features: [{name: C}, {name: D}]}, {name: B}]')
        self.current.write_text(HEADER + 'features: [{name: B}]')
        (self.root / 'specs').mkdir()
        (self.root / 'specs/a.yml').write_text('name: A\nfeatures: [{name: D, rules: [New]}]')
        diff = self.reports('--compare', self.snapshot)['changes']
        self.assertEqual([(d['kind'], d['path']) for d in diff], [
            ('remove', '/features/0/desc'),
            ('add', '/features/1/features/0/rules'),
            ('remove', '/features/0/features/0'),
        ])

    def test_sky_draft_precedes_confirmed_rules(self):
        from html import unescape
        import re

        confirmed = (ROOT / 'examples/sky/project.yml').read_text(encoding='utf-8').rstrip()
        for page in (ROOT / "docs").rglob("sky.html"):
            html = page.read_text(encoding="utf-8")
            draft = unescape(re.search(r'<pre data-yaml id="sky-draft">(.*?)</pre>', html, re.S)[1])
            spec = yaml.safe_load(draft)
            self.assertEqual(spec['features'], ['Score', 'Lift'])
            self.assertEqual(spec['kimjang'], '0.5')
            self.assertEqual(spec['project'], yaml.safe_load(confirmed)['project'])
            self.assertNotIn('rules', spec)
            self.assertEqual(unescape(re.search(r'<pre id="base">(.*?)</pre>', html, re.S)[1]), confirmed)
            self.assertLess(html.index('id="sky-draft"'), html.index('id="base"'))
            self.assertLess(html.index('id="base"'), html.index('<canvas'))
            self.assertEqual(spec['desc'], yaml.safe_load(confirmed)['desc'])
        self.current.write_text(draft, encoding='utf-8')
        self.assertEqual([f['rules'] for f in self.reports()['features']], [0, 0])
        self.current.write_text(confirmed, encoding='utf-8')
        self.assertEqual([f['rules'] for f in self.reports()['features']], [2, 0])

    def test_grove_refactoring_as_read_by_visitors(self):
        import re
        import shutil
        from html import unescape

        stage = ROOT / "examples/grove/refactored"
        self.current.write_bytes((stage / "project.yml").read_bytes())
        shutil.copytree(stage / "features", self.root / "features")
        for page in (ROOT / "docs").rglob("grove.html"):
            html = page.read_text(encoding="utf-8")
            inline = unescape(re.search(r'<pre id="updated">(.*?)</pre>', html, re.S)[1])
            blocks = re.findall(r'<div>([^<]+.yml)</div><pre data-yaml>(.*?)</pre>', html, re.S)
            self.assertEqual(len(blocks), 5)
            for name, text in blocks:
                self.assertEqual(yaml.safe_load(unescape(text)), yaml.safe_load((stage / name).read_bytes()))
            if self.snapshot.exists():
                self.assertEqual(inline, self.snapshot.read_text(encoding="utf-8"))
            else:
                self.snapshot.write_text(inline, encoding="utf-8")
        result = self.reports('--compare', self.snapshot, '--advice')
        self.assertEqual(result['changes'], [])
        self.assertEqual(result['advice'], [])
        self.assertEqual(sum(f['rules'] for f in result['features']), 8)
        self.assertEqual(sum(f['tests'] for f in result['features']), 9)

        # In the new session, only the Gems spec changes. The inline baseline stays intact.
        scored = {unescape(re.search(r'<pre id="score-spec" data-yaml>(.*?)</pre>',
                                     page.read_text(encoding='utf-8'), re.S)[1])
                  for page in (ROOT / 'docs').rglob('grove.html')}
        self.assertEqual(len(scored), 1)
        (self.root / 'features/gems.yml').write_text(scored.pop(), encoding='utf-8')
        final = self.reports('--compare', self.snapshot)
        self.assertEqual(sum(f['rules'] for f in final['features']), 9)
        self.assertEqual(sum(f['tests'] for f in final['features']), 10)
        self.assertTrue(final['changes'])
        # Diff additions and edits use positions in the resolved current spec.
        index = next(i for i, feature in enumerate(final['features'])
                     if feature['name'] == 'Gems' and feature['file'] == 'features/gems.yml')
        for change in final['changes']:
            self.assertTrue(change['path'].startswith(f'/features/{index}/'), change)
