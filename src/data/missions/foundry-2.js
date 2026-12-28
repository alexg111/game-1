// The Foundry, mission 2: a March through four encounters, along the line where the staff are made.
//   1. holdout: 90 seconds in the winding room.
//   2. graves:  four forges, two of them one above the other. This is where they all come from.
//   3. holdout: 90 seconds in the finishing shop, which has never finished anything.
//   4. slay:    the Master Tinker, who has never hit anybody in his life. He keeps well back and puts right everybody who has.
// The shrines are on the high gantry of 1 and the last block of 3, the chest on the top gantry of 3.

import { LIGHT } from '../../shared/contracts.js';
import { GROUND, TIER1, TIER2, TIER3, bank, block, ledge, mound, plank } from './terrain.js';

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
  platforms: [
    // 1: the winding room
    ledge(320, TIER1, 300),
    ledge(700, TIER2, 420),
    block(1200, 180, 100),
    ledge(1460, TIER2, 340),
    ledge(1880, TIER1, 360),
    // 2: the line
    ledge(2800, TIER1, 640),
    ledge(2940, TIER2, 360),
    mound(3640, 220, 110),
    ledge(3980, TIER1, 640),
    ledge(4120, TIER2, 360),
    ledge(4780, TIER1, 260),
    // 3: the finishing shop
    ledge(5520, TIER1, 300),
    block(5940, 200, 90),
    ledge(6220, TIER1, 300),
    ledge(6600, TIER2, 440),
    ledge(6700, TIER3, 220),
    ledge(7120, TIER1, 300),
    block(7540, 200, 100),
    // 4: the tool room
    ledge(8320, TIER1, 280),
    ledge(8660, TIER2, 320),
    ledge(9060, TIER1, 300),
    mound(9460, 220, 120),
    ledge(9780, TIER1, 420),
    ledge(9880, TIER2, 240),
    ledge(10320, TIER1, 260),
    block(10680, 180, 80),
  ],
  ramps: [
    plank(500, 200, 120, 240), plank(1760, 200, 240, 120),
    plank(2650, 240, 0, 120), bank(3420, 220, 0, 110), bank(3860, 220, 110, 0), plank(4420, 200, 240, 120),
    plank(6400, 200, 120, 240), plank(7030, 200, 240, 120),
    plank(8460, 200, 120, 240), plank(8940, 200, 240, 120), bank(9220, 240, 0, 120), bank(9680, 240, 120, 0),
  ],
  barrels: [{ x: 1530, y: TIER2 }, { x: 2160, y: GROUND }, { x: 3240, y: TIER1 }, { x: 3750, y: GROUND - 110 }, { x: 4800, y: GROUND }, { x: 5770, y: GROUND }, { x: 6290, y: GROUND }, { x: 8360, y: GROUND }, { x: 9570, y: GROUND - 120 }],
  loads: [{ x: 2340, y: GROUND - 250 }, { x: 5140, y: GROUND - 250 }, { x: 5880, y: GROUND - 250 }, { x: 7480, y: GROUND - 250 }, { x: 10630, y: GROUND - 250 }],
  beds: [{ x: 6840, y: GROUND }],
  zones: [
    {
      x0: 0,
      x1: 2600,
      lock: { type: 'holdout', seconds: 90 },
      spawners: [{ x: 470, y: GROUND }, { x: 1630, y: TIER2 }, { x: 2060, y: GROUND }],
      mix: { rusher: 65, shooter: 13, flyer: 10, burster: 7, brute: 3, thief: 2 },
      tollSize: 13,
    },
    {
      x0: 2600,
      x1: 5300,
      lock: { type: 'graves' },
      spawners: [{ x: 3120, y: TIER2 }, { x: 3340, y: TIER1 }, { x: 4300, y: TIER2 }, { x: 4900, y: GROUND }],
      mix: { rusher: 61, shooter: 13, flyer: 10, burster: 8, brute: 4, support: 2, thief: 2 },
      tollSize: 13,
    },
    {
      x0: 5300,
      x1: 8100,
      lock: { type: 'holdout', seconds: 90 },
      spawners: [{ x: 5680, y: GROUND }, { x: 6380, y: GROUND }, { x: 6980, y: TIER2 }],
      mix: { rusher: 59, shooter: 13, flyer: 11, burster: 8, brute: 4, support: 3, thief: 2 },
      tollSize: 14,
    },
    {
      x0: 8100,
      x1: 11000,
      lock: { type: 'slay', enemy: 'support', elite: null, healthMult: 21, scale: 1.8, name: 'the Master Tinker' },
      spawners: [{ x: 8460, y: GROUND }, { x: 8820, y: TIER2 }, { x: 10000, y: GROUND }],
      mix: { rusher: 60, shooter: 13, flyer: 10, burster: 8, brute: 6, thief: 3 },
      tollSize: 14,
    },
  ],
  shrines: [{ x: 910, y: TIER2 }, { x: 7640, y: GROUND - 100 }],
  chests: [{ x: 6790, y: TIER3 }],
  start: { x: 150 },
  end: { x: 11200 },
  stars: [4200, 8400, 12500], // of 12,700 (median)
  decor: { theme: 'foundry', seed: 111, light: LIGHT.FURNACE },
};
