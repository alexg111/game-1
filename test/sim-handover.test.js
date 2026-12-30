// The horde carries on when the device that ran it is gone: another takes it over from the last state it heard.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ENEMY, FX, MISSION_STATE } from '../src/shared/contracts.js';
import { MISSIONS } from '../src/data/missions/index.js';
import { TUNING } from '../src/data/tuning.js';
import { atTier } from '../src/game/tiers.js';
import { hurtHero } from '../src/sim/hero-body.js';
import { createCrew } from '../src/sim/partykit.js';
import { roundAt } from '../src/sim/rounds.js';
import { partyBot } from '../src/sim/party-bot.js';
import { testHeroStats } from '../src/sim/session.js';
import { arenaMission, flatMission, makeInput } from '../src/sim/testkit.js';
import { dressed, finished } from './fixtures/heroes.js';

const LINE = { delayMs: 60, jitterMs: 30 };
const pair = (id, { tier = 1, ...more } = {}) => {
  const mission = atTier(MISSIONS[id], tier, MISSIONS[id].level);
  const wearing = MISSIONS[id].level > 10 ? finished : dressed; // nobody gets that far without a talent to their name
  return createCrew({ mission, wire: LINE, heroes: ['fletcher', 'warden'].map((classId, i) => ({ id: `h${i + 1}`, stats: wearing(classId, MISSIONS[id].level + 2) })), ...more });
};
const bots = (c) => partyBot(c.view, c.stats);
const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a} and ${b}`);

/** Whoever has it gives the horde up; the other takes it. What it was as last heard, and what it is one tick later. */
function handOver(crew, to) {
  const next = crew.client(to);
  crew.host = to;
  crew.step(bots, 1); // it only looks round, and may hear of somebody new
  next.events.length = 0;
  crew.step(bots, 1);
  const before = structuredClone(next.side.horde()); // the last it has read of the other's, and what it went by
  // in a tower, whoever is a storey below every hero is forgotten, and that may be in this very tick
  const floors = [...new Set(crew.mission.zones.map((z) => z.floor))];
  const below = floors.length > 1 ? Math.max(...crew.clients.map((c) => c.ctx.hero.y)) + floors[0] - floors[1] - 2 * TUNING.tower.forget : Infinity;
  return { before: { ...before, enemies: before.enemies.filter((e) => e.y < below) }, after: structuredClone(crew.horde.debug.pub), events: next.events, zone: crew.mission.zones[before.zone] };
}

/** The horde after a handover is the horde before it, a tick on. */
function assertCarriesOn({ before, after, events, zone }, what) {
  const ids = (list) => list.map((e) => e.id);
  const still = after.enemies.filter((e) => ids(before.enemies).includes(e.id));
  assert.ok(still.length >= before.enemies.length - after.deaths.length, `${what}: everybody is still there`);
  for (const e of still) {
    const was = before.enemies.find((o) => o.id === e.id);
    near(e.wound, was.wound, 0.02, `${what}: how far it is wound`);
    for (const key of ['type', 'elite', 'elite2', 'champion', 'scale']) assert.equal(e[key], was[key], `${what}: ${was.type}'s ${key}`);
    const setsOff = e.type === ENEMY.TROLLEY && was.state !== 'charge' && e.state === 'charge'; // in this very tick
    assert.equal(e.atk, was.atk + (setsOff ? 1 : 0), `${what}: ${was.type}'s atk`);
    near(e.max, was.max, 0.06, `${what}: full health`);
    near(e.x, was.x, Math.max(14, Math.abs(was.vx) / 40, Math.abs(e.vx) / 40), `${what}: ${was.type} in state ${was.state} has not jumped`);
    assert.ok(e.hp <= was.hp + 0.06, `${what}: nobody got better`);
    assert.equal(e.broken & was.broken, was.broken, `${what}: nothing that was broken is whole`);
  }
  // the last grave of a zone may fall in this very tick: then its gate is open and the next zone's turn has come
  const cleared = after.zone === before.zone + 1 && after.spawners.filter((s) => s.zone === before.zone).every((s) => s.dead);
  assert.deepEqual(after.gates, before.gates.map((gate) => (cleared && gate.zone === before.zone ? { ...gate, open: true } : gate)), `${what}: the gates`);
  assert.deepEqual(ids(after.spawners), ids(before.spawners), `${what}: the graves, in order`);
  after.spawners.forEach((s, i) => { assert.ok(s.dead || !before.spawners[i].dead, `${what}: no grave opens again`); assert.ok(s.hp <= before.spawners[i].hp + 0.06); });
  const popped = after.deaths.some((d) => d.type === ENEMY.BALLOON); // in this very tick: then its basket is on its way down
  assert.deepEqual(ids(after.traps.filter((p) => !popped || p.kind !== 'basket')).filter((id) => !ids(before.traps).includes(id)), [], `${what}: no barrel comes back`);
  assert.deepEqual(after.shrines.map((s) => [s.id, s.gives]), before.shrines.map((s) => [s.id, s.gives]), `${what}: the shrines`);
  after.shrines.forEach((s, i) => assert.ok(s.left !== null || before.shrines[i].left === null, `${what}: no shrine blesses twice`)); // one may be touched in this very tick
  assert.equal(after.zone, before.zone + (cleared ? 1 : 0), `${what}: zone`);
  assert.equal(after.state, before.state, `${what}: state`);
  near(after.time, before.time, 0.06, `${what}: the clock`);
  if (cleared) return; // the next zone has a lock, a beat, a Toll and a first wave of its own
  if (before.objective.lock === 'holdout' && after.beat !== before.beat && after.objective.timeLeft === before.objective.timeLeft) return; // and a hold-out may begin in this very tick: its clock is still full, and its first wave on the way
  if (before.objective.lock === 'holdout' && Math.abs(roundAt(zone, after.objective.timeLeft).left - TUNING.holdout.rest) < 0.06) return; // or its wave has just been beaten: then its clock has gone forward to just before the next, or the end
  assert.equal(after.beat, before.beat, `${what}: beat`);
  assert.equal(after.objective.lock, before.objective.lock);
  if (before.objective.timeLeft !== null) near(after.objective.timeLeft, before.objective.timeLeft, 0.06, `${what}: how long is left`);
  if (before.tollIn !== null) near(after.tollIn, before.tollIn, 0.06, `${what}: the next Toll`);
  assert.equal(events.filter((e) => e.type === FX.SPAWN).length, 0, `${what}: nobody climbs out of the ground a second time`);
}

