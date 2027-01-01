// The painted world behind the camp: a quiet evening at the edge of the Barrowfields, with a tent, a fire, a cart and
// the bell tower a good way off; and the panorama on a mission's card. Both are painted once with the renderer's own
// painters (src/render/art), a few milliseconds a frame, and kept: screens share the one finished canvas.

import { h } from './dom.js';
import { letters } from './lettering.js';
import { inSlices, warmPaint } from '../render/item-icons.js';
import { FONT, flame, tube } from '../render/art/items-parts.js';
import { ITEM_ART } from '../render/art/items.js';
import * as props from '../render/art/props.js';
import { ROOF_TILE, WORKS_BELL, floorTile, gallows, glowcaps, lostThing, luggage, props as propsUp, roofTile, sockHeap } from '../render/art/cave.js';
import { TILE } from '../render/art/ground.js';
import { forge } from '../render/art/forge.js';
import { tunnelMouth } from '../render/art/tunnel.js';
import { CRANE_BELL, bellStock, cogHeap, crane, fixture, ladle, spareCrate, standingClock, worksFloor } from '../render/art/works.js';
import { ALARM_BELL, alarmFrame, banner, campFloor, cookfire, engine, patch, rack, smallTent, stakes, tally, tent as armyTent } from '../render/art/siege.js';
import { MAT, pattern } from '../render/art/tex.js';
import { ellipse, fold, glow, paint, poly, rrect, spline } from '../render/art/paint.js';
import { mix, rgb, rgba, lighten } from '../render/art/color.js';
import { clamp, fbm, rng, smooth, vnoise } from '../render/art/rand.js';
import { kitFor } from '../render/art/style.js';
import { skeleton } from '../render/art/skeleton.js';
import { ARMY, ARMY_ART, PIKEMAN } from '../render/army-art.js';
import { castle } from '../render/backdrop.js';
import { TILE as ROCK, paintRock } from '../render/cavern.js';
import { bake, castShadow, makeCanvas } from '../render/sprites.js';
import { CLOCKWORK, CLOCKWORK_ART, FOOTMAN } from '../render/clockwork-art.js';
import { MOB, WARREN, WARREN_ART } from '../render/warren-art.js';
import { TILE as HALL, paintWheel, paintWorks } from '../render/workshop.js';

const TAU = Math.PI * 2;
const { bell, blades, headstone, kettleHelm, pit } = props;

// ---- sky and hills, for any hour ---------------------------------------------------------------------------------

const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const screen3 = (a, b, t) => [a[0] + (255 - a[0]) * (b[0] / 255) * t, a[1] + (255 - a[1]) * (b[1] / 255) * t, a[2] + (255 - a[2]) * (b[2] / 255) * t];

/**
 * Jobs that paint a sky W wide down to `horizon`: a gradient warmed by the sun, heaped banks of cloud lit from its side,
 * thin high streaks. It is worked out for every third pixel and drawn up to size, which suits cloud.
 * `sky` is a level's sky (style.js); `banks` are [base, height, width of a heap, seed, how clear], in shares of the horizon.
 */
function skyJobs(ctx, W, horizon, sky, banks) {
  const q = 1 / 3;
  const w = Math.ceil(W * q);
  const hgt = Math.ceil(horizon * q);
  const small = makeCanvas(w, hgt);
  const c = small.getContext('2d');
  const img = c.createImageData(w, hgt);
  const [top, high, mid, low, lit, middle, dark] = [sky.top, sky.high, sky.mid, sky.low, sky.cloudLit, sky.cloudMid, sky.cloudDark].map(rgb);
  const sunC = rgb(sky.sun[2]);
  const sunX = sky.sun[0] * W;
  const sunY = sky.sun[1] * horizon;
  /** How deep in cloud a point is (0 or less: clear), and how high up its bank. */
  const cloud = (x, y) => {
    let best = -1;
    let up01 = 0.5;
    for (const [y0, tall, sx, seed, cov] of banks) {
      const base = y0 * horizon + 20 * (fbm(x / 300 + 1.3, 0.5, seed + 3, 2) - 0.5) + 12 * (fbm(x / 58 + 4.1, y / 90, seed + 4, 2) - 0.5);
      const up = base - y;
      if (up < -12) continue;
      const f = fbm(x / sx + seed * 0.71, 1.7, seed, 3);
      const cover = smooth(cov, cov + 0.05, f);
      if (cover <= 0.001) continue;
      const heads = 0.55 * Math.abs(2 * vnoise(x / 92 + 7, seed * 1.3, seed + 1) - 1) + 0.45 * Math.abs(2 * vnoise(x / 39 + 2, seed * 2.1, seed + 5) - 1);
      const t = tall * horizon * cover * (0.4 + 0.6 * smooth(cov, cov + 0.22, f)) * (0.3 + 0.7 * heads) + (Math.abs(2 * fbm(x / 28, y / 28, seed + 2, 2) - 1) - 0.35) * 14 * cover;
      const m = Math.min((up + 10) / 17, (t - up) / 20);
      if (m > best) { best = m; up01 = t > 1 ? clamp(up / t) : 0; }
    }
    return [best, up01];
  };
  const row = (j) => {
    const y = (j + 0.5) / q;
    const v = y / horizon;
    const clear = v < 0.35 ? lerp3(top, high, v / 0.35) : v < 0.72 ? lerp3(high, mid, (v - 0.35) / 0.37) : lerp3(mid, low, (v - 0.72) / 0.28);
    for (let i = 0; i < w; i++) {
      const x = (i + 0.5) / q;
      const ds = Math.hypot((x - sunX) / W, ((y - sunY) / horizon) * 0.62);
      let col = screen3(clear, sunC, sky.sun[3] * Math.exp(-(ds * ds) / 0.16));
      const [m, up01] = cloud(x, y);
      if (m > 0) {
        const n = Math.hypot(sunX - x, sunY - y) || 1;
        const [toward] = cloud(x + ((sunX - x) / n) * 20, y + ((sunY - y) / n) * 20);
        const l = clamp(0.36 + (m - Math.max(toward, -0.8)) * 0.3 + up01 * 0.14 + (fbm(x / 60, y / 40, 8, 2) - 0.5) * 0.3 - 0.3 * smooth(0.22, 0, up01));
        let cc = lerp3(dark, middle, smooth(0, 0.5, l));
        cc = lerp3(cc, lit, smooth(0.42, 0.92, l));
        cc = lerp3(cc, low, smooth(0.7, 1, v) * 0.5);
        col = lerp3(col, cc, smooth(0, 0.6, m) * 0.95);
      }
      const wisp = smooth(0.58, 0.82, fbm(x / 420, y / 46, 9, 3)) * 0.26 * smooth(0.7, 0.15, v);
      if (wisp > 0.003) col = lerp3(col, lerp3(lit, high, 0.5), wisp);
      const k = (j * w + i) * 4;
      img.data[k] = col[0]; img.data[k + 1] = col[1]; img.data[k + 2] = col[2]; img.data[k + 3] = 255;
    }
  };
  const jobs = [];
  for (let j = 0; j < hgt; j += 8) jobs.push(() => { for (let k = j; k < Math.min(hgt, j + 8); k++) row(k); });
  jobs.push(() => { c.putImageData(img, 0, 0); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(small, 0, 0, W, horizon); });
  return jobs;
}

