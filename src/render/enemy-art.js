// Vector art for the Risen. Every pose is drawn facing LEFT with the centre of the feet at (0, 0), exactly as
// in the tone mockup; enemies.js bakes the poses into sprites and mirrors them for the other direction.
//
// Each entry of ENEMY_ART has: box (the area a pose may paint), frames (how many), draw(ctx, frame, aim, kit), lit (painted
// under the picture's light: the pose that faces right is painted again, not mirrored),
// a few measurements the overlay code uses (h: height of the head top, w: half width), and shield: where an
// elite's shield hangs in front of it, as [x, y, size].

import {
  INK, BONE, RED, GOLD, WHITE, WOOD, STONE, STONE_LIGHT, STEEL, CAP, CROW, CROW_WING, BLUSH, BLOAT, BLOAT_LIGHT, DARK,
  ELITE_COLOR,
} from './palette.js';
import { P, TAU, burst, circ, ell, fillInk, fillInkP, ink2, inkLine, inkLineP, rr, seg } from './shapes.js';
import { skeleton } from './art/skeleton.js';

/** Two small crosses for a stunned face. */
function crossEyes(ctx, x1, y1, x2, y2, r) {
  ctx.beginPath();
  seg(ctx, x1 - r, y1 - r, x1 + r, y1 + r); seg(ctx, x1 - r, y1 + r, x1 + r, y1 - r);
  seg(ctx, x2 - r, y2 - r, x2 + r, y2 + r); seg(ctx, x2 - r, y2 + r, x2 + r, y2 - r);
  inkLine(ctx, 2);
}

// ---- rusher: bone rabble. A cut-out skeleton (art/skeleton.js) posed frame by frame; four of them go round ------

export const RUSHER = { RUN: 0, RUN_N: 8, IDLE: 8, WINDUP: 9, SWING: 10, HIT: 11, STUN: 12 };

const D2R = TAU / 360;
/** The lurching run: each leg swings from the hip, the knee folding as the foot comes through; the club stays up. */
function rusherRun(f) {
  const ph = (f / RUSHER.RUN_N) * TAU;
  const leg = (p) => {
    const thigh = 5 + 33 * Math.sin(p);
    const fold = 9 + 54 * Math.max(0, Math.cos(p)) ** 1.4; // most bent in the middle of the swing forward
    return [thigh, thigh - fold];
  };
  const s = Math.sin(ph);
  return {
    lean: 13 + 3 * Math.sin(ph * 2), head: -5 + 4 * Math.sin(ph * 2 + 1), jaw: 9 + 9 * Math.abs(s),
    legN: leg(ph), legF: leg(ph + Math.PI),
    armN: [122 + 10 * s, 150 + 16 * Math.sin(ph + 0.6)], armF: [46 - 15 * s, 92 - 13 * s], tool: -18 + 8 * s,
  };
}
const RUSHER_POSE = {
  [RUSHER.IDLE]: 'stand',
  [RUSHER.WINDUP]: 'wind',
  [RUSHER.SWING]: 'swing',
  [RUSHER.HIT]: { lean: 27, head: 7, jaw: 26, legN: [44, 18], legF: [-32, -42], armN: [28, 66], armF: [58, 100], tool: 64 },
  [RUSHER.STUN]: { lean: -7, head: 15, jaw: 34, legN: [13, -7], legF: [-15, -26], armN: [-14, 22], armF: [-30, -8], tool: -156 },
};
// what each of the four wears and carries: the plain one, the saucepan, the colander, and the one with its own arm
const RUSHER_KIT = [
  { weapon: 'club', rag: '#8a7a5c', seed: 3 },
  { weapon: 'club', hat: 'pan', crack: true, seed: 5 },
  { weapon: 'club', hat: 'colander', rag: '#5d6650', gap: true, seed: 8 },
  { weapon: 'arm', rag: '#6f4a3c', gap: true, seed: 11 },
];
function drawRusher(ctx, f, look, kit) {
  skeleton(ctx, kit.KF, f < RUSHER.RUN_N ? rusherRun(f) : RUSHER_POSE[f] || 'stand', RUSHER_KIT[look]);
}

