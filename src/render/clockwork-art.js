// The Clockwork Host, posed: the same job enemy-art.js does for the Risen, in the same way (see there for what an entry holds). Every
// pose is drawn facing LEFT with the middle of the feet at (0, 0). The figures themselves are in art/footman.js, art/clockwork.js,
// art/waiter.js and art/escapement.js. They move the way anything on a cam does: exactly the same every time, and slightly too much.

import { alarm, whirligig } from './art/clockwork.js';
import { escapement } from './art/escapement.js';
import { candelabrum, carpetBag, coats, loupe, oilcan, pillbox, salver, smith, spanner, spares, thrower, tinman, toastingFork, topper, warmingPan } from './art/footman.js';
import { musicbox } from './art/musicbox.js';
import { trolley } from './art/trolley.js';
import { waiter } from './art/waiter.js';

const TAU = Math.PI * 2;

/** One foot of a walk, `ph` into its cycle: on the ground it goes back with the ground, then it is swung through. */
function tread(ph, at, step, high) {
  const t = ((ph / TAU) % 1 + 1) % 1;
  return t < 0.5 ? [at + step * (4 * t - 1), 0] : [at + step * Math.cos((t - 0.5) * TAU), high * Math.sin((t - 0.5) * TAU)];
}
/** Both legs of a march: hardly any knee in it. */
const marching = (ph, mid, swing, fold) => {
  const leg = (p) => { const thigh = mid + swing * Math.sin(p); return [thigh, thigh - 4 - fold * Math.max(0, Math.cos(p)) ** 2]; };
  return { legN: leg(ph), legF: leg(ph + Math.PI) };
};

// Up through the trap: hands first, then the rest of him, straight up.
const RISE = [
  { lean: 2, head: -14, jaw: 6, spring: 1, legN: [4, 0], legF: [-4, -6], armN: [166, 174], armF: [154, 170], tool: -30 },
  { lean: 12, head: -8, jaw: 4, spring: 4, legN: [30, -18], legF: [-8, -24], armN: [42, 26], armF: [58, 34], tool: -64, key: 40 },
];
/** The head has come off its spring, and is considering its position. */
const DAZED = { lean: -7, head: 26, jaw: 30, spring: 9, out: true, legN: [14, 2], legF: [-14, -20], armN: [-20, -8], armF: [-34, -22], tool: -150, key: 20 };

// ---- the footmen: four of them go round, as with the bone rabble ------------------------------------------------------

export const FOOTMAN = { RUN: 0, RUN_N: 8, IDLE: 8, WINDUP: 10, SWING: 11, HIT: 12, STUN: 13, RISE: 14 };
function footmanRun(f) {
  const ph = (f / FOOTMAN.RUN_N) * TAU;
  const s = Math.sin(ph);
  return { ...marching(ph, 2, 36, 38), lean: 9 + 1.5 * Math.sin(ph * 2), head: -6 + 3 * Math.sin(ph * 2 + 1), jaw: 4, spring: 0.8 * Math.sin(ph * 2), armN: [128 + 8 * s, 150 + 8 * s], armF: [6 - 34 * s, 46 - 30 * s], tool: -14 + 6 * s, key: f * 45, sway: 0.5 + 0.7 * Math.sin(ph * 2 - 1.2) };
}
const FOOTMAN_POSE = {
  [FOOTMAN.IDLE]: { lean: 0, head: 0, jaw: 0, legN: [5, -2], legF: [-5, -7], armN: [12, 78], armF: [-10, 10], tool: 100, key: 0 },
  [FOOTMAN.IDLE + 1]: { lean: 16, head: 10, jaw: 0, legN: [5, -2], legF: [-5, -7], armN: [26, 96], armF: [-24, 60], tool: 92, key: 60, sway: -0.6 }, // bows. One never knows
  [FOOTMAN.WINDUP]: { lean: -9, head: 2, jaw: 34, spring: 3, legN: [18, 6], legF: [-16, -26], armN: [172, 214], armF: [30, 64], tool: -46, key: 90, sway: -0.8 },
  [FOOTMAN.SWING]: { lean: 18, head: -4, jaw: 20, spring: 1, legN: [40, 18], legF: [-28, -34], armN: [66, 92], armF: [-40, -30], tool: 20, key: 30, sway: 1.4 },
  [FOOTMAN.HIT]: { lean: 24, head: -6, jaw: 10, legN: [42, 20], legF: [-30, -38], armN: [34, 60], armF: [-52, -40], tool: 58, key: 10, sway: 1.7 },
  [FOOTMAN.STUN]: DAZED,
  [FOOTMAN.RISE]: RISE[0],
  [FOOTMAN.RISE + 1]: RISE[1],
};
const FOOTMAN_KIT = [
  { near: candelabrum, seed: 3 },
  { near: toastingFork, seed: 5, tash: '#7a4a2a' },
  { near: salver, seed: 8, tash: false },
  { near: warmingPan, seed: 11 },
];
function drawFootman(ctx, f, look, kit) {
  tinman(ctx, kit.KF, f < FOOTMAN.RUN_N ? footmanRun(f) : FOOTMAN_POSE[f], FOOTMAN_KIT[look]);
}

