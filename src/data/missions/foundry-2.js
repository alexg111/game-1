// The Foundry, mission 2: a March through four encounters, along the line where the staff are made.
//   1. holdout: five waves in the winding room, where two belts bring everything to one press.
//   2. graves:  four forges round the line itself: one belt as long as a street, with three presses on it, one after another.
//   3. holdout: five waves in the finishing shop, which has never finished anything. Three more presses stand side by side at the end of it.
//   4. slay:    the Master Tinker, who has never hit anybody in his life. He keeps well back and puts right everybody who has.
// The shrines are on the high gantry of 1 and the block of 3, the chest on the top gantry of 3.

import { LIGHT } from '../../shared/contracts.js';
import { GROUND, TIER1, TIER2, TIER3, block, lay, ledge, plank } from './terrain.js';

/** @type {import('../../shared/contracts.js').MissionDef} */
export default {
  id: 'foundry-2',
  name: 'Parts and Labour',
  intro: 'This is where the staff are made. Each one is wound up, sent out and told to carry on, and nobody has ever been told to stop.',
  type: 'march',
  realm: 'foundry',
  faction: 'clockwork',
  level: 19,
  width: 11400,
  groundY: GROUND,
  ...lay(
    // 1: the winding room
    ledge(260, TIER1, 900), plank(360, 200, 120, 240),
    ledge(560, TIER2, 420),
    ledge(1440, TIER1, 900),
    ledge(1620, TIER2, 420), plank(2040, 200, 240, 120),
    // 2: the line
    plank(2640, 200, 0, 120), ledge(2800, TIER1, 2100),
    ledge(3440, TIER2, 320),
    ledge(4040, TIER2, 320),
    ledge(4660, TIER2, 240),
    // 3: the finishing shop
    ledge(5440, TIER1, 320),
    block(5860, 200, 90),
    ledge(6180, TIER1, 1100), plank(6260, 200, 120, 240),
    ledge(6460, TIER2, 420),
    ledge(6560, TIER3, 240),
    ledge(7000, TIER2, 280),
    // 4: the tool room
    ledge(8260, TIER1, 760), plank(8280, 200, 120, 240),
    ledge(8440, TIER2, 360),
    ledge(9300, TIER1, 760),
    ledge(9500, TIER2, 360),
    block(10240, 200, 110),
    ledge(10700, TIER1, 220),
  ),
  belts: [
    { x: 300, w: 840, y: TIER1, v: 100 }, { x: 1460, w: 840, y: TIER1, v: -100 },
    { x: 2860, w: 2000, y: TIER1, v: 120 },
    { x: 6500, w: 760, y: TIER1, v: -110 },
    { x: 8480, w: 520, y: TIER1, v: 100 }, { x: 9340, w: 680, y: TIER1, v: -100 },
  ],
  presses: [
    { x: 1300, y: GROUND, every: 4, at: 2 },
    { x: 3300, y: TIER1, every: 4.2, at: 2 }, { x: 3900, y: TIER1, every: 4.2, at: 3.4 }, { x: 4500, y: TIER1, every: 4.2, at: 4.8 },
    { x: 7440, y: GROUND, every: 3.6, at: 2 }, { x: 7600, y: GROUND, every: 3.6, at: 2.6 }, { x: 7760, y: GROUND, every: 3.6, at: 3.2 },
    { x: 9160, y: GROUND, every: 4, at: 2 }, { x: 10580, y: GROUND, every: 4, at: 4 },
  ],
  barrels: [{ x: 800, y: GROUND }, { x: 1900, y: GROUND }, { x: 3900, y: GROUND }, { x: 5080, y: GROUND }, { x: 6120, y: GROUND }, { x: 7920, y: GROUND }, { x: 8600, y: GROUND }, { x: 9600, y: GROUND }],
  loads: [{ x: 5120, y: GROUND - 250 }],
  zones: [
    {
      x0: 0,
      x1: 2600,
      lock: { type: 'holdout', seconds: 90 },
      spawners: [{ x: 880, y: TIER2 }, { x: 1720, y: TIER2 }, { x: 2420, y: GROUND }],
      mix: { rusher: 64, trolley: 7, shooter: 8, flyer: 7, burster: 4, brute: 8, thief: 2 },
      tollSize: 13,
    },
    {
      x0: 2600,
      x1: 5300,
      lock: { type: 'graves' },
      spawners: [{ x: 3600, y: TIER2 }, { x: 4200, y: TIER2 }, { x: 3120, y: GROUND }, { x: 4700, y: GROUND }],
      mix: { rusher: 60, trolley: 4, musicbox: 8, shooter: 7, flyer: 7, burster: 4, brute: 6, support: 2, thief: 2 },
      tollSize: 13,
    },
    {
      x0: 5300,
      x1: 8100,
      lock: { type: 'holdout', seconds: 90 },
      spawners: [{ x: 5600, y: GROUND }, { x: 6340, y: GROUND }, { x: 7140, y: TIER2 }],
      mix: { rusher: 58, trolley: 8, musicbox: 6, shooter: 7, flyer: 7, burster: 4, brute: 6, support: 3, thief: 1 },
      tollSize: 14,
    },
    {
      x0: 8100,
      x1: 11000,
      lock: { type: 'slay', enemy: 'support', elite: null, healthMult: 11, scale: 1.8, name: 'the Master Tinker' },
      spawners: [{ x: 8700, y: TIER2 }, { x: 9700, y: TIER2 }, { x: 10120, y: GROUND }],
      mix: { rusher: 60, trolley: 6, musicbox: 7, shooter: 7, flyer: 6, burster: 4, brute: 9, thief: 1 },
      tollSize: 14,
    },
  ],
  shrines: [{ x: 640, y: TIER2 }, { x: 5960, y: GROUND - 90 }],
  chests: [{ x: 6680, y: TIER3 }],
  start: { x: 150 },
  end: { x: 11200 },
  stars: [4600, 9200, 13900], // of 13,900 (median)
  decor: { theme: 'foundry', seed: 111, light: LIGHT.FURNACE },
};
