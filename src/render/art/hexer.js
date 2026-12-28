// The Hexer: a thin scholar in a robe that has been on fire, with a tall bent hat that still is, slightly. See rig.js;
// faces left.

import { rgba, mix, darken, lighten } from './color.js';
import { MAT } from './tex.js';
import { paint, strand, spline, rrect, fold, ellipse, glow } from './paint.js';
import { RAD, frame, ik, limb } from './parts.js';
import { cloakBehind, cloakFront, dressed } from './outfit.js';
import { bone, clamp, layDown, legs, lerp, lerp2, turn } from './rig.js';
import { censer, staff, tome } from '../weapon-art.js';
import { freeHand } from './poses.js';
import { ANYBODYS, draught, inHand, lens, pane, wormJar } from './arsenal.js';

export const BUILD = Object.freeze({ leg: 33, ankle: 3.2, hip: 35.4, settle: -0.6, stance: [7, -7.6], tall: 100 });
const TORSO = 22;
const SHOULDER = 7;
const UPPER = 11.6;
const FORE = 13;
const FELT = '#4d3a58'; // the hat
const GREY = '#a9a199'; // what hair he has left

const thigh = (far) => (ctx, K) => limb(ctx, K, 17, 6, 4.8, K.pal.hose, MAT.wool, { far });
const shin = (far) => (ctx, K) => limb(ctx, K, 16.2, 4.8, 3.6, K.pal.hose, MAT.wool, { far });
/** Pointed shoes, once fashionable. */
const slipper = (far, side) => (ctx, K) => {
  const toe = side ? 9.6 : 7.4;
  const P = spline([[2.5, -1, 0.4], [2.7, 3.1, 0.3], [-toe + 1, 3.1, 0.3], [-toe - 1.2, 1, 0.2], [-toe + 1.4, 1.2], [-3, -0.6], [-2.3, -2]], true, 0.6);
  paint(ctx, K, P, { col: mix(K.pal.leatherDark, FELT, 0.4), box: [-toe - 1.3, -2, 2.8, 3.2], kind: 'cyl', axis: 'x', tex: MAT.leather, far, ao: 0.7 });
};
const LEGS = { thigh: 17, shin: 16.2, wide: 4.6, half: 5, paintThigh: thigh, paintShin: shin, paintFoot: slipper };

/** The robe from the belt to the floor, hips at (0, 0): the hem swings to `f` in front and `h` behind, `up` off the ground. */
const robe = (f, h, up) => (ctx, K) => {
  const C = K.pal;
  const y = 32 - up;
  const P = spline([[-6, -7, 0.3], [-8, 2], [f + 1.6, y - 12], [f, y - 1, 0.2], [lerp(f, h, 0.2), y + 1.4, 0.2], [lerp(f, h, 0.36), y - 0.4, 0.2], [lerp(f, h, 0.55), y + 1.6, 0.2], [lerp(f, h, 0.75), y, 0.2], [h, y - 1.6, 0.2], [h - 1.8, y - 12], [8, 2], [6, -7, 0.3]], true, 0.5);
  paint(ctx, K, P, {
    col: C.plum, box: [Math.min(f, -9) - 1, -7, Math.max(h, 9) + 1, y + 2], kind: 'cyl', axis: 'y', tex: MAT.wool, ao: 0.6,
    detail: (c) => {
      for (let i = 0; i < 6; i++) { const t = (i + 0.5) / 6; fold(c, K, [[lerp(-5, 5, t), -6], [lerp(-6.6, 6.6, t), 8], [lerp(f, h, t), y]], 0.7, 0.5); }
      c.save(); // burnt along the bottom, and up one side
      const g = c.createLinearGradient(0, y + 1, 0, y - 9); g.addColorStop(0, rgba('#1d1418', 0.85)); g.addColorStop(1, rgba('#1d1418', 0));
      c.fillStyle = g; c.fillRect(f - 3, y - 10, h - f + 6, 12); c.restore();
      const patch = (x, py, w, col, a) => frame(c, [x, py], a, () => { c.fillStyle = rgba(col, 0.94); c.fillRect(-w / 2, -w / 2, w, w * 0.9); c.strokeStyle = rgba('#20151c', 0.85); c.lineWidth = 0.28; c.setLineDash([0.7, 0.55]); c.strokeRect(-w / 2, -w / 2, w, w * 0.9); c.setLineDash([]); });
      patch(-4.4, 9, 5, mix(C.woolGreen, C.linen, 0.3), 8); patch(3.4, 17, 5.8, mix(C.woolRed, C.linen, 0.35), -10); patch(-1, 1.4, 3.6, C.leather, 4);
    },
  });
};

