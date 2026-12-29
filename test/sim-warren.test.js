// The Warren-folk: up walls, along the roof, and no bones about it. What the Risen do is untouched by any of this.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ELEMENT, ENEMY } from '../src/shared/contracts.js';
import { ENEMIES, FACTIONS, factionMultiplier, kindsOf } from '../src/data/enemies.js';
import { TUNING } from '../src/data/tuning.js';
import { roofOver } from '../src/shared/view.js';
import { arenaMission, createRig, flatMission } from '../src/sim/testkit.js';
import { testHeroStats } from '../src/sim/session.js';

const GROUND = 600;
const ROOF = 470;
const def = kindsOf('warren')[ENEMY.RUSHER];
const tank = (over) => ({ ...testHeroStats('fletcher'), maxHealth: 1e9, ...over });
const wall = (x, h, w = 120) => ({ x, y: GROUND - h, w, h, oneWay: false });
const warren = (over) => flatMission({ faction: 'warren', roof: ROOF, ...over });

test('warren: weak to frost and blight, resists radiant, and has a name for every kind of trouble', () => {
  const { weak, resist } = TUNING.elements;
  for (const [element, mult] of [[ELEMENT.FROST, weak], [ELEMENT.BLIGHT, weak], [ELEMENT.RADIANT, resist], [ELEMENT.FIRE, 1], [ELEMENT.STORM, 1]]) assert.equal(factionMultiplier('warren', element, TUNING.elements), mult, element);
  const { risen, warren: folk } = FACTIONS;
  for (const type of Object.keys(risen.skins)) {
    if ([ENEMY.PILE, ENEMY.SEXTON, ENEMY.HOUND, ENEMY.GHOST].includes(type)) continue;
    assert.ok(folk.skins[type].length > 3 && folk.skins[type] !== risen.skins[type], type);
  }
  assert.notEqual(folk.spawners, risen.spawners);
  assert.notEqual(folk.shot, risen.shot);
});

test('warren: they leave no piles of bones, and the Risen still do', () => {
  for (const [faction, some] of [['warren', false], ['risen', true]]) {
    const rig = createRig({ mission: flatMission({ faction }), stats: tank() });
    for (let i = 0; i < 80; i++) rig.H.spawn(ENEMY.RUSHER, 3000, GROUND, { inert: true });
    for (const e of [...rig.H.enemies]) rig.horde.hurt(e.id, 1e9, { by: 'h1', cause: 'hit' });
    assert.equal(rig.H.enemies.some((e) => e.type === ENEMY.PILE), some, faction);
  }
});

test('warren: a wall no jump would clear is climbed, by everybody, and it shows; the Risen stand at the foot of it', () => {
  const height = 230;
  for (const [faction, over] of [['warren', true], ['risen', false]]) {
    for (const type of [ENEMY.RUSHER, ENEMY.BURSTER, ENEMY.SHOOTER, ENEMY.BRUTE]) {
      const rig = createRig({ mission: flatMission({ faction, platforms: [wall(1500, height)] }), stats: tank() });
      rig.place(700);
      const id = rig.spawn(type, 2100);
      const states = new Set();
      rig.run(14, () => { rig.place(700); const e = rig.enemy(id); if (e) states.add(e.state); return null; });
      const e = rig.enemy(id);
      const past = !e || e.x < 1500; // (a burster that got there has gone off)
      assert.equal(past, over, `${faction} ${type}: ${e && Math.round(e.x)}`);
      assert.equal(states.has('climb'), over, `${faction} ${type}: ${[...states]}`);
    }
  }
});

test('warren: nobody climbs the edge of the world', () => {
  const rig = createRig({ mission: warren({ width: 1200, zones: [{ x0: 0, x1: 1150, spawners: [], mix: { rusher: 1 }, tollSize: 0 }], end: { x: 1180 } }), stats: tank() });
  const id = rig.spawn(ENEMY.SHOOTER, 40); // backs away from the hero, and has nowhere to go
  let top = GROUND;
  rig.run(4, () => { rig.place(200); top = Math.min(top, rig.enemy(id).y); return null; });
  assert.ok(top > GROUND - 150, `it hops at it, like anybody, and no more: it got ${Math.round(GROUND - top)} px up`);
});

