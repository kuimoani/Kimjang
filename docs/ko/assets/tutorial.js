'use strict';

{
  // These are the fields in the tutorial previews. Example data such as
  // "items" and "gates" belongs to the individual app, not the spec format.
  const fields = {
    stack: '구현에 쓰는 기술',
    history: '이 프로젝트에 적용한 주요 변경 사항',
    kimjang: '이 파일에 적용할 명세 버전',
    project: '프로젝트 이름',
    desc: '프로젝트나 기능의 목적',
    styles: '색상이나 모양 등 화면 디자인',
    features: '구현할 기능 목록',
    name: '기능, 규칙 또는 테스트 이름',
    rules: '구현에서 지켜야 할 동작과 제약',
    tests: '다시 확인할 입력과 기대 결과',
    input: '테스트에 사용할 입력값',
    expected: '그 입력에서 기대하는 결과',
  };

  function annotate(pre) {
    const code = pre.closest('.code');
    const block = document.createElement('div');
    block.className = 'yaml-sample';
    code.before(block);
    const notes = document.createElement('div');
    notes.className = 'field-notes';
    notes.innerHTML = '<div class="between"><b>이 명세에 쓰인 필드</b><a href="spec.html#yaml-fields">YAML 필드별 작성 방법 →</a></div><dl></dl>';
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
          data.innerHTML = '이 예제의 입력값인 <code>items</code>는 처음 할 일 목록, <code>done</code>은 완료한 항목입니다.';
        } else if (pre.closest('#sky')) {
          data.innerHTML = '이 게임에서 <code>gates</code>는 고양이가 통과한 장애물의 수입니다.';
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
