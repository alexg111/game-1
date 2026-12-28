// The Foundry, mission 1: a March through four encounters, in at the tradesmen's door and as far as the dining room.
//   1. graves:  two assembly forges, and time to notice that whoever is left standing gets quicker.
//   2. slay:    the First Footman, twice the height of the others and wound a good deal tighter.
//   3. graves:  three forges, one of them up on a gantry, with the best of the silver over it.
//   4. holdout: 85 seconds at the long table, which is laid for sixty.
// The shrines are on the first block of 1 and the last of 2, the chest on the top gantry of 3. Nobody mends them in the first encounter.
// Nothing here climbs, so nothing here is higher than it can jump (see terrain.js).

import { LIGHT } from '../../shared/contracts.js';
import { GROUND, TIER1, TIER2, TIER3, bank, block, ledge, mound, plank } from './terrain.js';

/** @type {import('../../shared/contracts.js').MissionDef} */
export default {
  id: 'foundry-1',
  name: 'Dinner Was at Eight',
  intro: 'The bellfounder built himself a household and sent out the invitations. Nobody came. The staff have kept everything warm, and they have just heard the door.',
  type: 'march',
  realm: 'foundry',
  faction: 'clockwork',
  level: 18,
  width: 10600,
  groundY: GROUND,
  platforms: [
    // 1: the tradesmen's door
    block(460, 200, 80),
    ledge(740, TIER1, 400),
    ledge(1220, TIER2, 280),
    block(1580, 180, 100),
    ledge(1840, TIER1, 420),
    // 2: the hall
    ledge(2720, TIER1, 320),
    mound(3140, 180, 90), // what the furnaces are fed on
    ledge(3400, TIER2, 360),
    ledge(3840, TIER1, 300),
    ledge(4200, TIER2, 300),
    block(4580, 180, 100),
    ledge(4820, TIER1, 240),
    // 3: the plate room
    ledge(5400, TIER1, 280),
    ledge(5740, TIER2, 420),
    ledge(5840, TIER3, 220),
    ledge(6240, TIER1, 300),
    block(6620, 200, 110),
    ledge(6900, TIER1, 420),
    ledge(7000, TIER2, 240),
    // 4: the dining room, and the table
    ledge(7920, TIER1, 260),
    ledge(8240, TIER2, 280),
    block(8580, 760, 60),
    ledge(8700, TIER2, 480),
    ledge(9400, TIER1, 280),
    ledge(9760, TIER2, 240),
  ],
  ramps: [
    plank(1020, 200, 120, 240),
    bank(2960, 180, 0, 90), bank(3320, 180, 90, 0), plank(3700, 200, 240, 120), plank(4000, 200, 120, 240),
    plank(5540, 200, 120, 240), plank(6150, 200, 240, 120),
    plank(8040, 200, 120, 240), plank(8460, 120, 0, 60), plank(9340, 120, 60, 0), plank(9560, 200, 120, 240), // up onto the table, and off it
  ],
  barrels: [{ x: 1270, y: GROUND }, { x: 1980, y: TIER1 }, { x: 3230, y: GROUND - 90 }, { x: 5450, y: GROUND }, { x: 7040, y: GROUND }, { x: 9060, y: GROUND - 60 }],
  loads: [{ x: 5115, y: GROUND - 250 }, { x: 7400, y: GROUND - 250 }, { x: 8640, y: GROUND - 280 }, { x: 9260, y: GROUND - 280 }],
  beds: [{ x: 3590, y: GROUND }],
  zones: [
    {
      x0: 0,
      x1: 2500,
      lock: { type: 'graves' },
      spawners: [{ x: 1360, y: GROUND }, { x: 2080, y: TIER1 }],
      mix: { rusher: 70, shooter: 13, flyer: 10, burster: 6, thief: 1 },
      tollSize: 11,
    },
    {
      x0: 2500,
      x1: 5200,
      lock: { type: 'slay', enemy: 'rusher', elite: 'hasted', healthMult: 73, scale: 2.1, name: 'the First Footman' },
      spawners: [{ x: 2880, y: GROUND }, { x: 4350, y: TIER2 }],
      mix: { rusher: 63, shooter: 13, flyer: 10, burster: 7, brute: 3, support: 2, thief: 2 },
      tollSize: 13,
    },
    {
      x0: 5200,
      x1: 7700,
      lock: { type: 'graves' },
      spawners: [{ x: 5540, y: GROUND }, { x: 6100, y: TIER2 }, { x: 7120, y: GROUND }],
      mix: { rusher: 61, shooter: 13, flyer: 10, burster: 8, brute: 4, support: 2, thief: 2 },
      tollSize: 13,
    },
    {
      x0: 7700,
      x1: 10200,
      lock: { type: 'holdout', seconds: 85 },
      spawners: [{ x: 8380, y: TIER2 }, { x: 8960, y: GROUND - 60 }, { x: 9540, y: GROUND }],
      mix: { rusher: 60, shooter: 14, flyer: 10, burster: 8, brute: 4, support: 2, thief: 2 },
      tollSize: 14,
    },
  ],
  shrines: [{ x: 560, y: GROUND - 80 }, { x: 4670, y: GROUND - 100 }],
  chests: [{ x: 5950, y: TIER3 }],
  start: { x: 150 },
  end: { x: 10400 },
  stars: [3800, 7600, 11500], // of the 11,800 gold a person's stand-in collects here (median)
  decor: { theme: 'foundry', seed: 104, light: LIGHT.FURNACE },
};
