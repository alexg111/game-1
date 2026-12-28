// The Good Boy: a dog of the Risen, all bones and one ear. Built the way the skeleton is (skeleton.js), FACING LEFT with the middle of
// its feet at (0, 0), about 40 units to the top of the head. A pose is where things are: hip and shoulder, then the four feet as
// [x, y, tilt] (n: the near one, f: the far one), the angles of neck, head and tail (degrees, positive lifts the front end), and jaw 0..1.

import { mix, rgba } from './color.js';
import { ellipse, paint, poly, spline, strand } from './paint.js';
import { RAD, frame, ik } from './parts.js';
import { longBone } from './skeleton.js';
import { MAT } from './tex.js';

const TAU = Math.PI * 2;
const HIDE = '#8a5a38';
const PASTERN = 5; // from the ground to the wrist

const deep = (K) => mix(K.light.shadowCol, '#000000', 0.45);
/** A bone from p to q. */
const bone = (ctx, K, p, q, o) => frame(ctx, p, Math.atan2(-(q[0] - p[0]), q[1] - p[1]) / RAD, () => longBone(ctx, K, Math.hypot(q[0] - p[0], q[1] - p[1]), o));

function paw(ctx, K, far) {
  paint(ctx, K, spline([[1.5, -0.9], [1.7, 0.6, 0.3], [-3.6, 0.6, 0.3], [-4, -0.5], [-2, -1.6]], true, 0.6), {
    col: K.pal.bone, box: [-4, -1.6, 1.7, 0.7], kind: 'cyl', axis: 'x', tex: MAT.bone, far, ao: 0.6,
    detail: (c) => { c.strokeStyle = rgba(K.light.shadowCol, 0.7); c.lineWidth = 0.3; c.beginPath(); for (const x of [-2.7, -1.5]) { c.moveTo(x, 0.6); c.lineTo(x + 0.7, -0.9); } c.stroke(); },
  });
}

/** One leg from its joint to its foot. A dog stands on its toes: the last joint is well off the ground, and the one over it bends forward behind and back in front. */
function leg(ctx, K, top, [x, y, tilt = 0], l1, l2, bend, w, far, lean) {
  const a = (tilt + lean) * RAD;
  const at = [x, y - 0.6];
  const wrist = [at[0] + Math.sin(a) * PASTERN, at[1] - Math.cos(a) * PASTERN];
  const mid = ik(top, wrist, l1, l2, bend);
  frame(ctx, at, tilt * 0.7, () => paw(ctx, K, far));
  bone(ctx, K, wrist, at, { w: w * 0.72, a: w * 0.62, b: w * 0.6, far, seed: 3 });
  bone(ctx, K, mid, wrist, { w: w * 0.85, a: w * 0.8, b: w * 0.66, far, seed: 5 });
  bone(ctx, K, top, mid, { w, a: w * 0.95, b: w * 0.85, far, seed: 7 });
}

