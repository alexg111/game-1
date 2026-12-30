// Health, the half second of immunity after a hit, food, going down, second winds, failure and the score.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FX, MISSION_STATE, PICKUP } from '../src/shared/contracts.js';
import { TUNING } from '../src/data/tuning.js';
import { createRig, flatMission } from '../src/sim/testkit.js';
import { testHeroStats } from '../src/sim/session.js';
import { spawnPickup } from '../src/sim/pickups.js';

const GROUND = 600;
const stats = (over = {}) => ({ ...testHeroStats('fletcher'), maxHealth: 100, damageReduction: 0, ...over });
const shotAt = (rig, damage = 10, dx = 60) => rig.horde.spawnShot({ x: rig.h.x + dx, y: GROUND - 30, vx: -380, vy: 0, damage });
const fell = (rig) => { rig.h.hp = 1; shotAt(rig); };

test('health: a hit hurts, knocks the hero back a little and makes them immune for 0.8 s', () => {
  const rig = createRig({ stats: stats() });
  const x0 = rig.h.x;
  shotAt(rig, 10, 60);
  shotAt(rig, 10, 250); // arrives about 0.6 s after the first: inside the immunity
  rig.run(0.3);
  assert.equal(rig.h.hp, 90);
  assert.equal(rig.view.heroes[0].invuln, true);
  assert.equal(rig.view.hud.hp, 90);
  rig.run(0.4);
  assert.equal(rig.view.heroes[0].invuln, true);
  rig.run(0.3);
  assert.equal(rig.h.hp, 90, 'the second shot arrived during the immunity and did nothing');
  assert.equal(rig.view.heroes[0].invuln, false);
  const pushed = x0 - rig.h.x;
  assert.ok(pushed > 2 && pushed < 80, `a small knockback away from the hit, moved ${pushed} px`);
  shotAt(rig, 10, 60);
  rig.run(0.5);
  assert.equal(rig.h.hp, 80, 'vulnerable again afterwards');
  assert.equal(rig.fx(FX.HERO_HURT).length, 2);
  assert.equal(rig.fx(FX.HERO_HURT)[0].value, 10);
});

test('health: damage reduction comes from the hero stats', () => {
  const rig = createRig({ stats: stats({ damageReduction: 0.4 }) });
  shotAt(rig, 10);
  rig.run(0.5);
  assert.equal(rig.h.hp, 94);
});

test('health: one blow takes less than half of a full bar at most, however hard it is', () => {
  const rig = createRig({ stats: stats({ maxHealth: 300 }) });
  const blow = () => { shotAt(rig, 5000); rig.run(1); };
  const most = 300 * TUNING.hero.hurtMost;
  blow();
  assert.equal(rig.h.hp, 300 - most, 'nobody goes down from a full bar in one');
  assert.equal(rig.fx(FX.HERO_HURT)[0].value, most, 'and what is shown is what it took');
  rig.h.hp = 300 * TUNING.secondWind.healthPct;
  blow();
  assert.ok(rig.h.hp > 0 && !rig.h.down, 'nor does whoever has just got up again');
  blow();
  assert.ok(rig.h.down, 'but nobody stands everything');
});

test('health: food heals a quarter of max health and is left alone at full health', () => {
  const rig = createRig({ stats: stats() });
  spawnPickup(rig.ctx, PICKUP.FOOD, rig.h.x + 30, GROUND - 10, 0);
  rig.run(1);
  assert.equal(rig.view.pickups.length, 1, 'not eaten at full health');
  rig.h.hp = 40;
  rig.run(1);
  assert.equal(rig.h.hp, 65);
  assert.equal(rig.view.pickups.length, 0);
  assert.equal(rig.fx(FX.HEAL).length, 1);
  assert.equal(rig.fx(FX.HEAL)[0].value, 25);
  assert.equal(rig.fx(FX.PICKUP).filter((e) => e.kind === PICKUP.FOOD).length, 1);

  rig.h.hp = 90;
  spawnPickup(rig.ctx, PICKUP.FOOD, rig.h.x + 30, GROUND - 10, 0);
  rig.run(1);
  assert.equal(rig.h.hp, 100, 'never above the maximum');
});

