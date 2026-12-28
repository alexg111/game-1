// The Warden: a solid woman in a kettle helm who stands in the way, professionally. Her shield used to be a front door.
// See rig.js; faces left.

import { rgba, mix, lighten } from './color.js';
import { MAT, pattern } from './tex.js';
import { paint, spline, poly, rrect, fold, ellipse } from './paint.js';
import { RAD, ik, limb } from './parts.js';
import { bone, clamp, layDown, legs, lerp, lerp2, turn, within } from './rig.js';
import { boathook, darts, harpoonHeld, javelin } from '../weapon-art.js';
import { cloakBehind, cloakFront, dressed } from './outfit.js';
import { freeHand } from './poses.js';
import { table } from '../util.js';
import { ANYBODYS, barnDoor, barrow, curtainPole, inHand, lid } from './arsenal.js';

export const BUILD = Object.freeze({ leg: 31, ankle: 3.6, hip: 33.8, settle: -0.4, stance: [9.4, -9.8], tall: 78 });
const THIGH = 16;
const SHIN = 15.2;
const TORSO = 21.6;
const SHOULDER = 9.2;
const UPPER = 11;
const FORE = 12.6;
const OCHRE = '#b98a36';
const HAIR = '#5b3524';
const DOOR = '#3f6f73';

const rust = (c, K, x, y, w, h, a = 0.8) => { c.save(); c.globalAlpha = a; c.fillStyle = pattern(c, 'rust', 0.12, x, y); c.fillRect(x, y, w, h); c.restore(); };

const thigh = (far) => (ctx, K) => limb(ctx, K, THIGH, 9, 7, K.pal.hose, MAT.wool, { far, bulge: 0.08, rimK: 0.5, detail: (c) => fold(c, K, [[-3.6, 11], [0, 12.4], [3.6, 11.2]], 0.5, 0.5) });
/** Lower leg: a plain iron greave, strapped on behind, with a round knee to it. */
const shin = (far) => (ctx, K) => {
  const C = K.pal;
  limb(ctx, K, SHIN, 6.8, 5, C.leatherDark, MAT.leather, { far, bulge: 0.14 });
  const P = spline([[-3.6, 1.4, 0.3], [0, 0.4], [2.6, 1.4, 0.3], [2.2, 8], [1.6, SHIN - 0.6, 0.3], [-2.8, SHIN - 0.4, 0.3], [-3.9, 7]], true, 0.6);
  paint(ctx, K, P, { col: C.iron, box: [-4, 0.4, 2.7, SHIN], kind: 'cyl', axis: 'y', tex: MAT.iron, far, ao: 0.6, gloss: 0.6, rimK: 0.7, detail: (c) => { rust(c, K, -5, 6, 9, 11); c.strokeStyle = rgba(K.light.shadowCol, 0.45); c.lineWidth = 0.4; c.beginPath(); c.moveTo(-1.4, 1); c.lineTo(-1.2, SHIN); c.stroke(); } });
  paint(ctx, K, ellipse(-0.4, 0, 4, 3.5), { col: C.iron, box: [-4.4, -3.5, 3.6, 3.5], kind: 'ball', tex: MAT.iron, far, ao: 0.7, gloss: 0.8, rimK: 0.7, detail: (c) => rust(c, K, -5, -4, 10, 8, 0.6) });
};
const boot = (far, side) => (ctx, K) => {
  const C = K.pal;
  const toe = side ? 9 : 6.8;
  paint(ctx, K, spline([[3.2, -1.6, 0.4], [3.4, 3.5, 0.3], [-toe + 0.8, 3.5, 0.3], [-toe - 0.2, 2], [-toe + 1.4, 0.2], [-3.8, -1.4], [-2.8, -3]], true, 0.6), {
    col: C.leatherDark, box: [-toe - 0.3, -3, 3.5, 3.6], kind: 'cyl', axis: 'x', tex: MAT.leather, far, ao: 0.7,
    detail: (c) => { c.fillStyle = rgba('#1c130d', 0.85); c.fillRect(-toe - 1, 2.6, toe + 6, 1); c.globalAlpha = 0.5 * K.wear + 0.25; c.fillStyle = pattern(c, 'grime', 0.08, 4, 2); c.fillRect(-toe - 1, 0.4, toe + 6, 3.2); },
  });
};
const LEGS = { thigh: THIGH, shin: SHIN, wide: 7, half: 6.4, paintThigh: thigh, paintShin: shin, paintFoot: boot };

