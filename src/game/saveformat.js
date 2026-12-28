// The shape of a save: a new one, the version and its migration hook, and the repair pass every save read
// from outside goes through. Nothing here touches storage (game/persist.js) or changes a save (game/save.js).

import { RARITY, SLOT } from '../shared/contracts.js';
import { hash32 } from '../shared/rng.js';
import { MAX_LEVEL } from '../shared/scaling.js';
import { CLASSES, CLASS_IDS } from '../data/classes.js';
import { BASE_BY_ID } from '../data/items.js';
import { AFFIX_BY_ID } from '../data/affixes.js';
import { TALENT_BY_ID } from '../data/talents.js';
import { AFFIX_COUNT, itemName, legendaryOf } from './items.js';
import { affixRange, clampLevel } from './modifiers.js';
import { STARTING_GOLD } from './pacing.js';
import { LEVEL_CAP, newCharacter, talentPoints, xpToNext } from './progression.js';
import { MERCHANT_SIZE, rollStock } from './merchant.js';
import { stashUid } from './stash.js';
import { starterGear } from './stats.js';

/**
 * Save format version. To change the format: raise this by one and add MIGRATIONS[old version], a function
 * that takes a save of the old version and returns one of the next. Old saves and old export codes then keep
 * loading, one step at a time.
 */
export const SAVE_VERSION = 1;
/** version -> function(save of that version) -> save of the next version. Version 1 is the first format. */
export const MIGRATIONS = Object.freeze({});

/** A character can wear items up to this many levels above their own. */
export const EQUIP_LEVELS_ABOVE = 2;

const DEFAULT_SEED = 0x5eed;
const SLOTS = Object.values(SLOT);
const MERCHANT_UID = /^m\d{1,3}$/;
const STASH_UID = /^i(\d{1,15})$/;
const kindOf = (slot) => (slot === SLOT.TRINKET1 || slot === SLOT.TRINKET2 ? 'trinket' : slot);
const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

/** A whole number within [min, max]; anything unreadable is `min`. */
function wholeWithin(value, min, max) {
  const n = Math.floor(Number(value));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : min;
}

/** A mission id that is safe to use as a key of save.missions. */
export function validMissionId(id) {
  return typeof id === 'string' && id.length > 0 && id.length <= 64 && id !== '__proto__';
}

/** Put a class's starter gear in the stash and on a character who wears nothing. Returns the next free id. */
function giveStarterGear(character, stash, nextUid) {
  for (const starter of starterGear(character.classId)) {
    const uid = stashUid(nextUid);
    nextUid += 1;
    stash.push({
      uid, base: starter.id, slot: starter.slot, classId: starter.classId,
      rarity: 0, ilvl: 1, affixes: [], legendary: null, name: starter.name,
    });
    character.equipped[starter.slot] = uid;
  }
  return nextUid;
}

/**
 * A brand-new save: all four characters at level 1 with their class's starter gear equipped (a common starter
 * primary and a heavy), some gold, and a first shelf at the merchant.
 * @param {Object} [options]
 * @param {number} [options.seed]  varies the merchant's stock; the same seed always gives the same save
 * @returns {import('../shared/contracts.js').Save}
 */
export function newSave({ seed = DEFAULT_SEED } = {}) {
  const stash = [];
  const characters = {};
  let nextUid = 1;
  for (const classId of CLASS_IDS) {
    characters[classId] = newCharacter(classId);
    nextUid = giveStarterGear(characters[classId], stash, nextUid);
  }
  const activeClass = CLASS_IDS[0];
  const merchantSeed = hash32('camp', seed);
  return {
    v: SAVE_VERSION,
    gold: STARTING_GOLD,
    stash,
    characters,
    activeClass,
    missions: {},
    merchant: { items: rollStock({ seed: merchantSeed, level: 1, classId: activeClass }), seed: merchantSeed },
    nextUid,
    settings: {},
  };
}

/**
 * Bring a save of an older version up to date, one version at a time.
 * @param {Object} data          a save as stored, with its version in `v`
 * @param {Object<number, function(Object):Object>} [migrations]
 * @param {number} [target]
 * @returns {{ok:boolean, data:Object|null, error:null|'not-a-save'|'newer-version'|'no-migration'|'migration-failed'}}
 */
