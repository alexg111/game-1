// What a weapon is stays what it is: whatever makes one strike more of them at once is hard to come by, and has its price; and no plain weapon is quick, heavy and for several at once.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/shared/rng.js';
import { AFFIXES, AFFIX_BY_ID } from '../src/data/affixes.js';
import { BASES, BASE_BY_ID } from '../src/data/items.js';
import { CLASSES, CLASS_IDS } from '../src/data/classes.js';
import { ENEMIES } from '../src/data/enemies.js';
import { TALENT_TREES } from '../src/data/talents.js';
import { describeItem, generateItem } from '../src/game/items.js';
import { affixRange, shotDamage, shotRate, weaponDps } from '../src/game/modifiers.js';
import { computeHeroStats } from '../src/game/stats.js';

/** What makes a weapon strike more of them at once than it does by itself. */
const WIDENS = new Set(['primary.count', 'primary.pierce', 'primary.ricochet', 'primary.hops', 'primary.blastRadius', 'primary.grow', 'primary.trail.radius']);
const widens = (mods) => mods.some((mod) => WIDENS.has(mod.stat));
const UNIQUE = AFFIXES.filter((affix) => affix.unique);

test('tradeoffs: a rolled bonus that strikes more of them is a unique one, and costs attack speed', () => {
  assert.deepEqual(AFFIXES.filter((affix) => widens(affix.mods)).map((affix) => affix.id), UNIQUE.map((affix) => affix.id));
  assert.deepEqual(UNIQUE.map((affix) => affix.id), ['extraProjectile', 'pierce', 'ricochet']);
  for (const { id, mods, slots } of UNIQUE) {
    const price = mods.find((mod) => mod.stat === 'attackSpeed');
    assert.ok(price && price.op === 'pct' && price.value <= -0.05, `${id}: ${price && price.value}`);
    assert.deepEqual(slots, ['primary'], id);
  }
});

test('tradeoffs: a unique bonus is on nothing below an epic, never one of two, and on about one epic weapon in seven', () => {
  const rng = createRng(4);
  const uniques = (item) => item.affixes.filter((a) => AFFIX_BY_ID[a.id].unique).length;
  const made = (rarity) => Array.from({ length: 4000 }, () => generateItem({ ilvl: 20, classId: 'fletcher', rng, slot: 'primary', rarity }));
  for (const rarity of [1, 2]) assert.ok(made(rarity).every((item) => uniques(item) === 0), `rarity ${rarity}`);
  for (const rarity of [3, 4]) {
    const all = made(rarity).map(uniques);
    const share = all.filter((n) => n === 1).length / all.length;
    assert.ok(Math.max(...all) === 1 && share > 0.08 && share < 0.2, `rarity ${rarity}: ${(100 * share).toFixed(1)}%`);
  }
});

test('tradeoffs: a unique bonus is never one that does nothing for the weapon it is on', () => {
  for (const { id, weapon: w, classId } of BASES.filter((b) => b.slot === 'primary')) {
    for (const affix of UNIQUE.filter((a) => !a.fits || a.fits(w))) {
      if (affix.id === 'pierce') assert.ok(w.path === 'swing' || w.blastRadius === 0, `${id} bursts on the first it meets`);
      if (affix.id === 'pierce') assert.ok(w.pierce < 9, `${id} goes through everybody as it is`);
      if (affix.id === 'ricochet') assert.ok(w.blastRadius === 0 && (w.path === 'straight' || w.path === 'arc'), id);
      const stash = [{ uid: 'primary', base: id, ilvl: 20, rarity: 3, affixes: [{ id: affix.id, value: affix.max }] }];
      const { primary } = computeHeroStats({ classId: classId || 'warden', level: 20, xp: 0, talents: {}, equipped: { primary: 'primary' } }, { stash });
      assert.ok(primary[affix.mods[0].stat.slice('primary.'.length)] > w[affix.mods[0].stat.slice('primary.'.length)], `${affix.id} on ${id}`);
    }
  }
});

test('tradeoffs: the card says what a unique bonus does where it says what a legendary does, with its price', () => {
  const card = describeItem({ base: 'shortbow', rarity: 3, ilvl: 20, name: 'Thorough Shortbow', affixes: [{ id: 'damage', value: 0.2 }, { id: 'pierce', value: 2 }] });
  assert.match(card.power, /^Pierces 2 more enemies.*\. -\d+% attack speed$/);
  assert.ok(card.lines.includes('+20% damage') && !card.lines.some((line) => /Pierces|attack speed/.test(line)));
  assert.equal(describeItem({ base: 'shortbow', rarity: 1, ilvl: 20, affixes: [{ id: 'damage', value: 0.2 }] }).power, null);
});

test('tradeoffs: of the talents only the last of a branch makes a weapon strike more of them', () => {
  for (const branch of Object.values(TALENT_TREES).flat()) {
    for (const talent of branch.talents.slice(0, 4)) assert.ok(!widens(talent.mods), `${talent.id} is one of the first four of ${branch.id}`);
  }
});

// ---- the weapons themselves: how quick, how heavy, and how many at once. A plain one is good at two of those at most, and what is quick and for several is
// soft on each of them. (What is stronger than plain is a matter of its bonuses, and of what a legendary does.)

