// The far background: a sky with weather in it, a moon, and four layers of hills with air between them. The hour comes
// from the kit (art/style.js): a low afternoon sun, or dusk with stars and mist. Everything here is hazed and has no
// hard edge, which is what separates backdrop from gameplay at a glance. Each layer scrolls slower than the world
// (parallax); the lie of the land and what stands on it follow the mission's seed.
//
// Nothing is painted while the game runs. The sky and its clouds are worked out small, because they are soft, and
// enlarged once; the hills are baked in tiles. On a screen of up to one device pixel per view pixel every layer is
// then a plain copy; on a denser one they are stretched a little, which suits what is far away.

import { VIEW_W } from '../shared/contracts.js';
import { GROUND_SCREEN_Y, isTower, ZOOM } from './camera.js';
import { enlarge, finish, makeCanvas } from './sprites.js';
import { TAU } from './shapes.js';
import { num } from './util.js';
import { clamp, fbm, hash, rng, smooth } from './art/rand.js';
import { mix, rgb, rgba } from './art/color.js';
import { glow } from './art/paint.js';
import { pattern } from './art/tex.js';

const DENSE = 1; // most device pixels baked per view pixel
const HORIZON = GROUND_SCREEN_Y + 4;
export const FLOOR = GROUND_SCREEN_Y + 20; // hills run on behind the ground, so a shake never shows a gap

// ---- the sky ------------------------------------------------------------------------------------------------------

const SKY_Q = 0.5; // size the clear sky is baked at
const MOON_X = 1150;
const MOON_Y = 152;
const MOON_R = 46;
const MOON_PARALLAX = 0.02;
const SUN_X = 190;
const SUN_Y = 392; // where it has got to when the night is over: just clear of the farthest hills
const SUN_RISE = 210; // how far below that it was at the start

/**
 * The clear sky: a gradient, warmer toward the sun, and stars where it is dark enough for them. Worked out pixel by
 * pixel, because the browser's own gradients are dithered in a pattern that shows once they are stretched.
 */
function bakeSky(sky) {
  const w = VIEW_W * SKY_Q;
  const h = Math.round(HORIZON * SKY_Q);
  const img = makeCanvas(w, h);
  const c = img.getContext('2d');
  const data = c.createImageData(w, h);
  const d = data.data;
  const [sx, sy, sunCol, amt] = sky.sun;
  const [top, high, mid, low, sun] = [sky.top, sky.high, sky.mid, sky.low, sunCol].map(rgb);
  for (let j = 0, o = 0; j < h; j++) {
    const v = (j + 0.5) / h;
    const [a, b, t] = v < 0.35 ? [top, high, v / 0.35] : v < 0.72 ? [high, mid, (v - 0.35) / 0.37] : [mid, low, (v - 0.72) / 0.28];
    for (let i = 0; i < w; i++, o += 4) {
      const far = ((i + 0.5) / w - sx) ** 2 + ((v - sy) * 0.62) ** 2;
      const warm = (amt * Math.exp(-far / 0.16)) / 255;
      const grain = hash(i, j, 3) - 0.5;
      for (let k = 0; k < 3; k++) { const x = a[k] + (b[k] - a[k]) * t; d[o + k] = x + (255 - x) * sun[k] * warm + grain; }
      d[o + 3] = 255;
    }
  }
  c.putImageData(data, 0, 0);
  c.setTransform(SKY_Q, 0, 0, SKY_Q, 0, 0);
  c.globalCompositeOperation = 'screen';
  const r = rng(301);
  for (let i = 0; i < sky.stars * 2; i++) {
    const y = r() * r() * HORIZON * 0.7;
    const size = 0.5 + r() * 0.8;
    c.fillStyle = rgba('#ebf0ff', (0.35 + 0.65 * r()) * (1 - y / HORIZON));
    c.beginPath(); c.arc(r() * VIEW_W, y, size, 0, TAU); c.fill();
  }
  return img;
}

