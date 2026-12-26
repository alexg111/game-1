// The Warden in the simulation: the shield, Bulwark, auras, harpoons, pins, and what the three branches switch on. Then
// the same over a slow, lossy link, for two heroes: a banner is for whoever stands by it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DT, ENEMY, FX } from '../src/shared/contracts.js';
import { TUNING } from '../src/data/tuning.js';
import { createRig, makeInput } from '../src/sim/testkit.js';
import { testHeroStats } from '../src/sim/session.js';

const GROUND = 600;
const T = TUNING;
const warden = (over = {}, primary = {}, perks = {}) => {
  const s = testHeroStats('warden');
  return { ...s, critChance: 0, heavy: null, ...over, primary: { ...s.primary, knockback: 0, ...primary }, perks: { ...s.perks, ...perks } };
};
const post = (rig, dx, type = ENEMY.SHOOTER, hp = 1000, dy = 0) => rig.spawn(type, rig.h.x + dx, GROUND + dy, { inert: true, hp });
const lost = (rig, id) => rig.enemy(id).maxHp - rig.enemy(id).hp;
const near = (a, b, slack = 1e-6) => Math.abs(a - b) <= slack;
const tap = (rig, button) => { rig.step(rig.aim({ [button]: true }), 1); rig.step(rig.aim(), 1); };
const throwOne = (rig, dx = 300) => { rig.step(rig.aim({ fire: true }, dx), 1); rig.run(0.6, () => rig.aim({}, dx)); };
/** Plant the banner where the hero stands. */
const plant = (rig) => { rig.ctx.ability.points = rig.ctx.stats.ability.chargeNeeded; tap(rig, 'ability'); };
/** An arrow at the hero's chest from `deg` above level, in front (dir 1) or behind; `input` while it comes. */
function shotAt(rig, dir, deg, input = {}) {
  const a = (deg * Math.PI) / 180;
  const hp = rig.h.hp;
  rig.h.invulnT = 0;
  rig.horde.spawnShot({ x: rig.h.x + dir * Math.cos(a) * 150, y: rig.h.y - 28 - Math.sin(a) * 150, vx: -dir * Math.cos(a) * 380, vy: Math.sin(a) * 380, damage: 10 });
  rig.run(0.6, () => rig.aim(input));
  return hp - rig.h.hp;
}

// ---------------------------------------------------------------- the shield

test('shield: stops what comes from the front while she is not attacking, and nothing from behind or above', () => {
  const rig = createRig({ stats: warden() });
  rig.run(0.3);
  assert.equal(rig.view.heroes[0].shield, true);
  assert.equal(shotAt(rig, 1, 0), 0);
  assert.equal(rig.fx(FX.DEFLECT).length, 1);
  assert.equal(rig.view.shots.length, 0, 'the arrow is spent');
  assert.equal(shotAt(rig, 1, 40), 0, 'a good way up, too');
  assert.equal(shotAt(rig, -1, 0), 10, 'not from behind');
  assert.equal(shotAt(rig, 1, 80), 10, 'nor from overhead');
  assert.equal(createRig({ stats: testHeroStats('fletcher') }).step(null, 1).view.heroes[0].shield, false, 'and only a Warden has one');
});

test('shield: down while she throws or draws back, and up again a moment after', () => {
  const rig = createRig({ stats: warden() });
  rig.run(0.3);
  assert.equal(shotAt(rig, 1, 0, { fire: true }), 10);
  rig.step(rig.aim({ fire: true }), 1);
  assert.equal(rig.view.heroes[0].shield, false);
  rig.run(T.shield.raise + 0.05);
  assert.equal(rig.view.heroes[0].shield, true);
  const held = createRig({ stats: warden({}, { mode: 'charge', chargeTime: 0.65, chargeMult: 3.2 }) }); // as a phone holds it
  held.run(0.3);
  held.run(0.4, () => held.aim({ fire: true }));
  assert.equal(held.view.heroes[0].shield, false, 'holding a charge is attacking');
  held.run(0.3);
  assert.equal(held.view.heroes[0].shield, true);
  tap(rig, 'dodge');
  assert.equal(rig.view.heroes[0].shield, false, 'and not in the middle of a dodge');
});

