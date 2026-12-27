// Turns the story into an image file, shows it, and shares or saves it
import { drawStory, H, quoted, W } from './card.js';
import { mix, palette } from './colors.js';
import { media, saveDraft, state } from './state.js';

const $ = (id) => document.getElementById(id);
const canvas = document.createElement('canvas');
canvas.width = W;
canvas.height = H;
let file = null;
let url = '';
let turn = 0;
let timer = 0;
let keepMessage = false;

export async function render() {
  const mine = ++turn;
  const x = canvas.getContext('2d');
  const type = media.photo ? 'image/jpeg' : 'image/png';
  x.save();
  const cut = drawStory(x);
  x.restore();
  const blob = await new Promise((done) => canvas.toBlob(done, type, 0.92));
  if (mine !== turn || !blob) return;

  file = new File([blob], media.photo ? 'cita.jpg' : 'cita.png', { type });
  const old = url;
  url = URL.createObjectURL(blob);
  if (old) setTimeout(() => URL.revokeObjectURL(old), 2000);
  $('out').src = url;
  $('out').alt = 'Historia con la cita ' + quoted() + ' de ' + (state.book || 'tu libro');
  const tone = (media.photo && state.tone) || palette(state).bg;
  $('stage').style.setProperty('--stage', mix(tone, '#000000', media.photo ? 0.5 : 0.28));
  $('count').textContent = cut
    ? 'El texto no cabe completo. Acórtalo o quita saltos de línea.'
    : state.quote.length + ' de 600 caracteres';
  updateButton();
}

// Call after any change: saves the draft and redraws once the person pauses
export function changed() {
  file = null;
  clearTimeout(timer);
  timer = setTimeout(render, 120);
  updateButton();
  saveDraft();
}

function updateButton() {
  $('go').disabled = !file || !state.quote.trim();
  if (!file) return;
  const share = canShare(file);
  $('go').textContent = share ? 'Compartir historia' : 'Guardar imagen';
  if (!keepMessage)
    $('msg').textContent = share
      ? 'Elige Instagram en el menú de tu teléfono.'
      : 'Después abre Instagram, crea una historia y elige esta imagen.';
}

export function say(text) {
  keepMessage = true;
  $('msg').textContent = text;
}

function canShare(file) {
  try {
    return !!file && !!navigator.canShare?.({ files: [file] });
  } catch {
    return false;
  }
}

// Returns 'shared', 'saved' or 'cancelled'
async function sendImage(file, url) {
  if (canShare(file)) {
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

export async function send(event) {
  event.preventDefault();
  if (!file) return;
  try {
    if ((await sendImage(file, url)) === 'saved')
      say('Listo. Abre Instagram, crea una historia y elige la imagen guardada.');
  } catch {
    say('No se guardó la imagen. Inténtalo de nuevo o mantén presionada la vista previa.');
  }
}
