// What the helms, coats and trinkets that are more than a number do in a fight: one test for each power, and one for every way
// a hit can leave something in its target.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BLESSING, ELEMENT, ELITE_MOD, ENEMY, FX, NO_PERKS, PICKUP } from '../src/shared/contracts.js';
import { TUNING } from '../src/data/tuning.js';
import { createRig, flatMission, makeInput } from '../src/sim/testkit.js';
import { attackHaste } from '../src/sim/hero-attacks.js';
import { healHero, hurtHero } from '../src/sim/hero-body.js';
import { damageMultiplier } from '../src/sim/hero-damage.js';
import { spawnPickup } from '../src/sim/pickups.js';
import { testHeroStats } from '../src/sim/session.js';

const GROUND = 600;
/** A hero who throws one plain thing for 10 a time, with one perk switched on. */
const stats = (perks = {}, over = {}, classId = 'reaver') => {
  const { primary, ...rest } = over;
  return {
    ...testHeroStats(classId), maxHealth: 100, critChance: 0, critMult: 2, heavy: null, airJumps: 0, closeRangeBonus: 1, elementLast: 1, perks: { ...NO_PERKS, ...perks }, ...rest,
    primary: { ...testHeroStats('fletcher').primary, damage: 10, interval: 0.2, spread: 0, knockback: 0, ...primary },
  };
};
const post = (rig, dx, type = ENEMY.SHOOTER, hp = 1000, dy = 0) => rig.spawn(type, rig.h.x + dx, GROUND + dy, { inert: true, hp });
const lost = (rig, id) => Math.round((rig.enemy(id).maxHp - rig.enemy(id).hp) * 1000) / 1000;
const near = (a, b, slack = 1e-6) => Math.abs(a - b) <= slack;
const shoot = (rig, dx = 300, after = 0.5) => { rig.step(rig.aim({ fire: true }, dx), 1); rig.run(after, () => rig.aim({}, dx)); };
/** A blow of `amount`, however lately there was another. */
const hurt = (rig, amount = 10) => { rig.h.invulnT = 0; assert.equal(hurtHero(rig.ctx, amount, rig.h.x + 50, 0), true); };
/** `n` kills of this hero's, a long way off. */
const kills = (rig, n) => { for (let i = 0; i < n; i++) rig.horde.hurt(rig.spawn(ENEMY.SHOOTER, 3000 + i, GROUND, { inert: true }), 1e9, { by: 'h1' }); rig.run(0.1); };
const heavy = { ...testHeroStats('reaver').heavy, charges: 3, cooldown: 0.1 };

// ---------------------------------------------------------------- helms

test('standFast: a second of standing still makes the primary hit harder, until the hero moves', () => {
  const rig = createRig({ stats: stats({ standFast: { after: 1, more: 0.25 } }) });
  const id = post(rig, 300);
  rig.run(0.5);
  shoot(rig, 300, 0.4);
  assert.equal(lost(rig, id), 10, 'not at once');
  rig.run(0.5);
  shoot(rig, 300, 0.4);
  assert.equal(lost(rig, id), 22.5);
  rig.run(0.2, () => rig.aim({ moveX: -1 }));
  shoot(rig, 300, 0.4);
  assert.equal(lost(rig, id), 32.5, 'and from the beginning after a step');
  rig.run(1.2, () => rig.aim({ moveX: 1, jump: true }));
  shoot(rig, 300, 0.4);
  assert.equal(lost(rig, id), 42.5, 'nor is anybody standing still in the air');
});

test('fervorPace: each step of Fervor is attack speed and move speed', () => {
  const pace = (perks, points) => {
    const rig = createRig({ stats: stats(perks) });
    rig.run(0.1);
    kills(rig, points);
    const x = rig.h.x;
    rig.run(0.5, () => rig.aim({ moveX: 1 }));
    return [attackHaste(rig.ctx), rig.h.vx, rig.h.x - x, rig.view.hud.fervorStep];
  };
  const perk = { fervorPace: { haste: 0.03, speed: 0.02 } };
  const speed = testHeroStats('reaver').moveSpeed;
  assert.deepEqual(pace(perk, 0).slice(0, 2), [1, speed]);
  const [haste, vx, , step] = pace(perk, 13);
  assert.equal(step, 3);
  assert.ok(near(haste, 1.09) && near(vx, speed * 1.06), `${haste}, ${vx}`);
  assert.deepEqual(pace({}, 13).slice(0, 2), [1, speed]);
});

