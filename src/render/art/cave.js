// The inside of Deepwarren: a floor with rails along it, rock overhead, walls of other people's luggage, and what stands about. It is
// painted under one of the underground lights (style.js), like everything else; world.js and tower.js say where it goes.

import { darken, lighten, mix, rgba } from './color.js';
import { TILE } from './ground.js';
import { ellipse, fold, glow, paint, poly, rrect, spline, strand, unitScale } from './paint.js';
import { clods, hour, signpost } from './props.js';
import { rng } from './rand.js';
import { MAT, pattern } from './tex.js';

const TAU = Math.PI * 2;
const FONT = "Grandstander, 'Trebuchet MS', sans-serif";
export const ROCK = '#6b5a62';
const EARTH = '#6e5650';
const FLAME = '#ffb85a';
const SOCKS = ['#a8493a', '#7d8fae', '#5f7a5c', '#c2a05c', '#7d5f78', '#cfc6b2'];

/** The left edge of a piece thins out, so that it can follow any other (see ground.js). */
function seam(ctx, x0, y0, h) {
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  const fade = ctx.createLinearGradient(x0, 0, 0, 0);
  fade.addColorStop(0, 'rgba(0,0,0,1)'); fade.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = fade; ctx.fillRect(x0 - 6, y0, 6 - x0, h);
  ctx.restore();
}

// ---- underfoot ---------------------------------------------------------------------------------------------------

/** Piece number v of the floor: trodden earth over rock, with a line of rails let into it. The ground line is at y = 0. */
export function floorTile(ctx, K, v) {
  const C = K.pal;
  const Ls = K.light.shadowCol;
  const r = rng(1771 + v * 97);
  const { step: W, seam: over, down } = TILE;
  const x0 = -over; const x1 = W + 2;
  const wide = (y0, y1) => [-9000, y0, 9000, y1];
  paint(ctx, K, rrect(x0 - 4, 14, x1 - x0 + 8, down, 0), {
    col: mix(ROCK, EARTH, 0.5), box: wide(14, down), kind: 'flat', face: [0, -0.2], tex: MAT.earth, texUnit: 0.7, tx: v * 41, ty: v * 59, ao: 0, rim: false, bounce: false, cast: false,
    detail: (c) => {
      for (let i = 0; i < 20; i++) { // the rock it was all cut from
        const x = r() * (W - over); const y = 34 + r() * 90; const s = 5 + r() * r() * 20;
        paint(c, K, spline([[x - s, y], [x - s * 0.5, y - s * 0.6], [x + s * 0.4, y - s * 0.55], [x + s, y + s * 0.1], [x + s * 0.4, y + s * 0.6], [x - s * 0.6, y + s * 0.5]], true, 0.4), { col: mix(ROCK, '#8d7a7c', r() * 0.4), box: [x - s, y - s, x + s, y + s], kind: 'ball', tex: MAT.stone, ao: 0.8, rim: false, cast: false, shade: 0.9 });
      }
      clods(c, K, r, 60, x0, 24, x1, 120);
    },
  });
  ctx.save();
  const deep = ctx.createLinearGradient(0, 16, 0, 124); deep.addColorStop(0, rgba(Ls, 0.06)); deep.addColorStop(1, rgba(Ls, 0.72));
  ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = deep; ctx.fillRect(x0 - 4, 14, x1 - x0 + 8, down); ctx.restore();
  // the trodden top of it
  const lip = [[x1 + 8, 0], [x0 - 8, 0]];
  for (let x = x0 - 8; x <= x1 + 8; x += 9) lip.push([x, 24 + 2 * Math.sin((x / W) * TAU * 4) + (r() - 0.5) * 5]);
  const P = poly(lip);
  ctx.save(); const S = unitScale(ctx); ctx.shadowColor = rgba(Ls, 0.7); ctx.shadowBlur = 5 * S; ctx.shadowOffsetY = 3 * S; ctx.fillStyle = EARTH; ctx.fill(P); ctx.restore();
  paint(ctx, K, P, {
    col: lighten(EARTH, 0.08), box: wide(0, 30), kind: 'flat', face: [0, -1], tex: MAT.earth, texUnit: 0.6, tx: v * 67, ao: 0, rim: false, bounce: false, cast: false, shade: 0.5,
    over: (c) => {
      const all = (mode, stops, col) => { const g = c.createLinearGradient(0, 0, 0, 28); for (const [t, a] of stops) g.addColorStop(t, rgba(col, a)); c.globalCompositeOperation = mode; c.fillStyle = g; c.fillRect(x0 - 4, 0, x1 - x0 + 8, 34); };
      all('screen', [[0, 0.26], [0.35, 0]], K.light.keyCol); all('multiply', [[0.4, 0], [1, 0.6]], Ls);
      c.globalCompositeOperation = 'source-over';
      clods(c, K, r, 70, x0, 3, x1, 24);
      for (let i = 0; i < 2; i++) { // standing water, with a lamp in it
        const x = 60 + r() * (W - 150); const w = 16 + r() * 16;
        c.save(); c.translate(x, 18 + r() * 2); c.scale(1, 0.1);
        c.fillStyle = rgba(mix(Ls, '#0d1a24', 0.4), 0.6); c.beginPath(); c.arc(0, 0, w, 0, TAU); c.fill();
        const g = c.createRadialGradient(-w * 0.3, 0, 0, -w * 0.3, 0, w * 0.6); g.addColorStop(0, rgba(FLAME, 0.6)); g.addColorStop(1, rgba(FLAME, 0)); c.fillStyle = g; c.fillRect(-w, -w, w * 2, w * 2); c.restore();
      }
    },
  });
  // sleepers, and the near rail of two; the far one is only a gleam
  const at = (x) => x;
  ctx.save(); ctx.strokeStyle = rgba(hour(K, C.ironDark), 0.9); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x0 - 4, 3); ctx.lineTo(x1 + 4, 3); ctx.stroke(); ctx.restore();
  for (let x = -26; x < W; x += 40) {
    if ((v === 2 && x === 174)) continue; // somebody needed one
    paint(ctx, K, poly([[at(x) - 7, 3.4], [at(x) + 9, 3.4], [at(x) + 6, 12.6], [at(x) - 11, 12.6]]), { col: mix(C.woodOld, C.woodDark, 0.4 + r() * 0.3), box: [x - 11, 3, x + 9, 13], kind: 'flat', face: [0, -1], tex: MAT.woodAcross, ao: 0.4, rim: false, castK: 0.6 });
  }
  paint(ctx, K, rrect(x0 - 6, 8, x1 - x0 + 12, 3.4, 0.6), { col: C.iron, box: wide(8, 11.4), kind: 'cyl', axis: 'x', tex: MAT.iron, ao: 0, rim: false, gloss: 0.6, detail: (c) => { c.globalAlpha = 0.7; c.fillStyle = pattern(c, 'rust', 0.3, v * 31, 0); c.fillRect(x0 - 6, 7, x1 - x0 + 12, 6); } });
  ctx.save(); ctx.strokeStyle = rgba(mix(K.light.keyCol, '#ffffff', 0.3), 0.7); ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(x0 - 6, 8.4); ctx.lineTo(x1 + 6, 8.4); ctx.stroke(); ctx.restore();
  seam(ctx, x0, -TILE.up - 6, down + TILE.up + 12);
}

