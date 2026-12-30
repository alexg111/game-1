// What sets the weapons apart beyond their numbers: swings, weapons that both chop and throw, barbs that stay in, clouds
// that lie about, and the blow that abilities go by whatever is in the hand.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FX, NO_PERKS } from '../src/shared/contracts.js';
import { SPAWNER } from '../src/data/enemies.js';
import { TUNING } from '../src/data/tuning.js';
import { arenaMission, createRig, flatMission } from '../src/sim/testkit.js';
import { testHeroStats } from '../src/sim/session.js';

const GROUND = 600;
const blade = (over = {}) => ({
  id: 'testblade', mode: 'auto', path: 'swing', damage: 10, interval: 0.3, count: 1, spread: 120, speed: 500, gravity: 0,
  life: 0.2, pierce: 0, ricochet: 0, size: 10, knockback: 0, burstCount: 1, burstGap: 0, chargeTime: 0, chargeMult: 1,
  blastRadius: 0, grow: 0, pull: 0, pin: 0, chill: 0, chop: 0, barbs: 0, trail: null, element: null, elementPower: 0, ...over,
});
const stats = (primary = {}, perks = {}, over = {}) => ({ ...testHeroStats('fletcher'), critChance: 0, primary: blade(primary), perks: { ...NO_PERKS, ...perks }, ...over });
const HEALTH = { rusher: 10, flyer: 10, shooter: 20 }; // what these tests measure blows with, whatever the real ones have
const dummy = (rig, type, dx, dy = 0) => rig.spawn(type, rig.h.x + dx, GROUND + dy, { inert: true, hp: HEALTH[type] });
const once = (rig, ...aim) => { rig.run(0.35, () => rig.aim()); rig.step(rig.aim({ fire: true }, ...aim), 1); rig.step(rig.aim({}, ...aim), 2); };
const left = (rig, id) => { const e = rig.enemy(id); return e ? e.hp : 0; };

test('a swing strikes at once, with nothing in the air, as far as its reach and no further', () => {
  const rig = createRig({ stats: stats({ pierce: 9 }) });
  const near = dummy(rig, 'shooter', 90);
  const far = dummy(rig, 'shooter', 160); // its edge is 147 px off: the reach is 500 x 0.2 + 10
  once(rig);
  assert.equal(rig.ctx.projectiles.length, 0);
  assert.equal(left(rig, near), 10);
  assert.equal(left(rig, far), 20);
  const [shot] = rig.fx(FX.SHOT);
  assert.deepEqual([shot.kind, shot.r, shot.arc], ['testblade', 110, 120], 'the renderer is told how far and how wide');
});

test('a swing goes as wide as its spread, and never misses what is on top of the hero', () => {
  const rig = createRig({ stats: stats({ pierce: 9 }) });
  const behind = dummy(rig, 'shooter', -80);
  const hugging = dummy(rig, 'shooter', -8);
  const above = dummy(rig, 'flyer', 10, -140);
  once(rig);
  assert.equal(left(rig, behind), 20, 'nothing behind');
  assert.equal(left(rig, hugging), 10);
  assert.equal(left(rig, above), 10, 'nor straight up, outside the arc');
  once(rig, 10, -300);
  assert.equal(left(rig, above), 0, 'until it is aimed there');
});

test('a swing goes through as many as the weapon pierces, the nearest first', () => {
  const rig = createRig({ stats: stats({ pierce: 1 }) });
  const ids = [100, 60, 80].map((dx) => dummy(rig, 'shooter', dx));
  once(rig);
  assert.deepEqual(ids.map((id) => left(rig, id)), [20, 10, 10]);
});

test('whoever a swing reaches beyond what the weapon does by itself takes a share of it', () => {
  const rig = createRig({ stats: stats({ pierce: 2, beyond: 1 }) });
  const ids = [60, 80, 100].map((dx) => dummy(rig, 'shooter', dx));
  once(rig);
  assert.deepEqual(ids.map((id) => left(rig, id)), [10, 10, 20 - 10 * TUNING.beyond]);
});

test('a swing knocks away, pulls in, holds still and freezes as a shot does', () => {
  const push = createRig({ stats: stats({ knockback: 300 }) });
  const a = dummy(push, 'shooter', 80);
  once(push);
  assert.ok(push.enemy(a).vx > 0);
  const pin = createRig({ stats: stats({ pin: 0.8 }) });
  const b = dummy(pin, 'shooter', 80);
  once(pin);
  assert.ok(pin.enemy(b).stunT > 0.5);
  const cold = createRig({ stats: stats({ chill: 1 }) });
  const c = dummy(cold, 'shooter', 80);
  once(cold);
  assert.ok(cold.enemy(c).frozenT > 0);
});

