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

const header = 'kimjang: "0.5"\nproject: Demo\n';
test('both header fields are required on each project', t => {
  assert.ok(check(t, header).ok);
  for (const text of ['project: Demo', 'kimjang: "0.5"', 'kimjang: 0.5\nproject: Demo',
    'kimjang: "0.6"\nproject: Demo', 'kimjang: "0.5"\nproject: " "']) {
    assert.equal(check(t, text).diagnostics[0].code, 'SCHEMA');
  }
});

test('strings, nested rules and tests need no maturity target', t => {
  const spec = 'features: [Sort, {name: Count, rules: [{name: Show, rules: [Keep], tests: [{name: Zero, input: [], expected: false}]}]}]';
  const result = check(t, header + spec);
  assert.deepEqual(result.summary, {features: 2, rules: 2, tests: 1});
  assert.deepEqual(result.features.map(f => f.rules), [0, 2]);
  assert.ok(result.features.every(f => !('level' in f)));
  assert.ok(check(t, header + 'desc: A sketch').ok);
  assert.equal(spawnSync(process.execPath, [cli, '--target', 'case']).status, 2);
});

test('missing test fields point to the feature file', t => {
  const result = check(t, header, [],
    { 'specs/search.yml': 'name: Search\nrules: [{name: R, tests: [{name: Empty, input: []}]}]' });
  assert.equal(result.diagnostics[0].file, 'specs/search.yml');
  assert.match(result.diagnostics[0].message, /expected/);
});

test('bad input produces structured diagnostics', t => {
  for (const [text, code] of [
    ['project: A\nproject: B', 'YAML'], ['features: [', 'YAML'],
    ['features: [{name: A, cases: [{}]}]', 'SCHEMA'],
    ['features: [{name: A, file: missing.yml}]', 'SCHEMA'],
    ['features: [{name: A, file: project.yml}]', 'SCHEMA'],
    ['features: [{name: A, file: ../outside.yml}]', 'SCHEMA'],
  ]) assert.equal(check(t, header + text).diagnostics[0].code, code);
});
