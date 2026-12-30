// Barrowfields, mission 5: the Belfry. Five floors, one above the other, each shut off from the next by a hatch.
//   1. graves:  five, at the foot of the tower, in what is left of the churchyard.
//   2. holdout: six waves in the ringing chamber.
//   3. slay:    the Verger, a barrow knight who carries the candles and does not mind where he puts them.
//   4. graves:  six more. The parish ran out of ground before it ran out of parish, and has carried some up.
//   5. slay:    the Sexton, under his bell. He opens two graves at two thirds of his health and two more at one third, and rings
//               two bells of his own, on ropes.
//   6. bell:    the bell itself.
// Breaking it ends the mission where the hero stands. On the first ledge of the second floor and of the last there is a shrine,
// on that of the fourth a chest.

import { LIGHT } from '../../shared/contracts.js';
import { GROUND, ledge } from './terrain.js';

const WIDTH = 1600;
const STOREY = 600;
const FLOOR = [0, 1, 2, 3, 4].map((n) => GROUND - n * STOREY);
/** The ledges of storey `n`, each [x, height above its floor, width]. */
const on = (n, ledges) => ledges.map(([x, up, w]) => ledge(x, FLOOR[n] - up, w));
/** A plank in storey `n`, from `from` px over its floor to `to`. */
const lean = (n, x, w, from, to) => ({ x, w, y0: FLOOR[n] - from, y1: FLOOR[n] - to, oneWay: true });

