// The Standing Army's own body: a man who has been outside a castle for eleven years, in a tabard that was two good colours when he was
// given it. Built and posed like the tin footman (footman.js): FACING LEFT, feet on (0, 0), about 60 units to the top of his helmet. Degrees,
// 0 hangs straight down and positive swings FORWARD; lean is the spine's, forward positive; tool is the angle of what he holds off his
// forearm; sway is which way his skirts and his beard go. Nothing on him is his own size.

import { darken, lighten, mix, rgba } from './color.js';
import { mirrored } from './mover.js';
import { ellipse, fold, glow, paint, poly, rrect, spline, strand } from './paint.js';
import { RAD, frame, seg } from './parts.js';
import { MAT, pattern } from './tex.js';

const TAU = Math.PI * 2;
const FONT = "Grandstander, 'Trebuchet MS', sans-serif";
/** The army's colours, and what they have come to. */
export const RED = '#b2432f';
export const STRAW = '#e2c47c';
const INK = '#2a2024';
const B = { thigh: 9.8, shin: 9.8, upper: 8.8, fore: 8.2, trunk: 16.4 };
const down = (a, len) => [-Math.sin(a * RAD) * len, Math.cos(a * RAD) * len];
const up = (a, len) => [-Math.sin(a * RAD) * len, -Math.cos(a * RAD) * len];
const add = (p, q) => [p[0] + q[0], p[1] + q[1]];

/** Eleven winters and as many summers: for a part's `detail`. */
export function worn(c, K, x, y, w, h, seed, amt = 1) {
  c.globalAlpha = 0.62 * amt; c.fillStyle = pattern(c, 'grime', 0.15, seed * 9, seed * 5); c.fillRect(x, y, w, h);
  c.globalAlpha = 0.5 * amt; c.globalCompositeOperation = 'multiply'; c.fillStyle = pattern(c, 'blotch', 0.2, seed * 7, seed * 3); c.fillRect(x, y, w, h);
  c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
}

/** Words, the right way round whichever way he is facing. */
export function write(c, text, x, y) { c.save(); c.translate(x, y); if (mirrored(c)) c.scale(-1, 1); c.fillText(text, 0, 0); c.restore(); }

/** The badge: a snail. It was thought to show determination. The middle of it at (0, 0), `s` units across, going left. */
export function snail(c, col, s) {
  c.save(); c.scale(s / 20, s / 20);
  c.strokeStyle = col; c.fillStyle = col; c.lineCap = 'round'; c.lineJoin = 'round';
  c.beginPath(); c.moveTo(-9, 6.4); c.quadraticCurveTo(-10.6, 1, -8.4, -2); c.quadraticCurveTo(-5.4, -2.6, -5.4, 2.6); c.lineTo(8.6, 5.2); c.quadraticCurveTo(10.4, 6, 10.6, 7.4); c.lineTo(-8, 7.4); c.closePath(); c.fill();
  c.lineWidth = 1.1; c.beginPath(); c.moveTo(-8.8, -1.6); c.lineTo(-11, -5.6); c.moveTo(-7, -2); c.lineTo(-7.4, -6.4); c.stroke();
  c.lineWidth = 2.1; c.beginPath(); for (let i = 0; i <= 40; i++) { const a = 2.2 + (i / 40) * TAU * 1.7; const r = 7 * (1 - i / 46); const x = 1.8 + Math.cos(a) * r; const y = -1 + Math.sin(a) * r; if (i) c.lineTo(x, y); else c.moveTo(x, y); } c.stroke();
  c.restore();
}

/** A boot at the ankle (0, 0), toes toward -x. It has been resoled with a bit of the last one. */
function boot(ctx, K, far) {
  const C = K.pal;
  paint(ctx, K, spline([[2.9, -4.4, 0.3], [3.1, 2.6, 0.1], [-6.6, 2.7, 0.2], [-8.2, 1.4], [-6.4, -0.6], [-3, -1.4], [-2.7, -4.6, 0.3]], true, 0.5), { col: '#4a3428', box: [-8.2, -4.6, 3.1, 2.7], kind: 'cyl', axis: 'x', tex: MAT.leather, far, ao: 0.6, gloss: 0.15, light: 1.2, detail: (c) => { c.strokeStyle = rgba(C.linen, 0.55); c.lineWidth = 0.4; c.setLineDash([0.8, 0.7]); c.beginPath(); c.moveTo(-7, 1.4); c.lineTo(3, 1.4); c.stroke(); c.setLineDash([]); const mud = c.createLinearGradient(0, -1, 0, 3); mud.addColorStop(0, rgba(C.soil, 0)); mud.addColorStop(1, rgba(C.soil, 0.85)); c.fillStyle = mud; c.fillRect(-9, -1, 13, 4); } });
}

/** A fist at the wrist (0, 0), knuckles along +y; open, it has fingers. */
function fistOf(ctx, K, skin, far, open) {
  paint(ctx, K, spline(open ? [[-2, -0.8, 0.3], [-2.9, 2], [-2.2, 5.6, 0.6], [0, 6.4], [2.2, 5.4, 0.6], [2.5, 1.6], [1.9, -0.8, 0.3]] : [[-2.2, -0.6, 0.3], [-3.2, 1.6], [-2.7, 4.4, 0.6], [0, 5.2], [2.7, 4.2, 0.6], [2.9, 1.4], [2, -0.6, 0.3]], true, 0.6), {
    col: skin, box: [-3.2, -0.8, 2.9, 6.4], kind: 'ball', tex: MAT.skin, far, ao: 0.6, light: 1.1, detail: (c) => { for (const x of [-1.3, 0.1, 1.5]) fold(c, K, [[x, 2.4], [x, 5]], 0.35, 0.55); },
  });
}

/** What grows on a man in eleven years. `kind`: 'long' (tucked in where he can), 'short', 'stubble'; none: he has kept it up. In the head's frame. */
function beardOf(ctx, K, kind, col, sway) {
  if (kind !== 'long' && kind !== 'short') return;
  const L = kind === 'long' ? 17 : 7;
  const s = sway * 2.4;
  const pts = [[-6, 2, 0.3], [-7.6, 5], [-7 + s * 0.4, 5 + L * 0.5], [-4.4 + s, 6 + L, 0.4], [-1.8 + s * 0.8, 4.4 + L * 0.8], [1.4 + s * 0.3, 4 + L * 0.4], [4.4, 1.6, 0.3], [4.6, -2, 0.3], [2, 1.6], [-2, 2.4]];
  paint(ctx, K, spline(pts, true, 0.55), { col, box: [-8 + Math.min(0, s), -2, 5 + Math.max(0, s), 7 + L], kind: 'cyl', axis: 'y', tex: [['fiber', 0.14, 'overlay', 0.9], ['mottle', 0.2, 'overlay', 0.4]], ao: 0.6, light: 1.15, detail: (c) => { for (const x of [-5, -3, -1, 1.4]) fold(c, K, [[x, 3], [x * 0.9 + s * 0.4, 5 + L * 0.4], [x * 0.4 - 3 + s, 5 + L * 0.9]], 0.4, 0.5); } });
}

