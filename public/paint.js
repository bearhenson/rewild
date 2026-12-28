import { ADDITIONS } from './additions.js';

// Each chapter is one painting that grows over its 24 puzzles. Puzzle 1 takes a pencil sketch to a finished landscape;
// every later puzzle starts from the picture so far and adds plants and surroundings, then animals when it is won.
// Progress lays brush strokes of the next picture over the last, so the scene is truly painted in, not faded in.
const W = 1600, H = 1000, BASE = 3;

export function random(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

// `changed(x, y)` says whether the two paintings differ there; strokes that would show nothing are skipped.
export function planStrokes(layer, changed, rnd = random(layer * 7919)) {
  const strokes = [];
  for (let y = 0; y < H + 25; y += 42) for (let x = -40; x < W + 80; x += 105) {
    const cx = x + rnd() * 50, cy = y + rnd() * 24;
    if (!changed(cx, cy)) continue;
    strokes.push({ x: cx, y: cy, length: 170 + rnd() * 90, width: 58 + rnd() * 26, angle: (layer > 2 ? -0.5 : 0) + (rnd() - 0.5) * 0.5, bend: (rnd() - 0.5) * 40, order: cy + rnd() * (layer > 3 ? 1400 : 170) });
  }
  return strokes.sort((a, b) => a.order - b.order);
}

// Goals fill every layer but the last, which waits for the finished puzzle.
export function strokesAt(progress, ends) {
  if (progress >= 1) return ends.at(-1);
  const at = Math.max(0, progress) * (ends.length - 2), layer = Math.floor(at);
  return Math.floor(ends[layer] + (ends[layer + 1] - ends[layer]) * (at - layer));
}

export async function load(src, retry = true) {
  const image = new Image();
  image.src = src;
  try { await image.decode(); return image; }
  catch (error) { if (retry) return load(src, false); throw error; }
}

function differs(a, b) {
  const w = 64, h = 40, pixels = [a, b].map(image => {
    const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, 0, 0, w, h);
    return context.getImageData(0, 0, w, h).data;
  });
  return (x, y) => {
    const col = Math.floor(x / W * w), row = Math.floor(y / H * h);
    for (let r = row - 1; r <= row + 1; r++) for (let c = col - 2; c <= col + 2; c++) {
      if (r < 0 || c < 0 || r >= h || c >= w) continue;
      const i = (r * w + c) * 4;
      if (Math.abs(pixels[0][i] - pixels[1][i]) + Math.abs(pixels[0][i + 1] - pixels[1][i + 1]) + Math.abs(pixels[0][i + 2] - pixels[1][i + 2]) > 8) return true;
    }
    return false;
  };
}

const file = (art, name) => load(`./assets/art/${art}${name}.webp`);

function copy(image) {
  const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
  canvas.getContext('2d').drawImage(image, 0, 0);
  return canvas;
}

// What puzzle `number` adds: [image, x, y] for the plants, then for the animals.
const pieces = (art, number) => Promise.all(['a', 'b'].map(async (part, i) =>
  [await file(art, String(number).padStart(2, '0') + part), ...ADDITIONS[art][number - 2][i + 1]]));

// Calls `each(number, canvas)` with the picture after 0 puzzles (the sketch), 1, 2 and so on up to `last`.
export async function gallery(art, last, each) {
  const [sketch, land, ...added] = await Promise.all([file(art, 0), file(art, BASE), ...Array.from({ length: Math.max(0, last - 1) }, (_, i) => pieces(art, i + 2))]);
  const canvas = copy(sketch), context = canvas.getContext('2d');
  each?.(0, canvas);
  if (last > 0) { context.drawImage(land, 0, 0); each?.(1, canvas); }
  added.forEach((parts, i) => { for (const part of parts) context.drawImage(...part); each?.(i + 2, canvas); });
  return canvas;
}

async function pictures(art, number) {
  if (number === 1) return (await Promise.all(Array.from({ length: BASE + 1 }, (_, i) => file(art, i)))).map(copy);
  const [before, parts] = await Promise.all([gallery(art, number - 1), pieces(art, number)]), images = [before];
  for (const part of parts) { const next = copy(images.at(-1)); next.getContext('2d').drawImage(...part); images.push(next); }
  return images;
}

// Only the scene on show is kept; full-size pictures are too much memory to hold for every puzzle.
let latest = {};
function scene(art, number) {
  const key = art + number;
  if (latest.key === key) return latest.loading;
  const loading = pictures(art, number).then(images => {
    const strokes = [], ends = [0];
    for (let layer = 1; layer < images.length; layer++) {
      strokes.push(...planStrokes(number > 1 ? BASE + layer : layer, differs(images[layer - 1], images[layer])).map(s => ({ ...s, layer })));
      ends.push(strokes.length);
    }
    return { images, strokes, ends, patterns: [] };
  });
  latest = { key, loading };
  loading.catch(() => { if (latest.loading === loading) latest = {}; });
  return loading;
}

export class Painting {
  constructor(canvas) {
    canvas.width = W; canvas.height = H;
    this.context = canvas.getContext('2d');
    this.context.lineCap = this.context.lineJoin = 'round';
    this.done = 0;
  }

  // Resolves once the paint is dry (or at once when not animated).
  async show(art, number, progress, animate = false) {
    const request = this.request = Symbol();
    const next = await scene(art, number);
    if (request !== this.request) return;
    const target = strokesAt(progress, next.ends);
    cancelAnimationFrame(this.frame);
    this.finish?.();
    if (next !== this.scene || target < this.done || !animate) {
      this.scene = next;
      const layer = next.ends.findLastIndex(end => end <= target);
      this.context.drawImage(next.images[layer], 0, 0);
      this.done = next.ends[layer];
      this.advance(target);
      return;
    }
    if (target === this.done) return;
    const from = this.done, duration = Math.min(3200, 700 + (target - from) * 14), start = performance.now();
    return new Promise(resolve => {
      this.finish = resolve;
      const step = now => {
        const t = Math.min(1, (now - start) / duration);
        this.advance(Math.round(from + (target - from) * t));
        if (t < 1) this.frame = requestAnimationFrame(step); else resolve();
      };
      this.frame = requestAnimationFrame(step);
    });
  }

  advance(target) {
    const { images, strokes, ends } = this.scene;
    while (this.done < target) {
      this.stroke(strokes[this.done++]);
      // The last stroke of a layer settles the few gaps between bristles.
      const layer = ends.indexOf(this.done);
      if (layer > 0) this.context.drawImage(images[layer], 0, 0);
    }
  }

  stroke({ x, y, length, width, angle, bend, layer }) {
    const c = this.context, rnd = random(Math.floor(x * 31 + y * 17) + 1), bristles = 8;
    // One pattern per layer and one path per stroke: making either afresh for each bristle drops frames.
    c.strokeStyle = this.scene.patterns[layer] ??= c.createPattern(this.scene.images[layer], 'no-repeat');
    c.lineWidth = width / bristles * 1.55;
    c.beginPath();
    const dx = Math.cos(angle), dy = Math.sin(angle);
    for (let i = 0; i < bristles; i++) {
      const across = ((i + 0.5) / bristles - 0.5) * width, a = -length / 2 + rnd() * 34, b = length / 2 - rnd() * 34;
      const at = (along, lift = 0) => [x + dx * along - dy * (across + lift), y + dy * along + dx * (across + lift)];
      c.moveTo(...at(a)); c.quadraticCurveTo(...at(0, bend), ...at(b));
    }
    c.stroke();
  }
}
