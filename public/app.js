import { newGame, legalMoves, adjacent, swap, outcome, validSave, recoverBoard, targets, GOAL_LABELS, RESOURCE_KEYS, hintMove } from './engine.js';
import { token, terrainToken } from './art.js';
import { Painting, gallery } from './paint.js';
import { ADDITIONS } from './additions.js';
import { CreekAudio } from './audio.js';
import { CHAPTERS } from './chapters.js';
import { LEVELS } from './levels.js';
import { DEFAULT_PREFS, decodeSave, recordWin, unlocked } from './progress.js';

const $ = id => document.getElementById(id);
const key = 'rewild.quiet-creek.v1';
let game = null;
let prefs = { ...DEFAULT_PREFS };
let completed = 0;
let runs = {};
let legacyGame = null;
let restChapter = 0;
let restLevel = null;
let legacyRest = false;
const painting = new Painting($('scene'));
const currentLevel = () => LEVELS[game?.levelId];
const chapterForScene = () => screen === 'rest' ? restChapter : currentLevel()?.chapter ?? (game ? 2 : Math.min(3, Math.floor(completed / 24)));
// Six critters per chapter; a tile's type picks one from the chapter being played.
const cast = () => CHAPTERS[chapterForScene()].critters;
const goalLabel = key => cast()[RESOURCE_KEYS.indexOf(key)]?.plural ?? GOAL_LABELS[key].toLowerCase();
let screen = 'title';
let previewChapter = 0;
let listening = false;
let selected = null;
let focused = 0;
let busy = false;
let hasSave = false;
let storageFailed = false;
let pointerStart = null;
let suppressClick = false;
const media = matchMedia('(prefers-reduced-motion: reduce)');
const sound = new CreekAudio(message => { $('sound-status').textContent = message; });
const animations = new Set();

function notice(message) {
  $('notice').textContent = message;
  $('notice').hidden = !message;
}

function load() {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return;
    const saved = decodeSave(raw);
    ({ game, prefs, completed, runs, legacyGame } = saved);
    hasSave = !!game;
    if (game && outcome(game) === 'playing') recoverBoard(game);
  } catch {
    notice('Your saved watershed could not be opened. You can begin a new journey. Your browser may be limiting storage.');
  }
}

function save() {
  try {
    if (game?.levelId !== undefined) runs[game.levelId] = game;
    else if (game) legacyGame = game;
    localStorage.setItem(key, JSON.stringify({ game, prefs, completed, runs, legacyGame }));
    hasSave = !!game;
  } catch {
    storageFailed = true;
    notice('Your browser cannot save this watershed right now. You can keep playing, but progress may be lost when you close this page.');
  }
}

function applyPrefs() {
  const reduced = prefs.motion === 'reduce' || (prefs.motion === 'system' && media.matches);
  document.body.classList.toggle('reduced', reduced);
  document.body.classList.toggle('full-motion', prefs.motion === 'full');
  document.body.classList.toggle('contrast', prefs.contrast);
  $('motion').value = prefs.motion;
  $('contrast').checked = prefs.contrast;
  $('gentle').checked = prefs.gentle;
  if (reduced) cancelFeedback();
  syncSound();
}

function syncSound() {
  for (const kind of ['music', 'ambience', 'effects']) {
    $(kind).checked = prefs[kind];
    $(kind + '-volume').value = Math.round(prefs[kind + 'Volume'] * 100);
  }
  const enabled = !prefs.muted && (prefs.music || prefs.ambience || prefs.effects);
  $('sound').setAttribute('aria-pressed', String(enabled));
  $('sound').setAttribute('aria-label', enabled ? 'Mute all sound' : 'Turn on sound');
  $('mute-all').disabled = !enabled;
  $('mute-all').textContent = enabled ? 'Mute all sound' : 'Sound muted';
  $('listen').textContent = listening ? 'Stop listening' : 'Listen to this place';
  $('listen').setAttribute('aria-pressed', String(listening));
  sound.configure({ ...prefs, music: prefs.music && !prefs.muted, ambience: prefs.ambience && !prefs.muted, effects: prefs.effects && !prefs.muted, chapter: screen === 'atlas' ? previewChapter : chapterForScene(), active: ['puzzle', 'won', 'rest'].includes(screen) || (screen === 'atlas' && listening), paused: document.hidden || $('options').open });
}

function canAnimate() {
  return ['puzzle', 'won'].includes(screen) && !document.body.classList.contains('reduced') && !document.hidden && !$('options').open;
}

