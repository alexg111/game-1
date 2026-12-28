// The camp merchant: six items for gold, the same six for the same seed, restocked after every mission.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BASE_BY_ID } from '../src/data/items.js';
import { AFFIX_COUNT, generateItem, sellValue } from '../src/game/items.js';
import { createRng } from '../src/shared/rng.js';
import { MERCHANT_SIZE, buy, priceOf, restock, rollStock } from '../src/game/merchant.js';
import { PRICE_MULT, SELL_BASE } from '../src/game/pacing.js';
import { STASH_CAP, unequippedCount } from '../src/game/stash.js';
import { newSave, sell } from '../src/game/save.js';

function deepFreeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(deepFreeze);
  }
  return value;
}
const rich = (save, gold = 1000000) => deepFreeze({ ...save, gold });

test('merchant: the stock is six different kinds of item, fine or better, at or just above the hero\'s level', () => {
  assert.equal(MERCHANT_SIZE, 6);
  for (const level of [1, 12, 29, 30]) {
    for (let seed = 1; seed <= 200; seed++) {
      const stock = rollStock({ seed, level, classId: 'reaver' });
      assert.equal(stock.length, 6);
      assert.equal(new Set(stock.map((item) => item.slot)).size, 6, 'six different slots');
      assert.equal(new Set(stock.map((item) => item.uid)).size, 6);
      for (const item of stock) {
        assert.ok(BASE_BY_ID[item.base]);
        assert.ok(item.rarity >= 1 && item.rarity <= 4, 'never a common item');
        assert.equal(item.affixes.length, AFFIX_COUNT[item.rarity]);
        assert.ok(item.ilvl >= level && item.ilvl <= Math.min(30, level + 1), `level ${item.ilvl} for a level-${level} hero`);
        assert.ok(/^m\d$/.test(item.uid), 'merchant ids never clash with stash ids');
      }
    }
  }
});

test('merchant: the same seed always gives the same stock', () => {
  assert.deepEqual(rollStock({ seed: 77, level: 5, classId: 'fletcher' }), rollStock({ seed: 77, level: 5, classId: 'fletcher' }));
  assert.notDeepEqual(rollStock({ seed: 77, level: 5, classId: 'fletcher' }), rollStock({ seed: 78, level: 5, classId: 'fletcher' }));
  const save = newSave();
  assert.deepEqual(save.merchant.items, rollStock({ seed: save.merchant.seed, level: 1, classId: 'fletcher' }), 'a new save\'s stock comes from its seed');
  assert.notDeepEqual(newSave({ seed: 5 }).merchant.items, newSave({ seed: 6 }).merchant.items);
  // Over many restocks every slot and all three rarities turn up, and most primaries suit the class.
  const all = [];
  for (let seed = 1; seed <= 600; seed++) all.push(...rollStock({ seed, level: 8, classId: 'fletcher' }));
  for (const slot of ['primary', 'heavy', 'helm', 'armor', 'boots', 'cloak', 'trinket']) assert.ok(all.some((item) => item.slot === slot), slot);
  for (const rarity of [1, 2, 3]) assert.ok(all.some((item) => item.rarity === rarity));
  const primaries = all.filter((item) => item.slot === 'primary');
  assert.ok(Math.abs(primaries.filter((item) => item.classId === 'fletcher').length / primaries.length - 5 / 8) < 0.07);
});

test('merchant: restocking moves the seed on and rolls for the active hero', () => {
  const save = deepFreeze(newSave());
  const once = restock(save);
  assert.notEqual(once.merchant.seed, save.merchant.seed);
  assert.notDeepEqual(once.merchant.items, save.merchant.items);
  assert.deepEqual(once.merchant.items, rollStock({ seed: once.merchant.seed, level: 1, classId: 'fletcher' }));
  assert.deepEqual(restock(save), once, 'restocking the same save twice gives the same stock');
  const twice = restock(once);
  assert.notEqual(twice.merchant.seed, once.merchant.seed);
  assert.notEqual(twice.merchant.seed, save.merchant.seed);
  assert.deepEqual({ ...once, merchant: null }, { ...save, merchant: null }, 'nothing else changes');
  assert.ok(Number.isInteger(once.merchant.seed) && once.merchant.seed >= 0 && once.merchant.seed <= 0xffffffff);
  // The stock follows the active character's class and level.
  const veteran = { ...save, activeClass: 'reaver', characters: { ...save.characters, reaver: { ...save.characters.reaver, level: 20 } } };
  const stock = restock(veteran).merchant.items;
  assert.ok(stock.every((item) => item.ilvl >= 20 && item.ilvl <= 21));
});

