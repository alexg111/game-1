// Small path and stroke helpers for the flat, ink-outlined look: every gameplay shape is a flat fill with a
// dark outline, and thin things (bones, bows, clubs) are a dark stroke with a narrower coloured stroke on top.

import { INK } from './palette.js';

export const TAU = Math.PI * 2;

const paths = new Map();
/** Path2D from SVG path data, cached. Used for shapes ported straight from the mockup. */
export function P(d) {
  let p = paths.get(d);
  if (!p) { p = new Path2D(d); paths.set(d, p); }
  return p;
}

// Silhouette mode: while set, every helper below paints in one flat colour, `grow` pixels fatter. Drawing a figure
// once in this mode and once normally gives it a halo; drawing it only in this mode makes it flash.
let flat = null;
let grow = 0;
export function silhouette(color, extra = 0) { flat = color; grow = extra; }
export const isSilhouette = () => flat !== null;

/** Fill the current path with no outline: cheeks, eyes, highlights. Left out of silhouettes. */
export function dab(ctx, color) {
  if (flat !== null) return;
  ctx.fillStyle = color;
  ctx.fill();
}

/** Fill the current path, then outline it. */
export function fillInk(ctx, fill, lw = 3) {
  if (flat !== null) {
    ctx.fillStyle = flat; ctx.fill();
    ctx.strokeStyle = flat; ctx.lineWidth = lw + grow; ctx.lineJoin = 'round'; ctx.stroke();
    return;
  }
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = lw;
  ctx.lineJoin = 'round';
  ctx.stroke();
}

/** Fill and outline a Path2D. */
export function fillInkP(ctx, path, fill, lw = 3) {
  if (flat !== null) {
    ctx.fillStyle = flat; ctx.fill(path);
    ctx.strokeStyle = flat; ctx.lineWidth = lw + grow; ctx.lineJoin = 'round'; ctx.stroke(path);
    return;
  }
  ctx.fillStyle = fill;
  ctx.fill(path);
  ctx.strokeStyle = INK;
  ctx.lineWidth = lw;
  ctx.lineJoin = 'round';
  ctx.stroke(path);
}

/** Stroke the current path twice: dark and wide, then coloured and narrow. Bones, bows, hafts. */
export function ink2(ctx, color, inner, outer = inner + 4) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (flat !== null) { ctx.strokeStyle = flat; ctx.lineWidth = outer + grow; ctx.stroke(); return; }
  ctx.strokeStyle = INK;
  ctx.lineWidth = outer;
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = inner;
  ctx.stroke();
}

/** Plain dark detail stroke of the current path. */
export function inkLine(ctx, lw = 2.5, color = INK) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = flat !== null ? flat : color;
  ctx.lineWidth = flat !== null ? lw + grow : lw;
  ctx.stroke();
}

/** Plain dark detail stroke of a Path2D. */
export function inkLineP(ctx, path, lw = 2.5, color = INK) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = flat !== null ? flat : color;
  ctx.lineWidth = flat !== null ? lw + grow : lw;
  ctx.stroke(path);
}

/** Adds one segment to the current path (no beginPath). */
export function seg(ctx, x1, y1, x2, y2) {
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
}

/** Begins a path holding one rounded rectangle. */
export function rr(ctx, x, y, w, h, r) {
  const q = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  if (!(q >= 0)) return; // no width or height: nothing to draw
  ctx.moveTo(x + q, y);
  ctx.lineTo(x + w - q, y);
  ctx.arcTo(x + w, y, x + w, y + q, q);
  ctx.lineTo(x + w, y + h - q);
  ctx.arcTo(x + w, y + h, x + w - q, y + h, q);
  ctx.lineTo(x + q, y + h);
  ctx.arcTo(x, y + h, x, y + h - q, q);
  ctx.lineTo(x, y + q);
  ctx.arcTo(x, y, x + q, y, q);
  ctx.closePath();
}

/** Begins a path holding one ellipse. */
export function ell(ctx, cx, cy, rx, ry, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(cx, cy, Math.max(0, rx), Math.max(0, ry), rot, 0, TAU);
}

