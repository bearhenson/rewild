import { test } from 'node:test';
import assert from 'node:assert/strict';
import { antic, roam } from '../public/antics.js';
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

test('every critter has an antic and a voice, romps end at home, and nobody leaves the screen', () => {
  for (const { critters } of CHAPTERS) for (const critter of critters) {
    assert.ok(critter.voice >= 0.6 && critter.voice <= 1.6, critter.name);
    for (const [x, up] of [[90, 60], [-90, 0]]) assert.match(antic(critter.antic, x, up).at(-1).transform, /^translate\(-?0px,-?0px\) (rotate\(-?360deg\))?$/, critter.name);
  }
  for (const left of [0, 60, 150, 251]) for (const chance of [0, 0.99]) {
    const { x, up } = roam({ left, right: left + 124, width: 124, top: 40 }, 375, chance);
    assert.ok(left + x >= 0 && left + 124 + x <= 375 && Math.abs(x) >= 40 && up <= 32, `${left} ${x}`);
  }
});