// ---- overhead ----------------------------------------------------------------------------------------------------

/** A piece of the roof: how far apart they are laid, how far each overlaps the last, its reach above and below the line, how many there are. */
export const ROOF_TILE = Object.freeze({ step: 520, seam: 44, up: 210, down: 80, kinds: 4 });

/** Piece number v of the rock overhead; its underside is at y = 0, more or less, and things hang from it. */
export function roofTile(ctx, K, v) {
  const C = K.pal;
  const Ls = K.light.shadowCol;
  const r = rng(2331 + v * 89);
  const { step: W, seam: over, up } = ROOF_TILE;
  const x0 = -over; const x1 = W + 2;
  // roots first: they come through from whatever is growing up there
  ctx.save(); ctx.lineCap = 'round';
  for (let i = 0; i < 13; i++) {
    const x = r() * W; const len = 12 + r() * r() * 46;
    ctx.strokeStyle = rgba(hour(K, mix(C.woodOld, C.soilDark, 0.3 + r() * 0.4)), 0.85); ctx.lineWidth = 0.8 + r() * 1.4;
    ctx.beginPath(); ctx.moveTo(x, -6); ctx.bezierCurveTo(x + (r() - 0.5) * 12, len * 0.35, x + (r() - 0.5) * 16, len * 0.7, x + (r() - 0.5) * 22, len); ctx.stroke();
  }
  ctx.restore();
  const edge = [[x1 + 8, -up - 4], [x0 - 8, -up - 4]];
  for (let x = x0 - 8; x <= x1 + 8; x += 13) { // teeth of rock, every so often; no lower than a gob's fingers
    const t = Math.sin((x / W) * TAU * 3 + v) * 3 + Math.sin((x / W) * TAU * 7) * 2;
    edge.push([x, 1 + t + (r() - 0.5) * 6 + (r() < 0.16 ? 6 + r() * 13 : 0), 0.35]);
  }
  paint(ctx, K, spline(edge, true, 0.4), {
    col: ROCK, box: [-9000, -up, 9000, 16], kind: 'flat', face: [0, 0.6], tex: MAT.stone, texUnit: 1.6, tx: v * 71, ty: v * 23, ao: 0, bounce: false, cast: false, shade: 1.1, rimK: 0.5,
    detail: (c) => {
      for (let i = 0; i < 26; i++) { // slabs, each with a light side and a dark
        const x = r() * W; const y = -r() * r() * up; const s = 14 + r() * 40;
        c.fillStyle = rgba(r() < 0.5 ? Ls : K.light.keyCol, 0.07 + r() * 0.1); c.beginPath(); c.moveTo(x - s, y); c.lineTo(x - s * 0.3, y - s * 0.6); c.lineTo(x + s, y - s * 0.4); c.lineTo(x + s * 0.7, y + s * 0.3); c.closePath(); c.fill();
      }
      c.strokeStyle = rgba(Ls, 0.6); c.lineWidth = 1.4; c.lineJoin = 'round';
      for (let i = 0; i < 7; i++) { let x = r() * W; let y = -r() * 120; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (r() - 0.4) * 34; y += (r() - 0.35) * 22; c.lineTo(x, y); } c.stroke(); }
      c.globalAlpha = 0.5; c.fillStyle = pattern(c, 'lichen', 0.7, v * 13, 9); c.fillRect(x0 - 8, -60, W + 60, 90); c.globalAlpha = 1;
      const dark = c.createLinearGradient(0, -up, 0, 10); dark.addColorStop(0, rgba(mix(Ls, '#000000', 0.4), 0.96)); dark.addColorStop(0.55, rgba(Ls, 0.6)); dark.addColorStop(1, rgba(Ls, 0));
      c.fillStyle = dark; c.fillRect(x0 - 8, -up - 4, W + 60, up + 24);
    },
    over: (c) => { c.strokeStyle = rgba(K.light.keyCol, 0.16); c.lineWidth = 4; c.stroke(spline(edge.slice(2), false, 0.4)); },
  });
  // small lights: something that grows
  for (let i = 0; i < 5; i++) { const x = 20 + r() * (W - 60); const y = 2 + r() * 5; for (let k = 0; k < 3; k++) { const px = x + k * 5 - 5; const h = 3 + r() * 4; ctx.fillStyle = mix(K.level.cave.glow, '#ffffff', 0.3); ctx.beginPath(); ctx.ellipse(px, y + h, 2.4, 1.6, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = rgba(K.level.cave.glow, 0.5); ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(px, y - 3); ctx.lineTo(px, y + h); ctx.stroke(); } glow(ctx, x, y + 5, 20, K.level.cave.glow, 0.42); }
  if (v === 1 || v === 3) hanging(ctx, K, v === 1 ? 300 : 170, v);
  seam(ctx, x0, -up - 6, up + ROOF_TILE.down + 10);
}