function cancelFeedback() {
  for (const animation of animations) animation.cancel();
}

async function animate(element, keyframes, duration, easing = 'cubic-bezier(.2,.7,.3,1)') {
  if (!canAnimate() || !element?.animate) return;
  const animation = element.animate(keyframes, { duration, easing });
  animations.add(animation);
  try { await animation.finished; } catch { /* Cancelled feedback settles immediately. */ }
  finally { animations.delete(animation); }
}

function slideSwap(a, b, valid) {
  const first = cells[a].getBoundingClientRect(), second = cells[b].getBoundingClientRect();
  return Promise.all([a, b].map((i, n) => {
    const direction = n === 0 ? 1 : -1;
    const end = { transform: `translate(${(second.x - first.x) * direction}px, ${(second.y - first.y) * direction}px)` };
    const frames = [{ transform: 'translate(0,0)' }, end];
    if (!valid) frames.push({ transform: 'translate(0,0)' });
    return animate(cells[i].firstElementChild, frames, valid ? 160 : 260);
  }));
}

// Collected critters hop from the board into the goal tag, a few beats apart.
function collect(frame) {
  if (!canAnimate()) return;
  let hops = 0;
  // Measure everything first: measuring between additions makes the browser lay the page out again each time.
  const moves = frame.cleared.map(i => {
    const type = frame.board[i], goal = $(RESOURCE_KEYS[type] + '-goal')?.querySelector('.goal-icon');
    return { type, goal, from: cells[i].getBoundingClientRect(), to: goal?.getBoundingClientRect() };
  });
  for (const { type, goal, from, to } of moves) {
    if (type >= 0) puff(from, cast()[type].yarn);
    if (!goal || hops > 7) continue;
    const hop = document.createElement('span');
    hop.className = 'hop'; hop.innerHTML = token(cast()[type]);
    hop.style.cssText = `left:${from.x}px;top:${from.y}px;width:${from.width}px;height:${from.height}px`;
    document.body.append(hop);
    const x = to.x + to.width / 2 - from.x - from.width / 2, y = to.y + to.height / 2 - from.y - from.height / 2, delay = hops++ * 55;
    setTimeout(() => animate(hop, [
      { transform: 'none' },
      { transform: `translate(${x * 0.35}px, ${y * 0.35 - 60}px) scale(1.3) rotate(-14deg)`, offset: 0.4 },
      { transform: `translate(${x}px, ${y}px) scale(${to.width / from.width}) rotate(8deg)` }
    ], 520, 'cubic-bezier(.45,0,.4,1)').finally(() => { hop.remove(); animate(goal, [{ transform: 'none' }, { transform: 'scale(1.28,.86)' }, { transform: 'none' }], 200); }), delay);
  }
}

// Little tufts of wool where a critter was.
function puff(box, colour) {
  for (let n = 0; n < 5; n++) {
    const tuft = document.createElement('i'), angle = n / 5 * 6.28 + Math.random(), far = box.width * (0.5 + Math.random() * 0.35);
    tuft.className = 'tuft';
    tuft.style.cssText = `left:${box.x + box.width / 2}px;top:${box.y + box.height / 2}px;background:${colour}`;
    document.body.append(tuft);
    animate(tuft, [{ transform: 'scale(.4)', opacity: 1 }, { transform: `translate(${Math.cos(angle) * far}px, ${Math.sin(angle) * far}px) rotate(200deg) scale(1)`, opacity: 0 }], 480).finally(() => tuft.remove());
  }
}

function say(message) { $('feedback').textContent = message; }

// How many of a chapter's places are painted, and what a puzzle adds to its picture.
const paintedIn = chapter => Math.max(0, Math.min(24, completed - chapter * 24));
const addition = level => level.number === 1 ? 'the sky, the land and the water' : ADDITIONS[CHAPTERS[level.chapter].id][level.number - 2][0];
function landscape(progress = game, animated = false) {
  const entries = Object.entries(targets(progress));
  // The animals wait until the board has cleared, so their arrival is seen.
  const ratio = screen === 'puzzle' || screen === 'lost' ? Math.min(0.999, entries.reduce((n, [key, target]) => n + Math.min(1, (progress[key] ?? 0) / target), 0) / entries.length) : 1;
  const chapter = chapterForScene(), level = screen === 'rest' ? LEVELS[restLevel] : screen === 'title' ? null : currentLevel();
  // Away from a puzzle, show the chapter's picture so far; never less than its first landscape.
  const number = level?.number ?? (legacyRest ? 24 : ['title', 'rest'].includes(screen) ? Math.max(1, paintedIn(chapter)) : 1);
  const note = CHAPTERS[chapter].title + (level ? (ratio < 1 ? '. Painting in ' : '. Painted in: ') + addition(level) : '. ' + number + ' of 24 places painted') + '.';
  if ($('scene').getAttribute('aria-label') !== note) $('scene').setAttribute('aria-label', note);
  return painting.show(CHAPTERS[chapter].id, number, ratio, animated && canAnimate())
    .catch(() => notice('The painting could not load. You can still play; reload when your connection returns.'));
}

