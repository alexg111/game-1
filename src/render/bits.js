// Small shared sprites: flames, lightning, bubbles, snow, ice, glints, the red "!" and friends. Enemies wear them as
// status effects, areas are built from them, and the effects layer throws them about as particles.
//
// Soft things (fire, light, smoke) are built up from blurred, translucent layers; solid ones are painted like
// everything else in the world. Nothing here has an outline.

import { darken, lighten, mix, rgb, rgba } from './art/color.js';
import { ellipse, paint, poly, spline, unitScale } from './art/paint.js';
import { hour } from './art/props.js';
import { clamp, fbm, rng, smooth, vnoise } from './art/rand.js';
import { MAT } from './art/tex.js';
import { ELEMENT_COLOR } from './palette.js';
import { TAU } from './shapes.js';
import { bake, makeCanvas } from './sprites.js';

const OFF = 30000;

/** A shape with no edge: only its blurred shadow is drawn. `stroke`: a line width, to blur a line instead. */
export function soft(c, path, col, alpha, blur, stroke = 0) {
  const f = unitScale(c);
  const m = c.getTransform();
  c.save();
  c.shadowColor = rgba(col, alpha);
  c.shadowBlur = blur * 2 * f;
  c.shadowOffsetX = OFF;
  c.setTransform(m.a, m.b, m.c, m.d, m.e - OFF, m.f);
  c.lineCap = 'round'; c.lineJoin = 'round';
  if (stroke) { c.lineWidth = stroke; c.stroke(path); } else c.fill(path);
  c.restore();
}

/** A soft round light (or dark) that dies away with no visible edge. */
export function haze(c, x, y, r, col, alpha, squash = 1) {
  c.save();
  c.translate(x, y);
  c.scale(1, squash);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
  for (const [t, a] of [[0, 1], [0.2, 0.82], [0.4, 0.48], [0.6, 0.2], [0.8, 0.05], [1, 0]]) g.addColorStop(t, rgba(col, alpha * a));
  c.fillStyle = g;
  c.fillRect(-r, -r, r * 2, r * 2);
  c.restore();
}

/**
 * A sprite with no edges in it (smoke, light, scorched ground): baked at one pixel a unit however dense the screen, and
 * stretched to its size. Draw it scaled by `up` times whatever scale is wanted.
 */
export function softSprite(g, key, x0, y0, x1, y1, draw) {
  let s = g.cache.get(key);
  if (!s) { s = bake(1, x0, y0, x1, y1, draw); s.up = g.S; g.cache.set(key, s); }
  return s;
}

/** Paint a box pixel by pixel, for things made of noise. at(x, y, out) writes [r, g, b, alpha 0..1] for a point in local units. */
export function pixels(c, x0, y0, x1, y1, at) {
  const m = c.getTransform(); // never turned: these are only used in upright sprites
  const px = Math.floor(m.e + x0 * m.a);
  const py = Math.floor(m.f + y0 * m.d);
  const w = Math.ceil((x1 - x0) * m.a);
  const h = Math.ceil((y1 - y0) * m.d);
  const tile = makeCanvas(w, h);
  const t = tile.getContext('2d');
  const img = t.createImageData(w, h);
  const out = [0, 0, 0, 0];
  for (let j = 0, i = 0; j < h; j++) {
    for (let k = 0; k < w; k++, i += 4) {
      out[3] = 0;
      at((px + k + 0.5 - m.e) / m.a, (py + j + 0.5 - m.f) / m.d, out);
      if (out[3] <= 0) continue;
      img.data[i] = out[0]; img.data[i + 1] = out[1]; img.data[i + 2] = out[2]; img.data[i + 3] = out[3] * 255;
    }
  }
  t.putImageData(img, 0, 0);
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.drawImage(tile, px, py);
  c.restore();
}

/** Colour along a ramp of evenly spaced hex colours, 0..1, into `out`. */
export function ramp(cols, t, out) {
  const u = clamp(t) * (cols.length - 1);
  const i = Math.min(cols.length - 2, Math.floor(u));
  const p = cols[i];
  const q = cols[i + 1];
  for (let k = 0; k < 3; k++) out[k] = p[k] + (q[k] - p[k]) * (u - i);
}

// ---- fire ------------------------------------------------------------------------------------------------------

/**
 * Fire standing on (0, 0), about `h` tall: tongues of it torn by noise, translucent at the edges, brighter toward the
 * heart of it low down. `cols`: from the coolest to the hottest.
 */
