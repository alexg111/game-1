// Small shared sprites: flames, sparks, bubbles, snowflakes, twinkles, the red "!" and friends. Enemies wear
// them as status effects, areas are built from them, and the effects layer throws them about as particles.

import { BONE, DARK, GOLD, MOUND, RED, WHITE, ELEMENT_COLOR } from './palette.js';
import { P, burst, circ, ell, fillInk, fillInkP, hitStar, ink2, poly, rr, seg, twinkle as twinklePath } from './shapes.js';

/** A flame about 24 px tall, standing on its anchor; v picks one of three flicker frames. */
export function flame(g, v) {
  return g.sprite(`bit|flame${v}`, -13, -30, 13, 5, (c) => {
    c.scale(v === 1 ? -1 : 1, v === 2 ? 1.18 : 1);
    fillInkP(c, P('M-6 1Q-10 -7 -4 -13Q-3 -8 0 -11Q-1 -18 5 -23Q4 -15 8 -9Q11 -3 6 1Z'), ELEMENT_COLOR.fire[0], 2.5);
    c.fillStyle = GOLD;
    c.fill(P('M-2 0Q-5 -5 -1 -8Q1 -5 3 -9Q6 -4 3 0Z'));
  });
}

/** A hostile flame: red with a dark heart, the same three flicker frames. Friendly fire is orange with a gold one. */
export function badFlame(g, v) {
  return g.sprite(`bit|badflame${v}`, -13, -30, 13, 5, (c) => {
    c.scale(v === 1 ? -1 : 1, v === 2 ? 1.18 : 1);
    fillInkP(c, P('M-6 1Q-10 -7 -4 -13Q-3 -8 0 -11Q-1 -18 5 -23Q4 -15 8 -9Q11 -3 6 1Z'), RED, 2.5);
    c.fillStyle = DARK;
    c.fill(P('M-2 0Q-5 -5 -1 -8Q1 -5 3 -9Q6 -4 3 0Z'));
  });
}

const ZAPS = [[-7, -8, 0, -3, -4, 2, 6, 8], [6, -9, -1, -2, 4, 1, -6, 8], [-8, 0, -2, -4, 2, 3, 8, -2]];
/** A short zigzag of lightning; v picks one of three shapes. */
export function zap(g, v) {
  return g.sprite(`bit|zap${v}`, -12, -13, 12, 13, (c) => {
    const z = ZAPS[v];
    c.beginPath(); c.moveTo(z[0], z[1]); c.lineTo(z[2], z[3]); c.lineTo(z[4], z[5]); c.lineTo(z[6], z[7]);
    ink2(c, '#ffe45c', 2.5, 6.5);
  });
}

export const bubble = (g) => g.sprite('bit|bubble', -7, -7, 7, 7, (c) => {
  circ(c, 0, 0, 4.5); fillInk(c, ELEMENT_COLOR.blight[1], 2);
  c.fillStyle = WHITE; circ(c, -1.4, -1.4, 1.2); c.fill();
});

export const snow = (g) => g.sprite('bit|snow', -8, -8, 8, 8, (c) => {
  c.beginPath(); seg(c, -5, 0, 5, 0); seg(c, -2.5, -4.3, 2.5, 4.3); seg(c, -2.5, 4.3, 2.5, -4.3);
  ink2(c, WHITE, 2, 5);
});

/** A shard of ice standing on its anchor. */
export const shard = (g) => g.sprite('bit|shard', -8, -22, 8, 4, (c) => {
  poly(c, [-6, 2, -1, -18, 6, 2]); fillInk(c, ELEMENT_COLOR.frost[1], 2.5);
  c.strokeStyle = ELEMENT_COLOR.frost[0]; c.lineWidth = 2; c.beginPath(); seg(c, -1, -12, 1, -2); c.stroke();
});

/** The mockup's four-point twinkle, white with a thin outline. */
export const twinkle = (g) => g.sprite('bit|twinkle', -11, -11, 11, 11, (c) => { twinklePath(c, 0, 0, 9); fillInk(c, WHITE, 1.5); });

/** A red burst with an exclamation mark: something is about to hurt. */
export const bang = (g) => g.sprite('bit|bang', -16, -16, 16, 16, (c) => {
  burst(c, 0, 0, 14, 8.5, 8, 0.2); fillInk(c, RED, 2.5);
  c.fillStyle = BONE; rr(c, -2.2, -7.5, 4.4, 8.5, 2); c.fill(); circ(c, 0, 5, 2.3); c.fill();
});

/** A small gold star, for stunned heads. */
export const smallStar = (g) => g.sprite('bit|sstar', -9, -9, 9, 9, (c) => { hitStar(c, 0, 0, 0.44); fillInk(c, GOLD, 2); });

/** A low heap of earth. */
export const dirt = (g) => g.sprite('bit|dirt', -20, -10, 20, 6, (c) => {
  ell(c, 0, 0, 15, 5.5); fillInk(c, MOUND, 2.5);
  ell(c, -13, 1, 5, 3); fillInk(c, MOUND, 2);
  ell(c, 14, 2, 4, 2.5); fillInk(c, MOUND, 2);
});
