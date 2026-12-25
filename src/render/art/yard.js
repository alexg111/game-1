// The scenery that only stands about: bare trees, bushes, a paling fence, lanterns, lumps of old masonry solid enough
// to stand on, and the cemetery gate with its padlock and the uneasy air above it.

import { rng, vnoise } from './rand.js';
import { darken, lighten, mix, rgb, rgba } from './color.js';
import { MAT, pattern } from './tex.js';
import { ellipse, glow, paint, poly, rrect, spline, strand } from './paint.js';
import { hour, moss, sod } from './props.js';
import { makeCanvas } from '../sprites.js';

const TAU = Math.PI * 2;
const FLAME = '#ffb85a'; // lamplight

// ---- growing ---------------------------------------------------------------------------------------------------

/** A bare tree, standing at (0, 0), about hgt high. Every seed grows another one. */
export function bareTree(ctx, K, hgt, seed) {
  const C = K.pal;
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
    limbs.push({ pts, w0: wid, w1: wid * (depth > 0 ? 0.62 : 0.12) });
    if (depth <= 0 || len < 5) return;
    const kids = depth > 3 ? 2 : 2 + (r() < 0.5 ? 1 : 0);
    for (let i = 0; i < kids; i++) {
      const tAt = i === 0 ? n : 2 + Math.floor(r() * (n - 2)); // one carries on from the tip; the others leave from the side
      const [sx, sy] = pts[tAt];
      const side = i === 0 ? (r() - 0.5) * 0.5 : (r() < 0.5 ? -1 : 1) * (0.5 + r() * 0.55);
      grow(sx, sy, a + side, len * (i === 0 ? 0.72 + r() * 0.14 : 0.5 + r() * 0.25), wid * (i === 0 ? 0.64 : 0.44) * (0.6 + 0.4 * (tAt / n)), depth - 1);
    }
  };
  grow(0, 0, (r() - 0.5) * 0.16 - 0.06, hgt * 0.34, hgt * 0.085, 5);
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
    left.concat(right.reverse()).forEach(([x, y], i) => (i ? P.lineTo(x, y) : P.moveTo(x, y)));
    P.closePath();
    return P;
  };
  const T = limbs[0];
  const all = new Path2D();
  for (const L of limbs) { all.addPath(shape(L)); const [x, y] = L.pts[0]; all.moveTo(x + L.w0 / 2, y); all.arc(x, y, L.w0 / 2, 0, TAU, true); } // (drawn the same way round as the limbs, or they would cancel out)
  const [kx, ky] = T.pts[1]; // the foot of the trunk spreads into the ground, roots and all
  const w = T.w0 / 2;
  all.addPath(spline([[w * 2.9, 3, 0.2], [w * 1.6, -hgt * 0.02], [kx + w * 0.98, ky, 0.3], [kx - w * 0.98, ky, 0.3], [-w * 1.5, -hgt * 0.022], [-w * 2.6, 3, 0.2]]));
  paint(ctx, K, all, {
    col: mix(C.woodDark, '#2a2128', 0.35), box: [-hgt * 0.5, -hgt * 1.1, hgt * 0.5, 3], kind: 'soft', tex: MAT.wood, ao: 0, rim: false, cast: false, shade: 0.5, light: 0.5,
    over: (c) => {
      const side = K.light.dir[0] < 0 ? -1 : 1;
      const lit = mix(hour(K, C.woodOld), K.light.keyCol, 0.2);
      for (const L of limbs) { // every limb is round: a lit side, and moonlight down the other when there is a moon
        if (L.w0 < 1.4) continue;
        c.fillStyle = rgba(lit, 0.3); c.fill(shape(L, 0.62, side * L.w0 * 0.2));
        c.fillStyle = rgba(lit, 0.42); c.fill(shape(L, 0.32, side * L.w0 * 0.27));
        c.fillStyle = rgba(K.light.shadowCol, 0.4); c.fill(shape(L, 0.3, -side * L.w0 * 0.34));
        if (K.level.air.glow) { c.fillStyle = rgba(K.light.rim.col, 0.4); c.fill(shape(L, 0.1, -side * L.w0 * 0.44)); }
      }
      c.lineCap = 'round';
      for (let i = 0; i < 60; i++) { // bark: short dark scores along the trunk, and a few light ones
        const k = Math.floor(r() * 5.99);
        const [px, py] = T.pts[k]; const [qx, qy] = T.pts[k + 1];
        const u = r(); const ox = (r() - 0.5) * T.w0 * 0.9;
        const x = px + (qx - px) * u + ox; const y = py + (qy - py) * u;
        const l = 0.18 + r() * 0.3;
        c.strokeStyle = i % 4 ? rgba('#0e0a12', 0.4) : rgba(K.light.keyCol, 0.18); c.lineWidth = 0.5 + r() * 0.5;
        c.beginPath(); c.moveTo(x, y); c.lineTo(x + (qx - px) * l + (r() - 0.5), y + (qy - py) * l); c.stroke();
      }
      moss(c, K, r, -hgt * 0.14, hgt * 0.16, hgt * 0.13);
    },
  });
}

