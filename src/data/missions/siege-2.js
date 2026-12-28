// The Long Siege, mission 2: a March through four encounters, along the line, which is mostly a queue.
//   1. holdout: 90 seconds on the first hill of it.
//   2. graves:  four tents, on scaffolding and round a hill.
//   3. slay:    the Last Charge: the cavalry, on the highest hill there is. There are barrels up there as well.
//   4. graves:  four more.
// The shrines are on the high ledge of 1 and the parapet of 3, the chest at the top of 4.

import { LIGHT } from '../../shared/contracts.js';
import { GROUND, TIER1, TIER2, TIER3, bank, block, ledge, mound, plank } from './terrain.js';

/** @type {import('../../shared/contracts.js').MissionDef} */
export default {
  id: 'siege-2',
  name: 'Hold the Line',
  intro: 'The queue for the front has been forming since before lunch, some years ago. Kindly do not push in. Push through.',
  type: 'march',
  realm: 'siege',
  faction: 'army',
  level: 24,
  width: 11600,
  groundY: GROUND,
  platforms: [
    // 1: the end of the queue
    ledge(340, TIER1, 320),
    ledge(660, TIER2, 300),
    mound(1280, 360, 130),
    ledge(1300, GROUND - 260, 320),
    ledge(1940, TIER1, 340),
    // 2: the scaffolding
    ledge(2760, TIER1, 300),
    ledge(3100, TIER2, 420),
    mound(3860, 200, 110),
    ledge(4180, TIER1, 320),
    ledge(4620, TIER2, 260),
    ledge(4940, TIER1, 240),
    // 3: the cavalry's hill
    ledge(5480, TIER1, 300),
    block(5860, 160, 90),
    mound(6420, 320, 180),
    ledge(6440, GROUND - 300, 280),
    ledge(7120, TIER1, 280),
    ledge(7420, TIER2, 320),
    ledge(7820, TIER1, 240),
    // 4: the front of it
    ledge(8360, TIER1, 300),
    ledge(8700, TIER2, 300),
    ledge(8760, TIER3, 200),
    mound(9300, 300, 140),
    ledge(9320, GROUND - 270, 260),
    ledge(9900, TIER1, 340),
    ledge(10300, TIER2, 260),
    ledge(10620, TIER1, 260),
  ],
  ramps: [
    plank(460, 200, 120, 240), bank(1040, 240, 0, 130), bank(1640, 240, 130, 0),
    plank(2900, 200, 120, 240), bank(3640, 220, 0, 110), bank(4060, 220, 110, 0), plank(4420, 200, 120, 240),
    bank(6100, 320, 0, 180), bank(6740, 320, 180, 0), plank(7220, 200, 120, 240),
    plank(8500, 200, 120, 240), bank(9060, 240, 0, 140), bank(9600, 240, 140, 0), plank(10110, 200, 120, 240),
  ],
  barrels: [{ x: 1340, y: GROUND - 130 }, { x: 3960, y: GROUND - 110 }, { x: 4240, y: TIER1 }, { x: 5070, y: GROUND }, { x: 6480, y: GROUND - 180 }, { x: 6680, y: GROUND - 180 }, { x: 8620, y: GROUND }, { x: 9540, y: GROUND - 140 }, { x: 9950, y: TIER1 }],
  loads: [{ x: 2400, y: GROUND - 250 }, { x: 3580, y: GROUND - 250 }, { x: 11010, y: GROUND - 250 }],
  beds: [{ x: 984, y: GROUND }],
  zones: [
    {
      x0: 0,
      x1: 2600,
      lock: { type: 'holdout', seconds: 90 },
      spawners: [{ x: 480, y: GROUND }, { x: 1460, y: GROUND - 130 }, { x: 2110, y: TIER1 }],
      mix: { rusher: 65, shooter: 13, flyer: 10, burster: 7, brute: 3, thief: 2 },
      tollSize: 13,
    },
    {
      x0: 2600,
      x1: 5300,
      lock: { type: 'graves' },
      spawners: [{ x: 3080, y: GROUND }, { x: 3400, y: TIER2 }, { x: 4340, y: TIER1 }, { x: 4970, y: GROUND }],
      mix: { rusher: 61, shooter: 13, flyer: 10, burster: 8, brute: 4, support: 2, thief: 2 },
      tollSize: 13,
    },
    {
      x0: 5300,
      x1: 8200,
      lock: { type: 'slay', enemy: 'brute', elite: 'hasted', healthMult: 8, name: 'the Last Charge' },
      spawners: [{ x: 5640, y: GROUND }, { x: 7580, y: TIER2 }],
      mix: { rusher: 62, shooter: 13, flyer: 10, burster: 8, brute: 2, support: 3, thief: 2 },
      tollSize: 13,
    },
    {
      x0: 8200,
      x1: 11200,
      lock: { type: 'graves' },
      spawners: [{ x: 8700, y: GROUND }, { x: 8860, y: TIER2 }, { x: 10060, y: TIER1 }, { x: 10480, y: GROUND }],
      mix: { rusher: 59, shooter: 14, flyer: 10, burster: 8, brute: 5, support: 2, thief: 2 },
      tollSize: 14,
    },
  ],
  shrines: [{ x: 820, y: TIER2 }, { x: 5940, y: GROUND - 90 }],
  chests: [{ x: 8860, y: TIER3 }],
  start: { x: 150 },
  end: { x: 11400 },
  stars: [5000, 10000, 15000],
  decor: { theme: 'siege', seed: 147, light: LIGHT.NOON },
};
