// Vector art for the Risen. Every pose is drawn facing LEFT with the centre of the feet at (0, 0), exactly as
// in the tone mockup; enemies.js bakes the poses into sprites and mirrors them for the other direction.
//
// Each entry of ENEMY_ART has: box (the area a pose may paint), frames (how many), draw(ctx, frame, aim, kit), lit (painted
// under the picture's light: the pose that faces right is painted again, not mirrored),
// a few measurements the overlay code uses (h: height of the head top, w: half width), and shield: where an
// elite's shield hangs in front of it, as [x, y, size].

import {
  INK, BONE, RED, GOLD, WHITE, WOOD, STONE, STONE_LIGHT, BLUSH, BLOAT, BLOAT_LIGHT,
  ELITE_COLOR,
} from './palette.js';
import { P, TAU, burst, circ, ell, fillInk, fillInkP, ink2, inkLine, inkLineP, rr, seg } from './shapes.js';
import { crow } from './art/crow.js';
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

// ---- shooter: a grave archer in a hunter's cap and one good eye. Technically an archer. -------------------------

export const SHOOTER = { WALK: 0, WALK_N: 8, IDLE: 8, DRAW1: 9, DRAW2: 10, LOOSE: 11, STUN: 12 };

/** A saunter, bow carried ahead of it: shorter steps than the rabble's, and more upright. */
function shooterWalk(f) {
  const ph = (f / SHOOTER.WALK_N) * TAU;
  const leg = (p) => {
    const thigh = 4 + 23 * Math.sin(p);
    return [thigh, thigh - 7 - 40 * Math.max(0, Math.cos(p)) ** 1.4];
  };
  const s = Math.sin(ph);
  return {
    lean: 5 + 2 * Math.sin(ph * 2), head: -3 + 3 * Math.sin(ph * 2 + 1), jaw: 4 + 3 * Math.abs(s),
    legN: leg(ph), legF: leg(ph + Math.PI), armN: [-6 - 20 * s, 20 - 16 * s], armF: [22 + 6 * s, 66 + 5 * s], aim: 9 + 4 * s,
  };
}
/**
 * Drawing and loosing, `aim` degrees above level (negative: below). It sinks into its knees and shoots from the breastbone
 * rather than the cheek: the arrow then lies within 7 px (9 at the steepest shot down) of where the simulation looses
 * it, 14 px ahead and 35 up. Arms, bow and arrow turn about the shoulders, the back gives a little, the head follows.
 */
function shooterDraw(stage, aim) {
  const up = Math.max(0, aim) / 60; // the steeper it shoots, the lower and the further forward it gets
  const pose = {
    x: -3.5 - 3.5 * up, lean: -1 - aim * 0.12, head: 3 - aim * 0.38, jaw: 3, legN: [46 + 16 * up, -10 - 4 * up], legF: [-26 - 10 * up, -41 - 12 * up],
    armF: [80 + aim, 82 + aim], aim, nock: stage < 2,
  };
  if (stage === 0) return { ...pose, armN: [-22 + aim * 0.8, 108 + aim] };
  if (stage === 1) return { ...pose, armN: [-74 + aim * 0.85, 88 + aim], jaw: 1 };
  return { ...pose, armN: [-104 + aim * 0.8, 24 + aim], jaw: 14, lean: pose.lean - 3 };
}
const SHOOTER_POSE = {
  [SHOOTER.IDLE]: { lean: 2, head: -2, jaw: 3, legN: [8, -3], legF: [-9, -13], armN: [-4, 24], armF: [20, 62], aim: 8 },
  [SHOOTER.STUN]: { lean: -8, head: 17, jaw: 30, legN: [14, -8], legF: [-14, -27], armN: [-22, 6], armF: [16, 30], aim: 62 },
};
const SHOOTER_KIT = { weapon: 'bow', hat: 'cap', rag: '#465a3c', seed: 4 };

/** @param {number} [aim] radians the bow is raised above level (negative: lowered); only the drawing and loosing frames use it */
function drawShooter(ctx, f, aim = 0, kit) {
  const pose = f < SHOOTER.WALK_N ? shooterWalk(f) : SHOOTER_POSE[f] || shooterDraw(f - SHOOTER.DRAW1, aim / D2R);
  skeleton(ctx, kit.KF, pose, SHOOTER_KIT);
}

