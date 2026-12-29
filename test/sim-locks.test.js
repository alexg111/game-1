// What opens a zone's gate: its lock. 'graves' (the default): destroy every spawner. 'holdout': survive a
// timer. 'slay': kill the champion. Spawners are only the goal when the lock says so.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BEAT, ENEMY, FX } from '../src/shared/contracts.js';
import { TUNING } from '../src/data/tuning.js';
import { ENEMIES } from '../src/data/enemies.js';
import { createRig, flatMission } from '../src/sim/testkit.js';
import { testHeroStats } from '../src/sim/session.js';

const GROUND = 600;
const tank = () => ({ ...testHeroStats('fletcher'), maxHealth: 1e9 });
const zone = (over) => ({ x0: 0, x1: 3000, spawners: [], mix: { rusher: 1 }, tollSize: 8, ...over });
const hold = (rig, x) => () => { rig.place(x); return null; };

test('lock graves is the default: the gate opens when the last spawner in the zone falls, and not before', () => {
  const mission = flatMission({ zones: [zone({ spawners: [{ x: 600, y: GROUND }, { x: 2200, y: GROUND }] })], start: { x: 1400 }, end: { x: 3400 } });
  const rig = createRig({ mission, stats: tank() });
  rig.run(1);
  assert.equal(rig.view.hud.objective.lock, 'graves');
  assert.equal(rig.view.gates[0].open, false);
  rig.horde.hurt(rig.H.spawners[0].id, 1e9);
  rig.run(2);
  assert.equal(rig.view.gates[0].open, false, 'one spawner is still standing');
  assert.equal(rig.view.hud.objective.spawnersLeft, 1);
  rig.horde.hurt(rig.H.spawners[1].id, rig.H.spawners[1].maxHp - 1);
  rig.run(1);
  assert.equal(rig.view.gates[0].open, false, 'one health point is not destroyed');
  rig.horde.hurt(rig.H.spawners[1].id, 1);
  rig.step(null, 3);
  assert.equal(rig.view.gates[0].open, true);
  assert.equal(rig.fx(FX.GATE_OPEN).length, 1);
  assert.equal(rig.fx(FX.SPAWNER_DEAD).length, 2);
  assert.deepEqual(rig.view.hud.objective, { zone: 0, zones: 1, lock: 'graves', spawnersLeft: 0, spawnersTotal: 2, timeLeft: null, target: null, targetHp: null, gateOpen: true });

  const explicit = flatMission({ zones: [zone({ spawners: [{ x: 600, y: GROUND }], lock: { type: 'graves' } })], start: { x: 1400 }, end: { x: 3400 } });
  const same = createRig({ mission: explicit, stats: tank() });
  same.run(1);
  assert.equal(same.view.gates[0].open, false);
  same.horde.hurt(same.H.spawners[0].id, 1e9);
  same.step(null, 3);
  assert.equal(same.view.gates[0].open, true);
});

