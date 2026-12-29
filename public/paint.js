import { ADDITIONS, LANDSCAPE, additionsFor } from './additions.js';

// Each chapter is one painting that grows over its 24 puzzles. Puzzles 1 to 5 take a pencil sketch to a finished landscape;
// every later puzzle adds plants and surroundings, then animals. The painting happens when a puzzle is won.
// Brush strokes of the next picture are laid over the last, so the scene is truly painted in, not faded in.
const W = 1600, H = 1000, BASE = LANDSCAPE.alpine.length;

export function random(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

// `changed(x, y)` says whether the two paintings differ there; strokes that would show nothing are skipped.
export function planStrokes(layer, changed, rnd = random(layer * 7919)) {
  const strokes = [];
  for (let y = 0; y < H + 25; y += 42) for (let x = -40; x < W + 80; x += 105) {
    const cx = x + rnd() * 50, cy = y + rnd() * 24;
    if (!changed(cx, cy)) continue;
    strokes.push({ x: cx, y: cy, length: 170 + rnd() * 90, width: 58 + rnd() * 26, angle: (layer > 3 ? -0.5 : 0) + (rnd() - 0.5) * 0.5, bend: (rnd() - 0.5) * 40, order: cy + rnd() * (layer > BASE ? 1400 : 170) });
  }
  return strokes.sort((a, b) => a.order - b.order);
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

// What puzzle `number` adds, as [image, x, y]: a whole stage of the landscape, or plants followed by animals.
const pieces = async (art, number) => number <= BASE ? [[await file(art, number), 0, 0]] :
  Promise.all(additionsFor(number).flatMap(i => ['a', 'b'].map(async (part, n) => [await file(art, String(i + 2).padStart(2, '0') + part), ...ADDITIONS[art][i][n + 1]])));

// Calls `each(number, canvas)` with the picture after 0 puzzles (the sketch), 1, 2 and so on up to `last`.
export async function gallery(art, last, each) {
  const [sketch, ...added] = await Promise.all([file(art, 0), ...Array.from({ length: last }, (_, i) => pieces(art, i + 1))]);
  const canvas = copy(sketch), context = canvas.getContext('2d');
  each?.(0, canvas);
  added.forEach((parts, i) => { for (const part of parts) context.drawImage(...part); each?.(i + 1, canvas); });
  return canvas;
}

async function pictures(art, number) {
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
      strokes.push(...planStrokes(number > BASE ? BASE + layer : number, differs(images[layer - 1], images[layer])).map(s => ({ ...s, layer })));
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
  }

  // Shows the picture as it stands after `number` puzzles. Animated, a step of one puzzle is painted in, or taken away again.
  // Resolves once the paint is dry.
  async show(art, number, animate = false) {
    const request = this.request = Symbol();
    this.hurry();
    if (this.art === art && this.number === number) return;
    const back = number < this.number;
    if (!animate || this.art !== art || Math.abs(number - this.number) !== 1) {
      const picture = await gallery(art, number);
      if (request !== this.request) return;
      this.context.drawImage(picture, 0, 0);
      Object.assign(this, { art, number });
      return;
    }
    const { images, strokes, ends, patterns } = await scene(art, Math.max(number, this.number));
    if (request !== this.request) return;
    Object.assign(this, { art, number });
    const total = strokes.length, duration = Math.min(4200, 1600 + total * 9), start = performance.now();
    let done = 0;
    const lay = () => {
      const at = back ? total - 1 - done : done, layer = strokes[at].layer, picture = back ? layer - 1 : layer;
      // One pattern per picture: making one afresh for each stroke drops frames.
      this.stroke(strokes[at], patterns[picture] ??= this.context.createPattern(images[picture], 'no-repeat'));
      done++;
      // The last stroke of a layer settles the few gaps between bristles.
      if (at === (back ? ends[layer - 1] : ends[layer] - 1)) this.context.drawImage(images[picture], 0, 0);
    };
    return new Promise(resolve => {
      this.settle = () => {
        cancelAnimationFrame(this.frame); this.settle = null;
        this.context.drawImage(images.at(back ? 0 : -1), 0, 0);
        resolve();
      };
      const step = now => {
        const t = Math.min(1, (now - start) / duration);
        while (done < total * t) lay();
        if (t < 1) this.frame = requestAnimationFrame(step); else this.settle();
      };
      this.frame = requestAnimationFrame(step);
    });
  }

  // Finishes at once whatever is being painted.
  hurry() { this.settle?.(); }

  // Gets the next puzzle's strokes ready, so a win is painted without a wait.
  prepare(art, number) { return scene(art, number); }

  stroke({ x, y, length, width, angle, bend }, pattern) {
    const c = this.context, rnd = random(Math.floor(x * 31 + y * 17) + 1), bristles = 8;
    // One path per stroke, not per bristle, for the same reason.
    c.strokeStyle = pattern;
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
