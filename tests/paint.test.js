import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planStrokes, strokesAt } from '../public/paint.js';
import { ADDITIONS } from '../public/additions.js';

test('progress maps onto painted layers and wildlife waits for the finished puzzle', () => {
  const ends = [0, 100, 140, 300, 360, 380];
  assert.equal(strokesAt(0, ends), 0);
  assert.equal(strokesAt(0.25, ends), 100);
  assert.equal(strokesAt(0.375, ends), 120);
  assert.ok(strokesAt(0.999, ends) < 360);
  assert.equal(strokesAt(1, ends), 380);
  let last = 0;
  for (let p = 0; p <= 1; p += 0.01) { const n = strokesAt(p, ends); assert.ok(n >= last); last = n; }
});

test('strokes are repeatable, so a resumed painting looks the same, and skip unchanged canvas', () => {
  assert.deepEqual(planStrokes(2, () => true), planStrokes(2, () => true));
  assert.equal(planStrokes(2, () => false).length, 0);
  const right = planStrokes(3, x => x > 800);
  assert.ok(right.length && right.every(s => s.x > 800));
});

test('a later puzzle has one layer to paint and one that waits for the win', () => {
  assert.equal(strokesAt(0.5, [0, 40, 50]), 20);
  assert.ok(strokesAt(0.999, [0, 40, 50]) < 40);
  assert.equal(strokesAt(1, [0, 40, 50]), 50);
});

test('puzzles 2 to 24 each add something of their own, placed on the canvas', () => {
  for (const [chapter, additions] of Object.entries(ADDITIONS)) {
    assert.equal(additions.length, 23, chapter);
    assert.equal(new Set(additions.map(([name]) => name)).size, 23, chapter);
    for (const [, ...places] of additions) for (const [x, y] of places) assert.ok(x >= 0 && x < 1600 && y >= 0 && y < 1000);
  }
});
