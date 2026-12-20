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

const meeting = '금요일 오후 3시 회의';
const changed = '금요일 오후 4시 회의';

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

const designs = {Paper: '연노란 종이에 줄을 긋고 짙은 글씨를 쓴다.', Night: '남색 바탕에 밝은 글씨를 쓰고 줄은 긋지 않는다.'};
const manualRule = '저장 버튼을 눌렀을 때만 내용을 저장합니다.';

function specLines(rule, design) {
  return [
    'kimjang: "0.5"',
    'project: Notepad',
    'stack: [HTML, CSS, JavaScript]',
    ...(design ? ['styles:', '  - ' + designs[design]] : []),
    'features:',
    '  - name: Save',
    '    rules:',
    '      - '+'메모장을 다시 열면 저장한 내용이 보입니다.',
    ...(rule ? ['      - ' + rule] : []),
  ];
}

function configure(policy, design = 'Paper', local = false) {
  const options = {
    manual: {
      request: '메모는 내가 저장 버튼을 눌렀을 때만 저장해 줘. 저장하지 않고 닫았다가 다시 열면 마지막으로 저장한 내용이 보여야 해.',
      rule: manualRule,
      expected: meeting,
    },
    auto: {
      request: '앞으로는 메모를 고칠 때마다 자동으로 저장해 줘. 따로 저장하지 않고 닫았다가 다시 열어도 마지막으로 쓴 내용이 보여야 해.',
      rule: '메모를 수정할 때마다 자동으로 저장합니다.',
      expected: changed,
    },
    open: {
      request: '저장 방식은 더 써 보고 정할게. 메인의 수동 저장은 그대로 둬.',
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
      '          - name: 저장 버튼을 누르지 않고 다시 열기',
      '            input: ' + '‘{note}’가 저장된 상태에서'.replace('{note}',meeting) + ' ' +
                              '‘{note}’로 고치고 저장 버튼을 누르지 않은 채 다시 엽니다.'.replace('{note}',changed),
      '            expected: ' + '‘{note}’가 보입니다.'.replace('{note}',expected),
    );
  }
  if (!local && (design === 'Night' || policy === 'auto')) {
    yaml.push('history:');
    if (design === 'Night') yaml.push('  - 메인 화면을 Night 디자인으로 변경했다.');
    if (policy === 'auto') yaml.push('  - 글을 수정할 때 자동으로 저장하도록 변경했다.');
  }
  return {request: ['메인 메모장은 {design} 디자인으로 해 줘.'.replace('{design}',design), request, '메인의 코드와 명세를 함께 확인하고 비교용 폴더는 건드리지 마.'].join(' '), expected, yaml: yaml.join('\n')};
}

function verify(policy) {
  const {expected} = configure(policy);
  const manual = runCase('manual');
  const auto = runCase('auto');
  return [
    ['저장한 메모 다시 열기', meeting, manual.initial, auto.initial],
    ['시간을 고친 직후 화면', changed, manual.edited, auto.edited],
    ['수정 직후 저장된 내용', expected, manual.stored, auto.stored],
    ['다시 열었을 때 화면', expected, manual.reopened, auto.reopened],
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
      root.querySelector('output').textContent = (count ? '{n}자'.replace('{n}',Array.from(pad.text).length) + ' · ' : '') + '저장된 내용 ' + (pad.saved || '(비어 있음)');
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
      root.querySelector('label').textContent = '메인 · ' + theme;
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
      root.querySelector('output').textContent = '저장된 내용　' + (pad.saved || '(비어 있음)');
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
    find('#manual-note [data-stored]').textContent = '저장된 내용　' + (manual.saved || '(비어 있음)');
    find('#auto-note [data-stored]').textContent = '저장된 내용　' + (auto.saved || '(비어 있음)');
    pairStatus.textContent = message;
  }

  function resetPair() {
    manual = new Notepad('manual', meeting);
    auto = new Notepad('auto', meeting);
    renderPair('두 버전에 같은 일정이 저장돼 있습니다.');
  }

  function editPair(text) {
    manual.edit(text);
    auto.edit(text);
    renderPair(manual.saved === auto.saved
      ? '두 버전에 저장된 내용이 같습니다.'
      : '화면의 글은 같지만 마지막으로 저장된 내용이 다릅니다. 두 메모장을 다시 열어 보세요.');
  }

  for (const input of [manualInput, autoInput]) {
    input.addEventListener('input', () => editPair(input.value));
  }
  find('#reschedule').onclick = () => editPair(changed);
  find('#manual-note [data-save]').onclick = () => {
    manual.save();
    renderPair('A에 보이는 내용을 저장했습니다.');
  };
  find('#reopen-pair').onclick = () => {
    manual.reopen();
    auto.reopen();
    renderPair(manual.text === auto.text
      ? '두 메모장에 같은 내용이 보입니다. A에서 저장하지 않고 다시 열면 어떻게 될까요?'
      : 'A에는 마지막으로 저장 버튼을 눌렀을 때의 내용이, B에는 마지막으로 입력한 내용이 남았습니다.');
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
    find('#compare-request').textContent = '{design} 디자인으로 자동 저장 버전을 하나 더 만들어 줘. 글을 고칠 때마다 저장하고 기존 메모장들은 그대로 둬.'.replace('{design}', design);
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
      row.insertCell().textContent = target ?? '결정 보류';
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
      ? '저장 방식은 보류했습니다. 메인에는 지금 쓰는 수동 저장이 남습니다.'
      : '선택한 규칙대로라면 ‘{note}’가 보여야 합니다. 이 검사는 메인에 적용할 조건을 비교한 결과입니다. 대안의 코드는 고치지 않습니다.'.replace('{note}',expected);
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
