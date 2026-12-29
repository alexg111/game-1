// The Warren-folk, posed: the same job enemy-art.js does for the Risen, in the same way (see there for what an entry holds).
// Every pose is drawn facing LEFT with the middle of the feet at (0, 0). The figures themselves are in art/gob.js, art/warren.js,
// art/mover.js and art/pitboss.js. Whoever is up on the roof is painted hanging from it: the roof is as far above (0, 0) as the
// simulation's body is tall, whatever hangs down below that.

import { coat } from './art/coat.js';
import { apron, bottleEyes, brush, candleHat, coil, cup, eyeshade, flowerpot, fryingPan, gob, jellyMould, knobs, ladle, lampshade, mobCap, pickaxe, pillowcase, pinceNez, poker, rollingPin, sock, sockHat, teaCosy, umbrella, urn, waistcoat } from './art/gob.js';
import { mover } from './art/mover.js';
import { pitboss } from './art/pitboss.js';
import { batRider, boiler } from './art/warren.js';

const TAU = Math.PI * 2;

/** One foot of a walk, `ph` into its cycle: on the ground it goes back with the ground, then it is swung through. */
function tread(ph, at, step, high) {
  const t = ((ph / TAU) % 1 + 1) % 1;
  return t < 0.5 ? [at + step * (4 * t - 1), 0] : [at + step * Math.cos((t - 0.5) * TAU), high * Math.sin((t - 0.5) * TAU)];
}
/** Both legs of a run or a walk: how far the thigh swings, about what, and how much the knee folds. */
const stepping = (ph, mid, swing, fold) => {
  const leg = (p) => { const thigh = mid + swing * Math.sin(p); return [thigh, thigh - 8 - fold * Math.max(0, Math.cos(p)) ** 1.4]; };
  return { legN: leg(ph), legF: leg(ph + Math.PI) };
};

// Climbing out of the floor: the hands first, then the rest of it, which is wider.
const RISE = [
  { lean: 4, head: -18, jaw: 12, legN: [4, -6], legF: [-4, -14], armN: [160, 172], armF: [142, 166], tool: -30, ears: 30 },
  { lean: 20, head: -18, jaw: 8, legN: [34, -26], legF: [-10, -30], armN: [40, 20], armF: [62, 30], tool: -64, ears: 16 },
];
const DAZED = { lean: -8, head: 12, jaw: 26, legN: [13, -7], legF: [-15, -26], armN: [-16, 18], armF: [-28, -6], tool: -150, ears: 40, look: 1 };

// ---- the mob: four of them go round, as with the bone rabble ------------------------------------------------------

/** The first sixteen are as the bone rabble's (enemy-art.js); then up a wall, along the roof, and hanging from it by the hands. */
export const MOB = { RUN: 0, RUN_N: 8, IDLE: 8, WINDUP: 10, SWING: 11, HIT: 12, STUN: 13, RISE: 14, CLIMB: 16, CLIMB_N: 4, CLING: 20, CLING_N: 4, HANG: 24, HANG_N: 2 };