/** Something on a hook: a lamp, or the week's wash, all of it odd. */
function hanging(ctx, K, x, v) {
  const C = K.pal;
  if (v === 1) {
    strand(ctx, K, spline([[x, -4], [x + 1, 18]], false), C.ironDark, 1.6);
    paint(ctx, K, poly([[x - 7, 20], [x + 7, 20], [x + 10, 25], [x - 10, 25]]), { col: C.ironDark, box: [x - 10, 20, x + 10, 25], kind: 'cyl', axis: 'y', tex: MAT.iron, ao: 0.5 });
    ctx.fillStyle = rgba('#fff0c4', 0.85); ctx.fill(rrect(x - 7, 25, 14, 15, 2)); glow(ctx, x, 32, 46, FLAME, 0.8); glow(ctx, x, 33, 8, '#ffffff', 0.9, 'source-over');
    for (const dx of [-7, 0, 7]) { ctx.strokeStyle = hour(K, C.ironDark); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x + dx, 25); ctx.lineTo(x + dx, 40); ctx.stroke(); }
    paint(ctx, K, rrect(x - 8, 39, 16, 3, 1), { col: C.ironDark, box: [x - 8, 39, x + 8, 42], kind: 'cyl', axis: 'x', tex: MAT.iron, ao: 0.4 });
    return;
  }
  const line = spline([[x - 74, -4], [x - 20, 13], [x + 40, 12], [x + 92, -4]], false, 0.6);
  strand(ctx, K, line, C.linen, 1.1, { dark: C.woodDark });
  for (let i = 0; i < 6; i++) { const sx = x - 56 + i * 25; const y = 5 + 7 * Math.sin((i / 5) * Math.PI); sock(ctx, K, sx, y, SOCKS[(i * 5 + v) % SOCKS.length], (i % 2 ? 1 : -1) * (0.05 + i * 0.012), i % 3 === 0); }
}

/** One sock, hanging by the top of it from (x, y). There is no other. */
export function sock(ctx, K, x, y, col, tilt = 0, striped = false, s = 1) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(tilt); ctx.scale(s, s);
  paint(ctx, K, spline([[-3.6, 0, 0.2], [3.6, 0, 0.2], [3.4, 13], [1.6, 20], [-4, 24], [-9.6, 23], [-9, 18.6], [-3.8, 16], [-3.6, 8]], true, 0.55), { col, box: [-10, 0, 4, 24], kind: 'cyl', axis: 'y', tex: MAT.wool, ao: 0.6, detail: (c) => { c.fillStyle = rgba('#efe6d2', 0.85); if (striped) for (let q = 3; q < 24; q += 5) c.fillRect(-11, q, 16, 2.2); else c.fillRect(-11, 0, 16, 2.6); } });
  ctx.restore();
}

// ---- walls of luggage --------------------------------------------------------------------------------------------

const HIDE = ['#7a4f34', '#5c4330', '#8a6a48', '#6b4a52', '#4f5a5e', '#7d6a3e'];

/** One box, trunk, case, crate or drawer, w by h, its lower left corner at (0, 0). */
function piece(ctx, K, w, h, r) {
  const C = K.pal;
  const Ls = K.light.shadowCol;
  const kind = r() < 0.3 ? 'crate' : r() < 0.42 ? 'drawers' : r() < 0.6 ? 'trunk' : 'case';
  const col = kind === 'crate' ? mix(C.wood, C.woodOld, r()) : kind === 'drawers' ? mix('#7a4b30', C.woodDark, r() * 0.5) : HIDE[Math.floor(r() * HIDE.length)];
  const flat = kind === 'crate' || kind === 'drawers';
  const P = rrect(0.6, -h + 0.6, w - 1.2, h - 1.2, flat ? 1 : Math.min(6, h * 0.16));
  paint(ctx, K, P, {
    col, box: [0, -h, w, 0], kind: 'soft', tex: flat ? MAT.woodAcross : MAT.leather, texUnit: 1.6, tx: r() * 90, ty: r() * 90, ao: 0.6, rimK: 0.5, light: 1.1,
    detail: (c) => {
      const line = (a, w0) => { c.strokeStyle = rgba(Ls, a); c.lineWidth = w0; };
      if (kind === 'crate') { line(0.6, 1.2); const n = Math.max(2, Math.round(h / 13)); for (let i = 1; i < n; i++) { c.beginPath(); c.moveTo(0, -(h * i) / n); c.lineTo(w, -(h * i) / n); c.stroke(); } c.fillStyle = rgba(darken(col, 0.25), 0.9); c.fillRect(0, -h, 6, h); c.fillRect(w - 6, -h, 6, h); c.fillStyle = rgba('#efe4c8', 0.55); c.textAlign = 'center'; c.font = `900 ${Math.min(13, h * 0.32)}px ${FONT}`; c.fillText(['FRAGILE', 'MISC', 'KEYS', 'LEFT', 'MORE KEYS', 'SPOONS'][Math.floor(r() * 6)], w / 2, -h / 2 + 4, w - 16); } else if (kind === 'drawers') {
        const n = Math.max(1, Math.round(h / 19)); for (let i = 0; i < n; i++) { line(0.65, 1.3); c.strokeRect(3, -(h * (i + 1)) / n + 2.4, w - 6, h / n - 4.6); c.fillStyle = C.brass; for (const x of w > 44 ? [w * 0.28, w * 0.72] : [w / 2]) { c.beginPath(); c.arc(x, -(h * (i + 0.5)) / n, 1.9, 0, TAU); c.fill(); } }
      } else {
        line(0.5, 1.2); c.beginPath(); c.moveTo(0, -h * 0.62); c.lineTo(w, -h * 0.62); c.stroke();
        c.fillStyle = rgba(darken(col, 0.4), 0.95); for (const x of [w * 0.2, w * 0.8]) c.fillRect(x - 2.6, -h, 5.2, h);
        c.fillStyle = C.brass; for (const x of [w * 0.2, w * 0.8]) c.fillRect(x - 3.2, -h * 0.68, 6.4, 5.4); c.fillRect(w / 2 - 4, -h * 0.7, 8, 7);
        if (r() < 0.6) { c.save(); c.translate(w * (0.36 + r() * 0.24), -h * 0.32); c.rotate((r() - 0.5) * 0.5); c.fillStyle = ['#c9b98c', '#a8493a', '#5a7f8c'][Math.floor(r() * 3)]; c.fillRect(-8, -5, 16, 10); c.fillStyle = rgba('#231a22', 0.55); c.fillRect(-5.6, -2.4, 11, 1.2); c.fillRect(-5.6, 0.8, 7, 1.2); c.restore(); } // where it was going
      }
      c.globalAlpha = 0.55; c.fillStyle = pattern(c, 'grime', 0.4, r() * 90, r() * 90); c.fillRect(0, -h, w, h); c.globalAlpha = 1;
    },
  });
}