const upperArm = (far) => (ctx, K) => {
  limb(ctx, K, UPPER, 7, 6, K.pal.linen, MAT.linen, { far, detail: (c) => { for (let y = 3; y < 11; y += 2.2) fold(c, K, [[-3.6, y], [0, y + 0.8], [3.6, y]], 0.4, 0.5); } });
  paint(ctx, K, spline([[-4.4, 0], [-3.4, -3.8], [0.4, -4.8], [4, -3.4], [4.8, 0.6], [3.4, 4, 0.3], [-3.2, 4.2, 0.3]], true, 0.6), { col: K.pal.iron, box: [-4.5, -4.8, 4.9, 4.3], kind: 'ball', tex: MAT.iron, far, ao: 0.7, gloss: 0.8, detail: (c) => { rust(c, K, -5, -5, 10, 10); c.fillStyle = K.pal.brass; for (const x of [-2.4, 0.2, 2.6]) { c.beginPath(); c.arc(x, 2.6, 0.45, 0, Math.PI * 2); c.fill(); } } });
};
/** Forearm in a quilted sleeve and a leather gauntlet; the fist closes round (0, FORE). */
function forearm(ctx, K) {
  const C = K.pal;
  limb(ctx, K, FORE - 3, 6, 4.8, C.linen, MAT.linen, { detail: (c) => { for (let y = 1; y < 6; y += 2) fold(c, K, [[-3, y], [0, y + 0.7], [3, y]], 0.4, 0.5); } });
  paint(ctx, K, spline([[-3.4, 5.4, 0.3], [3.4, 5.2, 0.3], [2.6, FORE - 2], [2.9, FORE + 0.4], [1.8, FORE + 2.5], [-1.6, FORE + 2.6], [-2.9, FORE + 0.2], [-2.5, FORE - 2.4]], true, 0.5), { col: C.leather, box: [-3.5, 5.2, 3.5, FORE + 2.7], kind: 'cyl', axis: 'y', tex: MAT.leather, ao: 0.7, detail: (c) => { c.strokeStyle = rgba('#24160d', 0.7); c.lineWidth = 0.3; c.beginPath(); for (const x of [-1.2, 0.2, 1.6]) { c.moveTo(x, FORE - 0.2); c.lineTo(x, FORE + 2.6); } c.moveTo(-4, 7.4); c.lineTo(4, 7.2); c.stroke(); } });
}

