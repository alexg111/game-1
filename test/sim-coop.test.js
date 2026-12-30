// Co-op readiness, proven before any network exists: two heroes over a slow, late, lossy link.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DT, ENEMY } from '../src/shared/contracts.js';
import { TUNING } from '../src/data/tuning.js';
import { MISSIONS } from '../src/data/missions/index.js';
import { createSession, testHeroStats } from '../src/sim/session.js';
import { crowdNow } from '../src/sim/director.js';
import { botInput } from '../src/sim/bot.js';
import { defaultHeroStats } from '../src/game/stats.js';
import { dressed } from './fixtures/heroes.js';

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
    peak = Math.max(peak, crowdNow(session.horde.debug));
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
  const [solo, duo] = [TUNING.crowd.base, TUNING.crowd.base + TUNING.crowd.perExtraHero].map((n) => Math.round(n * TUNING.crowd.share));
  const pile = duo * TUNING.holdout.crowd;
  assert.ok(peak > solo + 1 && peak <= pile + 1, `two heroes raise the crowd cap from ${solo} to ${duo}, and to ${pile} in a hold-out (plus the champion): peak ${peak}`);
  assert.ok(results[0].kills + results[1].kills > 90);
  assert.notEqual(results[0].gold, results[1].gold, 'loot is rolled separately for each hero');
});

test('two heroes over the same poor link climb the Belfry, beat the Sexton in all three phases and break his bell', (t) => {
  const mission = MISSIONS['barrowfields-5'];
  const top = mission.zones.findIndex((z) => z.lock.enemy === ENEMY.SEXTON);
  const kit = (id) => dressed(id, 10);
  const heroes = [{ id: 'h1', stats: kit('fletcher') }, { id: 'h2', stats: kit('reaver') }];
  const session = createSession({ mission, heroes, link: { rateHz: 15, delayMs: 150, loss: 0.05 }, seed: 3 });
  const sides = heroes.map((h) => session.hero(h.id));
  const views = sides.map((s) => s.view());
  const seen = sides.map(() => ({ states: new Set(), graves: new Set(), earth: new Set(), ropes: 0, highest: 600, hp: 2 }));
  let ticks = 0;
  while (sides.some((s) => !s.result()) && ticks < 16 * 3600) {
    session.step({ h1: botInput(views[0], heroes[0].stats), h2: botInput(views[1], heroes[1].stats) }, DT);
    ticks++;
    sides.forEach((side, i) => {
      const v = views[i] = side.view();
      seen[i].highest = Math.min(seen[i].highest, v.heroes[0].y);
      for (const e of v.enemies) if (e.type === ENEMY.SEXTON) { seen[i].states.add(e.state); assert.ok(e.hp <= seen[i].hp + 1e-9, 'his health only goes one way'); seen[i].hp = e.hp; }
      for (const s of v.spawners) if (s.zone === top) seen[i].graves.add(s.id);
      for (const p of v.plots) seen[i].earth.add(p.id);
      if (seen[i].states.size) seen[i].ropes = v.traps.filter((p) => p.kind === 'rope').length;
    });
  }
  for (let i = 0; i < 180; i++) session.step({}, DT);
  const results = sides.map((s) => s.result());
  const { counters } = session.horde.debug;
  t.diagnostic(`Belfry, two heroes: ${results.map((r) => r && `${r.state} in ${(r.time / 60).toFixed(1)} min, ${r.kills} kills, ${r.downs} downs`).join('; ')}`);
  assert.ok(results.every((r) => r && r.state === 'complete'));
  for (let i = 0; i < 2; i++) {
    assert.ok(seen[i].highest <= mission.zones[top].floor, 'both reached the top');
    for (const state of ['throw', 'under', 'fuse', 'ring']) assert.ok(seen[i].states.has(state), `hero ${i + 1} saw him ${state}: ${[...seen[i].states].join(' ')}`);
    assert.equal(seen[i].graves.size, 4, 'and all four of his graves open');
    assert.ok(seen[i].earth.size > 2, 'and the earth he left');
    assert.equal(sides[i].debug.totals.deathsSeen, counters.deaths, 'and every death');
  }
  assert.deepEqual(seen[0].earth, seen[1].earth, 'the same for both');
  assert.equal(seen[0].ropes, seen[1].ropes);
  assert.equal(counters.reports, sides[0].debug.reports.seq + sides[1].debug.reports.seq, 'every damage report was applied exactly once');
});

test('a Hexer and a Warden over the same poor link: the storm, the banner, pins and taunts still leave one count of the dead', (t) => {
  const mission = MISSIONS['barrowfields-2'];
  const heroes = [{ id: 'h1', stats: defaultHeroStats('hexer', 5) }, { id: 'h2', stats: defaultHeroStats('warden', 5) }];
  Object.assign(heroes[1].stats, { taunt: 240, aura: { damage: 0.18, haste: 0.12, guard: 0.09 } });
  heroes[1].stats.primary.pin = 0.5;
  heroes[1].stats.perks.rally = { every: 1, mult: 1, healPct: 0.02 };
  const session = createSession({ mission, heroes, link: { rateHz: 15, delayMs: 150, loss: 0.05 }, seed: 4 });
  const sides = heroes.map((h) => session.hero(h.id));
  const views = sides.map((s) => s.view());
  const seen = sides.map(() => new Set());
  for (let ticks = 0; sides.some((s) => !s.result()) && ticks < 16 * 3600; ticks++) {
    session.step({ h1: botInput(views[0], heroes[0].stats), h2: botInput(views[1], heroes[1].stats) }, DT);
    sides.forEach((side, i) => { views[i] = side.view(); for (const a of [...views[i].areas, ...views[i].projectiles]) seen[i].add(a.kind); });
  }
  for (let i = 0; i < 180; i++) session.step({}, DT);
  const results = sides.map((s) => s.result());
  const { counters } = session.horde.debug;
  t.diagnostic(`Hexer and Warden: ${results.map((r) => r && `${r.state} in ${(r.time / 60).toFixed(1)} min, ${r.kills} kills, ${r.downs} downs`).join('; ')}`);
  for (let i = 0; i < 2; i++) {
    assert.equal(results[i].state, 'complete');
    assert.equal(sides[i].debug.totals.deathsSeen, counters.deaths, `hero ${i + 1} saw every death`);
    assert.ok(results[i].kills > 50, 'both did their share');
    for (const kind of ['cataclysm', 'banner']) assert.ok(seen[i].has(kind), `hero ${i + 1} saw the ${kind}`);
  }
  assert.equal(counters.reports, sides[0].debug.reports.seq + sides[1].debug.reports.seq, 'every damage report was applied exactly once');
});
