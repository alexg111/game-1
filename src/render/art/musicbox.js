// The musical box: walnut, on four brass feet it had put on specially, with a key in the back; and inside the lid, somebody who has been
// dancing since it was made and has opinions about the tempo. FACING LEFT, feet on (0, 0): 44 units shut, about 80 with the lid up.
// `open` 0..1 is the lid and how far she has come up out of it; `turn` degrees, which way she faces; `foot*` [x, lift].

import { darken, lighten, mix, rgba } from './color.js';
import { ENAMEL, chipped, rivet, windingKey } from './footman.js';
import { ellipse, glow, paint, poly, rrect, spline, strand } from './paint.js';
import { RAD, frame } from './parts.js';
import { MAT } from './tex.js';

const TAU = Math.PI * 2;
const W = 22;
const BOX = [-38, -11]; // top and bottom of the case

/** A leg like a claw-footed bath's, which has learnt to walk. */
function claw(ctx, K, x, [fx, lift], far) {
  const C = K.pal;
  const at = [x + fx, -lift];
  paint(ctx, K, spline([[x - 3.4, BOX[1] - 2, 0.3], [x - 4.4, BOX[1] + 3], [at[0] - 2, at[1] - 4], [at[0] - 5, at[1], 0.3], [at[0] + 2.6, at[1], 0.3], [at[0] + 1.6, at[1] - 4], [x + 3, BOX[1] + 2], [x + 3.4, BOX[1] - 2, 0.3]], true, 0.55), { col: C.brass, box: [x - 8 + Math.min(0, fx), BOX[1] - 2, x + 5 + Math.max(0, fx), 0], kind: 'cyl', axis: 'y', gloss: 0.9, tex: MAT.tin, far, ao: 0.5 });
}
/** The dancer: tin, a skirt like a saw, one leg up. */
function dancer(ctx, K, turn, jig) {
  const face = Math.cos(turn * RAD); // 1 toward us, -1 away
  const side = Math.sin(turn * RAD);
  const S = new Path2D(); S.moveTo(0, 6); for (let i = 0; i < 5; i++) S.lineTo((i % 2 ? 1.6 : -1.6), 4 - i * 1.6); strand(ctx, K, S, K.pal.iron, 0.9); // a spring
  const L = new Path2D(); L.moveTo(0, -3); L.lineTo(0, -12); strand(ctx, K, L, '#f0d6c6', 1.5);
  const U = new Path2D(); U.moveTo(0, -11.4); U.lineTo(6.4 * side, -10); U.lineTo(1.2 * side, -5.6); strand(ctx, K, U, '#f0d6c6', 1.4);
  const n = []; for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; const r = i % 2 ? 1 : 0.82; n.push([Math.cos(a) * 9 * r, -13 + Math.sin(a) * 2.8 * r]); }
  paint(ctx, K, poly(n), { col: '#f3b9c4', box: [-9, -16, 9, -10], kind: 'ball', tex: MAT.linen, ao: 0.4, light: 1.2 });
  paint(ctx, K, spline([[-2, -13.4, 0.3], [-2.4, -18.6], [0, -20], [2.4, -18.6], [2, -13.4, 0.3]], true, 0.5), { col: '#d9667c', box: [-2.4, -20, 2.4, -13.4], kind: 'cyl', axis: 'y', gloss: 0.4, ao: 0.4 });
  for (const s of [-1, 1]) { const A = new Path2D(); A.moveTo(s * 2, -18.6); A.quadraticCurveTo(s * 6.4 * Math.max(0.3, Math.abs(face)), -22 - jig, s * 1.6, -28.4 - jig); strand(ctx, K, A, '#f0d6c6', 1.3); }
  paint(ctx, K, ellipse(0, -23, 2.7, 3), { col: ENAMEL, box: [-2.7, -26, 2.7, -20], kind: 'ball', gloss: 0.5, ao: 0.4, light: 1.1, detail: (c) => {
    if (face > -0.2) { const x = side * 1.4; c.fillStyle = '#d8604e'; for (const d of [-1.3, 1.3]) { c.beginPath(); c.arc(x + d, -22.2, 0.6, 0, TAU); c.fill(); } c.fillStyle = '#201820'; for (const d of [-0.9, 0.9]) c.fillRect(x + d - 0.5, -23.6, 1, 0.35); c.fillRect(x - 0.4, -21.4, 0.8, 0.3); }
    c.fillStyle = '#5a3524'; c.beginPath(); c.ellipse(0, -25.4, 3, face > -0.2 ? 1.4 : 5, 0, 0, TAU); c.fill();
  } });
  paint(ctx, K, ellipse(0, -26.6, 1.3, 1.1), { col: '#5a3524', box: [-1.3, -27.7, 1.3, -25.5], kind: 'ball', gloss: 0.4, ao: 0.4 });
}