const cells = Array.from({ length: 64 }, (_, i) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'cell';
  button.dataset.index = i;
  button.tabIndex = i === 0 ? 0 : -1;
  button.addEventListener('click', () => {
    if (suppressClick) { suppressClick = false; return; }
    select(i);
  });
  button.addEventListener('focus', () => { focused = i; updateTabStops(); });
  button.addEventListener('keydown', e => {
    const deltas = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -8, ArrowDown: 8 };
    if (e.key in deltas) {
      e.preventDefault();
      const delta = deltas[e.key];
      let next = i + delta;
      while (next >= 0 && next < 64 && (Math.abs(delta) === 8 || Math.floor(next / 8) === Math.floor(i / 8)) && game?.terrain?.[next] === 'void') next += delta;
      if (next >= 0 && next < 64 && (Math.abs(delta) === 8 || Math.floor(next / 8) === Math.floor(i / 8))) cells[next].focus();
    }
    if (e.key === 'Escape') {
      selected = null; paint();
      say('Selection cleared.');
    }
  });
  $('board').append(button);
  return button;
});

function updateTabStops() {
  cells.forEach((b, i) => { b.tabIndex = i === focused ? 0 : -1; });
}

function paint(board = game?.board, specials = game?.specials, terrain = game?.terrain) {
  if (!board) return;
  cells.forEach((b, i) => {
    const kind = terrain?.[i], special = specials?.[i] ?? 0;
    const look = cast()[board[i]]?.art ?? kind;
    if (b.dataset.look !== look) { b.dataset.look = look; b.innerHTML = board[i] >= 0 ? token(cast()[board[i]]) : terrainToken(kind); }
    b.setAttribute('aria-label', (board[i] >= 0 ? cast()[board[i]].name : GOAL_LABELS[kind] ?? 'Outside the board') + (kind === 'dry' ? ', dry ground' : '') + (special ? ', Rain Shower, clears its ' + (special === 1 ? 'row' : 'column') + ' when matched' : '') + ', row ' + (Math.floor(i / 8) + 1) + ', column ' + (i % 8 + 1));
    b.setAttribute('aria-pressed', String(selected === i));
    b.setAttribute('aria-disabled', String(board[i] < 0));
    b.disabled = kind === 'void';
    b.classList.toggle('selected', selected === i);
    for (const t of ['dry', 'debris', 'channel', 'void']) b.classList.toggle(t, kind === t);
    b.classList.toggle('special-row', special === 1); b.classList.toggle('special-column', special === 2);
    b.classList.remove('hinted');
  });
}

function prepareGoals() {
  $('goals').innerHTML = '';
  const goals = Object.entries(targets(game));
  $('goals').dataset.count = goals.length;
  for (const [key, target] of goals) {
    const goal = document.createElement('div'); goal.className = 'goal'; goal.id = key + '-goal';
    const type = RESOURCE_KEYS.indexOf(key);
    goal.innerHTML = `<span class="goal-icon">${type >= 0 ? token(cast()[type]) : terrainToken(key)}</span><div><strong id="${key}-count"></strong><span>${goalLabel(key)}</span></div><progress id="${key}-progress" max="${target}" value="0" aria-label="${goalLabel(key)} collected"></progress>`;
    $('goals').append(goal);
  }
}
function goalSummary(progress = game) {
  return Object.entries(targets(progress)).map(([key, target]) => `${goalLabel(key)} ${Math.min(target, progress[key])} of ${target}`).join('; ');
}
function goals(progress = game, animated = false) {
  $('moves').textContent = progress.moves;
  for (const [key, target] of Object.entries(targets(progress))) {
    const done = progress[key] >= target;
    $(key + '-goal').classList.toggle('done', done);
    $(key + '-count').textContent = done ? '✓' : progress[key] + ' / ' + target;
    $(key + '-progress').value = Math.min(target, progress[key]);
  }
  landscape(progress, animated);
}