function mobRun(f) {
  const ph = (f / MOB.RUN_N) * TAU;
  const s = Math.sin(ph);
  return { ...stepping(ph, 7, 38, 54), lean: 22 + 3 * Math.sin(ph * 2), head: -8, jaw: 8 + 10 * Math.abs(s), armN: [118 + 10 * s, 148 + 16 * Math.sin(ph + 0.6)], armF: [48 - 18 * s, 94 - 14 * s], tool: -18 + 8 * s, ears: 6 + 14 * Math.sin(ph * 2 - 1), sway: 1 + Math.sin(ph * 2 - 1.4) };
}
/** Hand over hand up a wall, with its feet on it. */
function mobClimb(f) {
  const s = f % 2 ? 0 : f ? -1 : 1;
  return { lean: 8, head: -16, jaw: 6, look: 1, legN: [46 + 30 * s, -24 + 12 * s], legF: [46 - 30 * s, -24 - 12 * s], armN: [142 + 26 * s, 166], armF: [142 - 26 * s, 166], ears: 34, tool: 160 };
}
/** Along the roof the same way, everything else trailing. */
function mobCling(f) {
  const ph = (f / MOB.CLING_N) * TAU;
  const s = Math.sin(ph);
  return { hang: true, lean: 24 + 5 * Math.cos(ph), head: 10, jaw: 5, look: -0.6, legN: [58 + 14 * s, -6 + 10 * s], legF: [34 - 16 * s, -34 - 10 * s], armN: [164 + 32 * s, 180 + 12 * s], armF: [186 - 32 * s, 180 - 12 * s], ears: 24 + 8 * Math.cos(ph * 2) };
}
const MOB_POSE = {
  [MOB.IDLE]: { lean: 10, head: 4, jaw: 4, legN: [10, -6], legF: [-8, -14], armN: [14, 40], armF: [-6, 20], tool: -104 },
  [MOB.IDLE + 1]: { lean: 8, head: -12, jaw: 12, look: 1, legN: [10, -6], legF: [-8, -14], armN: [40, 150], armF: [-6, 20], tool: 172, ears: -6 }, // has a good sniff
  [MOB.WINDUP]: { lean: -6, head: -10, jaw: 30, legN: [16, -8], legF: [-18, -30], armN: [164, 206], armF: [20, 70], tool: -50, ears: -4 },
  [MOB.SWING]: { lean: 24, head: 4, jaw: 32, legN: [40, 14], legF: [-30, -38], armN: [62, 96], armF: [70, 118], tool: 24, ears: 24 },
  [MOB.HIT]: { lean: 30, head: 4, jaw: 36, legN: [44, 18], legF: [-32, -42], armN: [28, 66], armF: [58, 100], tool: 64, ears: 34 },
  [MOB.STUN]: DAZED,
  [MOB.RISE]: RISE[0],
  [MOB.RISE + 1]: RISE[1],
  // it looks down, picks its moment, and looks pleased about it
  [MOB.HANG]: { hang: true, lean: 2, head: 20, jaw: 18, look: -1, legN: [16, -18], legF: [-12, -34], armN: [174, 182], armF: [186, 178], ears: 34 },
  [MOB.HANG + 1]: { hang: true, lean: -4, head: 22, jaw: 34, look: -1, legN: [34, 6], legF: [4, -20], armN: [178, 186], armF: [182, 176], ears: 44 },
};
const MOB_KIT = [
  { hat: teaCosy, near: rollingPin, cloth: '#6d7f8e', sock: '#a8493a', seed: 3 },
  { hat: lampshade, near: umbrella, cloth: '#7a6a4a', stripe: '#a3553f', seed: 5 },
  { hat: jellyMould, near: fryingPan, cloth: '#5f7a5c', sock: '#7d8fae', seed: 8 },
  { hat: sockHat('#a8674a'), near: poker, cloth: '#7d5f78', stripe: '#c2a75c', seed: 11 },
];
function drawMob(ctx, f, look, kit) {
  const pose = f < MOB.RUN_N ? mobRun(f) : f >= MOB.CLING && f < MOB.HANG ? mobCling(f - MOB.CLING) : f >= MOB.CLIMB && f < MOB.CLING ? mobClimb(f - MOB.CLIMB) : MOB_POSE[f];
  gob(ctx, kit.KF, pose, f >= MOB.CLIMB ? { ...MOB_KIT[look], near: null, back: stowed(MOB_KIT[look].near) } : MOB_KIT[look]); // it needs both hands: whatever it hits people with goes down its back
}
const stowed = (tool) => (c, K) => { c.save(); c.translate(5, -4); c.rotate(-0.34); tool(c, K); c.restore(); };

// ---- the sock slinger -------------------------------------------------------------------------------------------------

export const SLINGER = { WALK: 0, WALK_N: 8, IDLE: 8, DRAW1: 10, DRAW2: 11, LOOSE: 12, STUN: 13, RISE: 14 };
const SLINGER_KIT = { hat: flowerpot, near: sock(), front: knobs, cloth: '#8a7350', seed: 4 };
const EMPTY = { ...SLINGER_KIT, near: sock(false) };
function slingerWalk(f) {
  const ph = (f / SLINGER.WALK_N) * TAU;
  const s = Math.sin(ph);
  return { ...stepping(ph, 5, 24, 40), lean: 12 + 2 * Math.sin(ph * 2), head: -2, jaw: 4, armN: [22 + 8 * s, 60 + 8 * s], armF: [-8 - 18 * s, 18 - 14 * s], tool: 112 + 10 * s, ears: 8 + 6 * Math.sin(ph * 2 - 1), sway: 0.6 * s };
}
const SLINGER_POSE = {
  [SLINGER.IDLE]: { lean: 9, head: 2, jaw: 3, legN: [9, -4], legF: [-9, -13], armN: [28, 66], armF: [-6, 20], tool: 114 },
  [SLINGER.IDLE + 1]: { lean: 7, head: -6, jaw: 6, look: 1, legN: [9, -4], legF: [-9, -13], armN: [40, 108], armF: [50, 100], tool: 72 }, // sees what is in it
  [SLINGER.DRAW1]: { lean: -2, head: -4, jaw: 6, legN: [28, -6], legF: [-22, -36], armN: [96, 160], armF: [66, 80], tool: 30, ears: -4 },
  [SLINGER.DRAW2]: { lean: -6, head: -6, jaw: 14, legN: [32, -4], legF: [-24, -38], armN: [150, 196], armF: [74, 86], tool: -72, ears: -8 },
  [SLINGER.LOOSE]: { lean: 20, head: 0, jaw: 28, legN: [42, 12], legF: [-30, -40], armN: [92, 94], armF: [-20, 20], tool: 184, ears: 30 },
  [SLINGER.STUN]: { ...DAZED, tool: 170 },
  [SLINGER.RISE]: { ...RISE[0], tool: 160 },
  [SLINGER.RISE + 1]: RISE[1],
};
const drawSlinger = (ctx, f, aim, kit) => gob(ctx, kit.KF, f < SLINGER.WALK_N ? slingerWalk(f) : SLINGER_POSE[f], f === SLINGER.LOOSE ? EMPTY : SLINGER_KIT);