// ---- flyer: a carrion crow (art/crow.js). The feet point is under the bird; its body floats 12 px above it. ------

export const FLYER = { FLAP: 0, FLAP_N: 8, REAR: 8, DIVE: 9, DIVE_N: 3, STUN: 12, STUN_N: 4 };

/** One wingbeat: down with the wings spread and their tips dragging behind, up with them half drawn in. The body rides it. */
function crowFlap(f) {
  const ph = (f / FLYER.FLAP_N) * TAU;
  const root = 8 + 62 * Math.cos(ph);
  const up = Math.max(0, -Math.sin(ph)); // on the way back up
  return { wing: [root, root + 50 * Math.sin(ph)], fold: 0.5 * up, ahead: 0.42 * Math.max(0, -Math.cos(ph - 0.35)), tilt: 3 - 5 * Math.sin(ph), rise: 2.2 * Math.cos(ph) };
}
const CROW_POSE = {
  [FLYER.REAR]: { wing: [72, 84], tilt: 24, legs: 'reach', gape: 1, rise: 0 }, // hangs in the air and says something rude
  [FLYER.DIVE]: { wing: [46, 40], fold: 0.95, tilt: -36, rise: 0 }, // stoops, wings swept
  [FLYER.DIVE + 1]: { wing: [30, 44], fold: 0.6, tilt: -6, legs: 'reach', gape: 0.7, rise: 0 }, // through the bottom of it, talons first
  [FLYER.DIVE + 2]: { wing: [58, 70], fold: 0.25, tilt: 24, rise: 0 }, // and away up the other side
};
function drawFlyer(ctx, f, helm, kit) {
  const spin = f - FLYER.STUN; // stunned: over and over, everything anyhow
  const pose = f < FLYER.FLAP_N ? crowFlap(f)
    : spin >= 0 ? { wing: spin % 2 ? [-38, -12] : [52, 20], fold: 0.35, tilt: -24 - spin * 90, legs: 'limp', gape: 0.6, out: true, rise: 0 } : CROW_POSE[f];
  ctx.translate(0, -12 + pose.rise);
  ctx.scale(1.25, 1.25);
  crow(ctx, kit.KF, { ...pose, helm });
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
  { name: 'shooter', box: [-46, -92, 38, 8], h: 64, w: 14, frames: 13, lit: true, shield: [-16, -22, 0.9], draw: drawShooter },
  { name: 'flyer', box: [-36, -52, 36, 26], h: 26, w: 18, frames: 16, lit: true, shield: [-15, -6, 0.62], draw: (c, f, aim, kit) => drawFlyer(c, f, false, kit) },
  { name: 'burster', box: [-36, -80, 32, 4], h: 64, w: 22, frames: 8, shield: [-21, -25, 1.05], draw: drawBurster },
  { name: 'brute', box: [-166, -208, 80, 6], h: 166, w: 54, frames: 18, shield: [-54, -56, 2.5], draw: drawBrute },
  { name: 'pile', box: [-24, -32, 28, 4], h: 24, w: 18, frames: 2, shield: null, draw: drawPile },
  { name: 'rusher-colander', box: [-40, -90, 36, 5], h: 68, w: 14, frames: 13, lit: true, shield: [-15, -24, 1], draw: (c, f, aim, kit) => drawRusher(c, f, 2, kit) },
  { name: 'rusher-arm', box: [-40, -90, 36, 5], h: 61, w: 14, frames: 13, lit: true, shield: [-15, -24, 1], draw: (c, f, aim, kit) => drawRusher(c, f, 3, kit) },
  { name: 'flyer-helm', box: [-36, -52, 36, 26], h: 28, w: 18, frames: 16, lit: true, shield: [-15, -6, 0.62], draw: (c, f, aim, kit) => drawFlyer(c, f, true, kit) },
];
export const ART = { RUSHER: 0, RUSHER_POT: 1, SHOOTER: 2, FLYER: 3, BURSTER: 4, BRUTE: 5, PILE: 6, RUSHER_COLANDER: 7, RUSHER_ARM: 8, FLYER_HELM: 9 };
/** The four looks of the bone rabble, by art index. */
export const RUSHER_ARTS = [0, 1, 7, 8];