// ---- the bolt thrower: an under-butler, and what he has instead of a corkscrew ---------------------------------------------

export const THROWER = { WALK: 0, WALK_N: 8, IDLE: 8, DRAW1: 10, DRAW2: 11, LOOSE: 12, STUN: 13, RISE: 14 };
const THROWER_KIT = { coat: '#3b4668', trim: '#c8ccd2', near: thrower(true), hat: topper, wig: false, tash: '#5a5560', breeches: '#4a4650', stocking: '#cfc8b8', seed: 4 };
const SPENT = { ...THROWER_KIT, near: thrower(false) };
function throwerWalk(f) {
  const ph = (f / THROWER.WALK_N) * TAU;
  const s = Math.sin(ph);
  return { ...marching(ph, 2, 24, 26), lean: 3 + Math.sin(ph * 2), head: -1, jaw: 0, armN: [34 + 5 * s, 74 + 5 * s], armF: [4 - 20 * s, 34 - 16 * s], tool: 0, key: f * 45, sway: 0.4 * s };
}
/** `aim` degrees above level: the whole arm goes up and down with the tube, and he leans away from it. */
const throwerAim = (stage, aim) => ({
  lean: -2 - aim * 0.1 - (stage === 2 ? 8 : 0), head: -aim * 0.3, jaw: stage === 2 ? 26 : 4, spring: stage === 2 ? 4 : 0, legN: [26, 4], legF: [-22, -28],
  armN: stage === 0 ? [50 + aim * 0.8, 76 + aim] : stage === 1 ? [66 + aim, 88 + aim] : [58 + aim, 104 + aim], armF: stage === 1 ? [62 + aim, 106 + aim] : [50, 80 + aim * 0.6], tool: 0, key: stage * 45, sway: stage === 2 ? -1 : 0,
});
const THROWER_POSE = {
  [THROWER.IDLE]: { lean: 0, head: 0, jaw: 0, legN: [5, -2], legF: [-5, -7], armN: [20, 62], armF: [-10, 12], tool: 0 },
  [THROWER.IDLE + 1]: { lean: 2, head: 12, jaw: 6, look: -1, legN: [5, -2], legF: [-5, -7], armN: [40, 136], armF: [40, 100], tool: 0, key: 50 }, // looks down the end of it, to see if it is loaded
  [THROWER.STUN]: { ...DAZED, tool: 10 },
  [THROWER.RISE]: { ...RISE[0], tool: 0 },
  [THROWER.RISE + 1]: { ...RISE[1], tool: 0 },
};
function drawThrower(ctx, f, aim, kit) {
  const stage = f - THROWER.DRAW1;
  const pose = f < THROWER.WALK_N ? throwerWalk(f) : stage >= 0 && stage < 3 ? throwerAim(stage, (aim / TAU) * 360) : THROWER_POSE[f];
  tinman(ctx, kit.KF, pose, f === THROWER.LOOSE ? SPENT : THROWER_KIT);
}

// ---- the Tinker, who puts everybody right ------------------------------------------------------------------------------------

