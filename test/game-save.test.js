// The save: a new one, the camp actions that change it, mission results, and keeping it between sessions.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CLASS, SLOT } from '../src/shared/contracts.js';
import { createRng, hash32 } from '../src/shared/rng.js';
import { MAX_LEVEL } from '../src/shared/scaling.js';
import { CLASSES } from '../src/data/classes.js';
import { BASE_BY_ID } from '../src/data/items.js';
import { AFFIX_BY_ID } from '../src/data/affixes.js';
import { LEGENDARIES } from '../src/data/legendaries.js';
import { TALENT_BY_ID } from '../src/data/talents.js';
import { AFFIX_COUNT, generateItem, itemPower, sellValue } from '../src/game/items.js';
import { affixMods, affixRange } from '../src/game/modifiers.js';
import { sanitizeItem } from '../src/game/saveformat.js';
import { computeHeroStats, defaultHeroStats } from '../src/game/stats.js';
import { FIRST_MISSION_GOLD, FIRST_MISSION_XP, STARTING_GOLD } from '../src/game/pacing.js';
import { respecCost, talentPoints, xpToNext } from '../src/game/progression.js';
import { rollMissionChest } from '../src/game/drops.js';
import { rollStock } from '../src/game/merchant.js';
import { STASH_CAP, outclassed, unequippedCount } from '../src/game/stash.js';
import {
  BACKUP_KEY, MIGRATIONS, SAVE_KEY, SAVE_VERSION, applyMissionResult, buy, equip, exportSave, importSave, loadSave,
  migrateSave, newSave, rankUpTalent, respecTalents, sanitizeSave, sell, setKeep, setSound, soundOf, storeSave, switchClass, unequip,
} from '../src/game/save.js';

// ------------------------------------------------------------------------------------------------ helpers

function deepFreeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(deepFreeze);
  }
  return value;
}
const SLOTS = Object.values(SLOT);
const CLASS_LIST = Object.values(CLASS);
const kindOf = (slot) => (slot.startsWith('trinket') ? 'trinket' : slot);

/** A storage object like the browser's, kept in memory. */
function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => { data.set(key, String(value)); },
  };
}

/** Add hand-made items straight into a save's stash, as if they had been found. */
function withItems(save, specs) {
  let next = save.nextUid;
  const rng = createRng(4000 + next);
  const items = specs.map((spec) => generateItem({ ilvl: 1, classId: 'fletcher', rng, rarity: 0, ...spec, uid: `i${next++}` }));
  return { save: { ...save, stash: [...save.stash, ...items], nextUid: next }, items };
}

/** `save` with its stash filled to the cap with common items of level 1, but for `room` places. */
function filled(save, room = 0) {
  const rng = createRng(31);
  const junk = [];
  for (let i = unequippedCount(save); i < STASH_CAP - room; i++) junk.push(generateItem({ ilvl: 1, classId: 'fletcher', rng, rarity: 0, uid: `i${2000 + i}` }));
  return { save: { ...save, stash: [...save.stash, ...junk], nextUid: 3000 }, junk };
}
const keepAll = (save) => ({ ...save, stash: save.stash.map((item) => ({ ...item, keep: true })) });

/** A MissionResult as the hero side reports it. */
function missionResult(over = {}) {
  return {
    missionId: 'barrow-1', state: 'complete', time: 540, kills: 300, gold: FIRST_MISSION_GOLD, xp: FIRST_MISSION_XP,
    downs: 0, score: 1500, stars: 2, items: [], fervorPeak: 3, ...over,
  };
}

/** Every invariant a save must hold, whatever happened to it. */
function assertValidSave(save, where = 'save') {
  assert.deepEqual(Object.keys(save).sort(), ['activeClass', 'characters', 'gold', 'merchant', 'missions', 'nextUid', 'settings', 'stash', 'v'], `${where}: the contract's fields`);
  assert.equal(save.v, SAVE_VERSION);
  assert.ok(Number.isInteger(save.gold) && save.gold >= 0, `${where}: gold ${save.gold}`);
  assert.ok(Number.isInteger(save.nextUid) && save.nextUid >= 1);
  const uids = new Set();
  const checkItem = (item, what) => {
    const base = BASE_BY_ID[item.base];
    assert.ok(base, `${where}: ${what} has a known base`);
    assert.deepEqual(Object.keys(item).filter((key) => key !== 'keep').sort(), ['affixes', 'base', 'classId', 'ilvl', 'legendary', 'name', 'rarity', 'slot', 'uid']);
    assert.ok(item.keep === undefined || item.keep === true, `${where}: ${what} is marked to be kept, or there is no mark at all`);
    assert.equal(item.slot, base.slot);
    assert.equal(item.classId, base.classId);
    assert.ok(Number.isInteger(item.rarity) && item.rarity >= 0 && item.rarity <= 4);
    assert.equal(item.legendary !== null, item.rarity === 4);
    assert.ok(Number.isInteger(item.ilvl) && item.ilvl >= 1 && item.ilvl <= 30);
    assert.ok(typeof item.name === 'string' && item.name.length > 0);
    assert.ok(typeof item.uid === 'string' && item.uid.length > 0);
    assert.ok(!uids.has(item.uid), `${where}: ${item.uid} is used once`);
    uids.add(item.uid);
    assert.ok(item.affixes.length <= AFFIX_COUNT[item.rarity]);
    const ids = item.affixes.map((a) => a.id);
    assert.equal(new Set(ids).size, ids.length);
    for (const { id, value } of item.affixes) {
      assert.ok(AFFIX_BY_ID[id] && AFFIX_BY_ID[id].slots.includes(item.slot), `${where}: ${id} belongs on a ${item.slot}`);
      assert.ok(Number.isFinite(value) && value >= 0);
    }
  };
  assert.ok(Array.isArray(save.stash));
  save.stash.forEach((item, i) => checkItem(item, `stash item ${i}`));
  for (const item of save.stash) {
    const n = /^i(\d+)$/.exec(item.uid);
    if (n) assert.ok(Number(n[1]) < save.nextUid, `${where}: nextUid is past ${item.uid}`);
  }
  const byUid = new Map(save.stash.map((item) => [item.uid, item]));

  assert.deepEqual(Object.keys(save.characters).sort(), [...CLASS_LIST].sort());
  const worn = new Set();
  for (const classId of CLASS_LIST) {
    const c = save.characters[classId];
    assert.deepEqual(Object.keys(c).sort(), ['classId', 'equipped', 'level', 'talents', 'xp']);
    assert.equal(c.classId, classId);
    assert.ok(Number.isInteger(c.level) && c.level >= 1 && c.level <= 30);
    assert.ok(Number.isInteger(c.xp) && c.xp >= 0 && (c.level === 30 ? c.xp === 0 : c.xp < xpToNext(c.level)), `${where}: ${classId} xp ${c.xp}`);
    for (const [id, rank] of Object.entries(c.talents)) {
      const entry = TALENT_BY_ID[id];
      assert.ok(entry && entry.classId === classId, `${where}: ${id} is a ${classId} talent`);
      assert.ok(Number.isInteger(rank) && rank >= 1 && rank <= entry.talent.maxRank);
      if (entry.requires) assert.ok(c.talents[entry.requires] >= 1, `${where}: ${id} has its prerequisite`);
    }
    assert.ok(talentPoints(c).free >= 0, `${where}: ${classId} has not overspent`);
    assert.deepEqual(Object.keys(c.equipped).sort(), [...SLOTS].sort());
    for (const slot of SLOTS) {
      const uid = c.equipped[slot];
      if (uid === null) continue;
      const item = byUid.get(uid);
      assert.ok(item, `${where}: ${classId}'s ${slot} is in the stash`);
      assert.equal(item.slot, kindOf(slot));
      if (item.classId) assert.equal(item.classId, classId);
      assert.ok(!worn.has(uid), `${where}: ${uid} is worn once`);
      worn.add(uid);
    }
    assert.doesNotThrow(() => computeHeroStats(c, save));
  }
  assert.ok(CLASSES[save.activeClass], `${where}: the active class can be played`);
  assert.equal(typeof save.missions, 'object');
  for (const [id, m] of Object.entries(save.missions)) {
    assert.ok(id.length > 0);
    assert.ok(Number.isInteger(m.stars) && m.stars >= 0 && m.stars <= 3);
    assert.ok(Number.isFinite(m.bestScore));
  }
  assert.ok(Array.isArray(save.merchant.items) && save.merchant.items.length <= 6);
  save.merchant.items.forEach((item, i) => checkItem(item, `merchant item ${i}`));
  assert.ok(Number.isInteger(save.merchant.seed) && save.merchant.seed >= 0);
  assert.equal(typeof save.settings, 'object');
  assert.deepEqual(JSON.parse(JSON.stringify(save)), save, `${where}: plain data`);
}