test('warren: along the roof, a moment hanging by the hands over whoever it is after, and down', () => {
  const rig = createRig({ mission: warren(), stats: tank() });
  rig.place(1500);
  const top = GROUND - ROOF;
  const id = rig.spawn(ENEMY.RUSHER, 2200, top + def.h, { state: 'cling' });
  const seen = [];
  let hung = 0;
  let below = null;
  rig.run(6, () => {
    const e = rig.enemy(id);
    rig.place(1500);
    if (seen.at(-1) !== e.state) seen.push(e.state);
    if (e.state === 'cling' || e.state === 'hang') assert.ok(Math.abs(e.y - e.h - top) < 1, 'its head is against the rock');
    if (e.state === 'hang') { hung += 1; below = e.x; }
    return null;
  });
  assert.deepEqual(seen.slice(0, 3), ['cling', 'hang', 'move'], seen.join(' '));
  assert.ok(hung / 60 >= 0.4, `it can be seen coming: ${(hung / 60).toFixed(2)} s`);
  assert.ok(Math.abs(below - 1500) < 60, `it lets go over the hero: ${Math.round(below)}`);
  assert.ok(seen.includes('attack'), 'and from then on it is like any other');
  assert.equal(rig.view.enemies[0].y, GROUND);
});

test('warren: whoever steps aside is not under it when it lands, and a shot knocks it off', () => {
  const rig = createRig({ mission: warren(), stats: tank() });
  rig.place(1500);
  const id = rig.spawn(ENEMY.RUSHER, 1700, GROUND - ROOF + def.h, { state: 'cling' });
  rig.run(3, () => { const e = rig.enemy(id); rig.place(e.state === 'cling' ? 1500 : 1900); return null; });
  assert.equal(rig.ctx.totals.hurtBy.rusher || 0, 0);
  const other = rig.spawn(ENEMY.RUSHER, 2600, GROUND - ROOF + def.h, { state: 'cling', hp: 100 });
  rig.H.reportFrom('h1', { enemyId: other, damage: 1, knockX: 200 });
  rig.run(1, () => { rig.place(1500); return null; });
  assert.ok(rig.enemy(other).y > GROUND - ROOF + def.h + 100, 'off it comes');
  const cold = rig.spawn(ENEMY.RUSHER, 2700, GROUND - ROOF + def.h, { state: 'cling', hp: 100 });
  rig.horde.freeze(cold);
  rig.run(1, () => { rig.place(1500); return null; });
  assert.equal(rig.enemy(cold).y, GROUND, 'frozen fingers do not hold');
});

test('warren: some of those who come in from the sides come along the roof, where there is one, and nobody else ever does', () => {
  const share = (over) => {
    const rig = createRig({ mission: arenaMission({ spawners: [{ x: 400, y: GROUND }], gateX: 5600, width: 6000, ...over }), stats: tank(), quiet: false });
    let came = 0;
    let above = 0;
    const known = new Set();
    rig.run(100, () => {
      rig.place(2800);
      for (const e of rig.H.enemies) {
        if (known.has(e.id)) continue;
        if (e.from !== 'toll' && e.from !== 'trickle') { rig.horde.hurt(e.id, 1e9); continue; } // whoever else there is takes no room
        known.add(e.id);
        came++;
        if (e.bornState === 'cling') above++;
        rig.horde.hurt(e.id, 1e9);
      }
      return null;
    });
    assert.ok(came > 20, `${came} came`);
    return above / came;
  };
  const some = share({ faction: 'warren', roof: ROOF });
  assert.ok(some > 0.2 && some < 0.6, `${(some * 100).toFixed(0)}% along the roof`);
  assert.equal(share({ faction: 'warren' }), 0, 'there is no roof to come along');
  assert.equal(share({ faction: 'risen', roof: ROOF }), 0, 'and the dead keep their feet on the ground');
});

test('warren: the roof is in the hero\'s view, stops a hero\'s head and nothing else, and the bats keep under it', () => {
  const rig = createRig({ mission: warren(), stats: tank({ airJumps: 3 }) });
  assert.equal(roofOver(rig.mission, GROUND), GROUND - ROOF);
  let top = GROUND;
  rig.run(3, (tick) => { top = Math.min(top, rig.h.y); return rig.aim({ jump: tick % 20 < 14 }); });
  assert.ok(Math.abs(top - rig.h.h - (GROUND - ROOF)) < 2, `his head stops at the rock: ${Math.round(top - rig.h.h)}`);
  const id = rig.spawn(ENEMY.FLYER, 700, 300);
  let high = GROUND;
  rig.run(12, () => { rig.place(700, 260); high = Math.min(high, rig.enemy(id).y); return null; });
  assert.ok(high - ENEMIES[ENEMY.FLYER].h >= GROUND - ROOF - 1, `${Math.round(high)}`);
});

test('warren: a slinger throws what its faction throws', () => {
  const rig = createRig({ mission: warren(), stats: tank() });
  rig.place(1500);
  rig.spawn(ENEMY.SHOOTER, 1850);
  rig.run(4, () => { rig.place(1500); return null; });
  const kinds = new Set(rig.fx('shot').filter((e) => !e.hero).map((e) => e.kind));
  assert.deepEqual([...kinds], [FACTIONS.warren.shot]);
});
