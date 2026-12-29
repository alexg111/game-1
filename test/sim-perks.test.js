// Every HeroPerks field, the conditional stat multipliers, heavy charge pickups and item pickups.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ELITE_MOD, ENEMY, FX, PICKUP } from '../src/shared/contracts.js';
import { TUNING } from '../src/data/tuning.js';
import { createRig, arenaMission, flatMission, makeInput } from '../src/sim/testkit.js';
import { defaultDropRoller, testHeroStats } from '../src/sim/session.js';

const GROUND = 600;
const perks = (over = {}) => ({ ...testHeroStats('fletcher').perks, ...over });
const stats = (over = {}) => ({
  ...testHeroStats('fletcher'), critChance: 0, critMult: 2, heavy: null, airJumps: 0,
  primary: { ...testHeroStats('fletcher').primary, damage: 10, interval: 0.2, spread: 0, knockback: 0 },
  ...over,
});
const post = (rig, dx, type = ENEMY.SHOOTER, hp = 1000, dy = 0) => rig.spawn(type, rig.h.x + dx, GROUND + dy, { inert: true, hp });
const lost = (rig, id) => rig.enemy(id).maxHp - rig.enemy(id).hp;
const close = (a, b, slack = 1e-6) => Math.abs(a - b) <= slack;
function shoot(rig, n = 1, dx = 300, extra = {}) {
  for (let i = 0; i < n; i++) {
    rig.step(rig.aim({ fire: true, ...extra }, dx, 0), 1);
    rig.run(0.25, () => rig.aim(extra, dx, 0));
  }
  rig.run(0.3, () => rig.aim(extra, dx, 0));
}

// ---------------------------------------------------------------- perks

test('perk nthShotBlast: every nth primary shot explodes on impact', () => {
  const rig = createRig({ stats: stats({ perks: perks({ nthShotBlast: { n: 3, radius: 90, mult: 2 } }) }) });
  const a = post(rig, 300);
  const b = post(rig, 360);
  rig.run(0.1);
  shoot(rig, 2);
  assert.equal(lost(rig, a), 20, 'two ordinary shots');
  assert.equal(lost(rig, b), 0);
  assert.equal(rig.fx(FX.EXPLODE).length, 0);
  shoot(rig, 1);
  assert.equal(rig.fx(FX.EXPLODE).length, 1, 'the third one explodes');
  assert.equal(rig.fx(FX.EXPLODE)[0].r, 90);
  assert.equal(lost(rig, a), 20 + 20, 'for its damage times the multiplier');
  assert.equal(lost(rig, b), 20, 'on everything in the radius');
  shoot(rig, 3);
  assert.equal(rig.fx(FX.EXPLODE).length, 2, 'and the sixth');
});

test('perk returning: projectiles fly back at the end of their range and hit again', () => {
  const rig = createRig({ stats: stats({ perks: perks({ returning: true }) }) });
  const id = post(rig, 300);
  rig.run(0.1);
  rig.step(rig.aim({ fire: true }), 1);
  let turned = false;
  rig.run(2.5, () => {
    const p = rig.ctx.projectiles[0];
    if (p && p.vx < 0) turned = true;
    return rig.aim();
  });
  assert.equal(turned, true, 'it came back');
  assert.equal(lost(rig, id), 10, 'pierce 0: it turns back at the first thing it hits, without hitting that again');
  assert.equal(rig.ctx.projectiles.length, 0);

  const piercing = createRig({ stats: stats({ perks: perks({ returning: true }), primary: { ...stats().primary, pierce: 3 } }) });
  const through = post(piercing, 300);
  piercing.run(0.1);
  piercing.step(piercing.aim({ fire: true }), 1);
  piercing.run(3, () => piercing.aim());
  assert.equal(lost(piercing, through), 20, 'out through it and back through it again');
  assert.equal(piercing.ctx.projectiles.length, 0, 'gone once it is back in hand');
});

