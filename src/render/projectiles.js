// Things in flight: the heroes' projectiles and the horde's shots. Each is one small sprite, turned to face its
// velocity (arrows, bolts, javelins, magic) or spun (axes, hammers, firepots), with a rim in its element's colour.
// Hostile shots wear a red rim so they stand out among friendly arrows; a deflected shot turns gold and twinkles.
//
// A projectile's `kind` is the base id of the weapon that threw it. The weapon's family (src/data/items.js)
// decides the look; the names are never matched here.

import { GOLD, RED, WHITE, elementColor } from './palette.js';
import { familyOf } from './names.js';
import { TAU, fillInk, twinkle } from './shapes.js';
import { bake, rim } from './sprites.js';
import { clamp, idNum, list, num } from './util.js';
import * as W from './weapon-art.js';

// look: how a thing in flight is drawn. turn: faces its velocity; spin: radians per second; flip: faces left or right
// only; grow: scales with `size` (the size it is drawn for).
const LOOKS = {
  arrow: { box: [-40, -9, 6, 9], turn: true, draw: (c, col) => W.arrow(c, col ? col[0] : RED) },
  bolt: { box: [-29, -10, 8, 10], turn: true, draw: (c, col) => W.bolt(c, col ? col[0] : RED) },
  javelin: { box: [-51, -9, 10, 9], turn: true, draw: (c, col) => W.javelin(c, col ? col[0] : RED) },
  spear: { box: [-58, -12, 14, 12], turn: true, draw: (c, col) => W.spear(c, col ? col[0] : undefined) },
  bone: { box: [-37, -10, 8, 10], turn: true, draw: (c) => W.boneArrow(c) },
  axe: { box: [-12, -22, 22, 18], spin: 15, grow: 10, draw: (c, col) => W.axe(c, false, col ? col[0] : undefined) },
  greataxe: { box: [-28, -28, 28, 22], spin: 11, grow: 18, draw: (c) => W.axe(c, true) },
  hammer: { box: [-16, -24, 16, 18], spin: 9, grow: 10, draw: (c, col) => W.hammer(c, col ? col[0] : undefined) },
  pot: { box: [-13, -26, 13, 14], spin: 5, grow: 9, draw: (c, col) => W.firepot(c, col ? col[0] : undefined) },
  keg: { box: [-14, -26, 18, 15], draw: (c) => W.keg(c) },
  orb: { box: [-29, -12, 12, 12], turn: true, grow: 8, draw: (c, col) => (col ? W.orb(c, col[0], col[1]) : W.orb(c)) },
  wave: { box: [-30, -26, 26, 26], flip: true, grow: 22, draw: (c) => W.crest(c) },
};

// What each weapon family throws. The first two rows are the families in src/data/items.js (a heavy's family is
// its kind); the third is what the simulation sends that is not a weapon; the last is for classes whose weapons
// are not in the data yet. An id the data does not know is read as a family, then as a look, then drawn plainly.
const FAMILY_LOOK = new Map(Object.entries({
  shortbow: 'arrow', longbow: 'arrow', crossbow: 'bolt', handaxe: 'axe', greataxe: 'greataxe',
  lob: 'pot', bolt: 'spear', placed: 'keg',
  volley: 'arrow', wave: 'wave', bonearrow: 'bone',
  hammer: 'hammer', javelin: 'javelin', wand: 'orb', staff: 'orb',
}));
const lookByKind = new Map();
function lookOf(kind, hostile) {
  const key = typeof kind === 'string' ? kind : '';
  const memo = hostile ? `!${key}` : key;
  let look = lookByKind.get(memo);
  if (look) return look;
  const family = familyOf(key);
  look = LOOKS[FAMILY_LOOK.get(family)] || (Object.prototype.hasOwnProperty.call(LOOKS, family) ? LOOKS[family] : null)
    || (hostile ? LOOKS.bone : LOOKS.arrow);
  if (lookByKind.size > 256) lookByKind.clear(); // only ever a handful; a guard against a flood of made-up kinds
  lookByKind.set(memo, look);
  return look;
}
for (const name in LOOKS) LOOKS[name].name = name;

