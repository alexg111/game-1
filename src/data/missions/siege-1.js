// The Long Siege, mission 1: a March through four encounters, over the first of the earthworks.
//   1. graves:  two tents, one of them at the foot of a hill with a barrel on top of it. It teaches what a barrel does to a shield.
//   2. slay:    the Drill Sergeant, a pikeman twice the height of the others who has never once put his shield down.
//   3. holdout: 85 seconds on a rampart.
//   4. graves:  three, on both sides of a hill.
// The shrines are on the parapet of 3 and the last ledge of 4, the chest at the top of the scaffolding of 4. Nobody drums in the first encounter.
// They only walk here, but they walk up anything that slopes: the hills are higher than anybody jumps, and have a way up on either side.

import { LIGHT } from '../../shared/contracts.js';
import { GROUND, TIER1, TIER2, TIER3, bank, block, ledge, mound, plank } from './terrain.js';

/** @type {import('../../shared/contracts.js').MissionDef} */
export default {
  id: 'siege-1',
  name: 'Cessation of Hostilities',
  intro: 'The war ended eleven years ago. A pigeon was sent with the news, and is still looking for somebody who will sign for it.',
  type: 'march',
  realm: 'siege',
  faction: 'army',
  level: 23,
  width: 10800,
  groundY: GROUND,
  platforms: [
    // 1: the first hill
    mound(560, 240, 100),
    ledge(1080, TIER1, 300),
    ledge(1460, TIER2, 300),
    ledge(1840, TIER1, 380),
    // 2: the parade ground
    ledge(2700, TIER1, 340),
    mound(3360, 280, 160),
    ledge(3380, GROUND - 280, 240),
    ledge(4080, TIER1, 240),
    ledge(4320, TIER2, 360),
    ledge(4740, TIER1, 300),
    // 3: the rampart
    block(5420, 160, 90),
    ledge(5640, TIER1, 320),
    mound(6300, 420, 130),
    ledge(6340, GROUND - 260, 340),
    ledge(7020, TIER1, 240),
    ledge(7300, TIER2, 320),
    block(7680, 130, 90),
    // 4: the other side of it
    ledge(8060, TIER1, 300),
    ledge(8400, TIER2, 280),
    ledge(8480, TIER3, 200),
    mound(9040, 240, 140),
    ledge(9060, GROUND - 270, 200),
    ledge(9620, TIER1, 240),
    ledge(9900, TIER2, 240),
  ],
  ramps: [
    bank(360, 200, 0, 100), bank(800, 200, 100, 0), plank(1260, 200, 120, 240), plank(1700, 200, 240, 120),
    bank(3080, 280, 0, 160), bank(3640, 280, 160, 0), plank(4120, 200, 120, 240),
    bank(6060, 240, 0, 130), bank(6720, 240, 130, 0), plank(7100, 200, 120, 240),
    plank(8200, 200, 120, 240), bank(8800, 240, 0, 140), bank(9280, 240, 140, 0), plank(9700, 200, 120, 240),
  ],
  barrels: [{ x: 680, y: GROUND - 100 }, { x: 1980, y: TIER1 }, { x: 2990, y: GROUND }, { x: 3500, y: GROUND - 160 }, { x: 6350, y: GROUND - 130 }, { x: 7160, y: GROUND }, { x: 8340, y: GROUND }, { x: 9220, y: GROUND - 140 }],
  loads: [{ x: 2350, y: GROUND - 250 }, { x: 10220, y: GROUND - 250 }],
  beds: [{ x: 4210, y: GROUND }],
  zones: [
    {
      x0: 0,
      x1: 2500,
      lock: { type: 'graves' },
      spawners: [{ x: 1240, y: GROUND }, { x: 2070, y: TIER1 }],
      mix: { rusher: 72, shooter: 12, flyer: 10, burster: 6 },
      tollSize: 11,
    },
    {
      x0: 2500,
      x1: 5200,
      lock: { type: 'slay', enemy: 'rusher', elite: 'shielded', healthMult: 73, scale: 2.1, name: 'the Drill Sergeant' },
      spawners: [{ x: 2900, y: GROUND }, { x: 4560, y: TIER2 }],
      mix: { rusher: 63, shooter: 13, flyer: 10, burster: 7, brute: 3, support: 2, thief: 2 },
      tollSize: 13,
    },
    {
      x0: 5200,
      x1: 7900,
      lock: { type: 'holdout', seconds: 85 },
      spawners: [{ x: 5800, y: GROUND }, { x: 6500, y: GROUND - 130 }, { x: 7460, y: TIER2 }],
      mix: { rusher: 60, shooter: 14, flyer: 10, burster: 8, brute: 4, support: 2, thief: 2 },
      tollSize: 13,
    },
    {
      x0: 7900,
      x1: 10400,
      lock: { type: 'graves' },
      spawners: [{ x: 8420, y: GROUND }, { x: 8560, y: TIER2 }, { x: 9640, y: GROUND }],
      mix: { rusher: 60, shooter: 14, flyer: 10, burster: 8, brute: 4, support: 2, thief: 2 },
      tollSize: 14,
    },
  ],
  shrines: [{ x: 5500, y: GROUND - 90 }, { x: 10060, y: TIER2 }],
  chests: [{ x: 8620, y: TIER3 }],
  start: { x: 150 },
  end: { x: 10600 },
  stars: [4400, 8800, 13200],
  decor: { theme: 'siege', seed: 140, light: LIGHT.NOON },
};
