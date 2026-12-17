'use strict';
// A fixed step keeps the clock, movement and upgrade checks on the same timeline.
const WIDTH=720, HEIGHT=400, STEP=20, LIMIT=30000;
function makeRun(upgrades=true,scoring=false){
  const s={upgrades, state:'ready', time:0, health:5, shield:0, kills:0,
    gems:0, scoring, points:0, need:3, fast:0, extra:0, clock:0, spawn:650, sequence:0,
    x:360,y:200, facing:1,moving:false,enemies:[],drops:[],bursts:[]};
  for(const [x,y,k] of [[238,152,0],[498,252,1],[550,88,2],[115,282,1],[345,350,0],[362,52,2]])
    s.enemies.push({x,y,k});
  return s;
}
const interval=s=>Math.round(800*Math.pow(.75,s.fast));
const targets=s=>1+s.extra;
function improve(s,choice){
  if(s.state!=='choice'||!['fast','extra'].includes(choice))return false;
  s[choice]++;
  s.gems-=s.need;
  s.need+=3;
  s.state='running';
  return true;
}
function collect(s){
  if(!s.upgrades||s.state!=='running')return;
  s.drops=s.drops.filter(gem=>{
    const dx=s.x-gem.x,dy=s.y-gem.y,d=Math.hypot(dx,dy);
    if(d<=31){s.gems++;if(s.scoring)s.points++;return false}
    if(d<88){gem.x+=dx/d*8;gem.y+=dy/d*8}
    return true;
  });
  if(s.gems>=s.need)s.state='choice';
}
function attack(s,available){
  s.clock+=STEP;
  if(s.clock<interval(s))return 0;
  s.clock-=interval(s);
  return Math.min(available,targets(s));
}
function spawn(s){
  const i=s.sequence++, k=i%3;
  const a=(i*2.39996+.17)%(Math.PI*2);
  const u=Math.cos(a),v=Math.sin(a);
  const r=Math.min((WIDTH/2+14)/Math.abs(u),(HEIGHT/2+14)/Math.abs(v));
  s.enemies.push({x:WIDTH/2+u*r,y:HEIGHT/2+v*r,k});
  s.spawn+=Math.max(285,850-s.time*.019);
}
function step(s,dx=0,dy=0){
  if(s.state!=='running')return;
  s.time+=STEP;
  s.shield=Math.max(0,s.shield-STEP);
  s.bursts=s.bursts.filter(b=>(b.age+=STEP)<300);
  const strength=Math.max(1,Math.hypot(dx,dy));
  s.x=Math.min(WIDTH-19,Math.max(19,s.x+dx*3.6/strength));
  s.y=Math.min(HEIGHT-19,Math.max(26,s.y+dy*3.6/strength));
  s.moving=!!(dx||dy);
  if(dx)s.facing=Math.sign(dx);
  s.spawn-=STEP;
  if(s.spawn<=0)spawn(s);
  const distance=e=>Math.hypot(s.x-e.x,s.y-e.y);
  for(const e of s.enemies){
    const d=Math.max(1,distance(e)),speed=(34+e.k*8+s.time*.00085)*STEP/1000;
    e.x+=(s.x-e.x)*speed/d;e.y+=(s.y-e.y)*speed/d;
  }
  const count=attack(s,s.enemies.length);
  if(count){
    s.enemies.sort((a,b)=>distance(a)-distance(b));
    for(const e of s.enemies.splice(0,count)){
      s.bursts.push({x:e.x,y:e.y,fromX:s.x,fromY:s.y,age:0});
      s.kills++;
      if(s.upgrades)s.drops.push({x:Math.max(12,Math.min(WIDTH-12,e.x)),y:Math.max(12,Math.min(HEIGHT-12,e.y))});
    }
  }
  if(!s.shield&&s.enemies.some(e=>distance(e)<26)){
    s.health--;s.shield=2300;
    s.enemies=s.enemies.filter(e=>distance(e)>=36);
  }
  if(!s.health)s.state='lost';
  else if(s.time>=LIMIT)s.state='won';
  else collect(s);
}
// Keep the indicated number of targets available at each attack, without movement.
function experiment(choice,available){
  const s=makeRun();s.state='choice';s.gems=s.need;
  improve(s,choice);
  const hits=[];
  for(let time=STEP;time<=2400;time+=STEP){
    const n=attack(s,available);
    if(n)hits.push({time,n});
  }
  return {hits,total:hits.reduce((sum,b)=>sum+b.n,0)};
}
function pauseTrial(choice){
  const s=makeRun();s.state='running';s.gems=2;s.drops=[{x:s.x,y:s.y}];
  step(s);
  const snapshot=JSON.stringify(s);
  for(let t=0;t<2000;t+=STEP)step(s,1,0);
  const frozen=s.state==='choice'&&JSON.stringify(s)===snapshot;
  const resumed=improve(s,choice);
  const before=s.time;
  step(s,1,0);
  return {frozen,resumed:resumed&&s.state==='running'&&s.time===before+STEP};
}
// Drive the worked example with the same pickup and spending logic as the final game.
function scoreTrial(choice){
  const s=makeRun(true,true);
  const values=()=>[s.gems,s.points];
  s.state='running';
  function pickup(){
    s.drops.push({x:s.x,y:s.y});
    step(s);
  }
  pickup();pickup();pickup();
  const before=values();
  improve(s,choice);
  const spent=values();
  pickup();
  return [before,spent,values()];
}
if(typeof module!=='undefined')module.exports={scoreTrial,makeRun,step,attack,improve,experiment,pauseTrial,targets,interval,STEP,LIMIT};

