// Two more of the Risen, as what they wear and carry over the ordinary skeleton (skeleton.js draws the bones):
// the parish clerk, in a wig and a gown, with the register he reads from; and the grave robber, who has one of his own now and
// has not let it stop him: a cap, a mask over nothing in particular, and a bag.
// Everything is drawn facing left. Each piece is drawn in the frame skeleton() hands it: the head's, a hand's, or the figure's.

import { darken, mix, rgba } from './color.js';
import { MAT, pattern } from './tex.js';
import { ellipse, fold, glow, paint, poly, rrect, spline, strand } from './paint.js';
import { hour } from './props.js';

const TAU = Math.PI * 2;

// ---- the clerk -------------------------------------------------------------------------------------------------

/** A powdered wig, not his, and a pair of spectacles. In the skull's frame. */
export function wig(ctx, K) {
  const C = K.pal;
  const hair = mix(C.linen, C.stone, 0.35);
  const curl = (x, y, r) => paint(ctx, K, ellipse(x, y, r * 1.15, r), {
    col: hair, box: [x - r * 1.15, y - r, x + r * 1.15, y + r], kind: 'ball', tex: MAT.feather, ao: 0.7,
    detail: (c) => { c.strokeStyle = rgba(K.light.shadowCol, 0.55); c.lineWidth = 0.32; c.beginPath(); c.arc(x, y, r * 0.5, 0.4, 5); c.stroke(); },
  });
  // the tail of it, tied with a ribbon
  paint(ctx, K, spline([[4.4, 0.5], [6.6, 2.6], [7.4, 7.4], [5.8, 10.2], [4.8, 7], [3.6, 3.2]], true, 0.6), { col: hair, box: [3.6, 0.5, 7.4, 10.2], kind: 'cyl', axis: 'y', tex: MAT.feather, ao: 0.6 });
  paint(ctx, K, poly([[3.8, 2.6], [8.4, 1.2], [6.6, 3.4], [8.8, 5.4], [4, 4.4]]), { col: '#2b2631', box: [3.8, 1.2, 8.8, 5.4], kind: 'soft', tex: MAT.linen, ao: 0.5 });
  const cap = spline([[-4.9, -1.9, 0.3], [-5.3, -4.2], [-3.4, -7], [0.6, -8], [4.6, -6.4], [6.4, -2.6], [5.8, 1.6], [3.6, 2.2, 0.3], [2.2, -1.4], [-1, -3]], true, 0.6);
  paint(ctx, K, cap, {
    col: hair, box: [-5.4, -8, 6.5, 2.3], kind: 'ball', tex: MAT.feather, ao: 0.6, light: 1.2,
    detail: (c) => { for (const pts of [[[-4.4, -4], [-1.4, -5.4], [1.6, -7.6]], [[-3, -3.2], [0.6, -4.4], [3.6, -6.6]]]) fold(c, K, pts, 0.35, 0.35); },
  });
  // the curls, in rows, as they came out of the paper
  for (const [x, y, r] of [[4.9, -5, 1.5], [6.1, -2.5, 1.6], [2.9, -3, 1.5], [6.2, 0.4, 1.6], [3.7, -0.6, 1.6], [1.3, -0.6, 1.4], [4.7, 2.4, 1.6], [2.2, 1.9, 1.6]]) curl(x, y, r);
  // spectacles: a lens over the eye there is not, and the wire back to the ear there is not
  const wire = hour(K, C.brass);
  const arm = new Path2D(); arm.moveTo(-1.1, 0.1); arm.lineTo(2, 0.4);
  strand(ctx, K, arm, wire, 0.45);
  ctx.save();
  ctx.fillStyle = rgba('#dcefff', 0.28); ctx.beginPath(); ctx.arc(-2.8, 0.3, 1.75, 0, TAU); ctx.fill();
  ctx.strokeStyle = wire; ctx.lineWidth = 0.5; ctx.stroke();
  ctx.strokeStyle = rgba('#ffffff', 0.85); ctx.lineWidth = 0.34; ctx.beginPath(); ctx.arc(-2.8, 0.3, 1.2, 3.3, 4.6); ctx.stroke();
  ctx.restore();
}

