// What the legendary items do in a fight: one test for each power, with the numbers of its own where they matter.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BLESSING, ENEMY, FX, NO_PERKS, PICKUP } from '../src/shared/contracts.js';
import { TUNING } from '../src/data/tuning.js';
import { arenaMission, createRig, flatMission, makeInput } from '../src/sim/testkit.js';
import { attackHaste } from '../src/sim/hero-attacks.js';
import { healHero, hurtHero } from '../src/sim/hero-body.js';
import { dealDamage } from '../src/sim/hero-damage.js';
import { spawnPickup } from '../src/sim/pickups.js';
import { testHeroStats } from '../src/sim/session.js';

const GROUND = 600;
/** A hero who throws one plain thing for 10 a time, with one perk switched on. */
const stats = (perks = {}, over = {}, classId = 'reaver') => {
  const kit = testHeroStats(classId);
  const { primary, ...rest } = over;
  return {
    ...kit, critChance: 0, critMult: 2, heavy: null, airJumps: 0, closeRangeBonus: 1, elementLast: 1, perks: { ...NO_PERKS, ...perks }, ...rest,
    primary: { ...testHeroStats('fletcher').primary, damage: 10, interval: 0.2, spread: 0, knockback: 0, ...primary },
  };
};
const post = (rig, dx, type = ENEMY.SHOOTER, hp = 1000, dy = 0) => rig.spawn(type, rig.h.x + dx, GROUND + dy, { inert: true, hp });
const lost = (rig, id) => Math.round((rig.enemy(id).maxHp - rig.enemy(id).hp) * 1000) / 1000;
const booms = (rig, kind) => rig.fx(FX.EXPLODE).filter((e) => !kind || e.kind === kind);
/** One shot, and what comes of it. */
function shoot(rig, n = 1, dx = 300, after = 0.35) {
  for (let i = 0; i < n; i++) {
    rig.step(rig.aim({ fire: true }, dx, 0), 1);
    rig.run(0.25, () => rig.aim({}, dx, 0));
  }
  rig.run(after, () => rig.aim({}, dx, 0));
}
const lob = { path: 'lob', gravity: 1600, speed: 880, life: 2, blastRadius: 60, damage: 20 };
/** Lob one at a point on the ground, `dx` away. */
const lobAt = (rig, dx, seconds = 2) => { rig.step(makeInput({ fire: true, aimX: rig.h.x + dx, aimY: GROUND - 4 }), 1); rig.run(seconds, () => rig.aim()); };

// ---------------------------------------------------------------- primaries

test('callDown: every nth shot brings lightning down on whoever it hits, and on those around them', () => {
  const rig = createRig({ stats: stats({ callDown: { n: 5, radius: 80, mult: 2 } }) });
  const [a, b] = [post(rig, 300), post(rig, 360)];
  rig.run(0.1);
  shoot(rig, 4);
  assert.deepEqual([lost(rig, a), lost(rig, b), booms(rig).length], [40, 0, 0]);
  shoot(rig, 1);
  assert.equal(booms(rig, 'lightning').length, 1);
  assert.equal(booms(rig, 'lightning')[0].element, 'storm');
  assert.ok(lost(rig, a) >= 50 + 20 && lost(rig, b) >= 20, `the arrow and the bolt on one, the bolt on the other: ${lost(rig, a)}, ${lost(rig, b)}`);
});

test('callDown: one bolt a shot however many arrows are in it, on the ground as well as on somebody', () => {
  const rig = createRig({ stats: stats({ callDown: { n: 1, radius: 80, mult: 2 } }, { primary: { count: 3, spread: 6 } }) });
  rig.run(0.1);
  rig.step(makeInput({ fire: true, aimX: rig.h.x + 150, aimY: GROUND }), 1);
  rig.run(0.5, () => rig.aim());
  assert.equal(booms(rig, 'lightning').length, 1);
});

test('skips: a hammer bounces on from where it burst, twice, for less each time', () => {
  const rig = createRig({ stats: stats({ skips: { n: 2, mult: 0.6 } }, { primary: lob }) });
  lobAt(rig, 300);
  const at = booms(rig).map((e) => Math.round(e.x - rig.h.x));
  assert.equal(at.length, 3);
  assert.ok(at[1] > at[0] + 60 && at[2] > at[1] + 60, `onwards: ${at}`);
  const id = createRig({ stats: stats({ skips: { n: 2, mult: 0.6 } }, { primary: lob }) });
  const far = post(id, at[1]);
  id.run(0.1);
  lobAt(id, 300);
  assert.ok(lost(id, far) >= 12, `the second is worth 0.6 of the first: ${lost(id, far)}`);
});

