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
const manualRule = 'Salvar apenas quando o usuário clicar em Salvar.';

function specLines(rule, design) {
  return [
    'kimjang: "0.5"',
    'project: Notepad',
    'stack: [HTML, CSS, JavaScript]',
    ...(design ? ['styles:', '  - ' + designs[design]] : []),
    'features:',
    '  - name: Save',
    '    rules:',
    '      - '+'Ao abrir novamente o bloco de notas, é exibida a nota salva.',
    ...(rule ? ['      - ' + rule] : []),
  ];
}

function configure(policy, design = 'Paper', local = false) {
  const options = {
    manual: {
      request: 'Salva só quando eu clicar em Salvar. Se eu reabrir sem salvar, mostra a última nota salva.',
      rule: manualRule,
      expected: meeting,
    },
    auto: {
      request: 'Salva cada alteração automaticamente. Se eu fechar sem clicar em Salvar, mostra a última edição quando eu reabrir.',
      rule: 'Salvar automaticamente após cada edição.',
      expected: changed,
    },
    open: {
      request: 'Vou decidir como salvar depois de testar mais. Mantenha o salvamento manual na versão principal.',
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
      '          - name: Reabrir sem clicar em Salvar',
      '            input: ' + 'A nota salva diz “{note}”.'.replace('{note}',meeting) + ' ' +
                              'Alterar para “{note}” e reabrir sem salvar.'.replace('{note}',changed),
      '            expected: ' + 'Aparece “{note}”.'.replace('{note}',expected),
    );
  }
  if (!local && (design === 'Night' || policy === 'auto')) {
    yaml.push('history:');
    if (design === 'Night') yaml.push('  - O visual Night foi aplicado à versão principal.');
    if (policy === 'auto') yaml.push('  - O salvamento automático foi ativado ao editar o texto.');
  }
  return {request: ['Use o visual {design} no bloco principal.'.replace('{design}',design), request, 'Confira o código e a especificação da versão principal sem mexer nas pastas de comparação.'].join(' '), expected, yaml: yaml.join('\n')};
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
      root.querySelector('output').textContent = (count ? '{n} caracteres'.replace('{n}',Array.from(pad.text).length) + ' · ' : '') + 'Salvo ' + (pad.saved || '(vazio)');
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
      root.querySelector('label').textContent = 'Principal · ' + theme;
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

  function selectTrial(design) {
    for (const button of document.querySelectorAll('#design [data-design]')) {
      button.setAttribute('aria-pressed', String(button.dataset.design === design));
    }
    find('#pair-notes').dataset.theme = design;
    find('#compare-request').textContent = 'Crie outra versão com o visual {design} e salvamento automático. Salve cada alteração de texto e mantenha os blocos atuais como estão.'.replace('{design}', design);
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
      ? 'Decisão adiada. A versão principal mantém o salvamento manual.'
      : 'Pela regra escolhida, deve aparecer “{note}”. Este teste compara os critérios da versão principal sem alterar o código das alternativas.'.replace('{note}',expected);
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