/** A black gown, let go at the hem, with two linen bands at the neck. `j`: the joints skeleton() worked out, `p` the pose. */
export function gown(ctx, K, j, p) {
  const C = K.pal;
  const cloth = '#3c3744';
  const { collar, hipN, kneeN, kneeF } = j;
  const back = Math.max(kneeN[0], kneeF[0], hipN[0] + 2);
  const front = Math.min(kneeN[0], kneeF[0], hipN[0] - 2);
  const low = Math.max(kneeN[1], kneeF[1]) + 5.5;
  const sway = p.sway || 0;
  const pts = [
    [collar[0] - 3.4, collar[1] - 0.6, 0.3], [collar[0] - 5.8, collar[1] + 4], [collar[0] - 5.4, collar[1] + 10], [hipN[0] - 4.6, hipN[1] - 2],
    [front - 4.4, low - 5], [front - 5 + sway, low + 0.6, 0.25], [front - 2.4 + sway, low - 1.6, 0.25], [front + 0.6 + sway, low + 1.8, 0.25], [(front + back) / 2 + sway, low - 0.6, 0.25],
    [back - 0.6 + sway, low + 2.2, 0.25], [back + 2.2 + sway, low - 0.4, 0.25], [back + 5.4 + sway, low + 1, 0.25],
    [back + 4.4, low - 6], [hipN[0] + 5.8, hipN[1] - 3], [collar[0] + 6, collar[1] + 7], [collar[0] + 5, collar[1] + 0.6], [collar[0] + 1.6, collar[1] - 1.6, 0.3],
  ];
  const x0 = Math.min(front - 6, collar[0] - 6) + Math.min(0, sway); const x1 = Math.max(back + 7, collar[0] + 7) + Math.max(0, sway);
  paint(ctx, K, spline(pts, true, 0.55), {
    col: cloth, box: [x0, collar[1] - 2, x1, low + 3], kind: 'cyl', axis: 'y', tex: MAT.wool, ao: 0.6,
    detail: (c) => {
      fold(c, K, [[collar[0] - 1, collar[1] + 2], [hipN[0] - 1.6, hipN[1]], [front + 1 + sway, low]], 0.5, 0.6);
      fold(c, K, [[collar[0] + 2.6, collar[1] + 5], [hipN[0] + 2.4, hipN[1]], [(front + back) / 2 + 2 + sway, low]], 0.5, 0.5);
      fold(c, K, [[collar[0] + 4.4, collar[1] + 6], [hipN[0] + 4.6, hipN[1]], [back + 2 + sway, low]], 0.4, 0.4);
      c.globalAlpha = 0.6; c.fillStyle = pattern(c, 'grime', 0.1, 6, 2); c.fillRect(x0, collar[1], x1 - x0, low - collar[1] + 3); c.globalAlpha = 1;
      c.fillStyle = '#17121c'; for (const [x, y] of [[hipN[0] + 2, hipN[1] + 5], [collar[0] - 2, collar[1] + 9]]) { c.beginPath(); c.ellipse(x, y, 0.9, 0.6, 0.5, 0, TAU); c.fill(); } // moths
    },
  });
  for (const [dx, a] of [[-3.9, 0.14], [-2.1, -0.1]]) { // his bands
    ctx.save(); ctx.translate(collar[0] + dx, collar[1] - 0.6); ctx.rotate(a);
    paint(ctx, K, poly([[-0.9, 0], [0.9, 0], [1.2, 5], [-1.2, 5]]), { col: C.linen, box: [-1.2, 0, 1.2, 5], kind: 'flat', face: [-0.6, -0.4], tex: MAT.linen, ao: 0.4, light: 1.4 });
    ctx.restore();
  }
}

/** The register of the parish, from the hand that holds the top of it: as much of it as he has got to, and the rest rolled up at the foot. */
export function register(ctx, K, p) {
  const C = K.pal;
  const long = p.page || 20;
  const blow = p.sway || 0;
  const sheet = spline([[-5, 0, 0.2], [5, 0, 0.2], [5.2 + blow * 0.3, long * 0.5], [4.6 + blow, long, 0.2], [-5.4 + blow, long, 0.2], [-5.2 + blow * 0.3, long * 0.5]], true, 0.6);
  paint(ctx, K, sheet, {
    col: C.paper, box: [-6 + Math.min(0, blow), 0, 6 + Math.max(0, blow), long], kind: 'flat', face: [-0.6, -0.4], tex: MAT.linen, texK: 0.6, ao: 0.4, light: 1.5, shade: 0.6,
    detail: (c) => {
      c.strokeStyle = rgba(C.ink, 0.72); c.lineWidth = 0.5; c.lineCap = 'round';
      for (let y = 3.4, i = 0; y < long - 2; y += 2.1, i++) { // names, and against some of them a tick
        const x = -3.2 + blow * (y / long);
        c.beginPath(); c.moveTo(x, y); c.lineTo(x + 3.4 + ((i * 5) % 7) * 0.3, y + 0.1); c.stroke();
        if (i % 3 !== 1) { c.strokeStyle = rgba(C.tomato, 0.9); c.lineWidth = 0.6; c.beginPath(); c.moveTo(x + 6, y - 0.3); c.lineTo(x + 6.6, y + 0.5); c.lineTo(x + 7.6, y - 1.2); c.stroke(); c.strokeStyle = rgba(C.ink, 0.72); c.lineWidth = 0.5; }
      }
    },
  });
  const roll = (x, y) => paint(ctx, K, rrect(x - 6.4, y - 1.3, 12.8, 2.7, 1.3), { col: C.vellum, box: [x - 6.4, y - 1.3, x + 6.4, y + 1.4], kind: 'cyl', axis: 'x', tex: MAT.linen, ao: 0.6, light: 1.3 });
  roll(blow, long); roll(0, 0);
}