test('lock holdout: the timer starts once a hero is 200 px inside the zone, and the gate opens exactly when it runs out', () => {
  const mission = flatMission({
    zones: [
      zone({ x0: 0, x1: 1000 }), // no spawners, default lock: open at once
      zone({ x0: 1000, x1: 3200, spawners: [{ x: 2600, y: GROUND }], lock: { type: 'holdout', seconds: 42 } }),
    ],
    start: { x: 500 },
    end: { x: 3600 },
  });
  const rig = createRig({ mission, stats: tank(), quiet: false });
  rig.run(4, hold(rig, 500));
  assert.deepEqual(rig.view.gates.map((g) => g.open), [true, false]);
  assert.deepEqual(rig.view.hud.objective, { zone: 1, zones: 2, lock: 'holdout', spawnersLeft: 1, spawnersTotal: 1, timeLeft: 42, target: null, targetHp: null, gateOpen: false });
  rig.run(3, hold(rig, 1000 + TUNING.holdout.enter - 10));
  assert.equal(rig.view.hud.objective.timeLeft, 42, 'not far enough in yet: the timer has not started');
  assert.equal(rig.fx(FX.TOLL).length, 0);

  rig.run(0.5, hold(rig, 1000 + TUNING.holdout.enter + 10));
  assert.ok(Math.abs(rig.view.hud.objective.timeLeft - 41.5) < 0.1, `the timer is running: ${rig.view.hud.objective.timeLeft}`);
  assert.equal(rig.view.hud.beat, BEAT.TOLL, 'the holdout opens with a Toll');
  rig.run(41.2, hold(rig, 1300));
  assert.equal(rig.view.gates[1].open, false, 'still locked at 41.7 s');
  assert.ok(rig.view.hud.objective.timeLeft > 0.2 && rig.view.hud.objective.timeLeft < 0.4);
  assert.equal(rig.view.spawners[0].dead, false);
  // a holdout's beats are short: a Toll of 3 to 6 s, a 4 s Breather, a 10 s Build, then the next Toll
  const P = TUNING.holdout;
  assert.deepEqual({ build: P.build, breather: P.breather, tollMin: P.tollMin, tollMax: P.tollMax }, { build: 10, breather: 4, tollMin: 3, tollMax: 6 });
  const cycle = P.tollMax + P.breather + P.build;
  assert.ok(cycle < TUNING.director.build, 'a whole round of a holdout is shorter than one ordinary Build');
  const tolls = rig.fx(FX.TOLL).length;
  assert.ok(tolls >= 1 + Math.floor(41.7 / cycle) && tolls <= 1 + Math.floor(41.7 / (P.tollMin + P.breather + P.build)), `Tolls come close together in a holdout: ${tolls} in 42 s`);
  rig.run(0.5, hold(rig, 1300));
  assert.equal(rig.view.gates[1].open, true, 'open once the 42 s are up');
  assert.equal(rig.fx(FX.GATE_OPEN).length, 1, 'one gate opened in front of the hero (the first was never shut)');
  assert.deepEqual(rig.view.hud.objective, { zone: 1, zones: 2, lock: 'holdout', spawnersLeft: 0, spawnersTotal: 1, timeLeft: 0, target: null, targetHp: null, gateOpen: true });
});

test('lock holdout: the timer keeps running wherever the heroes go, and destroying the spawners is not needed', () => {
  const mission = flatMission({
    zones: [zone({ x0: 0, x1: 3000, spawners: [{ x: 2600, y: GROUND }], lock: { type: 'holdout', seconds: 6 } })],
    start: { x: 800 },
    end: { x: 3400 },
  });
  const rig = createRig({ mission, stats: tank(), quiet: false });
  rig.run(1, hold(rig, 800));
  assert.ok(rig.view.hud.objective.timeLeft < 6, 'started at once: the hero begins more than 200 px inside');
  rig.run(4, hold(rig, 50)); // back out to the very edge
  assert.ok(Math.abs(rig.view.hud.objective.timeLeft - 1) < 0.1);
  rig.run(1.2, hold(rig, 50));
  assert.equal(rig.view.gates[0].open, true);
  assert.equal(rig.fx(FX.SPAWNER_DEAD).length, 0, 'nobody destroyed the spawner');
});

