// The camp outside the castle: what the Standing Army sleeps in, stands behind and has been meaning to use. All of it was put up for a
// fortnight. Everything stands on y = 0 with its middle at x = 0, unless it says otherwise.

import { TILE, groundTile } from './ground.js';
import { bay } from './belfry.js';
import { darken, lighten, mix, rgba } from './color.js';
import { ellipse, fold, glow, paint, poly, rrect, spline, strand } from './paint.js';
import { blades, clods, hour, signpost, sod } from './props.js';
import { rng } from './rand.js';
import { RED, STRAW, loaf, snail, worn } from './soldier.js';
import { MAT, pattern } from './tex.js';

const TAU = Math.PI * 2;
const FONT = "Grandstander, 'Trebuchet MS', sans-serif";
const CANVAS = '#e6dab8';

/** A pole or a log from (x0, y0) to (x1, y1), `w` thick. */
function log(ctx, K, x0, y0, x1, y1, w, o = {}) {
  const len = Math.hypot(x1 - x0, y1 - y0);
  ctx.save(); ctx.translate(x0, y0); ctx.rotate(Math.atan2(y1 - y0, x1 - x0));
  const tip = o.sharp ? w * 1.7 : 0;
  paint(ctx, K, poly([[0, -w / 2], [len - tip, -w / 2], [len, 0], [len - tip, w / 2], [0, w / 2]]), { col: o.col || '#94744c', box: [0, -w / 2, len, w / 2], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, texUnit: 1.4, tx: len * 3, ao: 0.5, light: 1.1, far: o.far, detail: (c) => { if (tip) { c.fillStyle = lighten(o.col || '#94744c', 0.22); c.fillRect(len - tip, -w, tip, w * 2); } fold(c, K, [[4, -w * 0.1], [len * 0.5, w * 0.14], [len - tip, 0]], 0.7, 0.4); } });
  ctx.restore();
}
const lashing = (ctx, K, x, y, r = 6) => { for (const d of [-0.5, 0.5]) { ctx.save(); ctx.translate(x, y); ctx.rotate(d); paint(ctx, K, rrect(-r, -1.7, r * 2, 3.4, 1.2), { col: '#cdb98a', box: [-r, -1.7, r, 1.7], kind: 'cyl', axis: 'x', tex: MAT.linen, ao: 0.4 }); ctx.restore(); } };
/** Something to read, painted on a board by whoever had the brush. */
function board(ctx, K, x, y, w, h, lines, px, tilt = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(tilt);
  paint(ctx, K, rrect(-w / 2, -h / 2, w, h, 1), { col: '#e3d6b2', box: [-w / 2, -h / 2, w / 2, h / 2], kind: 'flat', face: [-0.3, -0.3], tex: MAT.woodAcross, ao: 0.4, detail: (c) => { worn(c, K, -w / 2, -h / 2, w, h, px, 0.4); c.fillStyle = '#7c2a20'; c.textAlign = 'center'; c.font = `900 ${px}px ${FONT}`; lines.forEach((s, i) => c.fillText(s, 0, (i - (lines.length - 1) / 2) * px * 1.12 + px * 0.36)); } });
  ctx.restore();
}

// ---- underfoot ----------------------------------------------------------------------------------------------------------

/** Piece number v of the ground: turf, and eleven years of people walking up and down on it. The duckboards were for the wet. */
export function campFloor(ctx, K, v) {
  groundTile(ctx, K, v);
  const r = rng(1501 + v * 7);
  const C = K.pal;
  ctx.save(); ctx.beginPath(); ctx.rect(4, 0, TILE.step - 12, 24); ctx.clip();
  for (let i = 0; i < 7; i++) { // bare
    const x = 40 + r() * (TILE.step - 100);
    ctx.save(); ctx.translate(x, 6 + r() * 9); ctx.scale(34 + r() * 46, 4 + r() * 3);
    const g = ctx.createRadialGradient(0, 0, 0.1, 0, 0, 1); g.addColorStop(0, rgba(hour(K, mix(C.soil, STRAW, 0.35)), 0.9)); g.addColorStop(1, rgba(hour(K, mix(C.soil, STRAW, 0.35)), 0));
    ctx.fillStyle = g; ctx.fillRect(-1, -1, 2, 2); ctx.restore();
  }
  ctx.restore();
  if (v % 2) for (let x = 90 + v * 40, i = 0; i < 8; i++, x += 23) { ctx.save(); ctx.translate(x, 3.4 + (r() - 0.5)); ctx.rotate((r() - 0.5) * 0.05); paint(ctx, K, rrect(-10, -2.6, 20, 7.4, 0.8), { col: C.woodDark, box: [-10, -2.6, 10, 4.8], kind: 'soft', tex: MAT.woodAcross, tx: i * 13, ao: 0.5, rim: false, light: 0.5 }); ctx.restore(); }
  else for (let i = 0; i < 26; i++) { ctx.strokeStyle = rgba(hour(K, STRAW), 0.8); ctx.lineWidth = 0.8; const x = 150 + r() * 160; const y = 2 + r() * 10; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (r() - 0.5) * 14, y + (r() - 0.5) * 3); ctx.stroke(); }
}

