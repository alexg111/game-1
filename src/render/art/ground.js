// The ground: turf over earth, seen in section. It is baked as a few interchangeable pieces, laid side by side in an
// order picked by position. Each fades in over its left edge, on top of the end of the one before it, so any piece can
// follow any other. Also what grows on it, and what has been left in it.

import { rng } from './rand.js';
import { darken, lighten, mix, rgba } from './color.js';
import { MAT, pattern } from './tex.js';
import { ellipse, paint, poly, rrect, spline, strand, unitScale } from './paint.js';
import { blades, clods, hour, signpost } from './props.js';

const TAU = Math.PI * 2;

/** A piece of ground: how far apart they are laid, how far each one overlaps the last, its reach above and below the ground line, how many there are. */
export const TILE = Object.freeze({ step: 520, seam: 44, up: 12, down: 138, kinds: 4 });
const TURF = 26; // how deep the sward is, in section
const DEPTH = 120; // where the soil is darkest: the bottom of the view

/** Piece number v of the ground, its left edge at x = 0 and the ground line at y = 0. */
export function groundTile(ctx, K, v) {
  const C = K.pal;
  const r = rng(771 + v * 101);
  const { step: W, seam, down } = TILE;
  const x0 = -seam;
  const x1 = W + 2;
  const span = x1 - x0;
  // light and shade are given a box far wider than the piece, so that they do not change along it
  const box = (y0, y1) => [-9000, y0, 9000, y1];

  // soil
  paint(ctx, K, rrect(x0 - 4, TURF - 3, span + 8, down - TURF + 8, 0), {
    col: C.soil, box: box(TURF - 3, down), kind: 'flat', face: [0, -0.2], tex: MAT.earth, texUnit: 0.6, tx: v * 37, ty: v * 53, ao: 0, rim: false, bounce: false, cast: false,
    detail: (c) => {
      for (let i = 0; i < 5; i++) { // strata: they run on from one piece to the next
        c.strokeStyle = rgba(i % 2 ? C.soilDark : lighten(C.soil, 0.12), 0.35);
        c.lineWidth = 2.5 + ((i * 7) % 5);
        c.beginPath();
        for (let x = x0 - 10; x <= x1 + 20; x += 20) { const y = TURF + 13 + i * 17 + 5 * Math.sin((x / W) * TAU + i * 1.7) + 2 * Math.sin((x / W) * TAU * 3 + i); if (x === x0 - 10) c.moveTo(x, y); else c.lineTo(x, y); }
        c.stroke();
      }
      for (let i = 0; i < 22; i++) { // stones
        const x = r() * (W - seam);
        const y = TURF + 10 + r() * (DEPTH - TURF - 8);
        const rx = 1.8 + r() * r() * 9;
        paint(c, K, ellipse(x, y, rx, rx * (0.55 + r() * 0.3), (r() - 0.5) * 0.8), { col: mix(C.stoneDark, C.soil, 0.35 + r() * 0.3), box: [x - rx, y - rx, x + rx, y + rx], kind: 'ball', tex: MAT.stone, ao: 0.8, rim: false, cast: false, shade: 0.8 });
      }
      clods(c, K, r, 70, x0, TURF + 4, x1, DEPTH);
    },
  });
  ctx.save(); // darker the deeper it goes
  const g = ctx.createLinearGradient(0, TURF, 0, DEPTH);
  g.addColorStop(0, rgba(K.light.shadowCol, 0.1));
  g.addColorStop(1, rgba(K.light.shadowCol, 0.62));
  ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = g; ctx.fillRect(x0 - 4, TURF - 2, span + 8, down - TURF + 6);
  ctx.restore();
  ctx.save(); // roots hanging from the turf
  ctx.lineCap = 'round';
  for (let i = 0; i < 34; i++) {
    const x = r() * W;
    const len = 5 + r() * r() * 28;
    ctx.strokeStyle = rgba(hour(K, mix(C.woodOld, C.soilDark, 0.35 + r() * 0.4)), 0.7);
    ctx.lineWidth = 0.6 + r() * 0.9;
    ctx.beginPath(); ctx.moveTo(x, TURF - 1); ctx.bezierCurveTo(x + (r() - 0.5) * 8, TURF + len * 0.4, x + (r() - 0.5) * 12, TURF + len * 0.7, x + (r() - 0.5) * 16, TURF + len); ctx.stroke();
  }
  ctx.restore();

  // turf: the sward, lit from above, with a ragged lower lip that shadows the soil
  const lip = [[x1 + 8, 0], [x0 - 8, 0]];
  for (let x = x0 - 8; x <= x1 + 8; x += 7) lip.push([x, TURF + 1.6 * Math.sin((x / W) * TAU * 5) + (r() - 0.5) * 4.4 + (r() < 0.14 ? 3 + r() * 3 : 0)]);
  const P = poly(lip);
  ctx.save();
  const S = unitScale(ctx);
  ctx.shadowColor = rgba(K.light.shadowCol, 0.7); ctx.shadowBlur = 5 * S; ctx.shadowOffsetY = 3 * S;
  ctx.fillStyle = C.grassDark; ctx.fill(P);
  ctx.restore();
  paint(ctx, K, P, {
    col: mix(C.grass, C.grassDark, 0.3), box: box(0, TURF + 6), kind: 'flat', face: [0, -1], tex: [['fiber', 0.35, 'overlay', 0.6], ['mottle', 0.7, 'overlay', 0.5], ['grain', 0.4, 'overlay', 0.3]], tx: v * 61, ao: 0, rim: false, bounce: false, cast: false, shade: 0.5,
    over: (c) => {
      const all = (mode, stops, col) => { const gr = c.createLinearGradient(0, 0, 0, TURF + 4); for (const [t, a] of stops) gr.addColorStop(t, rgba(col, a)); c.globalCompositeOperation = mode; c.fillStyle = gr; c.fillRect(x0 - 4, 0, span + 8, TURF + 9); };
      all('screen', [[0, 0.22], [0.3, 0]], K.light.keyCol);
      all('multiply', [[0.45, 0], [1, 0.55]], K.light.shadowCol);
      c.globalCompositeOperation = 'source-over';
      for (let i = 0; i < 4; i++) { // worn earth where the dead have trampled
        c.save();
        c.translate(60 + r() * (W - 160), 9 + r() * 8);
        c.scale(26 + r() * 40, 4 + r() * 3);
        const bare = c.createRadialGradient(0, 0, 0.2, 0, 0, 1);
        bare.addColorStop(0, rgba(hour(K, C.soil), 0.42)); bare.addColorStop(1, rgba(hour(K, C.soil), 0));
        c.fillStyle = bare; c.fillRect(-1, -1, 2, 2);
        c.restore();
      }
      for (let i = 0; i < span * 0.55; i++) { // the nap of the grass
        const x = x0 + r() * span;
        const y = 3 + r() * (TURF - 2);
        c.strokeStyle = rgba(hour(K, r() < 0.5 ? C.grassDark : mix(C.grass, K.light.keyCol, 0.2)), 0.5);
        c.lineWidth = 0.8;
        c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - 0.5) * 2.4, y - 2 - r() * 3); c.stroke();
      }
    },
  });
  blades(ctx, K, x0, x1, 0, { seed: 80 + v, h: 6.5, density: 1.3 });

  ctx.save(); // the left edge thins out
  ctx.globalCompositeOperation = 'destination-out';
  const fade = ctx.createLinearGradient(x0, 0, 0, 0);
  fade.addColorStop(0, 'rgba(0,0,0,1)'); fade.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = fade; ctx.fillRect(x0 - 6, -TILE.up - 6, seam + 6, down + TILE.up + 12);
  ctx.restore();
}

