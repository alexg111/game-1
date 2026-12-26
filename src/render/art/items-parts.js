// What the item pictures are put together from: bent limbs and tubes, wound cord, arrows, blades' rust, nail heads,
// paper tags, leaves. An item is painted in a box 64 units square with (0, 0) in the middle.

import { rng } from './rand.js';
import { rgba, mix, darken, lighten } from './color.js';
import { MAT, pattern } from './tex.js';
import { paint, poly, ellipse, rrect, boxOf, localDir, spline, unitScale } from './paint.js';

export const FONT = "'Grandstander', 'Trebuchet MS', sans-serif";
const TAU = Math.PI * 2;

/** Points along a smooth curve through `pts`, close enough together to be drawn as straight pieces. */
export function bend(pts, n = 9) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [p0, p1, p2, p3] = [pts[Math.max(0, i - 1)], pts[i], pts[i + 1], pts[Math.min(pts.length - 1, i + 2)]];
    for (let k = 0; k < n; k++) {
      const t = k / n;
      out.push([0, 1].map((a) => 0.5 * (2 * p1[a] + (p2[a] - p0[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t * t + (3 * p1[a] - p0[a] - 3 * p2[a] + p3[a]) * t * t * t)));
    }
  }
  out.push(pts[pts.length - 1].slice(0, 2));
  return out;
}

/** The direction of a sampled curve at point i. */
const along = (line, i) => {
  const a = line[Math.max(0, i - 1)];
  const b = line[Math.min(line.length - 1, i + 1)];
  const n = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [(b[0] - a[0]) / n, (b[1] - a[1]) / n];
};

/**
 * A round thing that bends: a bow's limb, a horn, a rope. `w` is its width at 0..1 along it.
 * The light runs down whichever side faces it, all the way round the bend.
 */
export function tube(c, K, pts, w, col, o = {}) {
  const line = bend(pts);
  const last = line.length - 1;
  const left = [];
  const right = [];
  line.forEach(([x, y], i) => {
    const [dx, dy] = along(line, i);
    const h = w(i / last) / 2;
    left.push([x - dy * h, y + dx * h]);
    right.push([x + dy * h, y - dx * h]);
  });
  const P = poly([...left, ...right.reverse()]);
  const [lx, ly] = localDir(c, K.light.dir[0], K.light.dir[1]);
  paint(c, K, P, {
    col, box: boxOf([...left, ...right]), kind: 'soft', shade: 0.35, light: 0.25, ao: 0.25, tex: o.tex || MAT.wood, far: o.far, detail: o.detail, bounce: 0.5, castK: o.castK, rimK: o.rimK ?? 0.8,
    over: (g) => {
      // the shade on the far side, the light on the near one: strips of the same curve, moved away from and toward the sun
      const strip = (k0, k1, colour, alpha) => {
        const edge = (k) => line.map(([x, y], i) => { const h = w(i / last) * k; return [x + lx * h, y + ly * h]; });
        g.fillStyle = rgba(colour, alpha);
        g.fill(poly([...edge(k0), ...edge(k1).reverse()]));
      };
      g.globalCompositeOperation = 'multiply';
      for (const k of [0, -0.1, -0.19, -0.27, -0.34]) strip(k, -0.75, K.light.shadowCol, 0.2);
      g.globalCompositeOperation = 'screen';
      for (const [a, b] of [[0.06, 0.5], [0.12, 0.44], [0.18, 0.38]]) strip(a, b, K.light.keyCol, 0.13 * (o.light ?? 1));
      strip(0.24, 0.35, K.light.keyCol, o.gloss ?? 0.2);
      g.globalCompositeOperation = 'source-over';
      if (o.over) o.over(g, line);
    },
  });
  return line;
}

