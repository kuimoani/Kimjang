'use strict';
const el=id=>document.getElementById(id);
// Keep the trial build usable when the reader defers a permanent rule.
function showResult(summaryId, choice, preview, speed) {
  const setting=el('result-setting'), summary=el(summaryId);
  setting.textContent=(choice ? '' : setting.dataset.trial+' · ')+setting.dataset[preview];
  const text=choice ? (summary.dataset[choice] || summary.dataset.done) : summary.dataset.later;
  summary.textContent=speed ? text.replace('{speed}',speed) : text;
}
const links=[...document.querySelectorAll('aside a[href^="#"]')];
function progress(){
  const range=document.documentElement.scrollHeight-innerHeight;
  el('meter').style.transform='scaleX('+(range>0?scrollY/range:0)+')';
  if(!links.length)return;
  let current=links.filter(link=>el(link.hash.slice(1)).getBoundingClientRect().top<=160).pop()||links[0];
  if(range>0&&scrollY>=range-1)current=links.at(-1);
  if(!current.classList.contains('reading')){
    for(const a of links){
      a.classList.toggle('reading',a===current);
      if(a===current)a.setAttribute('aria-current','location');
      else a.removeAttribute('aria-current');
    }
    revealLink(current);
  }
}
function followAnchor(){
  const a=links.find(link=>link.hash===location.hash);
  if(a)a.closest('details').open=true;
  progress();
  if(a)revealLink(a);
}
window.addEventListener('scroll',progress,{passive:true});
window.addEventListener('resize',progress);
window.addEventListener('load',followAnchor);
window.addEventListener('hashchange',followAnchor);
progress();
// A page has one agent preference. Only the invocation changes, including
// when an interactive example replaces its own blockquote after a choice.
{
  const agents=[
    {id:'codex',name:'Codex',call:'$kimjang'},
    {id:'claude-code',name:'Claude Code',call:'/kimjang'}
  ];
  const key='kimjang.promptAgent';
  const panels=[];
  const prompts=[...document.querySelectorAll('.agent-prompt')];
  const param=new URLSearchParams(location.search).get('agent');
  const incoming=agents.find(agent=>agent.id===param)?.id;
  let useLinks=location.protocol==='file:';
  let current;
  const chooser = document.getElementById('locale');
  if (chooser) {
    chooser.value = document.documentElement.lang;
    chooser.onchange = () => {
      const lang = chooser.value;
      const url = new URL(chooser.selectedOptions[0].dataset.page, location.href);
      url.search = location.search;
      url.hash = location.hash;
      if (useLinks && current) url.searchParams.set('agent', current);
      try { localStorage.setItem('kimjang.lang', lang); } catch {}
      location.assign(url);
    };
    window.addEventListener('pageshow', () => { chooser.value = document.documentElement.lang; });
  }
  function preference(){
    let saved;
    try{saved=localStorage.getItem(key)}
    catch{useLinks=true}
    // A restored page can have an older invocation in its incoming URL.
    return saved||history.state?.[key]||incoming;
  }
  function rememberOnLink(link){
    // Only pass the preference between documentation pages.
    const href=link?.getAttribute('href');
    if(!href||!/^[\w-]+\.html(?:[?#]|$)/.test(href))return;
    const url=new URL(href,location.href);
    url.searchParams.set('agent',current);
    link.setAttribute('href',url.pathname.split('/').pop()+url.search+url.hash);
  }
  // Interactive YAML previews can insert links after the page has loaded.
  document.addEventListener('click',event=>{
    if(useLinks&&current)rememberOnLink(event.target.closest('a[href]'));
  },true);
  function select(id,save=false){
    const agent=agents.find(item=>item.id===id)||agents[0];
    current=id&&agent.id;
    if(save){
      try{localStorage.setItem(key,agent.id)}
      catch{useLinks=true}
      if(useLinks)history.replaceState({...history.state,[key]:agent.id},'');
    }
    if(useLinks&&current)document.querySelectorAll('a[href]').forEach(rememberOnLink);
    for(const {tabs,message,call} of panels){
      for(const tab of tabs){
        const active=tab.dataset.agent===agent.id;
        tab.tabIndex=active?0:-1;
        tab.setAttribute('aria-selected',String(active));
        if(active)message.setAttribute('aria-labelledby',tab.id);
      }
      call.textContent=agent.call;
    }
  }
  if(prompts.length){
    const note=document.createElement('p');
    note.className='prompt-note';
    note.innerHTML='Utilisez <code>$kimjang</code> dans Codex et <code>/kimjang</code> dans Claude Code. Seule la commande change d’un onglet à l’autre.';
    prompts[0].before(note);
  }
  prompts.forEach((box,i)=>{
    const id='agent-prompt-'+(i+1);
    const quote=box.querySelector('blockquote');
    const bar=document.createElement('div');
    bar.className='prompt-tabs';
    bar.setAttribute('role','tablist');
    bar.setAttribute('aria-label','Agent pour le prompt {n}'.replace('{n}',i+1));
    const message=document.createElement('div');
    message.id=id;
    message.className='prompt-message';
    message.setAttribute('role','tabpanel');
    message.tabIndex=0;
    const command=document.createElement('div');
    command.className='prompt-command';
    const call=document.createElement('span');
    call.className='prompt-call';
    command.append(call,' ',quote);
    const icon=document.createElement('span');
    icon.className='prompt-icon';
    icon.setAttribute('aria-hidden','true');
    icon.textContent='>_';
    message.append(icon,command);
    const tabs=agents.map((agent,index)=>{
      const tab=document.createElement('button');
      tab.type='button';
      tab.id=id+'-'+agent.id;
      tab.textContent=agent.name;
      tab.dataset.agent=agent.id;
      tab.setAttribute('role','tab');
      tab.setAttribute('aria-controls',id);
      tab.onclick=()=>select(agent.id,true);
      tab.onkeydown=event=>{
        if(!['ArrowRight','ArrowLeft','Home','End'].includes(event.key))return;
        event.preventDefault();
        const next=event.key==='Home'?0:event.key==='End'?1:1-index;
        tabs[next].click();
        tabs[next].focus();
      };
      bar.append(tab);
      return tab;
    });
    box.append(bar,message);
    panels.push({tabs,message,call});
  });
  // A newly followed link may point to a local file with its own storage.
  if(incoming&&!history.state?.[key]){
    select(incoming,true);
  }else select(preference());
  window.addEventListener('pageshow',()=>select(preference()));
  window.addEventListener('storage',event=>{
    if(event.key===key)select(event.newValue);
  });
}

document.querySelectorAll('.code button[data-copy]').forEach(button=>{
  const original=button.textContent;
  let timer;
  button.onclick=async()=>{
    const source=button.closest('.code').querySelector('pre');
    clearTimeout(timer);
    try{
      await navigator.clipboard.writeText(source.textContent);
      button.textContent='Copié';
    }catch{
      const range=document.createRange();
      range.selectNodeContents(source);
      const selection=window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      button.textContent='Sélectionné · Copiez le texte';
    }
    timer=setTimeout(()=>button.textContent=original,2100);
  };
});

function revealLink(a){
  const menu=a?.closest('.doc-menu');
  if(!menu||!a.offsetHeight||getComputedStyle(menu).position!=='sticky')return;
  const y=a.getBoundingClientRect().top-menu.getBoundingClientRect().top;
  if(y<0||y+a.offsetHeight>menu.clientHeight)menu.scrollTop+=y-menu.clientHeight/2;
}
revealLink(document.querySelector('.doc-menu [aria-current="page"]'));
