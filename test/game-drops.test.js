// The drop roller: what one hero gets from one death, and the chest at the end of a mission.
// What an enemy pays is read from src/data/enemies.js, which the simulation task owns and may retune, so these
// tests compare the roller with that data instead of with numbers written here.
import test from 'node:test';
import assert from 'node:assert/strict';
import { RARITY } from '../src/shared/contracts.js';
import { rewardScale } from '../src/shared/scaling.js';
import { ENEMIES, SPAWNER } from '../src/data/enemies.js';
import { BASE_BY_ID } from '../src/data/items.js';
import { AFFIX_COUNT } from '../src/game/items.js';
import * as dropsModule from '../src/game/drops.js';
import {
  CHAMPION_RARITY_FLOOR, CHAMPION_REWARD_MULT, CHARGE_CHANCE, ELITE_RARITY_FLOOR, ELITE_REWARD_MULT, GEAR_CHANCE,
  KEY_CHANCE, LOCKED_RARITY_FLOOR, createDropRoller, rollMissionChest,
} from '../src/game/drops.js';

const KINDS = ['rusher', 'shooter', 'flyer', 'burster', 'brute', 'support', 'thief'];
const NOTHING = { gold: 0, xp: 0, food: false, charge: false, key: false, items: [] };
/** What the enemy data says a kind is worth at level 1. */
const worth = (type) => (type === 'spawner' ? SPAWNER : ENEMIES[type]);

let seq = 0;
/** A DeathInfo as the horde side reports it. */
function death(type, over = {}) {
  seq += 1;
  return {
    seq, enemyId: seq, type, elite: null, x: 100, y: 600, killerId: 'h1', cause: 'hit', level: 1, rewarded: true,
    element: null, power: 0, champion: false, ...over,
  };
}
/** The context the hero side passes: seed is unique per (death, hero). */
function ctx(seed, over = {}) {
  return { heroId: 'h1', classId: 'fletcher', fervorStep: 0, goldFind: 1, xpGain: 1, foodFind: 1, seed, ...over };
}
/** Roll `n` deaths of one kind with seeds 1..n and return the drops. */
function rollMany(n, type, deathOver = {}, ctxOver = {}, roller = createDropRoller({ missionLevel: 1, classId: 'fletcher' })) {
  const out = [];
  for (let i = 1; i <= n; i++) out.push(roller(death(type, deathOver), ctx(i * 7919, ctxOver)));
  return out;
}
const sum = (drops, key) => drops.reduce((total, d) => total + d[key], 0);
const rate = (drops, fn) => drops.filter(fn).length / drops.length;

/**
 * Every one of `drops` pays `gold` and `xp` rounded up or down, and on average pays exactly that. A whole
 * number is paid exactly every time; the allowance on the average is five standard errors of the rounding.
 */
function assertPays(drops, gold, xp, what) {
  for (const [key, want] of [['gold', gold], ['xp', xp]]) {
    const low = Math.floor(want + 1e-9);
    const high = Math.ceil(want - 1e-9);
    for (const d of drops) assert.ok(d[key] === low || d[key] === high, `${what}: ${d[key]} ${key}, where ${want} is due`);
    const mean = sum(drops, key) / drops.length;
    const allowance = low === high ? 1e-9 : 2.5 / Math.sqrt(drops.length);
    assert.ok(Math.abs(mean - want) <= allowance, `${what}: ${key} averages ${mean.toFixed(3)}, where ${want} is due`);
  }
}