/** A goose quill, held to write, its point down +y of the hand's frame and the feather up. */
export function quill(ctx, K) {
  const C = K.pal;
  ctx.save(); ctx.rotate(0.35);
  paint(ctx, K, spline([[0, -1], [1.7, -5], [2.2, -11], [0.8, -16.4], [-0.6, -12], [-1.2, -5.6]], true, 0.6), {
    col: mix(C.bone, '#ffffff', 0.35), box: [-1.3, -16.4, 2.3, -1], kind: 'soft', tex: MAT.feather, ao: 0.4, light: 1.4, shade: 0.7,
    detail: (c) => { c.strokeStyle = rgba(K.light.shadowCol, 0.45); c.lineWidth = 0.35; for (let y = -3; y > -15; y -= 2) { c.beginPath(); c.moveTo(-1.2, y + 0.8); c.lineTo(2.2, y - 0.6); c.stroke(); } },
  });
  const nib = new Path2D(); nib.moveTo(0.2, -14); nib.lineTo(0, 3.4);
  strand(ctx, K, nib, C.boneDark, 0.45);
  ctx.restore();
}

// ---- the robber ------------------------------------------------------------------------------------------------

/** A flat cap pulled down, a mask to go under it, and whatever he used to have a face for. In the skull's frame. */
export function disguise(ctx, K) {
  const C = K.pal;
  const mask = spline([[-5.1, -1.5, 0.3], [-2.6, -2.1], [1.4, -1.5], [5.2, -1.5, 0.3], [5.2, 0, 0.3], [1, 0.9], [-0.6, 2.1], [-2.9, 2.4], [-5, 1.5, 0.3]], true, 0.6);
  paint(ctx, K, mask, { col: '#2a2430', box: [-5.2, -2.2, 5.2, 2.5], kind: 'soft', tex: MAT.linen, ao: 0.5, light: 0.8 });
  ctx.save(); // a hole to see out of
  ctx.fillStyle = mix(C.bone, K.light.shadowCol, 0.18); ctx.beginPath(); ctx.ellipse(-2.8, 0.2, 1.65, 1.3, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = mix(K.light.shadowCol, '#000000', 0.7); ctx.beginPath(); ctx.ellipse(-2.8, 0.3, 1.1, 0.9, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ffe28a'; ctx.beginPath(); ctx.arc(-3.1, 0.3, 0.42, 0, TAU); ctx.fill(); // interested
  ctx.restore();
  const tweed = '#7b6247';
  paint(ctx, K, spline([[-4.2, -2.6, 0.3], [-4.6, -5.4], [-1.8, -7.8], [3, -7.6], [6.4, -5], [6.2, -2.4, 0.3], [1.6, -3]], true, 0.6), {
    col: tweed, box: [-4.7, -7.9, 6.5, -2.3], kind: 'ball', tex: MAT.wool, ao: 0.6,
    detail: (c) => { c.strokeStyle = rgba(darken(tweed, 0.4), 0.55); c.lineWidth = 0.3; c.beginPath(); for (let x = -5; x < 7; x += 1.7) { c.moveTo(x, -8); c.lineTo(x + 0.8, -2); } for (const y of [-6.6, -5, -3.6]) { c.moveTo(-5, y); c.lineTo(7, y); } c.stroke(); },
  });
  paint(ctx, K, spline([[-8, -2, 0.3], [-5.4, -3.8], [-1.6, -3.9], [0, -2.9, 0.3], [-3.6, -2.3]], true, 0.6), { col: darken(tweed, 0.15), box: [-8, -4, 0, -1.9], kind: 'cyl', axis: 'x', tex: MAT.wool, ao: 0.5 }); // the peak
  paint(ctx, K, ellipse(0.8, -7.8, 0.8, 0.6), { col: tweed, box: [0, -8.4, 1.6, -7.2], kind: 'ball', tex: MAT.wool, ao: 0.5 });
}

/** A spotted neckerchief. In the figure's frame, at the collar. */
export function neckerchief(ctx, K, { collar }) {
  const C = K.pal;
  const [x, y] = collar;
  const P = spline([[x - 4.6, y - 2.4], [x, y - 3.4], [x + 3.8, y - 2], [x + 3.4, y + 0.6], [x - 1, y + 1], [x - 3.4, y + 4.6, 0.3], [x - 4.8, y + 1]], true, 0.55);
  paint(ctx, K, P, {
    col: C.woolRed, box: [x - 5, y - 3.5, x + 4, y + 4.8], kind: 'cyl', axis: 'x', tex: MAT.linen, ao: 0.6,
    detail: (c) => { c.fillStyle = rgba(C.linen, 0.9); for (let i = 0; i < 9; i++) { c.beginPath(); c.arc(x - 4 + ((i * 2.9) % 8), y - 2.4 + ((i * 1.9) % 6), 0.42, 0, TAU); c.fill(); } },
  });
}

/**
 * The bag, slung over the far shoulder and hanging down the back. `full`: with something in it, not all of it gold. In the
 * figure's frame, before the bones, `at` the shoulder.
 */
export function bag(ctx, K, [x, y], full, swing = 0) {
  const C = K.pal;
  const cloth = mix(C.linen, C.leather, 0.3);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(swing);
  if (full) { // the mouth of it does not shut: a candlestick, and the spout of a teapot
    paint(ctx, K, poly([[4, -4], [6.4, -13], [8.4, -12.6], [7, -3]]), { col: C.brass, box: [4, -13, 8.4, -3], kind: 'cyl', axis: 'y', tex: MAT.tin, gloss: 1, ao: 0.5, light: 1.3 });
    paint(ctx, K, ellipse(7.6, -13, 2.6, 1), { col: C.brass, box: [5, -14, 10.2, -12], kind: 'cyl', axis: 'x', tex: MAT.tin, gloss: 1, ao: 0.4 });
    const spout = new Path2D(); spout.moveTo(9, -2); spout.quadraticCurveTo(12, -4, 12.6, -9);
    strand(ctx, K, spout, C.tin, 2, { dark: darken(C.tin, 0.4) });
  }
  const P = full
    ? spline([[-1, -2, 0.3], [4, -5.4], [9.4, -3.4], [17, 1], [21.6, 9], [20.4, 18.6], [13, 23.6], [5, 21.4], [1.4, 13], [2.6, 5]], true, 0.6)
    : spline([[-1, -2, 0.3], [4, -4.4], [8.4, -2], [11, 4], [11.4, 12], [9, 18.4], [5.4, 17.6], [4.4, 10], [3.6, 4]], true, 0.6);
  const box = full ? [-1, -5.5, 21.7, 23.7] : [-1, -4.5, 11.5, 18.5];
  paint(ctx, K, P, {
    col: cloth, box, kind: full ? 'ball' : 'cyl', axis: 'y', tex: MAT.linen, texUnit: 1.6, ao: 0.7,
    detail: (c) => {
      const lines = full ? [[[4, -4], [9, 6], [8, 18]], [[8, -3], [15, 6], [16, 18]], [[3, 1], [4, 9], [6, 18]]] : [[[3, -3], [7, 5], [7, 16]], [[6, -3], [9.6, 6], [9, 16]]];
      for (const l of lines) fold(c, K, l, 0.8, 0.5);
      c.save(); c.translate(full ? 14 : 8, full ? 12 : 8); c.rotate(0.2); // a patch
      c.fillStyle = mix(cloth, C.woolGreen, 0.45); c.fillRect(-2.6, -2.6, 5.2, 5.2); c.strokeStyle = rgba(C.ink, 0.6); c.lineWidth = 0.4; c.setLineDash([0.9, 0.7]); c.strokeRect(-2.6, -2.6, 5.2, 5.2); c.restore();
      c.globalAlpha = 0.6; c.fillStyle = pattern(c, 'grime', 0.18, 3, 6); c.fillRect(-2, -6, 26, 31); c.globalAlpha = 1;
    },
  });
  if (full) { // one of them has worked its way out through the seam
    glow(ctx, 12.4, 19.6, 6, '#ffdf7a', 0.4, 'source-over');
    paint(ctx, K, ellipse(12.4, 20, 2, 2), { col: C.gold, box: [10.4, 18, 14.4, 22], kind: 'ball', gloss: 1, ao: 0.4, light: 1.4 });
  }
  ctx.restore();
}
