// The Standing Army's two engines, each with the men who go with it: the observation balloon, made out of everybody's other shirt, and the
// ballista, which there was a form for. FACING LEFT with the bottom of the basket, or the wheels, at (0, 0).

import { mix, rgba } from './color.js';
import { ellipse, fold, paint, poly, rrect, spline, strand } from './paint.js';
import { RAD, frame } from './parts.js';
import { RED, STRAW, clerkly, kettle, snail, soldier, straw, worn } from './soldier.js';
import { MAT, pattern } from './tex.js';

const TAU = Math.PI * 2;

// ---- the balloon ---------------------------------------------------------------------------------------------------------------

/** A sandbag, the middle of it at (0, 0). */
export function sandbag(ctx, K) {
  paint(ctx, K, spline([[-6, -3.4], [0, -5.6], [6, -3.6], [7, 2.6], [3, 5.6], [-3.4, 5.8], [-7, 2.4]], true, 0.6), { col: '#b89f6e', box: [-7, -5.6, 7, 5.8], kind: 'ball', tex: MAT.linen, texUnit: 1.4, ao: 0.7, detail: (c) => { fold(c, K, [[-4, -3], [-1, 0], [-3, 4]], 0.5, 0.5); worn(c, K, -8, -7, 16, 14, 4, 0.7); } });
  paint(ctx, K, spline([[-2.6, -5], [-3.6, -9, 0.3], [0, -7.6], [3.4, -9.2, 0.3], [2.6, -5]], true, 0.5), { col: '#a68d5e', box: [-3.6, -9.2, 3.4, -5], kind: 'soft', tex: MAT.linen, ao: 0.5 });
  const T = new Path2D(); T.moveTo(-3, -5.4); T.lineTo(3, -5.4); strand(ctx, K, T, K.pal.leatherDark, 1.2);
}

/** The basket on its own, w 40: whoever was in it has got out. */
export function basket(ctx, K, broken) {
  const C = K.pal;
  const P = spline([[-20, -25, 0.2], [20, -25, 0.2], [18.4, -10], [17, -0.6, 0.3], [-17, -0.6, 0.3], [-18.4, -10]], true, 0.5);
  paint(ctx, K, P, {
    col: '#b08a4f', box: [-20, -25, 20, 0], kind: 'cyl', axis: 'y', ao: 0.7, light: 1.1, tex: MAT.linen, texUnit: 1.2,
    detail: (c) => {
      for (let y = -24, r = 0; y < 0; y += 3, r++) for (let x = -21 + (r % 2) * 3; x < 21; x += 6) { c.fillStyle = rgba(r % 2 ? '#d8b878' : '#8f6c3a', 0.6); c.beginPath(); c.ellipse(x + 1.5, y + 1.5, 2.8, 1.3, 0, 0, TAU); c.fill(); }
      c.strokeStyle = rgba('#5b4222', 0.6); c.lineWidth = 0.7; for (let x = -18; x < 20; x += 6) { c.beginPath(); c.moveTo(x, -26); c.lineTo(x * 0.9, 0); c.stroke(); }
      worn(c, K, -21, -26, 42, 27, 6, 0.6);
    },
  });
  if (broken) { ctx.save(); ctx.globalCompositeOperation = 'destination-out'; ctx.beginPath(); ctx.moveTo(4, -26); ctx.lineTo(8, -15); ctx.lineTo(11, -20); ctx.lineTo(13, -12); ctx.lineTo(17, -26); ctx.fill(); ctx.restore(); }
  paint(ctx, K, rrect(-21, -27, broken ? 26 : 42, 3.6, 1.7), { col: C.leather, box: [-21, -27, broken ? 5 : 21, -23.4], kind: 'cyl', axis: 'x', tex: MAT.leather, ao: 0.5 });
}