/** Chest and shoulders, a sash, and the book chained to it. */
const chest = (tilt) => (ctx, K) => {
  const C = K.pal;
  const c1 = SHOULDER * Math.cos(tilt * RAD);
  const s1 = SHOULDER * Math.sin(tilt * RAD);
  const P = spline([[-c1 - 1, -TORSO - s1], [-c1 - 1.2, -TORSO + 6 - s1], [-6.2, -9], [-6.6, -4, 0.3], [6.6, -4.4, 0.3], [6.2, -9], [c1 + 1.2, -TORSO + 6 + s1], [c1 + 1, -TORSO + s1], [0, -TORSO - 1.8]], true, 0.6);
  paint(ctx, K, P, {
    col: C.plum, box: [-9, -TORSO - 3, 9, -4], kind: 'cyl', axis: 'y', tex: MAT.wool, ao: 0.6, bounce: false,
    detail: (c) => { fold(c, K, [[-1.6, -TORSO], [-2.4, -13], [-2, -5]], 0.8, 0.6); fold(c, K, [[4, -TORSO + 2], [4.6, -12], [3.4, -5]], 0.6, 0.45); c.fillStyle = rgba('#d8cba8', 0.8); for (const y of [-17, -13.6, -10.4]) { c.beginPath(); c.arc(-3.6, y, 0.55, 0, Math.PI * 2); c.fill(); } },
  });
  paint(ctx, K, spline([[-6.8, -8.4, 0.3], [6.8, -9, 0.3], [7, -5, 0.3], [-7, -4.4, 0.3]], true, 0.3), { col: C.feather, box: [-7, -9, 7, -4.4], kind: 'cyl', axis: 'x', tex: MAT.linen, ao: 0.6, shade: 1.1, detail: (c) => { for (const y of [-7.6, -6.4]) fold(c, K, [[-7, y + 0.6], [0, y], [7, y - 0.4]], 0.4, 0.5); } });
  const book = rrect(1.4, -5.4, 7.4, 9.4, 0.7);
  paint(ctx, K, rrect(2, -4.8, 7.6, 9.2, 0.5), { col: C.paper, box: [2, -4.8, 9.6, 4.4], kind: 'flat', face: [1, 0], ao: 0.4, detail: (c) => { c.strokeStyle = rgba('#7a6a4a', 0.6); c.lineWidth = 0.2; c.beginPath(); for (let x = 8.9; x < 9.7; x += 0.25) { c.moveTo(x, -5); c.lineTo(x, 5); } c.stroke(); } });
  paint(ctx, K, book, { col: mix(C.woolRed, C.leatherDark, 0.45), box: [1.4, -5.4, 8.8, 4], kind: 'soft', tex: MAT.leather, ao: 0.7, detail: (c) => { c.strokeStyle = rgba(C.brass, 0.9); c.lineWidth = 0.45; c.strokeRect(2.3, -4.5, 5.6, 7.6); c.beginPath(); c.arc(5.1, -0.7, 1.4, 0, Math.PI * 2); c.stroke(); c.fillStyle = rgba('#1d1418', 0.7); c.beginPath(); c.moveTo(8.8, 4); c.lineTo(5.6, 4); c.quadraticCurveTo(6.4, 1.8, 8.8, 1); c.fill(); } });
};

const upperArm = (far) => (ctx, K) => limb(ctx, K, UPPER, 5.8, 5.2, K.pal.plum, MAT.wool, { far, detail: (c) => fold(c, K, [[-2.4, 7], [0, 8.4], [2.4, 7.4]], 0.5, 0.5) });