test('perk splitOnHit: a projectile splits into extra projectiles on its first hit', () => {
  const rig = createRig({ stats: stats({ perks: perks({ splitOnHit: 2 }) }) });
  const front = post(rig, 200);
  const behind = [post(rig, 330, ENEMY.BRUTE), rig.spawn(ENEMY.FLYER, rig.h.x + 330, GROUND - 100, { inert: true, hp: 1000 })];
  rig.run(0.1);
  rig.step(rig.aim({ fire: true }, 300, 0), 1);
  let most = 0;
  rig.run(0.8, () => {
    most = Math.max(most, rig.ctx.projectiles.length);
    return rig.aim();
  });
  assert.equal(most, 2, 'the arrow became two more on its first hit');
  assert.equal(lost(rig, front), 10, 'the splits do not hit what they split on');
  const splitHits = Math.round((lost(rig, behind[0]) / 8 + lost(rig, behind[1]) / 10) / TUNING.splinter); // a share of the damage each, and the brute shrugs a fifth off that
  assert.ok(splitHits >= 1 && splitHits <= 2);
  assert.equal(rig.fx(FX.HIT).length, 1 + splitHits, 'and they do not split again');
});

test('perk critPierce: critical hits pierce every enemy', () => {
  const run = (critPierce) => {
    const rig = createRig({ stats: stats({ critChance: 1, critMult: 2, perks: perks({ critPierce }) }) });
    const ids = [200, 240, 280, 320, 360].map((dx) => rig.spawn(ENEMY.RUSHER, rig.h.x + dx, GROUND, { inert: true }));
    rig.run(0.1);
    rig.step(rig.aim({ fire: true }), 1);
    rig.run(0.6, () => rig.aim());
    return ids.filter((id) => rig.enemy(id) === null || lost(rig, id) > 0).length;
  };
  assert.equal(run(false), 1);
  assert.equal(run(true), 5);
});

test('what a shot goes through beyond what its weapon does by itself takes a share of it: a bonus, a critical hit, and all of it anew on the way back', () => {
  const through = (primary, over = {}, secs = 0.6) => {
    const rig = createRig({ stats: stats({ primary: { ...stats().primary, ...primary }, ...over }) });
    const ids = [200, 260, 320, 380].map((dx) => post(rig, dx));
    rig.run(0.1);
    rig.step(rig.aim({ fire: true }), 1);
    rig.run(secs, () => rig.aim());
    return ids.map((id) => Math.round(lost(rig, id) * 1000) / 1000);
  };
  const part = 10 * TUNING.beyond;
  assert.deepEqual(through({ pierce: 3 }), [10, 10, 10, 10], 'by itself');
  assert.deepEqual(through({ pierce: 3, beyond: 2 }), [10, 10, part, part], 'two of them a bonus');
  assert.deepEqual(through({ pierce: 1 }, { critChance: 1, perks: perks({ critPierce: true }) }), [20, 20, 2 * part, 2 * part]);
  assert.deepEqual(through({ pierce: 2, beyond: 2 }, { perks: perks({ pierceGrowth: 0.5 }) }), [10, 1.5 * part, 2.25 * part, 0], 'and what makes it worse for the next does so still');
  assert.deepEqual(through({ pierce: 4, beyond: 4 }, { perks: perks({ returning: true }) }, 3), [10 + part, 2 * part, 2 * part, part + 10], 'on the way back the last is the first');
});

test('perk dodgeBurst: dodging fires primary projectiles in a ring', () => {
  const rig = createRig({ stats: stats({ perks: perks({ dodgeBurst: 6 }) }) });
  rig.run(0.1);
  rig.step(rig.aim({ dodge: true, moveX: 1 }), 1);
  const ring = rig.ctx.projectiles.map((p) => Math.round((Math.atan2(p.vy, p.vx) * 180) / Math.PI));
  assert.equal(ring.length, 6);
  const sorted = ring.map((a) => (a + 360) % 360).sort((a, b) => a - b);
  for (let i = 1; i < 6; i++) assert.equal(sorted[i] - sorted[i - 1], 60, 'evenly round the hero');
  assert.equal(rig.ctx.projectiles[0].damage, 10, 'ordinary primary projectiles');
  assert.equal(rig.fx(FX.SHOT).length, 1);
  const none = createRig({ stats: stats() });
  none.step(none.aim({ dodge: true, moveX: 1 }), 1);
  assert.equal(none.ctx.projectiles.length, 0);
});

