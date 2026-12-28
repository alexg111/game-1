// Keeping a save: in the device's storage between sessions, and as a text code a player can copy to
// another device. Whatever is read back, from storage or from a pasted code, goes through the migration
// hook and the repair pass (game/saveformat.js), and nothing here ever throws.

import { SLOT } from '../shared/contracts.js';
import { hash32 } from '../shared/rng.js';
import { CLASS_IDS } from '../data/classes.js';
import { BASE_BY_ID } from '../data/items.js';
import { AFFIX_BY_ID } from '../data/affixes.js';
import { LEGENDARY_BY_ID } from '../data/legendaries.js';
import { itemName } from './items.js';
import { MIGRATIONS, migrateSave, newSave, sanitizeSave } from './saveformat.js';

/** Storage key of the save. */
export const SAVE_KEY = 'bellbreakers.save';
/** Storage key a stored save is copied to when it cannot be read, so starting afresh never destroys it. */
export const BACKUP_KEY = 'bellbreakers.save.unreadable';

/**
 * An export code reads "BB" + the code format + "." + the packed save in base64url + "." + a checksum.
 * The code format is the packing below, not the save version: the save's own version travels inside, so an
 * old code is unpacked by its format and then migrated like any old save. Keep `unpack` for every format
 * ever released.
 */
const CODE_FORMAT = 1;
const CODE_PATTERN = /^BB(\d{1,3})\.([A-Za-z0-9_-]+)\.([0-9a-z]{1,7})$/;
const MAX_CODE_LENGTH = 2000000;

const SLOTS = Object.values(SLOT);
const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

/** Migrate and repair something read from outside. */
function readSave(data, options) {
  const migrated = migrateSave(data, options && options.migrations ? options.migrations : MIGRATIONS);
  if (!migrated.ok) return { ok: false, save: null, error: migrated.error };
  const save = sanitizeSave(migrated.data);
  return save ? { ok: true, save, error: null } : { ok: false, save: null, error: 'not-a-save' };
}

/**
 * Read the save from storage.
 * @param {{getItem:function(string):(string|null), setItem:function(string, string):void}} storage  e.g. localStorage
 * @param {{migrations?:Object}} [options]  migrations to use instead of MIGRATIONS (for tests)
 * @returns {{save:import('../shared/contracts.js').Save, status:'loaded'|'new'|'unreadable'|'no-storage', error:string|null}}
 *   `save` is always usable. 'new': nothing was stored. 'unreadable': something was stored that could not be
 *   used (error says why: 'not-json', 'not-a-save', 'newer-version', 'no-migration', 'migration-failed'); the
 *   stored text is left in place and copied to BACKUP_KEY, and a new save is returned. 'no-storage': storage
 *   itself failed.
 */
export function loadSave(storage, options) {
  let text;
  try {
    text = storage.getItem(SAVE_KEY);
  } catch {
    return { save: newSave(), status: 'no-storage', error: 'storage-failed' };
  }
  if (text === null || text === undefined || text === '') return { save: newSave(), status: 'new', error: null };
  let result;
  try {
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      data = undefined;
    }
    result = data === undefined ? { ok: false, save: null, error: 'not-json' } : readSave(data, options);
  } catch {
    result = { ok: false, save: null, error: 'not-a-save' };
  }
  if (result.ok) return { save: result.save, status: 'loaded', error: null };
  try {
    storage.setItem(BACKUP_KEY, String(text));
  } catch {
    // The copy is a courtesy; the stored save itself is still where it was.
  }
  return { save: newSave(), status: 'unreadable', error: result.error };
}

/**
 * Write the save to storage.
 * @param {{setItem:function(string, string):void}} storage
 * @param {import('../shared/contracts.js').Save} save
 * @returns {{ok:boolean, error:null|'not-a-save'|'storage-failed'}}
 */
export function storeSave(storage, save) {
  if (!isRecord(save)) return { ok: false, error: 'not-a-save' };
  try {
    storage.setItem(SAVE_KEY, JSON.stringify(save));
    return { ok: true, error: null };
  } catch {
    return { ok: false, error: 'storage-failed' };
  }
}

// ----------------------------------------------------------------------------------------------- packing
// A save packed for export: short keys, items and characters as lists, ids as numbers, names that can be
// rebuilt from the item left out. About 40% of the plain JSON.

