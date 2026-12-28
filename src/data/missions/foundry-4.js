// The Foundry, mission 4: a Vigil. One arena under the great window, which is the back of the clock on the front of the building,
// from last orders until it is light, when the staff may go off duty. A kitchen range stands in the middle with a press over it and one on either side,
// and two long belts bring everybody to them. The night has four watches; each rings in more of them than the last and opens more
// forges. Closing one slows the flood and is never required. A shrine stands on each of the two upper gantries, off the belts. There is no chest: elites
// do not come here, and they have the keys.

import { LIGHT } from '../../shared/contracts.js';
import { GROUND, TIER1, TIER2, block, lay, ledge, plank } from './terrain.js';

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
  ...lay(
    ledge(160, TIER1, 760),
    ledge(300, TIER2, 300), plank(600, 200, 240, 120),
    plank(1100, 100, 0, 60), block(1200, 300, 60), plank(1500, 100, 60, 0), // a range somebody has left on
    plank(1900, 200, 120, 240), ledge(2100, TIER2, 300),
    ledge(1780, TIER1, 760),
  ),
  belts: [{ x: 200, w: 600, y: TIER1, v: 90 }, { x: 1900, w: 600, y: TIER1, v: -90 }],
  presses: [{ x: 1350, y: GROUND - 60, every: 5, at: 8 }, { x: 1010, y: GROUND, every: 5, at: 4.7 }, { x: 1690, y: GROUND, every: 5, at: 6.4 }],
  barrels: [{ x: 640, y: GROUND }, { x: 1230, y: GROUND - 60 }, { x: 1470, y: GROUND - 60 }, { x: 2060, y: GROUND }],
  zones: [
    {
      x0: 0,
      x1: 2600,
      lock: { type: 'holdout', seconds: 400 },
      spawners: [
        { x: 480, y: GROUND }, { x: 2220, y: GROUND },
        { x: 520, y: TIER2, phase: 1 },
        { x: 2180, y: TIER2, phase: 2 },
        { x: 800, y: GROUND, phase: 3 }, { x: 1900, y: GROUND, phase: 3 },
      ],
      mix: { rusher: 68, trolley: 5, shooter: 8, flyer: 10, burster: 4, brute: 4, thief: 1 },
      tollSize: 11,
      build: 10,
      breather: 6,
      phases: [
        { from: 105, mix: { rusher: 60, trolley: 5, musicbox: 5, shooter: 7, flyer: 7, burster: 4, brute: 8, support: 3, thief: 1 }, tollSize: 14, build: 9, breather: 5 },
        { from: 215, mix: { rusher: 57, trolley: 6, musicbox: 7, shooter: 6, flyer: 8, burster: 4, brute: 9, support: 3 }, tollSize: 15, build: 8, breather: 5 },
        { from: 310, mix: { rusher: 55, trolley: 7, musicbox: 8, shooter: 6, flyer: 6, burster: 4, brute: 11, support: 3 }, tollSize: 18, build: 7, breather: 4 },
      ],
    },
  ],
  shrines: [{ x: 360, y: TIER2 }, { x: 2340, y: TIER2 }],
  start: { x: 1350 },
  stars: [3000, 6000, 9100], // of 10,500 (median): lower than the other missions', as in the other realms, since a night cannot be made longer
  decor: { theme: 'foundry', seed: 125, light: LIGHT.EMBERS, window: 1350 },
};