test('handover: every few seconds of every type of mission, the horde goes on as it was', () => {
  for (const [id, tier] of [['barrowfields-1', 1], ['barrowfields-2', 3], ['barrowfields-4', 1], ['deepwarren-2', 1], ['deepwarren-5', 1], ['foundry-3', 1], ['foundry-5', 1], ['siege-3', 1], ['siege-5', 1]]) {
    const crew = pair(id, { tier });
    let n = 0;
    let twice = 0; // elites with two modifiers that have been handed over
    for (; n < 14 && crew.horde.debug.state === MISSION_STATE.PLAYING; n++) {
      crew.run(6 + (n % 3), bots);
      if (crew.horde.debug.state !== MISSION_STATE.PLAYING) break;
      const swap = handOver(crew, crew.host === 'h1' ? 'h2' : 'h1');
      assertCarriesOn(swap, `${id} at ${Math.round(crew.ticks / 60)} s`);
      twice += swap.before.enemies.filter((e) => e.elite2).length;
    }
    assert.ok(n >= 10, `${id} lasted ${n} handovers`);
    assert.equal(twice > 0, tier > 1, `${id}: ${twice} elites with two modifiers`);
  }
});

for (const [id, seed] of [['barrowfields-1', 2], ['barrowfields-4', 3], ['barrowfields-5', 4], ['deepwarren-5', 5], ['foundry-5', 8], ['siege-5', 7]]) {
  test(`handover: ${id} is finished by two who swap the horde every 12 seconds`, (t) => {
    const crew = pair(id, { seed });
    let swaps = 0;
    const phases = new Set();
    for (let s = 0; s < 14 * 60 && crew.clients.some((c) => !c.side.result()); s++) {
      crew.run(1, bots);
      for (const e of crew.clients[0].view.enemies) if ([ENEMY.SEXTON, ENEMY.PITBOSS, ENEMY.ESCAPEMENT, ENEMY.BELLFOUNDER].includes(e.type)) phases.add(crew.horde.debug.zones[crew.horde.debug.zone].phase);
      if (s % 12 !== 11 || crew.horde.debug.state !== MISSION_STATE.PLAYING) continue;
      crew.host = crew.host === 'h1' ? 'h2' : 'h1';
      swaps += 1;
    }
    crew.run(2, bots);
    const [one, other] = crew.clients.map((c) => c.side.result());
    t.diagnostic(`${id}: ${one.state} in ${(one.time / 60).toFixed(1)} min with ${swaps} swaps; deaths seen ${crew.clients.map((c) => c.ctx.totals.deathsSeen).join(' and ')}; kills ${one.kills} and ${other.kills}`);
    assert.equal(one.state, 'complete');
    assert.equal(other.state, 'complete');
    // whoever has it sees a death at once, and the other a moment later: what was decided in the moment before a swap only one of them knows
    near(crew.clients[0].ctx.totals.deathsSeen, crew.clients[1].ctx.totals.deathsSeen, swaps, 'and they saw much the same deaths');
    assert.ok(swaps > 5);
    if (MISSIONS[id].type === 'belfry') assert.deepEqual([...phases].sort(), [0, 1, 2], 'through every phase of its keeper');
  });
}

