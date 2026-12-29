// Deepwarren, mission 1: a March through four encounters, down the stairs behind the door the clapper fits.
//   1. graves:  two tunnel mouths, one of them under a roof low enough to mind, and the first of them to come along it.
//   2. holdout: 85 seconds in the sorting room, where whatever comes down here is put in heaps, and a cart takes it away again.
//   3. slay:    the Doorman, a furniture mover with a door, between two walls. It does not last for ever.
//   4. graves:  three more, two of them down a long low tunnel with a cart in it and no lamps.
// The walls are new here: heroes go over them by the ledges on either side. So are the carts, which go by the clock (sim/machines.js). A shrine
// stands on the block of 1 and on top of the first wall of 3; the chest is where the tunnel of 4 comes out. Nobody makes tea in the first encounter.

import { LIGHT } from '../../shared/contracts.js';
import { GROUND, ROOF, TIER1, TIER2, block, hang, lay, ledge, plank, wall } from './terrain.js';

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
  ...lay(
    // 1: the foot of the stairs
    ledge(300, TIER1, 200),
    block(560, 150, 110),
    hang(780, 560, 250),
    ledge(900, TIER1, 300),
    ledge(1520, TIER1, 260), plank(1640, 200, 120, 240),
    ledge(1840, TIER2, 280),
    ledge(2180, TIER1, 240),
    // 2: the sorting room
    ledge(2680, TIER1, 760), plank(2700, 200, 120, 240),
    ledge(2900, TIER2, 320),
    hang(3500, 260, 300),
    ledge(3640, TIER1, 560),
    ledge(4080, TIER2, 420), plank(4500, 200, 240, 120),
    ledge(4340, TIER1, 500),
    // 3: the lobby
    ...wall(5600, 160, 200), plank(5940, 220, 120, 240),
    ledge(6140, TIER2, 340),
    ...wall(6900, 160, 220),
    ledge(7340, TIER1, 260),
    // 4: the other side
    hang(7880, 1000, 250),
    ledge(7960, TIER1, 260),
    ledge(8380, TIER1, 260),
    ledge(8760, TIER1, 240),
    ledge(9180, TIER1, 260), plank(9300, 200, 120, 240),
    ledge(9500, TIER2, 300),
    block(9880, 180, 100),
  ),
  rails: [{ x0: 2580, x1: 4920, y: GROUND, every: 9, at: 6 }, { x0: 7800, x1: 9040, y: GROUND, every: 8, at: 5 }],
  barrels: [{ x: 1440, y: GROUND }, { x: 2240, y: TIER1 }, { x: 2720, y: TIER1 }, { x: 4780, y: TIER1 }, { x: 6240, y: GROUND }, { x: 8960, y: TIER1 }, { x: 9760, y: GROUND }],
  loads: [{ x: 6560, y: GROUND - 230 }],
  beds: [{ x: 6640, y: GROUND }],
  zones: [
    {
      x0: 0,
      x1: 2500,
      lock: { type: 'graves' },
      spawners: [{ x: 1050, y: GROUND }, { x: 1980, y: TIER2 }],
      mix: { rusher: 66, coat: 5, shooter: 6, flyer: 8, burster: 10, thief: 5 },
      tollSize: 11,
    },
    {
      x0: 2500,
      x1: 5000,
      lock: { type: 'holdout', seconds: 85 },
      spawners: [{ x: 3060, y: TIER2 }, { x: 3900, y: TIER1 }, { x: 4300, y: TIER2 }],
      mix: { rusher: 62, mole: 6, coat: 4, shooter: 4, flyer: 6, burster: 10, brute: 2, support: 2, thief: 4 },
      tollSize: 13,
    },
    {
      x0: 5000,
      x1: 7700,
      lock: { type: 'slay', enemy: 'brute', elite: 'shielded', healthMult: 4.1, name: 'the Doorman' },
      spawners: [{ x: 5260, y: GROUND }, { x: 6310, y: TIER2 }],
      mix: { rusher: 62, mole: 4, coat: 8, shooter: 3, flyer: 5, burster: 10, brute: 2, support: 2, thief: 4 },
      tollSize: 13,
    },
    {
      x0: 7700,
      x1: 10200,
      lock: { type: 'graves' },
      dark: true,
      spawners: [{ x: 8090, y: TIER1 }, { x: 8510, y: TIER1 }, { x: 9650, y: TIER2 }],
      mix: { rusher: 60, mole: 10, shooter: 3, flyer: 6, burster: 12, brute: 2, support: 2, thief: 5 },
      tollSize: 14,
    },
  ],
  shrines: [{ x: 635, y: GROUND - 110 }, { x: 5680, y: GROUND - 200 }],
  chests: [{ x: 9230, y: TIER1 }],
  start: { x: 150 },
  end: { x: 10400 },
  stars: [2700, 5400, 8200], // of the 8,200 gold a person's stand-in collects (median)
  decor: { theme: 'warren', seed: 63, light: LIGHT.LAMPLIGHT },
};
