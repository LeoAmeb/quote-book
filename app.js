const $ = (i) => document.getElementById(i),
  W = 1080,
  H = 1920,
  KEY = 'citas-borrador-1';
const STYLES = [
  ['libro', 'Portada'],
  ['marca', 'Subrayado'],
  ['color', 'Solo texto'],
];
const COLORS = [
  ['azul', '#2b4bd6', '#ffe14d', 'Azul'],
  ['tomate', '#e8452c', '#ffc9b8', 'Tomate'],
  ['rosa', '#f59cc0', '#ffd1e3', 'Rosa'],
  ['sol', '#f7c325', '#ffe58a', 'Amarillo'],
  ['pino', '#0f5c4a', '#a9ecc9', 'Verde'],
  ['noche', '#221c35', '#d5c6ff', 'Noche'],
];
const SAMPLE =
  'En un lugar de la Mancha, de cuyo nombre no quiero acordarme, no ha mucho tiempo que vivía un hidalgo de los de lanza en astillero, adarga antigua, rocín flaco y galgo corredor.';
let s = {
  quote: SAMPLE,
  book: 'Don Quijote de la Mancha',
  author: 'Miguel de Cervantes',
  page: '',
  style: 'libro',
  color: 'tomate',
  cover: '',
  own: '',
  pos: '50',
  dark: '35',
  tone: '',
};
let img = null,
  photo = null,
  photoSrc = '',
  file = null,
  url = '',
  turn = 0,
  timer = 0,
  downloads = null;
const inClaude = !!self.claude?.use;
const F = ['quote', 'book', 'author', 'page'];
const SERIF = (n) => `500 ${n}px Literata, Georgia, serif`,
  SANS = (n, w = 600) => `${w} ${n}px "Instrument Sans", system-ui, sans-serif`;

