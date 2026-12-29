// Old hands: ordinary enemies who have been at it for longer. More health, a little more pace, larger, and worth more.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ENEMY } from '../src/shared/contracts.js';
import { ENEMIES } from '../src/data/enemies.js';
import { TUNING } from '../src/data/tuning.js';
import { enemyHealthScale, oldHandShare } from '../src/shared/scaling.js';
import { arenaMission, createRig } from '../src/sim/testkit.js';
import { createDropRoller } from '../src/game/drops.js';

const OLD = TUNING.oldHand;
const crowd = (level, n = 400) => {
  const rig = createRig({ mission: arenaMission({ level, spawners: [] }), seed: 3 });
  return { rig, all: Array.from({ length: n }, (_, i) => rig.H.spawn(ENEMY.RUSHER, 400 + i, 600, { from: 'toll', zone: 0 })) };
};

test('old hands: about as many of those the horde sends as the level says, and none at the first', () => {
  assert.equal(crowd(1).all.filter((e) => e.old).length, 0);
  const { all } = crowd(24);
  const share = all.filter((e) => e.old).length / all.length;
  assert.ok(Math.abs(share - oldHandShare(24)) < 0.08, `${share}`);
});

test('old hands: more health, larger and quicker than the rest, never an elite, a champion or a brute as well', () => {
  const { rig, all } = crowd(24);
  const [old, other] = [all.find((e) => e.old), all.find((e) => !e.old && !e.elite)];
  const plain = ENEMIES[ENEMY.RUSHER].health * enemyHealthScale(24);
  assert.ok(Math.abs(other.hp - plain) < 1e-6 && Math.abs(old.hp - plain * OLD.healthMult) < 1e-6);
  assert.deepEqual([old.scale, other.scale, old.haste, other.haste], [OLD.scale, 1, OLD.haste, 1]);
  assert.ok(old.h > other.h);
  assert.ok(all.every((e) => !(e.old && e.elite)));
  for (let i = 0; i < 60; i++) assert.equal(rig.H.spawn(ENEMY.BRUTE, 600, 600, { from: 'toll', zone: 0 }).old, false);
  for (let i = 0; i < 60; i++) assert.equal(rig.H.spawn(ENEMY.RUSHER, 600, 600, { from: 'debug' }).old, false, 'only those the horde sends');
});

test('old hands: whoever is looking can tell, and what they leave is worth it', () => {
  const rig = createRig({ mission: arenaMission({ level: 24, spawners: [] }), seed: 3 });
  const sent = Array.from({ length: 12 }, () => rig.H.spawn(ENEMY.RUSHER, rig.h.x + 200, 600, { from: 'toll', zone: 0 }));
  const { id } = sent.find((e) => e.old);
  rig.run(0.2);
  assert.equal(rig.view.enemies.find((e) => e.id === id).old, true);
  assert.ok(rig.view.enemies.some((e) => e.old === false));
  rig.H.hurt(rig.H.byId.get(id), 1e9, 'h1', 'hit', true);
  assert.equal(rig.H.deaths.list.at(-1).worth, OLD.worth);

  const roll = createDropRoller({ missionLevel: 24 });
  const paid = (worth) => { let gold = 0; let gear = 0; for (let seed = 1; seed < 6000; seed++) { const d = roll({ type: ENEMY.RUSHER, elite: null, worth, level: 24, rewarded: true, champion: false }, { seed, classId: 'fletcher', fervorStep: 0, goldFind: 1, xpGain: 1, foodFind: 1 }); gold += d.gold; gear += d.items.length; } return [gold, gear]; };
  const [plain, more] = [paid(1), paid(OLD.worth)];
  for (let i = 0; i < 2; i++) assert.ok(Math.abs(more[i] / plain[i] - OLD.worth) < 0.45, `${more[i]} against ${plain[i]}`);
});
