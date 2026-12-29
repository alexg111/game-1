// How a Toll arrives: the same number of them whoever they are, and each faction in its own way (FACTIONS.toll).
import test from 'node:test';
import assert from 'node:assert/strict';
import { BEAT, ENEMY } from '../src/shared/contracts.js';
import { TUNING } from '../src/data/tuning.js';
import { FACTIONS } from '../src/data/enemies.js';
import { crowdNow } from '../src/sim/director.js';
import { arenaMission, createRig } from '../src/sim/testkit.js';
import { testHeroStats } from '../src/sim/session.js';

const GROUND = 600;
const D = TUNING.director;
const HERO = 2800;
const tank = () => ({ ...testHeroStats('fletcher'), maxHealth: 1e9 });

/** Everybody who came with the first `tolls` Tolls, in the order they came, with the moment they did. */
function wave(over, { tolls = 1, tollSize = 12 } = {}) {
  const rig = createRig({ mission: arenaMission({ spawners: [{ x: 400, y: GROUND }], gateX: 5600, width: 6000, tollSize, crowd: 1 / TUNING.crowd.share, ...over }), stats: tank(), quiet: false });
  const came = [];
  const known = new Set();
  let toll = 0;
  let last = BEAT.BUILD;
  for (let i = 0; i < 60 * 150 && toll <= tolls; i++) {
    rig.place(HERO);
    rig.step();
    const { beat } = rig.H.director;
    if (beat !== last) { last = beat; if (beat === BEAT.TOLL) toll += 1; }
    if (toll > tolls || (beat === BEAT.BREATHER && toll === tolls)) break;
    for (const e of [...rig.H.enemies]) {
      if (!known.has(e.id)) { known.add(e.id); if (e.from === 'toll') came.push({ t: rig.H.t, x: e.bornX, type: e.type, state: e.bornState, shield: e.shield, toll }); }
      if (e.from !== 'toll' || beat !== BEAT.TOLL) rig.horde.hurt(e.id, 1e9, { cause: 'blast' }); // nobody else about: the wave has the crowd to itself
    }
  }
  return came;
}
const side = (e) => Math.sign(e.x - HERO);

test('tolls: every faction has a way of its own, and rings in as many as any other', () => {
  const ways = Object.values(FACTIONS).map((f) => f.toll.way);
  assert.equal(new Set(ways).size, ways.length);
  for (const faction of Object.keys(FACTIONS)) assert.equal(wave({ faction }).length, 12, faction);
});

test('tolls, the Risen: most of them climb out of the fresh earth there is near the hero; with none there, from both sides', () => {
  const plots = [{ x: HERO - 500, w: 160, y: GROUND }, { x: HERO + 250, w: 200, y: GROUND }, { x: 400, w: 300, y: GROUND }];
  const came = wave({ plots }, { tollSize: 18 });
  const out = came.filter((e) => e.state === 'spawn');
  assert.ok(out.length >= 6 && out.length <= 16, `${out.length} of ${came.length}`);
  for (const e of out) assert.ok(plots.slice(0, 2).some((p) => e.x > p.x && e.x < p.x + p.w), `${e.x}`);
  const elsewhere = wave({ plots: plots.slice(2) });
  assert.ok(elsewhere.every((e) => e.state === 'move'), 'the plot by the road is too far off');
  assert.equal(elsewhere.filter((e) => side(e) < 0).length, 6);
});

test('tolls, the Warren-folk: most of those on foot come along the roof', () => {
  const came = wave({ faction: 'warren', roof: 470 }, { tollSize: 18 });
  const above = came.filter((e) => e.state === 'cling').length / came.length;
  assert.ok(above > 0.5 && above < 0.95, `${above}`);
});

test('tolls, the Clockwork Host: a procession, from one side, one after another; the next comes from the other', () => {
  const came = wave({ faction: 'clockwork' }, { tolls: 2 });
  for (const toll of [1, 2]) {
    const its = came.filter((e) => e.toll === toll);
    assert.equal(its.length, 12);
    assert.equal(new Set(its.map(side)).size, 1, `Toll ${toll}`);
    const gaps = its.slice(1).map((e, i) => e.t - its[i].t);
    assert.ok(Math.max(...gaps) - Math.min(...gaps) < 0.05, `evenly: ${gaps.map((g) => g.toFixed(2))}`);
  }
  assert.notEqual(side(came[0]), side(came.at(-1)));
});

test('tolls, the Standing Army: in ranks, by turns from either side, with the doors in front', () => {
  const { ranks, pause, doors } = FACTIONS.army.toll;
  const came = wave({ faction: 'army', mix: { rusher: 3, shooter: 7 } });
  const size = came.length / ranks;
  for (let r = 0; r < ranks; r++) {
    const rank = came.slice(r * size, (r + 1) * size);
    assert.ok(rank.at(-1).t - rank[0].t < 0.5, 'all at once');
    assert.equal(new Set(rank.map(side)).size, 1, 'from one side');
    if (r) assert.notEqual(side(rank[0]), side(came[(r - 1) * size]));
    if (r) assert.ok(rank[0].t - came[r * size - 1].t >= pause - 0.05);
    const front = rank.filter((e) => e.shield);
    assert.ok(front.length >= size * doors && front.every((e) => e.type === ENEMY.RUSHER), `${front.length} doors`);
    const behind = rank.filter((e) => e.type === ENEMY.SHOOTER);
    for (const b of behind) assert.ok(front.every((f) => Math.abs(f.x - HERO) < Math.abs(b.x - HERO)), 'and whoever throws, behind them');
  }
});

test('hounds come in from the sides five at a time, and the crowd is no larger for it', () => {
  const rig = createRig({ mission: arenaMission({ spawners: [{ x: 400, y: GROUND }], gateX: 5600, width: 6000, tollSize: 12, mix: { hound: 1 } }), stats: tank(), quiet: false });
  let most = 0;
  const born = new Map();
  rig.run(45, () => {
    rig.place(HERO);
    most = Math.max(most, crowdNow(rig.H));
    for (const e of rig.H.enemies) if (e.from === 'trickle' && !born.has(e.id)) born.set(e.id, Math.round(rig.H.t * 60));
    return null;
  });
  assert.ok(most <= TUNING.crowd.base, `${most}`);
  const together = [...born.values()].reduce((n, t) => n.set(t, (n.get(t) || 0) + 1), new Map());
  assert.equal(together.values().next().value, TUNING.swarm.pack);
});