// Color
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const hex = (a) =>
  '#' +
  a
    .map((v) =>
      Math.round(Math.max(0, Math.min(255, v)))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('');
const mix = (a, b, t) => hex(rgb(a).map((v, i) => v + (rgb(b)[i] - v) * t));
const lum = (h) => {
  const [r, g, b] = rgb(h).map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const inkOn = (h) => (lum(h) > 0.22 ? '#17151c' : '#ffffff');
const palette = () => {
  if (s.color === 'portada' && s.own) return { bg: s.own, mark: mix(s.own, '#ffffff', 0.62) };
  const c = COLORS.find((c) => c[0] === s.color) || COLORS[0];
  return { bg: c[1], mark: c[2] };
};
function coverColor(im) {
  // the strongest hue on the cover, not the muddy average
  const c = document.createElement('canvas');
  c.width = c.height = 40;
  const x = c.getContext('2d');
  x.drawImage(im, 0, 0, 40, 40);
  const d = x.getImageData(0, 0, 40, 40).data,
    b = new Map();
  for (let i = 0; i < d.length; i += 4) {
    const p = [d[i], d[i + 1], d[i + 2]],
      hi = Math.max(...p),
      lo = Math.min(...p),
      w = 0.08 + (hi ? (hi - lo) / hi : 0) * (hi / 255);
    const k = p.map((v) => v >> 5).join(),
      e = b.get(k) || [0, 0, 0, 0];
    e[0] += p[0] * w;
    e[1] += p[1] * w;
    e[2] += p[2] * w;
    e[3] += w;
    b.set(k, e);
  }
  const t = [...b.values()].sort((a, b) => b[3] - a[3])[0];
  return hex(t.slice(0, 3).map((v) => v / t[3]));
}

// Text
function wrap(x, text, w) {
  const out = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (let word of para.split(/\s+/).filter(Boolean)) {
      const next = line ? line + ' ' + word : word;
      if (x.measureText(next).width <= w) {
        line = next;
        continue;
      }
      if (line) out.push(line);
      while (x.measureText(word).width > w) {
        let n = word.length;
        while (n > 1 && x.measureText(word.slice(0, n)).width > w) n--;
        out.push(word.slice(0, n));
        word = word.slice(n);
      }
      line = word;
    }
    if (line) out.push(line);
  }
  return out;
}
function fit(x, text, w, h, max, min, font, lead) {
  for (let n = max; ; n -= 2) {
    x.font = font(n);
    const lines = wrap(x, text, w),
      lh = Math.round(n * lead);
    if (lines.length * lh <= h || n <= min) {
      const room = Math.max(1, Math.floor(h / lh));
      if (lines.length > room) {
        lines.length = room;
        lines[room - 1] = lines[room - 1].replace(/.{0,2}$/, '…');
        cut = true;
      }
      return { n, lines, lh, h: lines.length * lh };
    }
  }
}
let cut = false;
const quoted = () =>
  '“' + (s.quote.trim().replace(/^["“«]\s*|\s*["”»]$/g, '') || 'Escribe aquí tu cita') + '”';
const credit = () => [s.author.trim(), s.page.trim() && 'p. ' + s.page.trim()].filter(Boolean).join(', ');
const put = (x, t, l, top, al = 'left') => {
  x.textAlign = al;
  x.textBaseline = 'alphabetic';
  t.lines.forEach((v, i) => x.fillText(v, l, top + i * t.lh + t.n * 0.98));
};
const box = (x, l, t, w, h, r) => {
  x.beginPath();
  x.roundRect(l, t, w, h, r);
};
function crop(x, im, l, t, w, h) {
  const k = Math.max(w / im.width, h / im.height),
    a = w / k,
    b = h / k;
  x.drawImage(im, (im.width - a) / 2, (im.height - b) / 2, a, b, l, t, w, h);
}
function drawBook(x, l, t, w, h, p) {
  x.save();
  x.shadowColor = '#0007';
  x.shadowBlur = 60;
  x.shadowOffsetY = 26;
  x.fillStyle = p.mark;
  box(x, l, t, w, h, [6, 14, 14, 6]);
  x.fill();
  x.restore();
  x.save();
  box(x, l, t, w, h, [6, 14, 14, 6]);
  x.clip();
  if (img) crop(x, img, l, t, w, h);
  else {
    x.fillStyle = mix(p.mark, '#17151c', 0.88);
    x.fillRect(l, t + h * 0.72, w, h * 0.28);
    x.fillStyle = '#17151c';
    const a = fit(
      x,
      s.book.trim() || 'Tu libro',
      w * 0.72,
      h * 0.52,
      w * 0.15,
      w * 0.06,
      (n) => SANS(n, 700),
      1.1,
    );
    put(x, a, l + w * 0.15, t + h * 0.1);
    x.fillStyle = '#fff';
    const b = fit(x, s.author.trim(), w * 0.72, h * 0.16, w * 0.075, w * 0.045, (n) => SANS(n), 1.2);
    put(x, b, l + w * 0.15, t + h * 0.78);
  }
  const g = x.createLinearGradient(l, 0, l + w * 0.1, 0);
  g.addColorStop(0, '#0003');
  g.addColorStop(0.45, '#fff4');
  g.addColorStop(0.6, '#0004');
  g.addColorStop(1, '#0000');
  x.fillStyle = g;
  x.fillRect(l, t, w * 0.1, h);
  x.restore();
}

// Everything stays between y=270 and y=1600: Instagram covers the rest with its own buttons
function backdrop(x) {
  // fills the frame; the slider moves along whichever side is cropped
  const k = Math.max(W / photo.width, H / photo.height),
    w = photo.width * k,
    h = photo.height * k,
    f = s.pos / 100;
  x.drawImage(photo, (W - w) * f, (H - h) * f, w, h);
}
function glow(x) {
  if (photo) {
    x.shadowColor = '#0009';
    x.shadowBlur = 18;
  }
}
function darkness(im) {
  // enough shade for white text over the brighter parts of this photo
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const x = c.getContext('2d');
  x.drawImage(im, 0, 0, 32, 32);
  const d = x.getImageData(0, 0, 32, 32).data,
    v = [];
  for (let i = 0; i < d.length; i += 4) v.push((0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255);
  v.sort((a, b) => a - b);
  return String(
    Math.round(
      100 * Math.max(0.25, Math.min(0.6, 1 - 0.45 / Math.max(0.01, v[Math.floor(v.length * 0.97)]))),
    ),
  );
}
function draw(x) {
  const p = palette(),
    ink = photo ? '#ffffff' : inkOn(p.bg),
    q = quoted();
  cut = false;
  x.fillStyle = p.bg;
  x.fillRect(0, 0, W, H);
  if (photo) backdrop(x);
  if (photo && s.style !== 'marca') {
    x.fillStyle = `rgba(0,0,0,${s.dark / 100})`;
    x.fillRect(0, 0, W, H);
  }
  if (s.style === 'marca') {
    const L = 80,
      PW = W - 160,
      pad = 76,
      iw = PW - pad * 2,
      cw = img ? 124 : 0,
      ch = img ? 186 : 0,
      tw = iw - (img ? cw + 32 : 0);
    const t = fit(x, q, iw, 900, 80, 32, SERIF, 1.46);
    const a = fit(x, s.book.trim(), tw, 110, 42, 30, (n) => SANS(n, 700), 1.18),
      c = fit(x, credit(), tw, 90, 36, 28, (n) => SANS(n, 400), 1.25);
    const fh = Math.max(ch, a.h + c.h + 6),
      ph = pad + t.h + 60 + fh + pad,
      top = Math.round(935 - ph / 2);
    x.save();
    x.shadowColor = '#0005';
    x.shadowBlur = 70;
    x.shadowOffsetY = 30;
    x.fillStyle = mix(p.bg, '#ffffff', 0.72);
    box(x, L + 16, top + 18, PW, ph, 14);
    x.fill();
    x.restore();
    x.fillStyle = '#fff';
    box(x, L, top, PW, ph, 14);
    x.fill();
    x.font = SERIF(t.n);
    x.fillStyle = p.mark;
    t.lines.forEach((v, i) => {
      const w = x.measureText(v).width,
        y = top + pad + i * t.lh,
        a = t.n * 0.1,
        o = ((i % 3) - 1) * 3;
      x.beginPath();
      x.moveTo(L + pad - 14, y + a + o);
      x.lineTo(L + pad + w + 14 + o, y + a - 4);
      x.lineTo(L + pad + w + 9 - o, y + t.n * 1.27);
      x.lineTo(L + pad - 10 + o, y + t.n * 1.27 + 4);
      x.fill();
    });
    x.fillStyle = '#17151c';
    put(x, t, L + pad, top + pad);
    const fy = top + pad + t.h + 60;
    let fl = L + pad;
    if (img) {
      x.save();
      box(x, fl, fy, cw, ch, 8);
      x.clip();
      crop(x, img, fl, fy, cw, ch);
      x.restore();
      fl += cw + 32;
    }
    const ty = fy + (fh - a.h - c.h - 6) / 2;
    x.fillStyle = '#17151c';
    x.font = SANS(a.n, 700);
    put(x, a, fl, ty);
    x.fillStyle = '#5d5866';
    x.font = SANS(c.n, 400);
    put(x, c, fl, ty + a.h + 6);
  } else if (s.style === 'libro') {
    const bw = 400,
      bh = 600,
      t = fit(x, q, 860, 440, 66, 32, SERIF, 1.36);
    const a = fit(x, s.book.trim(), 860, 100, 40, 30, (n) => SANS(n, 700), 1.2),
      c = fit(x, credit(), 860, 50, 34, 26, (n) => SANS(n, 400), 1.25);
    let y = Math.round(935 - (bh + 72 + t.h + 44 + a.h + c.h + 4) / 2);
    if (!photo) {
      const g = x.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, mix(p.bg, '#ffffff', 0.1));
      g.addColorStop(1, mix(p.bg, '#000000', lum(p.bg) > 0.22 ? 0.08 : 0.3));
      x.fillStyle = g;
      x.fillRect(0, 0, W, H);
    }
    drawBook(x, (W - bw) / 2, y, bw, bh, p);
    y += bh + 72;
    glow(x);
    x.fillStyle = ink;
    x.font = SERIF(t.n);
    put(x, t, W / 2, y, 'center');
    y += t.h + 44;
    x.font = SANS(a.n, 700);
    put(x, a, W / 2, y, 'center');
    x.font = SANS(c.n, 400);
    put(x, c, W / 2, y + a.h + 4, 'center');
  } else {
    const t = fit(x, q, 880, 1040, 118, 38, SERIF, 1.26),
      cw = img ? 124 : 0,
      tw = 880 - (img ? 156 : 0);
    const a = fit(x, s.book.trim(), tw, 110, 46, 32, (n) => SANS(n, 700), 1.18),
      c = fit(x, credit(), tw, 90, 38, 28, (n) => SANS(n, 400), 1.25);
    const fh = Math.max(img ? 186 : 0, a.h + c.h + 6),
      top = Math.round(935 - (t.h + 80 + fh) / 2),
      fy = top + t.h + 80;
    let l = 100;
    x.save();
    glow(x);
    x.fillStyle = ink;
    x.font = SERIF(t.n);
    put(x, t, l, top);
    x.restore();
    if (img) {
      x.save();
      box(x, l, fy, cw, 186, 8);
      x.clip();
      crop(x, img, l, fy, cw, 186);
      x.restore();
      l += 156;
    }
    const ty = fy + (fh - a.h - c.h - 6) / 2;
    glow(x);
    x.fillStyle = ink;
    x.font = SANS(a.n, 700);
    put(x, a, l, ty);
    x.font = SANS(c.n, 400);
    put(x, c, l, ty + a.h + 6);
  }
}
const cv = document.createElement('canvas');
cv.width = W;
cv.height = H;
async function render() {
  const me = ++turn,
    x = cv.getContext('2d'),
    type = photo ? 'image/jpeg' : 'image/png';
  x.save();
  draw(x);
  x.restore();
  const blob = await new Promise((r) => cv.toBlob(r, type, 0.92));
  if (me !== turn || !blob) return;
  file = new File([blob], photo ? 'cita.jpg' : 'cita.png', { type });
  const old = url;
  url = URL.createObjectURL(blob);
  $('out').src = url;
  if (old) setTimeout(() => URL.revokeObjectURL(old), 2000);
  $('out').alt = 'Historia con la cita ' + quoted() + ' de ' + (s.book || 'tu libro');
  $('stage').style.setProperty(
    '--stage',
    mix((photo && s.tone) || palette().bg, '#000000', photo ? 0.5 : 0.28),
  );
  $('count').textContent = cut
    ? 'El texto no cabe completo. Acórtalo o quita saltos de línea.'
    : s.quote.length + ' de 600 caracteres';
  button();
}
function later() {
  file = null;
  clearTimeout(timer);
  timer = setTimeout(render, 120);
  button();
  save();
}
function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {}
}

