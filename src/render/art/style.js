// The look of the game, in one place: the light every sprite is painted under, the thin contour, and the local
// colours of the materials. This is the "Illustrated" direction the owner approved: semi-realistic proportions,
// forms modelled by one light from the upper left, a thin dark contour, materials that read apart.
//
//   light.dir      points TOWARD the light, in picture space (x right, y down)
//   keyCol/keyAmt  the colour and strength of that light on a surface facing it
//   shadowCol/Amt  the colour and depth of the side facing away
//   bounce         light thrown back up from the ground: [colour, amount]
//   cast           the soft shadow one part of a figure throws on the next (figure units)
//   contour        a thin dark line round each form: faint toward the light, firmer away from it
//
// A sprite baked under this light and then mirrored is lit from the wrong side. Where that would show (the hero,
// the rabble, anything with lettering) the sprite is painted again facing the other way instead.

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

const LIGHT = Object.freeze({
  dir: [-0.66, -0.75], keyCol: '#fff0cf', keyAmt: 0.4, shadowCol: '#544a62', shadowAmt: 0.47, amb: null, bounce: ['#d9c48a', 0.16],
  farCol: '#4a4868', farAmt: 0.38,
  cast: Object.freeze({ col: '#1d1a2e', alpha: 0.36, blur: 1.5, dist: 1.3 }),
  ground: Object.freeze({ col: '#211d33', alpha: 0.4 }),
  rim: null,
});

/** The air and the sky of the Barrowfields at the approved hour. */
export const AIR = Object.freeze({
  skyTop: '#52729c', skyHigh: '#89a2b6', skyMid: '#dfbd95', skyLow: '#f3d7a2',
  cloudLit: '#fff0cc', cloudMid: '#d2b3a6', cloudDark: '#8a84a2',
  moon: '#f4ecd2', haze: '#f1dcb4', far: '#a9b9c0',
  hills: ['#84998a', '#6c8858', '#577340'], tree: '#23362b',
});

/** The kit for things that stand in the world. */
export const K = Object.freeze({
  light: LIGHT, contour: Object.freeze({ col: '#241a24', lit: 0.32, dark: 0.78, w: 0.3, px: 0.9 }),
  texK: 1, wear: 0.5, pal: PAL, fig: false, castScale: 1,
  level: Object.freeze({ key: 'r1', ui: 'painted', air: Object.freeze({ glow: 0, mist: 0, haze: AIR.haze }) }),
});
/** The kit for a figure built of parts: each part also shadows the parts under it. */
export const KF = Object.freeze({ ...K, fig: true });
/** The same, for the largest figures: their shadows are bigger in proportion. */
export const KBIG = Object.freeze({ ...K, fig: true, castScale: 2.6 });
