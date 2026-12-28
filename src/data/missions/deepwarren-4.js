// Deepwarren, mission 4: a Vigil. One arena under a hole in the roof, from nightfall until the sun comes down it, which none of
// them can abide. Until then the only light is what comes down it from the moon. A cart runs the whole length, right through the middle, with a row of ledges
// over it; at either end the roof is low. The night has four watches; each rings in more of them than the last and opens more tunnels. Closing one slows the flood and is
// never required. A shrine stands on either side. There is no chest: elites do not come here, and they have the keys.

import { LIGHT } from '../../shared/contracts.js';
import { GROUND, ROOF, TIER1, TIER2, hang, lay, ledge, plank } from './terrain.js';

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
  ...lay(
    hang(140, 220, 250),
    ledge(420, TIER1, 360), plank(560, 200, 120, 240),
    ledge(760, TIER2, 240), plank(960, 200, 240, 120),
    ledge(1160, TIER1, 380),
    ledge(1220, TIER2, 260), plank(1540, 200, 120, 240),
    ledge(1700, TIER2, 240), plank(1940, 200, 240, 120),
    ledge(1920, TIER1, 360),
    hang(2340, 220, 250),
  ),
  rails: [{ x0: 60, x1: 2540, y: GROUND, every: 12, at: 8 }],
  barrels: [{ x: 600, y: TIER1 }, { x: 1350, y: TIER2 }, { x: 2100, y: TIER1 }],
  zones: [
    {
      x0: 0,
      x1: 2600,
      lock: { type: 'holdout', seconds: 390 },
      dark: true,
      spawners: [
        { x: 500, y: TIER1 }, { x: 2200, y: TIER1 },
        { x: 880, y: TIER2, phase: 1 },
        { x: 1820, y: TIER2, phase: 2 },
        { x: 1250, y: TIER1, phase: 3 }, { x: 1450, y: TIER1, phase: 3 },
      ],
      mix: { rusher: 68, mole: 4, shooter: 4, flyer: 9, burster: 10, thief: 5 },
      tollSize: 11,
      build: 10,
      breather: 6,
      phases: [
        { from: 100, mix: { rusher: 58, mole: 7, coat: 5, shooter: 3, flyer: 7, burster: 10, brute: 2, support: 3, thief: 5 }, tollSize: 14, build: 9, breather: 5 },
        { from: 205, mix: { rusher: 56, mole: 9, coat: 7, shooter: 2, flyer: 6, burster: 10, brute: 3, support: 3, thief: 4 }, tollSize: 15, build: 8, breather: 5 },
        { from: 300, mix: { rusher: 54, mole: 9, coat: 9, shooter: 2, flyer: 5, burster: 12, brute: 4, support: 2, thief: 3 }, tollSize: 18, build: 7, breather: 4 },
      ],
    },
  ],
  shrines: [{ x: 700, y: TIER1 }, { x: 2000, y: TIER1 }],
  start: { x: 1350 },
  stars: [2000, 4000, 5900], // of 6,800 (median): lower than the other missions', as in the Barrowfields, since a night cannot be made longer
  decor: { theme: 'warren', seed: 92, light: LIGHT.SKYLIGHT, hole: 1350 },
};
