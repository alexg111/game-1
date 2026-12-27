// What lies behind a mission of Deepwarren: not a sky but a very large hole, in three layers of rock with air between them. Lit
// windows a long way off, galleries on props, rope bridges, and washing. It does the job backdrop.js does above ground, in the same
// way: baked in tiles, each layer scrolling slower than the world. The colours come from the light's `cave` (art/style.js).

import { VIEW_W } from '../shared/contracts.js';
import { FLOOR, MIST_W, MIST_Y, bakeMist } from './backdrop.js';
import { isTower, ZOOM } from './camera.js';
import { makeCanvas } from './sprites.js';
import { TAU } from './shapes.js';
import { num } from './util.js';
import { darken, mix, rgba } from './art/color.js';
import { glow } from './art/paint.js';
import { fbm, hash, rng } from './art/rand.js';
import { pattern } from './art/tex.js';

const TILE = 640;
const MIST_DRIFT = 5; // px/s
/** From the farthest to the nearest: how fast it goes by, where its floor and its roof are on the screen, and how rough they are. */
const LAYERS = [
  { par: 0.1, floor: 470, roof: 120, rough: 70 },
  { par: 0.24, floor: 520, roof: 74, rough: 62 },
  { par: 0.44, floor: 566, roof: 30, rough: 44 },
];

const edge = (li, seed, x, salt) => (fbm(x / 210, 0.5, seed * 7 + li * 31 + salt, 4) - 0.5) * 2 * LAYERS[li].rough;
const floorAt = (li, seed, x) => LAYERS[li].floor + edge(li, seed, x, 1);
const roofAt = (li, seed, x) => LAYERS[li].roof + edge(li, seed, x, 2) + 26 * Math.max(0, Math.sin(x / 37 + li)) ** 6;

