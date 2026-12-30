// A hold-out has a fixed number of waves. The next comes when its time does, or as soon as the last is beaten, whichever is sooner.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FX, PICKUP } from '../src/shared/contracts.js';
import { TUNING } from '../src/data/tuning.js';
import { MISSIONS } from '../src/data/missions/index.js';
import { crowdCap } from '../src/sim/director.js';
import { roundAt } from '../src/sim/rounds.js';
import { createCrew } from '../src/sim/partykit.js';
import { createRig, flatMission, makeInput } from '../src/sim/testkit.js';
import { testHeroStats } from '../src/sim/session.js';

const GROUND = 600;
const HERO = 2500;
const P = TUNING.holdout;
const WAVE = Math.round(15 * P.whole * TUNING.crowd.share);
const tank = () => ({ ...testHeroStats('fletcher'), maxHealth: 1e9 });
/** Four waves of eleven on a long flat road, with the hero in the middle of it. */
const start = (over = {}) => createRig({
  mission: flatMission({ zones: [{ x0: 0, x1: 5600, spawners: [], mix: { rusher: 1 }, tollSize: 15, lock: { type: 'holdout', seconds: 4 * P.round }, ...over }], start: { x: HERO } }),
  stats: tank(), quiet: false,
});
const came = (rig) => rig.H.enemies.filter((e) => e.wave).length;
/** Play until the gate opens. `kill`: whoever turns up is dead a second later. Returns the seconds it took, and everybody who came. */
function play(rig, kill) {
  const all = new Map();
  let t = 0;
  while (!rig.H.gates[0].open && t < 200) {
    rig.place(HERO).step();
    t += 1 / 60;
    for (const e of [...rig.H.enemies]) {
      if (!all.has(e.id)) all.set(e.id, { t, from: e.from });
      if (kill && t - all.get(e.id).t > 1) rig.horde.hurt(e.id, 1e9, { cause: 'blast' }); // (nothing gets up again after a blast)
    }
  }
  return { t, all: [...all.values()] };
}

test('rounds: where a hold-out is follows from its clock', () => {
  const zone = { lock: { seconds: 60 }, round: 20, phases: [{ from: 40, round: 10 }] };
  assert.deepEqual(roundAt(zone, 60), { wave: 1, waves: 4, since: 0, left: 20 });
  assert.deepEqual(roundAt(zone, 45), { wave: 1, waves: 4, since: 15, left: 5 });
  assert.deepEqual(roundAt(zone, 40), { wave: 2, waves: 4, since: 0, left: 20 });
  assert.deepEqual(roundAt(zone, 12), { wave: 3, waves: 4, since: 8, left: 2 });
  assert.deepEqual(roundAt(zone, 0), { wave: 4, waves: 4, since: 10, left: 0 });
  assert.equal(roundAt({ lock: { seconds: 5 * P.round } }, 0).waves, 5, 'the usual length, if the zone does not say');
});

test('rounds: every hold-out there is has a whole number of them, and a new watch begins with one', () => {
  for (const m of Object.values(MISSIONS)) for (const zone of m.zones) {
    if (!zone.lock || zone.lock.type !== 'holdout') continue;
    const phases = [{ from: 0, round: zone.round }, ...(zone.phases || [])];
    phases.forEach((p, i) => {
      const rounds = ((phases[i + 1] ? phases[i + 1].from : zone.lock.seconds) - p.from) / (p.round || P.round);
      assert.ok(Number.isInteger(rounds) && rounds > 0, `${m.id}, from ${p.from}: ${rounds}`);
    });
  }
});

test('hold-out: beating a wave brings the next at once, and the last one opens the gate; the same number come either way', () => {
  const slow = play(start(), false);
  assert.ok(Math.abs(slow.t - 4 * P.round) < 0.1, `nobody beaten: all ${4 * P.round} s of it, ${slow.t}`);
  const rig = start();
  const quick = play(rig, true);
  rig.step(null, 3);
  assert.equal(quick.all.length, 4 * WAVE);
  assert.ok(quick.all.every((e) => e.from === 'toll'), 'nobody trickles in between');
  assert.ok(quick.t > 4 * P.rest && quick.t < 2 * P.round, `everybody beaten: ${quick.t} s`);
  assert.equal(rig.fx(FX.TOLL).length, 4, 'the bell rings for each');
  assert.equal(rig.fx(FX.GATE_OPEN).length, 1);
  assert.ok(rig.fx(FX.PICKUP).filter((e) => e.kind === PICKUP.FOOD).length + rig.view.pickups.filter((p) => p.kind === PICKUP.FOOD).length >= 3, 'and there is food with every one after the first');
});