/** @type {import('../../shared/contracts.js').MissionDef} */
export default {
  id: 'barrowfields-5',
  name: 'Kindly Stop Ringing',
  intro: 'The Sexton digs the graves and rings the bell that empties them. He has not noticed the problem. Go up and point it out.',
  type: 'belfry',
  realm: 'barrowfields',
  faction: 'risen',
  level: 8,
  crowd: 0.9,
  width: WIDTH,
  groundY: GROUND,
  platforms: [
    ...on(0, [[160, 120, 260], [880, 120, 240], [520, 240, 240], [1180, 240, 260], [820, 360, 260], [480, 480, 260]]),
    ...on(1, [[0, 0, WIDTH], [120, 120, 240], [1240, 120, 240], [440, 240, 260], [900, 240, 260], [670, 360, 260], [1000, 480, 240]]),
    ...on(2, [[0, 0, WIDTH], [230, 120, 260], [1110, 120, 260], [560, 240, 480], [400, 360, 240], [960, 360, 240], [680, 480, 240]]),
    ...on(3, [[0, 0, WIDTH], [320, 120, 260], [1020, 120, 260], [80, 240, 220], [1300, 240, 220], [620, 240, 360], [360, 360, 240], [980, 360, 240], [660, 480, 280]]),
    ...on(4, [[0, 0, WIDTH], [130, 120, 200], [470, 120, 200], [930, 120, 200], [1270, 120, 200]]),
  ],
  ramps: [
    lean(0, 320, 200, 120, 240), lean(0, 980, 200, 120, 240), lean(0, 620, 200, 240, 360),
    lean(1, 240, 200, 120, 240), lean(1, 1160, 200, 240, 120), lean(1, 470, 200, 240, 360), lean(1, 930, 200, 360, 240),
    lean(2, 360, 200, 120, 240), lean(2, 1040, 200, 240, 120),
    lean(3, 1100, 200, 120, 240),
  ],
  barrels: [{ x: 640, y: FLOOR[0] }, { x: 1235, y: FLOOR[0] }, { x: 640, y: FLOOR[1] }, { x: 960, y: FLOOR[1] }, { x: 800, y: FLOOR[2] - 240 }, { x: 560, y: FLOOR[2] }, { x: 800, y: FLOOR[3] }, { x: 900, y: FLOOR[3] - 240 }],
  plots: [{ x: 300, w: 220, y: FLOOR[0] }, { x: 860, w: 180, y: FLOOR[0] }, { x: 700, w: 200, y: FLOOR[1] }, { x: 570, w: 180, y: FLOOR[3] }, { x: 850, w: 180, y: FLOOR[3] }], // they brought it up in buckets
  beds: [{ x: 800, y: FLOOR[2] }],
  ropes: [{ x: 400, y: FLOOR[4] - 200 }, { x: 1200, y: FLOOR[4] - 200 }], // between the ledges, so that what is on them comes down to the floor
  zones: [
    {
      x0: 0,
      x1: WIDTH,
      floor: FLOOR[0],
      hatch: FLOOR[1],
      lock: { type: 'graves' },
      spawners: [{ x: 760, y: FLOOR[0] }, { x: 1310, y: FLOOR[0] - 240 }, { x: 1120, y: FLOOR[0] }, { x: 940, y: FLOOR[0] - 360 }, { x: 610, y: FLOOR[0] - 480 }],
      mix: { rusher: 58, hound: 10, shooter: 10, flyer: 9, burster: 7, brute: 5, thief: 1 },
      tollSize: 13,
    },
    {
      x0: 0,
      x1: WIDTH,
      floor: FLOOR[1],
      hatch: FLOOR[2],
      lock: { type: 'holdout', seconds: 108 },
      spawners: [{ x: 300, y: FLOOR[1] }, { x: 1320, y: FLOOR[1] }],
      mix: { rusher: 56, ghost: 8, shooter: 9, flyer: 14, burster: 6, brute: 4, support: 3 },
      tollSize: 14,
    },
    {
      x0: 0,
      x1: WIDTH,
      floor: FLOOR[2],
      hatch: FLOOR[3],
      lock: { type: 'slay', enemy: 'brute', elite: 'molten', healthMult: 7.7, name: 'the Verger' },
      spawners: [{ x: 340, y: FLOOR[2] }, { x: 1080, y: FLOOR[2] - 360 }],
      mix: { rusher: 59, hound: 5, ghost: 6, shooter: 9, flyer: 10, burster: 6, brute: 3, support: 2 },
      tollSize: 14,
    },
    {
      x0: 0,
      x1: WIDTH,
      floor: FLOOR[3],
      hatch: FLOOR[4],
      lock: { type: 'graves' },
      spawners: [{ x: 480, y: FLOOR[3] }, { x: 1120, y: FLOOR[3] }, { x: 190, y: FLOOR[3] - 240 }, { x: 1410, y: FLOOR[3] - 240 }, { x: 720, y: FLOOR[3] - 240 }, { x: 800, y: FLOOR[3] - 480 }],
      mix: { rusher: 55, hound: 8, ghost: 6, shooter: 9, flyer: 9, burster: 6, brute: 5, support: 2 },
      tollSize: 14,
    },
    {
      x0: 0,
      x1: WIDTH,
      floor: FLOOR[4],
      lock: { type: 'slay', enemy: 'sexton', elite: null, healthMult: 6, scale: 1, name: 'the Sexton' },
      spawners: [
        { x: 240, y: FLOOR[4], phase: 1 }, { x: 1380, y: FLOOR[4], phase: 1 },
        { x: 570, y: FLOOR[4] - 120, phase: 2 }, { x: 1030, y: FLOOR[4] - 120, phase: 2 },
      ],
      mix: { rusher: 74, hound: 8, shooter: 8, flyer: 10 },
      tollSize: 8,
      phases: [{ below: 2 / 3 }, { below: 1 / 3 }],
    },
    {
      x0: 0,
      x1: WIDTH,
      floor: FLOOR[4],
      lock: { type: 'bell' },
      spawners: [{ x: 800, y: FLOOR[4] - 200, bell: true, phase: 1 }],
      mix: { rusher: 80, flyer: 20 },
      tollSize: 8,
    },
  ],
  shrines: [{ x: 180, y: FLOOR[1] - 120 }, { x: 230, y: FLOOR[4] - 120 }],
  chests: [{ x: 440, y: FLOOR[3] - 120 }],
  start: { x: 200 },
  needsStars: 8,
  stars: [3000, 6000, 9000], // of 8,900 (median)
  decor: { theme: 'belfry', seed: 58, light: LIGHT.BLUE_HOUR },
};
