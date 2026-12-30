// Spawners, gates, zones and the horde director: Build, Toll and Breather beats, the shrinking Build timer
// and the crowd cap.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BEAT, FX, MISSION_STATE, PICKUP, VIEW_W } from '../src/shared/contracts.js';
import { TUNING } from '../src/data/tuning.js';
import { SPAWNER } from '../src/data/enemies.js';
import { createRig, arenaMission, flatMission } from '../src/sim/testkit.js';
import { testHeroStats } from '../src/sim/session.js';
import { buildLength, crowdCap } from '../src/sim/director.js';

const GROUND = 600;
const D = TUNING.director;
const { share } = TUNING.crowd; // of everything a mission asks for
const tank = () => ({ ...testHeroStats('fletcher'), maxHealth: 1e9 });
const bornFrom = (rig, from) => rig.H.enemies.filter((e) => e.from === from);

/** Run and record every beat change as { t, beat }. */
function timeline(rig, seconds) {
  const changes = [{ t: 0, beat: rig.view ? rig.view.hud.beat : BEAT.BUILD }];
  rig.run(seconds, () => {
    if (rig.view && rig.view.hud.beat !== changes[changes.length - 1].beat) changes.push({ t: rig.view.t, beat: rig.view.hud.beat });
    return null;
  });
  return changes;
}

test('director: each Build is 15% shorter than the last, down to a floor', () => {
  assert.equal(buildLength(0), 25);
  assert.ok(Math.abs(buildLength(1) - 21.25) < 1e-9);
  assert.ok(Math.abs(buildLength(2) - 18.0625) < 1e-9);
  assert.equal(buildLength(6), 10);
  assert.equal(buildLength(40), 10);
});

test('director: Build, Toll, Breather, and a shorter Build after it', () => {
  const rig = createRig({ mission: arenaMission({ tollSize: 12 }), stats: tank(), quiet: false });
  rig.run(0.1);
  assert.equal(rig.view.hud.beat, BEAT.BUILD);
  assert.ok(Math.abs(rig.view.hud.tollIn - (D.build - 0.1)) < 0.1, 'the HUD counts down to the Toll');

  const changes = timeline(rig, 105);
  assert.deepEqual(changes.slice(0, 7).map((c) => c.beat), [BEAT.BUILD, BEAT.TOLL, BEAT.BREATHER, BEAT.BUILD, BEAT.TOLL, BEAT.BREATHER, BEAT.BUILD]);
  const len = (i) => changes[i + 1].t - changes[i].t;
  assert.ok(Math.abs(len(0) - 25) < 0.2, `first Build lasts 25 s, got ${len(0)}`);
  assert.ok(Math.abs(len(1) - D.tollMax) < 0.2, `nobody clears the wave, so the Toll runs its full ${D.tollMax} s, got ${len(1)}`);
  assert.ok(Math.abs(len(2) - 10) < 0.2, `the Breather lasts 10 s, got ${len(2)}`);
  assert.ok(Math.abs(len(3) - 21.25) < 0.2, `second Build lasts 21.25 s, got ${len(3)}`);
  assert.ok(Math.abs(len(5) - 10) < 0.2);
  assert.equal(rig.fx(FX.TOLL).length, 2);
  assert.ok(rig.fx(FX.BEAT).length >= 6);
  assert.deepEqual(rig.fx(FX.BEAT).slice(0, 3).map((e) => e.kind), [BEAT.TOLL, BEAT.BREATHER, BEAT.BUILD]);
});