const PRIMARIES = BASES.filter((b) => b.slot === 'primary');
const BLAST = 60; // px: a blast from here on is one for several
const WIDE = 25; // degrees: and so is a handful spread this wide. What is closer together is one body's
const QUICK = 2.9; // blows a second
const HEAVY = 0.35; // of a foot soldier's health, at one blow
const SEVERAL = 3; // of them at once
/** How many a weapon strikes with one blow, by what it is. */
const atOnce = (w) => (w.path === 'ring' || w.path === 'shaft' || w.blastRadius >= BLAST ? 5
  : w.path === 'held' || (w.seek > 0 && w.again > 0) ? 2 // whoever is where it is
    : Math.max(w.spread >= WIDE ? w.count : 1, 1 + w.pierce + (w.mode === 'charge' ? 3 : 0), 1 + w.hops, w.trail && w.trail.radius >= BLAST ? 5 : 1, w.element === 'storm' && w.elementPower >= 1 ? 4 : 1));
/** One blow of it to each of them, as a share of a foot soldier's health. */
const blow = (w) => shotDamage(w) / (w.spread >= WIDE ? w.count : 1) / ENEMIES.rusher.health;
/** What it does a second to one of those it strikes; of something to run at people with, half of what it does at a run. */
const toEach = (w) => (weaponDps(w) / (w.spread >= WIDE ? w.count : 1)) * (w.path === 'lance' ? 0.5 : 1);
/** So many blows a second, and so soft, that it is a stream and not a row of blows: a spray, a beam, a barrow that is pushed along. */
const isStream = (w) => shotRate(w) >= 6 && blow(w) <= 0.1;

test('tradeoffs: nothing plain is both quick and heavy, and what is quick and strikes several is soft on each of them', () => {
  for (const { id, weapon: w } of PRIMARIES.filter((b) => b.weapon.path !== 'strew')) { // (what is strewn about waits for somebody, however quickly it was put there)
    const said = `${id}: ${shotRate(w).toFixed(1)} a second, ${(100 * blow(w)).toFixed(0)}% of a foot soldier each, ${atOnce(w)} at once`;
    if (blow(w) >= HEAVY) assert.ok(shotRate(w) <= 1.6, said);
    if (shotRate(w) >= QUICK) assert.ok(blow(w) <= 0.25, said);
    if (shotRate(w) >= QUICK && atOnce(w) >= SEVERAL) assert.ok(blow(w) <= 0.21, said);
  }
});

test('tradeoffs: a stream is softer still on each of several: half or so of what the best of its class does to one', () => {
  for (const classId of CLASS_IDS) {
    const mine = PRIMARIES.filter((b) => b.classId === classId).map((b) => b.weapon);
    const best = Math.max(...mine.filter((w) => atOnce(w) < SEVERAL).map(toEach));
    for (const w of mine.filter((w) => isStream(w) && atOnce(w) >= SEVERAL)) assert.ok(toEach(w) <= 0.6 * best, `${w.id}: ${toEach(w).toFixed(0)} a second to each, against ${best.toFixed(0)}`);
  }
});

test('tradeoffs: every class has a quick one, a heavy one and one for a crowd, and against one alone nothing for a crowd is the best there is', () => {
  for (const classId of CLASS_IDS) {
    const mine = PRIMARIES.filter((b) => b.classId === classId).map((b) => b.weapon);
    assert.ok(mine.some((w) => shotRate(w) >= 2.3 && !isStream(w)) && mine.some((w) => blow(w) >= HEAVY) && mine.some((w) => atOnce(w) >= 5), classId);
    const best = mine.reduce((a, b) => (toEach(b) > toEach(a) ? b : a));
    assert.ok(atOnce(best) < SEVERAL, `${classId}: ${best.id}`);
  }
});

test('tradeoffs: nobody starts quick: three or four attacks a second at the most, and seven or so once everything has gone into it', () => {
  for (const { id, weapon: w } of PRIMARIES) if (!isStream(w)) assert.ok(shotRate(w) <= 3.8, `${id}: ${shotRate(w).toFixed(1)} a second`);
  for (const classId of CLASS_IDS) assert.ok(shotRate(BASE_BY_ID[CLASSES[classId].starterPrimary].weapon) <= 3.1, `a ${classId} to begin with`);
  const speed = { id: 'attackSpeed', value: affixRange(AFFIX_BY_ID.attackSpeed, 30).max };
  for (const [classId, id] of [['fletcher', 'shortbow'], ['fletcher', 'breadknives'], ['reaver', 'handaxe'], ['hexer', 'tuningfork']]) {
    const worn = [['primary', id], ['trinket1', 'magpiering'], ['trinket2', 'larderkey']];
    const talents = Object.fromEntries(TALENT_TREES[classId].flatMap((b) => b.talents).filter((t) => t.mods.some((m) => m.stat === 'attackSpeed')).map((t) => [t.id, t.maxRank]));
    const { primary } = computeHeroStats({ classId, level: 30, xp: 0, talents, equipped: Object.fromEntries(worn.map(([slot]) => [slot, slot])) }, { stash: worn.map(([uid, base]) => ({ uid, base, ilvl: 30, rarity: 3, affixes: [speed] })) });
    const rate = shotRate(primary);
    assert.ok(rate >= 5 && rate <= 10, `${classId}, ${id}: ${rate.toFixed(1)} a second`);
  }
});
