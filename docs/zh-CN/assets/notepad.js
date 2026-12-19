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

const designs = {Paper: '在淡黄色纸面上画横线，使用深色文字。', Night: '使用深蓝色背景和浅色文字，不画横线。'};

function configure(policy, design = 'Paper', local = false) {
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
    ...(local ? ['stack: [HTML, CSS, JavaScript]'] : []),
    'styles:',
    '  - ' + designs[design],
    'features:',
    '  - name: Save',
    '    rules:',
    '      - '+'重新打开记事本后，就可以看到保存下来的笔记了。',
  ];
  if (rule) yaml.push('      - ' + rule);
  if (rule && !local) yaml.push(
    '    cases:',
    '      - name: '+'修改会议时间后重新打开',
    '        given: '+'已保存“{note}”。'.replace('{note}',meeting),
    '        when: '+'改为“{note}”，不点击保存就重新打开。'.replace('{note}',changed),
    '        then: '+'显示“{note}”。'.replace('{note}',expected),
  );
  return {request: ['以后就用 {design} 的设计。'.replace('{design}',design), request, '两个应用都别动，只改共用规格。'].join(' '), expected, yaml: yaml.join('\n')};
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

  const previews = [...document.querySelectorAll('#designs .pad-demo')].map(root => {
    const input = root.querySelector('textarea');
    const pad = new Notepad('manual', meeting);
    function render() {
      if (input.value !== pad.text) input.value = pad.text;
      root.querySelector('output').textContent = '已保存　' + (pad.saved || '（空）');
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
      ? '两个版本保存的内容相同。'
      : '两边显示的文字相同，但上次保存的内容不同。试着重新打开两个记事本。');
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
  let design = 'Paper';
  let selectedPolicy = 'auto';

  function selectDesign(name) {
    design = name;
    for (const button of document.querySelectorAll('[data-design]')) {
      button.setAttribute('aria-pressed', String(button.dataset.design === name));
    }
    find('#pair-notes').dataset.theme = design;
    find('#compare-request').textContent = '用 {design} 的设计再做一个能自动保存的记事本。每次修改笔记都要自动保存。原来手动保存的记事本别动。'.replace('{design}', design);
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
      ? '在确定保存方式之前，我们只比较两个版本的结果。'
      : '按照你当前选择的规则，重新打开时应该显示“{note}”。'.replace('{note}',expected);
  }

  for (const button of choices) button.onclick = () => capture(button.dataset.policy);
  for (const button of document.querySelectorAll('[data-design]')) {
    button.onclick = () => selectDesign(button.dataset.design);
  }
  selectDesign(design);
}
