// The inside of the Foundry: an iron floor over fires, casings and tables to climb over, gantries, and what stands about, most of it
// unsold. It is painted under one of the works' own lights (style.js), like everything else; world.js and tower.js say where it goes.

import { chipped, ENAMEL, rivet, windingKey } from './footman.js';
import { dial } from './clockwork.js';
import { darken, lighten, mix, rgba } from './color.js';
import { escapeWheel, pendulum } from './escapement.js';
import { TILE } from './ground.js';
import { ellipse, fold, glow, paint, poly, rrect, spline, strand, unitScale } from './paint.js';
import { bell, hour, POST } from './props.js';
import { rng } from './rand.js';
import { MAT, pattern } from './tex.js';

const TAU = Math.PI * 2;
const FONT = "Grandstander, 'Trebuchet MS', sans-serif";
const PLATE = '#6f7f82';
const CASING = '#4f6e6a';
const BRICK = '#7a5142';
const fires = (K) => K.level.works || { fire: '#ff8a3c', hot: '#ffd27a', pane: '#cfe4d2' };

/** The left edge of a piece thins out, so that it can follow any other (see ground.js). */
function seam(ctx, x0, y0, h) {
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  const fade = ctx.createLinearGradient(x0, 0, 0, 0);
  fade.addColorStop(0, 'rgba(0,0,0,1)'); fade.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = fade; ctx.fillRect(x0 - 6, y0, 6 - x0, h);
  ctx.restore();
}

/** A toothed wheel as a path: `n` teeth, `R` to the ends of them, and a hole in the middle of it. */
function wheel(x, y, R, n, turn = 0) {
  const P = new Path2D();
  for (let i = 0; i < n * 4; i++) { const a = turn + (i / (n * 4)) * TAU; const d = i % 4 < 2 ? R : R * (1 - 2.4 / n); if (i) P.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); else P.moveTo(x + Math.cos(a) * d, y + Math.sin(a) * d); }
  P.closePath();
  return P;
}
/** A cast wheel, with spokes: the holes between them are only dark. */
export function cogwheel(ctx, K, x, y, R, n, col, turn = 0, o = {}) {
  paint(ctx, K, wheel(x, y, R, n, turn), {
    col, box: [x - R, y - R, x + R, y + R], kind: 'ball', tex: MAT.iron, texUnit: R / 14, gloss: 0.6, ao: 0.5, ...o,
    detail: (c) => {
      c.fillStyle = rgba(mix(K.light.shadowCol, '#000000', 0.35), 0.92);
      const s = R > 30 ? 6 : 5;
      for (let i = 0; i < s; i++) { const a = turn + (i / s) * TAU; c.beginPath(); c.arc(x, y, R * 0.7, a + 0.16, a + TAU / s - 0.16); c.arc(x, y, R * 0.3, a + TAU / s - 0.34, a + 0.34, true); c.closePath(); c.fill(); }
      c.globalAlpha = 0.6; c.fillStyle = pattern(c, 'rust', R * 0.012, x + R, y); c.fillRect(x - R, y - R, R * 2, R * 2); c.globalAlpha = 1;
    },
    over: (c) => { c.fillStyle = hour(K, K.pal.ironDark); c.beginPath(); c.arc(x, y, R * 0.13, 0, TAU); c.fill(); c.fillStyle = rgba(K.light.keyCol, 0.5); c.beginPath(); c.arc(x - R * 0.04, y - R * 0.04, R * 0.05, 0, TAU); c.fill(); },
  });
}

// ---- underfoot ----------------------------------------------------------------------------------------------------------------------

/** Piece number v of the floor: iron plates over brick, with the fires going underneath. The ground line is at y = 0. */
export function worksFloor(ctx, K, v) {
  const C = K.pal;
  const Ls = K.light.shadowCol;
  const { fire, hot } = fires(K);
  const r = rng(2771 + v * 97);
  const { step: W, seam: over, down } = TILE;
  const x0 = -over; const x1 = W + 2;
  const wide = (y0, y1) => [-9000, y0, 9000, y1];
  paint(ctx, K, rrect(x0 - 4, 16, x1 - x0 + 8, down, 0), {
    col: darken(BRICK, 0.2), box: wide(16, down), kind: 'flat', face: [0, -0.2], tex: MAT.stone, texUnit: 0.9, tx: v * 41, ty: v * 59, ao: 0, rim: false, bounce: false, cast: false,
    detail: (c) => {
      for (let row = 0; row < 11; row++) { const y = 26 + row * 11; for (let x = row % 2 ? -13 - 52 : -52; x < x1; x += 26) { const q = r(); c.fillStyle = q < 0.5 ? rgba(Ls, q * 0.5) : rgba(K.light.keyCol, (q - 0.5) * 0.22); c.fillRect(x, y, 24.6, 9.6); } c.strokeStyle = rgba(Ls, 0.5); c.lineWidth = 1.2; c.beginPath(); c.moveTo(x0 - 4, y - 0.8); c.lineTo(x1 + 4, y - 0.8); c.stroke(); }
      // a stoke hole in every piece: an arch with a fire in it
      for (const [ax, big] of [[110 + v * 30, 1], [386 - v * 14, 0.72]]) {
        const h = 46 * big; const w = 44 * big; const y = 92;
        const P = new Path2D(); P.moveTo(ax - w, y + 6); P.lineTo(ax - w, y - h * 0.3); P.quadraticCurveTo(ax - w, y - h, ax, y - h); P.quadraticCurveTo(ax + w, y - h, ax + w, y - h * 0.3); P.lineTo(ax + w, y + 6); P.closePath();
        c.fillStyle = '#1a0c09'; c.fill(P); c.save(); c.clip(P); const g = c.createRadialGradient(ax, y + 4, 2, ax, y, w * 1.2); g.addColorStop(0, hot); g.addColorStop(0.35, fire); g.addColorStop(1, rgba('#4a1408', 0)); c.fillStyle = g; c.fillRect(ax - w, y - h, w * 2, h + 8);
        c.fillStyle = '#140c0c'; for (let x = ax - w + 6; x < ax + w; x += 11 * big) c.fillRect(x, y - h, 3.4 * big, h + 8); c.restore();
        c.strokeStyle = rgba(lighten(BRICK, 0.12), 0.9); c.lineWidth = 5 * big; c.stroke(P);
      }
    },
  });
  ctx.save();
  const deep = ctx.createLinearGradient(0, 16, 0, 124); deep.addColorStop(0, rgba(Ls, 0.2)); deep.addColorStop(1, rgba(Ls, 0.66));
  ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = deep; ctx.fillRect(x0 - 4, 16, x1 - x0 + 8, down); ctx.restore();
  // a pipe along under the plates, going somewhere
  paint(ctx, K, rrect(x0 - 8, 27, x1 - x0 + 16, 9, 0), { col: C.copper, box: wide(27, 36), kind: 'cyl', axis: 'x', tex: MAT.iron, ao: 0, rim: false, cast: false, gloss: 0.7, detail: (c) => { c.globalAlpha = 0.6; c.fillStyle = pattern(c, 'lichen', 0.3, v * 31, 0); c.fillRect(x0 - 8, 26, W + 60, 11); c.globalAlpha = 1; } });
  for (const x of [48, 238, 452]) paint(ctx, K, rrect(x, 25, 8, 13, 1), { col: darken(C.copper, 0.12), box: [x, 25, x + 8, 38], kind: 'cyl', axis: 'x', gloss: 0.7, ao: 0.4, rim: false, castK: 0.5 });
  // the plates: their top, seen a little from above, and their edge
  const S = unitScale(ctx);
  ctx.save(); ctx.shadowColor = rgba(Ls, 0.7); ctx.shadowBlur = 5 * S; ctx.shadowOffsetY = 3 * S; ctx.fillStyle = PLATE; ctx.fillRect(x0 - 6, 0, x1 - x0 + 12, 21); ctx.restore();
  paint(ctx, K, rrect(x0 - 6, 0, x1 - x0 + 12, 15, 0), {
    col: PLATE, box: wide(0, 15), kind: 'flat', face: [0, -1], tex: MAT.iron, texUnit: 1.6, tx: v * 67, ao: 0, rim: false, bounce: false, cast: false, shade: 0.5,
    detail: (c) => {
      c.strokeStyle = rgba(Ls, 0.3); c.lineWidth = 0.8; c.beginPath(); for (let x = x0 - 8; x < x1 + 8; x += 6.5) for (const [y, d] of [[3.6, 1], [7.4, -1], [11.2, 1]]) { c.moveTo(x, y + d); c.lineTo(x + 3.4, y - d); } c.stroke(); // tread
      c.globalAlpha = 0.7; c.fillStyle = pattern(c, 'rust', 0.5, v * 31, v * 7); c.fillRect(x0 - 6, 0, W + 60, 15); c.globalAlpha = 1;
      const l = c.createLinearGradient(0, 0, 0, 6); l.addColorStop(0, rgba(K.light.keyCol, 0.42)); l.addColorStop(1, rgba(K.light.keyCol, 0)); c.fillStyle = l; c.fillRect(x0 - 6, 0, W + 60, 6);
      for (let x = -52; x < x1; x += 104) { c.fillStyle = rgba('#10151a', 0.85); c.fillRect(x, 0, 2, 15); c.fillStyle = rgba(K.light.keyCol, 0.3); c.fillRect(x + 2, 0, 1, 15); }
      if (v % 2) { const x = 178; c.fillStyle = '#1a0d0a'; c.fillRect(x, 2.4, 88, 10.4); const g = c.createLinearGradient(0, 2, 0, 13); g.addColorStop(0, rgba(fire, 0.55)); g.addColorStop(1, hot); c.fillStyle = g; c.fillRect(x, 2.4, 88, 10.4); c.fillStyle = hour(K, C.ironDark); for (let q = x; q < x + 90; q += 7.4) c.fillRect(q, 2, 3.6, 11.2); } // a grating
    },
  });
  if (v % 2) glow(ctx, 222, 0, 60, fire, 0.32, 'screen', 0.5);
  paint(ctx, K, rrect(x0 - 6, 15, x1 - x0 + 12, 7, 0), { col: darken(PLATE, 0.24), box: wide(15, 22), kind: 'cyl', axis: 'x', tex: MAT.iron, ao: 0, rim: false, bounce: false, cast: false, detail: (c) => { for (let x = -46; x < x1; x += 26) rivet(c, K, x, 18.4, 1.7, C.iron); c.globalAlpha = 0.6; c.fillStyle = pattern(c, 'rust', 0.3, v * 11, 3); c.fillRect(x0 - 6, 14, W + 60, 9); c.globalAlpha = 1; } });
  seam(ctx, x0, -TILE.up - 6, down + TILE.up + 12);
}

