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

const meeting = '金曜の会議は15時';
const changed = '金曜の会議は16時';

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

const designs = {Paper: '薄い黄色の紙に罫線を引き、濃い色で文字を表示する。', Night: '紺色の背景に明るい色で文字を表示し、罫線は引かない。'};
const manualRule = 'ユーザーが「保存」を押したときだけ保存する。';

function specLines(rule, design) {
  return [
    'kimjang: "0.5"',
    'project: Notepad',
    'stack: [HTML, CSS, JavaScript]',
    ...(design ? ['styles:', '  - ' + designs[design]] : []),
    'features:',
    '  - name: Save',
    '    rules:',
    '      - '+'ノートパッドを再開すると、保存されたメモが表示されます。',
    ...(rule ? ['      - ' + rule] : []),
  ];
}

function configure(policy, design = 'Paper', local = false) {
  const options = {
    manual: {
      request: '保存ボタンを押したときだけ保存して。保存せずに閉じて開き直したら、最後に保存した内容を表示して。',
      rule: manualRule,
      expected: meeting,
    },
    auto: {
      request: 'これからは編集するたびに自動保存して。保存ボタンを押さずに閉じても、開き直したら最後に書いた内容が見えるようにして。',
      rule: '編集のたびに自動保存する。',
      expected: changed,
    },
    open: {
      request: '保存方法はもう少し使ってから決めるよ。メイン版の手動保存はそのままにして。',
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
      '          - name: 保存を押さずに開き直す',
      '            input: ' + '「{note}」を保存済み。'.replace('{note}',meeting) + ' ' +
                              '「{note}」に変更し、保存せず開き直す。'.replace('{note}',changed),
      '            expected: ' + '「{note}」が表示される。'.replace('{note}',expected),
    );
  }
  if (!local && (design === 'Night' || policy === 'auto')) {
    yaml.push('history:');
    if (design === 'Night') yaml.push('  - メイン画面を Night のデザインに変更した。');
    if (policy === 'auto') yaml.push('  - 編集時に自動保存するように変更した。');
  }
  return {request: ['メインのメモ帳は {design} のデザインにして。'.replace('{design}',design), request, 'メイン版のコードと仕様を両方確認して。比較用のフォルダーには触らないで。'].join(' '), expected, yaml: yaml.join('\n')};
}

function verify(policy) {
  const {expected} = configure(policy);
  const manual = runCase('manual');
  const auto = runCase('auto');
  return [
    ['保存したメモを開き直す', meeting, manual.initial, auto.initial],
    ['時刻を変更した直後の画面', changed, manual.edited, auto.edited],
    ['変更直後の保存内容', expected, manual.stored, auto.stored],
    ['開き直したときの画面', expected, manual.reopened, auto.reopened],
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
      root.querySelector('output').textContent = (count ? '{n}文字'.replace('{n}',Array.from(pad.text).length) + ' · ' : '') + '保存済み ' + (pad.saved || '（空）');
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
      root.querySelector('label').textContent = 'メイン版 · ' + theme;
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
      root.querySelector('output').textContent = '保存済み　' + (pad.saved || '（空）');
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
    find('#manual-note [data-stored]').textContent = '保存済み　' + (manual.saved || '（空）');
    find('#auto-note [data-stored]').textContent = '保存済み　' + (auto.saved || '（空）');
    pairStatus.textContent = message;
  }

  function resetPair() {
    manual = new Notepad('manual', meeting);
    auto = new Notepad('auto', meeting);
    renderPair('どちらのバージョンも、同じ会議を保存しています。');
  }

  function editPair(text) {
    manual.edit(text);
    auto.edit(text);
    renderPair(manual.saved === auto.saved
      ? 'どちらのバージョンも、同じテキストを保存しました。'
      : 'テキストは同じように見えますが、保存されたノートは異なります。どちらも再開してください。');
  }

  for (const input of [manualInput, autoInput]) {
    input.addEventListener('input', () => editPair(input.value));
  }
  find('#reschedule').onclick = () => editPair(changed);
  find('#manual-note [data-save]').onclick = () => {
    manual.save();
    renderPair('A に表示された内容を保存しました。');
  };
  find('#reopen-pair').onclick = () => {
    manual.reopen();
    auto.reopen();
    renderPair(manual.text === auto.text
      ? 'どちらも同じテキストが表示されています。Aで保存せずに再度開くと、どうなるでしょうか？'
      : 'A は最後に手動で保存した内容、B は最後に編集した内容を保持しました。');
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
    find('#compare-request').textContent = '{design} のデザインで、自動保存するバージョンをもう1つ作って。編集するたびに保存してね。既存のメモ帳はそのまま残して。'.replace('{design}', design);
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
      row.insertCell().textContent = target ?? '保留';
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
      ? '保存方法の決定は保留です。メイン版ではこれまでどおり手動で保存します。'
      : '選んだルールでは「{note}」が表示されるはずです。ここではメイン版に適用する条件で比較しただけで、別案のコードは変えていません。'.replace('{note}',expected);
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
