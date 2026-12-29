// Shove, the ground and air moves, the heavy weapon (all four kinds) and the class abilities.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FX, PICKUP } from '../src/shared/contracts.js';
import { TUNING } from '../src/data/tuning.js';
import { spawnPickup } from '../src/sim/pickups.js';
import { createRig, flatMission, makeInput } from '../src/sim/testkit.js';
import { testHeroStats } from '../src/sim/session.js';

const GROUND = 600;
const base = (over = {}) => ({ ...testHeroStats('fletcher'), critChance: 0, maxHealth: 100, ...over });
const HEALTH = { rusher: 10, flyer: 10, shooter: 20 }; // what these tests measure blows with, whatever the real ones have
const dummy = (rig, type, dx, dy = 0) => rig.spawn(type, rig.h.x + dx, GROUND + dy, { inert: true, hp: HEALTH[type] });
const tap = (rig, key, extra = {}) => {
  rig.step(rig.aim({ [key]: true, ...extra }), 1);
  rig.step(rig.aim(extra), 1);
};

// ---------------------------------------------------------------- shove

test('shove: knocks back and lightly damages what is in reach, on a cooldown', () => {
  const rig = createRig({ stats: base() });
  const near = dummy(rig, 'shooter', 50);
  const far = dummy(rig, 'shooter', 160);
  const x0 = rig.enemy(near).x;
  rig.run(0.1); // a hero can only shove what it has seen
  tap(rig, 'shove');
  rig.run(0.2);
  assert.equal(rig.fx(FX.SHOVE).length, 1);
  assert.equal(rig.enemy(near).hp, 20 - rig.ctx.stats.shoveDamage);
  assert.ok(rig.enemy(near).x > x0 + 30, 'pushed away');
  assert.equal(rig.enemy(far).hp, 20, 'out of reach');
  tap(rig, 'shove'); // a quarter of a second after the first: still cooling down
  assert.equal(rig.fx(FX.SHOVE).length, 1);
  rig.run(0.5);
  tap(rig, 'shove');
  assert.equal(rig.fx(FX.SHOVE).length, 2);
});

test('shove: turns a hostile shot around so that it hurts enemies instead', () => {
  const rig = createRig({ stats: base() });
  const archer = dummy(rig, 'shooter', 300);
  rig.horde.spawnShot({ x: rig.h.x + 200, y: GROUND - 30, vx: -380, vy: 0, damage: 10, ownerId: archer });
  rig.run(0.4); // about 145 px travelled: the shot is some 55 px away
  assert.equal(rig.view.shots.length, 1);
  assert.equal(rig.view.shots[0].deflected, false);
  tap(rig, 'shove');
  assert.equal(rig.fx(FX.DEFLECT).length, 1);
  assert.equal(rig.view.shots[0].deflected, true);
  assert.ok(rig.view.shots[0].vx > 380, 'flying back, faster');
  rig.run(1);
  assert.equal(rig.h.hp, 100, 'the hero was not hurt');
  assert.equal(rig.enemy(archer), null, 'the archer was killed by its own shot');
  assert.equal(rig.view.hud.kills, 1);
});

test('shove: without it the same shot hurts the hero', () => {
  const rig = createRig({ stats: base() });
  rig.horde.spawnShot({ x: rig.h.x + 200, y: GROUND - 30, vx: -380, vy: 0, damage: 10 });
  rig.run(1);
  assert.equal(rig.h.hp, 90);
  assert.equal(rig.fx(FX.HERO_HURT).length, 1);
  assert.equal(rig.view.shots.length, 0);
});

// ---------------------------------------------------------------- ground and air moves

