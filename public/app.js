import { TYPES, newGame, legalMoves, adjacent, swap, outcome, validSave, recoverBoard, targets, GOAL_LABELS, RESOURCE_KEYS, hintMove } from './engine.js';
import { token, visitors, terrainToken } from './art.js';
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
let legacyRest = false;
const scenes = new Map();
function sceneMarkup(art, scope) {
  return (scenes.get(art) ?? '').replaceAll('id="', 'id="' + scope + '-').replaceAll('href="#', 'href="#' + scope + '-').replaceAll('url(#', 'url(#' + scope + '-').replaceAll('aria-labelledby="', 'aria-labelledby="' + scope + '-');
}
let renderedScene = '';
const currentLevel = () => LEVELS[game?.levelId];
const chapterForScene = () => screen === 'rest' ? restChapter : currentLevel()?.chapter ?? (game ? 2 : Math.min(3, Math.floor(completed / 24)));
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
  $('sound').textContent = enabled ? 'Sound on' : 'Sound off';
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

function resourceTrail(frame, type) {
  if (!canAnimate()) return;
  const goal = document.getElementById(RESOURCE_KEYS[type] + '-goal');
  if (!goal) return;
  const i = frame.cleared.find(i => frame.board[i] === type);
  if (i === undefined) return;
  const from = cells[i].getBoundingClientRect(), to = goal.getBoundingClientRect();
  const mote = document.createElement('span');
  mote.className = 'resource-mote'; mote.setAttribute('aria-hidden', 'true');
  mote.innerHTML = token(type);
  mote.style.left = from.x + from.width / 2 - 12 + 'px'; mote.style.top = from.y + from.height / 2 - 12 + 'px';
  document.body.append(mote);
  animate(mote, [{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `translate(${to.x + 25 - from.x - from.width / 2}px, ${to.y + to.height / 2 - from.y - from.height / 2}px) scale(.45)`, opacity: 0.2 }], 220).finally(() => mote.remove());
}

function say(message) { $('feedback').textContent = message; }

