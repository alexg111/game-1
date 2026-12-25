// Every picture on the camp screens, drawn here as inline SVG in the game's look: flat colour, a dark
// outline, chunky and rounded. Thin things (bows, hafts, cords) are a dark stroke with a narrower coloured
// one on top, as in the tone mockup. Item pictures sit in a 48 x 48 box; one per base, with a plainer
// relative standing in for a base this file has not met.

import { BASE_BY_ID } from '../data/items.js';
import { svg } from './dom.js';

const INK = '#2b2233';
const BONE = '#fff3d6';
const RED = '#e4572e';
const GOLD = '#ffc857';
const WOOD = '#c58a4e';
const WOOD_LIGHT = '#d9a066';
const BLADE = '#dfe6ea';
const STEEL = '#9fb1bd';
const DARK = '#3a2b3f';
const LEATHER = '#7b5a3c';
const HAFT = '#8a6646';
const GREEN = '#5aa585';
const LEAF = '#7dbf9c';
const WHITE = '#ffffff';

const JOIN = 'stroke-linejoin="round" stroke-linecap="round"';
/** A filled, outlined shape. */
const shape = (d, fill, w = 3) => `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="${w}" ${JOIN}/>`;
/** A thin thing: dark and wide, then coloured and narrow. */
const rod = (d, color, w = 4) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w + 4.5}" ${JOIN}/>`
  + `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" ${JOIN}/>`;
/** A plain dark detail line. */
const mark = (d, w = 2, color = INK) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" ${JOIN}/>`;
const disc = (cx, cy, r, fill, w = 3) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" stroke="${INK}" stroke-width="${w}"/>`;
const dab = (cx, cy, r, fill) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}"/>`;
const box = (x, y, w, h, r, fill, lw = 3) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${INK}" stroke-width="${lw}" ${JOIN}/>`;
const group = (transform, inner) => `<g transform="${transform}">${inner}</g>`;
const twinkle = (cx, cy, r, fill = WHITE, w = 1.5) => {
  const q = r * 0.26;
  return shape(`M${cx} ${cy - r}L${cx + q} ${cy - q}L${cx + r} ${cy}L${cx + q} ${cy + q}L${cx} ${cy + r}L${cx - q} ${cy + q}L${cx - r} ${cy}L${cx - q} ${cy - q}Z`, fill, w);
};

// ---- weapons --------------------------------------------------------------------------------------------------

const arrow = (x0, x1, y, fletch = RED) => mark(`M${x0 + 2} ${y}L${x1 - 4} ${y}`, 6.5)
  + mark(`M${x0 + 3} ${y}L${x1 - 6} ${y}`, 2.5, WOOD_LIGHT)
  + shape(`M${x1} ${y}L${x1 - 10} ${y - 6}L${x1 - 10} ${y + 6}Z`, BLADE, 2.2)
  + shape(`M${x0 - 1} ${y}L${x0 + 5} ${y - 6}L${x0 + 12} ${y}L${x0 + 5} ${y + 6}Z`, fletch, 2.2);

const bow = (limb, extra = '') => group('rotate(-28 24 24)',
  rod('M17 5Q41 24 17 43', limb, 4) + mark('M17 5L17 43', 1.6) + extra + arrow(5, 44, 24));

/** An axe about its own middle: haft up and down, blade to the right. `kind`: hand, great or feller. */
const axe = (kind) => {
  const haft = kind === 'feller' ? 'M0 19L0 -17' : 'M0 16L0 -16';
  const blade = kind === 'feller'
    ? shape('M2 -19L16 -22Q25 -7 15 9Q11 0 2 -4Z', BLADE, 2.6)
    : shape('M2 -18L13 -21Q21 -9 13 3L2 -3Z', BLADE, 2.6);
  const back = kind === 'great'
    ? shape('M-2 -18L-13 -21Q-21 -9 -13 3L-2 -3Z', BLADE, 2.6)
    : shape('M-2 -16L-9 -11.5L-2 -6Z', STEEL, 2.2);
  return rod(haft, WOOD, 4) + blade + back;
};

