// The Standing Army, posed: the same job enemy-art.js does for the Risen, in the same way (see there for what an entry holds). Every pose is
// drawn facing LEFT with the middle of the feet at (0, 0). The figures themselves are in art/soldier.js, art/pigeon.js, art/horse.js and
// art/bellfounder.js. They move like men who have done this every day for eleven years, and were not in a hurry the first time.

import { bellfounder } from './art/bellfounder.js';
import { ballista, balloon, glass, sandbag } from './art/engines.js';
import { cavalry } from './art/horse.js';
import { pigeon } from './art/pigeon.js';
import { armed, breadBasket, clerkly, colours, cookCap, drum, farStick, feathered, keg, kettle, kitBag, ledger, mop, nasal, nest, pike, pitCap, soldier, spade, stamp, stick, straw, washing, whites } from './art/soldier.js';

const TAU = Math.PI * 2;

/** One foot of a walk, `ph` into its cycle: on the ground it goes back with the ground, then it is swung through. */
function tread(ph, at, step, high) {
  const t = ((ph / TAU) % 1 + 1) % 1;
  return t < 0.5 ? [at + step * (4 * t - 1), 0] : [at + step * Math.cos((t - 0.5) * TAU), high * Math.sin((t - 0.5) * TAU)];
}
/** Both legs of somebody walking: a good deal of knee. */
const walking = (ph, mid, swing, bend) => {
  const leg = (p) => { const thigh = mid + swing * Math.sin(p); return [thigh, thigh - 8 - bend * Math.max(0, Math.cos(p)) ** 2]; };
  return { legN: leg(ph), legF: leg(ph + Math.PI) };
};

// Out from under the canvas: hands and knees, then up.
const RISE = [
  { lean: 58, head: -34, jaw: 8, legN: [70, -10], legF: [10, -64], armN: [52, 20], armF: [44, 30], tool: 80 },
  { lean: 30, head: -16, jaw: 14, legN: [44, -6], legF: [-4, -40], armN: [40, 60], armF: [30, 50], tool: 50 },
];
const DAZED = { lean: -9, head: -14, jaw: 26, out: true, legN: [16, 4], legF: [-14, -22], armN: [-18, -4], armF: [-30, -16], tool: -150, sway: -0.6 };

// ---- the pikemen: four of them go round, as with the bone rabble ------------------------------------------------------

export const PIKEMAN = { RUN: 0, RUN_N: 8, IDLE: 8, WINDUP: 10, SWING: 11, HIT: 12, STUN: 13, RISE: 14 };
function pikeRun(f) {
  const ph = (f / PIKEMAN.RUN_N) * TAU;
  const s = Math.sin(ph);
  return { ...walking(ph, 8, 38, 58), lean: 15 + 2 * Math.sin(ph * 2), head: -9, jaw: 12, armN: [22 - 6 * s, 84 - 4 * s], armF: [40 + 6 * s, 92], tool: 20 + 3 * s, sway: 0.7 + 0.3 * Math.sin(ph * 2 + 1) };
}
const PIKE_POSE = {
  [PIKEMAN.IDLE]: { lean: 4, head: 4, jaw: 0, legN: [6, -2], legF: [-7, -10], armN: [18, 72], armF: [-8, 14], tool: 112 },
  [PIKEMAN.IDLE + 1]: { lean: 12, head: 16, jaw: 6, legN: [8, -2], legF: [-7, -12], armN: [30, 86], armF: [26, 118], tool: 104, sway: 0.3 }, // leans on it, and has a scratch
  [PIKEMAN.WINDUP]: { lean: -4, head: 4, jaw: 22, legN: [22, 6], legF: [-22, -34], armN: [-34, 44], armF: [28, 74], tool: 58, sway: -0.8 },
  [PIKEMAN.SWING]: { lean: 22, head: -10, jaw: 30, legN: [46, 14], legF: [-30, -40], armN: [58, 84], armF: [48, 86], tool: 4, sway: 1.2 },
  [PIKEMAN.HIT]: { lean: 26, head: -12, jaw: 16, legN: [46, 14], legF: [-32, -42], armN: [64, 80], armF: [50, 84], tool: 10, sway: 1.5 },
  [PIKEMAN.STUN]: DAZED,
  [PIKEMAN.RISE]: RISE[0],
  [PIKEMAN.RISE + 1]: RISE[1],
};
const PIKE_KIT = [
  { near: pike(), hat: kettle(), beard: 'long', hair: '#9b9082', seed: 3 },
  { near: pike(washing), hat: straw, beard: 'stubble', tash: true, hair: '#6e4a30', seed: 5 },
  { near: pike(colours), hat: nasal, beard: 'short', hair: '#b7793f', seed: 8 },
  { near: mop, hat: kettle(nest), tash: true, hair: '#c9c2b4', skin: '#b98662', seed: 11 },
];
const drawPikeman = (ctx, f, look, kit) => soldier(ctx, kit.KF, f < PIKEMAN.RUN_N ? pikeRun(f) : PIKE_POSE[f], { grips: true, ...PIKE_KIT[look] });

