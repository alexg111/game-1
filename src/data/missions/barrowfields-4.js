// Barrowfields, mission 4: a Vigil. One arena on and round a barrow in steps, from nightfall until dawn, with the horde coming in
// from both sides. The night has four watches; each rings in more of them than the last and opens more graves.
// Closing a grave slows the flood and is never required. The mission is over when the sun is up: there is no bell here.
// The top of the barrow is the best place to stand, and somebody has been digging there. The two outermost ledges have a shrine each.
// There is no chest: elites do not come here, and they have the keys.

import { LIGHT } from '../../shared/contracts.js';
import { GROUND, TIER1, TIER2, bank, lay, ledge, mound, plank } from './terrain.js';

/** @type {import('../../shared/contracts.js').MissionDef} */
export default {
  id: 'barrowfields-4',
  name: 'Sitting Up with the Dead',
  intro: 'Tradition asks that somebody sit with the departed until dawn. The departed have made other plans.',
  type: 'vigil',
  realm: 'barrowfields',
  faction: 'risen',
  level: 7,
  width: 2700,
  groundY: GROUND,
  ...lay(
    ledge(240, TIER1, 260), plank(340, 200, 120, 240),
    ledge(480, TIER2, 200),
    // the barrow
    bank(690, 240, 0, 120), mound(930, 160, 120), bank(1090, 160, 120, 200), mound(1250, 200, 200), bank(1450, 160, 200, 120), mound(1610, 160, 120), bank(1770, 240, 120, 0),
    ledge(2020, TIER2, 200), plank(2160, 200, 240, 120),
    ledge(2200, TIER1, 260),
  ),
  plots: [{ x: 470, w: 190, y: GROUND }, { x: 1265, w: 170, y: GROUND - 200 }, { x: 2040, w: 190, y: GROUND }],
  barrels: [{ x: 430, y: GROUND }, { x: 1274, y: GROUND - 200 }, { x: 1426, y: GROUND - 200 }, { x: 2270, y: GROUND }],
  zones: [
    {
      x0: 0,
      x1: 2600,
      lock: { type: 'holdout', seconds: 400 },
      spawners: [
        { x: 340, y: GROUND }, { x: 2360, y: GROUND },
        { x: 580, y: TIER2, phase: 1 },
        { x: 2120, y: TIER2, phase: 2 },
        { x: 1010, y: GROUND - 120, phase: 3 }, { x: 1690, y: GROUND - 120, phase: 3 },
      ],
      mix: { rusher: 67, hound: 6, shooter: 9, flyer: 12, burster: 5, brute: 1 },
      tollSize: 11,
      build: 10,
      breather: 6,
      phases: [
        { from: 100, mix: { rusher: 58, hound: 7, ghost: 4, shooter: 9, flyer: 9, burster: 6, brute: 4, support: 2, thief: 1 }, tollSize: 14, build: 9, breather: 5 },
        { from: 210, mix: { rusher: 53, hound: 6, ghost: 8, shooter: 8, flyer: 11, burster: 6, brute: 6, support: 2 }, tollSize: 17, build: 8, breather: 5 },
        { from: 310, mix: { rusher: 52, hound: 10, ghost: 6, shooter: 7, flyer: 9, burster: 7, brute: 8, support: 1 }, tollSize: 20, build: 7, breather: 4 },
      ],
    },
  ],
  shrines: [{ x: 290, y: TIER1 }, { x: 2410, y: TIER1 }],
  start: { x: 1300 },
  stars: [1600, 3300, 4900], // of 5,700 (median): lower than the other missions' (docs/DECISIONS.md, 77)
  decor: { theme: 'barrowfields', seed: 45, light: LIGHT.DAWN },
};
