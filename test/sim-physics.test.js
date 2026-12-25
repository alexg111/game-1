// Level and hero physics: ground, solid platforms, one-way platforms, gates, and the jump rules.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FX } from '../src/shared/contracts.js';
import { createRig, flatMission, arenaMission, makeInput } from '../src/sim/testkit.js';
import { testHeroStats } from '../src/sim/session.js';

const GROUND = 600;
const noAirJumps = () => ({ ...testHeroStats('fletcher'), airJumps: 0 });

test('physics: a falling hero lands on the ground and stays there', () => {
  const rig = createRig();
  rig.place(400, GROUND - 300);
  rig.run(0.2);
  assert.ok(rig.h.y > GROUND - 300 && rig.h.y < GROUND, 'still falling');
  assert.equal(rig.h.onGround, false);
  rig.run(1);
  assert.equal(rig.h.y, GROUND);
  assert.equal(rig.h.onGround, true);
  assert.equal(rig.h.vy, 0);
  assert.equal(rig.fx(FX.LAND).length, 1);
});

test('physics: running reaches the hero move speed and stops at the level edges', () => {
  const rig = createRig();
  rig.run(1, makeInput({ moveX: 1, aimX: 5000, aimY: GROUND - 34 }));
  assert.equal(rig.h.vx, rig.ctx.stats.moveSpeed);
  assert.ok(rig.h.x > 400 + 300 && rig.h.x < 400 + 330);
  rig.run(4, makeInput({ moveX: -1 }));
  assert.equal(rig.h.x, rig.h.w / 2, 'stopped by the left edge of the level');
});

test('physics: a solid platform blocks from the side, carries from above and stops a head from below', () => {
  const mission = flatMission({
    platforms: [
      { x: 600, y: 480, w: 200, h: 120, oneWay: false }, // a block standing on the ground
      { x: 1000, y: 420, w: 200, h: 30, oneWay: false }, // a floating slab
    ],
  });
  const rig = createRig({ mission, stats: noAirJumps() });

  rig.run(1.5, makeInput({ moveX: 1 }));
  assert.equal(rig.h.x, 600 - rig.h.w / 2, 'stopped by the side of the block');
  assert.equal(rig.h.y, GROUND);

  rig.step(makeInput({ moveX: 1, jump: true }), 40); // hold jump: clears the 120 px block
  rig.run(0.5, makeInput({ moveX: 0 }));
  assert.equal(rig.h.y, 480, 'standing on top of the block');
  assert.equal(rig.h.onGround, true);
  assert.ok(rig.h.x > 600 && rig.h.x < 800);

  rig.place(1100, GROUND);
  rig.run(0.1);
  let top = GROUND;
  rig.step((tick) => {
    top = Math.min(top, rig.h.y);
    return makeInput({ jump: true });
  }, 60);
  assert.ok(Math.abs(top - (450 + rig.h.h)) < 16, `head stopped at the slab's underside, feet got to ${top}`);
  assert.equal(rig.h.y, GROUND);
});

test('physics: a one-way platform lets a hero up through it, holds them, and drops them on down + jump', () => {
  const mission = flatMission({ platforms: [{ x: 600, y: 480, w: 300, h: 16, oneWay: true }] });
  const rig = createRig({ mission, stats: noAirJumps() });
  rig.place(700, GROUND);
  rig.run(0.1);

  rig.run(0.2, makeInput({ moveX: 1 }));
  assert.ok(rig.h.x > 700, 'walking under it is not blocked');
  rig.place(700, GROUND);
  rig.run(0.1);

  rig.step(makeInput({ jump: true }), 30);
  rig.run(0.6);
  assert.equal(rig.h.y, 480, 'landed on the platform from above');
  assert.equal(rig.h.onGround, true);
  assert.equal(rig.h.onOneWay, true);

  rig.step(makeInput({ down: true }), 10);
  assert.equal(rig.h.y, 480, 'down alone does nothing');

  rig.step(makeInput({ down: true, jump: true }), 2);
  rig.run(0.6, makeInput({ down: true }));
  assert.equal(rig.h.y, GROUND, 'down + jump dropped through');
});