/** The moon, a disc with seas on it. `awake`: startled by the bell, the seas pull themselves into a face. Nobody will believe you. */
function drawMoon(c, kit, awake) {
  const { sky } = kit.K.level;
  const { moon } = sky;
  const R = MOON_R;
  if (moon.halo > 0.2) {
    const h = c.createRadialGradient(0, 0, R * 0.8, 0, 0, R * 3.6);
    h.addColorStop(0, rgba(moon.col, moon.halo * 0.9)); h.addColorStop(0.35, rgba(moon.col, moon.halo * 0.3)); h.addColorStop(1, rgba(moon.col, 0));
    c.fillStyle = h; c.fillRect(-R * 3.6, -R * 3.6, R * 7.2, R * 7.2);
  }
  c.beginPath(); c.arc(0, 0, R, 0, TAU); c.clip();
  c.globalAlpha = moon.amt;
  c.fillStyle = moon.col; c.fillRect(-R, -R, R * 2, R * 2);
  c.globalCompositeOperation = 'multiply';
  c.fillStyle = pattern(c, 'blotch', 0.62, 21, 60); // old weather on its face
  c.globalAlpha = moon.amt * 0.5; c.fillRect(-R, -R, R * 2, R * 2);
  const sea = (x, y, rx, ry, a, rot = 0) => {
    const s = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    s.addColorStop(0, rgba('#8f96a8', a)); s.addColorStop(0.7, rgba('#8f96a8', a * 0.7)); s.addColorStop(1, rgba('#8f96a8', 0));
    c.save(); c.translate(x, y); c.rotate(rot); c.scale(rx, ry); c.fillStyle = s; c.fillRect(-1, -1, 2, 2); c.restore();
  };
  c.globalAlpha = 1;
  if (awake) {
    sea(-15, -8, 10, 11, 0.8); sea(14, -9, 10, 11, 0.8); sea(-1, 17, 7, 9, 0.8);
    sea(-15, -8, 4, 4.4, 0.8); sea(14, -9, 4, 4.4, 0.8);
  } else {
    sea(-14, -12, 17, 12, 0.5, 0.4); sea(12, -4, 13, 16, 0.42, -0.3); sea(-6, 18, 16, 9, 0.4, 0.2); sea(22, 20, 8, 7, 0.32);
  }
  // round at the edge, and its far limb thins into the sky
  c.globalCompositeOperation = 'source-atop';
  const t = c.createLinearGradient(-R, 0, R, 0);
  t.addColorStop(0.5, rgba(sky.high, 0)); t.addColorStop(1, rgba(sky.high, 0.42));
  c.fillStyle = t; c.fillRect(-R, -R, R * 2, R * 2);
}

// Clouds are worked out pixel by pixel, at a third of the size (they are soft), on a strip that joins up with itself.
// A bank is a heap of round heads on a flat base: small ones along its top, big ones in its body, each lit as a ball
// and roughened by noise. Long thin bars and wisps of cloud lie behind them.
const CLOUD_Q = 1 / 3;
const CLOUD_W = 2560; // length of the strip, in view pixels; every noise below fits a whole number of cells into it
const CLOUD_PARALLAX = 0.06;
const CLOUD_DRIFT = 3; // px/s
const CLOUD_ROWS = 6; // rows of pixels worked out per job
const BANKS = [ // base line and height as shares of the sky, how many stretches of cloud and gap go round, how much is cloud
  { y0: 0.21, h: 0.13, cells: 7, seed: 5, cov: 0.53 },
  { y0: 0.46, h: 0.2, cells: 6, seed: 23, cov: 0.5 },
  { y0: 0.67, h: 0.1, cells: 9, seed: 41, cov: 0.5 },
];
/** Fractal noise across the strip: `n` cells along its length, `ys` view pixels to a cell down it. */
const wrapped = (x, y, n, ys, seed, oct) => fbm((x / CLOUD_W) * n, y / ys, seed, oct, n, 0);

/** The heads of a bank, sorted into columns of the strip: which to look at for each pixel. */
function heapUp(B, w) {
  const r = rng(B.seed * 1013);
  const cols = Array.from({ length: w }, () => []);
  const base = (x) => B.y0 * HORIZON + 14 * (wrapped(x, 0.5, 8, 1, B.seed + 3, 2) - 0.5);
  for (let x = 0; x < CLOUD_W; x += 3.2) {
    const f = wrapped(x, 1.7, B.cells, 1, B.seed, 3);
    const cover = smooth(B.cov, B.cov + 0.1, f);
    if (cover <= 0.02) continue;
    // a bank stands tallest toward its middle, in towers of different heights
    const top = B.h * HORIZON * cover * (0.35 + 0.65 * smooth(0.36, 0.66, wrapped(x, 9.3, 17, 1, B.seed + 1, 2)));
    const up = r() < 0.4 ? 1 - r() * 0.2 : r(); // more of them along the top, where they show
    const size = (11 + 24 * (1 - up) + 14 * r() * r()) * (0.5 + 0.5 * cover);
    const head = { x: x + (r() - 0.5) * 14, y: base(x) - Math.max(0, top * up - size * 0.4), r: size, z: r() * size * 0.5, base: base(x), top: Math.max(top, 14) };
    for (let i = Math.floor((head.x - size - 8) * CLOUD_Q); i <= (head.x + size + 8) * CLOUD_Q; i++) cols[((i % w) + w) % w].push(head);
  }
  return cols;
}