test('handover: what has come down in the Pit Boss\'s room is down for whoever takes over, what is about to does, and his hands are as empty as they were', () => {
  const mission = MISSIONS['deepwarren-5'];
  const top = mission.zones.at(-1).floor;
  const last = { ...mission, groundY: top, platforms: mission.platforms.filter((p) => p.y < top), ramps: [], barrels: [], rails: [], beds: [], chests: [], shrines: [], zones: mission.zones.slice(4) };
  const crew = createCrew({ mission: last, heroes: ['h1', 'h2'].map((id) => ({ id, stats: { ...testHeroStats('fletcher'), maxHealth: 1e9 } })), wire: LINE });
  crew.run(2);
  crew.horde.debug.props[1].left = 0.02;
  const boss = () => crew.horde.debug.enemies.find((e) => e.type === ENEMY.PITBOSS);
  Object.assign(boss(), { broken: 1, x: 1290 });
  for (let i = 0; i < 300 && crew.horde.debug.props[3].left === null; i++) crew.step();
  assert.ok(crew.horde.debug.props[3].left > 0, 'he is at the next');
  const was = crew.clients.map((c) => c.view.props.map((p) => p.left));
  crew.run(1.4);
  assert.equal(was[0][1], 0);
  const { left } = crew.horde.debug.props[3];
  crew.host = 'h2';
  crew.run(0.1);
  const H = crew.horde.debug;
  near(H.props[3].left, left, 0.25, 'as near to coming down as it was');
  assert.deepEqual(H.props.map((p) => p.left === null), [true, false, true, false]);
  crew.run(1.6);
  for (const side of [crew.horde.debug, ...crew.clients.map((c) => c.ctx)]) {
    assert.deepEqual(side.mission.holes.map((h) => h.x0), [440, 1240], 'the holes');
    assert.deepEqual(side.level.ramps.map((r) => r.x), [500, 600, 1500, 1600], 'and the heaps');
  }
  boss().broken = 1;
  boss().x = 1000;
  crew.run(0.3);
  crew.host = 'h1';
  crew.run(0.1);
  assert.equal(boss().broken, 1);
  crew.run(4);
  assert.deepEqual(crew.horde.debug.props.map((p) => p.left !== null), [false, true, true, true], 'so off he goes for the next');
});

