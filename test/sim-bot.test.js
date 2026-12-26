// The bot has to be able to get about, or missions that need climbing cannot be played through by it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { botInput } from '../src/sim/bot.js';
import { testHeroStats } from '../src/sim/session.js';
import { createRig, flatMission } from '../src/sim/testkit.js';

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
