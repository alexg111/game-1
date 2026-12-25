// The joints of a cut-out figure: frames, two-bone limbs and tapering limb segments. The skeleton has its own; the
// living, the knight and the crow share these.

import { paint } from './paint.js';

export const RAD = Math.PI / 180;
/** The point `d` along the line from p to q. */
export const along = (p, q, d) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [p[0] + ((q[0] - p[0]) * d) / l, p[1] + ((q[1] - p[1]) * d) / l]; };

/** Draw fn() with the origin moved to p and turned `a` degrees. */
export function frame(ctx, p, a, fn) {
  ctx.save();
  ctx.translate(p[0], p[1]);
  ctx.rotate(a * RAD);
  fn();
  ctx.restore();
}

/** Where the middle joint of a two-bone limb goes, between p and q. `bend`: +1 or -1 picks the side it bends to. */
export function ik(p, q, l1, l2, bend) {
  const dx = q[0] - p[0];
  const dy = q[1] - p[1];
  const full = Math.hypot(dx, dy) || 1;
  const d = Math.min(full, l1 + l2 - 0.001);
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const ux = dx / full;
  const uy = dy / full;
  return [p[0] + ux * a - uy * h * bend, p[1] + uy * a + ux * h * bend];
}

/** A limb segment along +y from (0, 0): a tapering capsule. w0, w1: its widths at the two ends. */
export function limb(ctx, K, len, w0, w1, col, tex, o = {}) {
  const a = w0 / 2;
  const b = w1 / 2;
  const bl = 1 + (o.bulge || 0);
  const P = new Path2D();
  P.moveTo(-a, 0);
  P.bezierCurveTo(-a, -a * 1.2, a, -a * 1.2, a, 0);
  P.bezierCurveTo(a * bl, len * 0.35, b * 1.05, len * 0.7, b, len);
  P.bezierCurveTo(b, len + b * 1.2, -b, len + b * 1.2, -b, len);
  P.bezierCurveTo(-b * 1.05, len * 0.7, -a * bl, len * 0.35, -a, 0);
  P.closePath();
  paint(ctx, K, P, { col, box: [-Math.max(a, b) * 1.15, -a, Math.max(a, b) * 1.15, len + b], kind: 'cyl', axis: 'y', tex, ao: 0.65, ...o });
}

/** A limb segment from p to q, and (o.on) anything else that rides on it, drawn in its frame: on(length). */
export function seg(ctx, K, p, q, w0, w1, col, tex, o = {}) {
  const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
  ctx.save();
  ctx.translate(p[0], p[1]);
  ctx.rotate(Math.atan2(-(q[0] - p[0]), q[1] - p[1]));
  limb(ctx, K, len, w0, w1, col, tex, o);
  if (o.on) o.on(len);
  ctx.restore();
}
