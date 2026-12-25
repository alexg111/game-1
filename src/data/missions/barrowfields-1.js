// Barrowfields, mission 1: a March through three encounters, each with its own lock.
//   1. graves:  two open graves to close. It teaches the spawner.
//   2. holdout: survive 90 seconds in the chapel ruins. Its three graves are optional.
//   3. slay:    the Barrow Giant, a barrow knight with six times the usual health, guards the road. Its three
//               graves are optional.
// Then the walk to the bell at `end`. Platforms are {x, y} at the top-left corner; the ground is at y = 600.

import { LIGHT } from '../../shared/contracts.js';

const GROUND = 600;
const TIER1 = GROUND - 120; // one jump up
const TIER2 = GROUND - 240; // a second jump, or the Fletcher's air jump
const TIER3 = GROUND - 360;

const ledge = (x, y, w) => ({ x, y, w, h: 16, oneWay: true });
const block = (x, w, height) => ({ x, y: GROUND - height, w, h: height, oneWay: false });

/** @type {import('../../shared/contracts.js').MissionDef} */
export default {
  id: 'barrowfields-1',
  name: 'Nobody Stays Buried',
  intro: 'A bell rang over the Barrowfields this morning, and the residents took it personally. Kindly put them back.',
  type: 'march',
  realm: 'barrowfields',
  faction: 'risen',
  level: 1,
  width: 9000,
  groundY: GROUND,
  platforms: [
    // 1: the lych field
    block(480, 130, 60),
    ledge(700, TIER1, 260),
    ledge(1280, TIER1, 240),
    ledge(1540, TIER2, 260),
    block(1800, 180, 100),
    ledge(2000, TIER2, 300),
    // 2: the chapel ruins
    ledge(2620, TIER1, 280),
    ledge(2960, TIER2, 300),
    ledge(3320, TIER1, 280),
    block(3660, 180, 100),
    ledge(3900, TIER1, 280),
    ledge(4240, TIER2, 300),
    ledge(4580, TIER1, 240),
    // 3: the barrow road
    block(5150, 150, 70),
    ledge(5400, TIER1, 260),
    ledge(5720, TIER2, 260),
    ledge(6060, TIER3, 280),
    ledge(6400, TIER2, 260),
    ledge(6700, TIER1, 260),
    block(7050, 200, 110),
    ledge(7350, TIER1, 260),
    ledge(7680, TIER2, 280),
    block(8000, 180, 90),
  ],
  zones: [
    {
      x0: 0,
      x1: 2400,
      lock: { type: 'graves' },
      spawners: [{ x: 1100, y: GROUND }, { x: 2160, y: TIER2 }],
      mix: { rusher: 70, shooter: 15, flyer: 10, burster: 5 },
      tollSize: 14,
    },
    {
      x0: 2400,
      x1: 4900,
      lock: { type: 'holdout', seconds: 90 },
      spawners: [{ x: 3150, y: GROUND }, { x: 4390, y: TIER2 }, { x: 4700, y: GROUND }],
      mix: { rusher: 65, shooter: 15, flyer: 10, burster: 7, brute: 3 },
      tollSize: 15,
    },
    {
      x0: 4900,
      x1: 8600,
      lock: { type: 'slay', enemy: 'brute', elite: null, healthMult: 6, name: 'the Barrow Giant' },
      spawners: [{ x: 5560, y: GROUND }, { x: 6200, y: TIER3 }, { x: 7500, y: GROUND }],
      mix: { rusher: 63, shooter: 15, flyer: 10, burster: 8, brute: 4 },
      tollSize: 20,
    },
  ],
  start: { x: 150 },
  end: { x: 8850 },
  stars: [850, 1800, 2750], // score needed: about a third, two thirds and a little over the gold a bot collects (median 2,600)
  decor: { theme: 'barrowfields', seed: 11, light: LIGHT.AFTERNOON },
};