test('dash: about 220 px in 0.18 s, immune for 0.25 s, on the stats cooldown', () => {
  const rig = createRig({ stats: base({ groundMove: 'dash', dodgeCooldown: 0.9 }) });
  const x0 = rig.h.x;
  rig.step(rig.aim({ dodge: true, moveX: 1 }), 1);
  assert.equal(rig.view.heroes[0].anim, 'dodge');
  assert.equal(rig.view.heroes[0].invuln, true);
  rig.step(rig.aim(), 10);
  const travelled = rig.h.x - x0;
  assert.ok(travelled > 200 && travelled < 240, `dashed ${travelled} px`);
  rig.step(rig.aim(), 3);
  assert.equal(rig.view.heroes[0].invuln, true, 'still immune at 0.23 s');
  rig.step(rig.aim(), 3);
  assert.equal(rig.view.heroes[0].invuln, false, 'not at 0.28 s');
  assert.equal(rig.fx(FX.DODGE).length, 1);
  tap(rig, 'dodge');
  assert.equal(rig.fx(FX.DODGE).length, 1, 'cooling down');
  rig.run(0.7);
  tap(rig, 'dodge');
  assert.equal(rig.fx(FX.DODGE).length, 2);
});

test('dash: ignores damage while immune', () => {
  const rig = createRig({ stats: base() });
  rig.horde.spawnShot({ x: rig.h.x + 60, y: GROUND - 30, vx: -380, vy: 0, damage: 10 });
  rig.step(null, 2);
  rig.step(rig.aim({ dodge: true, moveX: 1 }), 1);
  rig.run(1);
  assert.equal(rig.h.hp, 100, 'dashed through the shot');
});

test('slide: low and fast, hostile shots pass over it', () => {
  const standing = createRig({ stats: base({ groundMove: 'slide' }) });
  standing.horde.spawnShot({ x: standing.h.x + 240, y: GROUND - 40, vx: -380, vy: 0, damage: 10 });
  standing.run(1.2);
  assert.equal(standing.h.hp, 90, 'standing, a shot at chest height hits');

  const rig = createRig({ stats: base({ groundMove: 'slide' }) });
  rig.horde.spawnShot({ x: rig.h.x + 240, y: GROUND - 40, vx: -380, vy: 0, damage: 10 });
  rig.run(0.25);
  const x0 = rig.h.x;
  rig.step(rig.aim({ dodge: true, moveX: 1 }), 1);
  assert.equal(rig.view.heroes[0].anim, 'slide');
  assert.equal(rig.view.heroes[0].invuln, false, 'a slide gives no immunity, only a low profile');
  rig.run(0.5);
  const travelled = rig.h.x - x0;
  assert.ok(travelled > 300 && travelled < 400, `slid ${travelled} px`);
  rig.run(1);
  assert.equal(rig.h.hp, 100, 'the shot passed over');
});

test('slam: from the air with down, a fast fall and a damaging landing blast; a dash on the ground', () => {
  const rig = createRig({ stats: base({ groundMove: 'slam', airJumps: 0 }) });
  const near = dummy(rig, 'shooter', 60);
  const far = dummy(rig, 'shooter', 300);
  rig.step(rig.aim({ jump: true }), 16);
  const vyBefore = rig.h.vy;
  rig.step(rig.aim({ jump: true, down: true }), 1);
  assert.equal(rig.view.heroes[0].anim, 'slam');
  assert.ok(rig.h.vy > vyBefore + 1000, 'falling fast');
  rig.run(0.5);
  assert.equal(rig.h.onGround, true);
  const boom = rig.fx(FX.EXPLODE);
  assert.equal(boom.length, 1);
  assert.equal(boom[0].r, TUNING.slam.radius);
  assert.equal(rig.enemy(near), null, 'the blast does three primary hits of damage');
  assert.equal(rig.enemy(far).hp, 20);

  const x0 = rig.h.x;
  rig.step(rig.aim({ dodge: true, moveX: 1 }), 1);
  rig.step(rig.aim(), 12);
  assert.ok(rig.h.x - x0 > 200, 'on the ground the slam boots dash');
});

