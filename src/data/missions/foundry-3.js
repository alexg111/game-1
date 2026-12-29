// The Foundry, mission 3: a March through five encounters, through the kitchens and out by the cloakroom.
//   1. slay:    the Half Hour, a whirligig nearly twice the size, which comes apart into two quarters.
//   2. graves:  three forges, down a row of ranges with a press between each and the next.
//   3. holdout: 95 seconds at the pass, which is where the food goes out, on the lower deck, and the plates come back, on the upper.
//   4. graves:  four more.
//   5. slay:    the Flambé, a dumb waiter who has been set light to on purpose, for the look of it. Two belts bring everybody to him.
// The shrines are at the start of the lower deck of 3 and on the block of 5, the chest by the sinks of 4. Nobody mends them in the last
// encounter, as in the other realms (docs/DECISIONS.md, 100).

import { LIGHT } from '../../shared/contracts.js';
import { GROUND, TIER1, TIER2, TIER3, block, lay, ledge, plank } from './terrain.js';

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
  ...lay(
    // 1: the yard door
    ledge(420, TIER1, 620), plank(480, 200, 120, 240),
    ledge(680, TIER2, 300),
    ledge(1320, TIER1, 700), plank(2020, 200, 120, 0),
    ledge(1560, TIER2, 320),
    // 2: the ranges
    plank(2440, 120, 0, 60), block(2560, 320, 60),
    block(3140, 320, 90),
    ledge(3180, GROUND - 230, 240),
    block(3720, 320, 60),
    ledge(4300, TIER1, 460),
    ledge(4420, TIER2, 260),
    // 3: the pass
    ledge(5040, TIER1, 2080), plank(5100, 200, 120, 240),
    ledge(5300, TIER2, 1560),
    ledge(5680, TIER3, 240),
    block(7200, 140, 100),
    // 4: the scullery
    ledge(7520, TIER1, 560),
    ledge(7640, TIER2, 320),
    block(8240, 440, 110),
    ledge(8960, TIER1, 680),
    ledge(9120, TIER2, 320), plank(9440, 200, 240, 120),
    // 5: the cloakroom
    ledge(10020, TIER1, 820),
    ledge(10220, TIER2, 320), plank(10540, 200, 240, 120),
    block(11120, 220, 110),
    ledge(11620, TIER1, 820),
    ledge(11860, TIER2, 320),
  ),
  belts: [
    { x: 1340, w: 660, y: TIER1, v: -100 }, { x: 4320, w: 420, y: TIER1, v: -90 },
    { x: 5500, w: 1560, y: TIER1, v: 130 }, { x: 5560, w: 1120, y: TIER2, v: -130 },
    { x: 7540, w: 520, y: TIER1, v: -100 }, { x: 9000, w: 600, y: TIER1, v: 110 },
    { x: 10060, w: 740, y: TIER1, v: 110 }, { x: 11660, w: 740, y: TIER1, v: -110 },
  ],
  presses: [
    { x: 1180, y: GROUND, every: 4, at: 2 },
    { x: 3010, y: GROUND, every: 4.2, at: 2 }, { x: 3590, y: GROUND, every: 4.2, at: 3.4 }, { x: 4170, y: GROUND, every: 4.2, at: 4.8 },
    { x: 6080, y: TIER2, every: 4, at: 2 },
    { x: 8560, y: GROUND - 110, every: 4, at: 2 }, { x: 8830, y: GROUND, every: 4, at: 4 },
    { x: 10980, y: GROUND, every: 4, at: 2 }, { x: 11480, y: GROUND, every: 4, at: 4 },
  ],
  barrels: [{ x: 760, y: GROUND }, { x: 1700, y: GROUND }, { x: 3180, y: GROUND - 90 }, { x: 3990, y: GROUND - 60 }, { x: 5760, y: GROUND }, { x: 6500, y: GROUND }, { x: 8160, y: GROUND }, { x: 9080, y: GROUND }, { x: 10500, y: GROUND }, { x: 11800, y: GROUND }],
  zones: [
    {
      x0: 0,
      x1: 2400,
      lock: { type: 'slay', enemy: 'flyer', elite: 'splitting', healthMult: 51, scale: 1.9, name: 'the Half Hour' },
      spawners: [{ x: 620, y: GROUND }, { x: 1740, y: TIER2 }],
      mix: { rusher: 64, trolley: 6, musicbox: 3, shooter: 8, flyer: 8, burster: 4, brute: 5, thief: 2 },
      tollSize: 13,
    },
    {
      x0: 2400,
      x1: 4900,
      lock: { type: 'graves' },
      spawners: [{ x: 2720, y: GROUND - 60 }, { x: 3300, y: GROUND - 230 }, { x: 4520, y: GROUND }],
      mix: { rusher: 58, trolley: 7, musicbox: 7, shooter: 7, flyer: 6, burster: 5, brute: 7, support: 2, thief: 1 },
      tollSize: 13,
    },
    {
      x0: 4900,
      x1: 7400,
      lock: { type: 'holdout', seconds: 95 },
      spawners: [{ x: 5460, y: TIER2 }, { x: 6000, y: GROUND }, { x: 6780, y: TIER2 }],
      mix: { rusher: 56, trolley: 9, musicbox: 7, shooter: 7, flyer: 6, burster: 4, brute: 7, support: 3, thief: 1 },
      tollSize: 14,
    },
    {
      x0: 7400,
      x1: 9900,
      lock: { type: 'graves' },
      spawners: [{ x: 7800, y: TIER2 }, { x: 8460, y: GROUND - 110 }, { x: 9260, y: TIER2 }, { x: 9740, y: GROUND }],
      mix: { rusher: 57, trolley: 4, musicbox: 10, shooter: 7, flyer: 6, burster: 4, brute: 8, support: 3, thief: 1 },
      tollSize: 14,
    },
    {
      x0: 9900,
      x1: 12600,
      lock: { type: 'slay', enemy: 'brute', elite: 'molten', healthMult: 4.5, name: 'the Flambé' },
      spawners: [{ x: 10380, y: TIER2 }, { x: 12020, y: TIER2 }, { x: 12200, y: GROUND }],
      mix: { rusher: 58, trolley: 8, musicbox: 7, shooter: 7, flyer: 6, burster: 5, brute: 8, thief: 1 },
      tollSize: 15,
    },
  ],
  shrines: [{ x: 5200, y: TIER1 }, { x: 11230, y: GROUND - 110 }],
  chests: [{ x: 8330, y: GROUND - 110 }],
  start: { x: 150 },
  end: { x: 12800 },
  stars: [6800, 13600, 20500], // of 20,600 (median)
  decor: { theme: 'foundry', seed: 118, light: LIGHT.FURNACE },
};
