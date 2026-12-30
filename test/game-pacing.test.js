// Pacing: what a first mission pays, and the levelling curve and prices built on it.
// Two numbers in src/game/pacing.js set the pace. Retuning them means updating the first two tests here
// (the numbers as they stand today, and the mission they were measured against) and nothing else.
import test from 'node:test';
import assert from 'node:assert/strict';
import { rewardScale } from '../src/shared/scaling.js';
import { FIRST_MISSION_GOLD, FIRST_MISSION_XP, PRICE_MULT, RESPEC_GOLD_PER_POINT, SELL_BASE, STARTING_GOLD } from '../src/game/pacing.js';
import { createDropRoller } from '../src/game/drops.js';
import { generateItem, sellValue } from '../src/game/items.js';
import { priceOf } from '../src/game/merchant.js';
import { TALENT_TREES } from '../src/data/talents.js';
import { addXp, newCharacter, respecCost, xpToNext } from '../src/game/progression.js';
import { newSave } from '../src/game/save.js';
import { createRng } from '../src/shared/rng.js';
import { TUNING } from '../src/data/tuning.js';

const levelsFrom = (xp) => {
  const hero = addXp(newCharacter('fletcher'), xp);
  return hero.level - 1 + (hero.level >= 30 ? 0 : hero.xp / xpToNext(hero.level));
};

test('pacing: the numbers as they stand today', () => {
  assert.equal(FIRST_MISSION_XP, 2000);
  assert.equal(FIRST_MISSION_GOLD, 1850);
  assert.deepEqual([SELL_BASE, PRICE_MULT, RESPEC_GOLD_PER_POINT, STARTING_GOLD], [10, 10, 49, 300]);
  assert.deepEqual([1, 2, 3, 4, 10, 20, 29].map(xpToNext), [1170, 1530, 1970, 2470, 6870, 19530, 36630]);
  let total = 0;
  for (let level = 1; level < 30; level++) total += xpToNext(level);
  assert.equal(total, 426330, 'XP from level 1 to the cap');
});

test('pacing: the first mission pays what the two numbers say, and is worth roughly a level and a half', () => {
  // `barrowfields-1` as the bot plays it with a new Fletcher (means of 32 runs): what dies, one of them an elite, and the
  // champion. The hounds are a swarm, each worth less than half of anybody else.
  const kills = { rusher: 57, hound: 26, shooter: 10, flyer: 8, burster: 4, brute: 2, ghost: 1, spawner: 5 };
  const elites = { rusher: 1 };
  const run = (fervorOf) => {
    const roll = createDropRoller({ missionLevel: 1, classId: 'fletcher' });
    let xp = 0;
    let gold = 0;
    let n = 0;
    const die = (type, more) => {
      n += 1;
      const drops = roll(
        { seq: n, enemyId: n, type, elite: null, x: 0, y: 0, killerId: 'h1', cause: 'hit', level: 1, rewarded: true, element: null, power: 0, champion: false, ...more },
        { heroId: 'h1', classId: 'fletcher', fervorStep: fervorOf(n), goldFind: 1, xpGain: 1, foodFind: 1, seed: n * 104729 },
      );
      xp += drops.xp;
      gold += drops.gold;
    };
    for (const [type, count] of Object.entries(kills)) {
      for (let i = 0; i < count; i++) die(type, i < (elites[type] || 0) ? { elite: 'hasted' } : type === 'hound' ? { worth: TUNING.swarm.counts } : null);
    }
    die('brute', { champion: true });
    return { xp, gold, levels: levelsFrom(xp) };
  };
  const typical = run((n) => [3, 4, 4, 4, 5, 5][n % 6]); // Fervor comes and goes: step 4.2 on average, as was measured
  assert.ok(Math.abs(typical.xp / FIRST_MISSION_XP - 1) < 0.1, `${typical.xp} XP against ${FIRST_MISSION_XP}`);
  assert.ok(Math.abs(typical.gold / FIRST_MISSION_GOLD - 1) < 0.1, `${typical.gold} gold against ${FIRST_MISSION_GOLD}`);
  assert.ok(typical.levels >= 1.3 && typical.levels <= 1.8, `${typical.levels.toFixed(2)} levels`);
  const cold = run(() => 0);
  const hot = run(() => 5);
  assert.ok(cold.levels >= 0.7 && cold.levels < typical.levels, `no Fervor at all: ${cold.levels.toFixed(2)} levels`);
  assert.ok(hot.levels > typical.levels && hot.levels <= 2.2, `Fervor held high: ${hot.levels.toFixed(2)} levels`);
});

