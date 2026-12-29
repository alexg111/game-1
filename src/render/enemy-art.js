// The Risen, posed. Every pose is drawn facing LEFT with the centre of the feet at (0, 0), under the light of `kit`
// (art/style.js); enemies.js bakes each one twice, once for each way it can face. The figures themselves are in art/.
//
// Each entry of ENEMY_ART has: as (which behaviour it is a picture of), F (which of its frames is what), stride (world px one walk
// cycle covers), box (an area no pose paints outside), frames (how many), draw(ctx, frame, aim, kit), and what the overlays go by: h, the height of the head top, w, half the width, foot, how far the dark under it reaches,
// and gear, where an elite hangs its shield or its flask, as [x, y, size].

import { burster } from './art/burster.js';
import { crow } from './art/crow.js';
import { knight } from './art/knight.js';
import { bag, disguise, gown, neckerchief, quill, register, wig } from './art/parish.js';
import { sexton, sextonUnder } from './art/sexton.js';
import { bonePile, skeleton } from './art/skeleton.js';
import { table } from './util.js';
import { ARMY, ARMY_ART } from './army-art.js';
import { CLOCKWORK, CLOCKWORK_ART } from './clockwork-art.js';
import { RISEN, RISEN_ART } from './risen-art.js';
import { WARREN, WARREN_ART } from './warren-art.js';

const TAU = Math.PI * 2;
const D2R = TAU / 360;


// ---- rusher: bone rabble. A cut-out skeleton (art/skeleton.js) posed frame by frame; four of them go round ------

export const RUSHER = { RUN: 0, RUN_N: 8, IDLE: 8, WINDUP: 10, SWING: 11, HIT: 12, STUN: 13, RISE: 14 };

// Climbing out: the hands come first, then it pushes the ground down and gets a leg over. The same for both kinds.
const RISE = [
  { lean: 4, head: -16, jaw: 20, legN: [4, -6], legF: [-4, -14], armN: [168, 176], armF: [146, 170], tool: -30, aim: 40 },
  { lean: 20, head: -20, jaw: 12, legN: [34, -26], legF: [-10, -30], armN: [40, 20], armF: [62, 30], tool: -64, aim: 30 },
];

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
  [RUSHER.IDLE + 1]: { lean: 8, head: 13, jaw: 17, legN: [7, -3], legF: [-7, -9], armN: [8, 30], armF: [-4, 10], tool: -26 }, // nods off
  [RUSHER.WINDUP]: 'wind',
  [RUSHER.SWING]: 'swing',
  [RUSHER.HIT]: { lean: 27, head: 7, jaw: 26, legN: [44, 18], legF: [-32, -42], armN: [28, 66], armF: [58, 100], tool: 64 },
  [RUSHER.STUN]: { lean: -7, head: 15, jaw: 34, legN: [13, -7], legF: [-15, -26], armN: [-14, 22], armF: [-30, -8], tool: -156 },
  [RUSHER.RISE]: RISE[0],
  [RUSHER.RISE + 1]: RISE[1],
};
// what each of the four wears and carries: the plain one, the saucepan, the colander, and the one with its own arm. None
// of them in green: that is the archers'
const RUSHER_KIT = [
  { weapon: 'club', rag: '#8a7a5c', seed: 3 },
  { weapon: 'club', hat: 'pan', crack: true, seed: 5 },
  { weapon: 'club', hat: 'colander', rag: '#8a6a3a', gap: true, seed: 8 },
  { weapon: 'arm', rag: '#6f4a3c', gap: true, seed: 11 },
];
function drawRusher(ctx, f, look, kit) {
  skeleton(ctx, kit.KF, f < RUSHER.RUN_N ? rusherRun(f) : RUSHER_POSE[f] || 'stand', RUSHER_KIT[look]);
}

// ---- shooter: a grave archer in a hunter's cap and one good eye. Technically an archer. -------------------------

