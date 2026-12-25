// How a form is painted: a silhouette filled with its local colour, then texture, then light and shadow from the
// level's one light, an optional rim light, and an optional thin contour. Everything here is plain Canvas 2D
// that a game can run once at load time to bake a sprite: paths, gradients, clipping, the multiply / screen /
// overlay / source-atop modes, and shadowBlur for soft shadows. No ctx.filter, no images.
//
// The light is given in picture space (K.light.dir points TOWARD the light). Each part is drawn in its own
// rotated frame, so the light is turned into that frame before shading: a forearm lit from the left stays lit
// from the left whichever way the arm points, and a mirrored figure is still lit from the same side.

import { rgba } from './color.js';
import { pattern } from './tex.js';

/** A picture-space direction, as seen from the current drawing frame (unit length). */
export function localDir(ctx, dx, dy) {
  const m = ctx.getTransform();
  const det = m.a * m.d - m.b * m.c || 1;
  const x = (m.d * dx - m.c * dy) / det;
  const y = (-m.b * dx + m.a * dy) / det;
  const n = Math.hypot(x, y) || 1;
  return [x / n, y / n];
}

/** Device pixels per drawing unit in the current frame. */
export function unitScale(ctx) {
  const m = ctx.getTransform();
  return Math.sqrt(Math.abs(m.a * m.d - m.b * m.c));
}

function linear(ctx, xa, ya, xb, yb, col, stops) {
  const g = ctx.createLinearGradient(xa, ya, xb, yb);
  for (const [t, a] of stops) g.addColorStop(Math.max(0, Math.min(1, t)), rgba(col, Math.max(0, Math.min(1, a))));
  return g;
}
function radial(ctx, xa, ya, ra, xb, yb, rb, col, stops) {
  const g = ctx.createRadialGradient(xa, ya, ra, xb, yb, rb);
  for (const [t, a] of stops) g.addColorStop(Math.max(0, Math.min(1, t)), rgba(col, Math.max(0, Math.min(1, a))));
  return g;
}

/** The two ends of a box along a direction: [lit point, far point]. */
function span(box, lx, ly) {
  const [x0, y0, x1, y1] = box;
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const half = (Math.abs(lx) * (x1 - x0) + Math.abs(ly) * (y1 - y0)) / 2;
  return [cx + lx * half, cy + ly * half, cx - lx * half, cy - ly * half];
}

/** The soft shadow a part throws on whatever of its own figure is already painted under it. */
function castOn(ctx, K, P, f, k) {
  const c = K.light.cast;
  const OFF = 30000;
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  ctx.shadowColor = rgba(c.col, c.alpha * k);
  const cs = K.castScale || 1;
  ctx.shadowBlur = c.blur * f * cs;
  ctx.shadowOffsetX = OFF - K.light.dir[0] * c.dist * f * cs;
  ctx.shadowOffsetY = -K.light.dir[1] * c.dist * f * cs;
  const m = ctx.getTransform();
  ctx.setTransform(m.a, m.b, m.c, m.d, m.e - OFF, m.f);
  ctx.fillStyle = '#000';
  ctx.fill(P);
  ctx.restore();
}

/**
 * Paint one form.
 * @param {Path2D} P  its silhouette, in the current frame
 * @param {object} o
 *   col    local colour, as it looks in full light
 *   box    [x0, y0, x1, y1] around the silhouette
 *   kind   'cyl' (a limb: round across its long axis; give axis 'x' or 'y'), 'ball', 'flat' (give face: the
 *          direction the surface looks, e.g. [0, -1] for a top), or 'soft' (a gentle fall-off; the default)
 *   tex    [[texture, unit, mode, alpha], ...]
 *   shade, light   0..1 multipliers on this part's shadow and highlight
 *   ao     0..1 darkening just inside the edge, which rounds a form off
 *   far    0..1 how much it sits on the far side of its figure (darker, cooler)
 *   gloss  0..1 a hard highlight for metal and wet things
 *   cast   false to stop it shadowing the parts under it
 *   detail(ctx)  drawn inside the silhouette, under the shading (cracks, seams, plates)
 *   over(ctx)    drawn inside the silhouette, over the shading (glints)
 *   contour, rim   false to leave either off
 */
