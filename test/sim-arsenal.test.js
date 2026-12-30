// Weapons that are neither shot nor swung: things that find their own way, come back, stay out on a string, whirl, ring,
// burn along a line, stand about and shoot by themselves, stop things and hit back, or run people over.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FX, NO_PERKS } from '../src/shared/contracts.js';
import { ENEMIES } from '../src/data/enemies.js';
import { TUNING } from '../src/data/tuning.js';
import { hurtHero } from '../src/sim/hero-body.js';
import { createRig, flatMission } from '../src/sim/testkit.js';
import { testHeroStats } from '../src/sim/session.js';

const GROUND = 600;
const arm = (over = {}) => ({
  id: 'testarm', mode: 'auto', path: 'straight', damage: 5, interval: 0.3, count: 1, spread: 0, speed: 600, gravity: 0, life: 0.6,
  pierce: 0, ricochet: 0, size: 8, knockback: 0, burstCount: 1, burstGap: 0, chargeTime: 0, chargeMult: 1, blastRadius: 0, grow: 0,
  pull: 0, pin: 0, chill: 0, chop: 0, barbs: 0, trail: null, seek: 0, again: 0, out: 0, homeward: false, hops: 0, ramp: 0, braces: 0,
  carry: false, swats: false, sentry: null, element: null, elementPower: 0, ...over,
});
const rigWith = (primary, { classId = 'fletcher', perks = {}, mission, ...over } = {}) => createRig({
  mission, stats: { ...testHeroStats(classId), critChance: 0, closeRangeBonus: 1, primary: arm(primary), perks: { ...NO_PERKS, ...perks }, ...over },
});
const HEALTH = { rusher: 10, flyer: 10, shooter: 20 }; // what these tests measure blows with, whatever the real ones have
const dummy = (rig, type, dx, dy = 0) => rig.spawn(type, rig.h.x + dx, GROUND + dy, { inert: true, hp: HEALTH[type] });
const settle = (rig) => rig.run(0.1, () => rig.aim());
const hold = (rig, seconds, ...aim) => rig.run(seconds, () => rig.aim({ fire: true }, ...aim));
const left = (rig, id) => { const e = rig.enemy(id); return e ? e.hp : 0; };
const mine = (rig) => rig.view.projectiles.filter((p) => p.kind === 'testarm');

test('seek: a shot let go the wrong way turns round and finds somebody by itself', () => {
  const lost = rigWith({ life: 2 });
  const found = rigWith({ life: 2, seek: 300 });
  for (const [rig, hp] of [[lost, 20], [found, 15]]) {
    const id = dummy(rig, 'shooter', 260);
    settle(rig);
    rig.step(rig.aim({ fire: true }, 100, -300), 1);
    rig.run(1.9, () => rig.aim());
    assert.equal(left(rig, id), hp);
  }
});

test('again: what stays out goes on striking the same one, so often and no more, and is not used up', () => {
  const rig = rigWith({ life: 3, seek: 400, again: 0.4, ricochet: 5, speed: 300, out: 1 });
  const id = dummy(rig, 'brute', 150);
  settle(rig);
  const full = left(rig, id);
  hold(rig, 2.6);
  const hits = Math.round((full - left(rig, id)) / (5 * 0.8));
  assert.ok(hits >= 3 && hits <= 7, `${hits} hits in two and a half seconds`);
  assert.equal(mine(rig).length, 1, 'and only so many are out at once');
});