const ITEM_ART = {
  shortbow: () => bow(WOOD),
  hedgebow: () => bow('#8f9a4c', shape('M25 9Q32 3 35 10Q28 14 25 9Z', LEAF, 2) + shape('M26 41Q34 45 35 38Q28 35 26 41Z', LEAF, 2)),
  longbow: () => rod('M18 3Q38 24 18 45', WOOD, 3.4) + mark('M18 3L18 45', 1.6)
    + mark('M27.2 19.5L27.2 28.5', 7.5) + mark('M27.2 20.5L27.2 27.5', 3.5, RED) + arrow(3, 45, 24),
  clatterbow: () => group('rotate(-32 24 24)',
    rod('M7 25L37 25', HAFT, 5.5) + mark('M15 29L13 35', 3) + rod('M34 9Q43 25 34 41', WOOD, 3.4)
    + mark('M34 9L20 22L34 41', 1.6) + mark('M21 21.5L38 21.5', 5) + mark('M22 21.5L36 21.5', 2, WOOD_LIGHT)
    + shape('M46 21.5L37 16L39.5 21.5L37 27Z', STEEL, 2.2)),

  handaxe: () => group('translate(22 25) rotate(24) scale(1.12)', axe('hand')),
  hatchets: () => group('translate(18 27) rotate(-30) scale(0.86)', axe('hand')) + group('translate(31 27) rotate(34) scale(0.86)', axe('hand')),
  greataxe: () => group('translate(24 26) rotate(18) scale(1.08)', axe('great')),
  orchardfeller: () => group('translate(21 25) rotate(20) scale(1.05)', axe('feller'))
    + disc(10, 39, 5, RED, 2.4) + mark('M10 34Q10 31 13 30', 2) + shape('M13 30Q17 28 18 31Q15 33 13 30Z', LEAF, 1.6),

  // ---- heavies
  firepot: () => group('translate(24 31) scale(1.25)',
    disc(0, 2, 9, '#c9683a', 2.5) + box(-5, -11, 10, 5.5, 2, '#a8502a', 2.2) + mark('M-5.5 1Q0 4.5 5.5 1', 1.8)
    + shape('M0 -11Q-6 -17 1 -23Q8 -17 2 -11Z', '#ff8a2a', 2.2) + dab(1, -15, 2.1, GOLD)),
  ballistabolt: () => group('rotate(-38 24 24)',
    rod('M6 24L34 24', HAFT, 5.5) + shape('M47 24L31 14.5L35.5 24L31 33.5Z', STEEL, 2.6)
    + shape('M1 24L7 16L14 24L7 32Z', RED, 2.4)),
  thunderhorn: () => shape('M5 37Q8 24 21 19Q31 15 33 7L45 16Q42 29 28 33Q16 35 10 43Z', '#f0dcb0', 3)
    + `<ellipse cx="39" cy="11.5" rx="7.6" ry="4.2" transform="rotate(37 39 11.5)" fill="${DARK}" stroke="${INK}" stroke-width="2.6"/>`
    + mark('M17 22L21.5 35', 5) + mark('M17.6 23.2L21 33.8', 2.2, GOLD) + mark('M27 16.5L32 31.5', 5) + mark('M27.6 17.8L31.4 30.2', 2.2, GOLD)
    + shape('M3 36.5L8 44.5L12 42L7 34.5Z', STEEL, 2.2),
  powderkeg: () => group('translate(22 30) scale(1.25)',
    box(-10, -11, 20, 23, 6, '#b0703c', 2.6) + mark('M-10 -4L10 -4M-10 5L10 5', 2.2) + mark('M2 -11Q3 -17 8 -17', 2.2)
    + shape('M9 -23L11 -19L15 -17.5L11 -16L9 -12L7 -16L3 -17.5L7 -19Z', GOLD, 1.7)),

  // ---- helms
  kettlehelm: () => rod('M36 23Q43 21 44 13', STEEL, 3.2) + mark('M18 11Q24 1 30 11', 2.6)
    + shape('M10 31Q9 10 24 10Q39 10 38 31Z', STEEL, 3) + box(5, 28, 38, 8, 4, '#b9c7d0', 3)
    + mark('M15 26Q15 16 21 14', 2.4, '#dfe6ea') + disc(24, 10, 3.2, GOLD, 2.2),
  poachershood: () => shape('M11 14L3 8L8 21Z', '#3f6f52', 2.6)
    + shape('M9 42Q4 12 24 8Q43 8 42 30Q42 39 34 42Z', '#4a7d5d', 3)
    + `<ellipse cx="28" cy="27" rx="8.5" ry="10" fill="${DARK}" stroke="${INK}" stroke-width="2.6"/>`
    + dab(25, 26, 1.7, WHITE) + dab(31.5, 26, 1.7, WHITE) + shape('M17 9Q22 0 29 2Q26 8 21 11Z', GOLD, 2.2),
  tincirclet: () => shape('M7 34L7 17L15 25L24 11L33 25L41 17L41 34Z', '#f2dc8a', 3) + box(6, 31, 36, 7, 3, STEEL, 2.8)
    + disc(24, 25, 3, RED, 2) + dab(7, 16, 2.4, INK) + dab(41, 16, 2.4, INK) + dab(24, 10, 2.4, INK),

  // ---- armor
  quiltedcoat: () => shape('M15 7L33 7L43 16L37 23L34 20L34 43L14 43L14 20L11 23L5 16Z', '#d98f5c', 3)
    + mark('M14 28L34 28M14 35.5L34 35.5M20.7 20L20.7 43M27.3 20L27.3 43', 1.6) + mark('M19 7Q24 13 29 7', 2.4)
    + box(21.5, 29, 5, 5.6, 1, LEAF, 1.4),
  ringmail: () => shape('M15 7L33 7L42 15L37 22L34 19L34 42L14 42L14 19L11 22L6 15Z', STEEL, 3)
    + mark('M19 7Q24 13 29 7', 2.4)
    + mark('M16 20q2.2 3.4 4.5 0q2.2 3.4 4.5 0q2.2 3.4 4.5 0q2.2 3.4 4.5 0M16 26.5q2.2 3.4 4.5 0q2.2 3.4 4.5 0q2.2 3.4 4.5 0q2.2 3.4 4.5 0'
      + 'M16 33q2.2 3.4 4.5 0q2.2 3.4 4.5 0q2.2 3.4 4.5 0q2.2 3.4 4.5 0', 1.6)
    + mark('M14 39.5L34 39.5', 1.8),
  dentedplate: () => shape('M13 7Q24 12 35 7L41 16Q36 20 36 27Q36 39 24 44Q12 39 12 27Q12 20 7 16Z', '#b9c7d0', 3)
    + mark('M24 12L24 42', 1.8) + mark('M13.5 33Q24 38 34.5 33', 1.8)
    + mark('M31 15l-3 4.5l4.5 1.5l-3 4.5', 2) + mark('M15 25q4.5 4 8 0.5', 2.2) + mark('M16.5 21.5l2.5 1.5', 1.8) + mark('M15 15l4 2.5', 2, WHITE),

  // ---- boots
  courierboots: () => shape('M15 19L4 12L8 20L2 21L9 25L15 27Z', BONE, 2.4)
    + shape('M15 7L28 7L28 25Q39 27 43 34L43 39L13 39L13 30Q16 20 15 7Z', LEATHER, 3)
    + box(11, 37.5, 34, 5.5, 2.5, DARK, 2.4) + mark('M15.5 13L27.5 13', 2) + mark('M31 30q4 1 6 4', 2, WOOD_LIGHT),
  greasedclogs: () => `<ellipse cx="25" cy="43" rx="17" ry="2.6" fill="#e6d27a" stroke="${INK}" stroke-width="1.8"/>`
    + shape('M5 30Q5 19 17 19Q24 19 29 23Q41 25 44 32Q45 39 40 40L10 40Q5 38 5 30Z', WOOD_LIGHT, 3)
    + `<ellipse cx="15" cy="25" rx="6.5" ry="3.4" fill="${DARK}" stroke="${INK}" stroke-width="2.4"/>`
    + mark('M30 28q6 1 9 5', 2.4, WHITE) + mark('M10 35L38 35', 1.6),
  millstoneboots: () => shape('M13 6L30 6L30 23Q41 24 44 31L44 37L11 37L11 28Q14 18 13 6Z', '#b3a9a0', 3)
    + box(8, 35, 38, 9, 3, '#8a8490', 2.8) + mark('M13.5 13L29.5 13', 2) + mark('M18 19l3 4l-2 4M34 28l3 3', 1.8)
    + dab(24, 30, 1.3, INK) + dab(38, 39.5, 1.3, INK) + dab(16, 39.5, 1.3, INK),

  // ---- cloaks
  grasshoppercape: () => shape('M14 7Q24 12 34 7Q40 23 43 42L37 38L31 43L24 38L17 43L11 38L5 42Q8 23 14 7Z', '#72cf7c', 3)
    + mark('M18 13Q16 26 14 35M30 13Q32 26 34 35', 1.8) + disc(24, 10.5, 3.2, GOLD, 2.2),
  bedsheetcloak: () => shape('M14 8Q24 13 34 8Q40 24 42 43Q33 39 24 43Q15 39 6 43Q8 24 14 8Z', '#fffaf0', 3)
    + mark('M19 12Q17 27 15.5 39M24 12L24 41M29 12Q31 27 32.5 39', 2, '#9ad6ff')
    + box(8.5, 2.5, 6, 12, 2.2, WOOD, 2.2) + mark('M11.5 7L11.5 14', 1.6),
  swallowtailcloak: () => shape('M14 7Q24 12 34 7Q39 22 45 45Q34 40 28 29L24 39L20 29Q14 40 3 45Q9 22 14 7Z', '#44629c', 3)
    + shape('M15 7Q24 12 33 7L31.5 14Q24 18 16.5 14Z', RED, 2.4) + mark('M17 20Q14 30 11 37M31 20Q34 30 37 37', 1.8),

  // ---- trinkets
  sixthbutton: () => disc(23, 26, 15, GOLD, 3) + `<circle cx="23" cy="26" r="10.4" fill="none" stroke="${INK}" stroke-width="1.8"/>`
    + mark('M19.5 22.5L26.5 29.5M26.5 22.5L19.5 29.5', 1.8, RED)
    + dab(19.5, 22.5, 2, INK) + dab(26.5, 22.5, 2, INK) + dab(19.5, 29.5, 2, INK) + dab(26.5, 29.5, 2, INK)
    + shape('M40 2L41.8 7L46.5 8.5L42 10.5L40.5 15.5L38.5 10.5L34 9L38.5 7Z', RED, 1.8),
  marrowcharm: () => mark('M12 3Q23 14 22 21', 2.2) + mark('M36 3Q25 14 26 21', 2.2) + disc(24, 12.5, 3.2, RED, 2)
    + disc(12.5, 33.5, 4.4, BONE, 2.6) + disc(17, 39, 4.4, BONE, 2.6) + disc(31, 20.5, 4.4, BONE, 2.6) + disc(35.5, 26, 4.4, BONE, 2.6)
    + rod('M16 35L32 24', BONE, 5) + dab(12.5, 33.5, 3, BONE) + dab(17, 39, 3, BONE) + dab(31, 20.5, 3, BONE) + dab(35.5, 26, 3, BONE),
  bramblebrooch: () => rod('M7 41L41 9', STEEL, 1.6)
    + [20, 80, 140, 200, 260, 320].map((deg) => group(`rotate(${deg} 24 25)`, shape('M34.5 21.5L43 25L34.5 28.5Z', '#3f8f6b', 2))).join('')
    + `<circle cx="24" cy="25" r="11" fill="none" stroke="${INK}" stroke-width="9.5"/><circle cx="24" cy="25" r="11" fill="none" stroke="${GREEN}" stroke-width="5"/>`
    + disc(15.5, 32, 4, RED, 2.2) + disc(22.5, 36.5, 4, RED, 2.2) + dab(14.4, 30.8, 1.1, WHITE) + dab(21.4, 35.3, 1.1, WHITE),
  magpiering: () => `<ellipse cx="24" cy="31" rx="12" ry="11" fill="none" stroke="${INK}" stroke-width="9.5"/>`
    + `<ellipse cx="24" cy="31" rx="12" ry="11" fill="none" stroke="${GOLD}" stroke-width="5"/>`
    + shape('M24 4L33 13L24 23L15 13Z', '#5aa9e6', 2.6) + mark('M15.5 13L32.5 13M20 8.5L24 13L28 8.5', 1.5)
    + twinkle(39, 8, 5),
  drummersthimble: () => shape('M14 40L16 16Q16 5 24 5Q32 5 32 16L34 40Z', STEEL, 3) + box(10.5, 37, 27, 7, 3.4, '#b9c7d0', 2.8)
    + [13, 19, 25, 31].map((y, i) => (i % 2 ? [21.5, 26.5] : [19.5, 24, 28.5]).map((x) => dab(x, y, 1.3, INK)).join('')).join('')
    + mark('M38 9l5 -4M39.5 15.5l6 -1', 2.2),
  larderkey: () => rod('M19 19L39 39', GOLD, 4.2) + rod('M33.5 33.5L28.5 38.5', GOLD, 3.6) + rod('M39 39L34.5 43.5', GOLD, 3.6)
    + `<circle cx="13.5" cy="13.5" r="7" fill="none" stroke="${INK}" stroke-width="9.5"/><circle cx="13.5" cy="13.5" r="7" fill="none" stroke="${GOLD}" stroke-width="5"/>`,
};