/** Cord or leather wound round a sampled curve, from t0 to t1 along it. */
export function wound(c, K, line, t0, t1, w, col, n = 7) {
  const last = line.length - 1;
  const dark = mix(darken(col, 0.45), K.light.shadowCol, 0.35);
  for (let i = 0; i < n; i++) {
    const f = (t0 + (t1 - t0) * ((i + 0.5) / n)) * last;
    const at = Math.min(last - 1, Math.floor(f));
    const x = line[at][0] + (line[at + 1][0] - line[at][0]) * (f - at);
    const y = line[at][1] + (line[at + 1][1] - line[at][1]) * (f - at);
    const [dx, dy] = along(line, at);
    const step = (Math.hypot(line[last][0] - line[0][0], line[last][1] - line[0][1]) * (t1 - t0)) / n;
    band(c, K, x, y, dx, dy, w, Math.max(1.1, step * 1.02), col, dark);
  }
}
/** One turn of cord across a thing that runs along (dx, dy). */
function band(c, K, x, y, dx, dy, w, thick, col, dark) {
  const [lx, ly] = localDir(c, K.light.dir[0], K.light.dir[1]);
  const across = -dy * lx + dx * ly; // which end of the turn faces the light
  const h = w / 2;
  const ax = x - dy * h - dx * thick * 0.18; const ay = y + dx * h - dy * thick * 0.18;
  const bx = x + dy * h + dx * thick * 0.18; const by = y - dx * h + dy * thick * 0.18;
  c.save();
  c.lineCap = 'round';
  c.strokeStyle = dark; c.lineWidth = thick * 1.12;
  c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke();
  const g = c.createLinearGradient(ax, ay, bx, by);
  const lit = lighten(mix(col, K.light.keyCol, 0.25), 0.08);
  const stops = across > 0 ? [[0, col], [0.28, lit], [0.62, col], [1, dark]] : [[0, dark], [0.38, col], [0.72, lit], [1, col]];
  for (const [t, v] of stops) g.addColorStop(t, v);
  c.strokeStyle = g; c.lineWidth = thick * 0.72;
  c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke();
  c.restore();
}

/** A thin line with a lit side: a bowstring, a thread. */
export function thread(c, K, pts, col, w = 0.9, smooth = false) {
  const [lx, ly] = localDir(c, K.light.dir[0], K.light.dir[1]);
  const P = smooth ? spline(pts, false, 0.6) : poly(pts, false);
  const px = 0.8 / unitScale(c); // never thinner than the screen can show
  c.save();
  c.lineCap = 'round'; c.lineJoin = 'round';
  c.strokeStyle = mix(darken(col, 0.4), K.light.shadowCol, 0.5); c.lineWidth = Math.max(w, px) * 1.5; c.stroke(P);
  c.translate(lx * w * 0.25, ly * w * 0.25);
  c.strokeStyle = col; c.lineWidth = Math.max(w * 0.8, px * 0.9); c.stroke(P);
  c.restore();
}

/** A straight turned length of timber from (x, y0) down to (x, y1), `w` wide, in the current frame. */
export function stave(c, K, y0, y1, w, col, o = {}) {
  const h = w / 2;
  const f = o.foot ?? 1; // how much wider the foot is than the top
  const P = o.path || poly([[-h, y0], [h, y0], [h * f, y1], [-h * f, y1]]);
  paint(c, K, P, {
    col, box: [-h * f, y0, h * f, y1], kind: 'cyl', axis: 'y', tex: o.tex || MAT.wood, ao: 0.4, castK: o.castK, far: o.far,
    detail: (g) => {
      const r = rng(o.seed || 3);
      g.strokeStyle = rgba(K.light.shadowCol, 0.5); g.lineWidth = 0.5;
      for (let i = 0; i < 4; i++) { const x = (r() - 0.5) * w * 0.7; const y = y0 + r() * (y1 - y0) * 0.8; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 0.7, y + 4 + r() * 6); g.stroke(); }
      g.globalAlpha = 0.4; g.fillStyle = pattern(g, 'grime', 0.2, o.seed || 3, 5); g.fillRect(-w, y0, w * 2, y1 - y0); g.globalAlpha = 1;
      if (o.detail) o.detail(g);
    },
  });
}

/** Rust that has taken hold, over whatever is clipped. */
export function rust(c, box, a = 0.8, unit = 0.16, seed = 0) {
  c.globalAlpha = Math.min(1, a);
  c.fillStyle = pattern(c, 'rust', unit, seed * 7.3, seed * 3.1);
  c.fillRect(box[0], box[1], box[2] - box[0], box[3] - box[1]);
  c.globalAlpha = 1;
}
/** Grime, the same way. */
export function grime(c, box, a = 0.5, unit = 0.2, seed = 0) {
  c.globalAlpha = Math.min(1, a);
  c.fillStyle = pattern(c, 'grime', unit, seed * 5.1, seed * 9.7);
  c.fillRect(box[0], box[1], box[2] - box[0], box[3] - box[1]);
  c.globalAlpha = 1;
}

