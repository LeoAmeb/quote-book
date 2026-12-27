// Start-up and the form: fields, styles, colors, background photo and cover photo
import { SANS, SERIF } from './card.js';
import { COLORS } from './colors.js';
import { connectCovers } from './covers.js';
import { dominantColor, loadImage, shadeFor, shrink } from './images.js';
import { changed, render, say, send } from './share.js';
import { media, restore, savePhoto, state } from './state.js';

const $ = (id) => document.getElementById(id);

const STYLES = [
  ['libro', 'Portada'],
  ['marca', 'Subrayado'],
  ['color', 'Solo texto'],
];
const FIELDS = ['quote', 'book', 'author', 'page'];

// Puts the current state into the form
function showControls() {
  $('styles').innerHTML = STYLES.map(
    ([k, n]) => `<label><input type="radio" name="style" id="st-${k}" value="${k}"><span>${n}</span></label>`,
  ).join('');
  const all = [...COLORS];
  if (state.own) all.unshift(['portada', state.own, '', 'Color de la portada']);
  $('colors').innerHTML = all
    .map(
      ([k, c, , n]) =>
        `<label title="${n}"><input type="radio" name="color" id="co-${k}" value="${k}" aria-label="${n}"><span style="--c:${c}"></span></label>`,
    )
    .join('');
  for (const k of ['style', 'color'])
    for (const e of document.getElementsByName(k)) e.checked = e.value === state[k];
  for (const k of FIELDS) if ($(k).value !== state[k]) $(k).value = state[k];
  $('photoText').textContent = media.photo ? 'Cambiar foto' : 'Poner una foto';
  $('dropPhoto').hidden = $('tune').hidden = !media.photo;
  $('pos').value = state.pos;
  $('dark').value = state.dark;
  updateColorBox();
  $('drop').hidden = !state.cover;
  $('coverText').textContent = state.cover ? 'Cambiar portada' : 'Añadir foto de la portada';
}
// Hides what has no effect on this style
function updateColorBox() {
  $('darkBox').hidden = state.style === 'marca';
  $('colorBox').hidden =
    !!media.photo && (state.style === 'color' || (state.style === 'libro' && !!media.cover));
}

async function setCover(blob) {
  state.cover = await shrink(blob, 900, 0.88);
  media.cover = await loadImage(state.cover);
  state.own = dominantColor(media.cover);
  state.color = 'portada';
  showControls();
  changed();
}

function removeCover() {
  state.cover = state.own = '';
  media.cover = null;
  if (state.color === 'portada') state.color = 'azul';
  showControls();
  changed();
}

async function setPhoto(blob) {
  const src = await shrink(blob, 2200, 0.85);
  media.photo = await loadImage(src);
  media.photoSrc = src;
  state.tone = dominantColor(media.photo);
  state.dark = shadeFor(media.photo);
  state.pos = '50';
  savePhoto();
  showControls();
  changed();
}

function removePhoto() {
  media.photo = null;
  media.photoSrc = state.tone = '';
  savePhoto();
  showControls();
  changed();
}

function onFile(id, use) {
  $(id).addEventListener('change', async (event) => {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    try {
      await use(file);
    } catch {
      say('No pude abrir esa foto. Prueba con una JPG o PNG.');
    }
  });
}

function connectForm() {
  for (const key of [...FIELDS, 'pos', 'dark'])
    $(key).addEventListener('input', (event) => {
      state[key] = event.target.value;
      changed();
    });
  for (const id of ['styles', 'colors'])
    $(id).addEventListener('change', (event) => {
      state[event.target.name] = event.target.value;
      updateColorBox();
      changed();
    });
  onFile('cover', setCover);
  onFile('photo', setPhoto);
  $('drop').addEventListener('click', removeCover);
  $('dropPhoto').addEventListener('click', removePhoto);
  $('f').addEventListener('submit', send);
}

await restore(loadImage);
showControls();
connectForm();
connectCovers(setCover);
render();

// Draw again once the fonts are in
try {
  await Promise.all(
    [SERIF(60), SANS(40, 700), SANS(40, 400)].map((font) => document.fonts.load(font, '“áñ')),
  );
} catch {}
render();
