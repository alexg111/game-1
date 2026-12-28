// The Clockwork Host: the longer one of them is about, the faster it goes, and a Tinker puts it right. The dead and the Warren-folk
// go at the pace they always did.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ELEMENT, ELITE_MOD, ENEMY } from '../src/shared/contracts.js';
import { ENEMIES, FACTIONS, factionMultiplier } from '../src/data/enemies.js';
import { TUNING } from '../src/data/tuning.js';
import { createRig, flatMission } from '../src/sim/testkit.js';
import { testHeroStats } from '../src/sim/session.js';

const GROUND = 600;
const { winds, repairs } = FACTIONS.clockwork;
const WOUND = winds.after + winds.over; // seconds until one of them is wound as far as it goes
const tank = (over) => ({ ...testHeroStats('fletcher'), maxHealth: 1e9, ...over });
const works = (over) => flatMission({ faction: 'clockwork', ...over });
const seen = (rig, id) => rig.view.enemies.find((e) => e.id === id);
/** How fast one of them runs after a hero it never catches, `at` seconds after it turned up. */
function pace(type, at, { faction = 'clockwork', ...opts } = {}) {
  const rig = createRig({ mission: works({ faction, width: 90000, end: { x: 89000 } }), stats: tank() });
  const id = rig.spawn(type, 3000, GROUND, opts);
  const e = rig.enemy(id);
  e.offset = 0;
  if (opts.champion) e.champion = true;
  rig.run(at, () => { rig.place(e.x + 1500); return null; });
  return Math.abs(e.vx) / e.speed;
}

test('clockwork: weak to storm and frost, resists fire, and has a name for every kind of trouble', () => {
  const { weak, resist } = TUNING.elements;
  for (const [element, mult] of [[ELEMENT.STORM, weak], [ELEMENT.FROST, weak], [ELEMENT.FIRE, resist], [ELEMENT.BLIGHT, 1], [ELEMENT.RADIANT, 1]]) assert.equal(factionMultiplier('clockwork', element, TUNING.elements), mult, element);
  const { risen, warren, clockwork } = FACTIONS;
  for (const type of Object.keys(warren.skins)) {
    if ([ENEMY.PITBOSS, ENEMY.MOLE, ENEMY.COAT].includes(type)) continue;
    assert.ok(clockwork.skins[type].length > 3 && ![risen.skins[type], warren.skins[type]].includes(clockwork.skins[type]), type);
  }
  assert.equal(new Set([risen, warren, clockwork].map((f) => f.spawners)).size, 3);
  assert.equal(new Set([risen, warren, clockwork].map((f) => f.shot)).size, 3);
});

test('clockwork: it starts slower than anybody else, and gets quicker for as long as it is about, up to a point', () => {
  const near = (a, b, what) => assert.ok(Math.abs(a - b) < 0.02, `${what}: ${a.toFixed(3)}, not ${b}`);
  near(pace(ENEMY.RUSHER, winds.after * 0.8), winds.from, 'fresh off the forge');
  near(pace(ENEMY.RUSHER, winds.after + winds.over / 2), (winds.from + winds.to) / 2, 'half way');
  near(pace(ENEMY.RUSHER, WOUND + 1), winds.to, 'wound');
  near(pace(ENEMY.RUSHER, WOUND + 20), winds.to, 'and no further');
  for (const type of [ENEMY.SHOOTER, ENEMY.BURSTER, ENEMY.BRUTE, ENEMY.SUPPORT]) assert.ok(pace(type, WOUND + 1) > pace(type, 2) * 1.4, type);
  for (const faction of ['risen', 'warren']) for (const at of [2, WOUND + 1]) assert.equal(pace(ENEMY.RUSHER, at, { faction }), 1, `${faction} after ${at} s`);
  assert.ok(winds.from < 1 && winds.to > 1);
  assert.ok(ENEMIES[ENEMY.RUSHER].speedMax * winds.to < 330, 'nobody outruns a hero who has had enough');
});

test('clockwork: a champion goes at its own pace, and a hasted elite was wound before it left the bench', () => {
  assert.equal(pace(ENEMY.RUSHER, WOUND + 1, { champion: true }), 1);
  for (const at of [1, WOUND + 1]) assert.equal(pace(ENEMY.RUSHER, at, { elite: ELITE_MOD.HASTED }), TUNING.elite.hasteMult);
});

test('clockwork: how far it is wound can be seen, and a forge\'s guard does not wind itself up while it waits', () => {
  const rig = createRig({ mission: works(), stats: tank() });
  const id = rig.spawn(ENEMY.RUSHER, 5000);
  const at = [];
  for (const s of [winds.after - 0.5, winds.over / 2 + 0.5, winds.over]) { rig.run(s, () => { rig.place(700); return null; }); at.push(seen(rig, id).wound); }
  assert.equal(at[0], 0);
  assert.ok(Math.abs(at[1] - 0.5) < 0.05, `${at[1]}`);
  assert.equal(at[2], 1);
  const waiting = rig.spawn(ENEMY.RUSHER, 5200);
  rig.enemy(waiting).guard = { dead: false, hp: 1, maxHp: 1, x: 5200 };
  rig.run(WOUND, () => { rig.place(700); return null; });
  assert.equal(seen(rig, waiting).wound, 0);
  const dead = createRig({ mission: works({ faction: 'risen' }), stats: tank() });
  const bones = dead.spawn(ENEMY.RUSHER, 5000);
  dead.run(WOUND, () => { dead.place(700); return null; });
  assert.equal(seen(dead, bones).wound, 0);
});

