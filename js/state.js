// What the person has written and chosen, and how it is remembered between visits
const DRAFT_KEY = 'citas-borrador-1';
const PHOTO_KEY = DRAFT_KEY + '-fondo';
const HEX = /^#[0-9a-f]{6}$/;

export const state = {
  quote: '',
  book: '',
  author: '',
  page: '',
  style: 'libro', // libro, marca or color
  color: 'tomate', // a name from colors.js, or portada
  cover: '', // data URL
  own: '', // color taken from the cover
  pos: '50', // which part of the background photo shows, 0 to 100
  dark: '35', // how much the photo is darkened, in percent
  tone: '', // color taken from the photo
};

// Decoded pictures. photoSrc is stored apart from the draft because it is large
export const media = { cover: null, photo: null, photoSrc: '' };

export function saveDraft() {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ ...state, version: 2 }));
  } catch {}
}

export function savePhoto() {
  try {
    if (media.photoSrc) localStorage.setItem(PHOTO_KEY, media.photoSrc);
    else localStorage.removeItem(PHOTO_KEY);
  } catch {}
}

export async function restore(loadImage) {
  let draft = null;
  let photoSrc = null;
  try {
    draft = JSON.parse(localStorage.getItem(DRAFT_KEY));
    photoSrc = localStorage.getItem(PHOTO_KEY);
  } catch {}
  if (draft) for (const key in state) if (typeof draft[key] === 'string') state[key] = draft[key];

  // The first version saved its example as if the person had written it
  if (
    draft &&
    !draft.version &&
    state.quote.startsWith('En un lugar de la Mancha, de cuyo nombre') &&
    state.quote.endsWith('galgo corredor.')
  )
    state.quote = state.book = state.author = '';

  if (!HEX.test(state.own)) state.own = '';
  if (!HEX.test(state.tone)) state.tone = '';
  for (const key of ['pos', 'dark']) if (!/^\d{1,3}$/.test(state[key])) state[key] = '50';

  if (state.cover)
    try {
      media.cover = await loadImage(state.cover);
    } catch {
      state.cover = state.own = '';
    }
  if (photoSrc)
    try {
      media.photo = await loadImage(photoSrc);
      media.photoSrc = photoSrc;
    } catch {}
  if (state.color === 'portada' && !state.own) state.color = 'azul';
}
