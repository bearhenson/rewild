import { LEVELS } from './levels.js';

export const SIZE = 8;
export const TYPES = ['Water', 'Seed', 'Flower', 'Sunlight', 'Soil', 'Shelter'];
export const RESOURCE_KEYS = ['water', 'seeds', 'flowers', 'sunlight', 'soil', 'shelter'];
export const GOAL_LABELS = { water: 'Water', seeds: 'Seeds', flowers: 'Flowers', sunlight: 'Sunlight', soil: 'Soil', shelter: 'Shelter', dry: 'Dry ground', debris: 'Litter', channel: 'Barriers' };
export const targets = state => LEVELS[state?.levelId]?.goals ?? { water: 12, seeds: 12 };
const blocked = terrain => ['void', 'debris', 'channel'].includes(terrain);

function random(state) {
  state.rng = (Math.imul(state.rng, 1664525) + 1013904223) >>> 0;
  return state.rng / 4294967296;
}

function runs(board) {
  const found = [];
  for (let row = 0; row < SIZE; row++) for (let col = 0; col < SIZE; col++) {
    const i = row * SIZE + col;
    if (board[i] < 0) continue;
    for (const step of [1, SIZE]) {
      if ((step === 1 && col > 0 && board[i - 1] === board[i]) || (step === SIZE && row > 0 && board[i - SIZE] === board[i])) continue;
      const line = [];
      for (let n = i; n < 64 && (step === SIZE || Math.floor(n / SIZE) === row) && board[n] === board[i]; n += step) line.push(n);
      if (line.length >= 3) found.push({ cells: line, direction: step === 1 ? 1 : 2 });
    }
  }
  return found;
}

export function matches(board) { return [...new Set(runs(board).flatMap(run => run.cells))]; }

export function adjacent(a, b) {
  return Number.isInteger(a) && Number.isInteger(b) && a >= 0 && b >= 0 && a < 64 && b < 64 &&
    (Math.abs(a - b) === SIZE || (Math.floor(a / SIZE) === Math.floor(b / SIZE) && Math.abs(a - b) === 1));
}

export function legalMoves(board) {
  const moves = [];
  for (let a = 0; a < 64; a++) for (const b of [a + 1, a + SIZE]) {
    if (!adjacent(a, b) || board[a] < 0 || board[b] < 0 || board[a] === board[b]) continue;
    const copy = [...board];
    [copy[a], copy[b]] = [copy[b], copy[a]];
    const cleared = matches(copy);
    if (cleared.length) moves.push({ a, b, resources: cleared.map(i => copy[i]) });
  }
  return moves;
}

function freshBoard(state) {
  for (let attempt = 0; attempt < 200; attempt++) {
    const board = [];
    for (let i = 0; i < 64; i++) {
      if (blocked(state.terrain?.[i])) { board.push(-1); continue; }
      const choices = TYPES.map((_, n) => n).filter(t =>
        !(i % SIZE >= 2 && board[i - 1] === t && board[i - 2] === t) &&
        !(i >= SIZE * 2 && board[i - SIZE] === t && board[i - SIZE * 2] === t));
      board.push(choices[Math.floor(random(state) * choices.length)]);
    }
    if (legalMoves(board).length) return board;
  }
  throw new Error('Could not prepare a playable board. Please try again.');
}

export function newGame(seed = 518, levelId, assisted = false) {
  const level = LEVELS[levelId];
  if (levelId !== undefined && (!Number.isInteger(levelId) || !level)) throw new Error('Unknown puzzle.');
  const state = { version: 1, board: [], moves: level ? level.moves + (assisted ? 8 : 0) : 20, water: 0, seeds: 0, rng: seed >>> 0, restored: false };
  if (level) Object.assign(state, { levelId, assisted, terrain: [...level.terrain], specials: Array(64).fill(0), flowers: 0, sunlight: 0, soil: 0, shelter: 0, dry: 0, debris: 0, channel: 0 });
  state.board = freshBoard(state);
  return state;
}

export function outcome(state) {
  if (Object.entries(targets(state)).every(([key, goal]) => state[key] >= goal)) return 'won';
  return state.moves === 0 ? 'lost' : 'playing';
}