function fire(c, seed, cols, h, light) {
  const heat = cols.map(rgb);
  haze(c, 0, -h * 0.34, 20, cols[2], light);
  pixels(c, -13, -h * 1.45, 13, 3, (x, y, out) => {
    const up = Math.max(0, -y / h);
    const wx = x + (fbm(x * 0.14 + seed * 5.3, y * 0.1 + seed * 9.1, 5, 2) - 0.5) * 15 * up; // the air pulls it about, more the higher it is
    const bell = Math.max(0, 1 - (wx / 9.5) * (wx / 9.5));
    const tall = bell * (0.5 + 1.15 * vnoise(wx * 0.3 + seed * 3.7, seed * 1.9, 8)); // how high it reaches here
    if (tall <= 0.02) return;
    const t = 1 - up / tall + (fbm(x * 0.3 + seed, y * 0.17 - seed * 2, 9, 2) - 0.5) * 0.7 * up;
    if (t <= 0) return;
    const hot = t * (0.45 + 0.55 * bell);
    ramp(heat, hot * 1.15 - 0.08, out);
    out[3] = smooth(0, 0.3, t) * smooth(0, 0.25, bell) * smooth(3.4 - 7 * (1 - bell), -2.5 - 5 * (1 - bell), y) * (0.8 + 0.2 * hot); // rounded underneath
  });
}

const FRIENDLY = ['#a8300f', '#e8641a', '#ff9a2e', '#ffd267', '#fff7d6'];
const HOSTILE = ['#23060e', '#7d0d16', '#cf1f1c', '#ff4c2a', '#ffb98a'];

/** A flame about 25 px tall, standing on its anchor; v picks one of six flicker frames (enemies wear the first three). */
export const flame = (g, v) => g.sprite(`bit|flame${v}`, -20, -36, 20, 12, (c) => fire(c, v + 1, FRIENDLY, 24, 0.3));

/** A hostile flame: crimson, with smoke coming off it, taller. Friendly fire is golden. */
export const badFlame = (g, v) => g.sprite(`bit|badflame${v}`, -20, -44, 20, 12, (c) => {
  haze(c, v % 2 ? 2 : -1, -27, 13, '#120810', 0.34, 1.7);
  fire(c, v + 11, HOSTILE, 29, 0.36);
});

/** A ball of fire about 27 in radius, torn at the edges. cols as for fire(); `cool` 0..1 how far it has burnt out. */
export function fireball(c, seed, cols, cool) {
  const heat = cols.map(rgb);
  pixels(c, -32, -32, 32, 32, (x, y, out) => {
    const n = fbm(x * 0.07 + seed * 7, y * 0.07 + seed * 3, 21, 5);
    const d = 1.12 - Math.hypot(x, y) / 27 - (n - 0.4) * 1.5;
    if (d <= 0) return;
    ramp(heat, clamp(0.12 + d * 0.72 + (0.56 - n) * 1.9) - cool, out);
    out[3] = smooth(0, 0.5, d) * (1 - cool * 0.25);
  });
}

// ---- the other elements ----------------------------------------------------------------------------------------

const ZAPS = [[-7, -9, -1, -4, -4, 1, 4, 3, 2, 9], [7, -9, 1, -5, 4, -1, -3, 2, -6, 9], [-9, -1, -4, -5, 0, 2, 4, -3, 9, 1]];
/** A short fork of lightning; v picks one of three shapes. */
export function zap(g, v) {
  return g.sprite(`bit|zap${v}`, -16, -16, 16, 16, (c) => {
    const z = ZAPS[v];
    const P = new Path2D();
    P.moveTo(z[0], z[1]);
    for (let i = 2; i < z.length; i += 2) P.lineTo(z[i], z[i + 1]);
    const fork = new Path2D();
    fork.moveTo(z[4], z[5]); fork.lineTo(z[4] + (z[4] - z[2]) * 1.1, z[5] + 5);
    soft(c, P, '#ffc62e', 0.75, 3, 3.4);
    soft(c, P, '#ffe98a', 1, 0.8, 2.6);
    soft(c, fork, '#ffe98a', 0.9, 0.7, 1.3);
    c.strokeStyle = '#fffef2'; c.lineWidth = 1.1; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(P);
  });
}