/** The moon, thin at the limb that is turned from the sun. */
function moon(ctx, x, y, r, sky) {
  glow(ctx, x, y, r * 4, sky.moon.col, sky.moon.halo * 1.2);
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.clip();
  ctx.globalAlpha = sky.moon.amt;
  ctx.fillStyle = sky.moon.col; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  for (const [dx, dy, s, a] of [[-0.32, -0.3, 0.62, 0.6], [0.3, -0.12, 0.56, 0.5], [-0.14, 0.44, 0.6, 0.5], [0.5, 0.46, 0.36, 0.4]]) glow(ctx, x + dx * r, y + dy * r, s * r, '#8f96a8', a, 'source-over');
  const g = ctx.createLinearGradient(x - r, 0, x + r, 0); g.addColorStop(0.5, rgba(sky.high, 0)); g.addColorStop(1, rgba(sky.high, 0.6));
  ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
}

/** One line of hills: its slope, what stands on it, and the air lying at its foot. o: base, amp, scale, seed, col, haze, size. */
function hill(ctx, K, W, floor, o) {
  const L = K.light;
  const ridge = (x) => o.base - o.amp * fbm(x / o.scale + o.seed, o.seed * 0.37, o.seed, 4);
  const r = rng(o.seed * 101);
  const leaf = mix(mix(o.col, K.level.tree, 0.62), K.level.air.far, 0.3 * (1 - o.near));
  const leafLit = mix(leaf, mix(o.col, L.keyCol, 0.4), 0.5);
  const s = o.size;
  /** A mass of leaf at (x, y), `q` across: dark, with the side toward the sun picked out in dabs. */
  const clump = (x, y, q, flat) => {
    ctx.fillStyle = leaf; ctx.beginPath(); ctx.ellipse(x, y, q, q * flat, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = leafLit; ctx.beginPath();
    for (let i = 0; i < 4; i++) { const u = x + L.dir[0] * q * 0.42 + (r() - 0.5) * q; const v = y + L.dir[1] * q * 0.42 * flat + (r() - 0.5) * q * 0.7 * flat; const d = q * (0.09 + r() * 0.15); ctx.moveTo(u + d * 1.4, v); ctx.ellipse(u, v, d * 1.4, d * 0.8, 0, 0, TAU); }
    ctx.fill();
  };
  const tree = (x, y, big) => { for (let i = 0; i < 13; i++) { const a = r() * TAU; const d = Math.sqrt(r()) * big; clump(x + Math.cos(a) * d * 0.8, y - big * 0.5 + Math.sin(a) * d * 0.4, big * (0.16 + r() * 0.17), 0.9); } };
  // what stands on the skyline first, so that the hill covers its feet
  for (let x = r() * 120; x < W; x += (60 + r() * 190) * o.spread) {
    if (o.near < 0.3) { const t = 9 + r() * 9; ctx.fillStyle = leaf; ctx.beginPath(); ctx.ellipse(x, ridge(x) - t * 0.4, t * 0.13, t * 0.62, 0, 0, TAU); ctx.fill(); } else tree(x, ridge(x) + 3, s * (1 + r() * 0.9));
  }
  const P = new Path2D();
  P.moveTo(-10, floor);
  for (let x = -10; x <= W + 10; x += 8) P.lineTo(x, ridge(x));
  P.lineTo(W + 10, floor); P.closePath();
  const g = ctx.createLinearGradient(0, o.base - o.amp, 0, floor);
  g.addColorStop(0, mix(o.col, L.keyCol, 0.26 - o.near * 0.14)); g.addColorStop(0.35, o.col); g.addColorStop(1, mix(o.col, K.level.air.haze, 0.16));
  ctx.save();
  ctx.fillStyle = g; ctx.fill(P); ctx.clip(P);
  ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = 0.34; ctx.fillStyle = pattern(ctx, 'mottle', 1.6, o.seed * 31, 0); ctx.fillRect(0, o.base - o.amp, W, floor); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  // hedges run across the slope, and the stones of the far graveyard stand about on it
  for (let i = 0; i < W / (120 * o.spread); i++) {
    const x0 = r() * W; const y0 = ridge(x0) + 12 + r() * (floor - o.base) * 0.5; const n = 5 + Math.floor(r() * 9); const lean = (r() - 0.5) * 0.3;
    for (let k = 0; k < n; k++) { const q = s * (0.2 + r() * 0.13); clump(x0 + k * q * 1.6, y0 + k * q * 1.6 * lean, q, 0.8); }
  }
  ctx.fillStyle = mix(mix(o.col, L.shadowCol, 0.55), K.level.air.far, 0.25 * (1 - o.near));
  for (let i = 0; i < W / (46 * o.spread); i++) {
    const x = r() * W; const y = ridge(x) + 8 + r() * (floor - o.base) * 0.55; const q = s * (0.42 + o.near * 0.2);
    ctx.save(); ctx.translate(x, y); ctx.rotate((r() - 0.5) * 0.3); ctx.beginPath();
    if (r() < 0.45) { ctx.rect(-q * 0.13, -q, q * 0.26, q); ctx.rect(-q * 0.36, -q * 0.74, q * 0.72, q * 0.22); } else ctx.roundRect(-q * 0.3, -q * 0.8, q * 0.6, q * 0.85, [q * 0.3, q * 0.3, 0, 0]);
    ctx.fill(); ctx.restore();
  }
  ctx.restore();
  const z = ctx.createLinearGradient(0, o.base - o.amp * 0.5, 0, floor); z.addColorStop(0, rgba(K.level.air.haze, 0)); z.addColorStop(1, rgba(K.level.air.haze, o.haze));
  ctx.save(); ctx.fillStyle = z; ctx.fill(P); ctx.restore();
}

/** Paint something at (x, y), k times its size, sitting `air` deep (0..1) in the haze. */
function place(ctx, K, x, y, k, box, air, draw, foot = 0) {
  const S = k * ctx.getTransform().a;
  const s = bake(S, ...box, (c) => {
    draw(c);
    if (!(air > 0)) return;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = 'source-atop';
    c.fillStyle = rgba(mix(K.level.air.far, K.level.air.haze, 0.4), air);
    c.fillRect(0, 0, c.canvas.width, c.canvas.height);
  });
  ctx.save();
  ctx.translate(x, y); ctx.scale(k / S, k / S);
  if (foot > 0) { const sh = castShadow(s, S, K, foot); ctx.drawImage(sh.img, -sh.ox * sh.up, -sh.oy * sh.up, sh.w * sh.up, sh.h * sh.up); }
  ctx.drawImage(s.img, -s.ox, -s.oy);
  ctx.restore();
}

// ---- what stands in both pictures ----------------------------------------------------------------------------------

/** The bell tower with its bell mid-swing. A tower that comes without one (the game hangs its own) is given it here. */
function belltower(ctx, K) {
  props.tower(ctx, K);
  ctx.save();
  ctx.clip(props.belfryOpening());
  ctx.translate(...props.BELL_AT);
  ctx.rotate(0.3);
  props.bell(ctx, K);
  ctx.restore();
}

/** Two planks on a post with a word on each. Base of the post at (0, 0). */
function sign(ctx, K, first, second) {
  const C = K.pal;
  paint(ctx, K, poly([[-3.2, 3], [-2.8, -62], [2.8, -62], [3.2, 3]]), { col: C.woodOld, box: [-3.2, -62, 3.2, 3], kind: 'cyl', axis: 'y', tex: MAT.wood });
  ctx.save(); ctx.translate(0, -66); ctx.rotate(-0.07);
  paint(ctx, K, poly([[-35, -16.4], [-10, -17.6], [14, -16.8], [35, -17.4], [35.8, 3], [34.4, 17], [7, 17.6], [-18, 16.8], [-35, 17.5], [-35.9, -2]]), {
    col: mix(C.woodOld, C.woodDark, 0.4), box: [-36, -18, 36, 18], kind: 'flat', face: [-0.3, -0.3], tex: MAT.woodAcross, ao: 0.5, shade: 0.7,
    detail: (c) => {
      c.strokeStyle = rgba(K.light.shadowCol, 0.65); c.lineWidth = 0.9; c.beginPath(); c.moveTo(-36, -0.4); c.lineTo(36, 0.3); c.stroke();
      c.font = `900 12px ${FONT}`; c.textAlign = 'center';
      for (const [dx, col] of [[0.6, rgba(K.light.shadowCol, 0.6)], [0, mix(C.bone, C.woodOld, 0.1)]]) { c.fillStyle = col; c.fillText(first, dx, -4 + dx); c.fillText(second, dx, 12.4 + dx); }
      c.globalAlpha = 0.4; c.fillStyle = pattern(c, 'grime', 0.3, 5, 5); c.fillRect(-36, -18, 72, 36);
    },
  });
  ctx.restore();
}

// ---- the camp ------------------------------------------------------------------------------------------------------

const W = 1280;
const H = 720;

/** The afternoon's light an hour later: lower, warmer, and everything a little further into shade. */
function eveningKit() {
  const { K } = kitFor();
  const sky = {
    top: '#41598a', high: '#8c93ad', mid: '#e2ab8a', low: '#f6cf98', sun: [-0.04, 0.95, '#ffc987', 0.5],
    cloudLit: '#ffdcb2', cloudMid: '#c9999a', cloudDark: '#746f98', moon: { col: '#f6edd6', amt: 0.85, halo: 0.2 },
  };
  return { ...K, light: { ...K.light, amb: '#e9d6d8', keyCol: '#ffdca6', shadowAmt: 0.66 }, level: { ...K.level, sky, hills: ['#7f8f90', '#64785a', '#4f6641'] } };
}

/** A ridge tent, front open, a lamp lit inside. Its front pole stands at (0, 0). */
function tent(ctx, K) {
  const C = K.pal;
  const cloth = mix(C.linen, '#a99468', 0.3);
  // guy ropes and pegs
  for (const [x0, y0, x1, y1] of [[0, -158, -118, 12], [168, -146, 268, -4]]) { ctx.strokeStyle = rgba(mix(C.linen, K.light.shadowCol, 0.35), 0.95); ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + 8, x1, y1); ctx.stroke(); paint(ctx, K, poly([[x1 - 3, y1 - 9], [x1 + 3, y1 - 8], [x1 + 1, y1 + 6]]), { col: C.wood, box: [x1 - 3, y1 - 9, x1 + 3, y1 + 6], kind: 'cyl', axis: 'y', tex: MAT.wood }); }
  // the long side, sagging between its poles
  const side = new Path2D();
  side.moveTo(0, -158); side.quadraticCurveTo(84, -140, 168, -148); side.lineTo(226, -16); side.quadraticCurveTo(150, 2, 84, 4); side.closePath();
  paint(ctx, K, side, {
    col: cloth, box: [0, -160, 226, 4], kind: 'flat', face: [0.5, -0.5], tex: MAT.linen, texUnit: 2.4, ao: 0.3, shade: 1.1,
    detail: (c) => {
      for (const p of [[[34, -148], [70, -80], [112, 2]], [[84, -142], [130, -76], [160, -4]], [[130, -142], [170, -80], [196, -12]]]) { fold(c, K, p, 2.2, 0.4); }
      c.globalAlpha = 0.7; c.fillStyle = pattern(c, 'grime', 0.9, 3, 9); c.fillRect(0, -160, 230, 170); c.globalAlpha = 1;
      const m = c.createLinearGradient(0, -46, 0, 6); m.addColorStop(0, rgba(C.moss, 0)); m.addColorStop(1, rgba(mix(C.soil, C.moss, 0.5), 0.75)); c.fillStyle = m; c.fillRect(0, -46, 230, 54);
    },
  });
  const patch = (P, box, col) => { paint(ctx, K, P, { col, box, kind: 'soft', tex: MAT.wool, texUnit: 2, ao: 0.2 }); ctx.save(); ctx.setLineDash([4, 3.4]); ctx.strokeStyle = rgba(C.linen, 0.9); ctx.lineWidth = 1.4; ctx.stroke(P); ctx.restore(); };
  patch(poly([[96, -104], [130, -108], [142, -76], [106, -70]]), [96, -108, 142, -70], C.woolRed);
  patch(poly([[150, -46], [176, -52], [186, -28], [160, -22]]), [150, -52, 186, -22], C.felt);
  // inside: somebody has left the lamp on
  const mouth = poly([[0, -152], [-78, 8], [84, 6]]);
  ctx.save();
  ctx.fillStyle = '#2a1712'; ctx.fill(mouth); ctx.clip(mouth);
  glow(ctx, 6, -52, 120, '#ffb45a', 0.95); glow(ctx, 6, -56, 40, '#ffe9b0', 0.9);
  ctx.fillStyle = 'rgba(40,20,16,0.85)'; ctx.beginPath(); ctx.ellipse(10, 6, 74, 17, 0, 0, TAU); ctx.fill(); // a bedroll
  paint(ctx, K, rrect(-34, -17, 86, 22, 11), { col: C.plum, box: [-34, -17, 52, 5], kind: 'cyl', axis: 'x', tex: MAT.wool, texUnit: 2, ao: 0.5 });
  ctx.strokeStyle = '#3a2418'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(6, -140); ctx.lineTo(6, -72); ctx.stroke();
  paint(ctx, K, rrect(-1, -72, 14, 22, 3), { col: '#ffd88a', box: [-1, -72, 13, -50], kind: 'cyl', axis: 'y', ao: 0.2, light: 1.6 });
  ctx.fillStyle = C.ironDark; ctx.fillRect(-2, -74, 16, 4); ctx.fillRect(-2, -52, 16, 4);
  ctx.restore();
  // the flaps, tied back
  for (const [P, box, f] of [
    [spline([[0, -158, 0.1], [-44, -76, 0.3], [-82, 10, 0.1], [-52, 8, 0.2], [-40, -30], [-14, -96]], true, 0.5), [-82, -158, 0, 10], -0.6],
    [spline([[0, -158, 0.1], [44, -76, 0.3], [86, 8, 0.1], [62, 8, 0.2], [50, -34], [18, -100]], true, 0.5), [0, -158, 86, 8], 0.4],
  ]) paint(ctx, K, P, { col: lighten(cloth, 0.06), box, kind: 'flat', face: [f, -0.4], tex: MAT.linen, texUnit: 2.4, ao: 0.4, detail: (c) => { c.globalAlpha = 0.6; c.fillStyle = pattern(c, 'grime', 0.8, f * 40, 4); c.fillRect(-90, -160, 180, 172); c.globalAlpha = 1; } });
  // crossed poles
  for (const [a, b] of [[-10, 9], [9, -9]]) { ctx.lineCap = 'round'; ctx.strokeStyle = mix(C.woodDark, K.light.shadowCol, 0.4); ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(a, -178); ctx.lineTo(b, -146); ctx.stroke(); ctx.strokeStyle = C.wood; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(a - 0.8, -178); ctx.lineTo(b - 0.8, -146); ctx.stroke(); }
}

