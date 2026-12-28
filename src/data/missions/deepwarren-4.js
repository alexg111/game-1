// Deepwarren, mission 4: a Vigil. One arena under a hole in the roof, from nightfall until the sun comes down it, which none of
// them can abide. A wall stands on either side of the middle: heroes have the ledges and a plank up from each, and the horde simply comes over the top.
// The night has four watches; each rings in more of them than the last and opens more tunnels. Closing one slows the flood and is
// never required. A shrine stands on top of each wall. There is no chest: elites do not come here, and they have the keys.

import { LIGHT } from '../../shared/contracts.js';
import { GROUND, ROOF, TIER1, TIER2, bank, block, ledge, mound, plank } from './terrain.js';

/** @type {import('../../shared/contracts.js').MissionDef} */
export default {
  id: 'deepwarren-4',
  name: 'Light at the End of It',
  intro: 'There is a hole in the roof, and in the morning the sun comes down it. The Warren-folk cannot abide the sun. That leaves the night.',
  type: 'vigil',
  realm: 'deepwarren',
  faction: 'warren',
  level: 14,
  width: 2700,
  groundY: GROUND,
  roof: ROOF,
  platforms: [
    ledge(220, TIER1, 360),
    block(600, 120, 200),
    ledge(740, TIER1, 220),
    ledge(860, TIER2, 240),
    mound(1140, 420, 60), // what has come down the hole so far
    ledge(1220, TIER2, 260),
    ledge(1600, TIER2, 240),
    ledge(1740, TIER1, 220),
    block(1980, 120, 200),
    ledge(2120, TIER1, 360),
  ],
  ramps: [
    plank(440, 160, 120, 200), plank(720, 160, 200, 120), // over one wall
    bank(1020, 120, 0, 60), bank(1560, 120, 60, 0),
    plank(1820, 160, 120, 200), plank(2100, 160, 200, 120), // and over the other
  ],
  barrels: [{ x: 480, y: GROUND }, { x: 1250, y: GROUND - 60 }, { x: 1450, y: GROUND - 60 }, { x: 2220, y: GROUND }],
  loads: [{ x: 1160, y: GROUND - 280 }, { x: 1540, y: GROUND - 280 }],
  zones: [
    {
      x0: 0,
      x1: 2600,
      lock: { type: 'holdout', seconds: 390 },
      spawners: [
        { x: 340, y: GROUND }, { x: 2360, y: GROUND },
        { x: 980, y: TIER2, phase: 1 },
        { x: 1720, y: TIER2, phase: 2 },
        { x: 880, y: GROUND, phase: 3 }, { x: 1820, y: GROUND, phase: 3 },
      ],
      mix: { rusher: 67, shooter: 12, flyer: 12, burster: 6, thief: 3 },
      tollSize: 11,
      build: 10,
      breather: 6,
      phases: [
        { from: 100, mix: { rusher: 57, shooter: 13, flyer: 10, burster: 8, brute: 4, support: 3, thief: 5 }, tollSize: 14, build: 9, breather: 5 },
        { from: 205, mix: { rusher: 54, shooter: 12, flyer: 12, burster: 8, brute: 6, support: 3, thief: 5 }, tollSize: 15, build: 8, breather: 5 },
        { from: 300, mix: { rusher: 54, shooter: 11, flyer: 10, burster: 10, brute: 8, support: 3, thief: 4 }, tollSize: 18, build: 7, breather: 4 },
      ],
    },
  ],
  shrines: [{ x: 660, y: GROUND - 200 }, { x: 2040, y: GROUND - 200 }],
  start: { x: 1350 },
  stars: [2500, 5000, 7600], // of 8,600 (median): lower than the other missions', as in the Barrowfields, since a night cannot be made longer
  decor: { theme: 'warren', seed: 92, light: LIGHT.SKYLIGHT, hole: 1350 },
};