export function recoverBoard(state) {
  if (legalMoves(state.board).length) return false;
  const cells = state.board.map((t, i) => t >= 0 ? i : -1).filter(i => i >= 0);
  for (let attempt = 0; attempt < 200; attempt++) {
    for (let n = cells.length - 1; n > 0; n--) {
      const i = cells[n], j = cells[Math.floor(random(state) * (n + 1))];
      [state.board[i], state.board[j]] = [state.board[j], state.board[i]];
      if (state.specials) [state.specials[i], state.specials[j]] = [state.specials[j], state.specials[i]];
    }
    if (!matches(state.board).length && legalMoves(state.board).length) return true;
  }
  // shortcut: pathological distributions are regenerated; keep earned Rain Showers and all goal progress.
  state.board = freshBoard(state);
  return true;
}

export function swap(state, a, b) {
  if (outcome(state) !== 'playing' || !adjacent(a, b) || state.board[a] < 0 || state.board[b] < 0) return { valid: false, state, frames: [] };
  const next = { ...state, board: [...state.board] };
  if (state.terrain) { next.terrain = [...state.terrain]; next.specials = [...state.specials]; [next.specials[a], next.specials[b]] = [next.specials[b], next.specials[a]]; }
  [next.board[a], next.board[b]] = [next.board[b], next.board[a]];
  let found = runs(next.board);
  if (!found.length) return { valid: false, state, frames: [] };
  next.moves--;
  const frames = [];
  while (found.length) {
    if (frames.length >= 100) throw new Error('The habitat needs a moment. Your previous move is safe; try again.');
    const clear = new Set(found.flatMap(run => run.cells));
    const created = new Map();
    if (LEVELS[next.levelId]?.rain) for (const run of found) {
      if (run.cells.length < 4 || run.cells.some(i => next.specials[i])) continue;
      const anchor = [b, a].find(i => run.cells.includes(i)) ?? run.cells[Math.floor(run.cells.length / 2)];
      created.set(anchor, run.direction);
    }
    const frame = { board: [...next.board], cleared: [], fallFrom: [], fallRows: [], specials: next.specials ? [...next.specials] : undefined, terrain: next.terrain ? [...next.terrain] : undefined };
    const activated = new Set(), watered = new Set();
    if (next.specials) for (const i of clear) {
      if (!next.specials[i] || activated.has(i)) continue;
      activated.add(i);
      for (let n = 0; n < 8; n++) {
        const cell = next.specials[i] === 1 ? Math.floor(i / 8) * 8 + n : i % 8 + n * 8;
        if (next.terrain[cell] !== 'void') clear.add(cell);
        // The water helper's shower waters its whole line, whoever is standing there.
        if (next.board[i] === 0) watered.add(cell);
      }
    }
    for (const i of created.keys()) clear.delete(i);
    const opened = new Set();
    for (const i of clear) {
      const resource = RESOURCE_KEYS[next.board[i]];
      if (resource && (state.levelId !== undefined || next.board[i] < 2)) next[resource]++;
      if (!next.terrain) continue;
      if (next.terrain[i] === 'dry' && (next.board[i] === 0 || watered.has(i))) { next.dry++; next.terrain[i] = null; }
      if (['debris', 'channel'].includes(next.terrain[i])) opened.add(i);
      for (const neighbor of [i - 8, i - 1, i + 1, i + 8]) {
        if (!adjacent(i, neighbor)) continue;
        if (next.terrain[neighbor] === 'debris' || (next.terrain[neighbor] === 'channel' && next.board[i] === 0)) opened.add(neighbor);
      }
    }
    for (const i of opened) { next[next.terrain[i]]++; next.terrain[i] = null; clear.add(i); }
    if (next.specials) {
      for (const i of clear) next.specials[i] = 0;
      for (const [i, direction] of created) next.specials[i] = direction;
    }
    frame.cleared = [...clear];
    frame.created = [...created.keys()];
    frame.activated = [...activated];
    for (let col = 0; col < SIZE; col++) {
      let end = 7;
      while (end >= 0) {
        if (blocked(next.terrain?.[end * 8 + col])) { frame.fallFrom[end * 8 + col] = end * 8 + col; frame.fallRows[end * 8 + col] = 0; end--; continue; }
        let start = end;
        while (start > 0 && !blocked(next.terrain?.[(start - 1) * 8 + col])) start--;
        const remaining = [];
        for (let row = end; row >= start; row--) {
          const i = row * 8 + col;
          if (!clear.has(i)) remaining.push({ tile: next.board[i], special: next.specials?.[i] ?? 0, from: i });
        }
        const removedCount = end - start + 1 - remaining.length;
        for (let row = end; row >= start; row--) {
          const i = row * 8 + col, source = remaining.shift();
          next.board[i] = source ? source.tile : Math.floor(random(next) * 6);
          if (next.specials) next.specials[i] = source?.special ?? 0;
          frame.fallFrom[i] = source ? source.from : i - removedCount * 8;
          frame.fallRows[i] = source ? Math.floor(source.from / 8) - row : -removedCount;
        }
        end = start - 1;
      }
    }
    frame.after = [...next.board];
    frame.specialsAfter = next.specials ? [...next.specials] : undefined;
    frame.terrainAfter = next.terrain ? [...next.terrain] : undefined;
    frame.progress = Object.fromEntries([...RESOURCE_KEYS, 'dry', 'debris', 'channel'].map(key => [key, next[key] ?? 0]));
    frames.push(frame);
    found = runs(next.board);
  }
  next.restored ||= outcome(next) === 'won';
  const reshuffled = outcome(next) === 'playing' && recoverBoard(next);
  return { valid: true, state: next, frames, reshuffled };
}