/** Earthworks w by h, their top left corner at (0, 0): baskets of the castle's own hill, two deep, and turf along the top to stand on. */
export function gabions(ctx, K, w, h, seed) {
  const C = K.pal;
  const r = rng(seed * 17 + w);
  const rows = Math.max(1, Math.round(h / 62));
  const rh = (h - 4) / rows;
  paint(ctx, K, rrect(3, 5, w - 6, h - 3, 2), { col: C.soilDark, box: [3, 5, w - 3, h + 2], kind: 'flat', tex: MAT.earth, ao: 0.4, rim: false });
  for (let row = rows - 1; row >= 0; row--) {
    const n = Math.max(1, Math.round(w / 52));
    const bw = w / n;
    for (let i = 0; i < n; i++) {
      const x = i * bw + (row % 2 ? 1.5 : -1) * (r() * 1.4);
      const y = 4 + row * rh;
      const P = spline([[x + 2, y + 2, 0.2], [x - 0.5, y + rh * 0.5], [x + 2.6, y + rh + 2, 0.2], [x + bw - 2.6, y + rh + 2, 0.2], [x + bw + 0.5, y + rh * 0.5], [x + bw - 2, y + 2, 0.2]], true, 0.5);
      paint(ctx, K, P, {
        col: mix('#a98a58', '#8a7450', r()), box: [x, y, x + bw, y + rh + 2], kind: 'cyl', axis: 'y', tex: [['mottle', 0.4, 'overlay', 0.5], ['grain', 0.2, 'overlay', 0.4]], ao: 0.7, light: 1.1,
        detail: (c) => { // wicker: over one and under the next
          for (let j = 0, yy = y + 4; yy < y + rh + 2; j++, yy += 5.4) for (let q = 0, xx = x - 4; xx < x + bw + 4; q++, xx += 9) { const up = (q + j) % 2; c.fillStyle = up ? rgba(lighten('#b2935f', 0.12), 0.9) : rgba(K.light.shadowCol, 0.5); c.beginPath(); c.ellipse(xx, yy, 5.4, up ? 2.5 : 1.7, 0, 0, TAU); c.fill(); }
          worn(c, K, x - 2, y, bw + 4, rh + 4, seed + i, 0.8);
        },
      });
      for (let q = 1; q < 4; q++) { const xx = x + (bw * q) / 4; ctx.save(); ctx.strokeStyle = rgba(hour(K, '#5e4a2e'), 0.75); ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(xx, y + 1); ctx.lineTo(xx, y + rh); ctx.stroke(); ctx.restore(); }
    }
  }
  sod(ctx, K, 2, w - 2, seed + w);
  if (h > 90 && w > 100) board(ctx, K, w * 0.5, h * 0.42, 66, 21, [['TEMPORARY', 'DO NOT LEAN', 'WET PAINT'][seed % 3]], 9.4, -0.03);
}

// ---- what they come out of ------------------------------------------------------------------------------------------------------

/** Where the dark is in a tent, and whoever is next. */
export const FLAP = Object.freeze([-4, -24]);