test('pacing: a mission of about 120 kills leaves about 5 pieces of gear and about 10 heavy charges', () => {
  // The first mission as the simulation runs it: about 120 deaths, one or two of them elites, five graves and one
  // champion. Averaged over many runs, since one run is a matter of luck.
  const kills = { rusher: 59, hound: 22, shooter: 11, flyer: 9, burster: 6, brute: 3, ghost: 1 };
  const elites = ['rusher'];
  const runs = 60;
  let gear = 0;
  let charges = 0;
  let deaths = 0;
  let rareOrBetter = 0;
  for (let run = 0; run < runs; run++) {
    const roll = createDropRoller({ missionLevel: 1, classId: 'fletcher' });
    let n = 0;
    const kill = (type, over = {}) => {
      n += 1;
      const drops = roll(
        { seq: n, enemyId: n, type, elite: null, x: 0, y: 0, killerId: 'h1', cause: 'hit', level: 1, rewarded: true, element: null, power: 0, champion: false, ...over },
        { heroId: 'h1', classId: 'fletcher', fervorStep: 3, goldFind: 1, xpGain: 1, foodFind: 1, seed: run * 100000 + n },
      );
      gear += drops.items.length;
      rareOrBetter += drops.items.filter((item) => item.rarity >= 2).length;
      if (drops.charge) charges += 1;
    };
    for (const [type, count] of Object.entries(kills)) for (let i = 0; i < count; i++) kill(type, type === 'hound' ? { worth: TUNING.swarm.counts } : {});
    for (const type of elites) kill(type, { elite: 'molten' });
    for (let i = 0; i < 5; i++) kill('spawner');
    kill('brute', { champion: true });
    deaths += n;
  }
  assert.equal(deaths / runs, 118);
  assert.ok(gear / runs >= 4 && gear / runs <= 6, `${(gear / runs).toFixed(1)} pieces of gear a mission`);
  assert.ok(charges / runs >= 8 && charges / runs <= 12, `${(charges / runs).toFixed(1)} heavy charges a mission`);
  assert.ok(rareOrBetter / runs >= 1.5 && rareOrBetter / runs <= 5, `${(rareOrBetter / runs).toFixed(1)} of them rare or better`);
});

test('pacing: a mission that pays FIRST_MISSION_XP takes a new character to level 2, and half of the way to the next', () => {
  assert.equal(addXp(newCharacter('fletcher'), FIRST_MISSION_XP).level, 2);
  const twoLevels = (xpToNext(1) + xpToNext(2)) / FIRST_MISSION_XP;
  assert.ok(twoLevels > 1.25 && twoLevels < 1.45, `two levels cost ${(twoLevels * 100).toFixed(0)}% of a first mission`);
  assert.equal(addXp(newCharacter('fletcher'), FIRST_MISSION_XP * 0.74).level, 2, 'a poor run still levels once');
  assert.equal(addXp(newCharacter('fletcher'), FIRST_MISSION_XP * 1.5).level, 3, 'a great run is not worth three');
});