// ---- things to climb over: each `w` wide and `h` high, its foot at y = 0 and its left edge at x = 0 ------------------------------------

/** The long table, laid for sixty. The cloth is clean on. */
function table(ctx, K, w, h, seed) {
  const C = K.pal;
  const r = rng(seed * 41 + 3);
  for (let x = 14; x < w; x += Math.max(60, (w - 28) / Math.round((w - 28) / 110))) paint(ctx, K, spline([[x - 5, -h + 12, 0.2], [x - 7, -h * 0.5], [x - 3.6, -10], [x - 6, 0, 0.2], [x + 6, 0, 0.2], [x + 3.6, -10], [x + 7, -h * 0.5], [x + 5, -h + 12, 0.2]], true, 0.6), { col: C.woodDark, box: [x - 7, -h, x + 7, 0], kind: 'cyl', axis: 'y', tex: MAT.wood, ao: 0.6 });
  const hem = [[-3, -h, 0.2], [w + 3, -h, 0.2]];
  const n = Math.round(w / 34);
  for (let i = n; i >= 0; i--) hem.push([(w + 6) * (i / n) - 3, -h + 33 + (i % 2 ? 6 : 0) + r() * 3, 0.6]);
  const cloth = '#e9e2d0';
  paint(ctx, K, spline(hem, true, 0.5), {
    col: cloth, box: [-3, -h, w + 3, -h + 44], kind: 'soft', tex: MAT.linen, texUnit: 2, ao: 0.4, light: 1.1,
    detail: (c) => { for (let i = 0; i < n; i++) { const x = (w * (i + 0.5)) / n; fold(c, K, [[x, -h + 6], [x + (r() - 0.5) * 6, -h + 40]], 2.2, 0.4); } c.fillStyle = rgba('#8c2f38', 0.75); c.fillRect(-4, -h + 24, w + 8, 2.6); c.globalAlpha = 0.5; c.fillStyle = pattern(c, 'grime', 0.8, 5, 5); c.fillRect(-4, -h, w + 8, 48); c.globalAlpha = 1; for (let i = 0; i < 4; i++) { const x = 40 + r() * (w - 80); c.fillStyle = rgba('#7a3a3a', 0.35); c.beginPath(); c.ellipse(x, -h + 10 + r() * 12, 5 + r() * 6, 3 + r() * 3, 0, 0, TAU); c.fill(); } },
  });
  paint(ctx, K, rrect(-4, -h - 2, w + 8, 6, 2), { col: lighten(cloth, 0.05), box: [-4000, -h - 2, 4000, -h + 4], kind: 'flat', face: [0, -1], tex: MAT.linen, ao: 0.2 });
  for (let x = 34; x < w - 24; x += 62) { // a place, a glass, and a card with nobody's name on it
    ctx.fillStyle = hour(K, '#d6dcda'); ctx.beginPath(); ctx.ellipse(x, -h - 0.6, 11, 1.9, 0, 0, TAU); ctx.fill();
    ctx.save(); ctx.strokeStyle = rgba('#dff0ee', 0.8); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x + 16, -h - 1); ctx.lineTo(x + 16, -h - 6); ctx.moveTo(x + 13.4, -h - 12); ctx.quadraticCurveTo(x + 13.6, -h - 6, x + 16, -h - 6); ctx.quadraticCurveTo(x + 18.4, -h - 6, x + 18.6, -h - 12); ctx.stroke(); ctx.restore();
  }
}

