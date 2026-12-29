// What the ground of each realm does that no other's does: the fresh earth of the Barrowfields, the carts and the low roof of
// Deepwarren, the belts and presses of the Foundry, the bombardment and the slings of the siege. All of it goes by the horde's clock,
// so that everybody sees the same thing at the same moment and nothing about it has to be sent.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ENEMY, FX } from '../src/shared/contracts.js';
import { enemyDamageScale } from '../src/shared/scaling.js';
import { ceilingOver } from '../src/shared/view.js';
import { TUNING } from '../src/data/tuning.js';
import { kindsOf } from '../src/data/enemies.js';
import { cartOn, pressOn } from '../src/sim/machines.js';
import { createRig, flatMission } from '../src/sim/testkit.js';
import { testHeroStats } from '../src/sim/session.js';

const GROUND = 600;
const tank = (over) => ({ ...testHeroStats('fletcher'), maxHealth: 1e6, damageReduction: 0, critChance: 0, ...over });
const hit = (damage) => damage * enemyDamageScale(1);
const rigOf = (over, stats = tank()) => createRig({ mission: flatMission(over), stats });
const near = (a, b, by = 1e-6) => Math.abs(a - b) <= by;

// ---- the Barrowfields

const EARTH = { x: 500, w: 300, y: GROUND };
const { takes, root, lasts, again } = TUNING.grip;
/** Somebody on the earth whom the hands have just taken hold of. */
const caught = () => {
  const rig = rigOf({ plots: [EARTH] });
  rig.place(520);
  rig.run(takes + 0.05);
  assert.equal(rig.view.heroes[0].held, 1, 'it can be seen');
  return rig;
};
/** How fast the hero gets along, px/s, over a quarter of a second of trying. */
const pace = (rig) => { const from = rig.h.x; rig.run(0.25, () => rig.aim({ moveX: 1 })); return (rig.h.x - from) / 0.25; };

test('fresh earth: whoever is on it a moment is held where they are, and may still shoot', () => {
  const rig = caught();
  const at = rig.h.x;
  rig.run(root - 0.15, (t) => rig.aim({ moveX: 1, jump: t % 0.2 < 0.1, fire: true }));
  assert.ok(near(rig.h.x, at, 1) && rig.h.onGround, 'there is no walking or jumping out of it');
  assert.ok(rig.view.projectiles.length > 0);
  rig.run(0.15);
  assert.ok(rig.view.heroes[0].held < 1);
  rig.run(0.1, () => rig.aim({ moveX: 1, jump: true }));
  assert.ok(!rig.h.onGround, 'and then they let go');
});

test('fresh earth: whoever has been held is slow for a while after it, wherever they go', () => {
  const rig = rigOf({ plots: [EARTH] });
  rig.place(100);
  const free = pace(rig);
  rig.place(700);
  rig.run(takes + root + 0.05);
  rig.place(900);
  const slow = pace(rig);
  assert.ok(slow < free * (TUNING.grip.pace + 0.05), `${slow} against ${free}`);
  assert.ok(rig.view.heroes[0].held > 0.3, 'and that can be seen as well');
  rig.run(lasts);
  assert.ok(pace(rig) > free * 0.95);
  assert.equal(rig.view.heroes[0].held, 0);
});

test('fresh earth: a dodge tears loose of all of it', () => {
  const rig = caught();
  rig.run(0.05, () => rig.aim({ moveX: 1, dodge: true }));
  rig.run(0.3, () => rig.aim({ moveX: 1 }));
  assert.ok(rig.h.x > 520 + TUNING.dodge.distance * 0.9);
  assert.ok(near(rig.h.vx, rig.ctx.stats.moveSpeed, 1), 'and nothing of it is left');
});

test('fresh earth: whoever runs across it is caught, whoever jumps it is not', () => {
  for (const jumps of [false, true]) {
    const rig = rigOf({ plots: [{ x: 500, w: 170, y: GROUND }] });
    rig.place(400);
    let most = 0;
    rig.run(1, () => { most = Math.max(most, rig.view ? rig.view.heroes[0].held : 0); return rig.aim({ moveX: 1, jump: jumps && rig.h.x > 470 }); });
    assert.equal(most === 1, !jumps, `${most}`);
    assert.equal(rig.h.x > 700, jumps, `${rig.h.x}`);
  }
});

test('fresh earth: whoever stays on it is slow, but is not held again at once', () => {
  const rig = caught();
  let held = 0;
  rig.run(root + again - 0.2, () => { if (rig.view.heroes[0].held === 1) held += 1 / 60; return rig.aim(); });
  assert.ok(near(held, root, 0.1), `${held}`);
  assert.ok(pace(rig) < rig.ctx.stats.moveSpeed * (TUNING.grip.pace + 0.05));
  rig.place(520);
  rig.run(0.5);
  assert.equal(rig.view.heroes[0].held, 1);
});