let updated = false;
function setScreen(next) {
  if (updated && next === 'title') return location.reload();
  if (screen === 'atlas') listening = false;
  screen = next;
  if (next !== 'rest') legacyRest = false;
  if (['title', 'atlas', 'finale'].includes(next)) sound.suspend();
  selected = null;
  document.body.dataset.screen = next;
  $('finale').hidden = next !== 'finale';
  $('atlas').hidden = next !== 'atlas';
  $('welcome').hidden = next !== 'title';
  $('puzzle').hidden = !['puzzle', 'won', 'lost'].includes(next);
  $('puzzle').inert = next !== 'puzzle';
  $('ending').hidden = !['won', 'lost'].includes(next);
  $('rest-controls').hidden = next !== 'rest';
  const resumable = game && outcome(game) === 'playing';
  $('start').textContent = resumable ? 'Keep playing' : completed === 96 ? 'Visit your watershed' : 'Play';
  if (next === 'title') {
    $('token-line').innerHTML = cast().map(token).join('');
    $('token-line').setAttribute('aria-label', 'Crocheted critters: ' + cast().map(c => c.name.toLowerCase()).join(', '));
  }
  $('welcome-place').textContent = completed === 96 ? 'All 96 places restored' : (resumable ? currentLevel()?.title ?? 'The Quiet Creek' : LEVELS[completed].title) + (completed ? ' · ' + completed + ' of 96 restored' : '');
  $('visit').hidden = !legacyGame?.restored;
  if (!['atlas', 'finale', 'won'].includes(next)) landscape();
  syncSound();
}

async function showEnding(result) {
  setScreen(result);
  // Let the finished picture have its moment before any words cover it.
  if (result === 'won') { $('ending').hidden = true; await landscape(game, true); if (screen !== 'won') return; $('ending').hidden = false; }
  const won = result === 'won', level = currentLevel();
  const chapterEnd = level && level.number === 24, finale = level?.id === 95;
  $('ending-kicker').textContent = won ? finale ? 'Mountain to ocean' : chapterEnd ? 'Chapter ' + CHAPTERS[level.chapter].number + ' restored' : level && level.number % 6 === 0 ? 'A whole habitat, restored' : 'Puzzle ' + (level?.number ?? '') + ' painted' : 'Out of moves';
  $('ending-title').textContent = won ? finale ? 'One living watershed.' : chapterEnd ? CHAPTERS[level.chapter].title + ', alive.' : (level?.title ?? 'The Quiet Creek') + ' is flourishing.' : 'The paint is still wet.';
  $('ending-copy').textContent = won ? finale ? 'From snowmelt through mosses and river pools, all the way to the wild Pacific. Match a little. Grow a world.' : chapterEnd ? 'The water continues onward. Take a moment here, or follow it to ' + CHAPTERS[level.chapter + 1].title + '.' : level?.number % 6 === 0 ? level.group + ' is flourishing. Your care is becoming part of a larger landscape.' : level ? 'You painted in ' + addition(level) + (level.number > 1 ? ', and the wildlife came to look.' : '.') : 'The colors are back.' : 'Every retry is free. Gentle mode in Options adds eight moves to your next attempt.';
  $('ending-primary').textContent = won ? finale ? 'See the whole watershed' : level ? chapterEnd ? 'Follow the water' : 'Next little place' : 'Explore the watershed' : 'Try this place again';
  $('ending-secondary').textContent = won ? 'Admire the painting' : 'See the map';
  $('ending-atlas').hidden = !won;
  $('ending-title').focus();
}

