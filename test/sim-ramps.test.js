// Ramps. A bank is solid earth down to the ground; a plank only holds feet, like a ledge that slopes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRig, flatMission, makeInput } from '../src/sim/testkit.js';
import { testHeroStats } from '../src/sim/session.js';
import { createLevel, heightOn, standY, surfaceBelow } from '../src/sim/level.js';
import { onLedge } from '../src/touch/jump.js';

const GROUND = 600;
const TOP = GROUND - 100;
const noAirJumps = (over) => ({ ...testHeroStats('fletcher'), airJumps: 0, ...over });
/** Up a bank from 600 to 800, along a block to 1000, down a bank to 1200. */
const hill = () => flatMission({
  platforms: [{ x: 800, y: TOP, w: 200, h: 100, oneWay: false }],
  ramps: [{ x: 600, w: 200, y0: GROUND, y1: TOP, oneWay: false }, { x: 1000, w: 200, y0: TOP, y1: GROUND, oneWay: false }],
});
/** A plank from the ground at 600 up to a ledge that starts at 840. */
const gangway = () => flatMission({
  platforms: [{ x: 840, y: GROUND - 120, w: 240, h: 16, oneWay: true }],
  ramps: [{ x: 600, w: 240, y0: GROUND, y1: GROUND - 120, oneWay: true }],
});
const under = (x) => (x <= 600 || x >= 1200 ? GROUND : x < 800 ? GROUND - (x - 600) / 2 : x <= 1000 ? TOP : TOP + (x - 1000) / 2);

test('ramps: a hero runs over a hill both ways, without a jump and without leaving the ground', () => {
  for (const dir of [1, -1]) {
    const rig = createRig({ mission: hill(), stats: noAirJumps() });
    rig.place(dir > 0 ? 520 : 1280);
    rig.run(0.1);
    let highest = GROUND;
    rig.step((tick, r) => {
      assert.ok(r.h.onGround, `on the ground at ${r.h.x.toFixed(1)}, ${r.h.y.toFixed(1)}`);
      assert.ok(Math.abs(r.h.y - under(r.h.x)) < 0.6, `at ${r.h.x.toFixed(1)} the feet are at ${r.h.y.toFixed(1)}, the hill at ${under(r.h.x).toFixed(1)}`);
      highest = Math.min(highest, r.h.y);
      return makeInput({ moveX: dir });
    }, 160);
    assert.equal(highest, TOP);
    assert.ok(dir > 0 ? rig.h.x > 1220 : rig.h.x < 580, `got across: ${rig.h.x}`);
    assert.equal(rig.h.y, GROUND);
  }
});

test('ramps: standing still on a slope is standing still', () => {
  const rig = createRig({ mission: hill() });
  rig.place(700, GROUND - 200);
  rig.run(1);
  assert.equal(rig.h.x, 700);
  assert.equal(rig.h.y, GROUND - 50);
  assert.equal(rig.h.onGround, true);
});

test('ramps: a dash follows the slope up and down', () => {
  for (const [x, dir] of [[610, 1], [1010, 1]]) {
    const rig = createRig({ mission: hill() });
    rig.place(x, under(x));
    rig.run(0.1);
    rig.step((tick) => makeInput({ moveX: dir, dodge: tick % 60 === 6 }), 14);
    assert.ok(rig.h.x > x + 90, `it went ${rig.h.x - x}`);
    assert.ok(Math.abs(rig.h.y - under(rig.h.x)) < 0.6, `${rig.h.y} on ${under(rig.h.x)}`);
  }
});

test('ramps: the horde walks up a bank after a hero, small and large', () => {
  for (const type of ['rusher', 'burster', 'brute', 'shooter']) {
    const rig = createRig({ mission: hill(), stats: { ...testHeroStats('fletcher'), maxHealth: 1e6 } });
    rig.place(900, TOP);
    rig.run(0.1);
    const id = rig.spawn(type, 420, GROUND, { hp: 1e6 });
    let up = GROUND;
    rig.step((tick, r) => { const e = r.enemy(id); if (e) up = Math.min(up, e.y); return makeInput(); }, 60 * (type === 'brute' ? 7 : 5));
    if (type === 'shooter') continue; // it stays where it can shoot from
    assert.ok(up <= TOP + 1, `${type} got up to ${up}`);
  }
});

