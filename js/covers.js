// Searches book covers in Open Library: https://openlibrary.org/dev/docs/api/covers
import { calm, rise } from './motion.js';
import { state } from './state.js';

const $ = (id) => document.getElementById(id);
let useCover; // what to do with the chosen picture

const get = async (url, ms) => {
  const response = await fetch(url, { signal: AbortSignal.timeout(ms) });
  if (!response.ok) throw Error(response.status);
  return response;
};

const coverUrl = (id, size) => `https://covers.openlibrary.org/b/id/${id}-${size}.jpg`;

// Up to 12 books that have a cover: [{ id, title, author }]
async function searchCovers(terms) {
  const query = new URLSearchParams({
    q: terms,
    lang: 'es',
    limit: '30',
    fields: 'title,author_name,cover_i',
  });
  const { docs } = await (await get('https://openlibrary.org/search.json?' + query, 15000)).json();
  return docs
    .filter((doc) => Number.isInteger(doc.cover_i) && doc.cover_i > 0)
    .slice(0, 12)
    .map((doc) => ({ id: doc.cover_i, title: doc.title || '', author: doc.author_name?.[0] || '' }));
}

let turn = 0; // a newer search or choice cancels the older one
const note = (text) => {
  $('found').textContent = text;
};

function showResults(...items) {
  $('hits').replaceChildren(...items);
  $('hits').hidden = !items.length;
  $('hits').scrollLeft = 0;
}

function placeholder() {
  const tile = document.createElement('span');
  tile.className = 'loading';
  return tile;
}

export async function search() {
  const mine = ++turn;
  if (!state.book.trim()) {
    showResults();
    note('Escribe primero el nombre del libro.');
    return $('book').focus();
  }
  showResults(...Array.from({ length: 5 }, placeholder));
  $('hits').scrollIntoView({ block: 'nearest', behavior: calm.matches ? 'auto' : 'smooth' });
  note('Buscando portadas…');
  try {
    const books = await searchCovers(`${state.book.trim()} ${state.author.trim()}`.trim());
    if (mine !== turn) return;
    const tiles = books.map(resultButton);
    showResults(...tiles);
    tiles.forEach((tile, index) => rise(tile, index * 45));
    note(
      books.length
        ? 'Elige una portada. Resultados de Open Library.'
        : 'No encontré portadas. Prueba con otro título o usa una foto.',
    );
  } catch {
    if (mine !== turn) return;
    showResults();
    note('No pude buscar ahora. Inténtalo más tarde o usa una foto.');
  }
}

function resultButton(book) {
  const button = document.createElement('button');
  const picture = new Image();
  button.type = 'button';
  button.title = picture.alt = [book.title, book.author].filter(Boolean).join(', ');
  button.className = 'loading';
  picture.onload = () => button.classList.remove('loading');
  picture.onerror = () => button.remove();
  picture.src = coverUrl(book.id, 'M');
  button.append(picture);
  button.addEventListener('click', () => choose(book, button));
  return button;
}

function select(button) {
  for (const other of $('hits').children) {
    other.classList.remove('waiting');
    other.setAttribute('aria-pressed', other === button);
  }
}

async function choose(book, button) {
  const mine = ++turn;
  select(button);
  button.classList.add('waiting');
  note('Cargando portada…');
  try {
    const blob = await (await get(coverUrl(book.id, 'L'), 20000)).blob();
    if (mine !== turn) return;
    await useCover(blob, book.author);
    note('Portada añadida. Portadas de Open Library.');
  } catch {
    if (mine !== turn) return;
    select(null);
    note('No pude cargar esa portada. Elige otra o usa una foto.');
  }
  button.classList.remove('waiting');
}

// Forgets the results, for when the cover comes from somewhere else
export function closeResults() {
  turn++;
  showResults();
  note('');
}

export function connectCovers(callback) {
  useCover = callback;
  $('find').addEventListener('click', search);
  for (const id of ['book', 'author'])
    $(id).addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' || event.isComposing) return;
      event.preventDefault();
      event.target.blur();
      search();
    });
}