test('lingers: at the end of its flight an axe hangs where it is and goes on hitting', () => {
  const axe = { path: 'arc', gravity: 1000, speed: 700, life: 0.4, pierce: 3, size: 16 };
  const rig = createRig({ stats: stats({ lingers: { time: 1, every: 0.25, mult: 0.4 } }, { primary: axe }) });
  const id = post(rig, 190); // it comes down at about 180
  rig.run(0.1);
  rig.step(rig.aim({ fire: true }), 1);
  rig.run(0.6, () => rig.aim());
  const [p] = rig.ctx.projectiles;
  assert.ok(p && p.vx === 0 && p.vy === 0, 'hanging there');
  rig.run(1, () => rig.aim());
  assert.equal(rig.ctx.projectiles.length, 0, 'and then gone');
  assert.ok(lost(rig, id) >= 10 + 3 * 4 && lost(rig, id) <= 10 + 5 * 4, `once in passing, and about four times more: ${lost(rig, id)}`);
});

test('lingers and returning: it hangs first, and then comes home', () => {
  const rig = createRig({ stats: stats({ lingers: { time: 0.5, every: 0.25, mult: 0.4 }, returning: true }, { primary: { life: 0.3 } }) });
  rig.step(rig.aim({ fire: true }), 1);
  rig.run(0.6, () => rig.aim());
  assert.equal(rig.ctx.projectiles.length, 1);
  rig.run(0.4, () => rig.aim());
  assert.ok(rig.ctx.projectiles.length === 0 || rig.ctx.projectiles[0].vx < 0, 'on its way back, or back');
});

test('hearsay: a bolt that bursts on somebody goes on to the nearest who has not had it', () => {
  const rig = createRig({ stats: stats({ hearsay: { n: 2, radius: 260, mult: 0.5 } }, { primary: { blastRadius: 30, speed: 800 } }) });
  const ids = [post(rig, 200), post(rig, 330), post(rig, 460), post(rig, 590)];
  const beyond = post(rig, -260);
  rig.run(0.1);
  shoot(rig, 1, 300, 1);
  assert.deepEqual(ids.map((id) => lost(rig, id)), [10, 5, 2.5, 0], 'one, two, three, and no further');
  assert.equal(lost(rig, beyond), 0);
  assert.equal(rig.ctx.projectiles.length, 0);
});

test('hearsay: it stops when there is nobody near to tell', () => {
  const rig = createRig({ stats: stats({ hearsay: { n: 2, radius: 260, mult: 0.5 } }, { primary: { blastRadius: 30, speed: 800 } }) });
  const [near, far] = [post(rig, 200), post(rig, 700)];
  rig.run(0.1);
  shoot(rig, 1, 300, 1);
  assert.deepEqual([lost(rig, near), lost(rig, far)], [10, 0]);
});

test('drawsIn: a burst reaches further, pulls in whoever is around it, and never past the middle', () => {
  const pulls = (drawsIn) => {
    const rig = createRig({ stats: stats({ drawsIn }, { primary: { blastRadius: 120, knockback: 160, speed: 600 } }) });
    const [mid, side, close] = [post(rig, 300, ENEMY.SHOOTER), post(rig, 390, ENEMY.SHOOTER), post(rig, 312, ENEMY.SHOOTER)];
    rig.run(0.1);
    const at = [side, close].map((id) => rig.enemy(id).x - rig.enemy(mid).x);
    shoot(rig, 1, 300, 1);
    const hit = rig.fx(FX.EXPLODE)[0].x;
    return { before: at[0], side: rig.enemy(side).x - hit, close: rig.enemy(close).x - hit };
  };
  const [pushed, drawn] = [pulls(null), pulls({ reach: 1.5 })];
  assert.ok(pushed.side > drawn.side + 60, `pushed to ${pushed.side.toFixed(0)}, drawn to ${drawn.side.toFixed(0)}`);
  assert.ok(drawn.side > -20 && drawn.close > -20, `not out of the other side: ${drawn.side.toFixed(0)}, ${drawn.close.toFixed(0)}`);
  const radius = (drawsIn) => { const rig = createRig({ stats: stats({ drawsIn }, { primary: { blastRadius: 80 } }) }); post(rig, 200); rig.run(0.1); shoot(rig, 1, 200, 1); return rig.fx(FX.EXPLODE)[0].r; };
  assert.deepEqual([radius(null), radius({ reach: 1.5 })], [80, 120]);
});

