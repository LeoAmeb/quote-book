// Shows the story as it changes, turns it into an image file, and shares or saves it
import { drawStory, H, quoted, W } from './card.js';
import { mix, palette } from './colors.js';
import { animate, pop } from './motion.js';
import { media, saveDraft, state } from './state.js';
import { isLast, markDone, next } from './steps.js';

const $ = (id) => document.getElementById(id);
const canvas = $('out');
let file = null;
let url = '';
let pending = null; // the image being made, if any
let turn = 0;
let timer = 0;
let frame = 0;
let busy = false;
let message = ''; // result of the last share, until something changes
let afterDraw = () => {};

export const onDraw = (callback) => (afterDraw = callback);

function draw() {
  frame = 0;
  const x = canvas.getContext('2d');
  x.save();
  const cut = drawStory(x);
  x.restore();

  canvas.setAttribute('aria-label', 'Vista previa: ' + quoted());
  const tone = mix((media.photo && state.tone) || palette(state).bg, '#000000', media.photo ? 0.5 : 0.28);
  document.body.style.setProperty('--stage', tone);
  document.querySelector('meta[name=theme-color]').content = tone;

  const length = state.quote.length;
  $('count').textContent = cut
    ? 'El texto no cabe completo. Acórtalo o quita saltos de línea.'
    : length > 400
      ? length + ' de 600 caracteres'
      : '';
}

async function makeFile() {
  const mine = ++turn;
  const type = media.photo ? 'image/jpeg' : 'image/png';
  const name = media.photo ? 'cita.jpg' : 'cita.png';
  const blob = await new Promise((done) => canvas.toBlob(done, type, 0.92));
  if (mine !== turn || !blob) return;
  file = new File([blob], name, { type });
  if (url) URL.revokeObjectURL(url);
  url = URL.createObjectURL(blob);
  updateButton();
}

// Draws at once and makes the file after a pause, because that part is slow on a phone
export function render() {
  file = null;
  turn++;
  frame ||= requestAnimationFrame(draw);
  clearTimeout(timer);
  timer = setTimeout(() => {
    pending = makeFile();
    afterDraw();
  }, 250);
}

// Call after any change. With fade, the old picture melts into the new one
export function changed({ fade = false } = {}) {
  if (fade) {
    const ghost = $('ghost');
    ghost.getContext('2d').drawImage(canvas, 0, 0);
    ghost.getAnimations?.().forEach((animation) => animation.cancel());
    animate(ghost, [{ opacity: 1 }, { opacity: 0 }], 420);
  }
  message = '';
  render();
  saveDraft();
  updateButton();
}

// Computers have a share menu too, but Instagram is not in it: there, saving is what works
const onPhone = matchMedia('(pointer: coarse)').matches;

const LATER = onPhone
  ? 'Después abre Instagram, crea una historia y elige esta imagen.'
  : 'Se descarga en tu computadora. Para subirla a Instagram, pásala a tu teléfono.';
const SAVED = onPhone
  ? 'Abre Instagram, crea una historia y elige la imagen guardada.'
  : 'Imagen descargada. Pásala a tu teléfono para subirla a Instagram.';

function canShare() {
  if (!onPhone) return false;
  try {
    const sample = file || new File([''], 'cita.png', { type: 'image/png' });
    return !!navigator.canShare?.({ files: [sample] });
  } catch {
    return false;
  }
}

export function updateButton() {
  const written = !!state.quote.trim();
  markDone('cita', written);
  markDone('libro', !!state.book.trim());
  const share = canShare();
  const last = isLast();
  $('go').disabled = last && !written;
  if (!busy) $('goText').textContent = !last ? 'Siguiente' : share ? 'Compartir historia' : 'Guardar imagen';
  $('msg').textContent = !last
    ? ''
    : !written
      ? 'Escribe una cita para poder compartirla.'
      : message || (share ? 'Elige Instagram en el menú de tu teléfono.' : LATER);
}

export function say(text) {
  message = text;
  $('msg').textContent = text;
}

// Returns 'shared', 'saved' or 'cancelled'
async function sendImage() {
  if (canShare()) {
    try {
      await navigator.share({ files: [file] });
      return 'shared';
    } catch (error) {
      if (error?.name === 'AbortError') return 'cancelled';
      throw error;
    }
  }
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  link.click();
  return 'saved';
}

const wait = (ms) => new Promise((done) => setTimeout(done, ms));

export async function submit(event) {
  event.preventDefault();
  if (!isLast()) return next();
  if (busy || !state.quote.trim()) return;
  busy = true;
  $('go').classList.add('busy');
  let result = '';
  try {
    if (!file) {
      if (frame) await new Promise(requestAnimationFrame);
      clearTimeout(timer);
      pending = makeFile();
    }
    await pending;
    if (!file) throw Error('no image');
    result = await sendImage();
  } catch {
    say('No se pudo preparar la imagen. Inténtalo de nuevo.');
  }
  $('go').classList.remove('busy');
  if (result === 'saved') say(SAVED);
  if (result === 'saved' || result === 'shared') {
    $('go').classList.add('success');
    $('goText').textContent = 'Listo';
    pop($('go'));
    await wait(1800);
    $('go').classList.remove('success');
  }
  busy = false;
  updateButton();
}
