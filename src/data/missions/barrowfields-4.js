// Barrowfields, mission 4: a Vigil. One arena round a barrow, from nightfall until dawn, with the horde coming in
// from both sides. The night has four watches; each rings in more of them than the last and opens more graves.
// Closing a grave slows the flood and is never required. The mission is over when the sun is up: there is no bell here.
// The two outermost ledges have a shrine each. There is no chest: elites do not come here, and they have the keys.

import { LIGHT } from '../../shared/contracts.js';
import { GROUND, TIER1, TIER2, bank, ledge, mound, plank } from './terrain.js';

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
  platforms: [
    ledge(180, TIER1, 240),
    ledge(480, TIER2, 280),
    ledge(810, TIER1, 230),
    mound(1190, 220, 100), // the barrow
    ledge(1190, TIER2, 220),
    ledge(1560, TIER1, 230),
    ledge(1840, TIER2, 280),
    ledge(2180, TIER1, 240),
  ],
  ramps: [
    plank(280, 200, 120, 240), bank(1000, 190, 0, 100), bank(1410, 190, 100, 0), plank(2120, 200, 240, 120),
  ],
  barrels: [{ x: 560, y: GROUND }, { x: 1220, y: GROUND - 100 }, { x: 1380, y: GROUND - 100 }, { x: 2100, y: GROUND }],
  loads: [{ x: 1115, y: GROUND - 290 }, { x: 1485, y: GROUND - 290 }],
  beds: [{ x: 450, y: GROUND }],
  zones: [
    {
      x0: 0,
      x1: 2600,
      lock: { type: 'holdout', seconds: 400 },
      spawners: [
        { x: 340, y: GROUND }, { x: 2260, y: GROUND },
        { x: 620, y: TIER2, phase: 1 },
        { x: 1980, y: TIER2, phase: 2 },
        { x: 950, y: GROUND, phase: 3 }, { x: 1660, y: GROUND, phase: 3 },
      ],
      mix: { rusher: 68, shooter: 13, flyer: 12, burster: 6, brute: 1 },
      tollSize: 11,
      build: 10,
      breather: 6,
      phases: [
        { from: 100, mix: { rusher: 57, shooter: 14, flyer: 10, burster: 9, brute: 5, support: 3, thief: 2 }, tollSize: 14, build: 9, breather: 5 },
        { from: 210, mix: { rusher: 52, shooter: 13, flyer: 13, burster: 9, brute: 8, support: 3, thief: 2 }, tollSize: 17, build: 8, breather: 5 },
        { from: 310, mix: { rusher: 51, shooter: 12, flyer: 10, burster: 11, brute: 11, support: 3, thief: 2 }, tollSize: 20, build: 7, breather: 4 },
      ],
    },
  ],
  shrines: [{ x: 225, y: TIER1 }, { x: 2370, y: TIER1 }],
  start: { x: 1300 },
  stars: [1400, 2800, 4200], // lower than the other missions' (docs/DECISIONS.md, 77): a person's stand-in collects 3,900 (median), a bot 4,900
  decor: { theme: 'barrowfields', seed: 45, light: LIGHT.DAWN },
};
