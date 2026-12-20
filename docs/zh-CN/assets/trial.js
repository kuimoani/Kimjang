'use strict';
const tasks=['回复邮件','代码审查','准备会议'];
const done=new Set();
const versions={
  A: items=>items.slice(),
  B: (items,complete)=>items.filter(x=>!complete.has(x)).concat(items.filter(x=>complete.has(x)))
};
function renderList(){
  const checks=[];
  for(const [label,id,key] of [['A','a','A'],['B','b','B'],['原版 B','original','B'],['B.1','larger','B']]){
    const list=el('todo-'+id);
    const focused=list.contains(document.activeElement)?document.activeElement.value:null;
    list.replaceChildren();
    for(const name of versions[key](tasks,done)){
      const line=document.createElement('label'), input=document.createElement('input');
      input.type='checkbox';
      input.value=name;
      input.checked=done.has(name);
      input.setAttribute('aria-label',label+' · '+name);
      input.onchange=()=>toggle(name);
      const span=document.createElement('span');
      span.textContent=name;
      line.append(input,span);
      list.append(line);
      if(name===focused)input.focus({preventScroll:true});
    }
    const boxes=[...list.querySelectorAll('input')];
    const pass=boxes.length===tasks.length&&tasks.every(task=>boxes.some(box=>box.value===task&&box.checked===done.has(task)));
    if(label===key)checks.push(key+(pass?' ✓ PASS':' × FAIL'));
  }
  el('baseline').textContent='完成检查　'+checks.join('　·　');
  el('observation').textContent=done.size===0?'两个列表的顺序仍然相同。':versions.B(tasks,done).join()===tasks.join()?'兩個列表都是匹配的。只需重新设置并检查第一個任務即可。':'两个列表完成了相同的任务，只有 B 改变了顺序。';
  el('toggle').textContent=done.has(tasks[0])?'取消勾选“回复邮件”':'勾选“回复邮件”';
}
function toggle(name){if(done.has(name))done.delete(name);else done.add(name);renderList()}
el('toggle').onclick=()=>toggle(tasks[0]);
el('reset').onclick=()=>{done.clear();renderList()};
const decisions={
  A:{rule:'Keep completed tasks in their original positions.',expected:['回复邮件','代码审查','准备会议']},
  B:{rule:'Move completed tasks below unfinished tasks.',expected:['代码审查','准备会议','回复邮件']}
};
// Each task has its own identity, even if the same text is entered twice.
const items=tasks.map(name=>({name}));
const complete=new Set();
let order='B';
function renderApp(){
  const list=el('task-list');
  const focus=document.activeElement;
  list.replaceChildren();
  for(const task of versions[order](items,complete)){
    const li=document.createElement('li');
    const label=document.createElement('label');
    const check=document.createElement('input');
    const remove=document.createElement('button');
    check.type='checkbox';
    check.checked=complete.has(task);
    check.onchange=()=>{
      if(check.checked)complete.add(task);else complete.delete(task);
      renderApp();
    };
    const span=document.createElement('span');
    span.textContent=task.name;
    label.append(check,span);
    remove.textContent='×';
    remove.setAttribute('aria-label',list.dataset.remove+' · '+task.name);
    remove.onclick=()=>{
      complete.delete(task);
      items.splice(items.indexOf(task),1);
      renderApp();
      el('task-name').focus({preventScroll:true});
    };
    li.append(label,remove);
    list.append(li);
    if(task.check===focus)check.focus({preventScroll:true});
    task.check=check;
  }
  el('task-count').textContent=complete.size+' / '+items.length;
  document.querySelector('.task-progress div').style.width=100*complete.size/(items.length||1)+'%';
}
el('task-entry').onsubmit=e=>{
  e.preventDefault();
  const field=el('task-name');
  if(field.value.trim())items.push({name:field.value.trim()});
  field.value='';
  renderApp();
  field.focus();
};
function choose(key){
  if(key)order=key;
  showResult('task-now',key.toLowerCase(),order.toLowerCase());
  renderApp();
  document.querySelectorAll('[data-rule]').forEach(b=>b.setAttribute('aria-pressed',String(key===b.dataset.rule)));
  const selected=decisions[key];
  el('decision-request').textContent=key==='A'
    ? '在主版本里，已完成的事项留在原位。字号保持不变。'
    : key==='B'
      ? '主版本只引入 B 把已完成事项下移的功能。字号保持不变。'
      : '两个版本我再试试，先别把排序规则写进规范。';
  const base=el('base').textContent.trimEnd();
  el('stage').textContent=selected?'已添加规则和测试':'未决定';
  el('chosen').textContent=selected?base.replace('  - Completed task order','  - name: Completed task order')+'\n    rules:\n      - '+selected.rule+'\n    tests:\n      - name: Complete the first task\n        input:\n          items: ['+tasks.join(', ')+']\n          done: ['+tasks[0]+']\n        expected: ['+selected.expected.join(', ')+']':base;
  el('reports').replaceChildren();
  for(const [label,fn] of Object.entries(versions)){
    const row=document.createElement('div'), status=document.createElement('b');
    const actual=fn(tasks,new Set(['回复邮件']));
    const pass=selected&&actual.length===selected.expected.length&&actual.every((x,i)=>x===selected.expected[i]);
    status.className=selected?(pass?'pass':'fail'):'';
    status.textContent=selected?(pass?'✓ PASS':'× FAIL'):'待定';
    row.append(label+'　'+actual.join(' → '),status);
    el('reports').append(row);
  }
  el('verdict').textContent=selected?'{version} 版符合选定的顺序。文字大小和颜色仍未确定。'.replace('{version}',key):'排序方式未定。这里只显示两个版本的结果。';
}
document.querySelectorAll('[data-rule]').forEach(btn=>btn.onclick=()=>choose(btn.dataset.rule));
renderList();
choose('B');
