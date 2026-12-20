'use strict';

{
  // These are the fields in the tutorial previews. Example data such as
  // "items" and "gates" belongs to the individual app, not the spec format.
  const fields = {
    stack: 'Tecnologias da implementação',
    history: 'Principais mudanças do projeto',
    kimjang: 'Versão da especificação usada no arquivo',
    project: 'Nome do projeto',
    desc: 'Objetivo do projeto ou funcionalidade',
    styles: 'Aparência, como cores e formas',
    features: 'Recursos para construção',
    name: 'Nome do recurso, da regra ou do teste',
    rules: 'Comportamento necessário e restrições',
    tests: 'Entrada e resultado esperado para repetir o teste',
    input: 'Entrada de teste',
    expected: 'Resultado esperado para essa entrada:',
  };

  function annotate(pre) {
    const code = pre.closest('.code');
    const block = document.createElement('div');
    block.className = 'yaml-sample';
    code.before(block);
    const notes = document.createElement('div');
    notes.className = 'field-notes';
    notes.innerHTML = '<div class="between"><b>Campos desta especificação</b><a href="spec.html#yaml-fields">Referência de campo YAML →</a></div><dl></dl>';
    block.append(code, notes);

    function update() {
      // Only inspect key positions in the site's controlled block-style examples.
      const keys = new Set();
      for (const line of pre.textContent.split('\n')) {
        const match = /^ *(?:- )?([a-z]+):/.exec(line);
        if (match && Object.hasOwn(fields, match[1])) keys.add(match[1]);
      }
      const list = notes.querySelector('dl');
      list.replaceChildren();
      for (const key of keys) {
        const entry = document.createElement('div');
        const term = document.createElement('dt');
        const link = document.createElement('a');
        link.href = 'spec.html#' + (['stack','styles','history'].includes(key) ? key : 'yaml-fields');
        link.textContent = key;
        term.append(link);
        const definition = document.createElement('dd');
        definition.textContent = fields[key];
        entry.append(term, definition);
        list.append(entry);
      }
      notes.querySelector('.sample-data')?.remove();
      if (keys.has('input')) {
        const data = document.createElement('div');
        data.className = 'sample-data';
        if (pre.id === 'chosen') {
          data.innerHTML = 'Aqui, o elemento <code>items</code> lista as tarefas iniciais, enquanto o elemento <code>done</code> lista as tarefas concluídas.';
        } else if (pre.closest('#sky')) {
          data.innerHTML = 'Neste jogo, <code>gates</code> conta o número de obstáculos que a gata já passou.';
        }
        if (data.textContent) notes.append(data);
      }
      notes.hidden = !keys.size;
    }
    update();
    if (pre.id !== 'base') {
      new MutationObserver(update).observe(pre, {childList: true, characterData: true, subtree: true});
    }
  }

  document.querySelectorAll('pre#base, pre#chosen, pre#updated, pre[data-yaml]').forEach(annotate);
}
