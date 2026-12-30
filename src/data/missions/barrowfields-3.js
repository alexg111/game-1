// Barrowfields, mission 3: a March through five encounters, along the route of a funeral that never arrived.
//   1. holdout: five waves at the lych gate, in the hollow between two hills, before anybody has had time to settle.
//   2. graves:  three, over and under a long low bridge.
//   3. slay:    the Chief Mourner, a skeleton more than twice the height of the others, over a common grave as long as a street. There are planks.
//   4. holdout: five waves at the crossroads, on the highest hill in the parish. The dogs have it to themselves as a rule.
//   5. slay:    the Pallbearers. They arrive as one barrow knight and come apart into two.
// The shrines are on the ledge over the first hill, the hill of 3 and the block of 5, the chest over the second hill of 5.
// Nobody looks after the others in the last encounter: it is hard enough (docs/DECISIONS.md, 100).

import { LIGHT } from '../../shared/contracts.js';
import { GROUND, TIER1, TIER2, TIER3, bank, block, hill, lay, ledge, mound, plank } from './terrain.js';

/** @type {import('../../shared/contracts.js').MissionDef} */
export default {
  id: 'barrowfields-3',
  name: 'Late for Their Own Funeral',
  intro: 'A funeral set out on Tuesday and has not arrived. The guest of honour is leading the search.',
  type: 'march',
  realm: 'barrowfields',
  faction: 'risen',
  level: 5,
  crowd: 0.75, // nor yet: a hero has little on so far
  width: 12800,
  groundY: GROUND,
  ...lay(
    // 1: the lych gate, down in the hollow
    ...hill(520, 420, 150),
    ledge(600, GROUND - 270, 260),
    ...hill(1740, 220, 120),
    ledge(1760, TIER2, 180),
    // 2: the long bridge
    ...hill(2640, 160, 120),
    ledge(2800, TIER1, 900),
    ledge(3050, TIER2, 400),
    ledge(3090, TIER3, 320),
    ...hill(3700, 180, 120),
    block(4300, 180, 100),
    ledge(4560, TIER1, 240),
    // 3: the ropewalk
    ledge(5060, TIER1, 200),
    ledge(5340, TIER1, 200),
    ledge(5620, TIER1, 200),
    ledge(5900, TIER1, 200),
    ...hill(6460, 280, 140),
    ledge(6500, GROUND - 260, 200),
    // 4: the crossroads
    bank(7500, 240, 0, 120), mound(7740, 240, 120), bank(7980, 240, 120, 240), mound(8220, 280, 240), bank(8500, 240, 240, 120), mound(8740, 240, 120), bank(8980, 240, 120, 0),
    ledge(8260, TIER3, 200),
    // 5: the last half mile
    ...hill(9880, 160, 80),
    ...hill(10500, 200, 140),
    ledge(10500, GROUND - 260, 200),
    block(11120, 180, 100),
    ledge(11440, TIER1, 260), plank(11540, 200, 120, 240),
    ledge(11740, TIER2, 280),
  ),
  plots: [
    { x: 560, w: 160, y: GROUND - 150 }, { x: 1290, w: 160, y: GROUND },
    { x: 3060, w: 130, y: GROUND }, { x: 3310, w: 130, y: GROUND }, { x: 4560, w: 220, y: GROUND },
    { x: 5080, w: 420, y: GROUND }, { x: 5620, w: 420, y: GROUND },
    { x: 8770, w: 180, y: GROUND - 120 }, { x: 9240, w: 200, y: GROUND },
    { x: 11380, w: 240, y: GROUND }, { x: 12060, w: 260, y: GROUND },
  ],
  barrels: [{ x: 900, y: GROUND - 150 }, { x: 2720, y: GROUND - 120 }, { x: 4200, y: GROUND }, { x: 4990, y: GROUND }, { x: 6700, y: GROUND - 140 }, { x: 8250, y: GROUND - 240 }, { x: 8480, y: GROUND - 240 }, { x: 10660, y: GROUND - 140 }, { x: 11340, y: GROUND }],
  loads: [{ x: 7140, y: GROUND - 250 }, { x: 12290, y: GROUND - 250 }],
  beds: [{ x: 11720, y: GROUND }],
  zones: [
    {
      x0: 0,
      x1: 2300,
      lock: { type: 'holdout', seconds: 90 },
      spawners: [{ x: 820, y: GROUND - 150 }, { x: 1850, y: TIER2 }],
      mix: { rusher: 60, hound: 9, shooter: 10, flyer: 11, burster: 6, brute: 3, thief: 1 },
      tollSize: 13,
    },
    {
      x0: 2300,
      x1: 4900,
      lock: { type: 'graves' },
      spawners: [{ x: 3250, y: GROUND }, { x: 3150, y: TIER2 }, { x: 3790, y: GROUND - 120 }],
      mix: { rusher: 58, hound: 5, ghost: 6, shooter: 10, flyer: 9, burster: 6, brute: 4, support: 2 },
      tollSize: 14,
    },
    {
      x0: 4900,
      x1: 7300,
      lock: { type: 'slay', enemy: 'rusher', elite: null, healthMult: 28, scale: 2.2, name: 'the Chief Mourner' },
      spawners: [{ x: 5560, y: GROUND }, { x: 6600, y: GROUND - 260 }],
      mix: { rusher: 59, ghost: 10, shooter: 8, flyer: 9, burster: 6, brute: 4, support: 3, thief: 1 },
      tollSize: 14,
    },
    {
      x0: 7300,
      x1: 9500,
      lock: { type: 'holdout', seconds: 90 },
      spawners: [{ x: 7860, y: GROUND - 120 }, { x: 8360, y: GROUND - 240 }],
      mix: { rusher: 56, hound: 14, shooter: 8, flyer: 9, burster: 5, brute: 5, support: 2, thief: 1 },
      tollSize: 15,
    },
    {
      x0: 9500,
      x1: 12400,
      lock: { type: 'slay', enemy: 'brute', elite: 'splitting', healthMult: 4.1, name: 'the Pallbearers' },
      spawners: [{ x: 9960, y: GROUND - 80 }, { x: 11880, y: TIER2 }, { x: 11960, y: GROUND }],
      mix: { rusher: 58, hound: 6, ghost: 6, shooter: 9, flyer: 9, burster: 6, brute: 6 },
      tollSize: 15,
    },
  ],
  shrines: [{ x: 790, y: GROUND - 270 }, { x: 6560, y: GROUND - 140 }, { x: 11210, y: GROUND - 100 }],
  chests: [{ x: 10600, y: GROUND - 260 }],
  start: { x: 150 },
  end: { x: 12650 },
  stars: [2400, 4800, 7300], // of 7,300 (median)
  decor: { theme: 'barrowfields', seed: 37, light: LIGHT.AFTERNOON },
};