// ---- shooter: a grave archer in a feathered cap. Technically an archer. ------------------------------------------

export const SHOOTER = { WALK: 0, WALK_N: 6, IDLE: 6, DRAW1: 7, DRAW2: 8, LOOSE: 9, STUN: 10 };

// To shoot, the archer raises the bow to its cheek: the arrow then lies along y = -31, close to where the simulation
// looses the shot from (14 px ahead, 0.7 of the body up). Aiming up or down turns bow, string and arrow about this
// point on that line, at the neck.
const BOW_PIVOT = [-4, -31];

/**
 * @param {number} [aim] radians the bow is raised above level (negative: lowered); only the drawing and loosing
 *   frames use it. The pose faces left, so a raised bow points up and to the left.
 */
function drawShooter(ctx, f, aim = 0) {
  let by = 0;
  let lf = [-6, -1];
  let rf = [7, -1];
  let bow = [-16, -24]; // the bow hand
  let pull = null; // the string hand while drawing, else null (string straight)
  let grip = [-4, -19]; // the string hand at rest
  let bend = -12; // how far the bow bellies out
  let dizzy = false;
  let squint = 1;
  let rot = 0;
  if (f < SHOOTER.WALK_N) {
    const a = (f / SHOOTER.WALK_N) * TAU;
    const s = Math.sin(a);
    const c = Math.cos(a);
    by = -1.2 * Math.abs(s);
    lf = [-4 + 6 * s, -1 - 3 * Math.max(0, -c)];
    rf = [5 - 6 * s, -1 - 3 * Math.max(0, c)];
    bow = [-16, -24 + by];
    grip = [-4, -19 + by];
  } else if (f === SHOOTER.DRAW1) {
    bow = [-16, -31]; pull = [2, -30.5]; bend = -13; squint = 0.8; rot = aim;
  } else if (f === SHOOTER.DRAW2) {
    bow = [-16, -31]; pull = [9, -30.5]; bend = -15; squint = 0.55; rot = aim;
  } else if (f === SHOOTER.LOOSE) {
    bow = [-16, -31]; grip = [11, -28]; bend = -11; rot = aim;
  } else if (f === SHOOTER.STUN) {
    bow = [-13, -12]; grip = [11, -12]; by = 1; dizzy = true;
  }
  // Aiming: bow, string and arrow turn about the pivot, and the bow arm reaches out a little so a raised bow clears
  // the face. The hands follow; the shoulders stay where they are.
  const cr = Math.cos(rot);
  const sr = Math.sin(rot);
  const reach = 7 * Math.abs(sr);
  const ax = BOW_PIVOT[0] - cr * reach;
  const ay = BOW_PIVOT[1] - sr * reach;
  const turned = (p) => {
    const dx = p[0] - BOW_PIVOT[0];
    const dy = p[1] - BOW_PIVOT[1];
    return [ax + dx * cr - dy * sr, ay + dx * sr + dy * cr];
  };
  const hand = rot ? turned(pull || grip) : pull || grip;
  const bowHand = rot ? turned(bow) : bow;
  ctx.beginPath();
  seg(ctx, -3, -13 + by, lf[0], lf[1]);
  seg(ctx, 3, -13 + by, rf[0], rf[1]);
  seg(ctx, -7, -23 + by, bowHand[0], bowHand[1]);
  seg(ctx, 7, -23 + by, hand[0], hand[1]);
  ink2(ctx, BONE, 3, 7);
  rr(ctx, -8, -27 + by, 16, 15, 5); fillInk(ctx, BONE);
  // bow and string
  ctx.save();
  if (rot) { ctx.translate(ax, ay); ctx.rotate(rot); ctx.translate(-BOW_PIVOT[0], -BOW_PIVOT[1]); }
  const bx = bow[0] - 1;
  ctx.beginPath(); ctx.moveTo(bx, bow[1] - 18); ctx.quadraticCurveTo(bx + bend, bow[1], bx, bow[1] + 18); ink2(ctx, WOOD, 3, 7);
  ctx.beginPath(); ctx.moveTo(bx, bow[1] - 18);
  if (pull) ctx.lineTo(pull[0], pull[1]);
  ctx.lineTo(bx, bow[1] + 18);
  inkLine(ctx, 1.5);
  if (pull) { // the nocked bone arrow
    ctx.beginPath(); seg(ctx, pull[0], pull[1], bx - 12, bow[1]); ink2(ctx, BONE, 2, 5.5);
    ctx.beginPath(); ctx.moveTo(bx - 19, bow[1]); ctx.lineTo(bx - 10, bow[1] - 4.5); ctx.lineTo(bx - 10, bow[1] + 4.5); ctx.closePath();
    fillInk(ctx, DARK, 2);
  }
  ctx.restore();
  const hx = -1;
  const hy = -39 + by * 1.3 + (dizzy ? 2 : 0);
  if (rot) { ctx.translate(hx, hy); ctx.rotate(rot * 0.35); ctx.translate(-hx, -hy); } // the head follows the aim a little
  circ(ctx, hx, hy, 12); fillInk(ctx, BONE);
  if (dizzy) crossEyes(ctx, hx - 5, hy, hx + 3.5, hy + 1, 2.6);
  else {
    ctx.fillStyle = INK;
    ell(ctx, hx - 5, hy, 2.8, 3.8 * squint); ctx.fill();
    ell(ctx, hx + 3.5, hy + 1, 2.4, 3.2 * squint); ctx.fill();
  }
  ctx.beginPath(); ctx.moveTo(hx - 13, hy - 7); ctx.quadraticCurveTo(hx - 1, hy - 25, hx + 13, hy - 7); ctx.closePath();
  fillInk(ctx, CAP);
  ctx.beginPath(); seg(ctx, hx + 8, hy - 14, hx + 18, hy - 25); ink2(ctx, RED, 3.5, 7);
}

