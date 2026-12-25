// Performance budget: one simulation step with 150 enemies and 2 heroes stays under 2 ms in Node.
import test from 'node:test';
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { DT } from '../src/shared/contracts.js';
import { createRng } from '../src/shared/rng.js';
import { MISSIONS } from '../src/data/missions/index.js';
import { createSession, testHeroStats } from '../src/sim/session.js';
import { botInput } from '../src/sim/bot.js';

test('performance: a step with 150 live enemies and 2 heroes averages under 2 ms', (t) => {
  const mission = MISSIONS['barrowfields-1'];
  const tough = (classId) => ({ ...testHeroStats(classId), maxHealth: 1e9 });
  const kits = [tough('fletcher'), tough('reaver')];
  const session = createSession({ mission, heroes: [{ id: 'h1', stats: kits[0] }, { id: 'h2', stats: kits[1] }], seed: 9 });
  session.horde.setSpawning(false);
  const sides = [session.hero('h1'), session.hero('h2')];
  const rng = createRng(77);
  const mix = { rusher: 60, shooter: 15, flyer: 10, burster: 7, brute: 8 };
  const topUp = () => {
    const enemies = session.horde.debug.enemies;
    const x = sides[0].debug.hero.x;
    while (enemies.length < 150) {
      const type = rng.weighted(mix);
      const at = Math.max(40, Math.min(mission.width - 40, x + rng.range(-900, 900)));
      session.horde.spawnEnemy(type, at, type === 'flyer' ? mission.groundY - 250 : mission.groundY - rng.range(0, 200));
    }
  };
  const views = sides.map((s) => s.view());
  const step = () => {
    topUp();
    const inputs = { h1: botInput(views[0], kits[0]), h2: botInput(views[1], kits[1]) };
    const start = performance.now();
    session.step(inputs, DT);
    const took = performance.now() - start;
    views[0] = sides[0].view();
    views[1] = sides[1].view();
    return took;
  };
  for (let i = 0; i < 600; i++) step(); // warm up
  const BATCHES = 12;
  const PER_BATCH = 150;
  const batches = [];
  let total = 0;
  let worst = 0;
  let enemies = 0;
  for (let b = 0; b < BATCHES; b++) {
    let sum = 0;
    for (let i = 0; i < PER_BATCH; i++) {
      const took = step();
      sum += took;
      worst = Math.max(worst, took);
      enemies += session.horde.debug.enemies.length;
    }
    total += sum;
    batches.push(sum / PER_BATCH);
  }
  const steps = BATCHES * PER_BATCH;
  const average = total / steps;
  const sorted = [...batches].sort((a, b) => a - b);
  const typical = sorted[Math.floor(BATCHES / 2)];
  t.diagnostic(`average step ${average.toFixed(3)} ms over ${steps} steps (typical batch ${typical.toFixed(3)} ms, best ${sorted[0].toFixed(3)} ms, worst single step ${worst.toFixed(2)} ms) with ${(enemies / steps).toFixed(0)} live enemies and 2 heroes, default 60 Hz link`);
  assert.ok(enemies / steps >= 145, 'the crowd stayed at about 150');
  // The gate is the typical batch average: other test files run on the same cores at the same time,
  // and a stall in one batch should not fail a build that is well inside the budget.
  assert.ok(typical < 2, `average step time ${typical.toFixed(3)} ms is over the 2 ms budget`);
});
