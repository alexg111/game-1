// Weapons as shapes: the same drawings serve a hero's hand (heroes.js) and the thing in flight (projectiles.js).
// Pointed things point along +x with the tip near (0, 0); thrown, spinning things are centred on their grip.

import { BONE, RED, GOLD, WHITE, WOOD, WOOD_LIGHT, BLADE, STEEL, DARK, MOUND } from './palette.js';
import { P, circ, fillInk, fillInkP, ink2, inkLine, poly, rr, seg } from './shapes.js';

/** The mockup's arrow: 38 px long, steel head at x = 2, fletching (in `fletch`) at the tail. */
export function arrow(ctx, fletch = RED) {
  ctx.beginPath(); seg(ctx, -34, 0, -2, 0); inkLine(ctx, 6);
  ctx.beginPath(); seg(ctx, -33, 0, -4, 0); inkLine(ctx, 2.5, WOOD_LIGHT);
  poly(ctx, [2, 0, -9, -6, -9, 6]); fillInk(ctx, BLADE, 2);
  poly(ctx, [-36, 0, -30, -6, -23, 0, -30, 6]); fillInk(ctx, fletch, 2);
}

/** A crossbow bolt: shorter and stouter than an arrow. */
export function bolt(ctx, fletch = RED) {
  ctx.beginPath(); seg(ctx, -22, 0, -3, 0); ink2(ctx, MOUND, 3.5, 7.5);
  poly(ctx, [4, 0, -8, -6.5, -5, 0, -8, 6.5]); fillInk(ctx, STEEL, 2);
  poly(ctx, [-25, 0, -20, -5.5, -13, 0, -20, 5.5]); fillInk(ctx, fletch, 2);
}

/** A javelin: long shaft, leaf-shaped head, a twist of cloth behind it. */
export function javelin(ctx, cloth = RED) {
  ctx.beginPath(); seg(ctx, -46, 0, -6, 0); ink2(ctx, WOOD_LIGHT, 2.5, 6.5);
  poly(ctx, [6, 0, -7, -5.5, -11, 0, -7, 5.5]); fillInk(ctx, BLADE, 2);
  poly(ctx, [-12, 0, -17, 5, -24, 3, -19, 0]); fillInk(ctx, cloth, 2);
}

/** A grave archer's arrow: a sliver of bone with a dark point. Slow, pale and easy to see coming. */
export function boneArrow(ctx) {
  ctx.beginPath(); seg(ctx, -30, 0, -5, 0); ink2(ctx, BONE, 2.5, 6.5);
  circ(ctx, -32, -2.6, 2.7); fillInk(ctx, BONE, 1.8);
  circ(ctx, -32, 2.6, 2.7); fillInk(ctx, BONE, 1.8);
  poly(ctx, [4, 0, -8, -6.5, -5, 0, -8, 6.5]); fillInk(ctx, DARK, 2);
}

/** A hand axe, centred on the middle of its haft, blade toward +x. `big` gives the two-bladed great axe. */
export function axe(ctx, big = false, trim = STEEL) {
  if (big) ctx.scale(1.3, 1.3);
  ctx.beginPath(); seg(ctx, 0, 13, 0, -13); ink2(ctx, WOOD, 4, 8);
  ctx.beginPath(); ctx.moveTo(2, -15); ctx.lineTo(12, -18); ctx.quadraticCurveTo(19, -8, 12, 2); ctx.lineTo(2, -2); ctx.closePath();
  fillInk(ctx, BLADE, 2.5);
  if (big) {
    ctx.beginPath(); ctx.moveTo(-2, -15); ctx.lineTo(-12, -18); ctx.quadraticCurveTo(-19, -8, -12, 2); ctx.lineTo(-2, -2); ctx.closePath();
    fillInk(ctx, BLADE, 2.5);
  } else { poly(ctx, [-2, -13, -8, -9, -2, -5]); fillInk(ctx, trim, 2); }
}

