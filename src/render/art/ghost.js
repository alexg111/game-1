// The Great-Aunt: she disapproves, and has gone on doing so. FACING LEFT, the hem of her at (0, 0) and going out like smoke before it gets
// there, about 76 units to the top of the cap. Everything about her is one colour, more or less, and there is light in it. Degrees as in
// skeleton.js: 0 hangs straight down, positive swings forward.

import { lighten, mix, rgba } from './color.js';
import { ellipse, fold, glow, paint, spline, strand } from './paint.js';
import { RAD, frame, seg } from './parts.js';
import { MAT } from './tex.js';

const TAU = Math.PI * 2;
const GOWN = '#8fb4bd';
const LACE = '#e3f4f0';
const FLESH = '#cfe3dc';
const HAIR = '#dfeef0';
const down = (a, len) => [-Math.sin(a * RAD) * len, Math.cos(a * RAD) * len];
const add = (p, q) => [p[0] + q[0], p[1] + q[1]];

function hand(ctx, K, far, point) {
  paint(ctx, K, spline([[-1.5, -0.4], [-2, 1.6], [-1.2, 3.4], [1.2, 3.4], [1.8, 1.4], [1.3, -0.4]], true, 0.6), { col: FLESH, box: [-2, -0.4, 1.8, 3.4], kind: 'ball', tex: MAT.linen, far, ao: 0.5 });
  if (!point) return;
  const F = new Path2D(); F.moveTo(-0.6, 2.8); F.lineTo(-0.4, 7.4); strand(ctx, K, F, FLESH, 1.15, { light: lighten(FLESH, 0.4) }); // a finger
}

/** Spectacles on a stick, held at (0, 0), running up -y. */
function lorgnette(ctx, K) {
  const S = new Path2D(); S.moveTo(0, 2); S.lineTo(0, -8); strand(ctx, K, S, '#c9b98a', 0.9);
  for (const x of [-2, 2]) { ctx.strokeStyle = '#d9c998'; ctx.lineWidth = 0.7; ctx.fillStyle = rgba('#ffffff', 0.45); ctx.beginPath(); ctx.arc(x, -10, 1.8, 0, TAU); ctx.fill(); ctx.stroke(); }
}
function hankie(ctx, K) {
  paint(ctx, K, spline([[-1, 1.4], [-4.4, -1.6], [-2.6, -6], [0.6, -4.4], [3.8, -6.6], [4.4, -1.4]], true, 0.5), { col: '#ffffff', box: [-4.4, -6.6, 4.4, 1.4], kind: 'ball', tex: MAT.linen, ao: 0.4 });
}

