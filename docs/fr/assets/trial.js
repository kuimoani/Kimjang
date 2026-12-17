'use strict';
const tasks=['Répondre au courriel','Relire le code','Préparer la réunion'];
const done=new Set();
const versions={
  A: items=>items.slice(),
  B: (items,complete)=>items.filter(x=>!complete.has(x)).concat(items.filter(x=>complete.has(x)))
};
function renderList(){
  const checks=[];
  for(const [label,id,key] of [['A','a','A'],['B','b','B'],['B initial','original','B'],['B.1','larger','B']]){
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
  el('baseline').textContent='Vérification de la complétude　'+checks.join('　·　');
  el('observation').textContent=done.size===0?'Les deux listes ont encore le même ordre.':versions.B(tasks,done).join()===tasks.join()?'Les deux listes correspondent. Réinitialisez et vérifiez uniquement la première tâche.':'Les mêmes tâches sont terminées. Seule la liste B a changé d’ordre.';
  el('toggle').textContent=done.has(tasks[0])?'Décocher « Répondre au courriel »':'Cocher « Répondre au courriel »';
}
function toggle(name){if(done.has(name))done.delete(name);else done.add(name);renderList()}
el('toggle').onclick=()=>toggle(tasks[0]);
el('reset').onclick=()=>{done.clear();renderList()};
const decisions={
  A:{rule:'Keep completed tasks in their original positions.',expected:['Répondre au courriel','Relire le code','Préparer la réunion']},
  B:{rule:'Move completed tasks below unfinished tasks.',expected:['Relire le code','Préparer la réunion','Répondre au courriel']}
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
    ? 'Conservez les tâches accomplies telles qu’elles sont, afin que je puisse les retrouver à nouveau. Je déciderai plus tard de la taille du texte à utiliser.'
    : key==='B'
      ? 'Placez les tâches terminées en dessous de celles qui ne sont pas encore terminées, afin que je puisse commencer la prochaine tâche immédiatement. Je déciderai du format de la taille du texte plus tard.'
      : 'Je continuerai à essayer les deux versions. Ne mettez pas de règle d’ordre pour l’instant.';
  const base=el('base').textContent.trimEnd();
  el('stage').textContent=selected?'Règles et exemples ajoutés.':'À décider';
  el('chosen').textContent=base+(selected?'\n    rules:\n      - '+selected.rule+'\n    examples:\n      - input:\n          items: ['+tasks.join(', ')+']\n          done: ['+tasks[0]+']\n        expected: ['+selected.expected.join(', ')+']':'');
  el('reports').replaceChildren();
  for(const [label,fn] of Object.entries(versions)){
    const row=document.createElement('div'), status=document.createElement('b');
    const actual=fn(tasks,new Set(['Répondre au courriel']));
    const pass=selected&&actual.length===selected.expected.length&&actual.every((x,i)=>x===selected.expected[i]);
    status.className=selected?(pass?'pass':'fail'):'';
    status.textContent=selected?(pass?'✓ PASS':'× FAIL'):'En attente';
    row.append(label+'　'+actual.join(' → '),status);
    el('reports').append(row);
  }
  el('verdict').textContent=selected?'La version {version} respecte l’ordre choisi. La taille et la couleur du texte restent à définir.'.replace('{version}',key):'Aucune règle d’ordre n’a encore été définie. Comparez les deux résultats.';
}
document.querySelectorAll('[data-rule]').forEach(btn=>btn.onclick=()=>choose(btn.dataset.rule));
renderList();
choose('B');