/** A save that has been played: several missions, both classes, gear, talents, purchases and settings. */
function playedSave() {
  let save = newSave({ seed: 99 });
  for (let m = 0; m < 6; m++) {
    const rng = createRng(500 + m);
    const level = save.characters[save.activeClass].level;
    const items = [];
    for (let i = 0; i < 12; i++) items.push(generateItem({ ilvl: level, classId: save.activeClass, rng }));
    const chest = rollMissionChest({ stars: 1 + (m % 3), ilvl: level, classId: save.activeClass, seed: m });
    const result = missionResult({
      missionId: `barrow-${1 + (m % 3)}`, gold: 2000 + 300 * m, xp: FIRST_MISSION_XP * (m + 1), stars: 1 + (m % 3), score: 1000 + 100 * m, items,
    });
    save = applyMissionResult(save, result, chest).save;
    if (m === 2) save = switchClass(save, 'reaver').save;
    // wear whatever fits
    for (const item of save.stash) {
      const attempt = equip(save, item.uid);
      if (attempt.ok) save = attempt.save;
    }
    for (const id of save.activeClass === 'fletcher' ? ['squint', 'holdYourBreath', 'neverStill'] : ['backIntoIt', 'thinPatience', 'elbowsOut']) {
      const attempt = rankUpTalent(save, id);
      if (attempt.ok) save = attempt.save;
    }
    const purchase = buy(save, save.merchant.items[0].uid);
    if (purchase.ok) save = purchase.save;
  }
  return { ...save, settings: { volume: 0.5, name: 'Æthelflæd the Unready ✦', keys: { jump: 'Space' }, seen: [1, 2, 3] } };
}

// ------------------------------------------------------------------------------------------------ new save

test('save: a new save has four level-1 characters, starter weapons and some gold', () => {
  const save = newSave();
  assertValidSave(save, 'new save');
  assert.equal(save.v, SAVE_VERSION);
  assert.equal(save.gold, STARTING_GOLD);
  assert.ok(STARTING_GOLD > 0);
  assert.equal(save.activeClass, 'fletcher');
  assert.deepEqual(save.missions, {});
  assert.deepEqual(save.settings, {});
  assert.equal(save.merchant.items.length, 6);
  for (const classId of CLASS_LIST) {
    const c = save.characters[classId];
    assert.deepEqual([c.level, c.xp, c.talents], [1, 0, {}]);
    const starter = CLASSES[classId].starterPrimary;
    const item = save.stash.find((it) => it.uid === c.equipped.primary);
    assert.ok(item, `${classId} holds a weapon`);
    assert.deepEqual([item.base, item.rarity, item.ilvl, item.affixes, item.classId], [starter, 0, 1, [], classId], 'a common starter primary');
    assert.equal(item.name, BASE_BY_ID[starter].name);
    assert.deepEqual(computeHeroStats(c, save), defaultHeroStats(classId, 1));
    const worn = SLOTS.filter((slot) => c.equipped[slot] !== null).map((slot) => save.stash.find((it) => it.uid === c.equipped[slot]).base);
    assert.deepEqual(worn, [...CLASSES[classId].starterGear], `${classId} wears the class's starter gear and nothing else`);
  }
  assert.deepEqual(save.stash.map((item) => `${item.uid}:${item.base}`), ['i1:shortbow', 'i2:firepot', 'i3:handaxe', 'i4:powderkeg', 'i5:hazelwand', 'i6:thunderhorn', 'i7:javelin', 'i8:ballistabolt']);
  assert.ok(save.stash.every((item) => item.rarity === 0 && item.ilvl === 1 && item.affixes.length === 0), 'all common, all level 1');
  assert.equal(unequippedCount(save), 0);
  assert.equal(save.nextUid, 9);
  assert.deepEqual(newSave(), newSave(), 'deterministic');
  assert.notEqual(newSave().stash, newSave().stash, 'and fresh each time');
  assert.notEqual(newSave({ seed: 1 }).merchant.seed, newSave({ seed: 2 }).merchant.seed);
});

// ----------------------------------------------------------------------------------------------- equipping

test('save: equipping an item changes the hero\'s numbers', () => {
  const start = newSave();
  const { save, items: [bow, mail] } = withItems(start, [
    { base: 'shortbow', rarity: 1 }, { base: 'ringmail' },
  ]);
  const keen = { ...bow, affixes: [{ id: 'damage', value: 0.1 }] };
  const ready = deepFreeze({ ...save, stash: save.stash.map((it) => (it.uid === bow.uid ? keen : it)) });
  const before = computeHeroStats(ready.characters.fletcher, ready);

  const armed = equip(ready, bow.uid);
  assert.deepEqual([armed.ok, armed.error], [true, null]);
  assert.equal(armed.slot, 'primary');
  assert.equal(armed.save.characters.fletcher.equipped.primary, bow.uid);
  const after = computeHeroStats(armed.save.characters.fletcher, armed.save);
  assert.ok(after.primary.damage > before.primary.damage, 'a damage bonus raises primary.damage');
  assert.ok(Math.abs(after.primary.damage - before.primary.damage * 1.1) < 1e-3);

  const armored = equip(armed.save, mail.uid);
  assert.equal(armored.ok, true);
  assert.equal(armored.save.characters.fletcher.equipped.armor, mail.uid);
  const final = computeHeroStats(armored.save.characters.fletcher, armored.save);
  assert.equal(final.maxHealth, Math.round(before.maxHealth + 20 * 1.12), 'the coat\'s, and what the bow in the hand makes of it');
  assert.equal(final.look.armor, 'ringmail');

  assert.equal(ready.characters.fletcher.equipped.armor, null, 'the save passed in is untouched');
  assert.equal(armored.save.stash, ready.stash, 'equipping moves nothing in or out of the stash');
  assert.equal(unequippedCount(armored.save), 1, 'the starter bow is back in the stash');
  assertValidSave(armored.save);
  assert.equal(equip(armored.save, mail.uid).save, armored.save, 'equipping what is already worn changes nothing');
});

test('save: equipping follows class, level and slot rules', () => {
  const { save: stocked, items: [axe, highBow, okBow, helm] } = withItems(newSave(), [
    { base: 'handaxe' }, { base: 'longbow', ilvl: 4 }, { base: 'longbow', ilvl: 3 }, { base: 'kettlehelm', ilvl: 9 },
  ]);
  const save = deepFreeze(stocked);
  assert.deepEqual([equip(save, 'nope').ok, equip(save, 'nope').error], [false, 'no-item']);
  assert.equal(equip(save, 'nope').save, save, 'a refusal hands back the same save');
  assert.equal(equip(save, axe.uid).error, 'wrong-class', 'primaries are locked to their class');
  assert.equal(equip(save, highBow.uid).error, 'level-too-low', 'level 4 is three above a level-1 hero');
  assert.equal(equip(save, okBow.uid).ok, true, 'two levels above is allowed');
  assert.equal(equip(save, helm.uid).error, 'level-too-low');
  assert.equal(equip(save, axe.uid, { classId: 'reaver' }).ok, true, 'another character can be dressed by name');
  assert.equal(equip(save, axe.uid, { classId: 'reaver' }).save.characters.reaver.equipped.primary, axe.uid);
  assert.equal(equip(save, axe.uid, { classId: 'nobody' }).error, 'no-class');
  const grown = { ...save, characters: { ...save.characters, fletcher: { ...save.characters.fletcher, level: 7 } } };
  assert.equal(equip(grown, helm.uid).ok, true, 'levels raise the gear a hero can wear');
});

test('save: trinkets fill the first free slot, then replace the first unless told otherwise', () => {
  const { save, items: [ring, key, thimble] } = withItems(newSave(), [{ base: 'magpiering' }, { base: 'larderkey' }, { base: 'drummersthimble' }]);
  const one = equip(deepFreeze(save), ring.uid);
  assert.equal(one.slot, 'trinket1');
  const two = equip(one.save, key.uid);
  assert.equal(two.slot, 'trinket2');
  assert.deepEqual([two.save.characters.fletcher.equipped.trinket1, two.save.characters.fletcher.equipped.trinket2], [ring.uid, key.uid]);
  const three = equip(two.save, thimble.uid);
  assert.equal(three.slot, 'trinket1', 'both full: the first is replaced');
  assert.deepEqual([three.save.characters.fletcher.equipped.trinket1, three.save.characters.fletcher.equipped.trinket2], [thimble.uid, key.uid]);
  const chosen = equip(two.save, thimble.uid, { slot: 'trinket2' });
  assert.deepEqual([chosen.save.characters.fletcher.equipped.trinket1, chosen.save.characters.fletcher.equipped.trinket2], [ring.uid, thimble.uid]);
  // Moving a worn trinket to the other slot swaps the two.
  const swapped = equip(two.save, ring.uid, { slot: 'trinket2' });
  assert.deepEqual([swapped.save.characters.fletcher.equipped.trinket1, swapped.save.characters.fletcher.equipped.trinket2], [key.uid, ring.uid]);
  assert.equal(equip(two.save, ring.uid, { slot: 'helm' }).error, 'wrong-slot');
  const stats = computeHeroStats(two.save.characters.fletcher, two.save);
  assert.ok(stats.goldFind > 1 && stats.foodFind > 1, 'both trinkets count');
  assertValidSave(swapped.save);
});

test('save: an item worn by one character moves when another puts it on', () => {
  const { save, items: [helm] } = withItems(newSave(), [{ base: 'kettlehelm' }]);
  const onFletcher = equip(save, helm.uid).save;
  const onReaver = equip(deepFreeze(onFletcher), helm.uid, { classId: 'reaver' });
  assert.equal(onReaver.ok, true);
  assert.equal(onReaver.save.characters.reaver.equipped.helm, helm.uid);
  assert.equal(onReaver.save.characters.fletcher.equipped.helm, null, 'one helm, one head');
  assertValidSave(onReaver.save);
});

