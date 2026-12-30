import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CreekAudio } from '../public/audio.js';

class FakeAudio {
  constructor(src) { this.src = src; this.paused = true; this.plays = 0; }
  play() { this.paused = false; this.plays++; return Promise.resolve(); }
  pause() { this.paused = true; }
}
const enabled = { music: true, ambience: true, effects: true, active: true, paused: false };

test('default-enabled audio waits for a gesture and independently respects mute, pause and hidden state', async () => {
  const audio = new CreekAudio(assert.fail, FakeAudio);
  audio.configure(enabled);
  assert.equal(audio.ambience.plays, 0);
  assert.equal(audio.music.plays, 0);
  audio.unlock(); audio.cue();
  assert.equal(audio.ambience.plays, 1);
  assert.equal(audio.music.plays, 1);
  assert.equal(audio.effect.plays, 1);
  audio.configure({ ...enabled, ambience: false });
  assert.equal(audio.ambience.paused, true);
  audio.cue(); assert.equal(audio.effect.plays, 2);
  audio.configure({ ...enabled, paused: true });
  assert.equal(audio.effect.paused, true);
  audio.cue(); assert.equal(audio.effect.plays, 2);
  audio.configure({ ...enabled, music: false, ambience: false, effects: false });
  audio.unlock(); audio.cue();
  assert.equal(audio.ambience.paused, true);
  assert.equal(audio.music.paused, true);
  assert.equal(audio.effect.plays, 2);
  audio.configure(enabled); audio.suspend();
  audio.configure(enabled);
  assert.equal(audio.ambience.paused, true);
  audio.unlock(); assert.equal(audio.ambience.paused, false);
  audio.configure({ ...enabled, active: false });
  await Promise.resolve();
  assert.equal(audio.ambience.paused, true);
  assert.equal(audio.effect.paused, true);
});

test('chapter transitions crossfade; stopping cancels every layer and late playback', async () => {
  const audio = new CreekAudio(assert.fail, FakeAudio);
  audio.configure({ ...enabled, chapter: 0, musicVolume: 0.2, ambienceVolume: 0.4, effectsVolume: 0.15 });
  audio.unlock(); audio.cue();
  assert.equal(audio.effect.volume, 0.15);
  await new Promise(resolve => setTimeout(resolve, 700));
  const oldMusic = audio.music, oldNature = audio.ambience;
  assert.equal(oldMusic.volume, 0.2);
  assert.ok(Math.abs(oldNature.volume - 0.4) < 1e-9);
  audio.configure({ ...enabled, chapter: 1 });
  assert.equal(oldMusic.paused, false);
  assert.equal(audio.music.paused, false);
  await new Promise(resolve => setTimeout(resolve, 700));
  assert.equal(oldMusic.paused, true);
  assert.equal(oldNature.paused, true);
  audio.configure({ ...enabled, chapter: 2 });
  audio.suspend(); audio.configure({ ...enabled, chapter: 3 });
  await Promise.resolve();
  for (const tracks of audio.tracks) for (const track of Object.values(tracks)) assert.equal(track.paused, true);
  assert.equal(audio.fades.size, 0);
  assert.equal(audio.timer, null);
});

test('a pending play cannot restart muted audio; playback failure leaves gameplay recoverable', async () => {
  const pending = [];
  class PendingAudio extends FakeAudio {
    play() { this.paused = false; return new Promise(resolve => { pending.push(resolve); }); }
  }
  const audio = new CreekAudio(assert.fail, PendingAudio);
  audio.configure(enabled); audio.unlock();
  audio.configure({ ...enabled, music: false, ambience: false, effects: false });
  for (const resolve of pending) resolve();
  await Promise.resolve();
  assert.equal(audio.music.paused, true);
  assert.equal(audio.ambience.paused, true);
  const errors = [];
  class FailedAudio extends FakeAudio { play() { return Promise.reject(new Error('unavailable')); } }
  const failed = new CreekAudio(message => errors.push(message), FailedAudio);
  failed.configure(enabled); failed.unlock();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(errors.length, 1);
  failed.configure({ ...enabled, effects: false, ambience: false });
  assert.equal(failed.effect.paused, true);
});

test('giggles take turns, follow the effects switch and stop with the game', () => {
  const audio = new CreekAudio(() => {}, FakeAudio);
  audio.configure(enabled); audio.giggle();
  assert.ok(audio.giggles.every(track => track.plays === 0));
  audio.unlock(); audio.giggle(0.7); audio.giggle(1.4);
  assert.deepEqual(audio.giggles.map(track => track.plays), [1, 1, 0]);
  assert.ok(audio.giggles[0].playbackRate < audio.giggles[1].playbackRate);
  audio.configure({ ...enabled, effects: false }); audio.giggle();
  assert.ok(audio.giggles.every(track => track.paused));
});
