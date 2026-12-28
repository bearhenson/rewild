import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, matches, adjacent, legalMoves, swap, outcome, recoverBoard, validSave } from '../public/engine.js';

test('seeded boards are settled and playable; swaps charge exactly one move and settle all cascades', () => {
  for (let seed = 1; seed <= 150; seed++) {
    const s = newGame(seed);
    assert.deepEqual(s, newGame(seed));
    assert.equal(matches(s.board).length, 0);
    assert.ok(legalMoves(s.board).length);
    const move = legalMoves(s.board)[0];
    const r = swap(s, move.a, move.b);
    assert.equal(s.moves, 20);
    assert.equal(r.state.moves, 19);
    assert.equal(matches(r.state.board).length, 0);
    assert.ok(legalMoves(r.state.board).length);
    assert.ok(validSave(r.state));
    assert.equal(r.state.water, r.frames.reduce((n, f) => n + f.cleared.filter(i => f.board[i] === 0).length, 0));
    assert.equal(r.state.seeds, r.frames.reduce((n, f) => n + f.cleared.filter(i => f.board[i] === 1).length, 0));
    for (const [index, frame] of r.frames.entries()) {
      const sources = frame.fallFrom.filter(i => i >= 0);
      assert.equal(new Set(sources).size, 64 - frame.cleared.length);
      for (const [to, from] of frame.fallFrom.entries()) {
        assert.equal((from % 8 + 8) % 8, to % 8);
        assert.ok(from <= to);
        if (from >= 0) {
          assert.ok(!frame.cleared.includes(from));
          assert.equal(frame.after[to], frame.board[from]);
        }
      }
      if (index + 1 < r.frames.length) assert.deepEqual(frame.after, r.frames[index + 1].board);
    }
  }
});

test('intersecting runs credit each cell once and never wrap rows', () => {
  const b = Array.from({ length: 64 }, (_, i) => (i + Math.floor(i / 8)) % 6);
  for (const i of [17, 18, 19, 10, 26]) b[i] = 5;
  const m = matches(b);
  assert.equal(new Set(m).size, m.length);
  for (const i of [17, 18, 19, 10, 26]) assert.ok(m.includes(i));
  assert.equal(adjacent(7, 8), false);
  assert.equal(adjacent(-1, 7), false);
});

test('nonmatching and nonadjacent swaps retain the exact state', () => {
  const s = newGame();
  const legal = legalMoves(s.board);
  for (let a = 0; a < 63; a++) {
    if (adjacent(a, a + 1) && !legal.some(m => m.a === a && m.b === a + 1)) {
      assert.equal(swap(s, a, a + 1).state, s);
      assert.equal(s.moves, 20);
      break;
    }
  }
  assert.equal(swap(s, 0, 63).valid, false);
});

test('victory takes precedence on the final move; finished games cannot change', () => {
  const s = newGame();
  s.moves = 1; s.water = 12; s.seeds = 12;
  assert.equal(outcome({ ...s, moves: 0 }), 'won');
  assert.equal(swap(s, 0, 1).valid, false);
  assert.equal(outcome({ ...s, moves: 0, water: 0 }), 'lost');
  const t = newGame(); t.moves = 1; t.water = 11; t.seeds = 12;
  const m = legalMoves(t.board).find(m => m.resources.includes(0));
  assert.ok(m);
  const result = swap(t, m.a, m.b);
  assert.equal(outcome(result.state), 'won');
  assert.equal(result.state.moves, 0);
});

test('dead board recovery is free, settled and playable', () => {
  const s = newGame();
  s.board = Array.from({ length: 64 }, (_, i) => (i % 8 + Math.floor(i / 8) * 2) % 6);
  assert.equal(legalMoves(s.board).length, 0);
  assert.equal(recoverBoard(s), true);
  assert.equal(s.moves, 20);
  assert.equal(matches(s.board).length, 0);
  assert.ok(legalMoves(s.board).length);
});

test('save validation rejects malformed, incompatible, unsettled and out-of-range data', () => {
  const s = newGame();
  assert.ok(validSave(JSON.parse(JSON.stringify(s))));
  for (const bad of [null, {}, { ...s, version: 2 }, { ...s, moves: -1 }, { ...s, water: NaN }, { ...s, board: [0] }, { ...s, restored: 'yes' }, { ...s, rng: -1 }]) assert.equal(validSave(bad), false);
  const b = [...s.board]; b[0] = b[1] = b[2] = 0;
  assert.equal(validSave({ ...s, board: b }), false);
});
