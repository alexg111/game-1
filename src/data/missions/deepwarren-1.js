// Deepwarren, mission 1: a March through four encounters, down the stairs behind the door the clapper fits.
//   1. graves:  two tunnel mouths, and the first of them to come along the roof.
//   2. holdout: 85 seconds in the sorting room, where whatever comes down here is put in heaps.
//   3. slay:    the Doorman, a furniture mover with a door. A shove gets past it.
//   4. graves:  three more, on either side of a wall only they can climb.
// The walls are new here: heroes go over them by the ledges on either side. A shrine stands on the block of 1 and on top of the
// wall of 3; the chest is on the high ledge of 4. Nobody makes tea in the first encounter.

import { LIGHT } from '../../shared/contracts.js';
import { GROUND, ROOF, TIER1, TIER2, bank, block, ledge, mound, plank, wall } from './terrain.js';

/** @type {import('../../shared/contracts.js').MissionDef} */
export default {
  id: 'deepwarren-1',
  name: 'Mind Your Head',
  intro: 'The clapper fits a small door that nobody remembers putting in. Behind it are some stairs, a great many odd socks, and whoever has been taking them.',
  type: 'march',
  realm: 'deepwarren',
  faction: 'warren',
  level: 11,
  width: 10600,
  groundY: GROUND,
  roof: ROOF,
  platforms: [
    // 1: the foot of the stairs
    ledge(460, TIER1, 240),
    block(800, 150, 110),
    ledge(1050, TIER1, 260),
    ledge(1380, TIER2, 280),
    block(1760, 180, 90),
    ledge(2020, TIER1, 260),
    // 2: the sorting room
    ledge(2700, TIER1, 260),
    ledge(3020, TIER2, 300),
    ledge(3380, TIER1, 240),
    mound(3680, 220, 70),
    ledge(3960, TIER1, 260),
    ledge(4280, TIER2, 300),
    ledge(4640, TIER1, 240),
    // 3: the lobby
    ledge(5200, TIER1, 240),
    ...wall(5850, 160, 200),
    ledge(6320, TIER2, 280),
    ledge(6680, TIER1, 260),
    block(7020, 180, 90),
    ledge(7300, TIER1, 220),
    // 4: the other side
    ledge(7920, TIER1, 260),
    ledge(8240, TIER2, 260),
    ...wall(8700, 180, 220),
    ledge(9180, TIER2, 300),
    ledge(9540, TIER1, 260),
    block(9860, 200, 100),
  ],
  ramps: [
    plank(220, 240, 0, 120), plank(1180, 200, 120, 240),
    plank(2820, 200, 120, 240), plank(3320, 200, 240, 120), bank(3540, 140, 0, 70), bank(3900, 140, 70, 0), plank(4080, 200, 120, 240), plank(4580, 200, 240, 120),
    plank(6600, 200, 240, 120),
    plank(8040, 200, 120, 240), plank(9480, 200, 240, 120),
  ],
  barrels: [{ x: 1080, y: GROUND }, { x: 2050, y: TIER1 }, { x: 2640, y: GROUND }, { x: 3790, y: GROUND - 70 }, { x: 6900, y: GROUND }, { x: 9210, y: TIER2 }, { x: 9590, y: GROUND }],
  loads: [{ x: 1710, y: GROUND - 230 }, { x: 5545, y: GROUND - 230 }, { x: 9130, y: GROUND - 230 }],
  beds: [{ x: 6270, y: GROUND }],
  zones: [
    {
      x0: 0,
      x1: 2500,
      lock: { type: 'graves' },
      spawners: [{ x: 1200, y: GROUND }, { x: 2150, y: TIER1 }],
      mix: { rusher: 67, shooter: 13, flyer: 11, burster: 6, thief: 3 },
      tollSize: 11,
    },
    {
      x0: 2500,
      x1: 5000,
      lock: { type: 'holdout', seconds: 85 },
      spawners: [{ x: 3170, y: TIER2 }, { x: 4100, y: GROUND }, { x: 4430, y: TIER2 }],
      mix: { rusher: 61, shooter: 13, flyer: 10, burster: 7, brute: 3, support: 2, thief: 4 },
      tollSize: 13,
    },
    {
      x0: 5000,
      x1: 7700,
      lock: { type: 'slay', enemy: 'brute', elite: 'shielded', healthMult: 8, name: 'the Doorman' },
      spawners: [{ x: 5500, y: GROUND }, { x: 6460, y: TIER2 }],
      mix: { rusher: 60, shooter: 13, flyer: 10, burster: 8, brute: 3, support: 2, thief: 4 },
      tollSize: 13,
    },
    {
      x0: 7700,
      x1: 10200,
      lock: { type: 'graves' },
      spawners: [{ x: 8100, y: GROUND }, { x: 9330, y: TIER2 }, { x: 9680, y: GROUND }],
      mix: { rusher: 58, shooter: 14, flyer: 10, burster: 8, brute: 4, support: 2, thief: 4 },
      tollSize: 14,
    },
  ],
  shrines: [{ x: 1850, y: GROUND - 90 }, { x: 5930, y: GROUND - 200 }],
  chests: [{ x: 8370, y: TIER2 }],
  start: { x: 150 },
  end: { x: 10400 },
  stars: [2500, 5000, 8000], // a person's stand-in collects 8,000 gold here (median), a much weaker one 6,800
  decor: { theme: 'warren', seed: 63, light: LIGHT.LAMPLIGHT },
};
