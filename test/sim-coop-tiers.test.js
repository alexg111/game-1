// A harder tier over the same slow, late, lossy link as in sim-coop.test.js: two heroes finish a mission of each kind, and agree about the
// dead and about both modifiers of every elite.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DT, SLOT } from '../src/shared/contracts.js';
import { createRng } from '../src/shared/rng.js';
import { MISSIONS } from '../src/data/missions/index.js';
import { createSession } from '../src/sim/session.js';
import { botInput } from '../src/sim/bot.js';
import { generateItem } from '../src/game/items.js';
import { computeHeroStats } from '../src/game/stats.js';
import { atTier } from '../src/game/tiers.js';

/** In rare gear of their own level: nobody gets as far as a harder tier in a starter weapon and nothing else. */
function dressed(classId, level) {
  const rng = createRng(level);
  const stash = Object.values(SLOT).map((slot) => ({ ...generateItem({ ilvl: level, classId, rng, slot, rarity: 2 }), uid: slot }));
  return computeHeroStats({ classId, level, xp: 0, talents: {}, equipped: Object.fromEntries(stash.map((i) => [i.uid, i.uid])) }, { stash });
}

for (const [id, tier, level, ...classes] of [['barrowfields-3', 2, 11, 'reaver', 'fletcher'], ['deepwarren-4', 3, 30, 'warden', 'hexer'], ['barrowfields-5', 3, 30, 'fletcher', 'warden'], ['siege-3', 2, 28, 'reaver', 'hexer']]) {
  test(`two heroes over a 15 Hz link with 150 ms delay and 5% loss finish ${id} at tier ${tier}, and every side sees the same elites and counts the same deaths`, (t) => {
    const mission = atTier(MISSIONS[id], tier, level);
    const heroes = classes.map((classId, i) => ({ id: `h${i + 1}`, stats: dressed(classId, level) }));
    const session = createSession({ mission, heroes, link: { rateHz: 15, delayMs: 150, loss: 0.05 }, seed: 5 });
    const sides = heroes.map((h) => session.hero(h.id));
    const views = sides.map((s) => s.view());
    const seen = sides.map(() => new Map()); // enemy id -> its modifiers, as each side has them
    const there = new Map(); // and as they are
    for (let ticks = 0; sides.some((s) => !s.result()) && ticks < 18 * 3600; ticks++) {
      session.step({ h1: botInput(views[0], heroes[0].stats), h2: botInput(views[1], heroes[1].stats) }, DT);
      for (const e of session.horde.debug.enemies) if (e.elite) there.set(e.id, `${e.elite}, ${e.elite2}`);
      sides.forEach((side, i) => { for (const e of (views[i] = side.view()).enemies) if (e.elite) seen[i].set(e.id, `${e.elite}, ${e.elite2}`); });
    }
    for (let i = 0; i < 180; i++) session.step({}, DT); // let the last states arrive
    const results = sides.map((s) => s.result());
    const { counters } = session.horde.debug;
    t.diagnostic(`${id} at tier ${tier}, two heroes: ${results.map((r) => r && `${r.state} in ${(r.time / 60).toFixed(1)} min, ${r.kills} kills, ${r.downs} downs`).join('; ')}; ${there.size} elites`);
    for (let i = 0; i < 2; i++) {
      assert.equal(results[i] && results[i].state, 'complete');
      assert.equal(results[i].tier, tier);
      assert.equal(sides[i].debug.totals.deathsSeen, counters.deaths, `hero ${i + 1} saw every death`);
      for (const [enemy, mods] of seen[i]) assert.equal(mods, there.get(enemy), `hero ${i + 1} saw both modifiers`);
      assert.ok(seen[i].size >= there.size * 0.8, `hero ${i + 1} saw nearly all of them: ${seen[i].size} of ${there.size}`);
    }
    if (mission.type !== 'vigil') assert.ok(there.size > 0 && [...there.values()].every((mods) => !/null/.test(mods)), 'and all of them have two');
    assert.equal(counters.reports, sides[0].debug.reports.seq + sides[1].debug.reports.seq, 'every damage report was applied exactly once');
  });
}