/** A bell tent, about 120 wide and 104 high. `stage` 0 to 2: how far it has been knocked about. `word`: what it says over the flap. */
export function tent(ctx, K, stage, word) {
  const C = K.pal;
  const sag = [0, 7, 20][stage];
  const lean = [0, -4, -13][stage];
  const top = [lean, -101 + sag];
  strand(ctx, K, spline([[-46, -40 + sag * 0.6], [-64, 2]], false), '#c9b68c', 1.4); strand(ctx, K, spline([[48, -40 + sag * 0.6], [64, 2]], false), '#c9b68c', 1.4);
  log(ctx, K, top[0] * 0.4, -20, top[0], top[1] - 13, 4.6);
  const s = 2 * (stage + 1);
  paint(ctx, K, poly([[top[0] + 1, top[1] - 12], [top[0] + 27, top[1] - 8 + s], [top[0] + 20, top[1] - 4], [top[0] + 28, top[1] + 1 + s], [top[0] + 1, top[1]]]), { col: RED, box: [top[0], top[1] - 12, top[0] + 28, top[1] + 3], kind: 'soft', tex: MAT.wool, ao: 0.4, light: 1.2, detail: (c) => { c.save(); c.translate(top[0] + 11, top[1] - 5.6); snail(c, STRAW, 10); c.restore(); } });
  const stripe = (c, P) => { c.save(); c.clip(P); c.fillStyle = rgba(RED, 0.88); for (const i of [-3, -1, 1, 3]) { c.beginPath(); c.moveTo(top[0], top[1]); c.lineTo(i * 18 - 9, -30 + sag); c.lineTo(i * 18 + 9, -30 + sag); c.closePath(); c.fill(); } c.restore(); };
  // the wall, then the roof
  const wall = spline([[-52, -34 + sag, 0.2], [-55, 2, 0.2], [55, 2, 0.2], [52, -34 + sag, 0.2]], true, 0.3);
  paint(ctx, K, wall, { col: CANVAS, box: [-55, -36, 55, 2], kind: 'cyl', axis: 'y', tex: MAT.linen, texUnit: 2, ao: 0.55, light: 1.12, detail: (c) => { for (let x = -48; x < 52; x += 13) fold(c, K, [[x, -34 + sag], [x + 2, -14], [x - 1, 2]], 1.1, 0.45); worn(c, K, -56, -38, 112, 42, 3 + stage, 0.8); const mud = c.createLinearGradient(0, -12, 0, 2); mud.addColorStop(0, rgba(C.soil, 0)); mud.addColorStop(1, rgba(C.soil, 0.75)); c.fillStyle = mud; c.fillRect(-56, -12, 112, 16); } });
  const roof = spline([[top[0], top[1], 0.1], [-24 + lean * 0.5, -64 + sag], [-58, -31 + sag, 0.2], [-38, -27 + sag], [0, -25 + sag], [38, -27 + sag], [58, -31 + sag, 0.2], [24 + lean * 0.5, -64 + sag]], true, 0.35);
  paint(ctx, K, roof, { col: CANVAS, box: [-58, -101, 58, -25 + sag], kind: 'ball', tex: MAT.linen, texUnit: 2, ao: 0.6, light: 1.2, detail: (c) => { stripe(c, roof); for (const x of [-40, -20, 0, 20, 40]) fold(c, K, [[top[0], top[1]], [x * 0.5, -58 + sag], [x, -26 + sag]], 1.2, 0.5); worn(c, K, -60, -104, 120, 82, 7 + stage, 0.9); } });
  if (stage) for (const [x, y, a, w] of [[26, -52, 0.3, 11], [-34, -40, -0.4, 9], [8, -76, 0.1, 9], [-14, -58, 0.7, 12]].slice(0, stage * 2)) { ctx.save(); ctx.translate(x, y + sag); ctx.rotate(a); ctx.fillStyle = '#2b1c18'; ctx.beginPath(); ctx.moveTo(-w / 2, -5); ctx.lineTo(w * 0.1, -2); ctx.lineTo(w / 2, -6); ctx.lineTo(w * 0.24, 2); ctx.lineTo(w * 0.4, 8); ctx.lineTo(-w * 0.2, 3); ctx.closePath(); ctx.fill(); ctx.restore(); } // light gets in
  if (stage < 2) { ctx.save(); ctx.translate(30, -44 + sag); ctx.rotate(0.2); ctx.fillStyle = hour(K, C.woolGreen); ctx.fillRect(-7, -6, 14, 12); ctx.strokeStyle = rgba(C.linen, 0.9); ctx.lineWidth = 1; ctx.setLineDash([2, 1.5]); ctx.strokeRect(-6, -5, 12, 10); ctx.restore(); }
  // the flap, tied back, and the dark
  const hole = spline([[FLAP[0] + 3 + lean * 0.4, -52 + sag * 1.2, 0.1], [-27, 2, 0.1], [21, 2, 0.1]], true, 0.3);
  ctx.save(); ctx.fillStyle = '#1b1416'; ctx.fill(hole); ctx.clip(hole); glow(ctx, -6, 0, 26, '#e0a050', 0.35); ctx.fillStyle = '#3a2a22'; for (const x of [-16, 8]) { ctx.beginPath(); ctx.ellipse(x, -1, 8, 4, 0, 0, TAU); ctx.fill(); } ctx.restore(); // two pairs of boots, put out to be cleaned
  for (const d of [-1, 1]) paint(ctx, K, spline([[FLAP[0] + 3 + lean * 0.4, -53 + sag * 1.2, 0.1], [d < 0 ? -30 : 24, -20], [d < 0 ? -37 : 33, 3, 0.2], [d < 0 ? -25 : 19, 3, 0.2], [d < 0 ? -20 : 14, -22]], true, 0.4), { col: lighten(CANVAS, 0.05), box: [-37, -53, 33, 3], kind: 'soft', tex: MAT.linen, texUnit: 2, ao: 0.6, light: 1.2 });
  board(ctx, K, FLAP[0] + 2 + lean * 0.4, -57 + sag * 1.2, 64, 14, [word], 9.6, [-0.02, 0.09, 0.3][stage]);
  for (const x of [-64, 64]) log(ctx, K, x, 4, x + (x < 0 ? -3 : 3), -7, 3.4);
}

