// The Long Siege over the same slow, late, lossy link as in sim-coop.test.js: two heroes finish every mission of it, and agree about the dead.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DT, ENEMY } from '../src/shared/contracts.js';
import { MISSIONS, MISSION_ORDER } from '../src/data/missions/index.js';
import { createSession } from '../src/sim/session.js';
import { botInput } from '../src/sim/bot.js';
import { dressed, finished } from './fixtures/heroes.js';

const PAIRS = [['reaver', 'fletcher'], ['warden', 'hexer']];

MISSION_ORDER.filter((id) => MISSIONS[id].realm === 'siege').forEach((id, n) => {
  test(`two heroes over a 15 Hz link with 150 ms delay and 5% loss finish ${id}, and every side counts the same deaths`, (t) => {
    const mission = MISSIONS[id];
    const heroes = PAIRS[n % 2].map((classId, i) => ({ id: `h${i + 1}`, stats: mission.type === 'belfry' ? dressed(classId, mission.level + 1, { rarity: 3 }) : finished(classId, mission.level + 1, 2) })); // (the last boss is to live long enough to do all he can)
    const session = createSession({ mission, heroes, link: { rateHz: 15, delayMs: 150, loss: 0.05 }, seed: 4 });
    const sides = heroes.map((h) => session.hero(h.id));
    const views = sides.map((s) => s.view());
    const seen = sides.map(() => ({ shields: 0, boss: new Set(), marks: new Set(), bells: 0, broken: new Set(), up: 0 }));
    let apart = 0; // px between the bronze as the one sees it and as the other does
    for (let ticks = 0; sides.some((s) => !s.result()) && ticks < 16 * 3600; ticks++) {
      session.step({ h1: botInput(views[0], heroes[0].stats), h2: botInput(views[1], heroes[1].stats) }, DT);
      sides.forEach((side, i) => {
        const v = views[i] = side.view();
        for (const e of v.enemies) {
          if (e.type === ENEMY.RUSHER && e.shield && !e.elite) seen[i].shields += 1;
          if (e.type === ENEMY.BELLFOUNDER) { seen[i].boss.add(e.state); if (v.bronze) seen[i].broken.add(e.broken); }
          assert.notEqual(e.type, ENEMY.PILE);
        }
        for (const a of v.areas) if (a.kind === 'telegraph' && a.by) seen[i].marks.add(a.by);
        if (v.bronze) seen[i].up = Math.max(seen[i].up, v.bronze.floor - v.bronze.y);
        seen[i].bells = Math.max(seen[i].bells, v.traps.filter((p) => p.kind === 'muster').length);
      });
      if (views.every((v) => v.bronze && !v.bronze.sets)) apart = Math.max(apart, Math.abs(views[0].bronze.y - views[1].bronze.y));
    }
    for (let i = 0; i < 600; i++) session.step({}, DT); // let the last fires burn out, and the last states arrive
    const results = sides.map((s) => s.result());
    const { counters } = session.horde.debug;
    t.diagnostic(`${id}, two heroes: ${results.map((r) => r && `${r.state} in ${(r.time / 60).toFixed(1)} min, ${r.kills} kills, ${r.downs} downs`).join('; ')}`);
    for (let i = 0; i < 2; i++) {
      assert.equal(results[i] && results[i].state, 'complete');
      assert.equal(sides[i].debug.totals.deathsSeen, counters.deaths, `hero ${i + 1} saw every death`);
      assert.ok(seen[i].shields > 0 && seen[i].marks.has('lob'), `hero ${i + 1} saw a shield, and where a loaf would land`);
      if (mission.type !== 'belfry') continue;
      for (const state of ['pour', 'peal', 'muster', 'tip']) assert.ok(seen[i].boss.has(state), `hero ${i + 1} saw the Bellfounder ${state}: ${[...seen[i].boss]}`);
      assert.deepEqual([...seen[i].marks].sort(), ['bell', 'lob', 'pour'], `hero ${i + 1} was warned of all of it`);
      assert.ok(seen[i].bells >= 2, `hero ${i + 1} saw his small bells`);
      assert.ok(seen[i].up > 60 && apart < 8, `the bronze came up to ${seen[i].up} px, and never ${apart} px higher for the one than for the other`);
      assert.deepEqual([...seen[i].broken].filter(Boolean), [...seen[0].broken].filter(Boolean), 'the same chain went for both');
      assert.ok(seen[i].broken.size > 1);
      assert.equal(views[i].bronze.y, views[i].bronze.floor, 'and there is a floor again');
    }
    assert.equal(counters.reports, sides[0].debug.reports.seq + sides[1].debug.reports.seq, 'every damage report was applied exactly once');
  });
});
