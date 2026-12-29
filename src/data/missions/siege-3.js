// The Long Siege, mission 3: a March through five encounters, over the bridge and up to the walls.
//   1. graves:  two tents.
//   2. holdout: five waves on the bridge or, when it rains stones, under it.
//   3. slay:    the Dispatch: the pigeon itself, which has had enough, and has grown. It lives at the top of the scaffolding.
//   4. graves:  four, in a trench and along the top of the wall.
//   5. slay:    the General, who has a plan, and a horse, and somebody else's shield, and a hill in steps to come down.
// The shrines are over the bridge and on the first ledge of 5, the chest at the top of 4. Nobody drums in the last encounter, as in the other
// realms (docs/DECISIONS.md, 100).

import { LIGHT } from '../../shared/contracts.js';
import { GROUND, TIER1, TIER2, TIER3, bank, hill, lay, ledge, mound, parapet, plank } from './terrain.js';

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
  ...lay(
    // 1: the near bank
    ledge(360, TIER1, 300),
    ledge(600, TIER2, 280),
    ...hill(1320, 520, 120, 200),
    ledge(1440, TIER2, 300),
    // 2: the bridge
    ...hill(2710, 200, 160, 270),
    ledge(2910, GROUND - 160, 1180),
    ledge(3300, GROUND - 290, 400),
    ...hill(4090, 240, 160, 270),
    ledge(4640, TIER1, 260),
    // 3: the loft
    ledge(5160, TIER1, 300), plank(5300, 200, 120, 240),
    ledge(5500, TIER2, 300),
    ledge(5900, TIER3, 280),
    ledge(6280, TIER2, 300), plank(6580, 200, 240, 120),
    ledge(6700, TIER1, 300),
    // 4: the foot of the walls, and the top
    ...hill(7920, 360, 130, 220),
    ledge(8440, GROUND - 130, 260),
    ...hill(8860, 900, 130, 220),
    ledge(8960, GROUND - 250, 280),
    ledge(9160, TIER3, 280),
    ledge(9360, GROUND - 250, 280),
    parapet(9680, 130),
    // 5: the General's hill
    ledge(10300, TIER1, 350),
    bank(10760, 220, 0, 130), mound(10980, 240, 130), bank(11220, 190, 130, 240), mound(11410, 320, 240), bank(11730, 190, 240, 130), mound(11920, 240, 130), bank(12160, 220, 130, 0),
    ledge(11460, TIER3, 220),
  ),
  slings: [{ x: 1060, y: GROUND, dir: 1 }, { x: 2860, y: GROUND - 160, dir: 1 }, { x: 5080, y: GROUND, dir: 1 }, { x: 7200, y: GROUND, dir: -1 }, { x: 8220, y: GROUND - 130, dir: 1 }, { x: 10700, y: GROUND, dir: 1 }],
  barrels: [{ x: 1370, y: GROUND - 120 }, { x: 1790, y: GROUND - 120 }, { x: 2760, y: GROUND - 160 }, { x: 3640, y: GROUND }, { x: 5400, y: GROUND }, { x: 6900, y: GROUND }, { x: 7960, y: GROUND - 130 }, { x: 9620, y: GROUND - 130 }, { x: 11450, y: GROUND - 240 }, { x: 11690, y: GROUND - 240 }],
  loads: [{ x: 7440, y: GROUND - 250 }],
  beds: [{ x: 6040, y: GROUND }],
  zones: [
    {
      x0: 0,
      x1: 2400,
      lock: { type: 'graves' },
      spawners: [{ x: 900, y: GROUND }, { x: 1600, y: TIER2 }],
      mix: { rusher: 62, balloon: 6, ballista: 3, shooter: 15, flyer: 4, burster: 5, brute: 3, thief: 2 },
      tollSize: 13,
    },
    {
      x0: 2400,
      x1: 5000,
      lock: { type: 'holdout', seconds: 90 },
      barrage: { every: 8, count: 5 },
      spawners: [{ x: 3500, y: GROUND }, { x: 3400, y: GROUND - 290 }, { x: 4770, y: GROUND }],
      mix: { rusher: 58, balloon: 7, ballista: 4, shooter: 14, flyer: 3, burster: 5, brute: 5, support: 3, thief: 1 },
      tollSize: 14,
    },
    {
      x0: 5000,
      x1: 7600,
      lock: { type: 'slay', enemy: 'flyer', elite: null, healthMult: 75, scale: 2.5, name: 'the Dispatch' },
      spawners: [{ x: 5640, y: GROUND }, { x: 6420, y: TIER2 }],
      mix: { rusher: 60, balloon: 9, shooter: 13, flyer: 5, burster: 4, brute: 5, support: 3, thief: 1 },
      tollSize: 14,
    },
    {
      x0: 7600,
      x1: 10200,
      lock: { type: 'graves' },
      barrage: { every: 7, count: 5 },
      spawners: [{ x: 8570, y: GROUND }, { x: 9100, y: GROUND - 250 }, { x: 9500, y: GROUND - 250 }, { x: 10060, y: GROUND }],
      mix: { rusher: 57, balloon: 5, ballista: 7, shooter: 14, flyer: 3, burster: 4, brute: 5, support: 3, thief: 2 },
      tollSize: 14,
    },
    {
      x0: 10200,
      x1: 12800,
      lock: { type: 'slay', enemy: 'brute', elite: 'shielded', healthMult: 4.5, name: 'the General' },
      barrage: { every: 8, count: 4, first: 10 },
      spawners: [{ x: 10560, y: GROUND }, { x: 11100, y: GROUND - 130 }, { x: 12040, y: GROUND - 130 }],
      mix: { rusher: 60, balloon: 6, ballista: 5, shooter: 14, flyer: 3, burster: 5, brute: 5, thief: 2 },
      tollSize: 15,
    },
  ],
  shrines: [{ x: 3600, y: GROUND - 290 }, { x: 10400, y: TIER1 }],
  chests: [{ x: 9300, y: TIER3 }],
  start: { x: 150 },
  end: { x: 13000 },
  stars: [6500, 13000, 19700], // of 19,700 (median)
  decor: { theme: 'siege', seed: 154, light: LIGHT.NOON },
};
