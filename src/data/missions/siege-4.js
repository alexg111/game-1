// The Long Siege, mission 4: a Vigil. One arena, two ramparts with a roofed trench between them, from nightfall until the guard changes at sunrise. It
// has not changed in eleven years, because nobody has ever lasted that long. An engine on either rampart will send anybody over to the other, and
// every so often it rains stones. The night has four watches; each rings in more of them than the
// last and opens more tents. Closing one slows the flood and is never required. A shrine stands on each rampart. There is no chest: elites do not
// come here, and they have the keys.

import { LIGHT } from '../../shared/contracts.js';
import { GROUND, TIER1, TIER2, hill, lay, ledge } from './terrain.js';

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
  ...lay(
    ...hill(460, 460, 120, 200),
    ledge(560, TIER2, 260),
    ledge(1150, TIER1, 300),
    ...hill(1680, 460, 120, 200),
    ledge(1780, TIER2, 260),
  ),
  slings: [{ x: 860, y: GROUND - 120, dir: 1 }, { x: 1740, y: GROUND - 120, dir: -1 }],
  barrels: [{ x: 700, y: GROUND - 120 }, { x: 1300, y: GROUND }, { x: 1900, y: GROUND - 120 }],
  zones: [
    {
      x0: 0,
      x1: 2600,
      lock: { type: 'holdout', seconds: 400 },
      barrage: { every: 11, count: 3, first: 12 },
      spawners: [
        { x: 170, y: GROUND }, { x: 2430, y: GROUND },
        { x: 690, y: TIER2, phase: 1 },
        { x: 1910, y: TIER2, phase: 2 },
        { x: 1210, y: GROUND, phase: 3 }, { x: 1390, y: GROUND, phase: 3 },
      ],
      mix: { rusher: 68, balloon: 5, shooter: 15, flyer: 7, burster: 3, thief: 2 },
      tollSize: 11,
      build: 10,
      breather: 6,
      phases: [
        { from: 105, mix: { rusher: 60, balloon: 6, ballista: 3, shooter: 14, flyer: 4, burster: 5, brute: 4, support: 3, thief: 1 }, tollSize: 14, build: 9, breather: 5 },
        { from: 215, mix: { rusher: 57, balloon: 9, ballista: 4, shooter: 13, flyer: 4, burster: 4, brute: 6, support: 3 }, tollSize: 15, build: 8, breather: 5 },
        { from: 310, mix: { rusher: 56, balloon: 7, ballista: 7, shooter: 12, flyer: 2, burster: 5, brute: 8, support: 3 }, tollSize: 18, build: 7, breather: 4 },
      ],
    },
  ],
  shrines: [{ x: 510, y: GROUND - 120 }, { x: 2090, y: GROUND - 120 }],
  start: { x: 1300 },
  stars: [2400, 4900, 7300], // of 8,400 (median): lower than the other missions', as in the other realms
  decor: { theme: 'siege', seed: 161, light: LIGHT.REVEILLE },
};
