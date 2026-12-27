// The pictures on the camp screens. Items are paintings (src/render/item-icons.js) shown on canvases that keep
// themselves the right size. The small signs beside words (a coin, a star, a clock) are inline SVG: a little form
// from a gradient, a thin ink edge, like the bars and studs of the game's own display.

import { drawItemIcon } from '../render/item-icons.js';
import { h, svg } from './dom.js';

// ---- items ---------------------------------------------------------------------------------------------------

/** What each canvas shows: { base, rarity }. */
const shown = new WeakMap();
/**
 * One observer for every item canvas: it says what size CSS has given each of them, once the stylesheet is in and
 * whenever that changes, and all of a stash's tiles at once.
 */
const measure = new ResizeObserver((entries) => {
  for (const { target, contentRect } of entries) {
    if (contentRect.width >= 1) drawItemIcon(target, shown.get(target).base, { rarity: shown.get(target).rarity, size: contentRect.width });
    else if (!target.isConnected) measure.unobserve(target);
  }
});

function picture(base, rarity, className) {
  const canvas = h('canvas', { class: className, width: 1, height: 1, 'aria-hidden': 'true' });
  shown.set(canvas, { base, rarity });
  measure.observe(canvas);
  return canvas;
}

/**
 * The picture of an item.
 * @param {{base:string, rarity?:number, legendary?:string|null}} item
 */
export const itemIcon = (item, { class: className = 'bb-icon' } = {}) => picture(item.legendary || item.base, item.rarity, className);

/** The base that stands for each kind of item, on filters and empty slots. */
const KIND = {
  primary: 'shortbow', heavy: 'powderkeg', helm: 'kettlehelm', armor: 'quiltedcoat', boots: 'courierboots', cloak: 'grasshoppercape',
  trinket: 'magpiering', trinket1: 'magpiering', trinket2: 'magpiering',
};
/** The picture standing for a kind of item ('helm', 'trinket1'): filters and empty slots. */
export const kindIcon = (slot, { class: className = 'bb-icon' } = {}) => picture(KIND[slot] || KIND.trinket, 0, className);

// ---- signs ---------------------------------------------------------------------------------------------------

const INK = '#231a22';
const TONES = { // light, middle, dark: from the top down
  gold: ['#fbe29a', '#e9b541', '#a8701f'],
  red: ['#ec8269', '#c9432f', '#86261c'],
  bone: ['#fdf6e2', '#e6d8b4', '#b09c74'],
  steel: ['#e6ebee', '#a3acb5', '#646c79'],
  blue: ['#d9eefa', '#7ab0d6', '#38699a'],
  wood: ['#cfa46c', '#94704a', '#5c4230'],
  fire: ['#ffe08c', '#ef8d2e', '#ac4119'],
  bronze: ['#f0cf86', '#c08a3e', '#6f4a24'],
};
/** The gradients an SVG uses. The same ids in every picture, always meaning the same thing. */
const defs = (...names) => `<defs>${names.map((name) => `<linearGradient id="bbt-${name}" x1="0.25" y1="0" x2="0.6" y2="1">`
  + TONES[name].map((col, i) => `<stop offset="${i * 0.5}" stop-color="${col}"/>`).join('') + '</linearGradient>').join('')}</defs>`;
const JOIN = 'stroke-linejoin="round" stroke-linecap="round"';
const tone = (name) => (TONES[name] ? `url(#bbt-${name})` : name);
const shape = (d, fill, w = 1.3) => `<path d="${d}" fill="${tone(fill)}" stroke="${INK}" stroke-width="${w}" ${JOIN}/>`;
const disc = (cx, cy, r, fill, w = 1.3) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${tone(fill)}" stroke="${INK}" stroke-width="${w}"/>`;
const line = (d, w = 1.6, color = INK, opacity = 1) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" opacity="${opacity}" ${JOIN}/>`;
const dab = (cx, cy, rx, ry, fill, opacity = 1) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}" opacity="${opacity}"/>`;

const STAR = 'M24 4L30.2 16.6L44 18.6L34 28.3L36.4 42L24 35.5L11.6 42L14 28.3L4 18.6L17.8 16.6Z';
const HEART = 'M12 20.5L4.2 12.6Q0.6 7.4 5.6 4Q9.4 2.4 12 6.6Q14.6 2.4 18.4 4Q23.4 7.4 19.8 12.6Z';
const BELL = 'M6 27.5Q8.4 23 8.6 16.5Q9 7 17 6.4Q25 7 25.4 16.5Q25.6 23 28 27.5Z';
const HORN = 'M3 9.4L7.4 9.4L13.4 4.4L13.4 19.6L7.4 14.6L3 14.6Z';

