// Searches book covers in Open Library: https://openlibrary.org/dev/docs/api/covers
import { state } from './state.js';

const $ = (id) => document.getElementById(id);
let setCover; // what to do with the chosen picture

const get = async (url, ms) => {
  const response = await fetch(url, { signal: AbortSignal.timeout(ms) });
  if (!response.ok) throw Error(response.status);
  return response;
};

const coverUrl = (id, size) => `https://covers.openlibrary.org/b/id/${id}-${size}.jpg`;

// Up to 12 books that have a cover: [{ id, label }]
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
    .map((doc) => ({
      id: doc.cover_i,
      label: [doc.title, doc.author_name?.[0]].filter(Boolean).join(', '),
    }));
}

const downloadCover = async (id) => (await get(coverUrl(id, 'L'), 20000)).blob();

let turn = 0; // a newer search or choice cancels the older one
const note = (text) => {
  $('found').textContent = text;
};

async function search() {
  const mine = ++turn;
  $('hits').hidden = true;
  $('hits').replaceChildren();
  if (!state.book.trim()) return note('Escribe primero el nombre del libro.');
  note('Buscando portadas…');
  try {
    const books = await searchCovers(`${state.book.trim()} ${state.author.trim()}`.trim());
    if (mine !== turn) return;
    if (!books.length) return note('No encontré portadas. Prueba con otro título o añade una foto.');
    $('hits').append(...books.map(resultButton));
    $('hits').hidden = false;
    note('Elige una portada. Resultados de Open Library.');
  } catch {
    if (mine === turn) note('No pude buscar ahora. Inténtalo más tarde o añade una foto.');
  }
}

function resultButton({ id, label }) {
  const button = document.createElement('button');
  const picture = new Image();
  button.type = 'button';
  button.title = picture.alt = label;
  picture.onerror = () => button.remove();
  picture.src = coverUrl(id, 'M');
  button.append(picture);
  button.addEventListener('click', () => choose(id));
  return button;
}

async function choose(id) {
  const mine = ++turn;
  note('Cargando portada…');
  try {
    const blob = await downloadCover(id);
    if (mine !== turn) return;
    await setCover(blob);
    note('Portada añadida. Portadas de Open Library.');
  } catch {
    if (mine === turn) note('No pude cargar esa portada. Elige otra o añade una foto.');
  }
}

export function connectCovers(useCover) {
  setCover = useCover;
  $('find').addEventListener('click', search);
}