test('clockwork: it swings and shoots more often once it is wound, and gives as much warning as ever', () => {
  const tally = (type, dx) => {
    const rig = createRig({ mission: works(), stats: tank() });
    const id = rig.spawn(type, 1000 + dx);
    const e = rig.enemy(id);
    const tells = [];
    const goes = [];
    let from = null;
    let was = '';
    rig.run(WOUND + 14, () => {
      rig.place(1000);
      if (e.state === 'windup' && was !== 'windup') from = rig.H.t;
      if (e.state === 'attack' && was === 'windup') { tells.push(rig.H.t - from); goes.push(rig.H.t); }
      was = e.state;
      return null;
    });
    return { tells, early: goes.filter((t) => t < 8).length / 8, late: goes.filter((t) => t > WOUND).length / 14 };
  };
  for (const [type, dx, tell] of [[ENEMY.RUSHER, 30, ENEMIES[ENEMY.RUSHER].windup], [ENEMY.SHOOTER, 380, ENEMIES[ENEMY.SHOOTER].tell]]) {
    const { tells, early, late } = tally(type, dx);
    assert.ok(late > early * 1.15, `${type}: ${early.toFixed(2)} a second, then ${late.toFixed(2)}`);
    assert.ok(tells.every((t) => t > tell - 0.03), `${type}: ${Math.min(...tells)}`);
  }
});

test('clockwork: a Tinker mends twice what a clerk does', () => {
  const mended = (faction) => {
    const rig = createRig({ mission: works({ faction }), stats: tank() });
    rig.place(700);
    const id = rig.spawn(ENEMY.BRUTE, 1200, GROUND, { inert: true });
    rig.enemy(id).hp = 1;
    rig.enemy(rig.spawn(ENEMY.SUPPORT, 1100)).cd = 0;
    rig.run(1.4, () => { rig.place(700); return null; });
    return rig.enemy(id).hp - 1;
  };
  assert.equal(mended('risen'), ENEMIES[ENEMY.SUPPORT].heal);
  assert.equal(mended('clockwork'), ENEMIES[ENEMY.SUPPORT].heal * repairs);
});

test('clockwork: a Tinker who is the one to bring down keeps away, but not out of his own encounter', () => {
  const zones = [{ x0: 0, x1: 1000, spawners: [], mix: { rusher: 1 }, tollSize: 0 }, { x0: 1000, x1: 3000, spawners: [], mix: { rusher: 1 }, tollSize: 0, lock: { type: 'slay', enemy: 'support', elite: null, healthMult: 30, name: 'the Master Tinker' } }];
  const rig = createRig({ mission: works({ zones, end: { x: 5800 } }), stats: tank() });
  rig.place(2100);
  rig.run(1);
  const him = rig.H.enemies.find((e) => e.champion);
  assert.equal(him.type, ENEMY.SUPPORT);
  for (const [side, edge] of [[1, 1000], [-1, 3000]]) {
    let far = him.x;
    rig.run(26, () => { rig.place(him.x + side * 120); far = side > 0 ? Math.min(far, him.x) : Math.max(far, him.x); return null; });
    assert.ok(Math.abs(far - edge) < 120 && (far - edge) * side > 0, `chased as far as ${Math.round(far)}, and no further than ${edge}`);
  }
  assert.equal(rig.h.hp, rig.h.maxHp, 'and he never lays a finger on anybody');
});

test('clockwork: no piles of bones, nobody up the walls, and a bolt thrower throws bolts', () => {
  const rig = createRig({ mission: works({ platforms: [{ x: 1500, y: GROUND - 200, w: 120, h: 200, oneWay: false }] }), stats: tank() });
  for (let i = 0; i < 80; i++) rig.H.spawn(ENEMY.RUSHER, 3000, GROUND, { inert: true });
  for (const e of [...rig.H.enemies]) rig.horde.hurt(e.id, 1e9, { by: 'h1', cause: 'hit' });
  assert.equal(rig.H.enemies.length, 0);
  const id = rig.spawn(ENEMY.RUSHER, 2100);
  rig.run(10, () => { rig.place(700); assert.notEqual(rig.enemy(id).state, 'climb'); return null; });
  assert.ok(rig.enemy(id).x > 1620, 'it stands at the foot of it, and keeps its appointment as best it can');
  rig.spawn(ENEMY.SHOOTER, 1050);
  rig.run(4, () => { rig.place(700); return null; });
  assert.deepEqual([...new Set(rig.fx('shot').filter((e) => !e.hero).map((e) => e.kind))], [FACTIONS.clockwork.shot]);
});