function face(ctx, K, p) {
  const jaw = p.jaw || 0; // 0 lips pressed together, 1 saying it
  paint(ctx, K, ellipse(6.4, -4.4, 5, 4.6), { col: HAIR, box: [1.4, -9, 11.4, 0.2], kind: 'ball', tex: MAT.wool, ao: 0.6, detail: (c) => { for (const r of [1.6, 3, 4.2]) { c.strokeStyle = rgba(K.light.shadowCol, 0.4); c.lineWidth = 0.4; c.beginPath(); c.arc(6.4, -4.4, r, 0.4, 5.4); c.stroke(); } } }); // the bun
  const chin = 6.6 + jaw * 2.8;
  paint(ctx, K, spline([[-4.8, -5.6], [-0.6, -8], [4.4, -6], [5.4, -0.6], [3.4, 4], [0.6, 5.6], [-3, chin + 0.6], [-5.6, chin - 0.4], [-5.4, 3.4], [-6.2, 1.6], [-5.6, -1.4]], true, 0.55), {
    col: FLESH, box: [-6.2, -8, 5.4, 10], kind: 'ball', tex: MAT.linen, texK: 0.4, ao: 0.6, light: 1.1,
    detail: (c) => {
      fold(c, K, [[-1.6, 4.4], [0.2, 2.2], [-0.2, 0]], 0.5, 0.45); fold(c, K, [[-4.6, 0.6], [-3, 1.2], [-1.4, 0.4]], 0.4, 0.5); fold(c, K, [[1.8, 3.4], [2.8, 0.6], [2.2, -1.8]], 0.4, 0.3);
      c.fillStyle = rgba('#5d8797', 0.4); c.beginPath(); c.ellipse(-3.6, -1.2, 2.4, 1.9, 0, 0, TAU); c.fill();
    },
    over: (c) => {
      c.fillStyle = '#16303c'; c.beginPath(); c.ellipse(-4, -1.3, 1.25, p.shut ? 0.3 : 0.95, 0, 0, TAU); c.fill();
      if (!p.shut) { c.fillStyle = '#f4ffef'; c.beginPath(); c.arc(-4.4, -1.4, 0.42, 0, TAU); c.fill(); }
      c.strokeStyle = '#3f6472'; c.lineWidth = 0.8; c.lineCap = 'round'; c.beginPath(); c.moveTo(-6, p.shut ? -4 : -2.7); c.quadraticCurveTo(-4, -4.4, -1.8, p.shut ? -3 : -4); c.stroke();
      if (jaw > 0.15) { c.fillStyle = '#16303c'; c.beginPath(); c.ellipse(-4.6, 4 + jaw * 1.2, 1.6, 0.6 + jaw * 2, 0.1, 0, TAU); c.fill(); } else { c.strokeStyle = '#3f6472'; c.lineWidth = 0.7; c.beginPath(); c.moveTo(-5.6, 4.7); c.quadraticCurveTo(-4.2, 3.7, -2.4, 4.8); c.stroke(); }
    },
  });
  paint(ctx, K, spline([[-5.4, -1.6, 0.3], [-9, 1.3, 0.5], [-8, 2.5], [-5.4, 2, 0.3]], true, 0.6), { col: FLESH, box: [-9, -1.6, -5.4, 2.5], kind: 'ball', ao: 0.4, light: 1.2 }); // the nose it is looked down
  // hair, parted, and the cap: a pleated frill all round, and ribbons
  paint(ctx, K, spline([[-5.4, -4.8, 0.3], [-3.6, -8.4], [1, -9.6], [5.4, -7.2], [6, -2], [4.2, -0.6, 0.4], [3.4, -4], [-0.8, -6]], true, 0.6), { col: HAIR, box: [-5.4, -9.6, 6, -0.6], kind: 'ball', tex: MAT.wool, ao: 0.6 });
  paint(ctx, K, spline([[-4.6, -7.2], [-3.4, -12], [2, -13.6], [7.6, -10.6], [8.4, -5.6], [6, -6.4], [1, -9]], true, 0.6), { col: LACE, box: [-4.6, -13.6, 8.4, -5.6], kind: 'ball', tex: MAT.linen, ao: 0.6, light: 1.1, detail: (c) => { fold(c, K, [[-3, -11], [1, -10.4], [5, -7]], 0.4, 0.4); fold(c, K, [[0, -13], [3, -10.6], [6, -6]], 0.4, 0.35); } });
  const frill = []; for (let i = 0; i <= 9; i++) { const t = i / 9; frill.push([-5.8 + t * 13.4, -7 - Math.sin(t * Math.PI) * 2.4 + t * 2.4 + (i % 2 ? 1.3 : -0.8)]); }
  paint(ctx, K, spline([...frill, [7, -7.4], [1, -10.6], [-5, -8.6]], true, 0.6), { col: LACE, box: [-6, -11, 8, -2], kind: 'cyl', axis: 'x', tex: MAT.linen, ao: 0.5, light: 1.2 });
  for (const [x, len, s] of [[4.4, 13, 1], [6, 11, 1.4]]) { const R = new Path2D(); R.moveTo(x, -4); R.quadraticCurveTo(x + 2 + (p.sway || 0) * 2, 2, x + 1 + (p.sway || 0) * 4 * s, len - 4); strand(ctx, K, R, '#7f9fc4', 1.6, { light: '#a9c4de' }); }
}

