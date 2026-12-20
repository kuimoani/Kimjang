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
const manualRule = 'Nur beim Klick auf „Speichern“ speichern.';

function specLines(rule, design) {
  return [
    'kimjang: "0.5"',
    'project: Notepad',
    'stack: [HTML, CSS, JavaScript]',
    ...(design ? ['styles:', '  - ' + designs[design]] : []),
    'features:',
    '  - name: Save',
    '    rules:',
    '      - '+'Wenn man das Notizbuch erneut öffnet, wird die gespeicherte Notiz angezeigt.',
    ...(rule ? ['      - ' + rule] : []),
  ];
}

function configure(policy, design = 'Paper', local = false) {
  const options = {
    manual: {
      request: 'Speichere nur, wenn ich auf „Speichern“ klicke. Öffne ich den Notizblock ohne zu speichern erneut, zeig mir die zuletzt gespeicherte Notiz.',
      rule: manualRule,
      expected: meeting,
    },
    auto: {
      request: 'Speichere jede Änderung automatisch. Auch wenn ich den Notizblock ohne Klick auf „Speichern“ schließe, zeig beim Öffnen den letzten Stand.',
      rule: 'Nach jeder Änderung automatisch speichern.',
      expected: changed,
    },
    open: {
      request: 'Ich teste noch. Behalte in der Hauptversion das manuelle Speichern bei.',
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
      '          - name: Ohne Speichern wieder öffnen',
      '            input: ' + 'Die Notiz „{note}“ ist gespeichert.'.replace('{note}',meeting) + ' ' +
                              'In „{note}“ ändern und ohne Speichern öffnen.'.replace('{note}',changed),
      '            expected: ' + '„{note}“ wird angezeigt.'.replace('{note}',expected),
    );
  }
  if (!local && (design === 'Night' || policy === 'auto')) {
    yaml.push('history:');
    if (design === 'Night') yaml.push('  - Hauptversion auf das Design Night umgestellt.');
    if (policy === 'auto') yaml.push('  - Automatisches Speichern bei jeder Textänderung aktiviert.');
  }
  return {request: ['Verwende für den Hauptnotizblock das Design {design}.'.replace('{design}',design), request, 'Prüfe Code und Spezifikation der Hauptversion zusammen. Lass die Vergleichsordner unverändert.'].join(' '), expected, yaml: yaml.join('\n')};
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
      root.querySelector('output').textContent = (count ? '{n} Zeichen'.replace('{n}',Array.from(pad.text).length) + ' · ' : '') + 'Gespeichert ' + (pad.saved || '(leer)');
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
      root.querySelector('label').textContent = 'Hauptversion · ' + theme;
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

  function selectTrial(design) {
    for (const button of document.querySelectorAll('#design [data-design]')) {
      button.setAttribute('aria-pressed', String(button.dataset.design === design));
    }
    find('#pair-notes').dataset.theme = design;
    find('#compare-request').textContent = 'Erstelle eine weitere Version im Design {design}, die jede Textänderung automatisch speichert. Lass die bisherigen Notizblöcke unverändert.'.replace('{design}', design);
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
      ? 'Die Entscheidung bleibt offen. Die Hauptversion speichert weiterhin manuell.'
      : 'Nach der gewählten Regel müsste „{note}“ erscheinen. Wir vergleichen hier die Anforderungen für die Hauptversion. Der Code der Varianten bleibt unverändert.'.replace('{note}',expected);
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