test('pacing: the curve slows from nearly two levels a mission to a level every three or four', () => {
  // A mission of the character's own level pays about FIRST_MISSION_XP x rewardScale(level).
  const missionsPerLevel = (level) => xpToNext(level) / (FIRST_MISSION_XP * rewardScale(level));
  assert.ok(missionsPerLevel(1) < 0.65);
  assert.ok(missionsPerLevel(8) > 1 && missionsPerLevel(8) < 1.6, `level 8: ${missionsPerLevel(8)}`);
  assert.ok(missionsPerLevel(15) > 1.6 && missionsPerLevel(15) < 2.4, `level 15: ${missionsPerLevel(15)}`);
  assert.ok(missionsPerLevel(29) > 2.8 && missionsPerLevel(29) < 4.5, `level 29: ${missionsPerLevel(29)}`);
  for (let level = 2; level < 30; level++) {
    assert.ok(missionsPerLevel(level) > missionsPerLevel(level - 1), `level ${level} takes longer than the one before`);
  }
  let missions = 0;
  for (let level = 1; level < 30; level++) missions += missionsPerLevel(level);
  assert.ok(missions > 45 && missions < 75, `about ${missions.toFixed(0)} ten-minute missions to the cap`);
  // About level 6 after five missions, played one after another at the hero's level. (A mission is rarely played only once, and it goes by its own level if that is higher.)
  let hero = newCharacter('fletcher');
  for (let mission = 0; mission < 5; mission++) hero = addXp(hero, FIRST_MISSION_XP * rewardScale(hero.level));
  assert.ok(hero.level >= 6 && hero.level <= 7, `level ${hero.level} after five missions`);
});

test('pacing: prices are sized against a mission\'s gold', () => {
  const rng = createRng(1);
  const item = (rarity, ilvl = 1) => generateItem({ ilvl, classId: 'fletcher', rng, rarity, base: 'ringmail' });
  assert.equal(sellValue(item(0)), SELL_BASE);
  assert.equal(priceOf(item(1)), SELL_BASE * 3 * PRICE_MULT);
  // One mission buys a fine item or two and perhaps a rare one, never the whole shelf of epics.
  assert.ok(priceOf(item(1)) / FIRST_MISSION_GOLD > 0.1 && priceOf(item(1)) / FIRST_MISSION_GOLD < 0.25);
  assert.ok(priceOf(item(2)) / FIRST_MISSION_GOLD > 0.3 && priceOf(item(2)) / FIRST_MISSION_GOLD < 0.6);
  assert.ok(priceOf(item(3)) / FIRST_MISSION_GOLD > 0.8);
  // It stays that way as levels rise: prices and enemy gold grow together.
  assert.ok(Math.abs(priceOf(item(2, 20)) / (FIRST_MISSION_GOLD * rewardScale(20)) - priceOf(item(2)) / FIRST_MISSION_GOLD) < 0.01);
  // A new save can afford one fine item, and what a mission's loot sells for is a supplement, not an income.
  assert.ok(newSave().gold >= priceOf(item(1)) && newSave().gold < priceOf(item(2)));
  assert.equal(newSave().gold, STARTING_GOLD);
  const haul = 4.6 * sellValue(item(1)) + 2.2 * sellValue(item(2)) + 0.5 * sellValue(item(3));
  assert.ok(haul / FIRST_MISSION_GOLD > 0.1 && haul / FIRST_MISSION_GOLD < 0.3, `what drops is worth ${(haul / FIRST_MISSION_GOLD * 100).toFixed(0)}% of a mission`);
  // A talent reset costs the same share of a mission's gold per point at every level: under 3% a point,
  // so a little at level 2 and most of a mission for all 29 points at the cap.
  assert.equal(respecCost({ ...newCharacter('fletcher'), level: 2, talents: { squint: 1 } }), Math.round(RESPEC_GOLD_PER_POINT * rewardScale(2)));
  for (const level of [2, 10, 20, 30]) {
    const talents = {};
    let left = level - 1;
    for (const talent of TALENT_TREES.fletcher.flatMap((branch) => branch.talents)) {
      const rank = Math.min(left, talent.maxRank);
      if (rank > 0) talents[talent.id] = rank;
      left -= rank;
    }
    const share = respecCost({ ...newCharacter('fletcher'), level, talents }) / (FIRST_MISSION_GOLD * rewardScale(level));
    assert.ok(Math.abs(share - (level - 1) * RESPEC_GOLD_PER_POINT / FIRST_MISSION_GOLD) < 0.001, `level ${level}: ${(share * 100).toFixed(0)}% of a mission`);
    assert.ok(share < 0.9, 'never a whole mission');
  }
  assert.ok(RESPEC_GOLD_PER_POINT / FIRST_MISSION_GOLD < 0.03);
});