/** Struck: canvas on the grass, a pole, and what was under it. There is a form for this. */
export function tentStruck(ctx, K) {
  const r = rng(88);
  log(ctx, K, -44, -2, 40, -22, 5);
  paint(ctx, K, spline([[-58, 3, 0.2], [-54, -7], [-36, -15], [-20, -10], [-4, -21], [14, -13], [32, -17], [50, -8], [57, 3, 0.2]], true, 0.55), { col: CANVAS, box: [-58, -21, 57, 3], kind: 'soft', tex: MAT.linen, texUnit: 2, ao: 0.6, light: 1.15, detail: (c) => { c.fillStyle = rgba(RED, 0.88); for (const x of [-46, -14, 18, 44]) { c.beginPath(); c.moveTo(x, -26); c.quadraticCurveTo(x + 10, -10, x + 3, 4); c.lineTo(x + 13, 4); c.quadraticCurveTo(x + 20, -10, x + 9, -26); c.fill(); } for (let i = 0; i < 9; i++) { const x = -50 + i * 12; fold(c, K, [[x, -16 + r() * 5], [x + 7, -8], [x + 3, 3]], 1.2, 0.5); } worn(c, K, -60, -24, 120, 28, 5, 0.9); } });
  ctx.save(); ctx.translate(37, -4); ctx.rotate(0.2); loaf(ctx, K, 1.1); ctx.restore();
  ctx.save(); ctx.translate(-20, -9); signpost(ctx, K, ['ON', 'LEAVE'], { h: 38, bw: 25, px: 10.5, tilt: -0.08 }); ctx.restore();
}

// ---- what stands about ------------------------------------------------------------------------------------------------------------------