export const SHOOTER = { WALK: 0, WALK_N: 8, IDLE: 8, DRAW1: 10, DRAW2: 11, LOOSE: 12, STUN: 13, RISE: 14 };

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
  [SHOOTER.IDLE + 1]: { lean: 3, head: -13, jaw: 9, legN: [8, -3], legF: [-9, -13], armN: [66, 150], armF: [18, 58], aim: 10 }, // shades its eye, the good one
  [SHOOTER.RISE]: RISE[0],
  [SHOOTER.RISE + 1]: RISE[1],
};
const SHOOTER_KIT = { weapon: 'bow', hat: 'cap', rag: '#465a3c', seed: 4 };

/** @param {number} [aim] radians the bow is raised above level (negative: lowered); only the drawing and loosing frames use it */
function drawShooter(ctx, f, aim = 0, kit) {
  const pose = f < SHOOTER.WALK_N ? shooterWalk(f) : SHOOTER_POSE[f] || shooterDraw(f - SHOOTER.DRAW1, aim / D2R);
  skeleton(ctx, kit.KF, pose, SHOOTER_KIT);
}

// ---- support: the parish clerk, who reads the register. Whoever is on it has to be there --------------------------

export const SUPPORT = { WALK: 0, WALK_N: 8, IDLE: 8, READ: 10, CALL: 12, STUN: 13, RISE: 14 };

/** A clerk's walk: small steps under the gown, the register held out in front of him so as not to tread on it. */
function supportWalk(f) {
  const ph = (f / SUPPORT.WALK_N) * TAU;
  const leg = (p) => { const thigh = 3 + 18 * Math.sin(p); return [thigh, thigh - 5 - 34 * Math.max(0, Math.cos(p)) ** 1.4]; };
  const s = Math.sin(ph);
  return { lean: 7 + 1.5 * Math.sin(ph * 2), head: 6 + 2 * Math.sin(ph * 2 + 1), jaw: 5, legN: leg(ph), legF: leg(ph + Math.PI), armN: [26 - 9 * s, 78 - 6 * s], armF: [40 + 4 * s, 92 + 3 * s], page: 20, sway: 1.2 + 1.2 * Math.sin(ph - 0.6) };
}
const SUPPORT_POSE = {
  [SUPPORT.IDLE]: { lean: 6, head: 13, jaw: 4, legN: [6, -3], legF: [-7, -10], armN: [30, 88], armF: [42, 96], page: 22 }, // finding the place
  [SUPPORT.IDLE + 1]: { lean: 5, head: 15, jaw: 8, legN: [6, -3], legF: [-7, -10], armN: [40, 104], armF: [42, 96], page: 22, sway: 0.8 }, // and crossing somebody off
  [SUPPORT.READ]: { lean: 0, head: -6, jaw: 14, legN: [8, -2], legF: [-9, -13], armN: [70, 150], armF: [78, 128], page: 25, sway: -1 }, // clears his throat
  [SUPPORT.READ + 1]: { lean: -5, head: -12, jaw: 30, legN: [10, -2], legF: [-11, -16], armN: [116, 176], armF: [92, 142], page: 27, sway: -2 },
  [SUPPORT.CALL]: { lean: 12, head: 2, jaw: 42, legN: [16, 2], legF: [-14, -22], armN: [86, 98], armF: [74, 116], page: 26, sway: 2.6 }, // YOU
  [SUPPORT.STUN]: { lean: -8, head: 16, jaw: 30, legN: [13, -7], legF: [-15, -26], armN: [-20, 10], armF: [24, 60], page: 16, sway: 3 },
  [SUPPORT.RISE]: { ...RISE[0], page: 14 },
  [SUPPORT.RISE + 1]: { ...RISE[1], page: 14 },
};
const SUPPORT_KIT = { gap: true, seed: 6, head: wig, robe: gown, far: register, near: quill };
const drawSupport = (ctx, f, aim, kit) => skeleton(ctx, kit.KF, f < SUPPORT.WALK_N ? supportWalk(f) : SUPPORT_POSE[f] || 'stand', SUPPORT_KIT);

