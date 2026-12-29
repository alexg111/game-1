// What a blow is worth: that few things fall to one, that the weapons differ in how many it takes them, and that more damage means more of it whatever is in the hand.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ENEMY } from '../src/shared/contracts.js';
import { enemyHealthScale, itemScale, oldHandShare } from '../src/shared/scaling.js';
import { BASES, BASE_BY_ID } from '../src/data/items.js';
import { ENEMIES } from '../src/data/enemies.js';
import { AFFIX_BY_ID } from '../src/data/affixes.js';
import { CLASS_IDS } from '../src/data/classes.js';
import { TUNING } from '../src/data/tuning.js';
import { affixMods, describeMod, shotDamage, shotRate } from '../src/game/modifiers.js';
import { computeHeroStats } from '../src/game/stats.js';

const PRIMARIES = BASES.filter((b) => b.slot === 'primary');
const HEAVIES = BASES.filter((b) => b.slot === 'heavy' && b.heavy.damage > 0);
const FOOT = ENEMIES[ENEMY.RUSHER].health;
/** Most of anybody's health that one press of a plain weapon can take off a foot soldier of level 1. */
const share = (w) => (shotDamage(w) * (w.mode === 'burst' ? w.burstCount : 1)) / FOOT;
const wearing = (classId, level, items) => {
  const stash = items.map(([slot, base, affixes = []]) => ({ uid: slot, base, ilvl: level, affixes: affixes.map(([id, value]) => ({ id, value })) }));
  return computeHeroStats({ classId, level, xp: 0, talents: {}, equipped: Object.fromEntries(stash.map((i) => [i.uid, i.uid])) }, { stash });
};

test('blows: nothing plain fells a foot soldier at one blow, unless it was drawn back first; and nobody who has been at it for longer falls to that', () => {
  for (const { id, weapon: w } of PRIMARIES) {
    if (w.mode === 'charge') assert.ok(share(w) >= 0.85 && share(w) <= 1.5, `${id}: ${share(w).toFixed(2)} of a foot soldier, held back for ${w.chargeTime} s`);
    else assert.ok(share(w) < 1, `${id}: ${share(w).toFixed(2)} of a foot soldier`);
    assert.ok(share(w) < TUNING.oldHand.healthMult, `${id}, on an old hand`);
  }
});

test('blows: every class has weapons that take one or two of them, and weapons that take four or more', () => {
  for (const classId of CLASS_IDS) {
    const takes = PRIMARIES.filter((b) => b.classId === classId).map((b) => Math.ceil(1 / share(b.weapon) - 1e-9));
    assert.ok(takes.some((n) => n <= 2) && takes.some((n) => n >= 4) && new Set(takes).size >= 3, `${classId}: ${takes}`);
  }
});

test('blows: no two weapons of a class are the same bargain of damage, rate, reach, aim and shove', () => {
  const log = (a, b) => Math.abs(Math.log2(Math.max(a, 1e-3) / Math.max(b, 1e-3)));
  for (const classId of [...CLASS_IDS, null]) {
    const of = PRIMARIES.filter((b) => b.classId === classId);
    for (const a of of) for (const b of of) {
      if (a.id >= b.id) continue;
      const [v, w] = [a.weapon, b.weapon];
      const apart = log(shotDamage(v), shotDamage(w)) + log(shotRate(v), shotRate(w)) + log(v.speed * v.life, w.speed * w.life) + Math.abs(v.spread - w.spread) / 40 + Math.abs(v.knockback - w.knockback) / 200 + (v.path === w.path ? 0 : 1);
      assert.ok(apart > 1, `${a.id} and ${b.id}: ${apart.toFixed(2)}`);
    }
  }
});

test('blows: the wheel is slow and shoves, the ball starts softly and grows, the pot is what it leaves, and the rake waits', () => {
  const [wheel, ball, pot, rake] = ['wheelofcheese', 'pigsbladder', 'stockpot', 'rakeinthegrass'].map((id) => BASE_BY_ID[id].weapon);
  assert.ok(shotRate(wheel) < 0.9 && share(wheel) > 0.75 && wheel.knockback >= 300 && wheel.size > 1.5 * ball.size, 'the wheel');
  assert.ok(share(ball) < 0.45 && share(ball) * (1 + ball.boot.more * ball.boot.most) > 1.2, 'the ball');
  assert.ok(share(pot) < 0.35 && pot.trail.share * pot.trail.duration > 2, 'the pot');
  assert.ok(share(rake) > 0.7 && rake.pin > 0, 'the rake');
});

test('damage: a bonus to it raises the primary, the heavy, what the heavy leaves and the hero\'s own blow, wherever it is worn', () => {
  const plain = [['primary', 'shortbow'], ['heavy', 'firepot'], ['trinket1', 'magpiering']];
  const without = wearing('fletcher', 10, plain);
  for (const at of ['primary', 'heavy', 'trinket1']) {
    const stats = wearing('fletcher', 10, plain.map(([slot, base]) => [slot, base, slot === at ? [['damage', 0.2]] : []]));
    const raised = (get) => get(stats) / get(without);
    for (const get of [(s) => s.primary.damage, (s) => s.heavy.damage, (s) => s.heavy.pool.dps, (s) => s.blow]) assert.ok(Math.abs(raised(get) - 1.2) < 1e-3, `on the ${at}: ${raised(get)}`);
  }
  assert.equal(describeMod(affixMods(AFFIX_BY_ID.damage, 0.2, 'heavy')[0]), '+20% damage');
});

test('damage: one good bonus is worth as much as a good one to attack speed, and more', () => {
  const [damage, speed] = [AFFIX_BY_ID.damage, AFFIX_BY_ID.attackSpeed];
  assert.ok(damage.min >= 1.5 * speed.min && damage.max >= 1.5 * speed.max);
});

test('heavies: a throw is worth two or three seconds of the primary, and all of them are worth throwing', () => {
  for (const { id, heavy: h } of HEAVIES) {
    const one = h.damage * h.uses + (h.pool ? h.pool.dps * h.pool.duration : 0);
    assert.ok(one >= 1 * FOOT && one <= 6 * FOOT, `${id}: a charge is ${(one / FOOT).toFixed(1)} foot soldiers`);
    const all = one * h.charges;
    assert.ok(all >= 3 * FOOT && all <= 10 * FOOT, `${id}: all of it is ${(all / FOOT).toFixed(1)}`);
  }
});

test('scaling: old hands come in with the levels, until they are nearly half of everybody', () => {
  assert.equal(oldHandShare(1), 0);
  for (let level = 2; level <= 41; level++) assert.ok(oldHandShare(level) >= oldHandShare(level - 1) && oldHandShare(level) <= 0.45);
  assert.equal(oldHandShare(30), 0.45);
  const each = (level) => enemyHealthScale(level) * (1 + oldHandShare(level) * (TUNING.oldHand.healthMult - 1));
  assert.ok(each(24) / itemScale(24) > 2.5, 'and what a plain weapon does is far behind them by then');
});