test('shield: a wider arc covers more; swings and blasts are none of its business', () => {
  const rig = createRig({ stats: warden({ shield: { arc: 85 } }) });
  rig.run(0.3);
  assert.equal(shotAt(rig, 1, 80), 0);
  rig.spawn(ENEMY.RUSHER, rig.h.x + 40, GROUND);
  rig.run(1);
  assert.ok(rig.h.hp < rig.h.maxHp);
});

test('perk shieldWall: the shield stays up while she throws, and sends arrows back', () => {
  const rig = createRig({ stats: warden({}, {}, { shieldWall: true }) });
  const archer = post(rig, 420);
  rig.run(0.3);
  assert.equal(shotAt(rig, 1, 0, { fire: true, moveX: 0 }), 0);
  assert.equal(rig.view.heroes[0].shield, true);
  rig.run(1.5);
  const before = lost(rig, archer);
  rig.horde.spawnShot({ x: rig.h.x + 150, y: GROUND - 28, vx: -380, vy: 0, damage: 10 });
  rig.run(1.2);
  assert.ok(near(lost(rig, archer) - before, T.shove.deflectDamage), 'returned to sender');
});

// ---------------------------------------------------------------- weapons

test('pull: a harpoon drags what survives it in to arm\'s length, but not a knight, and breaks a wind-up', () => {
  const rig = createRig({ stats: warden({}, { damage: 5, pull: 900, pierce: 1 }) });
  const archer = post(rig, 420);
  const knight = post(rig, 500, ENEMY.BRUTE);
  rig.run(0.1);
  rig.enemy(archer).state = 'windup';
  throwOne(rig, 420);
  rig.run(0.6);
  const gap = rig.enemy(archer).x - rig.h.x;
  assert.ok(gap > T.pull.stop - 40 && gap < T.pull.stop + 90, `now ${Math.round(gap)} px away`);
  assert.notEqual(rig.enemy(archer).state, 'windup');
  assert.ok(near(rig.enemy(knight).x - rig.h.x, 500, 1));
  const close = createRig({ stats: warden({}, { damage: 5, pull: 900 }) });
  const by = post(close, 90);
  close.run(0.1);
  throwOne(close, 90);
  assert.ok(near(close.enemy(by).x - close.h.x, 90, 2), 'what is close already stays where it is');
});

test('pin: a hit holds its target still, once in a while, and a knight not at all', () => {
  const rig = createRig({ stats: warden({}, { damage: 1, pin: 0.75, interval: 0.2, pierce: 3 }) });
  const archer = post(rig, 200);
  const knight = post(rig, 320, ENEMY.BRUTE);
  rig.run(0.1);
  throwOne(rig, 200);
  assert.equal(rig.enemy(archer).state, 'stun');
  assert.equal(rig.enemy(knight).stunT, 0);
  let stunned = 0;
  rig.run(5, () => { if (rig.enemy(archer).stunT > 0) stunned++; return rig.aim({ fire: true }, 200); });
  assert.ok(stunned / 300 > 0.15 && stunned / 300 < 0.4, `held for ${stunned} ticks of 300: never for good`);
});

test('perk pierceGrowth: a javelin hits harder with each one it goes through', () => {
  const rig = createRig({ stats: warden({}, { damage: 10, pierce: 3 }, { pierceGrowth: 0.5 }) });
  const all = [150, 200, 250, 300].map((dx) => post(rig, dx));
  rig.run(0.1);
  throwOne(rig);
  assert.deepEqual(all.map((id) => Math.round(lost(rig, id) * 100) / 100), [10, 15, 22.5, 33.75]);
});

// ---------------------------------------------------------------- Bulwark