/** The fire, with the kettle on. It is the same kettle. Centre of the fire on the ground at (0, 0). */
function campfire(ctx, K) {
  const C = K.pal;
  const legs = [[-46, 6, 6, -132], [44, 9, -5, -132], [4, -14, 0, -134]];
  for (const [x0, y0, x1, y1] of legs) tube(ctx, K, [[x0, y0], [(x0 + x1) / 2 + 2, (y0 + y1) / 2], [x1, y1]], () => 5, C.woodOld, {});
  ctx.strokeStyle = C.ironDark; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -128); ctx.lineTo(0, -92); ctx.stroke();
  for (const [x, y, a] of [[-16, 0, 0.35], [15, 1, -0.4], [0, 4, 0.02]]) { ctx.save(); ctx.translate(x, y); ctx.rotate(a); paint(ctx, K, rrect(-27, -5, 54, 10, 4), { col: '#4a3226', box: [-27, -5, 27, 5], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, texUnit: 1.6, ao: 0.5, over: (c) => { const g = c.createLinearGradient(-27, 0, 27, 0); g.addColorStop(0.2, 'rgba(255,120,30,0)'); g.addColorStop(0.5, 'rgba(255,140,40,0.75)'); g.addColorStop(0.8, 'rgba(255,120,30,0)'); c.fillStyle = g; c.fillRect(-27, -5, 54, 10); } }); ctx.restore(); }
  flame(ctx, -9, 0, 38, -3); flame(ctx, 11, 1, 34, 4); flame(ctx, 1, 3, 50, 1);
  ctx.save(); ctx.translate(0, -64); ctx.scale(1.1, 1.1); kettleHelm(ctx, K); ctx.restore();
  const r = rng(12);
  for (let i = 0; i < 11; i++) { const a = (i / 11) * TAU + 0.2; const x = Math.cos(a) * 42; const y = 5 + Math.sin(a) * 11; const q = 7 + r() * 4; paint(ctx, K, ellipse(x, y, q, q * 0.72, r() * 0.6), { col: mix(C.stoneDark, '#2a2024', 0.25 + r() * 0.2), box: [x - q, y - q, x + q, y + q], kind: 'ball', tex: MAT.stone, ao: 0.6 }); }
}