/** A wall `w` wide and `h` high of whatever people have put down for a moment, solid enough to stand on. Its foot is at y = 0, its left edge at x = 0. */
export function luggage(ctx, K, w, h, seed) {
  const r = rng(seed * 57 + 13);
  ctx.save(); ctx.fillStyle = mix(K.light.shadowCol, '#000000', 0.45); ctx.fillRect(2, -h + 3, w - 4, h - 3); ctx.restore(); // it is dark in between
  const rows = Math.max(1, Math.round(h / 44));
  let y = 0;
  for (let i = 0; i < rows; i++) {
    const rh = i === rows - 1 ? h - y : (h / rows) * (0.86 + r() * 0.26);
    let x = 0;
    while (x < w - 1) {
      let pw = 38 + r() * 44;
      if (w - x - pw < 26) pw = w - x;
      const short = i === rows - 1 ? 0 : r() < 0.3 ? 3 + r() * 5 : 0; // not everything fits
      ctx.save(); ctx.translate(x, -y); piece(ctx, K, pw, rh - short, r); ctx.restore();
      x += pw;
    }
    y += rh;
  }
  // what is trodden into the top of it, and a sleeve that did not get in
  paint(ctx, K, rrect(-2, -h - 2.4, w + 4, 5, 2), { col: '#8a7458', box: [-2, -h - 2.4, w + 2, -h + 2.6], kind: 'cyl', axis: 'x', tex: MAT.linen, texUnit: 1.4, ao: 0.4, light: 1.25 });
  if (h > 70) sock(ctx, K, w * (0.25 + r() * 0.5), -h * (0.5 + r() * 0.2), SOCKS[seed % SOCKS.length], 0.12, seed % 2 === 0);
}

// ---- what stands about --------------------------------------------------------------------------------------------

/** A pair of props and a bar, holding up the roof as far as anybody can tell. `h`: how high the bar is. */
export function props(ctx, K, h, seed) {
  const C = K.pal;
  const r = rng(seed * 31 + 4);
  const wood = mix(C.woodOld, C.woodDark, 0.3);
  for (const [x, lean] of [[-46, 0.03], [44, -0.025 - r() * 0.03]]) { ctx.save(); ctx.translate(x, 2); ctx.rotate(lean); paint(ctx, K, rrect(-6.5, -h, 13, h, 1), { col: wood, box: [-6.5, -h, 6.5, 0], kind: 'cyl', axis: 'y', tex: MAT.wood, texUnit: 1.5, ao: 0.6, detail: (c) => { fold(c, K, [[-2, -h + 4], [-2.4, -6]], 0.9, 0.5); } }); ctx.restore(); }
  ctx.save(); ctx.translate(0, -h); ctx.rotate((r() - 0.5) * 0.04); paint(ctx, K, rrect(-62, -11, 124, 13, 1.4), { col: lighten(wood, 0.05), box: [-62, -11, 62, 2], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, texUnit: 1.5, ao: 0.6 }); ctx.restore();
  if (seed % 2) { ctx.save(); ctx.translate(6, -h + 24); ctx.rotate(0.04); strand(ctx, K, spline([[-14, -22], [-13, -8]], false), C.linen, 0.9); strand(ctx, K, spline([[14, -22], [13, -8]], false), C.linen, 0.9); paint(ctx, K, rrect(-31, -9, 62, 21, 1), { col: mix(C.woodDark, C.leatherDark, 0.4), box: [-31, -9, 31, 12], kind: 'flat', face: [-0.3, -0.3], tex: MAT.woodAcross, ao: 0.5, detail: (c) => { c.textAlign = 'center'; c.fillStyle = '#efe4c8'; c.font = `900 9px ${FONT}`; c.fillText('DAYS SINCE', 0, 0); c.fillText('A CAVE-IN: 0', 0, 9.6); } }); ctx.restore(); }
}

/** A heap of single socks, `w` to each side. Nobody has found the other of any of them. */
export function sockHeap(ctx, K, w, seed) {
  const r = rng(seed * 17 + 5);
  const n = Math.round(w * 0.9);
  for (let i = 0; i < n; i++) {
    const t = i / n; const row = 1 - t; const x = (r() * 2 - 1) * w * (0.3 + 0.7 * row); const y = -2 - t * w * 0.62 - r() * 5;
    ctx.save(); ctx.translate(x, y); ctx.rotate(r() * TAU); sock(ctx, K, 0, -8, SOCKS[Math.floor(r() * SOCKS.length)], 0, r() < 0.4, 0.78); ctx.restore();
  }
}

