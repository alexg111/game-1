// XP, levels and talents.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_LEVEL } from '../src/shared/scaling.js';
import { TALENT_BY_ID, TALENT_TREES } from '../src/data/talents.js';
import { TUNING } from '../src/data/tuning.js';
import {
  LEVEL_CAP, addXp, canRankUp, describeTalent, newCharacter, rankUp, rankUpBlocker, respec, respecCost, talentPoints, xpToNext,
} from '../src/game/progression.js';

function deepFreeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(deepFreeze);
  }
  return value;
}
const at = (classId, level, talents = {}) => deepFreeze({ ...newCharacter(classId), level, talents });
/** Rank up a list of talent ids in order, asserting each one is allowed. */
function learn(character, ids) {
  let next = character;
  for (const id of ids) {
    assert.equal(rankUpBlocker(next, id), null, `${id} can be ranked`);
    next = rankUp(next, id);
  }
  return next;
}
const totalXpTo = (level) => { let sum = 0; for (let l = 1; l < level; l++) sum += xpToNext(l); return sum; };

// --------------------------------------------------------------------------------------------- characters

test('progression: a new character is level 1 with nothing learned and nothing worn', () => {
  const c = newCharacter('reaver');
  assert.deepEqual(c, {
    classId: 'reaver', level: 1, xp: 0, talents: {},
    equipped: { primary: null, heavy: null, helm: null, armor: null, boots: null, cloak: null, trinket1: null, trinket2: null },
  });
  assert.notEqual(newCharacter('reaver').equipped, c.equipped, 'every character has its own tables');
});

// ----------------------------------------------------------------------------------------------- XP, levels

test('progression: the level cap is 30', () => {
  assert.equal(LEVEL_CAP, 30);
  assert.equal(LEVEL_CAP, MAX_LEVEL);
});

test('progression: each level needs more XP than the last, in whole numbers', () => {
  for (let level = 1; level < 30; level++) {
    assert.ok(Number.isInteger(xpToNext(level)) && xpToNext(level) > 0);
    if (level > 1) assert.ok(xpToNext(level) > xpToNext(level - 1), `level ${level} needs more than level ${level - 1}`);
  }
  assert.equal(xpToNext(30), Infinity, 'there is no level after the cap');
  assert.equal(xpToNext(31), Infinity);
  assert.equal(xpToNext(0), xpToNext(1), 'a level below 1 is read as 1');
});

test('progression: XP carries over and can cross several levels at once', () => {
  const start = at('fletcher', 1);
  const some = addXp(start, 300);
  assert.deepEqual([some.level, some.xp], [1, 300]);
  const more = addXp(some, xpToNext(1) - 300);
  assert.deepEqual([more.level, more.xp], [2, 0], 'exactly enough levels up with nothing left over');
  const jump = addXp(start, xpToNext(1) + xpToNext(2) + 50);
  assert.deepEqual([jump.level, jump.xp], [3, 50]);
  assert.equal(addXp(start, totalXpTo(17) + 5).level, 17);
  assert.equal(addXp(start, totalXpTo(17) + 5).xp, 5);
  assert.deepEqual(start, at('fletcher', 1), 'the character passed in is untouched');
  assert.equal(jump.classId, 'fletcher');
  assert.equal(jump.equipped, start.equipped, 'everything else is carried over as it was');
});

test('progression: XP stops at the cap', () => {
  const start = at('reaver', 1);
  const almost = addXp(start, totalXpTo(30) - 1);
  assert.deepEqual([almost.level, almost.xp], [29, xpToNext(29) - 1]);
  const capped = addXp(almost, 1);
  assert.deepEqual([capped.level, capped.xp], [30, 0]);
  const over = addXp(start, totalXpTo(30) * 10);
  assert.deepEqual([over.level, over.xp], [30, 0], 'XP past the cap is not kept');
  assert.deepEqual(addXp(capped, 99999), capped);
});

test('progression: XP that is not a positive number changes nothing', () => {
  const c = addXp(at('fletcher', 4), 123);
  for (const junk of [0, -50, NaN, Infinity, undefined, null, 'lots']) assert.deepEqual(addXp(c, junk), c, `${junk}`);
  assert.equal(addXp(c, 10.6).xp, 134, 'fractions are rounded');
});