/** A bush about 2w wide, standing at (0, 0): a dark mass of leaves with the light on the near shoulders of it. */
export function bush(ctx, K, w, seed) {
  const C = K.pal;
  const r = rng(seed * 19 + 2);
  const heads = [];
  for (let i = 0; i < 6; i++) { const u = (i / 5) * 2 - 1; heads.push([u * w * 0.72 + (r() - 0.5) * 6, -w * (0.3 + 0.34 * (1 - u * u)) + (r() - 0.5) * 5, w * (0.3 + r() * 0.12)], [u * w * 0.66, -w * 0.22, w * 0.26]); }
  ctx.save();
  ctx.fillStyle = hour(K, mix(C.grassDark, K.light.shadowCol, 0.62));
  ctx.beginPath();
  for (const [x, y, s] of heads) { ctx.moveTo(x + s, y); ctx.ellipse(x, y, s, s * 0.92, 0, 0, TAU); }
  ctx.fill();
  ctx.clearRect(-w * 2, 2, w * 4, w); // (it stands on the ground)
  const tones = [mix(C.grassDark, K.light.shadowCol, 0.45), mix(C.grassDark, K.light.shadowCol, 0.18), mix(C.grassDark, C.grass, 0.5), mix(C.grass, K.light.keyCol, 0.28)].map((c) => hour(K, c));
  for (let pass = 0; pass < 4; pass++) { // leaves, darkest first, each pass a little nearer the light
    ctx.fillStyle = tones[pass];
    for (let i = 0; i < [190, 170, 100, 46][pass]; i++) {
      const [hx, hy, s] = heads[Math.floor(r() * heads.length)];
      const a = r() * TAU;
      const d = Math.sqrt(r()) * s * [1.08, 0.98, 0.72, 0.5][pass];
      const x = hx + Math.cos(a) * d + K.light.dir[0] * s * pass * 0.15;
      const y = Math.min(0, hy + Math.sin(a) * d + K.light.dir[1] * s * pass * 0.15);
      ctx.beginPath(); ctx.ellipse(x, y, 2 + r() * 0.8, 1.1, r() * 3.1, 0, TAU); ctx.fill();
    }
  }
  for (let i = 0; i < 9; i++) { const [hx, hy, s] = heads[Math.floor(r() * heads.length)]; paint(ctx, K, ellipse(hx + (r() - 0.5) * s, hy + (r() - 0.4) * s, 1.3, 1.3), { col: '#8e3a34', box: [hx - s, hy - s, hx + s, hy + s], kind: 'soft', ao: 0, rim: false }); } // berries
  ctx.restore();
}

// ---- standing --------------------------------------------------------------------------------------------------

/** A length of paling fence, its middle at (0, 0): two rails, and as many pales as are left. */
export function fence(ctx, K, seed) {
  const C = K.pal;
  const r = rng(seed * 43 + 9);
  const wood = () => mix(C.woodOld, r() < 0.5 ? C.stoneDark : C.woodDark, r() * 0.45);
  const rail = (y, tilt) => { ctx.save(); ctx.translate(0, y); ctx.rotate(tilt); paint(ctx, K, rrect(-37, -2, 74, 4, 0.8), { col: mix(C.woodOld, C.woodDark, 0.35), box: [-37, -2, 37, 2], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, ao: 0.4 }); ctx.restore(); };
  rail(-26, 0.02); rail(-10, 0.035);
  const gone = 1 + Math.floor(r() * 5);
  for (let i = 0; i < 7; i++) {
    if (i === gone) continue;
    const x = -33 + i * 11 + (r() - 0.5) * 2;
    const h = 34 + r() * 7;
    const w = 3 + r() * 0.8;
    const loose = i === (gone + 3) % 7; // hanging by one nail
    ctx.save();
    ctx.translate(x, loose ? -26 : 0);
    ctx.rotate(loose ? 0.3 + r() * 0.12 : (r() - 0.5) * 0.09);
    ctx.translate(0, loose ? 26 : 0);
    const top = r() < 0.3 ? [[-w, -h + 7], [-w * 0.2, -h + 2], [w * 0.4, -h + 8], [w, -h + 5]] : [[-w, -h + 4], [0, -h], [w, -h + 4]]; // some have lost their points
    paint(ctx, K, poly([[-w, 2], ...top, [w, 2]]), {
      col: wood(), box: [-w, -h, w, 2], kind: 'flat', face: [-0.3, -0.2], tex: MAT.wood, tx: r() * 90, ao: 0.5, shade: 0.8, rimK: 0.55,
      detail: (c) => { c.strokeStyle = rgba(K.light.shadowCol, 0.5); c.lineWidth = 0.6; const sx = (r() - 0.5) * w; c.beginPath(); c.moveTo(sx, -h + 6); c.lineTo(sx + 0.6, -h * 0.4); c.stroke(); moss(c, K, r, -w, w, 13); },
    });
    ctx.fillStyle = hour(K, C.rust); for (const y of [-26, -10]) { if (loose && y === -10) continue; ctx.beginPath(); ctx.arc(0, y, 0.9, 0, TAU); ctx.fill(); }
    ctx.restore();
  }
}