export const TINKER = { WALK: 0, WALK_N: 8, IDLE: 8, READ: 10, CALL: 12, STUN: 13, RISE: 14 };
const TINKER_KIT = { coat: '#6d5a48', trim: null, tails: false, jabot: false, wig: false, hat: loupe, eye: () => {}, tash: '#b9b6b0', near: oilcan, far: spanner, back: spares, front: smith, key: false, breeches: '#5a4a3e', stocking: '#5a4a3e', seed: 6 };
function tinkerWalk(f) {
  const ph = (f / TINKER.WALK_N) * TAU;
  const s = Math.sin(ph);
  return { ...marching(ph, 5, 20, 30), lean: 14 + 1.5 * Math.sin(ph), head: -6, jaw: 2, armN: [22 - 12 * s, 58 - 10 * s], armF: [6 + 16 * s, 40 + 14 * s], tool: -50, sway: s };
}
const TINKER_POSE = {
  [TINKER.IDLE]: { lean: 12, head: -4, jaw: 2, legN: [8, -4], legF: [-7, -10], armN: [20, 62], armF: [8, 40], tool: -56 },
  [TINKER.IDLE + 1]: { lean: 16, head: 10, jaw: 6, look: -1, legN: [8, -4], legF: [-7, -10], armN: [46, 120], armF: [40, 104], tool: -110 }, // that is not where that goes
  [TINKER.READ]: { lean: 2, head: -8, jaw: 12, spring: 2, legN: [10, -2], legF: [-10, -14], armN: [104, 158], armF: [40, 90], tool: -36 }, // up with the can
  [TINKER.READ + 1]: { lean: -4, head: -12, jaw: 34, spring: 5, legN: [10, -2], legF: [-11, -16], armN: [136, 178], armF: [84, 132], tool: -60 },
  [TINKER.CALL]: { lean: 22, head: -10, jaw: 24, legN: [24, 4], legF: [-16, -26], armN: [70, 96], armF: [60, 116], tool: 6 }, // a drop here, a turn there
  [TINKER.STUN]: { ...DAZED, armF: [30, 70] },
  [TINKER.RISE]: RISE[0],
  [TINKER.RISE + 1]: RISE[1],
};
const drawTinker = (ctx, f, aim, kit) => tinman(ctx, kit.KF, f < TINKER.WALK_N ? tinkerWalk(f) : TINKER_POSE[f], TINKER_KIT);

// ---- the cloakroom attendant, with his bag empty or with something in it --------------------------------------------------------

export const CLOAKROOM = { RUN: 0, RUN_N: 8, IDLE: 8, DIG: 10, DIG_N: 2, STUN: 12, RISE: 13 };
const cloakKit = (full) => ({ coat: '#c9bc9a', stripes: '#3f5a78', trim: '#3f5a78', tails: false, jabot: false, wig: false, hat: pillbox, tash: false, far: coats, back: carpetBag(full), key: false, breeches: '#33506e', stocking: '#33506e', seed: 9 });
const CLOAK_KITS = [cloakKit(false), cloakKit(true)];
function cloakRun(f, full) {
  const ph = (f / CLOAKROOM.RUN_N) * TAU;
  const s = Math.sin(ph);
  return { ...marching(ph, 6, full ? 30 : 40, 48), lean: (full ? 18 : 14) + 1.5 * Math.sin(ph * 2), head: -10, jaw: full ? 14 : 2, armN: full ? [34 - 30 * s, 92 - 22 * s] : [58 - 10 * s, 100 - 8 * s], armF: [30, 84], tool: -60, swing: 0.06 + 0.12 * Math.sin(ph * 2 - 0.7), sway: s };
}
const CLOAK_POSE = {
  [CLOAKROOM.IDLE]: { lean: 2, head: 0, jaw: 0, legN: [6, -4], legF: [-6, -10], armN: [30, 84], armF: [28, 84], tool: -60 },
  [CLOAKROOM.IDLE + 1]: { lean: 6, head: -10, jaw: 10, look: -1, legN: [6, -4], legF: [-6, -10], armN: [70, 82], armF: [28, 84], tool: -60, swing: 0.05 }, // one is not obliged to leave anything
  [CLOAKROOM.DIG]: { lean: 46, head: -30, jaw: 6, legN: [30, -26], legF: [2, -34], armN: [34, -2], armF: [48, 66], swing: -0.4 },
  [CLOAKROOM.DIG + 1]: { lean: 40, head: -24, jaw: 10, legN: [30, -26], legF: [2, -34], armN: [70, 36], armF: [24, 10], swing: -0.3 },
  [CLOAKROOM.STUN]: { ...DAZED, armF: [30, 84], swing: 0.2 },
  [CLOAKROOM.RISE]: RISE[0],
  [CLOAKROOM.RISE + 1]: RISE[1],
};
const drawCloak = (ctx, f, full, kit) => tinman(ctx, kit.KF, f < CLOAKROOM.RUN_N ? cloakRun(f, full) : CLOAK_POSE[f], CLOAK_KITS[full ? 1 : 0]);