// ---- the tea gob, who sees to everybody ---------------------------------------------------------------------------------

export const TEA = { WALK: 0, WALK_N: 8, IDLE: 8, READ: 10, CALL: 12, STUN: 13, RISE: 14 };
const TEA_KIT = { hat: mobCap, back: urn, front: apron, near: ladle, far: cup, cloth: '#7f5a68', seed: 6 };
function teaWalk(f) {
  const ph = (f / TEA.WALK_N) * TAU;
  const s = Math.sin(ph);
  return { ...stepping(ph, 4, 19, 34), lean: 9 + 2 * Math.sin(ph), head: -2, jaw: 4, armN: [12 - 14 * s, 34 - 10 * s], armF: [44 + 2 * s, 88 + 2 * s], tool: -14, ears: 10 + 5 * Math.sin(ph * 2), steam: 0.2 + 0.2 * Math.abs(s), sway: s };
}
const TEA_POSE = {
  [TEA.IDLE]: { lean: 7, head: 4, jaw: 4, legN: [8, -4], legF: [-7, -10], armN: [12, 34], armF: [44, 88], tool: -14, steam: 0.2 },
  [TEA.IDLE + 1]: { lean: 7, head: 10, jaw: 10, legN: [8, -4], legF: [-7, -10], armN: [60, 122], armF: [52, 100], tool: 120, steam: 0.4 }, // stirs it
  [TEA.READ]: { lean: 0, head: -4, jaw: 10, legN: [10, -2], legF: [-10, -14], armN: [96, 160], armF: [52, 92], tool: 20, steam: 0.6, ears: 0 }, // bangs on the urn
  [TEA.READ + 1]: { lean: -4, head: -10, jaw: 36, legN: [10, -2], legF: [-11, -16], armN: [128, 190], armF: [66, 96], tool: 6, steam: 1, ears: -6 },
  [TEA.CALL]: { lean: 14, head: 0, jaw: 40, legN: [18, 2], legF: [-14, -22], armN: [30, 70], armF: [78, 92], tool: -20, steam: 1, ears: 20 }, // there you are, dear
  [TEA.STUN]: { ...DAZED, armF: [30, 80] },
  [TEA.RISE]: RISE[0],
  [TEA.RISE + 1]: RISE[1],
};
const drawTea = (ctx, f, aim, kit) => gob(ctx, kit.KF, f < TEA.WALK_N ? teaWalk(f) : TEA_POSE[f], TEA_KIT);

// ---- the tallyman, with his pillowcase empty or with something in it --------------------------------------------------------

export const TALLY = { RUN: 0, RUN_N: 8, IDLE: 8, DIG: 10, DIG_N: 2, STUN: 12, RISE: 13 };
const HELD = [48, 186]; // the far arm, with the neck of the pillowcase at the shoulder
const tallyKit = (full) => ({ hat: eyeshade, face: pinceNez, back: pillowcase(full), front: waistcoat, near: brush, cloth: '#b9b19c', seed: 9 });
const TALLY_KITS = [tallyKit(false), tallyKit(true)];
function tallyRun(f, full) {
  const ph = (f / TALLY.RUN_N) * TAU;
  const s = Math.sin(ph);
  return { ...stepping(ph, 9, full ? 28 : 38, 56), lean: (full ? 28 : 24) + 2.5 * Math.sin(ph * 2), head: -12, jaw: full ? 18 : 6, armN: full ? [30 - 26 * s, 84 - 20 * s] : [54 - 8 * s, 98 - 6 * s], armF: HELD, tool: -64, swing: 0.08 + 0.12 * Math.sin(ph * 2 - 0.7), ears: 14 + 12 * Math.sin(ph * 2 - 1) };
}
const TALLY_POSE = {
  [TALLY.IDLE]: { lean: 15, head: -4, jaw: 4, legN: [12, -10], legF: [-6, -22], armN: [38, 90], armF: HELD, tool: -62 },
  [TALLY.IDLE + 1]: { lean: 13, head: -18, jaw: 8, look: 1, legN: [12, -10], legF: [-6, -22], armN: [52, 150], armF: HELD, tool: -40, swing: 0.06, ears: -14 }, // was that a coin?
  [TALLY.DIG]: { lean: 50, head: -30, jaw: 10, legN: [34, -30], legF: [2, -40], armN: [30, -6], armF: [44, 60], tool: 170, swing: -0.4 },
  [TALLY.DIG + 1]: { lean: 44, head: -24, jaw: 14, legN: [34, -30], legF: [2, -40], armN: [66, 34], armF: [16, 6], tool: 150, swing: -0.3 },
  [TALLY.STUN]: { ...DAZED, armF: HELD, swing: 0.2 },
  [TALLY.RISE]: { ...RISE[0], armF: HELD },
  [TALLY.RISE + 1]: { ...RISE[1], armF: HELD },
};
const drawTally = (ctx, f, full, kit) => gob(ctx, kit.KF, f < TALLY.RUN_N ? tallyRun(f, full) : TALLY_POSE[f], TALLY_KITS[full ? 1 : 0]);

