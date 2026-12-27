// Reading the pictures the person adds
import { hex } from './colors.js';

export const loadImage = (src) =>
  new Promise((ok, no) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = no;
    i.src = src;
  });

// Returns a smaller JPEG as a data URL
export async function shrink(blob, max, q) {
  const u = URL.createObjectURL(blob);
  try {
    const i = await loadImage(u),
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

// The strongest hue in the picture, not the muddy average
export function dominantColor(im) {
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

// Enough shade, in percent, for white text over the brighter parts of the photo
export function shadeFor(im) {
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