// ---- the whirligig: its feet point is under the clock, which floats 12 px above it, as the crow does --------------------------------

export const WHIRLIGIG = { FLAP: 0, FLAP_N: 8, REAR: 8, DIVE: 9, DIVE_N: 3, STUN: 12, STUN_N: 4 };
const WHIRL_POSE = {
  [WHIRLIGIG.REAR]: { tilt: 20, out: 0.35, gape: 1, swing: -2, rotor: 0.3 }, // the doors go. This is never good news
  [WHIRLIGIG.DIVE]: { tilt: -34, out: 1, gape: 0.8, swing: 3, rotor: 0.9 },
  [WHIRLIGIG.DIVE + 1]: { tilt: -8, out: 1, gape: 1, swing: 4, rotor: 0.2 },
  [WHIRLIGIG.DIVE + 2]: { tilt: 22, out: 0.6, gape: 0.4, swing: 1, rotor: 1.2 },
};
function drawWhirligig(ctx, f, kit) {
  const spin = f - WHIRLIGIG.STUN;
  const ph = (f / WHIRLIGIG.FLAP_N) * TAU;
  const pose = f < WHIRLIGIG.FLAP_N ? { rotor: (f / WHIRLIGIG.FLAP_N) * (TAU / 4) * 3, tilt: 2 * Math.sin(ph), swing: 1.6 * Math.sin(ph) } : spin >= 0 ? { dead: true, out: 0.7, gape: 0.5, tilt: -20 - spin * 24, swing: spin % 2 ? 3 : -3, rotor: spin * 0.4 } : WHIRL_POSE[f];
  ctx.translate(0, -14 + (f < WHIRLIGIG.FLAP_N ? 1.4 * Math.cos(ph) : 0));
  whirligig(ctx, kit.KF, pose);
}

// ---- the wake-up call ---------------------------------------------------------------------------------------------------------

export const ALARM = { RUN: 0, RUN_N: 8, IDLE: 8, FUSE: 9, FUSE_N: 4, STUN: 13 };
function alarmRun(f) {
  const ph = (f / ALARM.RUN_N) * TAU;
  return { bob: 1.6 * Math.cos(ph * 2), lean: 6 + 6 * Math.sin(ph), footN: tread(ph, -3, 11, 7), footF: tread(ph + Math.PI, 3, 11, 7), hammer: 0.4 * Math.sin(ph * 2), key: f * 45 };
}
const alarmFuse = (n) => { const q = (n + 1) / ALARM.FUSE_N; const k = n % 2 ? 1 : -1; return { heat: q, ring: 0.5 + 0.5 * q, hammer: k, lean: 5 * k, bob: -1 - 2 * q, key: n * 60, footN: [-7 - q, 0], footF: [7 + q, 0] }; };
const ALARM_POSE = { [ALARM.IDLE]: {}, [ALARM.STUN]: { lean: -14, bob: 2, footN: [-8, 0], footF: [7, 0], hammer: 0.9 } };
const drawAlarm = (ctx, f, kit) => alarm(ctx, kit.KF, f < ALARM.RUN_N ? alarmRun(f) : f >= ALARM.FUSE && f < ALARM.STUN ? alarmFuse(f - ALARM.FUSE) : ALARM_POSE[f]);

// ---- the dumb waiter, and at 1.4 times the size a champion --------------------------------------------------------------------------