// ---- thief: the grave robber, with his bag empty or with something in it -------------------------------------------

export const THIEF = { RUN: 0, RUN_N: 8, IDLE: 8, DIG: 10, DIG_N: 2, STUN: 12, RISE: 13 };

const HELD = [52, 196]; // the far arm, with the neck of the bag at the shoulder
/** At a run, bent low; the hand that is free goes ahead of him. With a full bag the steps are shorter, and there are more of them. */
function thiefRun(f, full) {
  const ph = (f / THIEF.RUN_N) * TAU;
  const reach = full ? 27 : 36;
  const leg = (p) => { const thigh = 9 + reach * Math.sin(p); return [thigh, thigh - 10 - 56 * Math.max(0, Math.cos(p)) ** 1.4]; };
  const s = Math.sin(ph);
  return { lean: (full ? 24 : 19) + 2.5 * Math.sin(ph * 2), head: -13 + 3 * Math.sin(ph * 2 + 1), jaw: full ? 16 : 7, legN: leg(ph), legF: leg(ph + Math.PI), armN: full ? [34 - 24 * s, 92 - 18 * s] : [58 - 8 * s, 104 - 6 * s], armF: HELD, swing: 0.1 + 0.14 * Math.sin(ph * 2 - 0.7) };
}
const THIEF_POSE = {
  [THIEF.IDLE]: { lean: 13, head: -9, jaw: 5, legN: [14, -12], legF: [-6, -24], armN: [38, 96], armF: HELD }, // not doing anything
  [THIEF.IDLE + 1]: { lean: 11, head: -24, jaw: 9, legN: [14, -12], legF: [-6, -24], armN: [52, 150], armF: HELD, swing: 0.06 }, // listening
  [THIEF.DIG]: { lean: 52, head: -34, jaw: 10, legN: [34, -30], legF: [2, -40], armN: [30, -6], armF: [44, 60], swing: -0.4 },
  [THIEF.DIG + 1]: { lean: 46, head: -26, jaw: 14, legN: [34, -30], legF: [2, -40], armN: [66, 34], armF: [16, 6], swing: -0.3 },
  [THIEF.STUN]: { lean: -7, head: 16, jaw: 34, legN: [13, -7], legF: [-15, -26], armN: [-14, 22], armF: HELD, swing: 0.2 },
  [THIEF.RISE]: { ...RISE[0], armF: HELD },
  [THIEF.RISE + 1]: { ...RISE[1], armF: HELD },
};
const thiefKit = (full) => ({ rag: '#5a4c5e', gap: true, seed: 9, head: disguise, neck: neckerchief, back: (c, K, j, p) => bag(c, K, [j.collar[0] + 1.5, j.collar[1] - 0.5], full, p.swing || 0) });
const THIEF_KITS = [thiefKit(false), thiefKit(true)];
const drawThief = (ctx, f, full, kit) => skeleton(ctx, kit.KF, f < THIEF.RUN_N ? thiefRun(f, full) : THIEF_POSE[f] || 'stand', THIEF_KITS[full ? 1 : 0]);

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

// ---- burster: the bog lantern (art/burster.js), one bad idea away from going off -----------------------------------

export const BURSTER = { RUN: 0, RUN_N: 8, IDLE: 8, FUSE: 9, FUSE_N: 4, STUN: 13 };