const HOOP = -62;
/** `list` degrees it hangs over; `man`: the pose of whoever is in it; `holds`: true while there is a sandbag over the side; `sag` 0..1: how much has got out. */
export function balloon(ctx, K, p) {
  const C = K.pal;
  const sag = p.sag || 0;
  ctx.save(); ctx.translate(0, -30); ctx.rotate((p.list || 0) * RAD); ctx.translate(0, 30);
  // the far ropes, then him, then the basket in front of him
  const rope = (x0, y0, x1, y1, w = 0.9) => { const P = new Path2D(); P.moveTo(x0, y0); P.lineTo(x1, y1); strand(ctx, K, P, '#9c8253', w, { dark: '#5e4b2c' }); };
  for (const x of [-12, 12]) rope(x, -26, x * 0.7, HOOP - 2);
  ctx.save(); ctx.translate(2, -7); ctx.scale(0.8, 0.8); soldier(ctx, K, p.man, { hat: p.hat || kettle(), tash: true, hair: '#8a5a34', beard: 'short', grips: true, near: p.near, far: p.far, seed: 9 }); ctx.restore();
  for (const x of [-16, 5]) { const T = new Path2D(); T.moveTo(x, -24); T.lineTo(x - 1, -15); strand(ctx, K, T, '#9c8253', 0.9); }
  basket(ctx, K);
  for (const x of p.holds ? [5] : [-16, 5]) { ctx.save(); ctx.translate(x - 1.4, -10); ctx.scale(0.72, 0.72); sandbag(ctx, K); ctx.restore(); }
  for (const x of [-19, 19]) rope(x, -26, x * 0.62, HOOP);
  // the envelope: eleven years of shirts, let in and let out, over a net
  const R = 39 - sag * 4;
  const top = -139 + sag * 12;
  const P = spline([[0, top], [R * 0.72, top + 9], [R, top + 34], [R * 0.8, top + 56], [15, HOOP - 6 + sag * 2], [12, HOOP, 0.3], [-12, HOOP, 0.3], [-15, HOOP - 6 + sag * 2], [-R * 0.8, top + 56], [-R, top + 34], [-R * 0.72, top + 9]], true, 0.62);
  paint(ctx, K, P, {
    col: STRAW, box: [-R, top, R, HOOP], kind: 'ball', tex: MAT.linen, texUnit: 1.8, ao: 0.65, light: 1.15,
    detail: (c) => {
      for (const [a, b] of [[-1, -0.62], [-0.22, 0.24], [0.64, 1]]) { c.fillStyle = RED; c.beginPath(); c.moveTo(0, top - 2); c.bezierCurveTo(R * a * 1.5, top + 10, R * a * 1.25, top + 50, 12 * a, HOOP + 2); c.lineTo(12 * b, HOOP + 2); c.bezierCurveTo(R * b * 1.25, top + 50, R * b * 1.5, top + 10, 0, top - 2); c.fill(); }
      for (const [x, y, w, h, a, col] of [[-22, top + 24, 12, 11, 0.2, '#7f93a8'], [16, top + 40, 11, 12, -0.3, '#d8cba8'], [4, top + 12, 10, 8, 0.5, '#8aa07a'], [-14, top + 50, 9, 8, -0.2, '#c9a24c']]) { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = col; c.fillRect(-w / 2, -h / 2, w, h); c.strokeStyle = rgba('#3c2c22', 0.8); c.lineWidth = 0.6; c.setLineDash([1.4, 1]); c.strokeRect(-w / 2 + 0.8, -h / 2 + 0.8, w - 1.6, h - 1.6); c.restore(); }
      c.save(); c.translate(-6, top + 35); snail(c, '#4a2b22', 17); c.restore();
      worn(c, K, -R - 2, top - 2, R * 2 + 4, HOOP - top + 4, 12, 0.7);
      if (sag) for (const x of [-20, -6, 8, 22]) fold(c, K, [[x * 0.5, top + 8], [x * 1.2, top + 34], [x * 0.5, HOOP - 6]], 1.2, 0.6 * sag);
    },
    over: (c) => { c.strokeStyle = rgba('#5e4b2c', 0.7); c.lineWidth = 0.7; c.beginPath(); for (const k of [-0.75, -0.4, 0, 0.4, 0.75]) { c.moveTo(0, top); c.bezierCurveTo(R * k * 1.5, top + 10, R * k * 1.25, top + 50, 12 * k, HOOP + 1); } for (const y of [18, 36, 54]) { const w = Math.sqrt(Math.max(0, 1 - ((y - 34) / 40) ** 2)) * R; c.moveTo(-w, top + y - 2); c.quadraticCurveTo(0, top + y + 6, w, top + y - 2); } c.stroke(); },
  });
  paint(ctx, K, rrect(-13.4, HOOP - 1.4, 26.8, 3, 1.4), { col: C.wood, box: [-13.4, HOOP - 1.4, 13.4, HOOP + 1.6], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, ao: 0.5 });
  ctx.restore();
}
/** A telescope at (0, 0), looking along -y. */
export function glass(ctx, K) {
  for (const [y0, y1, w] of [[4, -5, 1.7], [-5, -13, 2.3]]) paint(ctx, K, rrect(-w, y1, w * 2, y0 - y1, 0.7), { col: K.pal.brass, box: [-w, y1, w, y0], kind: 'cyl', axis: 'y', tex: MAT.tin, gloss: 1, ao: 0.5 });
}