/** The head about its middle (0, 0), facing -x: weathered, and not especially pleased to see you, but it makes a change. */
function headOf(ctx, K, p, o) {
  const skin = o.skin;
  const jaw = Math.max(0, p.jaw || 0) / 40;
  const chin = 6.4 + jaw * 2.6;
  const hair = o.hair || '#8d8478';
  const P = spline([[-6.2, -4.2], [-4.4, -7.4], [0.6, -8.4], [5.4, -6.6], [6.6, -1.4], [5.2, 3.4], [1.6, 5.8], [-2.6, chin], [-5.6, chin - 0.8], [-6.6, 3], [-6.4, 0.4]], true, 0.6);
  paint(ctx, K, P, {
    col: skin, box: [-6.7, -8.5, 6.7, 9.2], kind: 'ball', tex: MAT.skin, ao: 0.55, light: 1.1,
    detail: (c) => {
      c.fillStyle = rgba('#c4553f', 0.5); c.beginPath(); c.ellipse(-3, 1.8, 2.7, 2, 0.1, 0, TAU); c.fill(); // out in all weathers
      if (o.beard !== undefined) { c.fillStyle = rgba(hair, 0.4); c.beginPath(); c.ellipse(-2.6, 5, 4.6, 3, 0.1, 0, TAU); c.fill(); }
      fold(c, K, [[-5.4, 0.6], [-3.8, 1.3], [-2, 0.6]], 0.45, 0.6); fold(c, K, [[-0.6, 4.2], [0.6, 2], [0, 0.4]], 0.4, 0.4); // the bags, and a line for each year
      for (const d of [0, 1]) fold(c, K, [[-0.8, -1.6 + d * 0.5], [1.4, -2 + d * 1.6]], 0.3, 0.45);
      c.globalAlpha = 0.45; c.fillStyle = pattern(c, 'grime', 0.1, o.seed * 7, o.seed * 3); c.fillRect(-8, -9, 16, 19); c.globalAlpha = 1;
    },
    over: (c) => {
      if (jaw > 0.12) { c.fillStyle = '#4a1c1e'; c.beginPath(); c.ellipse(-4.2, 4 + jaw * 1.4, 2.4, 0.6 + jaw * 2.2, 0.1, 0, TAU); c.fill(); c.fillStyle = '#efe6cc'; c.fillRect(-5.6, 3.5, 2.6, 0.8); } else { c.strokeStyle = rgba(INK, 0.8); c.lineWidth = 0.6; c.lineCap = 'round'; c.beginPath(); c.moveTo(-6.2, 4.4); c.quadraticCurveTo(-4.4, 3.8, -2.2, 4.8); c.stroke(); }
      if (p.out) { c.strokeStyle = INK; c.lineWidth = 0.65; c.beginPath(); c.moveTo(-5.4, -2.4); c.lineTo(-3.2, -0.6); c.moveTo(-3.2, -2.4); c.lineTo(-5.4, -0.6); c.stroke(); } else {
        c.fillStyle = '#f6efde'; c.beginPath(); c.ellipse(-4.2, -1.4, 1.45, 1.15, 0.05, 0, TAU); c.fill();
        c.fillStyle = INK; c.beginPath(); c.arc(-4.7, -1.4 - 0.4 * (p.look || 0), 0.68, 0, TAU); c.fill();
        c.strokeStyle = rgba(darken(skin, 0.35), 1); c.lineWidth = 0.8; c.lineCap = 'round'; c.beginPath(); c.moveTo(-5.9, -1.7); c.quadraticCurveTo(-4.4, -2.9, -2.6, -1.8); c.stroke(); // half shut: it is about time for his relief
      }
      c.strokeStyle = hair; c.lineWidth = 1.2; c.lineCap = 'round'; c.beginPath(); c.moveTo(-6.2, -3.4); c.quadraticCurveTo(-4.4, -4.6 - jaw, -2, -3.5); c.stroke();
    },
  });
  beardOf(ctx, K, o.beard, hair, p.sway || 0);
  paint(ctx, K, spline([[-6, -1.8, 0.3], [-8.4, 0.8], [-8.8, 2, 0.6], [-7, 2.6], [-5.6, 1.8, 0.3]], true, 0.6), { col: mix(skin, '#c4553f', 0.45), box: [-8.8, -1.8, -5.6, 2.6], kind: 'ball', tex: MAT.skin, ao: 0.4, light: 1.2 });
  if (o.tash) { ctx.save(); ctx.strokeStyle = hair; ctx.lineCap = 'round'; ctx.lineWidth = 1.7; ctx.beginPath(); ctx.moveTo(-7.4, 3); ctx.quadraticCurveTo(-5.4, 2.4, -3.4, 4); ctx.quadraticCurveTo(-1.8, 5.4, -0.8, 4.2); ctx.stroke(); ctx.restore(); }
  paint(ctx, K, ellipse(1.8, 0.2, 1.7, 2.3, 0.2), { col: mix(skin, '#c4553f', 0.2), box: [0.1, -2.1, 3.5, 2.5], kind: 'ball', tex: MAT.skin, ao: 0.5, detail: (c) => fold(c, K, [[1, -1], [2.4, 0], [1.6, 1.4]], 0.4, 0.6) });
  if (o.hat) o.hat(ctx, K, p);
}

