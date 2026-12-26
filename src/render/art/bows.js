// The bows the Fletcher holds. A bow is painted in the frame of the arrow on it: the arrow crosses the stave at (0, 0),
// the string and the archer are toward +x, and the stave runs along y.

import { rgba, mix } from './color.js';
import { MAT, pattern } from './tex.js';
import { paint, spline, poly, rrect, strand } from './paint.js';

const half = (tall, pull) => (tall ? 34.5 : 28.6) - 1.1 * pull; // half its height: drawing it brings the tips in
const bendOf = (tall, pull) => (tall ? 5 : 5.3) + 4.3 * pull;

/** The two ends of the string, top and bottom. */
export function bowTips(tall, pull) {
  const h = half(tall, pull);
  const x = bendOf(tall, pull) - 0.9;
  return [[x, -h], [x, h]];
}

/** A yew stave bent to `pull` (0..1). The longbow is the same bow, taller, and bound where it was once mended. */
export const bow = (tall, pull) => (ctx, K) => {
  const C = K.pal;
  const hh = half(tall, pull);
  const bend = bendOf(tall, pull);
  const xAt = (t) => bend * t * t - 0.9;
  const wAt = (t) => (tall ? 1.5 : 1.3) - (tall ? 0.95 : 0.85) * Math.abs(t);
  const n = 16;
  const P = new Path2D();
  for (let i = 0; i <= n; i++) { const t = (i / n) * 2 - 1; const x = xAt(t) - wAt(t) / 2; if (i) P.lineTo(x, t * hh); else P.moveTo(x, t * hh); }
  for (let i = n; i >= 0; i--) { const t = (i / n) * 2 - 1; P.lineTo(xAt(t) + wAt(t) / 2, t * hh); }
  P.closePath();
  paint(ctx, K, P, {
    col: tall ? mix(C.yew, C.woodDark, 0.3) : C.yew, box: [-1.8, -hh, bend, hh], kind: 'cyl', axis: 'y', tex: MAT.wood, ao: 0.5,
    detail: (c) => {
      c.fillStyle = C.leatherDark; c.fillRect(-2, -1.4, 4, 6.2); // the grip
      c.fillStyle = rgba('#241a12', 0.9); c.fillRect(-2, -hh, bend + 3, 1.6); c.fillRect(-2, hh - 1.6, bend + 3, 1.6); // horn at the tips
      c.fillStyle = rgba(C.linen, 0.9); c.fillRect(-2, hh * 0.46, bend + 3, 1.5 + K.wear); // where it has been bound up
      if (tall) { c.fillRect(-2, -hh * 0.62, bend + 3, 2); c.fillStyle = rgba(C.woolRed, 0.8); c.fillRect(-2, hh * 0.3, bend + 3, 1); }
    },
  });
};

/** A crossbow with the bolt's nock at (0, 0): the stock along x, butt toward +x, the prod seen a little from the front. */
export const crossbow = (loaded) => (ctx, K) => {
  const C = K.pal;
  const tips = [[-10.6, -11.2], [-11.4, 10.4]];
  const cord = (pts) => { const S = new Path2D(); pts.forEach((p, i) => (i ? S.lineTo(p[0], p[1]) : S.moveTo(p[0], p[1]))); strand(ctx, K, S, mix(C.linen, K.light.shadowCol, 0.3), 0.5, { dark: mix(C.linen, K.light.shadowCol, 0.65) }); };
  // the far limb of the prod and its half of the string, behind the stock
  const limbOf = (tip, far) => {
    const s = Math.sign(tip[1]);
    const P = spline([[-16.8, 0], [-17.6, s * 3.4], [-15.2, s * 8], [tip[0] - 0.6, tip[1]], [tip[0] + 0.3, tip[1] - s * 0.6], [-13.6, s * 6.6], [-14.8, s * 2.8], [-14.4, 0]], true, 0.55);
    paint(ctx, K, P, { col: C.ironDark, box: [-18, Math.min(0, tip[1]) - 1, -10, Math.max(0, tip[1]) + 1], kind: 'cyl', axis: 'y', tex: MAT.iron, far, ao: 0.5, gloss: 0.7, detail: (c) => { c.globalAlpha = 0.7; c.fillStyle = pattern(c, 'rust', 0.1, s * 5, 2); c.fillRect(-18, -12, 9, 24); } });
  };
  limbOf(tips[0], 0.4);
  cord([tips[0], loaded ? [-0.2, 0] : [-9.8, -0.6]]);
  const stock = spline([[-18, -1.2, 0.3], [-4, -1.3, 0.3], [2, -1.2], [8, 0], [14, -0.4, 0.3], [14.6, 4.6, 0.3], [9, 3.6], [4.6, 2.6], [-2, 2.2], [-17.6, 1.7, 0.3]], true, 0.5);
  paint(ctx, K, stock, {
    col: C.woodDark, box: [-18, -1.4, 14.8, 4.8], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, ao: 0.6,
    detail: (c) => {
      c.fillStyle = rgba(C.brass, 0.9); c.fillRect(-13, -2, 1.3, 5); c.fillRect(11.6, -2, 0.9, 8);
      c.fillStyle = rgba(C.linen, 0.85); c.fillRect(-8.6, -2, 2.6, 5); // a splint: it has been dropped
      c.strokeStyle = rgba('#241a12', 0.7); c.lineWidth = 0.25; c.beginPath(); for (let x = -8.2; x < -6; x += 0.7) { c.moveTo(x, -2); c.lineTo(x + 0.3, 3); } c.stroke();
    },
  });
  const lever = new Path2D(); lever.moveTo(2.4, 2); lever.quadraticCurveTo(3, 5, 8, 5.4);
  strand(ctx, K, lever, C.iron, 0.8, { dark: C.ironDark });
  if (loaded) { ctx.save(); bolt(ctx, K); ctx.restore(); }
  paint(ctx, K, rrect(-0.6, -2, 2, 2, 0.6), { col: C.boneOld, box: [-0.6, -2, 1.4, 0], kind: 'ball', tex: MAT.bone, ao: 0.6 }); // the nut
  limbOf(tips[1], 0);
  cord([tips[1], loaded ? [-0.2, 0] : [-9.8, -0.6]]);
  // the stirrup he puts his foot in to span it
  const st = new Path2D(); st.moveTo(-17.6, -0.8); st.quadraticCurveTo(-22.6, -2.6, -22.4, 0.4); st.quadraticCurveTo(-22.4, 3, -17.6, 1.4);
  strand(ctx, K, st, C.iron, 0.8, { dark: C.ironDark });
};

/** A crossbow bolt: short, stout, leather-fletched. Nock at (0, 0), point toward -x. */
export function bolt(ctx, K, o = {}) {
  const C = K.pal;
  const P = new Path2D(); P.moveTo(0, -0.9); P.lineTo(-17, -0.9);
  strand(ctx, K, P, C.wood, 1.15, { dark: mix(C.wood, K.light.shadowCol, 0.5) });
  paint(ctx, K, poly([[-22.4, -0.9], [-17.4, -2.7], [-16, -0.9], [-17.4, 0.9]]), { col: C.iron, box: [-22.4, -2.7, -16, 0.9], kind: 'flat', face: [-0.3, -0.7], tex: MAT.iron, ao: 0.3, gloss: 0.9, cast: false });
  paint(ctx, K, poly([[-0.6, -0.9], [-1.4, -3.1], [-6.6, -2.9], [-7.6, -0.9]]), { col: o.fletch || C.leather, box: [-7.6, -3.1, -0.6, -0.9], kind: 'flat', face: [0, -1], tex: MAT.leather, ao: 0.4, cast: false });
}