/** A plainer relative for a base this file has no picture of: by weapon family or heavy kind, then by slot. */
const FAMILY_ART = {
  shortbow: 'shortbow', longbow: 'longbow', crossbow: 'clatterbow', handaxe: 'handaxe', greataxe: 'greataxe',
  lob: 'firepot', bolt: 'ballistabolt', cone: 'thunderhorn', placed: 'powderkeg',
};
const SLOT_ART = {
  primary: 'shortbow', heavy: 'powderkeg', helm: 'kettlehelm', armor: 'ringmail', boots: 'courierboots', cloak: 'grasshoppercape',
  trinket: 'magpiering', trinket1: 'magpiering', trinket2: 'magpiering',
};

/** The picture of an item base id, or of the kind of item a slot holds. */
function artFor(baseId, slot) {
  if (ITEM_ART[baseId]) return ITEM_ART[baseId];
  const base = BASE_BY_ID[baseId];
  const family = base ? FAMILY_ART[base.family] : undefined;
  return ITEM_ART[family || SLOT_ART[base ? base.slot : slot] || 'magpiering'];
}

/**
 * The picture of an item.
 * @param {{base:string, slot?:string}} item
 * @param {{class?:string, label?:string}} [options]
 */
export function itemIcon(item, options = {}) {
  return svg(artFor(item && item.base, item && item.slot)(), { class: options.class || 'bb-icon', label: options.label });
}

