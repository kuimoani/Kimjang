'use strict';
{
let active;
const liftSpeeds=[165,224];
// Canvas y increases downward. A tap replaces the current vertical velocity.
function afterTap(previousVelocity, speed){return -speed}

function mount(el,iteration,variant){
  const canvas=el('flight'), g=canvas.getContext('2d');
  const cat=new Image();
  cat.src=new URL('flappy-cat.png',document.querySelector('link[rel=icon]').href);
  const ink='#14392e', W=550,H=380, x=104, gap=149;
  const heights=[190,145,213,242,158,120,186,220];

  const records=[0,0];
  let lift=liftSpeeds[variant];
  let y,velocity,state,distance,score,frame,last;
  g.scale(2,2);
  function rect(x,y,w,h,color,r=0){
    g.fillStyle=color;
    g.beginPath();g.roundRect(x,y,w,h,r);g.fill();
  }
  function oval(x,y,rx,ry,color){
    g.fillStyle=color;g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.fill();
  }
  function label(str,x,y,size,color){
    g.fillStyle=color;g.font='bold '+size+'px "Segoe UI",Arial';g.textAlign='center';g.fillText(str,x,y,240);
  }
  function gate(i){
    return {left:380+i*220-distance, mid:heights[i%heights.length]};
  }
  function landscape(){
    const sky=g.createLinearGradient(0,0,0,H);
    const sunset=iteration===3;
    sky.addColorStop(0,sunset?'#755da7':'#85cbe7');sky.addColorStop(.87,sunset?'#ffae72':'#fff0c8');
    g.fillStyle=sky;g.fillRect(0,0,W,H);
    oval(421,sunset?221:85,44,44,'#ffea99');
    for(let i=0;i<4;i++){
      const cx=(i*188+130+(distance*.12%752)*-1+752)%752-94, cy=59+i%3*38;
      rect(cx-46,cy,94,17,'#fff9e7',10); oval(cx-7,cy,20,20,'#fff9e7');oval(cx+14,cy,15,12,'#fff9e7');
    }
    for(let k=0;k<3;k++){
      g.fillStyle=['#a7c6a9','#70ae8c','#47886a'][k];g.beginPath();g.moveTo(0,H);
      for(let i=0;i<=W;i+=3){
        const u=i+distance*(.14+.11*k);
        g.lineTo(i,295+k*32+Math.sin(u/52+k*3)*28+Math.cos(u/23)*7);
      }
      g.lineTo(W,H);g.fill();
    }
  }
  function drawGate(i){
    const {left,mid}=gate(i);
    const top=mid-gap/2, bottom=mid+gap/2;
    for(const [end,dir] of [[top,-1],[bottom,1]]){
      g.save();g.translate(left,end);g.scale(1,dir);
      rect(0,0,32,410,ink,7);rect(3,3,26,408,'#ff7650',5);
      for(let j=8;j<H;j+=36){
        g.fillStyle='#ffe7a7';g.beginPath();g.moveTo(3,j);g.lineTo(29,j+13);
        g.lineTo(29,j+27);g.lineTo(3,j+14);g.fill();
      }
      rect(0,0,32,8,ink,4);
      g.restore();
    }
    if(i>=score)label('✦',left+16,mid+8,28,'#fffef1');
  }
  function draw(){
    landscape();
    for(let i=Math.max(0,score-1);i<score+3;i++)drawGate(i);
    g.save();g.translate(x,y);g.rotate(Math.max(-.36,Math.min(.5,velocity/600)));
    if(cat.naturalWidth)g.drawImage(cat,-37,-20,60,40);
    else oval(0,0,19,9,'#fc5639');
    g.restore();
    rect(14,14,68,34,ink,17);label(String(score),48,38,19,'white');
    if(state!=='playing'){
      rect(147,138,256,102,'#12362e',18);
      label({ready:'Bereit?',over:'Spiel vorbei',paused:'Pause'}[state],275,179,23,'#fffdf5');
      label(state==='paused'?'Klicken zum Fortsetzen':state==='ready'?'Klick oder Leertaste':'Zum Neustart klicken',275,210,16,'#bde6bf');
    }
  }
  function sync(){
    el('score').textContent='Punkte '+score+(iteration>=2?' · Rekord '+records[variant]:'');
    el('start').textContent=state==='ready'?'Start':state==='over'?'Neustart':'Neustart';
    el('pause').disabled=state==='ready'||state==='over';
    el('pause').textContent=state==='paused'?'Weiter':'Pause';
    draw();
  }
  function reset(){
    cancelAnimationFrame(frame);
    y=190;velocity=distance=score=0;state='ready';sync();
  }
  function update(dt){
    velocity+=630*dt;
    y+=velocity*dt;
    distance+=111*dt;
    const {left,mid}=gate(score);
    if(y<12||y>H-12||(left<x+20 && left+32>x-20 && Math.abs(y-mid)>gap/2-11)){
      state='over';sync();return;
    }
    if(left+32<=x-20){score++;if(iteration>=2)records[variant]=Math.max(score,records[variant]);sync()}
  }
  function tick(time){
    if(state!=='playing')return;
    let delta=Math.min(.06,(time-last)/1000);
    last=time;
    while(delta>0&&state==='playing'){const dt=Math.min(delta,1/120);update(dt);delta-=dt}
    draw();
    if(state==='playing')frame=requestAnimationFrame(tick);
  }
  function run(){
    if(active && active!==stop)active();
    active=stop;
    state='playing';last=performance.now();sync();frame=requestAnimationFrame(tick);
  }
  function tap(){
    if(state==='paused'){run();return}
    if(state==='over')reset();
    velocity=afterTap(velocity,lift);
    if(state==='ready')run();
  }
  function pause(){
    if(state==='playing'){state='paused';cancelAnimationFrame(frame);sync()}
    else if(state==='paused')run();
  }
  function stop(){if(state==='playing')pause()}
  canvas.onclick=()=>{canvas.focus({preventScroll:true});tap()};
  el('start').onclick=()=>{reset();tap();canvas.focus({preventScroll:true})};
  el('pause').onclick=()=>{pause();canvas.focus({preventScroll:true})};
  canvas.addEventListener('keydown',e=>{
    if(e.code!=='Space'||e.target.matches('button,a,input,select,textarea'))return;
    e.preventDefault();if(!e.repeat)tap();
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&state==='playing')pause()});
  cat.onload=draw;
  window.addEventListener('languageupdate',sync);
  reset();
  return next=>{
    if(variant===next)return;
    variant=next;
    lift=liftSpeeds[next];
    reset();
  };
}
const finalPanel=document.getElementById('final-flight');
let preview=1;
const switchFlight=mount(key=>finalPanel.querySelector('[data-part="'+key+'"]'),3,preview);
// Compare the game's signed velocity with the alternative calculation.
function plotSpeeds(el,fall,speed){
  const x=value=>48+344*value/250;
  const y=value=>140-0.46*value;
  el('cursor').setAttribute('d','M'+x(fall)+' 25V186');
  function series(key,calculate){
    const samples=[];
    for(let value=0;value<=250;value+=5){
      samples.push((value?'L':'M')+x(value)+' '+y(calculate(value)));
    }
    el(key+'Line').setAttribute('d',samples.join(' '));
    const marker=el(key+'Marker');
    marker.setAttribute('cx',x(fall));
    marker.setAttribute('cy',y(calculate(fall)));
  }
  series('set',value=>-afterTap(value,speed));
  series('add',value=>speed-value);
}
function runCheck(el,chosen){
  if(chosen>=0)preview=chosen;
  switchFlight(preview);
  showResult('flight-now',chosen<0?'':(chosen?'b':'a'),preview?'b':'a',liftSpeeds[preview]);
  el('fall').oninput=()=>runCheck(el,chosen);
  const fall=Number(el('fall').value);
  el('speed').textContent=fall;
  const speed=liftSpeeds[chosen];
  document.getElementById('decision-request').textContent=chosen<0
    ? 'Ich vergleiche die Geschwindigkeiten noch. Behalte die Punkteregeln bei und lass die Steiggeschwindigkeit offen.'
    : 'Übernimm die Steuerung aus Version {version}. Egal wie schnell die Katze fällt, soll sie bei einem Klick oder Druck auf die Leertaste sofort mit {speed} Einheiten pro Sekunde steigen. Ändere die Punktevergabe nicht.'.replace('{version}',chosen?'B':'A').replace('{speed}',speed);
  el('plot').hidden=chosen<0;
  if(chosen<0){
    el('testResult').textContent='Wählen Sie eine Hebegeschwindigkeit aus, um die Testergebnisse zu sehen.';
    return '';
  }
  const expected=speed;
  const actual=-afterTap(fall,expected);
  plotSpeeds(el,fall,expected);
  const result=value=>value+' '+(value===expected?'✓ PASS':'✗ FAIL');
  el('testResult').textContent=[
    'Soll'+'  '+expected,
    'Tempo setzen'+'  '+result(actual),
    'Addieren'+'  '+expected+' − '+fall+' = '+result(expected-fall)
  ].join('\n');

}

walkthrough('sky',liftSpeeds.map((speed,i)=>({
  hint:i?'Steigen Sie auf 224 Einheiten pro Sekunde. Versuchen Sie, längere Abstände zwischen den Taps einzuhalten.':'Steigen Sie auf 165 Einheiten pro Sekunde. Tippen Sie häufiger, um eine bessere Kontrolle zu erhalten.',
  rule:'    rules:\n      - Each click or Space press sets upward speed to '+speed+' units per second.\n    cases:\n      - name: Reverse a descent\n        given: The cat is descending.\n        when: Click once during flight.\n        then: Upward speed immediately becomes '+speed+' units per second.'
})),1,mount,runCheck);
}