/** The cloud strip for a kit, with the jobs that fill it in. */
function bakeClouds(kit) {
  const { sky } = kit.K.level;
  const w = Math.round(CLOUD_W * CLOUD_Q);
  const h = Math.round(HORIZON * CLOUD_Q);
  const img = makeCanvas(w, h);
  const c = img.getContext('2d');
  const [lit, mid, dark, low, moonC] = [sky.cloudLit, sky.cloudMid, sky.cloudDark, sky.low, sky.moon.col].map(rgb);
  const night = sky.stars > 0;
  const cool = mid.map((v, i) => v + (moonC[i] - v) * 0.4); // at night a cloud away from the afterglow is lit by the moon
  const [sx, sy, sz] = night ? [0.5, -0.62, 0.6] : [-0.62, -0.6, 0.5]; // toward the light: the low sun, or the moon
  const banks = BANKS.map((B) => heapUp(B, w));
  const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const jobs = [];
  for (let j0 = 0; j0 < h; j0 += CLOUD_ROWS) {
    jobs.push(() => {
      const rows = Math.min(CLOUD_ROWS, h - j0);
      const data = c.createImageData(w, rows);
      const d = data.data;
      for (let j = 0; j < rows; j++) {
        const y = (j0 + j + 0.5) / CLOUD_Q;
        const v = y / HORIZON;
        const haze = smooth(0.35, 0.95, v); // the lower a cloud lies, the farther off it is
        const glow = night ? smooth(0.25, 0.75, v) : 0; // after sunset the undersides of the low clouds are still warm
        for (let i = 0; i < w; i++) {
          const x = (i + 0.5) / CLOUD_Q;
          // behind everything: thin streaks high up, long flat bars toward the horizon
          const wisp = smooth(0.56, 0.82, wrapped(x, y, 6, 46, 9, 3)) * 0.24 * smooth(0.7, 0.15, v);
          const bar = smooth(0.6, 0.78, wrapped(x, y, 5, 40, 17, 3)) * 0.5 * smooth(0.42, 0.7, v) * smooth(1, 0.9, v);
          let a = Math.max(wisp, bar);
          let col = bar > wisp ? lerp3(mid, low, 0.45) : night ? cool : lit;
          // the pixel's place is shaken by noise, so the heads are not circles
          let wx = 0;
          let wy = 0;
          for (const bank of banks) {
            const heads = bank[i];
            if (!heads.length || y > heads[0].base + 16 || y < heads[0].base - heads[0].top - 90) continue;
            if (!wx) { wx = (wrapped(x, y, 107, 24, 31, 3) - 0.5) * 22 + 1e-6; wy = (wrapped(x, y, 107, 24, 37, 3) - 0.5) * 22; }
            const { base, top } = heads[0];
            const u = base - y;
            // the heads run into each other: each counts for more the nearer to us it bulges
            let sum = 0;
            let nx = 0;
            let ny = 0;
            let nz = 0;
            let open = 1; // how much sky still shows between them
            for (const q of heads) {
              let dx = x + wx - q.x;
              if (dx > CLOUD_W / 2) dx -= CLOUD_W; else if (dx < -CLOUD_W / 2) dx += CLOUD_W;
              const dy = y + wy - q.y;
              const dd = dx * dx + dy * dy;
              if (dd >= q.r * q.r) continue;
              const z = Math.sqrt(q.r * q.r - dd);
              const k = Math.exp((z + q.z) / 11);
              sum += k; nx += (dx / q.r) * k; ny += (dy / q.r) * k; nz += (z / q.r) * k;
              open *= 1 - smooth(0, 11, q.r - Math.sqrt(dd));
            }
            if (!sum) continue;
            const alpha = (1 - open) * smooth(-7, 6, u) * 0.96; // cut level at the base
            if (alpha < 0.01) continue;
            const up = clamp(u / top);
            const face = (nx * sx + ny * sy + nz * sz) / sum; // -1..1: how squarely it faces the light
            const light = clamp(0.2 + 0.5 * face + 0.36 * up + (wrapped(x, y, 43, 40, 8, 3) - 0.5) * 0.45);
            let cc = lerp3(dark, mid, smooth(0.05, 0.45, light));
            cc = lerp3(cc, night ? cool : lit, smooth(0.45, 0.9, light));
            if (glow) cc = lerp3(cc, lit, glow * smooth(0.55, 0, up) * 0.6);
            cc = lerp3(cc, low, haze * 0.42);
            const both = a + (1 - a) * alpha;
            col = lerp3(col, cc, alpha / both);
            a = both;
          }
          if (a < 0.004) continue;
          const o = (j * w + i) * 4;
          d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = a * 255;
        }
      }
      c.putImageData(data, 0, j0);
    });
  }
  return { img, jobs };
}

// ---- the hills ----------------------------------------------------------------------------------------------------

