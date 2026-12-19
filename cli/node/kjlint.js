#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, isDeepStrictEqual } from 'node:util';
import { LineCounter, parseDocument, isMap, isSeq, isAlias, isScalar } from 'yaml';
import Ajv from 'ajv/dist/2020.js';

const here = path.dirname(fileURLToPath(import.meta.url));
// Portable builds embed the version and keep the schema next to the executable.
const portable = typeof KJLINT_BUNDLE_VERSION !== 'undefined';
const version = portable ? KJLINT_BUNDLE_VERSION : JSON.parse(fs.readFileSync(path.join(here, 'package.json'))).version;
const levels = ['feature', 'rule', 'case'];
const schemaPath = portable ? path.join(here, 'kimjang.schema.json') :
  ['..', '../..'].map(dir => path.resolve(here, dir, 'schema/kimjang.schema.json')).find(p => fs.existsSync(p));
const schema = JSON.parse(fs.readFileSync(schemaPath, 'utf8'));
const ajv = new Ajv({ allErrors: true, strictRequired: false, ownProperties: true });
const project = ajv.compile(schema);
const feature = ajv.compile({ $defs: schema.$defs, $ref: '#/$defs/feature' });
const historyFile = ajv.compile({ $defs: schema.$defs, $ref: '#/$defs/historyFile' });

// Keep the old linked format isolated to the read-only --compare side.
function snapshotValidators() {
  const copy = structuredClone(schema);
  const def = copy.$defs.feature;
  const fields = ['features', 'rules', 'cases', 'examples'];
  def.properties.file = { type: 'string', pattern: '^(?!/)(?!.*[:\\\\])[^\\r\\n]+\\.yml$' };
  def.if = { required: ['file'] };
  def.then = { properties: Object.fromEntries(fields.map(k => [k, false])) };
  return {
    project: ajv.compile(copy),
    detail: ajv.compile({ $defs: copy.$defs, type: 'object', minProperties: 1, additionalProperties: false,
      properties: Object.fromEntries(fields.map(k => [k, def.properties[k]])) })
  };
}
const escape = s => s.replaceAll('~', '~0').replaceAll('/', '~1');

function parse(text, marks) {
  const lines = new LineCounter();
  const doc = parseDocument(text, {
    lineCounter: lines, prettyErrors: false, schema: 'yaml-1.1', merge: false,
    // PyYAML treats single-letter Y and N as strings.
    customTags: tags => tags.map(tag => tag.tag.endsWith(':bool') && tag.test
      ? { ...tag, test: new RegExp('^(?![ynYN]$)' + tag.test.source) } : tag)
  });
  function fail(message, offset = 0) {
    throw Object.assign(new Error(message), lines.linePos(offset));
  }
  const error = doc.errors[0] ?? doc.warnings[0];
  if (error) fail(error.message, error.pos[0]);
  if (!doc.contents) fail('Empty document. Start with a desc field.');
  function index(node, ptr) {
    if (!node) return;
    const offset = node.range[0];
    marks.set(ptr, lines.linePos(offset));
    if (isAlias(node)) fail('Replace the YAML alias with its value.', offset);
    if (isScalar(node) && (node.value instanceof Date || Buffer.isBuffer(node.value)
        || (typeof node.value === 'number' && !Number.isFinite(node.value)))) {
      fail('Use a JSON-compatible value or quote this scalar.', offset);
    }
    if (isMap(node)) {
      for (const { key, value } of node.items) {
        if (!isScalar(key) || typeof key.value !== 'string') fail('Keys must be strings.', offset);
        index(value, ptr + '/' + escape(key.value));
      }
    } else if (isSeq(node)) {
      node.items.forEach((child, i) => index(child, ptr + '/' + i));
    }
  }
  index(doc.contents, '');
  return doc.toJS({ maxAliasCount: 0 });
}

function changes(before, after, ptr = '', result = [], oldPtr = '') {
  // Match siblings by name only in the feature tree, never inside example data.
  if (Array.isArray(before) && Array.isArray(after) && /^(?:\/features\/\d+)*\/features$/.test(ptr)) {
    const old = new Map(before.map((item, i) => [item.name, { item, i }]));
    after.forEach((item, i) => {
      const previous = old.get(item.name);
      if (previous) changes(previous.item, item, ptr + '/' + i, result, oldPtr + '/' + previous.i);
      else result.push({ kind: 'add', path: ptr + '/' + i, after: item });
      old.delete(item.name);
    });
    for (const { item, i } of old.values()) result.push({ kind: 'remove', path: oldPtr + '/' + i, before: item });
    return result;
  }
  if (before && after && typeof before === 'object' && typeof after === 'object' &&
      Array.isArray(before) === Array.isArray(after)) {
    for (const k of new Set([...Object.keys(before), ...Object.keys(after)])) {
      const field = ptr + '/' + escape(k);
      if (!Object.hasOwn(before, k)) result.push({ kind: 'add', path: field, after: after[k] });
      else if (!Object.hasOwn(after, k)) result.push({ kind: 'remove', path: oldPtr + '/' + escape(k), before: before[k] });
      else changes(before[k], after[k], field, result, oldPtr + '/' + escape(k));
    }
  } else if (before !== after) {
    result.push({ kind: 'change', path: ptr, before, after });
  }
  return result;
}

