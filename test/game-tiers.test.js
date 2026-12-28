// The harder tiers: what a mission is at one, what opens it, what it pays, and where a save keeps it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TIERS } from '../src/data/tiers.js';
import { MISSIONS, MISSION_ORDER } from '../src/data/missions/index.js';
import { MAX_LEVEL, rewardScale } from '../src/shared/scaling.js';
import { createRng } from '../src/shared/rng.js';
import { atTier, itemLevelAt, recordId } from '../src/game/tiers.js';
import { clappers, firstBell, missionBlocker, realmStars } from '../src/game/unlocks.js';
import { RARITY_ODDS, rollRarity } from '../src/game/items.js';
import { createDropRoller, rollMissionChest } from '../src/game/drops.js';
import { EQUIP_LEVELS_ABOVE, SAVE_VERSION, applyMissionResult, exportSave, importSave, newSave, sanitizeSave } from '../src/game/save.js';

const OLD_CODE = 'BB1.eyJ2IjoxLCJnIjo0ODAwLCJuIjo5LCJhIjoiZmxldGNoZXIiLCJzIjpbWzEsInNob3J0Ym93IiwwLDFdLFsyLCJmaXJlcG90IiwwLDFdLFszLCJoYW5kYXhlIiwwLDFdLFs0LCJwb3dkZXJrZWciLDAsMV0sWzUsImhhemVsd2FuZCIsMCwxXSxbNiwidGh1bmRlcmhvcm4iLDAsMV0sWzcsImphdmVsaW4iLDAsMV0sWzgsImJhbGxpc3RhYm9sdCIsMCwxXV0sImMiOnsiZmxldGNoZXIiOlsxNSw3NzkwLHt9LFsxLDIsMCwwLDAsMCwwLDBdXSwicmVhdmVyIjpbMSwwLHt9LFszLDQsMCwwLDAsMCwwLDBdXSwiaGV4ZXIiOlsxLDAse30sWzUsNiwwLDAsMCwwLDAsMF1dLCJ3YXJkZW4iOlsxLDAse30sWzcsOCwwLDAsMCwwLDAsMF1dfSwibSI6eyJiYXJyb3dmaWVsZHMtMSI6WzEsMTAwMF0sImJhcnJvd2ZpZWxkcy0yIjpbMiwxMDAxXSwiYmFycm93ZmllbGRzLTMiOlszLDEwMDJdLCJiYXJyb3dmaWVsZHMtNCI6WzEsMTAwM10sImJhcnJvd2ZpZWxkcy01IjpbMiwxMDA0XX0sImsiOlsyMjAxNTYzNjcwLFtdXSwibyI6e319.12pvljl';
const FIRST = MISSIONS['barrowfields-1'];
const result = (over = {}) => ({ missionId: 'barrowfields-1', state: 'complete', time: 300, kills: 200, gold: 100, xp: 10, downs: 0, score: 100, stars: 1, items: [], fervorPeak: 1, ...over });

// ---- what a mission is at a tier

test('tiers: there are three, and the first changes nothing at all', () => {
  assert.deepEqual(TIERS.map((t) => t.tier), [1, 2, 3]);
  for (const id of MISSION_ORDER) assert.equal(atTier(MISSIONS[id], 1, 30), MISSIONS[id], `${id}: the very same object`);
  assert.equal(atTier(FIRST, undefined, 12), FIRST);
  assert.equal(atTier(FIRST, 4, 12), FIRST, 'a tier nobody has heard of is the first');
});

test('tiers: a harder one is above the hero, or above the mission if that is higher, further at the third, and by more levels the more the hero has', () => {
  for (const { tier, above } of TIERS.slice(1)) {
    assert.ok(above > 0);
    assert.equal(atTier(FIRST, tier, 11).level, Math.round(11 * (1 + above)));
    assert.equal(atTier(FIRST, tier, MAX_LEVEL).level, Math.round(MAX_LEVEL * (1 + above)), 'the enemies go on past the level cap');
    assert.equal(atTier(MISSIONS['foundry-5'], tier, 3).level, atTier(MISSIONS['foundry-5'], tier, MISSIONS['foundry-5'].level).level, 'nobody makes it easier by sending a beginner');
  }
  assert.deepEqual([11, 20, 30].map((level) => TIERS.slice(1).map(({ tier }) => atTier(FIRST, tier, level).level - level)), [[3, 6], [5, 10], [7, 15]]);
});

