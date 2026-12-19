'use strict';

{
  // These are the fields in the tutorial previews. Example data such as
  // "items" and "gates" belongs to the individual app, not the spec format.
  const fields = {
    project: 'Projektname',
    desc: 'Ziel des Projekts oder der Funktion',
    styles: 'Aussehen, etwa Farben und Formen',
    features: 'Funktionen zur Erstellung',
    name: 'Name des Features oder Falls',
    rules: 'Erforderliches Verhalten und Einschränkungen',
    examples: 'Paare aus Eingabe und erwarteten Ergebnis',
    input: 'Testeingabe',
    expected: 'Erwarteter Ergebnis für diese Eingabe',
    cases: 'Szenarien zur Überprüfung des Verhaltens',
    given: 'Anfangszustand oder Bedingungen',
    when: 'Benutzeraktion oder Ereignis',
    then: 'Beobachtbarer Ergebnis'
  };

  function annotate(pre) {
    const code = pre.closest('.code');
    const block = document.createElement('div');
    block.className = 'yaml-sample';
    code.before(block);
    const notes = document.createElement('div');
    notes.className = 'field-notes';
    notes.innerHTML = '<div class="between"><b>Felder in dieser Spezifikation</b><a href="spec.html#yaml-fields">Referenz zu YAML-Feldern →</a></div><dl></dl>';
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
          data.innerHTML = 'Hier listet der Code <code>items</code> die anfänglichen Aufgaben auf, während <code>done</code> die abgeschlossenen Aufgaben auflistet.';
        } else if (pre.closest('#sky')) {
          data.innerHTML = 'In diesem Spiel zählt der Wert von <code>gates</code> die Hindernisse, die die Katze überwinden muss.';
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