/** A bubble of something unhealthy. */
export const bubble = (g) => g.sprite('bit|bubble', -8, -8, 8, 8, (c) => {
  const [col, pale] = ELEMENT_COLOR.blight;
  haze(c, 0, 0, 8, col, 0.45);
  const b = c.createRadialGradient(-1, -1.2, 0.5, 0, 0, 4.8);
  b.addColorStop(0, rgba(pale, 0.35)); b.addColorStop(0.65, rgba(col, 0.55)); b.addColorStop(0.92, rgba(darken(col, 0.3), 0.9)); b.addColorStop(1, rgba(darken(col, 0.3), 0));
  c.fillStyle = b; c.beginPath(); c.arc(0, 0, 4.8, 0, TAU); c.fill();
  c.fillStyle = 'rgba(255,255,240,0.95)'; c.beginPath(); c.ellipse(-1.7, -1.9, 1.3, 0.8, -0.7, 0, TAU); c.fill();
  c.strokeStyle = rgba(pale, 0.8); c.lineWidth = 0.7; c.beginPath(); c.arc(0, 0, 3.5, 0.3, 1.5); c.stroke();
});

export const snow = (g) => g.sprite('bit|snow', -8, -8, 8, 8, (c) => {
  haze(c, 0, 0, 8, '#cdeaff', 0.8);
  const P = new Path2D();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const [x, y] = [Math.cos(a), Math.sin(a)];
    P.moveTo(0, 0); P.lineTo(x * 5, y * 5);
    P.moveTo(x * 3 - y * 1.3, y * 3 + x * 1.3); P.lineTo(x * 2.2, y * 2.2); P.lineTo(x * 3 + y * 1.3, y * 3 - x * 1.3);
  }
  c.strokeStyle = '#f6fcff'; c.lineWidth = 0.9; c.lineCap = 'round'; c.stroke(P);
});

/** One crystal of ice from its base (x, 0) to its tip, lit down one side. */
function crystal(c, K, x, w, h, lean) {
  const col = '#a5d6ef';
  const tip = [x + lean, -h];
  const P = poly([[x - w, 1.5], [x - w * 0.8, -h * 0.55], tip, [x + w * 0.75, -h * 0.5], [x + w, 1.5]]);
  c.save();
  c.globalAlpha = 0.9;
  paint(c, { ...K, wear: 0 }, P, {
    col, box: [x - w, -h, x + w, 2], kind: 'cyl', axis: 'y', ao: 0, gloss: 0.8, cast: false, tex: [['mottle', 0.16, 'overlay', 0.35]],
    detail: (d) => {
      d.fillStyle = 'rgba(255,255,255,0.55)'; d.fill(poly([[x - w, 2], [x - w * 0.8, -h * 0.55], tip, [x - w * 0.1, 2]]));
      d.fillStyle = 'rgba(38,92,140,0.45)'; d.fill(poly([[x + w * 0.3, 2], tip, [x + w * 0.75, -h * 0.5], [x + w, 2]]));
    },
  });
  c.strokeStyle = 'rgba(248,254,255,0.85)'; c.lineWidth = 0.6;
  c.beginPath(); c.moveTo(x - w * 0.1, 0); c.lineTo(tip[0], tip[1]); c.stroke();
  c.restore();
}
/** Ice grown up out of the ground, standing on its anchor. */
export const shard = (g) => g.sprite('bit|shard', -14, -26, 14, 5, (c) => {
  const { K } = g.kit;
  haze(c, 0, -7, 14, '#cfeeff', 0.5);
  crystal(c, K, 4, 2.6, 11, 3.5);
  crystal(c, K, -4.4, 2.3, 9, -3);
  crystal(c, K, 0, 3.4, 20, 0.8);
});

// ---- light and warnings ----------------------------------------------------------------------------------------

/** A glint: a soft point of light with four thin rays. */
export const twinkle = (g) => g.sprite('bit|twinkle', -13, -13, 13, 13, (c) => {
  haze(c, 0, 0, 11, '#fff3cf', 0.9);
  c.fillStyle = '#fffdf4';
  c.beginPath();
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    const [x, y] = [Math.cos(a), Math.sin(a)];
    c.moveTo(x * 11, y * 11); c.lineTo(-y * 1.1, x * 1.1); c.lineTo(y * 1.1, -x * 1.1); c.closePath();
  }
  c.fill();
  c.beginPath(); c.arc(0, 0, 1.7, 0, TAU); c.fill();
});

