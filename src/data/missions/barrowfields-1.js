// Barrowfields, mission 1: a March through three encounters, each with its own lock.
//   1. graves:  two open graves to close. It teaches the spawner.
//   2. holdout: survive 90 seconds in the chapel ruins. Its three graves are optional.
//   3. slay:    the Barrow Giant, a barrow knight with six times the usual health, guards the road. Its three
//               graves are optional.
// Then the walk to the bell at `end`.
// Two shrines stand on the road itself, on the masonry everybody has to climb over, and give the same every time: this is
// where a player finds out what they are. The chest is off the road, up two ledges, past where most of the keys turn up.
// The first barrel stands by the first grave, the first bed under the second one's ledge, and the barrow road has a barrel on top of the
// barrow, to be sent down either side.
// A thief may come from the second encounter on; nobody who looks after the others does until the second mission.

import { BLESSING, LIGHT } from '../../shared/contracts.js';
import { GROUND, TIER1, TIER2, TIER3, bank, block, ledge, mound, plank } from './terrain.js';

/** @type {import('../../shared/contracts.js').MissionDef} */
export default {
  id: 'barrowfields-1',
  name: 'Nobody Stays Buried',
  intro: 'A bell rang over the Barrowfields this morning, and the residents took it personally. Kindly put them back.',
  type: 'march',
  realm: 'barrowfields',
  faction: 'risen',
  level: 1,
  crowd: 0.85, // somebody's first: not the full house yet
  width: 9000,
  groundY: GROUND,
  platforms: [
    // 1: the lych field, and a low barrow to walk over
    mound(560, 260, 70),
    ledge(1280, TIER1, 240),
    ledge(1540, TIER2, 290),
    ledge(2000, TIER2, 300),
    // 2: the chapel ruins, with the mason's scaffolding still up
    ledge(2620, TIER1, 280),
    ledge(2960, TIER2, 300),
    block(3660, 180, 100),
    ledge(3900, TIER1, 280),
    ledge(4240, TIER2, 300),
    ledge(4580, TIER1, 240),
    // 3: the barrow road, and the barrow
    block(5150, 150, 70),
    ledge(5400, TIER1, 260),
    ledge(5720, TIER2, 260),
    mound(6060, 280, 120),
    ledge(6060, TIER3, 280),
    ledge(6400, TIER2, 260),
    ledge(6700, TIER1, 260),
    block(7050, 200, 110),
    ledge(7350, TIER1, 260),
    ledge(7680, TIER2, 280),
    block(8000, 180, 90),
  ],
  ramps: [
    bank(420, 140, 0, 70), bank(820, 140, 70, 0), plank(1520, 240, 120, 0),
    plank(2740, 220, 120, 240), plank(4020, 220, 120, 240),
    bank(5820, 240, 0, 120), bank(6340, 240, 120, 0),
  ],
  barrels: [{ x: 985, y: GROUND }, { x: 2560, y: GROUND }, { x: 3260, y: GROUND }, { x: 5430, y: GROUND }, { x: 6200, y: GROUND - 120 }, { x: 8300, y: GROUND }],
  loads: [{ x: 3450, y: GROUND - 250 }],
  beds: [{ x: 1880, y: GROUND }, { x: 7645, y: GROUND }],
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
      mix: { rusher: 63, shooter: 15, flyer: 10, burster: 7, brute: 3, thief: 2 },
      tollSize: 13,
    },
    {
      x0: 4900,
      x1: 8600,
      lock: { type: 'slay', enemy: 'brute', elite: null, healthMult: 4.5, name: 'the Barrow Giant' },
      spawners: [{ x: 5560, y: GROUND }, { x: 6200, y: TIER3 }, { x: 7500, y: GROUND }],
      mix: { rusher: 61, shooter: 15, flyer: 10, burster: 8, brute: 4, thief: 2 },
      tollSize: 15,
    },
  ],
  shrines: [{ x: 3750, y: GROUND - 100, gives: BLESSING.SPLITSHOT }, { x: 7150, y: GROUND - 110, gives: BLESSING.STONESKIN }],
  chests: [{ x: 7830, y: TIER2 }],
  start: { x: 150 },
  end: { x: 8850 },
  stars: [500, 1000, 1600], // score needed: about a third, two thirds and a little over the gold a bot collects (median 1,500)
  decor: { theme: 'barrowfields', seed: 11, light: LIGHT.AFTERNOON },
};
