// The modals: Cita, Libro and Diseño, and the scanner that opens from Cita.
// On a phone they cover the page. On a computer they open beside the story, which stays usable
import { animate } from './motion.js';

const $ = (id) => document.getElementById(id);
const SHEETS = ['cita', 'libro', 'diseno', 'escaneo'];
// The scanner has no button of its own in the bar: it belongs to Cita
const opener = (id) => $('open-' + (id === 'escaneo' ? 'cita' : id));
const wide = matchMedia('(min-width: 800px)');
let current = null;
let onOpen = () => {};

export const isOpen = (id) => current === id;

export function markDone(id, done) {
  $('open-' + id).classList.toggle('done', done);
}

export function openSheet(id, { write = true } = {}) {
  if (current === id) return;
  if (current) finishClosing(current);
  current = id;
  document.body.dataset.sheet = id;
  opener(id).setAttribute('aria-expanded', 'true');
  const sheet = $(id);
  if (wide.matches) sheet.show();
  else sheet.showModal();
  sheet.querySelector('.body').scrollTop = 0;
  onOpen();

  // The keyboard opens right away where there is something to write. The entrance is short
  // on purpose: if the field were still far down, Safari would move the page to reach it
  const field = !write
    ? null
    : id === 'cita'
      ? $('quote')
      : id === 'libro' && !$('book').value
        ? $('book')
        : null;
  (field || $(id + '-title')).focus({ preventScroll: true });
  const from = wide.matches ? 'translateX(28px)' : field ? 'translateY(28px)' : 'translateY(60%)';
  animate(
    sheet,
    [
      { opacity: 0, transform: from },
      { opacity: 1, transform: 'none' },
    ],
    320,
  );
}

export function closeSheet(offset = 0) {
  if (!current) return;
  const id = current;
  const sheet = $(id);
  current = null;
  delete document.body.dataset.sheet;
  document.activeElement?.blur();
  const to = wide.matches ? 'translateX(28px)' : 'translateY(100%)';
  const leaving = animate(
    sheet,
    [{ transform: `translateY(${offset}px)` }, { transform: to, opacity: wide.matches ? 0 : 1 }],
    220,
    { fill: 'forwards' },
  );
  if (!leaving) return finishClosing(id);
  leaving.onfinish = () => {
    if (current !== id) finishClosing(id);
    leaving.cancel();
  };
}

function finishClosing(id) {
  $(id).close();
  $(id).style.transform = '';
  opener(id).setAttribute('aria-expanded', 'false');
  if (!current) opener(id).focus({ preventScroll: true });
}

// Pulling the header down closes the modal, as in other phone apps
function connectDrag(sheet) {
  const header = sheet.querySelector('header');
  let start = null;
  header.addEventListener('pointerdown', (event) => {
    if (wide.matches || event.target.closest('button')) return;
    start = event.clientY;
    header.setPointerCapture(event.pointerId);
  });
  header.addEventListener('pointermove', (event) => {
    if (start !== null) sheet.style.transform = `translateY(${Math.max(0, event.clientY - start)}px)`;
  });
  const release = (event) => {
    if (start === null) return;
    const offset = Math.max(0, event.clientY - start);
    start = null;
    sheet.style.transform = '';
    if (event.type === 'pointerup' && offset > 80) closeSheet(offset);
    else if (offset) animate(sheet, [{ transform: `translateY(${offset}px)` }, { transform: 'none' }], 220);
  };
  header.addEventListener('pointerup', release);
  header.addEventListener('pointercancel', release);
}

export function connectSheets(callback) {
  onOpen = callback;
  for (const id of SHEETS) {
    const sheet = $(id);
    if (id !== 'escaneo') {
      opener(id).setAttribute('aria-expanded', 'false');
      opener(id).addEventListener('click', () => (isOpen(id) ? closeSheet() : openSheet(id)));
    }
    sheet.querySelector('.close').addEventListener('click', () => closeSheet());
    // Only the dimmed page around the modal reports the dialog itself as the target
    sheet.addEventListener('click', (event) => event.target === sheet && closeSheet());
    sheet.addEventListener('cancel', (event) => {
      if (event.target !== sheet) return; // a file picker was dismissed
      event.preventDefault();
      closeSheet();
    });
    connectDrag(sheet);
  }
  addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && current && wide.matches) closeSheet();
  });
  document.querySelector('.story').addEventListener('click', () => openSheet('cita'));
}
