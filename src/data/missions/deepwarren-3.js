// Deepwarren, mission 3: a March through five encounters, past the people who keep the books. More Tallymen than anywhere else, and more
// gentlemen going about their business.
//   1. graves:  two, where the deliveries come in.
//   2. holdout: 95 seconds in the counting house, up and down its shelves.
//   3. slay:    the Chief Cashier, a sock slinger twice the size of the others. He pays out in doorknobs, over a counter nobody can jump, in the dark.
//   4. graves:  three, in and round the strongroom: two walls, and between them a roof to bump your head on.
//   5. slay:    the Landlord, who takes his share of every blow he lands and passes it round. The last cart of the night is his.
// The shrines are on a ledge of 1 and on top of the counter, the chest in the strongroom. Nobody makes tea in
// the last encounter, as in the Barrowfields (docs/DECISIONS.md, 100).

import { LIGHT } from '../../shared/contracts.js';
import { GROUND, ROOF, TIER1, TIER2, block, hang, lay, ledge, plank, wall } from './terrain.js';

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
  ...lay(
    // 1: deliveries
    ledge(300, TIER1, 260),
    hang(640, 600, 270),
    ledge(700, TIER1, 220),
    ledge(1000, TIER1, 220),
    ledge(1320, TIER1, 280), plank(1460, 200, 120, 240),
    ledge(1660, TIER2, 280),
    ledge(1980, TIER1, 280),
    // 2: the counting house
    ledge(2560, TIER1, 280),
    ledge(2560, TIER2, 280), plank(2840, 220, 240, 120),
    ledge(3060, TIER1, 280),
    ledge(3060, TIER2, 280),
    block(3500, 180, 100),
    ledge(3840, TIER1, 280),
    ledge(3840, TIER2, 280), plank(4120, 220, 120, 240),
    ledge(4340, TIER1, 280),
    ledge(4340, TIER2, 280),
    // 3: the counter
    ledge(5060, TIER1, 260), plank(5200, 200, 120, 240),
    ledge(5400, TIER2, 220),
    ...wall(5980, 280, 230, 220),
    ledge(6580, TIER2, 280), plank(6860, 200, 240, 120),
    ledge(6960, TIER1, 260),
    // 4: the strongroom
    ...wall(7760, 160, 200),
    hang(8180, 560, 250),
    ledge(8300, TIER1, 320),
    ...wall(9000, 160, 200), plank(9360, 200, 120, 0),
    // 5: the landing
    ledge(10080, TIER1, 320), plank(10220, 200, 120, 240),
    ledge(10420, TIER2, 280),
    hang(10820, 520, 270),
    ledge(10900, TIER1, 340),
    ledge(11400, TIER1, 300), plank(11520, 200, 120, 240),
    ledge(11720, TIER2, 280),
    ledge(12080, TIER1, 300),
  ),
  rails: [{ x0: 80, x1: 2320, y: GROUND, every: 8, at: 5 }, { x0: 9980, x1: 12520, y: GROUND, every: 9, at: 3 }],
  barrels: [{ x: 1050, y: TIER1 }, { x: 2200, y: TIER1 }, { x: 2720, y: TIER1 }, { x: 4760, y: GROUND }, { x: 5460, y: GROUND }, { x: 7100, y: GROUND }, { x: 7500, y: GROUND }, { x: 8700, y: GROUND }, { x: 10130, y: TIER1 }, { x: 11190, y: TIER1 }],
  loads: [{ x: 3430, y: GROUND - 230 }, { x: 3760, y: GROUND - 230 }],
  zones: [
    {
      x0: 0,
      x1: 2400,
      lock: { type: 'graves' },
      spawners: [{ x: 810, y: TIER1 }, { x: 1800, y: TIER2 }],
      mix: { rusher: 60, mole: 4, coat: 8, shooter: 3, flyer: 6, burster: 12, brute: 2, thief: 5 },
      tollSize: 13,
    },
    {
      x0: 2400,
      x1: 4900,
      lock: { type: 'holdout', seconds: 95 },
      spawners: [{ x: 3200, y: TIER2 }, { x: 3590, y: GROUND - 100 }, { x: 4480, y: TIER2 }],
      mix: { rusher: 56, coat: 12, shooter: 4, flyer: 6, burster: 10, brute: 3, support: 3, thief: 6 },
      tollSize: 14,
    },
    {
      x0: 4900,
      x1: 7400,
      lock: { type: 'slay', enemy: 'shooter', elite: null, healthMult: 17, scale: 2, name: 'the Chief Cashier' },
      dark: true,
      spawners: [{ x: 5160, y: GROUND }, { x: 6720, y: TIER2 }],
      mix: { rusher: 58, mole: 10, coat: 4, shooter: 2, flyer: 5, burster: 10, brute: 3, support: 3, thief: 5 },
      tollSize: 14,
    },
    {
      x0: 7400,
      x1: 9900,
      lock: { type: 'graves' },
      dark: true,
      spawners: [{ x: 8030, y: GROUND }, { x: 8540, y: TIER1 }, { x: 9700, y: GROUND }],
      mix: { rusher: 56, mole: 8, coat: 6, shooter: 2, flyer: 4, burster: 14, brute: 3, support: 2, thief: 5 },
      tollSize: 14,
    },
    {
      x0: 9900,
      x1: 12600,
      lock: { type: 'slay', enemy: 'brute', elite: 'leeching', healthMult: 4.5, name: 'the Landlord' },
      spawners: [{ x: 10560, y: TIER2 }, { x: 11860, y: TIER2 }, { x: 12230, y: TIER1 }],
      mix: { rusher: 58, mole: 8, coat: 8, shooter: 2, flyer: 5, burster: 10, brute: 4, thief: 5 },
      tollSize: 15,
    },
  ],
  shrines: [{ x: 1380, y: TIER1 }, { x: 6120, y: GROUND - 230 }],
  chests: [{ x: 8360, y: TIER1 }],
  start: { x: 150 },
  end: { x: 12800 },
  stars: [4000, 8000, 12000], // of 12,000 (median)
  decor: { theme: 'warren', seed: 86, light: LIGHT.LAMPLIGHT },
};