test('director: the Toll ends early once its wave is cleared, and the Breather brings food and no new enemies', () => {
  // two heroes, so that the crowd cap (17 for two) stays out of the way: 14 are alive when the bell rings, and their Toll is half as big again, 3
  const rig = createRig({ mission: arenaMission({ tollSize: 5 }), heroes: [{ id: 'h1', stats: tank() }, { id: 'h2', stats: tank() }], quiet: false });
  rig.run(D.build + 0.2);
  assert.equal(rig.view.hud.beat, BEAT.TOLL);
  assert.equal(rig.view.hud.tollIn, null);
  rig.run(D.tollSpawnTime + 0.5);
  assert.equal(bornFrom(rig, 'toll').length, 3, 'the whole wave has arrived');
  for (const e of [...rig.H.enemies]) rig.horde.hurt(e.id, 1e9);
  for (let i = 0; i < 300 && rig.view.hud.beat === BEAT.TOLL; i++) rig.step();
  assert.equal(rig.view.hud.beat, BEAT.BREATHER);
  assert.ok(Math.abs(rig.view.t - (D.build + D.tollMin)) < 0.3, `wave cleared: the Toll is over after its minimum ${D.tollMin} s, at ${rig.view.t}`);

  const spawnedBefore = rig.H.counters.spawned;
  const foodBefore = rig.fx(FX.PICKUP).filter((e) => e.kind === PICKUP.FOOD).length + rig.view.pickups.filter((p) => p.kind === PICKUP.FOOD).length;
  assert.ok(foodBefore >= 1, 'the Breather comes with food');
  rig.run(D.breather - 1);
  assert.equal(rig.view.hud.beat, BEAT.BREATHER);
  assert.equal(rig.H.counters.spawned, spawnedBefore, 'nothing spawns during the Breather');
  rig.run(1.5);
  assert.equal(rig.view.hud.beat, BEAT.BUILD);
  rig.run(4);
  assert.ok(rig.H.counters.spawned > spawnedBefore, 'spawning resumes with the next Build');
});

test('director: the trickle and the Toll wave appear just outside the view, from both sides', () => {
  // two heroes, so that the crowd cap (17 for two) stays out of the way; their Toll is half as big again: 3
  const rig = createRig({ mission: arenaMission({ tollSize: 5 }), heroes: [{ id: 'h1', stats: tank() }, { id: 'h2', stats: tank() }], quiet: false });
  const other = rig.session.hero('h2').debug.hero;
  const hold = () => { // the horde shoves idle heroes about: keep them put
    rig.place(1500);
    other.x = 1500;
    return null;
  };
  rig.run(D.build - 1, hold);
  const edge = VIEW_W / 2 + D.viewMargin;
  const trickle = bornFrom(rig, 'trickle');
  const every = D.trickleEvery / share;
  const expected = (D.build - 1) / every;
  assert.ok(Math.abs(trickle.length - expected) <= 1.5, `about one every ${every} s: ${trickle.length}`);
  for (const e of trickle) {
    assert.ok(Math.abs(Math.abs(e.bornX - 1500) - edge) < 80, `born just off-screen, at ${e.bornX}`);
    assert.equal(e.bornState, 'move', 'off-screen arrivals come running');
  }
  rig.run(1.2 + D.tollSpawnTime + 0.5, hold);
  const wave = bornFrom(rig, 'toll');
  assert.equal(wave.length, 3);
  const left = wave.filter((e) => e.bornX < 1500).length;
  assert.ok(left === 1 || left === 2, 'half the wave from each side');
  for (const e of wave) assert.ok(Math.abs(Math.abs(e.bornX - rig.h.x) - edge) < 140, `born just off-screen, at ${e.bornX}`);
});

test('director: an arrival clamped into view climbs out of the ground for 0.6 s', () => {
  const mission = arenaMission({ tollSize: 8, gateX: 3000, start: { x: 200 } });
  const rig = createRig({ mission, stats: tank(), quiet: false });
  rig.horde.hurt(rig.H.spawners[0].id, SPAWNER.health * 0.5); // keep its own output slow
  let checked = 0;
  rig.run(D.opening.lasts + 12, () => { // nobody does right at the start of a mission: sim-opening.test.js
    for (const e of bornFrom(rig, 'trickle')) {
      if (e.bornX < 640 && e.checked !== true) {
        e.checked = true;
        checked++;
        assert.ok(e.bornX >= 0 && e.bornX <= 60, `clamped to the zone edge, at ${e.bornX}`);
        assert.equal(e.bornState, 'spawn');
        assert.equal(e.state, 'spawn');
      }
    }
    return null;
  });
  assert.ok(checked >= 1, 'at least one arrival was clamped into view');
  const spawnFx = rig.fx(FX.SPAWN);
  assert.ok(spawnFx.length >= checked);
  const climber = rig.H.enemies.find((e) => e.checked === true && e.state === 'spawn');
  if (climber) assert.ok(climber.stateT <= D.spawnTime + 0.02);
  for (const e of rig.H.enemies) if (e.checked && e.stateT > 1 && e.bornState === 'spawn') assert.notEqual(e.state, 'spawn');
});