/** Somebody's tent, further back, with his washing. */
export function smallTent(ctx, K, v) {
  const [h, w] = [[74, 44], [62, 50], [82, 40]][v % 3];
  const col = [CANVAS, '#c9c2a2', '#d8c79c'][v % 3];
  strand(ctx, K, spline([[w, -h * 0.4], [w + 24, 2]], false), '#c9b68c', 1.2);
  paint(ctx, K, poly([[-w, 2], [-4, -h], [4, -h], [w, 2]]), { col, box: [-w, -h, w, 2], kind: 'cyl', axis: 'y', tex: MAT.linen, texUnit: 1.8, ao: 0.5, light: 1.15, detail: (c) => { if (v % 3 !== 1) { c.fillStyle = rgba(RED, 0.8); for (const x of [-0.72, 0.4]) { c.beginPath(); c.moveTo(0, -h); c.lineTo(w * x, 4); c.lineTo(w * (x + 0.3), 4); c.closePath(); c.fill(); } } for (const x of [-0.5, 0.1, 0.6]) fold(c, K, [[0, -h], [w * x, 2]], 1, 0.45); worn(c, K, -w, -h, w * 2, h + 4, v + 2, 0.9); } });
  ctx.fillStyle = '#241a1a'; ctx.beginPath(); ctx.moveTo(-6, -h * 0.62); ctx.lineTo(-20, 2); ctx.lineTo(4, 2); ctx.closePath(); ctx.fill();
}
/** The colours, on a pole that has begun to lean. */
export function banner(ctx, K, v) {
  const lean = [0.05, -0.04, 0.09][v % 3];
  ctx.save(); ctx.rotate(lean);
  log(ctx, K, 0, 3, 0, -166, 5.6);
  paint(ctx, K, ellipse(0, -169, 4.4, 4.4), { col: K.pal.brass, box: [-4.4, -173.4, 4.4, -164.6], kind: 'ball', gloss: 1, ao: 0.4 });
  log(ctx, K, -4, -158, 47, -156, 3.6);
  const [a, b] = v % 3 === 1 ? [STRAW, RED] : [RED, STRAW];
  paint(ctx, K, spline([[2, -155, 0.1], [45, -154, 0.1], [46, -110], [43, -82, 0.1], [34, -92, 0.1], [24, -78, 0.1], [14, -91, 0.1], [4, -80, 0.1], [2, -120]], true, 0.4), { col: a, box: [2, -155, 46, -78], kind: 'soft', tex: MAT.wool, texUnit: 1.8, ao: 0.5, light: 1.2, detail: (c) => { c.fillStyle = b; c.fillRect(0, -148, 50, 4); c.fillRect(0, -101, 50, 4); c.save(); c.translate(24, -122); snail(c, b, 30); c.restore(); fold(c, K, [[12, -154], [14, -120], [11, -84]], 1.2, 0.45); fold(c, K, [[36, -154], [34, -118], [37, -88]], 1.2, 0.45); worn(c, K, 0, -156, 48, 80, v + 3, 0.9); c.fillStyle = '#6f8fae'; if (v % 3 === 2) { c.fillRect(30, -118, 9, 9); } } });
  ctx.restore();
}
/** Stakes, pointed at the castle, or at least pointed at it when they were put in. */
export function stakes(ctx, K, v) {
  const r = rng(40 + v);
  log(ctx, K, -52, -14, 52, -16, 8);
  for (let i = 0; i < 5; i++) { const x = -42 + i * 21; const h = 34 + r() * 12; log(ctx, K, x + 15, 3, x - 15 + (r() - 0.5) * 6, -h, 6.4, { sharp: true, far: i % 2 ? 0.2 : 0 }); if (i % 2 === 0) lashing(ctx, K, x, -15, 6); }
  if (v % 3 === 1) { ctx.save(); ctx.translate(-14, -45); ctx.rotate(0.4); paint(ctx, K, spline([[-5, 0], [-4, 9], [-6, 18, 0.3], [2, 21, 0.4], [4, 16], [5, 0]], true, 0.5), { col: '#ddd3ba', box: [-6, 0, 5, 21], kind: 'cyl', axis: 'y', tex: MAT.wool, ao: 0.5 }); ctx.restore(); }
}
/** A fire, a pot, and what they have been told is stew. */
export function cookfire(ctx, K, v) {
  const C = K.pal;
  for (const [x0, x1] of [[-27, 7], [27, -7]]) log(ctx, K, x0, 3, x1, -62, 4.4);
  lashing(ctx, K, 0, -51, 5);
  const S = new Path2D(); S.moveTo(0, -50); S.lineTo(0, -35); strand(ctx, K, S, C.iron, 1.6);
  for (const [x, r] of [[-20, 5], [-9, 6], [4, 6.4], [17, 5.4]]) paint(ctx, K, ellipse(x, 0, r, r * 0.7), { col: C.stoneDark, box: [x - r, -r, x + r, r], kind: 'ball', tex: MAT.stone, ao: 0.6 });
  glow(ctx, 0, -7, 26, '#ff9a3a', 0.6); ctx.fillStyle = '#ffb347'; ctx.beginPath(); ctx.moveTo(-10, -1); ctx.quadraticCurveTo(-9, -12, -4, -9); ctx.quadraticCurveTo(-2, -19, 3, -10); ctx.quadraticCurveTo(9, -14, 10, -1); ctx.fill();
  paint(ctx, K, spline([[-15, -35, 0.2], [-17, -24], [-9, -14], [9, -14], [17, -24], [15, -35, 0.2]], true, 0.6), { col: '#3a363c', box: [-17, -35, 17, -14], kind: 'ball', tex: MAT.iron, ao: 0.6, gloss: 0.5, light: 1.3 });
  ctx.fillStyle = ['#8a9a5a', '#a07a5a', '#7a6a7a'][v % 3]; ctx.beginPath(); ctx.ellipse(0, -35, 14.6, 2.8, 0, 0, TAU); ctx.fill();
  for (let i = 0; i < 3; i++) glow(ctx, -4 + i * 6, -44 - i * 9, 8 + i * 2.4, '#f6f2e4', 0.34 - i * 0.07, 'source-over');
  ctx.save(); ctx.translate(42, 0); signpost(ctx, K, [['STEW'], ['STILL', 'STEW'], ['DO NOT', 'ASK']][v % 3], { h: 32, bw: 20, px: 9, tilt: 0.06 }); ctx.restore();
}
/** A vegetable patch, with a row of something, and the only thing here that has been a success. */
export function patch(ctx, K, v) {
  const C = K.pal;
  const r = rng(60 + v);
  paint(ctx, K, spline([[-58, 3, 0.2], [-50, -7], [-20, -9], [10, -8], [44, -9], [56, 3, 0.2]], true, 0.5), { col: C.soil, box: [-58, -9, 56, 3], kind: 'soft', tex: MAT.earth, texUnit: 0.6, ao: 0.6, detail: (c) => clods(c, K, r, 30, -56, -8, 54, 2) });
  for (let i = 0; i < 5; i++) {
    const x = -44 + i * 17; const s = 8 + r() * 3;
    if (v % 2) { paint(ctx, K, ellipse(x, -10, s, s * 0.86), { col: '#8fb35a', box: [x - s, -10 - s, x + s, -2], kind: 'ball', tex: MAT.linen, ao: 0.6, light: 1.2, detail: (c) => { for (const d of [-0.5, 0, 0.5]) fold(c, K, [[x + d * s, -18], [x + d * s * 1.6, -4]], 0.8, 0.5); } }); } else { paint(ctx, K, ellipse(x, -8, s * 0.7, s * 0.62), { col: '#b86a94', box: [x - s, -8 - s, x + s, -2], kind: 'ball', tex: MAT.skin, ao: 0.6, light: 1.2 }); ctx.strokeStyle = hour(K, C.grass); ctx.lineWidth = 2; ctx.beginPath(); for (const d of [-7, -2, 3, 8]) { ctx.moveTo(x, -13); ctx.quadraticCurveTo(x + d * 0.4, -22, x + d, -25 + Math.abs(d) * 0.5); } ctx.stroke(); }
  }
  ctx.save(); ctx.translate(48, 1); signpost(ctx, K, [['FIRST', 'PRIZE'], ['SECOND', 'PRIZE'], ['HANDS', 'OFF']][v % 3], { h: 40, bw: 23, px: 9.4, tilt: -0.05 }); ctx.restore();
}
/** The great engine, folded down. It has never been let off, because nobody can find the page. */
export function engine(ctx, K, v) {
  const C = K.pal;
  log(ctx, K, -72, -13, 74, -15, 12); log(ctx, K, -40, -12, 6, -94, 9); log(ctx, K, 50, -12, 8, -94, 9);
  ctx.save(); ctx.translate(7, -92); ctx.rotate([-0.42, -0.5, -0.34][v % 3]);
  log(ctx, K, 62, 0, -104, 0, 9.4);
  paint(ctx, K, spline([[-96, -4, 0.2], [-101, 11], [-111, 13], [-121, 4], [-120, -4, 0.2]], true, 0.6), { col: C.leather, box: [-121, -4, -96, 13], kind: 'ball', tex: MAT.leather, ao: 0.6 });
  paint(ctx, K, rrect(44, -7, 34, 32, 2), { col: C.woodDark, box: [44, -7, 78, 25], kind: 'soft', tex: MAT.woodAcross, texUnit: 1.4, ao: 0.6, light: 1.15, detail: (c) => { c.strokeStyle = rgba(K.light.shadowCol, 0.7); c.lineWidth = 1; for (const y of [3, 13]) { c.beginPath(); c.moveTo(44, y); c.lineTo(78, y); c.stroke(); } } });
  ctx.restore();
  paint(ctx, K, ellipse(7, -92, 7, 7), { col: C.iron, box: [0, -99, 14, -85], kind: 'ball', tex: MAT.iron, gloss: 0.7, ao: 0.5 });
  for (const x of [-50, 52]) { paint(ctx, K, ellipse(x, -11, 14, 14), { col: C.woodOld, box: [x - 14, -25, x + 14, 3], kind: 'ball', tex: MAT.wood, ao: 0.7, detail: (c) => { c.strokeStyle = rgba(K.light.shadowCol, 0.65); c.lineWidth = 1.4; c.beginPath(); for (const a of [0, 1.05, 2.1]) { c.moveTo(x - Math.cos(a) * 13, -11 - Math.sin(a) * 13); c.lineTo(x + Math.cos(a) * 13, -11 + Math.sin(a) * 13); } c.stroke(); } }); paint(ctx, K, ellipse(x, -11, 3.4, 3.4), { col: C.iron, box: [x - 3.4, -14.4, x + 3.4, -7.6], kind: 'ball', gloss: 0.7, ao: 0.4 }); }
  board(ctx, K, 2, -36, 52, 23, [['SOME', 'ASSEMBLY'], ['THIS', 'WAY UP'], ['PART', '2 OF 9']][v % 3], 9, 0.05);
  blades(ctx, K, -66, 70, 3, { seed: 12 + v, h: 13, density: 0.8 });
}
/** Pikes, stood up tidily, and one umbrella. */
export function rack(ctx, K, v) {
  for (const x of [-34, 34]) log(ctx, K, x, 3, x, -50, 5);
  for (let i = 0; i < 5; i++) {
    const x = -26 + i * 13;
    if (i === (v * 2 + 1) % 5) { log(ctx, K, x, 2, x + 2, -66, 2.4, { col: '#4a3a30' }); paint(ctx, K, spline([[x - 1, -68, 0.1], [x - 6, -30], [x + 1, -20, 0.2], [x + 8, -30]], true, 0.4), { col: '#4c5f74', box: [x - 6, -68, x + 8, -20], kind: 'cyl', axis: 'y', tex: MAT.linen, ao: 0.6, light: 1.2 }); continue; }
    log(ctx, K, x, 2, x + 3, -88, 3.2);
    paint(ctx, K, poly([[x + 0.4, -87], [x + 3.2, -106], [x + 6, -87]]), { col: '#bcc4c8', box: [x, -106, x + 6, -87], kind: 'cyl', axis: 'y', gloss: 1, tex: MAT.tin, ao: 0.4 });
  }
  log(ctx, K, -38, -44, 38, -44, 5); log(ctx, K, -38, -16, 38, -16, 5);
}
/** What has come over the wall, in the other direction: mostly furniture. And how long it has been. */
export function tally(ctx, K, v) {
  log(ctx, K, -26, 3, -26, -84, 5.4); log(ctx, K, 26, 3, 26, -84, 5.4);
  const lines = [['DAYS SINCE', 'LAST BATTLE', '4,015'], ['TODAY:', 'STANDING', 'ABOUT'], ['LOST:', 'ONE HORSE', '(EATEN)']][v % 3];
  board(ctx, K, 0, -62, 78, 48, lines, 12, [-0.03, 0.04, 0.02][v % 3]);
}