const TILE = 512; // view pixels to a tile
const LAYERS = [ // farthest first
  { par: 0.08, base: 492, amp: 96, scale: 420, top: 0.28 },
  { par: 0.18, base: 520, amp: 78, scale: 300, top: 0.2 },
  { par: 0.28, base: 552, amp: 54, scale: 230, top: 0.14 },
  { par: 0.38, base: 585, amp: 46, scale: 260, top: 0.1 },
];
const topOf = (L, camp) => L.base - L.amp - (camp && L === LAYERS[0] ? 176 : 46); // the top of a tile: room for the tallest tree, or for the castle

/** The skyline of layer `li` at x, along the layer. */
const ridge = (li, seed, x) => LAYERS[li].base - LAYERS[li].amp * fbm(x / LAYERS[li].scale + (seed % 97) * 3.7, li * 3.7, 11 + li, 4);

/** A clump of trees at (x, y): dark masses of leaf, the lit side picked out in dabs. */
function trees(c, K, x, y, size, r, [tone, lit]) {
  const blobs = [];
  for (let i = 0; i < 9; i++) {
    const a = r() * TAU;
    const d = Math.sqrt(r());
    blobs.push([x + Math.cos(a) * d * size * 0.78, y - size * 0.62 + Math.sin(a) * d * size * 0.34, size * (0.2 + r() * 0.2)]);
  }
  c.fillStyle = tone;
  c.beginPath();
  for (const [bx, by, br] of blobs) { c.moveTo(bx + br, by); c.arc(bx, by, br, 0, TAU); }
  c.rect(x - size * 0.05, y - size * 0.5, size * 0.1, size * 0.56);
  c.fill();
  c.fillStyle = lit;
  c.beginPath();
  for (const [bx, by, br] of blobs) {
    for (let k = 0; k < 3; k++) {
      const lx = bx + K.light.dir[0] * br * 0.5 + (r() - 0.5) * br * 0.9;
      const ly = by + K.light.dir[1] * br * 0.55 + (r() - 0.5) * br * 0.5;
      const rr = br * (0.16 + r() * 0.16);
      c.moveTo(lx + rr, ly); c.ellipse(lx, ly, rr * 1.3, rr * 0.8, 0, 0, TAU);
    }
  }
  c.fill();
}
/** A tall thin tree, the kind planted round graveyards. */
function spire(c, x, y, h, tone) {
  c.fillStyle = tone;
  c.beginPath();
  c.moveTo(x, y - h); c.bezierCurveTo(x + h * 0.16, y - h * 0.6, x + h * 0.14, y - h * 0.15, x + h * 0.03, y);
  c.lineTo(x - h * 0.03, y); c.bezierCurveTo(x - h * 0.14, y - h * 0.15, x - h * 0.16, y - h * 0.6, x, y - h);
  c.fill();
}
/** A far headstone or cross. */
function marker(c, x, y, s, r, tone) {
  c.save(); c.translate(x, y); c.rotate((r() - 0.5) * 0.34);
  c.fillStyle = tone;
  c.beginPath();
  if (r() < 0.45) { c.rect(-s * 0.13, -s, s * 0.26, s); c.rect(-s * 0.36, -s * 0.74, s * 0.72, s * 0.22); } else c.roundRect(-s * 0.3, -s * 0.8, s * 0.6, s * 0.85, [s * 0.3, s * 0.3, 0, 0]);
  c.fill(); c.restore();
}
/** A hedge wandering over a slope: a broken line of small dark bushes. */
function hedge(c, line, x0, x1, r, [tone, lit], size) {
  for (let x = x0; x <= x1; x += size * (0.9 + r() * 0.5)) {
    if (r() < 0.12) { x += size * 2.5; continue; } // a gap, where a gate was
    const y = line(x) + 7 * Math.sin(x / 70);
    const rr = size * (0.45 + r() * 0.3);
    c.fillStyle = tone; c.beginPath(); c.ellipse(x, y, rr * 1.2, rr, 0, 0, TAU); c.fill();
    c.fillStyle = lit; c.beginPath(); c.ellipse(x - rr * 0.35, y - rr * 0.4, rr * 0.5, rr * 0.3, 0, 0, TAU); c.fill();
  }
}