test('tiers: a bell tower is five floors on the same two second winds, so what is in it is only about half as far above', () => {
  const tower = MISSIONS['barrowfields-5'];
  for (const { tier, above, inTower } of TIERS.slice(1)) {
    assert.ok(inTower > above * 0.45 && inTower < above * 0.55, `tier ${tier}`);
    assert.equal(atTier(tower, tier, MAX_LEVEL).level, Math.round(MAX_LEVEL * (1 + inTower)));
  }
});

test('tiers: only the level, the stars and the tier itself are different: the place, the encounters and the crowd are as they were', () => {
  for (const id of MISSION_ORDER) {
    const { level, stars, tier, ...rest } = atTier(MISSIONS[id], 2, 20);
    const { level: l, stars: s, ...before } = MISSIONS[id];
    assert.deepEqual(rest, before, id);
    assert.equal(tier, 2);
    assert.ok(level > l && stars.length === s.length);
  }
});

test('tiers: the stars cost more, as the gold is worth more', () => {
  for (const id of MISSION_ORDER) {
    for (const { tier, above, inTower } of TIERS.slice(1)) {
      const base = MISSIONS[id];
      const hard = atTier(base, tier, 20);
      const more = rewardScale(Math.min(MAX_LEVEL, Math.round(Math.max(base.level, 20) * (1 + (base.type === 'belfry' ? inTower : above))))) / rewardScale(base.level);
      hard.stars.forEach((need, i) => {
        assert.ok(Math.abs(need - base.stars[i] * more) <= 50, `${id} at ${tier}: ${need}`);
        assert.equal(need % 100, 0, 'in round numbers');
      });
      assert.ok(hard.stars[0] < hard.stars[1] && hard.stars[1] < hard.stars[2]);
    }
  }
});

// ---- what opens it

const table = {
  a: { id: 'a', realm: 'r', type: 'march' }, b: { id: 'b', realm: 'r', type: 'march' }, c: { id: 'c', realm: 'r', type: 'belfry', needsStars: 4 },
  d: { id: 'd', realm: 's', type: 'march' }, e: { id: 'e', realm: 's', type: 'belfry', needsStars: 2 },
};
const order = Object.keys(table);
const withStars = (stars) => ({ ...newSave(), missions: Object.fromEntries(Object.entries(stars).map(([id, n]) => [id, { stars: n, bestScore: 1 }])) });
const blocker = (stars, id, tier) => missionBlocker(withStars(stars), id, table, order, tier);
const CLEARED = { a: 3, b: 3, c: 1 };

test('tiers: clearing a realm opens its next tier, all of it but the tower, whatever other realms are doing', () => {
  assert.deepEqual(blocker({ a: 3, b: 3 }, 'a', 2), { reason: 'tier', realm: 'r', tier: 1 });
  assert.equal(blocker(CLEARED, 'a', 2), null);
  assert.equal(blocker(CLEARED, 'b', 2), null, 'in any order: they have been here before');
  assert.deepEqual(blocker(CLEARED, 'd', 2), { reason: 'tier', realm: 's', tier: 1 });
  assert.deepEqual(blocker(CLEARED, 'a', 3), { reason: 'tier', realm: 'r', tier: 2 });
  assert.deepEqual(blocker(CLEARED, 'nowhere', 2), { reason: 'unknown' });
});

test('tiers: the tower wants its stars earned at the same tier, and its bell opens the next', () => {
  assert.deepEqual(blocker(CLEARED, 'c', 2), { reason: 'stars', have: 0, need: 4, of: 6 });
  const second = { ...CLEARED, 'a@2': 2, 'b@2': 2 };
  assert.equal(blocker(second, 'c', 2), null);
  assert.deepEqual(realmStars(withStars(second), 'c', table, 2), { have: 4, of: 6 });
  assert.deepEqual(realmStars(withStars(second), 'c', table), { have: 6, of: 6 }, 'the first tier\'s are its own');
  assert.equal(blocker({ ...second, 'c@2': 0 }, 'a', 3), null);
});

