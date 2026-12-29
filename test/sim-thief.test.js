// The Thief: takes gold off the ground and runs. Off the screen, or underground, it is gone; caught, it pays back double.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DT, ENEMY, FX, PICKUP } from '../src/shared/contracts.js';
import { TUNING } from '../src/data/tuning.js';
import { CLASSES } from '../src/data/classes.js';
import { ENEMIES } from '../src/data/enemies.js';
import { createRig, flatMission } from '../src/sim/testkit.js';
import { createSession, defaultDropRoller, testHeroStats } from '../src/sim/session.js';
import { spawnPickup } from '../src/sim/pickups.js';

const GROUND = 600;
const def = ENEMIES[ENEMY.THIEF];
/** A drop roller that remembers what it was asked, and pays nothing. */
const pays = (seen = []) => Object.assign((death) => { seen.push(death); return { gold: 0, xp: 0, food: false, charge: false, items: [] }; }, { seen });
const drop = (ctx, x, amount = 10, y = GROUND) => spawnPickup(ctx, PICKUP.GOLD, x, y, amount);
const goldOf = (rig) => rig.ctx.pickups.filter((p) => p.kind === PICKUP.GOLD).reduce((sum, p) => sum + p.amount, 0);

test('thief: goes to gold that is lying about, bags it, runs, and out of sight it is gone', () => {
  const roller = pays();
  const rig = createRig({ dropRoller: roller });
  for (const dx of [300, 330, 360]) drop(rig.ctx, rig.h.x + dx);
  const id = rig.spawn(ENEMY.THIEF, rig.h.x + 600);
  rig.run(0.6);
  assert.ok(rig.enemy(id).x < rig.h.x + 590, 'it makes for the gold');
  rig.run(2);
  assert.equal(goldOf(rig), 0);
  assert.equal(rig.fx(FX.SNATCH).length, 3);
  assert.deepEqual([...new Set(rig.fx(FX.SNATCH).map((e) => e.value))], [10]);
  assert.equal(rig.view.enemies.find((e) => e.id === id).bag, 3 / def.bag);
  let far = 0;
  rig.run(def.greed + def.run, () => { const e = rig.enemy(id); if (e) far = Math.max(far, Math.abs(e.x - rig.h.x)); return null; });
  assert.equal(rig.enemy(id), null);
  assert.ok(far > 548, `it ran off the screen first (${Math.round(far)} px)`);
  assert.equal(rig.fx(FX.ESCAPE).length, 1);
  assert.equal(rig.fx(FX.ESCAPE)[0].value, 30, 'and the hero hears how much it had');
  assert.equal(rig.fx(FX.KILL).length, 0, 'which is not a kill');
  assert.equal(roller.seen.length, 0, 'and pays nobody');
  assert.equal(rig.view.hud.gold, 0);
  assert.equal(rig.h.hp, rig.h.maxHp);
});

test('thief: caught, it gives back twice what it took, on top of what it is worth itself', () => {
  const rig = createRig({ dropRoller: (death, ctx) => ({ ...defaultDropRoller(death, ctx), gold: 7 }) });
  drop(rig.ctx, rig.h.x + 300, 25);
  const id = rig.spawn(ENEMY.THIEF, rig.h.x + 340);
  rig.run(0.6);
  assert.equal(goldOf(rig), 0);
  rig.horde.hurt(id, 1e6, { by: 'h1' });
  rig.run(0.2);
  assert.equal(goldOf(rig), 7 + 25 * TUNING.thief.paysBack);
  assert.equal(rig.fx(FX.ESCAPE).length, 0);
  assert.equal(TUNING.thief.paysBack, 2);
  assert.equal(Math.ceil(def.health / CLASSES.fletcher.blow), 16, 'sixteen ordinary blows');
});

test('thief: what is on its way to the hero is the hero\'s, and it does not rob the pocket', () => {
  const rig = createRig();
  rig.ctx.totals.gold = 50;
  drop(rig.ctx, rig.h.x + 40);
  const id = rig.spawn(ENEMY.THIEF, rig.h.x + 60);
  rig.run(1.5);
  assert.equal(rig.view.hud.gold, 60);
  assert.equal(rig.enemy(id).bag, 0);
});