// ---- the mess orderly: eleven-year-old bread, over the wall ------------------------------------------------------------------

export const ORDERLY = { WALK: 0, WALK_N: 8, IDLE: 8, DRAW1: 10, DRAW2: 11, LOOSE: 12, STUN: 13, RISE: 14 };
const orderlyKit = (has) => ({ near: armed(has), hat: cookCap, back: breadBasket, front: whites, tash: true, beard: 'stubble', hair: '#5b4636', wide: 1.16, badge: false, sleeve: '#d5c9ae', seed: 4 });
const ORDERLY_KITS = [orderlyKit(true), orderlyKit(false)];
function orderlyWalk(f) {
  const ph = (f / ORDERLY.WALK_N) * TAU;
  const s = Math.sin(ph);
  return { ...walking(ph, 4, 26, 36), lean: 8 + Math.sin(ph * 2), head: -5, jaw: 0, armN: [14 + 12 * s, 66 + 10 * s], armF: [4 - 20 * s, 30 - 16 * s], tool: -40, sway: 0.4 * s };
}
const ORDERLY_POSE = {
  [ORDERLY.IDLE]: { lean: 4, head: 0, jaw: 0, legN: [6, -2], legF: [-6, -9], armN: [20, 86], armF: [-8, 14], tool: -40 },
  [ORDERLY.IDLE + 1]: { lean: 4, head: 14, jaw: 10, legN: [6, -2], legF: [-6, -9], armN: [48, 142], armF: [20, 100], tool: -20 }, // knocks on it. It has not gone soft
  [ORDERLY.DRAW1]: { lean: 10, head: -4, jaw: 4, legN: [18, 2], legF: [-14, -22], armN: [-30, -74], armF: [54, 84], tool: 10 },
  [ORDERLY.DRAW2]: { lean: -16, head: 8, jaw: 26, legN: [34, 10], legF: [-16, -34], armN: [-112, -154], armF: [78, 96], tool: 0, sway: -0.8 },
  [ORDERLY.LOOSE]: { lean: 24, head: -14, jaw: 34, legN: [40, 12], legF: [-30, -42], armN: [104, 82], armF: [-28, 8], tool: 0, sway: 1.2 },
  [ORDERLY.STUN]: DAZED,
  [ORDERLY.RISE]: RISE[0],
  [ORDERLY.RISE + 1]: RISE[1],
};
const drawOrderly = (ctx, f, aim, kit) => soldier(ctx, kit.KF, f < ORDERLY.WALK_N ? orderlyWalk(f) : ORDERLY_POSE[f], ORDERLY_KITS[f === ORDERLY.LOOSE ? 1 : 0]);

// ---- the drummer, who keeps them all going --------------------------------------------------------------------------------------

