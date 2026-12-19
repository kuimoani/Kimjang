'use strict';

{
  // These are the fields in the tutorial previews. Example data such as
  // "items" and "gates" belongs to the individual app, not the spec format.
  const fields = {
    project: 'Название проекта',
    desc: 'Цель проекта или функциональности',
    styles: 'Внешний вид, например цвета и формы',
    features: 'Функциональные особенности для создания',
    name: 'Название функции или случая',
    rules: 'Необходимое поведение и ограничения',
    examples: 'Пары входных данных и ожидаемых результатов',
    input: 'Входные данные',
    expected: 'Ожидаемый результат для данного входного данных:',
    cases: 'Сценарии для проверки поведения',
    given: 'Начальное состояние или условия',
    when: 'Пользовательское действие или событие',
    then: 'Наблюдаемый результат'
  };

  function annotate(pre) {
    const code = pre.closest('.code');
    const block = document.createElement('div');
    block.className = 'yaml-sample';
    code.before(block);
    const notes = document.createElement('div');
    notes.className = 'field-notes';
    notes.innerHTML = '<div class="between"><b>Поля в данной спецификации</b><a href="spec.html#yaml-fields">Отношение полей YAML →</a></div><dl></dl>';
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
          data.innerHTML = 'Здесь элемент <code>items</code> содержит список первоначальных задач, а элемент <code>done</code> — список завершенных задач.';
        } else if (pre.closest('#sky')) {
          data.innerHTML = 'В этой игре <code>gates</code> отражает количество препятствий, которые должна преодолеть кошка.';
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