// ---- the bat rider: its feet point is under the bat, whose body floats 12 px above it, as the crow's does ---------------------

export const BAT = { FLAP: 0, FLAP_N: 8, REAR: 8, DIVE: 9, DIVE_N: 3, STUN: 12, STUN_N: 4 };
function batFlap(f) {
  const ph = (f / BAT.FLAP_N) * TAU;
  const root = 14 + 56 * Math.cos(ph);
  return { wing: [root, root + 46 * Math.sin(ph)], fold: 0.4 * Math.max(0, -Math.sin(ph)), tilt: 3 - 5 * Math.sin(ph), rise: 2.4 * Math.cos(ph), wave: Math.sin(ph) * 1.4 };
}
const BAT_POSE = {
  [BAT.REAR]: { wing: [70, 84], tilt: 26, gape: 1, rise: 0, wave: 1 },
  [BAT.DIVE]: { wing: [44, 40], fold: 0.95, tilt: -36, rise: 0, wave: -1.4 },
  [BAT.DIVE + 1]: { wing: [30, 44], fold: 0.55, tilt: -6, gape: 0.7, rise: 0, wave: 1.4 },
  [BAT.DIVE + 2]: { wing: [56, 70], fold: 0.2, tilt: 24, rise: 0, wave: -1 },
};
function drawBat(ctx, f, kit) {
  const spin = f - BAT.STUN;
  const pose = f < BAT.FLAP_N ? batFlap(f) : spin >= 0 ? { wing: spin % 2 ? [-38, -12] : [52, 20], fold: 0.35, tilt: -24 - spin * 90, gape: 0.6, out: true, rise: 0 } : BAT_POSE[f];
  ctx.translate(0, -11 + pose.rise);
  ctx.scale(1.12, 1.12);
  batRider(ctx, kit.KF, pose);
}

// ---- the boiler gob, coming along nicely ------------------------------------------------------------------------------------

export const BOILER = { RUN: 0, RUN_N: 8, IDLE: 8, FUSE: 9, FUSE_N: 4, STUN: 13 };
function boilerRun(f) {
  const ph = (f / BOILER.RUN_N) * TAU;
  const s = Math.sin(ph);
  return { bob: 1.4 * Math.cos(ph * 2), lean: 8 + 4 * Math.sin(ph + 0.5), footN: tread(ph, -3, 10, 6), footF: tread(ph + Math.PI, 3, 10, 6), armN: [40 + 24 * s, 90 + 16 * s], armF: [60 - 24 * s, 108 - 16 * s], puff: f % 3, lid: 0.5 + 0.5 * Math.cos(ph * 2 - 1), ears: 12 + 8 * s, jaw: 8 };
}
const boilerFuse = (n) => { const q = (n + 1) / BOILER.FUSE_N; const k = n % 2 ? 1 : -1; return { heat: q, puff: n + 1, bob: -1 - q, lean: 2 * k, lid: 1 + 7 * q, jaw: 20 + 20 * q, ears: -10 - 14 * q, armN: [-104 - 8 * k, -140 + 8 * k], armF: [118 - 8 * k, 146 + 8 * k] }; };
const BOILER_POSE = { [BOILER.IDLE]: {}, [BOILER.STUN]: { lean: -9, bob: 1, armN: [16, 34], armF: [-6, 12], footN: [-6, 0], footF: [7, 0], lid: 1.4, jaw: 22, ears: 40 } };
const drawBoiler = (ctx, f, kit) => boiler(ctx, kit.KF, f < BOILER.RUN_N ? boilerRun(f) : f >= BOILER.FUSE && f < BOILER.STUN ? boilerFuse(f - BOILER.FUSE) : BOILER_POSE[f]);

// ---- the furniture mover, and at 1.4 times the size a champion --------------------------------------------------------------

