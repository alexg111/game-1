// The primary weapon is driven entirely by its WeaponSpec: modes, paths, and every per-projectile number.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FX } from '../src/shared/contracts.js';
import { createRig, flatMission, makeInput } from '../src/sim/testkit.js';
import { testHeroStats } from '../src/sim/session.js';

const GROUND = 600;
const bow = (over = {}) => ({
  id: 'testbow', mode: 'auto', path: 'straight', damage: 10, interval: 0.2, count: 1, spread: 0, speed: 1100, gravity: 0,
  life: 0.8, pierce: 0, ricochet: 0, size: 4, knockback: 0, burstCount: 3, burstGap: 0.06, chargeTime: 0.6, chargeMult: 3,
  blastRadius: 0, element: null, elementPower: 0, ...over,
});
const stats = (primary = {}, over = {}) => ({ ...testHeroStats('fletcher'), critChance: 0, critMult: 2, primary: bow(primary), ...over });
const shots = (rig) => rig.fx(FX.SHOT).filter((e) => e.kind === 'testbow').length;
const HEALTH = { rusher: 10, flyer: 10, shooter: 20 }; // what these tests measure blows with, whatever the real ones have
const dummy = (rig, type, dx) => rig.spawn(type, rig.h.x + dx, GROUND, { inert: true, hp: HEALTH[type] });
const degrees = (p) => (Math.atan2(p.vy, p.vx) * 180) / Math.PI;

test('weapon auto: fires every interval while fire is held, and only then', () => {
  const rig = createRig({ stats: stats() });
  rig.run(2, () => rig.aim({ fire: true }));
  assert.equal(shots(rig), 10, 'one shot every 0.2 s for 2 s');
  rig.run(1, () => rig.aim());
  assert.equal(shots(rig), 10, 'nothing while released');
  rig.step(rig.aim({ fire: true }), 1);
  assert.equal(shots(rig), 11, 'ready again at once');
});

test('weapon feel: a common enemy takes nineteen quick hits of ten, a brute, who shrugs off a fifth of each, about sixty-eight', () => {
  const rig = createRig({ stats: stats() });
  const rusher = rig.spawn('rusher', rig.h.x + 300, GROUND, { inert: true });
  const shoot = () => {
    rig.step(rig.aim({ fire: true }), 1);
    rig.run(0.5, () => rig.aim());
  };
  for (let i = 0; i < 18; i++) shoot();
  assert.ok(rig.enemy(rusher), 'eighteen are not enough');
  shoot();
  assert.equal(rig.enemy(rusher), null, 'the rusher is gone');
  assert.equal(shots(rig), 19);
  assert.equal(rig.fx(FX.KILL).filter((e) => e.kind === 'rusher').length, 1);
  assert.equal(rig.view.hud.kills, 1);

  const brute = dummy(rig, 'brute', 300);
  for (let i = 0; i < 900 && rig.enemy(brute); i++) rig.step(rig.aim({ fire: true }));
  assert.equal(rig.enemy(brute), null);
  const hits = rig.fx(FX.HIT).filter((e) => e.kind === 'brute').length;
  assert.ok(hits >= 67 && hits <= 69, `about 68 hits to kill a brute, took ${hits}`);
});

test('weapon charge: hold to charge, release to fire; a full charge multiplies damage and adds 3 pierce', () => {
  const rig = createRig({ stats: stats({ mode: 'charge', chargeTime: 0.6, chargeMult: 3, interval: 0.3 }) });
  const ids = [300, 330, 360, 390].map((dx) => dummy(rig, 'shooter', dx)); // 20 health each
  rig.step(rig.aim({ fire: true }), 1);
  assert.equal(shots(rig), 0, 'nothing leaves while charging');
  rig.step(rig.aim(), 1);
  assert.equal(shots(rig), 1, 'released: an almost uncharged shot');
  rig.run(0.5, () => rig.aim());
  const first = rig.enemy(ids[0]);
  assert.ok(first.hp > 9 && first.hp <= 10, `a tap does about base damage, left ${first.hp}`);
  assert.equal(rig.enemy(ids[1]).hp, 20, 'and does not pierce');

  rig.run(0.3, () => rig.aim({ fire: true }));
  const half = rig.view.heroes[0].charge;
  assert.ok(half > 0.4 && half < 0.6, `half charged after half the charge time, got ${half}`);
  rig.run(0.7, () => rig.aim({ fire: true }));
  assert.equal(rig.view.heroes[0].charge, 1);
  assert.equal(shots(rig), 1, 'still holding');
  rig.step(rig.aim(), 1);
  assert.equal(shots(rig), 2);
  rig.run(0.5, () => rig.aim());
  for (const id of ids) assert.equal(rig.enemy(id), null, 'a full charge does 30 and passes through three extra enemies');
  assert.equal(rig.view.heroes[0].charge, 0);
});

