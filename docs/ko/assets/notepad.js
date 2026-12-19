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

function configure(policy, design = 'Paper', local = false) {
  const options = {
    manual: {
      request: '메모는 내가 저장 버튼을 눌렀을 때만 저장해 줘. 저장하지 않고 닫았다가 다시 열면 마지막으로 저장한 내용이 보여야 해.',
      rule: '저장 버튼을 눌렀을 때만 내용을 저장합니다.',
      expected: meeting,
    },
    auto: {
      request: '앞으로는 메모를 고칠 때마다 자동으로 저장해 줘. 따로 저장하지 않고 닫았다가 다시 열어도 마지막으로 쓴 내용이 보여야 해.',
      rule: '메모를 수정할 때마다 자동으로 저장합니다.',
      expected: changed,
    },
    open: {
      request: '일단 저장한 메모를 다시 열 수 있어야 한다는 조건만 남겨 줘. 언제 저장할지는 좀 더 써 보고 정할게.',
      expected: null,
    },
  };
  const {request, rule, expected} = options[policy];
  const yaml = [
    'project: Notepad',
    ...(local ? ['stack: [HTML, CSS, JavaScript]'] : []),
    'styles:',
    '  - ' + designs[design],
    'features:',
    '  - name: Save',
    '    rules:',
    '      - '+'메모장을 다시 열면 저장한 내용이 보입니다.',
  ];
  if (rule) yaml.push('      - ' + rule);
  if (rule && !local) yaml.push(
    '    cases:',
    '      - name: '+'회의 시간 변경 후 다시 열기',
    '        given: '+'‘{note}’가 저장돼 있습니다.'.replace('{note}',meeting),
    '        when: '+'‘{note}’로 고치고 저장 버튼을 누르지 않은 채 다시 엽니다.'.replace('{note}',changed),
    '        then: '+'‘{note}’가 보입니다.'.replace('{note}',expected),
  );
  return {request: ['앞으로는 {design} 디자인을 써 줘.'.replace('{design}',design), request, '두 앱은 그대로 두고 공통 명세만 수정해 줘.'].join(' '), expected, yaml: yaml.join('\n')};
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

  function selectDesign(name) {
    design = name;
    for (const button of document.querySelectorAll('[data-design]')) {
      button.setAttribute('aria-pressed', String(button.dataset.design === name));
    }
    find('#pair-notes').dataset.theme = design;
    find('#compare-request').textContent = '{design} 디자인으로 자동 저장 메모장도 만들어 줘. 글을 고칠 때마다 저장되게 해 줘. 기존 수동 저장 메모장은 그대로 둬.'.replace('{design}', design);
    find('#manual-path').textContent = design === 'Paper'
      ? 'outputs/001-paper/project.yml' : 'outputs/002-night/project.yml';
    for (const mode of ['manual', 'auto']) {
      find('#' + mode + '-spec').textContent = configure(mode, design, true).yaml;
    }
    capture(selectedPolicy);
  }

  function capture(policy) {
    selectedPolicy = policy;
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
      ? '저장 방식을 정할 때까지는 두 결과만 비교합니다.'
      : '지금 선택한 규칙대로라면 다시 열었을 때 ‘{note}’가 보여야 합니다.'.replace('{note}',expected);
  }

  for (const button of choices) button.onclick = () => capture(button.dataset.policy);
  for (const button of document.querySelectorAll('[data-design]')) {
    button.onclick = () => selectDesign(button.dataset.design);
  }
  selectDesign(design);
}