test('killCharge: every so many kills give back a heavy charge, and one that is not needed yet is kept', () => {
  const rig = createRig({ stats: stats({ killCharge: { n: 12 } }, { heavy }) });
  rig.run(0.1);
  rig.ctx.heavy.charges = 1;
  kills(rig, 11);
  assert.equal(rig.ctx.heavy.charges, 1);
  kills(rig, 1);
  assert.equal(rig.ctx.heavy.charges, 2);
  assert.equal(rig.fx(FX.PICKUP).filter((e) => e.kind === PICKUP.CHARGE).length, 1, 'and it is seen to');
  kills(rig, 12);
  assert.equal(rig.ctx.heavy.charges, 3);
  kills(rig, 20);
  assert.equal(rig.ctx.heavy.charges, 3, 'full is full');
  rig.ctx.heavy.charges = 0;
  kills(rig, 1);
  assert.equal(rig.ctx.heavy.charges, 1, 'the one that was owing');
  kills(rig, 11);
  assert.equal(rig.ctx.heavy.charges, 1, 'one, and not as many as there might have been');
  const none = createRig({ stats: stats({ killCharge: { n: 1 } }) });
  none.run(0.1);
  kills(none, 3);
  assert.equal(none.ctx.heavy.charges, 0, 'nobody without a heavy is given one');
});

// ---------------------------------------------------------------- armor

test('mends: left alone for a while, the hero gets better by the second, until somebody interferes', () => {
  const rig = createRig({ stats: stats({ mends: { after: 5, healPct: 0.02 } }) });
  rig.run(0.1);
  hurt(rig, 40);
  assert.equal(rig.h.hp, 60);
  rig.run(5.5);
  assert.equal(rig.h.hp, 60);
  rig.run(3);
  assert.ok(near(rig.h.hp, 66), `three seconds of it: ${rig.h.hp}`);
  hurt(rig, 10);
  rig.run(4.5);
  assert.ok(near(rig.h.hp, 56));
  rig.run(60);
  assert.equal(rig.h.hp, 100, 'full, and no more');
  assert.equal(rig.fx(FX.HEAL).length, 3 + 22);
});

test('overfill: healing past full is kept, up to a quarter more, and food is worth having until then', () => {
  const rig = createRig({ stats: stats({ overfill: 0.25 }) });
  rig.run(0.1);
  assert.equal(rig.h.hp, 100, 'nobody starts with it');
  assert.equal(healHero(rig.ctx, 10), 10);
  assert.equal(rig.view.hud.hpMost, 125);
  spawnPickup(rig.ctx, PICKUP.FOOD, rig.h.x + 10, GROUND, 0);
  rig.run(1);
  assert.equal(rig.h.hp, 125);
  assert.equal(rig.view.hud.maxHp, 100);
  assert.equal(healHero(rig.ctx, 10), 0);
  spawnPickup(rig.ctx, PICKUP.FOOD, rig.h.x + 10, GROUND, 0);
  rig.run(1);
  assert.equal(rig.ctx.pickups.length, 1, 'no more room');
  hurt(rig, 200);
  assert.equal(rig.h.hp, 125 - 45, 'one blow still goes by a full bar');
});

test('crowdGuard: every enemy within arm\'s reach takes something off a blow, up to a limit', () => {
  const blow = (perks, at) => {
    const rig = createRig({ stats: stats(perks) });
    for (const dx of at) post(rig, dx);
    post(rig, 60, ENEMY.PILE);
    rig.run(0.1);
    hurt(rig, 20);
    return 100 - rig.h.hp;
  };
  const perk = { crowdGuard: { each: 0.05, most: 0.3 } };
  assert.equal(blow(perk, []), 20, 'bones are not a crowd');
  assert.ok(near(blow(perk, [50, -80, 300]), 18));
  assert.ok(near(blow(perk, [-90, -70, -50, -30, 30, 50, 70, 90]), 14), 'and no more than that');
  assert.equal(blow({}, [50, -80]), 20);
});

test('hurtHaste: being hit is good for a few seconds of quicker attacks', () => {
  const rig = createRig({ stats: stats({ hurtHaste: { more: 0.2, time: 4 }, ward: { every: 100, radius: 10, mult: 1 } }) });
  rig.run(0.1);
  assert.equal(attackHaste(rig.ctx), 1, 'nobody has been hit yet');
  rig.h.invulnT = 0;
  assert.equal(hurtHero(rig.ctx, 10, 0), false);
  assert.equal(attackHaste(rig.ctx), 1, 'what does nothing is no blow');
  hurt(rig);
  assert.equal(attackHaste(rig.ctx), 1.2);
  rig.run(3.9);
  assert.equal(attackHaste(rig.ctx), 1.2);
  rig.run(0.2);
  assert.equal(attackHaste(rig.ctx), 1);
});

// ---------------------------------------------------------------- trinkets