/** The tabard over a quilted jack, hips at (0, 0), neck at (0, -B.trunk): halved, belted, and let out. */
function tabard(ctx, K, o, p) {
  const C = K.pal;
  const h = B.trunk;
  const [a, b] = o.halves;
  const s = (p.sway || 0) * 2.2 + Math.max(0, p.lean || 0) * 0.08;
  const P = spline([[-3.2, -h - 1, 0.3], [-6.4, -h + 1.6], [-8, -h * 0.5], [-7.2, -2.4], [-8.6 + s, 5.4, 0.3], [-4.4 + s, 4.6, 0.3], [-0.8 + s, 6, 0.3], [3.4 + s, 4.8, 0.3], [7.6 + s, 5.8, 0.3], [6.2, -2.4], [6.8, -h * 0.5], [5.6, -h + 1.4], [3, -h - 1, 0.3]], true, 0.5);
  paint(ctx, K, P, {
    col: a, box: [-9 + Math.min(0, s), -h - 1, 8 + Math.max(0, s), 6], kind: 'cyl', axis: 'y', tex: MAT.wool, ao: 0.6, light: 1.12,
    detail: (c) => {
      c.fillStyle = b; c.beginPath(); c.moveTo(-0.6, -h - 2); c.quadraticCurveTo(-1.6, -h / 2, -0.8, -2); c.lineTo(-0.6 + s, 8); c.lineTo(12, 8); c.lineTo(12, -h - 2); c.closePath(); c.fill();
      if (o.badge !== false) { c.save(); c.translate(-4.4, -h * 0.58); c.scale(0.8, 1); snail(c, rgba(b, 0.95), 7.6); c.restore(); }
      fold(c, K, [[-5, -h + 3], [-6, -6], [-6 + s, 5]], 0.5, 0.45); fold(c, K, [[2.6, -h + 4], [3.4, -6], [3 + s, 5]], 0.5, 0.45);
      c.save(); c.translate(3.4, -6.4); c.rotate(0.2); c.fillStyle = mix(b, C.woolGreen, 0.55); c.fillRect(-1.9, -1.9, 3.8, 3.8); c.strokeStyle = rgba(C.linen, 0.9); c.lineWidth = 0.4; c.setLineDash([0.8, 0.6]); c.strokeRect(-1.6, -1.6, 3.2, 3.2); c.restore(); // a patch off somebody taller
      worn(c, K, -11, -h - 2, 24, h + 10, o.seed);
      const mud = c.createLinearGradient(0, 0, 0, 6); mud.addColorStop(0, rgba(C.soilDark, 0)); mud.addColorStop(1, rgba(C.soilDark, 0.65)); c.fillStyle = mud; c.fillRect(-12, 0, 26, 8);
    },
  });
  paint(ctx, K, rrect(-7.6, -3.6, 14.2, 2.5, 0.8), { col: C.leatherDark, box: [-7.6, -3.6, 6.6, -1.1], kind: 'cyl', axis: 'y', tex: MAT.leather, ao: 0.4, light: 1.2 });
  ctx.fillStyle = lighten(C.brass, 0.1); ctx.fillRect(-5.6, -3.9, 2.4, 3);
  ctx.save(); ctx.translate(2, -1.6); ctx.rotate(0.22); ctx.fillStyle = C.wood; ctx.fillRect(-0.6, -1, 1.2, 6); ctx.beginPath(); ctx.ellipse(0, -3, 1.5, 2.2, 0, 0, TAU); ctx.fill(); ctx.restore(); // his spoon. A soldier may lose his pike
  paint(ctx, K, spline([[-5, -h + 0.6], [0, -h + 1.8], [4.4, -h + 0.4], [3.8, -h - 2], [0, -h - 1.4], [-4.4, -h - 1.8]], true, 0.5), { col: '#b9ab8c', box: [-5, -h - 2, 4.4, -h + 1.8], kind: 'cyl', axis: 'x', tex: MAT.linen, ao: 0.6 }); // the jack's collar
}

/** Named poses, for whoever only stands about. */
const POSES = { stand: { lean: 2, head: 0, jaw: 0, legN: [6, -2], legF: [-6, -8], armN: [12, 62], armF: [-8, 16], tool: -56 } };

/**
 * Draw one, feet on (0, 0), facing left.
 * @param {object|string} pose
 * @param {object} o  halves (the two colours of the tabard), badge: false for none, sleeve, hose, wide (how much of him there is, across); skin, hair, beard, tash,
 *   hat (in the head's frame); seed; near, far (from that hand: near(ctx, K, p) turned by the tool's angle), back, front (in the trunk's frame, behind it and over it),
 *   grips: true if the far hand holds something of the near one's
 */
export function soldier(ctx, K, pose, o = {}) {
  const p = POSES[pose] || pose;
  o = { seed: 1, skin: K.pal.skin, halves: [RED, STRAW], sleeve: '#b9ab8c', hose: '#5b4c42', wide: 1, ...o };
  const hipN = [-1.8, 0];
  const hipF = [2.2, -0.4];
  const kneeN = add(hipN, down(p.legN[0], B.thigh));
  const ankN = add(kneeN, down(p.legN[1], B.shin));
  const kneeF = add(hipF, down(p.legF[0], B.thigh));
  const ankF = add(kneeF, down(p.legF[1], B.shin));
  const neck = up(p.lean, B.trunk);
  const fwd = [-Math.cos(p.lean * RAD), Math.sin(p.lean * RAD)];
  const shN = add(neck, [fwd[0] * -0.6 - neck[0] * 0.14, fwd[1] * -0.6 - neck[1] * 0.14]);
  const shF = add(neck, [-fwd[0] * -1.2 - neck[0] * 0.12, -fwd[1] * -1.2 - neck[1] * 0.12]);
  const elbN = add(shN, down(p.armN[0], B.upper));
  const wrN = add(elbN, down(p.armN[1], B.fore));
  const elbF = add(shF, down(p.armF[0], B.upper));
  const wrF = add(elbF, down(p.armF[1], B.fore));
  const headA = p.lean * 0.4 + p.head;
  const headC = add(add(neck, up(headA, 7.4 + (p.spring || 0) * 0.3)), [fwd[0] * 1.6, fwd[1] * 1.6]);
  const floorY = Math.max(ankN[1], ankF[1]);
  ctx.save();
  ctx.translate(p.x || 0, -(floorY + 2.7) - (p.bob || 0));

  const arm = (sh, elb, wr, far, fist) => {
    const quilt = (len) => (c) => { for (let y = 1.6; y < len; y += 2.6) fold(c, K, [[-3, y], [0, y + 0.7], [3, y]], 0.4, 0.45); worn(c, K, -4, -3, 8, len + 5, o.seed + 2, 0.7); };
    seg(ctx, K, sh, elb, 6.2, 5.2, o.sleeve, MAT.linen, { far, detail: quilt(B.upper) });
    seg(ctx, K, elb, wr, 5, 3.8, o.sleeve, MAT.linen, { far, detail: quilt(B.fore), on: (len) => frame(ctx, [0, len], 0, () => fistOf(ctx, K, o.skin, far, !fist)) });
  };
  const leg = (hip, knee, ank, ang, far) => {
    seg(ctx, K, hip, knee, 6.2, 4.9, o.hose, MAT.wool, { far });
    seg(ctx, K, knee, ank, 4.9, 3.6, o.hose, MAT.wool, { far, detail: (c) => { fold(c, K, [[-2, 2], [0, 3], [2, 2.2]], 0.4, 0.5); worn(c, K, -4, -2, 8, 14, o.seed + 4, 0.8); } });
    frame(ctx, ank, ank[1] < floorY - 2 ? Math.max(-50, Math.min(40, ang[1] * 0.7)) : 0, () => boot(ctx, K, far));
  };

  if (o.back) frame(ctx, [0, 0], -p.lean, () => o.back(ctx, K, p));
  arm(shF, elbF, wrF, 0.7, !!o.far || !!o.grips);
  if (o.far) frame(ctx, add(wrF, down(p.armF[1], 3)), 0, () => o.far(ctx, K, p));
  leg(hipF, kneeF, ankF, p.legF, 0.7);
  leg(hipN, kneeN, ankN, p.legN, 0);
  frame(ctx, [0, 0], -p.lean, () => { ctx.save(); ctx.scale(o.wide, 1); tabard(ctx, K, o, p); ctx.restore(); if (o.front) o.front(ctx, K, p); });
  seg(ctx, K, add(neck, up(p.lean, -1)), add(neck, up(headA, 3)), 5, 4.6, o.skin, MAT.skin, { cast: false });
  frame(ctx, headC, -headA, () => headOf(ctx, K, p, o));
  const hold = add(wrN, down(p.armN[1], 2.6));
  if (o.near) frame(ctx, hold, p.armN[1] + 180 + (p.tool || 0), () => o.near(ctx, K, p));
  arm(shN, elbN, wrN, 0, !!o.near);
  ctx.restore();
}

