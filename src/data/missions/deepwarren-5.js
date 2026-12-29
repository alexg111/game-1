// Deepwarren, mission 5: the Belfry, which here is the shaft the whole warren was dug from. Five galleries, one above the other and
// lower than the floors of a tower, so that whoever is on the roof of one can be seen; each is shut off from the next by a hatch.
//   1. graves:  four, at the bottom.
//   2. holdout: 100 seconds in the canteen, which has a cart going through it.
//   3. slay:    the Lift Attendants. They arrive as one, and come apart.
//   4. graves:  five more. This is where they keep the dark.
//   5. slay:    the Pit Boss, under his bell. Two tunnels open at two thirds of his health and two more at one third.
//   6. bell:    the bell itself.
// Breaking it ends the mission where the hero stands. There is a shrine in the second gallery and in the last, and a chest in the fourth.

import { LIGHT } from '../../shared/contracts.js';
import { GROUND, ledge } from './terrain.js';

const WIDTH = 1600;
const STOREY = 480;
const FLOOR = [0, 1, 2, 3, 4].map((n) => GROUND - n * STOREY);
/** The ledges of gallery `n`, each [x, height above its floor, width]. */
const on = (n, ledges) => ledges.map(([x, up, w]) => ledge(x, FLOOR[n] - up, w));
/** A plank in storey `n`, from `from` px over its floor to `to`. */
const lean = (n, x, w, from, to) => ({ x, w, y0: FLOOR[n] - from, y1: FLOOR[n] - to, oneWay: true });