test('weapon burst: burstCount shots burstGap apart, then the interval', () => {
  const rig = createRig({ stats: stats({ mode: 'burst', burstCount: 3, burstGap: 0.06, interval: 0.5 }) });
  const ticks = [];
  let seen = 0;
  rig.step((tick) => {
    if (shots(rig) > seen) { seen = shots(rig); ticks.push(tick); }
    return rig.aim({ fire: tick === 0 });
  }, 40);
  assert.equal(shots(rig), 3, 'one tap gives the whole burst');
  assert.ok(ticks[1] - ticks[0] >= 3 && ticks[1] - ticks[0] <= 4, 'about 0.06 s between burst shots');
  assert.ok(ticks[2] - ticks[1] >= 3 && ticks[2] - ticks[1] <= 4);

  const held = createRig({ stats: stats({ mode: 'burst', burstCount: 3, burstGap: 0.06, interval: 0.5 }) });
  held.run(1.8, () => held.aim({ fire: true }));
  assert.equal(shots(held), 9, 'three bursts in 1.8 s: each takes 0.12 s plus the 0.5 s interval');
});

test('weapon paths: straight flies level, arc droops, lob lands where it is aimed', () => {
  const straight = createRig({ stats: stats({ path: 'straight', gravity: 900 }) });
  straight.step(straight.aim({ fire: true }), 1);
  const y0 = straight.ctx.projectiles[0].y;
  straight.run(0.3, () => straight.aim());
  assert.equal(straight.ctx.projectiles[0].y, y0, 'straight ignores gravity');

  const arc = createRig({ stats: stats({ path: 'arc', gravity: 900, speed: 700, life: 2 }) });
  arc.step(arc.aim({ fire: true }, 300, -150), 1);
  const a0 = arc.ctx.projectiles[0].vy;
  arc.run(0.3, () => arc.aim());
  assert.ok(arc.ctx.projectiles[0].vy > a0 + 200, 'an arc is pulled down by its gravity');

  const lob = createRig({ stats: stats({ path: 'lob', gravity: 1800, speed: 900, life: 3, blastRadius: 60 }) });
  const targetX = lob.h.x + 400;
  lob.step(makeInput({ fire: true, aimX: targetX, aimY: GROUND - 4 }), 1);
  lob.run(1.5, () => lob.aim());
  const boom = lob.fx(FX.EXPLODE);
  assert.equal(boom.length, 1, 'a lobbed shot bursts when it lands');
  assert.ok(Math.abs(boom[0].x - targetX) < 40, `it lands by the aim point, off by ${boom[0].x - targetX}`);
  assert.ok(Math.abs(boom[0].y - GROUND) < 30);

  const far = createRig({ stats: stats({ path: 'lob', gravity: 1800, speed: 900, life: 3, blastRadius: 60 }) });
  far.step(makeInput({ fire: true, aimX: far.h.x + 2000, aimY: GROUND - 4 }), 1);
  far.run(2, () => far.aim());
  const reach = far.fx(FX.EXPLODE)[0].x - far.h.x;
  assert.ok(reach > 420 && reach < 540, `out of reach: thrown as far as it goes, ${reach} px`);
});