test('save: taking an item from another character sells the weakest thing in a full stash, and never what comes off', () => {
  const { save, items: [mine, theirs] } = withItems(newSave(), [{ base: 'kettlehelm' }, { base: 'poachershood' }]);
  const { save: stuffed, junk } = filled(equip(equip(save, mine.uid).save, theirs.uid, { classId: 'reaver' }).save);
  const full = deepFreeze(stuffed);
  assert.equal(unequippedCount(full), STASH_CAP);
  const moved = equip(full, theirs.uid);
  assert.equal(moved.ok, true);
  assert.equal(unequippedCount(moved.save), STASH_CAP);
  assert.equal(moved.autoSold.length, 1);
  assert.ok(junk.includes(moved.autoSold[0].item));
  assert.equal(moved.save.gold, full.gold + moved.autoSold[0].gold);
  assert.ok(moved.save.stash.some((item) => item.uid === mine.uid), 'the Fletcher\'s own helm is in the stash');
  assertValidSave(moved.save);
  const refused = equip(deepFreeze(keepAll(full)), theirs.uid);
  assert.deepEqual([refused.ok, refused.error], [false, 'stash-full'], 'with everything marked to be kept there is nothing to sell');
  assert.deepEqual(equip({ ...full, stash: full.stash.slice(0, -1) }, theirs.uid).autoSold, [], 'one free place is enough');
  // Swapping with something loose never needs room: one goes on, one comes off.
  const swapped = equip(full, junk.find((item) => item.slot !== 'primary').uid);
  assert.deepEqual([swapped.ok, swapped.autoSold], [true, []]);
});

test('save: the starter heavy can be swapped or put away like any other gear', () => {
  const { save, items: [horn] } = withItems(newSave(), [{ base: 'thunderhorn' }]);
  const start = deepFreeze(save);
  const firepot = start.characters.fletcher.equipped.heavy;
  assert.equal(computeHeroStats(start.characters.fletcher, start).heavy.id, 'firepot');
  assert.equal(sell(start, firepot).error, 'equipped');
  const swapped = equip(start, horn.uid);
  assert.deepEqual([swapped.ok, swapped.slot], [true, 'heavy']);
  assert.equal(computeHeroStats(swapped.save.characters.fletcher, swapped.save).heavy.id, 'thunderhorn');
  assert.equal(unequippedCount(swapped.save), 1, 'the Firepot went back to the stash');
  assert.equal(sell(swapped.save, firepot).ok, true, 'and can be sold from there');
  const without = unequip(swapped.save, 'heavy');
  assert.equal(without.ok, true);
  assert.equal(computeHeroStats(without.save.characters.fletcher, without.save).heavy, null, 'a hero can go without a heavy');
  assertValidSave(without.save);
});

test('save: unequipping empties a slot, but never the weapon hand', () => {
  const { save, items: [helm] } = withItems(newSave(), [{ base: 'kettlehelm' }]);
  const worn = deepFreeze(equip(save, helm.uid).save);
  const off = unequip(worn, 'helm');
  assert.deepEqual([off.ok, off.error], [true, null]);
  assert.equal(off.save.characters.fletcher.equipped.helm, null);
  assert.equal(off.save.stash, worn.stash, 'the item stays in the stash');
  assert.equal(unequip(worn, 'primary').error, 'primary-required');
  assert.equal(unequip(worn, 'armor').error, 'empty-slot');
  assert.equal(unequip(worn, 'pocket').error, 'no-slot');
  assert.equal(unequip(worn, 'helm', { classId: 'reaver' }).error, 'empty-slot');
  assert.equal(unequip(worn, 'helm', { classId: 'nobody' }).error, 'no-class');
  assert.equal(unequip(worn, 'primary').save, worn);

  assert.deepEqual(off.autoSold, []);

  // With 80 loose items already, the weakest of them makes room.
  const full = deepFreeze(filled(worn).save);
  assert.equal(unequippedCount(full), STASH_CAP);
  const squeezed = unequip(full, 'helm');
  assert.deepEqual([squeezed.ok, squeezed.autoSold.length, unequippedCount(squeezed.save)], [true, 1, STASH_CAP]);
  assert.ok(squeezed.save.stash.some((item) => item.uid === helm.uid), 'what came off is not what goes, however weak it is');
  assert.equal(squeezed.save.gold, full.gold + squeezed.autoSold[0].gold);
  assert.equal(unequip(keepAll(full), 'helm').error, 'stash-full');
});

// ----------------------------------------------------------------------------------------- selling, talents

test('save: selling removes an item and pays its value', () => {
  const { save: stocked, items: [helm, ring] } = withItems(newSave(), [{ base: 'kettlehelm', rarity: 2, ilvl: 3 }, { base: 'magpiering' }]);
  const save = deepFreeze(stocked);
  const sold = sell(save, helm.uid);
  assert.deepEqual([sold.ok, sold.error], [true, null]);
  assert.equal(sold.gold, sellValue(helm));
  assert.equal(sold.save.gold, save.gold + sellValue(helm));
  assert.ok(!sold.save.stash.some((item) => item.uid === helm.uid));
  assert.equal(sold.save.stash.length, save.stash.length - 1);
  assert.equal(save.stash.length, newSave().stash.length + 2, 'the save passed in is untouched');
  assert.equal(sell(save, 'nope').error, 'no-item');
  assert.equal(sell(sold.save, helm.uid).error, 'no-item', 'it can only be sold once');

  const starter = save.characters.fletcher.equipped.primary;
  assert.equal(sell(save, starter).error, 'equipped', 'worn items are not for sale');
  assert.equal(sell(save, save.characters.reaver.equipped.primary).error, 'equipped', 'not even another character\'s');
  const wearing = equip(save, ring.uid).save;
  assert.equal(sell(wearing, ring.uid).error, 'equipped');
  assert.equal(sell(unequip(wearing, 'trinket1').save, ring.uid).ok, true);
  assertValidSave(sold.save);
});

test('save: talents are ranked up and reset through the save', () => {
  const base = newSave();
  const level5 = deepFreeze({ ...base, gold: FIRST_MISSION_GOLD, characters: { ...base.characters, fletcher: { ...base.characters.fletcher, level: 5 } } });
  const one = rankUpTalent(level5, 'squint');
  assert.deepEqual([one.ok, one.error], [true, null]);
  assert.deepEqual(one.save.characters.fletcher.talents, { squint: 1 });
  assert.deepEqual(level5.characters.fletcher.talents, {}, 'the save passed in is untouched');
  assert.equal(rankUpTalent(level5, 'holdYourBreath').error, 'needs-previous');
  assert.equal(rankUpTalent(level5, 'backIntoIt').error, 'wrong-class');
  assert.equal(rankUpTalent(level5, 'nonsense').error, 'unknown-talent');
  assert.equal(rankUpTalent(level5, 'backIntoIt', { classId: 'reaver' }).error, 'no-points', 'the Reaver is still level 1');
  assert.equal(rankUpTalent(level5, 'squint', { classId: 'nobody' }).error, 'no-class');
  assert.equal(rankUpTalent(level5, 'holdYourBreath').save, level5);

  let spent = one.save;
  for (const id of ['squint', 'squint', 'holdYourBreath']) spent = rankUpTalent(spent, id).save;
  assert.equal(rankUpTalent(spent, 'holdYourBreath').error, 'no-points');
  assert.equal(talentPoints(spent.characters.fletcher).free, 0);
  const crit = computeHeroStats(spent.characters.fletcher, spent).critChance;
  assert.ok(Math.abs(crit - (defaultHeroStats('fletcher', 5).critChance + 0.12)) < 1e-9, 'and the hero\'s numbers follow');

  const cost = respecCost(spent.characters.fletcher);
  assert.ok(cost > 0 && cost < FIRST_MISSION_GOLD);
  const reset = respecTalents(deepFreeze(spent));
  assert.deepEqual([reset.ok, reset.error, reset.cost], [true, null, cost]);
  assert.deepEqual(reset.save.characters.fletcher.talents, {});
  assert.equal(reset.save.gold, FIRST_MISSION_GOLD - cost);
  assert.equal(talentPoints(reset.save.characters.fletcher).free, 4);
  assert.equal(respecTalents(reset.save).error, 'nothing-to-reset');
  assert.equal(respecTalents({ ...spent, gold: cost - 1 }).error, 'no-gold');
  assert.equal(respecTalents({ ...spent, gold: cost }).ok, true, 'an exact purse is enough');
  assert.equal(respecTalents(spent, { classId: 'nobody' }).error, 'no-class');
  assertValidSave(reset.save);
});

test('save: switching class picks another character', () => {
  const save = deepFreeze(newSave());
  const reaver = switchClass(save, 'reaver');
  assert.deepEqual([reaver.ok, reaver.error], [true, null]);
  assert.equal(reaver.save.activeClass, 'reaver');
  assert.equal(save.activeClass, 'fletcher');
  for (const classId of CLASS_LIST) assert.equal(switchClass(save, classId).save.activeClass, classId);
  assert.equal(switchClass(save, 'bard').error, 'no-class');
  assert.equal(switchClass(save, 'bard').save, save);
  assert.equal(switchClass(save, 'fletcher').ok, true);
  assertValidSave(reaver.save);
});

