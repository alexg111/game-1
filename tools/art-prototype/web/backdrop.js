// The far background: a sky with weather in it, a moon, and layers of hills with air between them.
// The sky is computed pixel by pixel (ImageData) from seeded noise; the hills are filled paths with haze laid
// over each layer, so that distance reads as distance.

import { rng, fbm, vnoise, hash, clamp, lerp, smooth } from './lib/rand.js';
import { rgb, rgba, mix } from './lib/color.js';
import { pattern } from './lib/tex.js';

const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const screen3 = (a, b, t) => [a[0] + (255 - a[0]) * (b[0] / 255) * t, a[1] + (255 - a[1]) * (b[1] / 255) * t, a[2] + (255 - a[2]) * (b[2] / 255) * t];

/**
 * The sky, from the top of the picture down to `horizon`, as a canvas of w x h pixels standing for W x horizon
 * picture units.
 */
export function skyCanvas(K, W, horizon, q = 1) {
  const sk = K.level.sky;
  const w = Math.round(W * q);
  const h = Math.round(horizon * q);
  const cv = new OffscreenCanvas(w, h);
  const c = cv.getContext('2d');
  const img = c.createImageData(w, h);
  const d = img.data;
  const top = rgb(sk.top);
  const high = rgb(sk.high);
  const mid = rgb(sk.mid);
  const low = rgb(sk.low);
  const sunC = rgb(sk.sun[2]);
  const cLit = rgb(sk.cloudLit);
  const cMid = rgb(sk.cloudMid);
  const cDark = rgb(sk.cloudDark);
  const moonC = rgb(sk.moon.col);
  const sunX = sk.sun[0] * W;
  const sunY = sk.sun[1] * horizon;
  const mo = sk.moon;
  // cloud comes in two kinds: heaped banks with flat bases and billowing tops, and long flat bars toward the horizon
  const banks = sk.banks || [
    { y0: 0.23, h: 0.22, sx: 330, seed: 5, cov: 0.455 },
    { y0: 0.47, h: 0.3, sx: 380, seed: 23, cov: 0.44 },
    { y0: 0.665, h: 0.13, sx: 300, seed: 41, cov: 0.47 },
  ];
  const bankAt = (x, y, B) => {
    const base = B.y0 * horizon + 22 * (fbm(x / 300 + 1.3, 0.5, B.seed + 3, 2) - 0.5) + 9 * (fbm(x / 64 + 4.1, y / 90, B.seed + 4, 2) - 0.5);
    const up = base - y; // how far above the (nearly) flat base
    if (up < -12) return [-1, 0];
    const f = fbm(x / B.sx + B.seed * 0.71, 1.7, B.seed, 3);
    const cover = smooth(B.cov, B.cov + 0.045, f);
    if (cover <= 0.001) return [-1, 0];
    const body = 0.4 + 0.6 * smooth(B.cov, B.cov + 0.22, f); // a bank stands tallest toward its middle
    // the top is a row of rounded heads: big ones, with smaller ones on them
    const lobes = 0.55 * Math.abs(2 * vnoise(x / 92 + 7, B.seed * 1.3, B.seed + 1) - 1) + 0.45 * Math.abs(2 * vnoise(x / 39 + 2, B.seed * 2.1, B.seed + 5) - 1);
    const top = B.h * horizon * cover * body * (0.3 + 0.7 * lobes);
    const billow = (Math.abs(2 * fbm(x / 28, y / 28, B.seed + 2, 2) - 1) - 0.35) * 15 * cover;
    const hgt = top + billow;
    return [Math.min((up + 10) / 17, (hgt - up) / 20), hgt > 1 ? clamp(up / hgt) : 0];
  };
  const bar = (x, y) => fbm(x / 520 + 9.1, (y * 7.5) / 520, 17, 3);
  /** How deep inside cloud a point is (0 or less: clear sky), and how high up its cloud (0 base .. 1 top). */
  const cloudAt = (x, y, v) => {
    let m = -1;
    let ht = 0.5;
    for (const B of banks) { const [bm, bh] = bankAt(x, y, B); if (bm > m) { m = bm; ht = bh; } }
    const b = (bar(x, y) - 0.6 - 0.3 * smooth(0.66, 0.4, v) - 0.2 * smooth(0.92, 1, v)) * 3.2;
    if (b > m) { m = b; ht = 0.5; }
    return [m, ht];
  };
  const cMoon = mix3(cMid, moonC, 0.55);
  for (let j = 0; j < h; j++) {
    const y = (j + 0.5) / q;
    const v = y / horizon;
    for (let i = 0; i < w; i++) {
      const x = (i + 0.5) / q;
      // the clear sky: a gradient, warmer toward the sun
      let col = v < 0.35 ? mix3(top, high, v / 0.35) : v < 0.72 ? mix3(high, mid, (v - 0.35) / 0.37) : mix3(mid, low, (v - 0.72) / 0.28);
      const ds = Math.hypot((x - sunX) / W, ((y - sunY) / horizon) * 0.62);
      col = screen3(col, sunC, sk.sun[3] * Math.exp(-(ds * ds) / 0.16));
      // stars, where it is dark enough for them
      if (sk.stars && v < 0.7) {
        const sx = Math.floor(x / 9);
        const sy = Math.floor(y / 9);
        const hsh = hash(sx, sy, 301);
        if (hsh > 1 - sk.stars / 2600) {
          const px = (sx + hash(sx, sy, 302)) * 9;
          const py = (sy + hash(sx, sy, 303)) * 9;
          const r = 0.55 + hash(sx, sy, 304) * 0.9;
          const dd = Math.hypot(x - px, y - py);
          if (dd < r * 1.6) col = screen3(col, [235, 240, 255], clamp(1 - dd / (r * 1.6)) * (0.5 + 0.5 * hash(sx, sy, 305)) * (1 - v));
        }
      }
      // the moon: a disc with seas on it, and a halo
      const dm = Math.hypot(x - mo.x, y - mo.y);
      if (dm < mo.r * 4.5) {
        col = screen3(col, moonC, mo.halo * Math.exp(-(dm * dm) / (2 * (mo.r * 1.5) ** 2)));
        if (dm < mo.r + 1) {
          const edge = smooth(mo.r + 0.8, mo.r - 0.8, dm);
          const seas = fbm((x - mo.x) / 26 + 3.1, (y - mo.y) / 26 + 1.7, 77, 4);
          const face = clamp(1.03 - smooth(0.42, 0.7, seas) * 0.16 - (dm / mo.r) ** 3 * 0.1);
          // lit from the left-below at dusk: the far limb fades into the sky
          const term = clamp(0.62 + 0.5 * (-(x - mo.x) / mo.r) * 0.55 + 0.25);
          col = mix3(col, [moonC[0] * face, moonC[1] * face, moonC[2] * face], edge * mo.amt * clamp(term));
        }
      }
      // cloud: thinner round the moon, lit on the side that faces the sun, dull where it is turned away
      const [m, ht] = cloudAt(x, y, v);
      if (m > 0) {
        const clear = 1 - 0.85 * Math.exp(-(dm * dm) / (2 * 150 ** 2));
        const a = smooth(0, 0.6, m) * clear * Math.min(1, sk.cover * 1.7);
        const lx = sunX - x;
        const ly = sunY - y;
        const ln = Math.hypot(lx, ly) || 1;
        const [m2] = cloudAt(x + (lx / ln) * 20, y + (ly / ln) * 20, v);
        const lit = clamp(0.36 + (m - Math.max(m2, -0.8)) * 0.3 + ht * 0.14 + (fbm(x / 60, y / 40, 8, 3) - 0.5) * 0.3);
        const warm = sk.stars ? smooth(0.9, 0.25, ds) : 1; // after sunset only the cloud near the afterglow is warm
        const litC = mix3(cMoon, cLit, warm);
        let cc = mix3(cDark, cMid, smooth(0.0, 0.5, lit));
        cc = mix3(cc, litC, smooth(0.42, 0.92, lit));
        cc = mix3(cc, low, smooth(0.7, 1, v) * 0.5);
        if (mo.halo > 0.2) cc = screen3(cc, moonC, 0.42 * Math.exp(-(dm * dm) / (2 * 190 ** 2)) * (1 - a * 0.6));
        col = mix3(col, cc, a * 0.97);
      }
      // high thin streaks
      const wisp = fbm(x / 420, y / 46, 9, 3);
      const wa = smooth(0.58, 0.82, wisp) * 0.26 * smooth(0.7, 0.15, v);
      if (wa > 0.003) col = mix3(col, mix3(cLit, high, 0.5), wa);
      const k = (j * w + i) * 4;
      d[k] = col[0]; d[k + 1] = col[1]; d[k + 2] = col[2]; d[k + 3] = 255;
    }
  }
  c.putImageData(img, 0, 0);
  return cv;
}

