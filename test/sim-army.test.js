// The Standing Army: one pikeman in five has a door-sized shield, their shooters lob over hills, and the cavalry is quicker downhill.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ELEMENT, ENEMY, FX } from '../src/shared/contracts.js';
import { ENEMIES, FACTIONS, factionMultiplier } from '../src/data/enemies.js';
import { TUNING } from '../src/data/tuning.js';
import { createRig, flatMission, makeInput } from '../src/sim/testkit.js';
import { testHeroStats } from '../src/sim/session.js';

const GROUND = 600;
const { lobs, shields } = FACTIONS.army;
const tank = (over) => ({ ...testHeroStats('fletcher'), maxHealth: 1e6, ...over });
const field = (over) => flatMission({ faction: 'army', ...over });
const HILL = {
  platforms: [{ x: 900, y: GROUND - 130, w: 120, h: 130, oneWay: false, earth: true }],
  ramps: [{ x: 640, w: 260, y0: GROUND, y1: GROUND - 130, oneWay: false }, { x: 1020, w: 260, y0: GROUND - 130, y1: GROUND, oneWay: false }],
};
/** A smaller one, with room for both of them on the screen. */
const BARROW = {
  platforms: [{ x: 660, y: GROUND - 72, w: 60, h: 72, oneWay: false, earth: true }],
  ramps: [{ x: 540, w: 120, y0: GROUND, y1: GROUND - 72, oneWay: false }, { x: 720, w: 120, y0: GROUND - 72, y1: GROUND, oneWay: false }],
};
/** A pikeman with a shield, facing the hero on his left. */
function bearer(rig, x) {
  const id = rig.spawn(ENEMY.RUSHER, x, GROUND, { inert: true });
  rig.enemy(id).shield = true;
  return id;
}

test('army: weak to storm and blight, resists frost, and has a name, a tent and a loaf of its own', () => {
  const { weak, resist } = TUNING.elements;
  for (const [element, mult] of [[ELEMENT.STORM, weak], [ELEMENT.BLIGHT, weak], [ELEMENT.FROST, resist], [ELEMENT.FIRE, 1], [ELEMENT.RADIANT, 1]]) assert.equal(factionMultiplier('army', element, TUNING.elements), mult, element);
  const all = Object.values(FACTIONS);
  assert.equal(new Set(all.map((f) => f.spawners)).size, all.length);
  assert.equal(new Set(all.map((f) => f.shot)).size, all.length);
  for (const type of [ENEMY.RUSHER, ENEMY.SHOOTER, ENEMY.FLYER, ENEMY.BURSTER, ENEMY.BRUTE, ENEMY.SUPPORT, ENEMY.THIEF]) assert.equal(new Set(all.map((f) => f.skins[type])).size, all.length, type);
});

test('army: about one pikeman in five who turns up carries a shield, and nobody else does', () => {
  const count = (faction) => {
    const rig = createRig({ mission: field({ faction }) });
    let up = 0;
    for (let i = 0; i < 600; i++) up += rig.H.spawn(ENEMY.RUSHER, 3000, GROUND, { from: 'toll' }).shield && 1;
    for (let i = 0; i < 100; i++) assert.equal(rig.H.spawn(ENEMY.SHOOTER, 3000, GROUND, { from: 'toll' }).shield, false);
    return up / 600;
  };
  assert.ok(Math.abs(count('army') - shields) < 0.05, `${count('army')}`);
  for (const other of ['risen', 'warren', 'clockwork']) assert.equal(count(other), 0, other);
});

test('army: a shield stops arrows from in front, for whoever is behind it as well', () => {
  const rig = createRig({ mission: field() });
  rig.place(700);
  rig.run(0.1);
  const front = bearer(rig, 1000);
  const behind = rig.spawn(ENEMY.RUSHER, 1040, GROUND, { inert: true });
  rig.run(2, () => rig.aim({ fire: true }, 300, 4));
  assert.ok(rig.enemy(front).shield && rig.enemy(front).hp === rig.enemy(front).maxHp);
  assert.equal(rig.enemy(behind).hp, rig.enemy(behind).maxHp);
  assert.ok(rig.fx(FX.DEFLECT).length > 3, 'and it is seen to');
});