/** Forearm in a sleeve wide enough to lose things in, and a thin hand at (0, FORE). */
const forearm = (far) => (ctx, K) => {
  const C = K.pal;
  limb(ctx, K, FORE - 1, 3, 2.4, C.skin, MAT.skin, { far });
  paint(ctx, K, spline([[-1.8, FORE - 2], [1.8, FORE - 2.2], [2, FORE + 0.6], [0.6, FORE + 2], [-1.4, FORE + 1.6]], true, 0.6), { col: C.skin, box: [-1.9, FORE - 2.2, 2.1, FORE + 2], kind: 'ball', tex: MAT.skin, far, ao: 0.7, detail: (c) => { c.fillStyle = rgba('#2b3350', 0.6); c.beginPath(); c.arc(0.8, FORE + 1.2, 0.7, 0, Math.PI * 2); c.fill(); } }); // ink
  const P = spline([[-2.6, -1.6], [2.6, -1.6], [3.4, 4], [5, 8.4, 0.2], [1.6, 9.6, 0.3], [-3.6, 9, 0.2], [-2.8, 4]], true, 0.5);
  paint(ctx, K, P, { col: C.plum, box: [-3.7, -1.7, 5.1, 9.7], kind: 'cyl', axis: 'y', tex: MAT.wool, far, ao: 0.7, detail: (c) => { fold(c, K, [[0.4, 0], [1.6, 4], [2.6, 9]], 0.6, 0.55); c.strokeStyle = rgba(C.feather, 0.8); c.lineWidth = 0.8; c.beginPath(); c.moveTo(-4, 8.4); c.quadraticCurveTo(1, 9.4, 5.4, 7.8); c.stroke(); } });
};

/** A hazel wand with a light at the end of it, held at (0, 0) and pointing along -x. */
const wand = (bright) => (ctx, K) => {
  const S = spline([[5, 0.5, 0.2], [-6, -0.4], [-12, 0.5], [-18.6, 0, 0.2]], false, 0.5);
  strand(ctx, K, S, K.pal.wood, 1.2, { dark: K.pal.woodDark });
  paint(ctx, K, ellipse(-3.6, -0.2, 1, 0.9), { col: K.pal.wood, box: [-4.6, -1.1, -2.6, 0.7], kind: 'ball', tex: MAT.wood });
  glow(ctx, -19.4, 0, 9 + 4 * bright, '#ffd778', 0.75);
  glow(ctx, -19.4, 0, 3.6, '#fffbe6', 1);
  ctx.strokeStyle = rgba('#fff6cf', 0.9); ctx.lineWidth = 0.4; ctx.lineCap = 'round'; ctx.beginPath();
  for (let i = 0; i < 8; i++) { const a = i * 0.785 + 0.2; const r = (i % 2 ? 3 : 4.6) * (0.8 + 0.4 * bright); ctx.moveTo(-19.4 + Math.cos(a) * 1.4, Math.sin(a) * 1.4); ctx.lineTo(-19.4 + Math.cos(a) * r, Math.sin(a) * r); }
  ctx.stroke();
};

/** What he casts with, in the hand at `at`. A staff leans back over his shoulder and is brought down; a censer hangs, and is swung out. */
function hold(pen, family, at, act, ready) {
  const { aim, push, clock, held, swing, raise } = act;
  if (family === 'anybody') inHand(pen, ANYBODYS[held], act, at, ready);
  else if (held === 'burningglass') pen.part('lens', at, lerp(44, aim, ready), [-36, -15, 9, 15], lens);
  else if (held === 'stainedglass') pen.part('pane', at, lerp(10, aim * 0.5, ready), [-32, -36, 14, 20], pane);
  else if (held === 'glowwormjar') pen.part('jar', at, 3 * Math.sin(clock * 3), [-27, -36, 27, 27], (c, K) => { c.translate(-4, 6); wormJar(c, K); });
  else if (held === 'bottleddraught') pen.part('draught', at, lerp(60, aim, ready), [-42, -10, 13, 10], draught);
  else if (family === 'tome') pen.part(held, at, lerp(-78 + 4 * Math.sin(clock * 2.4), aim + swing, raise), [-37, -14, 4, 14], tome(held === 'overduebook'));
  else if (family === 'staff') pen.part(`staff${push > 0.4 ? 1 : 0}`, at, lerp(82, aim + 46 - (push > 0 ? 46 : 22) * push, ready), [-56, -20, 33, 20], staff(push > 0.4 ? 1 : 0));
  else if (family === 'censer') pen.part('censer', at, lerp(-90 + 7 * Math.sin(clock * 3), aim, Math.sin(Math.max(0, push) * Math.PI * 0.5) * ready), [-41, -15, 3, 15], censer);
  else pen.part(`wand${push > 0.4 ? 1 : 0}`, at, aim + 58 * Math.max(0, -push), [-34, -14, 7, 14], wand(push > 0.4 ? 1 : 0));
}