/** A ridge line: height above `base` at x. */
function ridge(x, o) {
  return o.base - o.amp * fbm((x + o.shift) / o.scale, o.seed * 0.37, o.seed, 4) - (o.bump ? o.bump(x) : 0);
}

function hillPath(o, W, floor) {
  const P = new Path2D();
  P.moveTo(-10, floor);
  for (let x = -10; x <= W + 10; x += 6) P.lineTo(x, ridge(x, o));
  P.lineTo(W + 10, floor);
  P.closePath();
  return P;
}

/** A clump of trees standing on a ridge at (x, y): dark masses of leaf, the lit side picked out in dabs. */
function trees(ctx, K, x, y, size, r, tone, lit) {
  const n = 7 + Math.floor(r() * 5);
  const blobs = [];
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r());
    const br = size * (0.2 + r() * 0.2);
    blobs.push([x + Math.cos(a) * d * size * 0.78, y - size * 0.62 + Math.sin(a) * d * size * 0.34, br]);
  }
  ctx.fillStyle = tone;
  ctx.beginPath();
  for (const [bx, by, br] of blobs) { ctx.moveTo(bx + br, by); ctx.arc(bx, by, br, 0, Math.PI * 2); }
  ctx.rect(x - size * 0.05, y - size * 0.5, size * 0.1, size * 0.56);
  ctx.fill();
  ctx.fillStyle = lit;
  ctx.beginPath();
  for (const [bx, by, br] of blobs) {
    for (let k = 0; k < 3; k++) {
      const lx = bx + K.light.dir[0] * br * 0.5 + (r() - 0.5) * br * 0.9;
      const ly = by + K.light.dir[1] * br * 0.55 + (r() - 0.5) * br * 0.5;
      const rr = br * (0.16 + r() * 0.16);
      ctx.moveTo(lx + rr, ly);
      ctx.ellipse(lx, ly, rr * 1.3, rr * 0.8, 0, 0, Math.PI * 2);
    }
  }
  ctx.fill();
}