test('director: the crowd cap is 11 alive for one hero and 6 more for each extra hero', () => {
  const mission = arenaMission({ spawners: [{ x: 2300, y: GROUND }, { x: 2600, y: GROUND }, { x: 700, y: GROUND }], tollSize: 30 });
  const peak = (heroes) => {
    const rig = createRig({ mission, heroes, quiet: false });
    let most = 0;
    rig.run(100, () => {
      most = Math.max(most, rig.H.enemies.length);
      return null;
    });
    return most;
  };
  assert.equal(peak([{ id: 'h1', stats: tank() }]), 11);
  assert.equal(peak([{ id: 'h1', stats: tank() }, { id: 'h2', stats: tank() }]), 17);
});

test('director: a mission can ask for a smaller crowd than usual: fewer at once, smaller Tolls and guards, and slower graves', () => {
  const quiet = { spawners: [{ x: 2600, y: GROUND }], tollSize: 10 };
  const count = (crowd) => {
    const rig = createRig({ mission: arenaMission({ ...quiet, crowd }), heroes: [{ id: 'h1', stats: tank() }, { id: 'h2', stats: tank() }], quiet: false });
    rig.run(D.build - 0.5, () => { rig.place(1500); return null; });
    const build = { grave: rig.H.counters.fromSpawners, trickle: bornFrom(rig, 'trickle').length, guard: bornFrom(rig, 'garrison').length };
    rig.run(0.6, () => { rig.place(1500); return null; });
    return { ...build, toll: rig.H.director.waveSize, cap: crowdCap(rig.H) };
  };
  const usual = count(1 / share);
  const half = count(0.5 / share);
  assert.deepEqual(count(1), count(undefined), 'one is the usual');
  assert.equal(half.cap, usual.cap / 2);
  assert.equal(half.toll, Math.round(usual.toll / 2));
  assert.equal(half.guard, Math.round(usual.guard / 2));
  for (const from of ['grave', 'trickle']) assert.ok(Math.abs(half[from] - usual[from] / 2) <= 1, `${from}: ${half[from]}, where it is ${usual[from]}`);
});

test('spawner: three stages by thirds of its health, each slower than the last', () => {
  const count = (healthLeft) => {
    const rig = createRig({ mission: arenaMission({ tollSize: 0 }), stats: tank(), quiet: false });
    rig.run(0.2);
    const spawner = rig.H.spawners[0];
    if (healthLeft < 1) rig.horde.hurt(spawner.id, spawner.maxHp * (1 - healthLeft));
    rig.run(20);
    return { made: rig.H.counters.fromSpawners, stage: rig.view.spawners[0].stage, rig };
  };
  assert.deepEqual([...SPAWNER.intervals], [2.1, 3.2, 4.6]);
  const about = (made, every) => Math.abs(made - (20 * share) / every) <= 1;
  const full = count(1);
  assert.equal(full.stage, 0);
  assert.ok(about(full.made, 2.1), `${share} of one every 2.1 s: ${full.made} in 20 s`);
  const mid = count(0.5);
  assert.equal(mid.stage, 1);
  assert.ok(about(mid.made, 3.2), `${share} of one every 3.2 s: ${mid.made} in 20 s`);
  assert.equal(mid.rig.fx(FX.SPAWNER_STAGE).length, 1);
  const low = count(0.2);
  assert.equal(low.stage, 2);
  assert.ok(about(low.made, 4.6), `${share} of one every 4.6 s: ${low.made} in 20 s`);
  assert.ok(Math.abs(low.rig.view.spawners[0].hp - 0.2) < 1e-9);
  for (const e of full.rig.H.enemies.filter((x) => x.from === 'spawner')) {
    assert.ok(Math.abs(e.bornX - 2400) < 60, 'born at the spawner');
    assert.equal(e.bornState, 'spawn', 'climbing out of the grave');
  }
});