/** A handcart with a bell in it: they are proud of that one. The wheel touches the ground at (0, 0). */
function cart(ctx, K) {
  const C = K.pal;
  const plank = (P, box, o = {}) => paint(ctx, K, P, { col: C.woodOld, box, kind: 'flat', face: [-0.4, -0.2], tex: MAT.woodAcross, texUnit: 1.8, ao: 0.4, ...o });
  // handles, and a leg to stand on
  for (const dy of [0, 7]) { ctx.save(); ctx.translate(0, dy); tube(ctx, K, [[-60, -46], [-110, -40], [-152, -26]], () => 6, C.wood, {}); ctx.restore(); }
  plank(poly([[-82, -42], [-74, -42], [-76, 6], [-84, 6]]), [-84, -42, -74, 6], { kind: 'cyl', axis: 'y', tex: MAT.wood });
  // the bell, on its side in the straw with its mouth toward us, cracked right through
  ctx.save(); ctx.translate(2, -84); ctx.rotate(-1.2);
  const bronze = mix(C.brass, C.copper, 0.35);
  paint(ctx, K, rrect(-9, 40, 18, 17, 7), { col: C.ironDark, box: [-9, 40, 9, 57], kind: 'cyl', axis: 'y', tex: MAT.iron, texUnit: 1.6, gloss: 0.6 });
  const bell = new Path2D(); bell.moveTo(-15, 43); bell.bezierCurveTo(-37, 36, -30, -8, -51, -36); bell.quadraticCurveTo(0, -58, 51, -36); bell.bezierCurveTo(30, -8, 37, 36, 15, 43); bell.quadraticCurveTo(0, 48, -15, 43); bell.closePath();
  paint(ctx, K, bell, {
    col: bronze, box: [-51, -48, 51, 46], kind: 'cyl', axis: 'y', tex: MAT.iron, texUnit: 1.8, gloss: 0.9, ao: 0.5, light: 1.3,
    detail: (c) => {
      c.globalAlpha = 0.85; c.fillStyle = pattern(c, 'lichen', 0.5, 5, 2); c.fillRect(-54, -54, 110, 104); c.globalAlpha = 1;
      for (const [y, bow] of [[28, 6], [-18, -9], [-24, -10]]) { c.strokeStyle = rgba(K.light.shadowCol, 0.65); c.lineWidth = 2; c.beginPath(); c.moveTo(-54, y); c.quadraticCurveTo(0, y + bow, 54, y); c.stroke(); c.strokeStyle = rgba(K.light.keyCol, 0.35); c.lineWidth = 1; c.beginPath(); c.moveTo(-54, y + 2); c.quadraticCurveTo(0, y + bow + 2, 54, y + 2); c.stroke(); }
    },
  });
  // the mouth: its lip, the dark inside, and the clapper, which has nothing to say
  paint(ctx, K, ellipse(0, -37, 51.5, 17), { col: lighten(bronze, 0.1), box: [-51.5, -54, 51.5, -20], kind: 'soft', tex: MAT.tin, texUnit: 1.6, gloss: 0.8, ao: 0.2, light: 1.3 });
  const inside = ellipse(0, -36.4, 44, 12.4);
  ctx.save(); ctx.fillStyle = '#1a1012'; ctx.fill(inside); ctx.clip(inside);
  const far = ctx.createLinearGradient(0, -50, 0, -24); far.addColorStop(0, 'rgba(150,96,48,0.75)'); far.addColorStop(0.6, 'rgba(60,34,24,0.3)'); far.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = far; ctx.fillRect(-46, -50, 92, 28);
  paint(ctx, K, ellipse(9, -38, 8.6, 8.6), { col: C.ironDark, box: [0.4, -46.6, 17.6, -29.4], kind: 'ball', tex: MAT.iron, gloss: 0.8, ao: 0.6 });
  ctx.restore();
  ctx.strokeStyle = '#150d0d'; ctx.lineWidth = 3.4; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(21, -23); ctx.lineTo(27, -9); ctx.lineTo(15, 2); ctx.lineTo(23, 14); ctx.lineTo(16, 29); ctx.stroke();
  ctx.strokeStyle = rgba(K.light.keyCol, 0.5); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(23.4, -23); ctx.lineTo(29.4, -9); ctx.lineTo(17.4, 2); ctx.lineTo(25.4, 14); ctx.lineTo(18.4, 29); ctx.stroke();
  ctx.restore();
  // the box
  plank(poly([[-86, -62], [92, -70], [90, -30], [-80, -26]]), [-86, -70, 92, -26], { detail: (c) => { c.strokeStyle = rgba(K.light.shadowCol, 0.7); c.lineWidth = 1.6; for (const y of [-54, -41]) { c.beginPath(); c.moveTo(-88, y + 2); c.lineTo(94, y - 5); c.stroke(); } c.globalAlpha = 0.7; c.fillStyle = pattern(c, 'grime', 0.7, 6, 6); c.fillRect(-90, -72, 184, 50); } });
  const r = rng(7);
  ctx.lineCap = 'round'; for (let i = 0; i < 70; i++) { const x = -80 + r() * 164; ctx.strokeStyle = rgba(r() < 0.5 ? '#b89a54' : '#dcc27c', 0.95); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(x, -64 - x * 0.04); ctx.quadraticCurveTo(x + (r() - 0.5) * 12, -72, x + (r() - 0.5) * 26, -70 + r() * 16); ctx.stroke(); }
  for (const x of [-72, 4, 78]) plank(poly([[x - 5, -72], [x + 5, -72], [x + 5, -24], [x - 5, -24]]), [x - 5, -72, x + 5, -24], { col: C.woodDark, kind: 'cyl', axis: 'y', tex: MAT.wood });
  // the wheel
  ctx.save(); ctx.translate(8, -34);
  const ring = new Path2D(); ring.arc(0, 0, 38, 0, TAU); ring.arc(0, 0, 29, 0, TAU, true);
  for (let i = 0; i < 9; i++) { ctx.save(); ctx.rotate((i / 9) * TAU); paint(ctx, K, rrect(-2.6, -31, 5.2, 28, 1), { col: C.wood, box: [-2.6, -31, 2.6, -3], kind: 'cyl', axis: 'y', tex: MAT.wood, ao: 0.4 }); ctx.restore(); }
  paint(ctx, K, ring, { col: C.woodOld, box: [-38, -38, 38, 38], kind: 'ball', tex: MAT.wood, texUnit: 1.6, ao: 0.2 });
  ctx.lineWidth = 3; ctx.strokeStyle = C.ironDark; ctx.beginPath(); ctx.arc(0, 0, 38, 0, TAU); ctx.stroke(); ctx.lineWidth = 1; ctx.strokeStyle = rgba(K.light.keyCol, 0.6); ctx.beginPath(); ctx.arc(0, 0, 38.6, 3.3, 5.2); ctx.stroke();
  paint(ctx, K, ellipse(0, 0, 8, 8), { col: C.woodDark, box: [-8, -8, 8, 8], kind: 'ball', tex: MAT.wood, ao: 0.6 });
  ctx.restore();
}