test('glide: holding jump in the air falls slowly', () => {
  const fallTime = (airMove) => {
    const rig = createRig({ stats: base({ airMove, airJumps: 0 }) });
    rig.place(400, GROUND - 300);
    rig.step(null, 2);
    while (!rig.h.onGround) rig.step(rig.aim({ jump: true }));
    return rig.ticks / 60;
  };
  const plain = fallTime('none');
  const glide = fallTime('glide');
  assert.ok(plain < 0.6);
  assert.ok(glide > 2, `gliding down 300 px takes ${glide} s`);
  const rig = createRig({ stats: base({ airMove: 'glide', airJumps: 0 }) });
  rig.place(400, GROUND - 300);
  rig.step(null, 2);
  rig.step(rig.aim({ jump: true }), 20);
  assert.equal(rig.view.heroes[0].anim, 'glide');
  assert.ok(Math.abs(rig.h.vy - TUNING.glide.fallSpeed) < 1);
});

test('air dash: dodge in the air dashes level, once per jump', () => {
  const rig = createRig({ stats: base({ airMove: 'airDash', airJumps: 0, dodgeCooldown: 0.1 }) });
  rig.step(rig.aim({ jump: true }), 14);
  const y0 = rig.h.y;
  const x0 = rig.h.x;
  rig.step(rig.aim({ jump: true, dodge: true, moveX: 1 }), 1);
  rig.step(rig.aim({ jump: true }), 9);
  assert.ok(Math.abs(rig.h.y - y0) < 20, 'no height lost during the dash');
  assert.ok(rig.h.x - x0 > 180);
  assert.equal(rig.fx(FX.DODGE).length, 1);
  rig.step(rig.aim({ jump: true }), 8);
  rig.step(rig.aim({ jump: true, dodge: true, moveX: 1 }), 1);
  assert.equal(rig.fx(FX.DODGE).length, 1, 'only one air dash before landing');

  const none = createRig({ stats: base({ airMove: 'none', airJumps: 0 }) });
  none.step(none.aim({ jump: true }), 14);
  none.step(none.aim({ jump: true, dodge: true, moveX: 1 }), 1);
  assert.equal(none.fx(FX.DODGE).length, 0, 'without the air dash, dodge does nothing in the air');
});

// ---------------------------------------------------------------- heavy weapon

const heavy = (over = {}) => ({
  id: 'testheavy', kind: 'lob', damage: 60, blastRadius: 100, charges: 2, cooldown: 1, fuse: 1, stun: 0, knockback: 0,
  pool: null, element: null, elementPower: 0, ...over,
});

test('heavy lob: thrown, explodes where it lands, and uses a charge', () => {
  const rig = createRig({ stats: base({ heavy: heavy() }) });
  const a = dummy(rig, 'brute', 400);
  const b = dummy(rig, 'shooter', 450);
  const c = dummy(rig, 'shooter', 700);
  assert.equal(rig.side.view().hud.heavyCharges, 2);
  assert.equal(rig.side.view().hud.heavyMax, 2);
  rig.step(makeInput({ heavy: true, aimX: rig.h.x + 420, aimY: GROUND - 4 }), 1);
  assert.equal(rig.view.hud.heavyCharges, 1);
  assert.equal(rig.fx(FX.HEAVY).length, 1);
  assert.equal(rig.fx(FX.HEAVY)[0].kind, 'testheavy');
  rig.run(1.5);
  assert.equal(rig.fx(FX.EXPLODE).length, 1);
  assert.ok(Math.abs(rig.enemy(a).hp - (rig.enemy(a).maxHp - 48)) < 1e-6, 'the brute takes 60 less its toughness');
  assert.equal(rig.enemy(b), null);
  assert.equal(rig.enemy(c).hp, 20, 'outside the blast');
});