/** Hurrying: tiny steps, everything above them sloshing. */
function bursterRun(f) {
  const ph = (f / BURSTER.RUN_N) * TAU;
  const s = Math.sin(ph);
  const two = ph * 2;
  return {
    bob: 1.4 * Math.cos(two), lean: 7 + 5 * Math.sin(ph + 0.5), footN: tread(ph, -3, 10, 6), footF: tread(ph + Math.PI, 3, 10, 6),
    armN: [30 + 26 * s, 84 + 18 * s], armF: [58 - 26 * s, 104 - 18 * s], spark: f % 3,
    cap: [[-2.6, -65.4], [4, -67 + 1.2 * Math.cos(two - 0.8)], [10.4, -65.4 + 2.6 * Math.cos(two - 1.4)], [16.4, -62.4 + 4 * Math.cos(two - 2)]],
  };
}
/** The fuse: hotter by the frame, arms up, the nightcap standing on end with the pressure. The last frame has no button. */
function bursterFuse(n) {
  const q = (n + 1) / BURSTER.FUSE_N;
  const k = n % 2 ? 1 : -1;
  return {
    heat: q, puff: n === BURSTER.FUSE_N - 1 ? 1 : q * 0.75, bob: -1 - q, lean: 2 * k, footN: [-6, 0], footF: [6, 0], spark: n % 3,
    armN: [-104 - 8 * k, -140 + 8 * k], armF: [118 - 8 * k, 146 + 8 * k],
    cap: [[-4, -67], [-3.6 + k, -72 - 2 * q], [-3 - k, -77 - 4 * q], [-3 + 1.6 * k, -81 - 6 * q]],
  };
}
const BURSTER_POSE = {
  [BURSTER.IDLE]: { footN: [-5, 0], footF: [5, 0] },
  [BURSTER.STUN]: { lean: -9, bob: 1, armN: [16, 34], armF: [-6, 12], footN: [-6, 0], footF: [7, 0], spark: 1, cap: [[-3, -65], [-7, -67.6], [-12.4, -64.8], [-14.6, -58]] },
};
function drawBurster(ctx, f, kit) {
  burster(ctx, kit.KF, f < BURSTER.RUN_N ? bursterRun(f) : f >= BURSTER.FUSE && f < BURSTER.STUN ? bursterFuse(f - BURSTER.FUSE) : BURSTER_POSE[f]);
}

// ---- brute: the barrow knight (art/knight.js), and at 1.4 times the size the champion -----------------------------

export const BRUTE = { WALK: 0, WALK_N: 8, IDLE: 8, WIND: 9, WIND_N: 3, CHARGE: 12, CHARGE_N: 4, SLAM: 16, SLAM_N: 2, STUN: 18 };
const BRUTE_SIZE = 0.92; // the figure is drawn about 184 units tall, and stands 170
const BRUTE_STEP = 17; // how far each foot goes ahead of him and behind
const BRUTE_STRIDE = 4 * BRUTE_STEP * BRUTE_SIZE; // world px one walk cycle covers, so that a foot stays where it was put down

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

// ---- the Sexton (art/sexton.js): one of him, and he does everything himself ----------------------------------------

export const SEXTON = { WALK: 0, WALK_N: 8, IDLE: 8, WIND: 10, WIND_N: 3, SWEEP: 13, SWEEP_N: 2, THROW: 15, THROW_N: 4, RING: 19, RING_N: 3, STUN: 22, UNDER: 23, UNDER_N: 2, FUSE: 25, FUSE_N: 2, PULL: 27, PULL_N: 3, RUNG: 30, RUNG_N: 2 };
/** How far down the rope he is ringing at has come in each of the pictures of that. */
export const TUG = [0, 34, 84];
const SEXTON_STEP = 14;
const SEXTON_STRIDE = 4 * SEXTON_STEP;

