// The save and everything the camp does to it. Every action is a pure function: it takes a save and returns
// a result with a new one, and never changes the save passed in.
//
//   { ok: true,  save: <new save>, error: null, ...details }
//   { ok: false, save: <the save passed in>, error: '<reason>' }
//
// The format (newSave, version, migration, repair) is in game/saveformat.js and storage and export codes are
// in game/persist.js; both are re-exported here, so the rest of the game imports saves from this one module.

import { SLOT } from '../shared/contracts.js';
import { clamp } from '../shared/math.js';
import { BASE_BY_ID } from '../data/items.js';
import { sellValue } from './items.js';
import { addXp, rankUp, rankUpBlocker, respec, respecCost, talentPoints } from './progression.js';
import { restock } from './merchant.js';
import { EQUIP_LEVELS_ABOVE, sanitizeItem, validMissionId } from './saveformat.js';
import { STASH_CAP, equippedUids, findItem, looseItems, makeRoom, stashUid, weakest } from './stash.js';
import { recordId } from './tiers.js';

export { EQUIP_LEVELS_ABOVE, MIGRATIONS, SAVE_VERSION, migrateSave, newSave, sanitizeSave } from './saveformat.js';
export { BACKUP_KEY, SAVE_KEY, exportSave, importSave, loadSave, storeSave } from './persist.js';
export { buy } from './merchant.js';
export { STASH_CAP } from './stash.js';

const SLOTS = Object.values(SLOT);
const refuse = (save, error) => ({ ok: false, save, error });
const characterOf = (save, classId) => (typeof classId === 'string' && Object.hasOwn(save.characters, classId) ? save.characters[classId] : undefined);
const withCharacter = (save, character) => ({ ...save, characters: { ...save.characters, [character.classId]: character } });
const wholeAmount = (value) => (Number.isFinite(value) && value > 0 ? Math.round(value) : 0);
const asList = (value) => (Array.isArray(value) ? value : []);

/** The character being played. */
export function activeCharacter(save) {
  return save.characters[save.activeClass];
}

/** Which slot an item of `kind` goes in. Trinkets: the slot asked for, else where it already is, else the first free, else the first. */
function targetSlot(character, kind, uid, wanted) {
  if (kind !== 'trinket') return wanted === undefined || wanted === kind ? kind : null;
  if (wanted === SLOT.TRINKET1 || wanted === SLOT.TRINKET2) return wanted;
  if (wanted !== undefined && wanted !== 'trinket') return null;
  const worn = character.equipped;
  if (worn[SLOT.TRINKET1] === uid) return SLOT.TRINKET1;
  if (worn[SLOT.TRINKET2] === uid) return SLOT.TRINKET2;
  if (!worn[SLOT.TRINKET1]) return SLOT.TRINKET1;
  if (!worn[SLOT.TRINKET2]) return SLOT.TRINKET2;
  return SLOT.TRINKET1;
}

/**
 * Put a stash item on a character. Whatever was in the slot goes back to the stash. An item another
 * character wears moves over; a worn trinket sent to the other trinket slot swaps with the one there.
 * If what comes off does not fit, the weakest loose item is sold (`autoSold`).
 * @param {import('../shared/contracts.js').Save} save
 * @param {string} uid
 * @param {Object} [options]
 * @param {string} [options.classId]  defaults to the active class
 * @param {string} [options.slot]     'trinket1' or 'trinket2' to choose a trinket slot
 * @returns {{ok:boolean, save:Object, error:null|'no-item'|'no-class'|'wrong-class'|'level-too-low'|'wrong-slot'|'stash-full', slot?:string, autoSold?:{item:Object, gold:number}[]}}
 */