// ------------------------------------------------------------------------------------------------- talents

test('progression: a character has level - 1 talent points', () => {
  assert.deepEqual(talentPoints(at('fletcher', 1)), { total: 0, spent: 0, free: 0 });
  assert.deepEqual(talentPoints(at('fletcher', 2)), { total: 1, spent: 0, free: 1 });
  assert.deepEqual(talentPoints(at('fletcher', 30)), { total: 29, spent: 0, free: 29 });
  assert.deepEqual(talentPoints(at('fletcher', 10, { squint: 3, holdYourBreath: 2 })), { total: 9, spent: 5, free: 4 });
  assert.deepEqual(talentPoints(at('fletcher', 10, { squint: 3, backIntoIt: 3, nonsense: 4 })), { total: 9, spent: 3, free: 6 },
    'only the class\'s own talents count');
});

test('progression: a talent needs a rank in the one before it', () => {
  const fresh = at('fletcher', 10);
  for (const branch of TALENT_TREES.fletcher) {
    assert.equal(canRankUp(fresh, branch.talents[0].id), true, 'the first talent of a branch is open');
    for (const talent of branch.talents.slice(1)) {
      assert.equal(canRankUp(fresh, talent.id), false);
      assert.equal(rankUpBlocker(fresh, talent.id), 'needs-previous');
    }
  }
  const one = rankUp(fresh, 'squint');
  assert.deepEqual(one.talents, { squint: 1 });
  assert.equal(canRankUp(one, 'holdYourBreath'), true, 'one rank is enough to open the next');
  assert.equal(canRankUp(one, 'whereItHurts'), false);
  const chain = learn(fresh, ['squint', 'holdYourBreath', 'whereItHurts', 'bigGame', 'straightThrough']);
  assert.deepEqual(chain.talents, { squint: 1, holdYourBreath: 1, whereItHurts: 1, bigGame: 1, straightThrough: 1 });
  assert.deepEqual(talentPoints(chain), { total: 9, spent: 5, free: 4 });
});

test('progression: the capstone needs the fourth talent and takes one rank', () => {
  const noFourth = at('reaver', 30, { backIntoIt: 3, widerIsBetter: 3, andTheNextOne: 3 });
  assert.equal(rankUpBlocker(noFourth, 'manyHappyReturns'), 'needs-previous');
  const withFourth = rankUp(noFourth, 'longThrow');
  assert.equal(canRankUp(withFourth, 'manyHappyReturns'), true);
  const capped = rankUp(withFourth, 'manyHappyReturns');
  assert.equal(capped.talents.manyHappyReturns, 1);
  assert.equal(rankUpBlocker(capped, 'manyHappyReturns'), 'max-rank');
  assert.equal(rankUp(capped, 'manyHappyReturns'), capped, 'a refused rank returns the same character');
});

test('progression: ranks stop at three', () => {
  let c = at('fletcher', 30);
  c = learn(c, ['neverStill', 'neverStill', 'neverStill']);
  assert.equal(c.talents.neverStill, 3);
  assert.equal(canRankUp(c, 'neverStill'), false);
  assert.equal(rankUpBlocker(c, 'neverStill'), 'max-rank');
  assert.equal(rankUp(c, 'neverStill'), c);
});

test('progression: points run out', () => {
  const level1 = at('fletcher', 1);
  assert.equal(rankUpBlocker(level1, 'squint'), 'no-points');
  assert.equal(rankUp(level1, 'squint'), level1);
  const level3 = learn(at('fletcher', 3), ['squint', 'squint']);
  assert.equal(rankUpBlocker(level3, 'squint'), 'no-points');
  assert.equal(rankUpBlocker(level3, 'neverStill'), 'no-points');
  assert.deepEqual(talentPoints(level3), { total: 2, spent: 2, free: 0 });
});

test('progression: a full branch costs 13, and 29 points finish two branches with three to spare', () => {
  let c = at('reaver', 30);
  for (const branch of TALENT_TREES.reaver.slice(0, 2)) {
    const before = talentPoints(c).spent;
    for (const talent of branch.talents) c = learn(c, Array(talent.maxRank).fill(talent.id));
    assert.equal(talentPoints(c).spent - before, 13);
  }
  assert.deepEqual(talentPoints(c), { total: 29, spent: 26, free: 3 });
  c = learn(c, ['elbowsOut', 'builtLikeAGatehouse', 'sendThemHome']);
  assert.equal(talentPoints(c).free, 0);
  assert.equal(rankUpBlocker(c, 'notMoving'), 'no-points');
});