// ---- hats: each in the head's frame -------------------------------------------------------------------------------------

/** A kettle hat, as issued: a dome, a brim, and a strap. `more` is whatever has come to live on it. */
export const kettle = (more) => (ctx, K, p) => {
  const C = K.pal;
  ctx.save(); ctx.strokeStyle = C.leatherDark; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(1.6, -5); ctx.quadraticCurveTo(0.6, 3, -3.4, 6.8); ctx.stroke(); ctx.restore();
  ctx.save(); if (p.out) { ctx.translate(-2, 1.4); ctx.rotate(-0.3); }
  paint(ctx, K, spline([[-6.4, -5.4, 0.3], [-5.8, -10], [-2, -13], [2.2, -12.8], [6, -9.8], [6.8, -5.4, 0.3]], true, 0.55), { col: '#9aa2aa', box: [-6.4, -13, 6.8, -5.4], kind: 'ball', tex: MAT.iron, gloss: 0.9, ao: 0.5, light: 1.3, detail: (c) => { fold(c, K, [[0, -13], [0.6, -5.4]], 0.6, 0.5); c.globalAlpha = 0.55; c.fillStyle = pattern(c, 'rust', 0.12, 3, 5); c.fillRect(-7, -14, 15, 10); c.globalAlpha = 1; } });
  paint(ctx, K, spline([[-11.4, -3.4, 0.3], [-6, -6.4], [6.4, -6.4], [11, -3.6, 0.3], [6, -3.8], [-5.6, -3.6]], true, 0.6), { col: '#8f979f', box: [-11.4, -6.4, 11, -3.4], kind: 'cyl', axis: 'x', tex: MAT.iron, gloss: 0.9, ao: 0.4, light: 1.3, detail: (c) => { c.fillStyle = K.pal.ironDark; for (const x of [-7, -3.4, 0.4, 4.2, 7.8]) { c.beginPath(); c.arc(x, -5, 0.45, 0, TAU); c.fill(); } } });
  if (more) more(ctx, K);
  ctx.restore();
};
/** The second year, a blackbird moved in. He has not liked to say anything. */
export function nest(ctx, K) {
  const twig = (n, y, w, col) => { const S = new Path2D(); for (let i = 0; i < n; i++) { const x = -w + (i / (n - 1)) * w * 2; S.moveTo(x - 2.6, y + ((i * 7) % 3) - 1); S.lineTo(x + 2.6, y + ((i * 5) % 3) - 1); } strand(ctx, K, S, col, 0.8, { dark: darken(col, 0.4) }); };
  twig(8, -11.6, 5.6, '#7d6442'); twig(9, -13, 6, '#a4855a');
  for (const x of [-2.6, 0.2, 2.8]) paint(ctx, K, ellipse(x, -15, 1.4, 1.7), { col: '#8fc0b8', box: [x - 1.4, -16.7, x + 1.4, -13.3], kind: 'ball', ao: 0.4, light: 1.3 });
  twig(9, -13.4, 5.4, '#8f7350');
}
/** A straw hat. The sun is out, and nobody has inspected anything since the spring. */
export function straw(ctx, K, p) {
  const col = '#d9b765';
  const T = [['weave', 0.12, 'overlay', 0.9], ['fiber', 0.14, 'overlay', 0.5]];
  ctx.save(); if (p.out) { ctx.translate(-2, 1); ctx.rotate(-0.3); }
  paint(ctx, K, spline([[-5.8, -5.6, 0.3], [-5, -11, 0.4], [0, -12.4], [5.4, -11, 0.4], [6.2, -5.6, 0.3]], true, 0.5), { col, box: [-5.8, -12.4, 6.2, -5.6], kind: 'ball', tex: T, ao: 0.5, light: 1.2, detail: (c) => { c.fillStyle = RED; c.fillRect(-7, -8, 14, 1.9); } });
  paint(ctx, K, spline([[-13, -3.2, 0.3], [-7, -6.2], [7, -6.4], [12.6, -4, 0.3], [6, -4.2], [-6, -3.6]], true, 0.6), { col, box: [-13, -6.4, 12.6, -3.2], kind: 'cyl', axis: 'x', tex: T, ao: 0.4, light: 1.2 });
  ctx.restore();
}
/** One with a bar down the nose, two sizes too large. He looks out where he can. */
export function nasal(ctx, K, p) {
  ctx.save(); if (p.out) { ctx.translate(-1, 1.6); ctx.rotate(-0.24); }
  paint(ctx, K, spline([[-7.4, -2.6, 0.3], [-6.6, -9], [-1, -15, 0.2], [5.8, -9.6], [8, -1.6, 0.3], [4, -2.2], [-3, -3.2]], true, 0.5), { col: '#a3a199', box: [-7.4, -15, 8, -1.6], kind: 'ball', tex: MAT.iron, gloss: 0.9, ao: 0.6, light: 1.3, detail: (c) => { c.strokeStyle = rgba(K.pal.brass, 0.95); c.lineWidth = 1.4; c.beginPath(); c.moveTo(-8, -3.6); c.quadraticCurveTo(0, -4.6, 9, -2.8); c.stroke(); c.globalAlpha = 0.5; c.fillStyle = pattern(c, 'rust', 0.12, 8, 2); c.fillRect(-8, -15, 17, 14); c.globalAlpha = 1; } });
  paint(ctx, K, rrect(-8.4, -4, 2, 6.8, 0.8), { col: '#a3a199', box: [-8.4, -4, -6.4, 2.8], kind: 'cyl', axis: 'y', gloss: 0.8, ao: 0.4 });
  ctx.restore();
}
/** A cook's cap, which was white. */
export function cookCap(ctx, K) {
  paint(ctx, K, spline([[-6.6, -4.6, 0.3], [-9, -9.4], [-6, -14.4], [-0.6, -13.4, 0.4], [4, -15.6], [9, -12], [8.4, -7.4], [6.8, -4.4, 0.3]], true, 0.6), { col: '#e9e0c8', box: [-9, -15.6, 9, -4.4], kind: 'ball', tex: MAT.linen, ao: 0.6, light: 1.15, detail: (c) => { for (const [x, y] of [[-4, -13], [0, -13], [4.4, -14]]) fold(c, K, [[x, y], [x * 0.7, -5]], 0.6, 0.5); worn(c, K, -10, -16, 20, 12, 5, 0.8); } });
  paint(ctx, K, rrect(-6.8, -6.4, 13.8, 2.8, 1), { col: '#efe7d2', box: [-6.8, -6.4, 7, -3.6], kind: 'cyl', axis: 'y', tex: MAT.linen, ao: 0.4 });
}
/** A leather cap with a candle on the front, so that he can see what he is about to be under. */
export function pitCap(ctx, K) {
  const C = K.pal;
  paint(ctx, K, spline([[-6.6, -4, 0.3], [-6, -9.6], [0, -11.8], [6, -9.4], [7, -3.4, 0.3]], true, 0.55), { col: C.leather, box: [-6.6, -11.8, 7, -3.4], kind: 'ball', tex: MAT.leather, ao: 0.6, light: 1.2, detail: (c) => { for (const x of [-3, 0.4, 3.6]) fold(c, K, [[x, -11.4], [x * 1.4, -4]], 0.5, 0.5); } });
  paint(ctx, K, rrect(-8, -5, 16, 2.2, 1), { col: C.leatherDark, box: [-8, -5, 8, -2.8], kind: 'cyl', axis: 'x', tex: MAT.leather, ao: 0.4 });
  paint(ctx, K, rrect(-7.6, -13, 2.4, 5.4, 0.8), { col: '#f3e8cc', box: [-7.6, -13, -5.2, -7.6], kind: 'cyl', axis: 'y', ao: 0.3 });
  glow(ctx, -6.4, -15, 7, '#ffb04a', 0.7); ctx.fillStyle = '#fff0b0'; ctx.beginPath(); ctx.moveTo(-6.4, -17.8); ctx.quadraticCurveTo(-4.9, -14.4, -6.4, -13); ctx.quadraticCurveTo(-7.9, -14.4, -6.4, -17.8); ctx.fill();
}
/** A hat with a feather in it: somebody has to look like an officer, and it was his turn. */
export function feathered(ctx, K, p) {
  const col = '#5a4a62';
  strand(ctx, K, spline([[4, -8], [9 + (p.sway || 0) * 2, -15], [15 + (p.sway || 0) * 4, -14]], false, 0.6), '#efe6d2', 3.2, { dark: '#b9ab92' });
  paint(ctx, K, spline([[-7, -4.6, 0.3], [-6.6, -10], [0, -12.6], [7.4, -9.8], [8, -4.4, 0.3]], true, 0.55), { col, box: [-7, -12.6, 8, -4.4], kind: 'ball', tex: MAT.wool, ao: 0.6, light: 1.25, detail: (c) => { c.fillStyle = K.pal.brass; c.fillRect(-8, -7, 17, 1.4); } });
  paint(ctx, K, spline([[-11, -3, 0.3], [-5, -6], [6, -6], [11, -4.6, 0.3], [5, -3.6]], true, 0.6), { col: darken(col, 0.12), box: [-11, -6, 11, -3], kind: 'cyl', axis: 'x', tex: MAT.wool, ao: 0.4, light: 1.2 });
}
/** Spectacles on a cord, and a pencil behind the ear: everything is accounted for. */
export function clerkly(ctx, K) {
  const C = K.pal;
  paint(ctx, K, spline([[-6.4, -5, 0.3], [-5.4, -10.6, 0.4], [1, -12], [6.8, -9.6, 0.4], [7.2, -4.4, 0.3]], true, 0.5), { col: '#3f4a5c', box: [-6.4, -12, 7.2, -4.4], kind: 'ball', tex: MAT.wool, ao: 0.6, light: 1.25 });
  paint(ctx, K, rrect(-7.2, -6.2, 15, 2.8, 1.2), { col: '#55627a', box: [-7.2, -6.2, 7.8, -3.4], kind: 'cyl', axis: 'y', tex: MAT.wool, ao: 0.4 });
  ctx.save(); ctx.strokeStyle = lighten(C.brass, 0.1); ctx.lineWidth = 0.7; ctx.fillStyle = rgba('#dfeff2', 0.45); ctx.beginPath(); ctx.ellipse(-4.8, -0.4, 2.2, 1.9, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-2.6, -0.6); ctx.lineTo(1.4, -1.4); ctx.stroke(); ctx.restore();
  ctx.save(); ctx.translate(3.4, -2.4); ctx.rotate(-0.3); ctx.fillStyle = '#d9a441'; ctx.fillRect(-3, -0.5, 6, 1); ctx.restore();
}

