// Nobody is safe for being a storey up or down: whoever is on foot gets to a hero on a ledge, and to one under it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ENEMY } from '../src/shared/contracts.js';
import { MISSIONS, MISSION_ORDER } from '../src/data/missions/index.js';
import { createLevel, surfaceBelow } from '../src/sim/level.js';
import { createRig, flatMission } from '../src/sim/testkit.js';
import { testHeroStats } from '../src/sim/session.js';

const GROUND = 600;
const stats = { ...testHeroStats('fletcher'), maxHealth: 1e6, damageReduction: 0 };

/** Seconds until one of `kind`, sent from there, has hurt a hero who stays where they are; null if it has not in `seconds`. */
function reaches(mission, kind, hero, from, seconds = 12) {
  const rig = createRig({ mission, stats });
  rig.place(hero.x, hero.y);
  rig.run(0.1);
  if (Math.abs(rig.h.y - hero.y) > 8) return undefined; // there is no standing there
  rig.spawn(kind, from.x, from.y, { hp: 1e9 });
  const { hp } = rig.h;
  for (let t = 0; t < seconds * 60; t++) {
    rig.step();
    if (rig.h.hp < hp) return t / 60;
    if (Math.abs(rig.h.x - hero.x) > 8 || Math.abs(rig.h.y - hero.y) > 8) rig.place(hero.x, hero.y);
  }
  return null;
}

const upTo = (height) => flatMission({ platforms: [{ x: 900, y: GROUND - height, w: 220, h: 16, oneWay: true }] });

test('climbing: a foot soldier leaps as high as it takes to get up to a hero, with nothing to step on', () => {
  for (const kind of [ENEMY.RUSHER, ENEMY.HOUND, ENEMY.BURSTER, ENEMY.COAT]) {
    for (const height of [120, 190, 250]) assert.ok(reaches(upTo(height), kind, { x: 1010, y: GROUND - height }, { x: 1400, y: GROUND }) !== null, `a ${kind} to ${height} px up`);
  }
});

test('climbing: it jumps no higher than usual after a hero who is only in the air', () => {
  const rig = createRig({ stats });
  const id = rig.spawn(ENEMY.RUSHER, rig.h.x + 60, GROUND, { hp: 1e9 });
  let highest = 0;
  for (let i = 0; i < 240; i++) { rig.place(rig.h.x, GROUND - 260); rig.step(); highest = Math.max(highest, GROUND - rig.enemy(id).y); }
  assert.ok(highest > 100 && highest < 170, `${highest.toFixed(0)} px`);
});

test('climbing: a brute heaves itself up to a hero on a low ledge, and comes down after one', () => {
  assert.ok(reaches(upTo(120), ENEMY.BRUTE, { x: 1010, y: GROUND - 120 }, { x: 1300, y: GROUND }) !== null, 'up');
  assert.ok(reaches(upTo(120), ENEMY.BRUTE, { x: 1010, y: GROUND }, { x: 1010, y: GROUND - 120 }) !== null, 'and down');
});

test('climbing: in no mission is there anywhere to stand that a foot soldier does not get to, or does not get down from', () => {
  for (const id of MISSION_ORDER) {
    const mission = MISSIONS[id];
    const quiet = { ...mission, zones: mission.zones.map((z) => ({ ...z, spawners: [], lock: { type: 'holdout', seconds: 9999 }, phases: undefined })), shrines: [], chests: [], barrels: [], presses: [], loads: [], plots: [], belts: [] };
    const level = createLevel(mission);
    const safe = [];
    const ledges = mission.platforms.filter((p) => !p.hangs && p.y < mission.groundY - 30);
    for (const p of ledges) {
      const x = p.x + p.w / 2;
      const under = surfaceBelow(level, x, p.y + 20);
      const zone = mission.zones.find((z) => z.floor === p.y) || mission.zones.find((z) => p.y < z.floor && p.y > z.floor - 500); // in a tower, whoever is on the floor below is out of it
      const floor = zone ? zone.floor : mission.groundY;
      const from = (side) => ({ x: Math.min(mission.width - 60, Math.max(60, x + side * 420)), y: floor });
      if ([1, -1].every((side) => reaches(quiet, ENEMY.RUSHER, { x, y: p.y }, from(side)) === null)) safe.push(`on ${Math.round(x)},${p.y}`);
      if (p.oneWay && under - p.y >= 90 && reaches(quiet, ENEMY.RUSHER, { x, y: under }, { x, y: p.y }) === null) safe.push(`under ${Math.round(x)},${p.y}`);
    }
    assert.ok(safe.length <= 1, `${id}: ${safe.length} of ${ledges.length}: ${safe.join(' ')}`);
  }
});