// ---- flyer: a carrion crow. The feet point is under the bird; its body floats 12 px above it. --------------------

export const FLYER = { FLAP: 0, FLAP_N: 6, DIVE: 6, STUN: 7 };
const FLAP = [-0.5, -0.12, 0.4, 0.85, 0.4, -0.12];

function drawFlyer(ctx, f) {
  let wing = 0;
  let tilt = 0;
  let mood = 0; // 1 angry, 2 dizzy
  if (f < FLYER.FLAP_N) wing = FLAP[f];
  else if (f === FLYER.DIVE) { wing = 1.05; tilt = -0.4; mood = 1; }
  else { wing = 1.3; tilt = 0.5; mood = 2; }
  ctx.translate(0, -12 - wing * 1.6);
  ctx.rotate(tilt);
  circ(ctx, 0, 0, 11); fillInk(ctx, CROW);
  ctx.save();
  ctx.translate(4, -1); ctx.rotate(wing); ctx.translate(-4, 1);
  fillInkP(ctx, P('M2 -4Q16 -20 24 -6Q13 -2 6 5Z'), CROW_WING);
  ctx.restore();
  fillInkP(ctx, P('M-10 -2L-23 2L-10 6Z'), GOLD, 2.5);
  if (mood === 2) {
    ctx.beginPath(); seg(ctx, -7, -6, -1, 0); seg(ctx, -7, 0, -1, -6); inkLine(ctx, 2);
  } else {
    circ(ctx, -4, -3, 4.2); fillInk(ctx, WHITE, 2);
    ctx.fillStyle = INK; circ(ctx, -5, -3, 1.8); ctx.fill();
    if (mood === 1) { ctx.beginPath(); seg(ctx, -9, -9, 0, -6); inkLine(ctx, 2.5); }
  }
}

// ---- burster: bloated, sloshing, and one bad idea away from going off -------------------------------------------

export const BURSTER = { RUN: 0, RUN_N: 6, IDLE: 6, STUN: 7 };

