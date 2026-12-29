// Barrowfields, mission 2: a March through four encounters.
//   1. graves:  three, on a terraced hill, one to a terrace and one at the foot of it.
//   2. slay:    the Head Crow, a carrion crow two and a half times the size, over open fields with nothing in them to get under.
//   3. holdout: five waves on the allotments, where everything has just been dug over.
//   4. graves:  one on its own and three in one stack, which is what the parish did when it ran out of room.
// The shrines are on the ledge over the first field and, on the road itself, the shed of 3 and the first block of 4, which is where weak players
// lose this one; the chest is on the ledge over the last hill. The third encounter is the first in the
// game with somebody in it who looks after the others, and the only one here: the last is hard enough (docs/DECISIONS.md, 100).

import { LIGHT } from '../../shared/contracts.js';
import { GROUND, TIER1, TIER2, TIER3, bank, block, hill, lay, ledge, mound, plank } from './terrain.js';

/** @type {import('../../shared/contracts.js').MissionDef} */
export default {
  id: 'barrowfields-2',
  name: 'A Grave Shortage',
  intro: 'The parish has run out of room and started stacking. The residents would like a word about the neighbours upstairs.',
  type: 'march',
  realm: 'barrowfields',
  faction: 'risen',
  level: 2,
  crowd: 0.85, // nor for the second
  width: 11100,
  groundY: GROUND,
  ...lay(
    // 1: the terraces
    bank(300, 200, 0, 100), mound(500, 260, 100), bank(760, 200, 100, 200), mound(960, 360, 200), bank(1320, 200, 200, 100), mound(1520, 260, 100), bank(1780, 200, 100, 0),
    ledge(1040, GROUND - 320, 200),
    ledge(2080, TIER1, 300),
    // 2: the open fields
    ...hill(3100, 460, 60, 150),
    ledge(3200, GROUND - 190, 240),
    ...hill(4300, 300, 120),
    ledge(4350, GROUND - 250, 200),
    // 3: the allotments, with a wall between each and the next, and the shed
    block(5740, 60, 50),
    block(6010, 60, 50),
    ledge(5700, TIER1, 230),
    block(6340, 200, 110),
    ledge(6600, TIER1, 260), plank(6680, 200, 120, 240),
    ledge(6880, TIER2, 300),
    ...hill(7380, 200, 90),
    // 4: the stack
    block(8120, 180, 70),
    ledge(8380, TIER1, 240), plank(8480, 200, 120, 240),
    ledge(8680, TIER2, 220), plank(8740, 240, 0, 120),
    ledge(8980, TIER1, 420),
    ledge(9050, TIER2, 340),
    ledge(9110, TIER3, 260),
    ...hill(9800, 280, 130),
    ledge(9840, GROUND - 270, 200),
  ),
  plots: [
    { x: 540, w: 180, y: GROUND - 100 }, { x: 2300, w: 200, y: GROUND },
    { x: 3300, w: 200, y: GROUND - 60 }, { x: 3780, w: 220, y: GROUND }, { x: 4900, w: 240, y: GROUND },
    { x: 5560, w: 150, y: GROUND }, { x: 5830, w: 150, y: GROUND }, { x: 6100, w: 150, y: GROUND }, { x: 6880, w: 280, y: GROUND },
    { x: 8330, w: 200, y: GROUND }, { x: 10380, w: 200, y: GROUND },
  ],
  barrels: [{ x: 990, y: GROUND - 200 }, { x: 1290, y: GROUND - 200 }, { x: 4520, y: GROUND - 120 }, { x: 6300, y: GROUND }, { x: 7180, y: GROUND }, { x: 9060, y: TIER1 }, { x: 10040, y: GROUND - 130 }],
  loads: [{ x: 6180, y: GROUND - 240 }],
  beds: [{ x: 2760, y: GROUND }, { x: 5200, y: GROUND }],
  zones: [
    {
      x0: 0,
      x1: 2600,
      lock: { type: 'graves' },
      spawners: [{ x: 1140, y: GROUND - 200 }, { x: 1650, y: GROUND - 100 }, { x: 2230, y: GROUND }],
      mix: { rusher: 62, hound: 8, shooter: 10, flyer: 12, burster: 6, brute: 2 },
      tollSize: 11,
    },
    {
      x0: 2600,
      x1: 5400,
      lock: { type: 'slay', enemy: 'flyer', elite: 'hasted', healthMult: 24, scale: 2.5, name: 'the Head Crow' },
      spawners: [{ x: 3180, y: GROUND - 60 }, { x: 4450, y: GROUND - 250 }],
      mix: { rusher: 60, hound: 6, shooter: 7, flyer: 17, burster: 5, brute: 3, thief: 2 },
      tollSize: 13,
    },
    {
      x0: 5400,
      x1: 7900,
      lock: { type: 'holdout', seconds: 90 },
      spawners: [{ x: 6650, y: GROUND }, { x: 7030, y: TIER2 }, { x: 7480, y: GROUND - 90 }],
      mix: { rusher: 61, ghost: 7, shooter: 10, flyer: 9, burster: 6, brute: 4, support: 2, thief: 1 },
      tollSize: 14,
    },
    {
      x0: 7900,
      x1: 10700,
      lock: { type: 'graves' },
      spawners: [{ x: 8590, y: GROUND }, { x: 9330, y: TIER1 }, { x: 9120, y: TIER2 }, { x: 9260, y: TIER3 }],
      mix: { rusher: 60, hound: 7, ghost: 4, shooter: 9, flyer: 9, burster: 6, brute: 4, thief: 1 },
      tollSize: 15,
    },
  ],
  shrines: [{ x: 3320, y: GROUND - 190 }, { x: 6440, y: GROUND - 110 }, { x: 8210, y: GROUND - 70 }],
  chests: [{ x: 9940, y: GROUND - 270 }],
  start: { x: 150 },
  end: { x: 10950 },
  stars: [1300, 2600, 4000], // of the 4,000 gold a person's stand-in collects (median)
  decor: { theme: 'barrowfields', seed: 24, light: LIGHT.BLUE_HOUR },
};
