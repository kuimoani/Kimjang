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

function configure(policy) {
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
    'features:',
    '  - name: Save',
    '    rules:',
    '      - '+'메모장을 다시 열면 저장한 내용이 보입니다.',
  ];
  if (rule) yaml.push(
    '      - ' + rule,
    '    cases:',
    '      - name: '+'회의 시간 변경 후 다시 열기',
    '        given: '+'‘{note}’가 저장돼 있습니다.'.replace('{note}',meeting),
    '        when: '+'‘{note}’로 고치고 저장 버튼을 누르지 않은 채 다시 엽니다.'.replace('{note}',changed),
    '        then: '+'‘{note}’가 보입니다.'.replace('{note}',expected),
  );
  return {request: request + ' ' + 'A와 B의 코드는 그대로 두고 project.yml만 수정해 줘.', expected, yaml: yaml.join('\n')};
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

  function setupPad(root, policy) {
    const input = root.querySelector('textarea');
    const status = root.querySelector('output');
    const pad = new Notepad(policy);

    function edit(text) {
      pad.edit(text);
      input.value = pad.text;
      if (policy === 'temporary') {
        status.textContent = text ? '입력한 내용은 아직 저장되지 않았습니다.' : '아직 적은 내용이 없습니다.';
      } else {
        status.textContent = pad.text === pad.saved ? '저장된 내용과 같습니다.' : '아직 저장하지 않았습니다.';
      }
    }
    input.addEventListener('input', () => edit(input.value));
    root.querySelector('[data-reopen]').onclick = () => {
      const previous = pad.text;
      pad.reopen();
      input.value = pad.text;
      if (policy === 'temporary') {
        status.textContent = previous ? '저장 기능이 없어 메모가 사라졌습니다.' : '먼저 회의 시간을 입력해 보세요.';
      } else if (previous !== pad.text) {
        status.textContent = pad.text ? '마지막으로 저장한 메모를 열었습니다.' : '저장한 메모가 없습니다. 초기화한 뒤 저장해 보세요.';
      } else {
        status.textContent = pad.text ? '저장한 메모가 그대로 남아 있습니다.' : '빈 메모장을 열었습니다.';
      }
    };
    if (policy === 'temporary') {
      find('#sample-note').onclick = () => edit(meeting);
      edit('');
    } else {
      root.querySelector('[data-save]').onclick = () => {
        pad.save();
        status.textContent = pad.saved ? '메모를 저장했습니다.' : '빈 메모를 저장했습니다.';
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
      ? '저장 시점을 아직 정하지 않았습니다. 마지막 두 항목은 관찰한 결과만 보여 줍니다.'
      : '선택한 규칙에 따르면 다시 열었을 때 ‘{note}’가 보여야 합니다. 두 버전의 마지막 행을 비교해 보세요.'.replace('{note}',expected);
  }

  for (const button of choices) button.onclick = () => capture(button.dataset.policy);
  capture('auto');
}