/** A lantern hanging from the arm of a post that stands at (0, 0). Somebody comes round to light it at the blue hour. */
export const LAMP = Object.freeze([19, -71]); // the middle of the glass
export function lantern(ctx, K, seed) {
  const C = K.pal;
  const lit = K.level.air.glow > 0;
  const iron = hour(K, C.ironDark);
  paint(ctx, K, poly([[-4, 3], [-3.4, -96], [-1.6, -100], [2.4, -99], [3.4, -95], [4, 3]]), {
    col: C.woodOld, box: [-4, -100, 4, 3], kind: 'cyl', axis: 'y', tex: MAT.wood, tx: seed * 31, ao: 0.5,
    detail: (c) => { c.strokeStyle = rgba(K.light.shadowCol, 0.55); c.lineWidth = 0.7; c.beginPath(); c.moveTo(-1, -80); c.lineTo(-0.4, -46); c.moveTo(1.8, -40); c.lineTo(1.2, -12); c.stroke(); moss(c, K, rng(seed), -4, 4, 30); },
  });
  const arm = new Path2D(); arm.moveTo(1, -91); arm.lineTo(21, -91); arm.moveTo(3, -76); arm.quadraticCurveTo(5, -88, 15, -91);
  strand(ctx, K, arm, iron, 2, { light: lighten(iron, 0.18) });
  const [lx, ly] = LAMP;
  const ring = new Path2D(); ring.moveTo(lx, -91); ring.lineTo(lx, ly - 12);
  strand(ctx, K, ring, iron, 1.1);
  // the glass, then its iron frame
  const glass = poly([[lx - 5.4, ly - 6], [lx + 5.4, ly - 6], [lx + 4.4, ly + 7], [lx - 4.4, ly + 7]]);
  if (lit) {
    const g = ctx.createRadialGradient(lx, ly + 2, 0.5, lx, ly, 9);
    g.addColorStop(0, '#fff6cf'); g.addColorStop(0.4, '#ffd27a'); g.addColorStop(1, '#d9813a');
    ctx.fillStyle = g; ctx.fill(glass);
  } else {
    paint(ctx, K, glass, { col: '#8c9a98', box: [lx - 5.4, ly - 6, lx + 5.4, ly + 7], kind: 'cyl', axis: 'y', gloss: 1.2, ao: 0.5, detail: (c) => { c.globalAlpha = 0.9; c.fillStyle = pattern(c, 'grime', 0.14, seed * 9, 2); c.fillRect(lx - 7, ly - 8, 14, 18); c.fillStyle = C.bone; c.fillRect(lx - 1.2, ly + 1.5, 2.4, 5); } }); // sooty, and a stub of candle
  }
  const bar = (P, box) => paint(ctx, K, P, { col: C.ironDark, box, kind: 'cyl', axis: 'x', tex: MAT.iron, ao: 0.4, detail: (c) => { c.fillStyle = pattern(c, 'rust', 0.2, seed * 7, 3); c.fillRect(box[0], box[1], box[2] - box[0], box[3] - box[1]); } });
  bar(poly([[lx - 7.4, ly - 5.5], [lx - 2.6, ly - 11.5], [lx + 2.6, ly - 11.5], [lx + 7.4, ly - 5.5]]), [lx - 7.4, ly - 11.5, lx + 7.4, ly - 5.5]);
  bar(rrect(lx - 5.8, ly + 6.4, 11.6, 2.6, 0.8), [lx - 5.8, ly + 6.4, lx + 5.8, ly + 9]);
  ctx.save();
  ctx.strokeStyle = iron; ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.moveTo(lx - 5.2, ly - 6); ctx.lineTo(lx - 4.3, ly + 7); ctx.moveTo(lx + 5.2, ly - 6); ctx.lineTo(lx + 4.3, ly + 7); ctx.moveTo(lx, ly - 6); ctx.lineTo(lx, ly + 7); ctx.stroke();
  ctx.restore();
}
/** What a lit lantern does to the air around it, the middle of the glass at (0, 0). */
export function lampGlow(ctx) {
  glow(ctx, 0, 0, 92, '#ff9a4a', 0.2);
  glow(ctx, 0, 0, 40, FLAME, 0.34);
  glow(ctx, 0, 0, 13, '#fff0c0', 0.6);
}

