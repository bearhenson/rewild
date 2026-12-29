import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { CHAPTERS } from '../public/chapters.js';
import { TYPES } from '../public/engine.js';
import { ADDITIONS } from '../public/additions.js';

test('every chapter has its own six critters, each with art that is also saved for offline play', () => {
  const offline = fs.readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8'), seen = new Set();
  for (const chapter of CHAPTERS) {
    assert.equal(chapter.critters.length, TYPES.length);
    const art = [...chapter.critters.map(c => c.art), ...[0, 1, 2, 3, 4, 5].map(n => chapter.id + n),
      ...ADDITIONS[chapter.id].flatMap((_, i) => ['a', 'b'].map(part => chapter.id + String(i + 2).padStart(2, '0') + part))];
    for (const name of art) {
      assert.ok(fs.existsSync(new URL(`../public/assets/art/${name}.webp`, import.meta.url)), name);
      assert.ok(offline.includes(`'./assets/art/${name}.webp'`), name + ' offline');
    }
    for (const critter of chapter.critters) { assert.ok(!seen.has(critter.art), critter.art); seen.add(critter.art); }
  }
});
