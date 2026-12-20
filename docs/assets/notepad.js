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

const meeting = 'Friday meeting at 3 PM';
const changed = 'Friday meeting at 4 PM';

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

const designs = {Paper: 'Use dark text on pale yellow lined paper.', Night: 'Use light text on plain navy paper.'};
const manualRule = 'Save only when the user clicks Save.';

function specLines(rule, design) {
  return [
    'kimjang: "0.5"',
    'project: Notepad',
    'stack: [HTML, CSS, JavaScript]',
    ...(design ? ['styles:', '  - ' + designs[design]] : []),
    'features:',
    '  - name: Save',
    '    rules:',
    '      - '+'Reopening the notepad shows the saved note.',
    ...(rule ? ['      - ' + rule] : []),
  ];
}

function configure(policy, design = 'Paper', local = false) {
  const options = {
    manual: {
      request: 'Only save when I click Save. If I reopen without saving, show my last saved note.',
      rule: manualRule,
      expected: meeting,
    },
    auto: {
      request: 'Save every edit automatically. If I close and reopen without pressing Save, show my latest edit.',
      rule: 'Save automatically after each edit.',
      expected: changed,
    },
    open: {
      request: 'I’ll try both a bit longer. Keep manual save in the main app.',
      expected: null,
    },
  };
  const {request, rule, expected} = options[policy];
  const yaml = specLines(rule || manualRule, design);
  if (rule && !local) {
    // Expand only the rule that owns the regression test.
    yaml[yaml.length - 1] = '      - name: ' + rule;
    yaml.push(
      '        tests:',
      '          - name: Reopen without pressing Save',
      '            input: ' + 'The saved note reads “{note}”.'.replace('{note}',meeting) + ' ' +
                              'Change the text to “{note}” and reopen without pressing Save.'.replace('{note}',changed),
      '            expected: ' + 'The notepad shows “{note}”.'.replace('{note}',expected),
    );
  }
  if (!local && (design === 'Night' || policy === 'auto')) {
    yaml.push('history:');
    if (design === 'Night') yaml.push('  - Switched the main notepad to Night.');
    if (policy === 'auto') yaml.push('  - Enabled autosave after each edit.');
  }
  return {request: ['Use the {design} design for the main notepad.'.replace('{design}',design), request, 'Check the main code and specification together. Leave the comparison folders untouched.'].join(' '), expected, yaml: yaml.join('\n')};
}

function verify(policy) {
  const {expected} = configure(policy);
  const manual = runCase('manual');
  const auto = runCase('auto');
  return [
    ['Reopen saved note', meeting, manual.initial, auto.initial],
    ['Screen after edit', changed, manual.edited, auto.edited],
    ['Stored after edit', expected, manual.stored, auto.stored],
    ['Screen after reopening', expected, manual.reopened, auto.reopened],
  ];
}

if (typeof module !== 'undefined') module.exports = {Notepad, runCase, configure, verify};

