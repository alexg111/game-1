// The Hexer in the simulation: bolts that splash, a censer's cloud, elements that last, Cataclysm, and what the three
// branches of talents switch on.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ELEMENT, ENEMY, FX } from '../src/shared/contracts.js';
import { kindsOf } from '../src/data/enemies.js';
import { TUNING } from '../src/data/tuning.js';
import { defaultHeroStats } from '../src/game/stats.js';
import { createRig } from '../src/sim/testkit.js';
import { testHeroStats } from '../src/sim/session.js';

const GROUND = 600;
const E = TUNING.elements;
const hexer = (over = {}, primary = {}, perks = {}) => {
  const s = testHeroStats('hexer');
  return { ...s, critChance: 0, heavy: null, ...over, primary: { ...s.primary, knockback: 0, ...primary }, perks: { ...s.perks, ...perks } };
};
const post = (rig, dx, type = ENEMY.SHOOTER, hp = 1000, dy = 0) => rig.spawn(type, rig.h.x + dx, GROUND + dy, { inert: true, hp });
const lost = (rig, id) => rig.enemy(id).maxHp - rig.enemy(id).hp;
const near = (a, b, slack = 1e-6) => Math.abs(a - b) <= slack;
/** One shot, and time for it to land. */
function cast(rig, dx = 300) {
  rig.step(rig.aim({ fire: true }, dx), 1);
  rig.run(0.6, () => rig.aim({}, dx));
}
const charge = (rig, points = rig.ctx.stats.ability.chargeNeeded) => { rig.ctx.ability.points = points; };
const tap = (rig, button) => { rig.step(rig.aim({ [button]: true }), 1); rig.step(rig.aim(), 1); };

test('a bolt splashes: whoever stands next to its target is hurt as much, and burns too', () => {
  const rig = createRig({ stats: hexer() });
  const target = post(rig, 300);
  const beside = post(rig, 325);
  const clear = post(rig, 460);
  rig.run(0.1);
  cast(rig);
  assert.ok(lost(rig, target) >= 18, 'fire on the Risen: half as much again');
  assert.ok(near(lost(rig, target), lost(rig, beside), 0.01));
  assert.ok(rig.enemy(beside).burnT > 0);
  assert.equal(lost(rig, clear), 0);
});

test('a full charge widens the splash as well as deepening it', () => {
  const at = (chargeTime) => {
    const rig = createRig({ stats: hexer({}, { mode: 'charge', chargeTime, chargeMult: 3 }) });
    post(rig, 300);
    rig.run(0.1);
    rig.run(0.5, () => rig.aim({ fire: true }));
    rig.run(0.6, () => rig.aim());
    return rig.fx(FX.EXPLODE)[0].r;
  };
  assert.ok(near(at(0.4), 40 * (1 + TUNING.chargeWiden)));
  assert.ok(at(50) < 41, 'and hardly a charge at all hardly does');
});

test('a censer fills a cone in front: a cloud that widens as it goes, hits everybody once, and is soon gone', () => {
  const rig = createRig({ stats: hexer({}, { id: 'chapelcenser', damage: 10, element: null, blastRadius: 0, size: 12, grow: 200, speed: 900, life: 0.28, pierce: 12 }) });
  const close = post(rig, 60);
  const mid = [post(rig, 150), post(rig, 200), post(rig, 200, ENEMY.FLYER, 1000, -80)];
  const highUpClose = post(rig, 60, ENEMY.FLYER, 1000, -110); // outside the narrow end
  const far = post(rig, 420);
  const behind = post(rig, -60);
  rig.run(0.1);
  cast(rig);
  for (const id of [close, ...mid]) assert.equal(lost(rig, id), 10, 'once each, whatever is in front of whom');
  for (const id of [highUpClose, far, behind]) assert.equal(lost(rig, id), 0);
  assert.equal(rig.ctx.projectiles.length, 0);
});

