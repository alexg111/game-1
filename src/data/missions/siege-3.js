// The Long Siege, mission 3: a March through five encounters, over the bridge and up to the walls.
//   1. graves:  two tents.
//   2. holdout: 95 seconds on the bridge, or under it.
//   3. slay:    the Dispatch: the pigeon itself, which has had enough, and has grown.
//   4. graves:  four.
//   5. slay:    the General, who has a plan, and a horse, and somebody else's shield.
// The shrines are over the bridge and on the high ledge of 5, the chest at the top of 4. Nobody drums in the last encounter, as in the other
// realms (docs/DECISIONS.md, 100).

import { LIGHT } from '../../shared/contracts.js';
import { GROUND, TIER1, TIER2, TIER3, bank, block, ledge, mound, plank } from './terrain.js';

/** @type {import('../../shared/contracts.js').MissionDef} */
export default {
  id: 'siege-3',
  name: 'Toll Bridge',
  intro: 'There is a charge for crossing. There is another charge down the hill on the far side, and that one has a horse.',
  type: 'march',
  realm: 'siege',
  faction: 'army',
  level: 25,
  width: 13200,
  groundY: GROUND,
  platforms: [
    // 1: the near bank
    ledge(420, TIER1, 320),
    ledge(760, TIER2, 280),
    mound(1320, 200, 100),
    ledge(1580, TIER1, 200),
    ledge(1780, TIER2, 300),
    // 2: the bridge
    ledge(2800, TIER1, 900),
    ledge(3000, TIER2, 260),
    ledge(3340, TIER2, 320),
    ledge(4100, TIER1, 300),
    ledge(4420, TIER2, 280),
    // 3: the loft
    ledge(5180, TIER1, 300),
    block(5620, 160, 90),
    ledge(5840, TIER2, 300),
    mound(6400, 180, 110),
    ledge(6560, TIER2, 320),
    ledge(6960, TIER1, 280),
    // 4: the foot of the walls
    ledge(7760, TIER1, 320),
    ledge(8120, TIER2, 440),
    ledge(8240, TIER3, 220),
    mound(9060, 420, 140),
    ledge(9100, GROUND - 270, 300),
    ledge(9780, TIER1, 300),
    // 5: the General's hill
    ledge(10360, TIER1, 300),
    ledge(10700, TIER2, 280),
    mound(11260, 240, 160),
    ledge(11280, GROUND - 280, 200),
    ledge(11720, TIER2, 260),
    ledge(12000, TIER1, 320),
  ],
  ramps: [
    plank(560, 200, 120, 240), bank(1120, 200, 0, 100), bank(1520, 200, 100, 0),
    plank(2560, 240, 0, 120), plank(3700, 240, 120, 0), plank(4220, 200, 120, 240),
    bank(6180, 220, 0, 110), bank(6580, 220, 110, 0), plank(6860, 200, 240, 120),
    plank(7920, 200, 120, 240), bank(8820, 240, 0, 140), bank(9480, 240, 140, 0),
    plank(10500, 200, 120, 240), bank(10980, 280, 0, 160), bank(11500, 280, 160, 0), plank(11900, 200, 240, 120),
  ],
  barrels: [{ x: 970, y: GROUND }, { x: 1420, y: GROUND - 100 }, { x: 2900, y: TIER1 }, { x: 3130, y: GROUND }, { x: 5400, y: GROUND }, { x: 6490, y: GROUND - 110 }, { x: 9140, y: GROUND - 140 }, { x: 9780, y: GROUND }, { x: 11380, y: GROUND - 160 }, { x: 12130, y: GROUND }],
  loads: [{ x: 2240, y: GROUND - 250 }, { x: 4020, y: GROUND - 250 }, { x: 7440, y: GROUND - 250 }, { x: 8690, y: GROUND - 250 }, { x: 12520, y: GROUND - 250 }],
  beds: [{ x: 4840, y: GROUND }, { x: 5990, y: GROUND }],
  zones: [
    {
      x0: 0,
      x1: 2400,
      lock: { type: 'graves' },
      spawners: [{ x: 900, y: GROUND }, { x: 1930, y: TIER2 }],
      mix: { rusher: 62, shooter: 14, flyer: 10, burster: 8, brute: 3, thief: 3 },
      tollSize: 13,
    },
    {
      x0: 2400,
      x1: 5000,
      lock: { type: 'holdout', seconds: 95 },
      spawners: [{ x: 3200, y: GROUND }, { x: 3500, y: TIER2 }, { x: 4460, y: GROUND }],
      mix: { rusher: 58, shooter: 14, flyer: 10, burster: 8, brute: 5, support: 3, thief: 2 },
      tollSize: 14,
    },
    {
      x0: 5000,
      x1: 7600,
      lock: { type: 'slay', enemy: 'flyer', elite: null, healthMult: 60, scale: 2.5, name: 'the Dispatch' },
      spawners: [{ x: 5500, y: GROUND }, { x: 6720, y: TIER2 }],
      mix: { rusher: 60, shooter: 13, flyer: 8, burster: 8, brute: 5, support: 3, thief: 3 },
      tollSize: 14,
    },
    {
      x0: 7600,
      x1: 10200,
      lock: { type: 'graves' },
      spawners: [{ x: 8060, y: GROUND }, { x: 8480, y: TIER2 }, { x: 9340, y: GROUND - 140 }, { x: 9860, y: GROUND }],
      mix: { rusher: 57, shooter: 14, flyer: 10, burster: 8, brute: 5, support: 3, thief: 3 },
      tollSize: 14,
    },
    {
      x0: 10200,
      x1: 12800,
      lock: { type: 'slay', enemy: 'brute', elite: 'shielded', healthMult: 9, name: 'the General' },
      spawners: [{ x: 10640, y: GROUND }, { x: 11800, y: TIER2 }, { x: 12200, y: GROUND }],
      mix: { rusher: 60, shooter: 14, flyer: 10, burster: 9, brute: 4, thief: 3 },
      tollSize: 15,
    },
  ],
  shrines: [{ x: 3120, y: TIER2 }, { x: 10840, y: TIER2 }],
  chests: [{ x: 8340, y: TIER3 }],
  start: { x: 150 },
  end: { x: 13000 },
  stars: [6800, 13600, 20500],
  decor: { theme: 'siege', seed: 154, light: LIGHT.NOON },
};