/** Things people were sure they had a moment ago: one of three, standing at (0, 0). */
export function lostThing(ctx, K, v) {
  const C = K.pal;
  if (v === 0) { // a clock. It is right twice a day, and nobody has noticed when
    paint(ctx, K, rrect(-15, -96, 30, 96, 2), { col: '#6b4028', box: [-15, -96, 15, 0], kind: 'soft', tex: MAT.wood, texUnit: 1.4, ao: 0.6, light: 1.1, detail: (c) => { c.strokeStyle = rgba(K.light.shadowCol, 0.6); c.lineWidth = 1.3; c.strokeRect(-9, -58, 18, 42); c.fillStyle = '#0d080c'; c.fillRect(-7, -56, 14, 38); c.strokeStyle = C.brass; c.lineWidth = 1.2; c.beginPath(); c.moveTo(1, -56); c.lineTo(3, -30); c.stroke(); c.fillStyle = C.brass; c.beginPath(); c.arc(3.2, -27, 4, 0, TAU); c.fill(); } });
    paint(ctx, K, spline([[-19, -94, 0.2], [-17, -108], [0, -116], [17, -108], [19, -94, 0.2]], true, 0.6), { col: '#6b4028', box: [-19, -116, 19, -94], kind: 'ball', tex: MAT.wood, ao: 0.5, light: 1.2 });
    paint(ctx, K, ellipse(0, -80, 11, 11), { col: '#efe6cf', box: [-11, -91, 11, -69], kind: 'ball', ao: 0.4, light: 1.2, shade: 0.6, detail: (c) => { c.strokeStyle = C.ink; c.lineWidth = 0.9; for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; c.beginPath(); c.moveTo(Math.cos(a) * 8.4, -80 + Math.sin(a) * 8.4); c.lineTo(Math.cos(a) * 9.8, -80 + Math.sin(a) * 9.8); c.stroke(); } c.lineWidth = 1.4; c.beginPath(); c.moveTo(0, -80); c.lineTo(5, -84); c.moveTo(0, -80); c.lineTo(-2, -72.6); c.stroke(); } });
  } else if (v === 1) { // umbrellas, in a stand that was also somebody's
    for (const [x, a, col, h] of [[-7, -0.16, '#35404e', 58], [0, 0.03, '#5c3a3a', 64], [6, 0.2, '#3f5a48', 56]]) { ctx.save(); ctx.translate(x, -14); ctx.rotate(a); paint(ctx, K, spline([[-3.4, 0, 0.2], [-4.4, -20], [-1.2, -h + 12], [1.2, -h + 12], [4.4, -20], [3.4, 0, 0.2]], true, 0.5), { col, box: [-4.5, -h + 12, 4.5, 0], kind: 'cyl', axis: 'y', tex: MAT.linen, ao: 0.6 }); const H = new Path2D(); H.moveTo(0, -h + 12); H.lineTo(0, -h + 4); H.quadraticCurveTo(0, -h - 3, 5, -h - 1); H.quadraticCurveTo(8, -h + 1, 6.6, -h + 4); strand(ctx, K, H, C.wood, 2, { dark: C.woodDark }); ctx.restore(); }
    paint(ctx, K, poly([[-15, -34], [15, -34], [12, 1], [-12, 1]]), { col: C.copper, box: [-15, -34, 15, 1], kind: 'cyl', axis: 'y', tex: MAT.iron, gloss: 0.9, ao: 0.6, light: 1.25, detail: (c) => { c.globalAlpha = 0.6; c.fillStyle = pattern(c, 'lichen', 0.2, 3, 3); c.fillRect(-16, -35, 32, 37); c.globalAlpha = 1; c.fillStyle = rgba(darken(C.copper, 0.4), 0.8); c.fillRect(-16, -30, 32, 2); c.fillRect(-16, -5, 32, 2); } });
  } else signpost(ctx, K, ['LOST', 'PROPERTY'], { h: 72, bw: 38, px: 12, tilt: -0.05 });
}

/** Toadstools as tall as a gob, and lit from inside. */
export function glowcaps(ctx, K, v) {
  const r = rng(v * 43 + 8);
  const col = K.level.cave.glow;
  for (const [x, h, w] of [[-20 + v * 3, 34, 15], [4, 56 - v * 6, 23], [26, 27 + v * 4, 12]]) {
    paint(ctx, K, spline([[x - w * 0.16, -h, 0.2], [x + w * 0.16, -h, 0.2], [x + w * 0.24, 1, 0.2], [x - w * 0.24, 1, 0.2]], true, 0.4), { col: '#cfd6c2', box: [x - w * 0.25, -h, x + w * 0.25, 1], kind: 'cyl', axis: 'y', tex: MAT.skin, ao: 0.6 });
    glow(ctx, x, -h, w * 2.3, col, 0.5);
    const cap = new Path2D(); cap.moveTo(x - w, -h + 3); cap.bezierCurveTo(x - w * 0.95, -h - w * 0.9, x + w * 0.95, -h - w * 0.9, x + w, -h + 3); cap.quadraticCurveTo(x, -h + 8, x - w, -h + 3); cap.closePath();
    paint(ctx, K, cap, { col: mix(col, '#3c6a72', 0.45), box: [x - w, -h - w * 0.75, x + w, -h + 7], kind: 'ball', tex: MAT.skin, texUnit: 1.6, ao: 0.4, light: 1.3, over: (c) => { glow(c, x, -h + 5, w * 1.1, mix(col, '#ffffff', 0.4), 0.85, 'screen', 0.5); c.fillStyle = rgba('#e9fff6', 0.8); for (let i = 0; i < 6; i++) { c.beginPath(); c.ellipse(x - w * 0.7 + r() * w * 1.4, -h - r() * w * 0.45, 1.6, 1.1, 0, 0, TAU); c.fill(); } } });
  }
}