test('again: each time round it is rolled anew whether it is a critical hit, on a string, out by itself or going round the hero', () => {
  const ways = {
    held: { path: 'held', out: 1, again: 0.1, speed: 1200, life: 0.25 },
    loose: { seek: 700, again: 0.1, life: 9, speed: 200, out: 1 },
    flail: { path: 'flail', mode: 'charge', chargeTime: 0.5, again: 0.1, orbit: 80, size: 40, out: 1, homeward: true },
  };
  for (const [way, spec] of Object.entries(ways)) {
    const rig = rigWith(spec, { critChance: 0.5, critMult: 3 });
    const id = dummy(rig, 'brute', 80);
    settle(rig);
    rig.enemy(id).hp = 1e6;
    hold(rig, 6, 80);
    const [critical, plain] = [rig.fx(FX.CRIT), rig.fx(FX.HIT)];
    assert.ok(critical.length >= 5 && plain.length >= 5, `${way}: ${critical.length} critical hits and ${plain.length} others`);
    assert.ok(critical.every((e) => e.value === 15) && plain.every((e) => e.value === 5), `${way}: three times as hard, and only those`);
  }
});

test('homeward: it comes back to the hand, striking again on the way, and has to be back before it can go again', () => {
  const rig = rigWith({ homeward: true, out: 1, pierce: 9, interval: 0.05, speed: 800, life: 0.4 });
  const id = dummy(rig, 'shooter', 150);
  settle(rig);
  hold(rig, 0.3);
  assert.equal(mine(rig).length, 1);
  rig.run(0.7, () => rig.aim());
  assert.equal(left(rig, id), 10, 'once out and once back');
  assert.equal(mine(rig).length, 0, 'caught');
  hold(rig, 0.1);
  assert.equal(mine(rig).length, 1);
});

test('homeward: whoever attacks faster has it back in the hand sooner', () => {
  const thrown = (haste) => {
    const rig = rigWith({ homeward: true, out: 1, pierce: 9, interval: 0.05, speed: 800, life: 0.4 }, { perks: { lowHealthFrenzy: { below: 2, haste, healPct: 0 } } });
    settle(rig);
    hold(rig, 6);
    return rig.fx(FX.SHOT).length;
  };
  const [plain, quick] = [thrown(0), thrown(0.5)];
  assert.ok(quick / plain > 1.4 && quick / plain < 1.6, `${quick} throws against ${plain}`);
});

test('held: it follows the aim for as long as fire is held, no further than its string, and comes home when let go', () => {
  const rig = rigWith({ path: 'held', out: 1, again: 0.2, speed: 1200, life: 0.25 }); // a string of 300
  settle(rig);
  hold(rig, 0.8, 200, -50);
  const [p] = mine(rig);
  assert.ok(Math.abs(p.x - rig.h.x - 200) < 12 && Math.abs(p.y - (rig.h.y - 34) + 50) < 12, `at the aim point: ${p.x - rig.h.x}, ${p.y - rig.h.y}`);
  hold(rig, 0.6, -900, 0);
  assert.ok(Math.abs(mine(rig)[0].x - rig.h.x + 300) < 12, 'round to the other side, at the end of the string');
  const id = rig.spawn('brute', rig.h.x - 300, GROUND, { inert: true });
  hold(rig, 1, -900, 0);
  assert.ok(left(rig, id) < ENEMIES.brute.health - 4 * 3 * 0.99, 'grinding away at whoever is there');
  rig.run(0.6, () => rig.aim());
  assert.equal(mine(rig).length, 0);
});

test('flail: it whirls round the hero while it is wound up, stopping arrows, and flies out when let go', () => {
  const rig = rigWith({ path: 'flail', mode: 'charge', chargeTime: 0.5, chargeMult: 4, again: 0.3, blastRadius: 0, homeward: true, out: 1, speed: 900, life: 0.35, size: 14, pierce: 3, orbit: 80 });
  const near = dummy(rig, 'brute', 80);
  const far = dummy(rig, 'shooter', 250);
  settle(rig);
  const full = left(rig, near);
  hold(rig, 1.2);
  assert.ok(left(rig, near) < full, 'whoever is close is hit by it going round');
  assert.equal(left(rig, far), 20);
  assert.equal(rig.view.heroes[0].charge, 1);
  rig.horde.spawnShot({ x: rig.h.x - 95, y: rig.h.y - 34, vx: 60, vy: 0, damage: 5 });
  const hp = rig.h.hp;
  hold(rig, 1);
  assert.equal(rig.h.hp, hp, 'nothing gets in');
  rig.run(0.3, () => rig.aim());
  assert.equal(left(rig, far), 0, 'four times as hard at the far end');
  rig.run(1, () => rig.aim());
  assert.equal(mine(rig).length, 0);
});