test('perk lowHealthFrenzy: below the threshold, attacks come faster and kills heal', () => {
  const frenzy = { below: 0.5, haste: 1, healPct: 0.05 };
  const shots = (hp) => {
    const rig = createRig({ stats: stats({ perks: perks({ lowHealthFrenzy: frenzy }) }) });
    rig.h.hp = hp;
    rig.run(2, () => rig.aim({ fire: true }));
    return rig.fx(FX.SHOT).length;
  };
  assert.equal(shots(100), 10);
  assert.equal(shots(60), 10, 'not yet low enough');
  assert.equal(shots(40), 20, 'twice the attack speed under half health');

  const rig = createRig({ stats: stats({ perks: perks({ lowHealthFrenzy: frenzy }) }) });
  rig.h.hp = 40;
  const id = rig.spawn(ENEMY.RUSHER, rig.h.x + 300, GROUND, { inert: true });
  rig.run(0.1);
  rig.horde.hurt(id, 1e9, { by: 'h1' });
  rig.run(0.2);
  assert.equal(rig.h.hp, 45, 'a kill heals 5% of max health while frenzied');
  rig.h.hp = 80;
  rig.horde.hurt(rig.spawn(ENEMY.RUSHER, rig.h.x + 300, GROUND, { inert: true }), 1e9, { by: 'h1' });
  rig.run(0.2);
  assert.equal(rig.h.hp, 80, 'and nothing above the threshold');
});

test('perk shockwave: every landing sends a damaging wave along the ground, both ways', () => {
  const jump = (over, act, ...at) => {
    const rig = createRig({ stats: stats({ perks: perks({ shockwave: true }), ...over }) });
    const ids = at.map((dx) => post(rig, dx));
    const up = rig.spawn(ENEMY.FLYER, rig.h.x + 200, GROUND - 200, { inert: true, hp: 1000 });
    rig.run(0.1);
    act(rig);
    rig.run(1.4, () => rig.aim());
    assert.equal(lost(rig, up), 0, 'it hugs the ground');
    return ids.map((id) => lost(rig, id));
  };
  const hop = (rig) => rig.step(rig.aim({ jump: true }), 6);
  const wave = 10 * TUNING.shockwave.damageMult;
  assert.deepEqual(jump({}, hop, -260, 260), [wave, wave], 'a jump');
  assert.deepEqual(jump({ groundMove: 'slam' }, (rig) => {
    rig.step(rig.aim({ jump: true }), 16);
    rig.step(rig.aim({ jump: true, down: true }), 1);
  }, -300, 300), [wave, wave], 'and a slam, which is a landing like any other');
  assert.deepEqual(jump({ perks: perks({}) }, hop, 260), [0], 'not without it');
  assert.deepEqual(jump({}, () => {}, 260), [0], 'nor by standing about');
});

test('perk shockwave: no sooner than its rest after the last, however small the hops', () => {
  const rig = createRig({ stats: stats({ perks: perks({ shockwave: true }) }) });
  const seen = new Set();
  let landings = 0;
  rig.run(6, (tick) => {
    for (const p of rig.ctx.projectiles) if (p.kind === 'wave') seen.add(p.id);
    return rig.aim({ jump: tick % 6 === 0 });
  });
  landings = rig.fx(FX.LAND).length;
  assert.ok(landings * TUNING.shockwave.rest > 6, `it hops a lot: ${landings}`);
  assert.ok(seen.size > 4 && seen.size <= 2 * Math.ceil(6 / TUNING.shockwave.rest), `${seen.size}`);
});

test('perk shockwave: a slam does not wait for that rest', () => {
  const rig = createRig({ stats: stats({ groundMove: 'slam', perks: perks({ shockwave: true }) }) });
  const seen = new Set();
  const watch = () => { for (const p of rig.ctx.projectiles) if (p.kind === 'wave') seen.add(p.id); return rig.aim(); };
  rig.step(rig.aim({ jump: true }), 1);
  rig.run(0.5, watch);
  assert.equal(seen.size, 2, 'a hop');
  rig.step(rig.aim({ jump: true }), 16);
  rig.step(rig.aim({ jump: true, down: true }), 1);
  rig.run(0.3, watch);
  assert.ok(rig.ctx.t < TUNING.shockwave.rest, 'and at once a slam');
  assert.equal(seen.size, 4);
});

