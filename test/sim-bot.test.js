// The bot has to be able to get about, or missions that need climbing cannot be played through by it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PICKUP } from '../src/shared/contracts.js';
import { botInput } from '../src/sim/bot.js';
import { spawnPickup } from '../src/sim/pickups.js';
import { testHeroStats } from '../src/sim/session.js';
import { arenaMission, createRig, flatMission } from '../src/sim/testkit.js';

const ledge = (x, y, w) => ({ x, y, w, h: 16, oneWay: true });

test('bot: a grave too high to shoot from the ground makes it climb, even without an air jump', () => {
  const mission = flatMission({
    platforms: [ledge(900, 480, 240), ledge(1180, 360, 240), ledge(900, 240, 240), ledge(1180, 120, 240)],
    zones: [{ x0: 0, x1: 3000, spawners: [{ x: 1300, y: 120 }], mix: { rusher: 1 }, tollSize: 0, lock: { type: 'graves' } }],
    start: { x: 300 }, end: { x: 3400 },
  });
  const stats = { ...testHeroStats('reaver'), airJumps: 0 };
  const rig = createRig({ mission, stats });
  rig.step(null);
  let highest = 600;
  rig.run(40, () => { highest = Math.min(highest, rig.h.y); return botInput(rig.view, stats); });
  assert.ok(highest <= 360, `it climbed to ${Math.round(highest)}`);
  assert.equal(rig.view.spawners[0].dead, true, 'and closed the grave');
});

test('bot: a champion who keeps away is gone after, even with something that does not reach far', () => {
  const zones = [
    { x0: 0, x1: 1000, spawners: [], mix: { rusher: 1 }, tollSize: 0 },
    { x0: 1000, x1: 3000, spawners: [], mix: { rusher: 1 }, tollSize: 0, lock: { type: 'slay', enemy: 'support', elite: null, healthMult: 8, name: 'the one who keeps away' } },
  ];
  const stats = testHeroStats('fletcher');
  stats.primary = { ...stats.primary, speed: 640, life: 0.375, gravity: 0 }; // 240 px, as a mouthful of fire goes
  const rig = createRig({ mission: flatMission({ zones, start: { x: 2100 }, end: { x: 3400 } }), stats });
  rig.run(1);
  const him = rig.H.enemies.find((e) => e.champion);
  rig.place(200); // it has been chased a long way off
  rig.run(60, () => botInput(rig.view, stats));
  assert.equal(him.dead, true, `it is at ${Math.round(rig.h.x)}, and he is at ${Math.round(him.x)}`);
});

test('bot: a charge for the heavy is only worth going to for somebody with room for it', () => {
  const stats = testHeroStats('reaver');
  const rig = createRig({ stats });
  rig.step(null);
  const from = rig.h.x;
  spawnPickup(rig.ctx, PICKUP.CHARGE, from + 60, 590, 0);
  rig.run(5, () => botInput(rig.view, stats));
  assert.ok(rig.h.x > from + 600, `it stood over it, ${Math.round(rig.h.x - from)} px from where it began`);
  rig.ctx.heavy.charges = 0;
  spawnPickup(rig.ctx, PICKUP.CHARGE, rig.h.x - 200, 590, 0);
  rig.run(3, () => botInput(rig.view, stats));
  assert.equal(rig.ctx.heavy.charges, 1, 'and it goes back for one it can use');
});

test('bot: gold on the far side of a closed gate is not worth waiting for', () => {
  const stats = testHeroStats('reaver');
  const rig = createRig({ mission: arenaMission({ spawners: [{ x: 600, y: 600 }], gateX: 2000 }), stats });
  rig.place(1900).step(null);
  spawnPickup(rig.ctx, PICKUP.GOLD, 2200, 590, 5);
  rig.run(6, () => botInput(rig.view, stats));
  assert.ok(rig.h.x < 1400, `it is at ${Math.round(rig.h.x)}, and the grave at 600`);
});