test('Bulwark: planted with a thump, it stands for eight seconds where it was put', () => {
  const rig = createRig({ stats: warden() });
  rig.place(3000);
  const close = post(rig, 60);
  const far = post(rig, 400);
  rig.run(0.1);
  plant(rig);
  rig.run(0.1);
  assert.ok(near(lost(rig, close), rig.ctx.stats.primary.damage * rig.ctx.stats.ability.power, 0.01));
  assert.equal(lost(rig, far), 0);
  rig.run(1, () => rig.aim({ moveX: 1 }));
  const area = rig.view.areas.find((a) => a.kind === 'banner');
  assert.ok(near(area.x, 3000, 1) && area.y === GROUND && area.r === T.bulwark.radius);
  assert.equal(rig.view.heroes[0].ability, 'bulwark');
  rig.run(6.5);
  assert.equal(rig.view.areas.length, 1);
  rig.run(1);
  assert.equal(rig.view.areas.length, 0);
});

test('Bulwark: planted in the air it stands on the ground', () => {
  const rig = createRig({ stats: warden() });
  rig.run(0.25, () => rig.aim({ jump: true }));
  assert.ok(rig.h.y < GROUND - 60);
  plant(rig);
  assert.equal(rig.view.areas[0].y, GROUND);
});

test('Bulwark: near it she takes half damage, and alone she counts', () => {
  const rig = createRig({ stats: warden() });
  rig.run(0.2);
  plant(rig);
  assert.equal(shotAt(rig, -1, 0), 5);
  rig.place(rig.h.x + T.bulwark.radius + 60);
  rig.run(0.2);
  assert.equal(shotAt(rig, -1, 0), 10, 'and full damage away from it');
});

test('Bulwark: the dead go for the banner instead of the hero, and leave it when it is gone', () => {
  const rig = createRig({ stats: warden({ maxHealth: 1e6 }) });
  rig.place(3000);
  rig.run(0.1);
  plant(rig);
  rig.place(3420); // she walks off and leaves them to it
  const ids = [2700, 2800, 3250].map((x) => rig.spawn(ENEMY.RUSHER, x));
  const archer = rig.spawn(ENEMY.SHOOTER, 3700);
  rig.run(3);
  for (const id of ids) assert.ok(Math.abs(rig.enemy(id).x - 3000) < 70, `a rusher is at the banner (${Math.round(rig.enemy(id).x)})`);
  assert.equal(rig.enemy(archer).facing, -1);
  assert.ok(rig.h.hp === rig.h.maxHp, 'and nobody has touched her');
  const outside = rig.spawn(ENEMY.RUSHER, 3000 + T.bulwark.draw + 160);
  rig.run(0.8);
  assert.ok(rig.enemy(outside).x < 3000 + T.bulwark.draw + 160, 'one from further off still comes for her');
  rig.run(8);
  assert.ok(ids.some((id) => rig.enemy(id) && Math.abs(rig.enemy(id).x - rig.h.x) < 90), 'afterwards it is her again');
});

test('perk rally: every second the banner strikes whoever is near it and mends the hero beside it', () => {
  const rig = createRig({ stats: warden({}, { damage: 10 }, { rally: { every: 1, mult: 1, healPct: 0.02 } }) });
  rig.place(3000);
  const by = post(rig, 120, ENEMY.BRUTE); // which stays where it is put
  const off = post(rig, 420);
  rig.run(0.1);
  rig.h.hp = 50;
  plant(rig);
  const planted = lost(rig, by);
  rig.run(8.2);
  const strikes = Math.round((lost(rig, by) - planted) / 8); // it shrugs off a fifth
  assert.ok(strikes >= 7 && strikes <= 8, `${strikes} strikes`);
  assert.equal(lost(rig, off), 0);
  assert.ok(near(rig.h.hp, 50 + 8 * 2, 2.1), `mended to ${rig.h.hp}`);
});

// ---------------------------------------------------------------- auras