test('drops: a drop has the contract\'s shape, in whole coins and whole XP', () => {
  const roll = createDropRoller({ missionLevel: 1, classId: 'fletcher' });
  for (const type of [...KINDS, 'spawner']) {
    for (let i = 0; i < 200; i++) {
      const d = roll(death(type, { elite: i % 5 === 0 && type !== 'spawner' ? 'molten' : null, champion: i % 7 === 0 }), ctx(i + 1, { fervorStep: i % 6 }));
      assert.deepEqual(Object.keys(d).sort(), ['charge', 'food', 'gold', 'items', 'key', 'xp']);
      assert.ok(Number.isInteger(d.gold) && d.gold >= 0, `gold ${d.gold}`);
      assert.ok(Number.isInteger(d.xp) && d.xp >= 0, `xp ${d.xp}`);
      assert.equal(typeof d.food, 'boolean');
      assert.equal(typeof d.charge, 'boolean');
      assert.equal(typeof d.key, 'boolean');
      assert.ok(Array.isArray(d.items) && d.items.length <= 1);
    }
  }
});

test('drops: gold and XP are what the enemy data says, and nowhere else', () => {
  for (const type of [...KINDS, 'spawner']) {
    const data = worth(type);
    assert.ok(Number.isFinite(data.gold) && data.gold > 0 && Number.isFinite(data.xp) && data.xp > 0, `${type} is worth something in data/enemies.js`);
    assertPays(rollMany(1500, type), data.gold, data.xp, type);
  }
  assert.equal(dropsModule.GOLD_BY_TYPE, undefined, 'the roller keeps no table of its own');
  assert.equal(dropsModule.XP_BY_TYPE, undefined);
});

test('drops: elites are worth five times as much', () => {
  assert.equal(ELITE_REWARD_MULT, 5);
  for (const [type, mod] of [['brute', 'shielded'], ['shooter', 'hasted'], ['rusher', 'leeching']]) {
    assertPays(rollMany(1500, type, { elite: mod }), 5 * worth(type).gold, 5 * worth(type).xp, `elite ${type}`);
  }
});

test('drops: a champion pays five times its kind, and always leaves one piece of gear that is at least rare', () => {
  assert.equal(CHAMPION_REWARD_MULT, 5);
  assert.equal(CHAMPION_RARITY_FLOOR, 2);
  const champions = rollMany(3000, 'brute', { champion: true });
  assertPays(champions, 5 * ENEMIES.brute.gold, 5 * ENEMIES.brute.xp, 'champion brute');
  assert.ok(champions.every((d) => d.items.length === 1), 'one piece of gear every time');
  assert.ok(champions.every((d) => d.items[0].rarity >= 2), 'never less than rare');
  assert.ok(champions.some((d) => d.items[0].rarity === 2) && champions.some((d) => d.items[0].rarity === 3), 'rare or epic');
  const share = rate(champions, (d) => d.items[0].rarity === 3);
  assert.ok(Math.abs(share - 0.05) < 0.02, `an epic about one time in twenty: ${(share * 100).toFixed(1)}%`);
  for (const d of champions.slice(0, 200)) assert.equal(d.items[0].affixes.length, AFFIX_COUNT[d.items[0].rarity]);
  // Any kind of enemy can be the champion, and it is worth as much as a brute at least.
  assertPays(rollMany(1500, 'rusher', { champion: true }), 5 * ENEMIES.brute.gold, 5 * ENEMIES.brute.xp, 'champion rusher');
  // A champion gets no heavy charge for being one: that is the elites' and the spawners' business.
  const charges = rate(rollMany(30000, 'brute', { champion: true }), (d) => d.charge);
  assert.ok(Math.abs(charges - CHARGE_CHANCE.common) < 0.003, `charge from ${(charges * 100).toFixed(2)}% of champions`);
});

test('drops: a champion that is also an elite pays for both, and still leaves one item', () => {
  const both = rollMany(1500, 'brute', { champion: true, elite: 'molten' });
  assertPays(both, 25 * ENEMIES.brute.gold, 25 * ENEMIES.brute.xp, 'elite champion');
  assert.ok(both.every((d) => d.items.length === 1 && d.items[0].rarity >= 2), 'one item, at least rare');
  assert.ok(both.every((d) => d.charge), 'and the elite\'s heavy charge');
  // A champion whose second death is not rewarded pays nothing, like anyone else.
  assert.deepEqual(rollMany(50, 'brute', { champion: true, rewarded: false }), Array(50).fill(NOTHING));
});