test('save: volume, music and mute are kept in the settings, and survive storing and an export code', () => {
  const save = deepFreeze({ ...newSave(), settings: { other: 1 } });
  assert.deepEqual(soundOf(save), { volume: 0.7, music: 0.7, muted: false }, 'a save that has never been asked');
  assert.deepEqual(soundOf({ ...save, settings: { sound: { volume: 0.4, muted: true } } }), { volume: 0.4, music: 0.7, muted: true }, 'one from before there was music');
  const quieter = setSound(save, { volume: 0.3 });
  assert.equal(quieter.ok, true);
  const muted = setSound(deepFreeze(quieter.save), { muted: true }).save;
  assert.deepEqual(soundOf(muted), { volume: 0.3, music: 0.7, muted: true });
  assert.equal(muted.settings.other, 1);
  const silenced = setSound(muted, { music: 0 }).save;
  assert.deepEqual(soundOf(importSave(exportSave(silenced)).save), { volume: 0.3, music: 0, muted: true });
  assertValidSave(muted);
});

test('save: a damaged sound setting is put right', () => {
  const of = (sound) => soundOf({ ...newSave(), settings: { sound } });
  for (const bad of [null, 'loud', 5, { volume: 'eleven', music: [] }, { volume: NaN, muted: 0 }]) assert.deepEqual(of(bad), { volume: 0.7, music: 0.7, muted: false });
  assert.deepEqual(of({ volume: 11, music: 11, muted: true }), { volume: 1, music: 1, muted: true });
  assert.deepEqual(of({ volume: -1, music: -1 }), { volume: 0, music: 0, muted: false });
});

// ------------------------------------------------------------------------------------------ mission results

test('save: a mission result adds gold, XP, items and stars, restocks the merchant and reports level-ups', () => {
  const save = deepFreeze(newSave());
  const rng = createRng(8);
  const found = [1, 2, 3].map(() => generateItem({ ilvl: 1, classId: 'fletcher', rng }));
  const chest = rollMissionChest({ stars: 2, ilvl: 1, classId: 'fletcher', seed: 5 });
  const done = applyMissionResult(save, missionResult({ gold: 1500, xp: FIRST_MISSION_XP, stars: 2, score: 1480, items: found }), chest);
  assert.equal(done.ok, true);
  const after = done.save;
  assertValidSave(after, 'after a mission');

  assert.equal(after.gold, save.gold + 1500);
  assert.deepEqual(done.gained, { gold: 1500, xp: FIRST_MISSION_XP });
  assert.equal(after.characters.fletcher.level, 2, 'a first mission is worth a level and a half');
  assert.deepEqual(done.levelUps, [{ classId: 'fletcher', from: 1, to: 2 }]);
  assert.equal(talentPoints(after.characters.fletcher).free, 1);
  assert.equal(after.characters.reaver.level, 1, 'only the active character earns XP');

  assert.equal(after.stash.length, save.stash.length + 5);
  assert.equal(done.added.length, 5);
  assert.deepEqual(done.added, after.stash.slice(-5));
  assert.deepEqual(done.added.map((item) => ({ ...item, uid: null })), [...found, ...chest].map((item) => ({ ...item, uid: null })), 'the same items');
  assert.deepEqual(done.added.map((item) => item.uid), [0, 1, 2, 3, 4].map((n) => `i${save.nextUid + n}`), 'with ids of the save\'s own');
  assert.equal(after.nextUid, save.nextUid + 5);
  assert.deepEqual(done.autoSold, []);

  assert.deepEqual(after.missions, { 'barrow-1': { stars: 2, bestScore: 1480 } });
  assert.equal(done.newStars, 2);
  assert.notEqual(after.merchant.seed, save.merchant.seed, 'the merchant restocks');
  assert.deepEqual(after.merchant.items, rollStock({ seed: after.merchant.seed, level: 2, classId: 'fletcher' }), 'for the hero\'s new level');
  assert.equal(save.gold, STARTING_GOLD, 'the save passed in is untouched');
  assert.deepEqual(save.stash, newSave().stash);
});

test('save: stars and best score only ever go up', () => {
  let save = applyMissionResult(newSave(), missionResult({ stars: 2, score: 900 }), []).save;
  const worse = applyMissionResult(save, missionResult({ stars: 1, score: 500 }), []);
  assert.deepEqual(worse.save.missions['barrow-1'], { stars: 2, bestScore: 900 });
  assert.equal(worse.newStars, 0);
  const better = applyMissionResult(save, missionResult({ stars: 3, score: 1900 }), []);
  assert.deepEqual(better.save.missions['barrow-1'], { stars: 3, bestScore: 1900 });
  assert.equal(better.newStars, 1);
  save = applyMissionResult(better.save, missionResult({ missionId: 'barrow-2', stars: 1, score: 300 }), []).save;
  assert.deepEqual(save.missions, { 'barrow-1': { stars: 3, bestScore: 1900 }, 'barrow-2': { stars: 1, bestScore: 300 } });
  assert.equal(applyMissionResult(save, missionResult({ stars: 9, score: 10 }), []).save.missions['barrow-1'].stars, 3, 'never more than three');
});

test('save: a failed mission keeps what was collected but gives no chest and no stars', () => {
  const save = deepFreeze(newSave());
  const found = [generateItem({ ilvl: 1, classId: 'fletcher', rng: createRng(2) })];
  const chest = rollMissionChest({ stars: 3, ilvl: 1, classId: 'fletcher', seed: 5 });
  const failed = applyMissionResult(save, missionResult({ state: 'failed', gold: 400, xp: xpToNext(1) + 10, stars: 3, score: 250, items: found }), chest);
  assert.equal(failed.ok, true);
  assert.equal(failed.save.gold, save.gold + 400);
  assert.equal(failed.save.characters.fletcher.level, 2);
  assert.equal(failed.added.length, 1, 'the gear picked up is kept, the chest is not opened');
  assert.deepEqual(failed.save.missions, {}, 'no stars for a failed mission');
  assert.equal(failed.newStars, 0);
  assert.notEqual(failed.save.merchant.seed, save.merchant.seed, 'the merchant still restocks');
  assertValidSave(failed.save);
});

test('save: XP at the cap and junk in a result are harmless', () => {
  const base = newSave();
  const capped = { ...base, characters: { ...base.characters, fletcher: { ...base.characters.fletcher, level: 30 } } };
  const done = applyMissionResult(capped, missionResult({ xp: 999999 }), []);
  assert.deepEqual([done.save.characters.fletcher.level, done.save.characters.fletcher.xp], [30, 0]);
  assert.deepEqual(done.levelUps, []);

  const junk = applyMissionResult(base, {
    missionId: '__proto__', state: 'complete', gold: -50, xp: NaN, stars: 'many', score: Infinity,
    items: [null, 7, { base: 'excalibur' }, { base: 'shortbow', ilvl: 2, rarity: 0, affixes: [] }],
  }, 'chest');
  assert.equal(junk.ok, true);
  assertValidSave(junk.save, 'after a junk result');
  assert.equal(junk.save.gold, base.gold, 'no negative gold');
  assert.equal(junk.added.length, 1, 'only the real item is taken in');
  assert.deepEqual(junk.save.missions, {});
  assert.deepEqual(Object.keys(Object.getPrototypeOf(junk.save.missions) || {}), [], 'no mission id can reach the prototype');
  for (const nothing of [null, undefined, 42, 'won']) {
    const refused = applyMissionResult(base, nothing, []);
    assert.deepEqual([refused.ok, refused.error], [false, 'no-result']);
    assert.equal(refused.save, base);
  }
});

test('save: a full stash sells its weakest, whether it was there before or has just arrived', () => {
  assert.equal(STASH_CAP, 80);
  const { save: start, junk } = filled(newSave(), 2);
  const nearlyFull = deepFreeze(start);
  assert.equal(unequippedCount(nearlyFull), 78);
  const rng = createRng(77);
  const make = (ilvl, rarity) => generateItem({ ilvl, classId: 'fletcher', rng, rarity });

  const found = [make(2, 0), make(2, 4), make(2, 1), make(1, 0)];
  const chest = [make(2, 2)];
  const done = applyMissionResult(nearlyFull, missionResult({ gold: 100, xp: 0, items: found }), chest);
  assertValidSave(done.save, 'after overflow');
  assert.equal(unequippedCount(done.save), STASH_CAP, 'exactly full');
  assert.deepEqual(done.added.map((item) => item.rarity), [0, 4, 1, 2], 'all that is better than what was there is taken in');
  assert.equal(done.autoSold.length, 3);
  for (const { item, gold } of done.autoSold) {
    assert.deepEqual([item.rarity, item.ilvl], [0, 1]);
    assert.equal(gold, sellValue(item));
  }
  assert.equal(done.autoSold.filter(({ item }) => item === junk.find((old) => old === item)).length, 2, 'two that were there before');
  assert.equal(done.autoSold.filter(({ item }) => item.uid === found[3].uid).length, 1, 'and one that is no better than they are, under the id it came with');
  const proceeds = done.autoSold.reduce((total, entry) => total + entry.gold, 0);
  assert.equal(done.save.gold, nearlyFull.gold + 100 + proceeds, 'the gold from the overflow is paid');

  // Worn items do not count against the 80, and are never sold.
  assert.equal(done.save.stash.length, STASH_CAP + newSave().stash.length);
  for (const worn of newSave().stash) assert.ok(done.save.stash.some((item) => item.uid === worn.uid));
  // Rarity comes first, then power.
  const mixed = applyMissionResult(filled(newSave()).save, missionResult({ items: [make(1, 1), make(30, 0)] }), []);
  assert.deepEqual([mixed.added.length, mixed.autoSold.length], [2, 2]);
});