// ---- masonry ---------------------------------------------------------------------------------------------------

/** Rough courses of stone over [x0, x1] x [y0, y1], for a part's `detail`: every stone its own tone, edges lit and shaded. */
function courses(c, K, r, x0, y0, x1, y1, ch, bw, gaps = 0) {
  const Ls = K.light.shadowCol;
  const rows = Math.max(1, Math.round((y1 - y0) / ch));
  const h = (y1 - y0) / rows;
  for (let row = 0; row < rows; row++) {
    const y = y0 + row * h;
    let x = x0 - r() * bw * 0.6;
    while (x < x1) {
      const w = bw * (0.7 + r() * 0.8);
      const v = r();
      c.fillStyle = v < 0.55 ? rgba(Ls, v * 0.34) : rgba(K.light.keyCol, (v - 0.55) * 0.34);
      c.fillRect(x, y, w, h);
      if (r() < gaps) { c.fillStyle = rgba(mix(Ls, '#000000', 0.5), 0.85); c.fillRect(x + 1.2, y + 1.2, w - 2.4, h - 2.6); }
      // the arris: light along the top and left of each stone, dark in the joint below and to the right
      c.fillStyle = rgba(K.light.keyCol, 0.26); c.fillRect(x + 0.8, y + 0.9 + (r() - 0.5) * 0.5, w - 1.6, 0.9); c.fillRect(x + 0.7, y + 1, 0.8, h - 2);
      c.fillStyle = rgba(Ls, 0.62); c.fillRect(x, y + h - 0.9 + (r() - 0.5) * 0.5, w, 1.1); c.fillRect(x + w - 0.6, y, 1, h);
      x += w;
    }
  }
}

/**
 * A solid lump of old masonry, w wide and h high, its top left corner at (0, 0) and turf along the top to stand on. Low
 * ones are table tombs; taller ones are what is left of a chapel wall, with a blind niche in it.
 */