// ---- the way through ----------------------------------------------------------------------------------------------------------------------

/** What a gate stands in here: two trunks and a board, for a gap `half` to each side. Same size as the one in the churchyard (yard.js). */
export function palisade(ctx, K, half) {
  for (const s of [-1, 1]) { const x = s * (half + 11); log(ctx, K, x, 4, x + s * 1.5, -232, 20, { sharp: true, col: '#866642' }); log(ctx, K, x + s * 11, 4, x + s * 13, -96, 12, { sharp: true, far: 0.3 }); for (const y of [-196, -120, -40]) lashing(ctx, K, x, y, 11); }
  log(ctx, K, -56, -202, 56, -204, 11);
  board(ctx, K, 0, -221, 92, 22, ['PASSES, PLEASE'], 10.6, -0.02);
}
/** One leaf of it: pales, lashed, its hinge at (0, 0), running in along +x (dir 1) or -x (dir -1). */
export function pales(ctx, K, dir, half) {
  const w = half - 0.8;
  const n = 4;
  for (let i = 0; i < n; i++) { const x = dir * (w / n) * (i + 0.5); log(ctx, K, x, 0, x, -[176, 188, 182, 194][i], w / n + 1, { sharp: true, col: i % 2 ? '#94744c' : '#84663f' }); }
  for (const y of [-150, -84, -22]) { log(ctx, K, dir > 0 ? 0 : -w, y, dir > 0 ? w : 0, y - 1, 7, { col: '#745636' }); for (let i = 0; i < n; i += 2) lashing(ctx, K, dir * (w / n) * (i + 0.5), y, 5); }
}

