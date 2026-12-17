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

function configure(policy) {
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
    'features:',
    '  - name: Save',
    '    rules:',
    '      - '+'En rouvrant le bloc-notes, on voit la note sauvegardée.',
  ];
  if (rule) yaml.push(
    '      - ' + rule,
    '    cases:',
    '      - name: '+'Rouvrir le bloc-notes après avoir changé l’heure de la réunion',
    '        given: '+'« {note} » est enregistré.'.replace('{note}',meeting),
    '        when: '+'Remplacer par « {note} » et rouvrir sans enregistrer.'.replace('{note}',changed),
    '        then: '+'« {note} » s’affiche.'.replace('{note}',expected),
  );
  return {request: request + ' ' + 'Seulement mettre à jour project.yml. Laisser le code pour A et B non touché.', expected, yaml: yaml.join('\n')};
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

  function setupPad(root, policy) {
    const input = root.querySelector('textarea');
    const status = root.querySelector('output');
    const pad = new Notepad(policy);

    function edit(text) {
      pad.edit(text);
      input.value = pad.text;
      if (policy === 'temporary') {
        status.textContent = text ? 'Vos modifications n’ont pas été enregistrées.' : 'Aucun texte saisi.';
      } else {
        status.textContent = pad.text === pad.saved ? 'Correspond à la note sauvegardée.' : 'Modifications non enregistrées';
      }
    }
    input.addEventListener('input', () => edit(input.value));
    root.querySelector('[data-reopen]').onclick = () => {
      const previous = pad.text;
      pad.reopen();
      input.value = pad.text;
      if (policy === 'temporary') {
        status.textContent = previous ? 'La note a disparu, car cette version ne permet pas encore de l’enregistrer.' : 'Saisissez d’abord l’heure de la réunion.';
      } else if (previous !== pad.text) {
        status.textContent = pad.text ? 'J’ai ouvert la dernière note sauvegardée.' : 'Aucune note sauvegardée. Réinitialisez et sauvegardez d’abord.';
      } else {
        status.textContent = pad.text ? 'Votre note sauvegardée est toujours là.' : 'J’ai ouvert un bloc-notes vide.';
      }
    };
    if (policy === 'temporary') {
      find('#sample-note').onclick = () => edit(meeting);
      edit('');
    } else {
      root.querySelector('[data-save]').onclick = () => {
        pad.save();
        status.textContent = pad.saved ? 'Note enregistrée.' : 'Note vide enregistrée.';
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
      ? 'Aucun mode d’enregistrement choisi. Les deux dernières lignes indiquent seulement le résultat observé.'
      : 'Selon la règle choisie, « {note} » doit apparaître à la réouverture. Comparez la dernière ligne de A et de B.'.replace('{note}',expected);
  }

  for (const button of choices) button.onclick = () => capture(button.dataset.policy);
  capture('auto');
}
