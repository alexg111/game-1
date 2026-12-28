// Deepwarren, mission 2: a March through four encounters, during the busy part of the night.
//   1. holdout: 90 seconds at the station where they all get off, with everybody arriving at once and a cart through the middle.
//   2. graves:  three, among three walls of luggage, one of them on top of one. The lamps have been taken home.
//   3. slay:    the Canary, who has been told that it is one: a bat two and a half times the size, and in a hurry, in the high hall.
//   4. graves:  four round the sock seam, which is worked lying down: low, then high, then low again, with a cart all the way.
// The shrines are on a high ledge of 1, the block of 3 and the second ledge of 4; the chest is on the last ledge of 4.

import { LIGHT } from '../../shared/contracts.js';
import { GROUND, ROOF, TIER1, TIER2, block, hang, lay, ledge, plank, wall } from './terrain.js';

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
  ...lay(
    // 1: the station
    ledge(260, TIER1, 520),
    ledge(620, TIER2, 260),
    ledge(980, TIER1, 480), plank(1200, 200, 120, 240),
    ledge(1400, TIER2, 320),
    ledge(1700, TIER1, 480),
    ledge(2280, TIER1, 240),
    // 2: left luggage
    ...wall(3000, 140, 160),
    ...wall(3680, 180, 220, 160),
    ...wall(4380, 140, 180, 160), plank(4700, 240, 120, 0),
    // 3: the high hall
    ledge(5420, TIER1, 300), plank(5580, 200, 120, 240),
    ledge(5780, TIER2, 280),
    ledge(6180, TIER1, 560), plank(6500, 200, 120, 240),
    ledge(6700, TIER2, 320),
    ledge(7120, TIER1, 300),
    block(7600, 160, 110),
    // 4: the sock seam
    hang(8160, 740, 250),
    ledge(8240, TIER1, 260),
    ledge(8600, TIER1, 260),
    ledge(9000, TIER1, 720),
    ledge(9080, TIER2, 420), plank(9500, 200, 240, 120),
    hang(9800, 700, 260),
    ledge(9880, TIER1, 240),
    ledge(10200, TIER1, 260),
    ledge(10620, TIER1, 260),
  ),
  rails: [{ x0: 80, x1: 2520, y: GROUND, every: 9, at: 5 }, { x0: 8080, x1: 10920, y: GROUND, every: 10, at: 4 }],
  barrels: [{ x: 1030, y: TIER1 }, { x: 2330, y: TIER1 }, { x: 2720, y: GROUND }, { x: 4830, y: GROUND }, { x: 5480, y: GROUND }, { x: 7500, y: GROUND }, { x: 9050, y: TIER1 }, { x: 9930, y: TIER1 }],
  loads: [{ x: 4120, y: GROUND - 230 }],
  beds: [{ x: 7060, y: GROUND }],
  zones: [
    {
      x0: 0,
      x1: 2600,
      lock: { type: 'holdout', seconds: 90 },
      spawners: [{ x: 420, y: TIER1 }, { x: 1620, y: TIER2 }, { x: 1960, y: TIER1 }],
      mix: { rusher: 62, coat: 8, shooter: 4, flyer: 8, burster: 10, brute: 3, thief: 5 },
      tollSize: 13,
    },
    {
      x0: 2600,
      x1: 5200,
      lock: { type: 'graves' },
      dark: true,
      spawners: [{ x: 3420, y: GROUND }, { x: 3770, y: GROUND - 220 }, { x: 5040, y: GROUND }],
      mix: { rusher: 58, mole: 12, coat: 4, shooter: 4, flyer: 5, burster: 10, support: 2, thief: 5 },
      tollSize: 13,
    },
    {
      x0: 5200,
      x1: 8000,
      lock: { type: 'slay', enemy: 'flyer', elite: 'hasted', healthMult: 53, scale: 2.5, name: 'the Canary' },
      spawners: [{ x: 5600, y: GROUND }, { x: 6880, y: TIER2 }],
      mix: { rusher: 60, mole: 4, coat: 6, shooter: 3, flyer: 10, burster: 10, brute: 2, support: 2, thief: 3 },
      tollSize: 14,
    },
    {
      x0: 8000,
      x1: 11000,
      lock: { type: 'graves' },
      spawners: [{ x: 8370, y: TIER1 }, { x: 9180, y: TIER2 }, { x: 9400, y: TIER2 }, { x: 9360, y: TIER1 }],
      mix: { rusher: 58, mole: 8, coat: 6, shooter: 3, flyer: 5, burster: 12, brute: 3, support: 2, thief: 3 },
      tollSize: 14,
    },
  ],
  shrines: [{ x: 720, y: TIER2 }, { x: 7680, y: GROUND - 110 }, { x: 8720, y: TIER1 }],
  chests: [{ x: 10740, y: TIER1 }],
  start: { x: 150 },
  end: { x: 11200 },
  stars: [3100, 6200, 9500], // of 9,500 (median)
  decor: { theme: 'warren', seed: 71, light: LIGHT.LAMPLIGHT },
};
