// The Foundry, mission 5: the Belfry, which here is the clock tower. Five floors, one above the other, each shut off from the next by a
// hatch.
//   1. graves:  four, among the weights.
//   2. slay:    the Head Waiter. Nobody has ever seen him hurry. He is about to, between two
//               presses that do.
//   3. holdout: 100 seconds beside the works, on one long gantry.
//   4. graves:  five more, behind the dials.
//   5. slay:    the Great Escapement, under the bell. Two forges open at two thirds of its health and two more at one third. It has never
//               looked up at the two presses.
//   6. bell:    the bell itself, which was the first the bellfounder ever hung and the last anybody will hear of him.
// Breaking it ends the mission where the hero stands. There is a shrine on the third floor and on the last, and a chest on the fourth.

import { LIGHT } from '../../shared/contracts.js';
import { GROUND, ledge } from './terrain.js';

const WIDTH = 1600;
const STOREY = 500;
const FLOOR = [0, 1, 2, 3, 4].map((n) => GROUND - n * STOREY);
/** The ledges of floor `n`, each [x, height above it, width]. */
const on = (n, ledges) => ledges.map(([x, up, w]) => ledge(x, FLOOR[n] - up, w));
/** A plank in storey `n`, from `from` px over its floor to `to`. */
const lean = (n, x, w, from, to) => ({ x, w, y0: FLOOR[n] - from, y1: FLOOR[n] - to, oneWay: true });

/** @type {import('../../shared/contracts.js').MissionDef} */
export default {
  id: 'foundry-5',
  name: 'High Time',
  intro: 'Everything in the Foundry goes by one clock, and the clock has never once been told that it is wrong. It is at the top. Go up and mention it.',
  type: 'belfry',
  realm: 'foundry',
  faction: 'clockwork',
  level: 22,
  width: WIDTH,
  groundY: GROUND,
  platforms: [
    ...on(0, [[140, 120, 260], [480, 240, 640], [1200, 120, 260], [600, 360, 400]]),
    ...on(1, [[0, 0, WIDTH], [100, 120, 260], [1240, 120, 260], [620, 120, 360], [640, 240, 320], [620, 360, 360]]),
    ...on(2, [[0, 0, WIDTH], [300, 120, 1000], [120, 240, 260], [1220, 240, 260], [500, 360, 600]]),
    ...on(3, [[0, 0, WIDTH], [60, 120, 240], [1300, 120, 240], [380, 240, 300], [920, 240, 300], [640, 120, 320], [640, 360, 320]]),
    ...on(4, [[0, 0, WIDTH], [130, 120, 210], [480, 120, 190], [930, 120, 190], [1260, 120, 210]]),
  ],
  ramps: [
    lean(0, 300, 200, 120, 240), lean(0, 1100, 200, 240, 120),
    lean(2, 330, 200, 240, 120), lean(2, 1080, 200, 120, 240),
    lean(3, 200, 200, 120, 240), lean(3, 1200, 200, 240, 120),
  ],
  barrels: [{ x: 370, y: FLOOR[0] }, { x: 520, y: FLOOR[0] - 240 }, { x: 1240, y: FLOOR[0] }, { x: 330, y: FLOOR[1] }, { x: 800, y: FLOOR[1] }, { x: 600, y: FLOOR[2] }, { x: 330, y: FLOOR[2] - 120 }, { x: 1000, y: FLOOR[2] }, { x: 600, y: FLOOR[3] }, { x: 1000, y: FLOOR[3] }],
  belts: [{ x: 680, w: 240, y: FLOOR[0] - 240, v: 90 }, { x: 420, w: 760, y: FLOOR[2] - 120, v: -100 }],
  presses: [{ x: 490, y: FLOOR[1], every: 4.4, at: 2 }, { x: 1110, y: FLOOR[1], every: 4.4, at: 4.2 }, { x: 410, y: FLOOR[4], every: 4.4, at: 2 }, { x: 1190, y: FLOOR[4], every: 4.4, at: 4.2 }],
  beds: [{ x: 920, y: FLOOR[1] }],
  zones: [
    {
      x0: 0,
      x1: WIDTH,
      floor: FLOOR[0],
      hatch: FLOOR[1],
      lock: { type: 'graves' },
      spawners: [{ x: 270, y: FLOOR[0] }, { x: 620, y: FLOOR[0] - 240 }, { x: 980, y: FLOOR[0] - 240 }, { x: 1330, y: FLOOR[0] }],
      mix: { rusher: 62, trolley: 3, musicbox: 7, shooter: 8, flyer: 7, burster: 4, brute: 7, thief: 2 },
      tollSize: 13,
    },
    {
      x0: 0,
      x1: WIDTH,
      floor: FLOOR[1],
      hatch: FLOOR[2],
      lock: { type: 'slay', enemy: 'brute', elite: 'hasted', healthMult: 4.1, name: 'the Head Waiter' },
      spawners: [{ x: 240, y: FLOOR[1] }, { x: 800, y: FLOOR[1] - 240 }],
      mix: { rusher: 61, trolley: 8, musicbox: 5, shooter: 7, flyer: 9, burster: 4, brute: 3, support: 2, thief: 1 },
      tollSize: 13,
    },
    {
      x0: 0,
      x1: WIDTH,
      floor: FLOOR[2],
      hatch: FLOOR[3],
      lock: { type: 'holdout', seconds: 100 },
      spawners: [{ x: 500, y: FLOOR[2] }, { x: 1100, y: FLOOR[2] }],
      mix: { rusher: 58, trolley: 5, musicbox: 7, shooter: 7, flyer: 9, burster: 4, brute: 7, support: 3 },
      tollSize: 14,
    },
    {
      x0: 0,
      x1: WIDTH,
      floor: FLOOR[3],
      hatch: FLOOR[4],
      lock: { type: 'graves' },
      spawners: [{ x: 400, y: FLOOR[3] }, { x: 1200, y: FLOOR[3] }, { x: 530, y: FLOOR[3] - 240 }, { x: 1070, y: FLOOR[3] - 240 }, { x: 800, y: FLOOR[3] - 360 }],
      mix: { rusher: 57, trolley: 4, musicbox: 10, shooter: 7, flyer: 7, burster: 4, brute: 8, support: 3 },
      tollSize: 14,
    },
    {
      x0: 0,
      x1: WIDTH,
      floor: FLOOR[4],
      lock: { type: 'slay', enemy: 'escapement', elite: null, healthMult: 17, scale: 1, name: 'the Great Escapement' },
      spawners: [
        { x: 230, y: FLOOR[4], phase: 1 }, { x: 1380, y: FLOOR[4], phase: 1 },
        { x: 575, y: FLOOR[4] - 120, phase: 2 }, { x: 1025, y: FLOOR[4] - 120, phase: 2 },
      ],
      mix: { rusher: 74, musicbox: 6, shooter: 8, flyer: 8, burster: 4 },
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
  shrines: [{ x: 250, y: FLOOR[2] - 240 }, { x: 235, y: FLOOR[4] - 120 }],
  chests: [{ x: 800, y: FLOOR[3] - 120 }],
  start: { x: 200 },
  needsStars: 8,
  stars: [6800, 13600, 20500], // of 20,500 (median)
  decor: { theme: 'works', seed: 132, light: LIGHT.FURNACE },
};