export const MOVER = { WALK: 0, WALK_N: 8, IDLE: 8, WIND: 9, WIND_N: 3, CHARGE: 12, CHARGE_N: 4, SLAM: 16, SLAM_N: 2, STUN: 18 };
const MOVER_SIZE = 0.94;
const MOVER_STEP = 16;
export const MOVER_STRIDE = 4 * MOVER_STEP * MOVER_SIZE;
function moverWalk(f) {
  const ph = (f / MOVER.WALK_N) * TAU;
  const two = ph * 2;
  return { bob: 2 + 2.2 * Math.cos(two), lean: 19 + 2 * Math.sin(ph + 0.4), footN: tread(ph, -12, MOVER_STEP, 9), footF: tread(ph + Math.PI, 16, MOVER_STEP, 9), ward: [38 + 1.5 * Math.sin(ph), -112 + 2.6 * Math.cos(two - 0.8), 12 + 3 * Math.sin(ph - 0.7)], handN: [20 + 2 * Math.sin(ph), -62 + 2 * Math.cos(two - 0.6)], handF: [42, -56 + 2 * Math.cos(two - 0.6)], head: [6 + 2 * Math.sin(ph), 0.8 * Math.cos(two - 0.6)], sway: 2 - 3 * Math.sin(ph), ears: 14 + 6 * Math.cos(two - 1) };
}
function moverCharge(f) {
  const ph = (f / MOVER.CHARGE_N) * TAU + 0.4;
  const two = ph * 2;
  return { x: -2, bob: 5 + 3 * Math.cos(two), lean: 30, footN: tread(ph, -8, 30, 17), footF: tread(ph + Math.PI, 20, 30, 17), front: true, ward: [-70, -80 + 2.6 * Math.cos(two - 1), -8 + 2 * Math.sin(ph)], handN: [-46, -74 + 2 * Math.cos(two - 1)], handF: [-44, -104 + 2 * Math.cos(two - 1)], head: [-16, 0], jaw: 26, sway: 14 + 4 * Math.sin(two), ears: 40 + 8 * Math.sin(two) };
}
const MOVER_POSE = {
  [MOVER.IDLE]: {},
  // off the back, over the top, and round to the front: mind your backs
  [MOVER.WIND]: { lean: 6, bob: 3, ward: [36, -128, 30], handN: [6, -98], handF: [40, -84], head: [2, 0], jaw: 14 },
  [MOVER.WIND + 1]: { lean: -4, bob: 0, front: true, ward: [6, -158, -48], handN: [-26, -140], handF: [34, -150], head: [-8, 0], jaw: 26, ears: 0 },
  [MOVER.WIND + 2]: { lean: 8, bob: 6, footN: [-26, 0], footF: [30, 0], front: true, ward: [-60, -92, -14], handN: [-36, -84], handF: [-32, -112], head: [-10, 0], jaw: 34, ears: -8 },
  [MOVER.SLAM]: { lean: 26, bob: 6, footN: [-30, 0], footF: [30, 0], front: true, ward: [-78, -66, -20], handN: [-52, -70], handF: [-46, -92], head: [-12, 0], jaw: 30 },
  [MOVER.SLAM + 1]: { lean: 32, bob: 9, footN: [-32, 0], footF: [30, 0], front: true, ward: [-84, -60, -30], handN: [-56, -62], handF: [-50, -84], head: [-14, 2], jaw: 34 },
  // puts it down for a minute
  [MOVER.STUN]: { x: 8, bob: 14, lean: 20, footN: [-14, 0], footF: [28, 0], front: true, ward: [-46, -62, 4], handN: [-26, -100], handF: [-18, -106], head: [18, 4], jaw: 26, ears: 36 },
};
function drawMover(ctx, f, kit) {
  ctx.scale(MOVER_SIZE, MOVER_SIZE);
  mover(ctx, kit.KBIG, f < MOVER.WALK_N ? moverWalk(f) : f >= MOVER.CHARGE && f < MOVER.SLAM ? moverCharge(f - MOVER.CHARGE) : MOVER_POSE[f]);
}

// ---- the Pit Boss: one of him, which is held to be enough --------------------------------------------------------------------