export const DRUMMER = { WALK: 0, WALK_N: 8, IDLE: 8, READ: 10, CALL: 12, STUN: 13, RISE: 14 };
const DRUMMER_KIT = { near: stick(false), far: farStick(true), front: drum, hat: feathered, hair: '#c77a3a', skin: '#e2b08c', halves: ['#e2c47c', '#b2432f'], badge: false, seed: 6 };
function drummerWalk(f) {
  const ph = (f / DRUMMER.WALK_N) * TAU;
  const s = Math.sin(ph);
  return { ...walking(ph, 8, 26, 40), lean: 2 + Math.sin(ph * 2), head: -3, jaw: 4, armN: [22 + 6 * s, 78 + 18 * s], armF: [26 - 6 * s, 82 - 18 * s], tool: -100 - 16 * s, stickF: -92 + 16 * s, sway: 0.5 * s, beat: s > 0.7 ? 1 : s < -0.7 ? -1 : 0 };
}
const DRUMMER_POSE = {
  [DRUMMER.IDLE]: { lean: 2, head: 0, jaw: 0, legN: [6, -2], legF: [-6, -9], armN: [20, 70], armF: [24, 76], tool: -96, stickF: -90 },
  [DRUMMER.IDLE + 1]: { lean: 0, head: -8, jaw: 0, legN: [6, -2], legF: [-6, -9], armN: [60, 150], armF: [24, 76], tool: -70, stickF: -90 }, // polishes the one he is proud of
  [DRUMMER.READ]: { lean: -4, head: -8, jaw: 18, legN: [10, 0], legF: [-9, -14], armN: [98, 156], armF: [104, 160], tool: -40, stickF: -30, sway: -0.5 },
  [DRUMMER.READ + 1]: { lean: -9, head: -12, jaw: 34, legN: [12, 0], legF: [-11, -18], armN: [128, 176], armF: [122, 172], tool: -20, stickF: -16, sway: -0.8 },
  [DRUMMER.CALL]: { lean: 12, head: 2, jaw: 26, legN: [20, 2], legF: [-14, -24], armN: [28, 62], armF: [30, 66], tool: -116, stickF: -110, beat: 1.4, sway: 0.9 },
  [DRUMMER.STUN]: { ...DAZED, stickF: -140 },
  [DRUMMER.RISE]: { ...RISE[1], bob: -4 },
  [DRUMMER.RISE + 1]: RISE[1],
};
const drawDrummer = (ctx, f, aim, kit) => soldier(ctx, kit.KF, f < DRUMMER.WALK_N ? drummerWalk(f) : DRUMMER_POSE[f], DRUMMER_KIT);

// ---- the quartermaster, with the mess funds empty or with something in them ---------------------------------------------------------

export const QUARTER = { RUN: 0, RUN_N: 8, IDLE: 8, DIG: 10, DIG_N: 2, STUN: 12, RISE: 13 };
const quarterKit = (full) => ({ near: stamp, far: ledger, back: kitBag(full), hat: clerkly, hair: '#a59c8c', tash: true, halves: ['#5b6a80', '#5b6a80'], badge: false, wide: 1.08, seed: 9 });
const QUARTER_KITS = [quarterKit(false), quarterKit(true)];
function quarterRun(f, full) {
  const ph = (f / QUARTER.RUN_N) * TAU;
  const s = Math.sin(ph);
  return { ...walking(ph, 8, full ? 32 : 42, 60), lean: (full ? 22 : 16) + 2 * Math.sin(ph * 2), head: -12, jaw: full ? 14 : 2, armN: [28 - 34 * s, 92 - 24 * s], armF: [36, 92], tool: -50, swing: 0.06 + 0.13 * Math.sin(ph * 2), sway: 0.6 };
}
const QUARTER_POSE = {
  [QUARTER.IDLE]: { lean: 6, head: 10, jaw: 0, legN: [6, -2], legF: [-6, -10], armN: [40, 98], armF: [30, 92], tool: -90 },
  [QUARTER.IDLE + 1]: { lean: 8, head: 12, jaw: 4, legN: [6, -2], legF: [-6, -10], armN: [60, 120], armF: [30, 92], tool: -110 }, // that is one pair of boots, heroic, on loan
  [QUARTER.DIG]: { lean: 48, head: -30, jaw: 6, legN: [38, -20], legF: [2, -40], armN: [36, 0], armF: [50, 70], swing: -0.4 },
  [QUARTER.DIG + 1]: { lean: 42, head: -24, jaw: 10, legN: [38, -20], legF: [2, -40], armN: [72, 38], armF: [28, 14], swing: -0.3 },
  [QUARTER.STUN]: { ...DAZED, armF: [30, 80], swing: 0.2 },
  [QUARTER.RISE]: RISE[0],
  [QUARTER.RISE + 1]: RISE[1],
};
const drawQuarter = (ctx, f, full, kit) => soldier(ctx, kit.KF, f < QUARTER.RUN_N ? quarterRun(f, full) : QUARTER_POSE[f], QUARTER_KITS[full ? 1 : 0]);