/** Tile `i` of layer `li`, in view pixels. (0, 0) is the layer's origin. */
export function paintRock(c, kit, li, seed, i) {
  const { K } = kit;
  const { cave, air } = K.level;
  const x0 = i * TILE;
  const x1 = x0 + TILE;
  const col = mix(cave.rock[li], air.far, 0.36 - li * 0.14);
  const lit = mix(col, K.light.keyCol, 0.16 + li * 0.03);
  const dark = mix(col, cave.back, 0.55);
  const cells = (size, salt, fn) => { for (let k = Math.floor((x0 - 260) / size); k * size < x1 + 60; k++) { const r = rng(Math.floor(hash(k, li * 31 + salt, seed) * 4294967296)); fn(k * size + r() * size * 0.6, r); } };
  const body = (at, to) => { const P = new Path2D(); P.moveTo(x0 - 8, to); for (let x = x0 - 8; x <= x1 + 8; x += 6) P.lineTo(x, at(x)); P.lineTo(x1 + 8, to); P.closePath(); return P; };
  const fl = (x) => floorAt(li, seed, x);
  const rf = (x) => roofAt(li, seed, x);
  // pillars that were left standing, because of what was on top of them
  const mass = new Path2D();
  mass.addPath(body(fl, FLOOR));
  mass.addPath(body(rf, -80));
  const pillars = [];
  cells(li === 0 ? 420 : 560, 3, (x, r) => { if (r() < 0.72) pillars.push([x, 26 + r() * 40 + li * 8, r() * 9]); });
  for (const [x, w, s] of pillars) {
    const P = new Path2D(); const top = rf(x) - 40; const low = fl(x) + 40; const n = 12;
    const side = (k, d) => { const t = k / n; const y = top + (low - top) * t; return [x + d * w * (0.62 + 0.75 * (2 * t - 1) ** 2) + 9 * Math.sin(t * 9 + s) + 5 * Math.sin(t * 23 + s), y]; };
    for (let k = 0; k <= n; k++) { const [px, py] = side(k, -1); if (k) P.lineTo(px, py); else P.moveTo(px, py); }
    for (let k = n; k >= 0; k--) P.lineTo(...side(k, 1));
    P.closePath(); mass.addPath(P);
  }
  c.save();
  c.fillStyle = col; c.fill(mass, 'nonzero'); c.clip(mass, 'nonzero');
  c.globalCompositeOperation = 'overlay'; c.globalAlpha = 0.3 + li * 0.08; c.fillStyle = pattern(c, 'stone', 2.2 - li * 0.3, li * 37, li * 91); c.fillRect(x0 - 8, -80, TILE + 16, FLOOR + 90); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  cells(26, 4, (x, r) => { // slabs that catch the light, and slabs that do not
    const y = r() * FLOOR; const s = 8 + r() * 22;
    c.fillStyle = rgba(r() < 0.4 ? lit : dark, 0.2 + r() * 0.2); c.beginPath(); c.moveTo(x - s, y); c.lineTo(x - s * 0.2, y - s * 0.7); c.lineTo(x + s, y - s * 0.3); c.lineTo(x + s * 0.6, y + s * 0.4); c.closePath(); c.fill();
  });
  for (const [x, w] of pillars) { const g = c.createLinearGradient(x - w * 1.5, 0, x + w * 1.5, 0); g.addColorStop(0, rgba(lit, 0.5)); g.addColorStop(0.45, rgba(lit, 0)); g.addColorStop(1, rgba(dark, 0.7)); c.fillStyle = g; c.fillRect(x - w * 1.5, 60, w * 3, FLOOR - 90); }
  const top = c.createLinearGradient(0, -20, 0, 260); top.addColorStop(0, rgba(cave.back, 0.95)); top.addColorStop(1, rgba(cave.back, 0)); c.fillStyle = top; c.fillRect(x0 - 8, -80, TILE + 16, 340);
  c.restore();
  // the lit edge of a floor
  c.save(); c.strokeStyle = rgba(lit, 0.55); c.lineWidth = 1.6; c.beginPath(); for (let x = x0 - 8; x <= x1 + 8; x += 6) c.lineTo(x, fl(x) + 1); c.stroke(); c.restore();

  // homes: rows of round windows, with somebody in about half of them
  const s = 0.55 + li * 0.34;
  for (const [x, w] of pillars) { const r = rng(Math.floor(hash(Math.round(x), li, seed) * 4294967296)); for (let y = rf(x) + 84; y < fl(x) - 34; y += 44 * s + r() * 24) { if (r() < 0.3) continue; home(c, K, x + (r() - 0.5) * w * 0.8, y, 6.4 * s + r() * 2, r() < 0.62, col); } }
  if (li > 0) cells(430, 5, (x, r) => { if (r() < 0.75) works(c, K, x, fl(x), s, r, col, dark); });
  if (li < 2) cells(520, 6, (x, r) => { if (r() < 0.8) bridge(c, x, x + 200 + r() * 120, 210 + r() * 120 + li * 40, dark, lit, r, s, K); });
  // what grows, where nobody sweeps
  cells(150, 7, (x, r) => { if (r() < 0.6) { const y = fl(x) - 1; for (let k = 0; k < 4; k++) { const px = x + k * 6 * s; const h = (4 + r() * 9) * s; c.strokeStyle = rgba(cave.glow, 0.5); c.lineWidth = 1.2 * s; c.beginPath(); c.moveTo(px, y + 2); c.lineTo(px, y - h); c.stroke(); c.fillStyle = mix(cave.glow, '#ffffff', 0.25); c.beginPath(); c.ellipse(px, y - h, 3 * s, 1.9 * s, 0, 0, TAU); c.fill(); } glow(c, x + 9 * s, y - 5 * s, 34 * s, cave.glow, 0.3); } });
  // the air at the foot of the layer, over it and everything behind it
  const hz = c.createLinearGradient(0, LAYERS[li].floor - 190, 0, FLOOR);
  hz.addColorStop(0, rgba(air.haze, 0)); hz.addColorStop(1, rgba(air.haze, 0.3 - li * 0.07));
  c.fillStyle = hz; c.fillRect(x0 - 8, LAYERS[li].floor - 190, TILE + 16, FLOOR);
}