test('lock slay: a champion appears when a hero passes the middle of the zone, and its death opens the gate', () => {
  const lock = { type: 'slay', enemy: ENEMY.BRUTE, elite: null, healthMult: 4 };
  const mission = flatMission({ zones: [zone({ spawners: [{ x: 300, y: GROUND }], lock })], start: { x: 700 }, end: { x: 3400 } });
  const rig = createRig({ mission, stats: tank(), quiet: false });
  const champion = () => rig.H.enemies.find((e) => e.champion) || null;
  rig.run(3, hold(rig, 700));
  assert.equal(champion(), null, 'nobody has passed the middle yet');
  assert.deepEqual(rig.view.hud.objective, { zone: 0, zones: 1, lock: 'slay', spawnersLeft: 1, spawnersTotal: 1, timeLeft: null, target: ENEMY.BRUTE, targetHp: null, gateOpen: false },
    'the HUD names the target; its health stays null until it appears');
  rig.run(1, hold(rig, 1490));
  assert.equal(champion(), null);

  const before = rig.H.enemies.length;
  rig.run(0.2, hold(rig, 1510));
  const c = champion();
  assert.ok(c, 'the champion is here');
  assert.equal(c.type, ENEMY.BRUTE);
  assert.equal(c.elite, null);
  assert.equal(c.maxHp, ENEMIES[ENEMY.BRUTE].health * 4);
  assert.equal(c.scale, TUNING.slay.scale, 'the champion is bigger than its kind');
  assert.ok(Math.abs(c.w - ENEMIES[ENEMY.BRUTE].w * TUNING.slay.scale) < 1e-9 && Math.abs(c.h - ENEMIES[ENEMY.BRUTE].h * TUNING.slay.scale) < 1e-9, 'body and all');
  const shown = rig.view.enemies.find((e) => e.id === c.id);
  assert.equal(shown.scale, TUNING.slay.scale);
  assert.equal(shown.champion, true, 'and the view flags it');
  assert.equal(rig.view.enemies.filter((e) => e.champion).length, 1);
  assert.ok(c.bornX > 3000 - 400 && c.bornX < 3000, `near the far end of the zone, at ${c.bornX}`);
  const escort = rig.H.enemies.filter((e) => e.from === 'escort');
  assert.equal(escort.length, Math.round(TUNING.slay.escort * TUNING.crowd.share), 'with an escort from the zone mix');
  for (const e of escort) assert.ok(Math.abs(e.bornX - c.bornX) <= TUNING.slay.escortSpread + 1 && e.type === ENEMY.RUSHER);
  assert.ok(rig.H.enemies.length >= before + 1 + escort.length);
  assert.equal(rig.view.hud.objective.targetHp, 1, 'now the HUD has a health bar to show');
  assert.equal(rig.view.enemies.find((e) => e.id === c.id).hp, 1);

  rig.horde.hurt(c.id, c.maxHp / 2);
  rig.run(0.2, hold(rig, 1510));
  assert.equal(rig.view.hud.objective.targetHp, 0.5);
  assert.equal(rig.view.hud.objective.target, ENEMY.BRUTE);
  for (const e of [...rig.H.enemies]) if (!e.champion) rig.horde.hurt(e.id, 1e9);
  rig.run(1, hold(rig, 1510));
  assert.equal(rig.view.gates[0].open, false, 'killing the rest does not open the gate');
  rig.horde.hurt(c.id, c.hp - 1);
  rig.run(0.5, hold(rig, 1510));
  assert.equal(rig.view.gates[0].open, false, 'nor does nearly killing the champion');
  rig.horde.hurt(c.id, 1e9, { by: 'h1' });
  rig.step(hold(rig, 1510), 3);
  assert.equal(rig.view.gates[0].open, true, 'the gate opens when the champion dies');
  assert.equal(rig.fx(FX.GATE_OPEN).length, 1);
  assert.equal(rig.fx(FX.KILL).filter((e) => e.kind === ENEMY.BRUTE).length, 1);
  assert.deepEqual(rig.view.hud.objective, { zone: 0, zones: 1, lock: 'slay', spawnersLeft: 0, spawnersTotal: 1, timeLeft: null, target: ENEMY.BRUTE, targetHp: 0, gateOpen: true });
});