test('riposte: a shot the shield stops goes back as one of the hero\'s own', () => {
  const rig = createRig({ stats: stats({ riposte: { mult: 3 } }, {}, 'warden') });
  const archer = post(rig, 420);
  rig.run(0.3);
  rig.horde.spawnShot({ x: rig.h.x + 200, y: GROUND - 34, vx: -380, vy: 0, damage: 10, ownerId: archer });
  rig.run(1.5, () => rig.aim());
  assert.equal(rig.h.hp, rig.h.maxHp);
  assert.equal(lost(rig, archer), 30);
  const bare = createRig({ stats: stats({}, {}, 'warden') });
  const other = post(bare, 420);
  bare.run(0.3);
  bare.horde.spawnShot({ x: bare.h.x + 200, y: GROUND - 34, vx: -380, vy: 0, damage: 10, ownerId: other });
  bare.run(1.5, () => bare.aim());
  assert.equal(lost(bare, other), 0, 'a shield alone only stops it');
});

test('nthShotFan: every nth throw is a great many more, wider', () => {
  const rig = createRig({ stats: stats({ nthShotFan: { n: 4, more: 6, spread: 50 } }, { primary: { count: 3, spread: 20 } }) });
  const thrown = [];
  for (let i = 0; i < 4; i++) {
    rig.step(rig.aim({ fire: true }), 1);
    thrown.push(rig.ctx.projectiles.length);
    rig.ctx.projectiles.length = 0;
    rig.run(0.25, () => rig.aim());
  }
  assert.deepEqual(thrown, [3, 3, 3, 9]);
});

// ---------------------------------------------------------------- heavies

const keg = { id: 'powderkeg', kind: 'placed', damage: 50, blastRadius: 120, charges: 1, cooldown: 0.5, fuse: 0.3, stun: 0, knockback: 0, pool: null, element: null, elementPower: 0 };

test('heavyRegrow: a charge comes back by itself, one at a time, up to what the hero can carry', () => {
  const rig = createRig({ stats: stats({ heavyRegrow: { every: 5 } }, { heavy: { ...keg, charges: 2 } }) });
  rig.run(12);
  assert.equal(rig.view.hud.heavyCharges, 2, 'full is full');
  for (let i = 0; i < 2; i++) { rig.step(rig.aim({ heavy: true }), 1); rig.run(0.6, () => rig.aim()); }
  assert.equal(rig.view.hud.heavyCharges, 0);
  rig.run(4.5);
  assert.equal(rig.view.hud.heavyCharges, 1);
  rig.run(5);
  assert.equal(rig.view.hud.heavyCharges, 2);
  rig.run(8);
  assert.equal(rig.view.hud.heavyCharges, 2);
});

test('heavyEcho: the horn sounds twice for one charge', () => {
  const horn = { ...keg, id: 'thunderhorn', kind: 'cone', blastRadius: 260, damage: 40 };
  const rig = createRig({ stats: stats({ heavyEcho: { delay: 0.8 } }, { heavy: { ...horn, charges: 2 } }) });
  const id = post(rig, 120);
  rig.run(0.1);
  rig.step(rig.aim({ heavy: true }), 1);
  rig.run(0.5, () => rig.aim());
  assert.equal(lost(rig, id), 40);
  rig.run(0.5, () => rig.aim());
  assert.equal(lost(rig, id), 80);
  rig.run(2, () => rig.aim());
  assert.equal(lost(rig, id), 80, 'and that is all');
  assert.equal(rig.view.hud.heavyCharges, 1);
  assert.equal(rig.fx(FX.HEAVY).length, 2);
});

// ---------------------------------------------------------------- helms and armor

