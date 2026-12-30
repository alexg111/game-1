// The shared stash: every item a player owns sits in save.stash, worn or not. Only loose items count
// against the cap, so putting something on always makes room. A full stash sells its weakest to take in something else.

import { RARITY, SLOT } from '../shared/contracts.js';
import { itemPower, sellValue } from './items.js';

/** Loose (unequipped) items the stash holds. */
export const STASH_CAP = 80;

/**
 * Ids of every item worn by any of the four characters.
 * @param {import('../shared/contracts.js').Save} save
 * @returns {Set<string>}
 */
export function equippedUids(save) {
  const worn = new Set();
  for (const character of Object.values(save.characters || {})) {
    for (const uid of Object.values((character && character.equipped) || {})) {
      if (uid !== null && uid !== undefined) worn.add(uid);
    }
  }
  return worn;
}

/** Every item in the stash nobody is wearing. */
export function looseItems(save) {
  const worn = equippedUids(save);
  return save.stash.filter((item) => !worn.has(item.uid));
}

/** How many of them there are. */
export const unequippedCount = (save) => looseItems(save).length;

/** The `count` weakest of `items`, by rarity, then power, with what they sell for. What is marked to be kept is never among them; of two alike, the first is. */
export function weakest(items, count) {
  return items.filter((item) => !item.keep)
    .sort((a, b) => a.rarity - b.rarity || itemPower(a) - itemPower(b))
    .slice(0, Math.max(0, count))
    .map((item) => ({ item, gold: sellValue(item) }));
}

/**
 * Sell the weakest loose items of `after`, a save that something has just been put into, until it holds no more than fits,
 * or than `before` did if that was over the cap already.
 * @param {string} uid  what was put in: that stays
 * @returns {{save:Object, autoSold:{item:Object, gold:number}[]}|null}  null when everything else is marked to be kept
 */
export function makeRoom(before, after, uid) {
  const over = unequippedCount(after) - Math.max(STASH_CAP, unequippedCount(before));
  if (over <= 0) return { save: after, autoSold: [] };
  const autoSold = weakest(looseItems(after).filter((item) => item.uid !== uid), over);
  if (autoSold.length < over) return null;
  const gone = new Set(autoSold.map((entry) => entry.item));
  return {
    save: { ...after, gold: autoSold.reduce((sum, entry) => sum + entry.gold, after.gold), stash: after.stash.filter((item) => !gone.has(item)) },
    autoSold,
  };
}

/**
 * Loose items that are weaker (itemPower) than what is worn in their place: by the hero being played, or, for a weapon of
 * another class, by the hero of that class or than another loose one of that class. A trinket has to be weaker than both.
 * Nothing is weaker than an empty slot, and a legendary or something marked to be kept is never among them.
 */
export function outclassed(save) {
  const loose = looseItems(save);
  return loose.filter((item) => {
    if (item.keep || RARITY[item.rarity] === 'legendary') return false;
    if (item.classId && item.classId !== save.activeClass && loose.some((other) => other.classId === item.classId && itemPower(item) < itemPower(other))) return true;
    const { equipped } = save.characters[item.classId || save.activeClass];
    const slots = item.slot === 'trinket' ? [SLOT.TRINKET1, SLOT.TRINKET2] : [item.slot];
    return slots.every((slot) => equipped[slot] && itemPower(item) < itemPower(findItem(save, equipped[slot])));
  });
}

/** The stash item with this id, or undefined. */
export function findItem(save, uid) {
  return save.stash.find((item) => item.uid === uid);
}

/** The id the next item taken into a save gets. Ids are 'i1', 'i2', ...; the merchant's are 'm1' to 'm6'. */
export const stashUid = (n) => `i${n}`;