test('weapon count and spread: a shot fans its projectiles over the spread, plus a little scatter', () => {
  const rig = createRig({ stats: stats({ count: 5, spread: 40 }) });
  rig.step(rig.aim({ fire: true }), 1);
  const angles = rig.ctx.projectiles.map(degrees).sort((a, b) => a - b);
  assert.equal(angles.length, 5);
  const fan = angles[4] - angles[0];
  assert.ok(fan > 34 && fan < 46, `fan of about 40 degrees, got ${fan}`);
  assert.ok(Math.abs(angles[2]) < 4, 'centred on the aim');
  assert.equal(shots(rig), 1, 'one shot, five projectiles');

  const single = createRig({ stats: stats({ count: 1, spread: 10, interval: 0.05 }) });
  const seen = [];
  single.step(() => {
    for (const p of single.ctx.projectiles) if (!seen.includes(p)) seen.push(p);
    return single.aim({ fire: true });
  }, 240);
  const all = seen.map(degrees);
  assert.ok(all.length > 50);
  assert.ok(Math.max(...all) <= 5.01 && Math.min(...all) >= -5.01, 'scatter stays inside the spread');
  assert.ok(Math.max(...all) - Math.min(...all) > 5, 'and it does scatter');
});

test('weapon pierce: a projectile passes through that many extra enemies', () => {
  const rig = createRig({ stats: stats({ pierce: 2 }) });
  const ids = [300, 340, 380, 420].map((dx) => dummy(rig, 'rusher', dx));
  rig.step(rig.aim({ fire: true }), 1);
  rig.run(0.6, () => rig.aim());
  assert.deepEqual(ids.map((id) => rig.enemy(id) === null), [true, true, true, false]);
});

test('weapon ricochet: bounces off the ground that many times', () => {
  const run = (ricochet) => {
    const rig = createRig({ stats: stats({ ricochet }) });
    const id = dummy(rig, 'rusher', 400);
    rig.step(makeInput({ fire: true, aimX: rig.h.x + 200, aimY: GROUND }), 1); // into the ground, halfway
    rig.run(0.6, () => rig.aim());
    return rig.enemy(id) === null;
  };
  assert.equal(run(0), false, 'without ricochet the arrow stops in the ground');
  assert.equal(run(1), true, 'with one ricochet it skips up into the enemy behind');
});

test('weapon ricochet: off the ground it makes for the nearest enemy in reach, wherever that is', () => {
  const rig = createRig({ stats: stats({ ricochet: 1 }) });
  const above = rig.spawn('flyer', rig.h.x + 330, GROUND - 190, { inert: true, hp: HEALTH.flyer });
  const further = dummy(rig, 'rusher', 560);
  rig.run(0.1);
  rig.step(makeInput({ fire: true, aimX: rig.h.x + 200, aimY: GROUND }), 1);
  rig.run(0.6, () => rig.aim());
  assert.equal(rig.enemy(above), null, 'up and to the right, not on along the ground');
  assert.notEqual(rig.enemy(further), null);
});

test('a hammer: lobbed, it lands where it is aimed and bursts there, or on whoever is in the way', () => {
  const hammer = { path: 'lob', gravity: 1500, speed: 860, life: 2, blastRadius: 70, damage: 20 };
  const rig = createRig({ stats: stats(hammer) });
  const [behind, beside] = [dummy(rig, 'shooter', 400), dummy(rig, 'shooter', 440)];
  for (const id of [behind, beside]) rig.enemy(id).hp = rig.enemy(id).maxHp = 100;
  rig.run(0.1);
  rig.step(makeInput({ fire: true, aimX: rig.h.x + 400, aimY: GROUND - 25 }), 1);
  rig.run(1, () => rig.aim());
  assert.deepEqual([behind, beside].map((id) => rig.enemy(id).hp), [80, 80], 'both, once');
  assert.equal(rig.fx(FX.EXPLODE).length, 1);
});

test('a hammer that comes back has burst already: it hits once more on the way, and does not burst again', () => {
  const back = { ...stats({ path: 'lob', gravity: 1500, speed: 860, life: 2, blastRadius: 70, damage: 20 }), perks: { ...stats().perks, returning: true } };
  const rig = createRig({ stats: back });
  const [near, far] = [dummy(rig, 'shooter', 150), dummy(rig, 'shooter', 400)];
  for (const id of [near, far]) rig.enemy(id).hp = rig.enemy(id).maxHp = 100;
  rig.run(0.1);
  rig.step(makeInput({ fire: true, aimX: rig.h.x + 400, aimY: GROUND - 25 }), 1);
  rig.run(3, () => rig.aim());
  assert.deepEqual([near, far].map((id) => rig.enemy(id).hp), [80, 80], 'out over the near one, back through it');
  assert.equal(rig.fx(FX.EXPLODE).length, 1);
  assert.equal(rig.ctx.projectiles.length, 0, 'and it is in hand again');
});

