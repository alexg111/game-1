// The look of the game, in one place: the hours a mission can be lit by, and the local colours of the materials.
// The owner's words for it: "Mixed: keep the cleaner interface, grittier edges and wear. Light can be dependent on
// mission". So the materials, the heavy wear and the lack of a contour line are the same everywhere, and the light,
// the sky and the air come from LIGHTS, picked by a mission's `decor.light` (LIGHT in src/shared/contracts.js).
//
//   light.dir      points TOWARD the main light, in picture space (x right, y down)
//   keyCol/keyAmt  the colour and strength of that light on a surface facing it
//   shadowCol/Amt  the colour and depth of the side facing away
//   amb            the colour of the air, multiplied into everything (null: daylight, colours are left alone)
//   bounce         light thrown back up from the ground: [colour, amount]
//   farCol/farAmt  how the far side of a figure (its other arm, its other leg) sits back
//   cast           the soft shadow one part of a figure throws on the next (figure units)
//   ground         the shadow a figure lays on the ground: flat = how squashed, shear = how far it leans
//   rim            the light caught along the edge that faces r.dir: there is no contour, so this is what holds an edge
//
// A sprite baked under a light and then mirrored is lit from the wrong side: paint it again facing the other way.

import { LIGHT } from '../../shared/contracts.js';

export const PAL = Object.freeze({
  bone: '#efe3c2', boneOld: '#e0d0a6', boneDark: '#b39f74',
  iron: '#8a8d93', ironDark: '#585b63', tin: '#aab2b4', rust: '#9c5730', copper: '#b4744a', brass: '#c39c46', gold: '#eabb3e',
  leather: '#7c5030', leatherDark: '#4e3522',
  woolRed: '#9c3b29', woolGreen: '#5c774a', linen: '#d8cba8', hose: '#6e5741', felt: '#4f6f4a', plum: '#7a5a6e',
  wood: '#96734b', woodOld: '#8a7861', woodDark: '#5f4a36', yew: '#b0844f',
  stone: '#b5af9c', stoneTower: '#bfb194', stoneDark: '#8f8979', slate: '#6d6a72', moss: '#6f8c3c', lichen: '#bcc27c',
  grass: '#72923f', grassDark: '#456837', soil: '#614936', soilDark: '#3f3026',
  skin: '#dba680', flesh: '#d6bba4', plaster: '#e3a58c', tattoo: '#2f4a66',
  feather: '#ecbc42', gem: '#4fa0e8', tomato: '#dc522c', ink: '#201820', paper: '#f3e7c8', vellum: '#e9dcb6',
  crow: '#2c2b38', crowSheen: '#565c8c', beak: '#403b34',
});