test('spawner: never more than 17 of its own enemies alive', () => {
  assert.equal(SPAWNER.maxAlive, 17);
  // two heroes and a crowded mission, so that the cap (42) stays out of the way
  const rig = createRig({ mission: arenaMission({ tollSize: 0, crowd: 1 / share }), heroes: [{ id: 'h1', stats: tank() }, { id: 'h2', stats: tank() }], quiet: false });
  const id = rig.H.spawners[0].id;
  let most = 0;
  rig.run(95, () => {
    most = Math.max(most, rig.H.enemies.filter((e) => e.spawnerId === id).length);
    return null;
  });
  assert.equal(most, SPAWNER.maxAlive);
});

test('spawner: takes about 50 primary hits, and destroying the last one in a zone opens its gate', () => {
  const mission = arenaMission({ spawners: [{ x: 1800, y: GROUND }], tollSize: 0, mix: { rusher: 1 } });
  const rig = createRig({ mission, stats: { ...tank(), critChance: 0 } });
  rig.run(0.2);
  assert.deepEqual(rig.view.hud.objective, { zone: 0, zones: 1, lock: 'graves', spawnersLeft: 1, spawnersTotal: 1, timeLeft: null, target: null, targetHp: null, gateOpen: false });
  let hits = 0;
  for (let i = 0; i < 1500 && !rig.view.spawners[0].dead; i++) rig.step(rig.aim({ fire: true }, 300, 0));
  hits = rig.fx(FX.HIT).length;
  assert.ok(hits >= 49 && hits <= 51, `about 50 hits, took ${hits}`);
  assert.equal(rig.fx(FX.SPAWNER_STAGE).length, 2);
  assert.equal(rig.fx(FX.SPAWNER_DEAD).length, 1);
  assert.equal(rig.fx(FX.KILL).filter((e) => e.kind === 'spawner').length, 1);
  rig.run(0.2);
  assert.equal(rig.view.spawners[0].dead, true);
  assert.equal(rig.view.gates[0].open, true);
  assert.deepEqual(rig.view.hud.objective, { zone: 0, zones: 1, lock: 'graves', spawnersLeft: 0, spawnersTotal: 1, timeLeft: null, target: null, targetHp: null, gateOpen: true });
  assert.ok(rig.view.hud.gold === 0 && rig.view.pickups.length >= 1, 'it leaves a burst of gold');
});

test('zones: enemies only spawn in the first zone whose gate is closed', () => {
  const mission = flatMission({
    zones: [
      { x0: 0, x1: 2000, spawners: [{ x: 1200, y: GROUND }], mix: { rusher: 1 }, tollSize: 6 },
      { x0: 2000, x1: 4000, spawners: [{ x: 3000, y: GROUND }, { x: 3600, y: GROUND }], mix: { rusher: 1 }, tollSize: 6 },
    ],
    start: { x: 600 },
    end: { x: 4400 },
  });
  const rig = createRig({ mission, stats: tank(), quiet: false });
  rig.run(40);
  assert.ok(rig.H.enemies.length >= 8);
  for (const e of rig.H.enemies) assert.ok(e.bornX >= 0 && e.bornX <= 2000, `born in zone one, at ${e.bornX}`);
  assert.equal(rig.view.hud.objective.zone, 0);
  assert.equal(rig.view.hud.objective.zones, 2);
  assert.equal(rig.view.gates.length, 2);
  assert.deepEqual(rig.view.gates.map((g) => g.x), [2000, 4000]);

  for (const e of [...rig.H.enemies]) rig.horde.hurt(e.id, 1e9, { cause: 'blast' }); // clear the field, to see who comes next
  const oldIds = new Set(rig.H.enemies.map((e) => e.id));
  rig.horde.hurt(rig.H.spawners[0].id, 1e9);
  rig.run(0.5);
  assert.equal(rig.view.gates[0].open, true);
  assert.equal(rig.view.gates[1].open, false);
  assert.deepEqual(rig.view.hud.objective, { zone: 1, zones: 2, lock: 'graves', spawnersLeft: 2, spawnersTotal: 2, timeLeft: null, target: null, targetHp: null, gateOpen: false });
  assert.equal(rig.view.hud.beat, BEAT.BUILD, 'the new zone starts with a fresh Build');
  assert.ok(Math.abs(rig.view.hud.tollIn - 24.5) < 0.2);
  rig.run(20);
  const fresh = rig.H.enemies.filter((e) => !oldIds.has(e.id));
  assert.ok(fresh.length >= 8);
  for (const e of fresh) assert.ok(e.bornX >= 2000 && e.bornX <= 4000, `born in zone two, at ${e.bornX}`);
});