// ---- what they carry: from the hand at (0, 0), along -y --------------------------------------------------------------------

const shaft = (ctx, K, y0, y1) => paint(ctx, K, rrect(-1, y0, 2, y1 - y0, 0.8), { col: '#8a6a44', box: [-1, y0, 1, y1], kind: 'cyl', axis: 'y', tex: MAT.wood, ao: 0.4, light: 1.15 });
const blade = (ctx, K, y) => paint(ctx, K, spline([[-1.2, y, 0.2], [-2.9, y - 4], [0, y - 13, 0.1], [2.9, y - 4], [1.2, y, 0.2]], true, 0.4), { col: '#bcc4c8', box: [-2.9, y - 13, 2.9, y], kind: 'cyl', axis: 'y', tex: MAT.tin, gloss: 1, ao: 0.4, light: 1.25 });

/** A pike, cut down twice to mend other pikes. `more` hangs on it. */
export const pike = (more) => (ctx, K, p) => {
  shaft(ctx, K, -31, 15);
  blade(ctx, K, -30);
  paint(ctx, K, rrect(-1.8, -32, 3.6, 3.4, 0.6), { col: K.pal.ironDark, box: [-1.8, -32, 1.8, -28.6], kind: 'cyl', axis: 'y', tex: MAT.iron, ao: 0.4 });
  if (more) more(ctx, K, p);
};
/** It is washing day. It is quite often washing day. */
export function washing(ctx, K) {
  const col = '#e4dcc6';
  paint(ctx, K, spline([[0.6, -25, 0.2], [9.4, -23.6, 0.2], [9, -15], [13.6, -11.4, 0.4], [11, -8.6, 0.4], [4.8, -12], [1.2, -17]], true, 0.5), { col, box: [0.6, -25, 13.6, -8.6], kind: 'soft', tex: MAT.wool, ao: 0.6, light: 1.2, detail: (c) => { c.fillStyle = RED; c.fillRect(0, -23.4, 10, 1.6); c.fillRect(0, -20.4, 10, 1.6); worn(c, K, 0, -26, 15, 18, 3, 0.6); } }); // a sock
}
/** The colours, or what the moths have left of them. */
export function colours(ctx, K, p) {
  const s = (p.sway || 0) * 3;
  paint(ctx, K, poly([[0.8, -28], [17 + s, -26], [13 + s, -20.4], [18 + s, -14.4], [0.8, -13]]), { col: RED, box: [0.8, -28, 18 + s, -13], kind: 'soft', tex: MAT.wool, ao: 0.4, light: 1.2, detail: (c) => { c.save(); c.translate(7.6 + s * 0.4, -20.4); snail(c, STRAW, 10); c.restore(); worn(c, K, 0, -29, 24, 18, 6, 0.6); } });
}
/** A mop. There was one pike short, and nobody has ever checked. */
export function mop(ctx, K, p) {
  shaft(ctx, K, -32, 15);
  const s = (p.sway || 0) * 1.6;
  for (const [x, len] of [[-4.6, 10], [-2.8, 13], [-0.8, 14], [1.4, 13.4], [3.2, 12], [5, 9]]) strand(ctx, K, spline([[x * 0.4, -33], [x, -33 - len * 0.5], [x * 1.5 + s, -33 - len]], false, 0.6), '#d8cfb8', 2.1, { dark: '#9a9078' });
  paint(ctx, K, rrect(-3, -34.6, 6, 3.4, 1), { col: K.pal.woodDark, box: [-3, -34.6, 3, -31.2], kind: 'cyl', axis: 'y', tex: MAT.wood, ao: 0.4 });
}