export function hintMove(state) {
  let best = null, score = -Infinity;
  for (const move of legalMoves(state.board)) {
    const result = swap(state, move.a, move.b);
    let value = 0;
    for (const [key, target] of Object.entries(targets(state))) {
      const remaining = Math.max(0, target - state[key]);
      value += Math.min(remaining, result.state[key] - state[key]) * (['dry', 'debris', 'channel'].includes(key) ? 5 : 1 + remaining / target);
    }
    value += result.frames.reduce((n, frame) => n + frame.created.length * 0.4, 0);
    if (outcome(result.state) === 'won') value += 1000;
    if (value > score) { score = value; best = move; }
  }
  return best;
}

export function validSave(s) {
  if (!s || s.version !== 1 || !Array.isArray(s.board) || s.board.length !== 64 ||
    !Number.isInteger(s.rng) || s.rng < 0 || s.rng > 4294967295 || typeof s.restored !== 'boolean') return false;
  const level = s.levelId === undefined ? null : LEVELS[s.levelId];
  if (s.levelId !== undefined && (!Number.isInteger(s.levelId) || !level)) return false;
  if (!level && (s.terrain !== undefined || s.specials !== undefined || s.assisted !== undefined)) return false;
  if (!Number.isInteger(s.moves) || s.moves < 0 || s.moves > (level ? level.moves + (s.assisted ? 8 : 0) : 20)) return false;
  const counters = level ? [...RESOURCE_KEYS, 'dry', 'debris', 'channel'] : ['water', 'seeds'];
  if (!counters.every(k => Number.isInteger(s[k]) && s[k] >= 0 && s[k] < 10000)) return false;
  if (level) {
    if (typeof s.assisted !== 'boolean' || !Array.isArray(s.terrain) || s.terrain.length !== 64 || !Array.isArray(s.specials) || s.specials.length !== 64) return false;
    if (!s.terrain.every((t, i) => t === level.terrain[i] || (t === null && level.terrain[i] !== 'void'))) return false;
    for (const kind of ['dry', 'debris', 'channel']) if (s[kind] !== level.terrain.filter(t => t === kind).length - s.terrain.filter(t => t === kind).length) return false;
    if (!s.specials.every((t, i) => Number.isInteger(t) && t >= 0 && t <= 2 && (!blocked(s.terrain[i]) || t === 0))) return false;
  }
  return s.board.every((t, i) => Number.isInteger(t) && (blocked(s.terrain?.[i]) ? t === -1 : t >= 0 && t < 6)) && !matches(s.board).length;
}
