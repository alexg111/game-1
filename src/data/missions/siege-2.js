// The Long Siege, mission 2: a March through four encounters, along the line, which is mostly a queue.
//   1. holdout: five waves round a roofed trench, with an engine on either lip of it pointing at the other.
//   2. graves:  four tents, on scaffolding on either side of a rampart. This is where the balloons go up.
//   3. slay:    the Last Charge: the cavalry, on the highest hill there is, which has steps. There are barrels up there as well.
//   4. graves:  four more, along three short ramparts and two trenches, under the heaviest bombardment on the line.
// The shrines are over the trench of 1 and on the first step of 3, the chest at the end of 4.

import { LIGHT } from '../../shared/contracts.js';
import { GROUND, TIER1, TIER2, TIER3, bank, hill, lay, ledge, mound, plank } from './terrain.js';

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
  ...lay(
    // 1: the end of the queue
    ...hill(280, 520, 120, 200),
    ledge(420, TIER2, 260),
    ledge(1040, TIER1, 520),
    ledge(1160, TIER2, 280),
    ...hill(1800, 460, 120, 200),
    ledge(1900, TIER2, 260),
    // 2: the scaffolding
    ledge(2760, TIER1, 480),
    ledge(2840, TIER2, 360), plank(3200, 200, 240, 120),
    ledge(2900, TIER3, 240),
    ledge(3360, TIER1, 220),
    ...hill(3920, 340, 120, 200),
    ledge(4580, TIER1, 480),
    ledge(4640, TIER2, 320),
    // 3: the cavalry's hill
    bank(5440, 220, 0, 130), mound(5660, 240, 130), bank(5900, 190, 130, 240), mound(6090, 440, 240), bank(6530, 190, 240, 130), mound(6720, 240, 130), bank(6960, 220, 130, 0),
    ledge(7340, TIER1, 300), plank(7480, 200, 120, 240),
    ledge(7680, TIER2, 300),
    // 4: the front of it
    ...hill(8460, 260, 120, 200),
    ledge(8480, TIER2, 220),
    ledge(8860, TIER1, 240),
    ...hill(9240, 260, 120, 200),
    ledge(9260, TIER2, 220),
    ledge(9640, TIER1, 240),
    ...hill(10020, 260, 120, 200),
    ledge(10040, TIER2, 220),
    ledge(10600, TIER1, 260),
    ledge(10860, TIER2, 260),
  ),
  slings: [{ x: 740, y: GROUND - 120, dir: 1 }, { x: 1860, y: GROUND - 120, dir: -1 }, { x: 4210, y: GROUND - 120, dir: -1 }, { x: 6440, y: GROUND - 240, dir: 1 }, { x: 8660, y: GROUND - 120, dir: 1 }],
  barrels: [{ x: 330, y: GROUND - 120 }, { x: 2200, y: GROUND - 120 }, { x: 2980, y: GROUND }, { x: 3960, y: GROUND - 120 }, { x: 4700, y: GROUND }, { x: 6130, y: GROUND - 240 }, { x: 6200, y: GROUND - 240 }, { x: 8500, y: GROUND - 120 }, { x: 9460, y: GROUND - 120 }, { x: 10060, y: GROUND - 120 }],
  loads: [{ x: 3650, y: GROUND - 250 }],
  zones: [
    {
      x0: 0,
      x1: 2600,
      lock: { type: 'holdout', seconds: 90 },
      barrage: { every: 9, count: 4, first: 10 },
      spawners: [{ x: 1300, y: GROUND }, { x: 550, y: GROUND - 120 }, { x: 2050, y: GROUND - 120 }],
      mix: { rusher: 62, balloon: 4, ballista: 5, shooter: 16, flyer: 4, burster: 4, brute: 3, thief: 2 },
      tollSize: 13,
    },
    {
      x0: 2600,
      x1: 5300,
      lock: { type: 'graves' },
      spawners: [{ x: 3130, y: TIER1 }, { x: 3020, y: TIER3 }, { x: 4090, y: GROUND - 120 }, { x: 4800, y: TIER2 }],
      mix: { rusher: 60, balloon: 10, ballista: 2, shooter: 12, flyer: 4, burster: 4, brute: 4, support: 2, thief: 2 },
      tollSize: 13,
    },
    {
      x0: 5300,
      x1: 8200,
      lock: { type: 'slay', enemy: 'brute', elite: 'hasted', healthMult: 4.1, name: 'the Last Charge' },
      spawners: [{ x: 6310, y: GROUND - 240 }, { x: 7830, y: TIER2 }],
      mix: { rusher: 62, balloon: 5, ballista: 4, shooter: 14, flyer: 3, burster: 5, brute: 2, support: 3, thief: 2 },
      tollSize: 13,
    },
    {
      x0: 8200,
      x1: 11200,
      lock: { type: 'graves' },
      barrage: { every: 6, count: 5 },
      spawners: [{ x: 8980, y: GROUND }, { x: 9370, y: TIER2 }, { x: 10150, y: TIER2 }, { x: 10730, y: GROUND }],
      mix: { rusher: 58, balloon: 5, ballista: 7, shooter: 14, flyer: 3, burster: 4, brute: 5, support: 2, thief: 2 },
      tollSize: 14,
    },
  ],
  shrines: [{ x: 1300, y: TIER2 }, { x: 5780, y: GROUND - 130 }],
  chests: [{ x: 10990, y: TIER2 }],
  start: { x: 150 },
  end: { x: 11400 },
  stars: [5500, 11000, 16600], // of 16,600 (median)
  decor: { theme: 'siege', seed: 147, light: LIGHT.NOON },
};