function drawBurster(ctx, f) {
  let s = 0;
  let c = 1;
  let dizzy = false;
  if (f < BURSTER.RUN_N) {
    const a = (f / BURSTER.RUN_N) * TAU;
    s = Math.sin(a);
    c = Math.cos(a);
  } else if (f === BURSTER.STUN) dizzy = true;
  const run = f < BURSTER.RUN_N ? 1 : 0;
  const by = -2 * Math.abs(s) * run;
  ctx.beginPath();
  seg(ctx, -6, -11 + by, -8 + 5 * s * run, -1 - 3 * Math.max(0, -c) * run);
  seg(ctx, 6, -11 + by, 8 - 5 * s * run, -1 - 3 * Math.max(0, c) * run);
  seg(ctx, -15, -32 + by, -26, -39 + by + 3 * s);
  seg(ctx, 15, -30 + by, 26, -25 + by - 3 * s);
  ink2(ctx, BONE, 3, 7);
  // the belly: wobbles as it runs
  ell(ctx, 0, -28 + by, 19.5 + s * run, 18.5 - s * run); fillInk(ctx, BLOAT);
  ctx.fillStyle = BLOAT_LIGHT; ell(ctx, -5, -30 + by, 9, 8); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-10, -18 + by); ctx.quadraticCurveTo(-1, -13 + by, 9, -18 + by);
  ctx.moveTo(4, -33 + by); ctx.quadraticCurveTo(10, -30 + by, 13, -25 + by);
  inkLine(ctx, 2);
  // a small skull on top, eyes bulging
  const hy = -52 + by * 1.3;
  circ(ctx, -2, hy, 10); fillInk(ctx, BONE);
  if (dizzy) crossEyes(ctx, -6.5, hy - 1, 1.5, hy - 0.5, 2.2);
  else {
    circ(ctx, -6.5, hy - 1.5, 3.6); fillInk(ctx, WHITE, 1.8);
    circ(ctx, 1.5, hy - 1, 3); fillInk(ctx, WHITE, 1.8);
    ctx.fillStyle = INK; circ(ctx, -7.3, hy - 1.5, 1.4); ctx.fill(); circ(ctx, 0.8, hy - 1, 1.2); ctx.fill();
  }
  ctx.beginPath(); ctx.moveTo(-6.5, hy + 5.5); ctx.quadraticCurveTo(-3, hy + 3.5, 0.5, hy + 5.5); inkLine(ctx, 1.8);
  // the wick, and its spark
  ctx.beginPath(); ctx.moveTo(-1, hy - 10); ctx.quadraticCurveTo(-1, hy - 16, 5, hy - 17); inkLine(ctx, 2.5);
  burst(ctx, 6, hy - 18, f % 2 ? 6.5 : 5, 2.2, 5, f * 0.5); fillInk(ctx, GOLD, 1.8);
}

// ---- brute: the big lad, crown and club ---------------------------------------------------------------------------

export const BRUTE = { WALK: 0, WALK_N: 8, WIND: 8, WIND_N: 3, CHARGE: 11, CHARGE_N: 4, SLAM: 15, SLAM_N: 2, STUN: 17 };