/** A round window in the rock. */
function home(c, K, x, y, R, lamp, col) {
  const { cave } = K.level;
  c.fillStyle = mix(col, cave.back, 0.6); c.beginPath(); c.arc(x, y, R + 1.8, 0, TAU); c.fill();
  c.fillStyle = lamp ? cave.lamp : mix(cave.back, col, 0.2); c.beginPath(); c.arc(x, y, R, 0, TAU); c.fill();
  if (lamp) { c.fillStyle = '#fff0c4'; c.beginPath(); c.arc(x - R * 0.2, y + R * 0.2, R * 0.5, 0, TAU); c.fill(); }
  c.strokeStyle = mix(col, cave.back, 0.7); c.lineWidth = Math.max(0.8, R * 0.18); c.beginPath(); c.moveTo(x, y - R); c.lineTo(x, y + R); c.moveTo(x - R, y); c.lineTo(x + R, y); c.stroke();
  if (lamp) glow(c, x, y, R * 5, cave.lamp, 0.42);
}

/** A gallery on props with a lamp under it, and something being kept there. */
function works(c, K, x, y, s, r, col, dark) {
  const { cave } = K.level;
  const wood = mix('#6b513c', col, 0.45);
  const w = (110 + r() * 80) * s; const h = (62 + r() * 30) * s;
  c.fillStyle = wood; c.fillRect(x - 6 * s, y - h, w + 12 * s, 6 * s);
  for (let px = x; px <= x + w + 1; px += w / 2) c.fillRect(px - 3 * s, y - h, 6 * s, h + 10);
  c.fillStyle = mix(wood, K.light.keyCol, 0.25); c.fillRect(x - 6 * s, y - h, w + 12 * s, 1.6 * s);
  let bx = x + 6 * s; // boxes; chairs; a clock
  while (bx < x + w - 14 * s) { const bw = (12 + r() * 20) * s; const bh = (9 + r() * 22) * s; c.fillStyle = mix(['#7a4f34', '#5c4330', '#6b4a52', '#7d6a3e'][Math.floor(r() * 4)], col, 0.5); c.fillRect(bx, y - h - bh, bw, bh); c.fillStyle = rgba(dark, 0.6); c.fillRect(bx, y - h - bh * 0.62, bw, 1.4 * s); bx += bw + r() * 7 * s; }
  const lx = x + w * 0.5; const ly = y - h + 17 * s;
  c.strokeStyle = dark; c.lineWidth = 1.2 * s; c.beginPath(); c.moveTo(lx, y - h); c.lineTo(lx, ly); c.stroke();
  c.fillStyle = '#ffe9b8'; c.fillRect(lx - 3 * s, ly, 6 * s, 8 * s); glow(c, lx, ly + 4 * s, 58 * s, cave.lamp, 0.55);
}

/** A rope bridge from x0 to x1, with the washing on it. */
function bridge(c, x0, x1, y, dark, lit, r, s, K) {
  const sag = 26 + r() * 20;
  const at = (x) => { const t = (x - x0) / (x1 - x0); return y + 4 * sag * t * (1 - t); };
  c.strokeStyle = dark; c.lineWidth = 2.2 * s;
  for (const d of [0, -15 * s]) { c.beginPath(); for (let x = x0; x <= x1; x += 10) c.lineTo(x, at(x) + d); c.stroke(); }
  c.lineWidth = 1 * s; for (let x = x0 + 12; x < x1; x += 15) { c.beginPath(); c.moveTo(x, at(x) + 1); c.lineTo(x, at(x) - 15 * s); c.stroke(); c.fillStyle = mix(dark, lit, 0.4); c.fillRect(x - 5 * s, at(x) - 1, 10 * s, 2.4 * s); }
  for (let x = x0 + 40; x < x1 - 30; x += 26 * s + r() * 16) { if (r() < 0.45) continue; const col = mix(['#a8493a', '#7d8fae', '#5f7a5c', '#c2a05c', '#cfc6b2'][Math.floor(r() * 5)], K.level.cave.rock[0], 0.45); c.save(); c.translate(x, at(x) + 1); c.fillStyle = col; c.beginPath(); c.moveTo(-3 * s, 0); c.lineTo(3 * s, 0); c.lineTo(2.6 * s, 11 * s); c.lineTo(-7 * s, 16 * s); c.lineTo(-7.4 * s, 12 * s); c.lineTo(-3 * s, 10 * s); c.closePath(); c.fill(); c.restore(); }
}

