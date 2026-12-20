'use strict';
// A and B are independent experiments. Only D combines aim, drops and streaks.
{
const W=360,H=300,R=5,PAD=76,Y=272,SPEED=195;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const palette=['#fc7660','#ffa756','#ffda79','#70d7b1','#80bffc'];
class Score {
  constructor(policy){this.policy=policy;this.total=0;this.streak=[0,0]}
  slot(ball){return this.policy==='shared'?0:ball}
  hit(ball){
    const points=this.policy==='flat'?10:10*++this.streak[this.slot(ball)];
    this.total+=points;
    return points;
  }
  bounce(ball){this.streak[this.slot(ball)]=0}
}
function sequence(policy){
  const score=new Score(policy);
  const hits=[0,1,0].map(id=>score.hit(id)),total=score.total;
  score.bounce(0);
  return {hits,total,next:score.hit(1)};
}

function board(version,policy='shared'){
  const bricks=[];
  for(let row=0;row<5;row++)for(let col=0;col<8;col++)
    bricks.push({x:10+col*43,y:12+row*20,w:39,h:16,row});
  return {aim:version==='A'||version==='D',multi:version==='B'||version==='D',
    score:new Score(version==='D'?policy:version==='C'?'separate':'flat'),
    mode:'ready',x:180,bricks,balls:[{id:0,x:180,y:Y-R-1,dx:78,dy:-Math.sqrt(SPEED**2-78**2)}],
    drop:null,sparks:[],hits:0};
}
function move(s,x){
  s.x=clamp(x,PAD/2,W-PAD/2);
  if(s.mode==='ready')s.balls[0].x=s.x;
}
function paddle(s,b){
  s.score.bounce(b.id);
  if(s.aim){
    const angle=clamp((b.x-s.x)/(PAD/2),-1,1)*1.07;
    b.dx=SPEED*Math.sin(angle);b.dy=-SPEED*Math.cos(angle);
  }else b.dy=-Math.abs(b.dy);
  b.y=Y-R;
}
function split(s){
  if(s.balls.length!==1)return;
  const b=s.balls[0],id=1-b.id;
  const dx=Math.abs(b.dx)<20?95:-b.dx;
  if(s.score.policy==='separate')s.score.bounce(id);
  s.balls.push({id,x:b.x,y:b.y,dx,dy:-Math.sqrt(SPEED*SPEED-dx*dx)});
}
function step(s,dt){
  if(s.mode!=='run')return;
  for(const b of s.balls){
    const px=b.x,py=b.y;
    b.x+=b.dx*dt;b.y+=b.dy*dt;
    if(b.x<R||b.x>W-R){b.dx=-b.dx;b.x=clamp(b.x,R,W-R)}
    if(b.y<R){b.dy=Math.abs(b.dy);b.y=R}
    if(b.dy>0&&py+R<=Y&&b.y+R>=Y&&Math.abs(b.x-s.x)<=PAD/2+R)paddle(s,b);
    const i=s.bricks.findIndex(t=>b.x+R>t.x&&b.x-R<t.x+t.w&&b.y+R>t.y&&b.y-R<t.y+t.h);
    if(i<0)continue;
    const t=s.bricks.splice(i,1)[0];
    if(px+R<=t.x||px-R>=t.x+t.w){b.dx=-b.dx;b.x=px}
    else {b.dy=-b.dy;b.y=py}
    const points=s.score.hit(b.id);
    s.sparks.push({x:t.x+19,y:t.y,t:.55,points});
    if(s.multi&&!s.drop&&s.balls.length===1&&s.hits%3===0)s.drop={x:t.x+19,y:t.y};
    s.hits++;
  }
  for(const p of s.sparks){p.t-=dt;p.y-=28*dt}
  s.sparks=s.sparks.filter(p=>p.t>0);
  s.balls=s.balls.filter(b=>b.y<H+R);
  if(s.drop){
    s.drop.y+=106*dt;
    if(s.drop.y>=Y-7&&s.drop.y<=Y+8&&Math.abs(s.drop.x-s.x)<=PAD/2+7){split(s);s.drop=null}
    else if(s.drop.y>H+8)s.drop=null;
  }
  if(!s.bricks.length)s.mode='clear';
  else if(!s.balls.length)s.mode='over';
}
if(typeof module!=='undefined')module.exports={Score,sequence,board,step,move,paddle,split};
if(typeof document!=='undefined'){
  let active;
  function mount(v){
    const panel=el('court-'+v),canvas=panel.querySelector('canvas'),ctx=canvas.getContext('2d');
    const button=panel.querySelector('[data-go]'),score=panel.querySelector('[data-score]');
    let policy='shared',s=board(v,policy),last,frame;
    const keys=new Set();
    ctx.scale(2,2);
    function rect(x,y,w,h,r,c){ctx.fillStyle=c;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill()}
    function text(str,x,y,size,c){
      ctx.fillStyle=c;ctx.font='bold '+size+'px system-ui';ctx.textAlign='center';ctx.fillText(str,x,y,305);
    }
    function draw(){
      ctx.fillStyle='#0b1931';ctx.fillRect(0,0,W,H);
      for(let x=12;x<W;x+=18)for(let y=16;y<H;y+=18){
        ctx.fillStyle='#1f3552';ctx.fillRect(x,y,2,2);
      }
      for(const t of s.bricks){
        rect(t.x,t.y,t.w,t.h,4,palette[t.row]);
        rect(t.x+3,t.y+2,t.w-6,2,1,'#ffffff66');
        rect(t.x+2,t.y+12,t.w-4,3,2,'#00000022');
      }
      if(s.mode==='ready'){
        for(let i=1;i<9;i++)rect(s.x+6*i-1,265-13*i,3,3,2,'#ffefa598');
        if(s.multi){rect(43,146,23,23,8,'#64edab');text('+',54,164,21,'#154749')}
        if(s.aim)text('↖    ↑    ↗',s.x,246,16,'#9fe3ff');
        if(v==='C'||v==='D')text('10   20   30',W/2,135,15,'#ffcd78');
      }
      for(const b of s.balls){
        const c=b.id?'#ffae68':'#fcfce2';
        ctx.shadowColor=c;ctx.shadowBlur=10;
        rect(b.x-R,b.y-R,R*2,R*2,R,c);ctx.shadowBlur=0;
      }
      if(s.drop){rect(s.drop.x-10,s.drop.y-10,20,20,6,'#70efb4');text('+',s.drop.x,s.drop.y+6,19,'#10384a')}
      for(const p of s.sparks){ctx.globalAlpha=Math.min(1,3*p.t);text('+'+p.points,p.x,Math.max(16,p.y+9),16,'#fffbd2');ctx.globalAlpha=1}
      rect(s.x-PAD/2,Y,PAD,10,5,'#fffce3');
      rect(s.x-PAD/2+12,Y+2,PAD-24,5,3,'#74d9c5');
      if(['paused','over','clear'].includes(s.mode)){
        rect(12,124,W-24,62,13,'#152d50f5');
        text({paused:'Pause',over:'Plus de balles',clear:'Toutes les briques sont cassées !'}[s.mode],180,162,20,'#fff9d9');
      }
      score.textContent=s.score.total;
      panel.dataset.mode=s.mode;
      panel.dataset.balls=s.balls.length;
      panel.querySelector('[data-balls]').textContent=s.balls.length;
    }
    function sync(){
      button.textContent=s.mode==='run'?'Pause':s.mode==='paused'?'Reprendre':s.mode==='ready'?'Jouer':'Rejouer';
      draw();
    }
    function pause(){if(s.mode==='run'){s.mode='paused';cancelAnimationFrame(frame);keys.clear();sync()}}
    function tick(now){
      if(s.mode!=='run')return;
      let remaining=Math.min(.05,Math.max(0,(now-last)/1000));last=now;
      while(remaining>0&&s.mode==='run'){
        const dt=Math.min(remaining,1/160);
        move(s,s.x+dt*315*(Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft'))));
        step(s,dt);remaining-=dt;
      }
      if(s.mode==='run'){draw();frame=requestAnimationFrame(tick)}else sync();
    }
    function reset(){pause();keys.clear();s=board(v,policy);sync()}
    function toggle(){
      if(s.mode==='run')return pause();
      if(active&&active!==pause)active();
      if(s.mode!=='ready'&&s.mode!=='paused')reset();
      active=pause;s.mode='run';last=performance.now();sync();frame=requestAnimationFrame(tick);
      canvas.focus({preventScroll:true});
    }
    button.onclick=toggle;
    panel.querySelector('[data-reset]').onclick=reset;
    canvas.onclick=toggle;
    canvas.onpointermove=e=>{
      if(s.mode==='paused')return;
      const box=canvas.getBoundingClientRect();
      move(s,(e.clientX-box.left)*W/box.width);draw();
    };
    canvas.onkeydown=e=>{
      if(!['ArrowLeft','ArrowRight','Space'].includes(e.code))return;
      e.preventDefault();
      if(e.code==='Space'){if(!e.repeat)toggle()}else keys.add(e.code);
    };
    canvas.onkeyup=e=>keys.delete(e.code);
    canvas.onblur=()=>keys.clear();
    document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
    sync();
    return next=>{if(next!==policy){policy=next;reset()}};
  }
  for(const v of 'ABC')mount(v);
  const setGame=mount('D');
  const source=el('base').textContent.trimEnd();
  let selected;
  function capture(keep){
    const shared=selected==='shared';
    const result=sequence(selected);
    const rules=[
      '    rules:',
      '      - '+(shared?'Share one streak across both balls. Reset it on any paddle return.':
        'Track a separate streak for each ball. Reset only the returning ball.'),
      '      - Award 10 times the hit number in the streak for each broken brick.',
      '    tests:',
      '      - name: Score after a paddle return',
      '        input: {events: [hit1, hit2, hit1, paddle1, hit2]}',
      '        expected: {awards: ['+[...result.hits,result.next].join(', ')+']}'
    ];
    el('updated').textContent=keep?source.replace('  - Combo','  - name: Combo')+'\n'+rules.join('\n'):source;
    el('decision').textContent=(shared?'Combo partagé':'Par balle')+' · '+result.total+' · '+(keep?'La version principale reprend le comportement à deux balles. La règle de combo et le test du score sont enregistrés. Les variantes restent intactes.':'L’essai se limite à D. La spécification principale ci-dessous ne contient pas encore de règle de combo.');
    el('keep').setAttribute('aria-pressed',String(keep));
    el('local').setAttribute('aria-pressed',String(!keep));
  }
  function choose(policy){
    if(policy===selected)return;
    selected=policy;
    const shared=policy==='shared',result=sequence(policy);
    for(const b of document.querySelectorAll('[data-policy]'))b.setAttribute('aria-pressed',String(b.dataset.policy===policy));
    el('game-policy').textContent=shared?'Combo partagé':'Par balle';
    el('policy-prompt').textContent=shared?'Partage le combo entre les deux balles. Remets-le à zéro dès que l’une d’elles touche la raquette. Pour l’instant, je veux essayer cette règle uniquement dans D.':'Compte un combo par balle. Réinitialise uniquement celui de la balle qui touche la raquette. Pour l’instant, je veux essayer cette règle uniquement dans D.';
    el('trace').replaceChildren();
    [...result.hits,result.total].forEach((points,i)=>{
      const tile=document.createElement(i===3?'strong':'span');
      tile.textContent=i===3?'Score':'Balle '+(i%2+1);
      const b=document.createElement('b');b.textContent=(i===3?'':'+')+points;
      tile.append(b);el('trace').append(tile);
    });
    const expected=shared?10:20;
    const pass=result.next===expected&&result.total===(shared?60:40);
    el('next-hit').textContent='Résultat attendu '+expected+' · +'+result.next+' · '+(pass?'PASS':'FAIL');
    el('next-hit').className=pass?'pass':'fail';
    setGame(policy);capture(false);
  }
  el('keep').onclick=()=>capture(true);
  el('local').onclick=()=>capture(false);
  for(const b of document.querySelectorAll('[data-policy]'))b.onclick=()=>choose(b.dataset.policy);
  choose('shared');
}
}