export function block(ctx, K, w, h, seed) {
  const C = K.pal;
  const r = rng(seed * 71 + w + h);
  const Ls = K.light.shadowCol;
  const tomb = h < 80;
  const t = 9; // how much of the shaded end we see
  const col = mix(C.stoneTower, C.stoneDark, tomb ? 0.3 : 0.5);
  const inX = tomb ? 8 : 0; // a tomb's body is set in under its slab
  const y0 = tomb ? 17 : 5;
  const x1 = w - inX;
  const nx = w * (0.3 + r() * 0.34); // the middle of the niche
  const niche = new Path2D();
  niche.moveTo(nx - 13, h - 14); niche.lineTo(nx - 13, h - 46); niche.quadraticCurveTo(nx - 12, h - 62, nx, h - 70); niche.quadraticCurveTo(nx + 12, h - 62, nx + 13, h - 46); niche.lineTo(nx + 13, h - 14); niche.closePath();
  // the shaded end, then the face
  paint(ctx, K, poly([[x1 - t, y0], [x1, y0], [x1 + (tomb ? 0 : 0.5), h + 2], [x1 - t, h + 3]]), {
    col: mix(col, C.stoneDark, 0.4), box: [x1 - t, y0, x1, h + 3], kind: 'flat', face: [1, -0.1], tex: MAT.stone, ao: 0.2, shade: 1.2, rimK: 0.35,
    detail: (c) => courses(c, K, r, x1 - t, y0, x1 + 1, h + 2, tomb ? h : 15, tomb ? 20 : 11),
  });
  const edge = [[inX, y0]];
  for (let y = y0; y < h; y += 13) edge.push([inX + (tomb ? 0 : r() * 1.6), y], [inX + (tomb ? 0 : r() * 1.6), y + 12]);
  paint(ctx, K, poly([...edge, [inX, h + 3], [x1 - t, h + 3], [x1 - t, y0]]), {
    col, box: [inX, y0, x1 - t, h + 3], kind: 'soft', tex: MAT.stone, ao: 0.3, shade: 0.6, light: 0.7, rimK: 0.4,
    detail: (c) => {
      if (tomb) { // panels between pilasters
        const n = Math.max(2, Math.round((w - inX * 2 - t) / 44));
        const pw = (w - inX * 2 - t) / n;
        for (let i = 0; i < n; i++) {
          const px = inX + i * pw + 6;
          c.fillStyle = rgba(Ls, 0.3); c.fillRect(px, y0 + 7, pw - 12, h - y0 - 17);
          c.fillStyle = rgba(Ls, 0.65); c.fillRect(px, y0 + 7, pw - 12, 1.8); c.fillRect(px, y0 + 7, 1.6, h - y0 - 17);
          c.fillStyle = rgba(K.light.keyCol, 0.42); c.fillRect(px, h - 11, pw - 12, 1.3); c.fillRect(px + pw - 13.2, y0 + 8, 1.2, h - y0 - 18);
        }
      } else {
        courses(c, K, r, inX, y0, x1 - t, h + 2, 15, 25, 0.035);
        c.lineJoin = 'round';
        c.strokeStyle = mix(col, C.stone, 0.5); c.lineWidth = 8; c.stroke(niche); // its dressed surround
        c.strokeStyle = rgba(Ls, 0.45); c.lineWidth = 0.8; c.save(); c.translate(nx, 0); for (const [x, y] of [[-14, h - 30], [-14, h - 46], [14, h - 30], [14, h - 46]]) { c.beginPath(); c.moveTo(x - 3, y); c.lineTo(x + 3, y); c.stroke(); } c.restore();
        // a crack that follows the joints
        c.strokeStyle = rgba(mix(Ls, '#000000', 0.3), 0.8); c.lineWidth = 1.2; c.beginPath();
        let x = nx + (nx < w / 2 ? 1 : -1) * (30 + r() * 20); let y = y0;
        c.moveTo(x, y);
        for (let i = 0; y < h - 10 && i < 14; i++) { if (i % 2) x += (r() - 0.5) * 20; else y += 7.5 + r() * 8; c.lineTo(x, y); }
        c.stroke();
      }
      c.globalAlpha = 0.85; c.fillStyle = pattern(c, 'grime', 0.7, seed * 53, 10); c.fillRect(0, 0, w, h + 3);
      c.globalAlpha = 0.6; c.fillStyle = pattern(c, 'lichen', 0.5, seed * 29, 40); c.fillRect(0, 0, w, h + 3); c.globalAlpha = 1;
      c.save(); c.translate(0, h + 1); moss(c, K, r, 0, w, Math.min(44, h * 0.6)); c.restore();
      if (!tomb) { // a blind niche. Whoever stood in it has gone too
        c.fillStyle = mix(mix(col, Ls, 0.62), '#120c10', 0.45); c.fill(niche);
        c.save(); c.clip(niche);
        const g = c.createLinearGradient(nx - 13, 0, nx + 13, 0); g.addColorStop(0, rgba('#000000', 0.55)); g.addColorStop(0.55, rgba('#000000', 0.1)); g.addColorStop(1, rgba(K.light.keyCol, 0.1));
        c.fillStyle = g; c.fillRect(nx - 14, h - 72, 28, 60);
        c.restore();
        c.save(); c.translate(0, h + 1); moss(c, K, r, nx - 18, nx + 18, 22); c.restore();
      }
    },
    over: (c) => { // the shade under the turf, or under the slab
      const g = c.createLinearGradient(0, y0, 0, y0 + 16);
      g.addColorStop(0, rgba(Ls, 0.75)); g.addColorStop(1, rgba(Ls, 0));
      c.globalCompositeOperation = 'multiply'; c.fillStyle = g; c.fillRect(0, y0, w, 17);
    },
  });
  if (tomb) { // the slab: a moulded edge, one corner gone
    paint(ctx, K, poly([[1, 6], [w - 1, 6], [w, 12], [w - 9, 12.5], [w - 11, 18], [3, 18], [0.5, 13]]), {
      col: mix(C.stone, C.stoneDark, 0.3), box: [0, 6, w, 18], kind: 'cyl', axis: 'x', tex: MAT.stone, tx: seed * 17, ao: 0.4,
      detail: (c) => { c.strokeStyle = rgba(Ls, 0.5); c.lineWidth = 1; c.beginPath(); c.moveTo(0, 13.6); c.lineTo(w, 13.6); c.stroke(); c.globalAlpha = 0.8; c.fillStyle = pattern(c, 'lichen', 0.36, seed * 11, 3); c.fillRect(0, 5, w, 14); },
    });
    paint(ctx, K, rrect(3, h - 6, w - 6, 9, 1), { col: mix(col, C.stoneDark, 0.3), box: [3, h - 6, w - 3, h + 3], kind: 'cyl', axis: 'x', tex: MAT.stone, ao: 0.4, detail: (c) => { c.save(); c.translate(0, h + 2); moss(c, K, r, 0, w, 11); c.restore(); } });
  }
  sod(ctx, K, 2, w - 2, seed + w);
  // creeper let down over one side
  const cx = r() < 0.5 ? 16 + r() * 14 : w - 34 + r() * 14;
  const fall = Math.min(h - 12, 34 + r() * 30);
  for (let i = 0; i < fall * 1.5; i++) {
    const u = r() * r();
    const x = cx + (r() - 0.5) * (22 - u * 14) + Math.sin(u * 7) * 3;
    const s = 1.4 + r() * 1.6;
    ctx.fillStyle = hour(K, r() < 0.7 ? mix(C.moss, Ls, 0.3 + r() * 0.35) : mix(C.moss, K.light.keyCol, 0.2));
    ctx.beginPath(); ctx.ellipse(x, 3 + u * fall, s, s * 0.7, r() * 3, 0, TAU); ctx.fill();
  }
}

