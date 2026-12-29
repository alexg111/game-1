// Fervor: steps at 0, 8, 20, 36, 56 and 80 chained kills; drains after 3 s without a kill; a hit costs
// the progress towards the next step; each step is worth +25% gold and XP.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FX } from '../src/shared/contracts.js';
import { TUNING } from '../src/data/tuning.js';
import { createRig } from '../src/sim/testkit.js';
import { testHeroStats } from '../src/sim/session.js';
import { fervorStepFor } from '../src/sim/fervor.js';

const GROUND = 600;
const stats = (over = {}) => ({ ...testHeroStats('fletcher'), maxHealth: 1000, ...over });

/** Kill `n` far-away rushers on the first hero's account, a few per tick so the chain never breaks. */
function kills(rig, n, type = 'rusher') {
  for (let i = 0; i < n; i++) {
    rig.horde.hurt(rig.spawn(type, rig.h.x - 1500 - (i % 50), GROUND, { inert: true }), 1e9, { by: 'h1' });
    if (i % 10 === 9) rig.step(null, 2);
  }
  rig.run(0.1);
}

test('fervor: the step table', () => {
  assert.deepEqual([0, 2, 3, 6, 7, 12, 13, 19, 20, 29, 30, 500].map(fervorStepFor), [0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5]);
});

test('fervor: chained kills raise the meter through its five steps', () => {
  const rig = createRig({ stats: stats() });
  rig.place(3000);
  const expected = [[2, 0], [1, 1], [3, 1], [1, 2], [5, 2], [1, 3], [6, 3], [1, 4], [9, 4], [1, 5], [10, 5]];
  for (const [more, step] of expected) {
    kills(rig, more);
    assert.equal(rig.view.hud.fervorStep, step, `after ${rig.view.hud.kills} kills`);
  }
  assert.equal(rig.view.hud.kills, 40);
  assert.equal(rig.view.hud.fervorFill, 1, 'the meter is full at the top step');
  assert.equal(rig.fx(FX.FERVOR_UP).length, 5);
  assert.equal(rig.ctx.fervor.peak, 5);
});

test('fervor: fill shows progress to the next step', () => {
  const rig = createRig({ stats: stats() });
  rig.place(3000);
  kills(rig, 1);
  assert.ok(Math.abs(rig.view.hud.fervorFill - 1 / 3) < 1e-9, '1 of the 3 kills that step 1 needs');
  kills(rig, 2);
  assert.equal(rig.view.hud.fervorFill, 0);
  kills(rig, 1);
  assert.equal(rig.view.hud.fervorFill, 0.25, '1 of the 4 kills between step 1 and step 2');
});

test('fervor: five seconds without a kill start to drain it, and a kill stops the drain', () => {
  const rig = createRig({ stats: stats() });
  rig.place(3000);
  kills(rig, 9);
  assert.equal(rig.view.hud.fervorStep, 2);
  rig.run(4.8);
  assert.equal(rig.ctx.fervor.points, 9, 'nothing drains in the first five seconds');
  rig.run(2.2); // 7.1 s since the last kill: about 2 s of drain
  const drained = 9 - rig.ctx.fervor.points;
  assert.ok(Math.abs(drained - TUNING.fervor.drainPerSecond * 2.1) < 0.5, `drained ${drained}`);
  assert.equal(rig.view.hud.fervorStep, 1, 'fell below 7');
  assert.equal(rig.fx(FX.FERVOR_DOWN).length, 1);
  kills(rig, 1);
  const held = rig.ctx.fervor.points;
  rig.run(2.5);
  assert.equal(rig.ctx.fervor.points, held, 'the kill reset the five seconds');
});

test('fervor: taking a hit costs the progress towards the next step, never a step', () => {
  const rig = createRig({ stats: stats() });
  rig.place(3000);
  kills(rig, 15);
  assert.equal(rig.view.hud.fervorStep, 3);
  rig.horde.spawnShot({ x: rig.h.x + 60, y: GROUND - 30, vx: -380, vy: 0, damage: 10 });
  rig.run(0.5);
  assert.equal(rig.fx(FX.HERO_HURT).length, 1);
  assert.equal(rig.view.hud.fervorStep, 3, 'the step is kept');
  assert.equal(rig.ctx.fervor.points, 13, 'back to the start of it');
  assert.equal(rig.fx(FX.FERVOR_DOWN).length, 0);
  rig.run(TUNING.hero.hurtImmune);
  rig.horde.spawnShot({ x: rig.h.x + 60, y: GROUND - 30, vx: -380, vy: 0, damage: 10 });
  rig.run(0.5);
  assert.equal(rig.fx(FX.HERO_HURT).length, 2);
  assert.equal(rig.ctx.fervor.points, 13, 'a second hit costs no more');

  const fresh = createRig({ stats: stats() });
  fresh.place(3000);
  kills(fresh, 2);
  fresh.horde.spawnShot({ x: fresh.h.x + 60, y: GROUND - 30, vx: -380, vy: 0, damage: 10 });
  fresh.run(0.5);
  assert.equal(fresh.ctx.fervor.points, 0, 'at step 0 a hit empties the meter');
  assert.equal(fresh.fx(FX.FERVOR_DOWN).length, 0);
});

test('fervor: each step adds 25% gold and XP', () => {
  const rig = createRig({ stats: stats() });
  rig.place(3000);
  kills(rig, 1, 'brute');
  const xpBase = rig.view.hud.xp;
  assert.ok(xpBase > 0);
  kills(rig, 22); // step 4
  assert.equal(rig.view.hud.fervorStep, 4);
  const before = rig.view.hud.xp;
  kills(rig, 1, 'brute');
  assert.equal(rig.view.hud.xp - before, xpBase * 2, 'four steps: twice the XP');
});

test('fervor: fervorGain multiplies the kills that count', () => {
  const rig = createRig({ stats: stats({ fervorGain: 2 }) });
  rig.place(3000);
  kills(rig, 2);
  assert.equal(rig.view.hud.fervorStep, 1, '2 kills count as 4');
});