test('critDaze: a critical hit holds its target for a moment, an elite for less, and not over and over', () => {
  const held = (critChance, opts) => {
    const rig = createRig({ stats: stats({ critDaze: { time: 0.5, elite: 0.1 } }, { critChance }) });
    const id = rig.spawn(ENEMY.SHOOTER, rig.h.x + 200, GROUND, { inert: true, hp: 1000, ...opts });
    rig.run(0.1);
    let ticks = 0;
    rig.run(1.9, () => { if (rig.enemy(id).stunT > 0) ticks++; return rig.aim({ fire: true }, 200); });
    return ticks / 60;
  };
  assert.equal(held(0), 0);
  assert.ok(near(held(1), 0.5, 0.05), `once, however many hits there are: ${held(1)}`);
  assert.ok(near(held(1, { elite: ELITE_MOD.HASTED }), 0.1, 0.05));
});

test('coinHaste: coins make for quicker attacks, more of them quicker still, for a few seconds after the last', () => {
  const rig = createRig({ stats: stats({ coinHaste: { each: 0.04, time: 3, max: 5 } }) });
  rig.run(0.1);
  const pay = (n) => { for (let i = 0; i < n; i++) spawnPickup(rig.ctx, PICKUP.GOLD, rig.h.x, GROUND - 10, 5); rig.run(0.5); };
  assert.equal(attackHaste(rig.ctx), 1);
  pay(2);
  assert.ok(near(attackHaste(rig.ctx), 1.08));
  rig.run(2);
  pay(1);
  assert.ok(near(attackHaste(rig.ctx), 1.12), 'one more starts the time again');
  rig.run(2);
  pay(9);
  assert.ok(near(attackHaste(rig.ctx), 1.2));
  rig.run(3);
  assert.equal(attackHaste(rig.ctx), 1);
  pay(1);
  assert.ok(near(attackHaste(rig.ctx), 1.04), 'and then from the first');
});

test('abilityReload: the class ability gives back every heavy charge', () => {
  const left = (perks) => {
    const rig = createRig({ stats: stats(perks, { heavy }) });
    rig.run(0.1);
    rig.ctx.heavy.charges = 0;
    rig.ctx.ability.points = 1000;
    rig.step(rig.aim({ ability: true }), 1);
    rig.run(0.2);
    assert.ok(rig.ctx.ability.activeT > 0);
    return rig.ctx.heavy.charges;
  };
  assert.deepEqual([left({}), left({ abilityReload: true })], [0, 3]);
  const none = createRig({ stats: stats({ abilityReload: true }) });
  none.ctx.ability.points = 1000;
  none.step(none.aim({ ability: true }), 1);
  assert.equal(none.ctx.heavy.charges, 0);
});

test('passesOn: what ailed an enemy goes to the nearest one when the hero kills it', () => {
  const pass = (ailing, by = 'h1', perks = { passesOn: { radius: 260, mult: 0.5 } }) => {
    const rig = createRig({ stats: stats(perks) });
    const [sick, close, far] = [post(rig, 400, ENEMY.SHOOTER, 50), post(rig, 520), post(rig, 700)];
    rig.run(0.1);
    Object.assign(rig.enemy(sick), ailing);
    rig.run(0.1);
    rig.horde.hurt(sick, 1e9, { by });
    rig.run(0.1);
    return { rig, close: rig.enemy(close), far: rig.enemy(far), lost: lost(rig, close) };
  };
  const frost = pass({ chill: 0.6 });
  assert.ok(frost.close.chill > 0 && frost.far.chill === 0, 'one of them, and the nearest');
  assert.ok(frost.lost >= 5, 'for half a blow');
  const blight = pass({ blightT: 9, blightStacks: 2 });
  assert.ok(blight.close.blightStacks > 0);
  const shock = pass({ shockT: 9 });
  assert.ok(shock.close.shockT > 0);
  assert.equal(pass({}).lost, 0, 'nothing ailed it');
  assert.equal(pass({ chill: 0.6 }, 'somebody-else').lost, 0);
  assert.equal(pass({ chill: 0.6 }, 'h1', {}).lost, 0);
});

test('passesOn: the element that killed it counts, however quick it was', () => {
  const rig = createRig({ stats: stats({ passesOn: { radius: 260, mult: 0.5 } }, { primary: { element: ELEMENT.FROST, elementPower: 1 } }) });
  const [first, next] = [post(rig, 200, ENEMY.SHOOTER, 5), post(rig, 330)];
  rig.run(0.1);
  shoot(rig, 200);
  assert.equal(rig.enemy(first), null);
  assert.ok(rig.enemy(next).chill > 0);
  assert.equal(lost(rig, next), 5);
});