/** A nail or rivet head. */
export function rivet(c, K, x, y, r = 1.3, col = K.pal.iron) {
  paint(c, K, ellipse(x, y, r, r), { col, box: [x - r, y - r, x + r, y + r], kind: 'ball', gloss: 0.8, ao: 0.6, light: 1.4, castK: 0.7 });
}

/** A stretch of iron strap. */
export function strap(c, K, P, box, o = {}) {
  paint(c, K, P, {
    col: o.col || K.pal.ironDark, box, kind: o.kind || 'cyl', axis: o.axis || 'x', face: o.face, tex: MAT.iron, gloss: o.gloss ?? 0.4, ao: 0.4, castK: 0.8, shade: o.shade,
    detail: (g) => { rust(g, box, o.rust ?? 0.75, 0.15, box[0]); if (o.detail) o.detail(g); },
  });
}

/** An arrow along x: its point at x1, its feathers at x0. */
export function arrow(c, K, x0, x1, y = 0, o = {}) {
  const C = K.pal;
  const s = Math.sign(x1 - x0);
  const w = o.w || 2.2;
  c.save();
  c.translate(x0, y);
  c.scale(s, 1);
  const L = Math.abs(x1 - x0);
  const shaft = rrect(1, -w / 2, L - 7, w, 0.6);
  paint(c, K, shaft, { col: o.col || lighten(C.wood, 0.12), box: [1, -w / 2, L - 6, w / 2], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, ao: 0.4 });
  const h = o.head || 3.6;
  const tip = poly([[L, 0], [L - h * 1.4, -h * 0.72], [L - h * 2.5, -h], [L - h * 2, 0], [L - h * 2.5, h], [L - h * 1.4, h * 0.72]]);
  paint(c, K, tip, {
    col: C.iron, box: [L - h * 2.5, -h, L, h], kind: 'cyl', axis: 'x', tex: MAT.iron, gloss: 0.8, ao: 0.4, light: 1.3,
    detail: (g) => rust(g, [L - h * 2.5, -h, L, h], 0.7, 0.14, L),
    over: (g) => { g.strokeStyle = rgba(K.light.shadowCol, 0.6); g.lineWidth = 0.4; g.beginPath(); g.moveTo(L, 0); g.lineTo(L - h * 2, 0); g.stroke(); },
  });
  // three vanes: two seen flat, one edge on, a good deal chewed
  const v = o.vane || 4;
  const vl = o.vaneLen || 10;
  for (const d of [-1, 1]) {
    const V = poly([[1.5, d * 0.5], [-1.4, d * v], [1.2, d * (v - 0.5)], [2.2, d * (v + 0.1)], [vl - 3.5, d * (v - 0.7)], [vl, d * 0.6]]);
    paint(c, K, V, {
      col: o.feather || C.feather, box: [-1.4, Math.min(0, d * v), vl, Math.max(0, d * v)], kind: 'flat', face: [0, d < 0 ? -0.9 : 0.5], tex: MAT.feather, ao: 0.4,
      detail: (g) => { g.strokeStyle = rgba(K.light.shadowCol, 0.35); g.lineWidth = 0.35; for (let x = 0; x < vl; x += 1.4) { g.beginPath(); g.moveTo(x + 1.6, d * 0.4); g.lineTo(x - 0.8, d * v); g.stroke(); } },
    });
  }
  c.restore();
}

/** A leaf from (0, 0) along x, `l` long. */
export function leaf(c, K, x, y, rot, l, col = K.pal.moss) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  const h = l * 0.27;
  const P = new Path2D();
  P.moveTo(0, 0); P.bezierCurveTo(l * 0.25, -h * 1.5, l * 0.7, -h * 1.2, l, 0); P.bezierCurveTo(l * 0.65, h * 1.3, l * 0.25, h * 1.4, 0, 0); P.closePath();
  paint(c, K, P, {
    col, box: [0, -h, l, h], kind: 'soft', shade: 0.7, light: 0.8, ao: 0.4, tex: [['mottle', 0.12, 'overlay', 0.5]],
    detail: (g) => {
      g.strokeStyle = rgba(lighten(col, 0.45), 0.6); g.lineWidth = 0.5; g.beginPath(); g.moveTo(0, 0); g.lineTo(l * 0.95, 0); g.stroke();
      g.lineWidth = 0.3; for (let i = 1; i < 4; i++) { const u = (l * i) / 4.4; g.beginPath(); g.moveTo(u, 0); g.lineTo(u + h * 0.7, -h); g.moveTo(u, 0); g.lineTo(u + h * 0.7, h); g.stroke(); }
    },
  });
  c.restore();
}