test('ramps: a bank stops arrows, theirs and ours, and a plank stops neither', () => {
  const reach = (mission) => {
    const rig = createRig({ mission });
    rig.place(500);
    rig.run(0.1);
    rig.horde.spawnShot({ x: 560, y: GROUND - 20, vx: 400, vy: 0, damage: 1 });
    let ours = 0;
    let theirs = 0;
    rig.step((tick, r) => {
      for (const p of r.ctx.projectiles) ours = Math.max(ours, p.x);
      for (const s of r.ctx.shots) theirs = Math.max(theirs, s.x);
      return makeInput({ fire: tick < 12, aimX: 2000, aimY: r.h.y - 34 });
    }, 90);
    return [ours, theirs];
  };
  const [ours, theirs] = reach(hill());
  assert.ok(ours > 600 && ours < 800, `ours got to ${ours}`);
  assert.ok(theirs > 600 && theirs < 700, `theirs got to ${theirs}`);
  const [past, by] = reach(gangway());
  assert.ok(past > 900 && by > 900, `${past}, ${by}`);
});

test('ramps: a plank is run up from its foot, passed under from behind, and dropped through', () => {
  const rig = createRig({ mission: gangway(), stats: noAirJumps() });
  rig.place(540);
  rig.run(0.1);
  rig.run(1.2, makeInput({ moveX: 1 }));
  assert.equal(rig.h.y, GROUND - 120, 'up it, and onto the ledge');

  rig.place(1000);
  rig.run(0.1);
  rig.step((tick, r) => { assert.equal(r.h.y, GROUND); return makeInput({ moveX: -1 }); }, 90);
  assert.ok(rig.h.x < 600, 'underneath, all the way out');

  rig.place(760, GROUND - 100);
  rig.run(0.2);
  assert.equal(rig.h.y, GROUND - 80);
  assert.equal(rig.h.onOneWay, true);
  assert.equal(onLedge(rig.view), true, 'and a thumb can ask for it');
  rig.step(makeInput({ down: true, jump: true }), 2);
  rig.run(0.6, makeInput({ down: true }));
  assert.equal(rig.h.y, GROUND);
});

test('ramps: what falls on a slope lies on it, and what arrives there stands on it', () => {
  const level = createLevel(hill());
  assert.equal(standY(level, 700), GROUND - 50);
  assert.equal(surfaceBelow(level, 1100, 100), GROUND - 50);
  const above = createLevel(gangway());
  assert.equal(standY(above, 720), GROUND, 'nobody arrives on a plank');
  assert.equal(surfaceBelow(above, 720, 100), GROUND - 60, 'but a pool can lie on one');
  assert.equal(surfaceBelow(above, 720, GROUND - 30), GROUND, 'or under it');
  assert.equal(heightOn(hill().ramps[0], -500), GROUND);

  const rig = createRig({ mission: hill(), dropRoller: () => ({ gold: 5, xp: 0, items: [], food: false, charge: false, key: false }) });
  rig.place(200);
  rig.run(0.1);
  rig.horde.hurt(rig.spawn('rusher', 700, GROUND - 50, { inert: true }), 1e9);
  rig.run(1.5);
  const [coin] = rig.ctx.pickups;
  assert.ok(Math.abs(coin.y - under(coin.x)) < 0.6 && coin.onGround, `the coin is at ${coin.x}, ${coin.y}`);
});

test('ramps: something that bounces comes off a slope the way the slope faces', () => {
  const stats = testHeroStats('fletcher');
  const rig = createRig({ mission: hill(), stats: { ...stats, primary: { ...stats.primary, ricochet: 3, count: 1, spread: 0, path: 'straight', gravity: 0 } } });
  rig.place(400);
  rig.run(0.1);
  let turned = null;
  rig.step((tick, r) => {
    const p = r.ctx.projectiles[0];
    if (p && p.vy < -100 && !turned) turned = { vx: p.vx, vy: p.vy };
    return makeInput({ fire: tick < 8, aimX: 2000, aimY: r.h.y - 34 });
  }, 60);
  assert.ok(turned, 'it went up');
});