test('physics: a closed gate blocks heroes, but not enemies or projectiles, and opens when its spawners fall', () => {
  const mission = arenaMission({ spawners: [{ x: 300, y: GROUND }], gateX: 1000, start: { x: 700 } });
  const rig = createRig({ mission, stats: { ...testHeroStats('fletcher'), maxHealth: 100000 } });
  rig.run(0.1);
  assert.equal(rig.view.gates.length, 1);
  assert.equal(rig.view.gates[0].open, false);

  rig.run(2, makeInput({ moveX: 1 }));
  assert.ok(rig.h.x < 1000, `the gate holds the hero back, x = ${rig.h.x}`);
  assert.ok(rig.h.x > 950);
  const heldAt = rig.h.x;

  // a projectile passes the gate and hurts an enemy beyond it
  const far = rig.spawn('brute', 1300, GROUND);
  rig.run(0.6, () => rig.aim({ fire: true }, 300, -10));
  assert.ok(rig.enemy(far).hp < rig.enemy(far).maxHp, 'arrows cross a closed gate');

  // an enemy walks through the closed gate to reach the hero
  rig.run(1); // let the last arrows land first
  const walker = rig.spawn('rusher', 1250, GROUND);
  rig.run(2.5);
  const w = rig.enemy(walker);
  assert.ok(w && w.x < 1000 + 30, `the rusher crossed the gate, x = ${w && w.x}`);
  assert.equal(rig.h.x <= heldAt + 1, true);

  // destroy the spawner: the gate opens and the hero can pass
  rig.horde.hurt(far, 1e9);
  rig.horde.hurt(walker, 1e9);
  rig.horde.hurt(rig.H.spawners[0].id, 1e9);
  rig.run(0.2);
  assert.equal(rig.view.gates[0].open, true);
  assert.equal(rig.fx(FX.GATE_OPEN).length, 1);
  rig.run(1, makeInput({ moveX: 1 }));
  assert.ok(rig.h.x > 1000, 'through the open gate');
});

test('physics: coyote time allows a jump just after leaving a ledge, and not later', () => {
  const mission = flatMission({ platforms: [{ x: 300, y: 400, w: 300, h: 200, oneWay: false }] });
  const leave = (waitTicks) => {
    const rig = createRig({ mission, stats: noAirJumps() });
    rig.place(590, 400);
    rig.run(0.05);
    rig.step((tick, r) => makeInput({ moveX: 1 }), 1);
    while (rig.h.onGround) rig.step(makeInput({ moveX: 1 }));
    rig.step(makeInput({ moveX: 1 }), waitTicks);
    rig.step(makeInput({ moveX: 1, jump: true }));
    return rig.h.vy;
  };
  assert.ok(leave(3) < -500, 'jumped 3 ticks after leaving the ledge');
  assert.ok(leave(9) > 0, 'no jump 9 ticks after leaving the ledge');
});

test('physics: a jump pressed just before landing is buffered', () => {
  const landingTick = () => {
    const probe = createRig({ stats: noAirJumps() });
    probe.place(400, GROUND - 200);
    probe.step(null, 2);
    while (!probe.h.onGround) probe.step();
    return probe.ticks;
  };
  const jumpsWhenPressed = (ticksEarly) => {
    const rig = createRig({ stats: noAirJumps() });
    rig.place(400, GROUND - 200);
    rig.step(null, landingTick() - ticksEarly);
    rig.step(makeInput({ jump: true }), 1);
    rig.step(makeInput({ jump: false }), ticksEarly + 3);
    return rig.fx(FX.JUMP).length;
  };
  assert.equal(jumpsWhenPressed(4), 1, 'pressed 4 ticks early: jumps on landing');
  assert.equal(jumpsWhenPressed(12), 0, 'pressed 12 ticks early: forgotten');
});

test('physics: jump height depends on how long jump is held', () => {
  const peak = (holdTicks) => {
    const rig = createRig({ stats: noAirJumps() });
    rig.run(0.1);
    let top = GROUND;
    rig.step((tick) => {
      top = Math.min(top, rig.h.y);
      return makeInput({ jump: tick - 6 < holdTicks });
    }, 80);
    return GROUND - top;
  };
  const tap = peak(3);
  const full = peak(60);
  assert.ok(full > 145 && full < 165, `a held jump rises about 155 px, got ${full}`);
  assert.ok(tap < full * 0.6, `a tapped jump is much lower, got ${tap}`);
  assert.ok(tap > 20);
});

test('physics: air jumps come from stats and refill on landing', () => {
  const press = (rig, times) => {
    for (let i = 0; i < times; i++) {
      rig.step(makeInput({ jump: true }), 4);
      rig.step(makeInput({ jump: false }), 4);
    }
  };
  const countJumps = (airJumps) => {
    const rig = createRig({ stats: { ...testHeroStats('fletcher'), airJumps } });
    rig.run(0.1);
    press(rig, 3); // three presses, all before the first jump could have landed
    return rig.fx(FX.JUMP).length;
  };
  assert.equal(countJumps(0), 1);
  assert.equal(countJumps(1), 2);
  assert.equal(countJumps(2), 3);

  const rig = createRig({ stats: { ...testHeroStats('fletcher'), airJumps: 1 } });
  rig.run(0.1);
  press(rig, 3);
  assert.equal(rig.fx(FX.JUMP).length, 2);
  rig.run(2);
  assert.equal(rig.h.onGround, true);
  press(rig, 2);
  assert.equal(rig.fx(FX.JUMP).length, 4, 'both jumps are back after landing');
});
