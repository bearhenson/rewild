import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { LEVELS } from '../public/levels.js';
import { newGame, matches, legalMoves, swap, outcome, validSave, RESOURCE_KEYS } from '../public/engine.js';
import { decodeSave, recordWin, unlocked, DEFAULT_PREFS } from '../public/progress.js';
const solutions = JSON.parse(fs.readFileSync(new URL('./campaign-solutions.json', import.meta.url)));

test('all 96 distinct campaign puzzles have a verified winning path within their normal budget', () => {
  assert.equal(LEVELS.length, 96); assert.equal(solutions.length, 96);
  assert.equal(new Set(LEVELS.map(l => l.title)).size, 96);
  const boards = new Set(); let completed = 0;
  for (const level of LEVELS) {
    assert.equal(level.id, completed); assert.equal(level.chapter, Math.floor(level.id / 24));
    assert.ok(Object.keys(level.goals).length >= 2 && Object.keys(level.goals).length <= 3);
    let state = newGame(level.seed, level.id);
    assert.equal(state.moves, level.moves); assert.equal(matches(state.board).length, 0);
    assert.ok(legalMoves(state.board).length); assert.ok(validSave(state));
    boards.add(state.board.join(','));
    for (const [a, b] of solutions[level.id].moves) {
      assert.equal(outcome(state), 'playing');
      const result = swap(state, a, b);
      assert.ok(result.valid); assert.equal(result.state.moves, state.moves - 1);
      for (const key of RESOURCE_KEYS) assert.equal(result.state[key] - state[key], result.frames.reduce((n, f) => n + f.cleared.filter(i => f.board[i] === RESOURCE_KEYS.indexOf(key)).length, 0));
      for (const frame of result.frames) assert.equal(new Set(frame.cleared).size, frame.cleared.length);
      state = result.state; assert.equal(matches(state.board).length, 0); assert.ok(validSave(state));
      if (outcome(state) === 'playing') assert.ok(legalMoves(state.board).length);
    }
    assert.equal(outcome(state), 'won', level.title);
    completed = recordWin(completed, state); assert.equal(completed, level.id + 1);
    assert.equal(recordWin(completed, state), completed, 'replays do not skip levels');
  }
  assert.equal(boards.size, 96); assert.equal(completed, 96);
});

const patterned = () => Array.from({ length: 64 }, (_, i) => (i + Math.floor(i / 8)) % 6);
test('Rain Showers are earned on a four-match and chained rows/columns credit overlapping resources once', () => {
  let state = newGame(1, 6); state.board = patterned();
  [state.board[0], state.board[1], state.board[2], state.board[3], state.board[10]] = [0, 0, 1, 0, 0];
  assert.equal(matches(state.board).length, 0);
  const made = swap(state, 2, 10).frames[0];
  assert.deepEqual(made.created, [2]); assert.equal(made.specialsAfter[2], 1);
  assert.equal(made.progress.water, 3, 'the retained Rain Shower resource is not collected early');
  state = newGame(1, 6); state.board = patterned();
  [state.board[0], state.board[1], state.board[2], state.board[9]] = [0, 1, 0, 0];
  state.specials[0] = 1; state.specials[2] = 2; state.specials[18] = 1;
  assert.equal(matches(state.board).length, 0);
  const activated = swap(state, 1, 9).frames[0];
  assert.ok(activated.activated.includes(0)); assert.ok(activated.activated.includes(2)); assert.ok(activated.activated.includes(18));
  assert.equal(new Set(activated.cleared).size, activated.cleared.length);
  for (const [type, key] of RESOURCE_KEYS.entries()) assert.equal(activated.progress[key], activated.cleared.filter(i => activated.board[i] === type).length);
});

