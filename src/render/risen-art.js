// The two of the Risen that nobody else has anything like, posed: the same job enemy-art.js does for the rest of them, in the same way (see
// there for what an entry holds). Drawn facing LEFT with the middle of the feet, or the hem, at (0, 0).

import { ghost, hankie, lorgnette } from './art/ghost.js';
import { hound } from './art/hound.js';

const TAU = Math.PI * 2;

// ---- the good boy, who only wants to play ------------------------------------------------------------------------------

export const HOUND = { RUN: 0, RUN_N: 8, IDLE: 8, CROUCH: 10, SPRING: 11, SPRING_N: 2, STUN: 13, RISE: 14 };
/** Flat out: both hind feet nearly together, both fore feet nearly together, and the back doing the work. */
function houndRun(f) {
  const ph = (f / HOUND.RUN_N) * TAU;
  const foot = (at, p, reach, high) => { const s = Math.sin(p); return [at + reach * Math.cos(p), -high * Math.max(0, -s), s < 0 ? 40 * Math.cos(p) + 10 : 0]; };
  const c = Math.cos(ph);
  return { hip: [12 - 3 * c, -25.5 - 1.6 * Math.sin(ph)], sho: [-9 - 1.4 * c, -26 + 1.8 * Math.sin(ph)], arch: 1.4 - 3.4 * c, neck: 34 + 5 * Math.sin(ph), head: 4 - 4 * Math.sin(ph), jaw: 0.5, ear: 40 + 16 * Math.sin(ph), tail: 38 + 14 * Math.sin(ph), curl: 6,
    hn: foot(11, ph, 15, 8), hf: foot(14, ph + 0.7, 15, 8), fn: foot(-11, ph + Math.PI, 16, 9), ff: foot(-8, ph + Math.PI + 0.7, 16, 9) };
}
const HOUND_POSE = {
  [HOUND.IDLE]: { hip: [12, -25.6], sho: [-9, -26.6], neck: 54, head: -4, jaw: 0.35, tail: 66, curl: 16, hn: [14, 0], hf: [18, 0], fn: [-10, 0], ff: [-6, 0] },
  [HOUND.IDLE + 1]: { hip: [12, -25.6], sho: [-9, -26.6], neck: 60, head: -16, jaw: 0.5, tail: 84, curl: -20, ear: -20, hn: [14, 0], hf: [18, 0], fn: [-10, 0], ff: [-6, 0] }, // was that a stick?
  [HOUND.CROUCH]: { hip: [14, -26], sho: [-6, -14.6], neck: 16, head: 8, jaw: 0.1, tail: 96, curl: 12, ear: 10, arch: 0.4, hn: [18, 0], hf: [22, 0], fn: [-18, 0], ff: [-14, 0] },
  [HOUND.SPRING]: { hip: [10, -20], sho: [-12, -27], neck: 28, head: 2, jaw: 1, tail: 4, curl: 8, ear: 60, arch: -0.6, hn: [30, -8, 74], hf: [27, -11, 70], fn: [-30, -22, 52], ff: [-27, -25, 52] },
  [HOUND.SPRING + 1]: { hip: [11, -27], sho: [-11, -24], neck: 14, head: -4, jaw: 0.8, tail: 30, curl: 10, ear: 50, arch: 2.6, hn: [16, -10, 40], hf: [20, -11, 40], fn: [-22, -6, 20], ff: [-18, -8, 20] },
  // sat down, looking round for whatever that was
  [HOUND.STUN]: { hip: [11, -9.6], sho: [-6, -25], neck: 70, head: 24, jaw: 0.6, tail: 4, curl: 4, ear: -30, arch: 1.4, hn: [-1, 0, -10], hf: [4, 0, -10], fn: [-8, 0], ff: [-3, 0] },
  [HOUND.RISE]: { hip: [11, -17], sho: [-9, -24], neck: 60, head: -10, jaw: 0.4, tail: 60, curl: 14, hn: [12, 0], hf: [16, 0], fn: [-14, 0], ff: [-10, 0] },
};
HOUND_POSE[HOUND.RISE + 1] = HOUND_POSE[HOUND.IDLE];
const drawHound = (ctx, f, kit) => hound(ctx, kit.KF, f < HOUND.RUN_N ? houndRun(f) : HOUND_POSE[f]);

// ---- the great-aunt ------------------------------------------------------------------------------------------------------

export const GHOST = { FLOAT: 0, FLOAT_N: 4, DRAW: 4, SAY: 6, SULK: 8, STUN: 10 };
const GHOST_POSE = {
  // draws herself up; and then she says it
  [GHOST.DRAW]: { lean: -6, head: 6, armN: [30, 128], armF: [16, 60], near: lorgnette, tool: 8, sway: 0.4, wave: 1, lit: 0.4 },
  [GHOST.DRAW + 1]: { lean: -12, head: 2, armN: [34, 136], armF: [-20, 20], near: lorgnette, tool: 8, sway: 0.8, wave: 2, lit: 0.55 },
  [GHOST.SAY]: { lean: 20, head: 4, jaw: 0.8, armN: [84, 92], armF: [-34, 12], point: 'near', sway: 1.4, wave: 3, lit: 0.8 },
  [GHOST.SAY + 1]: { lean: 24, head: 2, jaw: 1, armN: [90, 98], armF: [-40, 4], point: 'near', sway: 1.7, wave: 4.4, lit: 0.8 },
  [GHOST.SULK]: { lean: 10, head: 22, shut: true, armN: [38, 144], armF: [22, 70], near: hankie, sway: -0.2, wave: 0, lit: 0.12 },
  [GHOST.SULK + 1]: { lean: 13, head: 26, shut: true, armN: [40, 150], armF: [24, 74], near: hankie, sway: 0.1, wave: 1.6, lit: 0.12 },
  [GHOST.STUN]: { lean: -16, head: -10, jaw: 0.6, shut: true, armN: [-30, 40], armF: [60, 120], sway: -1, wave: 2, lit: 0.1 },
};
function ghostFloat(f) {
  const ph = (f / GHOST.FLOAT_N) * TAU;
  return { lean: 8 + 2 * Math.sin(ph), head: -4, armN: [18, 74 + 3 * Math.sin(ph)], armF: [26, 82], near: lorgnette, tool: -30, sway: 0.6 + 0.4 * Math.sin(ph), wave: ph, lit: 0.3 };
}
const drawGhost = (ctx, f, kit) => ghost(ctx, kit.KF, f < GHOST.FLOAT_N ? ghostFloat(f) : GHOST_POSE[f]);

/** Order matters: RISEN below numbers them, from wherever enemy-art.js puts the first. */
export const RISEN_ART = [
  { name: 'hound', as: 'hound', F: HOUND, stride: 78, box: [-54, -60, 54, 10], h: 44, w: 22, foot: 20, frames: 16, gear: [-10, -16, 0.7], draw: (c, f, aim, kit) => drawHound(c, f, kit) },
  { name: 'ghost', as: 'ghost', F: GHOST, box: [-52, -98, 44, 10], h: 78, w: 22, flies: true, frames: 11, gear: [-8, -46, 0.9], draw: (c, f, aim, kit) => drawGhost(c, f, kit) },
];
export const RISEN = { HOUND: 0, GHOST: 1 };
