// The Long Siege, mission 4: a Vigil. One arena, two hills with a trench between them, from nightfall until the guard changes at sunrise. It
// has not changed in eleven years, because nobody has ever lasted that long. The night has four watches; each rings in more of them than the
// last and opens more tents. Closing one slows the flood and is never required. A shrine stands on each hill. There is no chest: elites do not
// come here, and they have the keys.

import { LIGHT } from '../../shared/contracts.js';
import { GROUND, TIER1, TIER2, bank, ledge, mound, plank } from './terrain.js';

/** @type {import('../../shared/contracts.js').MissionDef} */
export default {
  id: 'siege-4',
  name: 'Changing of the Guard',
  intro: 'The guard changes at sunrise. It has not changed in eleven years, because nobody has ever lasted until sunrise. Last.',
  type: 'vigil',
  realm: 'siege',
  faction: 'army',
  level: 26,
  width: 2700,
  groundY: GROUND,
  platforms: [
    ledge(180, TIER1, 280),
    ledge(500, TIER2, 260),
    mound(820, 160, 100),
    ledge(1230, TIER1, 240),
    ledge(1200, TIER2, 300),
    mound(1720, 160, 100),
    ledge(1940, TIER2, 260),
    ledge(2240, TIER1, 280),
  ],
  ramps: [
    plank(300, 200, 120, 240), bank(620, 200, 0, 100), bank(980, 200, 100, 0),
    bank(1520, 200, 0, 100), bank(1880, 200, 100, 0), plank(2200, 200, 240, 120),
  ],
  barrels: [{ x: 1220, y: GROUND }, { x: 1480, y: GROUND }, { x: 480, y: GROUND }, { x: 2220, y: GROUND }],
  loads: [{ x: 1110, y: GROUND - 290 }, { x: 1590, y: GROUND - 290 }],
  zones: [
    {
      x0: 0,
      x1: 2600,
      lock: { type: 'holdout', seconds: 400 },
      spawners: [
        { x: 400, y: GROUND }, { x: 2300, y: GROUND },
        { x: 640, y: TIER2, phase: 1 },
        { x: 2060, y: TIER2, phase: 2 },
        { x: 560, y: GROUND, phase: 3 }, { x: 2140, y: GROUND, phase: 3 },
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
  shrines: [{ x: 900, y: GROUND - 100 }, { x: 1800, y: GROUND - 100 }],
  start: { x: 1350 },
  stars: [3900, 7800, 11800],
  decor: { theme: 'siege', seed: 161, light: LIGHT.REVEILLE },
};