test('heavy: a cooldown between uses, and the charges run out', () => {
  const rig = createRig({ stats: base({ heavy: heavy({ cooldown: 1, charges: 2 }) }) });
  tap(rig, 'heavy');
  tap(rig, 'heavy');
  assert.equal(rig.fx(FX.HEAVY).length, 1, 'second press is inside the cooldown');
  rig.run(1);
  tap(rig, 'heavy');
  assert.equal(rig.fx(FX.HEAVY).length, 2);
  rig.run(1.2);
  tap(rig, 'heavy');
  assert.equal(rig.fx(FX.HEAVY).length, 2, 'no charges left');
  assert.equal(rig.view.hud.heavyCharges, 0);

  const none = createRig({ stats: base({ heavy: null }) });
  tap(none, 'heavy');
  assert.equal(none.fx(FX.HEAVY).length, 0);
  assert.equal(none.view.hud.heavyMax, 0);
});

test('heavy: a charge can be good for several uses, which go on for as long as the button is held, and a pickup is worth all of them', () => {
  const rig = createRig({ stats: base({ heavy: heavy({ cooldown: 0.2, charges: 2, uses: 3 }) }) });
  rig.step(rig.aim(), 1);
  assert.deepEqual([rig.view.hud.heavyCharges, rig.view.hud.heavyLeft], [2, 6]);
  rig.run(0.5, () => rig.aim({ heavy: true }));
  assert.equal(rig.fx(FX.HEAVY).length, 3);
  assert.deepEqual([rig.view.hud.heavyCharges, rig.view.hud.heavyLeft], [1, 3]);
  rig.run(0.3);
  tap(rig, 'heavy');
  assert.equal(rig.view.hud.heavyLeft, 2);
  const lying = spawnPickup(rig.ctx, PICKUP.CHARGE, rig.h.x, GROUND, 0);
  rig.run(0.5);
  assert.equal(rig.view.hud.heavyLeft, 5, 'there is room for all of it');
  assert.ok(!rig.ctx.pickups.includes(lying));
  spawnPickup(rig.ctx, PICKUP.CHARGE, rig.h.x, GROUND, 0);
  rig.run(0.5);
  assert.equal(rig.view.hud.heavyLeft, 5, 'there is not, and it stays where it is');
  assert.equal(rig.ctx.pickups.length, 1);
  rig.run(3, () => rig.aim({ heavy: true }));
  assert.equal(rig.fx(FX.HEAVY).length, 4 + 5 + 3, 'every one of them, and those of the one that lay there');
  assert.equal(rig.view.hud.heavyLeft, 0);

  const plain = createRig({ stats: base({ heavy: heavy({ cooldown: 0.2, charges: 2 }) }) });
  plain.run(1, () => plain.aim({ heavy: true }));
  assert.equal(plain.fx(FX.HEAVY).length, 1, 'one that is used once a charge wants a press each time');
});

test('heavy lob with a pool: leaves a lingering area that keeps hurting', () => {
  const rig = createRig({ stats: base({ heavy: heavy({ damage: 10, pool: { duration: 3, dps: 20, radius: 90 } }) }) });
  const brute = dummy(rig, 'brute', 400);
  rig.step(makeInput({ heavy: true, aimX: rig.h.x + 400, aimY: GROUND - 4 }), 1);
  rig.run(1.2);
  const pools = rig.view.areas.filter((a) => a.kind === 'pool');
  assert.equal(pools.length, 1);
  assert.equal(pools[0].r, 90);
  rig.run(3.5);
  // the blast does 10, then the pool does 20 a second for 3 s in half-second ticks; the brute's toughness takes a fifth off
  const lost = rig.enemy(brute).maxHp - rig.enemy(brute).hp;
  assert.ok(lost >= 8 + 40 && lost <= 8 + 56 + 1e-6, `blast plus about 3 s of pool, got ${lost}`);
  assert.equal(rig.view.areas.filter((a) => a.kind === 'pool').length, 0, 'the pool has gone');
});