// ---------------------------------------------------------------- stat multipliers

test('stats: damage multipliers against spawners and elites', () => {
  const kit = stats({ dmgVsSpawner: 1.5, dmgVsElite: 2 });
  const grave = createRig({ mission: arenaMission({ spawners: [{ x: 1800, y: GROUND }], tollSize: 0 }), stats: kit });
  grave.run(0.1);
  shoot(grave, 1, 300);
  assert.equal(grave.H.spawners[0].maxHp - grave.H.spawners[0].hp, 15, 'x1.5 against a spawner');

  const rig = createRig({ stats: kit });
  const plain = post(rig, 300);
  rig.run(0.1);
  shoot(rig, 1, 300);
  assert.equal(lost(rig, plain), 10, 'ordinary enemies take the ordinary damage');

  const other = createRig({ stats: kit });
  const elite = other.spawn(ENEMY.SHOOTER, other.h.x + 300, GROUND, { inert: true, elite: ELITE_MOD.HASTED });
  other.run(0.1);
  shoot(other, 1, 300);
  assert.equal(lost(other, elite), 20, 'x2 against an elite');
});

test('stats: damage multipliers while airborne, at full health, at high Fervor and at close range', () => {
  const air = createRig({ stats: stats({ dmgAirborne: 1.5 }) });
  const a = post(air, 300);
  air.run(0.1);
  shoot(air, 1);
  assert.equal(lost(air, a), 10, 'on the ground: plain');
  const at = { aimX: air.h.x + 300, aimY: GROUND - 25 };
  air.step(makeInput({ jump: true, ...at }), 6);
  air.step(makeInput({ jump: true, fire: true, ...at }), 1);
  air.step(makeInput({ jump: true, ...at }), 22);
  assert.equal(lost(air, a), 25, 'in the air: x1.5');
  assert.equal(air.h.onGround, false, 'still airborne when it hit');

  const full = createRig({ stats: stats({ dmgFullHealth: 1.3 }) });
  const f = post(full, 300);
  full.run(0.1);
  shoot(full, 1);
  assert.equal(lost(full, f), 13);
  full.h.hp = 90;
  shoot(full, 1);
  assert.equal(lost(full, f), 23, 'only at full health');

  const hurt = createRig({ stats: stats({ dmgLowHealth: 1.5 }) });
  const w = post(hurt, 300);
  hurt.run(0.1);
  hurt.h.hp = 40;
  shoot(hurt, 1);
  assert.equal(lost(hurt, w), 10, 'not yet');
  hurt.h.hp = 39;
  shoot(hurt, 1);
  assert.equal(lost(hurt, w), 25, 'x1.5 below 40% health');

  const fervor = createRig({ stats: stats({ dmgHighFervor: 1.4 }) });
  const v = post(fervor, 300);
  fervor.run(0.1);
  shoot(fervor, 1);
  assert.equal(lost(fervor, v), 10);
  for (let i = 0; i < 56; i++) fervor.horde.hurt(fervor.spawn(ENEMY.SHOOTER, 3000 + i, GROUND, { inert: true }), 1e9, { by: 'h1' });
  fervor.run(0.2);
  assert.equal(fervor.view.hud.fervorStep, 4);
  shoot(fervor, 1);
  assert.equal(lost(fervor, v), 24, 'x1.4 at Fervor step 4 and above');

  const reaver = createRig({ stats: stats({ closeRangeBonus: 1.3 }) });
  const near = post(reaver, 100);
  reaver.run(0.1);
  shoot(reaver, 1, 100);
  assert.equal(lost(reaver, near), 13, 'x1.3 within arm\'s reach');
  const farRig = createRig({ stats: stats({ closeRangeBonus: 1.3 }) });
  const far = post(farRig, 200);
  farRig.run(0.1);
  shoot(farRig, 1, 200);
  assert.equal(lost(farRig, far), 10, 'and not beyond 120 px');
});

