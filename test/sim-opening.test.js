// The first seconds of a mission: whoever has just arrived has time to look round before anybody is upon them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TICK_HZ } from '../src/shared/contracts.js';
import { MISSIONS } from '../src/data/missions/index.js';
import { TUNING } from '../src/data/tuning.js';
import { defaultHeroStats } from '../src/game/stats.js';
import { createCrew } from '../src/sim/partykit.js';
import { createRig, makeInput } from '../src/sim/testkit.js';

const { calm, clear, lasts } = TUNING.director.opening;
const SEEDS = [1, 2, 3, 4];
const ARRIVES = new Set(['trickle', 'toll', 'garrison']); // not whoever comes out of a grave, which is there to be seen (the next test has where), nor out of another enemy

const rigFor = (mission, seed) => createRig({ mission, seed, quiet: false, stats: { ...defaultHeroStats('fletcher', mission.level), maxHealth: 1e6 } });

/** Somebody who takes `steps` seconds' worth of steps into the mission and then stands there: how near to them anybody turned up, how near anybody was during the calm, and when they were first hurt. */
function opening(mission, seed, steps) {
  const rig = rigFor(mission, seed);
  const known = new Set();
  const seen = { born: Infinity, calm: Infinity, hurt: Infinity };
  for (let i = 1; i <= lasts * TICK_HZ; i++) {
    const { hp } = rig.h;
    rig.step(makeInput({ moveX: i <= steps * TICK_HZ ? 1 : 0, aimX: rig.h.x + 100, aimY: rig.h.y - 34 }));
    for (const e of rig.H.enemies) {
      const far = Math.hypot(e.x - rig.h.x, e.y - rig.h.y);
      if (!known.has(e.id) && ARRIVES.has(e.from)) seen.born = Math.min(seen.born, far);
      known.add(e.id);
      if (i <= calm * TICK_HZ && ARRIVES.has(e.from)) seen.calm = Math.min(seen.calm, far);
    }
    if (rig.h.hp < hp && seen.hurt === Infinity) seen.hurt = i / TICK_HZ;
  }
  return seen;
}

for (const [id, mission] of Object.entries(MISSIONS)) {
  test(`${id}: nobody is upon a hero who has just arrived`, () => {
    for (const seed of SEEDS) {
      for (const steps of [0, 0.3]) { // a hold-out begins a few steps in
        const seen = opening(mission, seed, steps);
        const least = clear - steps * 330 - 60; // less what they walked, and a little
        assert.ok(seen.born >= least, `seed ${seed}, ${steps} s of steps: somebody turned up ${Math.round(seen.born)} px away`);
        assert.ok(seen.calm >= least, `seed ${seed}, ${steps} s of steps: somebody was ${Math.round(seen.calm)} px away in the first ${calm} s`);
        assert.ok(seen.hurt >= calm + 1, `seed ${seed}, ${steps} s of steps: hurt after ${seen.hurt.toFixed(1)} s`);
      }
    }
  });

  test(`${id}: no grave opens beside the start, and the start is not on fresh earth`, () => {
    const { x } = mission.start;
    const y = rigFor(mission, 1).h.y;
    for (const s of mission.zones[0].spawners) if (!s.phase) assert.ok(Math.hypot(s.x - x, s.y - y) >= clear, `a grave at ${s.x}`);
    for (const p of mission.plots || []) assert.ok(p.y !== y || x < p.x || x > p.x + p.w, `earth from ${p.x} to ${p.x + p.w}`);
  });
}

test('a guard that is shot at during the calm does not wait for the end of it', () => {
  const mission = MISSIONS['foundry-3'];
  const rig = rigFor(mission, 1);
  rig.run(1);
  const guards = rig.H.enemies.filter((e) => e.guard);
  assert.ok(guards.length > 0 && guards.some((e) => Math.abs(e.x - rig.h.x) < 560), 'some stand by, near enough to come');
  guards[0].hp -= 1;
  rig.run(0.1);
  assert.equal(guards[0].guard, null, 'it has had enough');
  assert.ok(guards.slice(1).some((e) => e.guard), 'the others have not noticed');
  rig.run(calm);
  assert.ok(guards.some((e) => !e.guard && e !== guards[0]), 'and after the calm, whoever is near enough comes');
});

test('whoever takes the horde over during the calm keeps to it', () => {
  const mission = MISSIONS['siege-4'];
  const crew = createCrew({ mission, heroes: ['h1', 'h2'].map((id) => ({ id, stats: { ...defaultHeroStats('fletcher', mission.level), maxHealth: 1e6 } })), wire: { delayMs: 60, jitterMs: 30 } });
  const idle = () => makeInput();
  const come = () => crew.horde.debug.enemies.filter((e) => e.from === 'toll').length;
  crew.run(1, idle);
  crew.host = 'h2';
  crew.run(calm - 1.2, idle);
  assert.equal(come(), 0, 'nobody yet');
  crew.run(2, idle);
  assert.ok(come() > 0, 'and then they come');
});