// Each look is baked once per heading it is seen at, so drawing a projectile is a plain blit. Rotating a bitmap
// every frame costs little on a GPU but a great deal in software rendering, and 200 projectiles add up.
const TURN_STEPS = 64; // headings for things that fly point first
const SPIN_STEPS = 24; // headings for things that tumble

function sprite(g, look, element, rimColor, step, steps) {
  const col = elementColor(element);
  const key = `pj|${look.name}|${col ? element : ''}|${rimColor || ''}|${step}`;
  let s = g.cache.get(key);
  if (s) return s;
  const flipped = look.flip && step === 1;
  const a = look.flip ? 0 : (step / steps) * TAU;
  const c = flipped ? -1 : Math.cos(a);
  const sn = flipped ? 0 : Math.sin(a);
  const b = look.box;
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const [x, y] of [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]]) { // the look's box, turned (or mirrored)
    const rx = x * c - (flipped ? 0 : y * sn);
    const ry = flipped ? y : x * sn + y * c;
    x0 = Math.min(x0, rx); y0 = Math.min(y0, ry); x1 = Math.max(x1, rx); y1 = Math.max(y1, ry);
  }
  s = bake(g.S, x0, y0, x1, y1, (ctx) => {
    ctx.lineJoin = 'round';
    if (flipped) ctx.scale(-1, 1); else ctx.rotate(a);
    look.draw(ctx, col);
  });
  const edge = rimColor || (col && col[0]);
  if (edge) s = rim(s, edge, 2 * g.S);
  g.cache.set(key, s);
  return s;
}

const spark = (g) => g.sprite('pj|spark', -8, -8, 8, 8, (c) => { twinkle(c, 0, 0, 7); fillInk(c, WHITE, 1.5); });

function place(g, look, p, id, k, element, rimColor) {
  const vx = num(p.vx);
  const vy = num(p.vy);
  let step = 0;
  let steps = 1;
  if (look.turn) {
    steps = TURN_STEPS;
    step = vx || vy ? ((Math.round((Math.atan2(vy, vx) / TAU) * steps) % steps) + steps) % steps : 0;
  } else if (look.spin) {
    steps = SPIN_STEPS;
    step = ((Math.round((((vx < 0 ? -1 : 1) * (g.t * look.spin + id * 1.7)) / TAU) * steps) % steps) + steps) % steps;
  } else if (look.flip) {
    steps = 2;
    step = vx < 0 ? 1 : 0;
  }
  const s = sprite(g, look, element, rimColor, step, steps);
  if (k === 1) g.blit(s, num(p.x), num(p.y));
  else g.blitK(s, num(p.x), num(p.y), k);
}

/** Friendly projectiles: { id, owner, kind, x, y, vx, vy, size, element }. */
export function drawProjectiles(g, projectiles, left, right) {
  for (const p of list(projectiles)) {
    if (!p || !(p.x > left && p.x < right)) continue;
    const look = lookOf(p.kind, false);
    const k = look.grow && p.size > 0 ? clamp(p.size / look.grow, 0.8, 2.2) : 1;
    place(g, look, p, idNum(p.id), Math.abs(k - 1) < 0.06 ? 1 : k, p.element, null);
  }
}

/** Hostile shots: { id, kind, x, y, vx, vy, deflected }. */
export function drawShots(g, shots, left, right) {
  for (const p of list(shots)) {
    if (!p || !(p.x > left && p.x < right)) continue;
    const look = lookOf(p.kind, true);
    const id = idNum(p.id);
    place(g, look, p, id, 1, null, p.deflected ? GOLD : RED);
    if (p.deflected) {
      const f = Math.floor(g.t * 14) + id;
      g.blitK(spark(g), num(p.x) + ((f * 7) % 13) - 6, num(p.y) + ((f * 5) % 11) - 5, 0.6 + (f % 3) * 0.25);
    }
  }
}

/** One projectile sprite by kind, pointing right: the Reaver's whirl borrows the axe. */
export const projectileSprite = (g, kind, element) => sprite(g, lookOf(kind, false), element, null, 0, 1);