test('heavy bolt: an instant line through everything along the aim', () => {
  const mission = flatMission({ platforms: [{ x: 700, y: 300, w: 40, h: 300, oneWay: false }] });
  const rig = createRig({ mission, stats: base({ heavy: heavy({ kind: 'bolt', damage: 50 }) }) });
  const line = [150, 500, 900].map((dx) => dummy(rig, 'brute', dx));
  const off = rig.spawn('flyer', rig.h.x + 500, GROUND - 300, { inert: true, hp: HEALTH.flyer });
  const behind = dummy(rig, 'shooter', -200);
  rig.run(0.1);
  rig.step(rig.aim({ heavy: true }), 1);
  rig.step(rig.aim(), 3);
  for (const id of line) assert.ok(Math.abs(rig.enemy(id).hp - (rig.enemy(id).maxHp - 40)) < 1e-6, 'every brute on the line is hit, wall or no wall');
  assert.equal(rig.enemy(off).hp, 10, 'above the line');
  assert.equal(rig.enemy(behind).hp, 20, 'behind the hero');
});

test('heavy cone: a short blast in front only', () => {
  const rig = createRig({ stats: base({ heavy: heavy({ kind: 'cone', damage: 30, blastRadius: 220, knockback: 300, stun: 1.5 }) }) });
  const front = dummy(rig, 'brute', 150);
  const farFront = dummy(rig, 'brute', 320);
  const behind = dummy(rig, 'brute', -100);
  const above = rig.spawn('flyer', rig.h.x + 20, GROUND - 200, { inert: true, hp: HEALTH.flyer });
  rig.run(0.1);
  rig.step(rig.aim({ heavy: true }), 1);
  rig.step(rig.aim(), 3);
  assert.ok(rig.enemy(front).hp < rig.enemy(front).maxHp, 'in the cone');
  assert.equal(rig.enemy(front).state, 'stun');
  assert.equal(rig.enemy(farFront).hp, rig.enemy(farFront).maxHp, 'past its reach');
  assert.equal(rig.enemy(behind).hp, rig.enemy(behind).maxHp, 'behind');
  assert.equal(rig.enemy(above).hp, 10, 'outside the angle');
  rig.run(1.2);
  assert.equal(rig.enemy(front).state, 'stun', 'still stunned after 1.2 s');
  rig.run(0.5);
  assert.notEqual(rig.enemy(front).state, 'stun');
});

test('heavy placed: dropped at the feet, explodes after its fuse', () => {
  const rig = createRig({ stats: base({ heavy: heavy({ kind: 'placed', damage: 60, blastRadius: 120, fuse: 1 }) }) });
  const near = dummy(rig, 'shooter', 80);
  const x0 = rig.h.x;
  rig.run(0.1);
  tap(rig, 'heavy');
  assert.equal(rig.view.areas.filter((a) => a.kind === 'telegraph').length, 1, 'the keg shows where it will blow');
  rig.run(0.8, () => rig.aim({ moveX: -1 }));
  assert.equal(rig.enemy(near).hp, 20, 'not yet');
  assert.equal(rig.fx(FX.EXPLODE).length, 0);
  rig.run(0.4, () => rig.aim({ moveX: -1 }));
  const boom = rig.fx(FX.EXPLODE);
  assert.equal(boom.length, 1);
  assert.ok(Math.abs(boom[0].x - x0) < 2, 'it blew where it was dropped, not where the hero went');
  assert.equal(rig.enemy(near), null);
  assert.equal(rig.h.hp, 100, 'a hero is never hurt by their own heavy weapon');
});

// ---------------------------------------------------------------- class abilities

const kills = (rig, n) => {
  for (let i = 0; i < n; i++) rig.horde.hurt(rig.spawn('rusher', rig.h.x - 1500 - i, GROUND, { inert: true, hp: HEALTH.rusher }), 1e9, { by: 'h1' });
  rig.run(0.1);
};

