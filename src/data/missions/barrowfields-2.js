// Barrowfields, mission 2: a March through four encounters.
//   1. graves:  three, one of them up on a terrace.
//   2. slay:    the Head Crow, a carrion crow two and a half times the size, under an open sky.
//   3. holdout: 90 seconds on the allotments.
//   4. graves:  one on its own and three in one stack, which is what the parish did when it ran out of room.
// Quiet spots kept free for later: the low terrace of 1, the first ledge of 2, the last block of 3, the last ledge of 4.

import { LIGHT } from '../../shared/contracts.js';
import { GROUND, TIER1, TIER2, TIER3, block, ledge } from './terrain.js';

/** @type {import('../../shared/contracts.js').MissionDef} */
export default {
  id: 'barrowfields-2',
  name: 'A Grave Shortage',
  intro: 'The parish has run out of room and started stacking. The residents would like a word about the neighbours upstairs.',
  type: 'march',
  realm: 'barrowfields',
  faction: 'risen',
  level: 2,
  width: 11100,
  groundY: GROUND,
  platforms: [
    // 1: the terraces
    block(420, 560, 60),
    block(560, 300, 120),
    ledge(1080, TIER1, 260),
    ledge(1400, TIER2, 320),
    ledge(1780, TIER1, 240),
    block(2100, 260, 90),
    // 2: the open field
    ledge(2820, TIER1, 300),
    ledge(3180, TIER2, 240),
    block(3500, 160, 80),
    ledge(3720, TIER1, 340),
    ledge(4100, TIER2, 240),
    ledge(4380, TIER3, 280),
    ledge(4720, TIER1, 260),
    block(5050, 200, 100),
    // 3: the allotments
    block(5640, 640, 60),
    ledge(5700, TIER2, 240),
    ledge(6040, TIER1, 200),
    ledge(6420, TIER1, 260),
    ledge(6740, TIER2, 320),
    ledge(7120, TIER1, 240),
    block(7460, 200, 110),
    // 4: the stack
    block(8120, 180, 70),
    ledge(8380, TIER1, 240),
    ledge(8680, TIER2, 220),
    ledge(8980, TIER1, 420),
    ledge(9050, TIER2, 340),
    ledge(9110, TIER3, 260),
    ledge(9500, TIER2, 220),
    ledge(9780, TIER1, 280),
    block(10180, 220, 120),
  ],
  zones: [
    {
      x0: 0,
      x1: 2600,
      lock: { type: 'graves' },
      spawners: [{ x: 1200, y: GROUND }, { x: 1560, y: TIER2 }, { x: 2230, y: GROUND - 90 }],
      mix: { rusher: 67, shooter: 14, flyer: 12, burster: 6, brute: 1 },
      tollSize: 8,
    },
    {
      x0: 2600,
      x1: 5400,
      lock: { type: 'slay', enemy: 'flyer', elite: 'hasted', healthMult: 80, scale: 2.5, name: 'the Head Crow' },
      spawners: [{ x: 3400, y: GROUND }, { x: 4520, y: TIER3 }],
      mix: { rusher: 66, shooter: 12, flyer: 12, burster: 6, brute: 4 },
      tollSize: 9,
    },
    {
      x0: 5400,
      x1: 7900,
      lock: { type: 'holdout', seconds: 90 },
      spawners: [{ x: 5880, y: GROUND - 60 }, { x: 6900, y: TIER2 }, { x: 7390, y: GROUND }],
      mix: { rusher: 63, shooter: 15, flyer: 10, burster: 8, brute: 4 },
      tollSize: 10,
    },
    {
      x0: 7900,
      x1: 10700,
      lock: { type: 'graves' },
      spawners: [{ x: 8590, y: GROUND }, { x: 9330, y: TIER1 }, { x: 9120, y: TIER2 }, { x: 9260, y: TIER3 }],
      mix: { rusher: 62, shooter: 15, flyer: 10, burster: 8, brute: 5 },
      tollSize: 11,
    },
  ],
  start: { x: 150 },
  end: { x: 10950 },
  stars: [1100, 2200, 3600], // of the 3,500 gold a bot collects (median); a person's stand-in collects 2,900
  decor: { theme: 'barrowfields', seed: 24, light: LIGHT.BLUE_HOUR },
};