function landscape(force = false, progress = game) {
  const chapter = chapterForScene();
  const sceneName = legacyRest || (!currentLevel() && game) ? 'creek.svg' : CHAPTERS[chapter].art;
  if (renderedScene !== sceneName && scenes.has(sceneName)) {
    $('scene').innerHTML = sceneMarkup(sceneName, 'world');
    $('scene').querySelector('svg')?.classList.add('habitat');
    renderedScene = sceneName;
  }
  const entries = Object.entries(targets(progress));
  const ratio = screen === 'rest' && !legacyRest ? Math.max(0, Math.min(24, completed - chapter * 24)) / 24 : force ? 1 : progress ? entries.reduce((n, [key, target]) => n + Math.min(1, (progress[key] ?? 0) / target), 0) / entries.length : 0;
  const phase = ratio >= 1 ? 3 : ratio >= 0.6 ? 2 : ratio > 0 ? 1 : 0;
  const water = currentLevel() ? phase * 4 : force ? 12 : progress?.water || 0;
  const seeds = currentLevel() ? phase * 4 : force ? 12 : progress?.seeds || 0;
  $('scene').dataset.biome = ['alpine', 'forest', 'river', 'coast'][chapter];
  $('scene').dataset.water = Math.min(3, Math.floor(water / 4));
  $('scene').dataset.seeds = Math.min(3, Math.floor(seeds / 4));
  $('scene').dataset.phase = phase;
  $('scene').classList.toggle('flourishing', ratio >= 1);
  $('scene').dataset.life = phase >= 1 || (water >= 4 && seeds >= 4) ? 'yes' : 'no';
  const notes = [
    ['A meadow, waiting for water.', 'The first flowers are finding their place.', 'Small wings over the headwaters.'],
    ['A little quiet beneath the canopy.', 'Rain, roots and small green shoots.', 'Ferns unfold around the old nurse log.'],
    ['A quiet creek. Who might visit?', 'Ripples and small shoots along the bank.', 'A dragonfly above the water. A bear at the bank.'],
    ['The river is finding the sea.', 'A little more room for coastal life.', 'Sea stacks, driftwood and a world within each pool.']
  ];
  const discovery = legacyRest || (!currentLevel() && game) ? visitors(water, seeds).join(', ') : notes[chapter][ratio >= 1 ? 2 : phase ? 1 : 0];
  if ($('wildlife-note').textContent !== discovery) $('wildlife-note').textContent = discovery;
  $('scene-label').textContent = force || ratio >= 1 ? 'A little more life, one match at a time.' : phase ? 'Something small is beginning to change.' : 'A little stillness. A little possibility.';
  $('field-note').textContent = force || ratio >= 1 ? CHAPTERS[chapter].note : currentLevel()?.invitation ?? 'Every little match makes room for something new.';
  const title = $('scene').querySelector('title');
  if (title) title.textContent = CHAPTERS[chapter].title + '. ' + discovery;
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
    b.innerHTML = board[i] >= 0 ? token(board[i]) : terrainToken(kind);
    b.setAttribute('aria-label', (board[i] >= 0 ? TYPES[board[i]] : GOAL_LABELS[kind] ?? 'Outside the board') + (kind === 'dry' ? ', dry ground' : '') + (special ? ', Rain Shower, clears its ' + (special === 1 ? 'row' : 'column') + ' when matched' : '') + ', row ' + (Math.floor(i / 8) + 1) + ', column ' + (i % 8 + 1));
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
    goal.innerHTML = `<span class="goal-icon">${type >= 0 ? token(type) : terrainToken(key)}</span><div><span>${GOAL_LABELS[key]}</span><strong id="${key}-count"></strong></div><progress id="${key}-progress" max="${target}" value="0" aria-label="${GOAL_LABELS[key]} collected"></progress>`;
    $('goals').append(goal);
  }
}
function goalSummary(progress = game) {
  return Object.entries(targets(progress)).map(([key, target]) => `${GOAL_LABELS[key]} ${Math.min(target, progress[key])} of ${target}`).join('; ');
}
function goals(progress = game) {
  $('moves').textContent = progress.moves;
  for (const [key, target] of Object.entries(targets(progress))) {
    $(key + '-count').textContent = progress[key] >= target ? '✓ Complete' : progress[key] + ' / ' + target;
    $(key + '-progress').value = Math.min(target, progress[key]);
  }
  landscape(false, progress);
}

function setScreen(next) {
  if (screen === 'atlas') listening = false;
  screen = next;
  if (next !== 'rest') legacyRest = false;
  if (['title', 'atlas', 'finale'].includes(next)) sound.suspend();
  selected = null;
  document.body.dataset.screen = next;
  document.querySelector('.stage').hidden = ['atlas', 'finale'].includes(next);
  $('finale').hidden = next !== 'finale';
  $('atlas').hidden = next !== 'atlas';
  const chapter = CHAPTERS[chapterForScene()];
  $('chapter-location').textContent = ['atlas', 'finale'].includes(next) ? 'THE CONNECTED WATERSHED' : chapter.number + ' / ' + chapter.title.toUpperCase();
  $('welcome').hidden = next !== 'title';
  $('puzzle').hidden = next !== 'puzzle';
  $('ending').hidden = !['won', 'lost'].includes(next);
  $('rest-controls').hidden = next !== 'rest';
  $('pause').textContent = next === 'puzzle' ? 'Pause Ⅱ' : 'Options';
  $('chapter-state').textContent = next === 'puzzle' ? 'A little care goes a long way' : next === 'won' || next === 'rest' ? 'A place to linger' : next === 'atlas' ? 'Mountain to sea' : 'A place to begin';
  $('start').textContent = game && outcome(game) === 'playing' ? 'Continue ' + (currentLevel()?.title ?? 'The Quiet Creek') + ' ↗' : completed === 96 ? 'Visit your watershed ↗' : 'Begin at ' + LEVELS[completed].title + ' ↗';
  $('welcome-place').textContent = completed === 96 ? 'A watershed, alive.' : game && outcome(game) === 'playing' ? currentLevel()?.title ?? 'The Quiet Creek' : CHAPTERS[Math.floor(completed / 24)].title;
  $('welcome-copy').textContent = completed === 96 ? 'From mountain to ocean. A world worth lingering in.' : completed ? completed + ' of 96 places restored. Your next little possibility is waiting.' : 'Follow one small stream through 96 puzzles, from the mountains to the sea.';
  $('visit').hidden = !legacyGame?.restored;
  $('campaign-status').textContent = completed + ' / 96 places restored';
  landscape(next === 'rest');
  syncSound();
  if (next === 'won' && canAnimate()) animate($('scene'), [{ opacity: 0.65, transform: 'scale(.98)' }, { opacity: 1, transform: 'scale(1)' }], 650);
}

