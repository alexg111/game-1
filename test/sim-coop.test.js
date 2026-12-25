// Co-op readiness, proven before any network exists: two heroes over a slow, late, lossy link.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DT } from '../src/shared/contracts.js';
import { TUNING } from '../src/data/tuning.js';
import { MISSIONS } from '../src/data/missions/index.js';
import { createSession, testHeroStats } from '../src/sim/session.js';
import { botInput } from '../src/sim/bot.js';

test('two heroes over a 15 Hz link with 150 ms delay and 5% loss both finish, and every side counts the same deaths', (t) => {
  const mission = MISSIONS['barrowfields-1'];
  const heroes = [{ id: 'h1', stats: testHeroStats('fletcher') }, { id: 'h2', stats: testHeroStats('fletcher') }];
  const session = createSession({ mission, heroes, link: { rateHz: 15, delayMs: 150, loss: 0.05 }, seed: 2 });
  const sides = heroes.map((h) => session.hero(h.id));
  const views = sides.map((s) => s.view());
  let ticks = 0;
  let peak = 0;
  const limit = 14 * 60 * 60;
  while (sides.some((s) => !s.result()) && ticks < limit) {
    session.step({ h1: botInput(views[0], heroes[0].stats), h2: botInput(views[1], heroes[1].stats) }, DT);
    views[0] = sides[0].view();
    views[1] = sides[1].view();
    peak = Math.max(peak, session.horde.debug.enemies.length);
    ticks++;
  }
  for (let i = 0; i < 180; i++) session.step({}, DT); // let the last states arrive
  const results = sides.map((s) => s.result());
  assert.ok(results[0] && results[1], `both hero sides saw the mission end (${(ticks / 3600).toFixed(1)} min in, heroes at x=${views.map((v) => Math.round(v.heroes[0].x))})`);
  const counters = session.horde.debug.counters;
  t.diagnostic(`two-hero run: ${results[0].state} in ${(results[0].time / 60).toFixed(2)} min; horde deaths ${counters.deaths}; seen by h1 ${sides[0].debug.totals.deathsSeen}, by h2 ${sides[1].debug.totals.deathsSeen}`);
  t.diagnostic(`kills h1 ${results[0].kills}, h2 ${results[1].kills}; downs ${results[0].downs} and ${results[1].downs}; peak crowd ${peak}; reports sent ${sides[0].debug.reports.seq + sides[1].debug.reports.seq}, applied ${counters.reports}`);
  assert.equal(results[0].state, 'complete');
  assert.equal(results[1].state, 'complete');
  for (const side of sides) assert.equal(side.debug.hero.out, false, 'neither hero ran out of second winds');
  assert.equal(sides[0].debug.totals.deathsSeen, counters.deaths, 'hero 1 saw every death the horde side decided');
  assert.equal(sides[1].debug.totals.deathsSeen, counters.deaths, 'so did hero 2');
  assert.equal(counters.reports, sides[0].debug.reports.seq + sides[1].debug.reports.seq, 'every damage report was applied exactly once');
  const solo = TUNING.crowd.base;
  const duo = solo + TUNING.crowd.perExtraHero;
  assert.ok(peak > solo + 1 && peak <= duo + 1, `two heroes raise the crowd cap from ${solo} to ${duo} (plus the champion): peak ${peak}`);
  assert.ok(results[0].kills + results[1].kills > 300);
  assert.notEqual(results[0].gold, results[1].gold, 'loot is rolled separately for each hero');
});