test('ring: it strikes all round the hero, whichever way they aim, and can draw everybody in', () => {
  const push = rigWith({ path: 'ring', blastRadius: 140, knockback: 300 });
  const ids = [-110, 60, 110].map((dx) => dummy(push, 'shooter', dx));
  const out = dummy(push, 'shooter', 220);
  settle(push);
  push.step(push.aim({ fire: true }), 1);
  push.step(push.aim(), 1);
  assert.deepEqual(ids.map((id) => left(push, id)), [15, 15, 15]);
  assert.equal(left(push, out), 20);
  assert.ok(push.enemy(ids[0]).vx < 0 && push.enemy(ids[2]).vx > 0);
  const pull = rigWith({ path: 'ring', blastRadius: 300, pull: 800 });
  const drawn = dummy(pull, 'shooter', 250);
  settle(pull);
  pull.step(pull.aim({ fire: true }), 1);
  pull.step(pull.aim(), 1);
  assert.ok(pull.enemy(drawn).vx < -200, 'in, and not out');
});

test('beam: it arrives at once, stops at the first body and at a wall, and burns hotter the longer it stays on one of them', () => {
  const rig = rigWith({ path: 'beam', interval: 0.1, speed: 3000, life: 0.2, ramp: 1 });
  const first = dummy(rig, 'brute', 300);
  const behind = dummy(rig, 'shooter', 420);
  settle(rig);
  const full = left(rig, first);
  hold(rig, 1);
  const early = full - left(rig, first);
  hold(rig, 1);
  const late = full - early - left(rig, first);
  assert.ok(late > early * 1.4, `${early} in the first second, ${late} in the second`);
  assert.equal(left(rig, behind), 20);
  const [shot] = rig.fx(FX.SHOT);
  assert.ok(shot.arc === 0 && shot.r > 230 && shot.r < 310, `the renderer is told how far it got: ${shot.r}`);
  const walled = rigWith({ path: 'beam', interval: 0.1, speed: 3000, life: 0.2 }, { mission: flatMission({ platforms: [{ x: 520, y: 480, w: 20, h: 120, oneWay: false }] }) });
  const safe = dummy(walled, 'shooter', 250);
  settle(walled);
  hold(walled, 0.5);
  assert.equal(left(walled, safe), 20);
});

// ---- a shaft of light: speed x life away at most, blastRadius to each side

const LIGHT = { path: 'shaft', speed: 3000, life: 0.15, blastRadius: 50, interval: 5, trail: { duration: 2, radius: 50, share: 0.4 } };
const lights = (rig) => rig.view.areas.filter((a) => a.kind === 'pool');
const shine = (rig, dx, dy = 0) => { settle(rig); rig.step(rig.aim({ fire: true }, dx, dy), 1); rig.step(rig.aim({}, dx, dy), 2); };

test('shaft: it comes down at once where they aim, on everybody from the ground there up, and on nobody on the way', () => {
  const rig = rigWith(LIGHT);
  const under = [dummy(rig, 'shooter', 300), dummy(rig, 'shooter', 345), dummy(rig, 'flyer', 280, -230)];
  const clear = [dummy(rig, 'shooter', 150), dummy(rig, 'shooter', 400), dummy(rig, 'flyer', 200, -230), dummy(rig, 'shooter', -300)];
  const full = [...under, ...clear].map((id) => { settle(rig); return left(rig, id); });
  shine(rig, 300);
  assert.deepEqual(under.map((id, i) => full[i] - left(rig, id)), [5, 5, 5]);
  assert.deepEqual(clear.map((id, i) => full[i + 3] - left(rig, id)), [0, 0, 0, 0]);
  assert.equal(mine(rig).length, 0, 'nothing flies');
  assert.equal(rig.fx(FX.EXPLODE).filter((e) => e.kind === 'testarm').length, 1, 'and it is seen to land');
});

