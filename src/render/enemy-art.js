// Vector art for the Risen. Every pose is drawn facing LEFT with the centre of the feet at (0, 0), exactly as
// in the tone mockup; enemies.js bakes the poses into sprites and mirrors them for the other direction.
//
// Each entry of ENEMY_ART has: box (the area a pose may paint), frames (how many), draw(ctx, frame, aim, kit), lit (painted
// under the picture's light: the pose that faces right is painted again, not mirrored),
// a few measurements the overlay code uses (h: height of the head top, w: half width), and shield: where an
// elite's shield hangs in front of it, as [x, y, size].

import {
  INK, BONE, RED, GOLD, WHITE, WOOD, BLOAT, BLOAT_LIGHT,
  ELITE_COLOR,
} from './palette.js';
import { P, TAU, burst, circ, ell, fillInk, fillInkP, ink2, inkLine, seg } from './shapes.js';
import { crow } from './art/crow.js';
import { knight } from './art/knight.js';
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

// ---- brute: the barrow knight (art/knight.js), and at 1.4 times the size the champion -----------------------------

export const BRUTE = { WALK: 0, WALK_N: 8, IDLE: 8, WIND: 9, WIND_N: 3, CHARGE: 12, CHARGE_N: 4, SLAM: 16, SLAM_N: 2, STUN: 18 };
const BRUTE_SIZE = 0.92; // the figure is drawn about 184 units tall, and stands 170
const BRUTE_STEP = 21; // how far each foot goes ahead of him and behind
export const BRUTE_STRIDE = 4 * BRUTE_STEP * BRUTE_SIZE; // world px one walk cycle covers, so that a foot stays where it was put down