test('merchant: prices are a fixed multiple of what the camp pays', () => {
  const rng = createRng(3);
  for (let i = 0; i < 300; i++) {
    const item = generateItem({ ilvl: 1 + (i % 30), classId: 'fletcher', rng });
    assert.equal(priceOf(item), sellValue(item) * PRICE_MULT);
    assert.ok(Number.isInteger(priceOf(item)) && priceOf(item) > 0);
  }
  const fine = generateItem({ ilvl: 1, classId: 'fletcher', rng, rarity: 1 });
  assert.equal(priceOf(fine), SELL_BASE * 3 * PRICE_MULT, 'a fine item is worth three common ones');
  assert.equal(priceOf(null), 0);
});

test('merchant: buying moves the item to the stash and takes the gold', () => {
  const save = rich(newSave(), 5000);
  const wanted = save.merchant.items[2];
  const result = buy(save, wanted.uid);
  assert.equal(result.ok, true);
  assert.equal(result.error, null);
  assert.equal(result.price, priceOf(wanted));
  const after = result.save;
  assert.equal(after.gold, 5000 - priceOf(wanted));
  assert.equal(after.merchant.items.length, 5);
  assert.ok(!after.merchant.items.some((item) => item.uid === wanted.uid));
  assert.equal(after.merchant.seed, save.merchant.seed);
  assert.equal(after.stash.length, save.stash.length + 1);
  const bought = after.stash[after.stash.length - 1];
  assert.deepEqual(result.item, bought);
  assert.deepEqual({ ...bought, uid: null }, { ...wanted, uid: null }, 'the same item, with a new id');
  assert.equal(bought.uid, `i${save.nextUid}`);
  assert.equal(after.nextUid, save.nextUid + 1);
  assert.equal(new Set(after.stash.map((item) => item.uid)).size, after.stash.length);
  assert.equal(save.merchant.items.length, 6, 'the save passed in is untouched');
  assert.equal(save.gold, 5000);
});

test('merchant: buying is refused without the gold, the item or the room', () => {
  const save = rich(newSave(), 10);
  const wanted = save.merchant.items[0];
  const poor = buy(save, wanted.uid);
  assert.deepEqual([poor.ok, poor.error], [false, 'no-gold']);
  assert.equal(poor.save, save, 'a refusal hands back the same save');

  const wealthy = rich(newSave());
  assert.deepEqual([buy(wealthy, 'm9').ok, buy(wealthy, 'm9').error], [false, 'no-item']);
  assert.equal(buy(wealthy, undefined).error, 'no-item');
  assert.equal(buy(wealthy, wealthy.stash[0].uid).error, 'no-item', 'a stash id is not a merchant id');
  const first = buy(wealthy, wanted.uid);
  assert.equal(first.ok, true);
  assert.equal(buy(first.save, wanted.uid).error, 'no-item', 'it can only be bought once');

  // A full stash: 80 unequipped items. The weakest of them makes room, and never what has just been paid for.
  const rng = createRng(9);
  const junk = [];
  for (let i = 0; i < STASH_CAP; i++) junk.push(generateItem({ ilvl: 9, classId: 'fletcher', rng, rarity: i === 40 ? 2 : 3, uid: `i${100 + i}` }));
  const full = rich({ ...newSave(), stash: [...newSave().stash, ...junk], nextUid: 500 });
  assert.equal(unequippedCount(full), STASH_CAP);
  const weak = full.merchant.items.find((item) => item.rarity === 1);
  const squeezed = buy(full, weak.uid);
  assert.deepEqual([squeezed.ok, squeezed.autoSold.length, squeezed.autoSold[0].item.uid], [true, 1, 'i140']);
  assert.equal(squeezed.save.gold, full.gold - priceOf(weak) + sellValue(junk[40]));
  assert.equal(unequippedCount(squeezed.save), STASH_CAP);
  assert.ok(squeezed.save.stash.some((item) => item.uid === squeezed.item.uid));
  const hoard = { ...full, stash: full.stash.map((item) => ({ ...item, keep: true })) };
  assert.deepEqual([buy(hoard, weak.uid).ok, buy(hoard, weak.uid).error], [false, 'stash-full'], 'unless every one of them is to be kept');
  const roomy = rich({ ...full, stash: full.stash.slice(0, -1) });
  assert.deepEqual(buy(roomy, wanted.uid).autoSold, [], 'one free place is enough');
});

test('merchant: an exact purse buys, and selling it back loses most of it', () => {
  const base = newSave();
  const wanted = base.merchant.items[1];
  const exact = rich(base, priceOf(wanted));
  const bought = buy(exact, wanted.uid);
  assert.equal(bought.ok, true);
  assert.equal(bought.save.gold, 0);
  const sold = sell(bought.save, bought.item.uid);
  assert.equal(sold.ok, true);
  assert.equal(sold.save.gold, priceOf(wanted) / PRICE_MULT);
  assert.equal(sold.save.stash.length, base.stash.length);
});