test('thief: with nothing to steal it waits a while at a distance, and then goes home with nothing', () => {
  const rig = createRig();
  const id = rig.spawn(ENEMY.THIEF, rig.h.x + 100);
  rig.run(def.patience - 1);
  const d = Math.abs(rig.enemy(id).x - rig.h.x);
  assert.ok(d > def.lurkMin - 20 && d < def.lurkMax + 20, `${Math.round(d)} px off`);
  assert.equal(rig.h.hp, rig.h.maxHp);
  rig.run(1 + def.run + def.dig + 1);
  assert.equal(rig.enemy(id), null);
  assert.equal(rig.fx(FX.ESCAPE).length, 0, 'nobody lost anything, so nobody is told');
});

test('thief: with nowhere to run it digs, which takes a moment, and a hard knock puts it off', () => {
  const mission = flatMission({ width: 1300, zones: [{ x0: 0, x1: 1250, spawners: [], mix: { rusher: 1 }, tollSize: 0 }], end: { x: 1280 }, start: { x: 650 } });
  const rig = createRig({ mission });
  drop(rig.ctx, 1050);
  const id = rig.spawn(ENEMY.THIEF, 1100);
  rig.run(2);
  const digging = rig.view.enemies.find((e) => e.id === id);
  assert.equal(digging.state, 'dig');
  rig.H.reportFrom('h1', { enemyId: id, damage: 0, knockX: 420, cause: 'hit' });
  assert.notEqual(rig.enemy(id).state, 'dig');
  rig.run(def.run + def.dig + 1);
  assert.equal(rig.enemy(id), null, 'but it gets there in the end');
  assert.equal(rig.fx(FX.ESCAPE).length, 1);
});

test('thief: a hero on foot can run it down', () => {
  const rig = createRig();
  drop(rig.ctx, rig.h.x + 380);
  const id = rig.spawn(ENEMY.THIEF, rig.h.x + 400);
  let nearest = Infinity;
  rig.run(def.greed + def.run, () => { const e = rig.enemy(id); if (e && e.bag > 0) nearest = Math.min(nearest, Math.abs(e.x - rig.h.x)); return rig.aim({ moveX: 1 }); });
  assert.ok(nearest < 40, `got within ${Math.round(nearest)} px`);
});

test('two heroes over a poor link: a thief robs each of their own gold, and each gets their own back doubled', () => {
  const mission = flatMission();
  const heroes = ['h1', 'h2'].map((id) => ({ id, stats: testHeroStats('fletcher') }));
  const roller = pays();
  const session = createSession({ mission, heroes, link: { rateHz: 15, delayMs: 150, loss: 0.05 }, dropRoller: roller, seed: 5 });
  session.horde.setSpawning(false);
  const sides = heroes.map((h) => session.hero(h.id));
  const run = (s) => { for (let i = 0; i < s * 60; i++) session.step({}, DT); };
  run(0.5);
  drop(sides[0].debug, 750, 11);
  drop(sides[1].debug, 760, 4);
  const id = session.horde.spawnEnemy(ENEMY.THIEF, 800, GROUND);
  run(1.6);
  const lying = (side) => side.debug.pickups.filter((p) => p.kind === PICKUP.GOLD).reduce((n, p) => n + p.amount, 0);
  assert.deepEqual(sides.map(lying), [0, 0]);
  session.horde.hurt(id, 1e6, { by: 'h2' });
  run(1);
  assert.deepEqual(sides.map(lying), [22, 8], 'whoever caught it');
});

test('thief: one coin at a time, so that not even a poor link lets it leave with much more than fits in the bag', () => {
  const session = createSession({ mission: flatMission(), heroes: [{ id: 'h1', stats: testHeroStats('fletcher') }], link: { rateHz: 15, delayMs: 150 }, dropRoller: pays(), seed: 5 });
  session.horde.setSpawning(false);
  const { debug } = session.hero('h1');
  const run = (s) => { for (let i = 0; i < s * 60; i++) session.step({}, DT); };
  run(0.5);
  for (let i = 0; i < 20; i++) drop(debug, 900 + i, 1);
  session.horde.spawnEnemy(ENEMY.THIEF, 915, GROUND);
  run(3);
  const took = 20 - debug.pickups.length;
  assert.ok(took >= def.bag && took <= def.bag + 3, `it took ${took}`);
});