/** A kitchen range: fire doors, hot plates and a rail with a cloth on it. */
function range(ctx, K, w, h, seed) {
  const C = K.pal;
  const { fire, hot } = fires(K);
  const iron = '#3f444c';
  paint(ctx, K, rrect(0, -h, w, h, 3), {
    col: iron, box: [0, -h, w, 0], kind: 'soft', tex: MAT.iron, texUnit: 1.8, gloss: 0.15, ao: 0.5, light: 1.2,
    detail: (c) => {
      const n = Math.max(2, Math.round(w / 86));
      for (let i = 0; i < n; i++) {
        const x = (w * i) / n + 9; const d = w / n - 18;
        c.fillStyle = rgba('#14161c', 0.7); c.fillRect(x - 2, -h + 12, d + 4, h - 20); c.fillStyle = lighten(iron, 0.06); c.fillRect(x, -h + 14, d, h - 24);
        if ((i + seed) % 2) { c.fillStyle = '#1c0b08'; c.fillRect(x + 8, -h + 20, d - 16, h - 36); const g = c.createLinearGradient(0, -h + 20, 0, -16); g.addColorStop(0, rgba(fire, 0.6)); g.addColorStop(1, hot); c.fillStyle = g; c.fillRect(x + 8, -h + 20, d - 16, h - 36); c.fillStyle = iron; for (let q = x + 12; q < x + d - 10; q += 8) c.fillRect(q, -h + 18, 3, h - 32); } else { c.strokeStyle = rgba(K.light.keyCol, 0.35); c.lineWidth = 1; c.strokeRect(x + 5, -h + 19, d - 10, h - 34); }
        c.fillStyle = C.brass; c.fillRect(x + d / 2 - 8, -h + 15.4, 16, 2.4);
      }
      chipped(c, K, 0, -h, w, h, seed, 0.9);
    },
  });
  paint(ctx, K, rrect(-4, -h - 2, w + 8, 8, 2), { col: lighten(iron, 0.12), box: [-4000, -h - 2, 4000, -h + 6], kind: 'cyl', axis: 'x', tex: MAT.iron, texUnit: 1.6, gloss: 0.8, ao: 0.3, light: 1.2 });
  for (let x = 40; x < w - 30; x += 74) { ctx.fillStyle = rgba(fire, 0.7); ctx.beginPath(); ctx.ellipse(x, -h - 1, 15, 1.8, 0, 0, TAU); ctx.fill(); glow(ctx, x, -h - 2, 22, fire, 0.35, 'screen', 0.5); }
  strand(ctx, K, spline([[6, -h + 10], [w - 6, -h + 10]], false), C.brass, 2, { dark: darken(C.brass, 0.4) });
  paint(ctx, K, poly([[w * 0.4, -h + 9], [w * 0.4 + 24, -h + 9], [w * 0.4 + 23, -h + 36], [w * 0.4 + 2, -h + 33]]), { col: '#e4ddca', box: [w * 0.4, -h + 9, w * 0.4 + 24, -h + 36], kind: 'soft', tex: MAT.linen, ao: 0.4, detail: (c) => { c.fillStyle = '#3f6a8c'; c.fillRect(w * 0.4, -h + 28, 26, 2); c.fillRect(w * 0.4, -h + 15, 26, 2); } });
}

/** The casing of some machine: riveted plate, a dial that is thinking about something, a wheel in the side of it. */
function casing(ctx, K, w, h, seed) {
  const C = K.pal;
  const r = rng(seed * 57 + 13);
  const col = [CASING, '#7c4a3e', '#4e5f78'][seed % 3];
  paint(ctx, K, rrect(0, -h, w, h, 4), {
    col, box: [0, -h, w, 0], kind: 'soft', tex: MAT.tin, texUnit: 2, gloss: 0.3, ao: 0.55, light: 1.2,
    detail: (c) => {
      c.strokeStyle = rgba(K.light.shadowCol, 0.6); c.lineWidth = 1.6; c.strokeRect(5, -h + 9, w - 10, h - 15); c.strokeStyle = rgba(K.light.keyCol, 0.3); c.lineWidth = 0.9; c.strokeRect(6.6, -h + 10.6, w - 13.2, h - 18.2);
      for (let x = 11; x < w - 6; x += 15) for (const y of [-h + 5.4, -3.4]) rivet(c, K, x, y, 1.5, C.tin);
      for (let y = -h + 18; y < -10; y += 15) for (const x of [3, w - 3]) rivet(c, K, x, y, 1.4, C.tin);
      chipped(c, K, 0, -h, w, h, seed + 2, 1.1);
    },
  });
  const cy = -h * 0.5 - 2;
  const R = Math.min(h * 0.3, 27);
  if (w > 120) { // the works, behind a round of glass
    const x = w * 0.28;
    ctx.save(); ctx.fillStyle = '#12161a'; ctx.beginPath(); ctx.arc(x, cy, R + 3, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(x, cy, R, 0, TAU); ctx.clip(); cogwheel(ctx, K, x - R * 0.3, cy + R * 0.2, R * 0.72, 12, C.brass, r()); cogwheel(ctx, K, x + R * 0.62, cy - R * 0.46, R * 0.46, 9, C.copper, r()); ctx.restore();
    ctx.save(); ctx.strokeStyle = hour(K, C.brass); ctx.lineWidth = 3.4; ctx.beginPath(); ctx.arc(x, cy, R + 1.6, 0, TAU); ctx.stroke(); ctx.strokeStyle = rgba('#e8fff8', 0.35); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, cy, R - 4, 3.5, 4.5); ctx.stroke(); ctx.restore();
  }
  dial(ctx, K, w * (w > 120 ? 0.62 : 0.5), cy, R * 0.62, 2 + (seed % 9), 12 * (seed % 5));
  ctx.save(); ctx.strokeStyle = hour(K, C.brass); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(w * (w > 120 ? 0.62 : 0.5), cy, R * 0.66, 0, TAU); ctx.stroke(); ctx.restore();
  if (w > 150) { ctx.save(); ctx.translate(w - 30, cy + 4); ctx.rotate((r() - 0.5) * 0.12); paint(ctx, K, rrect(-17, -11, 34, 22, 1), { col: '#efe4c6', box: [-17, -11, 17, 11], kind: 'flat', face: [-0.3, -0.3], tex: MAT.linen, ao: 0.4, detail: (c) => { c.fillStyle = '#2a2028'; c.textAlign = 'center'; c.font = `900 7.6px ${FONT}`; const [a, b] = [['DO NOT', 'TOUCH'], ['ASK', 'NOBODY'], ['WET', 'PAINT'], ['PLEASE', 'WIND'], ['NOT', 'A STEP']][seed % 5]; c.fillText(a, 0, -1.6); c.fillText(b, 0, 7); } }); ctx.restore(); }
  paint(ctx, K, rrect(-3, -h - 2, w + 6, 8, 2), { col: lighten(PLATE, 0.05), box: [-4000, -h - 2, 4000, -h + 6], kind: 'cyl', axis: 'x', tex: MAT.iron, texUnit: 1.6, gloss: 0.7, ao: 0.3, light: 1.2 });
}

/** A block of whatever suits: long and low is furniture, everything else is a machine that nobody has the drawings for. */
export function fixture(ctx, K, w, h, seed) {
  if (w >= 600) table(ctx, K, w, h, seed);
  else if (h <= 75 && w >= 260) range(ctx, K, w, h, seed);
  else casing(ctx, K, w, h, seed);
}

// ---- gantries -----------------------------------------------------------------------------------------------------------------------------