function campJobs(ctx) {
  const K = eveningKit();
  const C = K.pal;
  const { sky, hills } = K.level;
  const FIELD = 566; // where the near grass begins
  const stand = (x, y, k, box, air, draw, foot) => () => place(ctx, K, x, y, k, box, air, draw, foot);
  const stone = (x, y, k, o) => stand(x, y, k, [-34, -90, 42, 4], 0.14, (c) => headstone(c, K, o), 16);
  return [
    ...skyJobs(ctx, W, 520, sky, [[0.27, 0.2, 340, 11, 0.47], [0.62, 0.3, 400, 23, 0.43], [0.83, 0.13, 300, 41, 0.47]]),
    () => {
      const r = rng(5);
      for (let i = 0; i < 46; i++) { const y = r() * 190; ctx.fillStyle = `rgba(255,250,235,${(0.75 * (1 - y / 200) * (0.4 + r() * 0.6)).toFixed(2)})`; ctx.beginPath(); ctx.arc(r() * W, y, 0.5 + r() * 0.8, 0, TAU); ctx.fill(); }
      moon(ctx, 1164, 196, 34, sky);
      hill(ctx, K, W, H, { base: 486, amp: 70, scale: 420, seed: 7, col: mix(hills[0], K.level.air.far, 0.5), haze: 0.34, near: 0.1, size: 12, spread: 1 });
    },
    () => hill(ctx, K, W, H, { base: 528, amp: 84, scale: 330, seed: 13, col: hills[0], haze: 0.26, near: 0.4, size: 15, spread: 1.1 }),
    stand(1010, 512, 0.5, [-62, -505, 62, 4], 0.3, (c) => belltower(c, K)),
    () => hill(ctx, K, W, H, { base: 566, amp: 72, scale: 300, seed: 29, col: hills[1], haze: 0.16, near: 0.7, size: 19, spread: 1.3 }),
    () => { // the field they have camped in, running up to our feet
      const P = new Path2D(); P.moveTo(-10, H + 10); for (let x = -10; x <= W + 10; x += 20) P.lineTo(x, FIELD + 12 * Math.sin(x / 210 + 1) + 5 * Math.sin(x / 71)); P.lineTo(W + 10, H + 10); P.closePath();
      paint(ctx, K, P, { col: mix(C.grass, C.grassDark, 0.5), box: [0, FIELD - 20, W, H], kind: 'flat', face: [0, -1], tex: [['mottle', 1.5, 'overlay', 0.5], ['fiber', 0.6, 'overlay', 0.45], ['grain', 0.5, 'overlay', 0.3]], ao: 0, rim: false, shade: 0.7 });
      const g = ctx.createLinearGradient(0, FIELD, 0, H); g.addColorStop(0, rgba(K.light.keyCol, 0.16)); g.addColorStop(0.3, rgba(K.light.keyCol, 0)); ctx.fillStyle = g; ctx.fillRect(0, FIELD - 10, W, H);
      const d = ctx.createLinearGradient(0, FIELD + 20, 0, H); d.addColorStop(0, 'rgba(26,22,44,0)'); d.addColorStop(1, 'rgba(26,22,44,0.55)'); ctx.fillStyle = d; ctx.fillRect(0, FIELD, W, H);
    },
    stone(904, 588, 0.66, { w: 44, h: 72, seed: 4, tilt: -0.05 }), stone(1062, 580, 0.6, { kind: 'cross', w: 44, h: 76, seed: 8, tilt: 0.09 }), stone(446, 584, 0.62, { w: 40, h: 66, seed: 12, tilt: 0.06 }), stone(778, 582, 0.54, { kind: 'point', w: 36, h: 70, seed: 15, tilt: -0.03 }),
    () => { for (let i = 0; i < 9; i++) { const y = FIELD + 10 + i * i * 2.1; blades(ctx, K, 0, W, y, { seed: 40 + i, h: 5 + i * 1.5, density: 0.42 - i * 0.02 }); } },
    // where the feet have been: bare earth from the tent to the fire
    () => { ctx.save(); ctx.globalAlpha = 0.6; ctx.fillStyle = C.soil; for (const [x, y, rx, ry] of [[270, 654, 116, 17], [160, 634, 80, 11], [1090, 658, 120, 13]]) { const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, rgba(C.soil, 0.9)); g.addColorStop(0.6, rgba(C.soil, 0.5)); g.addColorStop(1, rgba(C.soil, 0)); ctx.save(); ctx.translate(x, y); ctx.scale(rx, ry); ctx.fillStyle = g; ctx.fillRect(-1, -1, 2, 2); ctx.restore(); } ctx.restore(); },
    stand(128, 628, 1.05, [-130, -186, 280, 26], 0, (c) => tent(c, K), 90),
    stand(1128, 654, 1.08, [-160, -150, 110, 12], 0, (c) => cart(c, K), 50),
    stand(996, 640, 1.18, [-44, -92, 44, 6], 0, (c) => sign(c, K, 'DO NOT', 'RING'), 10),
    stand(1232, 668, 1.35, [-34, -34, 34, 34], 0, (c) => { c.translate(0, -28); ITEM_ART.powderkeg(c, K); }, 18),
    () => glow(ctx, 290, 660, 420, '#ff9a42', 0.55, 'screen', 0.34), // what the fire does to the grass
    stand(290, 664, 1.02, [-64, -140, 64, 24], 0, (c) => campfire(c, K), 44),
    () => {
      glow(ctx, 290, 630, 250, '#ffa552', 0.42); glow(ctx, 290, 636, 90, '#ffd28a', 0.4);
      const r = rng(77);
      for (let i = 0; i < 26; i++) { const t = r(); ctx.fillStyle = rgba(t < 0.5 ? '#ffc46a' : '#ff8f3a', 0.9 - t * 0.7); ctx.beginPath(); ctx.arc(290 + (r() - 0.5) * (30 + t * 110), 600 - t * 210, 1.5 - t * 0.8, 0, TAU); ctx.fill(); }
      for (let i = 0; i < 9; i++) glow(ctx, 294 + Math.sin(i * 0.8) * (6 + i * 4) + i * 7, 520 - i * 38, 20 + i * 7, '#c9c0cc', 0.17 - i * 0.012, 'source-over'); // smoke
      blades(ctx, K, 0, W, 722, { seed: 91, h: 26, density: 0.5 });
      const v = ctx.createRadialGradient(W / 2, H * 0.42, H * 0.5, W / 2, H * 0.5, W * 0.72); v.addColorStop(0, 'rgba(28,18,44,0)'); v.addColorStop(1, 'rgba(28,18,44,0.5)'); ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
    },
  ];
}