/** Body from neck to belt: a breastplate beaten out more than once, over a quilted coat. */
const trunk = (tilt) => (ctx, K) => {
  const C = K.pal;
  const c1 = SHOULDER * Math.cos(tilt * RAD);
  const s1 = SHOULDER * Math.sin(tilt * RAD);
  paint(ctx, K, spline([[-c1 - 1, -TORSO - s1], [-c1 - 1, -TORSO + 7 - s1], [-8.2, -9], [-9.4, -4, 0.3], [9.4, -4.4, 0.3], [8.4, -9], [c1 + 1, -TORSO + 7 + s1], [c1 + 1, -TORSO + s1], [0, -TORSO - 1.4]], true, 0.6), { col: C.linen, box: [-10.6, -TORSO - 4, 10.6, -4], kind: 'cyl', axis: 'y', tex: MAT.linen, ao: 0.6, bounce: false });
  const P = spline([[-c1 + 1.6, -TORSO + 0.6 - s1, 0.3], [-c1 + 0.6, -TORSO + 6 - s1], [-8.8, -13], [-7.4, -8], [-7.6, -5, 0.3], [0.4, -3.6], [7.8, -5.4, 0.3], [7.4, -8.4], [8.4, -13], [c1 - 0.6, -TORSO + 6 + s1], [c1 - 1.8, -TORSO + 1 + s1, 0.3], [2.6, -TORSO + 2.6], [-3, -TORSO + 2.4]], true, 0.55);
  paint(ctx, K, P, {
    col: C.iron, box: [-9.4, -TORSO - 1, 9.4, -3.6], kind: 'ball', tex: MAT.iron, ao: 0.7, gloss: 0.7,
    detail: (c) => { rust(c, K, -10, -TORSO, 20, 20, 0.85); c.strokeStyle = rgba(K.light.shadowCol, 0.45); c.lineWidth = 0.5; c.beginPath(); c.moveTo(-2, -TORSO + 3); c.quadraticCurveTo(-3.4, -12, -2, -4); c.stroke(); },
    over: (c) => { c.fillStyle = rgba(K.light.shadowCol, 0.5); c.beginPath(); c.ellipse(3.4, -13.4, 2, 1.5, 0.5, 0, Math.PI * 2); c.fill(); c.strokeStyle = rgba(K.light.keyCol, 0.55); c.lineWidth = 0.35; c.beginPath(); c.ellipse(3.4, -13.4, 2, 1.5, 0.5, 0.4, 2.3); c.stroke(); },
  });
};