test('shaft: nothing in between stops it, neither a wall nor a shield, and it reaches so far and no further', () => {
  const rig = rigWith(LIGHT, { mission: flatMission({ platforms: [{ x: 420, y: 300, w: 60, h: 300, oneWay: false }] }) });
  rig.place(300);
  const behind = rig.spawn('shooter', 580, GROUND, { inert: true, hp: 20, elite: 'shielded' });
  settle(rig);
  const full = left(rig, behind);
  shine(rig, 280);
  assert.ok(rig.ctx.seen.enemyById.get(behind) && left(rig, behind) < full);
  const far = rigWith(LIGHT);
  shine(far, 900);
  assert.equal(lights(far).length, 1);
  assert.ok(Math.abs(lights(far)[0].x - far.h.x - 450) < 1, `${lights(far)[0].x - far.h.x}`);
});

test('shaft: the light stands on whatever is under the spot: a ledge, a slope, or the top of what they aimed into; and it goes as high as they aim', () => {
  const rig = rigWith(LIGHT, { mission: flatMission({
    platforms: [{ x: 500, y: GROUND - 120, w: 200, h: 14, oneWay: true }, { x: 900, y: GROUND - 90, w: 200, h: 90, oneWay: false }],
    ramps: [{ x: 1300, w: 200, y0: GROUND, y1: GROUND - 100, oneWay: false }],
  }) });
  const stands = (from, x, y) => {
    rig.place(from);
    rig.run(5.2, () => rig.aim()); // until it may again
    rig.step(rig.aim({ fire: true }, x - rig.h.x, y - (rig.h.y - 34)), 1);
    rig.step(rig.aim(), 1);
    return lights(rig).at(-1).y;
  };
  assert.equal(stands(400, 600, GROUND - 145), GROUND - 120, 'on the ledge');
  assert.equal(stands(400, 600, GROUND - 40), GROUND, 'and under it');
  assert.equal(stands(750, 1000, GROUND - 30), GROUND - 90, 'not inside the block');
  assert.ok(Math.abs(stands(1200, 1400, GROUND - 10) - (GROUND - 50)) < 2, 'nor inside the hill');
  assert.equal(stands(1200, 1150, GROUND + 80), GROUND, 'nor under the ground');
  const high = rigWith(LIGHT);
  const up = dummy(high, 'flyer', 100, -400);
  settle(high);
  const full = left(high, up);
  shine(high, 100, -380);
  assert.equal(full - left(high, up), 5);
});

test('shaft: the light stays for as long as its trail says, on whoever walks into it, up in the air as well', () => {
  const rig = rigWith(LIGHT);
  shine(rig, 300);
  assert.ok(lights(rig)[0].high >= 250 && lights(rig)[0].r === 50);
  const ids = [dummy(rig, 'shooter', 300), dummy(rig, 'flyer', 300, -200)];
  settle(rig);
  const full = ids.map((id) => left(rig, id));
  rig.run(1.1, () => rig.aim());
  for (const [i, id] of ids.entries()) assert.ok(Math.abs(full[i] - left(rig, id) - 0.4 * 5) < 1e-6, `40% of it in a second: ${full[i] - left(rig, id)}`);
  rig.run(1.2, () => rig.aim());
  assert.equal(lights(rig).length, 0);
});