export const PIT = { WALK: 0, WALK_N: 8, IDLE: 8, WIND: 10, WIND_N: 3, SLAM: 13, SLAM_N: 2, CART: 15, CART_N: 2, WHISTLE: 17, WHISTLE_N: 2, CROUCH: 19, LEAP: 20, CLING: 21, CLING_N: 4, HANG: 25, HANG_N: 2, DROP: 27, STUN: 28, WRENCH: 29, WRENCH_N: 2 };
const PIT_STEP = 13;
export const PIT_STRIDE = 4 * PIT_STEP;
const PIT_H = 124; // how tall the simulation has him: the roof is this far above his feet when he is on it
function pitWalk(f) { // he strolls
  const ph = (f / PIT.WALK_N) * TAU;
  const two = ph * 2;
  return { bob: 1.6 + 1.8 * Math.cos(two), lean: -5 + 2 * Math.sin(ph), footN: tread(ph, -11, PIT_STEP, 7), footF: tread(ph + Math.PI, 12, PIT_STEP, 7), handN: [-28 + 2 * Math.sin(ph), -84 + 1.6 * Math.cos(two)], handF: [36 - 10 * Math.sin(ph), -74], prop: 38 + 3 * Math.sin(ph - 0.7), belly: [2 * Math.sin(ph - 0.8), 2 * Math.cos(two - 1.1)], sway: -4 * Math.sin(ph), ears: 8 + 5 * Math.cos(two - 1) };
}
function pitCling(f) { // hand over hand, everything below the shoulders disapproving
  const ph = (f / PIT.CLING_N) * TAU;
  const s = Math.sin(ph);
  const y = 56; // px he hangs lower than he stands
  return { up: 1, bob: y, lean: 10 + 4 * Math.cos(ph), prop: null, handN: [-30 - 16 * s, -PIT_H + 14], handF: [22 + 16 * s, -PIT_H + 14], footN: [-14 + 10 * s, -y + 2 - 8 * s], footF: [22 - 8 * s, -y + 8 + 8 * s], head: [6, 0], jaw: 10, ears: 20 + 8 * Math.cos(ph * 2), belly: [3 * s, 2], sway: 6 * s };
}
const PIT_POSE = {
  [PIT.IDLE]: {},
  [PIT.IDLE + 1]: { head: [12, 1], lean: -2, handF: [2, -92], jaw: 3 }, // looks at his watch
  // up it goes
  [PIT.WIND]: { lean: -6, handN: [-22, -112], prop: 20, both: true, jaw: 14, belly: [-1, -1] },
  [PIT.WIND + 1]: { lean: -11, handN: [6, -150], prop: 30, both: true, jaw: 26, footN: [-24, 0], footF: [22, 0], belly: [-3, -3], ears: 0 },
  [PIT.WIND + 2]: { lean: -14, handN: [18, -164], prop: 46, both: true, jaw: 34, footN: [-28, 4], footF: [22, 0], belly: [-4, -4], ears: -8 },
  // and down it comes
  [PIT.SLAM]: { x: -4, bob: 5, lean: 18, handN: [-56, -92], prop: -78, both: true, jaw: 32, footN: [-32, 0], footF: [26, 0], belly: [-4, 3], sway: 10, ears: 30 },
  [PIT.SLAM + 1]: { x: -6, bob: 9, lean: 27, handN: [-60, -58], prop: -104, both: true, jaw: 26, footN: [-34, 0], footF: [26, 0], belly: [-3, 5], sway: 6, ears: 38 },
  // a cart, encouraged with the foot
  [PIT.CART]: { x: 5, lean: -10, footN: [2, 22], footF: [14, 0], handN: [-24, -92], prop: 48, handF: [46, -92], jaw: 14, belly: [2, -2], sway: 5 },
  [PIT.CART + 1]: { x: 0, lean: -16, footN: [-46, 20], footF: [12, 0], handN: [-20, -96], prop: 56, handF: [50, -84], jaw: 28, belly: [-5, -2], sway: 9, ears: 26 },
  // one long blast
  [PIT.WHISTLE]: { whistle: true, prop: null, handN: [-34, -128], handF: [50, -104], head: [-8, 0], belly: [-5, -3], ears: 0 },
  [PIT.WHISTLE + 1]: { whistle: true, prop: null, lean: -8, bob: 2, handN: [-33, -130], handF: [54, -138], head: [-12, 0], belly: [-7, -4], ears: -12 },
  [PIT.CROUCH]: { bob: 22, lean: 14, prop: null, handN: [-32, -58], handF: [40, -56], footN: [-24, 0], footF: [24, 0], jaw: 10, belly: [0, 6], look: 1, head: [-12, 0] },
  [PIT.LEAP]: { up: 1, bob: 4, lean: -2, prop: null, handN: [-28, -196], handF: [28, -198], footN: [-14, 14], footF: [16, 22], jaw: 24, look: 1, ears: 44, sway: 2 },
  // he looks down. He does not hurry
  [PIT.HANG]: { up: 1, bob: 56, lean: 0, prop: null, handN: [-27, -PIT_H + 14], handF: [27, -PIT_H + 14], footN: [-16, -52], footF: [14, -46], head: [18, 0], jaw: 16, look: -1, ears: 22 },
  [PIT.HANG + 1]: { up: 1, bob: 58, lean: 3, prop: null, handN: [-27, -PIT_H + 14], handF: [27, -PIT_H + 14], footN: [-20, -46], footF: [18, -40], head: [20, 0], jaw: 30, look: -1, ears: 34, belly: [0, 4] },
  [PIT.DROP]: { up: 1, bob: 6, lean: -10, prop: null, handN: [-46, -176], handF: [48, -176], footN: [-38, 24], footF: [-6, 30], jaw: 36, ears: -40, belly: [0, -8], sway: -4 }, // sitting down, mostly
  [PIT.STUN]: { bob: 26, lean: 8, prop: null, footN: [-40, 0], footF: [30, 0], handN: [-20, -22], handF: [40, -18], head: [16, 3], jaw: 24, ears: 40, belly: [0, 6] },
  // both arms round it, and then his back into it
  [PIT.WRENCH]: { bob: 9, lean: 6, handN: [-34, -52], prop: 0, both: true, jaw: 12, footN: [-26, 0], footF: [24, 0], belly: [2, 3], ears: 4 },
  [PIT.WRENCH + 1]: { bob: 3, lean: -9, handN: [-32, -62], prop: 7, both: true, jaw: 30, footN: [-32, 0], footF: [26, 0], belly: [3, -1], ears: -10, sway: -3, look: 1 },
};
/** What he only ever does with one in his hands. */
const NEEDS_PROP = [PIT.WIND, PIT.WIND + 1, PIT.WIND + 2, PIT.SLAM, PIT.SLAM + 1, PIT.WRENCH, PIT.WRENCH + 1];
/** `empty`: the prop is broken, and he has not found another. */
const drawPitBoss = (ctx, f, kit, empty) => pitboss(ctx, kit.KBIG, { ...(f < PIT.WALK_N ? pitWalk(f) : f >= PIT.CLING && f < PIT.HANG ? pitCling(f - PIT.CLING) : PIT_POSE[f]), ...(empty && { prop: null }) });

