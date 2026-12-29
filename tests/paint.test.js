import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planStrokes } from '../public/paint.js';
import { ADDITIONS, LANDSCAPE, additionsFor, paintedBy } from '../public/additions.js';

test('strokes are repeatable, so a resumed painting looks the same, and skip unchanged canvas', () => {
  assert.deepEqual(planStrokes(2, () => true), planStrokes(2, () => true));
  assert.equal(planStrokes(2, () => false).length, 0);
  const right = planStrokes(3, x => x > 800);
  assert.ok(right.length && right.every(s => s.x > 800));
});

test('five puzzles paint the landscape, then the rest share every addition once and in order', () => {
  const shared = Array.from({ length: 24 }, (_, i) => additionsFor(i + 1));
  assert.ok(shared.slice(0, 5).every(list => list.length === 0));
  assert.ok(shared.slice(5).every(list => list.length === 1 || list.length === 2));
  assert.deepEqual(shared.flat(), Array.from({ length: 23 }, (_, i) => i));
  for (const art of Object.keys(ADDITIONS)) {
    assert.equal(LANDSCAPE[art].length, 5);
    assert.equal(new Set(Array.from({ length: 24 }, (_, i) => paintedBy(art, i + 1))).size, 24);
  }
  assert.equal(paintedBy('alpine', 1), 'the sky');
});

test('every addition is placed on the canvas', () => {
  for (const [chapter, additions] of Object.entries(ADDITIONS)) {
    assert.equal(additions.length, 23, chapter);
    assert.equal(new Set(additions.map(([name]) => name)).size, 23, chapter);
    for (const [, ...places] of additions) for (const [x, y] of places) assert.ok(x >= 0 && x < 1600 && y >= 0 && y < 1000);
  }
});