test('save: what is marked to be kept is not sold, by hand or to make room', () => {
  const { save, items: [helm] } = withItems(newSave(), [{ base: 'kettlehelm' }]);
  assert.deepEqual([setKeep(save, 'i999', true).ok, setKeep(save, 'i999', true).error], [false, 'no-item']);
  const marked = setKeep(deepFreeze(save), helm.uid, true);
  assert.equal(marked.ok, true);
  assert.equal(marked.save.stash.find((item) => item.uid === helm.uid).keep, true);
  assertValidSave(marked.save);
  assert.deepEqual([sell(marked.save, helm.uid).ok, sell(marked.save, helm.uid).error], [false, 'kept']);
  assert.deepEqual(setKeep(deepFreeze(marked.save), helm.uid, false).save, save, 'without the mark it is as it was');

  // It is still there next time, here and on another device.
  assert.deepEqual(sanitizeSave(marked.save), marked.save);
  assert.deepEqual(importSave(exportSave(marked.save)).save, marked.save);
  assert.equal(sanitizeSave({ ...save, stash: save.stash.map((item) => ({ ...item, keep: 'yes' })) }).stash.some((item) => 'keep' in item), false, 'any other mark is none');

  // The helm is as weak as anything there, and stays while 79 others go.
  const rng = createRng(5);
  const loot = Array.from({ length: 200 }, () => generateItem({ ilvl: 9, classId: 'fletcher', rng, rarity: 2 }));
  const after = applyMissionResult(filled(marked.save).save, missionResult({ items: loot }), []).save;
  assert.equal(unequippedCount(after), STASH_CAP);
  assert.ok(after.stash.some((item) => item.uid === helm.uid));
  // With everything kept, whatever arrives is what goes.
  const hoard = keepAll(filled(newSave()).save);
  const turned = applyMissionResult(hoard, missionResult({ items: loot.slice(0, 3) }), []);
  assert.deepEqual([turned.added.length, turned.autoSold.length, unequippedCount(turned.save)], [0, 3, STASH_CAP]);
});

test('save: what is outclassed is weaker than what is worn in its place', () => {
  const uids = (save) => outclassed(save).map((item) => item.uid);
  const dressed = (specs, worn) => {
    const { save, items } = withItems(newSave(), specs);
    return { items, save: worn.reduce((next, [at, options]) => equip(next, items[at].uid, options).save, save) };
  };
  // helms: 0 is on; 1 is weaker, 2 as strong, 3 stronger
  const helms = dressed([{ slot: 'helm', ilvl: 3 }, { slot: 'helm', ilvl: 2 }, { slot: 'helm', ilvl: 3 }, { slot: 'helm', ilvl: 4 }, { slot: 'boots' }], [[0]]);
  assert.deepEqual(uids(helms.save), [helms.items[1].uid], 'and nothing for a slot that is empty');
  assert.deepEqual(uids(setKeep(helms.save, helms.items[1].uid, true).save), [], 'nor anything that is marked to be kept');
  assert.deepEqual(uids(switchClass(helms.save, 'reaver').save), [], 'it goes by the hero being played: the Reaver has no helm');

  // trinkets: weaker than both of them
  const rings = [{ slot: 'trinket', ilvl: 3 }, { slot: 'trinket', ilvl: 1 }, { slot: 'trinket', ilvl: 2 }];
  assert.deepEqual(uids(dressed(rings, [[0, { slot: 'trinket1' }]]).save), [], 'one slot is empty');
  const both = dressed([...rings, { slot: 'trinket', ilvl: 1 }], [[0, { slot: 'trinket1' }], [2, { slot: 'trinket2' }]]);
  assert.deepEqual(uids(both.save), [both.items[1].uid, both.items[3].uid]);

  // a weapon of another class goes by whoever could use it
  const axes = dressed([{ base: 'greataxe', ilvl: 3 }, { base: 'greataxe', ilvl: 2 }], []);
  assert.deepEqual(uids(axes.save), [axes.items[1].uid], 'the Reaver has on nothing as good, but the better of the two is there to be had');
  assert.deepEqual(uids(sell(axes.save, axes.items[1].uid).save), [], 'and that one stays');
  assert.deepEqual(uids(setKeep(axes.save, axes.items[0].uid, true).save), [axes.items[1].uid], 'marked to be kept or not');
  assert.deepEqual(uids(switchClass(axes.save, 'reaver').save), [], 'the hero being played has to put it on first');
  assert.deepEqual(uids(equip(axes.save, axes.items[0].uid, { classId: 'reaver' }).save).sort(), [axes.save.characters.reaver.equipped.primary, axes.items[1].uid].sort());

  // never a legendary, whatever its level
  const { save, items } = withItems(newSave(), [{ base: 'shortbow', ilvl: 3, rarity: 3 }, { base: 'shortbow', ilvl: 1, rarity: 4 }, { base: 'shortbow', ilvl: 1, rarity: 2 }]);
  const armed = equip(save, items[0].uid).save;
  assert.ok(uids(armed).includes(items[2].uid) && !uids(armed).includes(items[1].uid));
});

test('save: whatever the camp does, in any order, the save stays sound', () => {
  // A long random career: missions, equipping, selling, buying, talents, resets, switching class.
  const rng = createRng(4711);
  let save = newSave({ seed: 12 });
  const counts = {};
  const done = (name, result) => {
    counts[name] = counts[name] || { ok: 0, refused: 0 };
    if (result.ok) {
      counts[name].ok += 1;
      assert.notEqual(result.save, undefined);
      save = result.save;
    } else {
      counts[name].refused += 1;
      assert.equal(typeof result.error, 'string', `${name} says why it was refused`);
    }
  };
  for (let step = 0; step < 900; step++) {
    const before = save;
    const snapshot = step % 50 === 0 ? JSON.stringify(save) : null;
    if (snapshot) deepFreeze(save);
    const hero = save.characters[save.activeClass];
    const roll = rng.next();
    if (roll < 0.08) {
      const items = [];
      const count = rng.int(0, 30);
      for (let i = 0; i < count; i++) items.push(generateItem({ ilvl: Math.min(30, hero.level + rng.int(-1, 3)), classId: hero.classId, rng }));
      const stars = rng.int(0, 3);
      const result = missionResult({
        missionId: `m${rng.int(1, 5)}`, state: rng.chance(0.8) ? 'complete' : 'failed', gold: rng.int(0, 4000), xp: rng.int(0, 20000), stars, score: rng.int(-300, 4000), items,
      });
      done('mission', applyMissionResult(save, result, rollMissionChest({ stars, ilvl: hero.level, classId: hero.classId, seed: step })));
    } else if (roll < 0.38 && save.stash.length > 0) {
      done('equip', equip(save, rng.pick(save.stash).uid, rng.chance(0.2) ? { classId: rng.pick(CLASS_LIST), slot: rng.pick([undefined, 'trinket1', 'trinket2']) } : undefined));
    } else if (roll < 0.48) {
      done('unequip', unequip(save, rng.pick(SLOTS), rng.chance(0.2) ? { classId: rng.pick(CLASS_LIST) } : undefined));
    } else if (roll < 0.68 && save.stash.length > 0) {
      done('sell', sell(save, rng.pick(save.stash).uid));
    } else if (roll < 0.78) {
      done('buy', buy(save, `m${rng.int(1, 7)}`));
    } else if (roll < 0.93) {
      done('rank', rankUpTalent(save, rng.pick(Object.keys(TALENT_BY_ID)), rng.chance(0.1) ? { classId: rng.pick(CLASS_LIST) } : undefined));
    } else if (roll < 0.95) {
      done('keep', setKeep(save, rng.chance(0.7) ? rng.pick(save.stash).uid : 'i0', rng.chance(0.5)));
    } else if (roll < 0.97) {
      done('respec', respecTalents(save));
    } else {
      done('switch', switchClass(save, rng.pick(CLASS_LIST)));
    }
    assert.deepEqual(sanitizeSave(save), save, `step ${step}: the save needs no repair`);
    if (snapshot) assert.equal(JSON.stringify(before), snapshot, `step ${step}: the save passed in was not changed`);
    if (step % 100 === 99) {
      assertValidSave(save, `step ${step}`);
      assert.deepEqual(importSave(exportSave(save)).save, save, `step ${step}: export and import`);
    }
    assert.ok(unequippedCount(save) <= STASH_CAP, `step ${step}: never more than 80 loose items`);
  }
  for (const name of ['mission', 'equip', 'unequip', 'sell', 'buy', 'rank', 'keep', 'respec', 'switch']) {
    assert.ok(counts[name] && counts[name].ok > 0, `${name} happened`);
    if (!['mission', 'switch'].includes(name)) assert.ok(counts[name].refused > 0, `${name} was also refused at times`);
  }
  assert.ok(save.characters.fletcher.level > 5 && save.characters.reaver.level > 5, 'both characters grew');
});

// ---------------------------------------------------------------------------------------------- persistence

test('save: store then load gives the same save back', () => {
  const storage = memoryStorage();
  const save = deepFreeze(playedSave());
  assertValidSave(save, 'a played save');
  assert.deepEqual(storeSave(storage, save), { ok: true, error: null });
  assert.equal(typeof storage.data.get(SAVE_KEY), 'string');
  const loaded = loadSave(storage);
  assert.equal(loaded.status, 'loaded');
  assert.equal(loaded.error, null);
  assert.deepEqual(loaded.save, save);
  assert.notEqual(loaded.save, save);
  // A reload of a reload is still the same: nothing drifts.
  storeSave(storage, loaded.save);
  assert.deepEqual(loadSave(storage).save, save);
  assert.ok(save.characters.fletcher.level > 1 && save.characters.reaver.level > 1 && save.stash.length > 10, 'the save under test has seen some play');
});

