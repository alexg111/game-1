// Deepwarren, mission 3: a March through five encounters, past the people who keep the books. More Tallymen than anywhere else.
//   1. graves:  two, and a wall.
//   2. holdout: 95 seconds in the counting house.
//   3. slay:    the Chief Cashier, a sock slinger twice the size of the others. He pays out in doorknobs.
//   4. graves:  three.
//   5. slay:    the Landlord, who takes his share of every blow he lands and passes it round.
// The shrines are on the high ledge of 1 and on top of the wall of 3, the chest on the ledge before the wall of 4. Nobody makes tea in
// the last encounter, as in the Barrowfields (docs/DECISIONS.md, 100).

import { LIGHT } from '../../shared/contracts.js';
import { GROUND, ROOF, TIER1, TIER2, bank, block, ledge, mound, plank, wall } from './terrain.js';

/** @type {import('../../shared/contracts.js').MissionDef} */
export default {
  id: 'deepwarren-3',
  name: 'A Hole in the Accounts',
  intro: 'The Warren-folk keep careful books. Everything you ever lost is in them, and so, under Pending, is everything you have on.',
  type: 'march',
  realm: 'deepwarren',
  faction: 'warren',
  level: 13,
  width: 13000,
  groundY: GROUND,
  roof: ROOF,
  platforms: [
    // 1: deliveries
    mound(420, 480, 60),
    ledge(640, TIER2, 260),
    ledge(960, TIER1, 240),
    ledge(1220, TIER2, 240),
    ...wall(1660, 160, 200),
    block(2140, 160, 90),
    // 2: the counting house
    ledge(2600, TIER1, 260),
    ledge(2920, TIER2, 280),
    mound(3260, 420, 70),
    ledge(3340, TIER2, 260),
    ledge(3760, TIER1, 260),
    ledge(4080, TIER2, 280),
    ledge(4420, TIER1, 260),
    // 3: the counter
    ledge(5080, TIER1, 260),
    ledge(5400, TIER2, 240),
    ...wall(5820, 200, 230),
    ledge(6300, TIER2, 300),
    ledge(6660, TIER1, 260),
    block(7000, 180, 90),
    // 4: the strongroom
    block(7600, 180, 80),
    ledge(7860, TIER1, 260),
    ledge(8180, TIER2, 320),
    ...wall(8880, 160, 180, 240),
    ledge(9360, TIER2, 260),
    // 5: the landing
    ledge(10100, TIER1, 260),
    ledge(10420, TIER2, 280),
    mound(10780, 200, 110),
    ledge(11040, TIER1, 260),
    ledge(11360, TIER2, 260),
    ledge(11680, TIER1, 280),
    block(12040, 180, 90),
    ledge(12280, TIER1, 220),
  ],
  ramps: [
    bank(300, 120, 0, 60), bank(900, 120, 60, 0), plank(1020, 200, 120, 240),
    plank(2720, 200, 120, 240), bank(3120, 140, 0, 70), bank(3680, 140, 70, 0), plank(3880, 200, 120, 240), plank(4340, 200, 240, 120),
    plank(5200, 200, 120, 240), plank(6560, 200, 240, 120),
    plank(7980, 200, 120, 240), plank(8440, 200, 240, 120),
    plank(10220, 200, 120, 240), bank(10560, 220, 0, 110), bank(10980, 220, 110, 0), plank(11160, 200, 120, 240), plank(11560, 200, 240, 120),
  ],
  barrels: [{ x: 860, y: GROUND - 60 }, { x: 3590, y: GROUND - 70 }, { x: 4470, y: GROUND }, { x: 5350, y: GROUND }, { x: 6860, y: GROUND }, { x: 8240, y: TIER2 }, { x: 9390, y: GROUND }, { x: 10880, y: GROUND - 110 }, { x: 11730, y: GROUND }],
  loads: [{ x: 2080, y: GROUND - 230 }, { x: 4760, y: GROUND - 230 }, { x: 7275, y: GROUND - 230 }, { x: 9740, y: GROUND - 230 }],
  beds: [{ x: 11300, y: GROUND }],
  zones: [
    {
      x0: 0,
      x1: 2400,
      lock: { type: 'graves' },
      spawners: [{ x: 1080, y: GROUND }, { x: 1340, y: TIER2 }],
      mix: { rusher: 60, shooter: 14, flyer: 10, burster: 8, brute: 3, thief: 5 },
      tollSize: 13,
    },
    {
      x0: 2400,
      x1: 4900,
      lock: { type: 'holdout', seconds: 95 },
      spawners: [{ x: 3060, y: TIER2 }, { x: 3480, y: GROUND - 70 }, { x: 4560, y: GROUND }],
      mix: { rusher: 55, shooter: 14, flyer: 10, burster: 8, brute: 4, support: 3, thief: 6 },
      tollSize: 14,
    },
    {
      x0: 4900,
      x1: 7400,
      lock: { type: 'slay', enemy: 'shooter', elite: null, healthMult: 37, scale: 2, name: 'the Chief Cashier' },
      spawners: [{ x: 5250, y: GROUND }, { x: 6450, y: TIER2 }],
      mix: { rusher: 57, shooter: 12, flyer: 10, burster: 8, brute: 4, support: 3, thief: 6 },
      tollSize: 14,
    },
    {
      x0: 7400,
      x1: 9900,
      lock: { type: 'graves' },
      spawners: [{ x: 8020, y: GROUND }, { x: 8340, y: TIER2 }, { x: 9500, y: GROUND }],
      mix: { rusher: 54, shooter: 14, flyer: 10, burster: 9, brute: 4, support: 3, thief: 6 },
      tollSize: 14,
    },
    {
      x0: 9900,
      x1: 12600,
      lock: { type: 'slay', enemy: 'brute', elite: 'leeching', healthMult: 9, name: 'the Landlord' },
      spawners: [{ x: 10240, y: GROUND }, { x: 11490, y: TIER2 }, { x: 11820, y: GROUND }],
      mix: { rusher: 57, shooter: 14, flyer: 10, burster: 9, brute: 5, thief: 5 },
      tollSize: 15,
    },
  ],
  shrines: [{ x: 770, y: TIER2 }, { x: 5920, y: GROUND - 230 }],
  chests: [{ x: 8700, y: TIER1 }],
  start: { x: 150 },
  end: { x: 12800 },
  stars: [3400, 6800, 11000], // of the 11,300 gold a person's stand-in collects (median)
  decor: { theme: 'warren', seed: 86, light: LIGHT.LAMPLIGHT },
};
