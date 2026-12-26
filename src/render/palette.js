// The colours that carry meaning in play (elements, rarity, elites) and the fonts. The colours of materials and light
// are in art/style.js, those of the interface in art/ui.js.

import { table } from './util.js';

export const INK = '#231a22'; // lettering, and whatever lies outside the picture
export const GOLD = '#ffc857';
export const WHITE = '#ffffff';
export const HEAL = '#7ed68a';

export const FONT_DISPLAY = "'Grandstander', 'Trebuchet MS', sans-serif";
export const FONT_TEXT = "'Nunito', 'Trebuchet MS', sans-serif";
export const display = (weight, px) => `${weight} ${px}px ${FONT_DISPLAY}`;
export const body = (weight, px) => `${weight} ${px}px ${FONT_TEXT}`;

/** Main and light tone per element, for tints, trails and pools. */
export const ELEMENT_COLOR = table({
  fire: ['#ff8a2a', '#ffd166'],
  frost: ['#7cc8f2', '#e4f6ff'],
  storm: ['#ffd93b', '#fff9c9'],
  blight: ['#93c94a', '#d8f08c'],
  radiant: ['#ffe98a', '#fffdf0'],
});
export const elementColor = (el) => ELEMENT_COLOR[el] || null;

/** Item gem colour by rarity index (common, fine, rare, epic, legendary). */
export const RARITY_COLOR = ['#eae3d2', '#72cf7c', '#5aa9e6', '#b47ee6', '#ff9d2e'];

/** Elite glow per ELITE_MOD value. */
export const ELITE_COLOR = table({
  shielded: '#5aa9e6',
  molten: '#ff7a1a',
  splitting: '#b47ee6',
  hasted: '#ffd23f',
  leeching: '#e2477c',
});