// Sharing: the phone's share menu on its own site, saving inside Claude
const canShare = () => {
  try {
    return !inClaude && !!file && !!navigator.canShare?.({ files: [file] });
  } catch {
    return false;
  }
};
function button() {
  const share = canShare();
  $('go').disabled = !file || !s.quote.trim();
  if (!file) return;
  $('go').hidden = inClaude && !downloads;
  $('go').textContent = share ? 'Compartir historia' : 'Guardar imagen';
  if (!$('msg').dataset.keep)
    $('msg').textContent = share
      ? 'Elige Instagram en el menú de tu teléfono.'
      : 'Después abre Instagram, crea una historia y elige esta imagen.';
}
const say = (t) => {
  $('msg').dataset.keep = 1;
  $('msg').textContent = t;
};
async function go(e) {
  e.preventDefault();
  if (!file) return;
  try {
    if (canShare()) {
      await navigator.share({ files: [file] });
      return;
    }
    if (downloads) await downloads.save({ filename: file.name, data: file });
    else if (!inClaude) {
      const a = document.createElement('a');
      a.href = url;
      a.download = file.name;
      a.click();
    } else return;
    say('Listo. Abre Instagram, crea una historia y elige la imagen guardada.');
  } catch (err) {
    if (err?.name !== 'AbortError')
      say('No se guardó la imagen. Inténtalo de nuevo o mantén presionada la vista previa.');
  }
}