/** The iron deck of a gantry w wide, its left end at x = 0 and its walking surface at y = 0. `posts`: where the columns under it are. */
export function gantry(ctx, K, w, posts, seed = 1) {
  const C = K.pal;
  paint(ctx, K, rrect(0, 7, w, 13, 1), {
    col: CASING, box: [0, 7, w, 20], kind: 'cyl', axis: 'x', tex: MAT.iron, texUnit: 1.6, tx: seed * 37, gloss: 0.4, ao: 0.4, light: 1.15,
    detail: (c) => { c.fillStyle = rgba('#10181a', 0.6); for (let x = 16; x < w - 12; x += 26) { c.beginPath(); c.moveTo(x - 8, 17.4); c.lineTo(x, 10); c.lineTo(x + 8, 17.4); c.closePath(); c.fill(); } chipped(c, K, 0, 6, w, 15, seed + 5, 1); },
  });
  paint(ctx, K, rrect(-3, 0, w + 6, 7.6, 1), {
    col: PLATE, box: [-3, 0, w + 3, 7.6], kind: 'cyl', axis: 'x', tex: MAT.iron, texUnit: 1.4, tx: seed * 23, gloss: 0.6, ao: 0.3, light: 1.3,
    detail: (c) => { c.fillStyle = rgba('#10181a', 0.5); for (let x = 2; x < w; x += 5.4) c.fillRect(x, 1.4, 1.7, 4); chipped(c, K, -3, 0, w + 6, 8, seed + 1, 0.8); },
  });
  for (const x of posts) { paint(ctx, K, rrect(x - 12, 5, 24, 18, 1.4), { col: lighten(CASING, 0.08), box: [x - 12, 5, x + 12, 23], kind: 'soft', tex: MAT.iron, gloss: 0.5, ao: 0.4 }); for (const [dx, dy] of [[-8, 9], [8, 9], [-8, 19], [8, 19]]) rivet(ctx, K, x + dx, dy, 1.5, C.tin); }
  for (const x of [0, w]) paint(ctx, K, rrect(x - 3.4, -1, 6.8, 23, 1), { col: C.brass, box: [x - 3.4, -1, x + 3.4, 22], kind: 'cyl', axis: 'y', gloss: 0.9, tex: MAT.tin, ao: 0.4 });
}

/** What holds one up: an iron column, its foot at (0, 0), `h` from the floor to the deck. `braces`: which sides have a strut, as for a post (props.js). */
export function column(ctx, K, h, braces) {
  const C = K.pal;
  const hw = POST.w / 2 - 1.4;
  const top = -h + 21;
  for (const dir of braces) { ctx.save(); ctx.translate(dir * 5, -h + 66); ctx.rotate(dir * 0.72); paint(ctx, K, rrect(-2.4, -62, 4.8, 62, 1), { col: darken(CASING, 0.08), box: [-2.4, -62, 2.4, 0], kind: 'cyl', axis: 'y', tex: MAT.iron, gloss: 0.4, ao: 0.5 }); ctx.restore(); }
  paint(ctx, K, rrect(-hw, top, hw * 2, -top + 1, 1), { col: CASING, box: [-hw, top, hw, 1], kind: 'cyl', axis: 'y', tex: MAT.iron, texUnit: 1.4, gloss: 0.6, ao: 0.5, light: 1.15, detail: (c) => chipped(c, K, -hw, top, hw * 2, -top + 2, Math.round(h) % 7, 1), over: (c) => { const g = c.createLinearGradient(0, top, 0, top + 26); g.addColorStop(0, rgba(K.light.shadowCol, 0.7)); g.addColorStop(1, rgba(K.light.shadowCol, 0)); c.globalCompositeOperation = 'multiply'; c.fillStyle = g; c.fillRect(-hw, top, hw * 2, 28); } });
  for (const y of [top + 14, top * 0.5, -9]) paint(ctx, K, rrect(-hw - 2.4, y - 3, hw * 2 + 4.8, 6, 1.4), { col: lighten(CASING, 0.1), box: [-hw - 2.4, y - 3, hw + 2.4, y + 3], kind: 'cyl', axis: 'y', tex: MAT.iron, gloss: 0.6, ao: 0.4 });
  paint(ctx, K, poly([[-13, 3], [-10, -5], [10, -5], [13, 3]]), { col: C.ironDark, box: [-13, -5, 13, 3], kind: 'cyl', axis: 'y', tex: MAT.iron, ao: 0.5, light: 1.2 });
}

// ---- what stands about: nobody has bought any of it -------------------------------------------------------------------------------------

/** Wheels, leaning on one another. */
export function cogHeap(ctx, K, v) {
  const C = K.pal;
  const sets = [[[-26, 30, 14, C.iron], [24, 22, 11, C.brass], [2, 16, 9, C.copper]], [[18, 36, 16, C.iron], [-26, 20, 10, C.copper], [-4, 13, 8, C.brass]], [[-10, 26, 13, C.brass], [26, 26, 12, C.iron], [-38, 13, 8, C.copper]]][v % 3];
  sets.forEach(([x, R, n, col], i) => cogwheel(ctx, K, x, -R + 2, R, n, col, 0.3 + i * 0.5, { far: i ? 0 : 0.2 }));
  for (const [x, a] of [[-44, 0.2], [44, -0.4]]) { ctx.save(); ctx.translate(x, -3); ctx.rotate(a); windingKey(ctx, K, 30, 0.8); ctx.restore(); }
}

/** Bells, finished, with the price on. */
export function bellStock(ctx, K, v) {
  const at = [[[-22, 1.5], [20, 1.15], [46, 0.8]], [[-36, 1], [0, 1.7], [38, 1.05]], [[-12, 1.9], [34, 0.9]]][v % 3];
  for (const [x, s] of at) { ctx.save(); ctx.translate(x, -s * 33); ctx.scale(s, s); bell(ctx, K); ctx.restore(); }
  const [x, s] = at[v === 1 ? 1 : 0];
  strand(ctx, K, spline([[x + 4, -s * 32], [x + s * 10, -s * 27], [x + s * 13, -s * 20]], false, 0.6), K.pal.linen, 0.8);
  ctx.save(); ctx.translate(x + s * 13, -s * 20 + 6); ctx.rotate(0.16); paint(ctx, K, poly([[-9, -5], [-5, -8], [9, -8], [9, 7], [-9, 7]]), { col: '#efe4c6', box: [-9, -8, 9, 7], kind: 'flat', face: [-0.3, -0.3], tex: MAT.linen, ao: 0.4, detail: (c) => { c.fillStyle = '#a8322a'; c.textAlign = 'center'; c.font = `900 7px ${FONT}`; c.fillText(['SOLD', 'HALF', 'CURSED'][v % 3], 0, 0.4); c.font = `900 5px ${FONT}`; c.fillText(['NOT', 'PRICE', 'AS SEEN'][v % 3], 0, 5.6); } }); ctx.restore();
}

