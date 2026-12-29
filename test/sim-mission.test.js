// The first mission: its data, and a whole run by one bot hero.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DT, ENEMY, LIGHT, VIEW_W } from '../src/shared/contracts.js';
import { TUNING } from '../src/data/tuning.js';
import { MISSIONS } from '../src/data/missions/index.js';
import barrowfields1 from '../src/data/missions/barrowfields-1.js';
import { createSession, testHeroStats } from '../src/sim/session.js';
import { crowdNow } from '../src/sim/director.js';
import { botInput } from '../src/sim/bot.js';

test('barrowfields-1: a March of about 9,000 px with three zones of 2, 3 and 3 spawners', () => {
  const m = MISSIONS['barrowfields-1'];
  assert.equal(m, barrowfields1);
  assert.equal(m.id, 'barrowfields-1');
  assert.equal(m.type, 'march');
  assert.equal(m.realm, 'barrowfields');
  assert.equal(m.faction, 'risen');
  assert.equal(m.level, 1);
  assert.ok(m.width >= 8500 && m.width <= 9500, `about 9,000 px wide: ${m.width}`);
  assert.deepEqual(m.zones.map((z) => z.spawners.length), [2, 3, 3]);
  assert.ok(m.name.length > 3 && m.intro.length > 20 && m.intro.length < 220, 'a name and a one or two sentence intro');
  assert.equal(m.stars.length, 3);
  assert.ok(m.stars[0] > 0 && m.stars[0] < m.stars[1] && m.stars[1] < m.stars[2]);
  assert.equal(typeof m.decor.theme, 'string');
  assert.equal(typeof m.decor.seed, 'number');
});

test('every mission is drawn at an hour the renderer knows', () => {
  for (const m of Object.values(MISSIONS)) assert.ok(Object.values(LIGHT).includes(m.decor.light), `${m.id}: ${m.decor.light}`);
  assert.equal(barrowfields1.decor.light, LIGHT.AFTERNOON);
});

test('barrowfields-1: zones run left to right without gaps, and everything sits inside the level', () => {
  const m = MISSIONS['barrowfields-1'];
  assert.equal(m.zones[0].x0, 0);
  for (let i = 1; i < m.zones.length; i++) assert.equal(m.zones[i].x0, m.zones[i - 1].x1, 'each zone starts at the gate before it');
  const lastGate = m.zones[m.zones.length - 1].x1;
  assert.ok(m.start.x > 0 && m.start.x < m.zones[0].x1);
  assert.ok(m.end.x > lastGate && m.end.x < m.width, 'the end lies past the last gate');
  for (const p of m.platforms) {
    assert.ok(p.x >= 0 && p.x + p.w <= m.width && p.w > 0 && p.h > 0, 'platform inside the level');
    assert.ok(p.y < m.groundY && p.y > m.groundY - 520, 'platform above the ground and within reach');
    if (!p.oneWay) assert.ok(m.groundY - p.y <= 130 || p.y + p.h < m.groundY - 60, 'solid blocks on the ground are low enough for the horde to climb');
    for (const z of m.zones) assert.ok(!(p.x < z.x1 + 30 && p.x + p.w > z.x1 - 30), 'nothing is built across a gate');
  }
  for (const z of m.zones) {
    assert.ok(z.tollSize >= 6);
    const total = Object.values(z.mix).reduce((a, b) => a + b, 0);
    assert.ok(total > 0);
    for (const type of Object.keys(z.mix)) assert.ok(Object.values(ENEMY).includes(type) && type !== ENEMY.PILE, `mix lists a real behaviour: ${type}`);
    assert.ok(z.mix.rusher / total >= 0.5, 'mostly rushers');
    for (const s of z.spawners) {
      assert.ok(s.x > z.x0 + 100 && s.x < z.x1 - 100, 'spawner inside its zone');
      const onGround = s.y === m.groundY;
      const onPlatform = m.platforms.some((p) => p.y === s.y && s.x - 42 >= p.x && s.x + 42 <= p.x + p.w);
      assert.ok(onGround || onPlatform, `spawner at ${s.x},${s.y} rests on the ground or wholly on a platform`);
    }
  }
});

test('barrowfields-1: platforms give real vertical play', () => {
  const m = MISSIONS['barrowfields-1'];
  const oneWay = m.platforms.filter((p) => p.oneWay);
  const solid = m.platforms.filter((p) => !p.oneWay);
  assert.ok(oneWay.length >= 8, `one-way platforms: ${oneWay.length}`);
  assert.ok(solid.length >= 4, `solid blocks: ${solid.length}`);
  const heights = new Set(oneWay.map((p) => m.groundY - p.y));
  assert.ok(Math.max(...heights) >= 220, 'at least two tiers of height');
  const raised = m.zones.flatMap((z) => z.spawners).filter((s) => s.y < m.groundY);
  assert.ok(raised.length >= 2, 'some spawners sit up on platforms');
  for (const z of m.zones) {
    const inZone = m.platforms.filter((p) => p.x >= z.x0 && p.x < z.x1);
    assert.ok(inZone.length >= 4, 'every zone has platforms');
  }
});