test('handover: every report counts once, whoever was in charge when it arrived', () => {
  const crew = createCrew({ heroes: ['h1', 'h2'].map((id) => ({ id, stats: testHeroStats('fletcher') })), quiet: true, wire: LINE });
  const [one, other] = crew.clients;
  crew.run(0.3);
  const id = crew.horde.spawnEnemy(ENEMY.BRUTE, 900, 600, { inert: true, hp: 100000 });
  crew.run(0.3);
  const shoot = (c) => (c === other ? makeInput({ fire: true, aimX: 900, aimY: 540 }) : null);
  for (let i = 0; i < 6; i++) {
    crew.run(1.5, shoot);
    crew.host = crew.host === 'h1' ? 'h2' : 'h1';
  }
  crew.run(1);
  const reports = other.ctx.reports.seq;
  const e = crew.horde.debug.byId.get(id);
  const each = (100000 - e.hp) / reports;
  const { damage } = other.stats.primary;
  assert.ok(reports > 20);
  near(each, damage * (1 - e.def.toughness), damage * 0.35, 'what each of them did, critical hits and all');
  assert.equal(crew.horde.debug.pub.applied.h2, reports, 'and the last is in');
  assert.equal(one.ctx.reports.seq, 0);
});

test('handover: a swing that has been seen is not seen again', () => {
  const crew = createCrew({ heroes: ['h1', 'h2'].map((id) => ({ id, stats: { ...testHeroStats('fletcher'), maxHealth: 1e6 } })), quiet: true, wire: LINE });
  crew.run(0.3);
  crew.horde.spawnEnemy(ENEMY.RUSHER, 440, 600, { hp: 1e6 });
  crew.run(3);
  const [one, other] = crew.clients;
  const before = [one, other].map((c) => c.ctx.totals.hurtBy.rusher || 0);
  assert.ok(before[0] + before[1] > 0, 'it swings');
  const wire = other.side.horde().enemies[0];
  crew.host = 'h2';
  crew.step();
  assert.equal(crew.horde.debug.enemies[0].atk, wire.atk);
});

test('handover: whoever takes over without ever having heard of a horde starts one', () => {
  const crew = createCrew({ mission: arenaMission(), heroes: [{ id: 'h1', stats: testHeroStats('fletcher') }], wire: LINE });
  const late = crew.join({ id: 'h2', stats: testHeroStats('fletcher') });
  crew.leave('h1', 'h2');
  crew.start(late);
  crew.run(1);
  assert.equal(late.view.spawners.length, 1);
  assert.equal(crew.horde.debug.state, MISSION_STATE.PLAYING);
});

test('handover: the one who had it and is back follows the one who has it now', () => {
  const crew = createCrew({ mission: arenaMission(), heroes: ['h1', 'h2'].map((id) => ({ id, stats: { ...testHeroStats('fletcher'), maxHealth: 1e6 } })), wire: LINE });
  crew.run(4);
  crew.host = 'h2';
  crew.run(4, (c) => makeInput({ fire: true, aimX: c.ctx.hero.x + 200, aimY: 560 }));
  const [one, other] = crew.clients;
  assert.equal(one.session.horde, null);
  assert.ok(other.session.horde);
  assert.ok(one.view.enemies.length > 0);
  crew.run(0.5);
  assert.equal(one.view.enemies.length, other.view.enemies.length);
  assert.equal(one.ctx.totals.deathsSeen, other.ctx.totals.deathsSeen);
});

test('handover: a mission that is over stays over', () => {
  const crew = createCrew({ mission: flatMission(), heroes: ['h1', 'h2'].map((id) => ({ id, stats: testHeroStats('fletcher') })), wire: LINE });
  crew.run(0.3);
  crew.clients[1].ctx.hero.x = 5790;
  crew.run(1, (c) => (c.id === 'h2' ? makeInput({ moveX: 1, aimX: 9999 }) : null));
  assert.equal(crew.horde.debug.state, MISSION_STATE.COMPLETE);
  crew.leave('h1', 'h2');
  crew.run(1);
  assert.equal(crew.horde.debug.state, MISSION_STATE.COMPLETE);
  assert.equal(crew.clients[0].side.result().state, 'complete');
});