function showEnding(result) {
  setScreen(result);
  const won = result === 'won', level = currentLevel();
  const chapterEnd = level && level.number === 24, finale = level?.id === 95;
  $('ending-kicker').textContent = won ? finale ? 'MOUNTAIN TO OCEAN' : chapterEnd ? 'CHAPTER ' + CHAPTERS[level.chapter].number + ' · RESTORED' : level && level.number % 6 === 0 ? 'A RESTORATION MILESTONE' : 'A LITTLE MORE LIFE' : 'A FRESH POSSIBILITY';
  $('ending-title').textContent = won ? finale ? 'One living watershed.' : chapterEnd ? CHAPTERS[level.chapter].title + ', alive.' : (level?.title ?? 'The Quiet Creek') + ' is flourishing.' : 'A little more care, whenever you like.';
  $('ending-copy').textContent = won ? finale ? 'From snowmelt through mosses and river pools, all the way to the wild Pacific. Match a little. Grow a world.' : chapterEnd ? 'The water continues onward. Take a moment here, or follow it to ' + CHAPTERS[level.chapter + 1].title + '.' : level?.number % 6 === 0 ? level.group + ' is flourishing. Your care is becoming part of a larger landscape.' : CHAPTERS[level?.chapter ?? 2].note : 'Every retry is free. Gentle mode in Options adds eight moves to your next attempt.';
  $('ending-primary').textContent = won ? finale ? 'See the whole watershed ↗' : level ? chapterEnd ? 'Follow the water ↗' : 'Next little place ↗' : 'Explore the watershed ↗' : 'Try this place again ↗';
  $('ending-secondary').textContent = won ? 'Stay a while' : 'Return to the atlas';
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
  $('level-kicker').textContent = currentLevel() ? CHAPTERS[currentLevel().chapter].title + ' · ' + currentLevel().number + ' / 24' + (game.assisted ? ' · Gentle' : '') : 'THE QUIET CREEK PROTOTYPE';
  const rule = game.terrain?.includes('channel') ? 'Blue barriers: match Water beside them.' : game.terrain?.includes('debris') ? 'Litter: match beside it. Keep the old wood.' : game.terrain?.includes('dry') ? 'Dry ground: clear Water on the cracked cells.' : currentLevel()?.rain ? 'Match 4 for a Rain Shower; match it again to clear its line.' : 'Swap neighboring tiles to make a line of 3 or more.';
  $('level-rule').textContent = rule;
  say(goalSummary() + '. ' + rule + ' Hints are always free.');
  cells[focused].focus({ preventScroll: true });
}

