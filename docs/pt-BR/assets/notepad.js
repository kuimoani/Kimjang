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

function configure(policy) {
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
    'features:',
    '  - name: Save',
    '    rules:',
    '      - '+'Ao abrir novamente o bloco de notas, é exibida a nota salva.',
  ];
  if (rule) yaml.push(
    '      - ' + rule,
    '    cases:',
    '      - name: '+'Reabrir o bloco após mudar a hora da reunião',
    '        given: '+'“{note}” está salvo.'.replace('{note}',meeting),
    '        when: '+'Alterar para “{note}” e reabrir sem salvar.'.replace('{note}',changed),
    '        then: '+'Aparece “{note}”.'.replace('{note}',expected),
  );
  return {request: request + ' ' + 'Apenas atualize o arquivo project.yml. Deixe o código da seção A e B intacto.', expected, yaml: yaml.join('\n')};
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

  function setupPad(root, policy) {
    const input = root.querySelector('textarea');
    const status = root.querySelector('output');
    const pad = new Notepad(policy);

    function edit(text) {
      pad.edit(text);
      input.value = pad.text;
      if (policy === 'temporary') {
        status.textContent = text ? 'Suas alterações ainda não foram salvas.' : 'Você ainda não digitou nada.';
      } else {
        status.textContent = pad.text === pad.saved ? 'Corresponde à nota salva.' : 'Alterações não salvas.';
      }
    }
    input.addEventListener('input', () => edit(input.value));
    root.querySelector('[data-reopen]').onclick = () => {
      const previous = pad.text;
      pad.reopen();
      input.value = pad.text;
      if (policy === 'temporary') {
        status.textContent = previous ? 'A nota sumiu porque esta versão ainda não salva.' : 'Primeiro, insira a hora da reunião.';
      } else if (previous !== pad.text) {
        status.textContent = pad.text ? 'Abri a última nota salva.' : 'Nenhuma nota salva. Reinicie e salve primeiro.';
      } else {
        status.textContent = pad.text ? 'A nota que você salveu ainda está aqui.' : 'Abri uma pasta em branco.';
      }
    };
    if (policy === 'temporary') {
      find('#sample-note').onclick = () => edit(meeting);
      edit('');
    } else {
      root.querySelector('[data-save]').onclick = () => {
        pad.save();
        status.textContent = pad.saved ? 'Nota salva.' : 'Nota em branco salva.';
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
      : 'O texto continua o mesmo, mas as notas salvvas são diferentes. Abra ambos novamente.');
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
      ? 'Nenhuma regra de salvamento escolhida. As duas últimas linhas mostram apenas o que aconteceu.'
      : 'Pela regra escolhida, ao reabrir você deve ver “{note}”. Compare a última linha de A e B.'.replace('{note}',expected);
  }

  for (const button of choices) button.onclick = () => capture(button.dataset.policy);
  capture('auto');
}