/** One of theirs, a long way off: a tent with a flag on it. */
function farTent(c, x, y, s, r, [tone, lit], flag) {
  const w = s * (0.75 + r() * 0.3);
  c.fillStyle = tone; c.beginPath(); c.moveTo(x, y - s * 1.3); c.lineTo(x + w, y - s * 0.4); c.lineTo(x + w * 0.9, y); c.lineTo(x - w * 0.9, y); c.lineTo(x - w, y - s * 0.4); c.closePath(); c.fill();
  c.fillStyle = lit; c.beginPath(); c.moveTo(x, y - s * 1.3); c.lineTo(x - w * 0.2, y); c.lineTo(x - w * 0.9, y); c.lineTo(x - w, y - s * 0.4); c.closePath(); c.fill();
  c.fillStyle = tone; c.fillRect(x - 0.5, y - s * 1.9, 1, s * 0.7);
  c.fillStyle = flag; c.beginPath(); c.moveTo(x, y - s * 1.9); c.lineTo(x + s * 0.6, y - s * 1.72); c.lineTo(x, y - s * 1.54); c.fill();
}
/** What it is all about, its foot at (x, y), `s` high to the top of the keep. The flag says that they are in. */
export function castle(c, x, y, s, [stone, lit, dark], flag) {
  const block = (x0, w, h, merlons) => {
    c.fillStyle = stone; c.fillRect(x0, y - h, w, h + 6);
    c.fillStyle = lit; c.fillRect(x0, y - h, w * 0.4, h + 6);
    c.fillStyle = stone; const m = w / (merlons * 2 - 1); for (let i = 0; i < merlons; i++) { c.fillStyle = i < merlons * 0.4 ? lit : stone; c.fillRect(x0 + i * 2 * m, y - h - m * 1.1, m, m * 1.2); }
  };
  block(x - s * 0.78, s * 1.56, s * 0.4, 13);
  block(x - s * 0.2, s * 0.4, s, 4);
  for (const [dx, w, h] of [[-0.86, 0.24, 0.62], [0.62, 0.24, 0.58], [-0.42, 0.17, 0.72], [0.28, 0.16, 0.5]]) block(x + dx * s, w * s, h * s, 3);
  c.fillStyle = dark; for (const [dx, dy, w, h] of [[-0.05, 0.78, 0.05, 0.1], [0.06, 0.6, 0.04, 0.09], [-0.1, 0.5, 0.04, 0.08], [-0.76, 0.44, 0.03, 0.08], [0.72, 0.4, 0.03, 0.08]]) c.fillRect(x + dx * s, y - dy * s, w * s, h * s);
  c.beginPath(); c.moveTo(x - s * 0.07, y + 4); c.lineTo(x - s * 0.07, y - s * 0.13); c.quadraticCurveTo(x, y - s * 0.24, x + s * 0.07, y - s * 0.13); c.lineTo(x + s * 0.07, y + 4); c.fill();
  c.fillRect(x - 0.7, y - s * 1.32, 1.4, s * 0.3);
  c.fillStyle = flag; c.beginPath(); c.moveTo(x, y - s * 1.32); c.lineTo(x + s * 0.22, y - s * 1.27); c.lineTo(x + s * 0.17, y - s * 1.21); c.lineTo(x + s * 0.22, y - s * 1.15); c.lineTo(x, y - s * 1.19); c.fill();
}

