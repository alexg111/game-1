// Elements and statuses, decided on the horde side from damage reports: fire burns and spreads, frost slows
// then freezes, storm arcs, blight stacks and strips toughness, radiant hits harder and leaves healing motes.
// A faction weakness adds 50% and a resistance removes 50% (the Risen: weak to fire and radiant, resist blight).
import test from 'node:test';
import assert from 'node:assert/strict';
import { ELEMENT, ENEMY, FX, PICKUP } from '../src/shared/contracts.js';
import { TUNING } from '../src/data/tuning.js';
import { ENEMIES, FACTIONS, factionMultiplier } from '../src/data/enemies.js';
import { createRig, flatMission } from '../src/sim/testkit.js';
import { testHeroStats } from '../src/sim/session.js';

const GROUND = 600;
const E = TUNING.elements;
const weapon = (element, power = 1, over = {}) => ({
  ...testHeroStats('fletcher').primary, damage: 10, interval: 0.2, spread: 0, knockback: 0, element, elementPower: power, ...over,
});
const stats = (element, power = 1, over = {}) => ({ ...testHeroStats('fletcher'), critChance: 0, heavy: null, primary: weapon(element, power, over.primary), ...over.stats });
const close = (actual, expected, slack = 1e-6) => Math.abs(actual - expected) <= slack;
/** A sturdy target that just stands there. */
const post = (rig, dx, type = ENEMY.SHOOTER, hp = 1000) => rig.spawn(type, rig.h.x + dx, GROUND, { inert: true, hp });
const lost = (rig, id) => rig.enemy(id).maxHp - rig.enemy(id).hp;
/** Fire `n` single shots, then let them land. */
function shoot(rig, n = 1, dx = 300) {
  for (let i = 0; i < n; i++) {
    rig.step(rig.aim({ fire: true }, dx, 0), 1);
    rig.run(0.25, () => rig.aim({}, dx, 0));
  }
  rig.run(0.3, () => rig.aim({}, dx, 0));
}

test('factions: the Risen are weak to fire and radiant and resist blight', () => {
  assert.deepEqual([...FACTIONS.risen.weak].sort(), [ELEMENT.FIRE, ELEMENT.RADIANT].sort());
  assert.deepEqual([...FACTIONS.risen.resist], [ELEMENT.BLIGHT]);
  assert.equal(factionMultiplier('risen', ELEMENT.FIRE, E), 1.5);
  assert.equal(factionMultiplier('risen', ELEMENT.BLIGHT, E), 0.5);
  assert.equal(factionMultiplier('risen', ELEMENT.STORM, E), 1);
  assert.equal(factionMultiplier('risen', null, E), 1);
  assert.equal(factionMultiplier('nobody', ELEMENT.FIRE, E), 1);
});

test('elements: weakness adds 50% and resistance removes 50%, with or without a status', () => {
  const hit = (element, mission) => {
    const rig = createRig({ mission, stats: stats(element, 0) }); // power 0: the element still counts, its status does not
    const id = post(rig, 300);
    rig.run(0.1);
    shoot(rig);
    return lost(rig, id);
  };
  assert.equal(hit(null), 10);
  assert.equal(hit(ELEMENT.FIRE), 15);
  assert.equal(hit(ELEMENT.RADIANT), 15);
  assert.equal(hit(ELEMENT.BLIGHT), 5);
  assert.equal(hit(ELEMENT.FROST), 10);
  assert.equal(hit(ELEMENT.STORM), 10);
  assert.equal(hit(ELEMENT.FIRE, flatMission({ faction: 'nobody' })), 10, 'a faction with no profile takes plain damage');
});

test('fire: burns over time', () => {
  const rig = createRig({ stats: stats(ELEMENT.FIRE) });
  const id = post(rig, 300);
  rig.run(0.1);
  shoot(rig); // about 0.55 s pass in here
  assert.ok(rig.view.enemies[0].burn > 0.5, 'the view shows it burning');
  rig.run(E.burnTime + 0.2);
  const expected = 15 + 15 * E.burnShare * E.burnTime;
  assert.ok(close(lost(rig, id), expected, 0.2), `15 on the hit, then ${E.burnShare * 100}% of it a second for ${E.burnTime} s: ${lost(rig, id)} vs ${expected}`);
  assert.equal(rig.view.enemies[0].burn, 0, 'burned out');
  const settled = lost(rig, id);
  rig.run(1);
  assert.equal(lost(rig, id), settled);
});