// ---- the sapper, who has been told to mind it --------------------------------------------------------------------------------------

export const SAPPER = { RUN: 0, RUN_N: 8, IDLE: 8, FUSE: 9, FUSE_N: 4, STUN: 13 };
const SAPPER_KIT = { front: keg, back: spade, hat: pitCap, beard: 'short', hair: '#4a3a30', halves: ['#6f5a48', '#6f5a48'], badge: false, wide: 1.1, seed: 12 };
function sapperRun(f) {
  const ph = (f / SAPPER.RUN_N) * TAU;
  const s = Math.sin(ph);
  return { ...walking(ph, 14, 34, 52), lean: -2 + 2 * s, head: 4, jaw: 14, armN: [18 + 4 * s, 70 + 4 * s], armF: [22, 72], lit: 0.1 };
}
const sapperFuse = (n) => { const q = (n + 1) / SAPPER.FUSE_N; const k = n % 2 ? 1 : -1; return { lean: -8 - 4 * k, head: 12 + 4 * k, jaw: 40 * q, legN: [18 + 4 * k, 4], legF: [-16 + 4 * k, -22], armN: [60 + 30 * q, 150 + 10 * k], armF: [70 + 30 * q, 150 - 10 * k], lit: q, look: -1, sway: -0.4 * k }; };
const SAPPER_POSE = { [SAPPER.IDLE]: { lean: -2, head: 6, jaw: 0, legN: [8, 0], legF: [-7, -10], armN: [18, 70], armF: [22, 72], look: -1, lit: 0.1 }, [SAPPER.STUN]: { ...DAZED, lit: 0.1 } };
const drawSapper = (ctx, f, kit) => soldier(ctx, kit.KF, f < SAPPER.RUN_N ? sapperRun(f) : f >= SAPPER.FUSE && f < SAPPER.STUN ? sapperFuse(f - SAPPER.FUSE) : SAPPER_POSE[f], SAPPER_KIT);

// ---- the pigeon: its feet point is under its letter, which it carries 12 px above it, as the crow does ---------------------------------------

export const PIGEON = { FLAP: 0, FLAP_N: 8, REAR: 8, DIVE: 9, DIVE_N: 3, STUN: 12, STUN_N: 4 };
const PIGEON_POSE = {
  [PIGEON.REAR]: { wing: [74, 96], tilt: 26, gape: 0.8, puff: 1 }, // it has been asked for a signature
  [PIGEON.DIVE]: { wing: [36, 10], fold: 0.8, tilt: -34, gape: 0.3 },
  [PIGEON.DIVE + 1]: { wing: [24, 0], fold: 0.9, tilt: -6, gape: 0.6 },
  [PIGEON.DIVE + 2]: { wing: [60, 74], fold: 0.3, tilt: 20 },
};
function drawPigeon(ctx, f, kit) {
  const spin = f - PIGEON.STUN;
  const ph = (f / PIGEON.FLAP_N) * TAU;
  const beat = Math.cos(ph);
  const pose = f < PIGEON.FLAP_N ? { wing: [18 + 54 * beat, 10 + 70 * Math.cos(ph - 0.7)], tilt: 4 } : spin >= 0 ? { out: true, wing: spin % 2 ? [40, -10] : [10, 50], fold: 0.4, tilt: -30 - spin * 30 } : PIGEON_POSE[f];
  ctx.translate(0, -15 - (f < PIGEON.FLAP_N ? 2 * beat : 0));
  pigeon(ctx, kit.KF, pose);
}

// ---- the cavalry, and at 1.4 times the size a champion ------------------------------------------------------------------------------------