/** @type {import('../../shared/contracts.js').MissionDef} */
export default {
  id: 'deepwarren-5',
  name: 'Down Tools',
  intro: 'The Pit Boss rings for the next shift before the last one has gone home. Nobody has ever seen him dig. Go up and hand in everybody\'s notice.',
  type: 'belfry',
  realm: 'deepwarren',
  faction: 'warren',
  level: 15,
  width: WIDTH,
  groundY: GROUND,
  roof: STOREY,
  platforms: [
    ...on(0, [[120, 120, 240], [460, 240, 260], [820, 360, 260], [1180, 240, 260], [900, 120, 240]]),
    ...on(1, [[0, 0, WIDTH], [1240, 120, 240], [900, 240, 260], [560, 360, 260], [200, 240, 240], [420, 120, 240]]),
    ...on(2, [[0, 0, WIDTH], [160, 120, 300], [1140, 120, 300], [540, 240, 520], [280, 360, 240], [1080, 360, 240]]),
    ...on(3, [[0, 0, WIDTH], [560, 120, 480], [180, 240, 260], [1160, 240, 260], [700, 240, 200], [640, 360, 320], [60, 120, 200], [1340, 120, 200]]),
    ...on(4, [[0, 0, WIDTH], [130, 120, 200], [470, 120, 200], [930, 120, 200], [1270, 120, 200]]),
  ],
  ramps: [
    lean(0, 260, 200, 120, 240), lean(0, 980, 200, 120, 240), lean(0, 1060, 200, 360, 240),
    lean(1, 440, 200, 240, 120), lean(1, 820, 200, 360, 240), lean(1, 1160, 200, 240, 120),
    lean(2, 340, 200, 120, 240), lean(2, 1060, 200, 240, 120),
    lean(3, 440, 200, 240, 120),
  ],
  barrels: [{ x: 610, y: FLOOR[0] }, { x: 1210, y: FLOOR[0] }, { x: 480, y: FLOOR[1] - 120 }, { x: 620, y: FLOOR[1] - 120 }, { x: 680, y: FLOOR[2] - 240 }, { x: 1000, y: FLOOR[2] }, { x: 800, y: FLOOR[3] }, { x: 1090, y: FLOOR[3] }],
  // what holds up the roof over the last gallery, a quarter each. There is a piece left between any two holes: the bell hangs from the middle one
  props: [
    { x: 300, x0: 0, x1: 400, hole: [40, 360], heap: 0 }, { x: 700, x0: 400, x1: 800, hole: [440, 740], heap: 600 },
    { x: 900, x0: 800, x1: 1200, hole: [860, 1160], heap: 1000 }, { x: 1300, x0: 1200, x1: 1600, hole: [1240, 1560], heap: 1600 },
  ],
  rails: [{ x0: 40, x1: 1560, y: FLOOR[1], every: 7, at: 4 }],
  beds: [{ x: 800, y: FLOOR[2] }],
  zones: [
    {
      x0: 0,
      x1: WIDTH,
      floor: FLOOR[0],
      hatch: FLOOR[1],
      lock: { type: 'graves' },
      spawners: [{ x: 700, y: FLOOR[0] }, { x: 1310, y: FLOOR[0] - 240 }, { x: 1300, y: FLOOR[0] }, { x: 590, y: FLOOR[0] - 240 }],
      mix: { rusher: 60, mole: 5, coat: 7, shooter: 3, flyer: 6, burster: 11, brute: 3, thief: 5 },
      tollSize: 13,
    },
    {
      x0: 0,
      x1: WIDTH,
      floor: FLOOR[1],
      hatch: FLOOR[2],
      lock: { type: 'holdout', seconds: 100 },
      spawners: [{ x: 320, y: FLOOR[1] - 240 }, { x: 1030, y: FLOOR[1] - 240 }],
      mix: { rusher: 58, coat: 7, shooter: 4, flyer: 10, burster: 10, brute: 3, support: 3, thief: 5 },
      tollSize: 14,
    },
    {
      x0: 0,
      x1: WIDTH,
      floor: FLOOR[2],
      hatch: FLOOR[3],
      lock: { type: 'slay', enemy: 'brute', elite: 'splitting', healthMult: 6, name: 'the Lift Attendants' },
      spawners: [{ x: 800, y: FLOOR[2] - 240 }, { x: 240, y: FLOOR[2] }],
      mix: { rusher: 60, mole: 8, shooter: 3, flyer: 8, burster: 11, brute: 2, support: 3, thief: 5 },
      tollSize: 13,
    },
    {
      x0: 0,
      x1: WIDTH,
      floor: FLOOR[3],
      hatch: FLOOR[4],
      lock: { type: 'graves' },
      spawners: [{ x: 420, y: FLOOR[3] }, { x: 1180, y: FLOOR[3] }, { x: 310, y: FLOOR[3] - 240 }, { x: 1290, y: FLOOR[3] - 240 }, { x: 800, y: FLOOR[3] - 360 }],
      dark: true,
      mix: { rusher: 56, mole: 8, coat: 8, shooter: 2, flyer: 4, burster: 12, brute: 3, support: 3, thief: 4 },
      tollSize: 14,
    },
    {
      x0: 0,
      x1: WIDTH,
      floor: FLOOR[4],
      lock: { type: 'slay', enemy: 'pitboss', elite: null, healthMult: 8.5, scale: 1, name: 'the Pit Boss' },
      spawners: [
        { x: 240, y: FLOOR[4], phase: 1 }, { x: 1380, y: FLOOR[4], phase: 1 },
        { x: 570, y: FLOOR[4] - 120, phase: 2 }, { x: 1030, y: FLOOR[4] - 120, phase: 2 },
      ],
      mix: { rusher: 74, coat: 6, flyer: 8, burster: 12 },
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
  shrines: [{ x: 1430, y: FLOOR[1] - 120 }, { x: 230, y: FLOOR[4] - 120 }],
  chests: [{ x: 960, y: FLOOR[3] - 120 }],
  start: { x: 200 },
  needsStars: 8,
  stars: [4600, 9200, 13800], // of 13,800 (median)
  decor: { theme: 'shaft', seed: 97, light: LIGHT.LAMPLIGHT },
};