export function equip(save, uid, { classId = save.activeClass, slot } = {}) {
  const item = findItem(save, uid);
  const base = item ? BASE_BY_ID[item.base] : undefined;
  if (!base) return refuse(save, 'no-item');
  const character = characterOf(save, classId);
  if (!character) return refuse(save, 'no-class');
  if (base.classId && base.classId !== classId) return refuse(save, 'wrong-class');
  if (item.ilvl > character.level + EQUIP_LEVELS_ABOVE) return refuse(save, 'level-too-low');
  const target = targetSlot(character, base.slot, uid, slot);
  if (!target) return refuse(save, 'wrong-slot');
  if (character.equipped[target] === uid) return { ok: true, save, error: null, slot: target, autoSold: [] };

  const from = SLOTS.find((worn) => character.equipped[worn] === uid);
  const characters = {};
  for (const [id, other] of Object.entries(save.characters)) {
    const equipped = { ...other.equipped };
    for (const worn of Object.keys(equipped)) if (equipped[worn] === uid) equipped[worn] = null;
    characters[id] = { ...other, equipped };
  }
  const mine = characters[classId].equipped;
  const displaced = mine[target];
  mine[target] = uid;
  if (from && displaced) mine[from] = displaced;
  const room = makeRoom(save, { ...save, characters }, displaced);
  if (!room) return refuse(save, 'stash-full');
  return { ok: true, save: room.save, error: null, slot: target, autoSold: room.autoSold };
}

/**
 * Take off whatever is in a slot. The primary cannot be taken off, only replaced. A full stash sells its weakest for it (`autoSold`).
 * @param {import('../shared/contracts.js').Save} save
 * @param {string} slot  a SLOT value
 * @param {{classId?:string}} [options]
 * @returns {{ok:boolean, save:Object, error:null|'no-class'|'no-slot'|'primary-required'|'empty-slot'|'stash-full', autoSold?:{item:Object, gold:number}[]}}
 */
export function unequip(save, slot, { classId = save.activeClass } = {}) {
  const character = characterOf(save, classId);
  if (!character) return refuse(save, 'no-class');
  if (!SLOTS.includes(slot)) return refuse(save, 'no-slot');
  if (slot === SLOT.PRIMARY) return refuse(save, 'primary-required');
  const uid = character.equipped[slot];
  if (!uid) return refuse(save, 'empty-slot');
  const room = makeRoom(save, withCharacter(save, { ...character, equipped: { ...character.equipped, [slot]: null } }), uid);
  if (!room) return refuse(save, 'stash-full');
  return { ok: true, save: room.save, error: null, autoSold: room.autoSold };
}

/**
 * Sell a loose stash item for its sellValue.
 * @returns {{ok:boolean, save:Object, error:null|'no-item'|'equipped'|'kept', gold?:number}}
 */
export function sell(save, uid) {
  const item = findItem(save, uid);
  if (!item) return refuse(save, 'no-item');
  if (equippedUids(save).has(uid)) return refuse(save, 'equipped');
  if (item.keep) return refuse(save, 'kept');
  const gold = sellValue(item);
  return { ok: true, save: { ...save, gold: save.gold + gold, stash: save.stash.filter((entry) => entry.uid !== uid) }, error: null, gold };
}

/**
 * Mark an item to be kept, which is never sold, or take the mark off.
 * @param {import('../shared/contracts.js').Save} save
 * @param {string} uid
 * @param {boolean} keep
 * @returns {{ok:boolean, save:Object, error:null|'no-item'}}
 */
export function setKeep(save, uid, keep) {
  if (!findItem(save, uid)) return refuse(save, 'no-item');
  const marked = ({ keep: _, ...item }) => (keep ? { ...item, keep: true } : item);
  return { ok: true, save: { ...save, stash: save.stash.map((item) => (item.uid === uid ? marked(item) : item)) }, error: null };
}

/**
 * Spend one talent point.
 * @param {import('../shared/contracts.js').Save} save
 * @param {string} talentId
 * @param {{classId?:string}} [options]
 * @returns {{ok:boolean, save:Object, error:null|'no-class'|'unknown-talent'|'wrong-class'|'max-rank'|'needs-previous'|'no-points'}}
 */
export function rankUpTalent(save, talentId, { classId = save.activeClass } = {}) {
  const character = characterOf(save, classId);
  if (!character) return refuse(save, 'no-class');
  const blocker = rankUpBlocker(character, talentId);
  if (blocker) return refuse(save, blocker);
  return { ok: true, save: withCharacter(save, rankUp(character, talentId)), error: null };
}

/**
 * Reset a character's talents for gold (progression.js respecCost).
 * @returns {{ok:boolean, save:Object, error:null|'no-class'|'nothing-to-reset'|'no-gold', cost?:number}}
 */
export function respecTalents(save, { classId = save.activeClass } = {}) {
  const character = characterOf(save, classId);
  if (!character) return refuse(save, 'no-class');
  if (talentPoints(character).spent === 0) return refuse(save, 'nothing-to-reset');
  const cost = respecCost(character);
  if (save.gold < cost) return refuse(save, 'no-gold');
  return { ok: true, save: { ...withCharacter(save, respec(character)), gold: save.gold - cost }, error: null, cost };
}