test('steadyFervor: being hit costs none', () => {
  const points = (steadyFervor) => {
    const rig = createRig({ stats: stats({ steadyFervor }) });
    for (let i = 0; i < 25; i++) rig.horde.hurt(rig.spawn(ENEMY.SHOOTER, 3000 + i, GROUND, { inert: true }), 1e9, { by: 'h1' });
    rig.run(0.2);
    rig.horde.spawnShot({ x: rig.h.x + 60, y: GROUND - 30, vx: -380, vy: 0, damage: 10 });
    rig.run(0.5);
    assert.ok(rig.h.hp < rig.h.maxHp);
    return rig.ctx.fervor.points;
  };
  assert.deepEqual([points(false), points(true)], [20, 25]);
});

test('critBlast: a critical hit bursts, once a shot and no more often than every so many seconds, however quick the weapon', () => {
  const bursts = (interval) => {
    const rig = createRig({ stats: stats({ critBlast: { radius: 70, mult: 0.5, every: 1.5 } }, { critChance: 1, primary: { interval } }) });
    rig.spawn(ENEMY.BRUTE, 600, 600, { inert: true, hp: 1e6 });
    rig.run(4.6, () => rig.aim({ fire: true }));
    return rig.fx(FX.EXPLODE).filter((e) => e.kind === 'remark').length;
  };
  assert.deepEqual([bursts(0.1), bursts(0.5)], [3, 3]);
  const rig = createRig({ stats: stats({ critBlast: { radius: 70, mult: 0.5, every: 1.5 } }, { critChance: 1, primary: { pierce: 3 } }) });
  const [a, b, c] = [post(rig, 200), post(rig, 250), post(rig, 500)];
  rig.run(0.1);
  shoot(rig, 1, 300, 0.6);
  assert.equal(booms(rig, 'remark').length, 1);
  assert.deepEqual([lost(rig, a), lost(rig, b), lost(rig, c)], [30, 30, 20], 'a critical hit of 20 each, and 10 more on the two who were near the first');
  const plain = createRig({ stats: stats({ critBlast: { radius: 70, mult: 0.5, every: 1.5 } }) });
  post(plain, 200);
  plain.run(0.1);
  shoot(plain);
  assert.equal(booms(plain).length, 0);
});

test('ward: one hit does nothing, throws back whoever is near, and is then a while coming back', () => {
  const rig = createRig({ stats: stats({ ward: { every: 15, radius: 150, mult: 2 } }) });
  const id = post(rig, 60);
  rig.run(0.1);
  const x0 = rig.enemy(id).x;
  const arrow = () => { rig.horde.spawnShot({ x: rig.h.x - 60, y: GROUND - 30, vx: 380, vy: 0, damage: 10 }); rig.run(1); };
  arrow();
  assert.equal(rig.h.hp, rig.h.maxHp);
  assert.equal(lost(rig, id), 20);
  assert.ok(rig.enemy(id).x > x0 + 40);
  arrow();
  assert.ok(rig.h.hp < rig.h.maxHp, 'the next one counts');
  const hp = rig.h.hp;
  rig.run(14);
  arrow();
  assert.equal(rig.h.hp, hp);
});

test('lastStand: once a mission, on the way down, the hero stays up with the ability ready', () => {
  const rig = createRig({ stats: stats({ lastStand: { healPct: 0.25 } }) });
  const blow = () => { rig.horde.spawnShot({ x: rig.h.x + 60, y: GROUND - 30, vx: -380, vy: 0, damage: 900 }); rig.run(0.5); };
  rig.h.hp = 1;
  blow();
  assert.equal(rig.h.down, false);
  assert.equal(rig.h.hp, rig.h.maxHp * 0.25);
  assert.equal(rig.view.hud.ability, 1);
  assert.equal(rig.ctx.totals.downs, 0);
  blow();
  assert.equal(rig.h.hp, rig.h.maxHp * 0.25, 'safe for a moment');
  rig.run(1.5);
  blow();
  assert.equal(rig.h.down, true, 'and only once');
});

test('lastStand: nobody stands up with more health than they may ever have', () => {
  const rig = createRig({ stats: stats({ lastStand: { healPct: 0.75 }, onTheEdge: { cap: 0.4, guard: 0, more: 0 } }) });
  rig.h.hp = 1;
  rig.horde.spawnShot({ x: rig.h.x + 60, y: GROUND - 30, vx: -380, vy: 0, damage: 900 });
  rig.run(0.5);
  assert.equal(rig.h.down, false);
  assert.equal(rig.h.hp, rig.h.maxHp * 0.4);
});