export function migrateSave(data, migrations = MIGRATIONS, target = SAVE_VERSION) {
  const refuse = (error) => ({ ok: false, data: null, error });
  if (!isRecord(data) || !Number.isInteger(data.v) || data.v < 0) return refuse('not-a-save');
  if (data.v > target) return refuse('newer-version');
  let current = data;
  for (let version = data.v; version < target; version++) {
    const step = migrations && Object.hasOwn(migrations, version) ? migrations[version] : undefined;
    if (typeof step !== 'function') return refuse('no-migration');
    let next;
    try {
      next = step(current);
    } catch {
      return refuse('migration-failed');
    }
    if (!isRecord(next)) return refuse('migration-failed');
    current = { ...next, v: version + 1 };
  }
  return { ok: true, data: current, error: null };
}

/**
 * An item with every field in order, or null if it is not an item this build knows. Slot and class come from
 * the base; unknown, repeated, misplaced or unreadable bonuses are dropped; a bonus is never worth more than
 * its best roll at level 30. A legendary whose power this build does not know is an epic. `uid` is null when the item has
 * no usable id of its own.
 * @param {*} raw
 * @returns {import('../shared/contracts.js').Item|null}
 */
export function sanitizeItem(raw) {
  if (!isRecord(raw) || typeof raw.base !== 'string') return null;
  const base = BASE_BY_ID[raw.base];
  if (!base) return null;
  const legendary = legendaryOf(raw);
  const rarity = wholeWithin(raw.rarity, 0, RARITY.length - (legendary ? 1 : 2));
  const affixes = [];
  const known = [];
  if (Array.isArray(raw.affixes)) {
    for (const entry of raw.affixes) {
      if (affixes.length >= AFFIX_COUNT[rarity]) break;
      const affix = isRecord(entry) && typeof entry.id === 'string' ? AFFIX_BY_ID[entry.id] : undefined;
      if (!affix || !affix.slots.includes(base.slot) || !Number.isFinite(entry.value) || entry.value < 0) continue;
      if (known.includes(affix) || (affix.group === 'element' && known.some((other) => other.group === 'element'))) continue;
      known.push(affix);
      affixes.push({ id: affix.id, value: Math.min(entry.value, affixRange(affix, MAX_LEVEL).max) });
    }
  }
  return {
    uid: typeof raw.uid === 'string' && raw.uid.length > 0 && raw.uid.length <= 40 ? raw.uid : null,
    base: base.id,
    slot: base.slot,
    classId: base.classId,
    rarity,
    ilvl: clampLevel(raw.ilvl),
    affixes,
    legendary: legendary && legendary.id,
    name: typeof raw.name === 'string' && raw.name.length > 0 && raw.name.length <= 80 ? raw.name : legendary ? legendary.name : itemName(base, known),
    ...(raw.keep === true ? { keep: true } : null),
  };
}

/** A character with every field in order. Talents that break the rules are refunded; bad equipment comes off. */
function sanitizeCharacter(raw, classId, items, taken) {
  const character = newCharacter(classId);
  if (!isRecord(raw)) return character;
  character.level = clampLevel(raw.level);
  const xp = Math.round(Number(raw.xp));
  character.xp = character.level >= LEVEL_CAP || !Number.isFinite(xp) || xp < 0 ? 0 : Math.min(xp, xpToNext(character.level) - 1);

  if (isRecord(raw.talents)) {
    for (const [id, value] of Object.entries(raw.talents)) {
      const entry = TALENT_BY_ID[id];
      if (!entry || entry.classId !== classId) continue;
      const rank = Math.min(entry.talent.maxRank, Math.floor(Number(value)));
      if (rank >= 1) character.talents[id] = rank;
    }
    const legal = talentPoints(character).free >= 0
      && Object.keys(character.talents).every((id) => !TALENT_BY_ID[id].requires || character.talents[TALENT_BY_ID[id].requires] >= 1);
    if (!legal) character.talents = {};
  }

  if (isRecord(raw.equipped)) {
    for (const slot of SLOTS) {
      const uid = raw.equipped[slot];
      const item = typeof uid === 'string' ? items.get(uid) : undefined;
      if (!item || taken.has(uid) || item.slot !== kindOf(slot)) continue;
      if ((item.classId && item.classId !== classId) || item.ilvl > character.level + EQUIP_LEVELS_ABOVE) continue;
      character.equipped[slot] = uid;
      taken.add(uid);
    }
  }
  return character;
}