// ---- the gate --------------------------------------------------------------------------------------------------

/** Half the way through between the pillars, and how high they stand. */
export const GATE = Object.freeze({ half: 30, top: 232 });

/** The two pillars of the gate, the middle of the way through at (0, 0). Neither is as upright as it was. */
export function pillars(ctx, K) {
  const C = K.pal;
  const Ls = K.light.shadowCol;
  const col = mix(C.stoneTower, C.stoneDark, 0.35);
  for (const sx of [-1, 1]) {
    const r = rng(300 + sx);
    ctx.save();
    ctx.translate(sx * (GATE.half + 11), 0);
    ctx.rotate(sx < 0 ? -0.02 : 0.032);
    paint(ctx, K, poly([[6, 3], [12, 2], [11.4, -203], [5.4, -204]]), { col: mix(col, C.stoneDark, 0.4), box: [5, -204, 12, 3], kind: 'flat', face: [1, -0.1], tex: MAT.stone, ao: 0.2, shade: 1.2, rimK: 0.7, detail: (c) => courses(c, K, r, 5, -204, 13, 3, 15, 16) });
    paint(ctx, K, poly([[-12, 3], [-11.4, -204], [5.4, -204], [6, 3]]), {
      col, box: [-12, -204, 6, 3], kind: 'soft', tex: MAT.stone, tx: sx * 40, ao: 0.4, shade: 0.7, light: 0.8,
      detail: (c) => {
        courses(c, K, r, -12, -204, 6, 3, 15, 17, 0.02);
        c.globalAlpha = 0.85; c.fillStyle = pattern(c, 'grime', 0.5, 70 + sx * 30, 9); c.fillRect(-13, -205, 20, 209);
        c.globalAlpha = 0.6; c.fillStyle = pattern(c, 'lichen', 0.4, 30 + sx * 50, 5); c.fillRect(-13, -205, 20, 209); c.globalAlpha = 1;
        moss(c, K, r, -13, 7, 40);
        for (const y of [-34, -132]) { c.fillStyle = rgba(C.rust, 0.5); const g = c.createLinearGradient(0, y, 0, y + 26); g.addColorStop(0, rgba(C.rust, 0.55)); g.addColorStop(1, rgba(C.rust, 0)); c.fillStyle = g; c.fillRect(sx < 0 ? 1 : -12, y, 5, 26); } // rust has run from the hinges
      },
    });
    // the capstone, and what stood on it
    paint(ctx, K, poly([[-15, -203], [-16.5, -211], [-12, -215], [11, -215], [16, -211], [14.6, -203]]), { col: mix(C.stone, C.stoneDark, 0.2), box: [-16.5, -215, 16, -203], kind: 'cyl', axis: 'x', tex: MAT.stone, tx: sx * 11, ao: 0.5, detail: (c) => { c.globalAlpha = 0.8; c.fillStyle = pattern(c, 'lichen', 0.3, sx * 21, 8); c.fillRect(-17, -216, 34, 14); } });
    paint(ctx, K, poly([[-5, -214], [-4, -219], [4, -219], [5, -214]]), { col, box: [-5, -219, 5, -214], kind: 'cyl', axis: 'y', tex: MAT.stone, ao: 0.4 });
    const ball = (x, y) => paint(ctx, K, ellipse(x, y, 8.6, 8.4), { col: mix(C.stone, C.stoneDark, 0.25), box: [x - 8.6, y - 8.4, x + 8.6, y + 8.4], kind: 'ball', tex: MAT.stone, ao: 0.6, detail: (c) => { c.globalAlpha = 0.8; c.fillStyle = pattern(c, 'lichen', 0.3, 5 + x * 3, 8); c.fillRect(x - 9, y - 9, 18, 18); c.globalAlpha = 1; c.strokeStyle = rgba(Ls, 0.6); c.lineWidth = 0.7; c.beginPath(); c.moveTo(x + 2, y - 8); c.lineTo(x + 1, y - 3); c.lineTo(x + 4, y + 1); c.stroke(); } });
    if (sx < 0) ball(0, -226); else { ctx.rotate(-0.032); ball(20, -5); } // one of them came down some time ago, and stayed
    ctx.restore();
  }
}