test('barrowfields-1: each zone has its own lock: the graves, then a holdout, then a named champion', () => {
  const m = MISSIONS['barrowfields-1'];
  assert.deepEqual(m.zones.map((z) => z.lock.type), ['graves', 'holdout', 'slay']);
  assert.ok(m.zones[1].lock.seconds >= 30, 'the holdout lasts a while');
  const slay = m.zones[2].lock;
  assert.equal(slay.enemy, ENEMY.BRUTE);
  assert.equal(slay.elite, null);
  assert.ok(slay.healthMult > 1, 'tougher than its kind');
  assert.equal(slay.name, 'the Barrow Giant');
});

// One seed, so this is a check that the mission can be finished and stays a horde, not a pacing measurement.
// Over 32 seeds the bot takes about 2.9 to 4.7 minutes: see docs/decisions-sim.md, 3 and 4.
test('a bot hero completes barrowfields-1 in between 3 and 12 simulated minutes, against a horde', (t) => {
  const mission = MISSIONS['barrowfields-1'];
  // a new character: level 1, the starter shortbow and firepot
  const fresh = testHeroStats('fletcher');
  const session = createSession({ mission, heroes: [{ id: 'h1', stats: fresh }], seed: 5 });
  const side = session.hero('h1');
  let view = side.view();
  const cap = Math.round(TUNING.crowd.base * TUNING.crowd.share * mission.crowd);
  const pile = Math.round(TUNING.crowd.base * TUNING.crowd.share * mission.crowd * TUNING.holdout.crowd); // and in the hold-out
  const crowded = Math.round(cap * 0.4); // "a crowd": two fifths of the cap alive at once
  let peak = 0;
  let crowdTicks = 0;
  let idle = 0;
  let longestIdle = 0;
  let lastWalk = 0;
  let ticks = 0;
  const zoneDone = [];
  const limit = 12 * 60 * 60;
  while (!side.result() && ticks < limit) {
    session.step({ h1: botInput(view, fresh) }, DT);
    view = side.view();
    ticks++;
    peak = Math.max(peak, crowdNow(session.horde.debug));
    if (view.enemies.length >= crowded) crowdTicks++;
    const me = view.heroes[0];
    const target = view.enemies.some((e) => Math.abs(e.x - me.x) < VIEW_W / 2) || view.spawners.some((s) => !s.dead && Math.abs(s.x - me.x) < VIEW_W / 2);
    const gatesOpen = view.gates.filter((g) => g.open).length;
    while (zoneDone.length < gatesOpen) zoneDone.push(view.t);
    if (gatesOpen === view.gates.length) {
      lastWalk++; // every gate is open: what is left is the walk to the bell
    } else {
      idle = target || me.down ? 0 : idle + 1;
      longestIdle = Math.max(longestIdle, idle);
    }
  }
  const result = side.result();
  assert.ok(result, `the run ended inside 12 minutes (at ${(ticks / 3600).toFixed(1)} min the hero was at x=${Math.round(view.heroes[0].x)}, zone ${view.hud.objective.zone})`);
  const minutes = result.time / 60;
  t.diagnostic(`bot run: ${result.state} in ${minutes.toFixed(2)} min, ${result.kills} kills, ${result.gold} gold, score ${result.score}, ${result.stars} stars, ${result.downs} downs, Fervor peak ${result.fervorPeak}`);
  t.diagnostic(`zones cleared at ${zoneDone.map((s) => `${(s / 60).toFixed(2)} min`).join(', ')}; the walk to the bell took ${(lastWalk / 60).toFixed(1)} s`);
  t.diagnostic(`crowd: peak ${peak} enemies, ${(crowdTicks / ticks * 100).toFixed(0)}% of the run with ${crowded} or more alive; longest spell with nothing on screen to shoot ${(longestIdle / 60).toFixed(1)} s`);
  assert.equal(result.state, 'complete');
  assert.ok(minutes >= 3 && minutes <= 12, `finished in ${minutes.toFixed(2)} minutes`);
  assert.ok(peak >= cap * 0.75 && peak <= pile + 1 + 1e-6, `a horde, capped at ${cap} for one hero, and ${pile} in the hold-out (plus the champion): peak ${peak}`);
  assert.ok(crowdTicks / ticks > 0.3, 'a horde, not a trickle');
  assert.ok(longestIdle / 60 <= 12, `never more than about 10 seconds without something to shoot while a gate is shut: ${(longestIdle / 60).toFixed(1)} s`);
  assert.ok(lastWalk / 60 <= 90, 'and mopping up and walking to the bell does not drag on');
  assert.ok(result.kills > 80, `a mission's worth of them: ${result.kills} kills`);
  assert.ok(result.stars >= 1, 'a finished run earns a star');
  assert.equal(result.missionId, 'barrowfields-1');
});
