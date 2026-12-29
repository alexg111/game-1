// The Long Siege, mission 5: the Belfry, which here is the keep that all of it is about. Five floors, one above the other, each shut off from
// the next by a hatch.
//   1. graves:  four, in the guardroom.
//   2. holdout: 100 seconds in the great hall, with an engine at either end of it that somebody has brought in out of the rain.
//   3. slay:    the Castellan, who has the keys, and splits them.
//   4. graves:  five more, in the bellfounder's workshop.
//   5. slay:    the Bellfounder, under the last bell. Two tents open at two thirds of his health and two more at one third, when he casts the
//               floor: from then on it is under bronze, further up all the time, and so are the tents, until he is beaten.
//   6. bell:    the bell itself, which is the last there is.
// Breaking it ends the mission where the hero stands. There is a shrine on the second floor and on the last, and a chest on the fourth.

import { LIGHT } from '../../shared/contracts.js';
import { GROUND, ledge } from './terrain.js';

const WIDTH = 1600;
const STOREY = 500;
const FLOOR = [0, 1, 2, 3, 4].map((n) => GROUND - n * STOREY);
/** The ledges of storey `n`, each [x, height above its floor, width]. */
const on = (n, ledges) => ledges.map(([x, up, w]) => ledge(x, FLOOR[n] - up, w));
/** A plank in storey `n`, from `from` px over its floor to `to`. */
const lean = (n, x, w, from, to) => ({ x, w, y0: FLOOR[n] - from, y1: FLOOR[n] - to, oneWay: true });