/** The head, centre at (0, 0): spectacles, a singed beard, and the hat, or (`bare`) what is under it. */
const head = (out, bare) => (ctx, K) => {
  const C = K.pal;
  const Ls = K.light.shadowCol;
  paint(ctx, K, spline([[1.6, -2], [5, -1.6], [5.6, 2.4], [4, 5.6, 0.2], [2.6, 3.4], [1.4, 5, 0.2], [0.8, 1.6]], true, 0.5), { col: GREY, box: [0.6, -2.2, 5.8, 5.8], kind: 'soft', tex: [['fiber', 0.1, 'overlay', 0.7]], ao: 0.6 }); // hair, over the collar
  const face = spline([[-4, -3.4], [-4.9, -1.4], [-4.7, -0.5, 0.3], [-7.4, 1.5, 0.2], [-6.9, 2.4, 0.3], [-4.9, 2.4, 0.3], [-4.7, 4], [-2.6, 5.4], [1.6, 4], [2.6, 0], [2, -3]], true, 0.55);
  paint(ctx, K, face, {
    col: mix(C.skin, C.bone, 0.25), box: [-7.5, -3.6, 2.7, 5.5], kind: 'ball', tex: MAT.skin, ao: 0.6, cast: false,
    over: (c) => {
      const g = c.createLinearGradient(0, -3.4, 0, 1); g.addColorStop(0, rgba(Ls, 0.8)); g.addColorStop(1, rgba(Ls, 0));
      c.globalCompositeOperation = 'multiply'; c.fillStyle = g; c.fillRect(-8, -3.6, 11, 4.8); c.globalCompositeOperation = 'source-over';
      c.strokeStyle = rgba('#5a2d22', 0.7); c.lineWidth = 0.28; c.beginPath(); c.moveTo(-4.8, 3.4); c.lineTo(-3.6, 3.3); c.stroke();
      c.strokeStyle = rgba('#20140f', 0.9); c.lineWidth = 0.4; c.lineCap = 'round'; c.beginPath(); if (out) { c.moveTo(-4.3, 0.2); c.lineTo(-3.4, 0.4); } else { c.moveTo(-4, -0.2); c.lineTo(-3.96, 0.25); } c.stroke();
    },
  });
  // the beard on this side burnt shorter than it was
  const B = spline([[-4.9, 3.2, 0.3], [-5.6, 5.6], [-5, 9.6, 0.2], [-3.6, 7.4, 0.2], [-2.6, 8.4, 0.2], [-1.4, 6, 0.2], [0.8, 5.6, 0.3], [2, 1.6, 0.4], [-0.6, 3], [-3, 4.2]], true, 0.5);
  paint(ctx, K, B, { col: GREY, box: [-5.8, 1.6, 2.1, 9.7], kind: 'ball', tex: [['fiber', 0.09, 'overlay', 0.9]], ao: 0.7, detail: (c) => { c.strokeStyle = rgba(darken(GREY, 0.4), 0.7); c.lineWidth = 0.3; c.beginPath(); for (let i = 0; i < 9; i++) { c.moveTo(-5 + i * 0.7, 3); c.quadraticCurveTo(-5.2 + i * 0.6, 6, -4.8 + i * 0.5, 10); } c.stroke(); c.fillStyle = rgba('#1d1418', 0.55); c.fillRect(-2.6, 6, 5, 4); } });
  if (bare) { // not much
    paint(ctx, K, spline([[-4.4, -2.4, 0.3], [-4.4, -5], [-1.6, -7], [2.4, -6.6], [5, -3.8], [5.2, -1, 0.3], [1.8, -1.4]], true, 0.6), { col: mix(C.skin, C.bone, 0.25), box: [-4.6, -7, 5.4, -0.8], kind: 'ball', tex: MAT.skin, ao: 0.6, gloss: 0.5, cast: false });
    paint(ctx, K, spline([[0.8, -2.2, 0.3], [2.8, -3.4], [5.4, -3.2], [6.2, -0.6], [5.6, 2.2, 0.3], [1.6, 1.4]], true, 0.6), { col: GREY, box: [0.8, -3.5, 6.3, 2.3], kind: 'soft', tex: [['fiber', 0.1, 'overlay', 0.7]], ao: 0.6 });
  }
  spectacles(ctx, K);
  if (bare) return;
  // the hat
  const cone = spline([[-5.8, -3.6, 0.3], [-5, -10], [-3.4, -18], [0.6, -27], [5.4, -32], [11.4, -32.6], [15.2, -28.8, 0.2], [10.6, -28.4], [7.6, -24], [6.8, -15], [7, -4, 0.3]], true, 0.6);
  paint(ctx, K, cone, {
    col: FELT, box: [-6, -33, 15.4, -3.4], kind: 'cyl', axis: 'y', tex: MAT.wool, ao: 0.7,
    detail: (c) => {
      fold(c, K, [[-3.6, -17], [2, -16.4], [6.8, -19]], 0.9, 0.7); fold(c, K, [[-1.6, -23], [3, -23.4], [8, -25.6]], 0.8, 0.7); fold(c, K, [[-4.6, -11], [0.6, -10], [6.8, -12]], 0.6, 0.5);
      frame(c, [2.4, -13.4], 12, () => { c.fillStyle = rgba(mix(C.feather, C.linen, 0.3), 0.92); c.fillRect(-2.2, -2.2, 4.4, 4.2); c.strokeStyle = rgba('#20151c', 0.85); c.lineWidth = 0.28; c.setLineDash([0.7, 0.55]); c.strokeRect(-2.2, -2.2, 4.4, 4.2); c.setLineDash([]); });
      const g = c.createRadialGradient(14.6, -29, 0, 14.6, -29, 8); g.addColorStop(0, rgba('#120c10', 0.95)); g.addColorStop(1, rgba('#120c10', 0)); c.fillStyle = g; c.fillRect(5, -34, 12, 13);
      c.fillStyle = rgba(C.woolRed, 0.95); c.fillRect(-8, -7.4, 17, 2.8); c.fillStyle = C.brass; c.fillRect(-4.4, -8, 3.2, 3.8); c.fillStyle = FELT; c.fillRect(-3.5, -7.1, 1.4, 2);
    },
  });
  glow(ctx, 14.8, -29, 4.6, '#ff8a3a', 0.8); // and it is not quite out
  for (let i = 0; i < 9; i++) { const t = i / 8; const x = 15 + Math.sin(t * 5) * 1.8 + t * 3; const y = -30 - t * 15; const r = 1.1 + t * 2.4; const g = ctx.createRadialGradient(x, y, 0, x, y, r); const a = 0.3 * (1 - t); g.addColorStop(0, rgba('#cfc8d4', a)); g.addColorStop(1, rgba('#cfc8d4', 0)); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); }
  const brim = spline([[-13.4, -2.4, 0.3], [-7, -4.8], [1, -5], [8.4, -4.6], [14, -1, 0.3], [8, -1.6], [0.6, -1.4], [-6, -1.8]], true, 0.6);
  paint(ctx, K, brim, { col: lighten(FELT, 0.05), box: [-13.5, -5, 14, -1], kind: 'cyl', axis: 'x', tex: MAT.wool, ao: 0.6 });
};
/** His spectacles, mended at the bridge. */
function spectacles(ctx, K) {
  ctx.save();
  ctx.fillStyle = rgba('#dfeaf0', 0.35); ctx.fill(ellipse(-3.9, 0.1, 1.35, 1.5));
  ctx.strokeStyle = K.pal.brass; ctx.lineWidth = 0.42; ctx.stroke(ellipse(-3.9, 0.1, 1.35, 1.5));
  ctx.beginPath(); ctx.moveTo(-2.5, 0); ctx.lineTo(2, -0.4); ctx.moveTo(-5.2, 0); ctx.lineTo(-6, 0.3); ctx.stroke();
  ctx.strokeStyle = rgba('#ffffff', 0.8); ctx.lineWidth = 0.3; ctx.beginPath(); ctx.moveTo(-4.6, -0.5); ctx.lineTo(-4.1, -0.9); ctx.stroke();
  ctx.restore();
}