test('tiers: a harder tier changes nothing about the first', () => {
  const save = withStars({ ...CLEARED, 'a@2': 3, 'c@2': 3 });
  assert.deepEqual(clappers(save, table), ['r'], 'one clapper to a bell');
  assert.deepEqual(clappers(save, table, 2), ['r']);
  assert.deepEqual(clappers(save, table, 3), []);
  assert.equal(missionBlocker(save, 'd', table, order), null);
  assert.deepEqual(missionBlocker(withStars({ 'a@2': 3, 'b@2': 3, 'c@2': 3 }), 'd', table, order), { reason: 'clapper', realm: 'r' }, 'only the first tier\'s bell opens the next realm');
});

test('tiers: a boss pays for being beaten the first time at each of them', () => {
  const save = withStars(CLEARED);
  assert.equal(firstBell(save, 'c', table), false);
  assert.equal(firstBell(save, 'c', table, 2), true);
  assert.equal(firstBell(withStars({ ...CLEARED, 'c@2': 1 }), 'c', table, 2), false);
  assert.equal(firstBell(save, 'a', table, 2), false, 'a March has no boss');
});

// ---- where a save keeps it

test('tiers: a result at a harder tier has a record of its own, and the first tier\'s is left alone', () => {
  let save = applyMissionResult(newSave(), result({ stars: 3, score: 2000 })).save;
  const hard = applyMissionResult(save, result({ tier: 2, stars: 1, score: 9000 }));
  save = hard.save;
  assert.equal(hard.newStars, 1);
  assert.deepEqual(save.missions, { 'barrowfields-1': { stars: 3, bestScore: 2000 }, [recordId('barrowfields-1', 2)]: { stars: 1, bestScore: 9000 } });
  save = applyMissionResult(save, result({ tier: 1, stars: 2, score: 1500 })).save;
  assert.deepEqual(save.missions['barrowfields-1'], { stars: 3, bestScore: 2000 }, 'tier 1 is the record there always was');
});

test('tiers: saves and codes need no new version, and carry them', () => {
  assert.equal(SAVE_VERSION, 1);
  const save = applyMissionResult(applyMissionResult(newSave(), result()).save, result({ tier: 3, stars: 2, score: 700 })).save;
  assert.deepEqual(sanitizeSave(save), save);
  const read = importSave(exportSave(save));
  assert.equal(read.ok, true);
  assert.deepEqual(read.save.missions, save.missions);
  // a code made on the last version without tiers, by somebody who had just broken the Barrowfields' bell
  const old = importSave(OLD_CODE);
  assert.equal(old.ok, true);
  assert.deepEqual(old.save.missions['barrowfields-3'], { stars: 3, bestScore: 1002 });
  assert.equal(missionBlocker(old.save, 'barrowfields-1', MISSIONS, MISSION_ORDER, 2), null, 'and the next tier is open to them at once');
  assert.deepEqual(missionBlocker(old.save, 'deepwarren-1', MISSIONS, MISSION_ORDER, 2), { reason: 'tier', realm: 'deepwarren', tier: 1 });
});

// ---- what it pays

test('tiers: 10,000 drops match each tier\'s odds within 1 percentage point, and each is kinder than the last', () => {
  assert.deepEqual([...RARITY_ODDS], [0.55, 0.28, 0.12, 0.045, 0.005], 'the first tier\'s are the plan\'s');
  let before = RARITY_ODDS;
  for (const { tier, odds } of TIERS.slice(1)) {
    assert.ok(Math.abs(odds.reduce((a, b) => a + b, 0) - 1) < 1e-9, `tier ${tier} adds up`);
    for (const from of [2, 3, 4]) {
      const share = (list) => list.slice(from).reduce((a, b) => a + b, 0);
      assert.ok(share(odds) > share(before), `tier ${tier}: more from rarity ${from} up`);
    }
    before = odds;
    const rng = createRng(77 + tier);
    const counts = [0, 0, 0, 0, 0];
    for (let i = 0; i < 10000; i++) counts[rollRarity(rng, 0, odds)] += 1;
    counts.forEach((n, rarity) => assert.ok(Math.abs(n / 10000 - odds[rarity]) < 0.01, `tier ${tier}, rarity ${rarity}: ${n} of 10,000`));
  }
});

const death = (seq, over) => ({ seq, enemyId: seq, type: 'rusher', elite: 'hasted', x: 0, y: 0, killerId: 'h', cause: 'hit', level: 14, rewarded: true, element: null, power: 0, champion: false, ...over });
const ctx = (seed) => ({ heroId: 'h', classId: 'fletcher', fervorStep: 0, goldFind: 1, xpGain: 1, foodFind: 1, seed });
const itemsOf = (roll, over) => Array.from({ length: 4000 }, (_, i) => roll(death(i + 1, over), ctx(i + 1)).items).flat();

