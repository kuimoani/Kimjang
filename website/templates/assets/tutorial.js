'use strict';

{
  // These are the fields in the tutorial previews. Example data such as
  // "items" and "gates" belongs to the individual app, not the spec format.
  const fields = {
    project: '{{jstutorial01}}',
    desc: '{{jstutorial02}}',
    styles: '{{qsStylesHint}}',
    features: '{{jstutorial03}}',
    name: '{{jstutorial04}}',
    rules: '{{jstutorial05}}',
    examples: '{{jstutorial06}}',
    input: '{{jstutorial07}}',
    expected: '{{jstutorial08}}',
    cases: '{{jstutorial09}}',
    given: '{{jstutorial10}}',
    when: '{{jstutorial11}}',
    then: '{{jstutorial12}}'
  };

  function annotate(pre) {
    const code = pre.closest('.code');
    const block = document.createElement('div');
    block.className = 'yaml-sample';
    code.before(block);
    const notes = document.createElement('div');
    notes.className = 'field-notes';
    notes.innerHTML = '{{jstutorial13}}';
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
          data.innerHTML = '{{jstutorial14}}';
        } else if (pre.closest('#sky')) {
          data.innerHTML = '{{jstutorial15}}';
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