const SIGNS = {
  coin: ['0 0 24 24', () => defs('gold') + disc(12, 12, 9.6, 'gold') + `<circle cx="12" cy="12" r="7" fill="none" stroke="#8a5a18" stroke-width="0.9" opacity="0.7"/>`
    + '<path d="M9 14.4Q9.4 8.6 12 8.4Q14.6 8.6 15 14.4Z" fill="#8a5a18" opacity="0.75"/>' + dab(12, 15.8, 1, 0.9, '#8a5a18', 0.75) + dab(8.4, 7, 2.6, 1.2, '#ffffff', 0.5)],
  star: ['0 0 48 48', () => defs('gold') + shape(STAR, 'gold', 1.8) + '<path d="M24 4L24 26L4 18.6L17.8 16.6Z" fill="#fff" opacity="0.28"/><path d="M24 26L36.4 42L24 35.5Z" fill="#7a4a12" opacity="0.28"/>'],
  starEmpty: ['0 0 48 48', () => `<path d="${STAR}" fill="${INK}" fill-opacity="0.16" stroke="${INK}" stroke-opacity="0.55" stroke-width="1.8" ${JOIN}/>`],
  bell: ['0 0 34 38', () => defs('bronze') + line('M13.6 6.6Q13.4 2.6 17 2.6Q20.6 2.6 20.4 6.6', 2.4) + disc(17, 31.4, 3.2, 'bronze', 1.3) + shape(BELL, 'bronze', 1.5)
    + line('M7.4 23.4Q17 26.6 26.6 23.4', 1, INK, 0.45) + line('M12.6 11Q11.4 15 11.4 20', 1.8, '#fff1c4', 0.6) + line('M21 27L19.6 22.6L21.8 19.4L20.2 15.6', 1.2, INK, 0.8)],
  sound: ['0 0 24 24', () => defs('bronze') + shape(HORN, 'bronze') + line('M16.4 9.2Q18.2 12 16.4 14.8M19 6.6Q22.4 12 19 17.4', 1.8)],
  music: ['0 0 24 24', () => defs('bronze') + shape('M8.6 6.4L19.8 3.4L19.8 15.6L17.4 15.6L17.4 8.4L11 10.1L11 18.4L8.6 18.4Z', 'bronze') + disc(7.8, 18.2, 3.2, 'bronze', 1.3) + disc(16.6, 15.4, 3.2, 'bronze', 1.3)],
  muted: ['0 0 24 24', () => defs('bronze') + shape(HORN, 'bronze') + line('M16.4 9.4L21.6 14.6M21.6 9.4L16.4 14.6', 2.2, '#a8301f')],
  up: ['0 0 24 24', () => '<path d="M12 4.6L20.4 18.4L3.6 18.4Z" fill="currentColor"/>'],
  down: ['0 0 24 24', () => '<path d="M12 19.4L20.4 5.6L3.6 5.6Z" fill="currentColor"/>'],
  plus: ['0 0 24 24', () => line('M12 5L12 19M5 12L19 12', 3.4, 'currentColor')],
  check: ['0 0 24 24', () => line('M5 12.5L10 17.5L19.5 7', 3.4, 'currentColor')],
  clock: ['0 0 24 24', () => defs('bone') + disc(12, 12, 9.6, 'bone') + line('M12 4.2L12 5.4M12 18.6L12 19.8M4.2 12L5.4 12M18.6 12L19.8 12', 1, INK, 0.6) + line('M12 7L12 12L15.6 14', 1.7)],
  skull: ['0 0 24 24', () => defs('bone') + shape('M3.6 11Q3.6 2.8 12 2.8Q20.4 2.8 20.4 11Q20.4 14.8 17.6 16.2L17.2 20.8Q12 22.4 6.8 20.8L6.4 16.2Q3.6 14.8 3.6 11Z', 'bone')
    + dab(8.5, 11.2, 2.4, 2.8, INK, 0.9) + dab(15.5, 11.2, 2.4, 2.8, INK, 0.9) + '<path d="M12 14L10.9 16.2L13.1 16.2Z" fill="#231a22" opacity="0.8"/>' + line('M9.6 21L9.8 18.4M12 21.4L12 18.6M14.4 21L14.2 18.4', 0.9, INK, 0.7)],
  flame: ['0 0 24 24', () => defs('fire') + shape('M12.4 1.8Q5.2 8.8 6 15Q6.6 21.6 12 21.6Q17.4 21.6 18 15Q18.4 11 15.4 7.8Q15 10.8 13.2 11.8Q14.2 6.8 12.4 1.8Z', 'fire')
    + '<path d="M12 20.4Q8.8 19.8 9 16.4Q9.4 13.8 12 11.8Q14.8 14.4 14.8 16.8Q14.8 19.8 12 20.4Z" fill="#fff0b8" opacity="0.85"/>'],
  spark: ['0 0 24 24', () => defs('blue') + shape('M12 1.8L14.4 9.6L22.2 12L14.4 14.4L12 22.2L9.6 14.4L1.8 12L9.6 9.6Z', 'blue') + '<path d="M12 1.8L12 12L1.8 12L9.6 9.6Z" fill="#fff" opacity="0.45"/>'],
  broken: ['0 0 24 24', () => defs('red') + shape(HEART, 'red') + line('M11.4 6.4L14 10L10.6 12.4L13.4 16L12 19.6', 1.5) + dab(7, 7.4, 1.8, 1.1, '#ffffff', 0.5)],
  cup: ['0 0 24 24', () => defs('gold', 'wood') + line('M7 5.6Q3 5.6 3.4 8.6Q4 11.2 7.6 11.2M17 5.6Q21 5.6 20.6 8.6Q20 11.2 16.4 11.2', 1.7) + shape('M6.6 3L17.4 3L17 9.4Q16.4 14.2 12 14.8Q7.6 14.2 7 9.4Z', 'gold')
    + line('M12 14.8L12 18', 2.4) + shape('M7.4 17.6L16.6 17.6L17.4 21L6.6 21Z', 'wood') + line('M9.2 5L9.6 9.6', 1.5, '#ffffff', 0.55)],
  chest: ['0 0 48 48', () => defs('wood', 'steel', 'gold') + shape('M6 21L42 21L41 41L7 41Z', 'wood', 1.8) + shape('M5 22Q5 8.4 24 8.4Q43 8.4 43 22Z', 'wood', 1.8) + line('M7 27.6L41 27.6M7 34.4L41 34.4', 1, INK, 0.4)
    + shape('M11.4 11.6L16 10L16 41L11.6 41Z', 'steel', 1.3) + shape('M36.6 11.6L32 10L32 41L36.4 41Z', 'steel', 1.3) + shape('M20 18.6L28 18.6L28 27Q24 30.6 20 27Z', 'gold', 1.4) + dab(24, 22.6, 1.4, 1.6, INK) + line('M24 23L24 25.6', 1.2)],
};