/** A throwing hammer, centred on its haft. */
export function hammer(ctx, trim = STEEL) {
  ctx.beginPath(); seg(ctx, 0, 14, 0, -8); ink2(ctx, WOOD, 4, 8);
  rr(ctx, -12, -20, 24, 14, 3.5); fillInk(ctx, trim, 2.5);
  ctx.beginPath(); seg(ctx, -6, -18, -6, -8); seg(ctx, 6, -18, 6, -8); inkLine(ctx, 1.8);
}

/** A firepot: a clay pot with a burning rag, centred. */
export function firepot(ctx, glow = '#ff8a2a') {
  circ(ctx, 0, 2, 9); fillInk(ctx, '#c9683a', 2.5);
  rr(ctx, -5, -11, 10, 5.5, 2); fillInk(ctx, '#a8502a', 2);
  ctx.beginPath(); ctx.moveTo(-5, 1); ctx.quadraticCurveTo(0, 4, 5, 1); inkLine(ctx, 1.8);
  ctx.beginPath(); ctx.moveTo(0, -11); ctx.quadraticCurveTo(-5, -17, 1, -22); ctx.quadraticCurveTo(7, -17, 2, -11); ctx.closePath();
  fillInk(ctx, glow, 2);
  ctx.fillStyle = GOLD; circ(ctx, 1, -14.5, 2); ctx.fill();
}

/** A powder keg: a small barrel with a lit fuse, centred. */
export function keg(ctx) {
  rr(ctx, -10, -11, 20, 23, 6); fillInk(ctx, '#b0703c', 2.5);
  ctx.beginPath(); seg(ctx, -10, -4, 10, -4); seg(ctx, -10, 5, 10, 5); inkLine(ctx, 2.2);
  ctx.beginPath(); ctx.moveTo(2, -11); ctx.quadraticCurveTo(3, -17, 8, -17); inkLine(ctx, 2.2);
  poly(ctx, [9, -22, 11, -18, 15, -17, 11, -15, 9, -11, 7, -15, 3, -17, 7, -18]); fillInk(ctx, GOLD, 1.6);
}

/** A bolt of magic: a bright ball with a short tail, travelling toward +x. */
export function orb(ctx, main = '#c77ddb', light = '#f3d9ff') {
  ctx.beginPath(); ctx.moveTo(-3, -7); ctx.quadraticCurveTo(-16, -4, -25, 0); ctx.quadraticCurveTo(-16, 4, -3, 7); ctx.closePath();
  fillInk(ctx, main, 2.5);
  circ(ctx, 0, 0, 8); fillInk(ctx, main, 2.5);
  ctx.fillStyle = light; circ(ctx, 1.5, -1.5, 4); ctx.fill();
  ctx.fillStyle = WHITE; circ(ctx, 2.5, -2.5, 1.6); ctx.fill();
}

/** A heavy ballista bolt or harpoon. */
export function spear(ctx, trim = STEEL) {
  ctx.beginPath(); seg(ctx, -52, 0, -6, 0); ink2(ctx, MOUND, 4.5, 8.5);
  poly(ctx, [10, 0, -8, -8, -3, 0, -8, 8]); fillInk(ctx, trim, 2.5);
}

/**
 * A shockwave rolling along the ground toward +x: a pale crest about 44 px tall, centred on (0, 0), with the dust
 * it kicks up behind it.
 */
export function crest(ctx) {
  circ(ctx, -21, 15, 6); fillInk(ctx, '#b3906a', 2);
  circ(ctx, -11, 18, 4.5); fillInk(ctx, '#b3906a', 2);
  fillInkP(ctx, P('M-18 22Q-3 14 1 -4Q4 -19 17 -22Q10 -9 12 5Q14 15 22 22Z'), WHITE, 3);
  ctx.beginPath(); ctx.moveTo(-6, 18); ctx.quadraticCurveTo(4, 10, 6, -6); inkLine(ctx, 2, '#cdbb9c');
}