test('fire: a burning enemy that dies ignites its neighbours, more weakly, and a burned rusher leaves no pile', () => {
  const rig = createRig({ stats: stats(ELEMENT.FIRE) });
  const first = rig.spawn(ENEMY.RUSHER, rig.h.x + 300, GROUND, { inert: true, pile: true });
  const beside = post(rig, 300 + E.igniteRadius - 20);
  const far = post(rig, 300 + E.igniteRadius + 60);
  rig.run(0.1);
  rig.enemy(first).hp = 15;
  shoot(rig);
  assert.equal(rig.enemy(first), null, '15 fire damage finishes the rusher');
  assert.ok(rig.view.enemies.find((e) => e.id === beside).burn > 0, 'its neighbour caught fire');
  assert.equal(rig.view.enemies.find((e) => e.id === far).burn, 0, 'out of reach: no fire');
  rig.run(E.burnTime + 0.5);
  const spread = 15 * E.burnShare * E.igniteShare * E.burnTime;
  assert.ok(close(lost(rig, beside), spread, 0.2), `the spread fire is weaker than the first: ${lost(rig, beside)} vs ${spread}`);
  assert.equal(lost(rig, far), 0);

  // of 150 rushers killed by fire, none leaves a pile
  const pyre = createRig({ stats: stats(ELEMENT.FIRE) });
  pyre.place(3000);
  for (let i = 0; i < 150; i++) {
    const id = pyre.spawn(ENEMY.RUSHER, 500 + i * 6, GROUND, { inert: true, pile: true });
    pyre.horde.debug.reportFrom('h1', { enemyId: id, damage: ENEMIES[ENEMY.RUSHER].health, element: ELEMENT.FIRE, elementPower: 1, cause: 'hit' });
  }
  pyre.run(0.5);
  assert.equal(pyre.H.enemies.length, 0, 'burned, every one, and no piles');
  assert.equal(pyre.view.hud.kills, 150);
});

test('frost: slows, then freezes; a frozen enemy cannot act, takes a shatter bonus, and thaws', () => {
  const rig = createRig({ stats: { ...stats(ELEMENT.FROST), maxHealth: 1e6 } });
  const id = rig.spawn(ENEMY.BRUTE, rig.h.x + 700, GROUND, { hp: 5000 });
  rig.run(0.5);
  const brute = rig.enemy(id);
  const walking = Math.abs(brute.vx);
  assert.ok(close(walking, brute.speed, 0.5));
  rig.step(rig.aim({ fire: true }, 600, 0), 1);
  rig.run(0.6, () => rig.aim({}, 600, 0));
  assert.ok(close(brute.hp, 5000 - 8), 'frost is neither a weakness nor a resistance; the brute keeps its toughness');
  assert.ok(Math.abs(brute.vx) < brute.speed * 0.93 && Math.abs(brute.vx) > brute.speed * 0.8, `one hit slows it a little: ${Math.abs(brute.vx)} of ${brute.speed}`);
  assert.ok(rig.view.enemies[0].frost > 0.1 && rig.view.enemies[0].frost < E.chillPerHit);
  let landed = 0;
  for (let i = 0; i < 400 && brute.state !== 'frozen'; i++) {
    rig.step(rig.aim({ fire: i % 14 === 0 }, 600, 0), 1); // an arrow every 0.23 s
    landed = rig.fx(FX.HIT).length;
  }
  rig.run(0.8, () => rig.aim({}, 600, 0)); // let the arrows still in the air land
  assert.equal(brute.state, 'frozen');
  assert.ok(landed >= 3 && landed <= 5, `a few quick hits freeze it: ${landed}`);
  assert.equal(rig.view.enemies[0].state, 'frozen');
  assert.equal(rig.view.enemies[0].frost, 1);
  const x = brute.x;
  const hp = brute.hp;
  rig.run(0.3);
  assert.equal(brute.x, x, 'frozen solid');
  rig.step(rig.aim({ fire: true }, 600, 0), 1);
  rig.run(0.6, () => rig.aim({}, 600, 0));
  assert.ok(close(hp - brute.hp, 8 * E.shatterBonus), `a hit on a frozen enemy does ${E.shatterBonus} times the damage: ${hp - brute.hp}`);
  assert.equal(brute.state, 'frozen', 'hitting it does not thaw it');
  rig.run(E.freezeTime);
  assert.notEqual(brute.state, 'frozen', 'it thaws');
  rig.run(1);
  assert.ok(Math.abs(brute.vx) > brute.speed * 0.9 || brute.state !== 'move', 'and is back to its own pace');
});