export function createCavern() {
  const seedOf = (mission) => num(mission && mission.decor && mission.decor.seed, 1) | 0;
  const cached = (g, key, make) => { let v = g.cache.get(key); if (!v) { v = make(); g.cache.set(key, v); } return v; };
  const TOP = 80; // how far above the view a tile goes, for when it rises
  const tile = (g, li, seed, i) => cached(g, `cv|${li}|${seed}|${i}`, () => {
    const D = Math.min(g.S, 1.5);
    const w = Math.round(TILE * D);
    const img = makeCanvas(w + 2, (FLOOR + TOP) * D);
    const c = img.getContext('2d');
    c.setTransform(w / TILE, 0, 0, D, 1 - i * w, TOP * D);
    paintRock(c, g.kit, li, seed, i);
    return img;
  });
  const mist = (g) => cached(g, 'bd|mist', () => bakeMist(g.kit));

  return {
    startle() {}, // the moon is not in a position to comment

    warm(g, mission) {
      const jobs = [() => { mist(g); }];
      const seed = seedOf(mission);
      const span = Math.max(0, num(mission && mission.width, VIEW_W) - VIEW_W);
      LAYERS.forEach((L, li) => { for (let i = 0; i * TILE < span * L.par + VIEW_W; i++) jobs.push(() => { tile(g, li, seed, i); }); });
      return jobs;
    },

    /** The same arguments as the backdrop's (backdrop.js). */
    draw(g, camera, mission, dt, lbx, lby, shx, shy) {
      const { ctx, S } = g;
      const { cave } = g.kit.K.level;
      const seed = seedOf(mission);
      const tower = isTower(mission);
      const sink = (li) => camera.rise * ZOOM * (tower ? 0.02 + 0.02 * li : 0.5 + 0.2 * li);
      g.dev();
      ctx.fillStyle = mix(cave.back, cave.rock[0], 0.35);
      ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      LAYERS.forEach((L, li) => {
        const k = 0.15 + li * 0.14;
        g.origin(lbx + shx * k, lby + shy * k + sink(li) * S);
        const off = camera.x * L.par;
        for (let i = Math.floor((off - 20) / TILE); i * TILE < off + VIEW_W + 20; i++) {
          const img = tile(g, li, seed, i);
          const x = Math.round((i * TILE - off) * S);
          const w = Math.round(((i + 1) * TILE - off) * S) - x;
          ctx.drawImage(img, 1, 0, img.width - 2, img.height, g.ox + x, g.oy - Math.round(TOP * S), w, (FLOOR + TOP) * S);
        }
      });
      if (sink(2) > 0) { ctx.fillStyle = darken(cave.back, 0.2); ctx.fillRect(0, 0, ctx.canvas.width, Math.max(0, lby + (sink(2) - TOP) * S)); }
      const off = camera.x * 0.6 + g.t * MIST_DRIFT;
      const img = mist(g);
      for (let x = -(((off % MIST_W) + MIST_W) % MIST_W); x < VIEW_W; x += MIST_W) ctx.drawImage(img, lbx + Math.round(x * S), lby + Math.round(MIST_Y * S), Math.round(MIST_W * S), Math.round((FLOOR - MIST_Y) * S));
    },
  };
}