// ---- left in it ------------------------------------------------------------------------------------------------

/** What somebody has dug down to, or would rather nobody did: half buried, the middle of it at (0, 0). */
export const CURIOS = ['boot', 'teapot', 'bone', 'notice'];
export function curio(ctx, K0, kind) {
  const K = { ...K0, light: { ...K0.light, rim: null } }; // no light gets down here from behind
  const C = K.pal;
  const Ls = K.light.shadowCol;
  const r = rng(kind.length * 77 + 3);
  ctx.save();
  if (kind === 'boot') {
    ctx.rotate(-0.5);
    const P = spline([[-7, -15, 0.2], [5, -15, 0.2], [5.5, -4], [9, 1], [18, 3.5], [20, 9, 0.3], [-7.5, 9, 0.2], [-8, 0]]);
    paint(ctx, K, rrect(-8.5, 8, 29, 3.4, 1.4), { col: C.leatherDark, box: [-8.5, 8, 20.5, 11.4], kind: 'flat', face: [0, 1], tex: MAT.leather });
    paint(ctx, K, P, {
      col: C.leather, box: [-8, -15, 20, 9], kind: 'cyl', axis: 'y', tex: MAT.leather, ao: 0.7,
      detail: (c) => {
        c.strokeStyle = rgba(Ls, 0.7); c.lineWidth = 0.9;
        for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(1.5, -11 + i * 3.6); c.lineTo(6, -12.4 + i * 3.6); c.stroke(); } // laces, what is left
        c.beginPath(); c.moveTo(10, 1.6); c.quadraticCurveTo(12, 5, 11, 8.6); c.moveTo(-7.6, 1); c.quadraticCurveTo(-2, 3, 0, 8.6); c.stroke();
        c.fillStyle = '#16100f'; c.beginPath(); c.ellipse(16, 6.4, 2.4, 1.7, 0.3, 0, TAU); c.fill(); // his toe came through
      },
    });
    paint(ctx, K, ellipse(-1, -15, 6.2, 2), { col: '#1c1412', box: [-7, -17, 5, -13], kind: 'soft', ao: 0 });
  } else if (kind === 'teapot') {
    ctx.rotate(0.34);
    const china = mix(C.bone, '#d9dfe0', 0.6);
    const ring = new Path2D(); ring.moveTo(-11, -6); ring.bezierCurveTo(-23, -9, -23, 8, -10, 6);
    strand(ctx, K, ring, mix(china, Ls, 0.25), 3, { dark: mix(china, Ls, 0.55) });
    const spout = spline([[9, 4], [15, 1], [19, -8, 0.2], [23, -8, 0.2], [19, 5], [11, 9]]);
    paint(ctx, K, spout, { col: china, box: [9, -8, 23, 9], kind: 'cyl', axis: 'x', tex: MAT.tin, ao: 0.5 });
    paint(ctx, K, ellipse(0, 0, 13, 11.5), {
      col: china, box: [-13, -11.5, 13, 11.5], kind: 'ball', tex: MAT.tin, gloss: 0.8, ao: 0.6,
      detail: (c) => {
        c.strokeStyle = rgba('#3f6a8c', 0.85); c.lineWidth = 1.6; c.beginPath(); c.ellipse(0, -5, 12, 2.6, 0, 0, Math.PI); c.stroke();
        for (let i = -2; i <= 2; i++) { c.fillStyle = rgba('#3f6a8c', 0.8); c.beginPath(); c.arc(i * 4.4, 3 - Math.abs(i) * 0.7, 1.2, 0, TAU); c.fill(); }
        c.strokeStyle = rgba(Ls, 0.7); c.lineWidth = 0.6; c.beginPath(); c.moveTo(4, -11); c.lineTo(6, -5); c.lineTo(3, 0); c.lineTo(6, 6); c.stroke();
      },
    });
    paint(ctx, K, ellipse(0, -11, 6.4, 2.2), { col: china, box: [-6.4, -13.2, 6.4, -8.8], kind: 'cyl', axis: 'x', ao: 0.5 });
    paint(ctx, K, ellipse(0, -14, 2, 1.8), { col: china, box: [-2, -15.8, 2, -12.2], kind: 'ball', gloss: 0.6 });
  } else if (kind === 'bone') { // somebody has made an effort
    ctx.rotate(-0.24);
    const P = new Path2D();
    P.moveTo(-14, -2.4); P.bezierCurveTo(-6, -1.6, 6, -1.6, 14, -2.4); P.bezierCurveTo(13, -7.6, 20, -8, 20.6, -3.4); P.bezierCurveTo(24, -1.6, 23.6, 4.6, 19, 4.8); P.bezierCurveTo(15.6, 5.6, 13.6, 4, 14, 2.4);
    P.bezierCurveTo(6, 1.8, -6, 1.8, -14, 2.4); P.bezierCurveTo(-13.4, 6.6, -19.4, 7.4, -20.4, 3.4); P.bezierCurveTo(-24, 2, -23.6, -4, -19.4, -4.6); P.bezierCurveTo(-17.8, -7.4, -13.2, -6.4, -14, -2.4); P.closePath();
    paint(ctx, K, P, { col: C.boneOld, box: [-23, -8, 23, 7], kind: 'cyl', axis: 'x', tex: MAT.bone, ao: 0.6 });
    const red = '#a8402f';
    for (const s of [-1, 1]) {
      paint(ctx, K, poly([[0, 0], [s * 5, 11], [s * 8.6, 9.6], [s * 1.6, -1]]), { col: darken(red, 0.12), box: [-9, -1, 9, 11], kind: 'soft', tex: MAT.linen });
      paint(ctx, K, spline([[0, 0, 0.2], [s * 5, -5.4], [s * 10.4, -5], [s * 10.6, 1.8], [s * 5, 2.8]]), { col: red, box: [-11, -6, 11, 3], kind: 'soft', tex: MAT.linen, detail: (c) => { c.strokeStyle = rgba(Ls, 0.5); c.lineWidth = 0.8; c.beginPath(); c.moveTo(s * 1.5, -0.6); c.lineTo(s * 7, -1.6); c.stroke(); } });
    }
    paint(ctx, K, rrect(-2.2, -3, 4.4, 5.6, 1.6), { col: red, box: [-2.2, -3, 2.2, 2.6], kind: 'cyl', axis: 'y', tex: MAT.linen });
  } else { // advice, withdrawn
    ctx.rotate(0.42);
    ctx.translate(0, 16);
    signpost(ctx, K, ['DIG HERE'], { h: 16, bw: 31, bh: 9, px: 11, tilt: 0 });
    ctx.strokeStyle = rgba(hour(K, '#a03a28'), 0.85); ctx.lineWidth = 1.7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-25, -10.5); ctx.bezierCurveTo(-8, -15, 8, -16, 26, -21); ctx.moveTo(-23, -22); ctx.bezierCurveTo(-6, -17, 9, -15.4, 25, -10); ctx.stroke();
  }
  ctx.restore();
  // the earth has most of it: soiled all over, and gone altogether along the lower side
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = rgba(hour(K, C.soil), 0.34); ctx.fillRect(-40, -40, 80, 80);
  ctx.globalAlpha = 0.9; ctx.fillStyle = pattern(ctx, 'grime', 0.3, 11, 4); ctx.fillRect(-40, -40, 80, 80);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 34; i++) {
    const x = -30 + r() * 60;
    const y = 13 + r() * 8 - Math.abs(x) * 0.12;
    const s = 3 + r() * 5;
    const g = ctx.createRadialGradient(x, y, s * 0.5, x, y, s);
    g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(x - s, y - s, s * 2, s * 2);
  }
  ctx.restore();
}