test('progression: only the class\'s own, real talents can be ranked', () => {
  const fletcher = at('fletcher', 30);
  assert.equal(rankUpBlocker(fletcher, 'backIntoIt'), 'wrong-class');
  assert.equal(rankUpBlocker(fletcher, 'nonsense'), 'unknown-talent');
  assert.equal(rankUpBlocker(fletcher, undefined), 'unknown-talent');
  assert.equal(rankUpBlocker(fletcher, 'toString'), 'unknown-talent');
  assert.equal(rankUp(fletcher, 'backIntoIt'), fletcher);
  assert.equal(canRankUp(at('hexer', 30), 'squint'), false, "not another class's");
  for (const id of Object.keys(TALENT_BY_ID)) {
    assert.equal(rankUpBlocker(at(TALENT_BY_ID[id].classId, 1), id) !== null, true, `${id}: nothing can be learned at level 1`);
  }
});

test('progression: ranking up never changes the character passed in', () => {
  const c = at('fletcher', 5, { squint: 1 });
  const next = rankUp(c, 'squint');
  assert.notEqual(next, c);
  assert.deepEqual(c.talents, { squint: 1 });
  assert.deepEqual(next.talents, { squint: 2 });
  assert.equal(next.equipped, c.equipped);
});

test('progression: a reset clears every rank, for a price that grows with level and points', () => {
  const spent = at('fletcher', 10, { squint: 3, holdYourBreath: 3, neverStill: 3 });
  const cleared = respec(spent);
  assert.deepEqual(cleared.talents, {});
  assert.deepEqual(talentPoints(cleared), { total: 9, spent: 0, free: 9 });
  assert.equal(cleared.level, 10);
  assert.deepEqual(spent.talents, { squint: 3, holdYourBreath: 3, neverStill: 3 }, 'the character passed in is untouched');

  assert.equal(respecCost(at('fletcher', 10)), 0, 'nothing to reset costs nothing');
  assert.ok(Number.isInteger(respecCost(spent)) && respecCost(spent) > 0);
  assert.ok(respecCost(at('fletcher', 10, { squint: 3 })) < respecCost(spent), 'more points cost more');
  assert.ok(respecCost(at('fletcher', 20, { squint: 3, holdYourBreath: 3, neverStill: 3 })) > respecCost(spent), 'a higher level costs more');
});

test('progression: a talent reads plainly at each rank', () => {
  const one = describeTalent('squint', 1);
  assert.equal(one.name, 'Squint');
  assert.equal(one.maxRank, 3);
  assert.equal(one.flavor, TALENT_BY_ID.squint.talent.flavor);
  assert.deepEqual(one.lines, ['+4% critical chance']);
  assert.deepEqual(describeTalent('squint', 3).lines, ['+12% critical chance']);
  assert.deepEqual(describeTalent('squint', 0).lines, ['+4% critical chance'], 'an unlearned talent shows its first rank');
  assert.deepEqual(describeTalent('oneForLuck', 2).lines, ['+2 projectiles and 40% more damage per shot, or swings 40% harder', '-12% attack speed']);
  assert.deepEqual(describeTalent('lastNerve', 1).lines, ['Below 35% health: 60% faster attacks, kills heal 3% of max health']);
  assert.deepEqual(describeTalent('straightThrough', 1).lines, [`Critical hits pierce every enemy, for ${Math.round(100 * TUNING.beyond)}% of the damage`, '+50% critical damage']);
  for (const id of Object.keys(TALENT_BY_ID)) {
    for (let rank = 1; rank <= TALENT_BY_ID[id].talent.maxRank; rank++) {
      const text = describeTalent(id, rank);
      assert.ok(text.lines.length >= 1, `${id} has an effect line`);
      for (const line of text.lines) assert.ok(typeof line === 'string' && !/undefined|NaN/.test(line), line);
    }
  }
  assert.equal(describeTalent('nonsense', 1), null);
});