// ---- Deepwarren

const RAIL = { x0: 300, x1: 1700, y: GROUND, every: 6, at: 1 };

test('carts: run when the rails say so, there and back, with a warning first', () => {
  const { warn, speed } = TUNING.cart;
  assert.equal(cartOn(RAIL, 0.5), null);
  assert.deepEqual([cartOn(RAIL, 1.01).running, cartOn(RAIL, 1.01).x, cartOn(RAIL, 1.01).dir], [false, 300, 1], 'a lamp, at the end it will come from');
  const c = cartOn(RAIL, 1 + warn + 0.5);
  assert.ok(c.running && near(c.x, 300 + speed * 0.5));
  assert.equal(cartOn(RAIL, 6.9), null, 'and it is gone');
  const back = cartOn(RAIL, 7 + warn + 0.5);
  assert.ok(back.dir === -1 && near(back.x, 1700 - speed * 0.5));
});

test('carts: whoever stands in the way is run over, hero or gob, and whoever jumps is not', () => {
  const stand = rigOf({ faction: 'warren', rails: [RAIL] });
  stand.place(1000);
  const gob = stand.spawn(ENEMY.RUSHER, 700, GROUND, { inert: true });
  const brute = stand.spawn(ENEMY.BRUTE, 1200, GROUND, { inert: true });
  const above = stand.spawn(ENEMY.FLYER, 800, 400, { inert: true });
  const full = stand.enemy(brute).hp;
  let warned = 0;
  stand.run(5, () => { if (stand.view && stand.view.carts.some((c) => !c.running)) warned += 1 / 60; return null; });
  assert.ok(near(warned, TUNING.cart.warn, 0.05), `${warned}`);
  const hurts = stand.fx(FX.HERO_HURT);
  assert.equal(hurts.length, 1, 'once');
  assert.ok(near(hurts[0].value, hit(TUNING.cart.hero)));
  assert.ok(stand.h.x > 1010, 'and thrown the way it was going');
  assert.equal(stand.enemy(gob), null);
  assert.equal(stand.view.hud.kills, 1, 'to the credit of whoever had them stand there');
  assert.ok(near(full - stand.enemy(brute).hp, TUNING.cart.enemy), 'once each');
  assert.ok(stand.enemy(above));

  const jump = rigOf({ faction: 'warren', rails: [RAIL] });
  jump.place(1000);
  jump.run(5, () => { const c = jump.view && jump.view.carts[0]; return jump.aim({ jump: Boolean(c && c.running && 1000 - c.x < 170 && 1000 - c.x > -100) }); });
  assert.equal(jump.fx(FX.HERO_HURT).length, 0);
});

test('carts and presses: heard by whoever is on the same floor, and not from the one above', () => {
  const heard = (y) => {
    const rig = createRig({ mission: flatMission({ rails: [{ x0: 100, x1: 1900, y: GROUND, every: 5, at: 1 }], presses: [{ x: 700, y: GROUND, every: 4, at: 1 }], platforms: [{ x: 300, y: GROUND - 700, w: 400, h: 16, oneWay: true }] }) });
    rig.place(500, y);
    rig.run(4);
    return new Set(rig.events.filter((e) => e.type === FX.MACHINE).map((e) => e.kind));
  };
  assert.deepEqual([...heard(GROUND)].sort(), ['cart', 'press']);
  assert.deepEqual([...heard(GROUND - 700)], []);
});

test('the roof: where the rock comes down low it stops a hero, and those who go along it go along that', () => {
  const low = { x: 900, y: 80, w: 400, h: 270, oneWay: false, hangs: true }; // its underside 250 px over the ground
  const mission = { faction: 'warren', roof: 470, platforms: [low] };
  const rig = rigOf(mission, tank({ airJumps: 3 }));
  assert.equal(ceilingOver(rig.mission, 1000, GROUND), 350);
  assert.equal(ceilingOver(rig.mission, 600, GROUND), 130);
  rig.place(1100);
  let top = GROUND;
  rig.run(1.5, (t) => { top = Math.min(top, rig.h.y); return rig.aim({ jump: t % 20 < 14 }); });
  assert.ok(near(top - rig.h.h, 350, 1), `${top}`);
  const { h } = kindsOf('warren').rusher;
  const id = rig.spawn(ENEMY.RUSHER, 1700, 130 + h, { state: 'cling' });
  let under = 0;
  rig.run(4, () => { const e = rig.enemy(id); if (e && e.state === 'hang') under = e.y - e.h; rig.place(1100); return null; });
  assert.ok(near(under, 350, 2), `${under}`);
});