export const CAVALRY = { WALK: 0, WALK_N: 8, IDLE: 8, WIND: 9, WIND_N: 3, CHARGE: 12, CHARGE_N: 4, SLAM: 16, SLAM_N: 2, STUN: 18 };
const CAVALRY_STEP = 15;
const CAVALRY_SIZE = 0.92;
const CAVALRY_STRIDE = 4 * CAVALRY_STEP * CAVALRY_SIZE;
function cavalryWalk(f) {
  const ph = (f / CAVALRY.WALK_N) * TAU;
  return { bob: 0, turn: -f * 22.5, footN: tread(ph, 0, CAVALRY_STEP, 9), footF: tread(ph + Math.PI, 12, CAVALRY_STEP, 9), nod: 2 * Math.sin(ph * 2), lean: 3 + 1.4 * Math.sin(ph * 2), lance: 56 + 2 * Math.sin(ph * 2), sway: 1.4 * Math.sin(ph) };
}
function cavalryCharge(f) {
  const ph = (f / CAVALRY.CHARGE_N) * TAU + 0.4;
  return { turn: -f * 45, tilt: f % 2 ? 1.5 : 0, footN: tread(ph, 6, 24, 14), footF: tread(ph + Math.PI, 20, 24, 14), nod: -6 + 3 * Math.cos(ph * 2), lean: 20, hand: [-18, -100], lance: -4 + 2 * Math.sin(ph * 2), sway: -5 + Math.sin(ph * 2), jaw: 20, dust: 1 };
}
const CAVALRY_POSE = {
  [CAVALRY.IDLE]: {},
  // it rears, with a certain amount of help
  [CAVALRY.WIND]: { tilt: 7, lean: -4, lance: 40, turn: 8, footN: [2, 0], footF: [22, 0], nod: 6, sway: 3, jaw: 8 },
  [CAVALRY.WIND + 1]: { tilt: 17, lean: -10, lance: 26, turn: 16, footN: [10, 0], footF: [32, 0], nod: 12, sway: 6, jaw: 22 },
  [CAVALRY.WIND + 2]: { tilt: 9, lean: 12, hand: [-14, -100], lance: 2, turn: 10, footN: [16, 0], footF: [34, 0], nod: -2, sway: 2, jaw: 26 },
  [CAVALRY.SLAM]: { tilt: -3, lean: 26, hand: [-26, -98], lance: -8, footN: [-10, 0], footF: [26, 0], nod: -12, sway: -8, jaw: 26, dust: 0.7 },
  [CAVALRY.SLAM + 1]: { tilt: -4, lean: 30, hand: [-28, -96], lance: -11, footN: [-12, 0], footF: [26, 0], nod: -14, sway: -9, jaw: 26, dust: 0.4 },
  [CAVALRY.STUN]: { x: 2, tilt: 0, lean: -16, hand: [-6, -84], lance: 76, footN: [-14, 0], footF: [26, 0], nod: -16, sway: 3, jaw: 18, out: true }, // it had said it did not do walls
};
const drawCavalry = (ctx, f, kit) => { ctx.scale(CAVALRY_SIZE, CAVALRY_SIZE); cavalry(ctx, kit.KBIG, f < CAVALRY.WALK_N ? cavalryWalk(f) : f >= CAVALRY.CHARGE && f < CAVALRY.SLAM ? cavalryCharge(f - CAVALRY.CHARGE) : CAVALRY_POSE[f]); };

// ---- the Bellfounder: one of him, and he cannot hear you ----------------------------------------------------------------------------------------

