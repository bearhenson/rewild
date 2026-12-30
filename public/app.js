import { newGame, legalMoves, adjacent, swap, outcome, validSave, recoverBoard, targets, GOAL_LABELS, RESOURCE_KEYS, hintMove } from './engine.js';
import { token, terrainToken } from './art.js';
import { Painting, gallery } from './paint.js';
import { paintedBy } from './additions.js';
import { CreekAudio } from './audio.js';
import { antic, roam } from './antics.js';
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
let restLevel = null;
const painting = new Painting($('scene'));
const currentLevel = () => LEVELS[game?.levelId];
const resumable = () => game && outcome(game) === 'playing';
const frontier = () => Math.min(3, Math.floor(completed / 24));
// The chapter whose painting, critters and music belong on this screen.
const chapterForScene = () => screen === 'atlas' ? previewChapter : screen === 'finale' ? 3 : screen === 'rest' ? LEVELS[restLevel]?.chapter ?? 2 :
  screen === 'title' && !resumable() ? frontier() : currentLevel()?.chapter ?? 2;
// Six critters per chapter; a tile's type picks one from the chapter being played.
const cast = () => CHAPTERS[chapterForScene()].critters;
const goalLabel = key => cast()[RESOURCE_KEYS.indexOf(key)]?.plural ?? GOAL_LABELS[key].toLowerCase();
let screen = 'title';
let previewChapter = 0;
let selected = null;
let focused = 0;
let busy = false;
let hasSave = false;
let storageFailed = false;
let drag = null;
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
  sound.configure({ ...prefs, music: prefs.music && !prefs.muted, ambience: prefs.ambience && !prefs.muted, effects: prefs.effects && !prefs.muted, chapter: chapterForScene(), active: true, paused: document.hidden });
}

function canAnimate() {
  return ['title', 'puzzle', 'won', 'rest'].includes(screen) && !document.body.classList.contains('reduced') && !document.hidden && !$('options').open;
}

function cancelFeedback() {
  dropTile();
  for (const animation of animations) animation.cancel();
}

async function animate(element, keyframes, duration, easing = 'cubic-bezier(.2,.7,.3,1)') {
  if (!canAnimate() || !element?.animate) return;
  const animation = element.animate(keyframes, { duration, easing });
  animations.add(animation);
  try { await animation.finished; } catch { /* Cancelled feedback settles immediately. */ }
  finally { animations.delete(animation); }
}