/** Paint a canvas over the next few frames, `S` pixels to a unit; it is shown (ui.css) once all of it is there. */
function paintInto(canvas, S, jobsFor) {
  const ctx = canvas.getContext('2d');
  ctx.scale(S, S);
  warmPaint();
  letters().then(() => inSlices(...jobsFor(ctx), () => canvas.classList.add('bb-is-painted')));
}

let camp = null; // the one canvas, moved from screen to screen

/** The world behind a screen: covers it, cropped from the top or the sides as the window's shape demands. */
export function backdrop() {
  if (!camp) {
    camp = h('canvas', { 'aria-hidden': 'true' });
    const S = clamp((window.innerWidth * (window.devicePixelRatio || 1)) / W, 1, 1.5);
    camp.width = Math.round(W * S);
    camp.height = Math.round(H * S);
    paintInto(camp, S, campJobs);
  }
  return h('div', { class: 'bb-backdrop', 'aria-hidden': 'true' }, camp);
}

// ---- a mission's picture ---------------------------------------------------------------------------------------------

const PW = 2400; // a long strip: the frame shows its middle, and more of the field the wider it is
const PH = 300;
const FLOOR = 264;
const PK = 0.78; // how large the world stands in it

function missionJobs(ctx, light) {
  const { K, KF } = kitFor(light);
  const C = K.pal;
  const { sky, hills } = K.level;
  const stand = (x, k, box, draw, foot) => () => place(ctx, K, PW / 2 + x, FLOOR, PK * k, box, 0, draw, foot);
  const stone = (x, o) => stand(x, 1, [-34, -90, 42, 4], (c) => headstone(c, K, o), 18);
  const walker = (x, pose, o, left = true) => stand(x, 1, [-46, -92, 46, 6], (c) => { if (!left) c.scale(-1, 1); skeleton(c, KF, pose, o); }, 14);
  const club = (seed, more) => ({ weapon: 'club', rag: '#6f4a3c', seed, ...more });
  return [
    ...skyJobs(ctx, PW, 250, sky, [[0.36, 0.26, 420, 5, 0.46], [0.8, 0.42, 380, 23, 0.44]]),
    () => { moon(ctx, PW / 2 + 330, 52, 20, sky); hill(ctx, K, PW, PH, { base: 214, amp: 46, scale: 420, seed: 7, col: mix(hills[0], K.level.air.far, 0.55), haze: 0.3, near: 0.1, size: 8, spread: 0.9 }); },
    () => hill(ctx, K, PW, PH, { base: 236, amp: 46, scale: 300, seed: 13, col: hills[0], haze: 0.22, near: 0.4, size: 9, spread: 0.9 }),
    () => hill(ctx, K, PW, PH, { base: 254, amp: 36, scale: 260, seed: 29, col: hills[1], haze: 0.14, near: 0.7, size: 11, spread: 1.1 }),
    stand(10, 0.66, [-62, -505, 62, 4], (c) => belltower(c, K), 40),
    stone(-120, { w: 44, h: 76, seed: 3, tilt: -0.04 }), stone(-372, { kind: 'cross', w: 44, h: 78, seed: 8, tilt: 0.05 }), stone(176, { w: 60, h: 100, seed: 6, text: 'BRB', px: 23, tilt: 0.02 }), stone(520, { kind: 'point', w: 40, h: 78, seed: 15 }), stone(-600, { w: 42, h: 70, seed: 21, tilt: 0.05 }), stone(740, { kind: 'cross', w: 46, h: 80, seed: 25, tilt: -0.05 }), stone(-860, { w: 40, h: 74, seed: 31 }), stone(980, { w: 44, h: 70, seed: 35, tilt: 0.04 }),
    () => { // the ground, cut through: turf over earth
      paint(ctx, K, rrect(-4, FLOOR + 16, PW + 8, 30, 0), { col: C.soil, box: [0, FLOOR + 16, PW, PH], kind: 'flat', face: [0, -0.2], tex: MAT.earth, texUnit: 0.5, ao: 0, rim: false });
      const r = rng(3);
      const lip = [[-4, FLOOR], [PW + 4, FLOOR]]; for (let x = PW + 4; x >= -4; x -= 7) lip.push([x, FLOOR + 20 + (r() - 0.5) * 3.4]);
      paint(ctx, K, poly(lip), { col: mix(C.grass, C.grassDark, 0.35), box: [0, FLOOR, PW, FLOOR + 21], kind: 'flat', face: [0, -1], tex: [['fiber', 0.28, 'overlay', 0.6], ['mottle', 0.6, 'overlay', 0.5]], ao: 0, rim: false, shade: 0.6 });
      const g = ctx.createLinearGradient(0, FLOOR + 8, 0, FLOOR + 20); g.addColorStop(0, rgba(K.light.shadowCol, 0)); g.addColorStop(1, rgba(K.light.shadowCol, 0.45)); ctx.fillStyle = g; ctx.fillRect(0, FLOOR + 8, PW, 12);
      blades(ctx, K, 0, PW, FLOOR, { seed: 8, h: 5, density: 1.2 });
    },
    ...[[-246, 9], [270, 14], [-730, 4]].map(([x, seed]) => stand(x, 1, [-60, -60, 60, 26], (c) => {
      pit(c, K);
      // somebody on the way out, as far as the near rim lets him be seen
      const seen = new Path2D(); seen.rect(-60, -70, 120, 78); seen.ellipse(0, 6, 45, 10.4, 0, 0, Math.PI); c.clip(seen);
      c.translate(4, 11);
      skeleton(c, KF, 'climb', { sunk: 19, seed, gap: true });
    })),
    walker(-66, 'swing', club(5, { hat: 'pan' })), walker(-168, 'lurch', club(9)), walker(78, 'lurch', club(3)), walker(214, 'swing', club(17, { hat: 'pan' }), false), walker(360, 'lurch', club(11), false), walker(410, 'swing', club(19), false), walker(-420, 'lurch', club(23, { hat: 'pan' })), walker(-480, 'swing', club(27)), walker(640, 'swing', club(33)), walker(840, 'lurch', club(37, { hat: 'pan' }), false), walker(-960, 'lurch', club(41)),
    stand(-306, 1.05, [-44, -92, 44, 6], (c) => sign(c, K, 'MIND THE', 'GRAVE'), 8),
  ];
}