// ---- the ballista ----------------------------------------------------------------------------------------------------------------

export const PIVOT = -34; // how high it turns

function wheel(ctx, K, x, r, spin, far) {
  const C = K.pal;
  paint(ctx, K, ellipse(x, -r, r, r), { col: C.ironDark, box: [x - r, -r * 2, x + r, 0], kind: 'ball', tex: MAT.iron, far, ao: 0.6 });
  paint(ctx, K, ellipse(x, -r, r - 1.6, r - 1.6), { col: C.woodOld, box: [x - r, -r * 2, x + r, 0], kind: 'ball', tex: MAT.wood, far, ao: 0.6, cast: false, detail: (c) => {
    c.fillStyle = mix(C.woodDark, '#000000', 0.45); for (let i = 0; i < 6; i++) { const a = (i / 6 + spin / 6) * TAU; c.beginPath(); c.moveTo(x + Math.cos(a + 0.18) * 3, -r + Math.sin(a + 0.18) * 3); c.arc(x, -r, r - 3.6, a + 0.16, a + TAU / 6 - 0.16); c.closePath(); c.fill(); }
  } });
  paint(ctx, K, ellipse(x, -r, 2.6, 2.6), { col: C.iron, box: [x - 2.6, -r - 2.6, x + 2.6, -r + 2.6], kind: 'ball', gloss: 0.6, far, ao: 0.4 });
}

/** The bolt, lying along x with its point at (-46, 0). It has been to this address before. */
export function bolt(ctx, K) {
  const C = K.pal;
  for (const d of [-1, 1]) paint(ctx, K, poly([[6, d * 0.8], [11, d * 4.6], [19, d * 4.4], [16, d * 0.8]]), { col: d < 0 ? RED : STRAW, box: [6, Math.min(0, d * 4.6), 19, Math.max(0, d * 4.6)], kind: 'soft', tex: MAT.leather, ao: 0.4 });
  paint(ctx, K, rrect(-36, -1.7, 54, 3.4, 1.2), { col: '#b98f5a', box: [-36, -1.7, 18, 1.7], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, ao: 0.5, light: 1.2 });
  paint(ctx, K, poly([[-47, 0], [-36, -4.4], [-33, -2], [-33, 2], [-36, 4.4]]), { col: C.iron, box: [-47, -4.4, -33, 4.4], kind: 'cyl', axis: 'x', gloss: 1, tex: MAT.iron, ao: 0.4, light: 1.3 });
}