test('handover: a host who leaves while somebody is down does not lose the mission for whoever is still up', () => {
  const crew = createCrew({ heroes: ['h1', 'h2', 'h3'].map((id) => ({ id, stats: testHeroStats('fletcher') })), quiet: true, wire: LINE });
  const [, up, fallen] = crew.clients;
  crew.run(0.5);
  Object.assign(fallen.ctx.hero, { hp: 1, invulnT: 0 });
  hurtHero(fallen.ctx, 10, fallen.ctx.hero.x - 10, 0);
  crew.run(0.5);
  assert.equal(fallen.ctx.hero.down, true);
  crew.leave('h1', 'h2');
  crew.run(0.5);
  assert.equal(crew.horde.debug.state, MISSION_STATE.PLAYING);
  assert.equal(up.side.result(), null);
  crew.run(3.5, (c) => (c === up ? makeInput({ interact: true, aimX: 9999 }) : null));
  assert.equal(fallen.ctx.hero.down, false, 'who can still be got up');
});

test('handover: the host leaves in the middle of the Escapement, over a slow line that drops things, and what was broken off it stays off', () => {
  const tower = MISSIONS['foundry-5'];
  const mission = { ...tower, platforms: tower.platforms.filter((p) => p.y <= tower.zones[3].floor), groundY: tower.zones[3].floor, zones: [{ ...tower.zones[3], spawners: [], lock: { type: 'holdout', seconds: 1 }, phases: undefined }, tower.zones[4]] };
  const crew = createCrew({ mission, wire: { delayMs: 150, loss: 0.05 }, heroes: ['fletcher', 'reaver', 'warden'].map((classId, i) => ({ id: `h${i + 1}`, stats: finished(classId, tower.level + 1, 2) })), seed: 3 });
  const boss = () => crew.client('h2').view.enemies.find((e) => e.type === ENEMY.ESCAPEMENT);
  for (let s = 0; s < 240 && !(boss() && boss().broken); s++) crew.run(0.5, bots);
  const { broken, hp } = boss();
  assert.ok(broken > 0, 'something came off it');
  crew.leave('h1', 'h2');
  crew.run(1, bots);
  assert.equal(boss().broken & broken, broken, 'with somebody else in charge');
  assert.ok(boss().hp <= hp);
  let seen = 0;
  for (let s = 0; s < 480 && crew.horde.debug.state === MISSION_STATE.PLAYING; s++) { crew.run(0.5, bots); if (boss()) { assert.equal(boss().broken & broken, broken); seen |= boss().broken; } }
  assert.equal(crew.horde.debug.state, MISSION_STATE.COMPLETE, 'and it is finished');
  assert.ok(seen !== 7, 'the last of them stays');
});

test('handover: the host leaves in the middle of the Sexton, over a slow line that drops things: his earth stays, and a rope that is gone stays gone', () => {
  const tower = MISSIONS['barrowfields-5'];
  const [below, top] = tower.zones.slice(3, 5);
  const mission = { ...tower, platforms: tower.platforms.filter((p) => p.y <= below.floor), groundY: below.floor, zones: [{ ...below, spawners: [], lock: { type: 'holdout', seconds: 1 }, phases: undefined }, top] };
  const crew = createCrew({ mission, wire: { delayMs: 150, loss: 0.05 }, heroes: ['fletcher', 'reaver', 'warden'].map((classId, i) => ({ id: `h${i + 1}`, stats: dressed(classId, tower.level + 1) })), seed: 4 });
  const view = () => crew.client('h2').view;
  const boss = () => view().enemies.find((e) => e.type === ENEMY.SEXTON);
  const ropes = () => view().traps.filter((p) => p.kind === 'rope').map((p) => p.x);
  for (let s = 0; s < 120 && !(boss() && boss().stateT > 0.5); s++) crew.run(0.5, bots);
  crew.horde.debug.traps.find((p) => p.kind === 'rope').state = 'fall';
  crew.horde.hurt(boss().id, boss().hp * 1e9); // as far as the next phase begins
  for (let s = 0; s < 120 && !(view().plots.length > 1 && boss().state === 'move'); s++) crew.run(0.5, bots);
  const { plots } = view();
  assert.ok(plots.length > 1);
  assert.deepEqual(ropes(), [mission.ropes[1].x]);
  crew.leave('h1', 'h2');
  crew.run(0.3, bots);
  assert.deepEqual(crew.client('h3').view.plots.slice(0, 2), plots.slice(0, 2), 'whoever was not in charge before or after sees it as well');
  assert.deepEqual(crew.horde.debug.plots.slice(0, 2), plots.slice(0, 2));
  assert.deepEqual(ropes(), [mission.ropes[1].x]);
  const ids = new Set(plots.map((p) => p.id));
  let fresh = 0;
  for (let s = 0; s < 480 && crew.horde.debug.state === MISSION_STATE.PLAYING; s++) {
    crew.run(0.5, bots);
    assert.ok(!ropes().includes(mission.ropes[0].x), 'it does not grow back');
    for (const p of view().plots) if (!ids.has(p.id)) { ids.add(p.id); fresh += 1; }
  }
  assert.ok(fresh > 0, 'and he goes on digging');
  assert.equal(crew.horde.debug.state, MISSION_STATE.COMPLETE, 'and it is finished');
});

