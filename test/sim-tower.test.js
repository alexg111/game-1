// A tower: floors stacked on top of each other, each an encounter of its own, with a hatch over it instead of a gate.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FX, MISSION_STATE } from '../src/shared/contracts.js';
import { SPAWNER } from '../src/data/enemies.js';
import { botInput } from '../src/sim/bot.js';
import { createRig, flatMission } from '../src/sim/testkit.js';
import { testHeroStats } from '../src/sim/session.js';

const W = 1600;
const ledge = (x, y, w) => ({ x, y, w, h: 16, oneWay: true });
const storey = (y) => [ledge(300, y - 120, 240), ledge(600, y - 240, 240), ledge(300, y - 360, 240), ledge(600, y - 480, 240), ledge(0, y - 600, W)];
const zone = (floor, over) => ({ x0: 0, x1: W, floor, hatch: floor - 600, spawners: [], mix: { rusher: 1 }, tollSize: 4, ...over });
const tower = (zones, more = {}) => flatMission({ width: W, platforms: [...storey(600), ...storey(0)], zones, start: { x: 420 }, end: undefined, ...more });
const tank = (over) => ({ ...testHeroStats('fletcher'), maxHealth: 1e9, ...over });
/** One jump, held to its full height, and time to come down again. */
const jump = (rig, watch = () => {}) => { rig.run(0.1); rig.run(0.6, () => { watch(); return rig.aim({ jump: true }); }); rig.run(0.6); };

test('tower: a closed hatch stops a hero from below, and an open one is a floor to climb onto', () => {
  const mission = tower([zone(600, { spawners: [{ x: 1200, y: 600 }] }), zone(0, { lock: { type: 'holdout', seconds: 20 } })]);
  const rig = createRig({ mission, stats: tank() });
  rig.run(0.2);
  let top = 600;
  rig.place(700, 120); // the highest ledge, one jump below the next floor
  jump(rig, () => { top = Math.min(top, rig.h.y); });
  assert.ok(top >= 0 + 24 + 56 - 1, `the hatch is shut, so the head stops under it: feet at ${top.toFixed(0)}`);
  assert.equal(rig.view.gates[0].open, false);
  rig.horde.hurt(rig.H.spawners[0].id, 1e9);
  rig.run(0.2);
  assert.equal(rig.view.gates[0].open, true);
  rig.place(700, 120);
  jump(rig);
  assert.equal(rig.h.y, 0, 'up and through, standing on the floor above');
});

test('tower: the horde arrives on the floor of its encounter, and whoever is left on the floors below is forgotten', () => {
  const mission = tower([zone(600, { spawners: [{ x: 1200, y: 600 }] }), zone(0, { spawners: [{ x: 1100, y: 0 }], lock: { type: 'holdout', seconds: 60 } })]);
  const rig = createRig({ mission, stats: tank(), quiet: false });
  rig.run(6);
  assert.ok(rig.H.enemies.length > 3 && rig.H.enemies.every((e) => e.y > 0));
  rig.horde.hurt(rig.H.spawners[0].id, 1e9);
  const deaths = rig.H.counters.deaths;
  const below = new Set(rig.H.enemies.map((e) => e.id));
  rig.run(1.5, () => { rig.place(700, 0); return null; });
  assert.ok(rig.H.enemies.every((e) => !below.has(e.id) || e.y < 580), 'nobody is left two storeys down, taking up room in the crowd');
  assert.ok(rig.H.counters.deaths <= deaths + 1, 'and they did not die of it');
  assert.ok(rig.H.enemies.some((e) => e.y === 0), 'the new floor has its own');
  assert.ok(rig.H.spawners[1].alive <= SPAWNER.maxAlive);
});

test('tower: the floor below is forgotten where the storeys are lower, too', () => {
  const up = 600 - 480;
  const mission = tower([zone(600, { hatch: up }), zone(up, { lock: { type: 'holdout', seconds: 60 } })], { platforms: [ledge(0, up, W)] });
  const rig = createRig({ mission, stats: tank() });
  rig.place(700, up);
  const left = rig.spawn('rusher', 1400, 600);
  const near = rig.spawn('rusher', 1400, up);
  rig.run(0.2);
  assert.equal(rig.enemy(left), null);
  assert.ok(rig.enemy(near));
});

test('tower: a holdout starts, and a champion appears, when a hero sets foot on that floor and not before', () => {
  const rig = createRig({ mission: tower([zone(600), zone(0, { lock: { type: 'holdout', seconds: 5 } })]), stats: tank() });
  rig.run(1, () => { rig.place(1200, 600); return null; });
  assert.equal(rig.view.hud.objective.timeLeft, 5);
  rig.place(700, 0);
  rig.run(1);
  assert.ok(rig.view.hud.objective.timeLeft < 4.2);
  const slay = createRig({ mission: tower([zone(600), zone(0, { lock: { type: 'slay', enemy: 'brute', elite: null, healthMult: 2, name: 'the Test' } })]), stats: tank() });
  slay.run(1, () => { slay.place(1200, 600); return null; });
  assert.equal(slay.view.hud.objective.targetHp, null);
  slay.place(700, 0);
  slay.run(0.2);
  const champion = slay.view.enemies.find((e) => e.champion);
  assert.ok(champion && Math.abs(champion.y) < 1, 'it stands on the floor of its own encounter');
});

test('tower: the opening of a hatch says which encounter it ends', () => {
  const rig = createRig({ mission: tower([zone(600), zone(0, { lock: { type: 'holdout', seconds: 1 } }), zone(0, { hatch: undefined, lock: { type: 'slay', enemy: 'brute', elite: null, healthMult: 1, name: 'the Test' } })]), stats: tank() });
  rig.place(700, 0);
  rig.run(2);
  assert.deepEqual(rig.fx(FX.GATE_OPEN).map((e) => e.zone), [1]);
});

test('bell: it hangs out of reach of the fight before it, breaks like a grave, sends nobody out, and ends the mission', () => {
  const mission = tower([
    zone(600, { hatch: undefined, lock: { type: 'holdout', seconds: 2 } }),
    zone(600, { hatch: undefined, lock: { type: 'bell' }, spawners: [{ x: 800, y: 400, bell: true, phase: 1 }], tollSize: 3 }),
  ]);
  const rig = createRig({ mission, stats: tank(), quiet: false });
  rig.run(1.5);
  assert.equal(rig.view.spawners.length, 0, 'there is no hitting it yet');
  rig.run(1);
  assert.equal(rig.view.hud.objective.lock, 'bell');
  const [bell] = rig.view.spawners;
  assert.equal(bell.bell, true);
  rig.run(6);
  assert.equal(rig.H.enemies.filter((e) => e.spawnerId).length, 0);
  rig.horde.hurt(bell.id, 1e9);
  rig.run(0.2);
  assert.equal(rig.view.hud.state, MISSION_STATE.COMPLETE);
  assert.equal(rig.H.enemies.length, 0, 'and with it the horde');
});

test('bot: it can climb a tower, with an air jump or without', () => {
  for (const airJumps of [0, 1]) {
    const mission = tower([zone(600), zone(0, { lock: { type: 'holdout', seconds: 60 } })]);
    const stats = tank({ airJumps });
    const rig = createRig({ mission, stats });
    rig.step(null);
    rig.run(15, () => botInput(rig.view, stats));
    assert.ok(rig.h.y <= 0, `with ${airJumps} air jumps it got to ${Math.round(rig.h.y)}`);
  }
});