export function paint(ctx, K, P, o) {
  const Lt = K.light;
  const box = o.box;
  const [x0, y0, x1, y1] = box;
  const w = x1 - x0;
  const h = y1 - y0;
  const f = unitScale(ctx);
  const s = Lt.shadowAmt * (o.shade ?? 1);
  const hl = Lt.keyAmt * (o.light ?? 1);
  if (K.fig && o.cast !== false && Lt.cast.alpha > 0) castOn(ctx, K, P, f, o.castK ?? 1);

  ctx.save();
  ctx.fillStyle = o.col;
  ctx.fill(P);
  ctx.clip(P);
  const all = () => ctx.fillRect(x0 - 2, y0 - 2, w + 4, h + 4);
  const [lx, ly] = localDir(ctx, Lt.dir[0], Lt.dir[1]);

  // material
  const tk = (o.texUnit ?? 1);
  for (const [name, unit, mode, alpha, rot] of o.tex || []) {
    ctx.globalCompositeOperation = mode;
    ctx.globalAlpha = Math.min(1, alpha * K.texK * (o.texK ?? 1));
    ctx.fillStyle = pattern(ctx, name, unit * tk, o.tx || 0, o.ty || 0, rot || 0);
    all();
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  if (o.detail) { ctx.save(); o.detail(ctx); ctx.restore(); }

  // the hour: everything takes the colour of the air
  if (Lt.amb) { ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = Lt.amb; all(); }

  // form
  const kind = o.kind || 'soft';
  if (kind === 'cyl') {
    const across = o.axis === 'x' ? ly : lx;
    const along = o.axis === 'x' ? lx : ly;
    const k = Math.min(1, Math.abs(across) * 1.1 + 0.3);
    const lit = across >= 0;
    const g = (col, stops) => (o.axis === 'x'
      ? linear(ctx, 0, lit ? y1 : y0, 0, lit ? y0 : y1, col, stops)
      : linear(ctx, lit ? x1 : x0, 0, lit ? x0 : x1, 0, col, stops));
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = g(Lt.shadowCol, [[0, 0], [0.48, 0], [0.76, s * k], [0.9, s * k], [1, s * k * 0.62]]);
    all();
    if (Math.abs(along) > 0.15) {
      const up = along >= 0;
      ctx.fillStyle = o.axis === 'x'
        ? linear(ctx, up ? x1 : x0, 0, up ? x0 : x1, 0, Lt.shadowCol, [[0, 0], [0.4, 0], [1, s * 0.5 * Math.abs(along)]])
        : linear(ctx, 0, up ? y1 : y0, 0, up ? y0 : y1, Lt.shadowCol, [[0, 0], [0.4, 0], [1, s * 0.5 * Math.abs(along)]]);
      all();
    }
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = g(Lt.keyCol, [[0, hl * k * 0.35], [0.16, hl * k], [0.4, 0]]);
    all();
  } else if (kind === 'ball') {
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    const R = Math.max(w, h) / 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(w / (2 * R), h / (2 * R));
    const [bx, by] = localDir(ctx, Lt.dir[0], Lt.dir[1]);
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = radial(ctx, bx * R * 0.55, by * R * 0.55, R * 0.08, -bx * R * 0.05, -by * R * 0.05, R * 1.12, Lt.shadowCol, [[0, 0], [0.42, 0], [0.74, s], [0.92, s], [1, s * 0.72]]);
    ctx.fillRect(-R * 1.3, -R * 1.3, R * 2.6, R * 2.6);
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = radial(ctx, bx * R * 0.5, by * R * 0.5, 0, bx * R * 0.42, by * R * 0.42, R * 0.8, Lt.keyCol, [[0, hl], [0.5, hl * 0.4], [1, 0]]);
    ctx.fillRect(-R * 1.3, -R * 1.3, R * 2.6, R * 2.6);
    ctx.restore();
  } else if (kind === 'flat') {
    const face = o.face || [0, -1];
    const lit = Math.max(0, Math.min(1, (face[0] * lx + face[1] * ly) * 0.62 + 0.5));
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = rgba(Lt.shadowCol, s * (1 - lit));
    all();
    const [ax, ay, bx, by] = span(box, lx, ly);
    ctx.fillStyle = linear(ctx, ax, ay, bx, by, Lt.shadowCol, [[0, 0], [1, s * 0.32]]);
    all();
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = rgba(Lt.keyCol, hl * lit * lit * 0.6);
    all();
  } else {
    const [ax, ay, bx, by] = span(box, lx, ly);
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = linear(ctx, ax, ay, bx, by, Lt.shadowCol, [[0, 0], [0.3, 0], [0.7, s * 0.7], [1, s * 0.85]]);
    all();
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = linear(ctx, ax, ay, bx, by, Lt.keyCol, [[0, hl * 0.8], [0.35, 0]]);
    all();
  }

  // light thrown back up from the ground, on whatever faces down
  if (Lt.bounce && o.bounce !== false) {
    const [dx, dy] = localDir(ctx, 0, 1);
    const [ax, ay, bx, by] = span(box, dx, dy);
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = linear(ctx, ax, ay, bx, by, Lt.bounce[0], [[0, Lt.bounce[1] * (o.bounce ?? 1)], [0.45, 0]]);
    all();
  }
  // the turn of the edge
  const ao = o.ao ?? 0.6;
  if (ao > 0) {
    ctx.globalCompositeOperation = 'multiply';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = rgba(Lt.shadowCol, 0.2 * ao);
    ctx.lineWidth = Math.min(w, h) * 0.34;
    ctx.stroke(P);
    ctx.strokeStyle = rgba(Lt.shadowCol, 0.22 * ao);
    ctx.lineWidth = Math.min(w, h) * 0.14;
    ctx.stroke(P);
  }
  // the far side of a figure sits back
  if (o.far) { ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = rgba(Lt.farCol, o.far * Lt.farAmt); all(); }
  ctx.globalCompositeOperation = 'source-over';
  if (o.gloss) {
    const [ax, ay, bx, by] = span(box, lx, ly);
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = linear(ctx, ax, ay, bx, by, Lt.keyCol, [[0.1, 0], [0.2, o.gloss * hl * 1.5], [0.27, o.gloss * hl * 0.3], [0.36, 0]]);
    all();
    ctx.globalCompositeOperation = 'source-over';
  }
  if (o.over) { ctx.save(); o.over(ctx); ctx.restore(); }

  // a second light from behind, caught on the edge that faces it
  if (Lt.rim && o.rim !== false) {
    const r = Lt.rim;
    const [rx, ry] = localDir(ctx, r.dir[0], r.dir[1]);
    const [ax, ay, bx, by] = span(box, rx, ry);
    const amt = r.amt * (o.rimK ?? 1) * (o.far ? 0.55 : 1);
    ctx.globalCompositeOperation = 'screen';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = linear(ctx, ax, ay, bx, by, r.col, [[0, amt], [0.25, amt * 0.7], [0.5, 0]]);
    ctx.lineWidth = 2 * Math.max(r.w, r.px / f);
    ctx.stroke(P);
    ctx.strokeStyle = linear(ctx, ax, ay, bx, by, r.col, [[0, amt * 0.35], [0.5, amt * 0.12], [0.75, 0]]);
    ctx.lineWidth = 2 * Math.max(r.w * 2.6, (r.px * 2.6) / f);
    ctx.stroke(P);
  }
  ctx.restore();

  // a thin dark contour, where the level draws one: faint toward the light, firmer away from it
  if (K.contour && o.contour !== false) {
    const c = K.contour;
    const [ax, ay, bx, by] = span(box, lx, ly);
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = linear(ctx, ax, ay, bx, by, c.col, [[0, c.lit * (o.far ? 0.7 : 1)], [1, c.dark * (o.far ? 0.7 : 1)]]);
    ctx.lineWidth = Math.max(c.w, c.px / f) * (o.contourK ?? 1);
    ctx.stroke(P);
    ctx.restore();
  }
}

/** A thin thing drawn as a stroke with a lit side: string, wire, a blade of grass. */
export function strand(ctx, K, P, col, w, o = {}) {
  const f = unitScale(ctx);
  const [lx, ly] = localDir(ctx, K.light.dir[0], K.light.dir[1]);
  ctx.save();
  ctx.lineCap = o.cap || 'round';
  ctx.lineJoin = 'round';
  if (K.contour && o.contour !== false) {
    ctx.strokeStyle = rgba(K.contour.col, K.contour.dark * 0.8);
    ctx.lineWidth = w + 2 * Math.max(K.contour.w, K.contour.px / f) * 0.7;
    ctx.stroke(P);
  }
  ctx.strokeStyle = o.dark || col;
  ctx.lineWidth = w;
  ctx.stroke(P);
  if (o.lit !== false) {
    ctx.translate(lx * w * 0.22, ly * w * 0.22);
    ctx.strokeStyle = o.light || col;
    ctx.lineWidth = w * 0.6;
    ctx.stroke(P);
  }
  ctx.restore();
}

/** A crease in cloth or flesh, for a part's `detail`: a soft dark valley with a lit lip on the side that faces the light. */
export function fold(c, K, pts, w = 0.6, amt = 0.5) {
  const P = spline(pts, false, 0.5);
  const [lx, ly] = localDir(c, K.light.dir[0], K.light.dir[1]);
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.strokeStyle = rgba(K.light.shadowCol, amt * 0.45);
  c.lineWidth = w * 2.4;
  c.stroke(P);
  c.strokeStyle = rgba(K.light.shadowCol, amt);
  c.lineWidth = w;
  c.stroke(P);
  c.translate(-lx * w * 1.1, -ly * w * 1.1);
  c.strokeStyle = rgba(K.light.keyCol, amt * 0.4);
  c.lineWidth = w * 0.8;
  c.stroke(P);
  c.restore();
}

/** A smooth closed (or open) curve through points: the way most organic silhouettes here are made. */
export function spline(pts, closed = true, tension = 0.5) {
  const P = new Path2D();
  const n = pts.length;
  const at = (i) => (closed ? pts[((i % n) + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  P.moveTo(pts[0][0], pts[0][1]);
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p0 = at(i - 1);
    const p1 = at(i);
    const p2 = at(i + 1);
    const p3 = at(i + 2);
    const t1 = p1[2] ?? tension;
    const t2 = p2[2] ?? tension;
    P.bezierCurveTo(p1[0] + ((p2[0] - p0[0]) * t1) / 3, p1[1] + ((p2[1] - p0[1]) * t1) / 3, p2[0] - ((p3[0] - p1[0]) * t2) / 3, p2[1] - ((p3[1] - p1[1]) * t2) / 3, p2[0], p2[1]);
  }
  if (closed) P.closePath();
  return P;
}

/** A polygon. */
export function poly(pts, closed = true) {
  const P = new Path2D();
  pts.forEach(([x, y], i) => (i ? P.lineTo(x, y) : P.moveTo(x, y)));
  if (closed) P.closePath();
  return P;
}
export function ellipse(cx, cy, rx, ry, rot = 0) {
  const P = new Path2D();
  P.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2);
  return P;
}
export function rrect(x, y, w, h, r) {
  const P = new Path2D();
  P.roundRect(x, y, w, h, r);
  return P;
}
/** The box around a list of points, with a margin. */
export function boxOf(pts, m = 0) {
  let x0 = Infinity; let y0 = Infinity; let x1 = -Infinity; let y1 = -Infinity;
  for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  return [x0 - m, y0 - m, x1 + m, y1 + m];
}

// ---- sprites: a figure is painted once into its own canvas, the way the game bakes one at load ------------------

/**
 * Paint a figure into its own canvas.
 * @param {number[]} box  [x0, y0, x1, y1] in figure units around everything the figure may paint
 * @param {number} scale  figure units to picture units
 */
export function bake(K, box, scale, draw, o = {}) {
  let [x0, y0, x1, y1] = box;
  if (o.flip) [x0, x1] = [-x1, -x0]; // drawn facing the other way; lit from the same side of the picture
  const k = scale * K.S;
  const cv = new OffscreenCanvas(Math.ceil((x1 - x0) * k) + 2, Math.ceil((y1 - y0) * k) + 2);
  const c = cv.getContext('2d');
  c.setTransform(k, 0, 0, k, -x0 * k + 1, -y0 * k + 1);
  if (o.flip) c.scale(-1, 1);
  draw(c, { ...K, fig: true });
  return { cv, x0, y0, scale, k, w: cv.width / K.S, h: cv.height / K.S, ox: (-x0 * k + 1) / K.S, oy: (-y0 * k + 1) / K.S };
}

/** Place a baked figure with its origin (its feet) at (x, y). `o.haze`: [colour, amount] to set it back in the air. */
export function put(ctx, K, spr, x, y, o = {}) {
  let cv = spr.cv;
  if (o.haze && o.haze[1] > 0) {
    const key = `haze${o.haze[0]}${o.haze[1]}`;
    if (!spr[key]) {
      const t = new OffscreenCanvas(cv.width, cv.height);
      const c = t.getContext('2d');
      c.drawImage(cv, 0, 0);
      c.globalCompositeOperation = 'source-atop';
      c.fillStyle = rgba(o.haze[0], o.haze[1]);
      c.fillRect(0, 0, cv.width, cv.height);
      spr[key] = t;
    }
    cv = spr[key];
  }
  ctx.save();
  ctx.translate(x, y);
  if (o.rot) ctx.rotate(o.rot);
  if (o.k) ctx.scale(o.k, o.k);
  if (o.alpha != null) ctx.globalAlpha = o.alpha;
  ctx.drawImage(cv, -spr.ox, -spr.oy, spr.w, spr.h);
  ctx.restore();
}

/**
 * The shadow a baked figure throws on the ground: its own silhouette laid down on the turf in front of it, sheared
 * away from the light and softened. Drawn with the figure itself as the stencil (off the canvas, so only its
 * shadow lands). o.foot: also the dark right under the feet.
 */
export function groundShadow(ctx, K, spr, x, y, o = {}) {
  const g = K.light.ground;
  if (!g || g.alpha <= 0) return;
  const OFF = 30000;
  const flat = o.flat ?? g.flat;
  const shear = (o.shear ?? g.shear) * (K.light.dir[0] < 0 ? 1 : -1);
  if (o.foot) { // the dark right under the feet, where no light gets in
    ctx.save();
    ctx.translate(x + (o.fx || 0), y + (o.dy ?? 1));
    ctx.scale(1, 0.24);
    const cg = ctx.createRadialGradient(0, 0, 0, 0, 0, o.foot);
    cg.addColorStop(0, rgba(g.col, Math.min(1, g.alpha * 1.5))); cg.addColorStop(0.6, rgba(g.col, g.alpha * 0.7)); cg.addColorStop(1, rgba(g.col, 0));
    ctx.fillStyle = cg;
    ctx.fillRect(-o.foot, -o.foot, o.foot * 2, o.foot * 2);
    ctx.restore();
  }
  ctx.save();
  ctx.shadowColor = rgba(g.col, g.alpha * (o.alpha ?? 1));
  ctx.shadowBlur = g.blur * K.S * (o.k || 1);
  ctx.shadowOffsetX = OFF;
  ctx.shadowOffsetY = 0;
  const m = ctx.getTransform();
  ctx.setTransform(m.a, m.b, m.c, m.d, m.e - OFF, m.f);
  ctx.translate(x, y + (o.dy ?? 1));
  ctx.transform(1, 0, -shear, -flat, 0, 0); // a point h above the ground lands shear*h along, and flat*h toward us
  if (o.k) ctx.scale(o.k, o.k);
  for (let i = 0; i < (g.passes || 1); i++) ctx.drawImage(spr.cv, -spr.ox, -spr.oy, spr.w, spr.h);
  ctx.restore();
}

/** A soft pool of light or dark: a radial gradient blended in. */
export function glow(ctx, x, y, r, col, alpha, mode = 'screen', squash = 1) {
  ctx.save();
  ctx.globalCompositeOperation = mode;
  ctx.translate(x, y);
  ctx.scale(1, squash);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  g.addColorStop(0, rgba(col, alpha));
  g.addColorStop(0.5, rgba(col, alpha * 0.4));
  g.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = g;
  ctx.fillRect(-r, -r, r * 2, r * 2);
  ctx.restore();
}