test('drops: a spawner is never an elite or a champion, whatever it is flagged as', () => {
  assertPays(rollMany(600, 'spawner', { elite: 'molten', champion: true }), SPAWNER.gold, SPAWNER.xp, 'flagged spawner');
  const gear = rate(rollMany(6000, 'spawner', { elite: 'molten', champion: true }), (d) => d.items.length === 1);
  assert.ok(Math.abs(gear - 1 / 3) < 0.03, 'and it keeps a spawner\'s odds');
});

test('drops: rewards scale with enemy level, Fervor and the hero\'s finds', () => {
  const { gold, xp } = ENEMIES.brute;
  const brute = (deathOver, ctxOver) => rollMany(1500, 'brute', deathOver, ctxOver);
  assert.equal(rewardScale(11), 2.5);
  assertPays(brute({ level: 11 }), gold * 2.5, xp * 2.5, 'a level-11 brute');
  for (let step = 0; step <= 5; step++) {
    assertPays(brute({}, { fervorStep: step }), gold * (1 + 0.25 * step), xp * (1 + 0.25 * step), `Fervor step ${step}`);
  }
  assertPays(brute({}, { goldFind: 1.5 }), gold * 1.5, xp, 'gold find is gold only');
  assertPays(brute({}, { xpGain: 1.5 }), gold, xp * 1.5, 'XP gain is XP only');
  assertPays(brute({ level: 11, elite: 'molten' }, { fervorStep: 2, goldFind: 1.2, xpGain: 1.4 }),
    gold * 5 * 2.5 * 1.5 * 1.2, xp * 5 * 2.5 * 1.5 * 1.4, 'everything multiplies');
  // The enemy's own level decides, not the mission's.
  const deep = createDropRoller({ missionLevel: 30, classId: 'fletcher' });
  assertPays(rollMany(1500, 'brute', { level: 1 }, {}, deep), gold, xp, 'a level-1 brute in a level-30 mission');
  const levelless = [];
  for (let i = 1; i <= 1500; i++) {
    const noLevel = death('brute');
    delete noLevel.level;
    levelless.push(deep(noLevel, ctx(i)));
  }
  assertPays(levelless, gold * rewardScale(30), xp * rewardScale(30), 'a death without a level uses the mission\'s');
});

test('drops: fractions are rounded up or down by chance, so averages stay exact', () => {
  for (const type of ['rusher', 'shooter']) {
    for (let step = 0; step <= 5; step++) {
      const scale = 1 + 0.25 * step;
      assertPays(rollMany(6000, type, {}, { fervorStep: step }), worth(type).gold * scale, worth(type).xp * scale, `${type} at Fervor step ${step}`);
    }
  }
  // A coin and a half is one coin or two, never none and never three.
  const odd = rollMany(4000, 'shooter', {}, { goldFind: 1.5 / ENEMIES.shooter.gold });
  assert.ok(odd.every((d) => d.gold === 1 || d.gold === 2));
  assert.ok(odd.some((d) => d.gold === 1) && odd.some((d) => d.gold === 2));
});

test('drops: a death that is not rewarded gives nothing at all', () => {
  const roll = createDropRoller({ missionLevel: 5, classId: 'reaver' });
  for (const type of [...KINDS, 'spawner', 'pile']) {
    for (let i = 1; i <= 300; i++) {
      const d = roll(death(type, { rewarded: false, elite: i % 2 ? 'molten' : null, champion: i % 3 === 0, level: 5 }), ctx(i, { fervorStep: 5, goldFind: 3, xpGain: 3, foodFind: 3 }));
      assert.deepEqual(d, NOTHING);
    }
  }
});

