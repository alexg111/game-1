// The Foundry over the same slow, late, lossy link as in sim-coop.test.js: two heroes finish every mission of it, and agree about the dead.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DT, ENEMY } from '../src/shared/contracts.js';
import { MISSIONS, MISSION_ORDER } from '../src/data/missions/index.js';
import { createSession } from '../src/sim/session.js';
import { botInput } from '../src/sim/bot.js';
import { dressed, finished } from './fixtures/heroes.js';

const PAIRS = [['reaver', 'fletcher'], ['warden', 'hexer']];
const PLAN = { leave: 'pendulum' }; // the part of the last boss that goes last: it does everything it can before that

MISSION_ORDER.filter((id) => MISSIONS[id].realm === 'foundry').forEach((id, n) => {
  test(`two heroes over a 15 Hz link with 150 ms delay and 5% loss finish ${id}, and every side counts the same deaths`, (t) => {
    const mission = MISSIONS[id];
    const heroes = PAIRS[n % 2].map((classId, i) => ({ id: `h${i + 1}`, stats: mission.type === 'belfry' ? finished(classId, mission.level + 1, 2) : dressed(classId, mission.level + 1) })); // nobody gets to the tower without a talent to their name
    const session = createSession({ mission, heroes, link: { rateHz: 15, delayMs: 150, loss: 0.05 }, seed: 4 }); // (one the last boss lives long enough in to do all it can)
    const sides = heroes.map((h) => session.hero(h.id));
    const views = sides.map((s) => s.view());
    const seen = sides.map(() => ({ wound: 0, boss: new Set(), marks: new Set(), broken: 0 }));
    for (let ticks = 0; sides.some((s) => !s.result()) && ticks < 16 * 3600; ticks++) {
      session.step({ h1: botInput(views[0], heroes[0].stats, PLAN), h2: botInput(views[1], heroes[1].stats, PLAN) }, DT);
      sides.forEach((side, i) => {
        const v = views[i] = side.view();
        for (const e of v.enemies) {
          seen[i].wound = Math.max(seen[i].wound, e.wound);
          if (e.type === ENEMY.ESCAPEMENT) { seen[i].boss.add(e.state); seen[i].broken |= e.broken; }
          assert.notEqual(e.type, ENEMY.PILE);
        }
        for (const a of v.areas) if (a.by === 'weight' || a.by === 'pendulum') seen[i].marks.add(a.by);
      });
    }
    for (let i = 0; i < 180; i++) session.step({}, DT); // let the last states arrive
    const results = sides.map((s) => s.result());
    const { counters } = session.horde.debug;
    t.diagnostic(`${id}, two heroes: ${results.map((r) => r && `${r.state} in ${(r.time / 60).toFixed(1)} min, ${r.kills} kills, ${r.downs} downs`).join('; ')}`);
    for (let i = 0; i < 2; i++) {
      assert.equal(results[i] && results[i].state, 'complete');
      assert.equal(sides[i].debug.totals.deathsSeen, counters.deaths, `hero ${i + 1} saw every death`);
      assert.ok(seen[i].wound > 0.4, `hero ${i + 1} saw one of them well on the way to being wound: ${seen[i].wound}`);
      if (mission.type !== 'belfry') continue;
      for (const state of ['strike', 'reach', 'swing', 'chime']) assert.ok(seen[i].boss.has(state), `hero ${i + 1} saw the Great Escapement ${state}: ${[...seen[i].boss]}`);
      assert.deepEqual([...seen[i].marks].sort(), ['pendulum', 'weight'], `hero ${i + 1} was warned of both`);
      assert.ok(seen[i].broken > 0 && seen[i].broken === seen[0].broken, `and both saw the same parts go: ${seen.map((s) => s.broken)}`);
    }
    assert.equal(counters.reports, sides[0].debug.reports.seq + sides[1].debug.reports.seq, 'every damage report was applied exactly once');
  });
});