/** A hedge wandering over a slope: a broken line of small dark bushes. */
function hedge(ctx, r, o, x0, x1, drop, tone, lit, size) {
  for (let x = x0; x <= x1; x += size * (0.9 + r() * 0.5)) {
    if (r() < 0.12) { x += size * 2.5; continue; } // a gap, where a gate was
    const y = ridge(x, o) + drop + 7 * Math.sin(x / 70);
    const rr = size * (0.45 + r() * 0.3);
    ctx.fillStyle = tone;
    ctx.beginPath(); ctx.ellipse(x, y, rr * 1.2, rr, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = lit;
    ctx.beginPath(); ctx.ellipse(x - rr * 0.35, y - rr * 0.4, rr * 0.5, rr * 0.3, 0, 0, Math.PI * 2); ctx.fill();
  }
}

/** A tall thin tree (the kind planted round graveyards). */
function spire(ctx, x, y, hgt, tone) {
  ctx.fillStyle = tone;
  ctx.beginPath();
  ctx.moveTo(x, y - hgt);
  ctx.bezierCurveTo(x + hgt * 0.16, y - hgt * 0.6, x + hgt * 0.14, y - hgt * 0.15, x + hgt * 0.03, y);
  ctx.lineTo(x - hgt * 0.03, y);
  ctx.bezierCurveTo(x - hgt * 0.14, y - hgt * 0.15, x - hgt * 0.16, y - hgt * 0.6, x, y - hgt);
  ctx.fill();
}

/** A small far headstone or cross, as a silhouette. */
function marker(ctx, x, y, s, kind, tone, tilt) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.fillStyle = tone;
  ctx.beginPath();
  if (kind) { ctx.rect(-s * 0.13, -s, s * 0.26, s); ctx.rect(-s * 0.36, -s * 0.74, s * 0.72, s * 0.22); } else ctx.roundRect(-s * 0.3, -s * 0.8, s * 0.6, s * 0.85, [s * 0.3, s * 0.3, 0, 0]);
  ctx.fill();
  ctx.restore();
}