/** Tile `i` of layer `li`: the hill, what stands on it, and the air that lies at its foot. (0, 0) is the layer's origin. `inside`: we are looking out of the castle. */
function paintHills(c, kit, li, seed, i, inside) {
  const { K } = kit;
  const { level, light } = K;
  const { air, hills } = level;
  const L = LAYERS[li];
  const x0 = i * TILE;
  const x1 = x0 + TILE;
  const at = (x) => ridge(li, seed, x);
  const col = li === 0 ? mix(hills[0], air.far, 0.55) : hills[li - 1];
  const dark = mix(mix(col, light.shadowCol, 0.5 + li * 0.08), air.far, 0.24 - li * 0.07);
  const lit = mix(dark, mix(col, light.keyCol, 0.3), 0.6);
  const leaf = mix(mix(col, level.tree, 0.6 + li * 0.05), air.far, 0.3 - li * 0.09);
  const leaves = [leaf, mix(leaf, mix(col, light.keyCol, 0.4), 0.5)];
  // Things are placed by cells along the layer, each from its own seed, so the two tiles a thing straddles agree on it.
  const cells = (size, salt, fn) => {
    for (let k = Math.floor((x0 - 60) / size); k * size < x1 + 60; k++) { const r = rng(Math.floor(hash(k, li * 31 + salt, seed) * 4294967296)); fn(k * size + r() * size, r); }
  };
  const P = new Path2D();
  P.moveTo(x0 - 8, FLOOR);
  for (let x = x0 - 8; x <= x1 + 8; x += 6) P.lineTo(x, at(x));
  P.lineTo(x1 + 8, FLOOR);
  P.closePath();

  // what stands on the skyline goes in first, so the hill covers its feet
  const { camp } = level;
  const cloth = [mix('#e6dab8', air.far, 0.5 - li * 0.12), mix('#fbf3d8', air.far, 0.3 - li * 0.08)];
  const flag = mix('#b2432f', air.far, 0.3 - li * 0.08);
  if (camp && li === 0 && !inside) { const x = 900 + (seed % 5) * 40; if (x > x0 - 130 && x < x1 + 130) castle(c, x, at(x) + 12, 122, [mix('#8d93a4', air.far, 0.42), mix('#d3cfc2', air.far, 0.3), mix('#3c4468', air.far, 0.35)], mix('#3f6a8a', air.far, 0.15)); } // there is only the one
  if (li === 0) cells(76, 1, (x, r) => { if (r() < 0.8) spire(c, x, at(x) + 3, 10 + r() * 13, dark); });
  if (li === 1 || li === 2) {
    cells(li === 1 ? 170 : 230, 2, (x, r) => { if (r() < 0.75) trees(c, K, x, at(x) + 3, (li === 1 ? 11 : 17) + r() * 9, r, leaves); });
    cells(li === 1 ? 110 : 130, 3, (x, r) => (camp ? farTent(c, x, at(x) + 3, (li === 1 ? 8 : 12) + r() * 4, r, cloth, flag) : marker(c, x, at(x) + 3, (li === 1 ? 6 : 9) + r() * 4, r, dark)));
  }
  // the hill: its own colour, lighter and bluer where the air is thick at its foot
  c.save();
  const g = c.createLinearGradient(0, L.base - L.amp, 0, GROUND_SCREEN_Y);
  g.addColorStop(0, mix(col, light.keyCol, L.top)); g.addColorStop(0.3, col); g.addColorStop(1, mix(col, air.haze, 0.1 + 0.07 * (3 - li)));
  c.fillStyle = g;
  c.fill(P);
  c.clip(P);
  // slopes that face the light catch it; slopes that fall away lose it
  const gs = c.createLinearGradient(x0, 0, x1, 0);
  for (let x = x0; x <= x1; x += 32) {
    const fall = ((at(x + 40) - at(x - 40)) / 80) * (light.dir[0] < 0 ? 1 : -1);
    gs.addColorStop((x - x0) / TILE, fall > 0 ? rgba(light.shadowCol, Math.min(0.3, fall * 1.3)) : rgba(light.keyCol, Math.min(0.26, -fall * 0.9)));
  }
  c.fillStyle = gs;
  c.fillRect(x0 - 8, 0, TILE + 16, FLOOR);
  // broad folds of the land, and its roughness
  c.globalCompositeOperation = 'overlay';
  c.globalAlpha = 0.16 + li * 0.04; c.fillStyle = pattern(c, 'mottle', 2.6 - li * 0.4, li * 37, li * 91); c.fillRect(x0 - 8, 0, TILE + 16, FLOOR);
  c.globalAlpha = 0.18; c.fillStyle = pattern(c, 'grain', 0.8, li * 11, li * 5); c.fillRect(x0 - 8, 0, TILE + 16, FLOOR);
  c.globalAlpha = 1;
  c.globalCompositeOperation = 'source-over';
  // what lies on the slope: the far graveyard, hedges, a field wall, and tussocks where it is near enough to see them
  if (li === 1 || li === 2) {
    cells(li === 1 ? 70 : 105, 4, (x, r) => (camp ? farTent(c, x, at(x) + 12 + r() * 20, (li === 1 ? 7 : 11) + r() * 4, r, cloth, flag) : marker(c, x, at(x) + 8 + r() * 18, (li === 1 ? 6 : 9) + r() * 3, r, rgba(dark, 0.85))));
    const size = li === 1 ? 5 : 7;
    for (let k = Math.floor((x0 - 60) / 620); k * 620 < x1 + 60; k++) { // a hedge, a wall, or nothing to each stretch
      const r = rng(Math.floor(hash(k, li * 31 + 5, seed) * 4294967296));
      const from = k * 620 + r() * 120;
      const to = from + 260 + r() * 230;
      const drop = 18 + r() * 14;
      if (to < x0 - 60 || from > x1 + 60) continue;
      if (r() < 0.62) hedge(c, (x) => at(x) + drop, from, to, r, leaves, size);
      else if (li === 2) {
        c.strokeStyle = rgba(dark, 0.7); c.lineWidth = 2; c.setLineDash([7, 1.5, 4, 1.2]);
        c.beginPath();
        for (let x = from; x <= to; x += 12) c.lineTo(x, at(x) + drop + 9 * Math.sin(x / 90));
        c.stroke(); c.setLineDash([]);
      }
    }
  }
  if (li === 3) {
    c.lineWidth = 0.9;
    cells(4, 6, (x, r) => {
      const y = at(x) + 3 + r() * 42;
      c.strokeStyle = rgba(r() < 0.5 ? lit : dark, 0.45);
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - 0.5) * 3, y - 2.5 - r() * 3.5); c.stroke();
    });
  }
  c.restore();
  // the air at the foot of the layer lies over everything behind it too
  const hz = c.createLinearGradient(0, L.base - L.amp * 0.4, 0, HORIZON);
  hz.addColorStop(0, rgba(air.haze, 0)); hz.addColorStop(1, rgba(air.haze, air.amt * (0.3 - li * 0.06)));
  c.fillStyle = hz;
  c.fillRect(x0 - 8, L.base - L.amp, TILE + 16, FLOOR);
}

