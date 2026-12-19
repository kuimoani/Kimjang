'use strict';

{
  // These are the fields in the tutorial previews. Example data such as
  // "items" and "gates" belongs to the individual app, not the spec format.
  const fields = {
    project: 'Nom du projet',
    desc: 'Objectif du projet ou de la fonctionnalité',
    styles: 'Aspect visuel, par exemple les couleurs et les formes',
    features: 'Caractéristiques pour la construction',
    name: 'Nom de fonctionnalité ou de cas',
    rules: 'Comportement et contraintes requis',
    examples: 'Paires d’entrées et de résultats attendus',
    input: 'Entrée de test',
    expected: 'Résultat attendu pour cette entrée :',
    cases: 'Scénarios pour vérifier le comportement',
    given: 'État ou conditions de départ',
    when: 'Action ou événement utilisateur',
    then: 'Résultat observable'
  };

  function annotate(pre) {
    const code = pre.closest('.code');
    const block = document.createElement('div');
    block.className = 'yaml-sample';
    code.before(block);
    const notes = document.createElement('div');
    notes.className = 'field-notes';
    notes.innerHTML = '<div class="between"><b>Champs mentionnés dans cette spécification</b><a href="spec.html#yaml-fields">Référence de champ YAML →</a></div><dl></dl>';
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
        link.href = key === 'styles' ? 'spec.html#styles' : 'spec.html#yaml-fields';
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
          data.innerHTML = 'L’élément <code>items</code> liste les tâches initiales, tandis que l’élément <code>done</code> liste les tâches accomplies.';
        } else if (pre.closest('#sky')) {
          data.innerHTML = 'Dans ce jeu, <code>gates</code> compte les obstacles que le chat a traversés.';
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