if (typeof document !== 'undefined') {
  const find = selector => document.querySelector(selector);

  // Preserve the first generation when the reader changes later choices.
  find('#initial-spec').textContent = specLines(manualRule,'Paper').join('\n');
  for (const [name, style] of Object.entries(designs)) {
    const spec = find('#' + name + '-spec');
    for (const line of specLines(manualRule, name)) {
      if (spec.hasChildNodes()) spec.append('\n');
      if (line === '  - ' + style) {
        const highlight = document.createElement('mark');
        highlight.textContent = style;
        spec.append('  - ', highlight);
      } else spec.append(line);
    }
  }

  function interactivePad(root, initial, count) {
    const input = root.querySelector('textarea');
    const save = root.querySelector('[data-save]');
    const pad = new Notepad('manual', initial);
    function render() {
      if (input.value !== pad.text) input.value = pad.text;
      root.querySelector('output').textContent = (count ? 'Characters: {n}'.replace('{n}',Array.from(pad.text).length) + ' · ' : '') + 'Saved ' + (pad.saved || '(empty)');
    }
    input.oninput = () => { pad.edit(input.value); render(); };
    save.onclick = () => { pad.save(); render(); };
    root.querySelector('[data-open]').onclick = () => { pad.reopen(); render(); };
    render();
    return (theme, mode) => {
      root.dataset.theme = theme;
      pad.policy = mode === 'auto' ? 'auto' : 'manual';
      if (mode === 'auto') pad.save();
      save.hidden = mode === 'auto';
      root.querySelector('[data-auto]').hidden = mode !== 'auto';
      root.querySelector('label').textContent = 'Main · ' + theme;
      render();
    };
  }
  interactivePad(find('#main-first'), meeting, false);
  const finish = interactivePad(find('#main-result'), changed, true);

  const previews = [...document.querySelectorAll('#designs .pad-demo')].map(root => {
    const input = root.querySelector('textarea');
    const pad = new Notepad('manual', meeting);
    function render() {
      if (input.value !== pad.text) input.value = pad.text;
      root.querySelector('output').textContent = 'Saved　' + (pad.saved || '(empty)');
    }
    root.querySelector('[data-save]').onclick = () => { pad.save(); render(); };
    input.addEventListener('input', () => {
      for (const preview of previews) { preview.pad.edit(input.value); preview.render(); }
    });
    render();
    return {pad, render};
  });

  const manualInput = find('#manual-text');
  const autoInput = find('#auto-text');
  const pairStatus = find('#pair-notes output');
  let manual, auto;

  function renderPair(message) {
    if (manualInput.value !== manual.text) manualInput.value = manual.text;
    if (autoInput.value !== auto.text) autoInput.value = auto.text;
    find('#manual-note [data-stored]').textContent = 'Saved　' + (manual.saved || '(empty)');
    find('#auto-note [data-stored]').textContent = 'Saved　' + (auto.saved || '(empty)');
    pairStatus.textContent = message;
  }

  function resetPair() {
    manual = new Notepad('manual', meeting);
    auto = new Notepad('auto', meeting);
    renderPair('Both versions have saved the same meeting.');
  }

  function editPair(text) {
    manual.edit(text);
    auto.edit(text);
    renderPair(manual.saved === auto.saved
      ? 'Both versions saved the same text.'
      : 'The text looks the same, but the saved notes differ. Reopen both.');
  }

  for (const input of [manualInput, autoInput]) {
    input.addEventListener('input', () => editPair(input.value));
  }
  find('#reschedule').onclick = () => editPair(changed);
  find('#manual-note [data-save]').onclick = () => {
    manual.save();
    renderPair('Saved the text shown in A.');
  };
  find('#reopen-pair').onclick = () => {
    manual.reopen();
    auto.reopen();
    renderPair(manual.text === auto.text
      ? 'Both show the same text. What happens if you reopen without saving in A?'
      : 'A kept the last explicit save. B kept the last edit.');
  };
  find('#pair-notes [data-reset]').onclick = resetPair;
  resetPair();

  const choices = document.querySelectorAll('[data-policy]');
  let design = 'Paper';
  let selectedPolicy = 'auto';

  function selectTrial(design) {
    for (const button of document.querySelectorAll('#design [data-design]')) {
      button.setAttribute('aria-pressed', String(button.dataset.design === design));
    }
    find('#pair-notes').dataset.theme = design;
    find('#compare-request').textContent = 'Make another version with the {design} design. Save after every edit and leave the existing notepads alone.'.replace('{design}', design);
    find('#manual-path').textContent = find('#' + design + '-path').textContent;
    for (const mode of ['manual', 'auto']) {
      find('#' + mode + '-spec').textContent = configure(mode, design, true).yaml;
    }
  }

  function capture(policy) {
    selectedPolicy = policy;
    for (const button of document.querySelectorAll('#capture [data-design]')) {
      button.setAttribute('aria-pressed', String(button.dataset.design === design));
    }
    finish(design, policy);
    const {request, expected, yaml} = configure(policy, design);
    for (const button of choices) {
      button.setAttribute('aria-pressed', String(button.dataset.policy === policy));
    }
    find('#policy-request').textContent = request;
    find('#chosen').textContent = yaml;
    const rows = find('#test-rows');
    rows.replaceChildren();
    for (const [label, target, a, b] of verify(policy).slice(-1)) {
      const row = rows.insertRow();
      const heading = document.createElement('th');
      heading.scope = 'row';
      heading.textContent = label;
      row.append(heading);
      row.insertCell().textContent = target ?? 'Decide later';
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
      ? 'Decision deferred. The main app keeps manual save.'
      : 'Under your rule you should see “{note}”. This check compares the alternatives against the proposed rule for the main app. Their code stays unchanged.'.replace('{note}',expected);
  }

  for (const button of choices) button.onclick = () => capture(button.dataset.policy);
  for (const button of document.querySelectorAll('#design [data-design]')) {
    button.onclick = () => selectTrial(button.dataset.design);
  }
  for (const button of document.querySelectorAll('#capture [data-design]')) {
    button.onclick = () => {
      design = button.dataset.design;
      capture(selectedPolicy);
    };
  }
  selectTrial('Paper');
  capture(selectedPolicy);
}
