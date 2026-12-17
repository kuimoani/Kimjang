'use strict';
const inks={r:['Rouge','#f55543'],d:['Cramoisi','#a63242'],y:['Jaune','#ffcd48'],g:['Vert','#258364'],b:['Bleu','#4775d3'],k:['Encre','#243044'],'.':['Gomme','']};
const berry=".................g.gg......g.gg.........gggg......rrrgrrr.....rrrrryd.....rrryrrd.....ryrrryd......rryrd........rrd..........d..................";
const cells=12;
class History {
  constructor(unit,picture){
    this.unit=unit;
    this.picture=picture;
    this.past=[];
    this.future=[];
  }
  // Store both cell boundaries and stroke boundaries so the reader can
  // change the undo unit without discarding their drawing or edit history.
  change(indices,color){
    const states=[];
    for(const i of indices){
      if(this.picture[i]===color)continue;
      states.push(this.picture);
      this.picture=this.picture.slice(0,i)+color+this.picture.slice(i+1);
    }
    if(!states.length)return;
    this.past.push({id:Symbol(),states});
    this.future.length=0;
  }
  replace(picture){
    if(this.picture===picture)return;
    this.past.push({id:Symbol(),states:[this.picture]});
    this.picture=picture;
    this.future.length=0;
  }
  count(stack){
    return this.unit==='stroke'?stack.length:stack.reduce((n,group)=>n+group.states.length,0);
  }
  transfer(from,to){
    const group=from.at(-1);
    if(!group)return;
    if(to.at(-1)?.id!==group.id)to.push({id:group.id,states:[]});
    const reverse=to.at(-1).states;
    do{
      reverse.push(this.picture);
      this.picture=group.states.pop();
    }while(this.unit==='stroke'&&group.states.length);
    if(!group.states.length)from.pop();
  }
  undo(){this.transfer(this.past,this.future)}
  redo(){this.transfer(this.future,this.past)}
}
function line(start,end){
  const x=start%cells,y=Math.floor(start/cells);
  const dx=end%cells-x,dy=Math.floor(end/cells)-y;
  const count=Math.max(Math.abs(dx),Math.abs(dy),1);
  return Array.from({length:count+1},(_,i)=>Math.round(y+i*dy/count)*cells+Math.round(x+i*dx/count));
}
const demoLine=[62,63,64,65,66];
function assess(unit){
  const before=berry,h=new History(unit,before);
  h.change(demoLine,'b');
  h.undo();
  const count=demoLine.filter(i=>h.picture[i]==='r').length;
  h.redo();
  const restored=h.picture===before.slice(0,62)+'bbbbb'+before.slice(67);
  h.undo();h.change([0],'g');
  const branch=h.picture;
  const cleared=h.future.length===0;
  h.redo();
  return [count,restored,cleared&&h.picture===branch];
}
function startEditor(){
  let first=berry,versions=[];
  const all=()=>[el('cells'),el('stroke')];
  const color=['b','b','r'];
  const art=new History('stroke',berry);
  const preview=el('art-preview');
  function renderArt(){
    paint(el('artwork'),art.picture);
    el('undo-art').disabled=!art.past.length;
    el('redo-art').disabled=!art.future.length;
    const ctx=preview.getContext('2d');
    ctx.clearRect(0,0,384,384);
    for(let i=0;i<art.picture.length;i++){
      const hex=inks[art.picture[i]][1];
      if(!hex)continue;
      ctx.fillStyle=hex;
      ctx.fillRect((i%12)*32,Math.floor(i/12)*32,32,32);
    }
  }
  function loadArt(picture){
    art.replace(picture);
    renderArt();
  }
  el('undo-art').onclick=()=>{art.undo();renderArt()};
  el('redo-art').onclick=()=>{art.redo();renderArt()};
  el('empty-art').onclick=()=>loadArt('.'.repeat(144));
  el('berry-art').onclick=()=>loadArt(berry);
  el('save-art').onclick=()=>{
    const link=document.createElement('a');
    link.href=preview.toDataURL('image/png');
    link.download='pixel-art.png';
    link.click();
  };
  function refresh(){
    renderArt();
    paint(el('first'),first);
    all().forEach((node,i)=>paint(node,versions[i].picture));
    el('undo').disabled=versions.every(h=>!h.past.length);
    el('redo').disabled=versions.every(h=>!h.future.length);
    el('edits').textContent=versions.map((h,i)=>(i?'B':'A')+'　Undo × '+h.count(h.past)+' · Redo × '+h.count(h.future)).join('　 /　 ');
  }
  function reset(fromDemo){
    versions=['cell','stroke'].map(unit=>new History(unit,fromDemo?berry:first));
    if(fromDemo)versions.forEach(h=>h.change(demoLine,'b'));
    refresh();
  }
  function paint(node,picture,preview=null,ink=null){
    const ctx=node.getContext('2d');
    for(let i=0;i<144;i++){
      const x=i%12,y=Math.floor(i/12);
      const c=preview?.has(i)?ink:picture[i];
      ctx.fillStyle=inks[c][1]||((x+y)%2?'#f3f4e9':'#fffffa');
      ctx.fillRect(x*30,y*30,30,30);
      ctx.strokeStyle='#23352c20';ctx.lineWidth=1;
      ctx.strokeRect(x*30+.5,y*30+.5,30,30);
    }
    if(node.matches(':focus-visible')){
      const i=Number(node.dataset.focus||0);
      ctx.strokeStyle='#171d33';ctx.lineWidth=3;
      ctx.strokeRect(i%12*30+2,Math.floor(i/12)*30+2,26,26);
    }
  }
  for(const [i,id] of ['colors1','colors2','colors3'].entries()){
    for(const [key,[name,hex]] of Object.entries(inks)){
      const btn=document.createElement('button');
      btn.title=name;btn.setAttribute('aria-label',name);btn.setAttribute('aria-pressed',String(key===color[i]));
      if(hex)btn.style.backgroundColor=hex;else btn.textContent=name;
      btn.onclick=()=>{
        color[i]=key;
        for(const b of el(id).children)b.setAttribute('aria-pressed',String(b===btn));
      };
      el(id).append(btn);
    }
  }
  let active=null;
  for(const node of [el('first'),...all(),el('artwork')]){
    const group=node.id==='first'?0:node.id==='artwork'?2:1;
    const commit=(path,ink)=>{
      if(group===2)art.change(path,ink);
      else if(group===1)versions.forEach(h=>h.change(path,ink));
      else first=Array.from(first,(c,i)=>path.has(i)?ink:c).join('');
      refresh();
    };
    const locate=e=>{
      const r=node.getBoundingClientRect();
      const cell=p=>Math.max(0,Math.min(11,Math.floor(12*p)));
      return cell((e.clientX-r.left)/r.width)+12*cell((e.clientY-r.top)/r.height);
    };
    const move=e=>{
      if(active?.id!==e.pointerId)return;
      const next=locate(e);
      line(active.last,next).forEach(i=>active.path.add(i));
      active.last=next;
      if(group===2)paint(node,art.picture,active.path,active.ink);
      else if(group===1)all().forEach((n,i)=>paint(n,versions[i].picture,active.path,active.ink));
      else paint(node,first,active.path,active.ink);
    };
    node.onpointerdown=e=>{
      if(e.button!==0||active)return;
      node.setPointerCapture(e.pointerId);
      active={id:e.pointerId,path:new Set(),last:locate(e),ink:color[group]};
      move(e);
    };
    node.onpointermove=move;
    node.onpointerup=e=>{
      if(active?.id!==e.pointerId)return;
      move(e);commit(active.path,active.ink);active=null;
    };
    node.onlostpointercapture=node.onpointercancel=e=>{
      if(active?.id===e.pointerId){active=null;refresh()}
    };
    node.onfocus=node.onblur=refresh;
    node.onkeydown=e=>{
      let i=Number(node.dataset.focus||0);
      if(!['ArrowRight','ArrowLeft','ArrowUp','ArrowDown',' '].includes(e.key))return;
      e.preventDefault();
      if(e.key===' ')return commit(new Set([i]),color[group]);
      if(e.key==='ArrowRight'&&i%12<11)i++;
      if(e.key==='ArrowLeft'&&i%12>0)i--;
      if(e.key==='ArrowDown'&&i<132)i+=12;
      if(e.key==='ArrowUp'&&i>=12)i-=12;
      node.dataset.focus=i;refresh();
    };
  }
  el('blank').onclick=()=>{first='.'.repeat(144);refresh()};
  el('berry').onclick=()=>{first=berry;refresh()};
  el('import').onclick=()=>reset(false);
  el('sample').onclick=()=>reset(true);
  for(const op of ['undo','redo'])el(op).onclick=()=>{versions.forEach(h=>h[op]());refresh()};
  function choose(pick){
    if(pick)art.unit=pick;
    const side=art.unit==='cell'?'a':'b';
    showResult('paint-now',pick?side:'',side);
    const each=pick==='cell';
    el('decision-request').textContent=pick
      ? 'Avec Undo, rétablis les couleurs d’origine pour {unit}. Si je peins une autre case après l’annulation, vide l’historique de Redo.'.replace('{unit}',each?'la dernière case modifiée uniquement':'tout le dernier trait')
      : 'Je vais encore essayer les deux versions. N’ajoute pas encore de règles ni de scénarios pour l’historique des modifications.';
    const expected=[each?1:5,true,true];
    const rule=each?'Undo the last changed cell.':'Undo all cells changed in one pointer stroke.';
    const spec=[
      '    rules:','      - '+rule,
      '      - Redo restores the last edit undone.',
      '      - Discard redo history when a new edit changes the picture.',
      '    cases:',
      '      - name: Restore previous colors',
      '        given: Five red cells in a row.',
      '        when: Paint all five blue in one stroke and undo once.',
      '        then: '+(each?'Only the last cell is red.':'All five cells are red.'),
      '      - name: Branch after undo',
      '        given: An edit was undone.',
      '        when: Paint a different cell and try to redo.',
      '        then: The new picture stays unchanged.'
    ];
    el('updated').textContent=el('base').textContent.trimEnd()+(pick?'\n'+spec.join('\n'):'');
    document.querySelectorAll('[data-pick]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.pick===pick)));
    // Replay the same input against an isolated copy. Never change the canvas or history.
    const wrong=each?'stroke':'cell';
    const output=el('repair-output');
    function replay(fixed){
      const before=assess(wrong)[0];
      const after=assess(pick)[0];
      const result=n=>n+' · '+(n===expected[0]?'PASS':'FAIL');
      const lines=['Cases rétablies · Résultat attendu '+expected[0],
        'Avant correction  '+result(before)];
      if(fixed)lines.push('Après correction  '+result(after));
      output.textContent=pick?lines.join('\n'):'Choisissez ci-dessus ce que la commande Annuler doit rétablir pour reproduire l’erreur.';
      output.className=pick?(fixed&&after===expected[0]?'pass':'fail'):'';
      el('repair-run').disabled=!pick||fixed;
      el('repair-reset').disabled=!pick||!fixed;
    }
    el('repair-run').onclick=()=>replay(true);
    el('repair-reset').onclick=()=>replay(false);
    replay(false);
    const values=['cell','stroke'].map(assess);
    el('checks').replaceChildren();
    ['Cases redevenues rouges après Undo','Les cinq cellules sont-elles toutes bleues après Redo ?','La nouvelle modification a-t-elle vidé l’historique de Redo ?'].forEach((label,i)=>{
      const row=document.createElement('div');
      const fmt=n=>typeof n==='number'?String(n):n?'Oui':'Non';
      row.textContent=label+' · Attendu '+(pick?fmt(expected[i]):'En attente');
      values.forEach((actual,j)=>{
        const span=document.createElement('b');
        const ok=actual[i]===expected[i];
        span.className=pick?(ok?'pass':'fail'):'';
        span.textContent=(j?'B':'A')+'　'+fmt(actual[i])+(pick?(ok?' · PASS':' · FAIL'):'');
        row.append(span);
      });
      el('checks').append(row);
    });
  }
  document.querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>choose(b.dataset.pick));
  reset(true);choose('stroke');
}
if(typeof document!=='undefined')startEditor();
if(typeof module!=='undefined')module.exports={History,line,assess,berry};