test('elementLast: burning, freezing and blight go on half as long again, and so does a fire that spreads', () => {
  const lasts = (element, last, field) => {
    const rig = createRig({ stats: hexer({ elementLast: last }, { damage: 1, blastRadius: 0, element, elementPower: 3 }) });
    const id = post(rig, 100, ENEMY.SHOOTER, 1e6);
    rig.run(0.1);
    rig.step(rig.aim({ fire: true }, 100), 1);
    let ticks = 0;
    let on = false;
    for (let i = 0; i < 900; i++) {
      rig.step(rig.aim({}, 100), 1);
      if (rig.enemy(id)[field] > 0) { ticks++; on = true; } else if (on) break;
    }
    return ticks / 60;
  };
  for (const [element, field, time] of [[ELEMENT.FIRE, 'burnT', E.burnTime], [ELEMENT.FROST, 'frozenT', E.freezeTime], [ELEMENT.BLIGHT, 'blightT', E.blightTime]]) {
    assert.ok(near(lasts(element, 1, field), time, 0.05), `${element} for anybody else: ${lasts(element, 1, field)}`);
    assert.ok(near(lasts(element, 1.5, field), time * 1.5, 0.05), `${element} for the Hexer`);
  }
  const rig = createRig({ stats: hexer({}, { damage: 30, blastRadius: 0 }) });
  const dies = post(rig, 100, ENEMY.SHOOTER, 20);
  const next = post(rig, 150, ENEMY.SHOOTER, 1e6);
  rig.enemy(dies).burnT = 1; // already alight, so that its death spreads the fire
  Object.assign(rig.enemy(dies), { burnDps: 5, burnFor: E.burnTime * 1.5 });
  rig.horde.hurt(dies, 1e3, { by: 'h1' });
  assert.ok(near(rig.enemy(next).burnT, E.burnTime * 1.5));
});

test('chill: any hit can slow and freeze, whatever its element', () => {
  const rig = createRig({ stats: hexer({}, { damage: 1, blastRadius: 0, element: null, chill: 0.4 }) });
  const id = post(rig, 200, ENEMY.SHOOTER, 1e6);
  rig.run(0.1);
  cast(rig, 200);
  assert.ok(rig.enemy(id).chill > 0.2 && rig.enemy(id).frozenT <= 0);
  rig.run(1, () => rig.aim({ fire: true }, 200));
  assert.ok(rig.enemy(id).frozenT > 0);
});

test('dmgVsAiling: more to an enemy that burns, freezes, twitches or moulders, and only then', () => {
  const rig = createRig({ stats: hexer({ dmgVsAiling: 1.5 }, { damage: 10, blastRadius: 0, element: null }) });
  const id = post(rig, 200, ENEMY.SHOOTER, 1e6);
  rig.run(0.1);
  cast(rig, 200);
  assert.equal(lost(rig, id), 10);
  for (const [field, time] of [['chill', null], ['shockT', 9], ['blightT', 9]]) {
    const e = rig.enemy(id);
    Object.assign(e, { chill: 0, shockT: 0, blightT: 0, blightStacks: 0, [field]: time || 0.9 });
    if (field === 'blightT') e.blightStacks = 1;
    const before = e.hp;
    cast(rig, 200);
    assert.ok(near(before - e.hp, 15), `${field}: ${before - e.hp}`);
  }
});

test("Cataclysm: a storm of the weapon's element round the Hexer, as wide as a Volley is long, that keeps up with them", () => {
  const rig = createRig({ stats: hexer({ ability: { id: 'cataclysm', power: 1, duration: 3, chargeNeeded: 100 } }) });
  rig.place(3000);
  rig.run(0.1);
  const all = [-280, -190, -90, 60, 140, 220, 300].map((dx) => post(rig, dx, ENEMY.SHOOTER, 20));
  const beyond = [-460, 460].map((dx) => post(rig, dx, ENEMY.SHOOTER, 20));
  rig.run(0.1);
  charge(rig);
  tap(rig, 'ability');
  rig.step(rig.aim(), 5);
  assert.equal(rig.view.heroes[0].ability, 'cataclysm');
  const area = rig.view.areas.find((a) => a.kind === 'cataclysm');
  assert.deepEqual([area.x, area.r, area.element], [rig.h.x, TUNING.cataclysm.reach, 'fire']);
  assert.ok(rig.ctx.projectiles.every((p) => p.kind === 'cataclysm' && p.element === 'fire' && p.vy > 0));
  rig.run(3.4);
  for (const id of all) assert.equal(rig.enemy(id), null, 'everything under it is hit');
  assert.deepEqual(beyond.map((id) => rig.enemy(id).hp), [20, 20], 'and the rest of the screen is not');
  assert.equal(2 * TUNING.cataclysm.reach, TUNING.volley.reach);
  assert.equal(rig.view.areas.length, 0);
  charge(rig);
  tap(rig, 'ability');
  rig.run(1, () => rig.aim({ moveX: 1 }));
  assert.equal(rig.view.areas.find((a) => a.kind === 'cataclysm').x, rig.h.x);
});