/** @type {import('../../shared/contracts.js').MissionDef} */
export default {
  id: 'siege-5',
  name: 'The Bellfounder Is In',
  intro: 'He hung every one of them. He is at the top, making another. He has a bell on his head, so you will have to speak up, or hit it.',
  type: 'belfry',
  realm: 'siege',
  faction: 'army',
  level: 27,
  width: WIDTH,
  groundY: GROUND,
  platforms: [
    ...on(0, [[140, 120, 280], [460, 240, 300], [820, 360, 280], [1180, 240, 280]]),
    ...on(1, [[0, 0, WIDTH], [80, 120, 260], [1260, 120, 260], [420, 240, 300], [880, 240, 300], [640, 360, 320]]),
    ...on(2, [[0, 0, WIDTH], [240, 120, 1120], [100, 240, 240], [1260, 240, 240], [560, 240, 480], [640, 360, 320]]),
    ...on(3, [[0, 0, WIDTH], [60, 120, 240], [1300, 120, 240], [360, 240, 320], [920, 240, 320], [620, 120, 360], [600, 360, 400]]),
    // one above the other as far up as the bronze will drive anybody, with a gap in the middle for the hoist
    ...on(4, [[0, 0, WIDTH], [130, 120, 210], [480, 120, 220], [900, 120, 220], [1260, 120, 210],
      [30, 240, 280], [390, 240, 310], [900, 240, 310], [1290, 240, 280],
      [60, 360, 220], [360, 360, 340], [900, 360, 340], [1320, 360, 220],
      [30, 480, 280], [390, 480, 310], [900, 480, 310], [1290, 480, 280]]),
  ],
  ramps: [
    lean(0, 260, 200, 120, 240), lean(0, 640, 200, 240, 360), lean(0, 1060, 200, 360, 240),
    lean(1, 240, 200, 120, 240), lean(1, 1140, 200, 240, 120), lean(1, 470, 200, 240, 360), lean(1, 930, 200, 360, 240),
    lean(2, 300, 200, 240, 120), lean(2, 1100, 200, 120, 240),
    lean(3, 200, 200, 120, 240), lean(3, 1200, 200, 240, 120),
  ],
  barrels: [
    { x: 620, y: FLOOR[0] }, { x: 1180, y: FLOOR[0] }, { x: 640, y: FLOOR[1] }, { x: 960, y: FLOOR[1] },
    { x: 560, y: FLOOR[2] - 120 }, { x: 1040, y: FLOOR[2] - 120 }, { x: 640, y: FLOOR[3] }, { x: 960, y: FLOOR[3] },
  ],
  slings: [{ x: 100, y: FLOOR[1], dir: 1 }, { x: 1500, y: FLOOR[1], dir: -1 }, { x: 100, y: FLOOR[3], dir: 1 }, { x: 1500, y: FLOOR[3], dir: -1 }, { x: 100, y: FLOOR[4], dir: 1 }, { x: 1500, y: FLOOR[4], dir: -1 }],
  beds: [{ x: 800, y: FLOOR[2] }],
  bronze: { floor: FLOOR[4], x: 800 },
  zones: [
    {
      x0: 0,
      x1: WIDTH,
      floor: FLOOR[0],
      hatch: FLOOR[1],
      lock: { type: 'graves' },
      spawners: [{ x: 700, y: FLOOR[0] }, { x: 1320, y: FLOOR[0] - 240 }, { x: 1100, y: FLOOR[0] }, { x: 960, y: FLOOR[0] - 360 }],
      mix: { rusher: 62, balloon: 5, ballista: 4, shooter: 15, flyer: 4, burster: 4, brute: 4, thief: 2 },
      tollSize: 13,
    },
    {
      x0: 0,
      x1: WIDTH,
      floor: FLOOR[1],
      hatch: FLOOR[2],
      lock: { type: 'holdout', seconds: 100 },
      spawners: [{ x: 300, y: FLOOR[1] }, { x: 1300, y: FLOOR[1] }],
      mix: { rusher: 59, balloon: 9, shooter: 14, flyer: 6, burster: 4, brute: 4, support: 3, thief: 1 },
      tollSize: 14,
    },
    {
      x0: 0,
      x1: WIDTH,
      floor: FLOOR[2],
      hatch: FLOOR[3],
      lock: { type: 'slay', enemy: 'brute', elite: 'splitting', healthMult: 5.6, name: 'the Castellan' },
      spawners: [{ x: 420, y: FLOOR[2] }, { x: 1180, y: FLOOR[2] }],
      mix: { rusher: 62, balloon: 6, ballista: 4, shooter: 13, flyer: 4, burster: 5, brute: 2, support: 3, thief: 1 },
      tollSize: 13,
    },
    {
      x0: 0,
      x1: WIDTH,
      floor: FLOOR[3],
      hatch: FLOOR[4],
      lock: { type: 'graves' },
      spawners: [{ x: 420, y: FLOOR[3] }, { x: 1180, y: FLOOR[3] }, { x: 520, y: FLOOR[3] - 240 }, { x: 1080, y: FLOOR[3] - 240 }, { x: 800, y: FLOOR[3] - 360 }],
      mix: { rusher: 57, balloon: 6, ballista: 6, shooter: 13, flyer: 4, burster: 4, brute: 6, support: 3, thief: 1 },
      tollSize: 14,
    },
    {
      x0: 0,
      x1: WIDTH,
      floor: FLOOR[4],
      lock: { type: 'slay', enemy: 'bellfounder', elite: null, healthMult: 12.5, scale: 1, name: 'the Bellfounder' },
      spawners: [
        { x: 230, y: FLOOR[4], phase: 1 }, { x: 1380, y: FLOOR[4], phase: 1 },
        { x: 575, y: FLOOR[4] - 120, phase: 2 }, { x: 1025, y: FLOOR[4] - 120, phase: 2 },
      ],
      mix: { rusher: 74, balloon: 5, shooter: 11, flyer: 5, burster: 5 },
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
  shrines: [{ x: 160, y: FLOOR[1] - 120 }, { x: 235, y: FLOOR[4] - 120 }],
  chests: [{ x: 800, y: FLOOR[3] - 120 }],
  start: { x: 200 },
  needsStars: 8,
  stars: [6400, 12800, 19300], // of 19,300 (median)
  decor: { theme: 'keep', seed: 168, light: LIGHT.NOON },
};