test('drops: a bone pile pays nothing, and a kind the enemy data does not know pays like a rusher', () => {
  for (const d of rollMany(300, 'pile')) assert.deepEqual(d, NOTHING);
  for (const d of rollMany(300, 'pile', { elite: 'molten', champion: true })) assert.deepEqual(d, NOTHING);
  for (const type of ['stranger', 'constructor', 'toString', '__proto__', undefined]) {
    assertPays(rollMany(1500, type), ENEMIES.rusher.gold, ENEMIES.rusher.xp, `unknown kind ${type}`);
  }
});

test('drops: one elite in four has a key on it, and nobody else has', () => {
  assert.equal(KEY_CHANCE, 1 / 4);
  const share = rate(rollMany(6000, 'rusher', { elite: 'hasted' }), (d) => d.key);
  assert.ok(Math.abs(share - KEY_CHANCE) < 0.03, `${share}`);
  for (const type of [...KINDS, 'spawner']) assert.equal(rate(rollMany(400, type), (d) => d.key), 0, type);
  assert.equal(rate(rollMany(400, 'brute', { champion: true }), (d) => d.key), 0);
});

test('drops: a locked chest holds two or three items at the mission\'s level, one of them rare or better, and no gold', () => {
  assert.equal(RARITY[LOCKED_RARITY_FLOOR], 'rare');
  const chests = rollMany(2000, 'chest', { level: 7 }, { fervorStep: 5, goldFind: 3 });
  for (const d of chests) {
    assert.deepEqual({ ...d, items: [] }, NOTHING);
    assert.ok(d.items.length === 2 || d.items.length === 3, `${d.items.length} items`);
    assert.ok(d.items.some((it) => it.rarity >= LOCKED_RARITY_FLOOR));
    assert.ok(d.items.every((it) => it.ilvl === 7));
    assert.equal(new Set(d.items.map((it) => it.uid)).size, d.items.length);
  }
  const three = rate(chests, (d) => d.items.length === 3);
  assert.ok(Math.abs(three - 0.5) < 0.05, `${three} of them hold three`);
  assert.ok(rate(chests, (d) => d.items.at(-1).rarity === 0) > 0.4, 'the others are whatever they are');
  assert.deepEqual(rollMany(3, 'chest'), rollMany(3, 'chest'), 'and a seed always holds the same');
});

test('drops: the same death and seed always roll the same drops', () => {
  const a = createDropRoller({ missionLevel: 3, classId: 'fletcher' });
  const b = createDropRoller({ missionLevel: 3, classId: 'fletcher' });
  const deaths = [];
  for (let i = 0; i < 400; i++) {
    deaths.push(death(['rusher', 'shooter', 'brute', 'spawner'][i % 4], { level: 3, elite: i % 9 === 0 ? 'splitting' : null, champion: i % 50 === 0 }));
  }
  const forward = deaths.map((d, i) => a(d, ctx(1000 + i, { fervorStep: i % 6 })));
  const backward = deaths.map((d, i) => [i, d]).reverse().map(([i, d]) => b(d, ctx(1000 + i, { fervorStep: i % 6 }))).reverse();
  assert.deepEqual(forward, backward, 'the roller keeps no state: order does not matter');
  assert.deepEqual(forward, deaths.map((d, i) => a(d, ctx(1000 + i, { fervorStep: i % 6 }))), 'rolling again changes nothing');
  const other = deaths.map((d, i) => a(d, ctx(5000 + i, { fervorStep: i % 6 })));
  assert.notDeepEqual(forward, other, 'another hero, with other seeds, gets other drops');
  assert.ok(forward.some((d) => d.items.length > 0));
});