export const FOUNDER = { WALK: 0, WALK_N: 8, IDLE: 8, WIND: 10, WIND_N: 3, SWEEP: 13, SWEEP_N: 2, POUR: 15, POUR_N: 4, PEAL: 19, PEAL_N: 3, MUSTER: 22, MUSTER_N: 2, STUN: 24, STUN_N: 2 };
const FOUNDER_STEP = 16;
const FOUNDER_STRIDE = 4 * FOUNDER_STEP;
function founderWalk(f) { // nothing is spilt
  const ph = (f / FOUNDER.WALK_N) * TAU;
  const two = ph * 2;
  return { bob: 1.6 + 1.8 * Math.cos(two), lean: 4 + 1.4 * Math.sin(ph), footN: tread(ph, -14, FOUNDER_STEP, 9), footF: tread(ph + Math.PI, 16, FOUNDER_STEP, 9), ladle: [-40, -88 + 2 * Math.cos(two), 24 + 2 * Math.sin(two)], handF: [34 - 14 * Math.sin(ph), -88], ring: 4 * Math.sin(ph) };
}
const FOUNDER_POSE = {
  [FOUNDER.IDLE]: {},
  [FOUNDER.IDLE + 1]: { lean: -2, handF: [16, -182], head: [-6, 0], ring: 6, jaw: 14, ladle: [-40, -90, 24] }, // what?
  [FOUNDER.WIND]: { lean: -4, ladle: [-24, -100, 44], handF: [10, -92], ring: -4, jaw: 6 },
  [FOUNDER.WIND + 1]: { lean: -12, footN: [-28, 0], footF: [24, 0], ladle: [2, -122, 86], handF: [28, -118], ring: -9, jaw: 18 },
  [FOUNDER.WIND + 2]: { lean: -16, footN: [-32, 4], footF: [24, 0], ladle: [14, -132, 112], handF: [40, -124], ring: -12, jaw: 28 },
  [FOUNDER.SWEEP]: { x: -4, bob: 6, lean: 20, footN: [-36, 0], footF: [26, 0], ladle: [-58, -72, -8], handF: [-20, -76], ring: 16, jaw: 34 },
  [FOUNDER.SWEEP + 1]: { x: -6, bob: 8, lean: 26, footN: [-36, 0], footF: [26, 0], ladle: [-60, -58, -20], handF: [-24, -60], ring: 20, jaw: 28 },
  // lifts it, considers the angle, and lets it go
  [FOUNDER.POUR]: { lean: -6, ladle: [-38, -118, 14], handF: [-4, -122], ring: -5, jaw: 8 },
  [FOUNDER.POUR + 1]: { lean: -10, bob: -2, ladle: [-42, -138, 12], handF: [-6, -140], ring: -8, jaw: 16 },
  [FOUNDER.POUR + 2]: { lean: 8, bob: 3, footN: [-30, 0], ladle: [-46, -108, 4], handF: [-10, -112], full: 0.8, pour: true, ring: 8, jaw: 30 },
  [FOUNDER.POUR + 3]: { lean: 12, bob: 4, footN: [-30, 0], ladle: [-46, -100, 0], handF: [-12, -106], full: 0.35, pour: true, ring: 10, jaw: 22 },
  // conducts
  [FOUNDER.PEAL]: { lean: -4, bob: -3, ladle: [-34, -84, 40], handF: [44, -214], ring: -10, jaw: 24 },
  [FOUNDER.PEAL + 1]: { lean: 5, bob: 2, ladle: [-36, -86, 34], handF: [58, -170], ring: 14, jaw: 34 },
  [FOUNDER.PEAL + 2]: { lean: -7, bob: 2, ladle: [-32, -86, 38], handF: [20, -222], ring: -14, jaw: 34 },
  [FOUNDER.MUSTER]: { lean: 2, ladle: [-36, -82, 40], handF: [58, -148], small: true, ring: 0, jaw: 6 },
  [FOUNDER.MUSTER + 1]: { lean: -8, bob: -3, ladle: [-34, -82, 42], handF: [70, -212], small: true, ring: -8, jaw: 28 },
  // for the first time in his life he can hear something
  [FOUNDER.STUN]: { bob: 12, lean: 22, footN: [-26, 0], footF: [28, 0], ladle: [-50, -32, -14], full: 0, handF: [18, -60], head: [12, 4], ring: 18, jaw: 22, out: true },
  [FOUNDER.STUN + 1]: { bob: 12, lean: 20, footN: [-26, 0], footF: [28, 0], ladle: [-50, -32, -14], full: 0, handF: [18, -60], head: [8, 4], ring: -18, jaw: 26, out: true },
};
/** What he only ever does with his ladle, and what he does not do up on his hoist. */
const NEEDS_LADLE = [...Array(FOUNDER.WALK_N).keys(), FOUNDER.WIND, FOUNDER.WIND + 1, FOUNDER.WIND + 2, FOUNDER.SWEEP, FOUNDER.SWEEP + 1, FOUNDER.POUR, FOUNDER.POUR + 1, FOUNDER.POUR + 2, FOUNDER.POUR + 3, FOUNDER.MUSTER, FOUNDER.MUSTER + 1];
const drawFounder = (ctx, f, kit, bare) => bellfounder(ctx, kit.KBIG, { ...(f < FOUNDER.WALK_N ? founderWalk(f) : FOUNDER_POSE[f]), bare });
const founder = (name, bare) => ({ name, as: 'bellfounder', F: FOUNDER, stride: FOUNDER_STRIDE, box: [-190, -290, 150, 40], h: 218, w: 50, foot: 34, frames: 26, ...(bare && { spare: NEEDS_LADLE }), draw: (c, f, aim, kit) => drawFounder(c, f, kit, bare) });

