// Start-up and the form: fields, styles, colors, background photo and cover photo
import { drawStory, H, SANS, SERIF, W } from './card.js';
import { COLORS } from './colors.js';
import { closeResults, connectCovers } from './covers.js';
import { dominantColor, loadImage, shadeFor, shrink } from './images.js';
import { rise } from './motion.js';
import { changed, onDraw, render, say, submit, updateButton } from './share.js';
import { media, restore, savePhoto, state } from './state.js';
import { connectSteps, isLast } from './steps.js';

const $ = (id) => document.getElementById(id);
const FIELDS = ['quote', 'book', 'author', 'page'];
const STYLES = [
  ['libro', 'Portada'],
  ['marca', 'Subrayado'],
  ['color', 'Solo texto'],
];

// ---- Styles and colors

function buildStyles() {
  $('styles').innerHTML = STYLES.map(
    ([key, name]) =>
      `<label><input type="radio" name="style" id="st-${key}" value="${key}"><canvas id="mini-${key}" width="180" height="320"></canvas><span>${name}</span></label>`,
  ).join('');
}

// The three styles in miniature, with the person's own quote
const full = document.createElement('canvas');
function drawMiniatures() {
  if (!isLast()) return;
  full.width = W;
  full.height = H;
  const x = full.getContext('2d');
  for (const [key] of STYLES) {
    x.save();
    drawStory(x, key);
    x.restore();
    const mini = $('mini-' + key).getContext('2d');
    mini.imageSmoothingQuality = 'high';
    mini.drawImage(full, 0, 0, 180, 320);
  }
}

function buildColors() {
  const all = [...COLORS];
  if (state.own) all.unshift(['portada', state.own, '', 'Color de la portada']);
  $('colors').innerHTML = all
    .map(
      ([key, color, , name]) =>
        `<label title="${name}"><input type="radio" name="color" id="co-${key}" value="${key}" aria-label="${name}"><span style="--c:${color}"></span></label>`,
    )
    .join('');
}

// Puts the current state into the form
function showControls() {
  buildColors();
  for (const key of ['style', 'color'])
    for (const radio of document.getElementsByName(key)) radio.checked = radio.value === state[key];
  for (const key of [...FIELDS, 'pos', 'dark']) if ($(key).value !== state[key]) $(key).value = state[key];
  $('photoText').textContent = media.photo ? 'Cambiar foto' : 'Poner una foto';
  $('dropPhoto').hidden = $('tune').hidden = !media.photo;
  $('drop').hidden = !state.cover;
  $('coverText').textContent = state.cover ? 'Cambiar foto' : 'Usar una foto';
  hideUseless();
  fitQuote();
}

// Hides what has no effect on this style
function hideUseless() {
  $('darkBox').hidden = state.style === 'marca';
  $('colorBox').hidden =
    !!media.photo && (state.style === 'color' || (state.style === 'libro' && !!media.cover));
}

// ---- Quote

let erased = null; // what "Nueva cita" removed, to bring it back

function fitQuote() {
  const box = $('quote');
  box.style.height = 'auto';
  if (box.scrollHeight) box.style.height = Math.min(box.scrollHeight + 2, 260) + 'px';
  $('clear').hidden = !erased && !state.quote;
  $('clear').textContent = erased ? 'Deshacer' : 'Nueva cita';
}

function clearOrUndo() {
  const { quote, page } = state;
  Object.assign(state, erased || { quote: '', page: '' });
  erased = erased ? null : { quote, page };
  showControls();
  changed({ fade: true });
  if (erased) $('quote').focus();
}

// ---- Cover and background photo

async function setCover(blob, author) {
  const cover = await shrink(blob, 900, 0.88);
  media.cover = await loadImage(cover);
  state.cover = cover;
  state.own = dominantColor(media.cover);
  state.color = 'portada';
  if (author && !state.author.trim()) state.author = author.slice(0, 60);
  showControls();
  changed({ fade: true });
}

function removeCover() {
  state.cover = state.own = '';
  media.cover = null;
  if (state.color === 'portada') state.color = 'azul';
  closeResults();
  showControls();
  changed({ fade: true });
}

async function setPhoto(blob) {
  const src = await shrink(blob, 2200, 0.85);
  media.photo = await loadImage(src);
  media.photoSrc = src;
  state.tone = dominantColor(media.photo);
  state.dark = shadeFor(media.photo);
  state.pos = '50';
  savePhoto();
  const first = $('tune').hidden;
  showControls();
  if (first) rise($('tune'));
  changed({ fade: true });
}

function removePhoto() {
  media.photo = null;
  media.photoSrc = state.tone = '';
  savePhoto();
  showControls();
  changed({ fade: true });
}

function onFile(id, use, fail) {
  $(id).addEventListener('change', async (event) => {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    try {
      await use(file);
    } catch {
      fail('No pude abrir esa foto. Prueba con una JPG o PNG.');
    }
  });
}

// ---- Connections

function connectForm() {
  for (const key of [...FIELDS, 'pos', 'dark'])
    $(key).addEventListener('input', (event) => {
      state[key] = event.target.value;
      if (key === 'quote' || key === 'page') erased = null;
      if (key === 'quote') fitQuote();
      changed();
    });
  for (const id of ['styles', 'colors'])
    $(id).addEventListener('change', (event) => {
      state[event.target.name] = event.target.value;
      hideUseless();
      changed({ fade: true });
    });
  onFile(
    'cover',
    async (file) => {
      await setCover(file);
      closeResults();
    },
    (text) => ($('found').textContent = text),
  );
  onFile('photo', setPhoto, say);
  $('clear').addEventListener('click', clearOrUndo);
  $('drop').addEventListener('click', removeCover);
  $('dropPhoto').addEventListener('click', removePhoto);
  $('f').addEventListener('submit', submit);

  // On a phone the keyboard takes half the screen, so the preview makes room for it
  const typing = (event) => event.target.matches('textarea, input:not([type])');
  let leaving = 0;
  $('f').addEventListener('focusin', (event) => {
    clearTimeout(leaving);
    document.body.classList.toggle('typing', typing(event));
  });
  $('f').addEventListener('focusout', () => {
    leaving = setTimeout(() => document.body.classList.remove('typing'), 120);
  });
}

await restore(loadImage);
buildStyles();
showControls();
connectForm();
connectCovers(setCover);
connectSteps(() => {
  updateButton();
  drawMiniatures();
  fitQuote();
});
onDraw(drawMiniatures);
render();
rise(document.querySelector('.story'));

// Draw again once the fonts are in
try {
  await Promise.all(
    [SERIF(60), SANS(40, 700), SANS(40, 400)].map((font) => document.fonts.load(font, '“áñ')),
  );
} catch {}
render();