// ---------------------------------------------------------------- boots and cloaks

test('slamWave: a slam sends a wave both ways, a jump does not, and it adds to the Juggernaut\'s', () => {
  const waves = (perks, act) => {
    const rig = createRig({ stats: stats(perks, { groundMove: 'slam' }) });
    const seen = new Set();
    act(rig, () => { for (const p of rig.ctx.projectiles) if (p.kind === 'wave') seen.add(p.id); });
    return seen.size;
  };
  const slam = (rig, look) => { rig.place(rig.h.x, GROUND - 200); rig.step(null, 8); rig.step(() => { look(); return rig.aim({ down: true }); }, 40); };
  const hop = (rig, look) => { rig.place(rig.h.x, GROUND - 200); rig.step(() => { look(); return rig.aim(); }, 40); };
  assert.equal(waves({ slamWave: { mult: 1.5 } }, slam), 2);
  assert.equal(waves({ slamWave: { mult: 1.5 } }, hop), 0);
  assert.equal(waves({ slamWave: { mult: 1.5 }, shockwave: true }, slam), 4);
  const rig = createRig({ stats: stats({ slamWave: { mult: 1.5 } }, { groundMove: 'slam' }) });
  const ids = [post(rig, -250), post(rig, 250)];
  rig.run(0.1);
  slam(rig, () => {});
  rig.run(0.5);
  for (const id of ids) assert.equal(lost(rig, id), 15, 'to the left and to the right');
});

test('stompChain: every head in a row is hit harder, until the ground', () => {
  const rig = createRig({ stats: stats({ stompChain: { more: 0.5, max: 4 } }, { groundMove: 'stomp' }) });
  const base = 10 * TUNING.stomp.damageMult;
  const id = post(rig, 0, ENEMY.SHOOTER, 100000);
  rig.run(0.1);
  rig.place(rig.h.x, GROUND - 200);
  const hits = [];
  let before = 0;
  for (let i = 0; i < 60 * 8 && hits.length < 6; i++) {
    rig.step(null, 1);
    const now = lost(rig, id);
    if (now > before) { hits.push(now - before); before = now; }
  }
  assert.deepEqual(hits.map((d) => Math.round((d / base) * 100) / 100), [1, 1.5, 2, 2.5, 3, 3], 'half as much again each time, up to four times');
  rig.place(rig.h.x + 200, GROUND).step(null, 3);
  rig.place(rig.h.x - 200, GROUND - 200);
  rig.step(null, 24);
  assert.ok(Math.abs(lost(rig, id) - before - base) < 0.01, 'and back to the beginning');
});

test('jumpFire: an air jump leaves fire on the ground beneath, a jump off the ground does not', () => {
  const rig = createRig({ stats: stats({ jumpFire: { radius: 100, duration: 2, mult: 1 } }, { airJumps: 1 }) });
  const id = post(rig, 40);
  rig.run(0.1);
  rig.step(rig.aim({ jump: true }), 1);
  rig.step(rig.aim({ jump: true }), 14);
  assert.equal(rig.ctx.pools.length, 0);
  rig.step(rig.aim(), 1);
  rig.step(rig.aim({ jump: true }), 1);
  assert.equal(rig.ctx.pools.length, 1);
  assert.deepEqual([rig.ctx.pools[0].y, rig.ctx.pools[0].element], [GROUND, 'fire']);
  rig.run(2.5);
  assert.ok(lost(rig, id) > 15, `burned for ${lost(rig, id)}`);
});

test('floatHaste: shooting is quicker while hovering or gliding, and only then', () => {
  const shots = (airMove, perks) => {
    const rig = createRig({ mission: flatMission(), stats: stats(perks, { airMove, primary: { interval: 0.2 } }) });
    rig.step(() => rig.aim({ jump: true }), 24); // to the top
    const n0 = rig.fx(FX.SHOT).length;
    rig.step(() => rig.aim({ jump: true, fire: true }), 60);
    return rig.fx(FX.SHOT).length - n0;
  };
  assert.ok(shots('hover', { floatHaste: 0.5 }) >= shots('hover', {}) + 2);
  const ground = (perks) => { const rig = createRig({ stats: stats(perks, { airMove: 'hover' }) }); rig.step(() => rig.aim({ fire: true }), 120); return rig.fx(FX.SHOT).length; };
  assert.equal(ground({ floatHaste: 0.5 }), ground({}));
});

