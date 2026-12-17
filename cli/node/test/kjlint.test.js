import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('../kjlint.js', import.meta.url));
function check(t, text, args = [], files = {}) {
  const cwd = mkdtempSync(join(tmpdir(), 'kjlint-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  writeFileSync(join(cwd, 'project.yml'), text);
  mkdirSync(join(cwd, 'specs'));
  for (const [name, content] of Object.entries(files)) writeFileSync(join(cwd, name), content);
  const result = spawnSync(process.execPath, [cli, '--json', ...args], { cwd, encoding: 'utf8' });
  assert.equal(result.stderr, '');
  const report = JSON.parse(result.stdout);
  assert.equal(result.status, report.ok ? 0 : 1);
  return report;
}

test('a sentence needs no features until a target is set', t => {
  assert.ok(check(t, 'desc: A sketch').ok);
  assert.equal(check(t, 'desc: A sketch', ['--target', 'feature']).diagnostics[0].code, 'TARGET');
});

test('nested features have independent maturity', t => {
  const result = check(t, 'features: [{name: Parent, features: [{name: Child, rules: [R], examples: [{input: [], expected: false}]}]}]');
  assert.deepEqual(result.features.map(f => f.level), [0, 2]);
});

test('incomplete case reports a gap at the detail file', t => {
  const result = check(t, 'project: Example',
    ['--feature', 'q', '--target', 'case'], { 'specs/search.yml': 'name: Search\nid: q\nrules: [R]\ncases: [{name: Empty}]' });
  assert.equal(result.features[0].incomplete, 1);
  assert.equal(result.diagnostics[0].file, 'specs/search.yml');
  assert.equal(result.diagnostics[0].code, 'TARGET');
});

test('bad input produces structured diagnostics', t => {
  for (const [text, code] of [
    ['project: A\nproject: B', 'YAML'], ['features: [', 'YAML'],
    ['features: [{name: A, cases: [{}]}]', 'SCHEMA'],
    ['features: [{name: A, file: missing.yml}]', 'SCHEMA'],
    ['features: [{name: A, file: project.yml}]', 'SCHEMA'],
    ['features: [{name: A, file: ../outside.yml}]', 'SCHEMA'],
  ]) assert.equal(check(t, text).diagnostics[0].code, code);
});
