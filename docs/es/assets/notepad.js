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

const meeting = 'Reunión del viernes a las 15 h';
const changed = 'Reunión del viernes a las 16 h';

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
      request: 'Guarda solo cuando pulse Guardar. Si vuelvo a abrir el bloc sin guardar, muestra la última nota guardada.',
      rule: 'Guardar solo cuando el usuario pulse Guardar.',
      expected: meeting,
    },
    auto: {
      request: 'Guarda cada cambio automáticamente. Si cierro sin pulsar Guardar, muestra el último cambio cuando vuelva a abrir.',
      rule: 'Guardar automáticamente después de cada cambio.',
      expected: changed,
    },
    open: {
      request: 'Conserva solo el requisito de poder volver a abrir una nota guardada. Decidiré más adelante cuándo guardarla.',
      expected: null,
    },
  };
  const {request, rule, expected} = options[policy];
  const yaml = [
    'project: Notepad',
    'features:',
    '  - name: Save',
    '    rules:',
    '      - '+'Al volver a abrir el cuaderno de notas, se muestra la nota guardada.',
  ];
  if (rule) yaml.push(
    '      - ' + rule,
    '    cases:',
    '      - name: '+'Volver a abrir el bloc tras cambiar la hora de la reunión',
    '        given: '+'«{note}» está guardado.'.replace('{note}',meeting),
    '        when: '+'Cambiar a «{note}» y abrir sin guardar.'.replace('{note}',changed),
    '        then: '+'Se muestra «{note}».'.replace('{note}',expected),
  );
  return {request: request + ' ' + 'Solo actualice el archivo project.yml. Deje el código correspondiente a A y B sin cambiar.', expected, yaml: yaml.join('\n')};
}

function verify(policy) {
  const {expected} = configure(policy);
  const manual = runCase('manual');
  const auto = runCase('auto');
  return [
    ['Volver a abrir la nota guardada', meeting, manual.initial, auto.initial],
    ['Pantalla después de la edición', changed, manual.edited, auto.edited],
    ['Se almacena después de la edición.', expected, manual.stored, auto.stored],
    ['Pantalla después de volver a abrirla', expected, manual.reopened, auto.reopened],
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
        status.textContent = text ? 'Sus cambios no se han guardado.' : 'Aún no has escrito nada.';
      } else {
        status.textContent = pad.text === pad.saved ? 'Se ajusta a la nota guardada.' : 'Cambios sin guardar.';
      }
    }
    input.addEventListener('input', () => edit(input.value));
    root.querySelector('[data-reopen]').onclick = () => {
      const previous = pad.text;
      pad.reopen();
      input.value = pad.text;
      if (policy === 'temporary') {
        status.textContent = previous ? 'La nota desapareció porque esta versión aún no permite guardar.' : 'Ingrese primero la hora de la reunión.';
      } else if (previous !== pad.text) {
        status.textContent = pad.text ? 'Abrí la última nota que se había guardado.' : 'No hay notas guardadas. Reinicie y luego guarde los cambios.';
      } else {
        status.textContent = pad.text ? 'Tu nota guardada sigue estando aquí.' : 'Se abrió un cuaderno en blanco.';
      }
    };
    if (policy === 'temporary') {
      find('#sample-note').onclick = () => edit(meeting);
      edit('');
    } else {
      root.querySelector('[data-save]').onclick = () => {
        pad.save();
        status.textContent = pad.saved ? 'Nota guardada.' : 'Nota en blanco guardada.';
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
    find('#manual-note [data-stored]').textContent = 'Guardado　' + (manual.saved || '(vacío)');
    find('#auto-note [data-stored]').textContent = 'Guardado　' + (auto.saved || '(vacío)');
    pairStatus.textContent = message;
  }

  function resetPair() {
    manual = new Notepad('manual', meeting);
    auto = new Notepad('auto', meeting);
    renderPair('Ambas versiones han guardado la misma reunión.');
  }

  function editPair(text) {
    manual.edit(text);
    auto.edit(text);
    renderPair(manual.saved === auto.saved
      ? 'Ambas versiones guardaron el mismo texto.'
      : 'El texto sigue siendo el mismo, pero las notas guardadas son diferentes. Ábralen ambos archivos nuevamente.');
  }

  for (const input of [manualInput, autoInput]) {
    input.addEventListener('input', () => editPair(input.value));
  }
  find('#reschedule').onclick = () => editPair(changed);
  find('#manual-note [data-save]').onclick = () => {
    manual.save();
    renderPair('Se guardó el texto de A.');
  };
  find('#reopen-pair').onclick = () => {
    manual.reopen();
    auto.reopen();
    renderPair(manual.text === auto.text
      ? 'Ambos mostran el mismo texto. ¿Qué pasa si vuelves a abrir la página sin guardar los cambios?'
      : 'A conservó el último texto guardado a mano. B conservó la última edición.');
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
      row.insertCell().textContent = target ?? 'Decidir luego';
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
      ? 'Aún no has elegido cómo guardar. Las dos últimas filas solo muestran lo que ocurrió.'
      : 'Según tu regla, al volver a abrir debe aparecer «{note}». Compara la última fila de A y B.'.replace('{note}',expected);
  }

  for (const button of choices) button.onclick = () => capture(button.dataset.policy);
  capture('auto');
}
