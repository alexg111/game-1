// Small path helpers.

export const TAU = Math.PI * 2;

/** Adds one segment to the current path (no beginPath). */
export function seg(ctx, x1, y1, x2, y2) {
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
}

/** Begins a path holding one circle. */
export function circ(ctx, cx, cy, r) {
  ctx.beginPath();
  ctx.arc(cx, cy, Math.max(0, r), 0, TAU);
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

