// Palettes and color math
// name, background, highlighter, label
export const COLORS = [
  ['azul', '#2b4bd6', '#ffe14d', 'Azul'],
  ['tomate', '#e8452c', '#ffc9b8', 'Tomate'],
  ['rosa', '#f59cc0', '#ffd1e3', 'Rosa'],
  ['sol', '#f7c325', '#ffe58a', 'Amarillo'],
  ['pino', '#0f5c4a', '#a9ecc9', 'Verde'],
  ['noche', '#221c35', '#d5c6ff', 'Noche'],
];

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const hex = (a) =>
  '#' +
  a
    .map((v) =>
      Math.round(Math.max(0, Math.min(255, v)))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('');
export const mix = (a, b, t) => hex(rgb(a).map((v, i) => v + (rgb(b)[i] - v) * t));
export const lum = (h) => {
  const [r, g, b] = rgb(h).map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const inkOn = (h) => (lum(h) > 0.22 ? '#17151c' : '#ffffff');

export function palette({ color, own }) {
  if (color === 'portada' && own) return { bg: own, mark: mix(own, '#ffffff', 0.62) };
  const [, bg, mark] = COLORS.find(([name]) => name === color) || COLORS[0];
  return { bg, mark };
}
