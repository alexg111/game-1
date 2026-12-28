// The Foundry, mission 3: a March through five encounters, through the kitchens and out by the cloakroom.
//   1. slay:    the Half Hour, a whirligig nearly twice the size, which comes apart into two quarters.
//   2. graves:  three forges.
//   3. holdout: 95 seconds at the pass, which is where the food goes out.
//   4. graves:  four more.
//   5. slay:    the Flambé, a dumb waiter who has been set light to on purpose, for the look of it.
// The shrines are on the second gantry of 3 and the block of 5, the chest by the block of 4. Nobody mends them in the last
// encounter, as in the other realms (docs/DECISIONS.md, 100).

import { LIGHT } from '../../shared/contracts.js';
import { GROUND, TIER1, TIER2, TIER3, bank, block, ledge, mound, plank } from './terrain.js';

/** @type {import('../../shared/contracts.js').MissionDef} */
export default {
  id: 'foundry-3',
  name: 'Service Not Included',
  intro: 'The kitchens have been sending out the same dinner for eleven years. The cloakroom has your coat already, and would like the rest.',
  type: 'march',
  realm: 'foundry',
  faction: 'clockwork',
  level: 20,
  width: 13000,
  groundY: GROUND,
  platforms: [
    // 1: the yard door
    ledge(480, TIER1, 280),
    ledge(820, TIER2, 320),
    block(1220, 180, 90),
    ledge(1480, TIER1, 300),
    ledge(1860, TIER2, 260),
    // 2: the ranges
    mound(2600, 480, 60),
    ledge(3160, TIER1, 300),
    ledge(3520, TIER2, 420),
    ledge(3620, TIER3, 220),
    ledge(4020, TIER1, 300),
    block(4420, 200, 110),
    // 3: the pass
    ledge(5120, TIER1, 300),
    ledge(5480, TIER2, 300),
    mound(5860, 420, 70),
    ledge(5960, TIER2, 260),
    ledge(6360, TIER1, 300),
    ledge(6740, TIER2, 260),
    ledge(7080, TIER1, 240),
    // 4: the scullery
    ledge(7620, TIER1, 560),
    ledge(7720, TIER2, 320),
    mound(8300, 200, 100),
    ledge(8580, TIER1, 300),
    ledge(8940, TIER2, 360),
    ledge(9360, TIER1, 300),
    // 5: the cloakroom
    ledge(10120, TIER1, 280),
    ledge(10460, TIER2, 300),
    mound(10860, 200, 110),
    ledge(11140, TIER1, 300),
    ledge(11500, TIER2, 280),
    ledge(11860, TIER1, 260),
    block(12220, 200, 90),
  ],
  ramps: [
    plank(620, 200, 120, 240), plank(1660, 200, 120, 240),
    bank(2480, 120, 0, 60), bank(3080, 120, 60, 0), plank(3320, 200, 120, 240), plank(3930, 200, 240, 120),
    plank(5280, 200, 120, 240), bank(5720, 140, 0, 70), bank(6280, 140, 70, 0), plank(6540, 200, 120, 240), plank(6940, 200, 240, 120),
    plank(7440, 240, 0, 120), bank(8100, 200, 0, 100), bank(8500, 200, 100, 0), plank(8800, 200, 120, 240), plank(9240, 200, 240, 120),
    plank(10280, 200, 120, 240), bank(10640, 220, 0, 110), bank(11060, 220, 110, 0), plank(11320, 200, 120, 240), plank(11720, 200, 240, 120),
  ],
  barrels: [{ x: 530, y: GROUND }, { x: 1310, y: GROUND - 90 }, { x: 2940, y: GROUND - 60 }, { x: 4070, y: GROUND }, { x: 6180, y: GROUND - 70 }, { x: 8000, y: TIER1 }, { x: 8400, y: GROUND - 100 }, { x: 9410, y: GROUND }, { x: 10160, y: GROUND }, { x: 11890, y: GROUND }],
  loads: [{ x: 4760, y: GROUND - 250 }, { x: 5030, y: GROUND - 250 }, { x: 9780, y: GROUND - 250 }, { x: 12500, y: GROUND - 250 }],
  beds: [{ x: 2220, y: GROUND }, { x: 11440, y: GROUND }],
  zones: [
    {
      x0: 0,
      x1: 2400,
      lock: { type: 'slay', enemy: 'flyer', elite: 'splitting', healthMult: 41, scale: 1.9, name: 'the Half Hour' },
      spawners: [{ x: 620, y: GROUND }, { x: 1990, y: TIER2 }],
      mix: { rusher: 64, shooter: 13, flyer: 9, burster: 8, brute: 3, thief: 3 },
      tollSize: 13,
    },
    {
      x0: 2400,
      x1: 4900,
      lock: { type: 'graves' },
      spawners: [{ x: 2840, y: GROUND - 60 }, { x: 3880, y: TIER2 }, { x: 4160, y: GROUND }],
      mix: { rusher: 59, shooter: 14, flyer: 10, burster: 8, brute: 4, support: 2, thief: 3 },
      tollSize: 13,
    },
    {
      x0: 4900,
      x1: 7400,
      lock: { type: 'holdout', seconds: 95 },
      spawners: [{ x: 5260, y: GROUND }, { x: 6080, y: GROUND - 70 }, { x: 6870, y: TIER2 }],
      mix: { rusher: 57, shooter: 14, flyer: 10, burster: 8, brute: 5, support: 3, thief: 3 },
      tollSize: 14,
    },
    {
      x0: 7400,
      x1: 9900,
      lock: { type: 'graves' },
      spawners: [{ x: 7880, y: TIER2 }, { x: 8100, y: TIER1 }, { x: 9120, y: TIER2 }, { x: 9500, y: GROUND }],
      mix: { rusher: 57, shooter: 14, flyer: 10, burster: 8, brute: 5, support: 3, thief: 3 },
      tollSize: 14,
    },
    {
      x0: 9900,
      x1: 12600,
      lock: { type: 'slay', enemy: 'brute', elite: 'molten', healthMult: 9, name: 'the Flambé' },
      spawners: [{ x: 10260, y: GROUND }, { x: 11640, y: TIER2 }, { x: 11990, y: GROUND }],
      mix: { rusher: 59, shooter: 14, flyer: 10, burster: 9, brute: 5, thief: 3 },
      tollSize: 15,
    },
  ],
  shrines: [{ x: 5630, y: TIER2 }, { x: 10960, y: GROUND - 110 }],
  chests: [{ x: 8730, y: TIER1 }],
  start: { x: 150 },
  end: { x: 12800 },
  stars: [6500, 13000, 19500], // of 20,300 (median)
  decor: { theme: 'foundry', seed: 118, light: LIGHT.FURNACE },
};
