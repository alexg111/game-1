// Colours and fonts of the storybook-comic look. Values come from docs/PLAN.md ("Tone and art direction")
// and from the approved tone mockup. Everything the renderer paints takes its colour from here.

import { table } from './util.js';

export const INK = '#2b2233'; // outlines and text
export const BONE = '#fff3d6'; // bone and paper
export const RED = '#e4572e'; // danger, health, the Fletcher's hood
export const GOLD = '#ffc857'; // gold, highlights
export const WHITE = '#ffffff';

export const WOOD = '#c58a4e'; // clubs, bows, hafts
export const WOOD_LIGHT = '#d9a066'; // arrow shafts
export const PLANK = '#d2a86c';
export const POST = '#b98d58';
export const STONE = '#efe6d0'; // headstones, the big lad
export const STONE_LIGHT = '#fff7e3';
export const STONE_DARK = '#cdbb9c'; // the tower, pillars
export const DARK = '#3a2b3f'; // holes, windows, iron
export const STEEL = '#9fb1bd';
export const BLADE = '#dfe6ea';
export const SKIN = '#f6c9a0';
export const CHEEK = '#f4a58a';
export const BLUSH = '#f4b7a0';
export const TUNIC = '#3f8f6b';
export const CAP = '#4f9a7d';
export const CROW = '#5a4a78';
export const CROW_WING = '#7462a0';
export const MOUND = '#8a6646';
export const BOOT = '#7b5a3c';
export const BLOAT = '#b9d26c'; // the burster's belly
export const BLOAT_LIGHT = '#dceba0';
export const HEAL = '#7ed68a';

/** Per-realm backdrop colours. Unknown themes fall back to the Barrowfields. `name` goes into sprite cache keys. */
export const THEMES = table({
  barrowfields: {
    name: 'barrowfields',
    sky: '#f6dba8', moon: '#fff3cf', cloud: '#fffaf0',
    hillFar: '#a8d5b5', hillNear: '#7dbf9c', hillDetail: '#96cbaa', hillNearDetail: '#6cb08d',
    grass: '#5aa585', grassDark: '#4c9174', platGrass: '#6fb596',
    soil: '#7b5a3c', soilDark: '#6a4c32', soilLight: '#8b694a',
  },
});
export const themeOf = (name) => THEMES[name] || THEMES.barrowfields;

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
export const RARITY_BEAM = ['#fffaf0', '#b9f0bd', '#9ad6ff', '#dcc0ff', '#ffd08a'];

/** Elite outline colour per ELITE_MOD value. */
export const ELITE_COLOR = table({
  shielded: '#5aa9e6',
  molten: '#ff7a1a',
  splitting: '#b47ee6',
  hasted: '#ffd23f',
  leeching: '#e2477c',
});
