// Reads the text in a photo of a page, on the device itself: the photo is not sent anywhere.
// Uses Tesseract (vendor/tesseract), which is only downloaded the first time it is needed
const VENDOR = new URL('../vendor/tesseract/', import.meta.url).href;
const LONGEST_SIDE = 2400;

let engine = null;
let report = () => {};

// Starts the download. Calling it early, while the camera is open, saves waiting later
export function warmUp() {
  engine ||= start().catch((error) => {
    engine = null;
    throw error;
  });
  return engine;
}

async function start() {
  const { default: Tesseract } = await import(VENDOR + 'tesseract.esm.min.js');
  const worker = await Tesseract.createWorker('spa', Tesseract.OEM.LSTM_ONLY, {
    workerPath: VENDOR + 'worker.min.js',
    corePath: VENDOR,
    langPath: VENDOR.replace(/\/$/, ''),
    workerBlobURL: false,
    logger: ({ status, progress }) => status === 'recognizing text' && report(progress),
    errorHandler: () => {},
  });
  await worker.setParameters({ tessedit_pageseg_mode: Tesseract.PSM.AUTO });
  return worker;
}

// Frees the memory, which is a lot for a phone
export async function shutDown() {
  const running = engine;
  engine = null;
  await (await running?.catch(() => null))?.terminate();
}

// Returns paragraphs, each a list of words: [[{ text, unsure }]]
export async function readPage(image, onProgress) {
  report = onProgress;
  const worker = await warmUp();
  const { data } = await worker.recognize(clean(image), {}, { blocks: true, text: false });
  return (data.blocks || [])
    .flatMap((block) => block.paragraphs)
    .map((paragraph) => joinLines(paragraph.lines))
    .filter((words) => words.length);
}

// Book lines often end in the middle of a word: "cami-" + "naba" is one word
function joinLines(lines) {
  const words = [];
  let broken = false;
  for (const line of lines) {
    const found = line.words.filter(({ text }) => /[\p{L}\p{N}]|^[—–\-…¿¡]+$/u.test(text));
    found.forEach(({ text, confidence }, index) => {
      const unsure = confidence < 60;
      const last = words.at(-1);
      if (index === 0 && broken && /^\p{Ll}/u.test(text)) {
        last.text = last.text.replace(/[-‐¬]$/, '') + text;
        last.unsure ||= unsure;
      } else words.push({ text, unsure });
    });
    if (found.length) broken = /\p{L}[-‐¬]$/u.test(found.at(-1).text);
  }
  return words;
}