/** A crate of spare hands, or legs, or faces. They are all lefts. */
export function spareCrate(ctx, K, v) {
  const C = K.pal;
  const r = rng(v * 23 + 7);
  const what = ['HANDS', 'LEGS', 'FACES'][v % 3];
  for (let i = 0; i < 9; i++) {
    const x = -26 + (i % 5) * 13 + r() * 6; const y = -34 - r() * 8 - (i > 4 ? 6 : 0);
    ctx.save(); ctx.translate(x, y); ctx.rotate((r() - 0.5) * 1.6);
    if (v % 3 === 0) paint(ctx, K, spline([[-3, 6, 0.3], [-4, 0], [-3, -7, 0.6], [0, -9], [3, -7, 0.6], [4, 0], [3, 6, 0.3]], true, 0.6), { col: '#f1ebdc', box: [-4, -9, 4, 6], kind: 'ball', tex: MAT.linen, ao: 0.6, detail: (c) => { for (const q of [-1.6, 0.2, 1.8]) fold(c, K, [[q, -8], [q, -3]], 0.4, 0.5); } });
    else if (v % 3 === 1) { paint(ctx, K, rrect(-2.4, -12, 4.8, 20, 2), { col: '#e8e0cc', box: [-2.4, -12, 2.4, 8], kind: 'cyl', axis: 'y', gloss: 0.4, ao: 0.5 }); paint(ctx, K, spline([[-3, -11, 0.3], [3, -11, 0.3], [3, -15], [-7, -15, 0.3], [-7, -12.6]], true, 0.5), { col: '#2a2630', box: [-7, -15, 3, -11], kind: 'cyl', axis: 'x', gloss: 0.8, ao: 0.3, light: 1.3 }); } else { paint(ctx, K, ellipse(0, 0, 6, 7.4), { col: ENAMEL, box: [-6, -7.4, 6, 7.4], kind: 'ball', gloss: 0.5, ao: 0.5, detail: (c) => { c.fillStyle = rgba('#d8604e', 0.7); c.beginPath(); c.arc(-3, 2, 1.8, 0, TAU); c.arc(3, 2, 1.8, 0, TAU); c.fill(); c.fillStyle = '#241f28'; c.beginPath(); c.arc(-2.2, -1.6, 0.9, 0, TAU); c.arc(2.2, -1.6, 0.9, 0, TAU); c.fill(); c.strokeStyle = '#241f28'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(-2.6, 4.4); c.quadraticCurveTo(0, 3.4, 2.6, 4.4); c.stroke(); } }); }
    ctx.restore();
  }
  paint(ctx, K, rrect(-36, -34, 72, 36, 1.4), { col: C.woodOld, box: [-36, -34, 36, 2], kind: 'soft', tex: MAT.woodAcross, texUnit: 1.5, ao: 0.6, light: 1.15, detail: (c) => { c.strokeStyle = rgba(K.light.shadowCol, 0.65); c.lineWidth = 1.3; for (const y of [-22, -10]) { c.beginPath(); c.moveTo(-36, y); c.lineTo(36, y); c.stroke(); } c.fillStyle = rgba(darken(C.woodOld, 0.28), 0.95); c.fillRect(-36, -34, 6, 36); c.fillRect(30, -34, 6, 36); c.fillStyle = rgba('#efe4c8', 0.85); c.textAlign = 'center'; c.font = `900 12px ${FONT}`; c.fillText(what, 0, -12); } });
}

/** A long case clock waiting for its works, or with somebody in it. */
export function standingClock(ctx, K, v) {
  const C = K.pal;
  const wood = ['#6a3a2e', '#7a5636', '#4c4a52'][v % 3];
  const h = [132, 118, 144][v % 3];
  ctx.save(); ctx.rotate([-0.03, 0.04, 0][v % 3]);
  paint(ctx, K, spline([[-17, 3, 0.1], [-17, -12, 0.2], [-13, -16, 0.2], [-13, -h + 42, 0.2], [-18, -h + 38, 0.2], [-18, -h + 6, 0.2], [-10, -h - 2], [0, -h - 9], [10, -h - 2], [18, -h + 6, 0.2], [18, -h + 38, 0.2], [13, -h + 42, 0.2], [13, -16, 0.2], [17, -12, 0.2], [17, 3, 0.1]], true, 0.4), { col: wood, box: [-18, -h - 9, 18, 3], kind: 'cyl', axis: 'y', tex: MAT.wood, texUnit: 1.6, gloss: 0.3, ao: 0.6, light: 1.2, detail: (c) => { c.globalAlpha = 0.6; c.fillStyle = pattern(c, 'grime', 0.5, v * 11, 4); c.fillRect(-20, -h - 10, 40, h + 14); c.globalAlpha = 1; } });
  ctx.fillStyle = '#120e14'; ctx.fillRect(-8, -h + 48, 16, h - 72);
  if (v % 3 === 2) { for (const y of [-h + 58]) { ctx.fillStyle = '#fff6da'; for (const x of [-3.4, 2.4]) { ctx.beginPath(); ctx.ellipse(x, y, 1.7, 2, 0, 0, TAU); ctx.fill(); } ctx.fillStyle = '#120e14'; for (const x of [-3.8, 2]) { ctx.beginPath(); ctx.arc(x, y, 0.8, 0, TAU); ctx.fill(); } } } else { ctx.save(); ctx.translate(0, -h + 46); ctx.rotate(v ? 0.12 : -0.1); pendulum(ctx, K, h - 92, 5.4); ctx.restore(); }
  ctx.save(); ctx.strokeStyle = hour(K, C.brass); ctx.lineWidth = 1.4; ctx.strokeRect(-8, -h + 48, 16, h - 72); ctx.restore();
  dial(ctx, K, 0, -h + 20, 13, [11, 4, 7][v % 3], [52, 20, 35][v % 3]);
  ctx.restore();
}

/** Pipes, a wheel to turn them off with, and a leak. */
export function pipework(ctx, K, v) {
  const C = K.pal;
  const run = [[[-40, 2], [-40, -54], [18, -54], [18, 2]], [[-34, 2], [-34, -76], [36, -76], [36, -30], [36, 2]], [[-44, 2], [-44, -36], [-6, -36], [-6, -66], [40, -66], [40, 2]]][v % 3];
  const P = new Path2D(); run.forEach(([x, y], i) => (i ? P.lineTo(x, y) : P.moveTo(x, y)));
  ctx.save(); ctx.lineJoin = 'round'; strand(ctx, K, P, C.copper, 11, { dark: darken(C.copper, 0.45), light: lighten(C.copper, 0.12), cap: 'butt' }); ctx.restore();
  for (const [x, y] of run.slice(1, -1)) paint(ctx, K, rrect(x - 8, y - 8, 16, 16, 4), { col: darken(C.copper, 0.1), box: [x - 8, y - 8, x + 8, y + 8], kind: 'ball', gloss: 0.8, tex: MAT.iron, ao: 0.5 });
  const [wx, wy] = [(run[1][0] + run[2][0]) / 2, run[1][1]];
  paint(ctx, K, rrect(wx - 2, wy - 18, 4, 16, 1), { col: C.iron, box: [wx - 2, wy - 18, wx + 2, wy - 2], kind: 'cyl', axis: 'y', gloss: 0.8, ao: 0.4 });
  paint(ctx, K, ellipse(wx, wy - 19, 13, 3.6), { col: '#a8392c', box: [wx - 13, wy - 22.6, wx + 13, wy - 15.4], kind: 'ball', gloss: 0.7, tex: MAT.tin, ao: 0.5, detail: (c) => chipped(c, K, wx - 13, wy - 23, 26, 8, v + 3, 1) });
  for (let i = 0; i < 4; i++) glow(ctx, run.at(-2)[0] + 10 + i * 7, run.at(-2)[1] - 4 - i * 8, 7 + i * 3, '#e6eeea', 0.34 - i * 0.06, 'source-over');
}

