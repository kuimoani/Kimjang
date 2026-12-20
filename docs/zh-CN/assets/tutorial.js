'use strict';

{
  // These are the fields in the tutorial previews. Example data such as
  // "items" and "gates" belongs to the individual app, not the spec format.
  const fields = {
    stack: '实现所用的技术',
    history: '本项目已应用的主要改动',
    kimjang: '用于该文件的规范版本',
    project: '项目名称',
    desc: '项目或功能目标',
    styles: '颜色、形状等外观要求',
    features: '用于构建的功能',
    name: '功能、规则或测试名称',
    rules: '必需的行为和限制条件',
    tests: '要复查的输入和预期结果',
    input: '测试输入',
    expected: '对应的预期结果',
  };

  function annotate(pre) {
    const code = pre.closest('.code');
    const block = document.createElement('div');
    block.className = 'yaml-sample';
    code.before(block);
    const notes = document.createElement('div');
    notes.className = 'field-notes';
    notes.innerHTML = '<div class="between"><b>此规范中的字段</b><a href="spec.html#yaml-fields">YAML 字段参考 →</a></div><dl></dl>';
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
          data.innerHTML = '在这里，<code>items</code> 列表包含了初始的任务，而 <code>done</code> 列表则包含了已经完成的任务。';
        } else if (pre.closest('#sky')) {
          data.innerHTML = '在游戏中，<code>gates</code> 表示猫咪所经过的障碍物数量。';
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