export const WAITER = { WALK: 0, WALK_N: 8, IDLE: 8, WIND: 9, WIND_N: 3, CHARGE: 12, CHARGE_N: 4, SLAM: 16, SLAM_N: 2, STUN: 18 };
const WAITER_SIZE = 0.96;
const WAITER_STEP = 15;
const WAITER_STRIDE = 4 * WAITER_STEP * WAITER_SIZE;
function waiterWalk(f) { // the dish stays level. It is the only thing he has ever been praised for
  const ph = (f / WAITER.WALK_N) * TAU;
  const two = ph * 2;
  return { bob: 1.6 + 2 * Math.cos(two), lean: 3 + 1.6 * Math.sin(ph), footN: tread(ph, -14, WAITER_STEP, 8), footF: tread(ph + Math.PI, 16, WAITER_STEP, 8), dish: [-56, -98, 0], handN: [-54, -92], handF: [40 - 12 * Math.sin(ph), -62], head: [1.5 * Math.sin(ph), 0], key: f * 45, sway: -3 * Math.sin(ph) };
}
function waiterCharge(f) {
  const ph = (f / WAITER.CHARGE_N) * TAU + 0.4;
  const two = ph * 2;
  return { x: -2, bob: 5 + 3 * Math.cos(two), lean: 22, footN: tread(ph, -8, 30, 16), footF: tread(ph + Math.PI, 20, 30, 16), dish: [-60, -74 + 2 * Math.cos(two - 1), -84], handN: [-52, -84 + 2 * Math.cos(two - 1)], handF: [-34, -62], jaw: 22, head: [-10, 0], key: f * 90, sway: 12, steam: 1, hatch: 0.6 };
}
const WAITER_POSE = {
  [WAITER.IDLE]: {},
  // up with the cover, so that one may see what one is getting; and then one gets it
  [WAITER.WIND]: { lean: -4, dish: [-54, -98, 4], handN: [-52, -92], handF: [-46, -138], lid: 9, steam: 1, jaw: 6, key: 45 },
  [WAITER.WIND + 1]: { lean: -9, bob: 1, footN: [-24, 0], footF: [24, 0], dish: [-54, -92, 7], handN: [-52, -86], handF: [-44, -156], lid: 26, steam: 1, jaw: 18, head: [6, 0], key: 90, hatch: 0.3 },
  [WAITER.WIND + 2]: { lean: 12, bob: 6, footN: [-28, 0], footF: [30, 0], dish: [-56, -78, -70], handN: [-48, -88], handF: [-30, -70], lid: 0, steam: 0.8, jaw: 30, head: [-8, 0], key: 135, sway: -5, hatch: 0.5 },
  [WAITER.SLAM]: { lean: 24, bob: 6, footN: [-30, 0], footF: [30, 0], dish: [-66, -56, -96], handN: [-56, -66], handF: [-40, -52], jaw: 26, sway: 10 },
  [WAITER.SLAM + 1]: { lean: 30, bob: 9, footN: [-32, 0], footF: [30, 0], dish: [-70, -44, -104], handN: [-60, -54], handF: [-42, -44], jaw: 30, sway: 12 },
  [WAITER.STUN]: { x: 4, bob: 12, lean: -8, footN: [-26, 0], footF: [26, 0], dish: [-52, -1, 4], handN: [-34, -40], handF: [46, -44], head: [16, 0], jaw: 26, out: true, steam: 0, hatch: 0.4, key: 20 }, // he has put it down. It will never be the same
};
function drawWaiter(ctx, f, kit) {
  ctx.scale(WAITER_SIZE, WAITER_SIZE);
  waiter(ctx, kit.KBIG, f < WAITER.WALK_N ? waiterWalk(f) : f >= WAITER.CHARGE && f < WAITER.SLAM ? waiterCharge(f - WAITER.CHARGE) : WAITER_POSE[f]);
}

// ---- the Great Escapement: one of it, and everything goes by it --------------------------------------------------------------------