// ---- the observation balloon, and whoever drew the short straw ----------------------------------------------------------------------

export const BALLOON = { DRIFT: 0, DRIFT_N: 4, HOLD: 4, DROP: 5, STUN: 6 };
const IN_BASKET = { legN: [4, -2], legF: [-4, -6] };
const balloonDrift = (f) => { const s = Math.sin((f / BALLOON.DRIFT_N) * TAU); return { list: 2.4 * s, man: { ...IN_BASKET, lean: 10, head: -6 + 4 * s, look: -1, armN: [64, 122], armF: [40, 70], tool: 152 }, near: glass }; };
const heldOut = (ctx, K) => { ctx.save(); ctx.rotate(Math.PI); ctx.translate(0, 8); sandbag(ctx, K); ctx.restore(); };
const BALLOON_POSE = {
  [BALLOON.HOLD]: { list: -5, holds: true, man: { ...IN_BASKET, lean: 24, head: 6, look: -1, jaw: 14, armN: [66, 74], armF: [30, 40], tool: 106 }, near: heldOut },
  [BALLOON.DROP]: { list: 5, holds: true, man: { ...IN_BASKET, lean: 20, head: 10, look: -1, jaw: 30, armN: [74, 86], armF: [20, 120], tool: 0 } }, // he watches it all the way
  [BALLOON.STUN]: { list: 11, sag: 0.8, man: { ...IN_BASKET, lean: -8, head: -16, jaw: 36, armN: [150, 176], armF: [130, 166], tool: 0 } },
};
const drawBalloon = (ctx, f, kit) => balloon(ctx, kit.KF, f < BALLOON.DRIFT_N ? balloonDrift(f) : BALLOON_POSE[f]);

// ---- the ballista, and the two it takes ---------------------------------------------------------------------------------------------

export const BALLISTA = { WALK: 0, WALK_N: 8, IDLE: 8, WIND: 9, WIND_N: 3, LOOSE: 12, STUN: 13 };
const HEAVE = { lean: 30, head: -20, jaw: 12, armN: [74, 86], armF: [66, 88] };
function ballistaWalk(f) {
  const ph = (f / BALLISTA.WALK_N) * TAU;
  return { spin: f / BALLISTA.WALK_N, aim: 6 + 2 * Math.sin(ph * 2), front: { ...walking(ph + 1, 14, 28, 34), lean: 18, head: -10, armN: [-20, 10], armF: [-34, -6], tool: 0 }, rear: { ...walking(ph, 14, 28, 34), ...HEAVE } };
}
const STANDS = { legN: [8, -2], legF: [-8, -12] };
/** `aim` degrees above level; the last of the three is him saying so. */
const ballistaWind = (n, aim) => ({ aim, crank: n * 0.33, drawn: 0.6 + 0.2 * n, front: { ...STANDS, lean: 6 + aim * 0.06, head: -aim * 0.4, look: n === 2 ? 1 : 0, jaw: n === 2 ? 30 : 4, armN: n === 2 ? [150, 172] : [50 + aim * 0.5, 92 + aim], armF: [-10, 40] }, rear: { ...STANDS, lean: n === 2 ? 14 : 18 - 10 * n, head: -8, jaw: 10, armN: [60 + 26 * n, 96 + 14 * n], armF: [50 - 20 * n, 88 - 16 * n] } });
const BALLISTA_POSE = {
  [BALLISTA.IDLE]: { aim: 4, front: { ...STANDS, lean: 2, head: 6, armN: [-10, 20], armF: [-6, 12] }, rear: { ...STANDS, lean: 8, head: 0, armN: [50, 100], armF: [30, 80] } },
  [BALLISTA.STUN]: { aim: -14, drawn: 0.2, loaded: false, front: { ...DAZED, tool: 0 }, rear: { ...DAZED, lean: -14 } },
};
const drawBallista = (ctx, f, aim, kit) => {
  const up = (aim / TAU) * 360;
  const n = f - BALLISTA.WIND;
  ballista(ctx, kit.KF, f < BALLISTA.WALK_N ? ballistaWalk(f) : n >= 0 && n < BALLISTA.WIND_N ? ballistaWind(n, up) : f === BALLISTA.LOOSE ? { ...ballistaWind(2, up), drawn: 0, loaded: false } : BALLISTA_POSE[f]);
};