/** A shuffle, the spade over his shoulder: slippers do not care to be lifted. */
function sextonWalk(f) {
  const ph = (f / SEXTON.WALK_N) * TAU;
  const s = Math.sin(ph);
  return {
    bob: 1 + 1.3 * Math.cos(ph * 2), lean: 13 + 1.5 * s, footN: tread(ph, -5, SEXTON_STEP, 5), footF: tread(ph + Math.PI, 6, SEXTON_STEP, 5),
    hand: [-17 + 1.5 * s, -110 + 1.2 * Math.cos(ph * 2)], spade: -132 + 3 * Math.sin(ph - 0.5), both: false, armF: [-4 - 20 * s, 22 - 18 * s],
    head: [9 + 2 * Math.sin(ph * 2 + 1), 0.6 * Math.cos(ph * 2)], sway: 5 - 3 * s, tape: 3 * Math.sin(ph - 0.8),
  };
}
const SEXTON_POSE = {
  [SEXTON.IDLE]: {},
  [SEXTON.IDLE + 1]: { head: [15, 1.5], bob: 1 }, // the time it takes some people to lie down
  // back it goes, low, and he goes with it
  [SEXTON.WIND]: { lean: 4, hand: [-6, -72], spade: -30, footN: [-16, 0], footF: [16, 0], sway: -2, head: [3, 0] },
  [SEXTON.WIND + 1]: { x: 3, lean: -3, hand: [10, -72], spade: -58, footN: [-19, 0], footF: [19, 0], sway: -7, head: [0, 0], tape: -4 },
  [SEXTON.WIND + 2]: { x: 6, bob: 4, lean: -6, hand: [18, -74], spade: -72, footN: [-22, 0], footF: [22, 0], sway: -11, head: [-2, 0], tape: -7 },
  // and round, at the height of an ankle
  [SEXTON.SWEEP]: { x: -4, bob: 9, lean: 28, hand: [-34, -44], spade: 62, footN: [-26, 0], footF: [24, 0], sway: 10, head: [14, 0], tape: 9 },
  [SEXTON.SWEEP + 1]: { x: -6, bob: 8, lean: 24, hand: [-44, -56], spade: 96, footN: [-27, 0], footF: [22, 0], sway: 15, head: [10, 0], tape: 13 },
  // dig, lift, and somebody else's problem
  [SEXTON.THROW]: { x: -3, bob: 5, lean: 26, hand: [-36, -62], spade: 36, footN: [-22, 0], footF: [16, 0], sway: 4, head: [16, 0], earth: false },
  [SEXTON.THROW + 1]: { x: 2, bob: 5, lean: 16, hand: [-26, -66], spade: 58, footN: [-22, 0], footF: [18, 0], sway: -2, head: [10, 0], earth: true },
  [SEXTON.THROW + 2]: { x: -2, lean: 9, hand: [-32, -98], spade: 112, footN: [-22, 0], footF: [18, 0], sway: 8, head: [-4, 0], tape: 6 },
  [SEXTON.THROW + 3]: { x: -3, lean: 6, hand: [-26, -118], spade: 142, footN: [-20, 0], footF: [17, 0], sway: 10, head: [-8, 0], tape: 8 },
  // a small bell, for its size
  [SEXTON.RING]: { lean: 0, hand: [-20, -168], spade: null, bell: 128, both: false, armF: [-14, 6], sway: -3, head: [-10, 0] },
  [SEXTON.RING + 1]: { bob: 3, lean: 14, hand: [-54, -112], spade: null, bell: 58, both: false, armF: [-30, -8], sway: 7, head: [12, 0], tape: 6 },
  [SEXTON.RING + 2]: { bob: 1, lean: 6, hand: [-44, -150], spade: null, bell: 100, both: false, armF: [-22, 0], sway: 2, head: [0, 0], tape: -4 },
  // up again, and not as young as he was
  [SEXTON.STUN]: { x: 3, bob: 12, lean: 34, hand: [-34, -80], spade: 0, footN: [-17, 0], footF: [17, 0], head: [24, 2], sway: -4, tape: 5 },
  // up on his toes, and down with everything he has, which is not a great deal
  [SEXTON.PULL]: { x: 12, lean: 0, bob: -3, hand: [-2, -188], spade: null, both: false, armF: [166, 178], footN: [4, 3], footF: [20, 3], sway: -2, head: [-18, 0], tape: -2 },
  [SEXTON.PULL + 1]: { x: 13, lean: 0, bob: 2, hand: [4, -160], spade: null, both: false, armF: [120, 168], footN: [2, 0], footF: [24, 0], sway: 3, head: [-8, 0], tape: 3, elbow: 1 },
  [SEXTON.PULL + 2]: { x: 14, lean: -4, bob: 9, hand: [9, -118], spade: null, both: false, armF: [50, 128], footN: [-2, 0], footF: [30, 0], sway: 9, head: [2, 0], tape: 8, elbow: 1 },
  // it has been a long time since anybody rang for him
  [SEXTON.RUNG]: { x: 2, bob: 9, lean: 8, hand: [-26, -84], spade: null, both: false, armF: [-24, 6], footN: [-18, 0], footF: [18, 0], head: [2, 0], sway: -5, tape: 5, under: -9 },
  [SEXTON.RUNG + 1]: { x: -2, bob: 7, lean: 2, hand: [-30, -78], spade: null, both: false, armF: [-32, -4], footN: [-18, 0], footF: [18, 0], head: [-2, 0], sway: 5, tape: -5, under: 9 },
};
function drawSexton(ctx, f, kit) {
  if (f >= SEXTON.UNDER && f < SEXTON.PULL) sextonUnder(ctx, kit.KF, f, f >= SEXTON.FUSE);
  else sexton(ctx, kit.KF, f < SEXTON.WALK_N ? sextonWalk(f) : SEXTON_POSE[f]);
}