// ---- mist ---------------------------------------------------------------------------------------------------------

const MIST_Q = 0.25;
export const MIST_W = 2560;
export const MIST_Y = 460; // top of the strip
const MIST_PARALLAX = 0.6;
const MIST_DRIFT = 7; // px/s

/** Mist in the hollows behind the place where the fighting is: it sets the figures off against the dark. The strip joins up with itself. */
export function bakeMist(kit) {
  const { haze, mist } = kit.K.level.air;
  const img = makeCanvas(MIST_W * MIST_Q, (FLOOR - MIST_Y) * MIST_Q);
  const c = img.getContext('2d');
  c.setTransform(MIST_Q, 0, 0, MIST_Q, 0, -MIST_Y * MIST_Q);
  for (let i = 0; i < 3; i++) {
    const y = GROUND_SCREEN_Y - 92 + i * 34;
    const g = c.createLinearGradient(0, y - 52, 0, y + 52);
    g.addColorStop(0, rgba(haze, 0)); g.addColorStop(0.5, rgba(haze, mist * (0.3 + i * 0.1))); g.addColorStop(1, rgba(haze, 0));
    c.fillStyle = g; c.fillRect(0, y - 52, MIST_W, 104);
  }
  const r = rng(909);
  for (let i = 0; i < 30; i++) {
    const x = r() * MIST_W; const y = GROUND_SCREEN_Y - 104 + r() * 90; const rx = 90 + r() * 190; const ry = 14 + r() * 22; const a = mist * (0.12 + r() * 0.16);
    for (const xx of [x - MIST_W, x, x + MIST_W]) {
      c.save(); c.translate(xx, y); c.scale(1, ry / rx);
      const g = c.createRadialGradient(0, 0, 0, 0, 0, rx);
      g.addColorStop(0, rgba(haze, a)); g.addColorStop(1, rgba(haze, 0));
      c.fillStyle = g; c.fillRect(-rx, -rx, rx * 2, rx * 2);
      c.restore();
    }
  }
  return img;
}

// ---- drawing it ---------------------------------------------------------------------------------------------------