/** One foot of a walk, `ph` into its cycle: on the ground it goes back with the ground, then it is swung through. */
function tread(ph, at, step, high) {
  const t = ((ph / TAU) % 1 + 1) % 1;
  return t < 0.5 ? [at + step * (4 * t - 1), 0] : [at + step * Math.cos((t - 0.5) * TAU), high * Math.sin((t - 0.5) * TAU)];
}
/** A waddle: the weight goes over each foot in turn, and the belly, the plates and the club all get there late. */
function bruteWalk(f) {
  const ph = (f / BRUTE.WALK_N) * TAU;
  const two = ph * 2; // everything that happens once a step
  return {
    bob: 2 + 2.2 * Math.cos(two), lean: 2 + 3 * Math.sin(ph + 0.4), footN: tread(ph, -13, BRUTE_STEP, 9), footF: tread(ph + Math.PI, 17, BRUTE_STEP, 9),
    armN: [104 + 4 * Math.sin(ph), 152 + 6 * Math.sin(ph - 0.6)], club: 12 + 7 * Math.sin(ph - 1), armF: [-30 - 13 * Math.sin(ph), 6 - 12 * Math.sin(ph)],
    belly: [2 * Math.sin(ph - 0.7), 2.6 * Math.cos(two - 1.1)], head: [2 * Math.sin(ph), 0.8 * Math.cos(two - 0.6)], rattle: 0.9 * Math.cos(two - 1.5), sway: 3 - 4 * Math.sin(ph), crown: 9 + 2 * Math.sin(two),
  };
}
/** The charge: head down, belly first, club trailing. */
function bruteCharge(f) {
  const ph = (f / BRUTE.CHARGE_N) * TAU + 0.4;
  const two = ph * 2;
  return {
    x: -3, bob: 5 + 3.4 * Math.cos(two), lean: 23 + 2 * Math.sin(ph), footN: tread(ph, -10, 30, 17), footF: tread(ph + Math.PI, 18, 30, 17),
    armN: [104 + 6 * Math.sin(ph), 170], club: 40 + 7 * Math.sin(two), armF: [38 - 40 * Math.sin(ph), 84 - 30 * Math.sin(ph)],
    belly: [-3 + 1.5 * Math.cos(two), 4 * Math.cos(two - 1.1)], head: [-6, 1.2 * Math.cos(two - 0.6)], rattle: 1.6 * Math.cos(two - 1.5), sway: 13 + 4 * Math.sin(two), crown: 16,
  };
}
const BRUTE_POSE = {
  [BRUTE.IDLE]: {},
  // the club goes back, and he goes with it
  [BRUTE.WIND]: { lean: -3, bob: 1, armN: [122, 172], club: 38, armF: [-18, 24], belly: [-1, -1], head: [2, 0], sway: -2 },
  [BRUTE.WIND + 1]: { x: 2, lean: -9, bob: 2, footN: [-22, 2], armN: [136, 194], club: 78, armF: [14, 58], belly: [-3, -2], head: [5, 0], sway: -5, crown: 14 },
  [BRUTE.WIND + 2]: { x: 5, lean: -13, bob: 5, footN: [-29, 9], armN: [146, 204], club: 100, armF: [40, 84], belly: [-4, -2], head: [8, 1], sway: -8, crown: 20 },
  // and down it comes
  [BRUTE.SLAM]: { x: -4, lean: 20, bob: 4, footN: [-34, 0], footF: [30, 0], armN: [70, 84], club: -92, armF: [-52, -20], belly: [-4, 2], head: [-4, 0], sway: 8, crown: 2 },
  [BRUTE.SLAM + 1]: { x: -6, lean: 30, bob: 8, footN: [-36, 0], footF: [30, 0], armN: [44, 44], club: -133, armF: [-70, -44], belly: [-3, 5], head: [-10, 2], sway: 5, rattle: 1.6, crown: 24 },
  // winded, and leaning on it
  [BRUTE.STUN]: { x: 2, lean: 15, bob: 8, footN: [-22, 0], footF: [30, 0], armN: [40, 66], club: -169, armF: [8, 26], belly: [-1, 5], head: [9, 3], sway: 1, rattle: 1, crown: 40 },
};
function drawBrute(ctx, f, kit) {
  ctx.scale(BRUTE_SIZE, BRUTE_SIZE);
  knight(ctx, kit.KBIG, f < BRUTE.WALK_N ? bruteWalk(f) : f >= BRUTE.CHARGE && f < BRUTE.SLAM ? bruteCharge(f - BRUTE.CHARGE) : BRUTE_POSE[f]);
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
  { name: 'brute', box: [-164, -246, 108, 12], h: 172, w: 52, frames: 19, lit: true, shield: [-54, -56, 2.5], draw: (c, f, aim, kit) => drawBrute(c, f, kit) },
  { name: 'pile', box: [-24, -32, 28, 4], h: 24, w: 18, frames: 2, shield: null, draw: drawPile },
  { name: 'rusher-colander', box: [-40, -90, 36, 5], h: 68, w: 14, frames: 13, lit: true, shield: [-15, -24, 1], draw: (c, f, aim, kit) => drawRusher(c, f, 2, kit) },
  { name: 'rusher-arm', box: [-40, -90, 36, 5], h: 61, w: 14, frames: 13, lit: true, shield: [-15, -24, 1], draw: (c, f, aim, kit) => drawRusher(c, f, 3, kit) },
  { name: 'flyer-helm', box: [-36, -52, 36, 26], h: 28, w: 18, frames: 16, lit: true, shield: [-15, -6, 0.62], draw: (c, f, aim, kit) => drawFlyer(c, f, true, kit) },
];
export const ART = { RUSHER: 0, RUSHER_POT: 1, SHOOTER: 2, FLYER: 3, BURSTER: 4, BRUTE: 5, PILE: 6, RUSHER_COLANDER: 7, RUSHER_ARM: 8, FLYER_HELM: 9 };
/** The four looks of the bone rabble, by art index. */
export const RUSHER_ARTS = [0, 1, 7, 8];
