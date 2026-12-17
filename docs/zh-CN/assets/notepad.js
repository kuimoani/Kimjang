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

const meeting = '周五下午 3 点开会';
const changed = '周五下午 4 点开会';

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
      request: '只有我点击保存按钮才保存。没点保存就关闭再打开时，显示上次保存的内容。',
      rule: '仅在用户点击“保存”时保存。',
      expected: meeting,
    },
    auto: {
      request: '以后每次修改都自动保存。即使没点保存就关掉，重新打开也要看到最后输入的内容。',
      rule: '每次修改后自动保存。',
      expected: changed,
    },
    open: {
      request: '先只保留重新打开时能看到已保存内容这条要求。什么时候保存，我再试试再定。',
      expected: null,
    },
  };
  const {request, rule, expected} = options[policy];
  const yaml = [
    'project: Notepad',
    'features:',
    '  - name: Save',
    '    rules:',
    '      - '+'重新打开记事本后，就可以看到保存下来的笔记了。',
  ];
  if (rule) yaml.push(
    '      - ' + rule,
    '    cases:',
    '      - name: '+'修改会议时间后重新打开',
    '        given: '+'已保存“{note}”。'.replace('{note}',meeting),
    '        when: '+'改为“{note}”，不点击保存就重新打开。'.replace('{note}',changed),
    '        then: '+'显示“{note}”。'.replace('{note}',expected),
  );
  return {request: request + ' ' + '只改 project.yml，保留 A 和 B 的代码。', expected, yaml: yaml.join('\n')};
}

function verify(policy) {
  const {expected} = configure(policy);
  const manual = runCase('manual');
  const auto = runCase('auto');
  return [
    ['重新打开已保存的笔记', meeting, manual.initial, auto.initial],
    ['修改时间后的画面', changed, manual.edited, auto.edited],
    ['修改后立即查看已保存的内容', expected, manual.stored, auto.stored],
    ['重新打开时的画面', expected, manual.reopened, auto.reopened],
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
        status.textContent = text ? '您的更改尚未被保存。' : '还没有输入内容。';
      } else {
        status.textContent = pad.text === pad.saved ? '与保存的笔记相匹配。' : '有未保存的修改。';
      }
    }
    input.addEventListener('input', () => edit(input.value));
    root.querySelector('[data-reopen]').onclick = () => {
      const previous = pad.text;
      pad.reopen();
      input.value = pad.text;
      if (policy === 'temporary') {
        status.textContent = previous ? '这个版本还不能保存，所以笔记消失了。' : '请先输入会议时间。';
      } else if (previous !== pad.text) {
        status.textContent = pad.text ? '打开了最后保存的笔记。' : '还没有保存的内容。重置后请先保存。';
      } else {
        status.textContent = pad.text ? '您保存的笔记仍然保存在这里。' : '已打开空白记事本。';
      }
    };
    if (policy === 'temporary') {
      find('#sample-note').onclick = () => edit(meeting);
      edit('');
    } else {
      root.querySelector('[data-save]').onclick = () => {
        pad.save();
        status.textContent = pad.saved ? '笔记已保存。' : '已保存空白便签。';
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
    find('#manual-note [data-stored]').textContent = '已保存　' + (manual.saved || '（空）');
    find('#auto-note [data-stored]').textContent = '已保存　' + (auto.saved || '（空）');
    pairStatus.textContent = message;
  }

  function resetPair() {
    manual = new Notepad('manual', meeting);
    auto = new Notepad('auto', meeting);
    renderPair('两个版本都保存了相同的会议记录。');
  }

  function editPair(text) {
    manual.edit(text);
    auto.edit(text);
    renderPair(manual.saved === auto.saved
      ? '兩個版本都保存了相同的文本。'
      : 'The text looks the same, but the saved notes are different. Open both of them again.');
  }

  for (const input of [manualInput, autoInput]) {
    input.addEventListener('input', () => editPair(input.value));
  }
  find('#reschedule').onclick = () => editPair(changed);
  find('#manual-note [data-save]').onclick = () => {
    manual.save();
    renderPair('已保存 A 中显示的内容。');
  };
  find('#reopen-pair').onclick = () => {
    manual.reopen();
    auto.reopen();
    renderPair(manual.text === auto.text
      ? '两者显示的是相同的文本。如果你在 A 状态下重新打开页面而不保存更改，会发生什么情况呢？'
      : 'A 保留了最后一次手动保存的内容，B 保留了最后一次修改的内容。');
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
      row.insertCell().textContent = target ?? '暂不决定';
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
      ? '还没确定何时保存。最后两项只显示实际结果。'
      : '按照选定的规则，重新打开时应显示“{note}”。请对比 A 和 B 的最后一行。'.replace('{note}',expected);
  }

  for (const button of choices) button.onclick = () => capture(button.dataset.policy);
  capture('auto');
}