/** Where the bell is on the end of a March here: the middle of it, from the foot of what it hangs from. */
export const ALARM_BELL = Object.freeze([0, -262]);
/** The alarm: four trunks and a crosspiece, for telling everybody at once that nothing has happened. */
export function alarmFrame(ctx, K) {
  log(ctx, K, 34, 4, 14, -300, 12, { far: 0.4 }); log(ctx, K, -34, 4, -14, -300, 12, { far: 0.4 });
  log(ctx, K, -72, 4, -34, -306, 14); log(ctx, K, 72, 4, 34, -306, 14);
  for (const [y, w] of [[-92, 61], [-186, 49]]) { log(ctx, K, -w, y, w, y - 2, 9); lashing(ctx, K, -w + 1, y, 9); lashing(ctx, K, w - 1, y, 9); }
  log(ctx, K, -56, -304, 56, -306, 15); for (const x of [-35, 35]) lashing(ctx, K, x, -304, 11);
  board(ctx, K, 0, -138, 62, 30, ['ALARM', '(DAILY)'], 11.6, 0.03);
}

// ---- the keep ----------------------------------------------------------------------------------------------------------------------------------

/** A bay of the keep's wall: this wide, and a storey high. */
export const KEEP_BAY = Object.freeze({ w: 400, h: 500 });
const KEEP = { banner: 'plain', slit: 'slit', window: 'window', arch: 'arch', shelf: 'plain', bread: 'plain', tapestry: 'plain', bare: 'plain' };
/** The belfry's stone, and what eleven years of being besieged has hung on it. Its lower left corner is at (0, 0). */
export function keepBay(ctx, K, kind) {
  const C = K.pal;
  bay(ctx, K, KEEP[kind]);
  if (kind === 'banner') for (const [x, a, b, w] of [[120, '#3f6a8a', '#efe4c6', 72], [280, '#efe4c6', '#3f6a8a', 72]]) {
    log(ctx, K, x - w / 2 - 10, -392, x + w / 2 + 10, -392, 7);
    paint(ctx, K, poly([[x - w / 2, -390], [x + w / 2, -390], [x + w / 2, -210], [x, -178], [x - w / 2, -210]]), { col: a, box: [x - w / 2, -390, x + w / 2, -178], kind: 'soft', tex: MAT.wool, texUnit: 2.4, ao: 0.5, light: 1.1, detail: (c) => { c.fillStyle = b; c.save(); c.translate(x, -300); // the castle's own badge: a kettle, on
      c.beginPath(); c.ellipse(0, 4, 23, 20, 0, 0, TAU); c.fill(); c.fillRect(-15, -22, 30, 6); c.beginPath(); c.arc(0, -25, 4, 0, TAU); c.fill(); c.lineWidth = 6; c.strokeStyle = b; c.beginPath(); c.moveTo(20, 2); c.quadraticCurveTo(29, 0, 31, -15); c.stroke(); c.beginPath(); c.arc(-20, 2, 11, 1.7, 4.6); c.stroke(); c.restore(); for (const d of [-20, 4, 24]) fold(c, K, [[x + d, -390], [x + d + 3, -290], [x + d - 2, -200]], 1.6, 0.45); worn(c, K, x - w / 2, -392, w, 216, x / 40, 0.8); } });
  }
  if (kind === 'tapestry') {
    log(ctx, K, 52, -372, 348, -372, 7);
    paint(ctx, K, rrect(62, -370, 276, 150, 1), { col: '#c9b47e', box: [62, -370, 338, -220], kind: 'flat', face: [-0.3, -0.3], tex: MAT.wool, texUnit: 2.2, ao: 0.4, detail: (c) => {
      c.strokeStyle = '#7c3a2c'; c.lineWidth = 8; c.strokeRect(66, -366, 268, 142);
      c.fillStyle = '#7f9a5a'; c.beginPath(); c.moveTo(70, -262); c.quadraticCurveTo(200, -288, 330, -258); c.lineTo(330, -228); c.lineTo(70, -228); c.fill();
      c.fillStyle = '#8f8a86'; c.fillRect(252, -324, 54, 58); for (const x of [252, 268, 284, 300]) c.fillRect(x, -334, 8, 12); c.fillStyle = '#4a4444'; c.fillRect(272, -290, 14, 24);
      for (const [x, h] of [[92, 26], [112, 30], [132, 27], [152, 31], [172, 26]]) { c.fillStyle = '#a8432f'; c.fillRect(x, -262 - h, 11, h - 8); c.fillStyle = '#e0b890'; c.beginPath(); c.arc(x + 5.5, -262 - h - 4, 5, 0, TAU); c.fill(); c.fillStyle = '#6e6a70'; c.fillRect(x, -262 - h - 10, 11, 4); c.strokeStyle = '#5a4230'; c.lineWidth = 2; c.beginPath(); c.moveTo(x + 13, -254); c.lineTo(x + 15, -262 - h - 22); c.stroke(); }
      c.fillStyle = '#5a3024'; c.textAlign = 'center'; c.font = `900 15px ${FONT}`; c.fillText('HERE THEY ARE AGAIN', 200, -234);
      worn(c, K, 62, -372, 278, 154, 6, 0.6);
    } });
  }
  if (kind === 'bread') { // what has come over, and stayed where it landed
    for (const [x, y, a, s] of [[96, -330, 0.4, 2], [152, -272, -0.7, 1.7], [230, -352, 1.2, 1.9], [296, -300, 0.2, 2.1], [204, -226, -0.3, 1.8], [322, -214, 0.9, 1.7]]) { ctx.save(); ctx.translate(x, y); ctx.strokeStyle = rgba(K.light.shadowCol, 0.75); ctx.lineWidth = 1.6; ctx.beginPath(); for (let i = 0; i < 6; i++) { const q = a + i * 1.05; ctx.moveTo(Math.cos(q) * 12, Math.sin(q) * 9); ctx.lineTo(Math.cos(q + 0.1) * 27, Math.sin(q + 0.1) * 21); } ctx.stroke(); ctx.rotate(a); loaf(ctx, K, s); ctx.restore(); }
    board(ctx, K, 200, -168, 196, 30, ['PLEASE DO NOT FEED THE WALL'], 10.4, -0.015);
  }
  if (kind === 'shelf') {
    paint(ctx, K, rrect(96, -250, 208, 10, 1.5), { col: C.woodOld, box: [96, -250, 304, -240], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, ao: 0.5 });
    for (const [x, w, h, col] of [[112, 26, 40, '#6f8a4e'], [146, 26, 34, '#a8553a'], [180, 26, 44, '#c79a4a'], [214, 26, 36, '#6a5a7a']]) { paint(ctx, K, rrect(x, -250 - h, w, h, 4), { col: mix('#cfe0d4', col, 0.65), box: [x, -250 - h, x + w, -250], kind: 'cyl', axis: 'y', gloss: 1, ao: 0.5, light: 1.2 }); paint(ctx, K, rrect(x - 1, -254 - h, w + 2, 7, 2), { col: C.linen, box: [x - 1, -254 - h, x + w + 1, -247 - h], kind: 'cyl', axis: 'y', tex: MAT.linen, ao: 0.4 }); ctx.fillStyle = '#efe4c6'; ctx.fillRect(x + 4, -238 - h * 0.7, w - 8, 9); }
    ctx.save(); ctx.translate(276, -258); loaf(ctx, K, 1.8); ctx.restore();
    board(ctx, K, 200, -326, 170, 30, ['STORES: PLENTY, THANK YOU'], 10.4, 0.01);
  }
  if (kind === 'bare') { // somebody has been counting
    ctx.save(); ctx.strokeStyle = rgba(hour(K, C.bone), 0.8); ctx.lineWidth = 2; ctx.lineCap = 'round';
    for (let row = 0; row < 7; row++) for (let i = 0; i < 9; i++) { const x = 84 + i * 26; const y = -356 + row * 24; ctx.beginPath(); for (let q = 0; q < 4; q++) { ctx.moveTo(x + q * 4, y); ctx.lineTo(x + q * 4 - 0.6, y + 15); } ctx.moveTo(x - 3, y + 12); ctx.lineTo(x + 15, y + 3); ctx.stroke(); }
    ctx.restore();
  }
}

