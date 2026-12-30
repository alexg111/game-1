// The Foundry, mission 1: a March through four encounters, in at the tradesmen's door and as far as the dining room.
//   1. graves:  two assembly forges, and time to notice that whoever is left standing gets quicker, and that the gantry moves.
//   2. slay:    the First Footman, twice the height of the others and wound a good deal tighter, between the first two presses.
//   3. graves:  three forges, one of them up on a gantry over another that goes the opposite way, with the best of the silver on top.
//   4. holdout: five waves at the long table, which is laid for sixty. The courses go round by themselves.
// The shrines are on the first block of 1 and the block of 2, the chest on the top gantry of 3. Nobody mends them in the first encounter.
// Nothing here climbs, so nothing here is higher than it can jump (see terrain.js). There is no earth in this realm either: decks, and what runs on them.

import { LIGHT } from '../../shared/contracts.js';
import { GROUND, TIER1, TIER2, TIER3, block, lay, ledge, plank } from './terrain.js';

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
  ...lay(
    // 1: the tradesmen's door
    block(300, 180, 80),
    ledge(560, TIER1, 900), plank(1460, 200, 120, 0),
    ledge(900, TIER2, 560),
    ledge(1700, TIER1, 640),
    // 2: the hall
    ledge(2620, TIER1, 320),
    ledge(3180, TIER1, 760), plank(3200, 200, 120, 240),
    ledge(3400, TIER2, 420),
    block(4200, 180, 100),
    ledge(4460, TIER1, 560),
    // 3: the plate room
    ledge(5300, TIER1, 1060),
    ledge(5420, TIER2, 720), plank(6140, 200, 240, 120),
    ledge(5760, TIER3, 240),
    ledge(6560, TIER1, 840),
    // 4: the dining room, and the table
    ledge(7840, TIER1, 420),
    plank(8460, 120, 0, 60), block(8580, 760, 60),
    ledge(8720, GROUND - 200, 480),
    ledge(9600, TIER1, 420), plank(9700, 200, 120, 240),
    ledge(9880, TIER2, 240),
  ),
  belts: [
    { x: 600, w: 820, y: TIER1, v: 90 }, { x: 1720, w: 600, y: TIER1, v: -90 },
    { x: 3440, w: 480, y: TIER1, v: -90 }, { x: 4480, w: 520, y: TIER1, v: 100 },
    { x: 5340, w: 880, y: TIER1, v: 110 }, { x: 5600, w: 520, y: TIER2, v: -110 }, { x: 6860, w: 500, y: TIER1, v: -100 },
    { x: 8600, w: 720, y: GROUND - 60, v: -80 },
  ],
  presses: [
    { x: 3060, y: GROUND, every: 4, at: 2 }, { x: 4060, y: GROUND, every: 4, at: 4 },
    { x: 6740, y: TIER1, every: 4, at: 3 }, { x: 7520, y: GROUND, every: 4, at: 1.5 },
    { x: 8380, y: GROUND, every: 5, at: 2 }, { x: 9460, y: GROUND, every: 5, at: 4.5 },
  ],
  barrels: [{ x: 760, y: GROUND }, { x: 2380, y: GROUND }, { x: 3320, y: GROUND }, { x: 4700, y: GROUND }, { x: 5900, y: GROUND }, { x: 7060, y: GROUND }, { x: 8140, y: GROUND }, { x: 9990, y: GROUND }],
  loads: [{ x: 6460, y: GROUND - 250 }],
  zones: [
    {
      x0: 0,
      x1: 2500,
      lock: { type: 'graves' },
      spawners: [{ x: 1300, y: TIER2 }, { x: 1900, y: GROUND }],
      mix: { rusher: 70, trolley: 5, shooter: 8, flyer: 8, burster: 4, brute: 4, thief: 1 },
      tollSize: 11,
    },
    {
      x0: 2500,
      x1: 5200,
      lock: { type: 'slay', enemy: 'rusher', elite: 'hasted', healthMult: 23, scale: 2.1, name: 'the First Footman' },
      spawners: [{ x: 2800, y: GROUND }, { x: 3620, y: TIER2 }],
      mix: { rusher: 64, trolley: 3, musicbox: 6, shooter: 7, flyer: 6, burster: 4, brute: 6, support: 2, thief: 2 },
      tollSize: 13,
    },
    {
      x0: 5200,
      x1: 7700,
      lock: { type: 'graves' },
      spawners: [{ x: 5500, y: TIER2 }, { x: 6460, y: GROUND }, { x: 7180, y: GROUND }],
      mix: { rusher: 62, trolley: 7, musicbox: 4, shooter: 7, flyer: 6, burster: 4, brute: 6, support: 2, thief: 2 },
      tollSize: 13,
    },
    {
      x0: 7700,
      x1: 10200,
      lock: { type: 'holdout', seconds: 90 },
      spawners: [{ x: 7980, y: GROUND }, { x: 8960, y: GROUND - 200 }, { x: 9800, y: GROUND }],
      mix: { rusher: 60, trolley: 5, musicbox: 8, shooter: 6, flyer: 7, burster: 4, brute: 6, support: 2, thief: 2 },
      tollSize: 14,
    },
  ],
  shrines: [{ x: 390, y: GROUND - 80 }, { x: 4290, y: GROUND - 100 }],
  chests: [{ x: 5880, y: TIER3 }],
  start: { x: 150 },
  end: { x: 10400 },
  stars: [4400, 8800, 13500], // of the 13,500 gold a person's stand-in collects here (median)
  decor: { theme: 'foundry', seed: 104, light: LIGHT.FURNACE },
};