test('ability: charged by kills, spent on use', () => {
  const rig = createRig({ stats: base({ ability: { id: 'volley', power: 2, duration: 2, chargeNeeded: 10 } }) });
  rig.place(3000);
  tap(rig, 'ability');
  assert.equal(rig.fx(FX.ABILITY).length, 0, 'not charged');
  kills(rig, 5);
  assert.equal(rig.view.hud.ability, 0.5, 'a rusher is worth one kill point');
  kills(rig, 5);
  assert.equal(rig.view.hud.ability, 1);
  tap(rig, 'ability');
  assert.equal(rig.fx(FX.ABILITY).length, 1);
  assert.equal(rig.fx(FX.ABILITY)[0].kind, 'volley');
  assert.equal(rig.view.heroes[0].ability, 'volley');
  assert.equal(rig.view.hud.ability, 0);
  rig.run(1.5);
  assert.equal(rig.view.heroes[0].ability, 'volley');
  rig.run(0.7);
  assert.equal(rig.view.heroes[0].ability, null, 'over after its duration');
});

test('ability: each Fervor step charges it 20% faster, and abilityGain multiplies it', () => {
  const rig = createRig({ stats: base({ ability: { id: 'volley', power: 2, duration: 2, chargeNeeded: 100 }, abilityGain: 2 }) });
  rig.place(3000);
  kills(rig, 1);
  assert.ok(Math.abs(rig.ctx.ability.points - 2) < 1e-9);
  kills(rig, 19); // 20 chained kills: Fervor step 2 from here on
  assert.equal(rig.view.hud.fervorStep, 2);
  const before = rig.ctx.ability.points;
  kills(rig, 1);
  assert.ok(Math.abs(rig.ctx.ability.points - before - 2 * 1.4) < 1e-9, 'one kill point x 2 gain x 1.4 for step 2');
});

test('volley: arrows rain over 600 px ahead for its duration', () => {
  const rig = createRig({ stats: base({ ability: { id: 'volley', power: 2, duration: 2, chargeNeeded: 5 } }) });
  rig.place(3000);
  kills(rig, 5);
  const ahead = [80, 200, 330, 460, 580].map((dx) => dummy(rig, 'shooter', dx));
  const behind = dummy(rig, 'shooter', -150);
  const beyond = dummy(rig, 'shooter', 800);
  tap(rig, 'ability');
  rig.step(rig.aim(), 5);
  assert.equal(rig.view.areas.filter((a) => a.kind === 'volley').length, 1);
  rig.run(2.6);
  for (const id of ahead) assert.equal(rig.enemy(id), null, 'everything ahead is hit');
  assert.equal(rig.enemy(behind).hp, 20);
  assert.equal(rig.enemy(beyond).hp, 20);
  assert.equal(rig.view.areas.filter((a) => a.kind === 'volley').length, 0);
});

test('whirl: shreds everything close for its duration and knocks shots away', () => {
  const stats = { ...testHeroStats('reaver'), critChance: 0, closeRangeBonus: 1, ability: { id: 'whirl', power: 1, duration: 3, chargeNeeded: 5 } };
  const rig = createRig({ stats });
  rig.place(3000);
  kills(rig, 5);
  const close = rig.spawn('brute', rig.h.x + 60, GROUND, { inert: true, hp: 1000 });
  const far = dummy(rig, 'brute', 320);
  rig.run(0.1);
  tap(rig, 'ability');
  assert.equal(rig.view.heroes[0].ability, 'whirl');
  assert.equal(rig.view.areas.filter((a) => a.kind === 'whirl').length, 1);
  rig.horde.spawnShot({ x: rig.h.x - 150, y: GROUND - 30, vx: 380, vy: 0, damage: 10 });
  rig.run(1);
  assert.equal(rig.h.hp, rig.h.maxHp, 'the shot was knocked away');
  assert.equal(rig.fx(FX.DEFLECT).length, 1);
  rig.run(2.5);
  const lost = rig.enemy(close).maxHp - rig.enemy(close).hp;
  const perTick = stats.primary.damage * 0.8; // the brute's toughness
  assert.ok(lost >= perTick * 10 && lost <= perTick * 14, `a hit every quarter second for 3 s, ${lost / perTick} of them`);
  assert.equal(rig.enemy(far).hp, rig.enemy(far).maxHp);
  assert.equal(rig.view.heroes[0].ability, null);
});