// ---- grown on it -----------------------------------------------------------------------------------------------

/** Small things in the grass, standing on (0, 0): 'tuft' | 'flower' | 'mushroom' | 'pebble'. v picks one of three. */
export function growth(ctx, K, kind, v) {
  const C = K.pal;
  const r = rng(v * 131 + kind.length * 17);
  const stem = (x, h, lean, col, w = 0.9) => { ctx.strokeStyle = hour(K, col); ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, 1); ctx.quadraticCurveTo(x, -h * 0.6, x + lean, -h); ctx.stroke(); return [x + lean, -h]; };
  if (kind === 'tuft') {
    blades(ctx, K, -9, 9, 1, { seed: 900 + v, h: 13 + v, density: 1.5 });
    if (v) for (let i = 0; i < 2 + v; i++) { const [x, y] = stem(-6 + r() * 12, 13 + r() * 6, (r() - 0.5) * 7, mix(C.grass, C.boneDark, 0.6), 0.7); ctx.fillStyle = hour(K, C.boneDark); ctx.beginPath(); ctx.ellipse(x, y, 0.9, 2.6, (r() - 0.5) * 0.8, 0, TAU); ctx.fill(); } // gone to seed
  } else if (kind === 'flower') {
    blades(ctx, K, -7, 7, 1, { seed: 930 + v, h: 7, density: 1.2 });
    const col = ['#e9e4d6', '#8d86b8', '#c98f8c'][v];
    for (let i = 0; i < 3; i++) {
      const [x, y] = stem(-6 + i * 5.4 + r() * 2, 8 + r() * 7, (r() - 0.5) * 6, C.grassDark);
      if (v === 1) { // a bellflower hangs its head
        const B = spline([[x - 1, y - 0.6], [x + 1.4, y - 0.6], [x + 3, y + 3.6, 0.2], [x - 2.4, y + 3.8, 0.2]]);
        paint(ctx, K, B, { col, box: [x - 2.6, y - 1, x + 3.2, y + 4], kind: 'cyl', axis: 'y', ao: 0.5, rim: false });
        continue;
      }
      for (let p = 0; p < 7; p++) { const a = (p / 7) * TAU + i; ctx.fillStyle = hour(K, p % 2 ? col : darken(col, 0.12)); ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * 2, y + Math.sin(a) * 1.5, 1.7, 0.95, a, 0, TAU); ctx.fill(); }
      ctx.fillStyle = hour(K, '#b98a35'); ctx.beginPath(); ctx.arc(x, y, 1, 0, TAU); ctx.fill();
    }
  } else if (kind === 'mushroom') {
    const caps = [[-5, 7, 5], [3.5, 11, 6.4], [9, 5, 3.6]].slice(0, 2 + (v > 0));
    for (const [x, h, w] of caps) {
      paint(ctx, K, poly([[x - w * 0.2, -h], [x + w * 0.2, -h], [x + w * 0.27, 1], [x - w * 0.27, 1]]), { col: mix(C.bone, C.boneDark, 0.3), box: [x - w * 0.3, -h, x + w * 0.3, 1], kind: 'cyl', axis: 'y', ao: 0.5 });
      const cap = new Path2D(); cap.moveTo(x - w, -h + 1); cap.bezierCurveTo(x - w * 0.9, -h - w * 0.9, x + w * 0.9, -h - w * 0.9, x + w, -h + 1); cap.quadraticCurveTo(x, -h + 2.6, x - w, -h + 1); cap.closePath();
      paint(ctx, K, cap, { col: ['#9a6a45', '#8a4a38', '#a08a68'][v], box: [x - w, -h - w * 0.75, x + w, -h + 2], kind: 'ball', tex: MAT.skin, ao: 0.6, detail: (c) => { if (v === 1) { c.fillStyle = rgba(C.bone, 0.75); for (let i = 0; i < 5; i++) { c.beginPath(); c.ellipse(x - w * 0.7 + r() * w * 1.4, -h - r() * w * 0.5, 0.8, 0.6, 0, 0, TAU); c.fill(); } } } });
    }
    blades(ctx, K, -10, 11, 1.5, { seed: 960 + v, h: 4.5, density: 1 });
  } else {
    for (const [x, y, rx] of [[-5, -1, 5.4], [4, 0, 3.6], [9, 0.6, 2.2]].slice(0, 1 + v)) paint(ctx, K, spline([[x - rx, y], [x - rx * 0.6, y - rx * 0.62], [x + rx * 0.3, y - rx * 0.7], [x + rx, y - rx * 0.1], [x + rx * 0.7, y + rx * 0.4], [x - rx * 0.7, y + rx * 0.4]]), { col: mix(C.stoneDark, C.stone, r() * 0.5), box: [x - rx, y - rx * 0.7, x + rx, y + rx * 0.4], kind: 'ball', tex: MAT.stone, ao: 0.6, detail: (c) => { c.globalAlpha = 0.6; c.fillStyle = pattern(c, 'lichen', 0.2, x * 9, 3); c.fillRect(x - rx, y - rx, rx * 2, rx * 2); } });
    blades(ctx, K, -9, 11, 2.5, { seed: 990 + v, h: 3.6, density: 0.8 });
  }
}
