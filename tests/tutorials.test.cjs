const test = require('node:test');
const assert = require('node:assert/strict');
const {Notepad, runCase, configure, verify} = require('../docs/ko/assets/notepad.js');
const paint = require('../docs/assets/pixel.js');
const game = require('../docs/assets/grove.js');
const Pomodoro = require('../docs/assets/pomodoro.js');

test('A Pomodoro session can pause, cross a break and resume after delayed ticks', () => {
  let now = 0;
  const timer = new Pomodoro(25, () => now);
  timer.toggle();
  now += 2000;
  timer.toggle();
  assert.equal(timer.display, '24:58');
  now += 9000;
  timer.tick();
  assert.equal(timer.display, '24:58');
  timer.toggle();
  now += 1498000;
  timer.tick();
  assert.equal(timer.rest, true);
  assert.equal(timer.display, '05:00');
  now += 301000;
  timer.tick();
  assert.equal(timer.rest, false);
  assert.equal(timer.display, '24:59');
});

test('Only the selected timer starts immediately on reset', () => {
  let now = 0;
  const orbit = new Pomodoro(50, () => now);
  const bar = new Pomodoro(25, () => now);
  for (const minutes of [25, 50, 25]) {
    bar.choose(minutes);
    now += 7000;
    bar.tick();
    assert.equal(bar.display, (minutes - 1) + ':53');
    bar.reset();
    assert.equal(bar.running, true);
    assert.equal(bar.display, minutes + ':00');
    orbit.reset();
    assert.equal(orbit.running, false);
    assert.equal(orbit.display, '50:00');
  }
});

test('A temporary note disappears, an explicitly saved note can be recovered', () => {
  const first = new Notepad('temporary');
  first.edit('Design review');
  first.reopen();
  assert.equal(first.text, '');
  const manual = new Notepad('manual');
  manual.edit('Design review');
  manual.save();
  manual.edit('Unconfirmed');
  manual.reopen();
  assert.equal(manual.text, 'Design review');
  manual.edit('');
  manual.save();
  manual.reopen();
  assert.equal(manual.text, '');
});

test('The notepad comparison applies both policies to the same edit', () => {
  for (const change of ['4 PM', '', 'Friday\n4 PM', '금요일 오후 4시 회의']) {
    const before = '3 PM';
    assert.deepEqual(runCase('manual', before, change),
      {initial: before, edited: change, stored: before, reopened: before});
    assert.deepEqual(runCase('auto', before, change),
      {initial: before, edited: change, stored: change, reopened: change});
  }
});

test('Capture changes expectations without changing either notepad', () => {
  const oldNote = '금요일 오후 3시 회의';
  const newNote = '금요일 오후 4시 회의';
  for (const [policy, target] of [['auto', newNote], ['manual', oldNote], ['open', null]]) {
    const {yaml} = configure(policy);
    if (target) assert.ok(yaml.includes('then: ‘' + target + '’'));
    else assert.ok(!yaml.includes('cases:'));
    const rows = verify(policy);
    assert.deepEqual(rows.map(row => row.slice(1)), [
      [oldNote, oldNote, oldNote], [newNote, newNote, newNote],
      [target, oldNote, newNote], [target, oldNote, newNote]
    ]);
  }
});

test('The example stroke covers five red cells in the displayed drawing', () => {
  assert.equal(paint.berry.slice(62,67), 'rrrrr');
  assert.deepEqual(paint.assess('cell'), [1,true,true]);
  assert.deepEqual(paint.assess('stroke'), [5,true,true]);
});