/** The skirts of a tabard over a quilted coat, on thighs at `a` and `b`. */
const skirt = (a, b) => (ctx, K) => {
  const C = K.pal;
  const at = (deg, side, len, out) => { const s = Math.sin(deg * RAD); const c = Math.cos(deg * RAD); return [side - s * len - c * out, 0.5 + c * len - s * out]; };
  const f = at(a, -3, 12.4, 5.8 - Math.max(0, a - 40) * 0.05);
  const h = at(b, 3, 12.4, -5.8);
  const low = Math.max(f[1], h[1]) * 0.5 + 7.4;
  const P = spline([[-9.2, -6, 0.3], [-11.4, 0], [...f, 0.3], [f[0] * 0.5, lerp(f[1], low, 0.7) + 0.8, 0.3], [0, low, 0.3], [h[0] * 0.5, lerp(h[1], low, 0.7) + 0.8, 0.3], [...h, 0.3], [11.4, 0], [9.2, -6.4, 0.3]], true, 0.55);
  const box = [Math.min(-11.6, f[0]) - 0.6, -7, Math.max(11.6, h[0]) + 0.6, Math.max(low, f[1], h[1]) + 1.4];
  paint(ctx, K, P, {
    col: OCHRE, box, kind: 'cyl', axis: 'y', tex: MAT.wool, ao: 0.6,
    detail: (c) => {
      for (let i = 0; i < 7; i++) { const t = (i + 0.5) / 7; fold(c, K, [[lerp(-8, 8, t), -5], [lerp(-10, 10, t), 3], [lerp(f[0], h[0], t), 15]], 0.6, 0.5); }
      c.strokeStyle = rgba(C.woolRed, 0.8); c.lineWidth = 1; c.stroke(spline([[f[0], f[1] - 1.6], [0, low - 1.8], [h[0], h[1] - 1.6]], false, 0.6));
      c.globalAlpha = 0.6 * K.wear; c.fillStyle = pattern(c, 'grime', 0.13, 1, 4); c.fillRect(box[0], 3, box[2] - box[0], 14); c.globalAlpha = 1;
    },
  });
  paint(ctx, K, poly([[-9.8, -7.6], [9.8, -8.2], [10, -4.6], [-10, -4]]), { col: C.leatherDark, box: [-10, -8.2, 10, -4], kind: 'cyl', axis: 'x', tex: MAT.leather, ao: 0.6 });
  paint(ctx, K, rrect(-5, -8.8, 4.6, 5, 0.8), { col: C.iron, box: [-5, -8.8, -0.4, -3.8], kind: 'ball', tex: MAT.iron, gloss: 1, ao: 0.7, detail: (c) => { c.fillStyle = rgba('#21160d', 0.85); c.fillRect(-3.9, -7.6, 2.3, 2.6); } });
  // the key to the door, in case
  const k = [[6, -5], [6.4, 2.4]];
  ctx.strokeStyle = mix(C.brass, K.light.shadowCol, 0.4); ctx.lineWidth = 1; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(...k[0]); ctx.lineTo(...k[1]); ctx.moveTo(6.4, 2.2); ctx.lineTo(8, 2); ctx.moveTo(6.3, 0.8); ctx.lineTo(7.6, 0.6); ctx.stroke();
  ctx.lineWidth = 0.8; ctx.beginPath(); ctx.arc(6, -4.4, 1.4, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = lighten(C.brass, 0.3); ctx.lineWidth = 0.35; ctx.beginPath(); ctx.moveTo(5.8, -3); ctx.lineTo(6.2, 2); ctx.stroke();
};

/** The head in profile, centre at (0, 0): a broken nose, a long plait, a kettle helm, or (`bare`) her hair. */
const head = (out, bare) => (ctx, K) => {
  const C = K.pal;
  const Ls = K.light.shadowCol;
  paint(ctx, K, spline([[1, -3], [5.6, -2.6], [6.4, 2.4], [4.8, 6.4], [2, 6], [0.2, 2]], true, 0.6), { col: HAIR, box: [0, -3.2, 6.6, 6.6], kind: 'ball', tex: [['fiber', 0.1, 'overlay', 0.8]], ao: 0.7 });
  const face = spline([[-4.4, -3.4], [-5.4, -1.6], [-5.1, -0.6, 0.3], [-6.2, 0.4, 0.3], [-6.9, 1.8, 0.3], [-5.5, 2.3, 0.3], [-5.8, 3.1, 0.3], [-5.2, 3.6, 0.3], [-5.4, 4.8], [-3.6, 6.2], [0.4, 4.6], [2.2, 0.6], [1.4, -3]], true, 0.55);
  paint(ctx, K, face, {
    col: mix(C.skin, '#b9764f', 0.24), box: [-7, -3.5, 2.3, 6.3], kind: 'ball', tex: MAT.skin, ao: 0.6, cast: false,
    detail: (c) => { c.fillStyle = rgba('#b0523c', 0.32); c.beginPath(); c.ellipse(-3.4, 2, 1.7, 1.2, 0, 0, Math.PI * 2); c.fill(); },
    over: (c) => {
      const g = c.createLinearGradient(0, -3.4, 0, 0.8); g.addColorStop(0, rgba(Ls, 0.8)); g.addColorStop(1, rgba(Ls, 0));
      c.globalCompositeOperation = 'multiply'; c.fillStyle = g; c.fillRect(-8, -3.6, 11, 4.6); c.globalCompositeOperation = 'source-over';
      c.lineCap = 'round'; c.strokeStyle = rgba('#2a1710', 0.9); c.lineWidth = 0.55; c.beginPath(); if (out) { c.moveTo(-5, -1.7); c.lineTo(-3.1, -2); } else { c.moveTo(-5.2, -1.4); c.lineTo(-3.2, -1.3); } c.stroke();
      c.lineWidth = 0.4; c.beginPath(); if (out) { c.moveTo(-4.8, -0.1); c.quadraticCurveTo(-4.1, 0.4, -3.5, 0); } else { c.moveTo(-4.8, -0.3); c.lineTo(-3.6, -0.2); } c.stroke();
      if (!out) { c.fillStyle = rgba('#fff4dc', 0.6); c.beginPath(); c.arc(-4.4, -0.35, 0.15, 0, Math.PI * 2); c.fill(); }
      c.strokeStyle = rgba('#6a2d22', 0.85); c.lineWidth = 0.36; c.beginPath(); c.moveTo(-5.6, 3.2); c.lineTo(-3.8, 3.4); c.stroke();
      c.strokeStyle = rgba(mix(C.skin, Ls, 0.5), 0.8); c.lineWidth = 0.26; c.beginPath(); c.moveTo(-3.4, 0.9); c.lineTo(-2, 2.6); c.stroke(); // a scar she does not discuss
    },
  });
  if (bare) {
    paint(ctx, K, spline([[-4.9, -2.6, 0.3], [-4.8, -5.2], [-1.6, -7.3], [2.8, -6.8], [6, -3.6], [6.6, 0.4], [4.6, 3.4, 0.3], [2, 0.8], [0.4, -1.6], [-2, -3]], true, 0.6), { col: HAIR, box: [-5, -7.4, 6.7, 3.5], kind: 'ball', tex: [['fiber', 0.1, 'overlay', 0.8]], ao: 0.7, detail: (c) => { fold(c, K, [[-3.8, -4.8], [1.4, -4.4], [5.4, 0.8]], 0.4, 0.5); fold(c, K, [[-1.6, -6.6], [3, -5], [6, -1]], 0.35, 0.4); } });
    return;
  }
  // strap and helm: a broad iron brim like an upturned basin
  ctx.strokeStyle = C.leatherDark; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(0.8, -2); ctx.quadraticCurveTo(0.2, 4, -3.4, 6); ctx.stroke();
  paint(ctx, K, spline([[-6, -3.4, 0.3], [-5.6, -7], [-3, -10], [0.6, -11], [4.2, -9.8], [6.6, -6.8], [6.8, -3.4, 0.3]], true, 0.6), {
    col: C.iron, box: [-6, -11, 6.8, -3.2], kind: 'ball', tex: MAT.iron, ao: 0.7, gloss: 0.8,
    detail: (c) => { rust(c, K, -7, -12, 15, 10, 0.9); c.strokeStyle = rgba(Ls, 0.55); c.lineWidth = 0.6; c.beginPath(); c.moveTo(0.6, -11); c.quadraticCurveTo(-0.8, -7, -0.4, -3); c.stroke(); },
  });
  paint(ctx, K, spline([[-11.4, -0.6, 0.3], [-7, -4], [0.4, -4.8], [7.6, -4], [12, -0.8, 0.3], [7, -1.6], [0.4, -2.2], [-6.4, -1.6]], true, 0.6), { col: C.iron, box: [-11.5, -4.9, 12.1, -0.6], kind: 'cyl', axis: 'x', tex: MAT.iron, ao: 0.6, gloss: 0.9, detail: (c) => { rust(c, K, -12, -5, 25, 5, 0.8); c.fillStyle = C.brass; for (let x = -6; x < 8; x += 3) { c.beginPath(); c.arc(x, -3.6, 0.45, 0, Math.PI * 2); c.fill(); } } });
};

/** Her plait, hanging from (0, 0). */
function plait(ctx, K) {
  for (let i = 0; i < 6; i++) { const y = 1.4 + i * 2.7; const w = 2.3 - i * 0.16; paint(ctx, K, ellipse(i % 2 ? 0.5 : -0.5, y, w, 2, i % 2 ? 0.5 : -0.5), { col: HAIR, box: [-w - 1, y - 2, w + 1, y + 2], kind: 'ball', tex: [['fiber', 0.09, 'overlay', 0.8]], ao: 0.7, rimK: 0.5 }); }
  paint(ctx, K, rrect(-1.4, 16.4, 2.8, 1.6, 0.5), { col: K.pal.woolRed, box: [-1.4, 16.4, 1.4, 18], kind: 'cyl', axis: 'y', tex: MAT.wool, ao: 0.5 });
  paint(ctx, K, spline([[-1, 17.6], [1, 17.6], [1.4, 20.6], [0, 22.6, 0.2], [-1.4, 20.4]], true, 0.5), { col: HAIR, box: [-1.5, 17.6, 1.5, 22.6], kind: 'cyl', axis: 'y', tex: [['fiber', 0.08, 'overlay', 0.8]], ao: 0.5 });
}

/** The shield, held by its middle at (0, 0): most of a cottage door, with the furniture still on it. */
function door(ctx, K) {
  const C = K.pal;
  const P = spline([[-11.4, -21, 0.2], [-6, -24.6], [2, -25.4], [9.6, -22.6, 0.3], [11.4, -20, 0.2], [11.2, 17.6, 0.1], [8, 19.4, 0.1], [5, 17.8, 0.1], [1.6, 20.6, 0.1], [-3.4, 18.4, 0.1], [-7, 20.4, 0.1], [-11.2, 18, 0.1]], true, 0.4);
  paint(ctx, K, P, {
    col: mix(DOOR, C.woodOld, 0.22), box: [-11.5, -25.5, 11.5, 20.7], kind: 'soft', tex: MAT.wood, texUnit: 1.3, ao: 0.6,
    detail: (c) => {
      c.save(); c.globalAlpha = 0.95; // where the paint has gone
      for (const [x, y, w, h] of [[-11, 11, 23, 11], [6, -22, 6, 9], [-12, -6, 4, 10], [-3, 2, 4, 5]]) { c.fillStyle = pattern(c, 'lichen', 0.16, x, y); c.globalCompositeOperation = 'multiply'; c.fillRect(x, y, w, h); }
      c.restore();
      c.save(); c.globalAlpha = 0.65; c.fillStyle = pattern(c, 'grime', 0.18, 2, 2); c.fillRect(-12, 4, 24, 18); c.restore();
      for (const x of [-5.6, 0.2, 5.8]) { c.strokeStyle = rgba('#16201f', 0.8); c.lineWidth = 0.7; c.beginPath(); c.moveTo(x, -26); c.lineTo(x - 0.2, 21); c.stroke(); c.strokeStyle = rgba(K.light.keyCol, 0.3); c.lineWidth = 0.3; c.beginPath(); c.moveTo(x + 0.6, -26); c.lineTo(x + 0.4, 21); c.stroke(); }
      for (const [x, y, a] of [[-8, -12, 0.6], [3, -17, -0.4], [8, 6, 0.9], [-2.6, 13, 0.3]]) { c.strokeStyle = rgba('#e8d6b0', 0.7); c.lineWidth = 0.55; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * 4.4, y + Math.sin(a) * 4.4); c.stroke(); } // people have tried
    },
  });
  for (const y of [-15.6, 10.4]) { // strap hinges
    const H = spline([[11.6, y - 1.7, 0.2], [-3, y - 1.1, 0.3], [-7.6, y - 2.4], [-9.4, y, 0.2], [-7.6, y + 2.4], [-3, y + 1.1, 0.3], [11.6, y + 1.7, 0.2]], true, 0.5);
    paint(ctx, K, H, { col: C.ironDark, box: [-9.4, y - 2.4, 11.6, y + 2.4], kind: 'cyl', axis: 'x', tex: MAT.iron, ao: 0.6, gloss: 0.5, detail: (c) => { rust(c, K, -10, y - 3, 22, 6, 0.9); c.fillStyle = C.tin; for (const x of [-6, 0, 6]) { c.beginPath(); c.arc(x, y, 0.55, 0, Math.PI * 2); c.fill(); } } });
  }
  // the knocker, a ring in a boss, and the slot for letters
  paint(ctx, K, ellipse(0, -5.4, 2.6, 2.6), { col: C.brass, box: [-2.6, -8, 2.6, -2.8], kind: 'ball', tex: MAT.tin, gloss: 1, ao: 0.7 });
  ctx.lineCap = 'round'; ctx.strokeStyle = mix(C.brass, K.light.shadowCol, 0.55); ctx.lineWidth = 1.3; ctx.beginPath(); ctx.ellipse(0, -1.8, 2.7, 3.4, 0, -1.1, Math.PI + 1.1); ctx.stroke();
  ctx.strokeStyle = lighten(C.brass, 0.25); ctx.lineWidth = 0.6; ctx.beginPath(); ctx.ellipse(-0.2, -2, 2.7, 3.4, 0, -0.9, Math.PI + 0.9); ctx.stroke();
  paint(ctx, K, rrect(-4.6, 3.6, 9.2, 2.8, 0.5), { col: C.brass, box: [-4.6, 3.6, 4.6, 6.4], kind: 'cyl', axis: 'x', tex: MAT.tin, gloss: 0.8, ao: 0.6, detail: (c) => { c.fillStyle = rgba('#120d0a', 0.92); c.fillRect(-3.6, 4.5, 7.2, 1); } });
}