test('aura: she counts as one of those near her: more damage, quicker hands, softer blows', () => {
  const rig = createRig({ stats: warden({ aura: { damage: 0.15, haste: 0.5, guard: 0.1 } }, { damage: 10, interval: 0.3 }) });
  const id = post(rig, 200, ENEMY.SHOOTER, 1e6);
  rig.run(0.1);
  throwOne(rig, 200);
  assert.ok(near(lost(rig, id), 11.5));
  const before = rig.fx(FX.SHOT).length;
  rig.run(3, () => rig.aim({ fire: true }, 200));
  const shots = rig.fx(FX.SHOT).length - before;
  assert.ok(shots >= 14 && shots <= 16, `${shots} throws in three seconds instead of ten`);
  rig.run(0.5);
  assert.ok(near(shotAt(rig, -1, 0), 9));
});

/** A Warden and a Fletcher over a late, lossy link, `gap` px apart. */
function pair(stats, gap) {
  const rig = createRig({ heroes: [{ id: 'h1', stats }, { id: 'h2', stats: { ...testHeroStats('fletcher'), critChance: 0 } }], link: { rateHz: 15, delayMs: 150, loss: 0.05 } });
  const mate = rig.session.hero('h2');
  rig.place(3000);
  Object.assign(mate.debug.hero, { x: 3000 + gap, y: GROUND, vx: 0, vy: 0 });
  /** Both step; `mine` and `theirs` are what they press. */
  rig.both = (seconds, mine = {}, theirs = {}) => {
    for (let i = 0; i < Math.round(seconds / DT); i++) {
      rig.session.step({ h1: rig.aim(mine), h2: makeInput({ aimX: mate.debug.hero.x + 300, aimY: GROUND - 34, ...theirs }) }, DT);
      rig.view = rig.side.view();
      rig.mateView = mate.view();
    }
  };
  rig.mate = mate;
  rig.both(1);
  return rig;
}

test('two heroes: an ally near the Warden is stronger for it, and one further off is not', () => {
  const stats = warden({ aura: { damage: 0.2, haste: 0, guard: 0.1 } });
  for (const [gap, times] of [[120, 1.2], [T.aura.radius + 80, 1]]) {
    const rig = pair(stats, gap);
    const id = rig.spawn(ENEMY.SHOOTER, rig.mate.debug.hero.x + 200, GROUND, { inert: true, hp: 1e6 });
    rig.both(0.6);
    rig.both(DT, {}, { fire: true });
    rig.both(1);
    assert.ok(near(lost(rig, id), 10 * times), `${gap} px apart: ${lost(rig, id)}`);
  }
});

test('two heroes: the banner covers both, is seen by both, and draws the horde off both, even with the Warden down', () => {
  const rig = pair(warden({ maxHealth: 100 }), 90);
  const { hero } = rig.mate.debug;
  rig.ctx.ability.points = 1e6;
  rig.both(DT, { ability: true });
  rig.both(0.8);
  assert.equal(rig.mateView.areas.filter((a) => a.kind === 'banner').length, 1, "the ally's screen shows it");
  assert.equal(rig.mateView.heroes.find((h) => h.id === 'h1').ability, 'bulwark');
  hero.invulnT = 0;
  const hp = hero.hp;
  rig.horde.spawnShot({ x: hero.x + 60, y: GROUND - 28, vx: -380, vy: 0, damage: 10 });
  rig.both(0.8);
  assert.equal(hp - hero.hp, 5, 'half damage for the ally');
  hero.x = 3450;
  rig.place(2700);
  rig.h.hp = 0;
  rig.h.down = true;
  const ids = [3300, 3600].map((x) => rig.spawn(ENEMY.RUSHER, x));
  rig.both(3.8);
  for (const id of ids) assert.ok(Math.abs(rig.enemy(id).x - 3000) < 80, 'they are at the banner, past the ally');
  rig.both(6);
  assert.equal(rig.mateView.areas.length, 0);
});

test('taunt: the dead prefer the hero who asked for it', () => {
  const rig = pair(warden({ taunt: 360, maxHealth: 1e6 }), 300);
  const id = rig.spawn(ENEMY.RUSHER, 3400); // nearer to the ally by two hundred
  rig.both(2);
  assert.ok(rig.enemy(id).x < 3120, `it went past the ally to the Warden: ${Math.round(rig.enemy(id).x)}`);
});
