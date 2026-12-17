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

const meeting = 'Besprechung am Freitag um 15 Uhr';
const changed = 'Besprechung am Freitag um 16 Uhr';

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
      request: 'Speichere nur, wenn ich auf „Speichern“ klicke. Öffne ich den Notizblock ohne zu speichern erneut, zeig mir die zuletzt gespeicherte Notiz.',
      rule: 'Nur beim Klick auf „Speichern“ speichern.',
      expected: meeting,
    },
    auto: {
      request: 'Speichere jede Änderung automatisch. Auch wenn ich den Notizblock ohne Klick auf „Speichern“ schließe, zeig beim Öffnen den letzten Stand.',
      rule: 'Nach jeder Änderung automatisch speichern.',
      expected: changed,
    },
    open: {
      request: 'Halte nur fest, dass ich gespeicherte Notizen wieder öffnen kann. Wann gespeichert wird, entscheide ich später.',
      expected: null,
    },
  };
  const {request, rule, expected} = options[policy];
  const yaml = [
    'project: Notepad',
    'features:',
    '  - name: Save',
    '    rules:',
    '      - '+'Wenn man das Notizbuch erneut öffnet, wird die gespeicherte Notiz angezeigt.',
  ];
  if (rule) yaml.push(
    '      - ' + rule,
    '    cases:',
    '      - name: '+'Notizblock nach Änderung der Uhrzeit erneut öffnen',
    '        given: '+'„{note}“ ist gespeichert.'.replace('{note}',meeting),
    '        when: '+'In „{note}“ ändern und ohne Speichern öffnen.'.replace('{note}',changed),
    '        then: '+'„{note}“ wird angezeigt.'.replace('{note}',expected),
  );
  return {request: request + ' ' + 'Bitte aktualisieren Sie nur das Dokument project.yml. Den Code für A und B lassen Sie unverändert.', expected, yaml: yaml.join('\n')};
}

function verify(policy) {
  const {expected} = configure(policy);
  const manual = runCase('manual');
  const auto = runCase('auto');
  return [
    ['Gespeicherte Notiz erneut öffnen', meeting, manual.initial, auto.initial],
    ['Bild nach der Bearbeitung', changed, manual.edited, auto.edited],
    ['Nach der Bearbeitung gespeichert', expected, manual.stored, auto.stored],
    ['Bild nach erneuter Öffnung', expected, manual.reopened, auto.reopened],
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
        status.textContent = text ? 'Ihre Änderungen wurden noch nicht gespeichert.' : 'Noch keine Eingabe.';
      } else {
        status.textContent = pad.text === pad.saved ? 'Passt die gespeicherte Notiz ab.' : 'Ungespeicherte Änderungen';
      }
    }
    input.addEventListener('input', () => edit(input.value));
    root.querySelector('[data-reopen]').onclick = () => {
      const previous = pad.text;
      pad.reopen();
      input.value = pad.text;
      if (policy === 'temporary') {
        status.textContent = previous ? 'Die Notiz ist weg, weil diese Version noch nicht speichern kann.' : 'Geben Sie zuerst eine Besprechungszeit ein.';
      } else if (previous !== pad.text) {
        status.textContent = pad.text ? 'Ich habe die letzte gespeicherte Notiz geöffnet.' : 'Keine gespeicherten Notizen. Wiederherstellen und Speichern zuerst.';
      } else {
        status.textContent = pad.text ? 'Ihre gespeicherte Notiz befindet sich immer noch hier.' : 'Ich habe ein leeres Notizbuch geöffnet.';
      }
    };
    if (policy === 'temporary') {
      find('#sample-note').onclick = () => edit(meeting);
      edit('');
    } else {
      root.querySelector('[data-save]').onclick = () => {
        pad.save();
        status.textContent = pad.saved ? 'Notiz gespeichert.' : 'Leere Notizien wurden gespeichert.';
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
    find('#manual-note [data-stored]').textContent = 'Gespeichert　' + (manual.saved || '(leer)');
    find('#auto-note [data-stored]').textContent = 'Gespeichert　' + (auto.saved || '(leer)');
    pairStatus.textContent = message;
  }

  function resetPair() {
    manual = new Notepad('manual', meeting);
    auto = new Notepad('auto', meeting);
    renderPair('Beide Versionen haben dieselbe Besprechung gespeichert.');
  }

  function editPair(text) {
    manual.edit(text);
    auto.edit(text);
    renderPair(manual.saved === auto.saved
      ? 'Beide Versionen speicherten denselben Text.'
      : 'Der Text sieht zwar gleich aus, aber die gespeicherten Notizen unterscheiden sich. Öffnen Sie beide Seiten erneut.');
  }

  for (const input of [manualInput, autoInput]) {
    input.addEventListener('input', () => editPair(input.value));
  }
  find('#reschedule').onclick = () => editPair(changed);
  find('#manual-note [data-save]').onclick = () => {
    manual.save();
    renderPair('Der Text aus A wurde gespeichert.');
  };
  find('#reopen-pair').onclick = () => {
    manual.reopen();
    auto.reopen();
    renderPair(manual.text === auto.text
      ? 'Beide Seiten zeigen denselben Text an. Was passiert, wenn man die Seite ohne Speicherung wieder öffnet?'
      : 'A zeigt den letzten manuell gespeicherten Stand, B die letzte Änderung.');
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
      row.insertCell().textContent = target ?? 'Später entscheiden';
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
      ? 'Noch keine Speicherregel gewählt. Die letzten beiden Zeilen zeigen nur das beobachtete Verhalten.'
      : 'Nach Ihrer Regel sollte beim Öffnen „{note}“ erscheinen. Vergleichen Sie die letzte Zeile von A und B.'.replace('{note}',expected);
  }

  for (const button of choices) button.onclick = () => capture(button.dataset.policy);
  capture('auto');
}