/** 'i12' travels as 12; any other id as it is. */
const packUid = (uid) => (/^i[1-9]\d{0,14}$/.test(uid) ? Number(uid.slice(1)) : uid);
const unpackUid = (packed) => {
  if (Number.isInteger(packed) && packed > 0) return `i${packed}`;
  return typeof packed === 'string' ? packed : null;
};

/** [uid, base, rarity, ilvl, name, [bonus id, value, ...], legendary id]; a name is 0 or 1 when itemName can rebuild it, and 0 for a legendary's own. */
function packItem(item) {
  const affixes = item.affixes.map((entry) => AFFIX_BY_ID[entry.id]);
  const base = BASE_BY_ID[item.base];
  let name = item.name;
  if (item.legendary ? name === LEGENDARY_BY_ID[item.legendary].name : name === itemName(base, affixes, true)) name = 0;
  else if (name === itemName(base, affixes, false)) name = 1;
  const packed = [packUid(item.uid), item.base, item.rarity, item.ilvl];
  if (name !== 0 || item.affixes.length > 0) packed.push(name);
  if (item.affixes.length > 0) packed.push(item.affixes.flatMap((entry) => [entry.id, entry.value]));
  if (item.legendary) packed[6] = item.legendary;
  return packed;
}

function unpackItem(packed) {
  if (!Array.isArray(packed)) return null;
  const [uid, baseId, rarity, ilvl, name = 0, flat = [], legendary = null] = packed;
  const affixes = [];
  if (Array.isArray(flat)) {
    for (let i = 0; i + 1 < flat.length; i += 2) affixes.push({ id: flat[i], value: flat[i + 1] });
  }
  let fullName = name;
  if (legendary) fullName = name === 0 ? null : name; // the repair pass names it
  else if (name === 0 || name === 1) {
    const base = typeof baseId === 'string' ? BASE_BY_ID[baseId] : undefined;
    const known = affixes.map((entry) => (typeof entry.id === 'string' ? AFFIX_BY_ID[entry.id] : undefined));
    fullName = base && known.every(Boolean) ? itemName(base, known, name === 0) : null;
  }
  return { uid: unpackUid(uid), base: baseId, rarity, ilvl, affixes, legendary, name: fullName };
}

function pack(save) {
  const characters = {};
  for (const classId of CLASS_IDS) {
    const c = save.characters[classId];
    characters[classId] = [c.level, c.xp, c.talents, SLOTS.map((slot) => (c.equipped[slot] === null ? 0 : packUid(c.equipped[slot])))];
  }
  const missions = {};
  for (const [id, mission] of Object.entries(save.missions)) missions[id] = [mission.stars, mission.bestScore];
  const kept = save.stash.filter((item) => item.keep).map((item) => packUid(item.uid));
  return {
    v: save.v,
    g: save.gold,
    n: save.nextUid,
    a: save.activeClass,
    s: save.stash.map(packItem),
    c: characters,
    m: missions,
    k: [save.merchant.seed, save.merchant.items.map(packItem)],
    o: save.settings,
    ...(kept.length > 0 ? { h: kept } : null), // on hold: marked to be kept
  };
}

/** The reverse of `pack`, forgiving about shape: what comes out still goes through migration and repair. */
function unpack(packed) {
  if (!isRecord(packed)) return null;
  const characters = {};
  if (isRecord(packed.c)) {
    for (const classId of CLASS_IDS) {
      const entry = packed.c[classId];
      if (!Array.isArray(entry)) continue;
      const [level, xp, talents, worn] = entry;
      const equipped = {};
      SLOTS.forEach((slot, index) => { equipped[slot] = Array.isArray(worn) ? unpackUid(worn[index]) : null; });
      characters[classId] = { classId, level, xp, talents, equipped };
    }
  }
  const missions = {};
  if (isRecord(packed.m)) {
    for (const [id, entry] of Object.entries(packed.m)) {
      if (id !== '__proto__' && Array.isArray(entry)) missions[id] = { stars: entry[0], bestScore: entry[1] };
    }
  }
  const list = (value) => (Array.isArray(value) ? value.map(unpackItem).filter(Boolean) : null);
  const kept = new Set(Array.isArray(packed.h) ? packed.h.map(unpackUid) : []);
  return {
    v: packed.v,
    gold: packed.g,
    nextUid: packed.n,
    activeClass: packed.a,
    stash: (list(packed.s) || []).map((item) => (kept.has(item.uid) ? { ...item, keep: true } : item)),
    characters,
    missions,
    merchant: Array.isArray(packed.k) ? { seed: packed.k[0], items: list(packed.k[1]) } : null,
    settings: packed.o,
  };
}