test('spotless: more damage for every second without a blow, up to a limit, and then from nothing', () => {
  const rig = createRig({ stats: stats({ spotless: { each: 0.03, most: 0.3 } }) });
  const id = post(rig, 300);
  rig.run(0.1);
  const now = () => damageMultiplier(rig.ctx, rig.ctx.seen.enemyById.get(id));
  assert.ok(near(now(), 1.3), 'clean to begin with');
  hurt(rig);
  assert.ok(near(now(), 1));
  rig.run(5);
  assert.ok(near(now(), 1.15), `${now()}`);
  rig.run(20);
  assert.ok(near(now(), 1.3));
});

test('dmgFar: more to whoever is a long way off', () => {
  const rig = createRig({ stats: stats({}, { dmgFar: 1.15 }) });
  const [close, far, further] = [post(rig, 380), post(rig, 420), post(rig, 900)];
  rig.run(0.1);
  const at = (id) => damageMultiplier(rig.ctx, rig.ctx.seen.enemyById.get(id));
  assert.deepEqual([at(close), at(far), at(further)], [1, 1.15, 1.15]);
});

// ---------------------------------------------------------------- barbs

test('barbs: on a trinket they stay in whatever the weapon hits, however it hits it', () => {
  const S = testHeroStats('fletcher').primary;
  const ways = {
    straight: {},
    lob: { path: 'lob', gravity: 1600, speed: 880, life: 2, blastRadius: 60 },
    'a shot that splashes': { blastRadius: 40 },
    swing: { path: 'swing', spread: 120, speed: 1000, life: 0.11 },
    'a swing that bursts': { path: 'swing', spread: 120, speed: 1000, life: 0.11, blastRadius: 90 },
    ring: { path: 'ring', blastRadius: 150 },
    beam: { path: 'beam', interval: 0.1, speed: 1000, life: 0.4 },
    shaft: { path: 'shaft', speed: 3000, life: 0.15, blastRadius: 50 },
    lance: { path: 'lance', spread: 60, again: 0.5, speed: 1000, life: 0.11 },
    flail: { path: 'flail', mode: 'charge', chargeTime: 0.5, chargeMult: 2, orbit: 90, again: 0.3 },
    plant: { path: 'plant', gravity: 1600, speed: 700, life: 3, out: 1, sentry: { life: 10, every: 0.3, range: 300 } },
  };
  for (const [name, way] of Object.entries(ways)) {
    const rig = createRig({ stats: stats({}, { primary: { ...S, barbs: 0.1, ...way } }) });
    const [first, beside] = [post(rig, 90, ENEMY.SHOOTER, 1e5), post(rig, 115, ENEMY.SHOOTER, 1e5)];
    rig.run(0.1);
    rig.run(0.6, () => makeInput({ fire: true, aimX: rig.h.x + 90, aimY: GROUND - 30 }));
    rig.run(0.6, () => rig.aim({}, 90));
    const got = [first, beside].some((id) => rig.enemy(id).barbStacks > 0);
    assert.ok(got, `${name}: something stays in`);
    if (way.blastRadius > 0) assert.ok(rig.enemy(beside).barbStacks > 0, `${name}: and in whoever is beside it`);
  }
});

test('barbs: they go with whatever a hit throws off', () => {
  const rig = createRig({ stats: stats({ splitOnHit: 3 }, { primary: { barbs: 0.1 } }) });
  const [first, behind] = [post(rig, 200, ENEMY.SHOOTER, 1e5), post(rig, 280, ENEMY.SHOOTER, 1e5)];
  rig.run(0.1);
  shoot(rig, 200);
  assert.ok(rig.enemy(first).barbStacks > 0 && rig.enemy(behind).barbStacks > 0);
});

test('barbs: abilities, moves and heavies leave nothing in anybody', () => {
  const rig = createRig({ stats: stats({}, { primary: { barbs: 0.1 }, ability: { id: 'whirl', power: 1, duration: 1, chargeNeeded: 10 } }) });
  const id = post(rig, 50, ENEMY.SHOOTER, 1e5);
  rig.run(0.1);
  rig.ctx.ability.points = 10;
  rig.step(rig.aim({ ability: true }), 1);
  rig.run(0.5);
  assert.ok(lost(rig, id) > 0);
  assert.equal(rig.enemy(id).barbStacks, 0);
});

test('the haste of a shrine and of what is worn go together', () => {
  const rig = createRig({ mission: flatMission({ shrines: [{ x: 400, y: GROUND, gives: BLESSING.FRENZY }] }), stats: stats({ hurtHaste: { more: 0.2, time: 4 } }) });
  rig.run(0.2);
  rig.step(rig.aim({ interact: true }), 1);
  hurt(rig);
  rig.run(0.2);
  assert.ok(near(attackHaste(rig.ctx), TUNING.shrine.frenzy * 1.2));
});