function skull(ctx, K, jaw) {
  const C = K.pal;
  frame(ctx, [2.2, 1.6], -30 * jaw, () => { // the lower jaw, from its hinge
    paint(ctx, K, spline([[1, -1.4, 0.3], [1.4, 0.9], [-3.4, 2], [-10.4, 1.4], [-11, 0.4, 0.3], [-4.6, 0.3], [-1.4, -0.4]], true, 0.6), { col: C.bone, box: [-11, -1.4, 1.4, 2.1], kind: 'cyl', axis: 'x', tex: MAT.bone, ao: 0.6 });
    ctx.fillStyle = mix(C.bone, '#ffffff', 0.35); for (const [x, h] of [[-10, 2], [-8.2, 1], [-6.8, 1.1], [-5.4, 1]]) { ctx.beginPath(); ctx.moveTo(x - 0.6, 0.6); ctx.lineTo(x + 0.6, 0.6); ctx.lineTo(x - 0.1, 0.6 - h); ctx.closePath(); ctx.fill(); }
  });
  ctx.fillStyle = mix(C.bone, '#ffffff', 0.35); for (const [x, h] of [[-9.4, 2.4], [-7.6, 1.1], [-6, 1.2], [-4.4, 1.3]]) { ctx.beginPath(); ctx.moveTo(x - 0.7, 1.2); ctx.lineTo(x + 0.7, 1.2); ctx.lineTo(x - 0.1, 1.2 + h); ctx.closePath(); ctx.fill(); }
  paint(ctx, K, spline([[-12, -0.6], [-11.4, -2], [-6, -2.8], [-3.6, -4.8], [0.4, -6], [4.2, -4.4], [5.6, -1.4], [4, 1.6], [0.6, 2.3], [-4, 1.7], [-11.2, 1.5, 0.3]], true, 0.55), {
    col: C.bone, box: [-12, -6, 5.6, 2.4], kind: 'ball', tex: MAT.bone, ao: 0.7, light: 1.1,
    detail: (c) => {
      c.fillStyle = rgba(C.boneDark, 0.5); c.beginPath(); c.ellipse(2.4, -0.4, 2.6, 1.6, 0.2, 0, TAU); c.fill(); // behind the cheekbone
      c.strokeStyle = rgba(K.light.shadowCol, 0.45); c.lineWidth = 0.3; c.beginPath(); c.moveTo(-11, 0.3); c.quadraticCurveTo(-6, -0.4, -3, 1); c.stroke();
    },
    over: (c) => {
      c.fillStyle = deep(K); c.beginPath(); c.ellipse(-2.3, -2.4, 1.75, 1.45, 0.35, 0, TAU); c.fill();
      c.beginPath(); c.ellipse(-11.2, -0.9, 0.9, 0.7, 0, 0, TAU); c.fill();
      c.fillStyle = '#ffdf8a'; c.beginPath(); c.arc(-2.7, -2.4, 0.55, 0, TAU); c.fill(); // pleased to see you
    },
  });
}

/** The ear that is left, from its root at (0, 0). */
function ear(ctx, K, a) {
  frame(ctx, [3, -4.4], a, () => paint(ctx, K, spline([[-1.6, -0.4], [1.6, -1], [4, 3], [3.8, 7.4, 0.4], [1.2, 6.4], [-0.8, 3]], true, 0.6), { col: HIDE, box: [-1.6, -1, 4, 7.4], kind: 'soft', tex: MAT.leather, ao: 0.6, light: 1.2 }));
}