/** A loaf from the first winter, the middle of it at (0, 0). It has outlasted two bakers. */
export function loaf(ctx, K, s = 1) {
  ctx.save(); ctx.scale(s, s);
  paint(ctx, K, spline([[-8.4, 2.6], [-7.6, -2.6], [-2.6, -5], [3.4, -5], [8, -2.2], [8.4, 2.8], [3, 4.6], [-4, 4.6]], true, 0.6), {
    col: '#a4682f', box: [-8.4, -5, 8.4, 4.6], kind: 'ball', tex: [['pits', 0.14, 'multiply', 0.5], ['mottle', 0.2, 'overlay', 0.6]], ao: 0.65, light: 1.25,
    detail: (c) => { c.strokeStyle = '#e4c58c'; c.lineWidth = 1.2; c.lineCap = 'round'; for (const x of [-4.4, 0, 4.4]) { c.beginPath(); c.moveTo(x + 1.6, -4); c.quadraticCurveTo(x - 0.4, -2, x - 1, 0.4); c.stroke(); } c.fillStyle = rgba('#7f9a66', 0.75); for (const [x, y, r] of [[5.6, 1.4, 1.5], [-6, 1.6, 1.1], [2, 3, 0.9]]) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); } },
  });
  ctx.restore();
}
/** One in the hand, or not. */
export const armed = (has) => (ctx, K) => { if (has) { ctx.save(); ctx.translate(0, -5); ctx.rotate(0.5); loaf(ctx, K, 0.95); ctx.restore(); } };
/** The week's bread, on his back, in what was a very good basket. In the trunk's frame. */
export function breadBasket(ctx, K) {
  for (const [x, y, a] of [[8, -22, 0.5], [13.4, -20.6, -0.6], [10.6, -26, 0.1]]) { ctx.save(); ctx.translate(x, y); ctx.rotate(a); loaf(ctx, K, 0.72); ctx.restore(); }
  paint(ctx, K, poly([[4, -19], [17.4, -18], [15.6, -1.6], [5.4, -2]]), { col: '#a88452', box: [4, -19, 17.4, -1.6], kind: 'cyl', axis: 'y', tex: [['weave', 0.2, 'overlay', 1], ['fiber', 0.2, 'overlay', 0.4]], ao: 0.6, light: 1.15, detail: (c) => { c.strokeStyle = rgba(K.light.shadowCol, 0.45); c.lineWidth = 0.6; for (let y = -16; y < 0; y += 2.8) { c.beginPath(); c.moveTo(3, y); c.quadraticCurveTo(10, y + 1.4, 18, y); c.stroke(); } } });
  strand(ctx, K, spline([[5, -18.4], [11, -16.8], [17.2, -17.6]], false, 0.6), '#8a6a3e', 1.8, { dark: '#5a4226' });
}
/** An apron with a week's menu down it. It was the same thing every day. */
export function whites(ctx, K) {
  paint(ctx, K, spline([[-5.2, -13.6, 0.2], [-8.6, -8], [-7.8, -1], [-9.4, 9, 0.2], [2, 9.4, 0.2], [2.2, 0], [1, -8], [0.2, -13.6, 0.2]], true, 0.4), { col: '#e6ddc6', box: [-9.4, -13.6, 2.2, 9.4], kind: 'cyl', axis: 'y', tex: MAT.linen, ao: 0.6, light: 1.12, detail: (c) => { c.fillStyle = rgba('#8a5a34', 0.55); for (const [x, y, r] of [[-5, -5, 1.8], [-2, 2, 2.4], [-6.4, 4.6, 1.5]]) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); } fold(c, K, [[-4, -1], [-5, 9]], 0.5, 0.4); worn(c, K, -10, -14, 13, 24, 9, 0.7); } });
  ctx.save(); ctx.strokeStyle = '#b9ab8c'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(-8, -2.4); ctx.lineTo(6.4, -3); ctx.stroke(); ctx.restore();
}