const LIGHTS = {
  [LIGHT.AFTERNOON]: {
    light: {
      dir: [-0.66, -0.75], keyCol: '#fff0cf', keyAmt: 0.46, shadowCol: '#443a58', shadowAmt: 0.6, amb: null, bounce: ['#d9c48a', 0.16],
      farCol: '#4a4868', farAmt: 0.38,
      cast: { col: '#1d1a2e', alpha: 0.46, blur: 1.6, dist: 1.5 },
      ground: { col: '#211d33', alpha: 0.5, blur: 1.6, flat: 0.16, shear: 0.9, passes: 1 },
      rim: { dir: [-0.62, -0.78], col: '#fff0c4', amt: 0.62, w: 0.3, px: 1 },
    },
    // sun: [x, y] as shares of the sky's width and height, colour, strength
    sky: {
      top: '#52729c', high: '#89a2b6', mid: '#dfbd95', low: '#f3d7a2', sun: [-0.16, 0.34, '#ffe9b0', 0.5],
      cloudLit: '#fff0cc', cloudMid: '#d2b3a6', cloudDark: '#8a84a2', cover: 0.56,
      moon: { col: '#f4ecd2', amt: 0.72, halo: 0.12 }, stars: 0,
    },
    // glow 1: lamps and windows are lit; mist 0..1: how much lies in the hollows
    air: { haze: '#f1dcb4', far: '#a9b9c0', amt: 0.5, mist: 0, glow: 0 },
    hills: ['#84998a', '#6c8858', '#577340'], tree: '#23362b',
    grade: { vignette: 0.2 },
  },
  // Noon in high summer over the siege: hard light from overhead, short shadows, and not a cloud that means it. `camp`: whose hills these are (backdrop.js).
  [LIGHT.NOON]: {
    light: {
      dir: [-0.36, -0.93], keyCol: '#fff8de', keyAmt: 0.58, shadowCol: '#3c4468', shadowAmt: 0.56, amb: null, bounce: ['#e8d49a', 0.24],
      farCol: '#46507a', farAmt: 0.36,
      cast: { col: '#1c2038', alpha: 0.46, blur: 1.5, dist: 1.6 },
      ground: { col: '#222640', alpha: 0.5, blur: 1.5, flat: 0.17, shear: 0.34, passes: 1 },
      rim: { dir: [-0.3, -0.95], col: '#fffbe6', amt: 0.72, w: 0.3, px: 1 },
    },
    sky: {
      top: '#2f7fc4', high: '#5fa6d6', mid: '#a5d0dd', low: '#e6ecc8', sun: [0.3, -0.12, '#fff6cf', 0.55],
      cloudLit: '#ffffff', cloudMid: '#dbe6ea', cloudDark: '#a4b9cb', cover: 0.4,
      moon: { col: '#eef4f4', amt: 0.34, halo: 0.04 }, stars: 0,
    },
    camp: true,
    air: { haze: '#e9edcb', far: '#9fc0cf', amt: 0.42, mist: 0, glow: 0 },
    hills: ['#8fae92', '#8fa557', '#7d9a45'], tree: '#2f5230',
    grade: { vignette: 0.14 },
  },
  [LIGHT.BLUE_HOUR]: {
    light: {
      dir: [-0.88, -0.47], keyCol: '#ffd9a8', keyAmt: 0.56, shadowCol: '#191f3f', shadowAmt: 0.68, amb: '#bfc5e3', bounce: ['#6f7fb0', 0.12],
      farCol: '#121836', farAmt: 0.6,
      cast: { col: '#090c1e', alpha: 0.55, blur: 1.7, dist: 1.8 },
      ground: { col: '#080b1c', alpha: 0.62, blur: 1.5, flat: 0.15, shear: 1.85, passes: 2 },
      rim: { dir: [0.82, -0.57], col: '#cfe1ff', amt: 0.78, w: 0.34, px: 1.15 },
    },
    sky: {
      top: '#0d142f', high: '#1b2a50', mid: '#3d4874', low: '#74698c', sun: [-0.1, 1.0, '#ff9258', 0.72],
      cloudLit: '#f0a070', cloudMid: '#3f4770', cloudDark: '#171e3c', cover: 0.6,
      moon: { col: '#fbf6e4', amt: 1, halo: 0.3 }, stars: 90,
    },
    air: { haze: '#8794c4', far: '#4c5884', amt: 0.55, mist: 0.75, glow: 1 },
    hills: ['#3b486d', '#2d3b5a', '#25354a'], tree: '#23362b',
    grade: { vignette: 0.42 },
  },
  // Everything is painted for the minute the sun comes up (sky.disc is its colour). `night` is what lies over that until then: a sky of its own,
  // and a veil multiplied into the picture. The renderer thins both as the mission's clock runs down.
  [LIGHT.DAWN]: {
    light: {
      dir: [-0.86, -0.5], keyCol: '#ffcf94', keyAmt: 0.62, shadowCol: '#262852', shadowAmt: 0.64, amb: '#efe4ea', bounce: ['#c79aa8', 0.14],
      farCol: '#23264c', farAmt: 0.5,
      cast: { col: '#141631', alpha: 0.5, blur: 1.6, dist: 1.7 },
      ground: { col: '#14152e', alpha: 0.55, blur: 1.5, flat: 0.15, shear: 1.7, passes: 1 },
      rim: { dir: [-0.7, -0.71], col: '#ffdcae', amt: 0.72, w: 0.32, px: 1.1 },
    },
    sky: {
      top: '#3f6199', high: '#8097bf', mid: '#eab094', low: '#ffd590', sun: [0.12, 0.86, '#ffa64e', 0.8],
      cloudLit: '#ffcb94', cloudMid: '#a58ba2', cloudDark: '#5a5a84', cover: 0.56,
      moon: { col: '#f4ecd2', amt: 0.8, halo: 0.22 }, stars: 6, disc: '#fff8dc',
    },
    night: { top: '#0a1029', high: '#141f42', mid: '#26315a', low: '#4a4a70', sun: [-0.1, 1.05, '#7d5f80', 0.4], stars: 130, veil: '#98a4da' },
    air: { haze: '#f3cda8', far: '#98a0b8', amt: 0.5, mist: 0.5, glow: 1 },
    hills: ['#76869a', '#5f8062', '#4d7242'], tree: '#23362b',
    grade: { vignette: 0.3 },
  },
  // Underground: lamplight from one side, and along the other edge the cold light of whatever grows down there. `cave` is what the
  // backdrop is painted from (cavern.js) where there is no sky: the dark at the back, and the rock from far to near.
  [LIGHT.LAMPLIGHT]: {
    light: {
      dir: [-0.6, -0.8], keyCol: '#ffd9a0', keyAmt: 0.8, shadowCol: '#191530', shadowAmt: 0.52, amb: '#f2e4dc', bounce: ['#8c6a50', 0.2],
      farCol: '#1a1432', farAmt: 0.56,
      cast: { col: '#0c0a1c', alpha: 0.54, blur: 1.7, dist: 1.7 },
      ground: { col: '#0b0918', alpha: 0.6, blur: 1.6, flat: 0.15, shear: 1.1, passes: 1 },
      rim: { dir: [0.8, -0.6], col: '#b4f2e0', amt: 0.95, w: 0.36, px: 1.3 },
    },
    sky: { top: '#141021', high: '#1d1730', mid: '#2a2140', low: '#3a2c48', sun: [-0.1, 0.5, '#ffab58', 0.6], cloudLit: '#6a5570', cloudMid: '#3a2f4c', cloudDark: '#171226', cover: 0, moon: { col: '#f4ecd2', amt: 0, halo: 0 }, stars: 0 },
    indoors: true, // no moon, and no grass
    cave: { back: '#17122a', rock: ['#2c2544', '#3a2f4c', '#4a3b50'], lamp: '#ffb45e', glow: '#74dcc0' },
    air: { haze: '#8a6f86', far: '#3d3356', amt: 0.5, mist: 0.35, glow: 1 },
    hills: ['#3a3154', '#32294a', '#2b2340'], tree: '#1d1830',
    grade: { vignette: 0.46 },
  },
  // The same, under a hole in the roof, painted for the minute the sun finds it. `night` lies over that until then.
  [LIGHT.SKYLIGHT]: {
    light: {
      dir: [-0.42, -0.91], keyCol: '#ffe6b8', keyAmt: 0.82, shadowCol: '#1f1b3a', shadowAmt: 0.5, amb: '#f6eae2', bounce: ['#a98a68', 0.2],
      farCol: '#201a3a', farAmt: 0.52,
      cast: { col: '#100d22', alpha: 0.5, blur: 1.7, dist: 1.7 },
      ground: { col: '#0f0c1e', alpha: 0.56, blur: 1.6, flat: 0.15, shear: 0.6, passes: 1 },
      rim: { dir: [0.8, -0.6], col: '#c0f2e2', amt: 0.95, w: 0.36, px: 1.3 },
    },
    sky: { top: '#141021', high: '#1d1730', mid: '#2a2140', low: '#3a2c48', sun: [0.5, 0.1, '#ffd592', 0.7], cloudLit: '#6a5570', cloudMid: '#3a2f4c', cloudDark: '#171226', cover: 0, moon: { col: '#f4ecd2', amt: 0, halo: 0 }, stars: 0 },
    night: { top: '#0b0818', high: '#120e24', mid: '#1b1530', low: '#241c38', sun: [0.5, 0.1, '#5a5f9a', 0.3], stars: 0, veil: '#c9c4ea' },
    indoors: true,
    cave: { back: '#1a152e', rock: ['#332b4c', '#443856', '#55465a'], lamp: '#ffb45e', glow: '#74dcc0', hole: '#fff0cc' },
    air: { haze: '#a58a92', far: '#463a5e', amt: 0.5, mist: 0.35, glow: 1 },
    hills: ['#453a5e', '#3b3152', '#322846'], tree: '#1d1830',
    grade: { vignette: 0.4 },
  },
  // In the works: the furnaces from one side, and along the other edge what daylight gets in through the dirt on the windows. `works` is
  // what the backdrop is painted from (workshop.js): the dark in the rafters, the iron from far to near, the fires, and the windows.
  [LIGHT.FURNACE]: {
    light: {
      dir: [-0.74, -0.67], keyCol: '#ffe0b0', keyAmt: 0.66, shadowCol: '#1c2a38', shadowAmt: 0.54, amb: '#f6eee2', bounce: ['#e08a4a', 0.26],
      farCol: '#1c2c38', farAmt: 0.5,
      cast: { col: '#0c141c', alpha: 0.5, blur: 1.7, dist: 1.6 },
      ground: { col: '#0c1218', alpha: 0.55, blur: 1.6, flat: 0.15, shear: 1.0, passes: 1 },
      rim: { dir: [0.78, -0.62], col: '#cdf0ea', amt: 0.85, w: 0.34, px: 1.2 },
    },
    sky: { top: '#1a2a30', high: '#24383d', mid: '#3a5450', low: '#6d6a58', sun: [-0.1, 0.8, '#ff9a4a', 0.6], cloudLit: '#8a8a78', cloudMid: '#4a5a58', cloudDark: '#1c2a30', cover: 0, moon: { col: '#f4ecd2', amt: 0, halo: 0 }, stars: 0 },
    indoors: true,
    works: { back: '#16262c', wall: ['#4f6a66', '#3a5452', '#29403f'], brick: '#7c5546', fire: '#ff8a3c', hot: '#ffd27a', pane: '#cfe4d2' },
    air: { haze: '#d8a070', far: '#5c7a74', amt: 0.5, mist: 0.3, glow: 1 },
    hills: ['#4f6a66', '#3a5452', '#29403f'], tree: '#16262c',
    grade: { vignette: 0.34 },
  },
  // The same after hours, with the furnaces banked, painted for the minute the morning gets in at the great window. `night` lies over that until then.
  [LIGHT.EMBERS]: {
    light: {
      dir: [-0.5, -0.87], keyCol: '#ffe6bc', keyAmt: 0.7, shadowCol: '#1c2740', shadowAmt: 0.52, amb: '#f8ede2', bounce: ['#d8885a', 0.22],
      farCol: '#1c2740', farAmt: 0.5,
      cast: { col: '#0c1220', alpha: 0.5, blur: 1.7, dist: 1.6 },
      ground: { col: '#0c101c', alpha: 0.55, blur: 1.6, flat: 0.15, shear: 0.7, passes: 1 },
      rim: { dir: [0.74, -0.67], col: '#ffe9c4', amt: 0.85, w: 0.34, px: 1.2 },
    },
    sky: { top: '#1c2838', high: '#28384a', mid: '#46566a', low: '#8a7a70', sun: [0.5, 0.4, '#ffc27a', 0.6], cloudLit: '#8a8a88', cloudMid: '#4a5662', cloudDark: '#1c2634', cover: 0, moon: { col: '#f4ecd2', amt: 0, halo: 0 }, stars: 0 },
    night: { top: '#0b1220', high: '#101a2c', mid: '#182438', low: '#2a2c3c', sun: [0.5, 0.4, '#54609a', 0.3], stars: 0, veil: '#aebbe4' },
    indoors: true,
    works: { back: '#17212e', wall: ['#5c6c78', '#445562', '#30404c'], brick: '#75534c', fire: '#ff7a3a', hot: '#ffc070', pane: '#ffe2ae' },
    air: { haze: '#d2a284', far: '#66788a', amt: 0.5, mist: 0.35, glow: 1 },
    hills: ['#5c6c78', '#445562', '#30404c'], tree: '#17212e',
    grade: { vignette: 0.34 },
  },
};

/** The same sunrise, over the camp. */
LIGHTS[LIGHT.REVEILLE] = { ...LIGHTS[LIGHT.DAWN], camp: true };

const freeze = (o) => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); Object.values(o).forEach(freeze); } return o; };

/**
 * A kit is everything a painter needs to know about the hour. `name` is the LIGHT it belongs to; `K` paints things that
 * stand in the world, `KF` figures built of parts (each part also shadows the parts under it) and `KBIG` the largest
 * figures, whose shadows are bigger in proportion. Sprites are baked under a kit: `g.kit` (gfx.js) is the current one.
 */
const KITS = Object.fromEntries(Object.entries(LIGHTS).map(([name, level]) => {
  const K = { light: level.light, contour: null, texK: 1.3, wear: 1, pal: PAL, fig: false, castScale: 1, level };
  return [name, freeze({ name, K, KF: { ...K, fig: true }, KBIG: { ...K, fig: true, castScale: 2.6 } })];
}));

/** The kit for a light; anything unknown gets the afternoon. */
export const kitFor = (name) => (Object.hasOwn(KITS, name) ? KITS[name] : KITS[LIGHT.AFTERNOON]);