/** A bare tree: every limb a tapering, bending shape, lit along the side that faces the light. */
export function bareTree(ctx, K, x, y, hgt, seed, tone, litTone) {
  const r = rng(seed);
  const limbs = [];
  const grow = (bx, by, ang, len, wid, depth) => {
    // a limb is a curve from its root to its tip, bending as it goes (toward the light, and a little at random)
    const bend = (r() - 0.5) * 0.9 + (depth < 4 ? -ang * 0.25 : 0);
    const n = 6;
    const pts = [[bx, by]];
    let a = ang;
    let px = bx; let py = by;
    for (let i = 1; i <= n; i++) { a += bend / n + (r() - 0.5) * 0.16; px += Math.sin(a) * (len / n); py -= Math.cos(a) * (len / n); pts.push([px, py]); }
    limbs.push({ pts, w0: wid, w1: wid * (depth > 0 ? 0.62 : 0.12), depth });
    if (depth <= 0 || len < 5) return;
    const kids = depth > 3 ? 2 : 2 + (r() < 0.5 ? 1 : 0);
    for (let i = 0; i < kids; i++) {
      const tAt = i === 0 ? n : 2 + Math.floor(r() * (n - 2)); // one carries on from the tip; the others leave from the side
      const [sx, sy] = pts[tAt];
      const side = i === 0 ? (r() - 0.5) * 0.5 : (r() < 0.5 ? -1 : 1) * (0.5 + r() * 0.55);
      grow(sx, sy, a + side, len * (i === 0 ? 0.72 + r() * 0.14 : 0.5 + r() * 0.25), wid * (i === 0 ? 0.64 : 0.44) * (0.6 + 0.4 * (tAt / n)), depth - 1);
    }
  };
  grow(x, y, (r() - 0.5) * 0.16 - 0.06, hgt * 0.34, hgt * 0.085, 5);
  const shape = (L, k = 1, off = 0) => {
    const P = new Path2D();
    const n = L.pts.length - 1;
    const left = []; const right = [];
    for (let i = 0; i <= n; i++) {
      const [px, py] = L.pts[i];
      const [qx, qy] = L.pts[Math.min(n, i + 1)];
      const [ox, oy] = L.pts[Math.max(0, i - 1)];
      const dx = qx - ox; const dy = qy - oy; const dl = Math.hypot(dx, dy) || 1;
      const w = ((L.w0 + (L.w1 - L.w0) * (i / n)) / 2) * k;
      left.push([px - (dy / dl) * w + off, py + (dx / dl) * w]);
      right.push([px + (dy / dl) * w + off, py - (dx / dl) * w]);
    }
    P.moveTo(left[0][0], left[0][1]);
    for (const [px, py] of left) P.lineTo(px, py);
    for (let i = n; i >= 0; i--) P.lineTo(right[i][0], right[i][1]);
    P.closePath();
    return P;
  };
  // the foot of the trunk spreads into the ground
  ctx.fillStyle = tone;
  ctx.beginPath(); ctx.moveTo(x - hgt * 0.085, y + 2); ctx.quadraticCurveTo(x - hgt * 0.05, y - hgt * 0.03, x - hgt * 0.04, y - hgt * 0.1); ctx.lineTo(x + hgt * 0.04, y - hgt * 0.1); ctx.quadraticCurveTo(x + hgt * 0.05, y - hgt * 0.03, x + hgt * 0.09, y + 2); ctx.closePath(); ctx.fill();
  for (const L of limbs) { ctx.fillStyle = tone; ctx.fill(shape(L)); }
  if (litTone) {
    const side = K.light.dir[0] < 0 ? -1 : 1;
    for (const L of limbs) { if (L.w0 < 1.6) continue; ctx.fillStyle = litTone; ctx.fill(shape(L, 0.34, side * L.w0 * 0.24)); }
    // bark: short dark scores along the trunk
    ctx.strokeStyle = rgba('#0e0a12', 0.35); ctx.lineWidth = 0.7; ctx.lineCap = 'round';
    const T = limbs[0];
    for (let i = 0; i < 26; i++) { const t = r(); const k = Math.floor(t * (T.pts.length - 1)); const [px, py] = T.pts[k]; const w = T.w0 * (1 - t * 0.35); const ox = (r() - 0.5) * w * 0.8; ctx.beginPath(); ctx.moveTo(px + ox, py); ctx.lineTo(px + ox + (r() - 0.5) * 1.5, py - 4 - r() * 7); ctx.stroke(); }
  }
}