test('drops: everything is rolled from the seed in the context', () => {
  const roll = createDropRoller({ missionLevel: 1, classId: 'fletcher' });
  // Each hero has their own seed for the same death, and so their own luck.
  const deaths = [];
  for (let i = 0; i < 600; i++) deaths.push(death('rusher', { elite: i % 3 === 0 ? 'hasted' : null }));
  const luck = (d) => [d.gold, d.xp, d.food, d.charge, d.items.map((item) => `${item.base}/${item.rarity}`).join()];
  const luckOf = (firstSeed) => deaths.map((d, i) => luck(roll(d, ctx(firstSeed + i))));
  assert.deepEqual(luckOf(1), luckOf(1));
  assert.notDeepEqual(luckOf(1), luckOf(100000), 'two heroes do not find the same things');
  // And nothing else about the death is used as a source of chance.
  for (let seed = 1; seed <= 200; seed++) {
    const first = roll(death('rusher', { elite: 'molten', x: 5, y: 9, killerId: 'h1', element: 'fire', power: 2 }), ctx(seed));
    const second = roll(death('rusher', { elite: 'molten', x: 900, y: 40, killerId: 'h2', element: null, power: 0 }), ctx(seed));
    assert.deepEqual(first, second, 'the same seed gives the same drops whatever the death\'s number, place or killing blow');
  }
  // Without a seed the death's own number and the hero's id stand in, so drops still differ and still repeat.
  const unseeded = (heroId) => deaths.map((d) => luck(roll(d, { heroId, classId: 'fletcher', fervorStep: 0 })));
  assert.deepEqual(unseeded('h1'), unseeded('h1'));
  assert.notDeepEqual(unseeded('h1'), unseeded('h2'));
});

test('drops: food drops 4.5% of the time, times food find', () => {
  const plain = rate(rollMany(40000, 'rusher'), (d) => d.food);
  assert.ok(Math.abs(plain - 0.045) < 0.005, `food from ${(plain * 100).toFixed(2)}% of deaths`);
  const hungry = rate(rollMany(40000, 'rusher', {}, { foodFind: 2 }), (d) => d.food);
  assert.ok(Math.abs(hungry - 0.09) < 0.008, `with double food find: ${(hungry * 100).toFixed(2)}%`);
});

test('drops: heavy charges come from 3% of deaths, half of spawners and every elite', () => {
  assert.deepEqual({ ...CHARGE_CHANCE }, { common: 0.03, spawner: 0.5, elite: 1 });
  const common = rate(rollMany(60000, 'rusher'), (d) => d.charge);
  assert.ok(Math.abs(common - 0.03) < 0.003, `common: ${(common * 100).toFixed(2)}%`);
  const spawner = rate(rollMany(6000, 'spawner'), (d) => d.charge);
  assert.ok(Math.abs(spawner - 0.5) < 0.03, `spawner: ${(spawner * 100).toFixed(1)}%`);
  assert.equal(rate(rollMany(500, 'flyer', { elite: 'hasted' }), (d) => d.charge), 1);
});

test('drops: gear comes from about 1 common enemy in 40, 1 spawner in 3 and every elite', () => {
  assert.deepEqual({ ...GEAR_CHANCE }, { common: 1 / 40, spawner: 1 / 3, elite: 1 });
  assert.equal(ELITE_RARITY_FLOOR, 1);
  const common = rate(rollMany(120000, 'rusher'), (d) => d.items.length === 1);
  assert.ok(Math.abs(common - 1 / 40) < 0.002, `common: 1 in ${(1 / common).toFixed(0)}`);
  const brutes = rate(rollMany(120000, 'brute'), (d) => d.items.length === 1);
  assert.ok(Math.abs(brutes - 1 / 40) < 0.002, 'a brute that is not an elite is a common enemy');
  const spawner = rate(rollMany(9000, 'spawner'), (d) => d.items.length === 1);
  assert.ok(Math.abs(spawner - 1 / 3) < 0.02, `spawner: ${(spawner * 100).toFixed(1)}%`);
  const elites = rollMany(1000, 'rusher', { elite: 'shielded' });
  assert.equal(rate(elites, (d) => d.items.length === 1), 1);
  assert.ok(elites.every((d) => d.items[0].rarity >= 1), 'an elite\'s item is at least fine');
  assert.ok(elites.some((d) => d.items[0].rarity === 1) && elites.some((d) => d.items[0].rarity >= 2));
});

