'use strict';
function walkthrough(name, choices, sample, mount, check){
  const root=el(name);
  const parts=node=>key=>node.querySelector('[data-part="'+key+'"]');
  for(const build of root.querySelectorAll('.build')){
    const step=Number(build.closest('section').dataset.index);
    const variant=Number(build.dataset.variant);
    const hint=choices[variant]?.hint;
    if(hint && build.closest('.pair'))build.querySelector('canvas')?.setAttribute('aria-description',hint);
    mount(parts(build),step,variant);
  }
  const buttons=[...root.querySelectorAll('[data-choice]')];
  const initial=el('base').textContent.trimEnd();
  function apply(choice){
    for(const b of buttons)b.setAttribute('aria-pressed',String(Number(b.dataset.choice)===choice));
    el('updated').textContent=initial+(choice<0?'':'\n'+choices[choice].rule);
    el('state').textContent=choice<0?'Décider plus tard':(choice?'B':'A')+' Des règles et des cas ont été ajoutés.';
    check(parts(el('check')),choice);
  }
  buttons.forEach(b=>b.onclick=()=>apply(Number(b.dataset.choice)));
  apply(sample);
}
