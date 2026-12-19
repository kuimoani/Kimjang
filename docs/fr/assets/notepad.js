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

const meeting = 'Réunion vendredi à 15 h';
const changed = 'Réunion vendredi à 16 h';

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

const designs = {Paper: 'Afficher du texte foncé sur du papier jaune pâle ligné.', Night: 'Afficher du texte clair sur un fond bleu marine sans lignes.'};

function configure(policy, design = 'Paper', local = false) {
  const options = {
    manual: {
      request: 'Enregistre uniquement quand je clique sur Enregistrer. Si je rouvre le bloc-notes sans enregistrer, affiche la dernière note enregistrée.',
      rule: 'Enregistrer seulement au clic sur Enregistrer.',
      expected: meeting,
    },
    auto: {
      request: 'Enregistre chaque modification automatiquement. Si je ferme le bloc-notes sans cliquer sur Enregistrer, affiche la dernière modification à la réouverture.',
      rule: 'Enregistrer automatiquement chaque modification.',
      expected: changed,
    },
    open: {
      request: 'Garde seulement la possibilité de rouvrir une note enregistrée. Je déciderai plus tard du moment de l’enregistrement.',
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
    '      - '+'En rouvrant le bloc-notes, on voit la note sauvegardée.',
  ];
  if (rule) yaml.push('      - ' + rule);
  if (rule && !local) yaml.push(
    '    cases:',
    '      - name: '+'Rouvrir le bloc-notes après avoir changé l’heure de la réunion',
    '        given: '+'« {note} » est enregistré.'.replace('{note}',meeting),
    '        when: '+'Remplacer par « {note} » et rouvrir sans enregistrer.'.replace('{note}',changed),
    '        then: '+'« {note} » s’affiche.'.replace('{note}',expected),
  );
  return {request: ['Utilise désormais la présentation {design}.'.replace('{design}',design), request, 'Modifie uniquement la spécification commune et laisse les deux applications intactes.'].join(' '), expected, yaml: yaml.join('\n')};
}

function verify(policy) {
  const {expected} = configure(policy);
  const manual = runCase('manual');
  const auto = runCase('auto');
  return [
    ['Rouvrir la note enregistrée', meeting, manual.initial, auto.initial],
    ['Écran après l’édition', changed, manual.edited, auto.edited],
    ['Stocké après l’édition', expected, manual.stored, auto.stored],
    ['Écran après réouverture', expected, manual.reopened, auto.reopened],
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
      root.querySelector('output').textContent = 'Enregistré　' + (pad.saved || '(vide)');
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
    find('#manual-note [data-stored]').textContent = 'Enregistré　' + (manual.saved || '(vide)');
    find('#auto-note [data-stored]').textContent = 'Enregistré　' + (auto.saved || '(vide)');
    pairStatus.textContent = message;
  }

  function resetPair() {
    manual = new Notepad('manual', meeting);
    auto = new Notepad('auto', meeting);
    renderPair('Les deux versions ont enregistré la même réunion.');
  }

  function editPair(text) {
    manual.edit(text);
    auto.edit(text);
    renderPair(manual.saved === auto.saved
      ? 'Les deux versions ont enregistré le même texte.'
      : 'Le texte semble identique, mais les notes sauvegardées sont différentes. Ouvrez à nouveau les deux documents.');
  }

  for (const input of [manualInput, autoInput]) {
    input.addEventListener('input', () => editPair(input.value));
  }
  find('#reschedule').onclick = () => editPair(changed);
  find('#manual-note [data-save]').onclick = () => {
    manual.save();
    renderPair('Le texte de A a été enregistré.');
  };
  find('#reopen-pair').onclick = () => {
    manual.reopen();
    auto.reopen();
    renderPair(manual.text === auto.text
      ? 'Les deux affichent le même texte. Que se passe-t-il si vous réouvrez la fenêtre sans enregistrer les modifications ?'
      : 'A a conservé le dernier enregistrement manuel. B a conservé la dernière modification.');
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
    find('#compare-request').textContent = 'Crée aussi un bloc-notes avec la présentation {design} et l’enregistrement automatique. Enregistre le texte à chaque modification. Laisse le bloc-notes à enregistrement manuel tel quel.'.replace('{design}', design);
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
      row.insertCell().textContent = target ?? 'Décider plus tard';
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
      ? 'En attendant votre choix du mode d’enregistrement, nous nous limitons à comparer les deux résultats.'
      : 'D’après la règle choisie, vous devriez voir « {note} » à la réouverture.'.replace('{note}',expected);
  }

  for (const button of choices) button.onclick = () => capture(button.dataset.policy);
  for (const button of document.querySelectorAll('[data-design]')) {
    button.onclick = () => selectDesign(button.dataset.design);
  }
  selectDesign(design);
}