test('drops: dropped gear is of the death\'s level, mostly for the hero\'s class, with ids that do not clash', () => {
  const roll = createDropRoller({ missionLevel: 4, classId: 'fletcher' });
  const items = [];
  for (let i = 1; i <= 6000; i++) {
    const level = 1 + (i % 30);
    const classId = i % 2 ? 'reaver' : 'fletcher';
    const [item] = roll(death('rusher', { elite: 'molten', level }), ctx(i * 31, { classId })).items;
    assert.equal(item.ilvl, level);
    assert.ok(BASE_BY_ID[item.base]);
    assert.equal(item.affixes.length, AFFIX_COUNT[item.rarity]);
    items.push({ item, classId });
  }
  assert.equal(new Set(items.map(({ item }) => item.uid)).size, items.length, 'every drop has its own id');
  const primaries = items.filter(({ item }) => item.slot === 'primary');
  const own = primaries.filter(({ item, classId }) => item.classId === classId).length / primaries.length;
  assert.ok(Math.abs(own - 0.75) < 0.04, `${(own * 100).toFixed(1)}% of dropped primaries suit the class in the context`);
  // Out-of-range levels are clamped, and a context without a class uses the roller's.
  const reaverRoll = createDropRoller({ missionLevel: 4, classId: 'reaver' });
  assert.equal(reaverRoll(death('rusher', { elite: 'molten', level: 77 }), ctx(1)).items[0].ilvl, 30);
  let reaverPrimaries = 0;
  let total = 0;
  for (let i = 1; i <= 3000; i++) {
    const [item] = reaverRoll(death('rusher', { elite: 'molten' }), ctx(i, { classId: undefined })).items;
    if (item.slot === 'primary') { total += 1; if (item.classId === 'reaver') reaverPrimaries += 1; }
  }
  assert.ok(Math.abs(reaverPrimaries / total - 0.75) < 0.06);
});

test('drops: 10,000 pieces of gear from spawners match the rarity table within 1 percentage point', () => {
  const roll = createDropRoller({ missionLevel: 1, classId: 'fletcher' });
  const counts = [0, 0, 0, 0, 0];
  let total = 0;
  for (let seed = 1; total < 10000; seed++) {
    for (const item of roll(death('spawner'), ctx(seed)).items) {
      counts[item.rarity] += 1;
      total += 1;
    }
  }
  [0.55, 0.28, 0.12, 0.05, 0].forEach((want, rarity) => {
    assert.ok(Math.abs(counts[rarity] / total - want) <= 0.01, `${RARITY[rarity]}: ${(counts[rarity] / total * 100).toFixed(2)}%`);
  });
});

test('drops: gear from common enemies has the same baseline odds, with no floor', () => {
  const roll = createDropRoller({ missionLevel: 1, classId: 'fletcher' });
  const counts = [0, 0, 0, 0, 0];
  let total = 0;
  for (let seed = 1; total < 2500; seed++) {
    for (const item of roll(death(KINDS[seed % KINDS.length]), ctx(seed)).items) {
      counts[item.rarity] += 1;
      total += 1;
    }
  }
  [0.55, 0.28, 0.12, 0.05, 0].forEach((want, rarity) => {
    assert.ok(Math.abs(counts[rarity] / total - want) <= 0.035, `${RARITY[rarity]}: ${(counts[rarity] / total * 100).toFixed(1)}%`);
  });
});