// ---- the short cut: the same poses as the mob's, with a candle on his head and a pick --------------------------------------------

const MOLE_KIT = { hat: candleHat, face: bottleEyes, near: pickaxe, back: coil, cloth: '#5c5648', stripe: '#8a7a55', seed: 13 };
const MOLE_CLIMBING = { ...MOLE_KIT, near: null, back: stowed(pickaxe) }; // he needs both hands, too
const drawMole = (ctx, f, kit) => {
  if (f >= MOB.CLIMB) { gob(ctx, kit.KF, mobClimb(f - MOB.CLIMB), MOLE_CLIMBING); return; }
  gob(ctx, kit.KF, f < MOB.RUN_N ? { ...mobRun(f), tool: 6 + 6 * Math.sin((f / MOB.RUN_N) * TAU) } : f === MOB.STUN ? { ...DAZED, armN: [30, 118], armF: [50, 140], tool: 62, lean: 6 } : f === MOB.IDLE ? { ...MOB_POSE[f], armN: [14, 60], tool: 6 } : MOB_POSE[f], MOLE_KIT);
};

// ---- the ordinary gentleman ---------------------------------------------------------------------------------------------------

export const COAT = { WALK: 0, WALK_N: 8, IDLE: 8, WIND: 10, WIND_N: 2, SWING: 12, SWING_N: 2, STUN: 14, RISE: 15 };
function coatWalk(f) {
  const ph = (f / COAT.WALK_N) * TAU;
  const s = Math.sin(ph);
  return { footN: tread(ph, -3, 9, 6), footF: tread(ph + Math.PI, 3, 9, 6), bob: 1.4 * Math.abs(Math.cos(ph)), lean: 3 + 4 * s, mid: 3 - 9 * Math.sin(ph - 0.7), top: 8 * Math.sin(ph - 1.4), sway: 2 * Math.sin(ph + 2), armN: [2 + 16 * s, 30 + 14 * s], armF: [-6 - 16 * s, 12 - 12 * s], tool: -16 - 14 * s, ears: 4 + 8 * Math.sin(ph * 2) };
}
const FLAT = { footN: [-6, 0], footF: [5, 0] };
const COAT_POSE = {
  [COAT.IDLE]: { ...FLAT, lean: 2, mid: 2, armN: [2, 46], armF: [-6, 6], tool: -40 },
  [COAT.IDLE + 1]: { ...FLAT, lean: 3, mid: -7, top: 12, armN: [70, 156], armF: [-6, 6], tool: 30, jaw: 8, look: 1, peep: 0, ears: -8 }, // consults a watch he has not got
  [COAT.WIND]: { ...FLAT, lean: -3, mid: -8, top: 2, armN: [120, 170], armF: [40, 80], tool: 24, jaw: 14, sway: -2 },
  [COAT.WIND + 1]: { ...FLAT, lean: -6, mid: -14, top: -4, armN: [150, 214], armF: [60, 96], tool: 34, jaw: 30, sway: -4, ears: -10 },
  [COAT.SWING]: { footN: [-16, 0], footF: [12, 0], bob: -3, lean: 14, mid: 14, top: 4, armN: [92, 94], armF: [-30, 10], tool: -4, jaw: 36, sway: 5, ears: 30 },
  [COAT.SWING + 1]: { footN: [-16, 0], footF: [12, 0], bob: -4, lean: 17, mid: 18, top: 8, armN: [80, 76], armF: [-40, 0], tool: 6, jaw: 26, sway: 6, ears: 36 },
  [COAT.STUN]: { footN: [-9, 0], footF: [8, 0], lean: -12, mid: 26, top: -34, armN: [-24, 10], armF: [30, 60], tool: 20, jaw: 26, look: 1, sway: 3, ears: 40 }, // nobody is in charge
  [COAT.RISE]: { ...FLAT, lean: 12, mid: -18, top: 14, armN: [50, 80], armF: [30, 60], tool: 100, jaw: 16, ears: 20 },
};
COAT_POSE[COAT.RISE + 1] = COAT_POSE[COAT.IDLE];
const drawCoat = (ctx, f, kit) => coat(ctx, kit.KF, f < COAT.WALK_N ? coatWalk(f) : COAT_POSE[f]);