/** One leaf of the gate, its hinge at (0, 0) and its bars running in along +x (dir 1) or -x (dir -1). Wrought iron, and rust. */
export function gateLeaf(ctx, K, dir) {
  const C = K.pal;
  const iron = mix(C.ironDark, '#26242c', 0.45);
  const W = GATE.half - 0.8;
  const X = (x) => x * dir;
  const crest = (x) => -150 - 32 * Math.sin((x / W) * 1.45); // the pair of them rise to the middle
  const bar = (xa, ya, xb, yb, w) => {
    const up = xa === xb;
    const box = up ? [X(xa) - w / 2, Math.min(ya, yb), X(xa) + w / 2, Math.max(ya, yb)] : [Math.min(X(xa), X(xb)), ya - w / 2, Math.max(X(xa), X(xb)), ya + w / 2];
    paint(ctx, K, rrect(box[0], box[1], box[2] - box[0], box[3] - box[1], 0.6), { col: iron, box, kind: 'cyl', axis: up ? 'y' : 'x', tex: MAT.iron, ao: 0.3, light: 1.3 });
  };
  const scroll = (x, y, s, turn) => { // a C-scroll, forged flat
    const P = new Path2D();
    for (let i = 0; i <= 22; i++) { const a = turn + (i / 22) * TAU * 0.95; const q = s * (1 - i / 30); const px = X(x + Math.cos(a) * q); const py = y + Math.sin(a) * q; if (i) P.lineTo(px, py); else P.moveTo(px, py); }
    strand(ctx, K, P, hour(K, iron), 1.6, { light: hour(K, lighten(iron, 0.22)), cap: 'butt' });
  };
  const bars = [7.8, 13.4, 19, 24.6];
  for (const [i, x] of bars.entries()) bar(x, -4, x, crest(x) - (i === 1 ? 2 : 0), 1.9);
  scroll(7.6, -110, 5, 0.4); scroll(17, -108, 5.6, 2.2); scroll(24.4, -112, 4.4, 0.9); scroll(12, -96, 4.6, 3.6); scroll(21.5, -95, 4.6, 5.2);
  bar(1, -14, W, -14, 3); bar(1, -84, W, -84, 2.6); bar(1, -122, W, -122, 2.6); bar(1, -142, W, -142, 2.2);
  bar(2, 0, 2, crest(0) - 6, 3.4); // the hinge post, and the bar the two leaves meet at
  bar(W - 1.4, -2, W - 1.4, crest(W) + 2, 2.6);
  for (const [i, x] of [2, ...bars, W - 1.4].entries()) { // spear points; one is missing, one has been leaned on
    if (i === 3) continue;
    const y = crest(x) - (i === 0 ? 6 : 0);
    ctx.save();
    ctx.translate(X(x), y);
    if (i === 2) ctx.rotate(0.45);
    paint(ctx, K, poly([[0, -12], [2.9, -4], [1.2, 1], [-1.2, 1], [-2.9, -4]]), { col: iron, box: [-2.9, -12, 2.9, 1], kind: 'cyl', axis: 'y', tex: MAT.iron, light: 1.4, ao: 0.3 });
    ctx.restore();
  }
  for (const y of [-34, -132]) paint(ctx, K, rrect(X(1) - 3.5, y - 3, 7, 6, 1), { col: iron, box: [X(1) - 3.5, y - 3, X(1) + 3.5, y + 3], kind: 'cyl', axis: 'x', tex: MAT.iron });
  // rust over the lot, worst where the wet sits
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = pattern(ctx, 'rust', 0.2, 17 + dir * 9, 30); ctx.globalAlpha = 0.95; ctx.fillRect(-34, -200, 68, 204);
  ctx.globalAlpha = 0.6; ctx.fillStyle = pattern(ctx, 'rust', 0.34, 50 + dir * 20, 4); ctx.fillRect(-34, -200, 68, 204);
  ctx.globalAlpha = 1;
  const g = ctx.createLinearGradient(0, -40, 0, 0); g.addColorStop(0, rgba(C.rust, 0)); g.addColorStop(1, rgba(C.rust, 0.5));
  ctx.fillStyle = g; ctx.fillRect(-34, -40, 68, 44);
  if (K.light.amb) { ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = rgba(K.light.shadowCol, 0.42); ctx.fillRect(-34, -200, 68, 204); }
  ctx.restore();
}