test('shaft: one more projectile is one more light over the edge of the first, and what waits for a critical hit or the nth shot goes off in it', () => {
  const two = rigWith({ ...LIGHT, count: 2 });
  const inBoth = dummy(two, 'shooter', 300);
  shine(two, 300);
  assert.equal(left(two, inBoth), 10);
  const [a, b] = lights(two).map((l) => l.x - two.h.x);
  assert.ok(Math.abs(b - a - 50) < 1 && Math.abs((a + b) / 2 - 300) < 1, `${a} and ${b}`);
  const nth = rigWith(LIGHT, { perks: { nthShotBlast: { n: 1, radius: 90, mult: 2 } } });
  const id = dummy(nth, 'shooter', 300);
  shine(nth, 300);
  assert.equal(left(nth, id), 10, 'twice as hard');
  const sharp = rigWith(LIGHT, { critChance: 1, critMult: 1, perks: { critBlast: { radius: 170, mult: 1, every: 1.5 } } });
  const beside = dummy(sharp, 'shooter', 420);
  dummy(sharp, 'shooter', 300);
  shine(sharp, 300);
  assert.equal(left(sharp, beside), 15);
});

test('plant: it stands where it lands and shoots by itself at whoever comes near; a new one too many replaces the oldest', () => {
  const rig = rigWith({ path: 'plant', gravity: 1600, speed: 700, out: 2, interval: 0.4, sentry: { life: 6, every: 0.4, range: 300 } });
  settle(rig);
  rig.step(rig.aim({ fire: true }, 150, 34), 1);
  rig.run(1.2, () => rig.aim());
  const [post] = mine(rig);
  assert.ok(post && post.vx === 0 && Math.abs(post.y - GROUND) < 12, 'on the ground');
  const id = dummy(rig, 'shooter', 360);
  const away = dummy(rig, 'shooter', 900);
  rig.place(200);
  rig.run(1.5, () => rig.aim());
  assert.ok(left(rig, id) < 20, 'nobody is holding it');
  assert.equal(left(rig, away), 20);
  for (let i = 0; i < 3; i++) { rig.step(rig.aim({ fire: true }, 100 + i * 60, 34), 1); rig.run(0.9, () => rig.aim()); }
  assert.equal(mine(rig).length, 2);
  assert.ok(!mine(rig).some((p) => p.id === post.id));
  rig.run(6.5, () => rig.aim());
  assert.equal(mine(rig).length, 0, 'they go out in the end');
});

test('plant: it comes down under where they aim, whatever height that is at', () => {
  for (const up of [34, 0, -60]) {
    const rig = rigWith({ path: 'plant', gravity: 1600, speed: 800, out: 1, sentry: { life: 6, every: 0.4, range: 300 } });
    settle(rig);
    rig.step(rig.aim({ fire: true }, 180, up), 1);
    rig.run(1.2, () => rig.aim());
    assert.ok(Math.abs(mine(rig)[0].x - rig.h.x - 180) < 16, `${mine(rig)[0].x - rig.h.x} px off`);
  }
});

test('plant: held down it puts down as many as may stand and leaves them be; it takes another press to move one', () => {
  const rig = rigWith({ path: 'plant', gravity: 1600, speed: 700, out: 2, interval: 0.2, sentry: { life: 20, every: 0.4, range: 300 } });
  settle(rig);
  hold(rig, 3, 150, 34);
  const ids = mine(rig).map((p) => p.id);
  assert.equal(ids.length, 2);
  rig.run(0.1, () => rig.aim());
  hold(rig, 1, 80, 34);
  assert.deepEqual(mine(rig).map((p) => ids.includes(p.id)), [true, false]);
});

test('hops: it goes from one to the next, each of them once, and then home', () => {
  const rig = rigWith({ hops: 3, homeward: true, out: 1, speed: 900, life: 0.6 });
  const ids = [200, 330, 460, 590].map((dx) => dummy(rig, 'shooter', dx));
  const fifth = dummy(rig, 'shooter', 720);
  settle(rig);
  rig.step(rig.aim({ fire: true }), 1);
  rig.run(1.6, () => rig.aim());
  assert.deepEqual(ids.map((id) => left(rig, id) < 20), [true, true, true, true]);
  assert.equal(left(rig, fifth), 20);
  assert.equal(mine(rig).length, 0);
});