/** His keg, on his front, with somebody's idea of a warning on it. `lit`: 0..1, how far down the string has got. In the trunk's frame. */
export function keg(ctx, K, p) {
  const C = K.pal;
  const lit = p.lit || 0;
  ctx.save(); ctx.translate(-10, -6); ctx.rotate(0.05);
  paint(ctx, K, spline([[-9, -11, 0.2], [9, -11, 0.2], [11.8, 0], [9, 11, 0.2], [-9, 11, 0.2], [-11.8, 0]], true, 0.6), { col: C.wood, box: [-11.8, -11, 11.8, 11], kind: 'cyl', axis: 'y', tex: MAT.wood, ao: 0.6, light: 1.2, detail: (c) => { c.strokeStyle = rgba(K.light.shadowCol, 0.55); c.lineWidth = 0.7; for (const x of [-6, -2, 2, 6]) { c.beginPath(); c.moveTo(x * 0.85, -11); c.quadraticCurveTo(x * 1.3, 0, x * 0.85, 11); c.stroke(); } } });
  for (const [y, w] of [[-7.6, 10.4], [7.6, 10.4]]) paint(ctx, K, rrect(-w, y - 1.4, w * 2, 2.8, 0.8), { col: C.ironDark, box: [-w, y - 1.4, w, y + 1.4], kind: 'cyl', axis: 'y', tex: MAT.iron, ao: 0.4, gloss: 0.5 });
  ctx.save(); ctx.textAlign = 'center'; ctx.fillStyle = '#2c1a14'; ctx.font = `900 6.6px ${FONT}`; write(ctx, 'THIS', 0, -0.4); write(ctx, 'END', 0, 5.6); ctx.restore(); // it does not say what for
  const F = spline([[2, -11], [4, -15 + lit * 2], [1 - lit * 2, -18 + lit * 5]], false, 0.6);
  strand(ctx, K, F, '#d8c9a0', 1.2, { dark: '#8a7a54' });
  const [fx, fy] = [1 - lit * 2, -18 + lit * 5];
  glow(ctx, fx, fy, 6 + lit * 7, '#ff9a3a', 0.65 + 0.3 * lit); ctx.fillStyle = '#fff2bc'; ctx.beginPath(); ctx.arc(fx, fy, 1.3 + lit * 0.9, 0, TAU); ctx.fill();
  ctx.restore();
  ctx.save(); ctx.strokeStyle = C.leatherDark; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-14, -16.4); ctx.quadraticCurveTo(-4, -19, 3, -12); ctx.stroke(); ctx.restore();
}
/** A spade, slung. He has dug under the wall nine times, and come up in the same kitchen. In the trunk's frame. */
export function spade(ctx, K) {
  ctx.save(); ctx.translate(7, -8); ctx.rotate(0.5);
  shaft(ctx, K, -20, 14);
  paint(ctx, K, rrect(-3.4, -22.4, 6.8, 2.6, 1), { col: K.pal.woodDark, box: [-3.4, -22.4, 3.4, -19.8], kind: 'cyl', axis: 'x', tex: MAT.wood, ao: 0.4 });
  paint(ctx, K, spline([[-4.6, 12, 0.2], [4.6, 12, 0.2], [4.2, 20], [0, 25, 0.3], [-4.2, 20]], true, 0.4), { col: '#9aa2a8', box: [-4.6, 12, 4.6, 25], kind: 'soft', tex: MAT.iron, gloss: 0.7, ao: 0.5, detail: (c) => { c.fillStyle = rgba(K.pal.soil, 0.85); c.fillRect(-5, 19, 10, 7); } });
  ctx.restore();
}

/** The drum, on his front, with the snail on it. In the trunk's frame; `p.beat`: which stick has just landed. */
export function drum(ctx, K, p) {
  const C = K.pal;
  ctx.save(); ctx.translate(-9.6, 0); ctx.rotate(-0.12 + (p.beat ? 0.05 * p.beat : 0));
  paint(ctx, K, poly([[-9.6, -7], [9.6, -7], [9.6, 9], [-9.6, 9]]), { col: RED, box: [-9.6, -7, 9.6, 9], kind: 'cyl', axis: 'y', tex: MAT.wood, ao: 0.5, light: 1.2, gloss: 0.3, detail: (c) => { c.save(); c.translate(-1.6, 1); snail(c, STRAW, 11); c.restore(); c.strokeStyle = rgba(C.linen, 0.95); c.lineWidth = 0.8; c.beginPath(); for (let x = -10; x < 11; x += 5) { c.moveTo(x, -6); c.lineTo(x + 2.5, 9); c.lineTo(x + 5, -6); } c.stroke(); worn(c, K, -10, -8, 20, 18, 4, 0.6); } });
  paint(ctx, K, ellipse(0, 9, 10.2, 2.4), { col: C.brass, box: [-10.2, 6.6, 10.2, 11.4], kind: 'cyl', axis: 'x', tex: MAT.tin, gloss: 0.7, ao: 0.4 });
  paint(ctx, K, ellipse(0, -7, 10.2, 2.8), { col: C.brass, box: [-10.2, -9.8, 10.2, -4.2], kind: 'cyl', axis: 'x', tex: MAT.tin, gloss: 0.7, ao: 0.4 });
  paint(ctx, K, ellipse(0, -7.4, 8.8, 2), { col: '#efe4ca', box: [-8.8, -9.4, 8.8, -5.4], kind: 'flat', face: [0, -1], tex: MAT.linen, ao: 0.3, rim: false });
  ctx.restore();
  ctx.save(); ctx.strokeStyle = '#efe6d2'; ctx.lineWidth = 1.7; ctx.beginPath(); ctx.moveTo(3, -16); ctx.quadraticCurveTo(-7, -13, -15, -5); ctx.stroke(); ctx.restore();
}
/** A drumstick. The other one was, at some point, a drumstick. */
export const stick = (bone) => (ctx, K) => {
  paint(ctx, K, rrect(-0.8, -13, 1.6, 17, 0.8), { col: bone ? K.pal.bone : '#a07a4a', box: [-0.8, -13, 0.8, 4], kind: 'cyl', axis: 'y', tex: bone ? MAT.bone : MAT.wood, ao: 0.4 });
  for (const x of bone ? [-1.1, 1.1] : [0]) paint(ctx, K, ellipse(x, -13.6, 1.7, 1.9), { col: bone ? K.pal.bone : '#b88c56', box: [x - 1.7, -15.5, x + 1.7, -11.7], kind: 'ball', ao: 0.4 });
};
/** The same, in the far hand, which has no angle of its own. */
export const farStick = (bone) => (ctx, K, p) => frame(ctx, [0, 0], p.armF[1] + 180 + (p.stickF ?? -60), () => stick(bone)(ctx, K));