// ---- what is to be set off --------------------------------------------------------------------------------------------------------------------

/** A boulder for the engine, 92 across, the middle of its underside at (0, 0). It is addressed. */
export function boulder(ctx, K) {
  const C = K.pal;
  paint(ctx, K, spline([[-40, -4], [-47, -28], [-34, -56], [-6, -68], [26, -62], [45, -38], [42, -10], [18, 2], [-16, 3]], true, 0.6), { col: mix(C.stone, C.stoneDark, 0.35), box: [-47, -68, 45, 3], kind: 'ball', tex: MAT.stone, texUnit: 1.4, ao: 0.7, light: 1.15, detail: (c) => { c.strokeStyle = rgba(K.light.shadowCol, 0.55); c.lineWidth = 1.2; c.beginPath(); c.moveTo(-30, -56); c.lineTo(-22, -42); c.lineTo(-32, -26); c.moveTo(34, -52); c.lineTo(24, -40); c.lineTo(32, -20); c.stroke(); c.globalAlpha = 0.5; c.fillStyle = pattern(c, 'lichen', 0.5, 6, 6); c.fillRect(-50, -70, 100, 76); c.globalAlpha = 1; c.fillStyle = '#fbf6e6'; c.textAlign = 'center'; c.font = `900 19px ${FONT}`; c.save(); c.rotate(-0.05); c.fillText('TO', 1, -38); c.font = `900 17px ${FONT}`; c.fillText('THEM', 1, -10); c.restore(); } });
}
