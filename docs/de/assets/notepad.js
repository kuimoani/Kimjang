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

const designs = {Paper: 'Dunkle Schrift auf hellgelbem, liniertem Papier verwenden.', Night: 'Helle Schrift auf dunkelblauem Hintergrund ohne Linien verwenden.'};

function configure(policy, design = 'Paper', local = false) {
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
    ...(local ? ['stack: [HTML, CSS, JavaScript]'] : []),
    'styles:',
    '  - ' + designs[design],
    'features:',
    '  - name: Save',
    '    rules:',
    '      - '+'Wenn man das Notizbuch erneut öffnet, wird die gespeicherte Notiz angezeigt.',
  ];
  if (rule) yaml.push('      - ' + rule);
  if (rule && !local) yaml.push(
    '    cases:',
    '      - name: '+'Notizblock nach Änderung der Uhrzeit erneut öffnen',
    '        given: '+'„{note}“ ist gespeichert.'.replace('{note}',meeting),
    '        when: '+'In „{note}“ ändern und ohne Speichern öffnen.'.replace('{note}',changed),
    '        then: '+'„{note}“ wird angezeigt.'.replace('{note}',expected),
  );
  return {request: ['Verwende künftig das Design {design}.'.replace('{design}',design), request, 'Ändere nur die gemeinsame Spezifikation und lass beide Apps unverändert.'].join(' '), expected, yaml: yaml.join('\n')};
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

  const previews = [...document.querySelectorAll('#designs .pad-demo')].map(root => {
    const input = root.querySelector('textarea');
    const pad = new Notepad('manual', meeting);
    function render() {
      if (input.value !== pad.text) input.value = pad.text;
      root.querySelector('output').textContent = 'Gespeichert　' + (pad.saved || '(leer)');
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
  let design = 'Paper';
  let selectedPolicy = 'auto';

  function selectDesign(name) {
    design = name;
    for (const button of document.querySelectorAll('[data-design]')) {
      button.setAttribute('aria-pressed', String(button.dataset.design === name));
    }
    find('#pair-notes').dataset.theme = design;
    find('#compare-request').textContent = 'Erstelle auch einen Notizblock im Design {design}, der automatisch speichert. Speichere den Text nach jeder Änderung. Lass den bisherigen Notizblock mit manuellem Speichern unverändert.'.replace('{design}', design);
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
      ? 'Bis Sie sich für eine Speicherart entscheiden, vergleichen wir nur die beiden Ergebnisse.'
      : 'Nach der gewählten Regel sollte beim erneuten Öffnen „{note}“ erscheinen.'.replace('{note}',expected);
  }

  for (const button of choices) button.onclick = () => capture(button.dataset.policy);
  for (const button of document.querySelectorAll('[data-design]')) {
    button.onclick = () => selectDesign(button.dataset.design);
  }
  selectDesign(design);
}