test('stats: healOnKill and thorns', () => {
  const rig = createRig({ stats: stats({ healOnKill: 3 }) });
  rig.h.hp = 50;
  for (let i = 0; i < 4; i++) rig.horde.hurt(rig.spawn(ENEMY.SHOOTER, rig.h.x + 900 + i, GROUND, { inert: true }), 1e9, { by: 'h1' });
  rig.horde.hurt(rig.spawn(ENEMY.SHOOTER, rig.h.x + 950, GROUND, { inert: true }), 1e9, { by: 'someone-else' });
  rig.run(0.2);
  assert.equal(rig.h.hp, 62, 'three health for each of this hero\'s four kills');

  const thorny = createRig({ stats: stats({ thorns: 6, maxHealth: 1000 }) });
  const id = thorny.spawn(ENEMY.RUSHER, thorny.h.x + 120, GROUND, { hp: 100 });
  for (let i = 0; i < 400 && thorny.fx(FX.HERO_HURT).length === 0; i++) thorny.step();
  thorny.run(0.2);
  assert.equal(lost(thorny, id), 6, 'an enemy that hits the hero takes the thorns damage');
  const shooter = thorny.spawn(ENEMY.SHOOTER, thorny.h.x + 400, GROUND, { inert: true, hp: 100 });
  thorny.horde.hurt(id, 1e9);
  thorny.run(1);
  thorny.horde.spawnShot({ x: thorny.h.x + 80, y: GROUND - 30, vx: -380, vy: 0, damage: 10, ownerId: shooter });
  thorny.run(0.6);
  assert.equal(lost(thorny, shooter), 6, 'the same goes for whoever fired a shot that lands');

  const none = createRig({ stats: stats({ thorns: 0, maxHealth: 1000 }) });
  const biter = none.spawn(ENEMY.RUSHER, none.h.x + 120, GROUND, { hp: 100 });
  for (let i = 0; i < 400 && none.fx(FX.HERO_HURT).length === 0; i++) none.step();
  none.run(0.2);
  assert.equal(lost(none, biter), 0);
});

test('stats: attackWhileDodging', () => {
  const shotsDuringDash = (attackWhileDodging) => {
    const rig = createRig({ stats: stats({ attackWhileDodging, primary: { ...stats().primary, interval: 0.05 } }) });
    rig.run(0.5);
    rig.step(rig.aim({ dodge: true, moveX: 1, fire: true }), 1);
    rig.step(rig.aim({ fire: true }), 9); // the dash lasts 0.18 s
    const during = rig.fx(FX.SHOT).length;
    rig.step(rig.aim({ fire: true }), 12);
    return { during, after: rig.fx(FX.SHOT).length - during };
  };
  const fletcher = shotsDuringDash(true);
  assert.ok(fletcher.during >= 3, 'the Fletcher keeps shooting through the dodge');
  const other = shotsDuringDash(false);
  assert.equal(other.during, 0, 'anyone else has to wait for it to end');
  assert.ok(other.after >= 3);
});

// ---------------------------------------------------------------- drops that become pickups

const item = (n, rarity) => ({ uid: `t${n}`, base: 'hedgebow', slot: 'primary', classId: 'fletcher', rarity, ilvl: 1, affixes: [], legendary: null, name: `Test bow ${n}` });