test('drops: a context with holes in it still rolls, with no bonus', () => {
  const roll = createDropRoller({ missionLevel: 2, classId: 'fletcher' });
  const base = ENEMIES.brute.gold * rewardScale(2);
  for (const broken of [undefined, null, {}, { seed: 9, fervorStep: 'high', goldFind: NaN, xpGain: -2, foodFind: null }]) {
    const d = roll(death('brute', { level: 2 }), broken);
    assert.ok(Number.isInteger(d.gold) && Number.isInteger(d.xp), JSON.stringify(broken));
    assert.ok(d.gold >= Math.floor(base) && d.gold <= Math.ceil(base), `${d.gold} gold with nothing to multiply it`);
  }
  const capped = [];
  for (let i = 1; i <= 800; i++) capped.push(roll(death('brute', { level: 1 }), { seed: i, fervorStep: 99 }));
  assertPays(capped, ENEMIES.brute.gold * 2.25, ENEMIES.brute.xp * 2.25, 'Fervor stops at step 5');
  assert.deepEqual(roll(null, ctx(1)), NOTHING);
  assert.doesNotThrow(() => createDropRoller()(death('rusher'), ctx(1)));
  // A death from before the contract grew `champion`, `element` and `power` is an ordinary death.
  const old = death('brute');
  delete old.champion;
  delete old.element;
  delete old.power;
  assert.ok(roll(old, ctx(3)).gold <= Math.ceil(ENEMIES.brute.gold * rewardScale(1)));
});

test('drops: the mission chest holds one item per star', () => {
  for (let stars = 0; stars <= 3; stars++) {
    const chest = rollMissionChest({ stars, ilvl: 6, classId: 'reaver', seed: 42 });
    assert.equal(chest.length, stars);
    for (const item of chest) {
      assert.equal(item.ilvl, 6);
      assert.ok(BASE_BY_ID[item.base]);
      assert.equal(item.affixes.length, AFFIX_COUNT[item.rarity]);
    }
    assert.equal(new Set(chest.map((item) => item.uid)).size, stars);
  }
  assert.equal(rollMissionChest({ stars: 9, ilvl: 6, classId: 'reaver', seed: 42 }).length, 3);
  assert.equal(rollMissionChest({ stars: -1, ilvl: 6, classId: 'reaver', seed: 42 }).length, 0);
  assert.equal(rollMissionChest({ stars: 'three', ilvl: 6, classId: 'reaver', seed: 42 }).length, 0);
  assert.deepEqual(rollMissionChest({ stars: 3, ilvl: 6, classId: 'reaver', seed: 42 }), rollMissionChest({ stars: 3, ilvl: 6, classId: 'reaver', seed: 42 }));
  assert.notDeepEqual(rollMissionChest({ stars: 3, ilvl: 6, classId: 'reaver', seed: 42 }), rollMissionChest({ stars: 3, ilvl: 6, classId: 'reaver', seed: 43 }));
  // A two-star chest is the first two items of the three-star chest: a better run only adds.
  assert.deepEqual(rollMissionChest({ stars: 2, ilvl: 6, classId: 'reaver', seed: 42 }), rollMissionChest({ stars: 3, ilvl: 6, classId: 'reaver', seed: 42 }).slice(0, 2));
});

test('drops: each star\'s item is rarer than the last one\'s floor', () => {
  const least = [4, 4, 4];
  const most = [0, 0, 0];
  for (let seed = 1; seed <= 3000; seed++) {
    rollMissionChest({ stars: 3, ilvl: 10, classId: 'fletcher', seed }).forEach((item, k) => {
      least[k] = Math.min(least[k], item.rarity);
      most[k] = Math.max(most[k], item.rarity);
    });
  }
  assert.deepEqual(least, [0, 1, 2], 'first star: anything; second: fine or better; third: rare or better');
  assert.deepEqual(most, [4, 4, 4], 'and any of them can be a legendary');
});

test('chest: a boss beaten for the first time adds one item, epic or better, and changes nothing else in the chest', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const usual = rollMissionChest({ stars: seed % 4, ilvl: 8, classId: 'fletcher', seed });
    const first = rollMissionChest({ stars: seed % 4, ilvl: 8, classId: 'fletcher', seed, firstBoss: true });
    assert.deepEqual(first.slice(1), usual);
    assert.ok(first[0].rarity >= 3, `rarity ${first[0].rarity}`);
    assert.equal(first[0].ilvl, 8);
    assert.equal(new Set(first.map((item) => item.uid)).size, first.length);
  }
});