export const ESCAPE = { WALK: 0, WALK_N: 8, IDLE: 8, WIND: 10, WIND_N: 3, SWEEP: 13, SWEEP_N: 2, STRIKE: 15, STRIKE_N: 2, REACH: 17, REACH_N: 2, SWING: 19, SWING_N: 5, CHIME: 24, CHIME_N: 3, STUN: 27 };
const ESCAPE_STEP = 14;
const ESCAPE_STRIDE = 4 * ESCAPE_STEP;
const TICK = [-26, 26]; // its moustache, at twenty past eight
const TOCK = [30, -30]; // and at ten to two, which is the nearest it comes to a smile
function escapeWalk(f) {
  const ph = (f / ESCAPE.WALK_N) * TAU;
  const two = ph * 2;
  return { bob: 1.4 + 1.6 * Math.cos(two), lean: 2 * Math.sin(ph), footN: tread(ph, -12, ESCAPE_STEP, 9), footF: tread(ph + Math.PI, 14, ESCAPE_STEP, 9), handN: [-34 + 5 * Math.sin(ph), -72], handF: [40 - 6 * Math.sin(ph), -70], swing: 24 * Math.sin(ph), wheel: (f / ESCAPE.WALK_N) * (TAU / 15), tash: TICK };
}
/** On the end of the beam, both hands over its head: `a` is how far it hangs back from straight down, degrees. */
const escapeSwing = (a) => ({ high: true, lean: a, handN: [-10 - a * 1.5, -226], handF: [14 - a * 1.5, -228], bend: [1, -1], footN: [-16 + a * 0.7, 10 + Math.abs(a) * 0.3], footF: [8 + a * 0.8, 14 + Math.abs(a) * 0.3], swing: -a * 1.4, tash: TOCK, jaw: 22, wheel: a * 0.02, head: [-a * 0.3, 0] });
const ESCAPE_POSE = {
  [ESCAPE.IDLE]: { tash: TICK },
  [ESCAPE.IDLE + 1]: { tash: TICK, swing: 20, head: [10, 1], handN: [-30, -96], look: -0.6, wheel: 0.2 }, // consults itself
  // out it comes, and back
  [ESCAPE.WIND]: { lean: -4, handN: [-20, -96], handF: [30, -92], out: [-18, -96, -14], tash: TICK, jaw: 6, wheel: 0.1 },
  [ESCAPE.WIND + 1]: { high: true, lean: -10, footN: [-22, 0], footF: [20, 0], handN: [22, -104], handF: [42, -96], out: [26, -106, -62], tash: [6, -6], jaw: 14, wheel: 0.2, look: 0.3 },
  [ESCAPE.WIND + 2]: { high: true, lean: -13, footN: [-26, 3], footF: [20, 0], handN: [30, -112], handF: [48, -100], out: [34, -112, -88], tash: TOCK, jaw: 22, wheel: 0.3, look: 0.3 },
  // and round
  [ESCAPE.SWEEP]: { x: -2, bob: 4, lean: 14, footN: [-26, 0], footF: [22, 0], handN: [-28, -62], handF: [-6, -66], out: [-26, -64, 66], tash: TOCK, jaw: 30, wheel: 0.5 },
  [ESCAPE.SWEEP + 1]: { x: 2, bob: 4, lean: -6, footN: [-22, 0], footF: [26, 0], handN: [26, -58], handF: [44, -60], out: [30, -60, -64], tash: TOCK, jaw: 20, wheel: 0.7, bend: [-1, 1] },
  // strikes: one finger up, one at whoever it is for
  [ESCAPE.STRIKE]: { high: true, lean: -3, handN: [-26, -196], handF: [42, -66], bend: [1, 1], point: true, tash: [0, 0], jaw: 10, look: 1, wheel: 0.15, swing: 22 },
  [ESCAPE.STRIKE + 1]: { lean: 6, bob: 2, handN: [-58, -104], handF: [42, -72], point: true, tash: TOCK, jaw: 26, wheel: 0.35, swing: -22, heat: 0.3 },
  [ESCAPE.REACH]: { high: true, lean: -2, bob: -3, handN: [-14, -214], handF: [14, -216], bend: [1, -1], footN: [-12, 0], footF: [14, 0], tash: [0, 0], look: 1, jaw: 8 },
  [ESCAPE.REACH + 1]: { high: true, lean: 8, handN: [-24, -224], handF: [2, -226], bend: [1, -1], footN: [-10, 12], footF: [14, 16], tash: TOCK, look: 0.4, jaw: 16, swing: -14 },
  [ESCAPE.CHIME]: { high: true, lean: 0, bob: -2, handN: [-58, -168], handF: [62, -166], bend: [1, -1], tash: [-10, 10], jaw: 14, look: 1, swing: 26, wheel: 0.2, heat: 0.35 },
  [ESCAPE.CHIME + 1]: { lean: 7, bob: 2, handN: [-64, -100], handF: [46, -150], bend: [1, -1], tash: TOCK, jaw: 34, swing: -30, wheel: 0.5, heat: 0.7, head: [-4, 0] },
  [ESCAPE.CHIME + 2]: { lean: -7, bob: 2, handN: [-44, -152], handF: [66, -100], bend: [1, -1], tash: TOCK, jaw: 34, swing: 30, wheel: 0.8, heat: 0.7, head: [4, 0] },
  [ESCAPE.STUN]: { bob: 12, lean: 15, footN: [-20, 0], footF: [22, 0], handN: [-50, -34], handF: [14, -34], tash: [-62, 62], jaw: 12, dead: true, head: [16, 4], swing: 0 }, // somebody ought to wind it
};
const drawEscapement = (ctx, f, broken, kit) => escapement(ctx, kit.KBIG, { ...(f < ESCAPE.WALK_N ? escapeWalk(f) : f >= ESCAPE.SWING && f < ESCAPE.CHIME ? escapeSwing(-24 + 12 * (f - ESCAPE.SWING)) : ESCAPE_POSE[f]), broken });

