// The camp merchant: six items for gold. The stock is a pure function of save.merchant.seed and the active
// character, so the same save always shows the same shelf; it is rolled again after every mission.

import { createRng, hash32 } from '../shared/rng.js';
import { ITEM_SLOTS } from '../data/items.js';
import { generateItem, rollRarity, sellValue } from './items.js';
import { clampLevel } from './modifiers.js';
import { PRICE_MULT } from './pacing.js';
import { makeRoom, stashUid } from './stash.js';

/** Items on the merchant's shelf after a restock: one of each kind of item but one. Six. */
export const MERCHANT_SIZE = ITEM_SLOTS.length - 1;
/** Nothing common on the shelf: every item is at least fine. */
export const MERCHANT_RARITY_FLOOR = 1;
/** Stock is of the hero's level or up to this many levels above it. */
export const MERCHANT_LEVELS_ABOVE = 1;

/**
 * What the merchant asks for an item: PRICE_MULT (10) times what the camp pays for it.
 * @param {import('../shared/contracts.js').Item} item
 */
export function priceOf(item) {
  return sellValue(item) * PRICE_MULT;
}

/**
 * The six items a seed puts on the shelf: one each from six of the seven kinds of item, fine or better,
 * rolled for the given class (three in four primaries are theirs) at or just above the given level.
 * @param {Object} options
 * @param {number} options.seed
 * @param {number} options.level     the active character's level
 * @param {string} options.classId   the active character's class
 * @returns {import('../shared/contracts.js').Item[]}  with ids 'm1' to 'm6'
 */
export function rollStock({ seed, level, classId }) {
  const rng = createRng(hash32('merchant', seed));
  const heroLevel = clampLevel(level);
  const left = rng.int(0, ITEM_SLOTS.length - 1); // the one kind of item not stocked this time
  const stock = [];
  for (const slot of ITEM_SLOTS.filter((_, index) => index !== left)) {
    stock.push(generateItem({
      ilvl: heroLevel + rng.int(0, MERCHANT_LEVELS_ABOVE),
      classId,
      rng,
      slot,
      rarity: rollRarity(rng, MERCHANT_RARITY_FLOOR),
      uid: `m${stock.length + 1}`,
    }));
  }
  return stock;
}

/**
 * A new shelf: the seed moves on and the stock is rolled for the active character as they are now.
 * @param {import('../shared/contracts.js').Save} save
 * @returns {import('../shared/contracts.js').Save} a new save; only `merchant` differs
 */
export function restock(save) {
  const seed = hash32('restock', save.merchant ? save.merchant.seed : 0);
  const hero = save.characters[save.activeClass];
  return { ...save, merchant: { items: rollStock({ seed, level: hero.level, classId: hero.classId }), seed } };
}

/**
 * Buy an item off the shelf. It joins the stash under a new id, and a full stash sells its weakest for it (`autoSold`).
 * @param {import('../shared/contracts.js').Save} save
 * @param {string} uid  the merchant item's id ('m1' to 'm6')
 * @returns {{ok:boolean, save:import('../shared/contracts.js').Save, error:null|'no-item'|'no-gold'|'stash-full', item?:Object, price?:number, autoSold?:{item:Object, gold:number}[]}}
 *   on refusal `save` is the save passed in
 */
export function buy(save, uid) {
  const wanted = save.merchant.items.find((item) => item.uid === uid);
  if (!wanted) return { ok: false, save, error: 'no-item' };
  const price = priceOf(wanted);
  if (save.gold < price) return { ok: false, save, error: 'no-gold' };
  const item = { ...wanted, uid: stashUid(save.nextUid) };
  const room = makeRoom(save, {
    ...save,
    gold: save.gold - price,
    stash: [...save.stash, item],
    merchant: { ...save.merchant, items: save.merchant.items.filter((entry) => entry.uid !== uid) },
    nextUid: save.nextUid + 1,
  }, item.uid);
  if (!room) return { ok: false, save, error: 'stash-full' };
  return { ok: true, save: room.save, error: null, item, price, autoSold: room.autoSold };
}
