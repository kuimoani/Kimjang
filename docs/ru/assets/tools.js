'use strict';
const tabs=[...document.querySelectorAll('[role=tab][aria-controls="commands"]')];
const commands=[...document.querySelectorAll('#commands .code > pre:first-of-type')];
const python=commands.map(p=>p.textContent);
function switchTo(index){
  tabs.forEach((tab,i)=>{
    tab.setAttribute('aria-selected',String(i===index));
    tab.tabIndex=i===index?0:-1;
  });
  el('commands').setAttribute('aria-labelledby',tabs[index].id);
  el('setup').textContent=index===0?'Необходимо установить пакеты Python один раз.':'Проверить Node.js · версия 20 или новее';
  commands.forEach((pre,i)=>{
    pre.textContent=index===0?python[i]:i===0?'node --version':python[i].replace(/^python /,'node ').replace('kjlint.py','kjlint.mjs');
  });
}
tabs.forEach((tab,i)=>{
  tab.onclick=()=>switchTo(i);
  tab.onkeydown=e=>{
    if(!['ArrowRight','ArrowLeft','Home','End'].includes(e.key))return;
    e.preventDefault();
    const target=e.key==='Home'?0:e.key==='End'?1:1-i;
    tabs[target].focus();switchTo(target);
  };
});
