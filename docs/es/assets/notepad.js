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

const designs = {Paper: 'Mostrar texto oscuro sobre papel de color amarillo pálido con renglones.', Night: 'Mostrar texto claro sobre un fondo azul marino sin renglones.'};

function configure(policy, design = 'Paper', local = false) {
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
    ...(local ? ['stack: [HTML, CSS, JavaScript]'] : []),
    'styles:',
    '  - ' + designs[design],
    'features:',
    '  - name: Save',
    '    rules:',
    '      - '+'Al volver a abrir el cuaderno de notas, se muestra la nota guardada.',
  ];
  if (rule) yaml.push('      - ' + rule);
  if (rule && !local) yaml.push(
    '    cases:',
    '      - name: '+'Volver a abrir el bloc tras cambiar la hora de la reunión',
    '        given: '+'«{note}» está guardado.'.replace('{note}',meeting),
    '        when: '+'Cambiar a «{note}» y abrir sin guardar.'.replace('{note}',changed),
    '        then: '+'Se muestra «{note}».'.replace('{note}',expected),
  );
  return {request: ['De ahora en adelante, usa el diseño {design}.'.replace('{design}',design), request, 'Deja las dos aplicaciones como están y modifica solo la especificación común.'].join(' '), expected, yaml: yaml.join('\n')};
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

  const previews = [...document.querySelectorAll('#designs .pad-demo')].map(root => {
    const input = root.querySelector('textarea');
    const pad = new Notepad('manual', meeting);
    function render() {
      if (input.value !== pad.text) input.value = pad.text;
      root.querySelector('output').textContent = 'Guardado　' + (pad.saved || '(vacío)');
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
      ? 'Ambos muestran el mismo texto. ¿Qué pasa si vuelves a abrir la página sin guardar los cambios?'
      : 'A conservó el último texto guardado a mano. B conservó la última edición.');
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
    find('#compare-request').textContent = 'Crea también un bloc de notas con el diseño {design} y guardado automático. Guarda la nota cada vez que cambie el texto. Deja el bloc con guardado manual tal como está.'.replace('{design}', design);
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
      ? 'Hasta que elijas cómo guardar las notas, solo se comparan los dos resultados.'
      : 'Según la regla que has elegido, al volver a abrir el bloc debería aparecer «{note}».'.replace('{note}',expected);
  }

  for (const button of choices) button.onclick = () => capture(button.dataset.policy);
  for (const button of document.querySelectorAll('[data-design]')) {
    button.onclick = () => selectDesign(button.dataset.design);
  }
  selectDesign(design);
}