/** The bell the shift is rung by: at the end of a March, on a gallows of pit props. The bell itself hangs at WORKS_BELL. */
export const WORKS_BELL = Object.freeze([0, -262]);
export function gallows(ctx, K) {
  const C = K.pal;
  const wood = mix(C.woodOld, C.woodDark, 0.35);
  for (const [x, lean] of [[-58, 0.12], [58, -0.12]]) { ctx.save(); ctx.translate(x, 3); ctx.rotate(lean); paint(ctx, K, rrect(-10, -318, 20, 320, 2), { col: wood, box: [-10, -318, 10, 2], kind: 'cyl', axis: 'y', tex: MAT.wood, texUnit: 2, ao: 0.6, detail: (c) => { fold(c, K, [[-3, -310], [-4, -10]], 1.2, 0.5); fold(c, K, [[4, -300], [3, -20]], 1, 0.4); } }); ctx.restore(); }
  for (const [y, w, a] of [[-306, 128, 0.01], [-150, 116, -0.05]]) { ctx.save(); ctx.translate(0, y); ctx.rotate(a); paint(ctx, K, rrect(-w / 2, -9, w, 18, 2), { col: lighten(wood, 0.04), box: [-w / 2, -9, w / 2, 9], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, texUnit: 2, ao: 0.6 }); for (const x of [-w * 0.32, w * 0.32]) paint(ctx, K, rrect(x - 4, -11, 8, 22, 1.4), { col: C.ironDark, box: [x - 4, -11, x + 4, 11], kind: 'cyl', axis: 'y', tex: MAT.iron, ao: 0.5 }); ctx.restore(); }
  ctx.save(); ctx.translate(-2, -118); ctx.rotate(-0.04); paint(ctx, K, rrect(-46, -19, 92, 40, 2), { col: mix(C.woodDark, C.leatherDark, 0.4), box: [-46, -19, 46, 21], kind: 'flat', face: [-0.3, -0.3], tex: MAT.woodAcross, texUnit: 1.5, ao: 0.5, detail: (c) => { c.textAlign = 'center'; c.fillStyle = '#efe4c8'; c.font = `900 15px ${FONT}`; c.fillText('BACK', 0, -2); c.fillText('TO WORK', 0, 14); c.globalAlpha = 0.5; c.fillStyle = pattern(c, 'grime', 0.5, 5, 5); c.fillRect(-47, -20, 94, 42); } }); ctx.restore();
}

// ---- the shaft ----------------------------------------------------------------------------------------------------

/** A bay of the shaft's wall: this wide, and one gallery high. Its lower left corner is at (0, 0). */
export const GALLERY = Object.freeze({ w: 400, h: 480 });
const EVEN = GALLERY.w / 256 / 2;
const KINDS = { rock: {}, burrow: { hole: [214, -150, 34], lit: true }, burrows: { hole: [120, -210, 27], lit: true, more: [[262, -128, 31], [300, -268, 22]] }, shifts: { board: true }, canteen: { shelf: true }, ladder: { ladder: true } };
export const GALLERIES = Object.freeze(Object.keys(KINDS));

/** Somebody's window: a round hole with a light in it, and curtains. */
export function burrow(ctx, K, x, y, R, dim = 0) {
  const C = K.pal;
  ctx.save(); ctx.translate(x, y);
  paint(ctx, K, ellipse(0, 0, R + 6, R + 5), { col: mix(C.woodOld, C.leather, 0.35), box: [-R - 6, -R - 5, R + 6, R + 5], kind: 'ball', tex: MAT.wood, texUnit: 1.4, ao: 0.6 });
  const g = ctx.createRadialGradient(-R * 0.2, R * 0.2, 1, 0, 0, R);
  g.addColorStop(0, mix('#fff0c0', '#6a4a30', dim)); g.addColorStop(0.6, mix('#ffb75a', '#4a3226', dim)); g.addColorStop(1, mix('#a85a26', '#2a1a1c', dim));
  ctx.fillStyle = g; const hole = ellipse(0, 0, R, R - 1); ctx.fill(hole); ctx.clip(hole);
  for (const s of [-1, 1]) paint(ctx, K, spline([[s * R, -R], [s * R * 0.2, -R], [s * R * 0.34, -R * 0.2], [s * R * 0.72, R * 0.5], [s * R, R * 0.4]], true, 0.5), { col: '#a8493a', box: [-R, -R, R, R], kind: 'cyl', axis: 'y', tex: MAT.linen, ao: 0.4, rim: false, detail: (c) => { c.fillStyle = rgba('#efe6d2', 0.5); for (let i = -4; i < 5; i++) c.fillRect(i * 6, -R, 2, R * 2); } });
  ctx.strokeStyle = hour(K, C.woodDark); ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(0, -R); ctx.lineTo(0, R); ctx.moveTo(-R, 0); ctx.lineTo(R, 0); ctx.stroke();
  ctx.restore();
  glow(ctx, x, y, R * 2.6, FLAME, 0.5 * (1 - dim));
}