/** A ladle of bell metal on a crane, waiting for a mould. It has been waiting for some time and is still very warm. */
export function ladle(ctx, K, v) {
  const C = K.pal;
  const { fire, hot } = fires(K);
  const h = 208;
  for (const x of [-52, 52]) paint(ctx, K, rrect(x - 6, -h, 12, h + 3, 1), { col: CASING, box: [x - 6, -h, x + 6, 3], kind: 'cyl', axis: 'y', tex: MAT.iron, texUnit: 1.5, gloss: 0.5, ao: 0.5, detail: (c) => chipped(c, K, x - 6, -h, 12, h, 4 + v, 1) });
  paint(ctx, K, rrect(-64, -h - 10, 128, 14, 1.4), { col: lighten(CASING, 0.05), box: [-64, -h - 10, 64, 4 - h], kind: 'cyl', axis: 'x', tex: MAT.iron, texUnit: 1.5, gloss: 0.5, ao: 0.5, detail: (c) => { for (let x = -56; x < 60; x += 14) rivet(c, K, x, -h - 3, 1.7, C.tin); } });
  const y = v % 2 ? -96 : -120;
  const chain = new Path2D(); for (let q = -h + 4; q < y - 26; q += 7) { chain.moveTo(0, q); chain.ellipse(0, q + 3.5, q % 2 ? 1.4 : 2.4, 3.4, 0, -Math.PI / 2, TAU - Math.PI / 2); } strand(ctx, K, chain, C.iron, 1.3, { dark: C.ironDark });
  const B = new Path2D(); B.moveTo(-24, y); B.quadraticCurveTo(-24, y - 30, 0, y - 30); B.quadraticCurveTo(24, y - 30, 24, y); strand(ctx, K, B, C.iron, 3, { dark: C.ironDark });
  glow(ctx, 0, y, 60, fire, 0.5);
  paint(ctx, K, spline([[-26, y - 4, 0.2], [-23, y + 26], [-13, y + 36, 0.4], [13, y + 36, 0.4], [23, y + 26], [26, y - 4, 0.2]], true, 0.5), { col: '#4a4147', box: [-26, y - 4, 26, y + 36], kind: 'cyl', axis: 'y', tex: MAT.iron, texUnit: 1.4, ao: 0.6, light: 1.3, over: (c) => { const g = c.createLinearGradient(0, y - 4, 0, y + 22); g.addColorStop(0, rgba(fire, 0.9)); g.addColorStop(1, rgba(fire, 0)); c.fillStyle = g; c.fillRect(-28, y - 5, 56, 28); } });
  ctx.fillStyle = hot; ctx.beginPath(); ctx.ellipse(0, y - 3, 25, 4.4, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#fff4d0'; ctx.beginPath(); ctx.ellipse(-3, y - 3.4, 15, 2.2, 0, 0, TAU); ctx.fill();
  if (v % 2) { ctx.save(); ctx.translate(38, -h + 30); ctx.rotate(0.05); strand(ctx, K, spline([[-11, -26], [-10, -9]], false), C.linen, 0.9); strand(ctx, K, spline([[11, -26], [10, -9]], false), C.linen, 0.9); paint(ctx, K, rrect(-27, -9, 54, 20, 1), { col: '#efe4c6', box: [-27, -9, 27, 11], kind: 'flat', face: [-0.3, -0.3], tex: MAT.linen, ao: 0.4, detail: (c) => { c.textAlign = 'center'; c.fillStyle = '#a8322a'; c.font = `900 8.4px ${FONT}`; c.fillText('CAUTION:', 0, -0.6); c.fillText('SOUP', 0, 8); } }); ctx.restore(); }
}

// ---- the way through ---------------------------------------------------------------------------------------------------------------------

/** What a gate stands in here: two columns and a lintel, for a gap `half` to each side. Same size as the one in the churchyard (yard.js). */
export function worksGate(ctx, K, half) {
  const C = K.pal;
  for (const s of [-1, 1]) {
    const x = s * (half + 11);
    paint(ctx, K, rrect(x - 10, -214, 20, 217, 1.4), { col: '#7c4a3e', box: [x - 10, -214, x + 10, 3], kind: 'cyl', axis: 'y', tex: MAT.iron, texUnit: 1.8, gloss: 0.5, ao: 0.6, light: 1.15, detail: (c) => chipped(c, K, x - 10, -214, 20, 218, 5 + s, 1) });
    for (const y of [-204, -110, -10]) { paint(ctx, K, rrect(x - 12.4, y - 5, 24.8, 10, 1.6), { col: C.brass, box: [x - 12.4, y - 5, x + 12.4, y + 5], kind: 'cyl', axis: 'y', tex: MAT.tin, gloss: 0.9, ao: 0.5 }); }
  }
  paint(ctx, K, spline([[-58, -206, 0.1], [-58, -226, 0.2], [-30, -236], [0, -239], [30, -236], [58, -226, 0.2], [58, -206, 0.1]], true, 0.5), { col: '#2f4f63', box: [-58, -239, 58, -206], kind: 'soft', tex: MAT.tin, texUnit: 2, gloss: 0.7, ao: 0.5, light: 1.2, detail: (c) => { c.strokeStyle = lighten(C.brass, 0.05); c.lineWidth = 1.6; c.strokeRect(-53, -225, 106, 15.4); c.textAlign = 'center'; c.fillStyle = '#f3ead2'; c.font = `900 13px ${FONT}`; c.fillText('GUESTS ONLY', 0, -212.6); chipped(c, K, -58, -240, 116, 36, 8, 0.7); } });
}

/** One leaf of it: iron, with a porthole, its hinge at (0, 0), running in along +x (dir 1) or -x (dir -1). */
export function worksLeaf(ctx, K, dir, half) {
  const C = K.pal;
  const w = half - 0.8;
  const x0 = dir > 0 ? 0 : -w;
  paint(ctx, K, rrect(x0, -198, w, 196, 1), {
    col: CASING, box: [x0, -198, x0 + w, -2], kind: 'soft', tex: MAT.tin, texUnit: 1.8, gloss: 0.7, ao: 0.6, light: 1.15,
    detail: (c) => { for (const y of [-190, -134, -72, -12]) { c.fillStyle = rgba(darken(CASING, 0.25), 0.9); c.fillRect(x0, y, w, 7); for (let x = x0 + 5; x < x0 + w; x += 9) rivet(c, K, x, y + 3.5, 1.3, C.tin); } chipped(c, K, x0, -198, w, 196, dir > 0 ? 3 : 9, 1.2); },
  });
  const cx = x0 + w / 2;
  ctx.fillStyle = '#1a1312'; ctx.beginPath(); ctx.arc(cx, -156, 9, 0, TAU); ctx.fill(); glow(ctx, cx, -154, 10, fires(K).fire, 0.85); ctx.save(); ctx.strokeStyle = hour(K, C.brass); ctx.lineWidth = 2.6; ctx.beginPath(); ctx.arc(cx, -156, 9.6, 0, TAU); ctx.stroke(); ctx.restore();
}

/** Where the bell on the crane is: the middle of it, from the foot of the crane. */
export const CRANE_BELL = Object.freeze([0, -262]);
/** The end of a March in the works: a crane with the last bell of the batch on it. */
export function crane(ctx, K) {
  const C = K.pal;
  for (const [x, lean] of [[-58, 0.13], [58, -0.13]]) { ctx.save(); ctx.translate(x, 2); ctx.rotate(lean); paint(ctx, K, rrect(-7, -300, 14, 302, 1), { col: '#7c4a3e', box: [-7, -300, 7, 2], kind: 'cyl', axis: 'y', tex: MAT.iron, texUnit: 1.8, gloss: 0.5, ao: 0.6, light: 1.15, detail: (c) => chipped(c, K, -7, -300, 14, 302, 4, 1) }); ctx.restore(); }
  for (const [y, w] of [[-96, 47], [-190, 35]]) paint(ctx, K, rrect(-w, y - 4, w * 2, 8, 1), { col: '#6a3f36', box: [-w, y - 4, w, y + 4], kind: 'cyl', axis: 'x', tex: MAT.iron, texUnit: 1.6, ao: 0.5 });
  paint(ctx, K, rrect(-46, -314, 92, 18, 2), { col: lighten('#7c4a3e', 0.05), box: [-46, -314, 46, -296], kind: 'cyl', axis: 'x', tex: MAT.iron, texUnit: 1.8, gloss: 0.5, ao: 0.6, light: 1.2, detail: (c) => { for (let x = -38; x < 44; x += 12.6) rivet(c, K, x, -305, 2, C.tin); } });
  cogwheel(ctx, K, 62, -128, 17, 11, C.brass, 0.2);
  ctx.save(); ctx.translate(-16, -140); ctx.rotate(0.03); paint(ctx, K, rrect(-25, -13, 50, 27, 1), { col: '#efe4c6', box: [-25, -13, 25, 14], kind: 'flat', face: [-0.3, -0.3], tex: MAT.linen, ao: 0.4, detail: (c) => { c.textAlign = 'center'; c.fillStyle = '#2a2028'; c.font = `900 9px ${FONT}`; c.fillText('LAST ONE.', 0, -2); c.fillText('RING IT', 0, 8.4); } }); ctx.restore();
}

// ---- the great window ----------------------------------------------------------------------------------------------------------------------

/** How far the great window reaches from its middle. */
export const WINDOW_R = 176;
/** The clock on the front of the building, seen from inside: the numerals are backwards, and so is everybody's opinion of the time. `day`: 0 night, 1 morning. */
export function greatWindow(ctx, K, day) {
  const C = K.pal;
  const R = WINDOW_R;
  const sky = mix('#24345c', '#ffd89a', day);
  ctx.save();
  const g = ctx.createRadialGradient(-R * 0.2, R * 0.4, R * 0.1, 0, 0, R);
  g.addColorStop(0, mix(sky, '#ffffff', 0.12 + 0.45 * day)); g.addColorStop(0.6, sky); g.addColorStop(1, mix(sky, K.light.shadowCol, 0.4));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
  ctx.globalAlpha = 0.35; ctx.fillStyle = pattern(ctx, 'grime', 1.4, 7, 7); ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
  ctx.fillStyle = rgba('#17131c', 0.86); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `900 27px ${FONT}`;
  ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((n, i) => { const a = -(i / 12) * TAU; ctx.save(); ctx.rotate(a); ctx.translate(0, -R * 0.82); ctx.scale(-1, 1); ctx.fillText(n, 0, 0); ctx.restore(); });
  ctx.strokeStyle = rgba('#17131c', 0.86); ctx.lineWidth = 2; for (const d of [0.7, 0.93]) { ctx.beginPath(); ctx.arc(0, 0, R * d, 0, TAU); ctx.stroke(); }
  ctx.lineWidth = 3; for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + TAU / 24; ctx.beginPath(); ctx.moveTo(Math.cos(a) * R * 0.14, Math.sin(a) * R * 0.14); ctx.lineTo(Math.cos(a) * R, Math.sin(a) * R); ctx.stroke(); }
  ctx.restore();
  const ring = new Path2D(); ring.arc(0, 0, R + 15, 0, TAU);
  ctx.save(); ctx.lineWidth = 26; ctx.strokeStyle = hour(K, BRICK); ctx.beginPath(); ctx.arc(0, 0, R + 11, 0, TAU); ctx.stroke(); ctx.lineWidth = 1.6; ctx.strokeStyle = rgba(K.light.shadowCol, 0.55); for (let i = 0; i < 48; i++) { const a = (i / 48) * TAU; ctx.beginPath(); ctx.moveTo(Math.cos(a) * R, Math.sin(a) * R); ctx.lineTo(Math.cos(a) * (R + 24), Math.sin(a) * (R + 24)); ctx.stroke(); } ctx.lineWidth = 7; ctx.strokeStyle = hour(K, C.brass); ctx.beginPath(); ctx.arc(0, 0, R + 1, 0, TAU); ctx.stroke(); ctx.lineWidth = 1.6; ctx.strokeStyle = rgba('#fff2c4', 0.6); ctx.beginPath(); ctx.arc(0, 0, R + 2, 3.4, 4.7); ctx.stroke(); ctx.restore();
}
/** One hand of it, along -y from (0, 0). */
export function windowHand(ctx, K, len, w) { ctx.fillStyle = '#17131c'; ctx.beginPath(); ctx.moveTo(-w * 0.4, 18); ctx.lineTo(-w * 0.5, -len * 0.6); ctx.lineTo(-w * 1.3, -len * 0.62); ctx.lineTo(0, -len); ctx.lineTo(w * 1.3, -len * 0.62); ctx.lineTo(w * 0.5, -len * 0.6); ctx.lineTo(w * 0.4, 18); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.arc(0, 0, w * 1.5, 0, TAU); ctx.fill(); }

