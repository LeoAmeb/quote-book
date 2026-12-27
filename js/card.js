// Draws the 1080 x 1920 story.
// Text stays between y=270 and y=1600: Instagram covers the rest with its own buttons
import { inkOn, lum, mix, palette } from './colors.js';
import { media, state } from './state.js';

export const W = 1080;
export const H = 1920;

export const SERIF = (n) => `500 ${n}px Literata, Georgia, serif`;
export const SANS = (n, w = 600) => `${w} ${n}px "Instrument Sans", system-ui, sans-serif`;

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

// Largest size between max and min that fits in w x h. If none does, the text is cut with an ellipsis
function fit(x, text, w, h, max, min, font, lead) {
  for (let n = max; ; n -= 2) {
    x.font = font(n);
    const lines = wrap(x, text, w),
      lh = Math.round(n * lead);
    if (lines.length * lh <= h || n <= min) {
      const room = Math.max(1, Math.floor(h / lh));
      const cut = lines.length > room;
      if (cut) {
        lines.length = room;
        lines[room - 1] = lines[room - 1].replace(/.{0,2}$/, '…');
      }
      return { n, lines, lh, cut, h: lines.length * lh };
    }
  }
}

const put = (x, t, l, top, al = 'left') => {
  x.textAlign = al;
  x.textBaseline = 'alphabetic';
  t.lines.forEach((v, i) => x.fillText(v, l, top + i * t.lh + t.n * 0.98));
};

const EXAMPLE = {
  quote:
    'En un lugar de la Mancha, de cuyo nombre no quiero acordarme, no ha mucho tiempo que vivía un hidalgo de los de lanza en astillero, adarga antigua, rocín flaco y galgo corredor.',
  book: 'Don Quijote de la Mancha',
  author: 'Miguel de Cervantes',
  page: '',
};

// What the story says. Until something is written, an example shows how it will look
function words() {
  const written = ['quote', 'book', 'author'].some((key) => state[key].trim());
  return written ? state : EXAMPLE;
}

export const quoted = () =>
  '“' +
  (words()
    .quote.trim()
    .replace(/^["“«]\s*|\s*["”»]$/g, '') || 'Escribe aquí tu cita') +
  '”';
const credit = () =>
  [words().author.trim(), words().page.trim() && 'p. ' + words().page.trim()].filter(Boolean).join(', ');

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
// A book with its cover, or a plain one with the title when there is no picture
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
  if (media.cover) crop(x, media.cover, l, t, w, h);
  else {
    x.fillStyle = mix(p.mark, '#17151c', 0.88);
    x.fillRect(l, t + h * 0.72, w, h * 0.28);
    x.fillStyle = '#17151c';
    const a = fit(
      x,
      words().book.trim() || 'Tu libro',
      w * 0.72,
      h * 0.52,
      w * 0.15,
      w * 0.06,
      (n) => SANS(n, 700),
      1.1,
    );
    put(x, a, l + w * 0.15, t + h * 0.1);
    x.fillStyle = '#fff';
    const b = fit(x, words().author.trim(), w * 0.72, h * 0.16, w * 0.075, w * 0.045, (n) => SANS(n), 1.2);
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

// The photo fills the frame; the slider moves along whichever side is cropped
function backdrop(x) {
  const k = Math.max(W / media.photo.width, H / media.photo.height),
    w = media.photo.width * k,
    h = media.photo.height * k,
    f = state.pos / 100;
  x.drawImage(media.photo, (W - w) * f, (H - h) * f, w, h);
}
// Soft shadow that keeps white text readable over a photo
function glow(x) {
  if (media.photo) {
    x.shadowColor = '#0009';
    x.shadowBlur = 18;
  }
}

// White page with the quote marked in highlighter
function drawHighlighted(x, p) {
  const L = 80,
    PW = W - 160,
    pad = 76,
    iw = PW - pad * 2,
    cw = media.cover ? 124 : 0,
    ch = media.cover ? 186 : 0,
    tw = iw - (media.cover ? cw + 32 : 0);
  const t = fit(x, quoted(), iw, 900, 80, 32, SERIF, 1.46);
  const a = fit(x, words().book.trim(), tw, 110, 42, 30, (n) => SANS(n, 700), 1.18),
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
  if (media.cover) {
    x.save();
    box(x, fl, fy, cw, ch, 8);
    x.clip();
    crop(x, media.cover, fl, fy, cw, ch);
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
  return t.cut || a.cut || c.cut;
}

// The book on top, the quote below
function drawCover(x, p, ink) {
  const bw = 400,
    bh = 600,
    t = fit(x, quoted(), 860, 440, 66, 32, SERIF, 1.36);
  const a = fit(x, words().book.trim(), 860, 100, 40, 30, (n) => SANS(n, 700), 1.2),
    c = fit(x, credit(), 860, 50, 34, 26, (n) => SANS(n, 400), 1.25);
  let y = Math.round(935 - (bh + 72 + t.h + 44 + a.h + c.h + 4) / 2);
  if (!media.photo) {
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
  return t.cut || a.cut || c.cut;
}

// Only large text
function drawPlain(x, p, ink) {
  const t = fit(x, quoted(), 880, 1040, 118, 38, SERIF, 1.26),
    cw = media.cover ? 124 : 0,
    tw = 880 - (media.cover ? 156 : 0);
  const a = fit(x, words().book.trim(), tw, 110, 46, 32, (n) => SANS(n, 700), 1.18),
    c = fit(x, credit(), tw, 90, 38, 28, (n) => SANS(n, 400), 1.25);
  const fh = Math.max(media.cover ? 186 : 0, a.h + c.h + 6),
    top = Math.round(935 - (t.h + 80 + fh) / 2),
    fy = top + t.h + 80;
  let l = 100;
  x.save();
  glow(x);
  x.fillStyle = ink;
  x.font = SERIF(t.n);
  put(x, t, l, top);
  x.restore();
  if (media.cover) {
    x.save();
    box(x, l, fy, cw, 186, 8);
    x.clip();
    crop(x, media.cover, l, fy, cw, 186);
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
  return t.cut || a.cut || c.cut;
}

const DRAWERS = { libro: drawCover, marca: drawHighlighted, color: drawPlain };

// Paints the whole story. Returns true if some text did not fit
export function drawStory(x, style = state.style) {
  const p = palette(state);
  x.fillStyle = p.bg;
  x.fillRect(0, 0, W, H);
  if (media.photo) {
    backdrop(x);
    if (style !== 'marca') {
      x.fillStyle = `rgba(0,0,0,${state.dark / 100})`;
      x.fillRect(0, 0, W, H);
    }
  }
  const draw = DRAWERS[style] || drawCover;
  return draw(x, p, media.photo ? '#ffffff' : inkOn(p.bg));
}