export function hound(ctx, K, p) {
  const C = K.pal;
  const { hip, sho } = p;
  const back = Math.atan2(hip[1] - sho[1], hip[0] - sho[0]);
  const lean = -back / RAD * 0.3;
  // tail first: it is the far end of him, and says the most
  let q = [hip[0] + 2.4, hip[1] - 1.6];
  let a = p.tail ?? 50;
  for (let i = 0; i < 6; i++) {
    const r = [q[0] + Math.cos(a * RAD) * 3, q[1] - Math.sin(a * RAD) * 3];
    paint(ctx, K, ellipse((q[0] + r[0]) / 2, (q[1] + r[1]) / 2, 1.7, 1.15 - i * 0.12, -a * RAD), { col: i % 2 ? C.boneOld : C.bone, box: [Math.min(q[0], r[0]) - 1, Math.min(q[1], r[1]) - 1, Math.max(q[0], r[0]) + 1, Math.max(q[1], r[1]) + 1], kind: 'ball', tex: MAT.bone, ao: 0.6, cast: false });
    q = r; a += p.curl ?? 12;
  }
  leg(ctx, K, [hip[0] + 1.4, hip[1] + 0.6], p.hf, 10.4, 10.2, 1, 2.3, 0.8, -12);
  leg(ctx, K, [sho[0] + 1.6, sho[1] + 2], p.ff, 8.8, 9.6, -1, 2, 0.8, 6);
  // the basket of him: the far ribs, the line of the back, the near ones over it
  const len = Math.hypot(hip[0] - sho[0], hip[1] - sho[1]);
  const neck = p.neck ?? 48;
  const nape = [sho[0] - Math.cos(neck * RAD) * 9.5, sho[1] - 1 - Math.sin(neck * RAD) * 9.5];
  const rib = (i, far) => {
    const t = 0.04 + i * 0.105; const x = len * t;
    const drop = 11.6 - Math.abs(i - 1.6) * 1.15; const P = new Path2D();
    P.moveTo(x, -1.4); P.bezierCurveTo(x + 3.4, 1.6, x + 1.8, drop - 1, x - 2 - i * 0.4, drop);
    strand(ctx, K, P, far ? mix(C.boneOld, K.light.farCol, 0.5) : C.bone, far ? 1 : 1.3, { dark: mix(far ? mix(C.boneOld, K.light.farCol, 0.5) : C.bone, K.light.shadowCol, 0.5), light: far ? mix(C.boneOld, K.light.farCol, 0.35) : mix(C.bone, K.light.keyCol, 0.35) });
  };
  ctx.save(); ctx.translate(sho[0], sho[1]); ctx.rotate(back);
  ctx.save(); ctx.translate(1.6, 0); for (let i = 0; i < 6; i++) rib(i, true); ctx.restore();
  ctx.fillStyle = rgba(deep(K), 0.34); ctx.beginPath(); ctx.ellipse(len * 0.3, 4.6, len * 0.36, 6.2, 0.05, 0, TAU); ctx.fill();
  const arch = p.arch ?? 1.6; // up in the middle, or down
  for (let i = 0; i <= 9; i++) { const t = i / 9; const y = -1.6 - Math.sin(t * Math.PI) * arch; paint(ctx, K, ellipse(t * len, y, len / 17, 1.75), { col: C.boneOld, box: [t * len - 1.6, y - 1.8, t * len + 1.6, y + 1.8], kind: 'ball', tex: MAT.bone, ao: 0.7, cast: false }); }
  for (let i = 0; i < 6; i++) rib(i, false);
  const St = new Path2D(); St.moveTo(-2.4, 9); St.quadraticCurveTo(len * 0.2, 12.6, len * 0.46, 8); strand(ctx, K, St, C.boneOld, 1.4, { dark: mix(C.boneOld, K.light.shadowCol, 0.5) }); // the breastbone
  ctx.restore();
  paint(ctx, K, spline([[hip[0] - 4.4, hip[1] - 2.4], [hip[0], hip[1] - 3.6], [hip[0] + 4.4, hip[1] - 0.8], [hip[0] + 3.6, hip[1] + 2.8], [hip[0] - 0.6, hip[1] + 2.4]], true, 0.6), { col: C.bone, box: [hip[0] - 4.4, hip[1] - 3.6, hip[0] + 4.4, hip[1] + 2.8], kind: 'soft', tex: MAT.bone, ao: 0.7 });
  leg(ctx, K, [hip[0] - 0.4, hip[1] + 1], p.hn, 10.4, 10.2, 1, 2.5, 0, -12);
  paint(ctx, K, spline([[sho[0] - 1.6, sho[1] - 3], [sho[0] + 3.2, sho[1] - 2.4], [sho[0] - 0.4, sho[1] + 4.2], [sho[0] - 3, sho[1] + 3]], true, 0.55), { col: C.bone, box: [sho[0] - 3, sho[1] - 3, sho[0] + 3.2, sho[1] + 4.2], kind: 'soft', tex: MAT.bone, ao: 0.7 }); // the shoulder blade
  leg(ctx, K, [sho[0] - 1.8, sho[1] + 2.6], p.fn, 8.8, 9.6, -1, 2.2, 0, 6);
  for (let i = 1; i < 5; i++) { const t = i / 5; const x = sho[0] + (nape[0] - sho[0]) * t; const y = sho[1] - 1 + (nape[1] - sho[1] + 1) * t; paint(ctx, K, ellipse(x, y, 1.6, 1.35, -neck * RAD), { col: C.boneOld, box: [x - 1.7, y - 1.7, x + 1.7, y + 1.7], kind: 'ball', tex: MAT.bone, ao: 0.7, cast: false }); }
  frame(ctx, [sho[0] + (nape[0] - sho[0]) * 0.62, sho[1] + (nape[1] - sho[1]) * 0.62], 90 - neck, () => { // a collar, and what it says on it
    paint(ctx, K, poly([[-2.9, -1.3], [2.9, -1.3], [2.7, 1.2], [-2.7, 1.2]]), { col: '#b2392c', box: [-2.9, -1.3, 2.9, 1.2], kind: 'cyl', axis: 'y', tex: MAT.leather, ao: 0.5, gloss: 0.3, light: 1.2 });
    paint(ctx, K, ellipse(-3.2, 2.6, 1.7, 1.7), { col: C.brass, box: [-4.9, 0.9, -1.5, 4.3], kind: 'ball', gloss: 1, ao: 0.4, light: 1.3 });
  });
  frame(ctx, [nape[0] - 2, nape[1] - 0.4], p.head ?? 0, () => { skull(ctx, K, p.jaw || 0); ear(ctx, K, p.ear ?? 0); });
}