test('lock slay: the champion\'s death is flagged for the drop roller, and its bigger body is what arrows hit', () => {
  const lock = { type: 'slay', enemy: ENEMY.SHOOTER, elite: null, healthMult: 50 };
  const mission = flatMission({ zones: [zone({ lock })], start: { x: 2600 }, end: { x: 3400 } });
  const deaths = [];
  const roller = (death) => { deaths.push(death); return { gold: 0, xp: 0, food: false, charge: false, items: [] }; };
  const stats = { ...testHeroStats('fletcher'), maxHealth: 1e9, critChance: 0, heavy: null };
  const rig = createRig({ mission, stats, dropRoller: roller }); // quiet: no director, so no escort and no crowd
  rig.run(0.5);
  const c = rig.H.enemies.find((e) => e.champion);
  assert.ok(c, 'the champion appears even with the director stopped');
  c.inert = true; // let it stand still to be shot at
  rig.run(1);
  // an arrow flying level, 20 px above where an ordinary shooter's target box ends
  const height = ENEMIES[ENEMY.SHOOTER].hitH + 20;
  const before = c.hp;
  rig.run(1.2, () => ({ moveX: 0, down: false, jump: false, aimX: c.x, aimY: 600 - height, fire: true, heavy: false, dodge: false, ability: false, interact: false }));
  assert.ok(c.hp < before, `at ${TUNING.slay.scale} times the size, a shot over an ordinary shooter's head hits the champion`);
  rig.horde.hurt(rig.spawn(ENEMY.RUSHER, c.x - 300, 600, { inert: true }), 1e9, { by: 'h1' });
  rig.horde.hurt(c.id, 1e9, { by: 'h1' });
  rig.run(0.3);
  assert.equal(deaths.length, 2);
  assert.equal(deaths.find((d) => d.enemyId === c.id).champion, true);
  assert.equal(deaths.find((d) => d.enemyId !== c.id).champion, false);
  assert.deepEqual(Object.keys(deaths[0]).sort(), ['cause', 'champion', 'element', 'elite', 'enemyId', 'killerId', 'level', 'power', 'rewarded', 'seq', 'type', 'worth', 'x', 'y'], 'a death carries exactly the contract\'s DeathInfo');
});

test('lock slay: the champion is not subject to the crowd cap, its escort is', () => {
  const lock = { type: 'slay', enemy: ENEMY.SHOOTER, elite: null, healthMult: 3 };
  const mission = flatMission({ zones: [zone({ lock })], start: { x: 700 }, end: { x: 3400 } });
  const rig = createRig({ mission, stats: tank(), quiet: false });
  rig.run(0.5, hold(rig, 700));
  for (let i = 0; i < TUNING.crowd.base; i++) rig.spawn(ENEMY.RUSHER, 100 + i * 5, GROUND, { inert: true });
  rig.run(0.5, hold(rig, 2000));
  const c = rig.H.enemies.find((e) => e.champion);
  assert.ok(c, 'the champion came although the crowd was at its cap');
  assert.equal(c.type, ENEMY.SHOOTER);
  assert.equal(c.maxHp, ENEMIES[ENEMY.SHOOTER].health * 3);
  assert.equal(rig.H.enemies.filter((e) => e.from === 'escort').length, 0, 'no room for an escort');
  assert.equal(rig.view.hud.objective.target, ENEMY.SHOOTER);
});

test('locks: when a holdout or a slay lock is met, spawners still standing go dormant with no reward', () => {
  const cases = [
    { lock: { type: 'holdout', seconds: 3 }, meet: (rig) => rig.run(3.2, hold(rig, 1700)) },
    {
      lock: { type: 'slay', enemy: ENEMY.BRUTE, elite: null, healthMult: 2 },
      meet: (rig) => {
        rig.run(0.3, hold(rig, 1700));
        rig.horde.hurt(rig.H.enemies.find((e) => e.champion).id, 1e9);
        rig.run(0.2, hold(rig, 1700));
      },
    },
  ];
  for (const { lock, meet } of cases) {
    const mission = flatMission({
      zones: [zone({ spawners: [{ x: 500, y: GROUND }, { x: 2500, y: GROUND }, { x: 2800, y: GROUND }], lock })],
      start: { x: 1700 },
      end: { x: 3400 },
    });
    const rig = createRig({ mission, stats: tank(), quiet: false });
    rig.run(0.5, hold(rig, 1400));
    rig.horde.hurt(rig.H.spawners[0].id, 1e9, { by: 'h1' }); // one is destroyed the honest way first
    rig.run(0.5, hold(rig, 1400));
    assert.equal(rig.fx(FX.SPAWNER_DEAD).length, 1);
    const deathsBefore = rig.H.counters.deaths;
    const goldPiecesBefore = rig.view.pickups.length;
    assert.ok(goldPiecesBefore >= 1, 'a destroyed spawner pays out');
    meet(rig);
    assert.equal(rig.view.gates[0].open, true, `${lock.type}: the lock is met`);
    assert.deepEqual(rig.view.spawners.map((s) => s.dead), [true, true, true], `${lock.type}: the other two are shown as dead`);
    assert.equal(rig.fx(FX.SPAWNER_DEAD).length, 1, `${lock.type}: but they were not destroyed`);
    assert.equal(rig.fx(FX.KILL).filter((e) => e.kind === 'spawner').length, 1);
    assert.equal(rig.H.counters.deaths - deathsBefore, lock.type === 'slay' ? 1 : 0, `${lock.type}: dormant spawners are not deaths`);
    assert.equal(rig.view.hud.objective.spawnersLeft, 0);
    assert.equal(rig.view.hud.objective.spawnersTotal, 3);
    const made = rig.H.counters.fromSpawners;
    rig.run(6, hold(rig, 1700));
    assert.equal(rig.H.counters.fromSpawners, made, `${lock.type}: nothing pours out of a dormant spawner`);
    const spawnerGold = rig.view.pickups.length + rig.fx(FX.PICKUP).length;
    assert.ok(spawnerGold <= goldPiecesBefore + 3, `${lock.type}: and it pays nothing`);
    rig.horde.hurt(rig.H.spawners[1].id, 1e9, { by: 'h1' });
    rig.run(0.3, hold(rig, 1700));
    assert.equal(rig.fx(FX.SPAWNER_DEAD).length, 1, 'a dormant spawner cannot be destroyed afterwards either');
  }
});