test('one cast of any ability with a reach clears about as much of a full screen as another, and none of them all of it', () => {
  const cleared = (classId) => {
    const rig = createRig({ stats: { ...defaultHeroStats(classId, 1), critChance: 0, heavy: null } });
    rig.place(3000);
    rig.run(0.1);
    const hp = kindsOf('risen').rusher.health;
    const all = Array.from({ length: 24 }, (_, i) => post(rig, (i < 12 ? -1 : 1) * (50 + (i % 12) * 50), ENEMY.RUSHER, hp));
    rig.run(0.1);
    charge(rig);
    tap(rig, 'ability');
    rig.run(4);
    return all.filter((id) => rig.enemy(id) === null).length;
  };
  const [volley, cataclysm, bulwark] = ['fletcher', 'hexer', 'warden'].map(cleared);
  assert.ok(Math.min(volley, cataclysm, bulwark) >= 6 && Math.max(volley, cataclysm, bulwark) <= 14, `${volley}, ${cataclysm} and ${bulwark} of 24`);
});

test('perk killBlast: what the Hexer kills goes up in flames and takes its neighbours with it', () => {
  const rig = createRig({ stats: hexer({}, { damage: 25, element: null, blastRadius: 0 }, { killBlast: { radius: 90, mult: 0.6 } }) });
  const first = post(rig, 200, ENEMY.SHOOTER, 20);
  const beside = post(rig, 260);
  const clear = post(rig, 500);
  rig.run(0.1);
  cast(rig, 200);
  assert.equal(rig.enemy(first), null);
  assert.ok(near(lost(rig, beside), 25 * 0.6 * E.weak, 5), 'fire, on the Risen');
  assert.ok(rig.enemy(beside).burnT > 0);
  assert.equal(lost(rig, clear), 0);
  assert.ok(rig.fx(FX.EXPLODE).some((e) => e.element === 'fire' && e.r === 90));
  rig.horde.hurt(clear, 1e9, { by: 'somebody else' });
  const blasts = rig.fx(FX.EXPLODE).length;
  rig.run(0.2);
  assert.equal(rig.fx(FX.EXPLODE).length, blasts, "somebody else's kills are theirs");
});

test('perk thunderclap: a dodge stuns and shocks everything around, but not every dodge', () => {
  const rig = createRig({ stats: hexer({}, { damage: 10, element: null }, { thunderclap: { radius: 190, mult: 0.5, stun: 1.5, every: 5 } }) });
  const behind = post(rig, -150, ENEMY.BRUTE);
  const ahead = post(rig, 150);
  const far = post(rig, 420);
  const x = rig.h.x;
  const dodge = () => { rig.h.x = x; rig.step(rig.aim({ dodge: true }), 1); rig.step(rig.aim(), 1); };
  rig.run(0.1);
  dodge();
  rig.run(0.2);
  assert.ok(rig.enemy(behind).stunT > 1 && rig.enemy(ahead).stunT > 1, 'all round, and even a knight');
  assert.ok(lost(rig, ahead) >= 5);
  assert.equal(rig.enemy(far).stunT, 0);
  rig.run(1);
  const hp = rig.enemy(ahead).hp;
  dodge();
  rig.run(0.3);
  assert.equal(rig.enemy(ahead).hp, hp, 'a second one inside five seconds is only a dodge');
  rig.run(4);
  dodge();
  rig.run(0.3);
  assert.ok(rig.enemy(ahead).hp < hp);
});

test('perk seeking: every strike of Cataclysm finds somebody, and its kills charge the next one', () => {
  const run = (seeking) => {
    const rig = createRig({ stats: hexer({ ability: { id: 'cataclysm', power: 1, duration: 3, chargeNeeded: 100 } }, { element: null }, { seeking }) });
    rig.place(3000);
    rig.run(0.1);
    const id = post(rig, 250, ENEMY.SHOOTER, 1e6);
    const weak = [-300, -260].map((dx) => post(rig, dx, ENEMY.SHOOTER, 20));
    charge(rig);
    tap(rig, 'ability');
    rig.run(3.6);
    assert.ok(weak.every((w) => rig.enemy(w) === null));
    return { hits: lost(rig, id) / 12, points: rig.ctx.ability.points };
  };
  const [aimed, plain] = [run(true), run(false)];
  assert.ok(aimed.hits > plain.hits * 1.5, `${aimed.hits} strikes on one enemy against ${plain.hits}`);
  assert.equal(plain.points, 0);
  assert.ok(aimed.points >= 4, 'two archers, two points each');
});