test('save: with nothing stored, loading starts a new save', () => {
  const storage = memoryStorage();
  const loaded = loadSave(storage);
  assert.equal(loaded.status, 'new');
  assert.deepEqual(loaded.save, newSave());
  assert.equal(storage.data.size, 0, 'loading writes nothing');
  assert.equal(loadSave(memoryStorage({ [SAVE_KEY]: '' })).status, 'new');
});

test('save: storage that fails never throws', () => {
  const broken = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('quota'); } };
  const loaded = loadSave(broken);
  assert.equal(loaded.status, 'no-storage');
  assertValidSave(loaded.save);
  const stored = storeSave(broken, newSave());
  assert.equal(stored.ok, false);
  assert.equal(typeof stored.error, 'string');
  for (const nothing of [null, undefined, {}, 42]) {
    assert.equal(loadSave(nothing).status, 'no-storage');
    assert.equal(storeSave(nothing, newSave()).ok, false);
  }
  // Only a save is ever written.
  for (const junk of [null, undefined, 'save', 42, []]) {
    const storage = memoryStorage();
    assert.deepEqual(storeSave(storage, junk), { ok: false, error: 'not-a-save' });
    assert.equal(storage.data.size, 0);
  }
});

test('save: sanitizing a good save changes nothing', () => {
  for (const save of [newSave(), playedSave()]) {
    assert.deepEqual(sanitizeSave(save), save);
    assert.notEqual(sanitizeSave(save), save, 'it is a copy all the same');
    assert.notEqual(sanitizeSave(save).stash, save.stash);
  }
});

test('save: export then import gives the same save back', () => {
  const save = deepFreeze(playedSave());
  const code = exportSave(save);
  assert.equal(typeof code, 'string');
  assert.ok(/^BB1\.[A-Za-z0-9_-]+\.[0-9a-z]+$/.test(code), 'one line of plain characters, safe to paste anywhere');
  assert.equal(exportSave(save), code, 'the same save always gives the same code');
  const back = importSave(code);
  assert.deepEqual([back.ok, back.error], [true, null]);
  assert.deepEqual(back.save, save);
  assertValidSave(back.save, 'imported');
  // Codes survive being wrapped, indented or padded by whatever they were pasted through.
  const wrapped = `  \n${code.replace(/(.{60})/g, '$1\n')}\r\n\t `;
  assert.deepEqual(importSave(wrapped).save, save);
  // A new save round-trips as well, and the code is compact.
  assert.deepEqual(importSave(exportSave(newSave())).save, newSave());
  assert.ok(code.length < JSON.stringify(save).length * 0.75, `${code.length} characters against ${JSON.stringify(save).length} of JSON`);
  assert.ok(exportSave(newSave()).length < 1800);
});

test('save: a full stash still exports and imports exactly', () => {
  const rng = createRng(31);
  let save = newSave({ seed: 3 });
  const items = [];
  for (let i = 0; i < 80; i++) items.push(generateItem({ ilvl: 1 + (i % 30), classId: i % 2 ? 'fletcher' : 'reaver', rng, rarity: i % 4 }));
  save = applyMissionResult(save, missionResult({ items, xp: 300000 }), []).save;
  assert.equal(unequippedCount(save), 80);
  const back = importSave(exportSave(save));
  assert.equal(back.ok, true);
  assert.deepEqual(back.save, save);
});

test('save: loading garbage never throws and never loses what was there', () => {
  const garbage = [
    'not json', '{', '[]', 'null', '42', '"text"', 'true', '{"v":1}', '{"v":"1"}', '{"v":1,"stash":"x","characters":7,"gold":"lots"}',
    '{"v":1,"stash":[null,1,{"base":"excalibur"}],"characters":{"fletcher":{"level":1e99,"equipped":{"primary":{}}}}}',
    '{"v":1,"characters":null,"merchant":{"items":{"length":5},"seed":"x"},"missions":[1,2],"settings":5}',
    `{"v":1,"gold":${'9'.repeat(400)}}`, '{"__proto__":{"gold":5},"v":1}', `[${'['.repeat(20000)}`, '\u0000\u0001\ufffd', '{"v":1e400}',
    `{"v":1,"stash":[${Array(500).fill('{"uid":"i1","base":"shortbow","ilvl":1,"rarity":0,"affixes":[]}').join(',')}]}`,
  ];
  for (const text of garbage) {
    const storage = memoryStorage({ [SAVE_KEY]: text });
    let loaded;
    assert.doesNotThrow(() => { loaded = loadSave(storage); }, text.slice(0, 40));
    assertValidSave(loaded.save, `after loading ${text.slice(0, 30)}`);
    assert.ok(['loaded', 'unreadable'].includes(loaded.status));
    if (loaded.status === 'unreadable') {
      assert.equal(typeof loaded.error, 'string');
      assert.deepEqual(loaded.save, newSave(), 'an unreadable save starts afresh');
      assert.equal(storage.data.get(BACKUP_KEY), text, 'and the unreadable text is kept aside');
    }
    assert.equal(storage.data.get(SAVE_KEY), text, 'loading never overwrites the stored save');
  }
  assert.equal(loadSave(memoryStorage({ [SAVE_KEY]: 'not json' })).status, 'unreadable');
  assert.equal(loadSave(memoryStorage({ [SAVE_KEY]: '[]' })).status, 'unreadable');
  assert.equal(loadSave(memoryStorage({ [SAVE_KEY]: '{"gold":5}' })).status, 'unreadable', 'no version, no save');
});

test('save: a damaged save is repaired rather than thrown away', () => {
  const good = playedSave();
  const damaged = JSON.parse(JSON.stringify(good));
  damaged.stash[3] = { rubbish: true };
  damaged.stash[4].base = 'excalibur';
  damaged.stash[5].affixes = [{ id: 'nope', value: 3 }, { id: 'damage', value: 'x' }];
  damaged.stash.push({ ...damaged.stash[0] }); // the same id twice
  damaged.characters.fletcher.equipped.helm = 'missing';
  damaged.characters.fletcher.level = 99;
  damaged.characters.fletcher.talents = { squint: 77, backIntoIt: 2, nonsense: 1 };
  damaged.characters.reaver.xp = -5;
  delete damaged.characters.warden;
  damaged.activeClass = 'bard';
  damaged.gold = 1234.9;
  damaged.missions['barrow-1'].stars = 12;
  damaged.nextUid = 1;
  damaged.settings = 'loud';
  damaged.extra = { anything: true };
  const loaded = loadSave(memoryStorage({ [SAVE_KEY]: JSON.stringify(damaged) }));
  assert.equal(loaded.status, 'loaded');
  const save = loaded.save;
  assertValidSave(save, 'repaired');
  assert.equal(save.gold, 1234);
  assert.equal(save.characters.fletcher.level, 30);
  assert.equal(save.characters.fletcher.equipped.helm, null);
  assert.deepEqual(save.characters.fletcher.talents, { squint: 3 }, 'ranks are capped; other classes\' talents and nonsense are dropped');
  assert.equal(save.characters.reaver.xp, 0);
  assert.equal(save.characters.warden.level, 1, 'a missing character is made again');
  assert.equal(save.activeClass, 'fletcher');
  assert.equal(save.missions['barrow-1'].stars, 3);
  assert.deepEqual(save.settings, {});
  assert.equal(save.extra, undefined);
  assert.ok(save.stash.length >= good.stash.length - 2, 'the good items survive');
  assert.deepEqual(save.stash.find((item) => item.uid === good.stash[5].uid).affixes, []);
  assert.equal(save.stash.find((item) => item.uid === good.stash[0].uid).base, good.stash[0].base);
  assert.equal(save.characters.reaver.level, good.characters.reaver.level);
  assert.deepEqual(save.merchant, good.merchant);
});

test('save: a save from before a class could be played gives it its starting gear, once', () => {
  const now = playedSave();
  const old = JSON.parse(JSON.stringify(now));
  for (const { equipped } of [old.characters.hexer, old.characters.warden]) {
    const theirs = Object.values(equipped);
    old.stash = old.stash.filter((item) => !theirs.includes(item.uid));
    for (const slot of SLOTS) equipped[slot] = null;
  }
  const loaded = loadSave(memoryStorage({ [SAVE_KEY]: JSON.stringify(old) })).save;
  assertValidSave(loaded, 'an old save');
  for (const classId of ['hexer', 'warden']) {
    const { equipped } = loaded.characters[classId];
    const base = (slot) => loaded.stash.find((item) => item.uid === equipped[slot]).base;
    assert.deepEqual([base('primary'), base('heavy')], CLASSES[classId].starterGear);
    assert.equal(equipped.helm, null);
  }
  assert.deepEqual({ ...loaded, stash: loaded.stash.slice(0, -4), nextUid: old.nextUid, characters: old.characters }, old, 'and nothing else has moved');
  assert.deepEqual(loadSave(memoryStorage({ [SAVE_KEY]: JSON.stringify(loaded) })).save, loaded, 'loading it again adds nothing');
  assert.equal(importSave(exportSave(old)).save.stash.length, loaded.stash.length, 'an old code likewise');
});

