// From a photo of a page to a quote: reads it, shows the text, and lets the person mark a part
import { loadImage } from './images.js';
import { rise } from './motion.js';
import { readPage, shutDown, warmUp } from './ocr.js';
import { isOpen, openSheet } from './sheets.js';

const $ = (id) => document.getElementById(id);
const LIMIT = 600;

let useQuote;
let turn = 0; // closing the modal or taking another photo cancels the reading
let words = []; // [{ text, unsure, button, paragraph }] in reading order
let first = null;
let last = null;

function show(hint, { photo = false, text = false } = {}) {
  $('scan-hint').textContent = hint;
  $('scan-photo').hidden = $('scan-progress').hidden = !photo;
  $('scan-text').hidden = !text;
}

async function scan(file) {
  const mine = ++turn;
  if (!isOpen('escaneo')) openSheet('escaneo');
  words = [];
  mark(null, null);
  const url = URL.createObjectURL(file);
  try {
    show('Preparando el lector. La primera vez tarda un poco más.', { photo: true });
    $('scan-progress').removeAttribute('value');
    const image = await loadImage(url);
    if (mine !== turn) return;
    $('scan-image').src = url;
    await warmUp();
    if (mine !== turn) return;
    show('Leyendo la página…', { photo: true });
    const paragraphs = await readPage(image, (progress) => {
      if (mine === turn) $('scan-progress').value = progress;
    });
    if (mine !== turn) return;
    if (paragraphs.flat().length < 3)
      return show('No encontré texto en la foto. Acércate más, con buena luz y la página derecha.');
    showText(paragraphs);
  } catch {
    if (mine === turn) show('No pude leer la foto. Revisa tu conexión e inténtalo de nuevo.');
  } finally {
    URL.revokeObjectURL(url);
    if (mine === turn) shutDown();
  }
}

function showText(paragraphs) {
  const blocks = paragraphs.map((paragraph, index) => {
    const block = document.createElement('p');
    for (const { text, unsure } of paragraph) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = text + ' ';
      button.classList.toggle('unsure', unsure);
      button.dataset.index = words.length;
      words.push({ text, unsure, button, paragraph: index });
      block.append(button);
    }
    return block;
  });
  $('scan-text').replaceChildren(...blocks);
  show('Toca la primera palabra de la cita.', { text: true });
  rise($('scan-text'));
}

// First tap, where it starts. Second tap, where it ends. A third one starts over
function pick(index) {
  if (first === null || last !== null) mark(index, null);
  else mark(Math.min(first, index), Math.max(first, index));
}

function mark(from, to) {
  first = from;
  last = to;
  words.forEach(({ button }, index) => {
    const picked = from !== null && index >= from && index <= (to ?? from);
    button.classList.toggle('picked', picked);
    button.setAttribute('aria-pressed', picked);
  });
  const { length } = selection();
  $('scan-use').disabled = to === null || length > LIMIT;
  if (from === null) return;
  $('scan-hint').textContent =
    to === null
      ? 'Ahora toca la última palabra.'
      : length > LIMIT
        ? `Son ${length} caracteres y caben ${LIMIT}. Toca para elegir una parte más corta.`
        : words.slice(from, to + 1).some(({ unsure }) => unsure)
          ? 'Revisa las palabras con puntos rosas: quizá no se leyeron bien.'
          : 'Si quieres cambiarla, toca otra vez la primera palabra.';
}

// A new line only after a finished sentence: other jumps come from the page, not the author
function selection() {
  if (first === null) return '';
  return words.slice(first, (last ?? first) + 1).reduce((quote, word, index, all) => {
    if (!index) return word.text;
    const jump = word.paragraph !== all[index - 1].paragraph && /[.!?…:»”"]$/.test(quote);
    return quote + (jump ? '\n' : ' ') + word.text;
  }, '');
}

export function connectScanner(callback) {
  useQuote = callback;
  for (const id of ['page-photo', 'page-again']) {
    // The reader gets ready while the photo is taken
    $(id).addEventListener('click', () => warmUp().catch(() => {}));
    $(id).addEventListener('cancel', () => shutDown());
    $(id).addEventListener('change', (event) => {
      const file = event.target.files[0];
      event.target.value = '';
      if (file) scan(file);
    });
  }
  $('scan-text').addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (button) pick(Number(button.dataset.index));
  });
  $('scan-use').addEventListener('click', () => {
    useQuote(selection().replace(/[,;:]$/, ''));
    // Back to Cita to check it, without opening the keyboard
    openSheet('cita', { write: false });
  });
  $('escaneo').addEventListener('close', () => {
    turn++;
    shutDown();
  });
}