test('weapon blast radius: explodes on impact for full damage to everything in the radius', () => {
  const rig = createRig({ stats: stats({ blastRadius: 80 }) });
  const near = [300, 330, 360].map((dx) => dummy(rig, 'rusher', dx));
  const far = dummy(rig, 'rusher', 500);
  rig.step(rig.aim({ fire: true }), 1);
  rig.run(0.6, () => rig.aim());
  for (const id of near) assert.equal(rig.enemy(id), null);
  assert.notEqual(rig.enemy(far), null);
  const boom = rig.fx(FX.EXPLODE);
  assert.equal(boom.length, 1);
  assert.equal(boom[0].r, 80);
});

test('weapon knockback: a hit pushes its target away', () => {
  const rig = createRig({ stats: stats({ knockback: 300 }) });
  const id = dummy(rig, 'shooter', 300);
  const x0 = rig.enemy(id).x;
  rig.step(rig.aim({ fire: true }), 1);
  rig.run(0.6, () => rig.aim());
  assert.ok(rig.enemy(id).x > x0 + 15, `pushed from ${x0} to ${rig.enemy(id).x}`);
  assert.equal(rig.enemy(id).hp, 10);
});

test('weapon crits: chance and multiplier come from the hero stats', () => {
  const sure = createRig({ stats: stats({}, { critChance: 1, critMult: 3 }) });
  const id = dummy(sure, 'shooter', 300);
  sure.step(sure.aim({ fire: true }), 1);
  sure.run(0.5, () => sure.aim());
  assert.equal(sure.enemy(id), null, '30 damage kills a 20 health shooter outright');
  assert.equal(sure.fx(FX.CRIT).length, 1);
  assert.equal(sure.fx(FX.CRIT)[0].value, 30);
  assert.equal(sure.fx(FX.HIT).length, 0);

  const never = createRig({ stats: stats({}, { critChance: 0 }) });
  const other = dummy(never, 'shooter', 300);
  never.step(never.aim({ fire: true }), 1);
  never.run(0.5, () => never.aim());
  assert.equal(never.enemy(other).hp, 10);
  assert.equal(never.fx(FX.CRIT).length, 0);
  assert.equal(never.fx(FX.HIT)[0].value, 10);
});

test('weapon: solid platforms stop projectiles, one-way platforms do not', () => {
  const wall = createRig({ mission: flatMission({ platforms: [{ x: 550, y: 400, w: 40, h: 200, oneWay: false }] }), stats: stats() });
  const hidden = dummy(wall, 'rusher', 400);
  wall.run(1, () => wall.aim({ fire: true }));
  assert.notEqual(wall.enemy(hidden), null, 'the wall protected it');

  const ledge = createRig({ mission: flatMission({ platforms: [{ x: 550, y: 556, w: 40, h: 16, oneWay: true }] }), stats: stats() });
  const open = dummy(ledge, 'rusher', 400);
  ledge.run(1, () => ledge.aim({ fire: true }));
  assert.equal(ledge.enemy(open), null, 'the arrow passed through the one-way platform');
});

test('weapon: aiming works in any direction, independent of movement', () => {
  const rig = createRig({ stats: stats() });
  const above = rig.spawn('flyer', rig.h.x - 200, GROUND - 300, { inert: true, hp: HEALTH.flyer });
  rig.run(0.6, () => makeInput({ moveX: 1, fire: true, aimX: rig.enemy(above) ? rig.enemy(above).x : 0, aimY: GROUND - 312 }));
  assert.equal(rig.enemy(above), null, 'shot up and behind while running right');
  assert.equal(rig.view.heroes[0].facing, -1, 'the hero faces the aim');
  assert.ok(rig.h.vx > 0);
});