function begin(fresh = false, id) {
  if (busy) return;
  legacyRest = false;
  if (id === undefined) id = game && (fresh || outcome(game) === 'playing') ? game.levelId : Math.min(completed, 95);
  if (id !== undefined && !unlocked(id, completed)) { notice('Restore the earlier places to open this puzzle.'); return; }
  if (id === undefined) {
    game = !fresh && legacyGame && outcome(legacyGame) === 'playing' ? legacyGame : newGame();
  } else {
    const saved = runs[id];
    game = !fresh && saved && outcome(saved) === 'playing' ? saved : newGame(LEVELS[id].seed, id, prefs.gentle);
  }
  save();
  if (!storageFailed) notice('');
  focused = game.board.findIndex(t => t >= 0);
  setScreen('puzzle'); sound.unlock(); prepareGoals(); paint(); goals(); updateTabStops();
  $('level-title').textContent = currentLevel()?.title ?? 'The Quiet Creek';
  $('level-kicker').textContent = currentLevel() ? CHAPTERS[currentLevel().chapter].title + ' · ' + currentLevel().number + ' / 24' + (game.assisted ? ' · Gentle' : '') : 'The Quiet Creek';
  const rule = game.terrain?.includes('channel') ? `Barriers: match ${cast()[0].plural} beside them.` : game.terrain?.includes('debris') ? 'Litter: match beside it. Keep the old wood.' : game.terrain?.includes('dry') ? `Dry ground: match ${cast()[0].plural} on the cracked cells.` : currentLevel()?.rain ? 'Match 4 for a Rain Shower; match it again to clear its line.' : 'Swap two neighbors to line up 3 of the same critter.';
  $('level-rule').textContent = rule; $('level-rule').hidden = false;
  say(goalSummary() + '. ' + rule + ' Hints are always free.');
  cells[focused].focus({ preventScroll: true });
}

function select(i) {
  if (busy || screen !== 'puzzle' || $('options').open) return;
  if (game.board[i] < 0) { say($('level-rule').textContent = game.terrain[i] === 'channel' ? `Match ${cast()[0].plural} beside this barrier to open it.` : 'Match beside this litter to clear it.'); $('level-rule').hidden = false; return; }
  sound.unlock();
  if (selected === i) {
    selected = null; paint(); say('Selection cleared.'); return;
  }
  if (selected === null || !adjacent(selected, i)) {
    selected = i; focused = i; updateTabStops(); paint();
    sound.cue(0, true);
    say(cast()[game.board[i]].name + ' selected, row ' + (Math.floor(i / 8) + 1) + ', column ' + (i % 8 + 1) + '. Choose a neighbor to swap.');
    return;
  }
  const a = selected;
  selected = null;
  play(a, i);
}

async function play(a, b) {
  busy = true;
  $('hint').disabled = true;
  $('board').setAttribute('aria-busy', 'true');
  try {
    sound.unlock();
    const previous = game;
    const result = swap(game, a, b);
    paint(previous.board);
    if (!result.valid) {
      await slideSwap(a, b, false);
      paint();
      say('Those neighbors do not make a match. Try another pair; no move used.');
      return;
    }
    $('level-rule').hidden = true;
    game = result.state;
    completed = recordWin(completed, game);
    save();
    await slideSwap(a, b, true);
    const shown = { ...previous, moves: game.moves };
    for (const [index, frame] of result.frames.entries()) {
      paint(frame.board, frame.specials, frame.terrain);
      $('combo').hidden = index === 0 || !canAnimate();
      $('combo').textContent = frame.activated.length ? 'Rain shower!' : frame.created.length ? 'You made a rain shower!' : ['Lovely!', 'Wonderful!', 'Happy little cascade!'][Math.min(index - 1, 2)];
      if (frame.activated.length || frame.created.length) $('combo').hidden = !canAnimate();
      sound.cue(index);
      collect(frame);
      await Promise.all(frame.cleared.map(i => animate(cells[i].firstElementChild, [{ transform: 'scale(1)' }, { transform: 'scale(1.22,.9)', offset: 0.35 }, { transform: 'scale(0)' }], 210)));
      Object.assign(shown, frame.progress);
      goals(shown, true);
      paint(frame.after, frame.specialsAfter, frame.terrainAfter);
      const step = cells[8].getBoundingClientRect().y - cells[0].getBoundingClientRect().y;
      await Promise.all(frame.fallFrom.map((from, i) => {
        const rows = frame.fallRows[i];
        if (!rows) return;
        return animate(cells[i].firstElementChild, [{ transform: `translateY(${rows * step}px)`, opacity: from < 0 ? 0 : 1 }, { opacity: 1, offset: 0.25 }, { transform: 'translateY(0) scale(1.08,.9)', offset: 0.75 }, { transform: 'none' }], 250 - rows * 34);
      }));
    }
    paint(); goals(game, true);
    const status = outcome(game);
    say((result.frames.length > 1 ? result.frames.length + ' gentle cascades. ' : 'A little more life. ') + goalSummary() + '. ' + game.moves + ' moves left.' + (result.reshuffled ? ' The critters have been reshuffled for a fresh possibility. No extra move used.' : ''));
    if (status !== 'playing' && screen === 'puzzle') showEnding(status);
  } catch (error) {
    say(error.message || 'That move could not finish. Please try again.');
    paint(); goals();
  } finally {
    busy = false;
    $('combo').hidden = true;
    $('hint').disabled = false;
    $('board').setAttribute('aria-busy', 'false');
  }
}