test('save: gear a character could not wear comes off on load', () => {
  const { save: stocked, items: [axe, highHelm, helm, ring] } = withItems(newSave(), [
    { base: 'handaxe' }, { base: 'kettlehelm', ilvl: 9 }, { base: 'kettlehelm' }, { base: 'magpiering' },
  ]);
  const dress = (classId, equipped) => ({ ...stocked.characters[classId], equipped: { ...stocked.characters[classId].equipped, ...equipped } });
  const starter = stocked.characters.fletcher.equipped.primary;
  const cases = [
    [{ fletcher: dress('fletcher', { primary: axe.uid }) }, 'fletcher', 'primary', null, 'another class\'s weapon'],
    [{ fletcher: dress('fletcher', { helm: highHelm.uid }) }, 'fletcher', 'helm', null, 'a helm eight levels too high'],
    [{ fletcher: dress('fletcher', { helm: ring.uid }) }, 'fletcher', 'helm', null, 'a ring on the head'],
    [{ fletcher: dress('fletcher', { trinket1: ring.uid, trinket2: ring.uid }) }, 'fletcher', 'trinket2', null, 'one ring in both slots'],
    [{ fletcher: dress('fletcher', { helm: helm.uid }), reaver: dress('reaver', { helm: helm.uid }) }, 'reaver', 'helm', null, 'one helm on two heads'],
    [{ fletcher: dress('fletcher', { helm: helm.uid }) }, 'fletcher', 'helm', helm.uid, 'a helm that fits stays on'],
    [{ fletcher: dress('fletcher', { trinket1: ring.uid }) }, 'fletcher', 'trinket1', ring.uid, 'and so does a ring'],
  ];
  for (const [characters, classId, slot, expected, what] of cases) {
    const loaded = loadSave(memoryStorage({ [SAVE_KEY]: JSON.stringify({ ...stocked, characters: { ...stocked.characters, ...characters } }) }));
    assert.equal(loaded.status, 'loaded');
    assertValidSave(loaded.save, what);
    assert.equal(loaded.save.characters[classId].equipped[slot], expected, what);
    assert.equal(loaded.save.stash.length, stocked.stash.length, `${what}: nothing is lost from the stash`);
  }
  // The first wearer keeps a shared item.
  const shared = sanitizeSave({ ...stocked, characters: { ...stocked.characters, fletcher: dress('fletcher', { helm: helm.uid }), reaver: dress('reaver', { helm: helm.uid }) } });
  assert.equal(shared.characters.fletcher.equipped.helm, helm.uid);
  assert.equal(sanitizeSave(stocked).characters.fletcher.equipped.primary, starter);
});

test('save: items are put in order on load', () => {
  const base = newSave();
  const bow = { uid: 'i9', base: 'shortbow', rarity: 3, ilvl: 5, name: 'Odd Bow', affixes: [
    { id: 'damage', value: 500 }, { id: 'damage', value: 0.1 }, { id: 'fire', value: 1 }, { id: 'frost', value: 1 }, { id: 'critChance', value: 0.04 }, { id: 'pierce', value: 1 },
  ] };
  const ring = { uid: 'i10', base: 'magpiering', rarity: 1, ilvl: 5, name: 'Ring', affixes: [{ id: 'goldFind', value: 0.1 }, { id: 'xpGain', value: 0.1 }] };
  const shelf = [];
  for (let i = 0; i < 9; i++) shelf.push({ uid: `m${i + 1}`, base: 'kettlehelm', rarity: 1, ilvl: 1, name: 'Helm', affixes: [{ id: 'maxHealth', value: 8 }] });
  const loaded = loadSave(memoryStorage({ [SAVE_KEY]: JSON.stringify({ ...base, stash: [...base.stash, bow, ring], merchant: { ...base.merchant, items: shelf }, nextUid: 11 }) }));
  assert.equal(loaded.status, 'loaded');
  assertValidSave(loaded.save, 'items in order');
  const fixedBow = loaded.save.stash.find((item) => item.uid === 'i9');
  assert.deepEqual(fixedBow.affixes, [{ id: 'damage', value: 0.348 }, { id: 'fire', value: 0.79 }, { id: 'critChance', value: 0.04 }],
    'a bonus is capped at its best level-30 roll; a repeat and a second element are dropped; an epic keeps three');
  assert.deepEqual([fixedBow.slot, fixedBow.classId, fixedBow.legendary, fixedBow.name], ['primary', 'fletcher', null, 'Odd Bow']);
  assert.deepEqual(loaded.save.stash.find((item) => item.uid === 'i10').affixes, [{ id: 'goldFind', value: 0.1 }], 'a fine item keeps one bonus');
  assert.equal(loaded.save.merchant.items.length, 6, 'the shelf holds six');
});

test('save: one made when there were 42 bases and 25 bonuses loads with every item as it was, from storage and from its code, but for a bonus that is worth more than any is now', () => {
  const old = JSON.parse(readFileSync(new URL('./fixtures/save-of-42-bases.json', import.meta.url), 'utf8'));
  assert.equal(new Set(old.save.stash.map((item) => item.base)).size, 42);
  const loaded = loadSave(memoryStorage({ [SAVE_KEY]: JSON.stringify(old.save) }));
  assert.equal(loaded.status, 'loaded');
  const now = structuredClone(old.save);
  for (const affix of now.stash.flatMap((item) => item.affixes)) affix.value = Math.min(affix.value, affixRange(AFFIX_BY_ID[affix.id], MAX_LEVEL).max);
  assert.deepEqual(loaded.save, now);
  assert.deepEqual(importSave(old.code).save, now);
});

test('save: a legendary keeps its name and its power through storage and a code; one nobody knows is an epic', () => {
  const rng = createRng(12);
  const save = newSave();
  const legends = LEGENDARIES.map(({ base }, i) => ({ ...generateItem({ ilvl: 6, classId: 'fletcher', rng, base, rarity: 4 }), uid: `i${save.nextUid + i}` }));
  const full = { ...save, stash: [...save.stash, ...legends], nextUid: save.nextUid + legends.length };
  assertValidSave(full);
  assert.deepEqual(loadSave(memoryStorage({ [SAVE_KEY]: JSON.stringify(full) })).save, full);
  assert.deepEqual(importSave(exportSave(full)).save, full);
  const read = (over) => sanitizeSave({ ...save, stash: [...save.stash, { ...legends[0], ...over }] }).stash.at(-1);
  for (const over of [{ legendary: null }, { legendary: 'excalibur' }, { legendary: 'toString' }, { legendary: 'encore' }, { legendary: 7 }]) {
    assert.deepEqual([read(over).rarity, read(over).legendary, read(over).affixes.length], [3, null, 3], JSON.stringify(over));
  }
  assert.equal(read({ rarity: 3 }).legendary, null);
  assert.equal(read({ rarity: 9 }).rarity, 3);
});

test('save: mission records with unusable names are dropped on load', () => {
  const records = [
    '"__proto__":{"stars":3,"bestScore":50}', '"":{"stars":1,"bestScore":1}', `"${'x'.repeat(65)}":{"stars":1,"bestScore":1}`,
    '"barrow-1":{"stars":2,"bestScore":700.4}', '"constructor":{"stars":1,"bestScore":-20}', '"bad":7',
  ];
  const text = `{"v":1,"missions":{${records.join(',')}}}`;
  const loaded = loadSave(memoryStorage({ [SAVE_KEY]: text }));
  assert.equal(loaded.status, 'loaded');
  assertValidSave(loaded.save, 'odd mission names');
  assert.deepEqual(Object.keys(loaded.save.missions).sort(), ['barrow-1', 'constructor']);
  assert.deepEqual(loaded.save.missions['barrow-1'], { stars: 2, bestScore: 700 });
  assert.deepEqual(Object.getOwnPropertyDescriptor(loaded.save.missions, 'constructor').value, { stars: 1, bestScore: -20 }, 'a score can be below zero');
  assert.equal(loaded.save.missions.stars, undefined, 'nothing reached the prototype');
  assert.equal(Object.getPrototypeOf(loaded.save.missions), Object.prototype);
  assert.equal({}.stars, undefined);
});

test('save: talents that break the rules are refunded on load', () => {
  const base = newSave();
  const cheat = (talents, level = 5) => ({ ...base, characters: { ...base.characters, fletcher: { ...base.characters.fletcher, level, talents } } });
  assert.deepEqual(sanitizeSave(cheat({ squint: 3, holdYourBreath: 1 })).characters.fletcher.talents, { squint: 3, holdYourBreath: 1 }, 'a legal build is kept');
  assert.deepEqual(sanitizeSave(cheat({ squint: 3, holdYourBreath: 3 })).characters.fletcher.talents, {}, 'more points than levels');
  assert.deepEqual(sanitizeSave(cheat({ straightThrough: 1 })).characters.fletcher.talents, {}, 'a capstone with nothing under it');
  assert.deepEqual(sanitizeSave(cheat({ squint: 1.9, holdYourBreath: 0 })).characters.fletcher.talents, { squint: 1 });
});