// Controls
function controls() {
  $('styles').innerHTML = STYLES.map(
    ([k, n]) => `<label><input type="radio" name="style" id="st-${k}" value="${k}"><span>${n}</span></label>`,
  ).join('');
  const all = [...COLORS];
  if (s.own) all.unshift(['portada', s.own, '', 'Color de la portada']);
  $('colors').innerHTML = all
    .map(
      ([k, c, , n]) =>
        `<label title="${n}"><input type="radio" name="color" id="co-${k}" value="${k}" aria-label="${n}"><span style="--c:${c}"></span></label>`,
    )
    .join('');
  for (const k of ['style', 'color'])
    for (const e of document.getElementsByName(k)) e.checked = e.value === s[k];
  for (const k of F) if ($(k).value !== s[k]) $(k).value = s[k];
  $('photoText').textContent = photo ? 'Cambiar foto' : 'Poner una foto';
  $('dropPhoto').hidden = $('tune').hidden = !photo;
  $('pos').value = s.pos;
  $('dark').value = s.dark;
  colorBox();
  $('drop').hidden = !s.cover;
  $('coverText').textContent = s.cover ? 'Cambiar portada' : 'Añadir foto de la portada';
}
const colorBox = () => {
  $('darkBox').hidden = s.style === 'marca';
  $('colorBox').hidden = !!photo && (s.style === 'color' || (s.style === 'libro' && !!img));
}; // hide what has no effect on this style
const load = (src) =>
  new Promise((ok, no) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = no;
    i.src = src;
  });