export function gallery(ctx, K, kind) {
  const C = K.pal;
  const Ls = K.light.shadowCol;
  const what = KINDS[kind];
  const r = rng(640 + GALLERIES.indexOf(kind) * 77);
  const { w: W, h: H } = GALLERY;
  ctx.save(); ctx.beginPath(); ctx.rect(0, -H, W, H); ctx.clip();
  paint(ctx, K, rrect(0, -H, W, H, 0), {
    col: mix(ROCK, EARTH, 0.35), box: [-4000, -H, 4000, 0], kind: 'flat', face: [-0.5, -0.1], tex: [['stone', EVEN, 'overlay', 0.8], ['blotch', EVEN * 2, 'multiply', 0.4], ['grain', EVEN / 2, 'overlay', 0.3]], ao: 0, rim: false, bounce: false, shade: 0.6, light: 0.5,
    detail: (c) => {
      for (let i = 0; i < 34; i++) { // where the picks went in, slab by slab
        const x = 20 + r() * (W - 40); const y = -r() * H; const s = 16 + r() * 34;
        if (x - s < 4 || x + s > W - 4) continue; // (nothing may cross the edge of a bay)
        c.fillStyle = rgba(r() < 0.55 ? Ls : K.light.keyCol, 0.08 + r() * 0.12); c.beginPath(); c.moveTo(x - s, y); c.lineTo(x - s * 0.2, y - s * 0.7); c.lineTo(x + s, y - s * 0.3); c.lineTo(x + s * 0.5, y + s * 0.4); c.closePath(); c.fill();
        c.strokeStyle = rgba(Ls, 0.35); c.lineWidth = 1.2; c.stroke();
      }
      c.strokeStyle = rgba(mix(Ls, '#000000', 0.3), 0.7); c.lineWidth = 1.7; c.lineJoin = 'round'; c.beginPath(); let x = 90 + r() * 200; let y = -H + 40; c.moveTo(x, y); for (let i = 0; i < 8; i++) { x = Math.min(W - 20, Math.max(20, x + (r() - 0.5) * 60)); y += 20 + r() * 30; c.lineTo(x, y); } c.stroke();
      c.globalAlpha = 0.4; c.fillStyle = pattern(c, 'lichen', EVEN, 0, 60); c.fillRect(0, -H, W, H); c.globalAlpha = 1;
    },
  });
  // a prop at each side of the bay: half here, half next door
  const wood = mix(C.woodOld, C.woodDark, 0.35);
  for (const x of [0, W]) paint(ctx, K, rrect(x - 11, -H, 22, H, 0), { col: wood, box: [x - 11, -H, x + 11, 0], kind: 'cyl', axis: 'y', tex: MAT.wood, texUnit: 2, ty: 0, ao: 0.5, rimK: 0.5 });
  paint(ctx, K, rrect(-4, -H + 30, W + 8, 18, 0), { col: wood, box: [-4000, -H + 30, 4000, -H + 48], kind: 'cyl', axis: 'x', tex: [['fiber', EVEN / 2, 'overlay', 0.7, 90], ['grain', EVEN / 4, 'overlay', 0.3]], ao: 0, rim: false });
  const shade = ctx.createLinearGradient(0, -H, 0, 0);
  for (const [t, a] of [[0, 0.8], [0.14, 0.42], [0.45, 0.16], [0.85, 0.14], [1, 0.48]]) shade.addColorStop(t, rgba(Ls, a));
  ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = shade; ctx.fillRect(0, -H, W, H); ctx.globalCompositeOperation = 'source-over';
  if (what.hole) { burrow(ctx, K, ...what.hole); for (const [i, h] of (what.more || []).entries()) burrow(ctx, K, ...h, i ? 0.8 : 0.1); }
  if (what.ladder) { // up to a hole that somebody has since filled in
    for (const x of [168, 204]) paint(ctx, K, rrect(x, -320, 6, 320, 1), { col: C.woodOld, box: [x, -320, x + 6, 0], kind: 'cyl', axis: 'y', tex: MAT.wood, ao: 0.5 });
    for (let y = -306; y < -10; y += 26) if (y !== -150) paint(ctx, K, rrect(165, y, 48, 5, 1.6), { col: C.wood, box: [165, y, 213, y + 5], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, ao: 0.5 });
    sock(ctx, K, 210, -222, SOCKS[0], 0.05, true);
  }
  if (what.board) { // the rota
    ctx.save(); ctx.translate(200, -236); ctx.rotate(0.02);
    paint(ctx, K, rrect(-78, -46, 156, 94, 2), { col: mix(C.woodDark, C.leatherDark, 0.5), box: [-78, -46, 78, 48], kind: 'flat', face: [-0.3, -0.3], tex: MAT.woodAcross, texUnit: 1.6, ao: 0.5, shade: 0.6, detail: (c) => { c.fillStyle = mix(C.bone, '#ffffff', 0.3); c.textAlign = 'center'; c.font = `900 17px ${FONT}`; c.fillText('SHIFTS', 0, -22); c.font = `800 14px ${FONT}`; [['EARLY', 'NOW'], ['LATE', 'ALSO NOW'], ['YOU', 'BOTH']].forEach(([a, b], i) => { c.textAlign = 'left'; c.fillText(a, -60, 1 + i * 17); c.textAlign = 'right'; c.fillText(b, 62, 1 + i * 17); }); c.globalCompositeOperation = 'multiply'; c.globalAlpha = 0.5; c.fillStyle = pattern(c, 'grime', 0.5, 5, 5); c.fillRect(-80, -50, 160, 100); } });
    ctx.restore();
  }
  if (what.shelf) { // cups. None of them match, and none of them are theirs
    paint(ctx, K, rrect(96, -206, 208, 9, 1.5), { col: C.woodOld, box: [96, -206, 304, -197], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, ao: 0.5 });
    ['#dfe3df', '#a8493a', '#dfe3df', '#5a7f8c', '#c2a05c', '#dfe3df'].forEach((col, i) => { const x = 116 + i * 32; paint(ctx, K, spline([[x - 8, -220, 0.3], [x + 8, -220, 0.3], [x + 6, -206, 0.3], [x - 6, -206, 0.3]], true, 0.4), { col, box: [x - 8, -220, x + 8, -206], kind: 'cyl', axis: 'y', gloss: 0.9, ao: 0.5, light: 1.2 }); strand(ctx, K, spline([[x + 7, -217], [x + 12, -213], [x + 6, -209]], false), hour(K, col), 1.8); });
    ctx.save(); ctx.translate(200, -258); paint(ctx, K, rrect(-52, -15, 104, 30, 2), { col: mix(C.woodDark, C.leatherDark, 0.4), box: [-52, -15, 52, 15], kind: 'flat', face: [-0.3, -0.3], tex: MAT.woodAcross, texUnit: 1.5, ao: 0.5, detail: (c) => { c.textAlign = 'center'; c.fillStyle = '#efe4c8'; c.font = `900 15px ${FONT}`; c.fillText('TEA: LATER', 0, 5.4); } }); ctx.restore();
  }
  ctx.restore();
}