/** A padlock that means it, its middle at (0, 0). `chain`: the chain it holds, round the bars either side. */
export function padlock(ctx, K, chain) {
  const C = K.pal;
  if (chain) {
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { // links, alternately flat and edge on
      ctx.save();
      ctx.translate(s * (3 + i * 3.6), -13 - i * 1.3 + (i === 3 ? 1.6 : 0));
      ctx.rotate(-s * (0.3 - i * 0.05));
      const L = ellipse(0, 0, 2.9, i % 2 ? 0.9 : 1.9);
      strand(ctx, K, L, hour(K, mix(C.iron, C.rust, 0.35)), 1.2, { dark: hour(K, mix(C.ironDark, '#000000', 0.35)) });
      ctx.restore();
    }
  }
  const sh = new Path2D(); sh.moveTo(-5.6, -4); sh.lineTo(-5.6, -8); sh.bezierCurveTo(-5.6, -15.5, 5.6, -15.5, 5.6, -8); sh.lineTo(5.6, chain ? -4 : -7.6);
  strand(ctx, K, sh, hour(K, C.iron), 2.9, { dark: hour(K, darken(C.ironDark, 0.3)), light: hour(K, lighten(C.iron, 0.2)), cap: 'butt' });
  const P = new Path2D(); P.moveTo(-9, -5); P.lineTo(9, -5); P.bezierCurveTo(10.4, 1, 8.6, 8.6, 0, 11.4); P.bezierCurveTo(-8.6, 8.6, -10.4, 1, -9, -5); P.closePath();
  paint(ctx, K, P, {
    col: mix(C.brass, C.copper, 0.2), box: [-10, -5, 10, 11.4], kind: 'ball', tex: MAT.iron, gloss: 0.8, ao: 0.6, light: 1.3,
    detail: (c) => {
      c.globalAlpha = 0.5; c.fillStyle = pattern(c, 'rust', 0.16, 4, 6); c.fillRect(-11, -6, 22, 18); c.globalAlpha = 1;
      c.strokeStyle = rgba(K.light.shadowCol, 0.5); c.lineWidth = 0.8; c.beginPath(); c.arc(0, 1.4, 4.6, 0, TAU); c.stroke();
      c.fillStyle = '#120d10'; c.beginPath(); c.arc(0, 0.2, 1.8, 0, TAU); c.fill(); c.beginPath(); c.moveTo(-0.9, 0.6); c.lineTo(0.9, 0.6); c.lineTo(1.4, 5); c.lineTo(-1.4, 5); c.closePath(); c.fill();
    },
  });
}

// ---- the ward --------------------------------------------------------------------------------------------------

/** A strip of the ward: hanging veils of light, the full width of the way through. It repeats without a seam up its height. */
export const VEIL = Object.freeze({ half: 34, h: 160 });
export function veil(ctx, K, v) {
  const night = K.level.air.glow > 0;
  const { half, h } = VEIL;
  const cool = rgb(night ? '#a9d8ff' : '#f2fbff');
  const warm = rgb(night ? '#c9b6ff' : '#ffe9d2');
  const period = 8;
  const img = makeCanvas(half * 2, h);
  const c = img.getContext('2d');
  const px = c.createImageData(half * 2, h);
  for (let y = 0; y < h; y++) {
    const p = (y / h) * period;
    for (let i = 0; i < half * 2; i++) {
      // threads that hang nearly straight, wander a little, and thin out and gather again on the way up
      const x = i + 5 * vnoise(v * 9.1, p, 61 + v, 0, period);
      const m = vnoise(x * 0.09, p * 0.5, 63 + v, 0, period / 2);
      const thread = Math.max(0, vnoise(x * 0.32, p, 62 + v, 0, period) - 0.46) * 1.8;
      const u = (i + 0.5) / half - 1;
      const edge = Math.exp(-(((Math.abs(u) - 0.86) / 0.05) ** 2)); // brighter where it ends: this is how wide the wall is
      const col = m > 0.5 ? cool : warm;
      const o = (y * half * 2 + i) * 4;
      px.data[o] = col[0]; px.data[o + 1] = col[1]; px.data[o + 2] = col[2];
      px.data[o + 3] = 255 * Math.min(1, (1 - u * u) * (0.07 + thread * 0.52 * (0.35 + m)) + edge * (0.12 + 0.3 * m));
    }
  }
  c.putImageData(px, 0, 0);
  ctx.drawImage(img, -half, 0);
}
