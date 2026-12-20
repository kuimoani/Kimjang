'use strict';

{
  // These are the fields in the tutorial previews. Example data such as
  // "items" and "gates" belongs to the individual app, not the spec format.
  const fields = {
    stack: 'Tecnologías de la implementación',
    history: 'Cambios principales del proyecto',
    kimjang: 'Versión de la especificación del archivo',
    project: 'Nombre del proyecto',
    desc: 'Objetivo del proyecto o función',
    styles: 'Aspecto visual, como colores y formas',
    features: 'Características para la construcción',
    name: 'Nombre de la función, regla o prueba',
    rules: 'Comportamiento y restricciones requeridos',
    tests: 'Entrada y resultado esperado para repetir la prueba',
    input: 'Entrada de prueba',
    expected: 'Resultado esperado para esa entrada:',
  };

  function annotate(pre) {
    const code = pre.closest('.code');
    const block = document.createElement('div');
    block.className = 'yaml-sample';
    code.before(block);
    const notes = document.createElement('div');
    notes.className = 'field-notes';
    notes.innerHTML = '<div class="between"><b>Las áreas de contenido en esta especificación</b><a href="spec.html#yaml-fields">Referencia de campo YAML →</a></div><dl></dl>';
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
          data.innerHTML = 'Aquí, <code>items</code> enumera las tareas iniciales, mientras que <code>done</code> enumera las tareas completadas.';
        } else if (pre.closest('#sky')) {
          data.innerHTML = 'En este juego, <code>gates</code> cuenta los obstáculos que la gata ha superado.';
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