// Turns the photo into black text on white paper, removing shadows and yellow light:
// every point is compared with the average brightness around it
function clean(image) {
  const scale = Math.min(1, LONGEST_SIDE / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  const width = (canvas.width = Math.round(image.width * scale));
  const height = (canvas.height = Math.round(image.height * scale));
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.drawImage(image, 0, 0, width, height);
  const pixels = context.getImageData(0, 0, width, height);
  const { data } = pixels;

  const cell = 40;
  const columns = Math.ceil(width / cell);
  const rows = Math.ceil(height / cell);
  const sums = new Float32Array(columns * rows);
  const counts = new Float32Array(columns * rows);
  const gray = new Uint8ClampedArray(width * height);
  for (let y = 0, i = 0; y < height; y++)
    for (let x = 0; x < width; x++, i++) {
      gray[i] = 0.3 * data[i * 4] + 0.59 * data[i * 4 + 1] + 0.11 * data[i * 4 + 2];
      const at = ((y / cell) | 0) * columns + ((x / cell) | 0);
      sums[at] += gray[i];
      counts[at]++;
    }
  const light = (column, row) => {
    const at = Math.max(0, Math.min(rows - 1, row)) * columns + Math.max(0, Math.min(columns - 1, column));
    return sums[at] / counts[at];
  };

  const page = new Uint8ClampedArray(width * height);
  for (let y = 0, i = 0; y < height; y++) {
    const v = y / cell - 0.5;
    const row = Math.floor(v);
    for (let x = 0; x < width; x++, i++) {
      const u = x / cell - 0.5;
      const column = Math.floor(u);
      const top = light(column, row) * (1 - u + column) + light(column + 1, row) * (u - column);
      const bottom = light(column, row + 1) * (1 - u + column) + light(column + 1, row + 1) * (u - column);
      const around = top * (1 - v + row) + bottom * (v - row);
      const value = ((gray[i] / Math.max(around, 1) - 0.45) / 0.47) * 255;
      page[i] = value;
    }
  }
  const flat = flatten(page, width, height);
  for (let i = 0; i < flat.length; i++) data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = flat[i];
  context.putImageData(pixels, 0, 0);
  return canvas;
}

// Straightens tilted lines and the curve of an open book. The page is cut into narrow columns,
// and each one slides up or down until its lines continue those of the column before it.
// The top, middle and bottom are measured apart because a page rarely curves the same all over
function flatten(page, width, height) {
  const BANDS = 3;
  const REACH = 14;
  const step = Math.max(24, Math.round(width / 36));
  const strips = Math.floor(width / step);
  const bandHeight = Math.floor(height / BANDS);
  const shifts = [];

  for (let band = 0; band < BANDS; band++) {
    const from = Math.max(0, Math.round((band - 0.25) * bandHeight));
    const to = Math.min(height, Math.round((band + 1.25) * bandHeight));
    const size = to - from;
    const profile = (strip) => {
      const rows = new Float32Array(size);
      let ink = 0;
      for (let y = 0; y < size; y++) {
        const start = (from + y) * width + strip * step;
        for (let x = 0; x < step; x += 2) rows[y] += 255 - page[start + x];
        ink += rows[y];
      }
      const mean = ink / size;
      for (let y = 0; y < size; y++) rows[y] -= mean;
      return { rows, ink: mean / (step / 2) / 255 };
    };

    // From the middle outwards, where the photo is best
    const found = new Float32Array(strips);
    const middle = strips >> 1;
    for (const direction of [1, -1]) {
      let model = null;
      let shift = 0;
      let slope = 0;
      for (let strip = middle; strip >= 0 && strip < strips; strip += direction) {
        const { rows, ink } = profile(strip);
        if (ink > 0.02 && ink < 0.6) {
          if (model) {
            let best = -Infinity;
            let bestShift = shift + slope;
            const guess = Math.round(shift + slope);
            for (let move = guess - REACH; move <= guess + REACH; move++) {
              let score = 0;
              for (let y = Math.max(0, -move); y < Math.min(size, size - move); y += 2)
                score += model[y] * rows[y + move];
              score *= 1 - 0.012 * Math.abs(move - guess);
              if (score > best) {
                best = score;
                bestShift = move;
              }
            }
            slope = 0.5 * slope + 0.5 * (bestShift - shift);
            shift = bestShift;
          }
          model ||= new Float32Array(size);
          for (let y = 0; y < size; y++) model[y] = 0.75 * model[y] + (rows[y + shift] || 0);
        }
        found[strip] = shift;
      }
    }
    shifts.push(found);
  }

  const out = new Uint8ClampedArray(page.length).fill(255);
  for (let x = 0; x < width; x++) {
    const u = Math.max(0, Math.min(strips - 1.001, x / step - 0.5));
    const strip = u | 0;
    const at = shifts.map(
      (found) => found[strip] + (found[Math.min(strips - 1, strip + 1)] - found[strip]) * (u - strip),
    );
    for (let y = 0; y < height; y++) {
      const v = Math.max(0, Math.min(BANDS - 1.001, y / bandHeight - 0.5));
      const band = v | 0;
      const source = Math.round(y + at[band] + (at[band + 1] - at[band]) * (v - band));
      if (source >= 0 && source < height) out[y * width + x] = page[source * width + x];
    }
  }
  return out;
}