// ---------------------------------------------------------------- trinkets

test('sharedFood: alone, food is worth half as much again', () => {
  const eats = (perks) => {
    const rig = createRig({ stats: stats(perks) });
    rig.h.hp = 10;
    spawnPickup(rig.ctx, PICKUP.FOOD, rig.h.x + 20, GROUND, 0);
    rig.run(1);
    return rig.h.hp - 10;
  };
  assert.equal(eats({}), rig0 * TUNING.food.healPct);
  assert.equal(eats({ sharedFood: { more: 0.5 } }), rig0 * TUNING.food.healPct * 1.5);
});
const rig0 = testHeroStats('reaver').maxHealth;

test('sharedFood: over a slow link that loses states, everybody is fed exactly once, and nobody who is down', () => {
  const heroes = [{ id: 'h1', stats: stats({ sharedFood: { more: 0.5 } }) }, { id: 'h2', stats: stats() }, { id: 'h3', stats: stats() }];
  const rig = createRig({ heroes, link: { rateHz: 15, delayMs: 150, loss: 0.2 } });
  const [one, two, three] = heroes.map((h) => rig.session.hero(h.id).debug.hero);
  rig.run(1);
  two.hp = 20;
  three.hp = 0;
  three.down = true;
  three.out = true;
  rig.run(0.6);
  spawnPickup(rig.ctx, PICKUP.FOOD, one.x + 20, GROUND, 0);
  rig.run(2.5);
  assert.equal(one.hp, one.maxHp, 'one is well, and eats it all the same because another is not');
  assert.equal(two.hp, 20 + two.maxHp * TUNING.food.healPct);
  assert.equal(three.hp, 0);
});

test('orbitGold: gold goes round the hero for a while and hits what it touches', () => {
  const perk = { time: 4, max: 3, radius: 70, mult: 0.5 };
  const rig = createRig({ stats: stats({ orbitGold: perk }) });
  const [near, far] = [post(rig, 70), post(rig, 250)];
  rig.run(0.1);
  const pay = (n) => { for (let i = 0; i < n; i++) spawnPickup(rig.ctx, PICKUP.GOLD, rig.h.x + 10, GROUND, 5); };
  pay(2);
  rig.run(0.6);
  const coins = () => rig.ctx.projectiles.filter((p) => p.kind === 'orbitgold');
  assert.equal(coins().length, 2);
  for (const p of coins()) assert.ok(Math.hypot(p.x - rig.h.x, p.y - (rig.h.y - 28)) <= 76, 'round the hero');
  rig.run(2);
  assert.ok(lost(rig, near) >= 10 && lost(rig, near) <= 80, `hit in passing, not ground to dust: ${lost(rig, near)}`);
  assert.equal(lost(rig, far), 0);
  pay(5);
  rig.run(0.6);
  assert.equal(coins().length, 3, 'no more than three at once');
  rig.run(5);
  assert.equal(coins().length, 0);
  assert.equal(rig.ctx.totals.gold, 35, 'and it is all still in the purse');
});

// ---------------------------------------------------------------- the second lot: helms, armor and trinkets

/** A blow of `amount`, however lately there was another. */
const hurt = (rig, amount) => { rig.h.invulnT = 0; assert.equal(hurtHero(rig.ctx, amount, rig.h.x + 50, 0), true); };

test('fromBehind: a hit from behind is always a critical one, and twice as hard; from in front it is what it was', () => {
  const rig = createRig({ stats: stats({ fromBehind: { mult: 2 } }) });
  const [front, back] = [post(rig, 200), post(rig, -200)];
  rig.run(0.1);
  rig.enemy(front).facing = -1;
  rig.enemy(back).facing = -1; // looking away
  rig.run(0.1);
  shoot(rig, 1, 200);
  shoot(rig, 1, -200);
  assert.deepEqual([lost(rig, front), lost(rig, back)], [10, 40]);
  assert.equal(rig.fx(FX.CRIT).length, 1);
  const lucky = createRig({ stats: stats({ fromBehind: { mult: 2 } }, { critChance: 1 }) });
  const id = post(lucky, -200);
  lucky.run(0.1);
  lucky.enemy(id).facing = -1;
  lucky.run(0.1);
  shoot(lucky, 1, -200);
  assert.equal(lost(lucky, id), 40, 'one critical hit is as good as another');
});