/** A paper tag on a string, `w` by `h`, hanging from (0, 0). */
export function paperTag(c, K, x, y, rot, w, h, text, px) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  thread(c, K, [[0, 0], [0, 3]], K.pal.linen, 0.8);
  const t = 2.6;
  const P = poly([[-1.8, t], [1.8, t], [w / 2, t + 2.2], [w / 2, t + h], [-w / 2, t + h], [-w / 2, t + 2.2]]);
  paint(c, K, P, {
    col: K.pal.paper, box: [-w / 2, t, w / 2, t + h], kind: 'flat', face: [-0.3, -0.7], tex: [['mottle', 0.2, 'overlay', 0.35]], ao: 0.25, shade: 0.8,
    detail: (g) => {
      grime(g, [-w / 2, t, w / 2, t + h], 0.35, 0.16, x);
      g.fillStyle = rgba(K.pal.ink, 0.85);
      g.font = `900 ${px}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(text, 0, t + 1 + h / 2 + 0.3);
      g.beginPath(); g.arc(0, t + 1.5, 0.75, 0, TAU); g.fill();
    },
  });
  c.restore();
}

/** A flame standing on (0, 0), `h` high: three tongues, each hotter than the one round it. */
export function flame(c, x, y, h, lean = 0) {
  c.save();
  c.translate(x, y);
  const halo = c.createRadialGradient(0, -h * 0.4, 0, 0, -h * 0.4, h * 0.85);
  halo.addColorStop(0, 'rgba(255,170,70,0.5)'); halo.addColorStop(1, 'rgba(255,120,30,0)');
  c.fillStyle = halo; c.fillRect(-h * 1.2, -h * 1.6, h * 2.4, h * 2.8);
  const tongue = (k, w, stops) => {
    const H = h * k;
    const g = c.createLinearGradient(0, 0, 0, -H);
    for (const [t, col] of stops) g.addColorStop(t, col);
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(0, 0.6);
    c.bezierCurveTo(-w * 1.1, -H * 0.05, -w * 0.9, -H * 0.42, -w * 0.25 + lean * 0.3, -H * 0.6);
    c.quadraticCurveTo(-w * 0.02 + lean * 0.6, -H * 0.78, lean, -H);
    c.quadraticCurveTo(w * 0.35 + lean * 0.7, -H * 0.74, w * 0.4 + lean * 0.3, -H * 0.56);
    c.quadraticCurveTo(w * 0.55, -H * 0.66, w * 0.62 + lean * 0.4, -H * 0.76);
    c.bezierCurveTo(w * 0.95, -H * 0.4, w * 1.05, -H * 0.06, 0, 0.6);
    c.fill();
  };
  tongue(1, h * 0.36, [[0, '#f0671c'], [0.55, '#f08a24'], [1, 'rgba(214,60,20,0.75)']]);
  tongue(0.72, h * 0.25, [[0, '#ff9a2a'], [0.6, '#ffc24a'], [1, 'rgba(255,150,50,0.8)']]);
  tongue(0.44, h * 0.15, [[0, '#ffe08a'], [0.6, '#fff4c8'], [1, 'rgba(255,220,120,0.8)']]);
  c.restore();
}

/** One bee, heading the way it is turned. */
export function bee(c, x, y, rot, s = 1) {
  c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s);
  c.fillStyle = 'rgba(236,244,250,0.8)'; for (const d of [-1, 1]) { c.beginPath(); c.ellipse(-0.4, d * 2.2, 1.3, 2.4, d * 0.5, 0, TAU); c.fill(); }
  c.fillStyle = '#e6ac34'; c.beginPath(); c.ellipse(0, 0, 3, 1.8, 0, 0, TAU); c.fill();
  c.fillStyle = '#2a1c14'; for (const u of [-1.6, 0]) c.fillRect(u - 0.5, -1.7, 1, 3.4);
  c.beginPath(); c.arc(2.8, 0, 1.2, 0, TAU); c.fill();
  c.restore();
}