// What she throws, by weapon family: the name of the part, its painter, what it covers, and how far from its butt she holds
// it at rest and ready.
const HELD = table({
  javelin: ['javelin', (c, K) => javelin(c, K, OCHRE), [-58, -5, 2, 7], [34, 26]],
  dart: ['darts', darts, [-24, -12, 13, 12], [0, 0]],
  harpoon: ['harpoon', harpoonHeld, [-63, -9, 2, 16], [34, 27]],
  dustbinlid: ['lid', lid, [-16, -15, 16, 15], [0, 0]],
  curtainpole: ['curtainpole', curtainPole, [-85, -7, 10, 22], [40, 14]],
  boathook: ['boathook', boathook, [-87, -9, 2, 5], [40, 26]],
});

/** How gear sits on her: see outfit.js. Boots go on under the greaves' knees. */
const FIT = {
  torso: TORSO, shoulder: SHOULDER, arm: [UPPER, 7.6, 6.6], leg: [SHIN, 6.6, 5.6], fore: 6.4, ankle: 3.6,
  chest: 'trunk', skirted: true, skirt: [9.8, 11.6, 3, 6], helm: [0.5, -2.8, 1.03],
  bare: { head: (out) => head(out, true) },
};

/**
 * Draw her. act: aim, raise, push (-1 drawn back, 1 just thrown), loaded, guard 0..1 (the door held up in front), family of
 * the weapon, clock, wear (outfit.js). Returns where the javelin leaves her hand.
 */