/** The quartermaster's book: what came in, what went out, and what will have to be explained. From the far hand. */
export function ledger(ctx, K) {
  ctx.save(); ctx.translate(-2, -1); ctx.rotate(-0.28);
  paint(ctx, K, poly([[-8, -6], [5, -6], [6, 6], [-7, 6]]), { col: '#5d3a2c', box: [-8, -6, 6, 6], kind: 'soft', tex: MAT.leather, ao: 0.4 });
  paint(ctx, K, poly([[-7, -5.2], [4.4, -5.2], [5.2, 5], [-6.2, 5]]), { col: '#efe5c9', box: [-7, -5.2, 5.2, 5], kind: 'flat', face: [-0.3, -0.5], tex: MAT.linen, ao: 0.3, detail: (c) => { c.strokeStyle = rgba(INK, 0.6); c.lineWidth = 0.5; for (let y = -3.4; y < 4.4; y += 1.8) { c.beginPath(); c.moveTo(-5.4, y); c.lineTo(1.4, y); c.moveTo(2.4, y); c.lineTo(4, y); c.stroke(); } } });
  ctx.restore();
}
/** A stamp. */
export function stamp(ctx, K) {
  paint(ctx, K, rrect(-1.5, -6, 3, 8, 1.2), { col: K.pal.wood, box: [-1.5, -6, 1.5, 2], kind: 'cyl', axis: 'y', tex: MAT.wood, ao: 0.4 });
  paint(ctx, K, rrect(-3.4, -8.6, 6.8, 3, 0.6), { col: '#a8322a', box: [-3.4, -8.6, 3.4, -5.6], kind: 'cyl', axis: 'y', ao: 0.4 });
}
/** The mess funds, in a kit bag on his back. `full`: there is something of yours in it. In the trunk's frame; `p.swing` radians. */
export const kitBag = (full) => (ctx, K, p) => {
  const C = K.pal;
  const w = full ? 11 : 6.6;
  const h = full ? 19 : 15;
  ctx.save(); ctx.translate(6, -15); ctx.rotate(p.swing || 0);
  strand(ctx, K, spline([[-5, -1], [1, -4], [5, 0]], false, 0.6), C.leather, 1.6, { dark: C.leatherDark });
  paint(ctx, K, spline([[3 - w * 0.3, 0, 0.3], [3 - w * 0.75, h * 0.45], [3 - w * 0.7, h, 0.4], [4 + w * 0.7, h, 0.4], [4 + w * 0.85, h * 0.45], [4 + w * 0.4, 0, 0.3]], true, 0.6), {
    col: '#8f8a66', box: [3 - w, 0, 4 + w, h], kind: 'ball', tex: MAT.linen, ao: 0.65, light: 1.2,
    detail: (c) => { for (const x of [0, 4, 8]) fold(c, K, [[x, 1], [x + (x - 4) * 0.6, h]], 0.5, 0.4); c.fillStyle = rgba(INK, 0.8); c.textAlign = 'center'; c.font = `900 ${full ? 5.4 : 4.2}px ${FONT}`; write(c, 'MESS', 3.6, h * 0.5); write(c, 'FUNDS', 3.6, h * 0.5 + (full ? 5.4 : 4.4)); worn(c, K, 3 - w, 0, w * 2 + 2, h, 7, 0.8); },
  });
  paint(ctx, K, rrect(3 - w * 0.4, -1.4, w * 0.9, 2.6, 1), { col: C.leatherDark, box: [3 - w * 0.4, -1.4, 3 + w * 0.5, 1.2], kind: 'cyl', axis: 'x', tex: MAT.leather, ao: 0.4 });
  if (full) for (const [x, y] of [[1, -2.4], [4, -3.4], [6.6, -2]]) paint(ctx, K, ellipse(x, y, 2, 1.9), { col: C.gold, box: [x - 2, y - 1.9, x + 2, y + 1.9], kind: 'ball', gloss: 1.2, ao: 0.3 });
  ctx.restore();
};

/** A door, carried in front, its foot at (0, 0): 24 wide and 58 high. There was one short, and nobody has asked which house. */
export function door(ctx, K) {
  const C = K.pal;
  const col = '#3f6a58';
  paint(ctx, K, poly([[-12, -57], [9, -58], [9, -1], [-12, 0]]), {
    col, box: [-12, -58, 9, 0], kind: 'soft', tex: MAT.wood, texUnit: 1.2, ao: 0.5, light: 1.2, gloss: 0.2,
    detail: (c) => {
      for (const [x, y, w, h] of [[-9.4, -54, 6.8, 20], [-0.6, -54.6, 6.8, 20], [-9.4, -26, 6.8, 21], [-0.6, -26.4, 6.8, 21]]) { c.fillStyle = rgba(K.light.shadowCol, 0.32); c.fillRect(x, y, w, h); c.fillStyle = lighten(col, 0.07); c.fillRect(x + 1.2, y + 1.4, w - 1.8, h - 2.2); }
      c.fillStyle = '#1a1614'; c.fillRect(-6, -31.4, 9, 2.6); c.strokeStyle = C.brass; c.lineWidth = 0.9; c.strokeRect(-6.4, -31.8, 9.8, 3.4); // for letters
      worn(c, K, -13, -59, 23, 60, 12, 0.7);
    },
  });
  paint(ctx, K, poly([[9, -58], [11.6, -56.6], [11.6, -1.6], [9, -1]]), { col: darken(col, 0.24), box: [9, -58, 11.6, -1], kind: 'flat', face: [1, 0], tex: MAT.wood, ao: 0.2, rim: false });
  ctx.save(); ctx.fillStyle = lighten(C.brass, 0.15); ctx.textAlign = 'center'; ctx.font = `900 8px ${FONT}`; ctx.fillText('9', -1.6, -45); ctx.restore();
  ctx.save(); ctx.strokeStyle = lighten(C.brass, 0.1); ctx.lineWidth = 1.1; ctx.beginPath(); ctx.arc(-1.6, -38.6, 2.4, 0, TAU); ctx.stroke(); ctx.restore();
  paint(ctx, K, ellipse(-9, -29.4, 1.7, 1.7), { col: C.brass, box: [-10.7, -31.1, -7.3, -27.7], kind: 'ball', gloss: 1.1, ao: 0.3 });
}