// ---- the Foundry

test('belts: carry along whoever stands on them, and nobody who does not', () => {
  const v = 110;
  const rig = rigOf({ faction: 'clockwork', platforms: [{ x: 600, y: 480, w: 900, h: 16, oneWay: true }], belts: [{ x: 600, w: 900, y: 480, v }] });
  rig.place(700, 480);
  const on = rig.spawn(ENEMY.SHOOTER, 900, 480, { inert: true });
  const off = rig.spawn(ENEMY.SHOOTER, 900, GROUND, { inert: true });
  rig.run(0.1);
  const [x0, e0] = [rig.h.x, rig.enemy(on).x];
  rig.run(1);
  assert.ok(near(rig.h.x - x0, v, 3), `${rig.h.x - x0}`);
  assert.ok(near(rig.enemy(on).x - e0, v, 3));
  assert.ok(near(rig.enemy(off).x, 900, 1));
  const from = rig.h.x;
  rig.run(0.5, () => rig.aim({ moveX: -1 }));
  assert.ok(from - rig.h.x < (rig.ctx.stats.moveSpeed - v) * 0.5 + 5, 'against it is uphill');
});

const PRESS = { x: 1000, y: GROUND, every: 4, at: 2 };

test('presses: come down on the beat, and say so first', () => {
  const { warn, fall, rest, rise } = TUNING.press;
  assert.equal(pressOn(PRESS, 0.2).drop, 0);
  assert.ok(pressOn(PRESS, 2 - warn + 0.1).warn > 0 && pressOn(PRESS, 2 - warn + 0.1).drop === 0);
  assert.ok(pressOn(PRESS, 2 - fall / 2).drop > 0.2);
  for (const t of [2.001, 2 + rest - 0.01, 6.001]) assert.equal(pressOn(PRESS, t).drop, 1);
  assert.ok(pressOn(PRESS, 2 + rest + rise / 2).drop < 0.7);
  assert.equal(pressOn(PRESS, 2 + rest + rise + 0.1).drop, 0);
});

test('presses: flatten whoever is under one, hero or footman, and nobody beside it or above it', () => {
  const { w, enemy } = TUNING.press;
  const rig = rigOf({ faction: 'clockwork', presses: [PRESS], platforms: [{ x: 900, y: 360, w: 200, h: 16, oneWay: true }] });
  rig.place(1000 + w / 2 - 5);
  const under = rig.spawn(ENEMY.BRUTE, 990, GROUND, { inert: true, hp: 1000 });
  const beside = rig.spawn(ENEMY.BRUTE, 1000 + w / 2 + 70, GROUND, { inert: true });
  const above = rig.spawn(ENEMY.BRUTE, 1000, 360, { inert: true });
  rig.run(3.5);
  assert.equal(rig.fx(FX.HERO_HURT).length, 1);
  assert.equal(rig.fx(FX.HERO_DOWN).length, 1);
  assert.ok(near(1000 - rig.enemy(under).hp, enemy));
  for (const id of [beside, above]) assert.equal(rig.enemy(id).hp, rig.enemy(id).maxHp);
  assert.equal(rig.view.presses.length, 1);
});

test('presses: once is enough for a hero, whatever they wear, stand behind or have dug in with', () => {
  const pressed = (over, input = () => null) => {
    const rig = rigOf({ faction: 'clockwork', presses: [PRESS] }, tank({ damageReduction: 0.6, ...over }));
    rig.place(PRESS.x);
    rig.run(PRESS.at + 0.1, () => input(rig));
    return rig;
  };
  const perks = (more) => ({ perks: { ...tank().perks, ...more } });
  for (const [what, rig] of Object.entries({
    armour: pressed(),
    'being dug in': pressed({ groundMove: 'dig' }, (r) => r.aim({ dodge: r.ctx.t > PRESS.at - 0.5 })),
    'a blow that is paid over time': pressed(perks({ owes: { time: 3, rest: 8 } })),
  })) assert.ok(rig.h.down && rig.h.hp === 0 && rig.ctx.totals.downs === 1, `${what} is no help`);
  const stands = pressed(perks({ lastStand: { healPct: 0.75 } }));
  assert.ok(!stands.h.down && stands.ctx.stood, 'what saves a hero from going down still does, once');
});

