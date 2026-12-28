// The Long Siege, mission 1: a March through four encounters, over the first of the earthworks: ramparts as long as a street, with a trench
// between each and the next, and engines standing about that will send anybody over one (MissionDef.slings).
//   1. graves:  two tents, one in the trench and one on the rampart behind it. It teaches what a barrel does to a shield.
//   2. slay:    the Drill Sergeant, a pikeman twice the height of the others who has never once put his shield down, on the parade ground. That is
//               flat, and the other side knows exactly how far away it is: the first bombardment is here, and the first roofs to be under.
//   3. holdout: 85 seconds on a rampart.
//   4. graves:  three, in and on either side of a trench.
// The shrines are at the top of 3 and over the first rampart of 4, the chest over the second. Nobody drums in the first encounter.
// They only walk here, but they walk up anything that slopes.

import { LIGHT } from '../../shared/contracts.js';
import { GROUND, TIER1, TIER2, bank, hill, lay, ledge, mound, parapet } from './terrain.js';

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
  ...lay(
    // 1: the first trench
    ...hill(480, 700, 120, 200),
    ledge(700, TIER2, 280),
    ...hill(1760, 440, 120, 200),
    ledge(1860, TIER2, 260),
    // 2: the parade ground
    ledge(2640, TIER1, 300),
    ledge(3180, TIER1, 300),
    ledge(3720, TIER1, 300),
    ...hill(4420, 300, 150, 250),
    ledge(4450, GROUND - 280, 240),
    // 3: the rampart
    bank(5300, 220, 0, 130), mound(5520, 1720, 130), bank(7240, 220, 130, 0),
    parapet(5680, 130),
    ledge(5860, GROUND - 250, 320),
    ledge(6260, GROUND - 360, 220),
    ledge(6560, GROUND - 250, 320),
    parapet(7040, 130),
    // 4: the other side of it
    ...hill(8190, 420, 140, 234),
    ledge(8260, GROUND - 270, 260),
    ledge(8800, GROUND - 140, 260),
    ...hill(9250, 420, 140, 234),
    ledge(9310, GROUND - 270, 300),
  ),
  slings: [{ x: 1120, y: GROUND - 120, dir: 1 }, { x: 4110, y: GROUND, dir: -1 }, { x: 7560, y: GROUND, dir: -1 }, { x: 8550, y: GROUND - 140, dir: 1 }],
  barrels: [{ x: 560, y: GROUND - 120 }, { x: 1980, y: GROUND - 120 }, { x: 3330, y: GROUND }, { x: 4440, y: GROUND - 150 }, { x: 5780, y: GROUND - 130 }, { x: 6980, y: GROUND - 130 }, { x: 8220, y: GROUND - 140 }, { x: 9640, y: GROUND - 140 }],
  zones: [
    {
      x0: 0,
      x1: 2500,
      lock: { type: 'graves' },
      spawners: [{ x: 1470, y: GROUND }, { x: 2090, y: GROUND - 120 }],
      mix: { rusher: 70, balloon: 5, shooter: 16, flyer: 5, burster: 4 },
      tollSize: 11,
    },
    {
      x0: 2500,
      x1: 5200,
      lock: { type: 'slay', enemy: 'rusher', elite: 'shielded', healthMult: 73, scale: 2.1, name: 'the Drill Sergeant' },
      barrage: { every: 8, count: 4 },
      spawners: [{ x: 3060, y: GROUND }, { x: 4570, y: GROUND - 280 }],
      mix: { rusher: 62, balloon: 6, ballista: 2, shooter: 14, flyer: 4, burster: 4, brute: 4, support: 2, thief: 2 },
      tollSize: 13,
    },
    {
      x0: 5200,
      x1: 7900,
      lock: { type: 'holdout', seconds: 85 },
      barrage: { every: 7, count: 5 },
      spawners: [{ x: 6020, y: GROUND - 250 }, { x: 6370, y: GROUND - 130 }, { x: 6720, y: GROUND - 250 }],
      mix: { rusher: 60, balloon: 5, ballista: 4, shooter: 15, flyer: 3, burster: 5, brute: 4, support: 2, thief: 2 },
      tollSize: 13,
    },
    {
      x0: 7900,
      x1: 10400,
      lock: { type: 'graves' },
      spawners: [{ x: 8930, y: GROUND }, { x: 8370, y: GROUND - 140 }, { x: 10080, y: GROUND }],
      mix: { rusher: 60, balloon: 7, ballista: 4, shooter: 14, flyer: 3, burster: 4, brute: 4, support: 2, thief: 2 },
      tollSize: 14,
    },
  ],
  shrines: [{ x: 6370, y: GROUND - 360 }, { x: 8390, y: GROUND - 270 }],
  chests: [{ x: 9380, y: GROUND - 270 }],
  start: { x: 150 },
  end: { x: 10600 },
  stars: [3900, 7800, 11700], // of the 11,700 gold a person's stand-in collects here (median)
  decor: { theme: 'siege', seed: 140, light: LIGHT.NOON },
};