/** The same for Deepwarren: the caves behind it, the bell they ring the shift with, and some of the shift. */
function deepJobs(ctx, light) {
  const kit = kitFor(light);
  const { K } = kit;
  const far = 0.5; // how large the caves stand in it
  const stand = (x, k, box, draw, foot) => () => place(ctx, K, PW / 2 + x, FLOOR, PK * k, box, 0, draw, foot);
  const folk = (x, which, frame, left = true) => { const art = WARREN_ART[which]; const [x0, y0, x1, y1] = art.box; return stand(x, 1, left ? art.box : [-x1, y0, -x0, y1], (c) => { if (!left) c.scale(-1, 1); art.draw(c, frame, 0, kit); }, 14); };
  const caves = [];
  for (let li = 0; li < 3; li++) for (let i = 0; i * ROCK * far < PW; i++) caves.push(() => { ctx.save(); ctx.beginPath(); ctx.rect(i * ROCK * far, 0, ROCK * far + 1, PH); ctx.clip(); ctx.scale(far, far); ctx.translate(0, -36); paintRock(ctx, kit, li, 63, i); ctx.restore(); });
  /** Pieces of the ground or the roof, end to end: each fades in over the one before it (art/ground.js), so each is baked by itself. */
  const along = (T, y, draw) => { const all = []; for (let i = 0; i * T.step * PK < PW; i++) all.push(() => place(ctx, K, i * T.step * PK, y, PK, [-T.seam, -T.up, T.step, T.down], 0, (c) => draw(c, K, i % T.kinds))); return all; };
  const [run, climb] = [MOB.RUN, MOB.CLIMB];
  return [
    () => { ctx.fillStyle = mix(K.level.cave.back, K.level.cave.rock[0], 0.35); ctx.fillRect(0, 0, PW, PH); },
    ...caves,
    ...along(ROOF_TILE, 14, roofTile),
    stand(-600, 1, [-64, -190, 64, 6], (c) => propsUp(c, K, 170, 3), 14), stand(620, 1, [-64, -190, 64, 6], (c) => propsUp(c, K, 160, 2), 14),
    stand(10, 0.8, [-100, -330, 100, 8], (c) => { gallows(c, K); c.translate(WORKS_BELL[0], WORKS_BELL[1] - 34); c.scale(1.7, 1.7); bell(c, K); }, 30),
    ...along(TILE, FLOOR, floorTile),
    stand(400, 1, [-8, -150, 130, 6], (c) => luggage(c, K, 120, 140, 4), 0), stand(-520, 1, [-8, -100, 170, 6], (c) => luggage(c, K, 150, 90, 7), 0),
    stand(-250, 1, [-66, -82, 66, 12], (c) => tunnelMouth(c, K, 0, 'OUT'), 20), stand(230, 1, [-66, -82, 66, 12], (c) => tunnelMouth(c, K, 0, 'STAFF'), 20),
    stand(150, 1, [-44, -86, 44, 6], (c) => glowcaps(c, K, 1), 8), stand(-370, 1, [-44, -86, 44, 6], (c) => glowcaps(c, K, 2), 8), stand(-135, 1, [-40, -122, 40, 6], (c) => lostThing(c, K, 0), 10), stand(330, 1, [-40, -122, 40, 6], (c) => lostThing(c, K, 2), 8), stand(760, 1, [-80, -80, 80, 6], (c) => sockHeap(c, K, 60, 3), 10),
    folk(-60, WARREN.MOB[0], run + 1), folk(-185, WARREN.TEA, 2), folk(85, WARREN.MOB[1], run + 5, false), folk(180, WARREN.TALLY, 3, false), folk(290, WARREN.MOB[2], run + 3, false), folk(-320, WARREN.SLINGER, 4), folk(-440, WARREN.BOILER, 2), folk(560, WARREN.MOB[3], run + 6, false), folk(-760, WARREN.MOB[1], run + 2), folk(860, WARREN.MOVER, 2), folk(-980, WARREN.MOB[3], run + 4),
    () => place(ctx, K, PW / 2 + 400 * 1 - 10, FLOOR - 52, PK, WARREN_ART[WARREN.MOB[3]].box, 0, (c) => WARREN_ART[WARREN.MOB[3]].draw(c, climb, 0, kit)),
  ];
}

/** And for the Foundry: the hall, the last bell of the batch, the long table, and the staff on their way to say good evening. */
function worksJobs(ctx, light) {
  const kit = kitFor(light);
  const { K } = kit;
  const far = 0.5; // how large the hall stands in it
  const stand = (x, k, box, draw, foot) => () => place(ctx, K, PW / 2 + x, FLOOR, PK * k, box, 0, draw, foot);
  const host = (x, which, frame, left = true, up = 0) => { const art = CLOCKWORK_ART[which]; const [x0, y0, x1, y1] = art.box; const draw = (c) => { if (!left) c.scale(-1, 1); art.draw(c, frame, 0, kit); }; return () => place(ctx, K, PW / 2 + x, FLOOR - up * PK, PK, left ? art.box : [-x1, y0, -x0, y1], 0, draw, up ? 0 : 14); };
  const hall = [];
  const wheel = (x, y, R, n) => () => { ctx.save(); ctx.translate(x, y); ctx.scale(far, far); paintWheel(ctx, kit, R, n); ctx.restore(); };
  for (let li = 0; li < 3; li++) {
    for (let i = 0; i * HALL * far < PW; i++) hall.push(() => { ctx.save(); ctx.beginPath(); ctx.rect(i * HALL * far, 0, HALL * far + 1, PH); ctx.clip(); ctx.scale(far, far); ctx.translate(0, -36); paintWorks(ctx, kit, li, 104, i); ctx.restore(); });
    if (li === 0) hall.push(wheel(PW * 0.2, 104, 92, 25), wheel(PW * 0.2 + 76, 148, 62, 17), wheel(PW * 0.72, 92, 78, 21));
  }
  const floor = []; for (let i = 0; i * TILE.step * PK < PW; i++) floor.push(() => place(ctx, K, i * TILE.step * PK, FLOOR, PK, [-TILE.seam, -TILE.up, TILE.step, TILE.down], 0, (c) => worksFloor(c, K, i % TILE.kinds)));
  const [run, up] = [FOOTMAN.RUN, FOOTMAN.IDLE];
  return [
    ...hall,
    stand(10, 0.8, [-100, -330, 100, 8], (c) => { crane(c, K); c.translate(CRANE_BELL[0], CRANE_BELL[1] - 34); c.scale(1.7, 1.7); bell(c, K); }, 30),
    stand(-610, 1, [-70, -224, 70, 8], (c) => ladle(c, K, 0), 14), stand(700, 1, [-70, -224, 70, 8], (c) => ladle(c, K, 1), 14),
    ...floor,
    stand(330, 1, [-8, -84, 640, 8], (c) => fixture(c, K, 620, 60, 3), 0), stand(-520, 1, [-8, -112, 170, 8], (c) => fixture(c, K, 160, 96, 4), 0),
    stand(-250, 1, [-66, -112, 66, 14], (c) => forge(c, K, 0, 'STAFF'), 20), stand(225, 1, [-66, -112, 66, 14], (c) => forge(c, K, 0, 'MORE STAFF'), 20),
    stand(-140, 1, [-30, -162, 30, 8], (c) => standingClock(c, K, 2), 8), stand(140, 1, [-64, -76, 64, 8], (c) => cogHeap(c, K, 1), 8), stand(-370, 1, [-68, -76, 74, 14], (c) => bellStock(c, K, 1), 10), stand(-700, 1, [-44, -66, 44, 8], (c) => spareCrate(c, K, 2), 8),
    host(-60, CLOCKWORK.FOOTMAN[0], run + 1), host(-190, CLOCKWORK.TINKER, 2), host(80, CLOCKWORK.FOOTMAN[1], run + 5, false), host(165, CLOCKWORK.ALARM, 2, false), host(290, CLOCKWORK.FOOTMAN[2], run + 3, false), host(-320, CLOCKWORK.THROWER, 4), host(-440, CLOCKWORK.CLOAK, 3),
    host(420, CLOCKWORK.FOOTMAN[3], up, false, 61), host(560, CLOCKWORK.FOOTMAN[0], up + 1, false, 61), host(-470, CLOCKWORK.FOOTMAN[2], up, true, 97), host(-800, CLOCKWORK.WAITER, 2), host(-960, CLOCKWORK.FOOTMAN[1], run + 4), host(-110, CLOCKWORK.WHIRLIGIG, 1, true, 190), host(500, CLOCKWORK.WHIRLIGIG, 4, false, 170),
  ];
}