/**
 * Rebuild a save of the current version from anything shaped like one, keeping all that is sound and
 * repairing or dropping the rest. A good save comes back equal to itself (as a copy). Never throws.
 * @param {*} data
 * @returns {import('../shared/contracts.js').Save|null}  null only when `data` is not an object at all
 */
export function sanitizeSave(data) {
  if (!isRecord(data)) return null;

  // Items first: characters refer to them. An item without a usable id of its own gets a new one.
  const stash = [];
  const items = new Map();
  const unnamed = [];
  let highest = 0;
  for (const raw of Array.isArray(data.stash) ? data.stash : []) {
    const item = sanitizeItem(raw);
    if (!item) continue;
    stash.push(item);
    if (item.uid === null || items.has(item.uid) || MERCHANT_UID.test(item.uid)) {
      unnamed.push(item);
    } else {
      items.set(item.uid, item);
      const numbered = STASH_UID.exec(item.uid);
      if (numbered) highest = Math.max(highest, Number(numbered[1]));
    }
  }
  let nextUid = Number.isSafeInteger(data.nextUid) && data.nextUid > highest ? data.nextUid : highest + 1;
  for (const item of unnamed) {
    while (items.has(stashUid(nextUid))) nextUid += 1;
    item.uid = stashUid(nextUid);
    nextUid += 1;
    items.set(item.uid, item);
  }

  const characters = {};
  const taken = new Set();
  const rawCharacters = isRecord(data.characters) ? data.characters : {};
  for (const classId of CLASS_IDS) characters[classId] = sanitizeCharacter(rawCharacters[classId], classId, items, taken);
  // Nothing in the game takes a primary off, so whoever wears nothing at all is from a save older than their class.
  for (const character of Object.values(characters)) if (SLOTS.every((slot) => !character.equipped[slot])) nextUid = giveStarterGear(character, stash, nextUid);

  const wanted = typeof data.activeClass === 'string' ? CLASSES[data.activeClass] : undefined;
  const activeClass = wanted ? wanted.id : CLASS_IDS[0];

  const missions = {};
  if (isRecord(data.missions)) {
    for (const [id, raw] of Object.entries(data.missions)) {
      if (!validMissionId(id) || !isRecord(raw)) continue;
      missions[id] = { stars: wholeWithin(raw.stars, 0, 3), bestScore: Number.isFinite(raw.bestScore) ? Math.round(raw.bestScore) : 0 };
    }
  }

  const rawMerchant = isRecord(data.merchant) ? data.merchant : null;
  const seed = rawMerchant && Number.isInteger(rawMerchant.seed) && rawMerchant.seed >= 0 && rawMerchant.seed <= 0xffffffff
    ? rawMerchant.seed : hash32('camp', nextUid);
  let shelf;
  if (rawMerchant && Array.isArray(rawMerchant.items)) {
    shelf = [];
    const used = new Set();
    for (const raw of rawMerchant.items) {
      const item = shelf.length < MERCHANT_SIZE ? sanitizeItem(raw) : null;
      if (!item) continue;
      if (item.uid !== null && MERCHANT_UID.test(item.uid) && !used.has(item.uid)) used.add(item.uid);
      else item.uid = null;
      shelf.push(item);
    }
    let n = 1;
    for (const item of shelf) {
      if (item.uid !== null) continue;
      while (used.has(`m${n}`)) n += 1;
      item.uid = `m${n}`;
      used.add(item.uid);
    }
  } else {
    shelf = rollStock({ seed, level: characters[activeClass].level, classId: activeClass });
  }

  let settings = {};
  if (isRecord(data.settings)) {
    try {
      const copy = JSON.parse(JSON.stringify(data.settings));
      if (isRecord(copy)) settings = copy;
    } catch {
      settings = {};
    }
  }

  return {
    v: SAVE_VERSION,
    gold: Number.isFinite(data.gold) && data.gold > 0 ? Math.min(Math.floor(data.gold), Number.MAX_SAFE_INTEGER) : 0,
    stash,
    characters,
    activeClass,
    missions,
    merchant: { items: shelf, seed },
    nextUid,
    settings,
  };
}