test('army: a shove, a blast or a hit from behind is the end of a shield', () => {
  const ways = {
    shove: (rig, id) => rig.H.reportFrom('h1', { enemyId: id, damage: 1, cause: 'shove', fromX: 900 }),
    blast: (rig, id) => rig.H.reportFrom('h1', { enemyId: id, damage: 1, cause: 'blast', fromX: 900 }),
    behind: (rig, id) => rig.H.reportFrom('h1', { enemyId: id, damage: 1, cause: 'hit', fromX: 1200 }),
  };
  for (const [name, way] of Object.entries(ways)) {
    const rig = createRig({ mission: field() });
    const id = bearer(rig, 1000);
    way(rig, id);
    assert.equal(rig.enemy(id).shield, false, name);
  }
  const rig = createRig({ mission: field({ barrels: [{ x: 960, y: GROUND }] }) });
  const id = bearer(rig, 1000);
  rig.H.reportFrom('h1', { enemyId: rig.H.traps[0].id, damage: 1e6 });
  rig.run(1);
  assert.equal(rig.enemy(id), null, 'and a barrel does not ask');
});

test('army: a shielded elite of any faction still shrugs off a blast from in front', () => {
  const rig = createRig({ mission: field() });
  const id = rig.spawn(ENEMY.RUSHER, 1000, GROUND, { inert: true, elite: 'shielded' });
  rig.H.reportFrom('h1', { enemyId: id, damage: 1, cause: 'blast', fromX: 900 });
  assert.equal(rig.enemy(id).shield, true);
});

/** The orderly throws at a hero who stands still, or leaves when the mark appears. */
function thrown({ leave = false, mission = field(BARROW), at = 500, from = 870 } = {}) {
  const rig = createRig({ mission, stats: tank() });
  rig.place(at);
  rig.run(0.1);
  const e = rig.enemy(rig.spawn(ENEMY.SHOOTER, from, GROUND));
  e.timer = 0;
  let mark = null;
  let highest = GROUND;
  rig.run(4, () => {
    mark ||= rig.view && rig.view.areas.find((a) => a.kind === 'telegraph' && a.by === 'lob');
    for (const s of rig.view ? rig.view.shots : []) highest = Math.min(highest, s.y);
    if (mark) e.timer = 99;
    return makeInput({ moveX: leave && mark ? -1 : 0 });
  });
  return { rig, mark, highest, hurt: rig.ctx.totals.hurtBy.shot };
}

test('army: a loaf goes over a hill that would stop an arrow, and comes down where it was marked', () => {
  const { rig, mark, highest, hurt } = thrown();
  assert.ok(mark, 'there is a mark first');
  assert.ok(Math.abs(mark.x - 500) <= lobs.spread + 1 && mark.ttl > lobs.time * 0.8, `${mark.x}, ${mark.ttl} s to get away`);
  assert.ok(highest < GROUND - 200, `it went up to ${highest}`);
  assert.equal(hurt, 1);
  assert.ok(thrown({ leave: true }).rig.fx(FX.EXPLODE).some((e) => e.kind === 'loaf'), 'and it is felt when nobody is under it');
  assert.equal(thrown({ mission: field({ ...BARROW, faction: 'risen' }) }).hurt, 0, 'an arrow does not');
});

test('army: whoever walks away from the mark is not hit, and a shove sends a loaf back', () => {
  assert.equal(thrown({ leave: true }).hurt, 0);
  const rig = createRig({ mission: field(), stats: tank() });
  rig.place(700);
  rig.run(0.1);
  const e = rig.enemy(rig.spawn(ENEMY.SHOOTER, 1050, GROUND));
  e.timer = 0;
  rig.run(4, () => {
    const s = rig.view && rig.view.shots[0];
    if (s) e.timer = 99;
    return rig.aim({ shove: Boolean(s && s.vy > 0 && Math.abs(s.x - rig.h.x) < 80 && s.y > GROUND - 85) });
  });
  assert.ok(rig.fx(FX.DEFLECT).some((x) => x.kind === 'loaf'));
  assert.equal(rig.ctx.totals.hurtBy.shot, 0);
});

test('army: the cavalry charges faster downhill, and slower up it; nobody else does', () => {
  const speed = (faction, x, dir) => {
    const rig = createRig({ mission: field({ ...HILL, faction }), stats: tank() });
    rig.place(dir > 0 ? 1900 : 300);
    const e = rig.enemy(rig.spawn(ENEMY.BRUTE, x, x > 1020 ? GROUND - 130 + (x - 1020) / 2 : GROUND - 130, { inert: true }));
    rig.run(0.2);
    e.inert = false;
    e.facing = dir;
    e.state = 'charge';
    e.stateT = 0;
    rig.run(0.1);
    return Math.abs(e.vx);
  };
  const { chargeSpeed } = ENEMIES[ENEMY.BRUTE];
  assert.ok(speed('army', 1060, 1) > chargeSpeed * 1.3, `down: ${speed('army', 1060, 1)}`);
  assert.ok(speed('army', 1200, -1) < chargeSpeed * 0.8, `up: ${speed('army', 1200, -1)}`);
  assert.equal(speed('army', 960, 1), chargeSpeed, 'on the level');
  assert.equal(speed('risen', 1060, 1), chargeSpeed);
});
