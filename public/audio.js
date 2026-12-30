import { CHAPTERS } from './chapters.js';

// Stands in for an <audio> element, whose loop leaves a small silence each time round. Web Audio loops to the exact sample.
let context;
class Track {
  constructor(src) { Object.assign(this, { src, loop: false, paused: true, currentTime: 0, playbackRate: 1, level: 1 }); }

  get volume() { return this.level; }
  set volume(level) {
    this.level = level;
    this.playing?.gain.gain.setTargetAtTime(level, context.currentTime, 0.015);
  }

  load() {
    context ??= new AudioContext();
    this.buffer ??= fetch(this.src).then(response => {
      if (!response.ok) throw new Error('sound missing');
      return response.arrayBuffer();
    }).then(data => context.decodeAudioData(data)).catch(error => { this.buffer = null; throw error; });
    return this.buffer;
  }

  async play() {
    this.paused = false;
    const turn = this.turn = Symbol(), loading = this.load();
    // Must be asked for inside the tap itself, before anything is awaited.
    if (context.state !== 'running') context.resume().catch(() => {});
    const buffer = await loading;
    if (this.turn !== turn) return;
    const source = context.createBufferSource(), gain = context.createGain();
    source.buffer = buffer; source.loop = this.loop; source.playbackRate.value = this.playbackRate;
    gain.gain.value = this.level;
    source.connect(gain).connect(context.destination);
    source.start(0, this.currentTime % buffer.duration);
    this.playing = { source, gain, from: context.currentTime - this.currentTime };
  }

  pause() {
    this.paused = true; this.turn = null;
    if (!this.playing) return;
    const { source, gain, from } = this.playing, now = context.currentTime;
    this.currentTime = now - from; this.playing = null;
    // A few milliseconds of fade, so stopping never clicks.
    gain.gain.setTargetAtTime(0, now, 0.01); source.stop(now + 0.06);
  }
}

export class CreekAudio {
  constructor(onUnavailable, AudioElement = Track) {
    this.tracks = CHAPTERS.map(chapter => {
      const music = new AudioElement(`./assets/audio/${chapter.id}-music.wav`);
      const ambience = new AudioElement(`./assets/audio/${chapter.ambience}`);
      for (const track of [music, ambience]) { track.loop = true; track.volume = 0; }
      return { music, ambience };
    });
    this.effect = new AudioElement('./assets/audio/match.wav');
    this.giggles = [1, 2, 3].map(n => new AudioElement(`./assets/audio/giggle${n}.wav`));
    this.onUnavailable = onUnavailable;
    this.unlocked = false;
    this.failed = false;
    this.settings = { music: false, ambience: false, effects: false, active: false, paused: false, chapter: 2 };
    this.fades = new Map();
  }

  get music() { return this.tracks[this.settings.chapter ?? 2].music; }
  get ambience() { return this.tracks[this.settings.chapter ?? 2].ambience; }

  allowed(kind) {
    return this.unlocked && this.settings[kind] && this.settings.active && !this.settings.paused;
  }

  unlock() {
    this.unlocked = true;
    if (this.settings.effects) for (const track of [this.effect, ...this.giggles]) track.load?.()?.catch(() => {});
    this.failed = false;
    // After a lock or a call, iPhone and iPad hold sound back until the next touch.
    if (context && context.state !== 'running') context.resume().catch(() => {});
    this.sync();
  }

  configure(settings) {
    this.settings = settings;
    this.sync();
  }

  stop(element) {
    this.fades.delete(element);
    element.pause();
  }

  fade(element, to) {
    if (this.fades.get(element)?.to === to || (!this.fades.has(element) && element.volume === to)) return;
    this.fades.set(element, { from: element.volume, to, start: Date.now() });
    if (this.timer) return;
    this.timer = setInterval(() => {
      for (const [track, fade] of this.fades) {
        const progress = Math.min(1, (Date.now() - fade.start) / 650);
        track.volume = fade.from + (fade.to - fade.from) * progress;
        if (progress === 1) {
          this.fades.delete(track);
          if (fade.to === 0) track.pause();
        }
      }
      if (!this.fades.size) { clearInterval(this.timer); this.timer = null; }
    }, 30);
    this.timer.unref?.();
  }

  sync() {
    for (const kind of ['music', 'ambience']) {
      for (const tracks of this.tracks) {
        const element = tracks[kind];
        if (!this.allowed(kind)) { this.stop(element); continue; }
        if (element !== this[kind]) {
          if (!element.paused) this.fade(element, 0);
          continue;
        }
        if (element.paused) { element.volume = 0; this.start(element, kind); }
        const volume = this.settings[kind + 'Volume'] ?? (kind === 'music' ? 0.35 : 0.5);
        this.fade(element, volume);
      }
    }
    if (!this.allowed('effects')) for (const track of [this.effect, ...this.giggles]) track.pause();
  }

  start(element, kind) {
    try {
      Promise.resolve(element.play()).then(() => {
        if (!this.allowed(kind) || (kind !== 'effects' && element !== this[kind] && !this.fades.has(element))) element.pause();
      }).catch(error => {
        if (error?.name !== 'AbortError' && this.allowed(kind)) this.unavailable();
      });
    } catch {
      this.unavailable();
    }
  }

  unavailable() {
    if (!this.failed && this.unlocked) {
      this.failed = true;
      this.onUnavailable('Sound could not start. You can keep playing; use Sound off, then Sound on to try again.');
    }
  }

  cue(level = 0, soft = false) {
    if (!this.allowed('effects')) return;
    this.effect.pause();
    this.effect.currentTime = 0;
    this.effect.volume = (this.settings.effectsVolume ?? 0.3) * (soft ? 0.4 : 1);
    this.effect.playbackRate = soft ? 1.35 : Math.min(1.35, 1 + level * 0.08);
    this.start(this.effect, 'effects');
  }

  // The three giggles take turns, so quick tickles overlap instead of cutting each other off.
  giggle(voice = 1) {
    if (!this.allowed('effects')) return;
    const track = this.giggles[this.turn = ((this.turn ?? -1) + 1) % 3];
    track.pause();
    track.currentTime = 0;
    track.volume = this.settings.effectsVolume ?? 0.3;
    track.playbackRate = voice * (0.96 + Math.random() * 0.08);
    this.start(track, 'effects');
  }

  suspend() {
    this.unlocked = false;
    for (const tracks of this.tracks) for (const track of Object.values(tracks)) this.stop(track);
    for (const track of [this.effect, ...this.giggles]) track.pause();
    clearInterval(this.timer); this.timer = null;
  }
}