test('presses: it is the middle of a hero that counts, so whoever has got off the red is out of it', () => {
  for (const [off, hurts] of [[TUNING.press.w / 2 - 2, 1], [TUNING.press.w / 2 + 2, 0]]) {
    const rig = rigOf({ faction: 'clockwork', presses: [PRESS] });
    rig.place(PRESS.x + off);
    rig.run(PRESS.at + 0.1);
    assert.equal(rig.fx(FX.HERO_DOWN).length, hurts, `${off} px from the middle`);
  }
});

test('presses: whoever dodges as it lands is not there to be hit', () => {
  const rig = rigOf({ faction: 'clockwork', presses: [PRESS] });
  rig.place(PRESS.x);
  rig.run(PRESS.at + 0.1, () => rig.aim({ dodge: rig.ctx.t > PRESS.at - 0.05, moveX: 0 }));
  assert.equal(rig.fx(FX.HERO_HURT).length, 0);
});

// ---- the siege

const shelled = (over) => ({ faction: 'army', zones: [{ x0: 0, x1: 5600, spawners: [{ x: 5000, y: GROUND }], mix: { rusher: 1 }, tollSize: 0, barrage: { first: 1, every: 5, count: 4 } }], ...over });

test('bombardment: marks where each stone will land, one of them where the hero is, and lands on friend and foe', () => {
  const rig = rigOf(shelled());
  rig.place(2000);
  const seen = new Map();
  rig.run(1.2);
  for (const a of rig.view.areas) if (a.by === 'boulder') seen.set(a.id, a.x);
  assert.ok(seen.size >= 1 && [...seen.values()].some((x) => Math.abs(x - 2000) <= TUNING.barrage.r), `${[...seen.values()]}`);
  const at = [...seen.values()][0];
  const man = rig.spawn(ENEMY.RUSHER, at, GROUND, { inert: true });
  rig.run(3, () => { rig.h.x = 2000; for (const a of rig.view.areas) if (a.by === 'boulder') seen.set(a.id, a.x); return null; });
  assert.equal(seen.size, 4);
  assert.equal(rig.enemy(man), null);
  assert.ok(near(rig.fx(FX.HERO_HURT)[0].value, hit(TUNING.barrage.blastHero)));
  assert.ok(rig.fx(FX.EXPLODE).some((e) => e.kind === 'boulder'));
});

test('bombardment: under a ledge is as good as indoors', () => {
  const rig = rigOf(shelled({ platforms: [{ x: 1300, y: 480, w: 1400, h: 16, oneWay: true }] }));
  rig.place(2000);
  rig.run(12, () => { rig.h.x = 2000; return null; });
  assert.ok(rig.fx(FX.EXPLODE).filter((e) => e.kind === 'boulder').length >= 8);
  assert.equal(rig.fx(FX.HERO_HURT).length, 0);
});

test('slings: a jump off the end of one goes a long way, the way it points, and comes down like any other', () => {
  const rig = rigOf({ slings: [{ x: 1000, y: GROUND, dir: 1 }] });
  rig.place(1000);
  rig.run(0.2);
  let top = GROUND;
  let landed = null;
  rig.run(2.5, (t) => {
    top = Math.min(top, rig.h.y);
    if (t > 20 && landed === null && rig.h.onGround) landed = rig.h.x;
    return rig.aim({ jump: rig.ticks < 16 });
  });
  assert.ok(landed - 1000 > 560 && landed - 1000 < 900, `${landed - 1000}`);
  assert.ok(GROUND - top > 200, `${GROUND - top} up`);
  const back = rigOf({ slings: [{ x: 1000, y: GROUND, dir: -1 }] });
  back.place(1000);
  back.run(0.2);
  back.run(2, () => back.aim({ jump: back.ticks < 16, moveX: 1 }));
  assert.ok(back.h.x < 1000 - 250, 'whatever the hero had in mind');
  const beside = rigOf({ slings: [{ x: 1000, y: GROUND, dir: 1 }] });
  beside.place(1100);
  beside.run(0.2);
  beside.run(1, () => beside.aim({ jump: true }));
  assert.ok(near(beside.h.x, 1100, 1));
});

test('the ground of a realm keeps time over a slow link, and carries on when the horde moves house', () => {
  const heroes = [{ id: 'h1', stats: tank() }, { id: 'h2', stats: tank() }];
  const rig = createRig({ mission: flatMission({ faction: 'warren', rails: [RAIL] }), heroes, link: { rateHz: 15, delayMs: 80 } });
  let worst = 0;
  rig.run(12, () => {
    const c = rig.view && rig.view.carts[0];
    const real = cartOn(RAIL, rig.H.t);
    if (c && c.running && real && real.running && real.n === c.n) worst = Math.max(worst, Math.abs(c.x - real.x));
    return null;
  });
  assert.ok(worst > 0 && worst < TUNING.cart.speed * 0.25, `${worst} px behind`);
});