// ---- the sweet trolley, on its way through -------------------------------------------------------------------------------------

export const TROLLEY = { ROLL: 0, ROLL_N: 6, TURN: 6, TURN_N: 2, STUN: 8 };
const trolleyRoll = (f) => { const ph = (f / TROLLEY.ROLL_N) * TAU; return { spin: f / TROLLEY.ROLL_N, key: f * 60, wobble: 0.45 + 0.5 * Math.sin(ph), lean: 1.2 * Math.sin(ph + 1) }; };
const TROLLEY_POSE = {
  [TROLLEY.TURN]: { wobble: -1.4, lean: 7, key: 20, spin: 0.1 },
  [TROLLEY.TURN + 1]: { wobble: 1, lean: -5, key: 140, spin: 0.3 },
  [TROLLEY.STUN]: { wobble: -0.8, lean: -3, key: 90, spin: 0.4, out: true },
};
const drawTrolley = (ctx, f, kit) => trolley(ctx, kit.KF, f < TROLLEY.ROLL_N ? trolleyRoll(f) : TROLLEY_POSE[f]);

// ---- the musical box, which finds a good place and opens ------------------------------------------------------------------------

export const MUSICBOX = { WALK: 0, WALK_N: 8, IDLE: 8, OPEN: 9, OPEN_N: 3, PLAY: 12, PLAY_N: 4, STUN: 16 };
function musicboxWalk(f) {
  const ph = (f / MUSICBOX.WALK_N) * TAU;
  return { footA: tread(ph, 0, 5, 4), footB: tread(ph + Math.PI, 0, 5, 4), bob: 1.2 * Math.abs(Math.cos(ph)), lean: 2.4 * Math.sin(ph), key: f * 45 };
}
const MUSICBOX_POSE = {
  [MUSICBOX.IDLE]: {},
  [MUSICBOX.OPEN]: { open: 0.24, key: 30, bob: -1 },
  [MUSICBOX.OPEN + 1]: { open: 0.62, key: 60, bob: 0, turn: 30 },
  [MUSICBOX.OPEN + 2]: { open: 1, key: 90, bob: 1.4, turn: 60 },
  [MUSICBOX.STUN]: { open: 0.5, lean: -6, key: 20, turn: 160, out: true },
};
const musicboxPlay = (n) => ({ open: 1, key: 45 * n, turn: 90 * n, play: n + 1, jig: n % 2 ? 1 : -1, bob: n % 2 ? 1.6 : 0, lean: n % 2 ? 1.4 : -1.4 });
const drawMusicbox = (ctx, f, kit) => musicbox(ctx, kit.KF, f < MUSICBOX.WALK_N ? musicboxWalk(f) : f >= MUSICBOX.PLAY && f < MUSICBOX.STUN ? musicboxPlay(f - MUSICBOX.PLAY) : MUSICBOX_POSE[f]);