/**
 * Play another character.
 * @returns {{ok:boolean, save:Object, error:null|'no-class'}}
 */
export function switchClass(save, classId) {
  if (!characterOf(save, classId)) return refuse(save, 'no-class');
  return { ok: true, save: { ...save, activeClass: classId }, error: null };
}

/**
 * How loud the game is on this save.
 * @returns {{volume:number, music:number, muted:boolean}}  volume, of everything, and music, of that alone, are 0..1 and are kept while muted
 */
export function soundOf(save) {
  const { volume, music, muted } = save.settings.sound || {};
  const loud = (x) => (Number.isFinite(x) ? clamp(x, 0, 1) : 0.7);
  return { volume: loud(volume), music: loud(music), muted: muted === true };
}

/** Change any of them. @param {{volume?:number, music?:number, muted?:boolean}} change */
export function setSound(save, change) {
  return { ok: true, save: { ...save, settings: { ...save.settings, sound: { ...soundOf(save), ...change } } }, error: null };
}

/**
 * Bank a finished mission, won or lost: gold and XP for the active character, the items picked up, and,
 * for a completed mission only, the chest and the stars. The merchant restocks either way. Items get ids of
 * the save's own. The stash holds 80 loose items: when more arrive than fit, the weakest of what was there and
 * what has arrived are sold for their usual value (stash.js weakest), and never anything marked to be kept.
 * @param {import('../shared/contracts.js').Save} save
 * @param {import('../shared/contracts.js').MissionResult} result
 * @param {import('../shared/contracts.js').Item[]} [chestItems]  from drops.js rollMissionChest
 * @returns {{ok:boolean, save:Object, error:null|'no-result',
 *   gained?:{gold:number, xp:number}, levelUps?:{classId:string, from:number, to:number}[],
 *   added?:Object[], autoSold?:{item:Object, gold:number}[], newStars?:number}}
 *   what had just arrived is in `autoSold` under the id it came with
 */
export function applyMissionResult(save, result, chestItems = []) {
  if (!result || typeof result !== 'object') return refuse(save, 'no-result');
  const complete = result.state === 'complete';
  const hero = activeCharacter(save);
  const gold = wholeAmount(result.gold);
  const xp = wholeAmount(result.xp);
  const leveled = addXp(hero, xp);
  const levelUps = leveled.level > hero.level ? [{ classId: hero.classId, from: hero.level, to: leveled.level }] : [];

  const incoming = [...asList(result.items), ...(complete ? asList(chestItems) : [])].map(sanitizeItem).filter(Boolean);
  const loose = looseItems(save);
  const autoSold = weakest([...incoming, ...loose], incoming.length - Math.max(0, STASH_CAP - loose.length));
  const gone = new Set(autoSold.map((entry) => entry.item));
  const proceeds = autoSold.reduce((sum, entry) => sum + entry.gold, 0);
  const added = [];
  let nextUid = save.nextUid;
  for (const item of incoming) {
    if (gone.has(item)) continue;
    added.push({ ...item, uid: stashUid(nextUid) });
    nextUid += 1;
  }

  let missions = save.missions;
  let newStars = 0;
  if (complete && validMissionId(result.missionId)) {
    const id = recordId(result.missionId, result.tier);
    const before = Object.hasOwn(save.missions, id) ? save.missions[id] : null;
    const stars = Math.min(3, Math.max(0, Math.floor(Number(result.stars)) || 0));
    const score = Number.isFinite(result.score) ? Math.round(result.score) : 0;
    const record = { stars: before ? Math.max(before.stars, stars) : stars, bestScore: before ? Math.max(before.bestScore, score) : score };
    newStars = record.stars - (before ? before.stars : 0);
    missions = { ...save.missions, [id]: record };
  }

  const next = restock({
    ...save,
    gold: Math.min(Number.MAX_SAFE_INTEGER, save.gold + gold + proceeds),
    stash: added.length > 0 ? [...save.stash.filter((item) => !gone.has(item)), ...added] : save.stash,
    characters: { ...save.characters, [hero.classId]: leveled },
    missions,
    nextUid,
  });
  return { ok: true, save: next, error: null, gained: { gold, xp }, levelUps, added, autoSold, newStars };
}
