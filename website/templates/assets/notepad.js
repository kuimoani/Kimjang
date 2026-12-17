'use strict';

// Each pad owns its saved text for this visit. Reopening never writes to disk.
class Notepad {
  constructor(policy, saved = '') {
    this.policy = policy;
    this.saved = saved;
    this.reopen();
  }

  edit(text) {
    this.text = text;
    if (this.policy === 'auto') this.save();
  }

  save() {
    if (this.policy !== 'temporary') this.saved = this.text;
  }

  reopen() {
    this.text = this.saved;
  }
}

const meeting = '{{quickstart52}}';
const changed = '{{jsnotepad01}}';

function runCase(policy, before = meeting, after = changed) {
  const pad = new Notepad(policy);
  pad.edit(before);
  if (policy === 'manual') pad.save();
  pad.reopen();
  const initial = pad.text;
  pad.edit(after);
  const edited = pad.text;
  const stored = pad.saved;
  pad.reopen();
  return {initial, edited, stored, reopened: pad.text};
}

function configure(policy) {
  const options = {
    manual: {
      request: '{{jsnotepad02}}',
      rule: '{{jsnotepad03}}',
      expected: meeting,
    },
    auto: {
      request: '{{jsnotepad04}}',
      rule: '{{jsnotepad05}}',
      expected: changed,
    },
    open: {
      request: '{{jsnotepad06}}',
      expected: null,
    },
  };
  const {request, rule, expected} = options[policy];
  const yaml = [
    'project: Notepad',
    'features:',
    '  - name: Save',
    '    rules:',
    '      - '+'{{jsnotepad07}}',
  ];
  if (rule) yaml.push(
    '      - ' + rule,
    '    cases:',
    '      - name: '+'{{jsnotepad08}}',
    '        given: '+'{{jsnotepad09}}'.replace('{note}',meeting),
    '        when: '+'{{jsnotepad10}}'.replace('{note}',changed),
    '        then: '+'{{jsnotepad11}}'.replace('{note}',expected),
  );
  return {request: request + ' ' + '{{jsnotepad12}}', expected, yaml: yaml.join('\n')};
}

function verify(policy) {
  const {expected} = configure(policy);
  const manual = runCase('manual');
  const auto = runCase('auto');
  return [
    ['{{jsnotepad13}}', meeting, manual.initial, auto.initial],
    ['{{jsnotepad14}}', changed, manual.edited, auto.edited],
    ['{{jsnotepad15}}', expected, manual.stored, auto.stored],
    ['{{jsnotepad16}}', expected, manual.reopened, auto.reopened],
  ];
}

if (typeof module !== 'undefined') module.exports = {Notepad, runCase, configure, verify};

if (typeof document !== 'undefined') {
  const find = selector => document.querySelector(selector);

  function setupPad(root, policy) {
    const input = root.querySelector('textarea');
    const status = root.querySelector('output');
    const pad = new Notepad(policy);

    function edit(text) {
      pad.edit(text);
      input.value = pad.text;
      if (policy === 'temporary') {
        status.textContent = text ? '{{jsnotepad17}}' : '{{quickstart47}}';
      } else {
        status.textContent = pad.text === pad.saved ? '{{jsnotepad18}}' : '{{quickstart53}}';
      }
    }
    input.addEventListener('input', () => edit(input.value));
    root.querySelector('[data-reopen]').onclick = () => {
      const previous = pad.text;
      pad.reopen();
      input.value = pad.text;
      if (policy === 'temporary') {
        status.textContent = previous ? '{{jsnotepad19}}' : '{{jsnotepad20}}';
      } else if (previous !== pad.text) {
        status.textContent = pad.text ? '{{jsnotepad21}}' : '{{jsnotepad22}}';
      } else {
        status.textContent = pad.text ? '{{jsnotepad23}}' : '{{jsnotepad24}}';
      }
    };
    if (policy === 'temporary') {
      find('#sample-note').onclick = () => edit(meeting);
      edit('');
    } else {
      root.querySelector('[data-save]').onclick = () => {
        pad.save();
        status.textContent = pad.saved ? '{{jsnotepad25}}' : '{{jsnotepad26}}';
      };
      const reset = () => {
        pad.saved = '';
        edit(meeting);
      };
      root.querySelector('[data-reset]').onclick = reset;
      reset();
    }
  }

  setupPad(find('#first-note'), 'temporary');
  setupPad(find('#saved-note'), 'manual');

  const manualInput = find('#manual-text');
  const autoInput = find('#auto-text');
  const pairStatus = find('#pair-notes output');
  let manual, auto;

  function renderPair(message) {
    if (manualInput.value !== manual.text) manualInput.value = manual.text;
    if (autoInput.value !== auto.text) autoInput.value = auto.text;
    find('#manual-note [data-stored]').textContent = '{{jsnotepad27}}　' + (manual.saved || '{{jsnotepad28}}');
    find('#auto-note [data-stored]').textContent = '{{jsnotepad27}}　' + (auto.saved || '{{jsnotepad28}}');
    pairStatus.textContent = message;
  }

  function resetPair() {
    manual = new Notepad('manual', meeting);
    auto = new Notepad('auto', meeting);
    renderPair('{{quickstart59}}');
  }

  function editPair(text) {
    manual.edit(text);
    auto.edit(text);
    renderPair(manual.saved === auto.saved
      ? '{{jsnotepad29}}'
      : '{{jsnotepad30}}');
  }

  for (const input of [manualInput, autoInput]) {
    input.addEventListener('input', () => editPair(input.value));
  }
  find('#reschedule').onclick = () => editPair(changed);
  find('#manual-note [data-save]').onclick = () => {
    manual.save();
    renderPair('{{jsnotepad31}}');
  };
  find('#reopen-pair').onclick = () => {
    manual.reopen();
    auto.reopen();
    renderPair(manual.text === auto.text
      ? '{{jsnotepad32}}'
      : '{{jsnotepad33}}');
  };
  find('#pair-notes [data-reset]').onclick = resetPair;
  resetPair();

  const choices = document.querySelectorAll('[data-policy]');
  function capture(policy) {
    const {request, expected, yaml} = configure(policy);
    for (const button of choices) {
      button.setAttribute('aria-pressed', String(button.dataset.policy === policy));
    }
    find('#policy-request').textContent = request;
    find('#chosen').textContent = yaml;
    const rows = find('#test-rows');
    rows.replaceChildren();
    for (const [label, target, a, b] of verify(policy)) {
      const row = rows.insertRow();
      const heading = document.createElement('th');
      heading.scope = 'row';
      heading.textContent = label;
      row.append(heading);
      row.insertCell().textContent = target ?? '{{quickstart61}}';
      for (const observed of [a, b]) {
        const cell = row.insertCell();
        if (target !== null) {
          const pass = observed === target;
          const badge = document.createElement('span');
          badge.className = pass ? 'pass' : 'fail';
          badge.textContent = pass ? 'PASS' : 'FAIL';
          cell.append(badge);
        }
        cell.append(observed);
      }
    }
    find('#note-verdict').textContent = expected === null
      ? '{{jsnotepad34}}'
      : '{{jsnotepad35}}'.replace('{note}',expected);
  }

  for (const button of choices) button.onclick = () => capture(button.dataset.policy);
  capture('auto');
}