test('a swing can be wound up, and lands when it is let go', () => {
  const rig = createRig({ stats: stats({ mode: 'charge', chargeTime: 0.5, chargeMult: 4 }) });
  const brute = dummy(rig, 'brute', 90);
  rig.step(rig.aim(), 2);
  const full = left(rig, brute);
  rig.run(0.6, () => rig.aim({ fire: true }));
  assert.equal(left(rig, brute), full);
  rig.step(rig.aim(), 3);
  assert.ok(Math.abs(full - left(rig, brute) - 40 * 0.8) < 1e-6, 'four times the damage, less what a knight shrugs off');
});

test('perks work on a swing: it comes back, carries on worse for the next, bursts, and an extra projectile is a harder blow', () => {
  const back = createRig({ stats: stats({}, { returning: true }) });
  const a = dummy(back, 'brute', 90);
  back.step(back.aim(), 2);
  const full = left(back, a);
  once(back);
  back.run(0.4, () => back.aim());
  assert.ok(Math.abs(full - left(back, a) - 8 * (1 + TUNING.swing.back)) < 1e-6);

  const worse = createRig({ stats: stats({ pierce: 5 }, { pierceGrowth: 0.5 }) });
  const [b1, b2] = [60, 90].map((dx) => dummy(worse, 'shooter', dx));
  once(worse);
  assert.deepEqual([left(worse, b1), left(worse, b2)], [10, 5]);

  const burst = createRig({ stats: stats({}, { nthShotBlast: { n: 1, radius: 90, mult: 1.5 } }) });
  const c1 = dummy(burst, 'shooter', 90);
  const c2 = dummy(burst, 'shooter', 160);
  once(burst);
  assert.deepEqual([left(burst, c1), left(burst, c2)], [5, 5], 'the one struck is not hit twice, and its neighbour is caught');

  const two = createRig({ stats: stats({ count: 2 }) });
  const d = dummy(two, 'shooter', 90);
  once(two);
  assert.ok(Math.abs(left(two, d) - (20 - 10 * (1 + TUNING.swing.extra))) < 1e-6);
});

test('a dodge burst with a blade in the hand is one swing all the way round', () => {
  const rig = createRig({ stats: stats({}, { dodgeBurst: 8 }) });
  const ids = [-90, 60, 90].map((dx) => dummy(rig, 'shooter', dx));
  rig.step(rig.aim(), 2);
  rig.step(rig.aim({ dodge: true }), 3);
  assert.deepEqual(ids.map((id) => left(rig, id)), [10, 10, 10]);
});

test('a weapon that chops: thrown at whoever is far off, swung at whoever is close', () => {
  const rig = createRig({ stats: stats({ path: 'arc', gravity: 600, speed: 900, life: 0.7, chop: 100, count: 2, spread: 10 }) });
  const far = dummy(rig, 'brute', 320);
  once(rig);
  assert.equal(rig.ctx.projectiles.length, 2, 'both of them thrown');
  rig.run(0.8, () => rig.aim());
  const before = left(rig, far);
  const near = dummy(rig, 'shooter', 70);
  once(rig);
  assert.equal(rig.ctx.projectiles.length, 0, 'and now neither');
  assert.ok(left(rig, near) < 20);
  assert.equal(left(rig, far), before);
});

test('barbs stay in: they go on hurting for a while, more of them hurt more, and only so many fit', () => {
  const rig = createRig({ stats: stats({ damage: 2, barbs: 1 }) });
  const id = dummy(rig, 'brute', 90);
  rig.step(rig.aim(), 2);
  const full = left(rig, id);
  once(rig);
  const after = left(rig, id);
  assert.ok(after < full);
  rig.run(1, () => rig.aim());
  const oneBarb = after - left(rig, id);
  assert.ok(Math.abs(oneBarb - 2) < 0.1, `one barb: its share of the hit a second, got ${oneBarb}`);
  assert.ok(rig.view.enemies[0].barbs > 0, 'and they can be seen');
  rig.run(TUNING.barbs.time, () => rig.aim());
  const spent = left(rig, id);
  rig.run(1, () => rig.aim());
  assert.equal(left(rig, id), spent, 'they fall out in the end');
  for (let i = 0; i < 12; i++) { rig.step(rig.aim({ fire: true }), 1); rig.run(0.31, () => rig.aim()); }
  assert.equal(rig.enemy(id).barbStacks, TUNING.barbs.max);
});

test('a barb kills to the credit of whoever threw it', () => {
  const rig = createRig({ stats: stats({ damage: 6, barbs: 1 }) });
  const id = dummy(rig, 'rusher', 90);
  once(rig);
  assert.ok(rig.enemy(id));
  rig.run(1.2, () => rig.aim());
  assert.equal(rig.enemy(id), null);
  assert.equal(rig.view.hud.kills, 1);
});

