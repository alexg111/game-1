// Offscreen sprite baking. Characters and props are drawn once as vectors into small offscreen canvases at the
// renderer's pixel scale, then blitted every frame, which is what keeps 150 enemies inside the frame budget.
//
// A sprite is { img, ox, oy, w, h }: a drawable, its size in device pixels, and where its anchor (the feet of a
// character, the centre of a particle) sits inside it.

const MAX_SIDE = 4096; // no sprite is ever this big; a wild size in a ViewState must not ask for gigabytes

export function makeCanvas(w, h) {
  const cw = Math.min(MAX_SIDE, Math.max(1, Math.ceil(w) || 1));
  const ch = Math.min(MAX_SIDE, Math.max(1, Math.ceil(h) || 1));
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(cw, ch);
  const c = document.createElement('canvas');
  c.width = cw;
  c.height = ch;
  return c;
}

/**
 * Draw `draw(ctx)` into a new sprite. The callback works in local units around the anchor at (0, 0);
 * (x0, y0)-(x1, y1) is the box it may paint in, in the same units. `S` is device pixels per unit.
 */
export function bake(S, x0, y0, x1, y1, draw) {
  const pad = 2;
  const ox = Math.ceil(-x0 * S) + pad;
  const oy = Math.ceil(-y0 * S) + pad;
  const w = ox + Math.ceil(x1 * S) + pad;
  const h = oy + Math.ceil(y1 * S) + pad;
  const img = makeCanvas(w, h);
  const ctx = img.getContext('2d');
  ctx.setTransform(S, 0, 0, S, ox, oy);
  draw(ctx);
  return { img, ox, oy, w: img.width, h: img.height };
}

/** The same sprite facing the other way. */
export function mirror(s) {
  const img = makeCanvas(s.w, s.h);
  const ctx = img.getContext('2d');
  ctx.setTransform(-1, 0, 0, 1, s.w, 0);
  ctx.drawImage(s.img, 0, 0);
  return { img, ox: s.w - s.ox, oy: s.oy, w: s.w, h: s.h };
}

/** The sprite with a flat colour laid over its own pixels. alpha 1 gives a solid silhouette. */
export function tint(s, color, alpha = 1) {
  const img = makeCanvas(s.w, s.h);
  const ctx = img.getContext('2d');
  ctx.drawImage(s.img, 0, 0);
  ctx.globalCompositeOperation = 'source-atop';
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, s.w, s.h);
  return { img, ox: s.ox, oy: s.oy, w: s.w, h: s.h };
}

/**
 * A flat-colour silhouette of the sprite at half its resolution, to be drawn stretched to twice its size. For the
 * white flash of a large sprite: it is on screen for a few frames, and a full-size copy would cost four times the memory.
 */
export function silhouetteHalf(s, color) {
  const w = Math.ceil(s.w / 2);
  const h = Math.ceil(s.h / 2);
  const img = makeCanvas(w, h);
  const ctx = img.getContext('2d');
  ctx.drawImage(s.img, 0, 0, s.w / 2, s.h / 2);
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, w, h);
  return { img, ox: s.ox / 2, oy: s.oy / 2, w, h };
}

/** The sprite with a coloured rim `r` device pixels wide around its silhouette (the elite look). */
export function rim(s, color, r) {
  const sil = tint(s, color, 1);
  const p = Math.ceil(r) + 1;
  const img = makeCanvas(s.w + p * 2, s.h + p * 2);
  const ctx = img.getContext('2d');
  const steps = 16;
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    ctx.drawImage(sil.img, p + Math.cos(a) * r, p + Math.sin(a) * r);
  }
  ctx.drawImage(s.img, p, p);
  return { img, ox: s.ox + p, oy: s.oy + p, w: img.width, h: img.height };
}