test('drops: a heavy charge drop becomes a pickup that refills one charge', () => {
  const heavy = { ...testHeroStats('fletcher').heavy, charges: 2, cooldown: 0.2 };
  const roller = (death, ctx) => ({ ...defaultDropRoller(death, ctx), gold: 0, food: false, charge: true });
  const rig = createRig({ stats: stats({ heavy }), dropRoller: roller });
  rig.run(0.1);
  rig.horde.hurt(rig.spawn(ENEMY.SHOOTER, rig.h.x + 60, GROUND, { inert: true }), 1e9, { by: 'h1' });
  rig.run(1);
  assert.deepEqual(rig.view.pickups.map((p) => p.kind), [PICKUP.CHARGE], 'with every charge in hand it is left lying');
  assert.equal(rig.view.hud.heavyCharges, 2);
  rig.step(makeInput({ heavy: true, aimX: rig.h.x - 900, aimY: GROUND - 300 }), 1);
  assert.equal(rig.view.hud.heavyCharges, 1);
  rig.run(1.5, () => rig.aim({ moveX: rig.view.pickups.length ? Math.sign(rig.view.pickups[0].x - rig.h.x) : 0 }));
  assert.equal(rig.view.hud.heavyCharges, 2, 'picked up: one charge back');
  assert.equal(rig.view.pickups.length, 0);
  assert.equal(rig.fx(FX.PICKUP).filter((e) => e.kind === PICKUP.CHARGE).length, 1);

  const none = createRig({ stats: stats({ heavy: null }), dropRoller: roller });
  none.run(0.1);
  none.horde.hurt(none.spawn(ENEMY.SHOOTER, none.h.x + 60, GROUND, { inert: true }), 1e9, { by: 'h1' });
  none.run(1);
  assert.equal(none.view.pickups.length, 1, 'a hero with no heavy weapon has no use for it');
});

test('drops: item drops become pickups, and what is picked up ends up in the mission result', () => {
  const mission = flatMission({ end: { x: 1300 } });
  let n = 0;
  const roller = (death, ctx) => ({ ...defaultDropRoller(death, ctx), gold: 0, food: false, items: death.type === ENEMY.BRUTE ? [item(++n, 3), item(++n, 1)] : [] });
  const rig = createRig({ mission, stats: stats(), dropRoller: roller });
  rig.run(0.1);
  rig.horde.hurt(rig.spawn(ENEMY.BRUTE, rig.h.x + 250, GROUND, { inert: true }), 1e9, { by: 'h1' });
  rig.horde.hurt(rig.spawn(ENEMY.BRUTE, rig.h.x - 3000, GROUND, { inert: true }), 1e9, { by: 'h1' }); // too far away to fetch
  rig.run(1);
  const lying = rig.view.pickups.filter((p) => p.kind === PICKUP.ITEM);
  assert.equal(lying.length, 4);
  assert.deepEqual(lying.map((p) => p.rarity).sort(), [1, 1, 3, 3], 'the view shows each item\'s rarity');
  rig.run(4, () => rig.aim({ moveX: 1 }));
  const result = rig.side.result();
  assert.equal(result.state, 'complete');
  assert.deepEqual(result.items.map((i) => i.uid).sort(), ['t1', 't2'], 'the two that were picked up, and only those');
  assert.deepEqual(result.items.find((i) => i.uid === 't1'), item(1, 3), 'the item itself, untouched');
  assert.equal(rig.fx(FX.PICKUP).filter((e) => e.kind === PICKUP.ITEM).length, 2);
});

test('stats: slamPower multiplies the slam blast and the shockwave, and counts as 1 when a fixture leaves it out', () => {
  const run = (slamPower) => {
    const kit = stats({ groundMove: 'slam', perks: perks({ shockwave: true }) });
    if (slamPower === undefined) delete kit.slamPower;
    else kit.slamPower = slamPower;
    const rig = createRig({ stats: kit });
    const under = post(rig, 50);
    const along = post(rig, 300);
    rig.run(0.1);
    rig.step(rig.aim({ jump: true }), 16);
    rig.step(rig.aim({ jump: true, down: true }), 1);
    rig.run(1.2, () => rig.aim());
    return { blast: lost(rig, under), wave: lost(rig, along) };
  };
  const wave = 10 * TUNING.shockwave.damageMult;
  const blast = 10 * TUNING.slam.damageMult;
  assert.deepEqual(run(1), { blast: blast + wave, wave }, 'the post under the hero takes the blast and the wave passing through');
  assert.deepEqual(run(2), { blast: 2 * (blast + wave), wave: 2 * wave });
  assert.deepEqual(run(undefined), run(1), 'missing means 1');
  assert.equal(testHeroStats('fletcher').slamPower, 1);
  assert.equal(testHeroStats('reaver').slamPower, 1);
});