test('a cloud leaves something lying about where it ends, which goes on hurting', () => {
  const rig = createRig({ stats: stats({ path: 'straight', speed: 900, life: 0.3, pierce: 12, spread: 0, trail: { duration: 2, radius: 80, share: 0.5 } }) });
  once(rig, 300, 60);
  rig.run(0.4, () => rig.aim());
  const pool = rig.view.areas.find((a) => a.kind === 'pool');
  assert.ok(pool && pool.r === 80 && pool.y === GROUND, 'on the ground');
  const id = rig.spawn('shooter', pool.x, GROUND, { inert: true, hp: HEALTH.shooter });
  rig.run(1.1, () => rig.aim());
  assert.ok(left(rig, id) < 20 && left(rig, id) >= 20 - 0.5 * 10 * 1.6);
});

// ---- a trail that is a line: the fire follows the puff along the ground, and the whole of it is one fire

const liner = (over = {}, mission) => createRig({ mission, stats: stats({ path: 'straight', speed: 820, life: 0.38, pierce: 12, spread: 0, trail: { duration: 3, radius: 45, share: 0.5, line: true }, ...over }) });
const patches = (rig) => rig.view.areas.filter((a) => a.kind === 'pool');
const FLIGHT = 820 * 0.38;
/** Every bit of ground from `from` to `to` px ahead of the hero is under one patch or another. */
const covers = (rig, from, to) => {
  for (let dx = from; dx <= to; dx += 5) if (!patches(rig).some((a) => Math.abs(a.x - rig.h.x - dx) <= a.r)) return false;
  return true;
};

test('a line of fire runs the whole way the puff went, and burns whoever stands anywhere on it once a tick', () => {
  const rig = liner();
  once(rig);
  rig.run(0.4, () => rig.aim());
  assert.ok(covers(rig, 30, FLIGHT), 'from the hand to the end of the flight, with no gap in it');
  assert.ok(patches(rig).every((a) => a.y === GROUND && a.r === 45 && a.x - a.r >= rig.h.x), 'and none of it under the hero');
  assert.equal(new Set(patches(rig).map((a) => a.id)).size, patches(rig).length, 'each with a number of its own, for whoever draws them');
  const [first, second] = patches(rig).map((a) => a.x - rig.h.x);
  const on = [first, (first + second) / 2, 160, 290].map((dx) => dummy(rig, 'shooter', dx)); // the second of them stands in two patches
  const off = [-90, FLIGHT + 130].map((dx) => dummy(rig, 'shooter', dx));
  rig.run(1.1, () => rig.aim());
  const lost = on.map((id) => 20 - left(rig, id));
  assert.ok(lost[0] >= 0.5 * 10 * 0.5 && lost[0] <= 0.5 * 10 * 1.6, `${lost[0]}`);
  for (const l of lost) assert.ok(Math.abs(l - lost[0]) < 1e-6, `the same for everybody: ${lost}`);
  for (const id of off) assert.equal(left(rig, id), 20);
  rig.run(2.2, () => rig.aim());
  assert.equal(patches(rig).length, 0, 'and all of it goes out together');
});

test('a line of fire is as long when it is aimed at the feet of somebody close by: the smoke rolls on along the ground', () => {
  const rig = liner();
  once(rig, 70, 34);
  rig.run(0.4, () => rig.aim());
  assert.ok(covers(rig, 30, FLIGHT - 30));
  const back = liner();
  once(back, -70, 34);
  back.run(0.4, () => back.aim());
  assert.ok(patches(back).every((a) => a.x < back.h.x) && patches(back).some((a) => a.x < back.h.x - 240), 'and so the other way');
});