/**
 * Sky, hills and the far graveyard, down to the ground line.
 * @param {number} ground  y of the ground line
 */
export function backdrop(ctx, K, W, H, ground) {
  const lv = K.level;
  const air = lv.air;
  const r = rng(4101);
  // sky
  const sky = skyCanvas(K, W, ground + 4, K.skyQ || 1);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(sky, 0, 0, W, ground + 4);

  const [farC, midC, nearC] = lv.hills;
  const layers = [
    { base: 492, amp: 96, scale: 420, shift: 300, seed: 11, col: mix(farC, air.far, 0.55), top: 0.28 },
    { base: 520, amp: 74, scale: 300, shift: 40, seed: 12, col: farC, top: 0.2, bump: (x) => 26 * Math.exp(-(((x - 250) / 210) ** 2)) + 22 * Math.exp(-(((x - 900) / 240) ** 2)) },
    { base: 552, amp: 52, scale: 230, shift: 900, seed: 13, col: midC, top: 0.14 },
    { base: 585, amp: 44, scale: 260, shift: 70, seed: 14, col: nearC, top: 0.1, bump: (x) => 14 * Math.exp(-(((x - 420) / 260) ** 2)) + 10 * Math.exp(-(((x - 1080) / 200) ** 2)) },
  ];
  layers.forEach((o, li) => {
    const P = hillPath(o, W, ground + 6);
    const dark = mix(mix(o.col, lv.light.shadowCol, 0.5 + li * 0.08), air.far, 0.24 - li * 0.07);
    const lit = mix(dark, mix(o.col, lv.light.keyCol, 0.3), 0.6);
    const leaf = mix(mix(o.col, lv.treeCol || '#23362b', 0.6 + li * 0.05), air.far, 0.3 - li * 0.09);
    const leafLit = mix(leaf, mix(o.col, lv.light.keyCol, 0.4), 0.5);
    // what stands on the skyline goes in first, so the hill covers its feet
    if (li === 0) {
      for (let i = 0; i < 22; i++) { const x = r() * W; spire(ctx, x, ridge(x, o) + 3, 10 + r() * 13, dark); }
    } else if (li === 1) {
      for (let i = 0; i < 9; i++) { const x = r() * W; trees(ctx, K, x, ridge(x, o) + 3, 11 + r() * 8, r, leaf, leafLit); }
      for (let i = 0; i < 12; i++) { const x = 40 + r() * (W - 80); marker(ctx, x, ridge(x, o) + 2, 6 + r() * 3, r() < 0.45, dark, (r() - 0.5) * 0.3); }
    } else if (li === 2) {
      for (let i = 0; i < 6; i++) { const x = r() * W; trees(ctx, K, x, ridge(x, o) + 4, 17 + r() * 11, r, leaf, leafLit); }
      for (let i = 0; i < 10; i++) { const x = 30 + r() * (W - 60); marker(ctx, x, ridge(x, o) + 3, 9 + r() * 4, r() < 0.45, dark, (r() - 0.5) * 0.34); }
    }
    // the hill: its own colour, lighter and bluer where the air is thick at its foot
    ctx.save();
    const g = ctx.createLinearGradient(0, o.base - o.amp, 0, ground);
    g.addColorStop(0, mix(o.col, lv.light.keyCol, o.top));
    g.addColorStop(0.3, o.col);
    g.addColorStop(1, mix(o.col, air.haze, 0.1 + 0.07 * (3 - li)));
    ctx.fillStyle = g;
    ctx.fill(P);
    ctx.clip(P);
    // light from the sun side rolls off across the picture
    const g2 = ctx.createLinearGradient(0, 0, W, 0);
    g2.addColorStop(0, rgba(lv.light.keyCol, 0.22));
    g2.addColorStop(0.65, rgba(lv.light.keyCol, 0));
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over';
    {
      const gs = ctx.createLinearGradient(0, 0, W, 0);
      for (let x = 0; x <= W; x += 20) {
        const sl = (ridge(x + 40, o) - ridge(x - 40, o)) / 80; // falling to the right: turned from the light
        const lean = K.light.dir[0] < 0 ? sl : -sl;
        gs.addColorStop(x / W, lean > 0 ? rgba(lv.light.shadowCol, Math.min(0.3, lean * 1.3)) : rgba(lv.light.keyCol, Math.min(0.26, -lean * 0.9)));
      }
      ctx.fillStyle = gs;
      ctx.fillRect(0, 0, W, H);
    }
    // broad folds of the land, and its roughness
    ctx.globalCompositeOperation = 'overlay';
    ctx.globalAlpha = 0.16 + li * 0.04;
    ctx.fillStyle = pattern(ctx, 'mottle', 2.6 - li * 0.4, li * 37, li * 91);
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 0.18;
    ctx.fillStyle = pattern(ctx, 'grain', 0.8, li * 11, li * 5);
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    // what lies on the slope
    if (li === 1 || li === 2) {
      for (let i = 0; i < (li === 1 ? 18 : 12); i++) { const x = 40 + r() * (W - 80); marker(ctx, x, ridge(x, o) + 8 + r() * 18, (li === 1 ? 6 : 9) + r() * 3, r() < 0.4, rgba(dark, 0.85), (r() - 0.5) * 0.34); }
    }
    if (li === 1) { hedge(ctx, r, o, 60, 470, 20, rgba(leaf, 0.9), rgba(leafLit, 0.9), 5); hedge(ctx, r, o, 640, 1180, 26, rgba(leaf, 0.9), rgba(leafLit, 0.9), 5); }
    if (li === 2) { hedge(ctx, r, o, 820, 1270, 24, leaf, leafLit, 7); hedge(ctx, r, o, 0, 250, 30, leaf, leafLit, 7); }
    if (li === 2) { // a field wall wandering over the hill
      ctx.strokeStyle = rgba(dark, 0.7);
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 1.5, 4, 1.2]);
      ctx.beginPath();
      for (let x = 300; x <= 760; x += 12) { const y = ridge(x, o) + 18 + 9 * Math.sin(x / 90); if (x === 300) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (li === 3) { // tussocks: short strokes of grass catching the light
      for (let i = 0; i < 320; i++) {
        const x = r() * W;
        const y = ridge(x, o) + 3 + r() * 42;
        ctx.strokeStyle = rgba(r() < 0.5 ? lit : dark, 0.45);
        ctx.lineWidth = 0.9;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (r() - 0.5) * 3, y - 2.5 - r() * 3.5); ctx.stroke();
      }
    }
    ctx.restore();
    // air lying at the foot of the layer
    const hz = ctx.createLinearGradient(0, o.base - o.amp * 0.4, 0, ground + 4);
    hz.addColorStop(0, rgba(air.haze, 0));
    hz.addColorStop(1, rgba(air.haze, air.amt * (0.3 - li * 0.06)));
    ctx.fillStyle = hz;
    ctx.fillRect(0, o.base - o.amp, W, ground + 4 - (o.base - o.amp));
  });
}
