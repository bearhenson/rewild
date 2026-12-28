import { validSave, outcome } from './engine.js';
import { LEVELS } from './levels.js';

export const DEFAULT_PREFS = { motion: 'system', contrast: false, gentle: false, muted: false, music: true, ambience: true, effects: true, musicVolume: 0.35, ambienceVolume: 0.5, effectsVolume: 0.3 };
export const unlocked = (id, completed) => Number.isInteger(id) && id >= 0 && id < LEVELS.length && id <= completed;
export const recordWin = (completed, game) => game.levelId === completed && outcome(game) === 'won' ? completed + 1 : completed;

export function decodeSave(raw) {
  const saved = JSON.parse(raw);
  if (!saved || (saved.game !== null && !validSave(saved.game)) || !saved.prefs || !['system', 'reduce', 'full'].includes(saved.prefs.motion) || typeof saved.prefs.contrast !== 'boolean') throw new Error('invalid save');
  for (const k of ['muted', 'gentle', 'music', 'ambience', 'effects']) if (saved.prefs[k] !== undefined && typeof saved.prefs[k] !== 'boolean') throw new Error('invalid preference');
  for (const k of ['musicVolume', 'ambienceVolume', 'effectsVolume']) if (saved.prefs[k] !== undefined && (typeof saved.prefs[k] !== 'number' || !Number.isFinite(saved.prefs[k]) || saved.prefs[k] < 0 || saved.prefs[k] > 1)) throw new Error('invalid volume');
  const completed = saved.completed ?? 0;
  if (!Number.isInteger(completed) || completed < 0 || completed > LEVELS.length) throw new Error('invalid progress');
  const runs = saved.runs ?? {};
  if (!runs || Array.isArray(runs) || typeof runs !== 'object' || Object.keys(runs).length > 96) throw new Error('invalid puzzles');
  for (const [id, game] of Object.entries(runs)) if (!unlocked(Number(id), completed) || !validSave(game) || String(game.levelId) !== id) throw new Error('invalid puzzle');
  if (saved.game?.levelId !== undefined && !unlocked(saved.game.levelId, completed)) throw new Error('locked puzzle');
  if (saved.legacyGame !== undefined && saved.legacyGame !== null && (!validSave(saved.legacyGame) || saved.legacyGame.levelId !== undefined)) throw new Error('invalid prototype');
  if (saved.game?.levelId !== undefined) runs[saved.game.levelId] = saved.game;
  const prefs = { ...DEFAULT_PREFS, ...saved.prefs };
  if (saved.prefs.music === undefined && saved.prefs.ambience === false && saved.prefs.effects === false) prefs.music = false;
  return { game: saved.game, prefs, completed, runs, legacyGame: saved.legacyGame ?? (saved.game?.levelId === undefined ? saved.game : null) };
}