test('a line of fire goes up a slope and along a ledge, stops at a wall, and is one patch when it is aimed at the sky', () => {
  const hill = liner({}, flatMission({ ramps: [{ x: 300, w: 400, y0: GROUND, y1: GROUND - 200, oneWay: false }] }));
  hill.place(280, GROUND);
  once(hill);
  hill.run(0.4, () => hill.aim());
  const up = patches(hill);
  assert.ok(up.length >= 4 && up.at(-1).x > 480);
  for (const a of up.filter((q) => q.x > 300)) assert.ok(Math.abs(a.y - (GROUND - (a.x - 300) / 2)) < 1, `on the slope at ${a.x}: ${a.y}`);
  const crest = liner({}, flatMission({ ramps: [{ x: 300, w: 260, y0: GROUND, y1: GROUND - 130, oneWay: false }], platforms: [{ x: 560, y: GROUND - 130, w: 600, h: 130, oneWay: false }] }));
  crest.place(430, GROUND - 65);
  once(crest);
  crest.run(0.4, () => crest.aim());
  assert.ok(patches(crest).length >= 4 && patches(crest).at(-1).x > 640 && patches(crest).at(-1).y === GROUND - 130, 'over the top of it');
  const shelf = liner({}, flatMission({ platforms: [{ x: 400, y: GROUND - 20, w: 90, h: 14, oneWay: true }] }));
  shelf.place(280, GROUND);
  once(shelf);
  shelf.run(0.4, () => shelf.aim());
  assert.ok(patches(shelf).length >= 4 && patches(shelf).every((a) => a.y === (a.x >= 400 && a.x <= 490 ? GROUND - 20 : GROUND)) && patches(shelf).some((a) => a.y < GROUND));
  const under = liner({}, flatMission({ platforms: [{ x: 200, y: GROUND - 60, w: 500, h: 12, oneWay: false }] }));
  under.place(300, GROUND);
  once(under, 300, -30);
  under.run(0.4, () => under.aim());
  assert.ok(patches(under).length > 0 && patches(under).every((a) => a.y === GROUND), 'and not through what is overhead');
  const walled = liner({}, flatMission({ platforms: [{ x: 500, y: 300, w: 60, h: 300, oneWay: false }] }));
  walled.place(350, GROUND);
  once(walled);
  walled.run(0.4, () => walled.aim());
  assert.ok(patches(walled).length > 0 && patches(walled).every((a) => a.x <= 500));
  const sky = liner();
  once(sky, 0, -300);
  sky.run(0.4, () => sky.aim());
  assert.equal(patches(sky).length, 1);
});

test('abilities and moves go by the hero\'s blow, not by what one shot of the weapon does', () => {
  const thump = (primary) => {
    const rig = createRig({ stats: stats(primary, {}, { blow: 10, groundMove: 'slam' }) });
    const id = dummy(rig, 'brute', 60);
    rig.step(rig.aim(), 2);
    const full = left(rig, id);
    rig.place(rig.h.x, GROUND - 200);
    rig.run(0.2, () => rig.aim());
    rig.step(rig.aim({ down: true }), 1);
    rig.run(0.4, () => rig.aim());
    return full - left(rig, id);
  };
  assert.ok(thump({ damage: 3 }) > 0);
  assert.equal(thump({ damage: 3 }), thump({ damage: 90 }));
});

test('a light hit chills less than a heavy one, so a fast weapon does not freeze everybody at once', () => {
  const chilled = (damage) => {
    const rig = createRig({ stats: stats({ damage, chill: 0.3 }, {}, { blow: 10 }) });
    const id = dummy(rig, 'brute', 60);
    once(rig);
    return rig.enemy(id).chill;
  };
  assert.ok(chilled(4) < 0.6 * chilled(10));
  assert.ok(chilled(20) > 1.5 * chilled(10));
});

test('a swing knocks hostile shots out of the air, in front of it and no further than it reaches', () => {
  const rig = createRig({ stats: stats() });
  rig.run(0.35, () => rig.aim());
  const shoot = (dx, vx) => rig.horde.spawnShot({ x: rig.h.x + dx, y: rig.h.y - 34, vx, vy: 0, damage: 5 });
  shoot(80, -10);
  shoot(-80, 10);
  shoot(200, -10);
  rig.step(rig.aim(), 2);
  assert.equal(rig.view.shots.length, 3);
  rig.step(rig.aim({ fire: true }), 1);
  rig.step(rig.aim(), 1);
  assert.deepEqual(rig.view.shots.map((s) => Math.sign(s.x - rig.h.x - 100)), [-1, 1]);
  assert.equal(rig.fx(FX.DEFLECT).length, 1);
});

test('a swing does not go through a wall', () => {
  const wall = { x: 460, y: 500, w: 20, h: 100, oneWay: false };
  const rig = createRig({ stats: stats({ pierce: 9 }), mission: flatMission({ platforms: [wall] }) });
  rig.place(430);
  const behind = rig.spawn('shooter', 510, GROUND, { inert: true, hp: HEALTH.shooter });
  once(rig);
  assert.equal(left(rig, behind), 20);
});

test('a grave takes a second of whatever stays in it, at once', () => {
  const rig = createRig({ stats: stats({ damage: 4, barbs: 0.8 }), mission: arenaMission({ spawners: [{ x: 1580, y: GROUND }] }) });
  once(rig);
  assert.ok(Math.abs((1 - rig.view.spawners[0].hp) * SPAWNER.health - 4 * 1.8) < 1e-6);
});