$('board').addEventListener('pointerdown', e => {
  const b = e.target.closest('.cell');
  if (!b || busy) return;
  suppressClick = false;
  pointerStart = { i: Number(b.dataset.index), x: e.clientX, y: e.clientY, id: e.pointerId };
});
$('board').addEventListener('pointerup', e => {
  if (!pointerStart || e.pointerId !== pointerStart.id) return;
  const start = pointerStart; pointerStart = null;
  const dx = e.clientX - start.x, dy = e.clientY - start.y;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 14) return;
  suppressClick = true;
  const end = start.i + (Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : Math.sign(dy) * 8);
  if (adjacent(start.i, end) && !busy && screen === 'puzzle') {
    selected = null; focused = end; updateTabStops(); play(start.i, end);
  }
});
$('board').addEventListener('pointercancel', () => { pointerStart = null; });
document.addEventListener('pointerup', () => { pointerStart = null; });

$('hint').addEventListener('click', () => {
  if (busy || !game || screen !== 'puzzle') return;
  selected = null; paint();
  const m = hintMove(game);
  if (!m) return;
  cells[m.a].classList.add('hinted'); cells[m.b].classList.add('hinted');
  say('Try swapping row ' + (Math.floor(m.a / 8) + 1) + ', column ' + (m.a % 8 + 1) + ' with row ' + (Math.floor(m.b / 8) + 1) + ', column ' + (m.b % 8 + 1) + '. Hints are always free.');
});

function openOptions() {
  if ($('options').open) return;
  $('options-title').textContent = screen === 'puzzle' ? 'A little pause' : 'Make yourself at home';
  $('home').hidden = screen === 'title';
  $('resume').textContent = 'Back to your place';
  document.body.classList.add('paused');
  $('options').showModal();
  cancelFeedback();
  syncSound();
}
$('pause').addEventListener('click', openOptions);
$('options').addEventListener('close', () => { document.body.classList.remove('paused'); syncSound(); sound.unlock(); });
$('resume').addEventListener('click', () => $('options').close());
$('home').addEventListener('click', () => {
  sound.suspend(); $('options').close(); setScreen('title'); $('start').focus();
});
$('motion').addEventListener('change', e => { prefs.motion = e.target.value; applyPrefs(); save(); });
$('contrast').addEventListener('change', e => { prefs.contrast = e.target.checked; applyPrefs(); save(); });
$('gentle').addEventListener('change', e => { prefs.gentle = e.target.checked; save(); });
for (const kind of ['music', 'ambience', 'effects']) $(kind).addEventListener('change', e => {
  prefs[kind] = e.target.checked;
  if (prefs[kind]) prefs.muted = false;
  $('sound-status').textContent = '';
  syncSound(); sound.unlock(); save();
});
$('sound').addEventListener('click', () => {
  if (!prefs.music && !prefs.ambience && !prefs.effects) {
    prefs.music = prefs.ambience = prefs.effects = true;
    prefs.muted = false;
  } else prefs.muted = !prefs.muted;
  $('sound-status').textContent = '';
  syncSound(); sound.unlock(); save();
});
$('mute-all').addEventListener('click', () => {
  prefs.muted = true;
  listening = false;
  $('sound-status').textContent = '';
  syncSound(); save();
});
for (const kind of ['music', 'ambience', 'effects']) $(kind + '-volume').addEventListener('input', e => {
  prefs[kind + 'Volume'] = Number(e.target.value) / 100;
  syncSound(); save();
});