test('mission: complete when a living hero reaches the end after the last gate has opened, not before', () => {
  const mission = arenaMission({ spawners: [{ x: 400, y: GROUND }], gateX: 2000, start: { x: 1500 }, tollSize: 0 });
  const rig = createRig({ mission, stats: tank(), quiet: false });
  rig.place(mission.end.x + 20);
  rig.run(1);
  assert.equal(rig.view.hud.state, MISSION_STATE.PLAYING, 'past the end, but the gate is still closed');
  assert.equal(rig.side.result(), null);
  rig.horde.hurt(rig.H.spawners[0].id, 1e9);
  rig.run(0.5);
  assert.equal(rig.view.hud.state, MISSION_STATE.COMPLETE);
  assert.equal(rig.fx(FX.MISSION_END).length, 1);
  assert.equal(rig.fx(FX.MISSION_END)[0].kind, MISSION_STATE.COMPLETE);
  assert.equal(rig.side.result().state, 'complete');
  const count = rig.H.counters.spawned;
  rig.run(5);
  assert.equal(rig.H.counters.spawned, count, 'nothing spawns after the mission ends');
});

test('spawner: its guard is out when the zone wakes, and stands by until a hero comes near or the grave is hit', () => {
  const setup = () => {
    const rig = createRig({ mission: arenaMission({ spawners: [{ x: 2400, y: GROUND }], tollSize: 0 }), stats: tank(), quiet: false });
    // long enough for the guard to climb out and for the first of the grave's own to get going
    rig.run(SPAWNER.intervals[0] + 3, () => { rig.place(600); return null; });
    return rig;
  };
  const guard = Math.round(SPAWNER.garrison * share);
  assert.equal(guard, 3);
  const guards = (rig) => bornFrom(rig, 'garrison');
  const standing = (rig) => guards(rig).filter((e) => Math.abs(e.x - 2400) <= SPAWNER.garrisonSpread + 30).length;

  const rig = setup();
  assert.equal(guards(rig).length, guard, 'the whole guard is out within moments');
  assert.equal(standing(rig), guard, 'and stays by its grave while the hero is far off');
  assert.ok(bornFrom(rig, 'spawner').some((e) => e.x < 2100), 'what the grave pours out comes running as usual');
  assert.ok(guards(rig).every((e) => e.spawnerId === rig.H.spawners[0].id), 'the guard counts toward its grave\'s limit');

  rig.run(2.5, () => { rig.place(2400 - SPAWNER.guardWake + 20); return null; });
  assert.ok(standing(rig) < guard / 2, 'a hero coming near brings the guard down on them');

  const sniped = setup();
  sniped.horde.hurt(sniped.H.spawners[0].id, 1);
  sniped.run(2.5, () => { sniped.place(600); return null; });
  assert.ok(standing(sniped) < guard / 2, 'so does hitting the grave from afar');

  const poked = setup();
  const one = guards(poked)[0];
  poked.horde.hurt(one.id, 0.5);
  poked.run(2.5, () => { poked.place(600); return null; });
  assert.ok(Math.abs(one.x - 2400) > SPAWNER.garrisonSpread + 30, 'a guard that is hurt comes for whoever did it');
  assert.equal(standing(poked), guard - 1, 'on its own');
});