/** The picture standing for a kind of item ('helm', 'trinket1'): filters and empty slots. */
export function kindIcon(slot, options = {}) {
  return svg(ITEM_ART[SLOT_ART[slot] || 'magpiering'](), { class: options.class || 'bb-icon', label: options.label });
}

/** Every base id this file has its own picture of (for the harness's picture sheet). */
export const DRAWN_BASES = Object.freeze(Object.keys(ITEM_ART));

// ---- small pictures for the screens themselves -------------------------------------------------------------------

const star = (fill) => shape('M24 4L30.2 16.6L44 18.6L34 28.3L36.4 42L24 35.5L11.6 42L14 28.3L4 18.6L17.8 16.6Z', fill, 3);

const UI_ART = {
  coin: { box: '0 0 24 24', art: () => disc(12, 12, 9.5, GOLD, 2.6) + mark('M12 7.5L12 16.5', 2.2, '#c98f1c') },
  star: { box: '0 0 48 48', art: () => star(GOLD) },
  starEmpty: { box: '0 0 48 48', art: () => star('#efe3c2') },
  gem: { box: '0 0 24 24', art: () => shape('M12 2L22 12L12 22L2 12Z', 'currentColor', 2.6) + `<path d="M12 5.5L18.5 12L12 12Z" fill="${WHITE}" opacity="0.55"/>` },
  bell: {
    box: '0 0 34 38',
    art: () => shape('M5 28Q5 8 17 6Q29 8 29 28Z', GOLD, 3) + mark('M3 28L31 28', 3) + dab(17, 33, 3.5, INK),
  },
  heart: { box: '0 0 26 24', art: () => shape('M13 21L4 12Q0 6 6 3Q10 1.5 13 6Q16 1.5 20 3Q26 6 22 12Z', RED, 2.5) },
  up: { box: '0 0 24 24', art: () => shape('M12 4L21 18L3 18Z', 'currentColor', 2.4) },
  down: { box: '0 0 24 24', art: () => shape('M12 20L21 6L3 6Z', 'currentColor', 2.4) },
  same: { box: '0 0 24 24', art: () => box(4, 9, 16, 6, 3, 'currentColor', 2.4) },
  check: { box: '0 0 24 24', art: () => mark('M5 12.5L10 17.5L19.5 7', 7) + mark('M5 12.5L10 17.5L19.5 7', 3, '#7ed68a') },
  lock: { box: '0 0 24 24', art: () => mark('M7.5 11L7.5 8Q7.5 3.5 12 3.5Q16.5 3.5 16.5 8L16.5 11', 2.6) + box(4.5, 10.5, 15, 11, 3, GOLD, 2.6) + dab(12, 16, 1.9, INK) },
  plus: { box: '0 0 24 24', art: () => mark('M12 5L12 19M5 12L19 12', 4) },
  clock: { box: '0 0 24 24', art: () => disc(12, 12, 9.5, BONE, 2.6) + mark('M12 6.5L12 12L16 14.5', 2.4) },
  skull: {
    box: '0 0 24 24',
    art: () => shape('M4 11Q4 3 12 3Q20 3 20 11Q20 15 17.5 16.5L17.5 20.5L6.5 20.5L6.5 16.5Q4 15 4 11Z', BONE, 2.6)
      + `<ellipse cx="8.8" cy="10.8" rx="2.1" ry="2.7" fill="${INK}"/><ellipse cx="15.2" cy="10.8" rx="2.1" ry="2.7" fill="${INK}"/>`
      + mark('M10 20L10 17.5M14 20L14 17.5', 1.6),
  },
  flame: { box: '0 0 24 24', art: () => shape('M12 2Q5 9 6 15Q6.5 21.5 12 21.5Q17.5 21.5 18 15Q18.5 11 15.5 8Q15 11 13 12Q14 7 12 2Z', '#ff8a2a', 2.6) + dab(12, 17, 2.4, GOLD) },
  spark: { box: '0 0 24 24', art: () => twinkle(12, 12, 10, '#9ad6ff', 2.4) },
  down2: { box: '0 0 24 24', art: () => shape('M12 21L3.5 11.5Q0.5 6 6 3.5Q9.5 2.5 12 6.5Q14.5 2.5 18 3.5Q23.5 6 20.5 11.5Z', '#efe3c2', 2.5) + mark('M11 6.5L13.5 10L10.5 12.5L13 16', 2) },
  score: { box: '0 0 24 24', art: () => shape('M7 3L17 3L17 9Q17 14 12 14.5Q7 14 7 9Z', GOLD, 2.5) + mark('M7 5.5Q3 5.5 3.5 8.5Q4 11 7.5 11M17 5.5Q21 5.5 20.5 8.5Q20 11 16.5 11', 2.2) + mark('M12 14.5L12 18', 2.6) + box(7.5, 17.5, 9, 3.5, 1.5, GOLD, 2.4) },
  chest: {
    box: '0 0 48 48',
    art: () => box(6, 20, 36, 22, 4, WOOD, 3) + shape('M6 22Q6 8 24 8Q42 8 42 22Z', '#d9a066', 3)
      + mark('M6 22L42 22', 3) + mark('M15 9.5L15 42M33 9.5L33 42', 2.2) + box(20, 17, 8, 11, 2.5, GOLD, 2.6) + dab(24, 22.5, 1.8, INK),
  },
};