test('health: pickups are pulled in from the magnet radius, and gold adds to the total', () => {
  const rig = createRig({ stats: stats({ pickupRadius: 120 }) });
  spawnPickup(rig.ctx, PICKUP.GOLD, rig.h.x + 100, GROUND - 10, 7);
  spawnPickup(rig.ctx, PICKUP.GOLD, rig.h.x + 400, GROUND - 10, 9);
  rig.run(1.5);
  assert.equal(rig.view.hud.gold, 7, 'only the one inside the magnet radius came');
  assert.equal(rig.view.pickups.length, 1);
  assert.deepEqual(Object.keys(rig.view.pickups[0]).sort(), ['amount', 'id', 'kind', 'rarity', 'ttl', 'x', 'y']);
  rig.run(2, () => rig.aim({ moveX: 1 }));
  assert.equal(rig.view.hud.gold, 16);
  assert.equal(rig.fx(FX.PICKUP).filter((e) => e.kind === PICKUP.GOLD).length, 2);
});

test('health: going down, two second winds, then failure', () => {
  const rig = createRig({ stats: stats() });
  assert.equal(rig.side.result(), null);

  fell(rig);
  rig.run(0.5);
  assert.equal(rig.view.heroes[0].down, true);
  assert.equal(rig.view.heroes[0].anim, 'down');
  assert.equal(rig.view.hud.hp, 0);
  assert.equal(rig.fx(FX.HERO_DOWN).length, 1);
  assert.equal(rig.view.hud.secondWinds, 2, 'the second wind is spent when the hero gets up');
  rig.run(1.2);
  assert.equal(rig.view.heroes[0].down, true, 'still down after 1.7 s');
  shotAt(rig, 500);
  rig.run(0.6);
  assert.equal(rig.view.heroes[0].down, false, 'up after 2 s');
  assert.equal(rig.h.hp, 50, 'at half health');
  assert.equal(rig.view.heroes[0].invuln, true, 'and briefly immune: the shot that was waiting did nothing');
  assert.equal(rig.view.hud.secondWinds, 1);
  assert.equal(rig.fx(FX.REVIVE).length, 1);

  rig.run(TUNING.secondWind.immune);
  fell(rig);
  rig.run(3);
  assert.equal(rig.view.heroes[0].down, false);
  assert.equal(rig.view.hud.secondWinds, 0);
  assert.equal(rig.view.hud.state, MISSION_STATE.PLAYING);
  assert.equal(rig.side.result(), null);

  rig.run(TUNING.secondWind.immune);
  fell(rig);
  rig.run(1);
  assert.equal(rig.view.heroes[0].down, true);
  assert.equal(rig.view.hud.state, MISSION_STATE.FAILED, 'every hero is down with no second winds left');
  assert.equal(rig.fx(FX.MISSION_END).length, 1);
  const result = rig.side.result();
  assert.equal(result.state, 'failed');
  assert.equal(result.missionId, rig.mission.id);
  assert.equal(result.downs, 3);
  assert.equal(result.stars, 0);
  rig.run(4);
  assert.equal(rig.view.heroes[0].down, true, 'no third second wind');
  assert.deepEqual(rig.side.result(), result, 'the result is final');
});

test('health: the score is gold collected minus 150 per down, never below zero, and stars come from the mission', () => {
  const mission = flatMission({ stars: [100, 300, 600], end: { x: 900 } });
  const play = (gold, downs) => {
    const rig = createRig({ mission, stats: stats() });
    if (gold > 0) spawnPickup(rig.ctx, PICKUP.GOLD, rig.h.x + 20, GROUND - 10, gold);
    rig.run(1);
    for (let i = 0; i < downs; i++) {
      fell(rig);
      rig.run(2.5 + TUNING.secondWind.immune);
    }
    rig.run(3, () => rig.aim({ moveX: 1 }));
    return rig.side.result();
  };
  const clean = play(700, 0);
  assert.equal(clean.state, 'complete');
  assert.equal(clean.gold, 700);
  assert.equal(clean.score, 700);
  assert.equal(clean.stars, 3);
  assert.equal(clean.downs, 0);
  assert.ok(clean.time > 2 && clean.time < 3.2, `the clock stops when the hero reaches the end: ${clean.time}`);

  const sloppy = play(700, 2);
  assert.equal(sloppy.score, 400);
  assert.equal(sloppy.stars, 2);
  assert.equal(sloppy.downs, 2);

  const broke = play(120, 2);
  assert.equal(broke.score, 0, 'floored at zero');
  assert.equal(broke.stars, 0);
  assert.deepEqual(Object.keys(clean).sort(), ['downs', 'fervorPeak', 'gold', 'items', 'kills', 'missionId', 'score', 'stars', 'state', 'tier', 'time', 'xp']);
});