// ---- the way through ---------------------------------------------------------------------------------------------

/** What a gate stands in down here: two props and a beam, for a gap `half` to each side. Same size as the one in the churchyard (yard.js). */
export function gateProps(ctx, K, half) {
  const C = K.pal;
  const wood = mix(C.woodOld, C.woodDark, 0.35);
  for (const s of [-1, 1]) { ctx.save(); ctx.translate(s * (half + 10), 3); ctx.rotate(s * -0.012); paint(ctx, K, rrect(-10, -214, 20, 216, 2), { col: wood, box: [-10, -214, 10, 2], kind: 'cyl', axis: 'y', tex: MAT.wood, texUnit: 2, ao: 0.6, detail: (c) => { fold(c, K, [[-3, -208], [-4, -8]], 1.2, 0.5); fold(c, K, [[4, -200], [3, -20]], 1, 0.4); } }); for (const y of [-190, -40]) paint(ctx, K, rrect(-11.5, y, 23, 8, 1.4), { col: C.ironDark, box: [-11.5, y, 11.5, y + 8], kind: 'cyl', axis: 'y', tex: MAT.iron, ao: 0.5 }); ctx.restore(); }
  ctx.save(); ctx.translate(0, -212); ctx.rotate(0.018);
  paint(ctx, K, rrect(-62, -11, 124, 22, 2), { col: lighten(wood, 0.05), box: [-62, -11, 62, 11], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, texUnit: 1.8, ao: 0.6, light: 1.15, detail: (c) => { c.font = `900 14px ${FONT}`; c.textAlign = 'center'; c.fillStyle = rgba('#efe4c8', 0.9); c.fillText('NOT A DOOR', 0, 5); } });
  ctx.restore();
}

/** One leaf of it: half of somebody's front door, its hinge at (0, 0), running in along +x (dir 1) or -x (dir -1). No two halves match. */
export function doorLeaf(ctx, K, dir, half) {
  const C = K.pal;
  const w = half - 0.8;
  const col = dir > 0 ? '#3f6a58' : '#8a4038';
  const x0 = dir > 0 ? 0 : -w;
  paint(ctx, K, rrect(x0, -196, w, 194, 1), {
    col, box: [x0, -196, x0 + w, -2], kind: 'soft', tex: MAT.wood, texUnit: 1.6, tx: dir * 30, ao: 0.6, light: 1.1, gloss: 0.3,
    detail: (c) => {
      for (const [y, h] of [[-188, 58], [-122, 50], [-64, 56]]) { c.strokeStyle = rgba(K.light.shadowCol, 0.65); c.lineWidth = 1.6; c.strokeRect(x0 + 5, y, w - 10, h); c.strokeStyle = rgba(K.light.keyCol, 0.3); c.lineWidth = 0.9; c.strokeRect(x0 + 6.6, y + 1.6, w - 13.2, h - 3.2); }
      c.globalAlpha = 0.6; c.fillStyle = pattern(c, 'grime', 0.5, dir * 20, 7); c.fillRect(x0, -196, w, 196); c.globalAlpha = 1;
      if (dir > 0) { c.fillStyle = C.brass; c.font = `900 13px ${FONT}`; c.textAlign = 'center'; c.fillText('12', x0 + w / 2, -152); } else { c.fillStyle = C.brass; c.fillRect(x0 + 7, -98, w - 14, 5); c.fillStyle = '#140d10'; c.fillRect(x0 + 9, -96.6, w - 18, 2); }
    },
  });
  for (const y of [-176, -26]) paint(ctx, K, rrect(dir > 0 ? 0 : -12, y, 12, 5, 1), { col: C.ironDark, box: [dir > 0 ? 0 : -12, y, dir > 0 ? 12 : 0, y + 5], kind: 'cyl', axis: 'x', tex: MAT.iron, ao: 0.4 });
}

/** A hole clean through the roof, its middle at (0, 0) and `w` across, and whatever the sky is doing on the other side of it. `day`: 0 night, 1 morning. */
export function skylight(ctx, K, w, day) {
  const sky = mix('#2b3a6a', '#ffe9b8', day);
  const r = rng(77);
  const pts = []; for (let i = 0; i < 16; i++) { const t = (i / 16) * TAU; const k = 0.9 + r() * 0.2; pts.push([Math.cos(t) * w * 0.5 * k, -34 + Math.sin(t) * 40 * k]); }
  const P = spline(pts, true, 0.5);
  ctx.save();
  ctx.fillStyle = sky; ctx.fill(P); ctx.clip(P);
  if (day < 0.5) { ctx.fillStyle = rgba('#eef2ff', 0.9 * (1 - day * 2)); for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.arc((r() - 0.5) * w * 0.8, -34 + (r() - 0.5) * 50, 0.8 + r(), 0, TAU); ctx.fill(); } }
  ctx.lineWidth = 16; ctx.strokeStyle = rgba(hour(K, darken(ROCK, 0.3)), 0.85); ctx.stroke(P);
  ctx.restore();
  ctx.save(); ctx.lineCap = 'round'; for (let i = 0; i < 16; i++) { const t = r() * TAU; const x = Math.cos(t) * w * 0.48; const y = -34 + Math.sin(t) * 39; ctx.strokeStyle = rgba(hour(K, r() < 0.5 ? '#5c7a3a' : '#6a5a3c'), 0.9); ctx.lineWidth = 1 + r(); ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x * 0.96, y + 10, x * 0.94 + (r() - 0.5) * 8, y + 14 + r() * 22); ctx.stroke(); } ctx.restore(); // grass, from the field up there
}
