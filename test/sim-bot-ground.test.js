// The bot on ground that is not flat, and among things that can be set off: it stands in for a person when missions are measured.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ENEMY } from '../src/shared/contracts.js';
import { createRig, flatMission, handicapBot } from '../src/sim/testkit.js';
import { testHeroStats } from '../src/sim/session.js';
import { botInput } from '../src/sim/bot.js';

const GROUND = 600;
const H = 200;
const over = {
  platforms: [{ x: 1000, y: GROUND - H, w: 300, h: H, oneWay: false, earth: true }, { x: 2140, y: GROUND - 120, w: 260, h: 16, oneWay: true }],
  ramps: [{ x: 600, w: 400, y0: GROUND, y1: GROUND - H, oneWay: false }, { x: 1300, w: 400, y0: GROUND - H, y1: GROUND, oneWay: false }, { x: 1900, w: 240, y0: GROUND, y1: GROUND - 120, oneWay: true }],
};

test('bot: it walks over a hill too high to jump, and on past a gangplank', () => {
  const mission = flatMission({ ...over, width: 3000, zones: [{ x0: 0, x1: 2700, spawners: [], mix: { rusher: 1 }, tollSize: 0 }], end: { x: 2900 }, start: { x: 200 } });
  const rig = createRig({ mission });
  rig.run(14, () => botInput(rig.view || rig.side.view(), rig.ctx.stats));
  assert.equal(rig.view.hud.state, 'complete', `it got to ${rig.h.x.toFixed(0)}, ${rig.h.y.toFixed(0)}`);
});

test('bot: a hill on the way to a shrine up on a block is something to walk over, not to turn back from', () => {
  const mission = flatMission({
    platforms: [{ x: 1000, y: GROUND - 90, w: 200, h: 90, oneWay: false, earth: true }, { x: 1740, y: GROUND - 70, w: 180, h: 70, oneWay: false }],
    ramps: [{ x: 820, w: 180, y0: GROUND, y1: GROUND - 90, oneWay: false }, { x: 1200, w: 180, y0: GROUND - 90, y1: GROUND, oneWay: false }],
    zones: [{ x0: 0, x1: 5600, spawners: [{ x: 4600, y: GROUND }], mix: { rusher: 1 }, tollSize: 0 }], shrines: [{ x: 1830, y: GROUND - 70 }], start: { x: 400 },
  });
  const rig = createRig({ mission });
  rig.run(8, () => botInput(rig.view || rig.side.view(), rig.ctx.stats));
  assert.ok(rig.h.x > 1500, `it got to ${rig.h.x.toFixed(0)}`);
});

test('bot: from a block with no way up to a chest it steps down, and goes to it from the floor', () => {
  const mission = flatMission({
    platforms: [{ x: 700, y: GROUND - 140, w: 200, h: 140, oneWay: false, earth: true }, { x: 700, y: GROUND - 260, w: 200, h: 16, oneWay: true }, { x: 1320, y: GROUND - 100, w: 180, h: 100, oneWay: false }],
    ramps: [{ x: 420, w: 280, y0: GROUND, y1: GROUND - 140, oneWay: false }, { x: 900, w: 280, y0: GROUND - 140, y1: GROUND, oneWay: false }],
    chests: [{ x: 800, y: GROUND - 260 }],
  });
  for (const x of [1340, 1400, 1480]) {
    const rig = createRig({ mission });
    rig.ctx.keys = 1;
    rig.place(x, GROUND - 100);
    rig.step(null, 1);
    rig.run(12, () => botInput(rig.view, rig.ctx.stats));
    assert.equal(rig.view.chests[0].open, true, `from ${x}: at ${Math.round(rig.h.x)}`);
  }
});

test('bot: it goes up a hill and a ledge for a grave out of its reach', () => {
  const stats = testHeroStats('reaver');
  const mission = flatMission({
    platforms: [...over.platforms, { x: 1040, y: GROUND - H - 120, w: 220, h: 16, oneWay: true }], ramps: over.ramps,
    zones: [{ x0: 0, x1: 5600, spawners: [{ x: 1150, y: GROUND - H - 120 }], mix: { rusher: 1 }, tollSize: 0 }],
  });
  const rig = createRig({ mission, stats });
  rig.run(40, () => botInput(rig.view || rig.side.view(), stats));
  assert.equal(rig.view.spawners[0].dead, true, `it is at ${rig.h.x.toFixed(0)}, ${rig.h.y.toFixed(0)}`);
});

test('bot: a barrel with a crowd round it is what it shoots at first', () => {
  const rig = createRig({ mission: flatMission({ barrels: [{ x: 900, y: GROUND }] }) });
  rig.run(0.1);
  for (const x of [860, 890, 930, 960]) rig.spawn('brute', x, GROUND, { inert: true });
  rig.run(0.2);
  const input = botInput(rig.view, rig.ctx.stats);
  assert.ok(input.fire && Math.abs(input.aimX - 900) < 30, `it aims at ${input.aimX}`);
});

const SHELF = { x: 1500, y: GROUND - 260, w: 220, h: 16, oneWay: true };
/** Three presses side by side, as in the finishing shop, and how often the stand-in for a person is caught under one in ten seconds, from here and with that on its feet, whenever they start. */
function caughtUnder(groundMove, x, y, { shelf = SHELF, upstairs = [], foe = [2000, GROUND] } = {}) {
  let caught = 0;
  for (let phase = 0; phase < 3.6; phase += 0.45) {
    const presses = [...[1500, 1660, 1820].map((at, i) => ({ x: at, y: GROUND, every: 3.6, at: phase + 0.6 * i })), ...upstairs.map((at) => ({ x: at, y: shelf.y, every: 3.6, at: phase }))];
    const stats = { ...testHeroStats('fletcher'), groundMove, maxHealth: 1e6 };
    const rig = createRig({ mission: flatMission({ faction: 'clockwork', presses, platforms: [shelf] }), stats });
    const think = handicapBot(botInput);
    rig.place(x, y);
    rig.spawn(ENEMY.RUSHER, foe[0], foe[1], { hp: 1e6 });
    rig.run(10, () => think(rig.view || rig.side.view(), stats));
    caught += rig.ctx.totals.hurtBy.press || 0;
  }
  return caught;
}

test('bot: it gets off a floor that has gone red, and does not dig in on it', () => {
  assert.deepEqual(['dash', 'dig', 'barge'].map((move) => caughtUnder(move, 1300, GROUND)), [0, 0, 0]);
});

test('bot: it looks before it comes down on a floor that has gone red', () => {
  assert.deepEqual(['dash', 'dig', 'barge'].map((move) => caughtUnder(move, 1600, GROUND - 260)), [0, 0, 0]);
});

test('bot: a floor that goes red below it does not take its mind off the one it is on', () => {
  const upstairs = { shelf: { ...SHELF, x: 1100, w: 1100 }, upstairs: [1400, 1700], foe: [2100, GROUND - 260] };
  assert.deepEqual(['dash', 'dig', 'barge'].map((move) => caughtUnder(move, 1200, GROUND - 260, upstairs)), [0, 0, 0]);
});