F.forEach((k) =>
  $(k).addEventListener('input', (e) => {
    s[k] = e.target.value;
    searchLink();
    later();
  }),
);
for (const k of ['styles', 'colors'])
  $(k).addEventListener('change', (e) => {
    s[e.target.name] = e.target.value;
    colorBox();
    later();
  });
$('cover').addEventListener('change', async (e) => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  try {
    await setCover(f);
  } catch {
    say('No pude abrir esa foto. Prueba con una JPG o PNG.');
  }
});
async function shrink(blob, max, q) {
  const u = URL.createObjectURL(blob);
  try {
    const i = await load(u),
      k = Math.min(1, max / Math.max(i.width, i.height)),
      c = document.createElement('canvas');
    c.width = Math.round(i.width * k);
    c.height = Math.round(i.height * k);
    c.getContext('2d').drawImage(i, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', q);
  } finally {
    URL.revokeObjectURL(u);
  }
}
async function setCover(blob) {
  s.cover = await shrink(blob, 900, 0.88);
  img = await load(s.cover);
  s.own = coverColor(img);
  s.color = 'portada';
  controls();
  later();
}
const keepPhoto = () => {
  try {
    photoSrc ? localStorage.setItem(KEY + '-fondo', photoSrc) : localStorage.removeItem(KEY + '-fondo');
  } catch {}
};
$('photo').addEventListener('change', async (e) => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  try {
    const src = await shrink(f, 2200, 0.85);
    photo = await load(src);
    photoSrc = src;
    s.tone = coverColor(photo);
    s.dark = darkness(photo);
    s.pos = '50';
    keepPhoto();
    controls();
    later();
  } catch {
    say('No pude abrir esa foto. Prueba con una JPG o PNG.');
  }
});
$('dropPhoto').addEventListener('click', () => {
  photo = null;
  photoSrc = s.tone = '';
  keepPhoto();
  controls();
  later();
});
for (const k of ['pos', 'dark'])
  $(k).addEventListener('input', (e) => {
    s[k] = e.target.value;
    later();
  });

// Cover search in Open Library. Pages inside Claude cannot call other sites, so there it is only a link
let ask = 0;
const terms = () =>
  [s.book, s.author]
    .map((v) => v.trim())
    .filter(Boolean)
    .join(' ');