test('tiers: enemies, elites and chests all drop by the odds of the tier, and the first tier rolls exactly as it did', () => {
  const share = (items) => items.filter((item) => item.rarity >= 3).length; // out of as many deaths or chests
  for (const over of [{}, { elite: null, champion: true }, { elite: null, type: 'spawner' }, { elite: null, type: 'chest' }]) {
    const [one, two, three] = [1, 2, 3].map((tier) => share(itemsOf(createDropRoller({ missionLevel: 14, classId: 'fletcher', tier }), over)));
    assert.ok(two > one * 1.3 && three > two * 1.3, `${JSON.stringify(over)}: ${one}, ${two}, ${three}`);
  }
  assert.deepEqual(itemsOf(createDropRoller({ missionLevel: 14, classId: 'fletcher', tier: 1 })), itemsOf(createDropRoller({ missionLevel: 14, classId: 'fletcher' })));
  const chest = (tier) => Array.from({ length: 3000 }, (_, seed) => rollMissionChest({ stars: 3, ilvl: 14, classId: 'fletcher', seed, tier })).flat();
  assert.deepEqual(chest(1), Array.from({ length: 3000 }, (_, seed) => rollMissionChest({ stars: 3, ilvl: 14, classId: 'fletcher', seed })).flat());
  assert.ok(share(chest(3)) > share(chest(2)) && share(chest(2)) > share(chest(1)));
});

test('tiers: a harder one leaves nothing below rare, and as many rares, epics and legendaries as if it did', () => {
  assert.deepEqual(TIERS.map((t) => t.least), [1, 2, 2]);
  for (const { tier, least, odds = RARITY_ODDS } of TIERS) {
    const roll = createDropRoller({ missionLevel: 14, classId: 'fletcher', tier });
    for (const over of [{ elite: 'hasted' }, { elite: null, type: 'spawner' }, { elite: null, champion: true }, { elite: null, type: 'chest' }]) {
      assert.ok(itemsOf(roll, over).every((item) => item.rarity >= least), `tier ${tier}, ${JSON.stringify(over)}`);
    }
    const share = itemsOf(roll, { elite: 'hasted' }).length / 4000;
    const want = least === 1 ? 1 : odds.slice(least).reduce((a, b) => a + b, 0); // an elite's is lifted to fine at the first tier, so it always has one
    assert.ok(Math.abs(share - want) < 0.025, `tier ${tier}: ${(share * 100).toFixed(1)}% of elites leave something, where ${(want * 100).toFixed(1)}% is due`);
    assert.ok(itemsOf(roll, { elite: null, type: 'chest' }).length >= 8000, 'a locked chest is never short');
    for (let seed = 1; seed <= 300; seed++) {
      const chest = rollMissionChest({ stars: 3, ilvl: 14, classId: 'fletcher', seed, tier });
      assert.ok(chest.length === 3 && chest.every((item) => item.rarity >= least), 'nor is the chest at the end');
    }
  }
});

test('tiers: what drops can be worn by whoever finds it, though the enemies are above them', () => {
  assert.equal(itemLevelAt(FIRST, 30), FIRST.level, 'the first tier\'s items are the mission\'s level, as ever');
  for (const { tier } of TIERS.slice(1)) {
    assert.equal(itemLevelAt(atTier(FIRST, tier, 11), 11), 11 + EQUIP_LEVELS_ABOVE);
    assert.equal(itemLevelAt(atTier(FIRST, tier, MAX_LEVEL), MAX_LEVEL), MAX_LEVEL);
    const mission = atTier(FIRST, tier, 11);
    const roll = createDropRoller({ missionLevel: mission.level, classId: 'fletcher', tier, itemLevel: itemLevelAt(mission, 11) });
    const items = itemsOf(roll, { level: mission.level });
    assert.ok(items.length > 800 && items.every((item) => item.ilvl <= 11 + EQUIP_LEVELS_ABOVE));
    const plain = createDropRoller({ missionLevel: mission.level, classId: 'fletcher' });
    assert.equal(roll(death(5, { level: mission.level }), ctx(5)).gold, plain(death(5, { level: mission.level }), ctx(5)).gold, 'and the gold is worth what the enemy was');
  }
});
