// Deepwarren, mission 2: a March through four encounters, during the busy part of the night.
//   1. holdout: 90 seconds at the clocking-on point, with everybody arriving at once.
//   2. graves:  three, on both sides of a wall.
//   3. slay:    the Canary, who has been told that it is one: a bat two and a half times the size, and in a hurry.
//   4. graves:  four round the sock seam, two of them one above the other.
// The shrines are on the high ledge of 1, the last block of 3 and the wall of 4; the chest is on the last but one ledge of 4.

import { LIGHT } from '../../shared/contracts.js';
import { GROUND, ROOF, TIER1, TIER2, bank, block, ledge, mound, plank, wall } from './terrain.js';

/** @type {import('../../shared/contracts.js').MissionDef} */
export default {
  id: 'deepwarren-2',
  name: 'The Night Shift',
  intro: 'They work nights, because that is when people put things down. The shift is about to change, so there will be two of everybody.',
  type: 'march',
  realm: 'deepwarren',
  faction: 'warren',
  level: 12,
  width: 11400,
  groundY: GROUND,
  roof: ROOF,
  platforms: [
    // 1: the clocking-on point
    ledge(300, TIER1, 240),
    ledge(600, TIER2, 240),
    ...wall(1060, 160, 180),
    ledge(1500, TIER2, 320),
    ledge(1900, TIER1, 260),
    block(2260, 180, 100),
    // 2: the props
    mound(2760, 500, 60),
    ledge(2860, TIER2, 260),
    ledge(3180, TIER1, 260),
    ledge(3500, TIER2, 300),
    ...wall(4180, 180, 220, 220),
    ledge(4660, TIER2, 260),
    // 3: the high hall
    ledge(5420, TIER1, 300),
    ledge(5780, TIER2, 260),
    block(6120, 180, 90),
    ledge(6380, TIER1, 340),
    ledge(6780, TIER2, 280),
    ledge(7120, TIER1, 240),
    ledge(7440, TIER2, 240),
    block(7720, 160, 110),
    // 4: the sock seam
    ...wall(8260, 200, 160),
    ledge(8740, TIER2, 300),
    ledge(9100, TIER1, 420),
    ledge(9180, TIER2, 300),
    ledge(9580, TIER2, 240),
    ledge(9880, TIER1, 260),
    mound(10220, 220, 120),
    ledge(10500, TIER1, 240),
  ],
  ramps: [
    plank(400, 200, 120, 240), plank(1820, 200, 240, 120),
    bank(2650, 110, 0, 60), bank(3260, 120, 60, 0), plank(3060, 200, 240, 120), plank(3300, 200, 120, 240),
    plank(5580, 200, 120, 240), plank(6580, 200, 120, 240), plank(7240, 200, 120, 240),
    plank(9380, 200, 120, 240), plank(9740, 200, 240, 120), bank(9980, 240, 0, 120), bank(10440, 240, 120, 0),
  ],
  barrels: [{ x: 1560, y: TIER2 }, { x: 2790, y: GROUND - 60 }, { x: 4720, y: GROUND }, { x: 5490, y: GROUND }, { x: 7600, y: GROUND }, { x: 8540, y: GROUND }, { x: 9210, y: TIER1 }, { x: 10330, y: GROUND - 120 }],
  loads: [{ x: 2210, y: GROUND - 230 }, { x: 3870, y: GROUND - 230 }],
  beds: [{ x: 240, y: GROUND }, { x: 6990, y: GROUND }],
  zones: [
    {
      x0: 0,
      x1: 2600,
      lock: { type: 'holdout', seconds: 90 },
      spawners: [{ x: 440, y: GROUND }, { x: 1660, y: TIER2 }, { x: 2080, y: GROUND }],
      mix: { rusher: 63, shooter: 13, flyer: 10, burster: 7, brute: 3, thief: 4 },
      tollSize: 13,
    },
    {
      x0: 2600,
      x1: 5200,
      lock: { type: 'graves' },
      spawners: [{ x: 3010, y: GROUND - 60 }, { x: 3650, y: TIER2 }, { x: 4800, y: GROUND }],
      mix: { rusher: 59, shooter: 14, flyer: 10, burster: 8, brute: 3, support: 2, thief: 4 },
      tollSize: 13,
    },
    {
      x0: 5200,
      x1: 8000,
      lock: { type: 'slay', enemy: 'flyer', elite: 'hasted', healthMult: 53, scale: 2.5, name: 'the Canary' },
      spawners: [{ x: 5600, y: GROUND }, { x: 6920, y: TIER2 }],
      mix: { rusher: 57, shooter: 13, flyer: 12, burster: 8, brute: 4, support: 2, thief: 4 },
      tollSize: 14,
    },
    {
      x0: 8000,
      x1: 11000,
      lock: { type: 'graves' },
      spawners: [{ x: 8620, y: GROUND }, { x: 8890, y: TIER2 }, { x: 9330, y: TIER2 }, { x: 9330, y: TIER1 }],
      mix: { rusher: 57, shooter: 14, flyer: 10, burster: 8, brute: 5, support: 2, thief: 4 },
      tollSize: 14,
    },
  ],
  shrines: [{ x: 720, y: TIER2 }, { x: 7800, y: GROUND - 110 }, { x: 8360, y: GROUND - 160 }],
  chests: [{ x: 10010, y: TIER1 }],
  start: { x: 150 },
  end: { x: 11200 },
  stars: [2700, 5400, 8600], // of the 8,100 gold a person's stand-in collects (median)
  decor: { theme: 'warren', seed: 71, light: LIGHT.LAMPLIGHT },
};