test('save: fuzzed saves load without throwing', () => {
  const good = JSON.stringify(playedSave());
  const rng = createRng(2026);
  const junk = [null, 0, -1, 1e308, 'x', '', true, [], {}, [1, 2], { a: 1 }, '__proto__', 'constructor', 3.7, -0, '9'.repeat(30)];
  const paths = [];
  const walk = (node, path) => {
    if (node && typeof node === 'object') for (const key of Object.keys(node)) { paths.push([...path, key]); walk(node[key], [...path, key]); }
  };
  walk(JSON.parse(good), []);
  let loadedCount = 0;
  for (let n = 0; n < 400; n++) {
    const copy = JSON.parse(good);
    const edits = 1 + rng.int(0, 5);
    for (let e = 0; e < edits; e++) {
      const path = rng.pick(paths);
      let node = copy;
      for (const key of path.slice(0, -1)) node = node && typeof node === 'object' ? node[key] : undefined;
      if (!node || typeof node !== 'object') continue;
      const key = path[path.length - 1];
      if (rng.chance(0.25)) delete node[key]; else node[key] = rng.pick(junk);
    }
    const text = JSON.stringify(copy);
    let loaded;
    assert.doesNotThrow(() => { loaded = loadSave(memoryStorage({ [SAVE_KEY]: text })); }, `fuzz ${n}`);
    assertValidSave(loaded.save, `fuzz ${n}`);
    if (loaded.status === 'loaded') loadedCount += 1;
    // What loads can be stored, exported and brought back unchanged.
    const again = importSave(exportSave(loaded.save));
    assert.equal(again.ok, true, `fuzz ${n} exports`);
    assert.deepEqual(again.save, loaded.save, `fuzz ${n} round-trips`);
  }
  assert.ok(loadedCount > 300, `${loadedCount} of 400 fuzzed saves were repaired rather than refused`);
});

test('save: importing garbage never throws and says what is wrong', () => {
  const good = exportSave(playedSave());
  const [prefix, body, sum] = good.split('.');
  const reseal = (text) => `BB1.${text}.${hash32(text).toString(36)}`;
  const b64 = (text) => Buffer.from(text, 'utf8').toString('base64url');
  const cases = {
    'not-a-code': [null, undefined, 42, {}, [], true, 'hello', 'BB1', 'BB1..', `${prefix}.${body}`, `XX1.${body}.${sum}`, `BB1.${body}!.${sum}`, good.replace(/\./g, ':')],
    empty: ['', '   \n\t '],
    checksum: [
      `${prefix}.${body}.zzzzzz`, `${prefix}.${body.slice(0, -4)}.${sum}`, `${prefix}.${body}${body}.${sum}`,
      `${prefix}.${body.slice(0, 50)}${body[50] === 'A' ? 'B' : 'A'}${body.slice(51)}.${sum}`,
    ],
    'unknown-format': [`BB2.${body}.${sum}`, `BB999.${body}.${sum}`],
    unreadable: [
      reseal('AAAA'), reseal('A'), reseal(b64('not json')), reseal(b64('[]')), reseal(b64('null')), reseal(b64('"text"')), reseal(b64('{}')),
      reseal(b64('{"s":7,"c":8}')), reseal(b64(`[${'['.repeat(20000)}`)),
    ],
  };
  for (const [error, codes] of Object.entries(cases)) {
    for (const code of codes) {
      let result;
      assert.doesNotThrow(() => { result = importSave(code); }, String(code).slice(0, 40));
      assert.deepEqual([result.ok, result.save, result.error], [false, null, error], `${String(code).slice(0, 40)} is refused as ${error}`);
    }
  }
  // A payload that is a save in shape but junk inside is repaired, exactly as a stored save would be.
  const odd = importSave(reseal(b64('{"v":1,"g":"lots","s":[["i1","excalibur",0,1,"Sword",[]],["i2","shortbow",9,1,"Bow",["nope",1]]],"c":{"fletcher":[99,-1,{"squint":9},[]]}}')));
  assert.equal(odd.ok, true);
  assertValidSave(odd.save, 'an odd import');
  assert.equal(odd.save.characters.fletcher.level, 30);
  // Random text of every sort.
  const rng = createRng(5);
  const alphabet = 'ABab01-_. BB1\n{}[]"';
  for (let n = 0; n < 500; n++) {
    let text = '';
    for (let i = rng.int(0, 60); i > 0; i--) text += alphabet[rng.int(0, alphabet.length - 1)];
    assert.doesNotThrow(() => importSave(text));
    assert.equal(importSave(text).ok, false, JSON.stringify(text));
  }
  assert.equal(importSave('x'.repeat(5000000)).ok, false, 'an absurdly long text is refused quickly');
});

test('save: exporting something that is not a save gives an empty code', () => {
  for (const nothing of [null, undefined, 42, 'save', []]) {
    assert.doesNotThrow(() => exportSave(nothing));
    assert.equal(exportSave(nothing), '');
  }
  assert.equal(importSave(exportSave(null)).error, 'empty');
});

// ------------------------------------------------------------------------------------------------ migration

test('save: the version field and the migration hook bring an old save forward', () => {
  assert.equal(SAVE_VERSION, 1);
  assert.deepEqual(Object.keys(MIGRATIONS), [], 'version 1 is the first format: nothing to migrate from yet');
  // A release before this one might have kept coins under another name and had no settings.
  const current = playedSave();
  const { gold, settings, ...rest } = current;
  const old = { ...rest, v: 0, coins: gold };
  const migrations = { 0: (save) => { const { coins, ...others } = save; return { ...others, gold: coins * 2, settings: { migrated: true } }; } };

  const direct = migrateSave(old, migrations);
  assert.equal(direct.ok, true);
  assert.equal(direct.data.v, 1);
  assert.equal(direct.data.gold, gold * 2);

  const storage = memoryStorage({ [SAVE_KEY]: JSON.stringify(old) });
  const loaded = loadSave(storage, { migrations });
  assert.equal(loaded.status, 'loaded');
  assertValidSave(loaded.save, 'migrated');
  assert.deepEqual(loaded.save, { ...current, gold: gold * 2, settings: { migrated: true } }, 'everything else is carried over');

  // Without a migration for that version the save is not guessed at, and not lost either.
  const stuck = loadSave(storage);
  assert.deepEqual([stuck.status, stuck.error], ['unreadable', 'no-migration']);
  assert.equal(storage.data.get(BACKUP_KEY), JSON.stringify(old));
  assert.equal(storage.data.get(SAVE_KEY), JSON.stringify(old));
});

test('save: migrations run in order, one version at a time', () => {
  const steps = [];
  const migrations = {
    0: (save) => { steps.push(save.v); return { ...save, a: 1 }; },
    1: (save) => { steps.push(save.v); return { ...save, b: save.a + 1 }; },
    2: (save) => { steps.push(save.v); return { ...save, c: save.b + 1 }; },
  };
  const out = migrateSave({ v: 0 }, migrations, 3);
  assert.deepEqual(out, { ok: true, data: { v: 3, a: 1, b: 2, c: 3 }, error: null });
  assert.deepEqual(steps, [0, 1, 2], 'each step is handed a save of its own version');
  assert.deepEqual(migrateSave({ v: 2, b: 5 }, migrations, 3).data, { v: 3, b: 5, c: 6 }, 'a newer save starts further along');
  assert.deepEqual(migrateSave({ v: 3, z: 1 }, migrations, 3), { ok: true, data: { v: 3, z: 1 }, error: null }, 'a current save is left alone');

  assert.equal(migrateSave({ v: 4 }, migrations, 3).error, 'newer-version');
  assert.equal(migrateSave({ v: 0 }, { 0: migrations[0] }, 3).error, 'no-migration');
  assert.equal(migrateSave({ v: 0 }, { 0: () => { throw new Error('bug'); } }, 1).error, 'migration-failed');
  assert.equal(migrateSave({ v: 0 }, { 0: () => 'oops' }, 1).error, 'migration-failed');
  for (const junk of [null, 7, 'save', [], {}, { v: '1' }, { v: 1.5 }, { v: -1 }]) assert.equal(migrateSave(junk, migrations, 3).ok, false);
  assert.equal(migrateSave({ v: 'toString' }, migrations, 3).error, 'not-a-save');
});

test('save: a save from a newer release is refused, kept aside and not overwritten', () => {
  const future = JSON.stringify({ ...newSave(), v: SAVE_VERSION + 1, gold: 777, somethingNew: [1, 2, 3] });
  const storage = memoryStorage({ [SAVE_KEY]: future });
  const loaded = loadSave(storage);
  assert.deepEqual([loaded.status, loaded.error], ['unreadable', 'newer-version']);
  assert.equal(storage.data.get(SAVE_KEY), future);
  assert.equal(storage.data.get(BACKUP_KEY), future);
});

test('save: an exported code from an old release imports through the same migrations', () => {
  // Codes carry the save's version inside them, so the hook covers imports too.
  const current = playedSave();
  const code = exportSave(current);
  const again = importSave(code, { migrations: { 0: () => { throw new Error('never called for a current save'); } } });
  assert.equal(again.ok, true);
  assert.deepEqual(again.save, current);
});

test('saves: a bonus to shoving, from when there was such a thing, is knockback now, and no more of it than anybody can find', () => {
  const old = sanitizeItem({ uid: 'i1', base: 'ringmail', rarity: 1, ilvl: 8, affixes: [{ id: 'shove', value: 0.9 }], name: 'Burly Ring Mail' });
  assert.equal(old.name, 'Burly Ring Mail');
  assert.equal(old.affixes[0].value, affixRange(AFFIX_BY_ID.shove, MAX_LEVEL).max);
  assert.deepEqual(affixMods(AFFIX_BY_ID.shove, old.affixes[0].value, old.slot).map((m) => m.stat), ['primary.knockback']);
});