test('braces: held back it is a shield that takes most of a blow from in front, and every blow winds it up', () => {
  const door = { path: 'swing', mode: 'charge', speed: 500, life: 0.2, spread: 140, chargeTime: 4, chargeMult: 5, braces: 0.7 };
  const hurt = (primary, side, blow = 8) => {
    const rig = rigWith(primary, { classId: 'warden' });
    settle(rig);
    hold(rig, 0.5);
    const { hp } = rig.h;
    hurtHero(rig.ctx, blow, rig.h.x + side * 44);
    rig.step(rig.aim({ fire: true }), 1);
    return { lost: hp - rig.h.hp, charge: rig.view.heroes[0].charge };
  };
  const [open, braced, behind] = [hurt({ ...door, braces: 0 }, 1), hurt(door, 1), hurt(door, -1)];
  assert.ok(open.lost > 0 && Math.abs(braced.lost - open.lost * 0.3) < 0.01, `${braced.lost} of ${open.lost}`);
  assert.equal(behind.lost, open.lost, 'not from behind');
  assert.ok(Math.abs(hurt(door, 1, 1e6).lost - hurt(door, -1, 1e6).lost * 0.3) < 0.01, 'however hard it is');
  assert.ok(braced.charge > open.charge + 0.15);
  const rig = rigWith(door, { classId: 'warden' });
  settle(rig);
  hold(rig, 0.3);
  assert.equal(rig.view.heroes[0].shield, true, 'and arrows are stopped as well');
  const from = rig.h.x;
  rig.run(1, () => rig.aim({ fire: true, moveX: 1 }));
  assert.ok(rig.h.x - from < 330 * TUNING.brace.pace * 1.1, 'at a shuffle');
});

test('lance: it does by running what it does not do standing, and a dodge is the fastest there is', () => {
  const lance = { path: 'lance', speed: 700, life: 0.2, spread: 50, again: 0.4, damage: 20, pierce: 9, knockback: 100 };
  const run = (input, dx = 260) => {
    const rig = rigWith(lance, { classId: 'warden' });
    const id = dummy(rig, 'brute', dx);
    settle(rig);
    const full = left(rig, id);
    for (let i = 0; i < 40 && left(rig, id) === full; i++) rig.step(rig.aim({ fire: true, ...input }));
    return full - left(rig, id);
  };
  const standing = run({}, 100);
  const running = run({ moveX: 1 });
  const dodging = run({ moveX: 1, dodge: true });
  assert.ok(standing > 0 && running > standing * 3 && dodging > running * 1.5, `${standing}, ${running}, ${dodging}`);
  assert.equal(run({ moveX: 1, fire: false }), 0);
});

test('carry: whoever is scooped up is taken along', () => {
  const rig = rigWith({ path: 'lance', speed: 400, life: 0.2, spread: 90, again: 0.12, damage: 1, pierce: 12, carry: true }, { classId: 'warden' });
  const id = dummy(rig, 'shooter', 160);
  settle(rig);
  const { x } = rig.enemy(id);
  rig.run(1.4, () => rig.aim({ fire: true, moveX: 1 }));
  assert.ok(rig.enemy(id).x > x + 200, `${rig.enemy(id).x - x} px further on`);
});

test('swats: a gust turns arrows round', () => {
  const rig = rigWith({ swats: true, interval: 0.1, size: 14, pierce: 12 });
  settle(rig);
  rig.horde.spawnShot({ x: rig.h.x + 260, y: rig.h.y - 34, vx: -380, vy: 0, damage: 5 });
  const { hp } = rig.h;
  hold(rig, 0.8);
  assert.equal(rig.h.hp, hp);
  assert.ok(rig.fx(FX.DEFLECT).length === 1);
});