test('frost: a rusher shattered while frozen leaves no pile', () => {
  const rig = createRig({ stats: stats(ELEMENT.FROST, 3, { primary: { damage: 1 } }) }); // one weak hit freezes
  rig.place(3000);
  for (let i = 0; i < 150; i++) rig.spawn(ENEMY.RUSHER, 500 + i * 6, GROUND, { inert: true, pile: true });
  rig.run(0.1);
  for (const e of rig.H.enemies) rig.horde.freeze(e.id);
  rig.run(0.1);
  assert.ok(rig.H.enemies.every((e) => e.state === 'frozen'));
  for (const e of [...rig.H.enemies]) rig.horde.hurt(e.id, 1e9, { by: 'h1', cause: 'hit' });
  rig.run(0.2);
  assert.equal(rig.H.enemies.length, 0, 'none of the 150 left a pile');
});

test('storm: arcs to up to three nearby enemies for a fifth of the damage', () => {
  const rig = createRig({ stats: stats(ELEMENT.STORM) });
  const target = post(rig, 300);
  const near = [340, 380, 420, 450].map((dx) => post(rig, dx)); // all within the arc radius of the target
  const far = post(rig, 300 + E.arcRadius + 80);
  rig.run(0.1);
  shoot(rig);
  assert.equal(lost(rig, target), 10);
  const arced = near.filter((id) => lost(rig, id) > 0);
  assert.equal(arced.length, E.arcTargets, 'three of the four neighbours were struck');
  for (const id of arced) assert.equal(lost(rig, id), 10 * E.arcShare);
  assert.deepEqual(arced, near.slice(0, 3), 'the nearest three');
  assert.equal(lost(rig, far), 0);

  const again = createRig({ stats: stats(ELEMENT.STORM) });
  const a = post(again, 300);
  const b = post(again, 340);
  again.run(0.1);
  again.step(again.aim({ fire: true }), 1);
  let shocked = 0;
  again.run(1.2, () => {
    if (again.view.enemies.filter((e) => e.shock > 0).length === 2) shocked++;
    return again.aim();
  });
  assert.ok(shocked > 5 && shocked < 40, `both show the shock for a moment: ${shocked} ticks`);
  assert.equal(again.view.enemies.filter((e) => e.shock > 0).length, 0);
  assert.equal(lost(again, a) + lost(again, b), 10 * (1 + E.arcShare), 'arcs do not arc again');
});

test('blight: a stacking damage over time', () => {
  const rig = createRig({ stats: stats(ELEMENT.BLIGHT) });
  const id = post(rig, 300);
  rig.run(0.1);
  shoot(rig);
  const perStack = 5 * E.blightShare; // the Risen resist blight: the hit does 5
  assert.ok(lost(rig, id) >= 5 && lost(rig, id) < 5 + perStack, 'half damage on the hit');
  assert.ok(close(rig.view.enemies[0].blight, 1 / E.blightMaxStacks));
  rig.run(E.blightTime + 0.2);
  assert.ok(close(lost(rig, id), 5 + perStack * E.blightTime, 0.1), `one stack: ${lost(rig, id)}`);
  assert.equal(rig.view.enemies[0].blight, 0);

  const before = lost(rig, id);
  shoot(rig, 7); // more hits than there are stacks
  assert.equal(rig.view.enemies[0].blight, 1, 'stacks stop at the maximum');
  const direct = 7 * 5;
  const afterHits = lost(rig, id) - before - direct;
  rig.run(1);
  const perSecond = lost(rig, id) - before - direct - afterHits;
  assert.ok(close(perSecond, perStack * E.blightMaxStacks, 0.05), `five stacks tick five times as fast: ${perSecond} a second`);
});