function adviceFor(doc, add) {
  const seen = new Map();
  for (const [i, rule] of (doc.rules ?? []).entries()) {
    const text = typeof rule === 'string' ? rule : rule.text;
    if (seen.has(text)) add('/rules/' + i, 'DUPLICATE_RULE', 'Same rule text as rules/' + seen.get(text) + '. Review both.');
    else seen.set(text, i);
  }
  for (const [i, row] of (doc.examples ?? []).entries()) {
    for (let j = 0; j < i; j++) {
      const other = doc.examples[j];
      if (isDeepStrictEqual(row.input, other.input) && !isDeepStrictEqual(row.expected, other.expected)) {
        add('/examples/' + i, 'CONFLICTING_EXAMPLE', 'Same input as examples/' + j + ' with a different expected result.');
        break;
      }
    }
  }
}

function lint(entry, target, selector, advise = false, baseline = false) {
  const snapshot = baseline && snapshotValidators();
  if (fs.existsSync(entry)) entry = fs.realpathSync(entry);
  const root = path.dirname(path.resolve(entry));
  const cache = new Map(), marks = new Map(), diagnostics = [], advice = [];
  let features = [];
  function location(file, ptr = '') {
    const pos = marks.get(file)?.get(ptr);
    return { file: path.relative(root, file).split(path.sep).join('/'), path: ptr,
      line: pos?.line ?? 1, column: pos?.col ?? 1 };
  }
  function error(code, message, loc) {
    diagnostics.push({ code, message, ...loc });
  }
  function read(file, validate) {
    if (cache.has(file)) return cache.get(file);
    cache.set(file, null);
    marks.set(file, new Map());
    let data;
    try {
      const text = new TextDecoder('utf-8', { fatal: true }).decode(fs.readFileSync(file));
      data = parse(text, marks.get(file));
    } catch (e) {
      const io = e.syscall !== undefined;
      error(io ? 'IO' : 'YAML', io ? 'Cannot read file (' + e.code + ').' : e.message,
        { ...location(file), line: e.line ?? 1, column: e.col ?? 1 });
      return null;
    }
    if (!validate(data)) {
      for (const issue of validate.errors) {
        if (issue.keyword === 'if') continue;
        let ptr = issue.instancePath, message = issue.message;
        if (issue.keyword === 'additionalProperties') {
          const key = issue.params.additionalProperty;
          ptr += '/' + escape(key);
          message = key === 'file' ? 'Move the complete named feature into features/ and remove file.' : 'Unknown key ' + key;
        } else if (issue.keyword === 'minProperties' && ptr === '' && Object.hasOwn(data, 'history')) {
          message = 'Add project information or requirements alongside history.';
        } else if (ptr === '/history' && ['type', 'minItems'].includes(issue.keyword)) {
          message = 'Use a nonempty list of changes or omit history.';
        } else if (/^\/history\/\d+$/.test(ptr) && ['type', 'pattern'].includes(issue.keyword)) {
          message = 'Write each change as nonblank text.';
        } else if (ptr.endsWith('/stack') && ['type', 'minItems'].includes(issue.keyword)) {
          message = 'Use a nonempty list of technologies or omit stack.';
        } else if (/\/stack\/\d+$/.test(ptr) && ['type', 'pattern'].includes(issue.keyword)) {
          message = 'Write each technology as nonblank text, optionally including its use.';
        } else if (ptr.endsWith('/styles') && ['type', 'minItems'].includes(issue.keyword)) {
          message = 'Use a nonempty list of visual requirements or omit styles.';
        } else if (/\/styles\/\d+$/.test(ptr) && ['type', 'pattern'].includes(issue.keyword)) {
          message = 'Write each style as nonblank text.';
        } else if (issue.keyword === 'pattern') {
          message = ptr.endsWith('/file') ? 'Use a relative .yml path.' : 'Enter nonblank text.';
        } else if (issue.keyword === 'required') {
          message = "Missing field. '" + issue.params.missingProperty + "' is a required property";
        }
        error('SCHEMA', message, location(file, ptr));
      }
      return null;
    }
    cache.set(file, data);
    return data;
  }

  function sibling(name) {
    const file = path.join(root, name);
    try {
      return fs.lstatSync(file, { throwIfNoEntry: false });
    } catch {
      error('IO', 'Cannot inspect path.', location(file));
    }
  }

  function projectFiles(doc, legacy) {
    const file = path.join(root, 'history.yml');
    const info = sibling('history.yml');
    if (info) {
      if (!info.isFile() || info.isSymbolicLink()) {
        error('IO', 'Use a regular history.yml without links.', location(file));
      } else if (Object.hasOwn(doc, 'history')) {
        error('HISTORY', 'Keep history inline or in history.yml, not both.', location(entry, '/history'));
      } else {
        read(file, historyFile);
      }
    }
    if (legacy) return;
    const current = sibling('features'), previous = sibling('specs');
    if (current && previous) {
      error('DIR', 'Resolve features/ and specs/ before continuing.', location(entry));
      return;
    }
    if (current || previous) return path.join(root, current ? 'features' : 'specs');
  }

  function directory(folder) {
    if (!folder) return [];
    let paths;
    try {
      const info = fs.lstatSync(folder, { throwIfNoEntry: false });
      if (!info?.isDirectory() || info.isSymbolicLink()) {
        error('DIR', 'Use a regular feature directory without links.', location(folder));
        return [];
      }
      paths = fs.readdirSync(folder, { withFileTypes: true })
        .sort((a, b) => Buffer.compare(Buffer.from(a.name), Buffer.from(b.name)));
    } catch {
      error('IO', 'Cannot read feature directory.', location(folder));
      return [];
    }
    const files = new Map(), dirs = new Map(), children = [];
    for (const item of paths) {
      const file = path.join(folder, item.name);
      if (item.isSymbolicLink()) error('DIR', 'Links are not allowed in feature directories.', location(file));
      else if (item.isDirectory()) dirs.set(item.name, file);
      else if (item.name.endsWith('.yml')) {
        if (item.isFile() && item.name.length > 4) files.set(item.name.slice(0, -4), file);
        else error('DIR', 'Use a named regular .yml file.', location(file));
      }
    }
    for (const [stem, dir] of dirs) {
      if (!files.has(stem)) error('DIR', 'Missing sibling ' + stem + '.yml for this folder.', location(dir));
    }
    for (const [stem, file] of files) {
      const body = read(file, feature);
      if (body) children.push([file, '', body, dirs.get(stem)]);
    }
    return children;
  }

  function walk(source, doc, base = '', parents = [], stack = [], folder) {
    const resolved = { ...doc };
    delete resolved.file;
    delete resolved.features;
    if (advise) adviceFor(doc, (suffix, code, message) =>
      advice.push({ code, message, ...location(source, base + suffix) }));
    const children = (doc.features ?? []).map((f, i) => [source, base + '/features/' + i, f]);
    const seen = new Set();
    for (const [file, ptr, f, subdir] of children.concat(directory(folder))) {
      const hierarchy = [...parents, f.name];
      if (seen.has(f.name)) {
        error('DUPLICATE', 'Duplicate sibling feature ' + f.name + '. Rename it or move it under another parent.',
          location(file, ptr + '/name'));
        continue;
      }
      seen.add(f.name);
      let src = file, key = ptr, body = f;
      if (f.file && !legacy) {
        error('SCHEMA', 'Move the complete named feature into features/ and remove file.', location(file, ptr + '/file'));
        continue;
      }
      if (f.file) {
        try {
          src = path.resolve(path.dirname(file), f.file);
          if (fs.existsSync(src)) src = fs.realpathSync(src);
          const rel = path.relative(root, src);
          if (path.isAbsolute(rel) || rel.split(path.sep)[0] === '..') {
            throw new Error('Reference points outside the project directory.');
          }
          if (src === file || stack.includes(src)) throw new Error('Circular reference.');
          if (!fs.statSync(src, { throwIfNoEntry: false })?.isFile()) throw new Error('Detail file not found.');
        } catch (e) {
          error('REF', f.file + ' — ' + e.message, location(file, ptr + '/file'));
          continue;
        }
        body = read(src, snapshot.detail);
        if (!body) continue;
        key = '';
      }
      const rules = body.rules?.length ?? 0, cases = body.cases ?? [];
      const complete = cases.filter(c => c.given && c.when && c.then).length;
      const evidence = complete + (body.examples?.length ?? 0);
      const level = !rules ? 0 : evidence ? 2 : 1;
      features.push({ name: f.name, id: f.id ?? null, hierarchy, level, stage: levels[level],
        rules, evidence, incomplete: cases.length - complete, ...location(file, ptr),
        definition: location(src, key) });
      const child = walk(src, body, key, hierarchy, [...stack, file], subdir);
      resolved.features ??= [];
      if (f.file) {
        const { file: ignored, ...header } = f;
        resolved.features.push({ ...header, ...child });
      } else resolved.features.push(child);
    }
    return resolved;
  }

  const doc = read(entry, snapshot ? snapshot.project : project);
  const hasLinks = node => node.features?.some(f => f.file || hasLinks(f));
  const legacy = baseline && doc && hasLinks(doc);
  const folder = doc && path.basename(entry) === 'project.yml' ? projectFiles(doc, legacy) : undefined;
  const { history, ...requirements } = doc ?? {};
  const resolved = doc && walk(entry, requirements, '', [], [], folder);
  const valid = diagnostics.length === 0;
  if (!diagnostics.length && selector !== undefined) {
    features = features.filter(f => [f.id, f.name, f.hierarchy.join('/')].includes(selector));
    if (features.length !== 1) error('SELECT', 'Select one feature by name, parent/child path or id.', location(entry));
  }
  if (!diagnostics.length && target) {
    if (!features.length) error('TARGET', 'Add a named feature to features.', location(entry));
    for (const f of features) {
      if (f.level >= levels.indexOf(target)) continue;
      const tips = [];
      if (!f.rules) tips.push('Add an agreed behavior to rules.');
      if (target === 'case' && !f.evidence) tips.push('Complete given, when and then or add an input/expected pair to examples.');
      error('TARGET', f.hierarchy.join('/') + ' — ' + tips.join(' '), f.definition);
    }
  }
  const files = [...cache.keys()].map(file => path.relative(root, file).split(path.sep).join('/'));
  const report = { version, spec: '0.3', ok: !diagnostics.length, target: target ?? null, features, diagnostics, files };
  if (advise) report.advice = advice;
  return { report, resolved, valid };
}