if(typeof document!=='undefined'){
  const circle=Math.PI*2;
  function oval(c,x,y,rx,ry,color,angle=0){
    c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,angle,0,circle);c.fill();
  }
  function shape(c,d,color){
    c.fillStyle=color;c.fill(new Path2D(d));
  }
  function shine(c,x,y,r,color){
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);g.addColorStop(1,'transparent');
    oval(c,x,y,r,r,g);
  }
  function star(c,x,y,r,color){
    c.save();c.translate(x,y);c.scale(r,r);
    shape(c,'M0 -1 Q.12 -.1 .8 0 Q.1 .12 0 1 Q-.1 .12 -.8 0 Q-.12 -.1 0 -1',color);
    c.restore();
  }
  function forest(){
    const bg=document.createElement('canvas');
    bg.width=WIDTH*2;bg.height=HEIGHT*2;
    const c=bg.getContext('2d');c.scale(2,2);
    const g=c.createRadialGradient(355,180,12,360,200,399);
    g.addColorStop(0,'#317467');g.addColorStop(.7,'#174d49');g.addColorStop(1,'#102934');
    c.fillStyle=g;c.fillRect(0,0,WIDTH,HEIGHT);
    let seed=9084;
    const rand=()=>((seed=seed*16807%2147483647)/2147483647);
    for(let i=0;i<380;i++){
      const x=rand()*WIDTH,y=rand()*HEIGHT;
      oval(c,x,y,3+rand()*24,2+rand()*5,i%2?'#092e351d':'#86c8850d');
      if(i%3)continue;
      for(let j=-1;j<=1;j++)oval(c,x+j*3,y,1.25,2+rand()*2,'#85d3954a',j*.6);
    }
    for(let layer=0;layer<3;layer++){
      for(let i=0;i<95;i++){
        const x=rand()*WIDTH,y=rand()*HEIGHT;
        const d=(i%3?18:22)-layer*13+rand()*18;
        const cx=i%3?x:(i%2?d:WIDTH-d),cy=i%3?(i%2?d:HEIGHT-d):y;
        oval(c,cx,cy,25,21,['#18473f','#11373a','#0c2630'][layer]);
        for(let j=0;j<12;j++){
          const angle=rand()*circle,r=rand()*22;
          oval(c,cx+r*Math.cos(angle),cy+r*Math.sin(angle),4+rand()*6,4,
            ['#30664f','#185244','#103e3e'][layer],angle);
        }
        if(!layer&&i%3===0){
          for(let j=0;j<3;j++)oval(c,cx+j*6,cy+rand()*9,2,2,'#f1ad73');
        }
      }
    }
    for(let i=0;i<63;i++){
      const x=rand()*WIDTH,y=rand()*HEIGHT;
      shine(c,x,y,9,'#efff973a');oval(c,x,y,1,1,'#e5ef93b0');
    }
    return bg;
  }
  const trees=forest();
  function shadow(c,x,y){oval(c,x,y+14,16,5,'#08243386')}
  function hero(c,s,t){
    shadow(c,s.x,s.y);
    c.save();c.translate(s.x,s.y+Math.sin(t*12)*(s.moving?3:1));c.scale(s.facing,1);
    shine(c,0,0,48,'#fcff94a0');
    if(s.shield){c.strokeStyle='#ffac75';c.lineWidth=2;c.beginPath();c.arc(0,0,24,0,circle);c.stroke()}
    for(const side of [-1,1])oval(c,side*6,13+Math.sin(t*17)*side*(s.moving?3:0),4,4,'#392d2b');
    shape(c,'M-5 1 Q-15 -5 -30 2 L-23 5 L-28 9 Q-16 12 -5 7','#f46a34');
    oval(c,0,7,12,8,'#128879');oval(c,0,4,13,5,'#ff8235');
    oval(c,0,-6,16,13,'#e9c689');oval(c,0,-8,16,13,'#fff7cf');
    for(const side of [-1,1]){
      oval(c,side*6+2,-7,2.1,3.2,'#251f2b');oval(c,side*10+1,-3,2.6,1.5,'#ffae86');
    }
    shape(c,'M-1 -18 Q-15 -15 -16 -29 Q-3 -30 0 -22 Q3 -37 19 -34 Q17 -20 2 -20 L2 -17Z','#99d750');
    shape(c,'M1 -22 Q6 -36 19 -34 Q10 -31 1 -22 M-2 -21 Q-7 -28 -16 -29 Q-4 -31 -2 -21','#d6fa70');
    star(c,25*Math.cos(t*3),20*Math.sin(t*3),6,'#fff89e');c.restore();
  }
  function enemy(c,e,t){
    shadow(c,e.x,e.y);c.save();c.translate(e.x,e.y+Math.sin(t*4+e.k)*2);
    shape(c,'M-13 -4 L-14 -17 L-4 -10 L5 -10 L14 -17 L13 -3 Q19 7 12 14 L6 11 L0 15 L-6 11 L-12 14 Q-18 6 -13 -4','#261e42');
    oval(c,0,-1,14,11,['#6d4b9b','#994888','#554597'][e.k]);oval(c,0,2,11,8,'#362449');
    for(const side of [-1,1]){
      oval(c,side*4,2,1.9,3,'#ffd886',side*.4);oval(c,side*11,-10,2,4,'#ed86a8',-side*.6);
    }
    c.restore();
  }
  function draw(c,s){
    c.drawImage(trees,0,0,WIDTH,HEIGHT);
    const t=s.time/1000;
    for(const g of s.drops){
      c.save();c.translate(g.x,g.y+Math.sin(t*5+g.x)*2);
      shine(c,0,0,19,'#8affffce');shape(c,'M0 -10 L7 0 L0 10 L-7 0Z','#10e1df');
      shape(c,'M-7 0 L0 -10 L1 0Z','#efffff');shape(c,'M1 0 L7 0 L0 10Z','#069bc8');
      c.restore();
    }
    for(const e of s.enemies)enemy(c,e,t);
    for(const b of s.bursts){
      const p=b.age/300;c.save();c.globalAlpha=1-p;
      c.beginPath();c.moveTo(b.fromX,b.fromY);c.lineTo(b.x,b.y);
      c.lineWidth=7;c.strokeStyle='#fbbe4c77';c.stroke();
      c.lineWidth=2;c.strokeStyle='#fffca5';c.stroke();
      for(let i=0;i<7;i++)star(c,b.x+Math.cos(i*circle/7)*p*44,b.y+Math.sin(i*circle/7)*p*44,6,'#fff896');
      star(c,b.x,b.y,20,'#fffad1');c.restore();
    }
    hero(c,s,t);
    const label={lost:'Inténtalo de nuevo',won:'Sobreviviste 30 segundos.',paused:'Pausa'}[s.state];
    if(label){
      c.fillStyle='#061f29a1';c.fillRect(0,0,WIDTH,HEIGHT);c.fillStyle='#fff9db';
      c.font='bold 34px sans-serif';c.textAlign='center';c.fillText(label,360,210,600);
    }
  }
  const games=[];
  function setup(id,upgrades,scoring=false){
    const box=el(id),q=selector=>box.querySelector(selector);
    const canvas=q('canvas'),c=canvas.getContext('2d');
    c.scale(2,2);
    const toggle=q('.toggle'),modal=q('.decision'),stats=q('.stats'),score=q('.score');
    const keys=new Set();
    let s=makeRun(upgrades,scoring),drag=null,previous=0,rest=0,frame=0;
    function refresh(){
      draw(c,s);
      score.textContent='♥ '+s.health+' / 5　'+((LIMIT-s.time)/1000).toFixed(1)+' s　'+'Bajas '+s.kills+(upgrades?'　◆ '+s.gems+' / '+s.need:'')+(scoring?'　Puntos '+s.points:'');
      const picking=s.state==='choice';
      modal.hidden=!picking;
      toggle.disabled=picking;
      toggle.textContent=({ready:'Iniciar partida',running:'Pausa',paused:'Continuar',won:'Volver a jugar',lost:'Volver a jugar',choice:'Elegir una actualización'})[s.state];
      stats.textContent='Intervalo {ms} ms · Máx. {n} objetivos'.replace('{ms}',interval(s)).replace('{n}',targets(s));
      if(picking){
        q('[data-up="fast"] span').textContent=interval(s)+' → '+interval({...s,fast:s.fast+1})+' ms';
        q('[data-up="extra"] span').textContent=targets(s)+' → '+(targets(s)+1);
        q('[data-up="fast"]').focus({preventScroll:true});
      }
    }
    function clearInput(){keys.clear();drag=null}
    function pause(){
      if(s.state!=='running')return;
      cancelAnimationFrame(frame);clearInput();s.state='paused';refresh();
    }
    function tick(now){
      rest+=Math.max(0,Math.min(200,now-previous));previous=now;
      if(rest<STEP){frame=requestAnimationFrame(tick);return}
      while(rest>=STEP&&s.state==='running'){
        rest-=STEP;
        let dx=Number(keys.has('arrowright')||keys.has('d'))-Number(keys.has('arrowleft')||keys.has('a'));
        let dy=Number(keys.has('arrowdown')||keys.has('s'))-Number(keys.has('arrowup')||keys.has('w'));
        if(drag){dx=(drag.x-s.x)/3.6;dy=(drag.y-s.y)/3.6}
        step(s,dx,dy);
      }
      refresh();
      if(s.state==='running')frame=requestAnimationFrame(tick);
      else clearInput();
    }
    function run(){
      games.forEach(other=>{if(other!==pause)other()});
      cancelAnimationFrame(frame);clearInput();
      s.state='running';previous=performance.now();rest=0;
      refresh();canvas.focus({preventScroll:true});
      frame=requestAnimationFrame(tick);
    }
    function start(){s=makeRun(upgrades,scoring);run()}
    toggle.onclick=()=>{
      if(s.state==='running')pause();
      else if(s.state==='paused')run();
      else if(s.state!=='choice')start();
    };
    q('.restart').onclick=start;
    for(const b of box.querySelectorAll('[data-up]')){
      b.onclick=()=>{if(improve(s,b.dataset.up))run()};
    }
    canvas.addEventListener('keydown',e=>{
      const key=e.key.toLowerCase();
      if(!['arrowleft','arrowright','arrowup','arrowdown','w','a','s','d',' '].includes(key))return;
      e.preventDefault();
      if(key===' '){if(!e.repeat)toggle.click();return}
      keys.add(key);
    });
    canvas.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
    canvas.addEventListener('blur',clearInput);
    function point(e){
      const r=canvas.getBoundingClientRect();
      drag={x:(e.clientX-r.left)*WIDTH/r.width,y:(e.clientY-r.top)*HEIGHT/r.height};
    }
    canvas.onpointerdown=e=>{
      if(s.state!=='running'||!e.isPrimary)return;
      canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);point(e);
    };
    canvas.onpointermove=e=>{if(e.isPrimary&&drag)point(e)};
    canvas.onlostpointercapture=()=>{drag=null};
    window.addEventListener('blur',pause);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
    games.push(pause);refresh();
  }
  setup('basic',false);setup('enhanced',true);setup('final-grove',true,true);
  const sample=scoreTrial('fast');
  document.querySelectorAll('.score-check tbody tr').forEach((row,i)=>{
    row.cells[1].textContent=sample[i][0];
    row.cells[2].textContent=sample[i][1];
  });
  function compare(available){
    for(const b of document.querySelectorAll('[data-count]'))
      b.setAttribute('aria-pressed',String(+b.dataset.count===available));
    const results=['fast','extra'].map(choice=>{
      const res=experiment(choice,available),row=el(choice);
      row.querySelector('b').textContent=String(res.total);
      const lane=row.querySelector('.lane');
      lane.replaceChildren();
      for(const hit of res.hits){
        const dot=document.createElement('i');
        dot.style.left=(hit.time/24)+'%';
        dot.textContent=hit.n===1?'✦':'✦✦';
        lane.append(dot);
      }
      return res.total;
    });
    el('insight').textContent=available===1?
      'Bajas extra con ataque rápido — {n}. No hay segundo objetivo.'.replace('{n}',(results[0]-results[1])):
      'Bajas extra con varios objetivos — {n}. Cada ataque alcanza a dos enemigos.'.replace('{n}',(results[1]-results[0]));
  }
  for(const b of document.querySelectorAll('[data-count]'))b.onclick=()=>compare(+b.dataset.count);
  compare(2);
  const checks=el('checks');
  function verify(){
    checks.replaceChildren();
    const a=pauseTrial('fast'),b=pauseTrial('extra');
    for(const [label,left,right] of [
      ['Comprobación','Ataque rápido','Varios objetivos'],
      ['El estado permanece congelado durante dos segundos.',a.frozen,b.frozen],
      ['El temporizador se reanuda inmediatamente después de la selección.',a.resumed,b.resumed],
      ['1 enemigo · Esperado 4 / 3',experiment('fast',1).total===4,experiment('extra',1).total===3],
      ['2 enemigos · Esperado 4 / 6',experiment('fast',2).total===4,experiment('extra',2).total===6]
    ]){
      const row=document.createElement('div');
      const name=document.createElement('span');name.textContent=label;row.append(name);
      for(const value of [left,right]){
        const v=document.createElement('b');
        if(typeof value==='string')v.textContent=value;
        else{v.textContent=value?'PASS':'FAIL';v.className=value?'pass':'fail'}
        row.append(v);
      }
      checks.append(row);
    }
  }
  verify();
  el('grove-retest').onclick=()=>{
    const results=['fast','extra'].map(pauseTrial);
    const passed=results.every(result=>result.frozen&&result.resumed);
    const proof=el('pause-proof');
    proof.className=passed?'pass':'fail';
    proof.textContent=results.map((r,i)=>(i?'Varios objetivos':'Ataque rápido')+' · 2 s · '+
      (r.frozen&&r.resumed?'PASS':'FAIL')).join('\n');
    verify();
  };
}
