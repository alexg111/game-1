// The Foundry, mission 4: a Vigil. One arena under the great window, which is the back of the clock on the front of the building,
// from last orders until it is light, when the staff may go off duty. A kitchen range stands in the middle under a long gantry, with a block and
// a pair of gantries out to either side. The night has four watches; each rings in more of them than the last and opens more
// forges. Closing one slows the flood and is never required. A shrine stands on each of the two blocks. There is no chest: elites
// do not come here, and they have the keys.

import { LIGHT } from '../../shared/contracts.js';
import { GROUND, TIER1, TIER2, block, ledge, plank } from './terrain.js';

/** @type {import('../../shared/contracts.js').MissionDef} */
export default {
  id: 'foundry-4',
  name: 'Carriages at Dawn',
  intro: 'It says on the invitation that carriages are at dawn, and the staff are very particular about the invitation. Until then you are a guest.',
  type: 'vigil',
  realm: 'foundry',
  faction: 'clockwork',
  level: 21,
  width: 2700,
  groundY: GROUND,
  platforms: [
    ledge(160, TIER1, 420),
    ledge(240, TIER2, 260),
    block(700, 180, 110),
    ledge(960, TIER1, 200),
    ledge(1140, TIER2, 420),
    block(1200, 300, 60), // a range somebody has left on
    ledge(1540, TIER1, 200),
    block(1820, 180, 110),
    ledge(2120, TIER1, 420),
    ledge(2200, TIER2, 260),
  ],
  ramps: [
    plank(960, 200, 120, 240), plank(1100, 100, 0, 60), plank(1500, 100, 60, 0), plank(1540, 200, 240, 120),
  ],
  barrels: [{ x: 600, y: GROUND }, { x: 1240, y: GROUND - 60 }, { x: 1460, y: GROUND - 60 }, { x: 2100, y: GROUND }],
  loads: [{ x: 640, y: GROUND - 250 }, { x: 2060, y: GROUND - 250 }],
  zones: [
    {
      x0: 0,
      x1: 2600,
      lock: { type: 'holdout', seconds: 400 },
      spawners: [
        { x: 480, y: GROUND }, { x: 2220, y: GROUND },
        { x: 370, y: TIER2, phase: 1 },
        { x: 2330, y: TIER2, phase: 2 },
        { x: 1060, y: GROUND, phase: 3 }, { x: 1640, y: GROUND, phase: 3 },
      ],
      mix: { rusher: 69, shooter: 12, flyer: 12, burster: 5, thief: 2 },
      tollSize: 11,
      build: 10,
      breather: 6,
      phases: [
        { from: 105, mix: { rusher: 60, shooter: 13, flyer: 10, burster: 8, brute: 4, support: 3, thief: 2 }, tollSize: 14, build: 9, breather: 5 },
        { from: 215, mix: { rusher: 57, shooter: 12, flyer: 12, burster: 8, brute: 6, support: 3, thief: 2 }, tollSize: 15, build: 8, breather: 5 },
        { from: 310, mix: { rusher: 56, shooter: 11, flyer: 10, burster: 10, brute: 8, support: 3, thief: 2 }, tollSize: 18, build: 7, breather: 4 },
      ],
    },
  ],
  shrines: [{ x: 790, y: GROUND - 110 }, { x: 1910, y: GROUND - 110 }],
  start: { x: 1350 },
  stars: [3300, 6600, 10000], // of 11,200 (median): lower than the other missions', as in the other realms, since a night cannot be made longer
  decor: { theme: 'foundry', seed: 125, light: LIGHT.EMBERS, window: 1350 },
};