test('health: the HUD says how much gold the next star still takes, and a down puts it further off', () => {
  const rig = createRig({ mission: flatMission({ stars: [100, 300, 600] }), stats: stats() });
  const next = () => { rig.run(1); return rig.view.hud.nextStar; };
  const find = (gold) => spawnPickup(rig.ctx, PICKUP.GOLD, rig.h.x + 20, GROUND - 10, gold);
  assert.deepEqual(next(), { star: 1, gold: 100 });
  find(40);
  assert.deepEqual(next(), { star: 1, gold: 60 });
  fell(rig);
  rig.run(2.5 + TUNING.secondWind.immune);
  assert.deepEqual(next(), { star: 1, gold: 210 }, 'what a down costs has to be made up, below a score of zero as well');
  find(210);
  assert.deepEqual(next(), { star: 2, gold: 200 }, 'a star is there as soon as the score is');
  find(500);
  assert.equal(next(), null, 'nothing further to go for');
});

test('health: enemies leave a downed hero alone', () => {
  const rig = createRig({ stats: stats() });
  fell(rig);
  rig.run(0.3);
  assert.equal(rig.view.heroes[0].down, true);
  const id = rig.spawn('rusher', rig.h.x + 200, GROUND);
  rig.run(1);
  assert.ok(Math.abs(rig.enemy(id).x - (rig.h.x + 200)) < 40, 'the rusher has nobody to chase');
});

test('abandon: leaving early ends the mission for this hero as a failure that keeps what was collected', () => {
  const loot = { uid: 't1', base: 'hedgebow', slot: 'primary', classId: 'fletcher', rarity: 2, ilvl: 1, affixes: [], legendary: null, name: 'Test bow' };
  const roller = () => ({ gold: 0, xp: 40, food: false, charge: false, items: [loot] });
  const rig = createRig({ stats: stats(), dropRoller: roller });
  spawnPickup(rig.ctx, PICKUP.GOLD, rig.h.x + 20, GROUND - 10, 120);
  rig.horde.hurt(rig.spawn('shooter', rig.h.x + 40, GROUND, { inert: true }), 1e9, { by: 'h1' });
  rig.run(2);
  assert.equal(rig.side.result(), null);
  assert.equal(rig.view.hud.state, MISSION_STATE.PLAYING);

  const result = rig.side.abandon();
  assert.deepEqual(result, {
    missionId: rig.mission.id, tier: 1, state: 'failed', time: result.time, kills: 1, gold: 120, xp: 40, downs: 0, score: 120, stars: 0,
    items: [loot], fervorPeak: 0,
  }, 'what was collected so far is kept; a failed mission earns no stars');
  assert.ok(Math.abs(result.time - 2) < 0.05, 'the clock stops at the moment of leaving');
  assert.equal(rig.side.result(), result, 'result() hands back the same object');
  assert.equal(rig.side.abandon(), result, 'and so does abandoning twice');
  const view = rig.side.view();
  assert.equal(view.hud.state, MISSION_STATE.FAILED);
  assert.ok(Math.abs(view.hud.time - result.time) < 1e-9);
  assert.deepEqual(view.events.filter((e) => e.type === FX.MISSION_END).map((e) => e.kind), [MISSION_STATE.FAILED]);

  // it is over for this hero: nothing more is collected, nothing hurts, and the result does not change
  spawnPickup(rig.ctx, PICKUP.GOLD, rig.h.x + 20, GROUND - 10, 500);
  shotAt(rig, 50);
  rig.run(2, () => rig.aim({ fire: true }));
  assert.equal(rig.h.hp, 100);
  assert.equal(rig.side.result(), result);
  assert.equal(rig.side.result().gold, 120);
  assert.equal(rig.fx(FX.MISSION_END).length, 0, 'no second ending');
  assert.equal(rig.view.hud.state, MISSION_STATE.FAILED);
});

test('abandon: after the mission has ended it just returns the result there already is', () => {
  const mission = flatMission({ end: { x: 600 } });
  const rig = createRig({ mission, stats: stats() });
  rig.run(1.5, () => rig.aim({ moveX: 1 }));
  const won = rig.side.result();
  assert.equal(won.state, 'complete');
  assert.equal(rig.side.abandon(), won);
  assert.equal(rig.side.view().hud.state, MISSION_STATE.COMPLETE);
});
