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

const meeting = 'Встреча в пятницу в 15:00';
const changed = 'Встреча в пятницу в 16:00';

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
      request: 'Сохраняй заметку только по кнопке «Сохранить». Если я снова открою блокнот без сохранения, покажи последнюю сохранённую версию.',
      rule: 'Сохранять только при нажатии кнопки «Сохранить».',
      expected: meeting,
    },
    auto: {
      request: 'Автоматически сохраняй каждую правку. Даже если я закрою блокнот, не нажав «Сохранить», при открытии покажи последнюю правку.',
      rule: 'Автоматически сохранять каждую правку.',
      expected: changed,
    },
    open: {
      request: 'Оставь только требование открывать сохранённую заметку. Когда сохранять, решу позже.',
      expected: null,
    },
  };
  const {request, rule, expected} = options[policy];
  const yaml = [
    'project: Notepad',
    'features:',
    '  - name: Save',
    '    rules:',
    '      - '+'Если снова открыть блокнот, будет отображаться сохраненная запись.',
  ];
  if (rule) yaml.push(
    '      - ' + rule,
    '    cases:',
    '      - name: '+'Снова открыть блокнот после изменения времени встречи',
    '        given: '+'Сохранено «{note}».'.replace('{note}',meeting),
    '        when: '+'Изменить на «{note}» и открыть без сохранения.'.replace('{note}',changed),
    '        then: '+'Показано «{note}».'.replace('{note}',expected),
  );
  return {request: request + ' ' + 'Обновляйте только файл project.yml. Код для элементов A и B оставьте без изменений.', expected, yaml: yaml.join('\n')};
}

function verify(policy) {
  const {expected} = configure(policy);
  const manual = runCase('manual');
  const auto = runCase('auto');
  return [
    ['Снова открыть сохранённую заметку', meeting, manual.initial, auto.initial],
    ['Экран после редактирования:', changed, manual.edited, auto.edited],
    ['Зарегистрировано после редактирования.', expected, manual.stored, auto.stored],
    ['Экран после повторного открытия', expected, manual.reopened, auto.reopened],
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
        status.textContent = text ? 'Ваши изменения еще не сохранены.' : 'Пока ничего не введено.';
      } else {
        status.textContent = pad.text === pad.saved ? 'Соответствует сохраненной записи.' : 'Изменения не сохранены.';
      }
    }
    input.addEventListener('input', () => edit(input.value));
    root.querySelector('[data-reopen]').onclick = () => {
      const previous = pad.text;
      pad.reopen();
      input.value = pad.text;
      if (policy === 'temporary') {
        status.textContent = previous ? 'Заметка исчезла, потому что в этой версии ещё нет сохранения.' : 'Сначала укажите время встречи.';
      } else if (previous !== pad.text) {
        status.textContent = pad.text ? 'Открыл последнюю сохраненную заметку.' : 'Нет сохраненных заметок. Сначала сбросьте данные и затем сохраните их.';
      } else {
        status.textContent = pad.text ? 'Ваша сохраненная заметка все еще находится здесь.' : 'Открыл пустой блокнот.';
      }
    };
    if (policy === 'temporary') {
      find('#sample-note').onclick = () => edit(meeting);
      edit('');
    } else {
      root.querySelector('[data-save]').onclick = () => {
        pad.save();
        status.textContent = pad.saved ? 'Заметка сохранена.' : 'Бланк записи сохранен.';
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
    find('#manual-note [data-stored]').textContent = 'Сохранено　' + (manual.saved || '(пусто)');
    find('#auto-note [data-stored]').textContent = 'Сохранено　' + (auto.saved || '(пусто)');
    pairStatus.textContent = message;
  }

  function resetPair() {
    manual = new Notepad('manual', meeting);
    auto = new Notepad('auto', meeting);
    renderPair('Обе версии сохранили одну и ту же встречу.');
  }

  function editPair(text) {
    manual.edit(text);
    auto.edit(text);
    renderPair(manual.saved === auto.saved
      ? 'Обе версии сохранили одинаковый текст.'
      : 'Текст выглядит так же, но сохраненные заметки отличаются друг от друга. Откройте оба файла снова.');
  }

  for (const input of [manualInput, autoInput]) {
    input.addEventListener('input', () => editPair(input.value));
  }
  find('#reschedule').onclick = () => editPair(changed);
  find('#manual-note [data-save]').onclick = () => {
    manual.save();
    renderPair('Текст из A сохранён.');
  };
  find('#reopen-pair').onclick = () => {
    manual.reopen();
    auto.reopen();
    renderPair(manual.text === auto.text
      ? 'Оба варианта отображают одинаковый текст. Что будет, если вы снова откроете страницу, не сохранив изменения?'
      : 'В A остался текст, сохранённый вручную, а в B — последняя правка.');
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
      row.insertCell().textContent = target ?? 'Решить позже';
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
      ? 'Способ сохранения не выбран. Последние две строки показывают только результаты наблюдений.'
      : 'По выбранному правилу при открытии должно появиться «{note}». Сравните последние строки A и B.'.replace('{note}',expected);
  }

  for (const button of choices) button.onclick = () => capture(button.dataset.policy);
  capture('auto');
}