function preview(index) {
  previewChapter = index;
  const chapter = CHAPTERS[index], count = paintedIn(index);
  $('chapter-art').setAttribute('aria-label', chapter.title + '. ' + count + ' of 24 places restored.');
  $('chapter-number').textContent = 'Chapter ' + chapter.number + ' · ' + count + ' of 24 restored';
  $('chapter-name').textContent = chapter.title;
  $('chapter-critters').innerHTML = chapter.critters.map(token).join('');
  $('chapter-critters').setAttribute('aria-label', 'Critters here: ' + chapter.critters.map(c => c.name.toLowerCase()).join(', '));
  $('chapter-subtitle').textContent = chapter.subtitle;
  $('chapter-note').textContent = chapter.note;
  $('chapter-sound').textContent = chapter.sound;
  document.querySelectorAll('.chapter-stop').forEach((button, i) => {
    button.setAttribute('aria-pressed', String(i === index));
    button.classList.toggle('complete', completed >= (i + 1) * 24);
    button.querySelector('.path-state').textContent = completed < i * 24 ? 'Opens after Chapter ' + CHAPTERS[i - 1].number : Math.min(24, completed - i * 24) + ' / 24 restored';
  });
  const open = completed >= index * 24, next = index * 24 + Math.min(count, 23);
  $('atlas-play').disabled = !open;
  $('atlas-play').textContent = !open ? 'Restore the previous chapter to begin' : count === 24 ? 'Revisit this habitat' : 'Play ' + LEVELS[next].title + '';
  $('atlas-observe').hidden = count < 6;
  $('chapter-progress').textContent = count === 24 ? 'All four milestones restored. This place is yours to revisit.' : Math.floor(count / 6) + ' of 4 milestones restored. ' + (open ? 'Choose your next place below.' : 'Follow the water through the earlier chapters to open this place.');
  $('level-path').innerHTML = '';
  for (let group = 0; group < 4; group++) {
    const section = document.createElement('section'); section.className = 'level-group';
    const heading = document.createElement('h3'); heading.textContent = LEVELS[index * 24 + group * 6].group + (count >= (group + 1) * 6 ? ' · Restored ✓' : count > group * 6 ? ' · ' + (count - group * 6) + ' of 6 painted' : ''); section.append(heading);
    const grid = document.createElement('div'); grid.className = 'level-grid';
    for (const level of LEVELS.slice(index * 24 + group * 6, index * 24 + group * 6 + 6)) {
      const button = document.createElement('button'); button.type = 'button'; button.className = 'level-stop'; button.dataset.level = level.id;
      const picture = document.createElement('canvas'); picture.width = 400; picture.height = 250;
      button.disabled = !unlocked(level.id, completed);
      button.classList.toggle('complete', level.id < completed);
      button.classList.toggle('next-level', level.id === completed);
      const number = document.createElement('span'); number.className = 'level-number'; number.textContent = level.id < completed ? '✓ ' + level.number : String(level.number);
      const title = document.createElement('span'); title.textContent = level.title; button.append(picture, number, title);
      button.setAttribute('aria-label', level.title + ', puzzle ' + level.number + ', ' + (level.id < completed ? 'painted in ' + addition(level) + ', see the painting' : level.id === completed ? 'next place' : 'locked'));
      button.addEventListener('click', () => { if (level.id < completed) observe(index, false, level.id); else begin(false, level.id); }); grid.append(button);
    }
    section.append(grid); $('level-path').append(section);
  }
  hangPictures(index).catch(() => notice('The paintings could not load. Every place is still open to you.'));
  syncSound();
}
// Given a puzzle, the map opens at its picture.
function openAtlas(id) {
  if (busy) return;
  legacyRest = false; setScreen('atlas'); preview(previewChapter);
  const picture = document.querySelector(`[data-level="${id}"]`);
  (picture ?? $('atlas-title')).focus({ preventScroll: true });
  if (picture) { picture.scrollIntoView({ block: 'center' }); picture.classList.add('just-hung'); }
  else scrollTo(0, 0);
}
function hang(canvas, picture) {
  const context = canvas.getContext('2d');
  context.imageSmoothingQuality = 'high';
  context.drawImage(picture, 0, 0, canvas.width, canvas.height);
}
// Each place shows the painting as it stood after that puzzle; the next place shows what is waiting to be added to.
async function hangPictures(index) {
  const count = paintedIn(index), open = completed >= index * 24, frames = [...document.querySelectorAll('.level-stop canvas')];
  await gallery(CHAPTERS[index].id, count, (n, picture) => {
    if (previewChapter !== index) return;
    if (n > 0) hang(frames[n - 1], picture);
    if (n === count) { hang($('chapter-art'), picture); if (open && n < 24) hang(frames[n], picture); }
  });
}
function observe(chapter, prototype = false, id = null) {
  restChapter = chapter; legacyRest = prototype; restLevel = id;
  const level = LEVELS[id];
  $('rest-title').textContent = level ? level.title : prototype ? 'The Quiet Creek' : CHAPTERS[chapter].title;
  $('rest-place').textContent = level ? CHAPTERS[chapter].title + ' · ' + level.number + ' of 24' : '';
  $('replay').hidden = !level;
  setScreen('rest'); sound.unlock(); $('leave').focus();
}
function finale() {
  if (completed !== 96) return;
  setScreen('finale'); sound.suspend();
  document.querySelectorAll('.finale-scenes canvas').forEach((canvas, i) => gallery(CHAPTERS[i].id, 24).then(picture => hang(canvas, picture)).catch(() => notice('The paintings could not load.')));
  $('finale-title').focus();
}
CHAPTERS.forEach((chapter, index) => {
  const button = document.createElement('button'); button.type = 'button'; button.className = 'chapter-stop';
  button.innerHTML = `<span class="path-number">${chapter.number}</span><span class="path-title">${chapter.title}</span><span class="path-state"></span>`;
  button.addEventListener('click', () => preview(index)); $('chapter-path').append(button);
  const view = document.createElement('figure'); view.innerHTML = `<canvas width="800" height="500" aria-hidden="true"></canvas><figcaption>${chapter.title}</figcaption>`; $('finale-scenes').append(view);
});
for (const id of ['explore', 'map']) $(id).addEventListener('click', () => { previewChapter = currentLevel()?.chapter ?? Math.min(3, Math.floor(completed / 24)); openAtlas(); });
$('atlas-back').addEventListener('click', () => { setScreen('title'); $('explore').focus(); });
$('atlas-play').addEventListener('click', () => {
  const count = paintedIn(previewChapter);
  if (count === 24) observe(previewChapter); else begin(false, previewChapter * 24 + count);
});
$('atlas-observe').addEventListener('click', () => observe(previewChapter));
$('finale-atlas').addEventListener('click', () => { previewChapter = 3; openAtlas(); });
$('finale-stay').addEventListener('click', () => observe(3));
$('listen').addEventListener('click', () => {
  listening = !listening;
  if (listening) {
    if (!prefs.music && !prefs.ambience) prefs.music = prefs.ambience = true;
    prefs.muted = false; save();
  }
  syncSound();
  if (listening) sound.unlock(); else sound.suspend();
});
media.addEventListener('change', applyPrefs);
$('start').addEventListener('click', () => { if (completed === 96 && (!game || outcome(game) !== 'playing')) finale(); else begin(); });
$('visit').addEventListener('click', () => observe(2, true));
$('ending-primary').addEventListener('click', () => {
  if (screen === 'won') { if (game.levelId === 95) finale(); else if (game.levelId !== undefined) begin(false, game.levelId + 1); else openAtlas(); }
  else begin(true);
});
$('ending-secondary').addEventListener('click', () => { if (screen === 'won') observe(currentLevel()?.chapter ?? 2, false, game.levelId ?? null); else openAtlas(); });
$('ending-atlas').addEventListener('click', () => { previewChapter = currentLevel()?.chapter ?? 0; openAtlas(game.levelId); });
$('leave').addEventListener('click', () => { previewChapter = restChapter; openAtlas(restLevel); });
$('replay').addEventListener('click', () => begin(true, restLevel));
document.addEventListener('visibilitychange', () => {
  document.body.classList.toggle('paused', document.hidden || $('options').open);
  if (document.hidden && (['puzzle', 'won', 'rest'].includes(screen) || (screen === 'atlas' && listening)) && !$('options').open) {
    openOptions();
  }
  if (document.hidden) { sound.suspend(); cancelFeedback(); }
  syncSound();
});
window.addEventListener('pagehide', () => sound.suspend());
// A critter fidgets now and then, so a resting board still feels alive.
setInterval(() => {
  if (busy || screen !== 'puzzle') return;
  const critter = cells[Math.floor(Math.random() * 64)].querySelector('.token');
  animate(critter, [{ transform: 'none' }, { transform: 'rotate(-9deg) translateY(-5%)' }, { transform: 'rotate(8deg)' }, { transform: 'none' }], 620);
}, 2400);
load(); applyPrefs(); setScreen('title');
if ('serviceWorker' in navigator) {
  // A new version takes over on the title screen, never in the middle of a puzzle.
  if (navigator.serviceWorker.controller) navigator.serviceWorker.addEventListener('controllerchange', () => { updated = true; if (screen === 'title') location.reload(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) navigator.serviceWorker.ready.then(registration => registration.update()).catch(() => {}); });
  navigator.serviceWorker.register('./sw.js').catch(() => {
    if (!storageFailed) notice('Offline play is not ready in this browser. Keep this page open, or reconnect before returning.');
  });
}