test('dry ground requires Water on its cell; litter accepts adjacent matches; channels require adjacent Water', () => {
  for (const resource of [0, 1]) {
    const dry = newGame(1, 6); dry.board = patterned();
    for (const i of [16, 18, 25]) dry.board[i] = resource;
    dry.board[17] = (resource + 1) % 6;
    const frame = swap(dry, 17, 25).frames[0];
    assert.ok(frame); assert.equal(frame.progress.dry, resource === 0 ? 1 : 0);
    const channel = newGame(1, 54); channel.board = patterned();
    channel.terrain.forEach((t, i) => { if (t === 'channel') channel.board[i] = -1; });
    for (const i of [8, 10, 17]) channel.board[i] = resource;
    channel.board[9] = (resource + 1) % 6;
    const river = swap(channel, 9, 17).frames[0];
    assert.equal(river.terrainAfter[18], resource === 0 ? null : 'channel');
    const litter = newGame(1, 30); litter.board = [...channel.board];
    const forest = swap(litter, 9, 17).frames[0];
    assert.equal(forest.terrainAfter[18], null);
  }
});

test("the water helper's Rain Shower waters its whole line, even when another shower sets it off; other showers don't", () => {
  // Swapping 1 and 9 lines up three of a kind on the top row, with a shower at 0 that clears that row.
  const play = (resource, setUp = () => {}) => {
    const state = newGame(1, 6); state.board = patterned(); state.terrain = Array(64).fill(null);
    for (const i of [0, 2, 9]) state.board[i] = resource;
    state.board[1] = (resource + 1) % 6; state.board[6] = 2; state.specials[0] = 1;
    for (const i of [5, 6, 40]) state.terrain[i] = 'dry';
    setUp(state);
    assert.ok(state.board[5] !== 0 && state.board[6] !== 0 && state.board[40] !== 0 && !matches(state.board).length);
    return swap(state, 1, 9).frames[0];
  };
  const hares = play(0);
  assert.equal(hares.progress.dry, 2); assert.deepEqual([5, 6, 40].map(i => hares.terrainAfter[i]), [null, null, 'dry']);
  assert.equal(play(1).progress.dry, 0);
  // The row shower sets off a column shower at 4: only a water helper's own column is watered.
  const chain = helper => play(1, state => { state.board[4] = helper; state.specials[4] = 2; state.terrain[12] = 'dry'; state.board[12] = 3; });
  assert.equal(chain(0).terrainAfter[12], null); assert.equal(chain(0).terrainAfter[5], 'dry');
  assert.equal(chain(5).terrainAfter[12], 'dry');
});

test('campaign saves validate terrain, special tiles, unlocks, finite settings and legacy mute without losing runs', () => {
  const game = newGame(LEVELS[0].seed, 0);
  assert.equal(newGame(1, 0, true).moves, LEVELS[0].moves + 8);
  const restored = decodeSave(JSON.stringify({ game, prefs: DEFAULT_PREFS, completed: 0, runs: {} }));
  assert.deepEqual(restored.runs[0], game);
  assert.ok(unlocked(0, 0)); assert.equal(unlocked(24, 23), false); assert.ok(unlocked(24, 24)); assert.equal(unlocked(96, 96), false);
  const legacy = newGame(); legacy.moves = 12;
  const saved = decodeSave(JSON.stringify({ game: legacy, prefs: { motion: 'system', contrast: false, ambience: false, effects: false } }));
  assert.equal(saved.prefs.music, false); assert.equal(saved.game.moves, 12); assert.deepEqual(saved.legacyGame, legacy);
  for (const extra of [{ completed: 97 }, { completed: -1 }, { runs: { 3: newGame(1, 3) } }, { prefs: { ...DEFAULT_PREFS, musicVolume: 2 } }, { prefs: { ...DEFAULT_PREFS, gentle: 'yes' } }]) assert.throws(() => decodeSave(JSON.stringify({ game, prefs: DEFAULT_PREFS, completed: 0, ...extra })));
  assert.equal(validSave({ ...legacy, terrain: Array(64).fill('void'), board: Array(64).fill(-1) }), false);
  const bad = newGame(1, 6); bad.terrain[18] = null; assert.equal(validSave(bad), false);
  const holes = newGame(1, 12); holes.board[0] = 0; assert.equal(validSave(holes), false);
});