export function musicbox(ctx, K, p) {
  const C = K.pal;
  const open = p.open || 0;
  const [y0, y1] = BOX;
  const still = [0, 0];
  claw(ctx, K, -10, p.footB || still, 0.7); claw(ctx, K, 20, p.footA || still, 0.7);
  ctx.save(); ctx.translate(0, -(p.bob || 0)); ctx.rotate(-(p.lean || 0) * RAD);
  frame(ctx, [W, -25], 0, () => windingKey(ctx, K, p.key || 0, 1.15));
  if (open > 0) { // the inside of the lid, tipped back on its hinge: velvet, and a looking-glass
    frame(ctx, [W - 1, y0], open * 104, () => {
      paint(ctx, K, rrect(-W * 2 + 1, -8, W * 2, 9, 2.4), { col: '#6a3a22', box: [-W * 2 + 1, -8, 1, 1], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, gloss: 0.6, ao: 0.5 });
      paint(ctx, K, rrect(-W * 2 + 4, -3, W * 2 - 7, 4.6, 1), { col: '#8d2f4c', box: [-W * 2 + 4, -3, -3, 1.6], kind: 'flat', face: [0, 1], tex: MAT.wool, ao: 0.4 });
    });
    ctx.fillStyle = mix('#2a1218', '#000000', 0.2); ctx.fillRect(-W + 2, y0 - 1.4, W * 2 - 4, 4);
    glow(ctx, 0, y0, 22, '#ffd68a', 0.5 * open, 'source-over');
    for (let i = 0; i < 9; i++) { const x = -15 + i * 1.7; ctx.fillStyle = lighten(C.tin, 0.2); ctx.fillRect(x, y0 - 2.4 - (p.play && (i + p.play) % 3 === 0 ? 1.6 : 0), 0.9, 3); } // the comb
    frame(ctx, [6, y0 + 4 + (1 - open) * 24], (p.jig || 0) * 5, () => { ctx.save(); ctx.beginPath(); ctx.rect(-40, -80, 80, 80 - (1 - open) * 24 - 4); ctx.clip(); ctx.translate(0, -4); dancer(ctx, K, p.turn || 0, p.jig || 0); ctx.restore(); });
  }
  paint(ctx, K, rrect(-W, y0, W * 2, y1 - y0, 3), {
    col: '#7b4526', box: [-W, y0, W, y1], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, gloss: 0.7, ao: 0.6, light: 1.15,
    detail: (c) => { // marquetry, and a small brass face round a keyhole that has heard everything
      c.strokeStyle = lighten(C.brass, 0.1); c.lineWidth = 0.9; c.strokeRect(-W + 3, y0 + 3.4, W * 2 - 6, y1 - y0 - 6.8);
      c.fillStyle = '#e2c38a'; for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { c.save(); c.translate(s * (13.4 - i * 0.6), -24.4); c.rotate(s * (i - 1) * 0.9); c.beginPath(); c.ellipse(0, -3.4, 1.4, 3, 0, 0, TAU); c.fill(); c.restore(); }
      chipped(c, K, -W, y0, W * 2, y1 - y0, 3, 0.45);
    },
  });
  paint(ctx, K, ellipse(-2, -24.4, 5.4, 6), { col: C.brass, box: [-7.4, -30.4, 3.4, -18.4], kind: 'ball', gloss: 1, ao: 0.5, light: 1.2, over: (c) => {
    c.fillStyle = '#1a1216'; for (const x of [-4.4, -0.4]) { c.beginPath(); c.ellipse(x, -26, 0.95, p.out ? 0.25 : 0.95, 0, 0, TAU); c.fill(); }
    c.beginPath(); c.arc(-2.4, -23, 0.9, 0, TAU); c.fill(); c.beginPath(); c.moveTo(-2.9, -23); c.lineTo(-3.4, -19.8 - (open ? 0 : 0.8)); c.lineTo(-1.4, -19.8 - (open ? 0 : 0.8)); c.lineTo(-1.9, -23); c.fill();
    c.strokeStyle = rgba('#5a3a14', 0.9); c.lineWidth = 0.7; c.beginPath(); c.moveTo(-6, -28); c.lineTo(-3.4, -27.6 + (open ? -0.6 : 0.4)); c.moveTo(1.4, -28); c.lineTo(-1.2, -27.6 + (open ? -0.6 : 0.4)); c.stroke();
  } });
  for (const [x, y] of [[-W + 2.6, y0 + 2.8], [W - 2.6, y0 + 2.8], [-W + 2.6, y1 - 2.8], [W - 2.6, y1 - 2.8]]) { paint(ctx, K, ellipse(x, y, 2.6, 2.6), { col: C.brass, box: [x - 2.6, y - 2.6, x + 2.6, y + 2.6], kind: 'ball', gloss: 0.9, ao: 0.4 }); rivet(ctx, K, x, y, 0.7, darken(C.brass, 0.2)); }
  if (!open) paint(ctx, K, spline([[-W - 1, y0 + 1, 0.2], [-W + 1, y0 - 5], [-W + 7, y0 - 8], [W - 7, y0 - 8], [W - 1, y0 - 5], [W + 1, y0 + 1, 0.2]], true, 0.4), { col: '#8a5130', box: [-W - 1, y0 - 8, W + 1, y0 + 1], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, gloss: 0.8, ao: 0.5, light: 1.2, detail: (c) => { c.strokeStyle = lighten(C.brass, 0.1); c.lineWidth = 0.9; c.beginPath(); c.moveTo(-W, y0 - 1); c.lineTo(W, y0 - 1); c.stroke(); } });
  ctx.restore();
  claw(ctx, K, -17, p.footA || still, 0); claw(ctx, K, 14, p.footB || still, 0);
}

/** Two notes on one stem, in brass: slow, and sharp. The middle of it at (0, 0). */
export function note(ctx, K) {
  const { brass } = K.pal;
  for (const [x, y] of [[-6, 7], [5, 5.4]]) paint(ctx, K, ellipse(x, y, 4.6, 3.4, -0.4), { col: brass, box: [x - 5, y - 4, x + 5, y + 4], kind: 'ball', gloss: 1.1, tex: MAT.tin, ao: 0.4, light: 1.3 });
  for (const [x, y] of [[-2.2, 6], [8.8, 4.4]]) paint(ctx, K, rrect(x - 0.9, y - 17, 1.8, 17, 0.6), { col: brass, box: [x - 0.9, y - 17, x + 0.9, y], kind: 'cyl', axis: 'y', gloss: 1, ao: 0.3, light: 1.3 });
  paint(ctx, K, poly([[-3.2, -11.4], [9.8, -13], [9.8, -8.4], [-3.2, -6.8]]), { col: brass, box: [-3.2, -13, 9.8, -6.8], kind: 'cyl', axis: 'x', gloss: 1.1, tex: MAT.tin, ao: 0.4, light: 1.3 });
}