/** Begins a path holding one circle. */
export function circ(ctx, cx, cy, r) {
  ctx.beginPath();
  ctx.arc(cx, cy, Math.max(0, r), 0, TAU);
}

/** Begins a closed polygon path from a flat [x0, y0, x1, y1, ...] list. */
export function poly(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.closePath();
}

/** The mockup's hand-drawn six-point hit star, about 15 px in radius, scaled by k. */
const STAR = [0, -15, 4, -5, 14, -8, 8, 1, 13, 11, 3, 7, 0, 16, -4, 7, -14, 11, -8, 1, -14, -8, -4, -5];
export function hitStar(ctx, cx, cy, k = 1) {
  ctx.beginPath();
  ctx.moveTo(cx + STAR[0] * k, cy + STAR[1] * k);
  for (let i = 2; i < STAR.length; i += 2) ctx.lineTo(cx + STAR[i] * k, cy + STAR[i + 1] * k);
  ctx.closePath();
}

/** A regular star or burst: n points between radius r0 (inner) and r1 (outer). */
export function burst(ctx, cx, cy, r1, r0, n, rot = 0) {
  ctx.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const a = rot + (i * Math.PI) / n;
    const r = i % 2 ? r0 : r1;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
  }
  ctx.closePath();
}

/** The mockup's four-point twinkle, radius r. */
export function twinkle(ctx, cx, cy, r) {
  const q = r * 0.24;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.lineTo(cx + q, cy - q);
  ctx.lineTo(cx + r, cy);
  ctx.lineTo(cx + q, cy + q);
  ctx.lineTo(cx, cy + r);
  ctx.lineTo(cx - q, cy + q);
  ctx.lineTo(cx - r, cy);
  ctx.lineTo(cx - q, cy - q);
  ctx.closePath();
}

/** The HUD heart, drawn in a 26 x 24 box whose top-left is (x, y), scaled by k. */
export function heart(ctx, x, y, k = 1) {
  ctx.beginPath();
  ctx.moveTo(x + 13 * k, y + 21 * k);
  ctx.lineTo(x + 4 * k, y + 12 * k);
  ctx.quadraticCurveTo(x, y + 6 * k, x + 6 * k, y + 3 * k);
  ctx.quadraticCurveTo(x + 10 * k, y + 1.5 * k, x + 13 * k, y + 6 * k);
  ctx.quadraticCurveTo(x + 16 * k, y + 1.5 * k, x + 20 * k, y + 3 * k);
  ctx.quadraticCurveTo(x + 26 * k, y + 6 * k, x + 22 * k, y + 12 * k);
  ctx.closePath();
}

/** A plus sign centred on (cx, cy) with arm length r and thickness w. */
export function plus(ctx, cx, cy, r, w) {
  const h = w / 2;
  ctx.beginPath();
  ctx.moveTo(cx - h, cy - r); ctx.lineTo(cx + h, cy - r); ctx.lineTo(cx + h, cy - h);
  ctx.lineTo(cx + r, cy - h); ctx.lineTo(cx + r, cy + h); ctx.lineTo(cx + h, cy + h);
  ctx.lineTo(cx + h, cy + r); ctx.lineTo(cx - h, cy + r); ctx.lineTo(cx - h, cy + h);
  ctx.lineTo(cx - r, cy + h); ctx.lineTo(cx - r, cy - h); ctx.lineTo(cx - h, cy - h);
  ctx.closePath();
}

/** A little bell: dome, lip and clapper, about 2r wide, hanging from (cx, cy - r). */
export function bell(ctx, cx, cy, r) {
  ctx.beginPath();
  ctx.moveTo(cx - r, cy + r * 0.7);
  ctx.quadraticCurveTo(cx - r * 0.95, cy - r, cx, cy - r);
  ctx.quadraticCurveTo(cx + r * 0.95, cy - r, cx + r, cy + r * 0.7);
  ctx.closePath();
}
