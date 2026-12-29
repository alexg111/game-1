// Barrowfields, mission 1: a March through three encounters, each with its own lock.
//   1. graves:  two open graves to close. It teaches the spawner.
//   2. holdout: survive five waves in the chapel ruins. Its three graves are optional. The first fresh earth is here, and the first dogs.
//   3. slay:    the Barrow Giant, a barrow knight with six times the usual health, guards the road. Its three
//               graves are optional. Somebody's great-aunt lives here.
// Then the walk to the bell at `end`.
// Two shrines stand on the road itself, on what everybody has to climb over, and give the same every time: this is
// where a player finds out what they are. The chest is off the road, up two ledges, past where most of the keys turn up.
// The first barrel stands by the first grave, the first bed under the second one's ledge, and the barrow road has a barrel on top of the
// barrow, to be sent down the far side.
// A thief may come from the second encounter on; nobody who looks after the others does until the second mission.

import { BLESSING, LIGHT } from '../../shared/contracts.js';
import { GROUND, TIER1, TIER2, block, hill, lay, ledge, plank } from './terrain.js';

/** @type {import('../../shared/contracts.js').MissionDef} */
export default {
  id: 'barrowfields-1',
  name: 'Nobody Stays Buried',
  intro: 'A bell rang over the Barrowfields this morning, and the residents took it personally. Kindly put them back.',
  type: 'march',
  realm: 'barrowfields',
  faction: 'risen',
  level: 1,
  crowd: 0.75, // somebody's first: not the full house yet
  width: 9000,
  groundY: GROUND,
  ...lay(
    // 1: the lych field, and a low barrow to walk over
    ...hill(560, 260, 70),
    ledge(1280, TIER1, 240), plank(1520, 240, 120, 0),
    ledge(1540, TIER2, 290),
    ledge(2000, TIER2, 300),
    // 2: the chapel ruins, with the mason's scaffolding still up
    ledge(2620, TIER1, 280), plank(2740, 220, 120, 240),
    ledge(2960, TIER2, 300),
    block(3660, 180, 100),
    ledge(3900, TIER1, 280), plank(4020, 220, 120, 240),
    ledge(4240, TIER2, 300),
    ledge(4580, TIER1, 240),
    // 3: the barrow road: up and down, and up again
    ...hill(5440, 200, 80),
    ...hill(6180, 340, 130),
    ledge(6230, GROUND - 260, 240),
    ...hill(7080, 220, 100),
    ledge(7350, TIER1, 260),
    ledge(7680, TIER2, 280),
    block(8000, 180, 90),
  ),
  plots: [{ x: 3400, w: 190, y: GROUND }, { x: 4440, w: 190, y: GROUND }, { x: 6230, w: 220, y: GROUND - 130 }, { x: 7830, w: 150, y: GROUND }],
  barrels: [{ x: 985, y: GROUND }, { x: 2560, y: GROUND }, { x: 3260, y: GROUND }, { x: 5610, y: GROUND - 80 }, { x: 6490, y: GROUND - 130 }, { x: 8300, y: GROUND }],
  loads: [{ x: 3450, y: GROUND - 250 }],
  beds: [{ x: 1880, y: GROUND }, { x: 7760, y: GROUND }],
  zones: [
    {
      x0: 0,
      x1: 2400,
      lock: { type: 'graves' },
      spawners: [{ x: 1100, y: GROUND }, { x: 2160, y: TIER2 }],
      mix: { rusher: 70, shooter: 15, flyer: 10, burster: 5 },
      tollSize: 8,
    },
    {
      x0: 2400,
      x1: 4900,
      lock: { type: 'holdout', seconds: 90 },
      spawners: [{ x: 3150, y: GROUND }, { x: 4390, y: TIER2 }, { x: 4700, y: GROUND }],
      mix: { rusher: 62, hound: 6, shooter: 12, flyer: 10, burster: 6, brute: 3, thief: 1 },
      tollSize: 13,
    },
    {
      x0: 4900,
      x1: 8600,
      lock: { type: 'slay', enemy: 'brute', elite: null, healthMult: 4.5, name: 'the Barrow Giant' },
      spawners: [{ x: 5540, y: GROUND - 80 }, { x: 6350, y: GROUND - 260 }, { x: 7580, y: GROUND }],
      mix: { rusher: 60, hound: 5, ghost: 4, shooter: 11, flyer: 9, burster: 6, brute: 4, thief: 1 },
      tollSize: 15,
    },
  ],
  shrines: [{ x: 3750, y: GROUND - 100, gives: BLESSING.SPLITSHOT }, { x: 7190, y: GROUND - 100, gives: BLESSING.STONESKIN }],
  chests: [{ x: 7830, y: TIER2 }],
  start: { x: 150 },
  end: { x: 8850 },
  stars: [500, 1000, 1600], // score needed: about a third, two thirds and a little over the gold a person's stand-in collects (median 1,600)
  decor: { theme: 'barrowfields', seed: 11, light: LIGHT.AFTERNOON },
};