/** The machine about its pivot, pointing along -x: `drawn` 0..1 is how far back the string is; `loaded`: there is a bolt on it. */
function crossbow(ctx, K, drawn, loaded, crank) {
  const C = K.pal;
  const nut = -20 + drawn * 32;
  const flex = drawn * 7;
  const bow = (d, far) => { // the two halves of the bow, one toward us and one away, each bent back by its string
    const tip = [-20 + flex, d * (17 - flex * 0.4)];
    const P = spline([[-28, d * 1.4], [-29, d * 8], [tip[0] - 1.4, tip[1], 0.3], [tip[0] + 1.8, tip[1] - d * 0.4, 0.3], [-24.6, d * 7.4], [-23, d * 1.4]], true, 0.55);
    paint(ctx, K, P, { col: C.iron, box: [-30, Math.min(0, tip[1]), tip[0] + 2, Math.max(0, tip[1])], kind: 'cyl', axis: 'y', tex: MAT.iron, gloss: 0.7, far, ao: 0.5, light: 1.2, detail: (c) => { c.globalAlpha = 0.7; c.fillStyle = pattern(c, 'rust', 0.12, 4, 2); c.fillRect(-31, -20, 24, 40); } });
    const S = new Path2D(); S.moveTo(tip[0], tip[1]); S.lineTo(nut, -3.4); strand(ctx, K, S, '#d9cba4', 0.9);
  };
  bow(-1, 0.6);
  paint(ctx, K, rrect(-30, -2.8, 66, 7.6, 1.6), { col: C.wood, box: [-30, -2.8, 36, 4.8], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, ao: 0.6, light: 1.1, detail: (c) => { c.fillStyle = rgba(C.woodDark, 0.8); c.fillRect(-30, -2.8, 66, 1.4); worn(c, K, -31, -4, 68, 10, 3, 0.8); } });
  for (const x of [-26, -8, 22]) paint(ctx, K, rrect(x - 1.7, -3.8, 3.4, 9.6, 0.6), { col: C.ironDark, box: [x - 1.7, -3.8, x + 1.7, 5.8], kind: 'cyl', axis: 'x', tex: MAT.iron, gloss: 0.5, ao: 0.4 });
  if (loaded) { ctx.save(); ctx.translate(nut - 9, -4.8); bolt(ctx, K); ctx.restore(); }
  bow(1, 0);
  frame(ctx, [31, 1], crank * 90, () => { // the windlass
    for (const a of [0, 90, 180, 270]) frame(ctx, [0, 0], a, () => paint(ctx, K, rrect(-1, -11, 2, 11, 0.9), { col: C.woodDark, box: [-1, -11, 1, 0], kind: 'cyl', axis: 'y', tex: MAT.wood, ao: 0.4, light: 1.2 }));
    paint(ctx, K, ellipse(0, 0, 4, 4), { col: C.iron, box: [-4, -4, 4, 4], kind: 'ball', gloss: 0.7, tex: MAT.iron, ao: 0.5 });
  });
}

/** `aim` degrees above level. `front`, `rear`: the poses of the man behind it and the man at the back of it. */
export function ballista(ctx, K, p) {
  const C = K.pal;
  const spin = p.spin || 0;
  wheel(ctx, K, 4, 12, spin + 0.3, 0.8);
  ctx.save(); ctx.translate(11, 0); soldier(ctx, K, p.front, { hat: straw, beard: 'long', hair: '#a59a88', seed: 6, near: p.points }); ctx.restore();
  ctx.save(); ctx.translate(45, 0); soldier(ctx, K, p.rear, { hat: p.clerk ? clerkly : kettle(), beard: 'stubble', tash: true, hair: '#5d4632', seed: 12, wide: 1.1, grips: true, near: () => {} }); ctx.restore();
  // the carriage: a trail that drags, and a post it turns on
  paint(ctx, K, poly([[-6, -15], [4, -18], [34, -4], [34, 0], [28, 0], [-4, -9]]), { col: C.woodOld, box: [-6, -18, 34, 0], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, ao: 0.6, detail: (c) => worn(c, K, -8, -20, 46, 22, 5, 0.9) });
  paint(ctx, K, poly([[-5, -13], [-3, PIVOT + 2], [3, PIVOT + 2], [6, -13]]), { col: C.woodDark, box: [-5, PIVOT + 2, 6, -13], kind: 'cyl', axis: 'y', tex: MAT.wood, ao: 0.6, light: 1.2 });
  frame(ctx, [0, PIVOT], p.aim || 0, () => crossbow(ctx, K, p.drawn ?? 1, p.loaded !== false, p.crank || 0));
  paint(ctx, K, ellipse(0, PIVOT + 1.4, 3.2, 3.2), { col: C.iron, box: [-3.2, PIVOT - 1.8, 3.2, PIVOT + 4.6], kind: 'ball', gloss: 0.6, tex: MAT.iron, ao: 0.4 });
  wheel(ctx, K, -1, 13, spin, 0);
}