test('hold-out: a wave is beaten when all of it has come and a quarter is left, and the next is there a moment later', () => {
  const rig = start();
  rig.run(1);
  for (const e of [...rig.H.enemies]) rig.horde.hurt(e.id, 1e9, { cause: 'blast' });
  rig.run(1);
  assert.equal(rig.H.director.round, 1, 'the rest of it is still on its way');
  while (rig.H.director.waveLeft > 0) rig.step();
  const wave = rig.H.enemies.filter((e) => e.wave);
  const few = Math.floor(WAVE * TUNING.director.tollClearShare);
  for (const e of wave.slice(few + 1)) rig.horde.hurt(e.id, 1e9, { cause: 'blast' });
  rig.run(1);
  assert.ok(rig.H.zones[0].timeLeft > 3 * P.round + P.rest, 'one too many');
  rig.horde.hurt(wave[0].id, 1e9, { cause: 'blast' });
  rig.step(null, 3);
  assert.ok(Math.abs(rig.view.hud.objective.timeLeft - (3 * P.round + P.rest)) < 0.1, `the clock has gone forward: ${rig.view.hud.objective.timeLeft}`);
  assert.ok(Math.abs(rig.view.hud.tollIn - P.rest) < 0.1, 'and the HUD says when');
  rig.run(P.rest + 0.1);
  assert.equal(rig.H.director.round, 2);
  assert.ok(came(rig) > 0 && came(rig) <= WAVE);
});

test('hold-out: whoever comes out of an open grave is one of the wave, and besides them there is only its guard', () => {
  const { all } = play(start({ spawners: [{ x: 1500, y: GROUND }, { x: 3500, y: GROUND }] }), true);
  const from = (what) => all.filter((e) => e.from === what).length;
  assert.ok(from('spawner') >= 4, `${from('spawner')}`);
  assert.equal(from('spawner') + from('toll'), 4 * WAVE);
  assert.equal(from('spawner') + from('toll') + from('garrison'), all.length);
});

test('hold-out: whoever takes the horde over has the same wave, the rest of it still to come, and no other', () => {
  const mission = start().mission;
  const crew = createCrew({ mission, wire: { delayMs: 60, jitterMs: 30 }, heroes: ['h1', 'h2'].map((id) => ({ id, stats: tank() })) });
  const idle = () => makeInput();
  while (!crew.horde.debug.director.waveLeft) crew.step(idle, 1);
  crew.run(TUNING.director.opening.calm + 1, idle);
  const { round, waveLeft, waveSize } = crew.horde.debug.director;
  const left = crew.horde.debug.zones[0].timeLeft;
  assert.ok(round === 1 && waveLeft > 3, `in the middle of the first: ${waveLeft} still to come`);
  crew.host = 'h2';
  crew.step(idle, 2);
  const d = crew.horde.debug.director;
  assert.equal(d.round, 1);
  assert.ok(Math.abs(d.waveLeft - waveLeft) <= 3 && d.waveLeft > 0, `${d.waveLeft} to come, where it was ${waveLeft}`);
  crew.run(4, idle);
  assert.ok(Math.abs(crew.horde.debug.zones[0].timeLeft - (left - 4)) < 0.5, 'the clock has not gone forward for it');
  assert.equal(crew.horde.debug.enemies.length, waveSize, 'and all of the wave is there in the end');
});

test('hold-out: whoever is not beaten in time is still there when the next wave comes, and they pile up', () => {
  const rig = start();
  rig.run(P.round - 1, () => { rig.place(HERO); return null; });
  assert.equal(rig.H.enemies.length, WAVE);
  rig.run(P.round, () => { rig.place(HERO); return null; });
  assert.equal(rig.H.director.round, 2, 'the clock brings the second, beaten or not');
  assert.equal(rig.H.enemies.length, 2 * WAVE, 'both of them at once');
});

test('hold-out: there is an end to the pile, and nobody there was no room for is let off: they come as it goes down', () => {
  const rig = start({ tollSize: 40 });
  const wave = Math.round(40 * P.whole * TUNING.crowd.share);
  const all = new Set();
  let most = 0;
  const watch = () => { rig.place(HERO); for (const e of rig.H.enemies) all.add(e.id); most = Math.max(most, rig.H.enemies.length); return null; };
  rig.run(2 * P.round + 5, watch);
  assert.equal(most, crowdCap(rig.H), 'as many as there may be');
  assert.equal(rig.H.director.waveLeft, 3 * wave - most, 'and the rest of all three waves waits');
  for (let i = 0; i < 12 && rig.H.director.round === 3; i++) {
    for (const e of [...rig.H.enemies]) rig.horde.hurt(e.id, 1e9, { cause: 'blast' });
    rig.run(1, watch);
  }
  assert.ok(all.size >= 3 * wave, `${all.size} of ${3 * wave}`);
});

test('hold-out: the next wave comes early once the pile is down, not only the last to arrive', () => {
  const rig = start();
  rig.run(2 * P.round - 1, () => { rig.place(HERO); return null; });
  const [first, second] = [rig.H.enemies.slice(0, WAVE), rig.H.enemies.slice(WAVE)];
  assert.equal(second.length, WAVE);
  for (const e of second) rig.horde.hurt(e.id, 1e9, { cause: 'blast' });
  rig.run(0.2);
  assert.equal(rig.H.director.round, 2);
  const left = rig.H.zones[0].timeLeft;
  assert.ok(left < 2 * P.round + 1 && left > 2 * P.round, 'the first wave is still about: it waits for the clock');
  assert.ok(first.every((e) => !e.dead));
});