test('handover: the host leaves with the Bellfounder up on his hoist, over a slow line that drops things: the bronze is where it was, a chain that is gone stays gone, and the tower is finished', () => {
  const tower = MISSIONS['siege-5'];
  const [below, top] = tower.zones.slice(3, 5);
  const mission = { ...tower, platforms: tower.platforms.filter((p) => p.y <= below.floor), groundY: below.floor, zones: [{ ...below, spawners: [], lock: { type: 'holdout', seconds: 1 }, phases: undefined }, ...tower.zones.slice(4)] };
  assert.equal(mission.zones[1], top);
  const crew = createCrew({ mission, wire: { delayMs: 150, loss: 0.05 }, heroes: ['fletcher', 'reaver', 'warden'].map((classId, i) => ({ id: `h${i + 1}`, stats: finished(classId, tower.level + 1, 2) })), seed: 3 });
  const seen = (id) => crew.client(id).view;
  const boss = () => seen('h2').enemies.find((e) => e.type === ENEMY.BELLFOUNDER);
  for (let s = 0; s < 480 && !(boss() && seen('h2').bronze && boss().broken); s++) crew.run(0.5, bots);
  const { broken } = boss();
  assert.ok(broken === 1 || broken === 2, 'one of his chains has gone');
  const began = crew.horde.debug.bronze.at;
  crew.leave('h1', 'h2');
  crew.run(0.3, bots);
  const shut = new Set();
  for (let s = 0; s < 960 && crew.horde.debug.state === MISSION_STATE.PLAYING; s++) {
    crew.run(0.25, bots);
    if (!boss()) continue;
    assert.equal(boss().broken, broken, 'and the other stays');
    near(crew.horde.debug.bronze.at, began, 0.02, 'it does not begin again');
    near(seen('h2').bronze.y, seen('h3').bronze.y, 6, 'and stands as high for both');
    for (const p of seen('h3').spawners) { assert.ok(p.dead || !shut.has(p.id), 'no tent opens again'); if (p.dead) shut.add(p.id); }
  }
  assert.ok(shut.size >= 4, `${shut.size} tents, all of them under it`);
  assert.equal(crew.horde.debug.state, MISSION_STATE.COMPLETE, 'and it is finished');
});

test('handover: whoever has been paid for is not paid for again', () => {
  const crew = createCrew({ heroes: ['h1', 'h2'].map((id) => ({ id, stats: testHeroStats('fletcher') })), quiet: true, wire: LINE });
  crew.run(0.3);
  const spawn = (type, x, opts) => crew.horde.debug.spawn(type, x, 600, { inert: true, ...opts }).id;
  const [pile, again, fresh] = [spawn(ENEMY.PILE, 900, { rewarded: false, pile: false }), spawn(ENEMY.RUSHER, 1000, { rewarded: false, pile: false }), spawn(ENEMY.RUSHER, 1100)];
  crew.run(0.3);
  crew.leave('h1', 'h2');
  crew.step();
  const { byId } = crew.horde.debug;
  assert.deepEqual([pile, again, fresh].map((id) => byId.get(id).rewarded), [false, false, true]);
  assert.deepEqual([again, fresh].map((id) => byId.get(id).canPile), [false, true]);
});
