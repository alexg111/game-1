// The two realism levels. A level is a light, an hour, and a manner: the materials (local colours) are the same
// in both, and everything that differs is here.
//
//   light.dir      points TOWARD the main light, in picture space (x right, y down)
//   keyCol/keyAmt  the colour and strength of that light on a surface facing it
//   shadowCol/Amt  the colour and depth of the side facing away
//   amb            the colour of the air: multiplied into everything (null: daylight, leave colours alone)
//   cast           the soft shadow one part of a figure throws on the next (figure units)
//   ground         the shadow a figure lays on the ground: flat = how squashed, shear = how far it leans
//   rim            a second light from behind, drawn on the edges that face it (null: none)
//   contour        a thin dark line round each form (null: none)
//   texK           how strongly material textures show
//   wear           0..1 how battered things are

export const PAL = {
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
};

export const LEVELS = {
  r1: {
    key: 'r1', name: 'Illustrated',
    light: {
      dir: [-0.66, -0.75], keyCol: '#fff0cf', keyAmt: 0.4, shadowCol: '#544a62', shadowAmt: 0.47, amb: null, bounce: ['#d9c48a', 0.16],
      farCol: '#4a4868', farAmt: 0.38,
      cast: { col: '#1d1a2e', alpha: 0.36, blur: 1.5, dist: 1.3 },
      ground: { col: '#211d33', alpha: 0.4, blur: 1.6, flat: 0.16, shear: 0.9 },
      rim: null,
    },
    contour: { col: '#241a24', lit: 0.32, dark: 0.78, w: 0.3, px: 0.9 },
    texK: 1, wear: 0.5,
    sky: {
      top: '#52729c', high: '#89a2b6', mid: '#dfbd95', low: '#f3d7a2', sun: [-0.16, 0.34, '#ffe9b0', 0.5],
      cloudLit: '#fff0cc', cloudMid: '#d2b3a6', cloudDark: '#8a84a2', cover: 0.56,
      moon: { x: 1150, y: 152, r: 46, col: '#f4ecd2', amt: 0.72, halo: 0.12 }, stars: 0,
    },
    air: { haze: '#f1dcb4', far: '#a9b9c0', amt: 0.5, mist: 0.0, glow: 0 },
    hills: ['#84998a', '#6c8858', '#577340'],
    grade: { vignette: 0.2, grain: 0.05, tint: null },
    ui: 'painted',
  },
  r2: {
    key: 'r2', name: 'Rendered',
    light: {
      dir: [-0.88, -0.47], keyCol: '#ffd9a8', keyAmt: 0.56, shadowCol: '#191f3f', shadowAmt: 0.68, amb: '#bfc5e3', bounce: ['#6f7fb0', 0.12],
      farCol: '#121836', farAmt: 0.6,
      cast: { col: '#090c1e', alpha: 0.55, blur: 1.7, dist: 1.8 },
      ground: { col: '#080b1c', alpha: 0.62, blur: 1.5, flat: 0.15, shear: 1.85, passes: 2 },
      rim: { dir: [0.82, -0.57], col: '#cfe1ff', amt: 0.78, w: 0.34, px: 1.15 },
    },
    contour: null,
    texK: 1.3, wear: 1,
    sky: {
      top: '#0d142f', high: '#1b2a50', mid: '#3d4874', low: '#74698c', sun: [-0.1, 1.0, '#ff9258', 0.72],
      cloudLit: '#f0a070', cloudMid: '#3f4770', cloudDark: '#171e3c', cover: 0.6,
      moon: { x: 1150, y: 152, r: 46, col: '#fbf6e4', amt: 1, halo: 0.3 }, stars: 90,
    },
    air: { haze: '#8794c4', far: '#4c5884', amt: 0.55, mist: 0.75, glow: 1 },
    hills: ['#3b486d', '#2d3b5a', '#25354a'],
    grade: { vignette: 0.42, grain: 0.07, tint: '#2a3156' },
    ui: 'forged',
  },
};

// The owner's mix: "Mixed: keep the cleaner interface, grittier edges and wear. Light can be dependent on mission".
// m1 is the low afternoon sun, m2 the blue hour; both have the painted interface, no contour and heavy wear. The
// game's lights (src/render/art/style.js) are these two.
LEVELS.m1 = {
  ...LEVELS.r1, key: 'm1', name: 'Afternoon',
  light: {
    ...LEVELS.r1.light, keyAmt: 0.46, shadowCol: '#443a58', shadowAmt: 0.6,
    cast: { col: '#1d1a2e', alpha: 0.46, blur: 1.6, dist: 1.5 },
    ground: { ...LEVELS.r1.light.ground, alpha: 0.5 },
    rim: { dir: [-0.62, -0.78], col: '#fff0c4', amt: 0.62, w: 0.3, px: 1 },
  },
  contour: null, texK: 1.3, wear: 1,
};
LEVELS.m2 = { ...LEVELS.r2, key: 'm2', name: 'Blue hour', ui: 'painted' };