function searchLink() {
  $('ol').href = 'https://openlibrary.org/search?q=' + encodeURIComponent(terms());
}
$('find').hidden = inClaude;
$('outside').hidden = !inClaude;
$('find').addEventListener('click', async () => {
  const me = ++ask,
    note = (v) => {
      $('found').textContent = v;
    },
    box = $('hits');
  box.hidden = true;
  box.replaceChildren();
  if (!s.book.trim()) return note('Escribe primero el nombre del libro.');
  note('Buscando portadas…');
  try {
    const r = await fetch(
      'https://openlibrary.org/search.json?' +
        new URLSearchParams({ q: terms(), lang: 'es', limit: '30', fields: 'title,author_name,cover_i' }),
      { signal: AbortSignal.timeout(15000) },
    );
    if (!r.ok) throw Error(r.status);
    const docs = (await r.json()).docs
      .filter((d) => Number.isInteger(d.cover_i) && d.cover_i > 0)
      .slice(0, 12);
    if (me !== ask) return;
    if (!docs.length) return note('No encontré portadas. Prueba con otro título o añade una foto.');
    for (const d of docs) {
      const b = document.createElement('button'),
        i = new Image(),
        src = (z) => `https://covers.openlibrary.org/b/id/${d.cover_i}-${z}.jpg`;
      b.type = 'button';
      i.alt = [d.title, d.author_name?.[0]].filter(Boolean).join(', ');
      b.title = i.alt;
      i.onerror = () => b.remove();
      i.src = src('M');
      b.append(i);
      b.addEventListener('click', async () => {
        const mine = ++ask;
        note('Cargando portada…');
        try {
          const p = await fetch(src('L'), { signal: AbortSignal.timeout(20000) });
          if (!p.ok) throw Error(p.status);
          const blob = await p.blob();
          if (mine !== ask) return;
          await setCover(blob);
          note('Portada añadida. Portadas de Open Library.');
        } catch {
          if (mine === ask) note('No pude cargar esa portada. Elige otra o añade una foto.');
        }
      });
      box.append(b);
    }
    box.hidden = false;
    note('Elige una portada. Resultados de Open Library.');
  } catch {
    if (me === ask) note('No pude buscar ahora. Inténtalo más tarde o añade una foto.');
  }
});
$('drop').addEventListener('click', () => {
  s.cover = s.own = '';
  img = null;
  if (s.color === 'portada') s.color = 'azul';
  controls();
  later();
});
$('f').addEventListener('submit', go);

async function start(d) {
  let bg = d?.photoSrc;
  if (!d || (!d.quote && !d.book))
    try {
      d = JSON.parse(localStorage.getItem(KEY));
    } catch {}
  if (d) for (const k in s) if (typeof d[k] === 'string') s[k] = d[k];
  if (!/^#[0-9a-f]{6}$/.test(s.own)) s.own = '';
  if (s.cover)
    try {
      img = await load(s.cover);
    } catch {
      s.cover = s.own = '';
    }
  for (const k of ['pos', 'dark']) if (!/^\d{1,3}$/.test(s[k])) s[k] = '50';
  if (s.tone && !/^#[0-9a-f]{6}$/.test(s.tone)) s.tone = '';
  if (!bg)
    try {
      bg = localStorage.getItem(KEY + '-fondo');
    } catch {}
  if (bg)
    try {
      photo = await load(bg);
      photoSrc = bg;
    } catch {}
  if (s.color === 'portada' && !s.own) s.color = 'azul';
  controls();
  searchLink();
  render();
  try {
    await Promise.all([
      document.fonts.load(SERIF(60), '“áñ'),
      document.fonts.load(SANS(40, 700), 'áñ'),
      document.fonts.load(SANS(40, 400), 'áñ'),
    ]);
  } catch {}
  render();
}
const hot = self.claude?.hot;
hot?.snapshot?.(() => ({ ...s, photoSrc }));
if (hot?.ready) hot.ready(start);
else start(hot?.data);
if (inClaude)
  self.claude.use('downloads').then((d) => {
    downloads = d;
    button();
    if (!d) say('Mantén presionada la vista previa para guardarla.');
  });