/** A red "!": something is about to hurt. Lettering, like the numbers, but drawn as a shape so no font has to load. */
export const bang = (g) => g.sprite('bit|bang', -20, -20, 20, 20, (c) => {
  haze(c, 0, -1, 20, '#ff3a1c', 0.95);
  c.rotate(0.12);
  const P = new Path2D();
  P.moveTo(-3.8, -13); P.quadraticCurveTo(0.2, -14.2, 4.2, -13.2); P.lineTo(2.1, 2.6); P.quadraticCurveTo(0, 3.6, -1.9, 2.8); P.closePath();
  P.moveTo(3, 8.6); P.arc(0, 8.6, 3, 0, TAU);
  c.lineJoin = 'round'; c.strokeStyle = '#231a22'; c.lineWidth = 4; c.stroke(P);
  const f = c.createLinearGradient(0, -14, 0, 12);
  f.addColorStop(0, '#ffe3ad'); f.addColorStop(0.4, '#ff8a4e'); f.addColorStop(1, '#e8331f');
  c.fillStyle = f; c.fill(P);
});

/** A small brass star, for stunned heads. */
export const smallStar = (g) => g.sprite('bit|sstar', -11, -11, 11, 11, (c) => {
  haze(c, 0, 0, 11, '#ffe08a', 0.5);
  const pts = [];
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i / 10) * TAU; const r = i % 2 ? 3 : 6.6; pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
  paint(c, { ...g.kit.K, light: { ...g.kit.K.light, amb: null } }, poly(pts), { col: '#f2bd3d', box: [-6.6, -6.6, 6.6, 6.6], kind: 'ball', ao: 0.4, light: 1.5, gloss: 0.9, tex: MAT.tin });
});

// ---- earth and air ---------------------------------------------------------------------------------------------

/** A low heap of fresh earth. */
export const dirt = (g) => g.sprite('bit|dirt', -23, -11, 23, 8, (c) => {
  const { K } = g.kit;
  const r = rng(71);
  soft(c, ellipse(0, 2.5, 19, 3), K.light.shadowCol, 0.5, 1.6);
  const P = spline([[-18, 3], [-15, 0.6], [-11, -0.4], [-9, -3.2], [-5, -3.4], [-2, -6.4], [2, -5.2], [5, -5.6], [8, -2.4], [12, -1.6], [14, 1], [18, 3], [8, 4.6], [-8, 4.8]], true, 0.6);
  paint(c, K, P, { col: K.pal.soil, box: [-18, -7, 18, 5], kind: 'soft', tex: MAT.earth, texUnit: 0.7, ao: 0.4, rimK: 0.4 });
  for (let i = 0; i < 16; i++) { const x = -18 + r() * 36; clod(c, K, x, 3.6 - r() * (8 - Math.abs(x) * 0.36), 0.9 + r() * 1.7, r); }
});

/** A lump of earth. */
export function clod(c, K, x, y, s, r) {
  const pts = [];
  for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; const d = s * (0.75 + r() * 0.5); pts.push([x + Math.cos(a) * d, y + Math.sin(a) * d * 0.85]); }
  paint(c, K, spline(pts, true, 0.6), { col: mix(K.pal.soil, K.pal.soilDark, r() * 0.7), box: [x - s * 1.2, y - s * 1.1, x + s * 1.2, y + s * 1.1], kind: 'ball', tex: MAT.earth, texUnit: 0.4, ao: 0.4, rimK: 0.4 });
}

/**
 * A billow of smoke, dust or gas about 13 in radius: thick in the middle, torn at the edges, lit from the side the light
 * is on. `raw`: it gives off light of its own, so the hour does not change it.
 */
export function billow(c, K, col, seed, alpha = 0.6, raw = false) {
  const base = raw ? col : hour(K, col);
  const cols = [mix(base, raw ? darken(col, 0.3) : K.light.shadowCol, 0.6), base, mix(base, raw ? lighten(col, 0.6) : K.light.keyCol, 0.5)].map(rgb);
  const [lx, ly] = K.light.dir;
  const thick = (x, y) => 1.2 - Math.hypot(x, y) / 13 - (fbm(x * 0.15 + seed * 7.7, y * 0.15 + seed * 3.1, 31, 4) - 0.4) * 1.3;
  pixels(c, -16, -16, 16, 16, (x, y, out) => {
    const d = thick(x, y);
    if (d <= 0) return;
    ramp(cols, 0.42 + (d - thick(x + lx * 2.2, y + ly * 2.2)) * 1.5, out); // thins toward the light: that side is lit
    out[3] = smooth(0, 0.5, d) * alpha;
  });
}