/**
 * One of the small pictures the screens use: coin, star, starEmpty, gem, bell, heart, up, down, same, check,
 * lock, plus, clock, skull, flame, spark, down2, score, chest.
 */
export function icon(name, options = {}) {
  const entry = UI_ART[name] || UI_ART.gem;
  return svg(entry.art(), { viewBox: entry.box, class: options.class || 'bb-glyph', label: options.label });
}

/** Class emblems: what stands in for a portrait when the renderer's is not there. */
const EMBLEM = {
  fletcher: { tint: RED, art: () => group('translate(4 4) scale(0.84)', ITEM_ART.shortbow()) },
  reaver: { tint: '#4f6f9f', art: () => group('translate(4 4) scale(0.84)', ITEM_ART.hatchets()) },
  hexer: { tint: '#a05aa8', art: () => rod('M15 37L31 15', WOOD, 3.2) + twinkle(33, 12, 9, GOLD, 2.2) + twinkle(15, 16, 4, WHITE, 1.6) },
  warden: {
    tint: '#dba63e',
    art: () => shape('M11 9L37 9L37 24Q37 36 24 42Q11 36 11 24Z', '#2f8f9d', 3) + mark('M24 11L24 39M13 21L35 21', 2.6, GOLD) + disc(24, 21, 4, GOLD, 2.2),
  },
};

/** A round badge with the class's weapon on it. */
export function classEmblem(classId, options = {}) {
  const entry = EMBLEM[classId] || EMBLEM.fletcher;
  return svg(`<circle cx="24" cy="24" r="21.5" fill="${entry.tint}" stroke="${INK}" stroke-width="3"/>`
    + `<circle cx="24" cy="24" r="17" fill="${BONE}" opacity="0.9"/>${entry.art()}`, { class: options.class || 'bb-emblem', label: options.label });
}