function drawBrute(ctx, f) {
  let lean = 0; // radians; positive leans back (the pose faces left)
  let club = 0; // rotation of the club about the shoulder; positive swings it up and back
  let footL = 0;
  let footR = 0;
  let bounce = 0;
  let face = 0; // 0 scowl, 1 roar, 2 dizzy
  if (f < BRUTE.WIND) {
    const a = (f / BRUTE.WALK_N) * TAU;
    const w = Math.sin(a);
    lean = w * 0.04; footL = Math.max(0, w) * 5; footR = Math.max(0, -w) * 5; club = 0.07 * Math.cos(a); bounce = -Math.abs(w) * 1.5;
  } else if (f < BRUTE.CHARGE) {
    const q = (f - BRUTE.WIND) / (BRUTE.WIND_N - 1);
    lean = 0.05 + 0.13 * q; club = 0.5 + 0.8 * q; bounce = 2 * q; face = 1;
  } else if (f < BRUTE.SLAM) {
    const a = ((f - BRUTE.CHARGE) / BRUTE.CHARGE_N) * TAU;
    const w = Math.sin(a);
    lean = -0.2; club = -0.95; footL = Math.max(0, w) * 9; footR = Math.max(0, -w) * 9; bounce = -Math.abs(w) * 3; face = 1;
  } else if (f < BRUTE.STUN) {
    const k = f - BRUTE.SLAM;
    lean = -0.12 - 0.05 * k; club = -1.42 - 0.13 * k; bounce = k * 2; face = 1;
  } else { lean = 0.07; club = -1.78; bounce = 2; face = 2; }

  rr(ctx, -24, -13 - footL, 18, 13, 5); fillInk(ctx, STONE);
  rr(ctx, 8, -13 - footR, 18, 13, 5); fillInk(ctx, STONE);
  ctx.translate(0, bounce);
  ctx.rotate(lean);
  ell(ctx, 0, -67, 52, 62); fillInk(ctx, STONE, 4);
  ctx.fillStyle = STONE_LIGHT; ell(ctx, -4, -51, 30, 34); ctx.fill();
  inkLineP(ctx, P('M-22 -63Q-4 -55 14 -63M-20 -47Q-4 -39 12 -47M-16 -31Q-4 -25 8 -31'), 2.5);
  ctx.save();
  ctx.translate(27, -91); ctx.rotate(-0.35);
  rr(ctx, -11, -4.5, 22, 9, 4.5); fillInk(ctx, BLUSH, 2);
  ctx.restore();
  // the club is the arm: a spoon of a thing
  ctx.save();
  ctx.translate(-40, -79); ctx.rotate(club);
  ctx.beginPath(); seg(ctx, 0, 0, -46, -50); ink2(ctx, WOOD, 11, 17);
  ell(ctx, -54, -60, 16, 21, -0.733); fillInk(ctx, WOOD, 3.5);
  ctx.restore();
  // head and crown
  circ(ctx, -4, -139, 16); fillInk(ctx, BONE, 3.5);
  ctx.save();
  if (face === 2) { ctx.translate(-4, -151); ctx.rotate(0.45); ctx.translate(10, 151 - 2); }
  fillInkP(ctx, P('M-16 -151L-14 -163L-9 -155L-4 -165L1 -155L6 -163L8 -151Z'), GOLD, 2.5);
  ctx.restore();
  if (face === 2) {
    crossEyes(ctx, -10, -138, 0, -138, 2.6);
    ctx.beginPath(); ctx.moveTo(-10, -129); ctx.quadraticCurveTo(-5, -132, 0, -129); inkLine(ctx, 2.2);
  } else {
    ctx.beginPath(); seg(ctx, -15, -145 - face, -7, -142); seg(ctx, 6, -145 - face, -1, -142); inkLine(ctx, 2.5);
    ctx.fillStyle = INK; circ(ctx, -10, -138, 2.3); ctx.fill(); circ(ctx, 0, -138, 2.3); ctx.fill();
    if (face === 1) { ell(ctx, -5, -130, 4.5, 3.2); ctx.fill(); }
  }
}

// ---- pile: what is left of a Risen, for now --------------------------------------------------------------------

export const PILE = { REST: 0, RATTLE: 1 };

