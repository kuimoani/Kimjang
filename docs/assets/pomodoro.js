'use strict';

class Pomodoro {
  constructor(minutes, now = () => performance.now()) {
    this.now = now;
    this.minutes = minutes;
    this.autoStart = false;
    this.reset();
  }

  setPhase(rest, running) {
    this.rest = rest;
    this.left = this.duration;
    this.deadline = running ? this.now() + this.left : null;
  }

  get duration() { return (this.rest ? 5 : this.minutes) * 60000; }
  get running() { return this.deadline !== null; }

  reset() { this.setPhase(false, this.autoStart); }

  choose(minutes) {
    this.minutes = minutes;
    this.autoStart = true;
    this.reset();
  }

  tick() {
    if (!this.running) return;
    const now = this.now();
    while (now >= this.deadline) {
      this.rest = !this.rest;
      this.deadline += this.duration;
    }
    this.left = this.deadline - now;
  }

  toggle() {
    this.tick();
    this.deadline = this.running ? null : this.now() + this.left;
  }

  get display() {
    const seconds = Math.ceil(this.left / 1000);
    const pad = n => String(n).padStart(2, '0');
    return pad(Math.floor(seconds / 60)) + ':' + pad(seconds % 60);
  }
}

function mountPomodoro(panel) {
  const timer = new Pomodoro(Number(panel.dataset.minutes));
  const toggle = panel.querySelector('[data-toggle]');
  const skip = panel.querySelector('[data-skip]');
  const phase = panel.querySelector('[data-phase]');
  const digits = panel.querySelector('[role=timer]');
  let interval;
  function paint() {
    timer.tick();
    if (digits.textContent !== timer.display) digits.textContent = timer.display;
    const label = timer.rest ? skip.dataset.rest : skip.dataset.focus;
    if (phase.textContent !== label) {
      phase.textContent = label;
      skip.textContent = timer.rest ? skip.dataset.focus : skip.dataset.rest;
    }
    panel.style.setProperty('--left', (100 * timer.left / timer.duration) + '%');
  }
  function update() {
    clearInterval(interval);
    paint();
    toggle.textContent = timer.running ? toggle.dataset.pause : toggle.dataset.start;
    if (timer.running) interval = setInterval(paint, 200);
  }
  toggle.onclick = () => { timer.toggle(); update(); };
  skip.onclick = () => { timer.setPhase(!timer.rest, timer.running); update(); };
  panel.querySelector('[data-reset]').onclick = () => { timer.reset(); update(); };
  if (panel.id === 'Bar') {
    const choices = document.querySelectorAll('.pomo-options button');
    for (const button of choices) button.onclick = () => {
      for (const option of choices) option.setAttribute('aria-pressed', String(option === button));
      timer.choose(Number(button.dataset.choice));
      const summary = document.getElementById('timer-now');
      summary.textContent = summary.dataset[button.dataset.choice];
      update();
    };
  }
  update();
}

if (typeof module !== 'undefined') module.exports = Pomodoro;
if (typeof document !== 'undefined') document.querySelectorAll('.pomo-clock').forEach(mountPomodoro);