// ---- the clock tower ----------------------------------------------------------------------------------------------------------------------------

/** A bay of the clock tower: this wide, and a storey high. Its lower left corner is at (0, 0). */
export const WORKS_BAY = Object.freeze({ w: 400, h: 500 });
const EVEN = WORKS_BAY.w / 256 / 2; // texture grain that comes out even at the edges of a bay (belfry.js)
/** What each kind of bay has in it. */
const KINDS = { brick: {}, gears: { gears: [[150, -300, 92, 26], [292, -218, 58, 18], [262, -374, 40, 13]] }, train: { gears: [[250, -260, 110, 30], [112, -352, 56, 17], [96, -196, 44, 14]] }, weights: { weights: true }, dial: { dial: [200, -262, 128] }, hours: { board: true }, pipes: { pipes: true } };
export const WORKS_BAYS = Object.freeze(Object.keys(KINDS));

export function worksBay(ctx, K, kind) {
  const C = K.pal;
  const Ls = K.light.shadowCol;
  const what = KINDS[kind];
  const { w: W, h: H } = WORKS_BAY;
  const { fire } = fires(K);
  const r = rng(1300 + WORKS_BAYS.indexOf(kind) * 77);
  ctx.save();
  ctx.beginPath(); ctx.rect(0, -H, W, H); ctx.clip();
  paint(ctx, K, rrect(0, -H, W, H, 0), {
    col: BRICK, box: [-4000, -H, 4000, 0], kind: 'flat', face: [-0.5, -0.1], tex: [['stone', EVEN, 'overlay', 0.6], ['blotch', EVEN * 2, 'multiply', 0.35], ['grain', EVEN / 2, 'overlay', 0.3]], ao: 0, rim: false, bounce: false, shade: 0.55, light: 0.55,
    detail: (c) => {
      for (let row = 0; row * 20 < H; row++) for (let x = row % 2 ? -20 : 0; x < W; x += 40) { const y = -row * 20; const v = r(); if (x >= 0 && x + 40 <= W) { c.fillStyle = v < 0.55 ? rgba(Ls, v * 0.36) : rgba(K.light.keyCol, (v - 0.55) * 0.3); c.fillRect(x, y - 20, 40, 20); } c.strokeStyle = rgba(Ls, 0.4); c.lineWidth = 1.2; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 20); c.moveTo(x, y); c.lineTo(x + 40, y); c.stroke(); }
      c.globalAlpha = 0.45; c.fillStyle = pattern(c, 'grime', EVEN, 0, 0); c.fillRect(0, -H, W, H); c.globalAlpha = 1;
    },
  });
  const shade = ctx.createLinearGradient(0, -H, 0, 0);
  for (const [t, a] of [[0, 0.74], [0.14, 0.36], [0.45, 0.12], [0.85, 0.1], [1, 0.4]]) shade.addColorStop(t, rgba(Ls, a));
  ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = shade; ctx.fillRect(0, -H, W, H); ctx.globalCompositeOperation = 'source-over';
  if (what.gears) { // an opening in the brick, and the works going round behind it
    const P = rrect(26, -452, W - 52, 390, 14);
    ctx.save(); ctx.fillStyle = mix(K.level.works ? K.level.works.back : '#16262c', '#000000', 0.25); ctx.fill(P); ctx.clip(P);
    glow(ctx, 200, -70, 240, fire, 0.5);
    what.gears.forEach(([x, y, R, n], i) => cogwheel(ctx, K, x, y, R, n, [C.brass, C.iron, C.copper][i], 0.2 + i, { shade: 1.05 }));
    ctx.lineWidth = 26; ctx.strokeStyle = rgba(Ls, 0.6); ctx.stroke(P); ctx.restore();
    ctx.save(); ctx.lineWidth = 9; ctx.strokeStyle = hour(K, CASING); ctx.stroke(P); ctx.lineWidth = 1.6; ctx.strokeStyle = rgba(K.light.keyCol, 0.4); ctx.stroke(rrect(22.4, -455.6, W - 44.8, 397.2, 16)); ctx.restore();
    for (let i = 0; i < 9; i++) { rivet(ctx, K, 40 + i * 40, -452, 2.6, C.tin); rivet(ctx, K, 40 + i * 40, -62, 2.6, C.tin); }
  }
  if (what.dial) { // the back of one of the four faces, with whatever light there is behind it
    const [x, y, R] = what.dial;
    ctx.save(); ctx.translate(x, y); ctx.scale(R / WINDOW_R, R / WINDOW_R); greatWindow(ctx, K, 0.62); ctx.save(); ctx.rotate(-2.1); windowHand(ctx, K, 92, 9); ctx.restore(); ctx.save(); ctx.rotate(0.9); windowHand(ctx, K, 138, 7); ctx.restore(); ctx.restore();
    glow(ctx, x, y, R * 1.9, '#ffe2ae', 0.24);
  }
  if (what.weights) for (const [x, y, s] of [[96, -132, 1.3], [200, -232, 1.7], [306, -90, 1.3]]) { // half a ton each, on their way down, very slowly
    strand(ctx, K, spline([[x, -H - 4], [x, y - 54 * s]], false), C.iron, 3, { dark: C.ironDark });
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s); paint(ctx, K, rrect(-15, -54, 30, 54, 3), { col: '#6f747c', box: [-15, -54, 15, 0], kind: 'cyl', axis: 'y', gloss: 0.8, tex: MAT.iron, texUnit: 1.6, ao: 0.6, light: 1.2, detail: (c) => { c.fillStyle = C.brass; c.fillRect(-16, -46, 32, 4); c.fillRect(-16, -11, 32, 4); chipped(c, K, -15, -54, 30, 54, 4, 1); } }); ctx.restore();
  }
  if (what.board) { // the day, as arranged
    ctx.save(); ctx.translate(200, -270); ctx.rotate(-0.02);
    paint(ctx, K, rrect(-88, -62, 176, 126, 3), { col: '#2f4f63', box: [-88, -62, 88, 64], kind: 'soft', tex: MAT.tin, texUnit: 2, gloss: 0.4, ao: 0.5, detail: (c) => { c.strokeStyle = lighten(C.brass, 0.05); c.lineWidth = 2.4; c.strokeRect(-82, -56, 164, 114); c.fillStyle = '#f3ead2'; c.textAlign = 'center'; c.font = `900 19px ${FONT}`; c.fillText('THE DAY', 0, -32); c.font = `800 14.5px ${FONT}`; [['TEA', '4.00'], ['DINNER', '8.00'], ['GUESTS', 'LATE'], ['BED', 'NEVER']].forEach(([a, b], i) => { c.textAlign = 'left'; c.fillText(a, -68, -8 + i * 18); c.textAlign = 'right'; c.fillText(b, 68, -8 + i * 18); }); chipped(c, K, -88, -62, 176, 126, 6, 0.7); } });
    ctx.restore();
  }
  if (what.pipes) { const P = new Path2D(); P.moveTo(90, -H); P.lineTo(90, -330); P.lineTo(250, -330); P.lineTo(250, -150); P.lineTo(330, -150); P.lineTo(330, 0); strand(ctx, K, P, C.copper, 15, { dark: darken(C.copper, 0.45), light: lighten(C.copper, 0.1), cap: 'butt' }); for (const [x, y] of [[90, -330], [250, -330], [250, -150], [330, -150]]) paint(ctx, K, rrect(x - 11, y - 11, 22, 22, 5), { col: darken(C.copper, 0.1), box: [x - 11, y - 11, x + 11, y + 11], kind: 'ball', gloss: 0.8, tex: MAT.iron, ao: 0.5 }); dial(ctx, K, 170, -330, 22, 9, 40); }
  // a column at each side of the bay: half here, half next door
  for (const x of [0, W]) { paint(ctx, K, rrect(x - 11, -H, 22, H, 0), { col: CASING, box: [x - 11, -H, x + 11, 0], kind: 'cyl', axis: 'y', tex: MAT.iron, texUnit: 1.6, ty: 0, gloss: 0.4, ao: 0.5, rimK: 0.5 }); for (let y = -H + 30; y < 0; y += 62) paint(ctx, K, rrect(x - 13.4, y - 4, 26.8, 8, 0), { col: lighten(CASING, 0.08), box: [x - 13.4, y - 4, x + 13.4, y + 4], kind: 'cyl', axis: 'y', tex: MAT.iron, ao: 0.4, rim: false }); }
  ctx.restore();
}

