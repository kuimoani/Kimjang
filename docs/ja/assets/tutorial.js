'use strict';

{
  // These are the fields in the tutorial previews. Example data such as
  // "items" and "gates" belongs to the individual app, not the spec format.
  const fields = {
    stack: '実装に使う技術',
    history: 'このプロジェクトに反映した主な変更',
    kimjang: 'このファイルに適用する仕様バージョン',
    project: 'プロジェクト名',
    desc: 'プロジェクトまたは機能の目標',
    styles: '色や形などの見た目',
    features: '構築するための機能',
    name: '機能、ルール、テストの名前',
    rules: '必要とされる動作および制約事項',
    tests: '再確認する入力と期待結果',
    input: 'テストの入力',
    expected: 'その入力に対して期待する結果',
  };

  function annotate(pre) {
    const code = pre.closest('.code');
    const block = document.createElement('div');
    block.className = 'yaml-sample';
    code.before(block);
    const notes = document.createElement('div');
    notes.className = 'field-notes';
    notes.innerHTML = '<div class="between"><b>この仕様におけるフィールド</b><a href="spec.html#yaml-fields">YAMLフィールドの参照 →</a></div><dl></dl>';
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
          data.innerHTML = 'ここで、<code>items</code>は初期のタスクを、<code>done</code>は完了したタスクを表示しています。';
        } else if (pre.closest('#sky')) {
          data.innerHTML = 'このゲームでは、<code>gates</code>は、猫が通過した障害物の数を表します。';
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