// ---- pile: what is left of a rusher, for now. Four frames for each of the four looks, so it gets up as it went down --

export const PILE = { SLEEP: 0, SLEEP_N: 2, RATTLE: 2, RATTLE_N: 2, FRAMES: 4 };

const rusher = (name, look, h) => ({ name, as: 'rusher', F: RUSHER, stride: 46, box: [-50, -96, 30, 8], h, w: 14, foot: 12, frames: 16, gear: [-14, -26, 0.95], draw: (c, f, aim, kit) => drawRusher(c, f, look, kit) });
const flyer = (name, helm, h) => ({ name, as: 'flyer', F: FLYER, box: [-38, -54, 38, 28], h, w: 18, flies: true, frames: 16, gear: [-9, -7, 0.62], draw: (c, f, aim, kit) => drawFlyer(c, f, helm, kit) });
const thief = (name, full) => ({ name, as: 'thief', F: THIEF, stride: full ? 44 : 58, box: [-46, -88, 52, 10], h: 60, w: 15, foot: 13, frames: 15, gear: [-13, -24, 0.85], draw: (c, f, aim, kit) => drawThief(c, f, full, kit) });
/** Order matters: enemies.js packs the index into its sprite keys. */
export const ENEMY_ART = [
  rusher('rusher', 0, 61),
  rusher('rusher-pot', 1, 67),
  { name: 'shooter', as: 'shooter', F: SHOOTER, stride: 40, box: [-48, -96, 40, 10], h: 66, w: 14, foot: 13, frames: 16, aimed: [SHOOTER.DRAW1, SHOOTER.LOOSE], gear: [-13, -22, 0.85], draw: drawShooter },
  flyer('flyer', false, 26),
  { name: 'burster', as: 'burster', F: BURSTER, stride: 40, glow: '#b4d850', box: [-34, -116, 34, 8], h: 66, w: 20, foot: 14, frames: 14, gear: [-17, -25, 1.0], draw: (c, f, aim, kit) => drawBurster(c, f, kit) },
  { name: 'brute', as: 'brute', F: BRUTE, stride: BRUTE_STRIDE, box: [-184, -250, 112, 14], h: 172, w: 52, foot: 42, frames: 19, spare: [BRUTE.SLAM, BRUTE.SLAM + 1], gear: [-52, -62, 2.4], draw: (c, f, aim, kit) => drawBrute(c, f, kit) }, // (spare: the simulation has no slam today, so nobody bakes one ahead)
  { name: 'pile', as: 'pile', box: [-36, -40, 38, 12], h: 24, w: 18, foot: 18, frames: 16, draw: (c, f, aim, kit) => bonePile(c, kit.KF, RUSHER_KIT[f >> 2], f % PILE.FRAMES) },
  rusher('rusher-colander', 2, 68),
  rusher('rusher-arm', 3, 61),
  flyer('flyer-helm', true, 28),
  { name: 'sexton', as: 'sexton', F: SEXTON, stride: SEXTON_STRIDE, box: [-150, -245, 110, 14], h: 180, w: 40, foot: 26, frames: 32, draw: (c, f, aim, kit) => drawSexton(c, f, kit) },
  { name: 'support', as: 'support', F: SUPPORT, stride: 32, box: [-48, -92, 36, 10], h: 67, w: 15, foot: 14, frames: 16, gear: [-13, -20, 0.85], draw: drawSupport },
  thief('thief', false),
  thief('thief-laden', true),
];
const ART = { RUSHER: 0, RUSHER_POT: 1, SHOOTER: 2, FLYER: 3, BURSTER: 4, BRUTE: 5, PILE: 6, RUSHER_COLANDER: 7, RUSHER_ARM: 8, FLYER_HELM: 9, SEXTON: 10, SUPPORT: 11, THIEF: 12, THIEF_LADEN: 13 };
/** Who is drawn as what, by faction and by ENEMY value: art indexes. Where there are several, enemies.js says which one goes to whom. */
const from = (first, its) => Object.fromEntries(Object.entries(its).map(([name, at]) => [name, [at].flat().map((i) => i + first)]));
const FOLK = from(ENEMY_ART.length, WARREN);
const HOST = from(ENEMY_ART.length + WARREN_ART.length, CLOCKWORK);
const MEN = from(ENEMY_ART.length + WARREN_ART.length + CLOCKWORK_ART.length, ARMY);
const DEAD = from(ENEMY_ART.length + WARREN_ART.length + CLOCKWORK_ART.length + ARMY_ART.length, RISEN);
export const ARTS = table({
  risen: table({
    rusher: [ART.RUSHER, ART.RUSHER_POT, ART.RUSHER_COLANDER, ART.RUSHER_ARM], shooter: [ART.SHOOTER], flyer: [ART.FLYER, ART.FLYER_HELM], burster: [ART.BURSTER], brute: [ART.BRUTE],
    support: [ART.SUPPORT], thief: [ART.THIEF, ART.THIEF_LADEN], pile: [ART.PILE], hound: DEAD.HOUND, ghost: DEAD.GHOST, sexton: [ART.SEXTON],
  }),
  warren: table({
    rusher: FOLK.MOB, shooter: FOLK.SLINGER, flyer: FOLK.BAT, burster: FOLK.BOILER, brute: FOLK.MOVER,
    support: FOLK.TEA, thief: [...FOLK.TALLY, ...FOLK.TALLY_LADEN], mole: FOLK.MOLE, coat: FOLK.COAT, pitboss: FOLK.PITBOSS,
  }),
  clockwork: table({
    rusher: HOST.FOOTMAN, shooter: HOST.THROWER, flyer: HOST.WHIRLIGIG, burster: HOST.ALARM, brute: HOST.WAITER,
    support: HOST.TINKER, thief: [...HOST.CLOAK, ...HOST.CLOAK_LADEN], trolley: HOST.TROLLEY, musicbox: HOST.MUSICBOX, escapement: HOST.ESCAPEMENT,
  }),
  army: table({
    rusher: MEN.PIKEMAN, shooter: MEN.ORDERLY, flyer: MEN.PIGEON, burster: MEN.SAPPER, brute: MEN.CAVALRY,
    support: MEN.DRUMMER, thief: [...MEN.QUARTER, ...MEN.QUARTER_LADEN], balloon: MEN.BALLOON, ballista: MEN.BALLISTA, bellfounder: MEN.FOUNDER,
  }),
});
ENEMY_ART.push(...WARREN_ART, ...CLOCKWORK_ART, ...ARMY_ART, ...RISEN_ART);
