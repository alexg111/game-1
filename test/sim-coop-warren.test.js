// Deepwarren over the same slow, late, lossy link as in sim-coop.test.js: two heroes finish every mission of it, and agree about the dead.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DT, ENEMY } from '../src/shared/contracts.js';
import { MISSIONS, MISSION_ORDER } from '../src/data/missions/index.js';
import { createSession } from '../src/sim/session.js';
import { botInput } from '../src/sim/bot.js';
import { dressed, finished } from './fixtures/heroes.js';

const PAIRS = [['fletcher', 'warden'], ['hexer', 'reaver']];
const PLAN = { leave: 'himself', roof: true }; // they go for what the last boss fights with, and wait for the cart he sends from the next

MISSION_ORDER.filter((id) => MISSIONS[id].realm === 'deepwarren').forEach((id, n) => {
  test(`two heroes over a 15 Hz link with 150 ms delay and 5% loss finish ${id}, and every side counts the same deaths`, (t) => {
    const mission = MISSIONS[id];
    const heroes = PAIRS[n % 2].map((classId, i) => ({ id: `h${i + 1}`, stats: (mission.type === 'belfry' ? dressed : finished)(classId, mission.level + 2, 2) })); // nobody gets that far in a starter weapon, and the last boss is to live long enough to do all he can
    const session = createSession({ mission, heroes, link: { rateHz: 15, delayMs: 150, loss: 0.05 }, seed: 3 });
    const sides = heroes.map((h) => session.hero(h.id));
    const views = sides.map((s) => s.view());
    const seen = sides.map(() => ({ gobs: new Set(), boss: new Set(), carts: new Set() }));
    for (let ticks = 0; sides.some((s) => !s.result()) && ticks < 16 * 3600; ticks++) {
      session.step({ h1: botInput(views[0], heroes[0].stats, PLAN), h2: botInput(views[1], heroes[1].stats, PLAN) }, DT);
      sides.forEach((side, i) => {
        const v = views[i] = side.view();
        for (const e of v.enemies) {
          if (e.type === ENEMY.RUSHER) seen[i].gobs.add(e.state);
          if (e.type === ENEMY.PITBOSS) seen[i].boss.add(e.state);
          assert.notEqual(e.type, ENEMY.PILE);
        }
        for (const s of v.shots) if (s.kind === 'cart') seen[i].carts.add(s.id);
      });
    }
    for (let i = 0; i < 180; i++) session.step({}, DT); // let the last states arrive
    const results = sides.map((s) => s.result());
    const { counters } = session.horde.debug;
    t.diagnostic(`${id}, two heroes: ${results.map((r) => r && `${r.state} in ${(r.time / 60).toFixed(1)} min, ${r.kills} kills, ${r.downs} downs`).join('; ')}`);
    for (let i = 0; i < 2; i++) {
      assert.equal(results[i] && results[i].state, 'complete');
      assert.equal(sides[i].debug.totals.deathsSeen, counters.deaths, `hero ${i + 1} saw every death`);
      for (const state of ['cling', 'hang']) assert.ok(seen[i].gobs.has(state), `hero ${i + 1} saw them ${state}: ${[...seen[i].gobs]}`);
      if (mission.type !== 'belfry') continue;
      for (const state of ['cart', 'wrench', 'leap', 'cling', 'hang', 'whistle']) assert.ok(seen[i].boss.has(state), `hero ${i + 1} saw the Pit Boss ${state}: ${[...seen[i].boss]}`);
      assert.ok(seen[i].carts.size > 0);
      assert.ok(views[i].props.some((p) => p.left === 0), 'some of the roof is down');
      assert.deepEqual(views[i].props.map((p) => p.left), session.horde.debug.props.map((p) => p.left), `hero ${i + 1} has the same of it down`);
      assert.deepEqual([views[i].mission.holes, views[i].mission.ramps], [session.horde.debug.mission.holes, session.horde.debug.mission.ramps], 'and the same room to show for it');
    }
    assert.equal(counters.reports, sides[0].debug.reports.seq + sides[1].debug.reports.seq, 'every damage report was applied exactly once');
  });
});