export function createBackdrop() {
  let wake = 0; // seconds the moon stays awake after a toll

  const seedOf = (mission) => num(mission && mission.decor && mission.decor.seed, 1) | 0;
  const cached = (g, key, make) => { let v = g.cache.get(key); if (!v) { v = make(); g.cache.set(key, v); } return v; };
  const clouds = (g) => cached(g, 'bd|clouds', () => bakeClouds(g.kit));
  const moonSprite = (g, awake) => { const r = g.kit.K.level.sky.moon.halo > 0.2 ? MOON_R * 3.6 : MOON_R + 2; return g.sprite(`bd|moon${awake}`, -r, -r, r, r, (c) => drawMoon(c, g.kit, awake)); };

  const sunSprite = (g) => g.sprite('bd|sun', -190, -190, 190, 190, (c) => {
    const { disc, sun } = g.kit.K.level.sky;
    glow(c, 0, 0, 190, sun[2], 0.9, 'source-over');
    glow(c, 0, 0, 60, disc, 0.9);
    c.fillStyle = disc; c.beginPath(); c.arc(0, 0, 27, 0, TAU); c.fill();
  });

  /** One tile of hills, baked a little coarser than the screen: it is a long way off. */
  function hillTile(g, li, seed, i, inside) {
    return cached(g, `~${seed}|hill${li}|${i}`, () => {
      const D = Math.min(g.S, 1.5); // skylines are the one crisp edge back here
      const top = topOf(LAYERS[li], g.kit.K.level.camp);
      const w = Math.round(TILE * D);
      const img = makeCanvas(w + 2, (FLOOR - top) * D); // a pixel to spare on each side, so stretched tiles meet
      const c = img.getContext('2d');
      c.setTransform(w / TILE, 0, 0, D, 1 - i * w, -top * D);
      paintHills(c, g.kit, li, seed, i, inside);
      return finish(img);
    });
  }

  const enlarged = (g, key, small, w, h) => cached(g, key, () => { const D = Math.min(g.S, DENSE); return enlarge(small, w * D, h * D); });
  const skyPicture = (g) => g.cache.get('bd|sky') || enlarged(g, 'bd|sky', bakeSky(g.kit.K.level.sky), VIEW_W, HORIZON);
  const nightPicture = (g) => g.cache.get('bd|sky|night') || enlarged(g, 'bd|sky|night', bakeSky(g.kit.K.level.night), VIEW_W, HORIZON);
  function cloudPicture(g) {
    const done = g.cache.get('bd|sky|clouds');
    if (done) return done;
    const strip = clouds(g);
    while (strip.jobs.length) strip.jobs.shift()(); // whatever warm() has not got round to
    return enlarged(g, 'bd|sky|clouds', strip.img, CLOUD_W, HORIZON);
  }

  /** Draw a strip that joins up with itself, stretched to `w` view pixels, scrolled by `off`. */
  function strip(g, img, off, y, w, h) {
    const x = -(((off % w) + w) % w);
    for (let k = x; k < VIEW_W; k += w) g.ctx.drawImage(img, g.ox + Math.round(k * g.S), g.oy + Math.round(y * g.S), Math.round(w * g.S), Math.round(h * g.S));
  }

  return {
    /** The bell rang: the moon opens its eyes for a moment. */
    startle() { wake = 1.7; },

    warm(g, mission) {
      const jobs = [() => { skyPicture(g); if (g.kit.K.level.night) nightPicture(g); if (g.kit.K.level.sky.disc) sunSprite(g); }, () => { moonSprite(g, 0); moonSprite(g, 1); }];
      if (g.kit.K.level.air.mist > 0) jobs.push(() => { cached(g, 'bd|mist', () => bakeMist(g.kit)); });
      const strip = clouds(g);
      for (let i = strip.jobs.length; i > 0; i--) jobs.push(() => { if (strip.jobs.length) strip.jobs.shift()(); });
      jobs.push(() => { cloudPicture(g); });
      const seed = seedOf(mission);
      g.scenery(seed);
      const span = Math.max(0, num(mission && mission.width, VIEW_W) - VIEW_W);
      LAYERS.forEach((L, li) => { for (let i = 0; i * TILE < span * L.par + VIEW_W; i++) jobs.push(() => { hillTile(g, li, seed, i, isTower(mission)); }); });
      return jobs;
    },

    /**
     * @param g Gfx
     * @param camera the camera: the hills scroll with its x, and stay behind the ground when it rises; up a tower they sink away slowly
     * @param mission MissionDef (for the seed)
     * @param lbx,lby device position of the view's top-left corner
     * @param shx,shy screen shake in device pixels (far layers take less of it)
     * @param {number} [day] under a light that has a night: how much of it is over, 0..1
     */
    draw(g, camera, mission, dt, lbx, lby, shx, shy, day = 1) {
      const camX = camera.x;
      const tower = isTower(mission);
      const sink = (li) => camera.rise * ZOOM * (tower ? 0.03 + 0.035 * li : 1); // how far a layer goes down as the view goes up
      const seed = seedOf(mission);
      wake = Math.max(0, wake - dt);
      const { ctx, S } = g;
      const { sky, air } = g.kit.K.level;

      g.dev();
      ctx.fillStyle = sky.low; // under everything, in case a shake lifts the ground off it
      ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      g.origin(lbx, lby);
      const skyH = Math.round((HORIZON + sink(0)) * S); // down to the hills, wherever they are
      ctx.drawImage(skyPicture(g), lbx, lby, Math.round(VIEW_W * S), skyH);
      if (day < 1) {
        ctx.globalAlpha = 1 - day;
        ctx.drawImage(nightPicture(g), lbx, lby, Math.round(VIEW_W * S), skyH);
        ctx.globalAlpha = 1;
      }
      if (sky.disc) g.blit(sunSprite(g), SUN_X - camX * MOON_PARALLAX, SUN_Y + SUN_RISE * (1 - day) + sink(0));
      g.blit(moonSprite(g, wake > 0 ? 1 : 0), MOON_X - camX * MOON_PARALLAX, MOON_Y);
      strip(g, cloudPicture(g), camX * CLOUD_PARALLAX + g.t * CLOUD_DRIFT, 0, CLOUD_W, HORIZON);

      LAYERS.forEach((L, li) => {
        const k = 0.15 + li * 0.12;
        g.origin(lbx + shx * k, lby + shy * k + sink(li) * S);
        const off = camX * L.par;
        const top = topOf(L, g.kit.K.level.camp);
        for (let i = Math.floor((off - 20) / TILE); i * TILE < off + VIEW_W + 20; i++) {
          const img = hillTile(g, li, seed, i, tower);
          const x = Math.round((i * TILE - off) * S);
          const w = Math.round(((i + 1) * TILE - off) * S) - x;
          ctx.drawImage(img, 1, 0, img.width - 2, img.height, g.ox + x, g.oy + Math.round(top * S), w, (FLOOR - top) * S);
        }
      });
      if (air.mist > 0) strip(g, cached(g, 'bd|mist', () => bakeMist(g.kit)), camX * MIST_PARALLAX + g.t * MIST_DRIFT, MIST_Y, MIST_W, FLOOR - MIST_Y);
    },
  };
}