test('fromBehind: a grave has no back, and nor has a fire', () => {
  const rig = createRig({ mission: arenaMission(), stats: stats({ fromBehind: { mult: 2 } }) });
  rig.run(0.1);
  const [grave] = rig.ctx.seen.spawners;
  const hits = [];
  for (const fromX of [grave.x - 50, grave.x + 50]) hits.push(dealDamage(rig.ctx, grave, 10, { fromX }));
  assert.deepEqual(hits, [10, 10]);
  const id = post(rig, 200);
  rig.run(0.1);
  const seen = rig.ctx.seen.enemyById.get(id);
  assert.equal(dealDamage(rig.ctx, seen, 10, { fromX: seen.x - 50 * seen.facing, cause: 'fire' }), 10);
  assert.equal(dealDamage(rig.ctx, seen, 10, { fromX: seen.x - 50 * seen.facing }), 40);
});

test('halfCharge: the ability can be had at half charge, for less long; and at a full one, for all of it', () => {
  const rig = createRig({ stats: stats({ halfCharge: { lasts: 0.75 } }, { ability: { id: 'volley', power: 1, duration: 2, chargeNeeded: 100 } }) });
  const press = (points) => {
    rig.ctx.ability.activeT = 0;
    rig.ctx.ability.points = points;
    rig.run(0.1);
    const ready = rig.view.hud.abilityReady;
    rig.step(rig.aim({ ability: true }), 1);
    return [ready, rig.ctx.ability.activeT];
  };
  assert.deepEqual([press(49), press(50), press(100)], [[false, 0], [true, 1.5], [true, 2]]);
  assert.equal(rig.ctx.ability.points, 0);
  const plain = createRig({ stats: stats({}, { ability: { id: 'volley', power: 1, duration: 2, chargeNeeded: 100 } }) });
  plain.ctx.ability.points = 99;
  plain.step(plain.aim({ ability: true }), 1);
  assert.deepEqual([plain.view.hud.abilityReady, plain.ctx.ability.activeT], [false, 0]);
});

test('sharesBlow: whoever is nearest, within arm\'s reach, has a share of it', () => {
  const rig = createRig({ stats: stats({ sharesBlow: { share: 0.5 } }, { maxHealth: 100 }) });
  const [close, beside, far] = [post(rig, 60), post(rig, -100), post(rig, 200)];
  post(rig, 20, ENEMY.PILE);
  rig.run(0.1);
  hurt(rig, 20);
  rig.run(0.1);
  assert.equal(rig.h.hp, 90);
  assert.deepEqual([lost(rig, close), lost(rig, beside), lost(rig, far)], [10, 0, 0]);
  hurt(rig, 1000);
  assert.equal(rig.h.hp, 90 - 22.5, 'half of what one blow can take');
  const alone = createRig({ stats: stats({ sharesBlow: { share: 0.5 } }, { maxHealth: 100 }) });
  post(alone, 200);
  alone.run(0.1);
  hurt(alone, 20);
  assert.equal(alone.h.hp, 80, 'and nobody is nobody');
});

test('thornsAll: thorns strike everybody near, and harder', () => {
  const rig = createRig({ stats: stats({ thornsAll: { radius: 150, mult: 2 } }, { thorns: 6 }) });
  const [who, beside, far] = [post(rig, 60), post(rig, -120), post(rig, 260)];
  rig.run(0.1);
  rig.horde.spawnShot({ x: rig.h.x + 60, y: GROUND - 30, vx: -380, vy: 0, damage: 10, ownerId: who });
  rig.run(0.6);
  assert.deepEqual([lost(rig, who), lost(rig, beside), lost(rig, far)], [12, 12, 0]);
  const none = createRig({ stats: stats({ thornsAll: { radius: 150, mult: 2 } }) });
  const id = post(none, 60);
  none.run(0.1);
  none.horde.spawnShot({ x: none.h.x + 60, y: GROUND - 30, vx: -380, vy: 0, damage: 10, ownerId: id });
  none.run(0.6);
  assert.equal(lost(none, id), 0, 'no thorns, nothing');
});