// ------------------------------------------------------------------------------------------- text coding

const BASE64URL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const BASE64URL_VALUE = new Map([...BASE64URL].map((char, index) => [char, index]));

/** JSON with every character outside plain ASCII written as a \u escape, so one character is one byte. */
function asciiJson(value) {
  return JSON.stringify(value).replace(/[\u007f-\uffff]/g, (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`);
}

/** ASCII text as base64url without padding. Written out by hand: the headless core uses no platform APIs. */
function toBase64Url(text) {
  const out = [];
  for (let i = 0; i < text.length; i += 3) {
    const a = text.charCodeAt(i);
    const b = i + 1 < text.length ? text.charCodeAt(i + 1) : 0;
    const c = i + 2 < text.length ? text.charCodeAt(i + 2) : 0;
    out.push(BASE64URL[a >> 2], BASE64URL[((a & 3) << 4) | (b >> 4)]);
    if (i + 1 < text.length) out.push(BASE64URL[((b & 15) << 2) | (c >> 6)]);
    if (i + 2 < text.length) out.push(BASE64URL[c & 63]);
  }
  return out.join('');
}

/** The reverse; null when the text is not base64url. */
function fromBase64Url(code) {
  if (code.length % 4 === 1) return null;
  const out = [];
  for (let i = 0; i < code.length; i += 4) {
    const n = [0, 0, 0, 0];
    for (let k = 0; k < 4 && i + k < code.length; k++) {
      const value = BASE64URL_VALUE.get(code[i + k]);
      if (value === undefined) return null;
      n[k] = value;
    }
    out.push(String.fromCharCode((n[0] << 2) | (n[1] >> 4)));
    if (i + 2 < code.length) out.push(String.fromCharCode(((n[1] & 15) << 4) | (n[2] >> 2)));
    if (i + 3 < code.length) out.push(String.fromCharCode(((n[2] & 3) << 6) | n[3]));
  }
  return out.join('');
}

/**
 * The save as a compact text code: one line of letters, digits, '-', '_' and '.', with a checksum.
 * @param {import('../shared/contracts.js').Save} save
 * @returns {string}  '' if `save` is not a save
 */
export function exportSave(save) {
  let clean;
  try {
    clean = sanitizeSave(save);
  } catch {
    clean = null;
  }
  if (!clean) return '';
  const body = toBase64Url(asciiJson(pack(clean)));
  return `BB${CODE_FORMAT}.${body}.${hash32(body).toString(36)}`;
}

/**
 * Read a code made by exportSave. Spaces and line breaks anywhere in it are ignored.
 * @param {string} code
 * @param {{migrations?:Object}} [options]
 * @returns {{ok:boolean, save:import('../shared/contracts.js').Save|null, error:string|null}}
 *   error is one of: 'empty', 'not-a-code' (not the shape of a code), 'unknown-format' (a code format this
 *   build does not know), 'checksum' (mistyped or cut short), 'unreadable' (a code, but not of a save),
 *   'newer-version', 'no-migration', 'migration-failed'
 */
export function importSave(code, options) {
  const refuse = (error) => ({ ok: false, save: null, error });
  try {
    if (typeof code !== 'string' || code.length > MAX_CODE_LENGTH) return refuse('not-a-code');
    const text = code.replace(/\s+/g, '');
    if (text === '') return refuse('empty');
    const parts = CODE_PATTERN.exec(text);
    if (!parts) return refuse('not-a-code');
    if (Number(parts[1]) !== CODE_FORMAT) return refuse('unknown-format');
    if (hash32(parts[2]).toString(36) !== parts[3]) return refuse('checksum');
    const json = fromBase64Url(parts[2]);
    const raw = json === null ? null : unpack(JSON.parse(json));
    if (!raw) return refuse('unreadable');
    const result = readSave(raw, options);
    if (!result.ok) return refuse(result.error === 'not-a-save' ? 'unreadable' : result.error);
    return { ok: true, save: result.save, error: null };
  } catch {
    return refuse('unreadable');
  }
}