function drawPile(ctx, f) {
  const j = f === PILE.RATTLE ? 1 : 0;
  ctx.beginPath(); seg(ctx, 8, -2, 21, -6 + j); ink2(ctx, WOOD, 4.5, 8.5);
  ctx.beginPath();
  seg(ctx, -15, -3, 5, -7 - j); seg(ctx, -5, -9 + j, 14, -3); seg(ctx, -3, -2, -17, -10 - j);
  ink2(ctx, BONE, 3, 7);
  ctx.save();
  ctx.translate(1, -14 - j * 2.5); ctx.rotate(0.28 - j * 0.34);
  circ(ctx, 0, 0, 10.5); fillInk(ctx, BONE);
  if (j) {
    ctx.fillStyle = INK; ell(ctx, -4.5, -1.5, 2.6, 3.6); ctx.fill(); ell(ctx, 3, -1, 2.2, 2.9); ctx.fill();
  } else {
    ctx.beginPath(); ctx.moveTo(-7, -2); ctx.quadraticCurveTo(-4.5, 1, -2, -2); ctx.moveTo(1, -1.5); ctx.quadraticCurveTo(3, 1, 5, -1.5);
    inkLine(ctx, 1.8);
  }
  ctx.beginPath(); seg(ctx, -6, 5.5, 3, 5.5); seg(ctx, -3.5, 3.8, -3.5, 7.2); seg(ctx, -0.5, 3.8, -0.5, 7.2); inkLine(ctx, 1.5);
  ctx.restore();
}

// ---- an elite's shield: hangs in front of the body until it is broken ------------------------------------------

/** A heater shield centred on (x, y), `k` times the size a skeleton carries (20 x 29 px). */
export function drawShield(ctx, x, y, k) {
  const lw = (3 * Math.min(k, 1.35)) / k; // outlines stay near the weight of the body's own
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  fillInkP(ctx, P('M-10 -14L10 -14L10 1Q10 11 0 15Q-10 11 -10 1Z'), ELITE_COLOR.shielded, lw);
  ctx.beginPath(); seg(ctx, 0, -10.5, 0, 10.5); seg(ctx, -6.5, -4, 6.5, -4);
  ctx.lineCap = 'round'; ctx.strokeStyle = BONE; ctx.lineWidth = 3.2; ctx.stroke();
  circ(ctx, 0, -4, 3.2); fillInk(ctx, GOLD, lw * 0.6);
  ctx.restore();
}

/** Order matters: enemies.js packs the index into its sprite keys. */
export const ENEMY_ART = [
  { name: 'rusher', box: [-40, -90, 36, 5], h: 61, w: 14, frames: 13, lit: true, shield: [-15, -24, 1], draw: (c, f, aim, kit) => drawRusher(c, f, 0, kit) },
  { name: 'rusher-pot', box: [-40, -90, 36, 5], h: 67, w: 14, frames: 13, lit: true, shield: [-15, -24, 1], draw: (c, f, aim, kit) => drawRusher(c, f, 1, kit) },
  { name: 'shooter', box: [-46, -76, 30, 12], h: 62, w: 14, frames: 11, shield: [-14, -16, 0.85], draw: drawShooter },
  { name: 'flyer', box: [-30, -46, 34, 12], h: 26, w: 16, frames: 8, shield: [-13, -4, 0.62], draw: drawFlyer },
  { name: 'burster', box: [-36, -80, 32, 4], h: 64, w: 22, frames: 8, shield: [-21, -25, 1.05], draw: drawBurster },
  { name: 'brute', box: [-166, -208, 80, 6], h: 166, w: 54, frames: 18, shield: [-54, -56, 2.5], draw: drawBrute },
  { name: 'pile', box: [-24, -32, 28, 4], h: 24, w: 18, frames: 2, shield: null, draw: drawPile },
  { name: 'rusher-colander', box: [-40, -90, 36, 5], h: 68, w: 14, frames: 13, lit: true, shield: [-15, -24, 1], draw: (c, f, aim, kit) => drawRusher(c, f, 2, kit) },
  { name: 'rusher-arm', box: [-40, -90, 36, 5], h: 61, w: 14, frames: 13, lit: true, shield: [-15, -24, 1], draw: (c, f, aim, kit) => drawRusher(c, f, 3, kit) },
];
export const ART = { RUSHER: 0, RUSHER_POT: 1, SHOOTER: 2, FLYER: 3, BURSTER: 4, BRUTE: 5, PILE: 6, RUSHER_COLANDER: 7, RUSHER_ARM: 8 };
/** The four looks of the bone rabble, by art index. */
export const RUSHER_ARTS = [0, 1, 7, 8];