const tile = i => cells[i].firstElementChild;
async function slideSwap(a, b, valid) {
  const first = cells[a].getBoundingClientRect(), second = cells[b].getBoundingClientRect(), home = { transform: 'translate(0,0)' };
  cells[a].classList.add('held');
  await Promise.all([a, b].map((i, n) => {
    const direction = n === 0 ? 1 : -1;
    const end = { transform: `translate(${(second.x - first.x) * direction}px, ${(second.y - first.y) * direction}px)` };
    // A dragged critter carries on from wherever the finger let go.
    const from = tile(i).style.transform;
    tile(i).style.transform = '';
    const frames = valid ? [from ? { transform: from } : home, end] : from ? [{ transform: from }, home] : [home, end, home];
    return animate(tile(i), frames, valid ? 160 : 260);
  }));
  cells[a].classList.remove('held');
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
    if (type >= 0) puff(from, cast()[type].yarn, moves.length > 8 ? 4 : 9);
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

// Rain sweeps outward along the row or column a Rain Shower clears.
function pour(i, special) {
  if (!canAnimate()) return;
  const row = special === 1, first = cells[row ? i - i % 8 : i % 8].getBoundingClientRect(), from = cells[i].getBoundingClientRect(), long = first.width * 8, rain = document.createElement('i');
  rain.className = 'pour ' + (row ? 'across' : 'down');
  rain.style.cssText = `left:${first.x}px;top:${first.y}px;width:${row ? long : first.width}px;height:${row ? first.height : long}px;transform-origin:${from.x - first.x + first.width / 2}px ${from.y - first.y + first.height / 2}px`;
  document.body.append(rain);
  const thin = row ? 'scale(.12,.8)' : 'scale(.8,.12)';
  animate(rain, [{ transform: thin, opacity: 1 }, { transform: 'none', opacity: 1, offset: 0.45 }, { transform: 'none', opacity: 0 }], 620).finally(() => rain.remove());
}

// Little tufts of wool where a critter was.
function puff(box, colour, count) {
  for (let n = 0; n < count; n++) {
    const tuft = document.createElement('i'), angle = n / count * 6.28 + Math.random(), far = box.width * (0.7 + Math.random() * 0.8);
    tuft.className = 'tuft';
    tuft.style.cssText = `left:${box.x + box.width / 2}px;top:${box.y + box.height / 2}px;background:${colour}`;
    document.body.append(tuft);
    animate(tuft, [{ transform: 'scale(.4)', opacity: 1 }, { transform: `translate(${Math.cos(angle) * far}px, ${Math.sin(angle) * far}px) rotate(200deg) scale(1.3)`, opacity: 0 }], 700).finally(() => tuft.remove());
  }
}

function say(message) { $('feedback').textContent = message; }

// A cheer over the match. It lingers while play goes on underneath.
const CHEERS = [['Lovely!', 'Sweet!', 'Hooray!', 'Cozy!', 'Nice one!'], ['Wonderful!', 'Beautiful!', 'Splendid!'], ['Happy little cascade!', 'What a cascade!', 'They just keep coming!']];
let cheers = 0, cheerTimer;
function cheer(frame, index) {
  const size = frame.cleared.length + frame.created.length, words = CHEERS[index > 0 ? 2 : size > 3 ? 1 : 0], combo = $('combo');
  combo.textContent = frame.activated.length ? 'Rain shower!' : frame.created.length ? 'You made a rain shower!' : words[(index > 0 ? index - 1 : cheers++) % words.length];
  combo.classList.toggle('big', index > 0 || size > 3);
  const row = frame.cleared.reduce((sum, i) => sum + Math.floor(i / 8), 0) / (frame.cleared.length || 1);
  combo.style.top = Math.max(12, Math.min(86, (row + 0.5) * 12.5)) + '%';
  combo.hidden = false;
  clearTimeout(cheerTimer);
  cheerTimer = setTimeout(() => { combo.hidden = true; }, 1600);
  for (const animation of combo.getAnimations()) animation.cancel();
  animate(combo, [{ scale: 0.3, opacity: 0 }, { scale: 1.2, opacity: 1, offset: 0.12 }, { scale: 1, offset: 0.22 }, { scale: 1, opacity: 1, offset: 0.8 }, { scale: 1.05, opacity: 0 }], 1650, 'linear');
  if (index > 0 || size > 3) animate($('board').parentElement, [{ scale: 1 }, { scale: 1.025 }, { scale: 0.995 }, { scale: 1 }], 380);
}

// How many of a chapter's places are painted, and what a puzzle adds to its picture.
const paintedIn = chapter => Math.max(0, Math.min(24, completed - chapter * 24));
const addition = level => paintedBy(CHAPTERS[level.chapter].id, level.number);
// A puzzle is played in front of the picture so far. Its own part is painted when it is won.
function landscape(animated = false) {
  const chapter = chapterForScene(), art = CHAPTERS[chapter].id, level = screen === 'rest' ? LEVELS[restLevel] : screen === 'title' ? null : currentLevel();
  const number = level ? level.number - (['puzzle', 'lost'].includes(screen) ? 1 : 0) : screen === 'title' ? paintedIn(chapter) : 24;
  $('scene').setAttribute('aria-label', CHAPTERS[chapter].title + '. ' + (number ? number + ' of 24 places painted' + (level && number === level.number ? '. Painted in: ' + addition(level) : '') : 'A pencil sketch, waiting for its first colors') + '.');
  return painting.show(art, number, animated && canAnimate())
    .then(() => { if (screen === 'puzzle' && level) return painting.prepare(art, level.number); })
    .catch(() => notice('The painting could not load. You can still play; reload when your connection returns.'));
}

const cells = Array.from({ length: 64 }, (_, i) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'cell';
  button.dataset.index = i;
  button.tabIndex = i === 0 ? 0 : -1;
  button.addEventListener('click', e => {
    if (suppressClick && e.detail) { suppressClick = false; return; }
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
    b.setAttribute('aria-label', (board[i] >= 0 ? cast()[board[i]].name : GOAL_LABELS[kind] ?? 'Outside the board') + (kind === 'dry' ? ', dry ground' : '') + (special ? ', Rain Shower, clears ' + (board[i] === 0 ? 'and waters ' : '') + 'its ' + (special === 1 ? 'row' : 'column') + ' when matched' : '') + ', row ' + (Math.floor(i / 8) + 1) + ', column ' + (i % 8 + 1));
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
function goals(progress = game) {
  $('moves').textContent = progress.moves;
  for (const [key, target] of Object.entries(targets(progress))) {
    const done = progress[key] >= target;
    $(key + '-goal').classList.toggle('done', done);
    $(key + '-count').textContent = done ? '✓' : progress[key] + ' / ' + target;
    $(key + '-progress').value = Math.min(target, progress[key]);
  }
}

// The title critters are ticklish: a squish, a giggle, then a little romp. Tickle all six and the whole row joins in.
const HEES = ['Hee hee!', 'Tee-hee!', 'That tickles!', 'Again!', 'Ha ha ha!', 'Wheee!'];
const tickled = new Set();
let hee = 0;
function giggle(buddy, critter) {
  const wanderer = buddy.firstElementChild, wool = wanderer.firstElementChild;
  buddy.dataset.say = HEES[hee++ % HEES.length];
  buddy.classList.add('giggling');
  clearTimeout(buddy.timer);
  buddy.timer = setTimeout(() => buddy.classList.remove('giggling'), 1300);
  sound.giggle(critter.voice);
  animate(wool, [{ scale: '1.25 .6' }, { scale: '.84 1.22' }, { scale: '1.12 .86' }, { scale: '.96 1.05' }, { scale: '1 1' }], 620, 'ease-out');
  animate(wool, [0, -9, 9, -8, 8, -6, 5, 0].map(angle => ({ rotate: angle + 'deg' })), 800, 'linear');
}
async function romp(buddy, critter) {
  const wanderer = buddy.firstElementChild;
  // Tickled again on the way: it giggles, and finishes the romp it is on.
  if (wanderer.getAnimations().length) return;
  const { x, up } = roam(buddy.getBoundingClientRect(), innerWidth);
  buddy.classList.add('romping');
  await animate(wanderer, [{ transform: 'none', offset: 0 }, ...antic(critter.antic, x, up).map((frame, i, all) => ({ ...frame, offset: 0.18 + i / (all.length - 1) * 0.82 }))], 2300, 'linear');
  buddy.classList.remove('romping');
}
$('token-line').addEventListener('click', e => {
  const buddy = e.target.closest('.buddy');
  if (!buddy) return;
  const row = [...$('token-line').children], i = row.indexOf(buddy), critters = cast();
  giggle(buddy, critters[i]);
  $('giggles').textContent = `The ${critters[i].name.toLowerCase()} giggles.`;
  if (canAnimate()) puff(buddy.getBoundingClientRect(), critters[i].yarn, 8);
  tickled.add(i);
  if (tickled.size < 6) {
    romp(buddy, critters[i]);
    for (const n of [i - 1, i + 1]) if (row[n]) animate(row[n].firstElementChild.firstElementChild, [{ rotate: '0deg' }, { rotate: (n - i) * 14 + 'deg' }, { rotate: (n - i) * -6 + 'deg' }, { rotate: '0deg' }], 600);
    return;
  }
  tickled.clear();
  $('giggles').textContent = 'All six critters giggle and dance together.';
  row.forEach((friend, n) => setTimeout(() => {
    if (!friend.isConnected || screen !== 'title') return;
    if (n !== i) giggle(friend, critters[n]);
    if (canAnimate()) puff(friend.getBoundingClientRect(), critters[n].yarn, 6);
    const jump = friend.offsetWidth * 0.55;
    animate(friend.firstElementChild, [0, 1, 0, 1, 0, 1, 0].map((high, step) => ({ transform: `translateY(${-high * jump}px) rotate(${step > 2 ? 360 : step * 120}deg) scale(${high ? '.95,1.08' : '1.1,.86'})` })).concat({ transform: 'rotate(360deg)' }), 1500, 'ease-in-out');
  }, 350 + n * 130));
});

let updated = false;
function setScreen(next) {
  if (updated && next === 'title') return location.reload();
  screen = next;
  selected = null;
  document.body.dataset.screen = next;
  $('finale').hidden = next !== 'finale';
  $('atlas').hidden = next !== 'atlas';
  $('welcome').hidden = next !== 'title';
  $('puzzle').hidden = !['puzzle', 'won', 'lost'].includes(next);
  $('puzzle').inert = next !== 'puzzle';
  $('ending').hidden = !['won', 'lost'].includes(next);
  $('rest-controls').hidden = next !== 'rest';
  $('start').textContent = resumable() ? 'Keep playing' : completed === 96 ? 'Visit your watershed' : 'Play';
  if (next === 'title') {
    tickled.clear();
    $('token-line').innerHTML = cast().map(c => `<button class="buddy" type="button" aria-label="Tickle the ${c.name.toLowerCase()}"><span>${token(c)}</span></button>`).join('');
  }
  $('welcome-place').textContent = completed === 96 ? 'All 96 places restored' : (resumable() ? currentLevel()?.title ?? 'The Quiet Creek' : LEVELS[completed].title) + (completed ? ' · ' + completed + ' of 96 restored' : '');
  $('visit').hidden = !legacyGame?.restored;
  if (!['atlas', 'finale', 'won'].includes(next)) landscape();
  syncSound(); stayAwake(); showControls();
}

// While you admire a painting, its controls step aside after a few seconds, or at a tap on the art. A tap, a key or a moving mouse brings them back.
let settling = 0, resting = null;
function showControls(shown = true) {
  clearTimeout(settling);
  resting = null;
  document.body.classList.toggle('quiet', !shown && screen === 'rest');
  if (shown && screen === 'rest') settling = setTimeout(() => showControls($('options').open), 3500);
}

// iPhone and iPad dim after a few seconds without a touch, which is just when a puzzle needs thinking about.
let awake = null;
function stayAwake() {
  const wanted = !document.hidden && ['puzzle', 'won', 'rest'].includes(screen);
  if (wanted && !awake && navigator.wakeLock) {
    const asked = awake = navigator.wakeLock.request('screen').then(lock => {
      lock.addEventListener('release', () => { if (awake === asked) awake = null; });
      return lock;
    }).catch(() => { if (awake === asked) awake = null; });
  } else if (!wanted && awake) { awake.then(lock => lock?.release()); awake = null; }
}

// The win: critters bounce, wool flies, and the new part of the picture is painted. A tap or a key moves on.
async function celebrate() {
  const level = currentLevel(), colours = cast().map(c => c.yarn);
  $('party-title').textContent = level?.number === 24 ? 'Masterpiece!' : ['Bravo!', 'You did it!', 'Hip hip hooray!', 'Marvelous!'][(level?.id ?? 0) % 4];
  $('party-note').textContent = level ? 'Painting in ' + addition(level) : 'The colors are back';
  $('party-critters').innerHTML = cast().map(token).join('');
  $('party').hidden = false;
  if (canAnimate()) for (let n = 0; n < 5; n++) setTimeout(() => { if (screen === 'won') sound.cue(n); }, n * 170);
  for (let n = 0; canAnimate() && n < 60; n++) {
    const tuft = document.createElement('i'), sway = (Math.random() - 0.5) * 160;
    tuft.className = 'tuft confetti';
    tuft.style.cssText = `left:${Math.random() * 100}vw;background:${colours[n % colours.length]}`;
    $('party').append(tuft);
    animate(tuft, [{ transform: 'translateY(-5vh)' }, { transform: `translate(${sway}px, 55dvh) rotate(300deg)`, offset: 0.55 }, { transform: `translate(${sway / 3}px, 108dvh) rotate(620deg)` }], 2000 + Math.random() * 2600, 'linear').finally(() => tuft.remove());
  }
  const over = new AbortController(), skipped = new Promise(resolve => {
    for (const type of ['pointerdown', 'keydown']) document.addEventListener(type, () => { painting.hurry(); resolve(); }, { signal: over.signal });
  });
  const moment = new Promise(resolve => setTimeout(resolve, 3200));
  // Then a breath to look at the finished picture before any words cover it.
  await Promise.race([skipped, Promise.all([landscape(true), moment]).then(() => new Promise(resolve => setTimeout(resolve, 900)))]);
  over.abort();
  $('party').hidden = true;
}

async function showEnding(result) {
  setScreen(result);
  if (result === 'won') { $('ending').hidden = true; await celebrate(); if (screen !== 'won') return; $('ending').hidden = false; }
  const won = result === 'won', level = currentLevel();
  const chapterEnd = level && level.number === 24, finale = level?.id === 95;
  $('ending-kicker').textContent = won ? finale ? 'Mountain to ocean' : chapterEnd ? 'Chapter ' + CHAPTERS[level.chapter].number + ' restored' : level && level.number % 6 === 0 ? 'A whole habitat, restored' : 'Puzzle ' + (level?.number ?? '') + ' painted' : 'Out of moves';
  $('ending-title').textContent = won ? finale ? 'One living watershed.' : chapterEnd ? CHAPTERS[level.chapter].title + ', alive.' : (level?.title ?? 'The Quiet Creek') + ' is flourishing.' : 'The paint is still wet.';
  $('ending-copy').textContent = won ? finale ? 'From snowmelt through mosses and river pools, all the way to the wild Pacific. Match a little. Grow a world.' : chapterEnd ? 'The water continues onward. Take a moment here, or follow it to ' + CHAPTERS[level.chapter + 1].title + '.' : level?.number % 6 === 0 ? level.group + ' is flourishing. Your care is becoming part of a larger landscape.' : level ? 'You painted in ' + addition(level) + (level.number > 5 ? ', and the wildlife came to look.' : '.') : 'The colors are back.' : 'Every retry is free. Gentle mode in Options adds eight moves to your next attempt.';
  $('ending-primary').textContent = won ? finale ? 'See the whole watershed' : level ? chapterEnd ? 'Follow the water' : 'Next little place' : 'Explore the watershed' : 'Try this place again';
  $('ending-secondary').textContent = won ? 'Admire the painting' : 'See the map';
  $('ending-atlas').hidden = !won;
  $('ending-title').focus();
}

function begin(fresh = false, id) {
  if (busy) return;
  if (id === undefined) id = game && (fresh || resumable()) ? game.levelId : Math.min(completed, 95);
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
  setScreen('puzzle'); prepareGoals(); paint(); goals(); updateTabStops();
  $('level-title').textContent = currentLevel()?.title ?? 'The Quiet Creek';
  $('level-kicker').textContent = currentLevel() ? CHAPTERS[currentLevel().chapter].title + ' · ' + currentLevel().number + ' / 24' + (game.assisted ? ' · Gentle' : '') : 'The Quiet Creek';
  const rule = game.terrain?.includes('channel') ? `Barriers: match ${cast()[0].plural} beside them.` : game.terrain?.includes('debris') ? 'Litter: match beside it. Keep the old wood.' : game.terrain?.includes('dry') ? `Dry ground: match ${cast()[0].plural}, or send their Rain Shower, over the cracked squares.` : currentLevel()?.rain ? 'Match 4 to make a glowing Rain Shower. Match it again to clear its line.' : 'Swap two neighbors to line up 3 of the same critter.';
  $('level-rule').textContent = rule; $('level-rule').hidden = false;
  say(goalSummary() + '. ' + rule + ' Hints are always free.');
  cells[focused].focus({ preventScroll: true });
}

function select(i) {
  if (busy || screen !== 'puzzle' || $('options').open) return;
  if (game.board[i] < 0) { say($('level-rule').textContent = game.terrain[i] === 'channel' ? `Match ${cast()[0].plural} beside this barrier to open it.` : 'Match beside this litter to clear it.'); $('level-rule').hidden = false; return; }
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
      cheer(frame, index);
      sound.cue(index);
      collect(frame);
      for (const i of frame.cleared) if (frame.specials?.[i]) pour(i, frame.specials[i]);
      await Promise.all(frame.cleared.map(i => animate(cells[i].firstElementChild, [{ transform: 'scale(1)' }, { transform: 'scale(1.3,.85)', offset: 0.25 }, { transform: 'translateY(-14%) scale(1.12,1.3) rotate(9deg)', offset: 0.6 }, { transform: 'scale(0) rotate(-20deg)' }], 340)));
      Object.assign(shown, frame.progress);
      goals(shown);
      paint(frame.after, frame.specialsAfter, frame.terrainAfter);
      const step = cells[8].getBoundingClientRect().y - cells[0].getBoundingClientRect().y;
      await Promise.all(frame.fallFrom.map((from, i) => {
        const rows = frame.fallRows[i];
        if (!rows) return;
        return animate(cells[i].firstElementChild, [{ transform: `translateY(${rows * step}px)`, opacity: from < 0 ? 0 : 1 }, { opacity: 1, offset: 0.25 }, { transform: 'translateY(0) scale(1.08,.9)', offset: 0.75 }, { transform: 'none' }], 250 - rows * 34);
      }));
    }
    paint(); goals();
    const status = outcome(game);
    say((result.frames.length > 1 ? result.frames.length + ' gentle cascades. ' : 'A little more life. ') + goalSummary() + '. ' + game.moves + ' moves left.' + (result.reshuffled ? ' The critters have been reshuffled for a fresh possibility. No extra move used.' : ''));
    if (status !== 'playing' && screen === 'puzzle') showEnding(status);
  } catch (error) {
    say(error.message || 'That move could not finish. Please try again.');
    paint(); goals();
  } finally {
    busy = false;
    $('hint').disabled = false;
    $('board').setAttribute('aria-busy', 'false');
  }
}

// Hold a critter and it lifts and follows the finger; the neighbor it would trade with steps aside.
function dropTile() {
  if (!drag) return;
  for (const i of [drag.i, drag.to]) if (i !== null) tile(i).style.transform = '';
  release();
}
function release() {
  cells[drag.i].classList.remove('held'); $('board').classList.remove('dragging');
  drag = null;
}
$('board').addEventListener('pointerdown', e => {
  const b = e.target.closest('.cell');
  if (!b || busy || drag || e.button || screen !== 'puzzle') return;
  suppressClick = false;
  const i = Number(b.dataset.index);
  if (game.board[i] < 0) return;
  drag = { i, to: null, moved: false, x: e.clientX, y: e.clientY, id: e.pointerId, size: b.offsetWidth };
  b.setPointerCapture(e.pointerId);
  b.classList.add('held');
});
$('board').addEventListener('pointermove', e => {
  if (e.pointerId !== drag?.id) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y, far = Math.max(Math.abs(dx), Math.abs(dy)), across = Math.abs(dx) > Math.abs(dy);
  if (!drag.moved) {
    if (far < 6) return;
    drag.moved = true; selected = null; paint(); $('board').classList.add('dragging');
  }
  tile(drag.i).style.transform = `translate(${dx}px, ${dy}px) scale(1.18)`;
  const sign = Math.sign(across ? dx : dy), next = drag.i + sign * (across ? 1 : 8);
  const to = far > drag.size * 0.3 && adjacent(drag.i, next) && game.board[next] >= 0 ? next : null;
  if (to === drag.to) return;
  if (drag.to !== null) tile(drag.to).style.transform = '';
  if (to !== null) tile(to).style.transform = across ? `translateX(${-sign * drag.size}px)` : `translateY(${-sign * drag.size}px)`;
  drag.to = to;
});
$('board').addEventListener('pointerup', e => {
  if (e.pointerId !== drag?.id) return;
  const { i, to, moved } = drag;
  release();
  if (!moved) return;
  suppressClick = true;
  if (to !== null) { focused = to; updateTabStops(); play(i, to); return; }
  const from = tile(i).style.transform;
  tile(i).style.transform = '';
  animate(tile(i), [{ transform: from }, { transform: 'none' }], 200);
});
$('board').addEventListener('pointercancel', e => { if (e.pointerId === drag?.id) dropTile(); });
$('board').addEventListener('contextmenu', e => e.preventDefault());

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
$('options').addEventListener('close', () => { document.body.classList.remove('paused'); syncSound(); });
$('resume').addEventListener('click', () => $('options').close());
$('home').addEventListener('click', () => {
  $('options').close(); setScreen('title'); $('start').focus();
});
$('motion').addEventListener('change', e => { prefs.motion = e.target.value; applyPrefs(); save(); });
$('contrast').addEventListener('change', e => { prefs.contrast = e.target.checked; applyPrefs(); save(); });
$('gentle').addEventListener('change', e => { prefs.gentle = e.target.checked; save(); });
for (const kind of ['music', 'ambience', 'effects']) $(kind).addEventListener('change', e => {
  prefs[kind] = e.target.checked;
  if (prefs[kind]) prefs.muted = false;
  $('sound-status').textContent = '';
  syncSound(); save();
});
$('sound').addEventListener('click', () => {
  if (!prefs.music && !prefs.ambience && !prefs.effects) {
    prefs.music = prefs.ambience = prefs.effects = true;
    prefs.muted = false;
  } else prefs.muted = !prefs.muted;
  $('sound-status').textContent = '';
  syncSound(); save();
});
$('mute-all').addEventListener('click', () => {
  prefs.muted = true;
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
      button.addEventListener('click', () => { if (level.id < completed) observe(level.id); else begin(false, level.id); }); grid.append(button);
    }
    section.append(grid); $('level-path').append(section);
  }
  hangPictures(index).catch(() => notice('The paintings could not load. Every place is still open to you.'));
  syncSound();
}
// Given a puzzle, the map opens at its picture.
function openAtlas(id) {
  if (busy) return;
  setScreen('atlas'); preview(previewChapter);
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
// Admire a finished place. Without an id it is the Quiet Creek prototype, which has no neighbors to turn to.
function observe(id = null) {
  restLevel = id;
  label();
  setScreen('rest'); $(completed < 96 ? 'rest-next' : 'leave').focus();
}
function label() {
  const level = LEVELS[restLevel];
  $('rest-title').textContent = level ? level.title : 'The Quiet Creek';
  $('rest-place').textContent = level ? CHAPTERS[level.chapter].title + ' · ' + level.number + ' of 24 · ' + addition(level) : '';
  $('rest-next').hidden = completed === 96;
  if (completed < 96) $('rest-next').textContent = 'Play ' + LEVELS[completed].title;
  $('replay').hidden = $('earlier').hidden = $('later').hidden = !level;
  $('earlier').setAttribute('aria-disabled', String(restLevel === 0));
  $('later').setAttribute('aria-disabled', String(restLevel === completed - 1));
}
// One painting along, among those already won: the difference is painted in, or taken away.
async function turn(by) {
  if (screen !== 'rest' || restLevel === null || restLevel + by < 0 || restLevel + by >= completed) return;
  const chapter = chapterForScene();
  restLevel += by;
  label(); syncSound();
  const shown = landscape(true);
  if (chapter !== chapterForScene()) { await shown; animate($('scene'), [{ opacity: 0.1 }, { opacity: 1 }], 600); }
}
function finale() {
  if (completed !== 96) return;
  setScreen('finale');
  document.querySelectorAll('.finale-scenes canvas').forEach((canvas, i) => gallery(CHAPTERS[i].id, 24).then(picture => hang(canvas, picture)).catch(() => notice('The paintings could not load.')));
  $('finale-title').focus();
}
CHAPTERS.forEach((chapter, index) => {
  const button = document.createElement('button'); button.type = 'button'; button.className = 'chapter-stop';
  button.innerHTML = `<span class="path-number">${chapter.number}</span><span class="path-title">${chapter.title}</span><span class="path-state"></span>`;
  button.addEventListener('click', () => preview(index)); $('chapter-path').append(button);
  const view = document.createElement('figure'); view.innerHTML = `<canvas width="800" height="500" aria-hidden="true"></canvas><figcaption>${chapter.title}</figcaption>`; $('finale-scenes').append(view);
});
for (const id of ['explore', 'map']) $(id).addEventListener('click', () => { previewChapter = currentLevel()?.chapter ?? frontier(); openAtlas(); });
$('atlas-back').addEventListener('click', () => { setScreen('title'); $('explore').focus(); });
$('atlas-play').addEventListener('click', () => {
  const count = paintedIn(previewChapter);
  if (count === 24) observe(previewChapter * 24 + 23); else begin(false, previewChapter * 24 + count);
});
$('atlas-observe').addEventListener('click', () => observe(previewChapter * 24 + paintedIn(previewChapter) - 1));
$('finale-atlas').addEventListener('click', () => { previewChapter = 3; openAtlas(); });
$('finale-stay').addEventListener('click', () => observe(95));
media.addEventListener('change', applyPrefs);
$('start').addEventListener('click', () => { if (completed === 96 && !resumable()) finale(); else begin(); });
$('visit').addEventListener('click', () => observe());
$('ending-primary').addEventListener('click', () => {
  if (screen === 'won') { if (game.levelId === 95) finale(); else if (game.levelId !== undefined) begin(false, game.levelId + 1); else openAtlas(); }
  else begin(true);
});
$('ending-secondary').addEventListener('click', () => { if (screen === 'won') observe(game.levelId); else openAtlas(); });
$('ending-atlas').addEventListener('click', () => { previewChapter = currentLevel()?.chapter ?? 0; openAtlas(game.levelId); });
$('leave').addEventListener('click', () => { previewChapter = chapterForScene(); openAtlas(restLevel); });
$('rest-next').addEventListener('click', () => begin(false, completed));
$('replay').addEventListener('click', () => begin(true, restLevel));
$('earlier').addEventListener('click', () => turn(-1));
$('later').addEventListener('click', () => turn(1));
let swipe = null;
document.addEventListener('pointerdown', e => { swipe = screen === 'rest' && e.isPrimary && !e.target.closest('button, dialog') ? { x: e.clientX, y: e.clientY } : null; });
document.addEventListener('pointerup', e => {
  if (!swipe || !e.isPrimary) return;
  const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y;
  swipe = null;
  if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) turn(dx < 0 ? 1 : -1);
  else if (Math.hypot(dx, dy) < 10 && !e.target.closest('#rest-controls')) showControls(document.body.classList.contains('quiet'));
});
for (const type of ['pointermove', 'focusin', 'click']) document.addEventListener(type, e => {
  if (screen === 'rest' && (type === 'focusin' || (!document.body.classList.contains('quiet') && (type === 'pointermove' || e.target.closest('button'))))) showControls();
});
// A mouse or trackpad, on an iPhone or iPad too. A few pixels of drift, such as from the click that hid them, don't count.
document.addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse' || !document.body.classList.contains('quiet')) return;
  resting ??= { x: e.clientX, y: e.clientY };
  if (Math.hypot(e.clientX - resting.x, e.clientY - resting.y) > 6) showControls();
});
// The first key only brings the controls back, so nothing unseen is pressed.
document.addEventListener('keydown', e => {
  if (!document.body.classList.contains('quiet') || ['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
  if (['Enter', ' '].includes(e.key)) { e.preventDefault(); e.stopPropagation(); }
  showControls();
}, true);
document.addEventListener('keydown', e => { if (!$('options').open && ['ArrowLeft', 'ArrowRight'].includes(e.key)) turn(e.key === 'ArrowRight' ? 1 : -1); });
// Browsers allow sound only after a touch or key, so any of them will do, on any screen.
for (const type of ['pointerup', 'click', 'keydown']) document.addEventListener(type, () => { sound.unlock(); stayAwake(); }, true);
document.addEventListener('visibilitychange', () => {
  document.body.classList.toggle('paused', document.hidden || $('options').open);
  if (document.hidden && screen === 'puzzle' && !$('options').open) {
    openOptions();
  }
  if (document.hidden) cancelFeedback();
  syncSound(); stayAwake();
});
window.addEventListener('pagehide', () => sound.suspend());
// A critter fidgets now and then, so a resting board still feels alive.
setInterval(() => {
  if (busy || drag || !['title', 'puzzle'].includes(screen)) return;
  const tokens = document.querySelectorAll(screen === 'title' ? '.buddy:not(.giggling, .romping) .token' : '#board .token'), critter = tokens[Math.floor(Math.random() * tokens.length)];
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