/** What a gantry in the tower stands on: an iron bracket, its top at (0, 0). `dir`: which way it leans. */
export function ironBracket(ctx, K, dir) {
  paint(ctx, K, rrect(-4, 0, 8, 52, 1), { col: CASING, box: [-4, 0, 4, 52], kind: 'cyl', axis: 'y', tex: MAT.iron, gloss: 0.5, ao: 0.5 });
  const S = new Path2D(); S.moveTo(0, 47); S.quadraticCurveTo(dir * 34, 42, dir * 40, 5);
  strand(ctx, K, S, CASING, 5, { dark: darken(CASING, 0.45), light: lighten(CASING, 0.12) });
  rivet(ctx, K, 0, 8, 1.8, K.pal.tin); rivet(ctx, K, 0, 42, 1.8, K.pal.tin);
}

/** The rail along the top of the clock room, `w` wide, its middle at y = 0: what the head of the household goes about on. */
export function overheadRail(ctx, K, w) {
  paint(ctx, K, rrect(-6, -9, w + 12, 18, 1), { col: '#7c4a3e', box: [-6, -9, w + 6, 9], kind: 'cyl', axis: 'x', tex: MAT.iron, texUnit: 2, gloss: 0.5, ao: 0.5, light: 1.2, detail: (c) => { for (let x = 20; x < w; x += 40) rivet(c, K, x, 0, 2.2, K.pal.tin); chipped(c, K, -6, -9, w + 12, 18, 7, 1); } });
}

/** A wheel as big as a cartwheel, for what turns in the backdrop and behind the camp. */
export const bigEscapeWheel = (ctx, K, R) => escapeWheel(ctx, K, R, 0, 24);
