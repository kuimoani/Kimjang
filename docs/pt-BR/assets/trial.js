'use strict';
const tasks=['Responder ao e-mail','Revisar código','Preparar reunião'];
const done=new Set();
const versions={
  A: items=>items.slice(),
  B: (items,complete)=>items.filter(x=>!complete.has(x)).concat(items.filter(x=>complete.has(x)))
};
function renderList(){
  const checks=[];
  for(const [label,id,key] of [['A','a','A'],['B','b','B'],['B original','original','B'],['B.1','larger','B']]){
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
  el('baseline').textContent='Verificação de conclusão　'+checks.join('　·　');
  el('observation').textContent=done.size===0?'As duas listas continuam na mesma ordem.':versions.B(tasks,done).join()===tasks.join()?'As duas listas correspondem. Apenas verifique a primeira tarefa.':'As mesmas tarefas foram concluídas. Só B mudou a ordem.';
  el('toggle').textContent=done.has(tasks[0])?'Desmarcar “Responder ao e-mail”':'Marcar “Responder ao e-mail”';
}
function toggle(name){if(done.has(name))done.delete(name);else done.add(name);renderList()}
el('toggle').onclick=()=>toggle(tasks[0]);
el('reset').onclick=()=>{done.clear();renderList()};
const decisions={
  A:{rule:'Keep completed tasks in their original positions.',expected:['Responder ao e-mail','Revisar código','Preparar reunião']},
  B:{rule:'Move completed tasks below unfinished tasks.',expected:['Revisar código','Preparar reunião','Responder ao e-mail']}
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
    ? 'Mantenha as tarefas concluídas no lugar onde estão, para que eu possa encontrá-las novamente. Decidir sobre o tamanho do texto será feito posteriormente.'
    : key==='B'
      ? 'Mova as tarefas concluídas para baixo das tarefas inacabadas, para que eu possa começar a trabalhar na próxima tarefa imediatamente. Decidir sobre o tamanho do texto mais tarde.'
      : 'Vou continuar tentando com ambas as versões. Não adicione nenhuma regra de ordenação ainda.';
  const base=el('base').textContent.trimEnd();
  el('stage').textContent=selected?'Regras e exemplos adicionados':'Em aberto';
  el('chosen').textContent=base+(selected?'\n    rules:\n      - '+selected.rule+'\n    examples:\n      - input:\n          items: ['+tasks.join(', ')+']\n          done: ['+tasks[0]+']\n        expected: ['+selected.expected.join(', ')+']':'');
  el('reports').replaceChildren();
  for(const [label,fn] of Object.entries(versions)){
    const row=document.createElement('div'), status=document.createElement('b');
    const actual=fn(tasks,new Set(['Responder ao e-mail']));
    const pass=selected&&actual.length===selected.expected.length&&actual.every((x,i)=>x===selected.expected[i]);
    status.className=selected?(pass?'pass':'fail'):'';
    status.textContent=selected?(pass?'✓ PASS':'× FAIL'):'Pendente';
    row.append(label+'　'+actual.join(' → '),status);
    el('reports').append(row);
  }
  el('verdict').textContent=selected?'A versão {version} segue a ordem escolhida. O tamanho e a cor do texto ficam em aberto.'.replace('{version}',key):'A regra de ordenação ainda não foi definida. Compare os dois resultados.';
}
document.querySelectorAll('[data-rule]').forEach(btn=>btn.onclick=()=>choose(btn.dataset.rule));
renderList();
choose('B');
