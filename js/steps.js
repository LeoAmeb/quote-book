// The three steps and the tabs that move between them
import { slideIn } from './motion.js';

const $ = (id) => document.getElementById(id);
const STEPS = ['cita', 'libro', 'diseno'];
let current = 0;
let onChange = () => {};

export const isLast = () => current === STEPS.length - 1;
export const next = () => goTo(current + 1);

function goTo(index) {
  if (index === current || !STEPS[index]) return;
  const direction = index > current ? 1 : -1;
  current = index;
  show();
  // The page may be scrolled down in a long step
  scrollTo({ top: 0 });
  slideIn($(STEPS[current]), direction);
}

function show() {
  STEPS.forEach((id, index) => {
    const tab = $('tab-' + id);
    $(id).hidden = index !== current;
    tab.setAttribute('aria-selected', index === current);
    tab.tabIndex = index === current ? 0 : -1;
  });
  document.querySelector('.tabs').style.setProperty('--step', current);
  document.body.dataset.step = STEPS[current];
  onChange();
}

export function markDone(id, done) {
  $('tab-' + id).classList.toggle('done', done);
}

export function connectSteps(callback) {
  onChange = callback;
  STEPS.forEach((id, index) => {
    $('tab-' + id).addEventListener('click', () => goTo(index));
    $('tab-' + id).addEventListener('keydown', (event) => {
      const move = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
      if (!move) return;
      event.preventDefault();
      goTo((index + move + STEPS.length) % STEPS.length);
      $('tab-' + STEPS[current]).focus();
    });
  });
  show();
}