const usage = 'node kjlint.js [file] [--target feature|rule|case] [--feature name/path/id] [--compare SNAPSHOT] [--advice] [--color auto|always|never] [--json]';
function main() {
  let args;
  try {
    args = parseArgs({ allowPositionals: true, options: {
      target: { type: 'string' }, feature: { type: 'string' }, json: { type: 'boolean' },
      compare: { type: 'string' }, advice: { type: 'boolean' },
      color: { type: 'string', default: 'auto' },
      help: { type: 'boolean', short: 'h' }, version: { type: 'boolean' }
    } });
    if (!['auto', 'always', 'never'].includes(args.values.color) || args.positionals.length > 1 ||
        (args.values.target !== undefined && !levels.includes(args.values.target))) {
      throw new Error('Invalid arguments.');
    }
  } catch (e) {
    console.error(e.message, usage);
    return 2;
  }
  const { help, version: showVersion, json, target, feature, color } = args.values;
  if (help || showVersion) {
    console.log(help ? usage : 'kjlint ' + version);
    return 0;
  }
  const { report, resolved, valid } = lint(args.positionals[0] ?? 'project.yml', target, feature, args.values.advice);
  if (args.values.compare !== undefined) {
    const old = lint(args.values.compare, undefined, undefined, false, true);
    for (const item of old.report.diagnostics) {
      report.diagnostics.push({ ...item, source: 'baseline', message: 'Baseline: ' + item.message });
    }
    report.ok &&= old.valid;
    report.changes = valid && old.valid ? changes(old.resolved, resolved) : null;
  }
  if (json) console.log(JSON.stringify(report, null, 2));
  else {
    const enabled = color === 'always' || (color === 'auto' && process.stdout.isTTY &&
      !process.env.NO_COLOR && process.env.TERM !== 'dumb');
    const paint = (text, code) => enabled ? '\x1b[1;' + code + 'm' + text + '\x1b[0m' : text;
    for (const f of report.features) {
      const label = paint('Level ' + f.level + ' ' + f.stage, [36, 33, 35][f.level]);
      console.log(label + ' '.repeat(7 - f.stage.length), f.hierarchy.join(' / ') +
        '  rules=' + f.rules + ' examples+cases=' + f.evidence + ' incomplete=' + f.incomplete);
    }
    for (const d of report.advice ?? []) console.log([d.file, d.line, d.column].join(':'), paint(d.code, 33), d.path, d.message);
    if (report.changes) {
      const count = report.changes.length;
      console.log('Spec Diff: ' + count + (count === 1 ? ' change' : ' changes'));
      for (const item of report.changes) {
        const values = ['before', 'after'].filter(k => Object.hasOwn(item, k)).map(k => JSON.stringify(item[k]));
        console.log(item.kind.toUpperCase(), item.path, values.join(' -> '));
      }
    }
    for (const d of report.diagnostics) console.log([d.file, d.line, d.column].join(':'), paint(d.code, 31), d.path, d.message);
    console.log(report.ok ? paint('PASS', 32) : paint('FAIL', 31), '(' + report.features.length + ' features)');
  }
  return report.ok ? 0 : 1;
}

process.exitCode = main();