/** How gear sits on him: see outfit.js. A coat goes on over the robe. */
const FIT = {
  torso: TORSO, shoulder: SHOULDER, arm: [UPPER, 6.4, 5.8], leg: [16.2, 5.6, 4.6], fore: 0, ankle: 3.2,
  chest: 'chest', skirted: false, skirt: [7, 9, 2, 5.2], helm: [0.5, -2.9, 0.98],
  bare: { head: (out) => head(out, true) },
};

/** Draw him. act: aim, raise, push (-1 drawn back, 1 a spell just cast), family of the weapon, clock, wear (outfit.js). Returns where the spell leaves the wand. */
export function hexer(plain, p, act) {
  const { aim } = act;
  const pen = dressed(plain, act.wear, FIT);
  const ready = (0.45 + 0.55 * act.raise) * (1 - p.low);
  const lean = p.lean * 0.8 + (2 - aim * 0.1 + 7 * act.push + 13 * (act.follow || 0)) * (1 - p.low);
  const hip = [-p.u, -p.h];
  const back = (x, y) => turn(hip, -lean, x, y);
  const neck = back(-0.6, -TORSO);
  const tilt = clamp(aim * 0.3, -20, 24) * (1 - p.low) - lean * 0.45;
  const shN = turn(neck, tilt, -SHOULDER, 2);
  const shF = turn(neck, tilt, SHOULDER, 2);
  const nod = clamp(aim, -60, 60) * 0.35 * (1 - p.low) + p.head;
  const headC = turn(neck, nod * 0.5, -1.6, -6);
  const av = [-Math.cos(aim * RAD), -Math.sin(aim * RAD)];
  layDown(pen, p, 8);
  cloakBehind(pen, act, p, neck);
  legs(pen, p, lean, LEGS);

  const q = (v) => Math.round(v / 5) * 5;
  const front = Math.max(p.nu, p.fu);
  const hind = Math.min(p.nu, p.fu);
  // the robe goes where the feet go, and lies over whichever is on the ground
  const out = q(p.wide * 8);
  const up = q(Math.max(0, 33.8 - p.h)) + out * 0.7; // sitting down, he sits on it; gliding, it is all the sail he has
  pen.part(`robe${q(front)},${q(hind)},${up}`, hip, -lean * 0.3 - p.wind * 4, [-40, -9, 40, 36], robe(clamp(-q(front) - 6, -26, -8) - out, clamp(-q(hind) + 7, 8, 28) + out, up), true);

  const handF = p.low > 0.5 ? [shF[0] - 4, shF[1] - 20] : freeHand(act, turn(shF, tilt, -9, 13 + p.wide * -22 - 15 * p.arms), shF, turn(headC, nod, -8, 4), 22.5);
  const elbowF = ik(shF, handF, UPPER, FORE, -1);
  bone(pen, 'armF', shF, elbowF, UPPER, 4, upperArm(0.3));
  const tq = clamp(Math.round((tilt + lean) / 8), -4, 4) * 8;
  pen.part(`chest${tq}`, hip, -lean, [-11, -28, 11, 6], chest(tq), true);
  cloakFront(pen, act, neck, tilt, FIT);
  bone(pen, 'foreF', elbowF, handF, FORE, 5.4, forearm(0.2), true);
  const cocked = Math.max(0, -act.push);
  const span = 20 + (act.push > 0 ? 4 : 13) * act.push; // the arm is thrust out with a spell, and before one drawn in and up
  let handN = p.low > 0.5 ? turn(neck, tilt, -6, 15) : lerp2([shN[0] - 9, shN[1] + 13 - 14 * p.arms], [shN[0] + av[0] * span, shN[1] + av[1] * span - 9 * cocked], ready);
  if (act.family === 'tome' && p.low < 0.5) { // swung by its strap, from over his shoulder
    const a = (aim + act.swing) * RAD;
    const r = lerp(13, 23, act.reach);
    handN = lerp2([shN[0] - 7, shN[1] + 17 - 14 * p.arms], [shN[0] - Math.cos(a) * r, shN[1] - Math.sin(a) * r], act.raise);
  }
  const elbowN = ik(shN, handN, UPPER, FORE, -1);
  bone(pen, 'armN', shN, elbowN, UPPER, 4, upperArm(0));
  if (p.low < 0.5) hold(pen, act.family, handN, act, ready);
  bone(pen, 'foreN', elbowN, handN, FORE, 5.4, forearm(0), true);
  pen.part(p.low > 0.5 ? 'headOut' : 'head', headC, nod, [-15, -50, 24, 11], head(p.low > 0.5), true);
  return [handN[0] + av[0] * 19, handN[1] + av[1] * 19];
}
