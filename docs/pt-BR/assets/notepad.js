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

const meeting = 'Reunião de sexta às 15h';
const changed = 'Reunião de sexta às 16h';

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

const designs = {Paper: 'Exibir texto escuro em papel pautado amarelo-claro.', Night: 'Exibir texto claro sobre fundo azul-marinho sem linhas.'};

function configure(policy, design = 'Paper', local = false) {
  const options = {
    manual: {
      request: 'Salva só quando eu clicar em Salvar. Se eu reabrir sem salvar, mostra a última nota salva.',
      rule: 'Salvar apenas quando o usuário clicar em Salvar.',
      expected: meeting,
    },
    auto: {
      request: 'Salva cada alteração automaticamente. Se eu fechar sem clicar em Salvar, mostra a última edição quando eu reabrir.',
      rule: 'Salvar automaticamente após cada edição.',
      expected: changed,
    },
    open: {
      request: 'Mantém só o requisito de reabrir uma nota salva. Vou decidir depois quando salvar.',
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
    '      - '+'Ao abrir novamente o bloco de notas, é exibida a nota salva.',
  ];
  if (rule) yaml.push('      - ' + rule);
  if (rule && !local) yaml.push(
    '    cases:',
    '      - name: '+'Reabrir o bloco após mudar a hora da reunião',
    '        given: '+'“{note}” está salvo.'.replace('{note}',meeting),
    '        when: '+'Alterar para “{note}” e reabrir sem salvar.'.replace('{note}',changed),
    '        then: '+'Aparece “{note}”.'.replace('{note}',expected),
  );
  return {request: ['Daqui em diante, use o visual {design}.'.replace('{design}',design), request, 'Deixe os dois aplicativos como estão e altere só a especificação comum.'].join(' '), expected, yaml: yaml.join('\n')};
}

function verify(policy) {
  const {expected} = configure(policy);
  const manual = runCase('manual');
  const auto = runCase('auto');
  return [
    ['Reabrir nota salva', meeting, manual.initial, auto.initial],
    ['Tela após edição', changed, manual.edited, auto.edited],
    ['Armazenado após a edição', expected, manual.stored, auto.stored],
    ['Tela após a reabertura', expected, manual.reopened, auto.reopened],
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
      root.querySelector('output').textContent = 'Salvo　' + (pad.saved || '(vazio)');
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
    find('#manual-note [data-stored]').textContent = 'Salvo　' + (manual.saved || '(vazio)');
    find('#auto-note [data-stored]').textContent = 'Salvo　' + (auto.saved || '(vazio)');
    pairStatus.textContent = message;
  }

  function resetPair() {
    manual = new Notepad('manual', meeting);
    auto = new Notepad('auto', meeting);
    renderPair('As duas versões salvaram a mesma reunião.');
  }

  function editPair(text) {
    manual.edit(text);
    auto.edit(text);
    renderPair(manual.saved === auto.saved
      ? 'As duas versões salvaram o mesmo texto.'
      : 'O texto continua o mesmo, mas as notas salvas são diferentes. Abra ambos novamente.');
  }

  for (const input of [manualInput, autoInput]) {
    input.addEventListener('input', () => editPair(input.value));
  }
  find('#reschedule').onclick = () => editPair(changed);
  find('#manual-note [data-save]').onclick = () => {
    manual.save();
    renderPair('Texto de A salvo.');
  };
  find('#reopen-pair').onclick = () => {
    manual.reopen();
    auto.reopen();
    renderPair(manual.text === auto.text
      ? 'Ambos exibem o mesmo texto. O que acontece se você reabrir sem salvar as alterações em A?'
      : 'A manteve o último texto salvo manualmente. B manteve a última edição.');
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
    find('#compare-request').textContent = 'Crie também um bloco de notas com o visual {design} e salvamento automático. Salve a nota sempre que eu alterar o texto. Mantenha o bloco com salvamento manual como está.'.replace('{design}', design);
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
      row.insertCell().textContent = target ?? 'Decidir depois';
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
      ? 'Enquanto você não decidir como salvar as notas, vamos apenas comparar os dois resultados.'
      : 'Pela regra que você escolheu, ao reabrir o bloco de notas você deve ver “{note}”.'.replace('{note}',expected);
  }

  for (const button of choices) button.onclick = () => capture(button.dataset.policy);
  for (const button of document.querySelectorAll('[data-design]')) {
    button.onclick = () => selectDesign(button.dataset.design);
  }
  selectDesign(design);
}
