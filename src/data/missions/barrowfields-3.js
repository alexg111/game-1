// Barrowfields, mission 3: a March through five encounters, along the route of a funeral that never arrived.
//   1. holdout: 95 seconds at the lych gate, before anybody has had time to settle.
//   2. graves:  three, over a long low bridge.
//   3. slay:    the Chief Mourner, a skeleton more than twice the height of the others.
//   4. holdout: 95 seconds at the crossroads.
//   5. slay:    the Pallbearers. They arrive as one barrow knight and come apart into two.
// The shrines are on the last ledge of 1 and the block of 3, the chest on the first ledge of 5. The top ledge of 2 is still free.
// Nobody looks after the others in the last encounter: it is hard enough (docs/DECISIONS.md, 100).

import { LIGHT } from '../../shared/contracts.js';
import { GROUND, TIER1, TIER2, TIER3, bank, block, ledge, mound, plank } from './terrain.js';

/** @type {import('../../shared/contracts.js').MissionDef} */
export default {
  id: 'barrowfields-3',
  name: 'Late for Their Own Funeral',
  intro: 'A funeral set out on Tuesday and has not arrived. The guest of honour is leading the search.',
  type: 'march',
  realm: 'barrowfields',
  faction: 'risen',
  level: 5,
  width: 12800,
  groundY: GROUND,
  platforms: [
    // 1: the lych gate
    ledge(520, TIER1, 280),
    ledge(860, TIER2, 260),
    block(1180, 200, 100),
    ledge(1440, TIER1, 260),
    ledge(1780, TIER2, 280),
    // 2: the long bridge
    ledge(2780, TIER1, 620),
    ledge(2960, TIER2, 260),
    ledge(3280, TIER3, 260),
    ledge(3620, TIER2, 260),
    mound(3960, 420, 60),
    ledge(4450, TIER1, 280),
    // 3: the ropewalk
    ledge(5120, TIER1, 260),
    ledge(5440, TIER2, 300),
    block(5820, 180, 90),
    ledge(6080, TIER1, 300),
    ledge(6440, TIER2, 260),
    ledge(6760, TIER1, 260),
    // 4: the crossroads
    block(7560, 180, 70),
    ledge(7800, TIER1, 280),
    mound(8180, 200, 100),
    ledge(8140, TIER2, 320),
    ledge(8520, TIER1, 280),
    block(8880, 200, 110),
    ledge(9140, TIER1, 220),
    // 5: the last half mile
    ledge(9760, TIER1, 260),
    mound(10100, 520, 60),
    ledge(10180, TIER2, 280),
    ledge(10700, TIER1, 260),
    ledge(11020, TIER2, 260),
    ledge(11340, TIER3, 260),
    block(11680, 200, 100),
    ledge(11920, TIER1, 240),
  ],
  ramps: [
    plank(640, 220, 120, 240),
    plank(2540, 240, 0, 120), plank(3400, 240, 120, 0), bank(3840, 120, 0, 60), bank(4380, 120, 60, 0),
    plank(5220, 220, 120, 240), plank(6220, 220, 120, 240), plank(6640, 200, 240, 120),
    bank(7980, 200, 0, 100), bank(8380, 200, 100, 0),
    bank(9980, 120, 0, 60), bank(10620, 120, 60, 0), plank(10800, 220, 120, 240),
  ],
  barrels: [{ x: 420, y: GROUND }, { x: 1480, y: GROUND }, { x: 2970, y: GROUND }, { x: 4020, y: GROUND - 60 }, { x: 6460, y: GROUND }, { x: 8280, y: GROUND - 100 }, { x: 10150, y: GROUND - 60 }, { x: 11500, y: GROUND }],
  loads: [{ x: 7140, y: GROUND - 250 }, { x: 12290, y: GROUND - 250 }],
  beds: [{ x: 2140, y: GROUND }, { x: 9145, y: GROUND }],
  zones: [
    {
      x0: 0,
      x1: 2300,
      lock: { type: 'holdout', seconds: 95 },
      spawners: [{ x: 1010, y: TIER2 }, { x: 1590, y: GROUND }],
      mix: { rusher: 63, shooter: 14, flyer: 11, burster: 7, brute: 3, thief: 2 },
      tollSize: 9,
    },
    {
      x0: 2300,
      x1: 4900,
      lock: { type: 'graves' },
      spawners: [{ x: 3080, y: GROUND }, { x: 3750, y: TIER2 }, { x: 4240, y: GROUND - 60 }],
      mix: { rusher: 58, shooter: 15, flyer: 10, burster: 8, brute: 4, support: 3, thief: 2 },
      tollSize: 10,
    },
    {
      x0: 4900,
      x1: 7300,
      lock: { type: 'slay', enemy: 'rusher', elite: null, healthMult: 130, scale: 2.2, name: 'the Chief Mourner' },
      spawners: [{ x: 5590, y: TIER2 }, { x: 6560, y: GROUND }],
      mix: { rusher: 57, shooter: 15, flyer: 10, burster: 9, brute: 4, support: 3, thief: 2 },
      tollSize: 10,
    },
    {
      x0: 7300,
      x1: 9500,
      lock: { type: 'holdout', seconds: 95 },
      spawners: [{ x: 8300, y: TIER2 }, { x: 8700, y: GROUND }],
      mix: { rusher: 55, shooter: 16, flyer: 10, burster: 9, brute: 5, support: 3, thief: 2 },
      tollSize: 11,
    },
    {
      x0: 9500,
      x1: 12400,
      lock: { type: 'slay', enemy: 'brute', elite: 'splitting', healthMult: 8, name: 'the Pallbearers' },
      spawners: [{ x: 10360, y: GROUND - 60 }, { x: 11150, y: TIER2 }, { x: 11600, y: GROUND }],
      mix: { rusher: 58, shooter: 15, flyer: 10, burster: 9, brute: 6, thief: 2 },
      tollSize: 11,
    },
  ],
  shrines: [{ x: 1920, y: TIER2 }, { x: 5910, y: GROUND - 90 }],
  chests: [{ x: 9890, y: TIER1 }],
  start: { x: 150 },
  end: { x: 12650 },
  stars: [2000, 3800, 7000], // of the 6,900 gold a bot collects (median); a person's stand-in collects 5,000
  decor: { theme: 'barrowfields', seed: 37, light: LIGHT.AFTERNOON },
};
