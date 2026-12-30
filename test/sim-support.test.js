// The Support: keeps back, hurts nobody, and has everybody around it healed, hurried and up again.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ELITE_MOD, ENEMY, FX } from '../src/shared/contracts.js';
import { TUNING } from '../src/data/tuning.js';
import { CLASSES } from '../src/data/classes.js';
import { ENEMIES } from '../src/data/enemies.js';
import { createRig, arenaMission } from '../src/sim/testkit.js';

const GROUND = 600;
const def = ENEMIES[ENEMY.SUPPORT];
/** A support that is ready at once, and waits for nobody. */
const ready = (rig, dx, opts) => {
  const id = rig.spawn(ENEMY.SUPPORT, rig.h.x + dx, GROUND, opts);
  rig.enemy(id).cd = 0;
  return id;
};
const wounded = (rig, dx, type = ENEMY.BRUTE, opts = {}) => {
  const id = rig.spawn(type, rig.h.x + dx, GROUND, { inert: true, ...opts });
  rig.enemy(id).hp = 1;
  return id;
};

test('support: keeps its distance, follows, and never hurts anybody', () => {
  const rig = createRig();
  const near = rig.spawn(ENEMY.SUPPORT, rig.h.x + 120);
  const far = rig.spawn(ENEMY.SUPPORT, rig.h.x + 900);
  rig.run(9);
  for (const id of [near, far]) {
    const d = Math.abs(rig.enemy(id).x - rig.h.x);
    assert.ok(d >= def.holdMin - 20 && d <= def.holdMax + 20, `${Math.round(d)} px away`);
  }
  assert.equal(rig.h.hp, rig.h.maxHp);
  assert.deepEqual(rig.fx(FX.CHEER), [], 'and with nobody to look after but each other it says nothing');
});

test('support: a tell, and then the wounded near it are healed and hurried; those out of earshot are not', () => {
  const rig = createRig();
  const id = ready(rig, 350);
  const near = wounded(rig, 450);
  const deaf = wounded(rig, 350 + def.hears + 120);
  rig.run(def.tell - 0.1);
  const telling = rig.view.enemies.find((e) => e.id === id);
  assert.equal(telling.state, 'windup', 'it can be seen coming');
  assert.equal(rig.enemy(near).hp, 1);
  rig.run(0.3);
  assert.equal(rig.fx(FX.CHEER).length, 1);
  assert.equal(rig.fx(FX.CHEER)[0].r, def.hears);
  assert.equal(rig.enemy(near).hp, 1 + def.heal, 'so many points, whoever it is');
  assert.equal(rig.enemy(deaf).hp, 1);
  assert.equal(rig.enemy(near).haste, def.haste);
  assert.equal(rig.view.enemies.find((e) => e.id === near).cheered, true);
  assert.equal(rig.view.enemies.find((e) => e.id === deaf).cheered, false);
  rig.run(def.cheer);
  assert.equal(rig.enemy(near).haste, 1, 'it wears off');
  assert.equal(rig.view.enemies.find((e) => e.id === near).cheered, false);
  assert.equal(rig.fx(FX.CHEER).length, 1, 'and it takes a breath before the next');
  rig.run(def.every);
  assert.equal(rig.fx(FX.CHEER).length, 2);
});

test('support: nobody is healed past what they had', () => {
  const rig = createRig();
  ready(rig, 350);
  const id = rig.spawn(ENEMY.RUSHER, rig.h.x + 420, GROUND, { inert: true });
  rig.enemy(id).hp = rig.enemy(id).maxHp - def.heal / 2;
  rig.run(1.2);
  assert.equal(rig.enemy(id).hp, rig.enemy(id).maxHp);
});

test('support: whoever has fallen to bits and may get up again gets up at once', () => {
  const rig = createRig();
  ready(rig, 350);
  const id = rig.spawn(ENEMY.PILE, rig.h.x + 420, GROUND);
  rig.run(1.2);
  assert.ok(1.2 < ENEMIES[ENEMY.PILE].reassemble);
  assert.equal(rig.enemy(id).type, ENEMY.RUSHER);
  assert.equal(rig.enemy(id).rewarded, false, 'and pays no more than it would have');
});

test('support: a champion does not listen, and a hasted elite goes back to its own pace', () => {
  const rig = createRig();
  ready(rig, 350);
  const champion = wounded(rig, 420);
  rig.enemy(champion).champion = true;
  const hasted = wounded(rig, 450, ENEMY.BRUTE, { elite: ELITE_MOD.HASTED });
  rig.run(1.2);
  assert.equal(rig.enemy(champion).hp, 1);
  assert.equal(rig.enemy(champion).haste, 1);
  assert.equal(rig.enemy(hasted).haste, TUNING.elite.hasteMult * def.haste);
  rig.run(def.cheer);
  assert.equal(rig.enemy(hasted).haste, TUNING.elite.hasteMult);
});

test('support: a hard knock shuts it up, and killing it takes nineteen ordinary blows', () => {
  const rig = createRig();
  const id = ready(rig, 50);
  const other = wounded(rig, 160);
  rig.run(0.3);
  assert.equal(rig.enemy(id).state, 'windup');
  rig.H.reportFrom('h1', { enemyId: id, damage: 0, knockX: 420, cause: 'hit' });
  assert.notEqual(rig.enemy(id).state, 'windup');
  rig.run(def.every - 1);
  assert.equal(rig.enemy(other).hp, 1);
  assert.equal(Math.ceil(def.health / CLASSES.fletcher.blow), 19);
});

test('support: it does nothing for them from off the screen', () => {
  const rig = createRig({ mission: arenaMission({ width: 9000, gateX: 8000 }) });
  const id = ready(rig, 900, { });
  wounded(rig, 980);
  rig.enemy(id).stunT = 0;
  rig.enemy(id).speed = 0; // it cannot come any nearer
  rig.run(4);
  assert.deepEqual(rig.fx(FX.CHEER), []);
});