test('blight: strips the brute of its toughness', () => {
  const plain = createRig({ stats: stats(null) });
  const a = post(plain, 300, ENEMY.BRUTE);
  plain.run(0.1);
  shoot(plain);
  assert.equal(lost(plain, a), 8, 'a healthy brute shrugs off a fifth of every hit');

  const rig = createRig({ stats: stats(ELEMENT.BLIGHT) });
  const id = post(rig, 300, ENEMY.BRUTE);
  rig.run(0.1);
  shoot(rig);
  assert.ok(lost(rig, id) >= 5, 'the blighting hit itself already lands in full (halved only by the resistance)');
  const before = lost(rig, id);
  rig.horde.debug.reportFrom('h1', { enemyId: id, damage: 10, cause: 'hit' });
  rig.step();
  const took = lost(rig, id) - before;
  assert.ok(took >= 10 && took < 10.1, `a plain hit on a blighted brute does full damage: ${took}`);
  rig.run(E.blightTime + 0.5);
  const later = lost(rig, id);
  rig.horde.debug.reportFrom('h1', { enemyId: id, damage: 10, cause: 'hit' });
  rig.step();
  assert.equal(lost(rig, id) - later, 8, 'once the blight wears off the toughness is back');
});

test('radiant: bonus damage, and its kills can leave a small healing mote', () => {
  const rig = createRig({ stats: stats(ELEMENT.RADIANT) });
  const id = post(rig, 300);
  rig.run(0.1);
  shoot(rig);
  assert.ok(close(lost(rig, id), 10 * E.radiantBonus * 1.5), `bonus and weakness multiply: ${lost(rig, id)}`);

  const sure = createRig({ stats: stats(ELEMENT.RADIANT, 1 / E.moteChance) }); // enough power to make the mote certain
  const rushers = [200, 215, 230, 245, 260].map((dx) => sure.spawn(ENEMY.RUSHER, sure.h.x + dx, GROUND, { inert: true, hp: 60 }));
  sure.run(0.1);
  shoot(sure, 10, 200);
  assert.ok(rushers.every((r) => sure.enemy(r) === null));
  assert.equal(sure.view.pickups.filter((p) => p.kind === PICKUP.MOTE).length, 5, 'a mote for every radiant kill at this power');
  sure.h.hp = 50;
  sure.run(2.5, () => sure.aim({ moveX: 1 }));
  assert.ok(close(sure.h.hp, 50 + 5 * sure.h.maxHp * TUNING.mote.healPct), `each mote heals a little: ${sure.h.hp}`);
  assert.equal(sure.fx(FX.PICKUP).filter((e) => e.kind === PICKUP.MOTE).length, 5);

  const plain = createRig({ stats: stats(null) });
  for (const dx of [200, 215, 230]) plain.spawn(ENEMY.RUSHER, plain.h.x + dx, GROUND, { inert: true });
  plain.run(0.1);
  shoot(plain, 12, 200);
  assert.equal(plain.view.pickups.filter((p) => p.kind === PICKUP.MOTE).length, 0, 'no motes without radiant');

  let motes = 0;
  const some = createRig({ stats: stats(ELEMENT.RADIANT, 1) });
  some.place(3000);
  for (let i = 0; i < 400; i++) some.horde.debug.reportFrom('h1', { enemyId: some.spawn(ENEMY.RUSHER, 2000 + (i % 40) * 5, GROUND, { inert: true }), damage: 100, element: ELEMENT.RADIANT, elementPower: 1, cause: 'hit' });
  some.run(0.5);
  motes = some.view.pickups.filter((p) => p.kind === PICKUP.MOTE).length;
  assert.ok(motes > 400 * E.moteChance * 0.6 && motes < 400 * E.moteChance * 1.4, `about ${E.moteChance * 100}% of radiant kills at power 1: ${motes} of 400`);
});