test('locks: a mission can mix all three, and each zone becomes active in turn', () => {
  const mission = flatMission({
    zones: [
      zone({ x0: 0, x1: 1500, spawners: [{ x: 1000, y: GROUND }] }),
      zone({ x0: 1500, x1: 3000, lock: { type: 'holdout', seconds: 2 } }),
      zone({ x0: 3000, x1: 4500, lock: { type: 'slay', enemy: ENEMY.RUSHER, elite: null, healthMult: 10 } }),
    ],
    start: { x: 300 },
    end: { x: 4800 },
  });
  const rig = createRig({ mission, stats: tank(), quiet: false });
  rig.run(1, hold(rig, 300));
  assert.equal(rig.view.hud.objective.lock, 'graves');
  rig.horde.hurt(rig.H.spawners[0].id, 1e9);
  rig.run(0.5, hold(rig, 300));
  assert.equal(rig.view.hud.objective.lock, 'holdout');
  assert.equal(rig.view.hud.objective.zone, 1);
  rig.run(2.4, hold(rig, 1800));
  assert.equal(rig.view.hud.objective.lock, 'slay');
  assert.equal(rig.view.hud.objective.zone, 2);
  assert.equal(rig.view.hud.objective.timeLeft, null);
  rig.run(0.3, hold(rig, 3800));
  const c = rig.H.enemies.find((e) => e.champion);
  assert.equal(c.maxHp, ENEMIES[ENEMY.RUSHER].health * 10);
  rig.horde.hurt(c.id, 1e9);
  rig.run(0.3, hold(rig, 4790));
  assert.deepEqual(rig.view.gates.map((g) => g.open), [true, true, true]);
  assert.equal(rig.view.hud.state, 'playing');
  rig.run(0.3, hold(rig, 4810));
  assert.equal(rig.view.hud.state, 'complete', 'the walk to the end still finishes the mission');
});

test('slay: a lock can say how much larger than its kind the champion is, and its reach grows with it', () => {
  const lock = { type: 'slay', enemy: 'rusher', elite: null, healthMult: 50, scale: 2, name: 'the Test' };
  const mission = flatMission({ zones: [zone({ lock })], start: { x: 1600 }, end: { x: 3400 } });
  const rig = createRig({ mission, stats: tank() });
  rig.run(0.2);
  const champion = rig.view.enemies.find((e) => e.champion);
  assert.equal(champion.scale, 2);
  const body = rig.enemy(champion.id);
  assert.equal(body.w, ENEMIES.rusher.w * 2);
  body.speed = 0;
  body.x = 1700; // out of an ordinary rusher's reach, within this one's
  rig.run(2, () => { rig.place(1700 - ENEMIES.rusher.reach * 1.5); return null; });
  assert.ok(rig.ctx.totals.hurtBy.rusher >= 1, 'it can hit as far as it looks as if it can');
});