test('perks: what grows with every enemy it goes through grows with every one it goes on to, and along a lance', () => {
  const lid = rigWith({ hops: 2, homeward: true, out: 1, speed: 900, life: 0.6, damage: 5 }, { perks: { pierceGrowth: 0.4 } });
  const ids = [200, 330, 460].map((dx) => dummy(lid, 'shooter', dx));
  settle(lid);
  lid.step(lid.aim({ fire: true }), 1);
  lid.run(1, () => lid.aim());
  assert.deepEqual(ids.map((id) => 20 - left(lid, id)).map((d) => Math.round(d * 100) / 100), [5, 7, 9.8]);
  const pole = rigWith({ path: 'lance', speed: 1200, life: 0.2, spread: 50, again: 2, damage: 20, pierce: 3 }, { perks: { pierceGrowth: 0.5 }, classId: 'warden' });
  const two = [100, 160].map((dx) => dummy(pole, 'shooter', dx));
  settle(pole);
  pole.step(pole.aim({ fire: true }), 1);
  pole.step(pole.aim(), 1);
  const [a, b] = two.map((id) => 20 - left(pole, id));
  assert.ok(Math.abs(b - 1.5 * a) < 1e-6 && a > 0);
});

test('a beam and a lance do a share of it to whoever they reach beyond what they do by themselves', () => {
  for (const spec of [{ path: 'beam', interval: 0.1, speed: 3000, life: 0.2 }, { path: 'lance', speed: 1200, life: 0.2, spread: 50, again: 2 }]) {
    const rig = rigWith({ ...spec, damage: 5, pierce: 2, beyond: 1 }, { classId: 'warden' });
    const ids = [90, 120, 150].map((dx) => dummy(rig, 'shooter', dx));
    settle(rig);
    rig.step(rig.aim({ fire: true }), 1);
    rig.step(rig.aim(), 1);
    const [a, b, c] = ids.map((id) => 20 - left(rig, id));
    assert.ok(a > 0 && Math.abs(a - b) < 1e-6 && Math.abs(c - TUNING.beyond * a) < 1e-6, `${spec.path}: ${a}, ${b}, ${c}`);
  }
});

test('perks: every so many ticks of a beam go off with a bang where it falls', () => {
  const rig = rigWith({ path: 'beam', interval: 0.1, speed: 3000, life: 0.2 }, { perks: { nthShotBlast: { n: 3, radius: 90, mult: 2 } } });
  dummy(rig, 'brute', 250);
  const beside = dummy(rig, 'shooter', 285);
  settle(rig);
  hold(rig, 0.65);
  assert.ok(left(rig, beside) < 20, 'the beam itself never gets as far as that');
  assert.ok(rig.fx(FX.EXPLODE).length === 2);
});

test('perks and bonuses work on the odd ones too: harder, more of them, and back again', () => {
  const beat = (over, perks) => {
    const rig = rigWith({ path: 'ring', blastRadius: 140, ...over }, { perks });
    const id = dummy(rig, 'brute', 80);
    settle(rig);
    const full = left(rig, id);
    rig.step(rig.aim({ fire: true }), 1);
    rig.run(0.25, () => rig.aim());
    return (full - left(rig, id)) / 0.8;
  };
  assert.ok(Math.abs(beat({}) - 5) < 1e-6);
  assert.ok(Math.abs(beat({ count: 2 }) - 5 * (1 + TUNING.swing.extra)) < 1e-6);
  assert.ok(Math.abs(beat({}, { returning: true }) - 5 * (1 + TUNING.swing.back)) < 1e-6);
  const two = rigWith({ path: 'held', out: 1, count: 2, again: 0.2, speed: 1200, life: 0.25 });
  settle(two);
  hold(two, 0.3);
  assert.equal(mine(two).length, 2);
  const burst = rigWith({ path: 'held', out: 1, again: 0.2, speed: 1200, life: 0.25 }, { perks: { dodgeBurst: 8 } });
  const ids = [-90, 90].map((dx) => dummy(burst, 'shooter', dx));
  settle(burst);
  burst.step(burst.aim({ dodge: true }), 3);
  assert.deepEqual(ids.map((id) => left(burst, id)), [15, 15], 'a dodge burst is one blow all the way round');
});