/** And for the siege: the castle they have come about, the alarm, and all of them turned out to see who it is. */
function siegeJobs(ctx, light) {
  const kit = kitFor(light);
  const { K } = kit;
  const { sky, hills, air } = K.level;
  const stand = (x, k, box, draw, foot) => () => place(ctx, K, PW / 2 + x, FLOOR, PK * k, box, 0, draw, foot);
  const man = (x, which, frame, left = true, up = 0) => { const art = ARMY_ART[which]; const [x0, y0, x1, y1] = art.box; const draw = (c) => { if (!left) c.scale(-1, 1); art.draw(c, frame, 0, kit); }; return () => place(ctx, K, PW / 2 + x, FLOOR - up * PK, PK, left ? art.box : [-x1, y0, -x0, y1], 0, draw, up ? 0 : 14); };
  const floor = []; for (let i = 0; i * TILE.step * PK < PW; i++) floor.push(() => place(ctx, K, i * TILE.step * PK, FLOOR, PK, [-TILE.seam, -TILE.up, TILE.step, TILE.down], 0, (c) => campFloor(c, K, i % TILE.kinds)));
  const [run, up] = [PIKEMAN.RUN, PIKEMAN.IDLE];
  return [
    ...skyJobs(ctx, PW, 250, sky, [[0.3, 0.3, 420, 5, 0.46], [0.7, 0.24, 460, 23, 0.44]]),
    () => hill(ctx, K, PW, PH, { base: 214, amp: 46, scale: 420, seed: 7, col: mix(hills[0], air.far, 0.45), haze: 0.3, near: 0.1, size: 8, spread: 0.9 }),
    () => castle(ctx, PW / 2 + 190, 200, 118, [mix('#8d93a4', air.far, 0.3), mix('#d3cfc2', air.far, 0.2), mix('#3c4468', air.far, 0.3)], '#3f6a8a'),
    () => hill(ctx, K, PW, PH, { base: 236, amp: 40, scale: 300, seed: 13, col: hills[0], haze: 0.2, near: 0.4, size: 9, spread: 0.9 }),
    () => hill(ctx, K, PW, PH, { base: 254, amp: 30, scale: 260, seed: 29, col: hills[1], haze: 0.12, near: 0.7, size: 11, spread: 1.1 }),
    stand(-8, 0.8, [-90, -330, 90, 8], (c) => { alarmFrame(c, K); c.translate(ALARM_BELL[0], ALARM_BELL[1] - 34); c.scale(1.7, 1.7); bell(c, K); }, 30),
    stand(-560, 1, [-128, -170, 96, 8], (c) => engine(c, K, 0), 14), stand(690, 1, [-128, -170, 96, 8], (c) => engine(c, K, 1), 14),
    ...[[-120, 0], [150, 1], [470, 2], [-400, 1], [-860, 0], [930, 2]].map(([x, v]) => stand(x, 1, [-28, -180, 62, 8], (c) => banner(c, K, v), 8)),
    ...floor,
    stand(-250, 1, [-70, -120, 74, 14], (c) => armyTent(c, K, 0, 'OCCUPIED'), 20), stand(240, 1, [-70, -120, 74, 14], (c) => armyTent(c, K, 0, 'MORE MEN'), 20), stand(-740, 1, [-70, -120, 74, 14], (c) => armyTent(c, K, 0, 'MESS'), 20), stand(840, 1, [-70, -120, 74, 14], (c) => armyTent(c, K, 0, 'NO. 9'), 20),
    stand(-345, 1, [-54, -92, 78, 8], (c) => smallTent(c, K, 1), 8), stand(355, 1, [-40, -78, 70, 8], (c) => cookfire(c, K, 0), 8), stand(-470, 1, [-64, -62, 80, 8], (c) => patch(c, K, 0), 8), stand(590, 1, [-46, -96, 46, 8], (c) => tally(c, K, 0), 8), stand(-650, 1, [-44, -112, 44, 8], (c) => rack(c, K, 1), 8), stand(-1000, 1, [-64, -60, 64, 8], (c) => stakes(c, K, 1), 8), stand(1030, 1, [-54, -92, 78, 8], (c) => smallTent(c, K, 2), 8),
    man(-62, ARMY.PIKEMAN[2], run + 1), man(-180, ARMY.DRUMMER, 2), man(76, ARMY.PIKEMAN[0], run + 5, false), man(162, ARMY.SAPPER, 2, false), man(300, ARMY.PIKEMAN[1], run + 3, false), man(-320, ARMY.ORDERLY, 4), man(-430, ARMY.QUARTER, 3),
    man(425, ARMY.PIKEMAN[3], up, false), man(530, ARMY.PIKEMAN[0], up + 1, false), man(-560, ARMY.PIKEMAN[1], up), man(-860, ARMY.CAVALRY, 2), man(760, ARMY.CAVALRY, 5, false), man(-1090, ARMY.PIKEMAN[1], run + 4), man(-110, ARMY.PIGEON, 1, true, 190), man(500, ARMY.PIGEON, 4, false, 170),
  ];
}

const strips = new Map(); // light -> canvas: no two realms share one
/** Who paints a realm's picture, by the theme of its missions; the Barrowfields are for everybody else. */
const PICTURES = { warren: deepJobs, shaft: deepJobs, foundry: worksJobs, works: worksJobs, siege: siegeJobs, keep: siegeJobs };

/**
 * A mission's picture: its realm as a wide panorama centred on a bell, at the mission's own hour. However wide the frame
 * is, the bell stays in the middle and more of the realm shows on either side.
 * @param {{theme?:string, light?:string}} [decor]  MissionDef.decor
 */
export function missionPicture({ theme = 'barrowfields', light } = {}) {
  const { name } = kitFor(light);
  const jobs = PICTURES[theme] || missionJobs;
  let strip = strips.get(name);
  if (!strip) {
    const S = clamp(window.devicePixelRatio || 1, 1, 1.5);
    strip = h('canvas', { width: PW * S, height: PH * S });
    strips.set(name, strip);
    paintInto(strip, S, (ctx) => jobs(ctx, name));
  }
  return h('div', { class: 'bb-scene', 'data-theme': theme, 'aria-hidden': 'true' }, strip);
}