export function warden(plain, p, act) {
  const { aim } = act;
  const pen = dressed(plain, act.wear, FIT);
  const ready = act.raise * (1 - p.low);
  const lean = p.lean + (3 + 9 * act.push - aim * 0.08) * (1 - p.low);
  const hip = [-p.u, -p.h];
  const back = (x, y) => turn(hip, -lean, x, y);
  const neck = back(-0.6, -TORSO);
  const tilt = clamp(aim * 0.3 + 6, -20, 26) * (1 - p.low) - lean * 0.45;
  const shN = turn(neck, tilt, -SHOULDER, 2.4);
  const shF = turn(neck, tilt, SHOULDER, 2.4);
  const nod = clamp(aim, -60, 60) * 0.35 * (1 - p.low) + p.head;
  const headC = turn(neck, nod * 0.5, -1.8, -5.8);
  const av = [-Math.cos(aim * RAD), -Math.sin(aim * RAD)];
  layDown(pen, p, 10);
  cloakBehind(pen, act, p, neck);
  const [ka, kb] = legs(pen, p, lean, LEGS);

  // the javelin stands beside her until it is wanted; then it goes over her shoulder, the hand by her ear
  const bash = Math.max(act.deed === 'shove' && act.deedW ? act.deedW : 0, act.slam || 0); // she shoves with the door
  let handF = [shF[0] - 5, shF[1] - 20];
  if (p.low <= 0.5) {
    const far = (act.push > 0 ? 24 : 13) * act.push;
    handF = lerp2([shF[0] + 9.5, shF[1] + 15 - 6 * p.arms], within(shF, [shF[0] + 4 + av[0] * far, shF[1] - 11 + 5 * Math.max(0, act.push) + av[1] * far], UPPER + FORE), ready);
    if (act.family === 'charge') handF = lerp2(handF, [shF[0] - 3 + av[0] * 5, shF[1] + 14 + av[1] * 5], ready); // under her arm, not over it
    if (!bash) handF = freeHand(act, handF, shF, turn(headC, nod, -7, 4), 22.5);
  }
  const wheels = act.held === 'wheelbarrow' && p.low < 0.5;
  if (wheels) handF = within(shF, [hip[0] - 11, -32], UPPER + FORE - 1);
  const [part, draw, box, [slack, taut]] = HELD[act.held] || HELD[act.family] || HELD.javelin;
  const point = lerp(part === 'darts' || part === 'lid' ? 40 : 84, aim + (act.sweep || 0), ready); // the way it points
  const along = [-Math.cos(point * RAD), -Math.sin(point * RAD)];
  const grip = lerp(slack, taut, ready);
  const elbowF = ik(shF, handF, UPPER, FORE, 1);
  if (wheels) pen.part('door', back(9, -13), -lean - 6, [-12.5, -26.5, 12.5, 21.5], door);
  bone(pen, 'armF', shF, elbowF, UPPER, 5.2, upperArm(0.3));
  const tq = clamp(Math.round((tilt + lean) / 8), -4, 4) * 8;
  pen.part(`trunk${tq}`, hip, -lean, [-13, -30, 13, -2], trunk(tq));
  pen.part(`skirt${ka},${kb}`, hip, -lean, [-22, -10, 22, 18], skirt(ka, kb), true);
  cloakFront(pen, act, neck, tilt, FIT);
  pen.part('plait', turn(headC, nod, 4.6, 4.6), -6 - p.wind * 22 + p.lift * 40 - lean * 0.5, [-4, -2, 4, 24], plait, true);
  pen.part(p.low > 0.5 ? 'headOut' : 'head', headC, nod, [-12.5, -12, 13, 8], head(p.low > 0.5), true);
  if (act.family === 'anybody' && p.low < 0.5) inHand(pen, ANYBODYS[act.held], act, handF, ready);
  else if (act.loaded && p.low < 0.5 && !wheels) pen.part(part, [handF[0] - along[0] * grip, handF[1] - along[1] * grip], point, box, draw);
  bone(pen, 'foreF', elbowF, handF, FORE, 4.4, forearm, true);

  // the door goes in front of everything: up and out when it is wanted, back by her hip while she throws
  const guard = Math.max(act.guard, bash) * (1 - p.low);
  if (wheels) { // both hands on the handles; the door rides on her back
    const handN = within(shN, [hip[0] - 13, -31], UPPER + FORE - 1);
    const elbowN = ik(shN, handN, UPPER, FORE, -1);
    const roll = ((Math.floor((act.roll || 0) / 1.8) % 4) + 4) % 4;
    pen.part(`barrow${roll}`, [handN[0], handN[1] + 31], clamp(aim * 0.2, -4, 10), [-62, -38, 5, 5], barrow(roll), true);
    bone(pen, 'armN', shN, elbowN, UPPER, 5.2, upperArm(0));
    bone(pen, 'foreN', elbowN, handN, FORE, 4.4, forearm);
    return [handN[0] - 40, handN[1] - 10];
  }
  const barn = act.held === 'barndoor';
  const handN = p.low > 0.5 ? turn(neck, tilt, -11, 18) : turn(shN, 0, lerp(lerp(-7.5, -1.5, ready), -14.5, guard) - 6 * bash, lerp(20 - Math.max(0, aim) * 0.04 + 2 * ready, 14, guard) - 5 * bash - 5 * p.arms);
  const elbowN = ik(shN, handN, UPPER, FORE, -1);
  bone(pen, 'armN', shN, elbowN, UPPER, 5.2, upperArm(0));
  bone(pen, 'foreN', elbowN, handN, FORE, 4.4, forearm);
  if (barn) pen.part('barndoor', handN, p.low > 0.5 ? 6 : lerp(-lean * 0.5 + 3, 2, guard) - 24 * (act.slam || 0), [-18, -34, 19, 28], barnDoor, true);
  else pen.part('door', handN, p.low > 0.5 ? 6 : lerp(-lean * 0.5 + 3 - 9 * ready, 2, guard), [-12.5, -26.5, 12.5, 21.5], door, true);
  return [handF[0] + av[0] * 16, handF[1] + av[1] * 16];
}