test('onTheEdge: never above a share of the bar, and for that less taken and more dealt', () => {
  const perk = { onTheEdge: { cap: 0.4, guard: 0.35, more: 0.35 } };
  const rig = createRig({ stats: stats(perk, { maxHealth: 200 }) });
  const id = post(rig, 200);
  rig.run(0.1);
  assert.deepEqual([rig.h.hp, rig.h.maxHp, rig.view.hud.hpMost], [80, 200, 80]);
  shoot(rig, 1, 200);
  assert.equal(lost(rig, id), 13.5);
  hurt(rig, 20);
  assert.equal(rig.h.hp, 80 - 13);
  assert.equal(healHero(rig.ctx, 100), 13);
  hurt(rig, 1e6);
  assert.ok(Math.abs(rig.h.hp - (80 - 200 * 0.45 * 0.65)) < 1e-9, 'one blow goes by the whole bar, and then a third comes off it: nobody goes down in one');
  hurt(rig, 1e6);
  assert.equal(rig.h.down, true);
  rig.run(TUNING.secondWind.delay + 0.1);
  assert.equal(rig.h.hp, 80, 'a second wind gets no further either');
});

test('onTheEdge: everything that waits for low health is always on', () => {
  const frenzy = { below: 0.35, haste: 0.35, healPct: 0.01 };
  const rig = createRig({ stats: stats({ onTheEdge: { cap: 0.4, guard: 0.35, more: 0 }, lowHealthFrenzy: frenzy }, { maxHealth: 200, dmgLowHealth: 1.5 }) });
  const id = post(rig, 200);
  rig.run(0.1);
  assert.equal(rig.h.hp, 80);
  assert.equal(attackHaste(rig.ctx), 1.35);
  shoot(rig, 1, 200);
  assert.equal(lost(rig, id), 15);
  rig.h.hp = 78;
  rig.horde.hurt(post(rig, 900), 1e9, { by: 'h1' });
  rig.run(0.1);
  assert.equal(rig.h.hp, 80, 'kills heal, as far as there is room');
});

test('fervorFrenzy: a new step of Fervor doubles attack speed for a while, and a shrine\'s adds nothing to it', () => {
  const rig = createRig({ mission: flatMission({ shrines: [{ x: 400, y: GROUND, gives: BLESSING.FRENZY }] }), stats: stats({ fervorFrenzy: { time: 3 } }) });
  const kill = (n) => { for (let i = 0; i < n; i++) rig.horde.hurt(rig.spawn(ENEMY.SHOOTER, 3000 + i, GROUND, { inert: true }), 1e9, { by: 'h1' }); rig.run(0.1); };
  rig.run(0.1);
  kill(2);
  assert.equal(attackHaste(rig.ctx), 1);
  kill(1);
  assert.equal(attackHaste(rig.ctx), TUNING.shrine.frenzy);
  rig.run(3);
  assert.equal(attackHaste(rig.ctx), 1);
  rig.run(20);
  assert.ok(rig.view.hud.fervorStep === 0 && attackHaste(rig.ctx) === 1, 'on the way up, not on the way down');
  rig.step(rig.aim({ interact: true }), 1);
  rig.run(0.2);
  kill(4);
  assert.equal(rig.view.hud.fervorStep, 1, 'the same step again is a step again');
  assert.equal(attackHaste(rig.ctx), TUNING.shrine.frenzy);
});

// ---------------------------------------------------------------- finding one

test('a legendary is seen to land before it can be picked up, and says so once', () => {
  const rig = createRig({ stats: stats() });
  const item = (rarity) => ({ uid: 't', base: 'shortbow', slot: 'primary', classId: 'fletcher', rarity, ilvl: 1, affixes: [], legendary: rarity === 4 ? 'stormcallersstring' : null, name: 'x' });
  spawnPickup(rig.ctx, PICKUP.ITEM, rig.h.x + 300, GROUND - 60, 0, { item: item(3), vy: -300 });
  spawnPickup(rig.ctx, PICKUP.ITEM, rig.h.x + 30, GROUND - 60, 0, { item: item(4), vy: -500 });
  rig.run(0.36);
  assert.equal(rig.ctx.totals.items.length, 0, 'still in the air');
  rig.run(1.5);
  assert.equal(rig.fx(FX.TREASURE).length, 1, 'the epic has nothing to say');
  assert.equal(rig.fx(FX.TREASURE)[0].value, 4);
  assert.equal(rig.ctx.totals.items.length, 1);
});