// ---- all of them ---------------------------------------------------------------------------------------------------------------

const mob = (name, look, h) => ({ name, as: 'rusher', F: MOB, stride: 40, box: [-46, -88, 38, 26], h, w: 15, foot: 12, frames: 26, gear: [-13, -20, 0.9], draw: (c, f, aim, kit) => drawMob(c, f, look, kit) });
const tally = (name, full) => ({ name, as: 'thief', F: TALLY, stride: full ? 40 : 52, box: [-40, -78, 50, 12], h: 56, w: 16, foot: 13, frames: 15, gear: [-12, -20, 0.85], draw: (c, f, aim, kit) => drawTally(c, f, full, kit) });
const pitBoss = (name, empty) => ({ name, as: 'pitboss', F: PIT, stride: PIT_STRIDE, box: [-170, -270, 120, 70], h: 178, w: 46, foot: 34, frames: 31, ...(empty && { spare: NEEDS_PROP }), draw: (c, f, aim, kit) => drawPitBoss(c, f, kit, empty) });
/** Order matters: WARREN below numbers them, from wherever enemy-art.js puts the first. */
export const WARREN_ART = [
  mob('mob-cosy', 0, 62), mob('mob-shade', 1, 60), mob('mob-mould', 2, 60), mob('mob-sock', 3, 57),
  { name: 'slinger', as: 'shooter', F: SLINGER, stride: 34, box: [-50, -92, 44, 12], h: 66, w: 15, foot: 12, frames: 16, gear: [-12, -20, 0.85], draw: drawSlinger },
  { name: 'batrider', as: 'flyer', F: BAT, box: [-44, -58, 44, 32], h: 34, w: 19, flies: true, frames: 16, gear: [-9, -4, 0.62], draw: (c, f, aim, kit) => drawBat(c, f, kit) },
  { name: 'boiler', as: 'burster', F: BOILER, stride: 40, glow: '#ff9a4a', box: [-44, -90, 46, 10], h: 68, w: 20, foot: 14, frames: 14, gear: [-17, -25, 1], draw: (c, f, aim, kit) => drawBoiler(c, f, kit) },
  { name: 'mover', as: 'brute', F: MOVER, stride: MOVER_STRIDE, box: [-150, -236, 100, 14], h: 168, w: 50, foot: 40, frames: 19, spare: [MOVER.SLAM, MOVER.SLAM + 1], gear: [-46, -56, 2.3], draw: (c, f, aim, kit) => drawMover(c, f, kit) },
  { name: 'teagob', as: 'support', F: TEA, stride: 28, box: [-44, -86, 44, 12], h: 62, w: 18, foot: 13, frames: 16, gear: [-12, -20, 0.85], draw: drawTea },
  tally('tally', false), tally('tally-laden', true),
  pitBoss('pitboss'),
  { name: 'mole', as: 'mole', F: MOB, stride: 38, box: [-46, -96, 44, 12], h: 60, w: 16, foot: 13, frames: 20, gear: [-12, -20, 0.9], draw: (c, f, aim, kit) => drawMole(c, f, kit) },
  { name: 'coat', as: 'coat', F: COAT, stride: 42, box: [-104, -156, 60, 12], h: 108, w: 19, foot: 16, frames: 17, gear: [-14, -44, 1.1], draw: (c, f, aim, kit) => drawCoat(c, f, kit) },
  pitBoss('pitboss-empty-handed', true),
];
export const WARREN = { MOB: [0, 1, 2, 3], SLINGER: 4, BAT: 5, BOILER: 6, MOVER: 7, TEA: 8, TALLY: 9, TALLY_LADEN: 10, PITBOSS: [11, 14], MOLE: 12, COAT: 13 };