// ---- all of them ---------------------------------------------------------------------------------------------------------------

const pikeman = (name, look, h) => ({ name, as: 'rusher', F: PIKEMAN, stride: 50, box: [-78, -116, 60, 10], h, w: 15, foot: 12, frames: 16, door: true, gear: [-13, -24, 0.9], draw: (c, f, aim, kit) => drawPikeman(c, f, look, kit) });
const quarter = (name, full) => ({ name, as: 'thief', F: QUARTER, stride: full ? 46 : 58, box: [-46, -92, 52, 12], h: 66, w: 16, foot: 13, frames: 15, gear: [-12, -24, 0.85], draw: (c, f, aim, kit) => drawQuarter(c, f, full, kit) });
/** Order matters: ARMY below numbers them, from wherever enemy-art.js puts the first. */
export const ARMY_ART = [
  pikeman('pikeman', 0, 66), pikeman('pikeman-washing', 1, 66), pikeman('pikeman-colours', 2, 68), pikeman('pikeman-mop', 3, 72),
  { name: 'orderly', as: 'shooter', F: ORDERLY, stride: 38, box: [-52, -96, 50, 12], h: 70, w: 16, foot: 13, frames: 16, gear: [-12, -22, 0.85], draw: drawOrderly },
  { name: 'drummer', as: 'support', F: DRUMMER, stride: 34, box: [-52, -106, 44, 12], h: 68, w: 18, foot: 13, frames: 16, gear: [-12, -22, 0.85], draw: drawDrummer },
  quarter('quartermaster', false), quarter('quartermaster-laden', true),
  { name: 'pigeon', as: 'flyer', F: PIGEON, box: [-44, -60, 44, 32], h: 36, w: 20, flies: true, frames: 16, gear: [-9, -8, 0.62], draw: (c, f, aim, kit) => drawPigeon(c, f, kit) },
  { name: 'sapper', as: 'burster', F: SAPPER, stride: 42, glow: '#ffb060', box: [-46, -96, 44, 12], h: 68, w: 20, foot: 14, frames: 14, gear: [-15, -22, 1], draw: (c, f, aim, kit) => drawSapper(c, f, kit) },
  { name: 'cavalry', as: 'brute', F: CAVALRY, stride: CAVALRY_STRIDE, box: [-160, -230, 102, 16], h: 158, w: 50, foot: 48, frames: 19, spare: [CAVALRY.SLAM, CAVALRY.SLAM + 1], gear: [-44, -58, 2.3], draw: (c, f, aim, kit) => drawCavalry(c, f, kit) },
  founder('bellfounder', false),
  { name: 'balloon', as: 'balloon', F: BALLOON, box: [-60, -150, 60, 8], h: 136, w: 36, flies: true, frames: 7, gear: [-12, -10, 0.9], draw: (c, f, aim, kit) => drawBalloon(c, f, kit) },
  { name: 'ballista', as: 'ballista', F: BALLISTA, stride: 40, box: [-72, -96, 82, 24], h: 74, w: 38, foot: 38, frames: 14, aimed: [BALLISTA.WIND, BALLISTA.LOOSE], gear: [-16, -26, 1.2], draw: drawBallista },
  founder('bellfounder-bare', true),
];
export const ARMY = { PIKEMAN: [0, 1, 2, 3], ORDERLY: 4, DRUMMER: 5, QUARTER: 6, QUARTER_LADEN: 7, PIGEON: 8, SAPPER: 9, CAVALRY: 10, FOUNDER: [11, 14], BALLOON: 12, BALLISTA: 13 };