test('A cell and a stroke undo different amounts, both restore actual colors', () => {
  for (const unit of ['cell', 'stroke']) {
    const start = 'rgdky' + '.'.repeat(139);
    const h = new paint.History(unit, start);
    h.change(paint.line(0,4), 'b');
    assert.equal(h.picture.slice(0,5), 'bbbbb');
    h.undo();
    assert.equal(h.picture.slice(0,5), unit === 'cell' ? 'bbbby' : 'rgdky');
    h.redo();
    assert.equal(h.picture.slice(0,5), 'bbbbb');
    h.undo();
    h.change([6], '.');
    assert.equal(h.future.length, 1);
    h.change([6], 'k');
    h.redo();
    assert.equal(h.picture.slice(0,7), unit === 'cell' ? 'bbbby.k' : 'rgdky.k');
    assert.equal(h.future.length, 0);
  }
});
test('A finished drawing can switch undo units without losing its history', () => {
  const h = new paint.History('stroke', '.'.repeat(144));
  h.change(paint.line(0,4), 'b');
  h.unit='cell';
  h.undo();
  assert.equal(h.picture.slice(0,5),'bbbb.');
  h.unit='stroke';
  h.undo();
  assert.equal(h.picture.slice(0,5),'.....');
  h.redo();
  assert.equal(h.picture.slice(0,5),'bbbbb');
  h.undo();
  h.unit='cell';
  h.redo();
  assert.equal(h.picture.slice(0,5),'b....');
  h.replace(paint.berry);
  h.undo();
  assert.equal(h.picture.slice(0,5),'b....');
  h.redo();
  assert.equal(h.picture,paint.berry);
});

test('Erasing a diagonal stroke restores the original on undo', () => {
  const h = new paint.History('stroke', paint.berry);
  const diagonal = paint.line(0,143);
  assert.deepEqual(diagonal, Array.from({length:12}, (_,i)=>i*13));
  h.change(diagonal, '.');
  assert.notEqual(h.picture, paint.berry);
  h.undo();
  assert.equal(h.picture, paint.berry);
});

test('Three collected gems pause the full simulation until exactly one upgrade is selected', () => {
  for (const choice of ['fast','extra']) {
    const s = game.makeRun();
    s.state = 'running';
    s.drops = Array.from({length:3}, () => ({x:s.x,y:s.y}));
    assert.equal(game.improve(s,choice),false);
    game.step(s);
    assert.equal(s.state,'choice');
    const frozen = structuredClone(s);
    for (let i=0;i<100;i++) game.step(s,1,1);
    assert.deepEqual(s,frozen);
    assert.equal(game.improve(s,'invalid'),false);
    assert.equal(game.improve(s,choice),true);
    assert.equal(game.improve(s,choice),false);
    assert.equal(game.interval(s),choice==='fast'?600:800);
    assert.equal(game.targets(s),choice==='extra'?2:1);
    assert.equal(s.gems,0);
    assert.equal(s.need,6);
    game.step(s,1);
    assert.equal(s.time,2*game.STEP);
    assert.ok(s.x>frozen.x);
  }
});

test('Compare both upgrades over 2400 ms with identical target availability', () => {
  for (const n of [1,2,5]) {
    const fast=game.experiment('fast',n);
    const extra=game.experiment('extra',n);
    assert.deepEqual(fast.hits.map(h=>h.time),[600,1200,1800,2400]);
    assert.deepEqual(extra.hits.map(h=>h.time),[800,1600,2400]);
    assert.equal(fast.total,4);
    assert.equal(extra.total,n===1?3:6);
  }
});

test('Each distinct target defeated yields one gem and movement continues during attacks', () => {
  const s=game.makeRun();
  s.state='running';
  s.extra=1;
  s.clock=780;
  const x=s.x;
  game.step(s,1);
  assert.ok(s.x>x);
  assert.equal(s.kills,2);
  assert.equal(s.enemies.length,4);
  assert.equal(s.drops.length,2);
  assert.notDeepEqual(s.drops[0],s.drops[1]);
});

test('Both builds can win and the basic build can lose without upgrades', () => {
  for (const upgrades of [false,true]) {
    const s=game.makeRun(upgrades);
    s.state='running';
    for (let t=0;t<game.LIMIT/game.STEP;t++) {
      game.step(s,Math.cos(t*.008),Math.sin(t*.008));
      if (s.state==='choice') game.improve(s,'extra');
    }
    assert.equal(s.state,'won');
    assert.equal(s.time,30000);
    assert.equal(s.extra>0,upgrades);
  }
  const idle=game.makeRun(false);
  idle.state='running';
  for (let t=0;t<game.LIMIT/game.STEP;t++) game.step(idle);
  assert.equal(idle.state,'lost');
  assert.equal(idle.health,0);
  assert.equal(idle.drops.length,0);
});