export function ghost(ctx, K, p) {
  const sway = p.sway || 0; // -1..1: which way the hem is going
  const lean = p.lean || 0;
  const wave = p.wave || 0;
  ctx.save();
  const hipY = -34;
  const neck = add([0, hipY], [-Math.sin(lean * RAD) * 24, -Math.cos(lean * RAD) * 24]);
  const shN = add(neck, [0.4, 3.4]);
  const shF = add(neck, [-1.6, 3]);
  const arm = (sh, a, far, holds, point) => {
    const elb = add(sh, down(a[0], 9.4)); const wr = add(elb, down(a[1], 8.6));
    seg(ctx, K, sh, elb, 7, 5, GOWN, MAT.linen, { far, bulge: 0.35 });
    if (holds) frame(ctx, add(wr, down(a[1], 2)), a[1] + 180 + (p.tool || 0), () => holds(ctx, K));
    seg(ctx, K, elb, wr, 4.6, 3.6, GOWN, MAT.linen, { far, on: (len) => {
      paint(ctx, K, spline([[-2.6, len - 2], [-3.8, len + 1.4], [-1.4, len + 0.6], [0, len + 1.8], [1.6, len + 0.6], [3.6, len + 1.2], [2.4, len - 2]], true, 0.6), { col: LACE, box: [-3.8, len - 2, 3.6, len + 1.8], kind: 'cyl', axis: 'y', tex: MAT.linen, far, ao: 0.4 });
      frame(ctx, [0, len + 0.8], 0, () => hand(ctx, K, far, point));
    } });
  };
  arm(shF, p.armF, 0.6, p.far, p.point === 'far');
  // the gown: a bustle, and a skirt that goes on as long as it feels like
  const s = sway * 5;
  const hem = []; for (let i = 0; i <= 8; i++) { const t = i / 8; hem.push([17 + s * 1.4 - t * 32, -1 - (i % 2 ? 8 + 2 * Math.sin(wave + i) : 0) + Math.sin(wave + i * 1.7) * 1.6]); }
  paint(ctx, K, spline([[-4.6, hipY - 2], [2, hipY - 3.4], [10.6, hipY - 1], [14.6 + s * 0.2, hipY + 7], [14 + s * 0.6, -18], ...hem, [-12 + s * 0.5, -18], [-7.4, hipY + 6]], true, 0.55), {
    col: GOWN, box: [-18, hipY - 4, 22, 4], kind: 'cyl', axis: 'y', tex: MAT.linen, ao: 0.6, light: 1.1,
    detail: (c) => {
      for (const [x0, x1] of [[-4, -11], [-1, -5], [2, 1], [6, 8], [9.4, 14]]) fold(c, K, [[x0, hipY + 2], [(x0 + x1) / 2 + 1, -20], [x1 + s, -3]], 0.8, 0.5);
      c.strokeStyle = rgba(LACE, 0.6); c.lineWidth = 1.2; for (const y of [-15, -11.6]) { c.beginPath(); c.moveTo(-16, y + 1.4); c.quadraticCurveTo(0, y + 4 + s * 0.2, 20, y); c.stroke(); }
    },
  });
  frame(ctx, [0, hipY], -lean, () => {
    paint(ctx, K, spline([[-3, -25.4, 0.3], [-6.6, -20], [-7.6, -13], [-4.6, -2], [-4.6, 2, 0.3], [5.6, 2, 0.3], [5, -3], [6.6, -13], [5.6, -21], [2.8, -25.4, 0.3]], true, 0.55), { col: GOWN, box: [-7.6, -25.4, 6.6, 2], kind: 'cyl', axis: 'y', tex: MAT.linen, ao: 0.6, detail: (c) => { for (let y = -20; y < 0; y += 3.2) { c.fillStyle = rgba('#e8f6f2', 0.9); c.beginPath(); c.arc(-5.6 + Math.abs(y + 12) * 0.08, y, 0.7, 0, TAU); c.fill(); } } });
    // a shawl, crossed, with a fringe, and somebody's portrait on it
    paint(ctx, K, spline([[-3.4, -24.4, 0.3], [-8.4, -15], [-6, -8.4, 0.3], [0, -10.4], [8.4, -7, 0.3], [9.6, -15], [5.6, -24, 0.3]], true, 0.55), { col: mix(GOWN, '#5f7fa6', 0.45), box: [-8.4, -24.4, 9.6, -7], kind: 'ball', tex: MAT.wool, ao: 0.6, detail: (c) => { fold(c, K, [[-3, -23], [-2, -16], [4, -9]], 0.5, 0.5); fold(c, K, [[3, -23], [5, -16], [8, -9]], 0.5, 0.45); } });
    ctx.strokeStyle = rgba('#dcebf0', 0.85); ctx.lineWidth = 0.55; ctx.beginPath(); for (let i = 0; i < 9; i++) { const x = -5.4 + i * 1.7; const y = -9.4 + (i > 3 ? (i - 3) * 0.4 : 0); ctx.moveTo(x, y); ctx.lineTo(x + 0.3, y + 3); } ctx.stroke();
    paint(ctx, K, ellipse(-4.4, -20.6, 1.7, 2.1), { col: '#e9d9a8', box: [-6.1, -22.7, -2.7, -18.5], kind: 'ball', gloss: 0.8, ao: 0.4 });
    paint(ctx, K, spline([[-3, -28.4, 0.3], [-3.6, -24, 0.3], [3.2, -24, 0.3], [2.8, -28.4, 0.3]], true, 0.4), { col: LACE, box: [-3.6, -28.4, 3.2, -24], kind: 'cyl', axis: 'y', tex: MAT.linen, ao: 0.5 });
  });
  frame(ctx, add(neck, [-Math.sin((lean + (p.head || 0)) * RAD) * 8 - 0.8, -Math.cos((lean + (p.head || 0)) * RAD) * 8]), -(lean * 0.6 + (p.head || 0)), () => face(ctx, K, p));
  arm(shN, p.armN, 0, p.near, p.point === 'near');
  ctx.restore();
  // the hem goes out like smoke, and there is a light in all of it
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  const g = ctx.createLinearGradient(0, -24, 0, 0); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.6, 'rgba(0,0,0,0.5)'); g.addColorStop(1, 'rgba(0,0,0,0.96)');
  ctx.fillStyle = g; ctx.fillRect(-60, -24, 120, 40);
  ctx.restore();
  ctx.save(); ctx.globalCompositeOperation = 'source-atop'; glow(ctx, -2, -44, 46, '#d8fff4', p.lit ?? 0.3, 'source-atop'); ctx.restore();
}
export { hankie, lorgnette };
