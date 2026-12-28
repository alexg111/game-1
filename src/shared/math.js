// Small maths helpers shared by every module.

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const sign = (v) => (v < 0 ? -1 : v > 0 ? 1 : 0);
export const dist2 = (ax, ay, bx, by) => (ax - bx) * (ax - bx) + (ay - by) * (ay - by);
export const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
/** Move `v` toward `target` by at most `maxStep`. */
export const approach = (v, target, maxStep) => (v < target ? Math.min(v + maxStep, target) : Math.max(v - maxStep, target));
/** Axis-aligned boxes given as centre-bottom x, y and width, height (how characters are stored). */
export const feetBoxOverlap = (ax, ay, aw, ah, bx, by, bw, bh) =>
  Math.abs(ax - bx) * 2 < aw + bw && ay > by - bh && by > ay - ah;
/** Circle against a feet-anchored box. */
export function circleHitsFeetBox(cx, cy, r, bx, by, bw, bh) {
  const nx = clamp(cx, bx - bw / 2, bx + bw / 2);
  const ny = clamp(cy, by - bh, by);
  return dist2(cx, cy, nx, ny) <= r * r;
}

/** Does it take getting close to do anything with it? @param {import('./contracts.js').WeaponSpec} w */
export const upClose = (w) => w.path === 'swing' || w.path === 'ring' || w.path === 'lance';

/** How far a weapon throws at level ground, or swings, px: something lobbed comes down before its time is up. @param {import('./contracts.js').WeaponSpec} w */
export function weaponReach(w) {
  if (w.path === 'lob' || w.path === 'plant' || w.path === 'strew' || w.path === 'ball') return (w.speed * w.speed) / w.gravity;
  if (w.path === 'ring') return w.blastRadius;
  return w.speed * w.life + (w.path === 'swing' || w.path === 'lance' ? w.size : 0);
}