/**
 * One of the small signs the screens use: coin, star, starEmpty, bell, sound, muted, up, down, plus, check,
 * clock, skull, flame, spark, broken (a heart), cup, chest.
 */
export function icon(name, options = {}) {
  const [box, art] = SIGNS[name];
  return svg(art(), { viewBox: box, class: options.class || 'bb-glyph', label: options.label });
}
/** Their names (for the harness's sheet). */
export const SIGN_NAMES = Object.freeze(Object.keys(SIGNS));

/** Class emblems: a round badge, for a tile's corner and for a portrait the renderer cannot supply. */
const EMBLEM = {
  fletcher: ['#4f7a4a', line('M17 9Q37 24 17 39', 3.4, '#fdf2d4') + line('M17 9L17 39', 1.4, '#fdf2d4') + line('M11 24L35 24M35 24L29.6 20M35 24L29.6 28', 2.4, '#fdf2d4')],
  reaver: ['#9a4a34', line('M14 37L30 13M34 37L18 13', 3, '#fdf2d4') + '<path d="M28 10Q38 9 39 20L31.6 19.4L26.6 15.6ZM20 10Q10 9 9 20L16.4 19.4L21.4 15.6Z" fill="#fdf2d4"/>'],
  hexer: ['#7a5a8e', line('M14 37L28 19', 3, '#fdf2d4') + '<path d="M31 6L33.2 13.8L41 16L33.2 18.2L31 26L28.8 18.2L21 16L28.8 13.8Z" fill="#fdf2d4"/>'],
  warden: ['#4f6d86', '<path d="M12 11L36 11L36 24Q36 34 24 39Q12 34 12 24Z" fill="#fdf2d4"/>' + line('M24 13L24 36M14 22L34 22', 2.4, '#4f6d86')],
};
export function classEmblem(classId, options = {}) {
  const [tint, art] = EMBLEM[classId] || EMBLEM.fletcher;
  return svg('<defs><radialGradient id="bbt-lit" cx="0.32" cy="0.26" r="0.9"><stop offset="0" stop-color="#fff" stop-opacity="0.45"/><stop offset="0.45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#1a1020" stop-opacity="0.45"/></radialGradient></defs>'
    + `<circle cx="24" cy="24" r="21.6" fill="${tint}" stroke="${INK}" stroke-width="2.4"/><circle cx="24" cy="24" r="20.4" fill="url(#bbt-lit)"/>${art}`, { class: options.class || 'bb-emblem', label: options.label });
}