// ---- all of them ---------------------------------------------------------------------------------------------------------------

const footman = (name, look, h) => ({ name, as: 'rusher', F: FOOTMAN, stride: 48, box: [-62, -100, 42, 8], h, w: 15, foot: 12, frames: 16, gear: [-13, -24, 0.9], draw: (c, f, aim, kit) => drawFootman(c, f, look, kit) });
const cloakroom = (name, full) => ({ name, as: 'thief', F: CLOAKROOM, stride: full ? 46 : 58, box: [-44, -84, 48, 12], h: 64, w: 16, foot: 13, frames: 15, gear: [-12, -24, 0.85], draw: (c, f, aim, kit) => drawCloak(c, f, full, kit) });
/** `broken`: which of its parts are gone, as EnemyView.broken says it. */
const clock = (broken) => ({ name: `escapement-${broken}`, as: 'escapement', F: ESCAPE, stride: ESCAPE_STRIDE, box: [-150, -270, 150, 40], h: 192, w: 44, foot: 30, frames: 28, draw: (c, f, aim, kit) => drawEscapement(c, f, broken, kit) });
/** Order matters: CLOCKWORK below numbers them, from wherever enemy-art.js puts the first. */
export const CLOCKWORK_ART = [
  footman('footman-candles', 0, 62), footman('footman-fork', 1, 62), footman('footman-salver', 2, 62), footman('footman-pan', 3, 62),
  { name: 'thrower', as: 'shooter', F: THROWER, stride: 36, box: [-52, -100, 42, 12], h: 72, w: 15, foot: 12, frames: 16, aimed: [THROWER.DRAW1, THROWER.LOOSE], gear: [-12, -22, 0.85], draw: drawThrower },
  { name: 'tinker', as: 'support', F: TINKER, stride: 30, box: [-46, -92, 44, 12], h: 64, w: 18, foot: 13, frames: 16, gear: [-12, -22, 0.85], draw: drawTinker },
  cloakroom('cloakroom', false), cloakroom('cloakroom-laden', true),
  { name: 'whirligig', as: 'flyer', F: WHIRLIGIG, box: [-46, -60, 46, 34], h: 40, w: 20, flies: true, frames: 16, gear: [-9, -8, 0.62], draw: (c, f, aim, kit) => drawWhirligig(c, f, kit) },
  { name: 'alarm', as: 'burster', F: ALARM, stride: 44, glow: '#ffb060', box: [-38, -78, 38, 10], h: 64, w: 20, foot: 14, frames: 14, gear: [-15, -22, 1], draw: (c, f, aim, kit) => drawAlarm(c, f, kit) },
  { name: 'waiter', as: 'brute', F: WAITER, stride: WAITER_STRIDE, box: [-140, -236, 100, 14], h: 162, w: 48, foot: 40, frames: 19, spare: [WAITER.SLAM, WAITER.SLAM + 1], gear: [-40, -52, 2.3], draw: (c, f, aim, kit) => drawWaiter(c, f, kit) },
  clock(0),
  { name: 'trolley', as: 'trolley', F: TROLLEY, stride: 38, box: [-56, -96, 60, 8], h: 82, w: 30, foot: 32, frames: 9, gear: [-20, -34, 1.1], draw: (c, f, aim, kit) => drawTrolley(c, f, kit) },
  { name: 'musicbox', as: 'musicbox', F: MUSICBOX, stride: 26, box: [-42, -90, 50, 8], h: 50, w: 22, foot: 20, frames: 17, gear: [-14, -22, 0.95], draw: (c, f, aim, kit) => drawMusicbox(c, f, kit) },
  clock(1), clock(2), clock(3), clock(4), clock(5), clock(6),
];
export const CLOCKWORK = { FOOTMAN: [0, 1, 2, 3], THROWER: 4, TINKER: 5, CLOAK: 6, CLOAK_LADEN: 7, WHIRLIGIG: 8, ALARM: 9, WAITER: 10, ESCAPEMENT: [11, 14, 15, 16, 17, 18, 19], TROLLEY: 12, MUSICBOX: 13 };