function select(i) {
  if (busy || screen !== 'puzzle' || $('options').open) return;
  if (game.board[i] < 0) { say(game.terrain[i] === 'channel' ? 'Match Water beside this barrier to open it.' : 'Match beside this litter to clear it.'); return; }
  sound.unlock();
  if (selected === i) {
    selected = null; paint(); say('Selection cleared.'); return;
  }
  if (selected === null || !adjacent(selected, i)) {
    selected = i; focused = i; updateTabStops(); paint();
    sound.cue(0, true);
    say(TYPES[game.board[i]] + ' selected, row ' + (Math.floor(i / 8) + 1) + ', column ' + (i % 8 + 1) + '. Choose a neighbor to swap.');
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
    game = result.state;
    completed = recordWin(completed, game);
    save();
    await slideSwap(a, b, true);
    const shown = { ...previous, moves: game.moves };
    for (const [index, frame] of result.frames.entries()) {
      paint(frame.board, frame.specials, frame.terrain);
      $('combo').hidden = index === 0 || !canAnimate();
      $('combo').textContent = frame.activated.length ? 'Rain Shower' : frame.created.length ? 'Rain Shower created' : 'Lovely cascade · ' + (index + 1);
      if (frame.activated.length || frame.created.length) $('combo').hidden = !canAnimate();
      sound.cue(index);
      for (let type = 0; type < 6; type++) resourceTrail(frame, type);
      await Promise.all(frame.cleared.map(i => animate(cells[i].firstElementChild, [{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(1.12)', opacity: 1, offset: 0.25 }, { transform: 'scale(.3)', opacity: 0 }], 180)));
      Object.assign(shown, frame.progress);
      goals(shown);
      paint(frame.after, frame.specialsAfter, frame.terrainAfter);
      const step = cells[8].getBoundingClientRect().y - cells[0].getBoundingClientRect().y;
      await Promise.all(frame.fallFrom.map((from, i) => {
        const rows = frame.fallRows[i];
        if (!rows) return;
        return animate(cells[i].firstElementChild, [{ transform: `translateY(${rows * step}px)`, opacity: from < 0 ? 0 : 1 }, { transform: 'translateY(0)', opacity: 1 }], 240);
      }));
    }
    paint(); goals();
    const status = outcome(game);
    say((result.frames.length > 1 ? result.frames.length + ' gentle cascades. ' : 'A little more life. ') + goalSummary() + '. ' + game.moves + ' moves left.' + (result.reshuffled ? ' The tiles have been reshuffled for a fresh possibility. No extra move used.' : ''));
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
  const chapter = CHAPTERS[index], count = Math.max(0, Math.min(24, completed - index * 24));
  $('chapter-art').innerHTML = sceneMarkup(chapter.art, 'atlas');
  $('chapter-art').querySelector('svg')?.classList.add('habitat');
  $('chapter-art').setAttribute('aria-label', chapter.title + '. ' + count + ' of 24 places restored. ' + chapter.note);
  const phase = count === 24 ? 3 : count >= 12 ? 2 : count >= 6 ? 1 : 0;
  $('chapter-art').dataset.water = phase; $('chapter-art').dataset.seeds = phase; $('chapter-art').dataset.phase = phase;
  $('chapter-art').dataset.life = phase ? 'yes' : 'no'; $('chapter-art').classList.toggle('flourishing', count === 24);
  $('chapter-number').textContent = 'CHAPTER ' + chapter.number + ' · ' + count + ' / 24 RESTORED';
  $('chapter-name').textContent = chapter.title;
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
  $('atlas-play').textContent = !open ? 'Restore the previous chapter to begin' : count === 24 ? 'Revisit this habitat ↗' : 'Play ' + LEVELS[next].title + ' ↗';
  $('atlas-observe').hidden = count < 6;
  $('chapter-progress').textContent = count === 24 ? 'All four milestones restored. This place is yours to revisit.' : Math.floor(count / 6) + ' of 4 milestones restored. ' + (open ? 'Choose your next place below.' : 'Follow the water through the earlier chapters to open this place.');
  $('level-path').innerHTML = '';
  for (let group = 0; group < 4; group++) {
    const section = document.createElement('section'); section.className = 'level-group';
    const heading = document.createElement('h3'); heading.textContent = LEVELS[index * 24 + group * 6].group + (count >= (group + 1) * 6 ? ' · Restored ✓' : ''); section.append(heading);
    const grid = document.createElement('div'); grid.className = 'level-grid';
    for (const level of LEVELS.slice(index * 24 + group * 6, index * 24 + group * 6 + 6)) {
      const button = document.createElement('button'); button.type = 'button'; button.className = 'level-stop';
      button.disabled = !unlocked(level.id, completed);
      button.classList.toggle('complete', level.id < completed);
      button.classList.toggle('next-level', level.id === completed);
      const number = document.createElement('span'); number.className = 'level-number'; number.textContent = level.id < completed ? '✓ ' + level.number : String(level.number);
      const title = document.createElement('span'); title.textContent = level.title; button.append(number, title);
      button.setAttribute('aria-label', level.title + ', puzzle ' + level.number + ', ' + (level.id < completed ? 'restored, replay' : level.id === completed ? 'next place' : 'locked'));
      button.addEventListener('click', () => begin(false, level.id)); grid.append(button);
    }
    section.append(grid); $('level-path').append(section);
  }
  syncSound();
}
function openAtlas() {
  if (busy) return;
  legacyRest = false; setScreen('atlas'); preview(previewChapter);
  $('atlas-title').focus();
}
function observe(chapter, prototype = false) {
  restChapter = chapter; legacyRest = prototype;
  setScreen('rest'); sound.unlock(); $('leave').focus();
}
function finale() {
  if (completed !== 96) return;
  setScreen('finale'); sound.suspend(); $('finale-title').focus();
}
CHAPTERS.forEach((chapter, index) => {
  const button = document.createElement('button'); button.type = 'button'; button.className = 'chapter-stop';
  button.innerHTML = `<span class="path-number">${chapter.number}</span><span class="path-title">${chapter.title}</span><span class="path-state"></span>`;
  button.addEventListener('click', () => preview(index)); $('chapter-path').append(button);
  const view = document.createElement('figure'); view.innerHTML = `<img src="./assets/${chapter.art}" alt="${chapter.title}"><figcaption>${chapter.title}</figcaption>`; $('finale-scenes').append(view);
});
$('explore').addEventListener('click', () => { previewChapter = currentLevel()?.chapter ?? Math.min(3, Math.floor(completed / 24)); openAtlas(); });
$('atlas-back').addEventListener('click', () => { setScreen('title'); $('explore').focus(); });
$('atlas-play').addEventListener('click', () => {
  const count = Math.max(0, Math.min(24, completed - previewChapter * 24));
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
$('ending-secondary').addEventListener('click', () => { if (screen === 'won') observe(currentLevel()?.chapter ?? 2); else openAtlas(); });
$('ending-atlas').addEventListener('click', () => { previewChapter = currentLevel()?.chapter ?? 0; openAtlas(); });
$('leave').addEventListener('click', openAtlas);
document.querySelector('.brand').addEventListener('click', e => {
  e.preventDefault();
  if (!busy) { setScreen('title'); $('start').focus(); }
});
document.addEventListener('visibilitychange', () => {
  document.body.classList.toggle('paused', document.hidden || $('options').open);
  if (document.hidden && (['puzzle', 'won', 'rest'].includes(screen) || (screen === 'atlas' && listening)) && !$('options').open) {
    openOptions();
  }
  if (document.hidden) { sound.suspend(); cancelFeedback(); }
  syncSound();
});
window.addEventListener('pagehide', () => sound.suspend());
$('token-line').innerHTML = TYPES.map((_, i) => token(i)).join('');
load(); applyPrefs(); setScreen('title');
await Promise.all(['creek.svg', ...CHAPTERS.map(chapter => chapter.art)].map(async art => {
  try {
    const response = await fetch('./assets/' + art);
    if (!response.ok) throw new Error('scene unavailable');
    // Only bundled same-origin SVG assets are inserted; user content never enters this path.
    scenes.set(art, await response.text());
  } catch { notice('A landscape could not fully load. You can still play; reload when your connection returns.'); }
}));
landscape(screen === 'rest');
if (screen === 'atlas') preview(previewChapter);
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {
    if (!storageFailed) notice('Offline play is not ready in this browser. Keep this page open, or reconnect before returning.');
  });
}
