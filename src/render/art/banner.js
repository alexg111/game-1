// The banner a Warden plants: most of a good tablecloth on a pole with a door knob on top. What it says is addressed to
// the dead, who are not known for reading carefully but do like to be told where to go.

import { rgba, mix } from './color.js';
import { MAT, pattern } from './tex.js';
import { ellipse, fold, paint, rrect, spline, strand } from './paint.js';
import { display } from '../palette.js';

export const BANNER_FRAMES = 8;
/** How far it reaches from the foot of the pole at (0, 0): the box to paint it in. */
export const BANNER_BOX = [-42, -142, 42, 8];
const TOP = -117;
const LONG = 68; // from the bar to the points of the hem
const HALF = 28;
const CLOTH = '#b98a36';

/** Frame `f` of BANNER_FRAMES, waving once round. */
export const banner = (f) => (ctx, K) => {
  const C = K.pal;
  const at = (down) => Math.sin((f / BANNER_FRAMES) * Math.PI * 2 - down * 4) * 4.2 * down; // how far the cloth has swung, further down
  // the pole, and the earth it went into
  paint(ctx, K, spline([[-13, 4], [-7, -3], [0, -5], [8, -3], [13, 4]], true, 0.6), { col: C.soil, box: [-13, -5, 13, 4], kind: 'ball', tex: MAT.earth, ao: 0.6 });
  paint(ctx, K, rrect(-2.1, -128, 4.2, 129, 1), {
    col: C.wood, box: [-2.1, -128, 2.1, 1], kind: 'cyl', axis: 'y', tex: MAT.wood, ao: 0.5,
    detail: (c) => { c.fillStyle = C.leatherDark; c.fillRect(-3, -46, 6, 13); c.globalAlpha = 0.6; c.fillStyle = pattern(c, 'grime', 0.14, 3, 9); c.fillRect(-3, -40, 6, 42); },
  });
  paint(ctx, K, ellipse(0, -132, 5.2, 5.2), { col: C.brass, box: [-5.2, -137.2, 5.2, -126.8], kind: 'ball', tex: MAT.tin, gloss: 1, ao: 0.6 });
  paint(ctx, K, rrect(-3.4, -128.4, 6.8, 2.8, 0.8), { col: C.brass, box: [-3.4, -128.4, 3.4, -125.6], kind: 'cyl', axis: 'x', tex: MAT.tin, gloss: 1, ao: 0.4 });
  const cord = new Path2D(); cord.moveTo(-HALF - 3, TOP - 1); cord.quadraticCurveTo(-12, -122, 0, -125); cord.quadraticCurveTo(12, -122, HALF + 3, TOP - 1);
  strand(ctx, K, cord, C.linen, 0.9, { dark: C.leatherDark });
  // the cloth: cut into tails at the bottom, by somebody in a hurry
  const side = (s) => Array.from({ length: 7 }, (_, i) => { const d = i / 6; return [s * (HALF - 1.6 * Math.sin(d * 5 + f)) + at(d), TOP + d * (LONG - (s < 0 ? 0 : 3))]; });
  const hem = [[-HALF * 0.55 + at(0.86), TOP + LONG * 0.84, 0.2], [-1 + at(0.98), TOP + LONG * 0.99, 0.2], [HALF * 0.5 + at(0.84), TOP + LONG * 0.82, 0.2]];
  const P = spline([...side(-1).map((p, i) => (i % 6 ? p : [...p, 0.2])), ...hem, ...side(1).reverse().map((p, i) => (i % 6 ? p : [...p, 0.2]))], true, 0.5);
  const box = [-HALF - 7, TOP - 1, HALF + 7, TOP + LONG + 2];
  paint(ctx, K, P, {
    col: CLOTH, box, kind: 'soft', tex: MAT.wool, ao: 0.6, light: 1.2,
    detail: (c) => {
      for (let i = 0; i < 5; i++) { const x = -21 + i * 10.5; fold(c, K, [[x, TOP], [x + at(0.5) + 1.4, TOP + LONG * 0.5], [x + at(1), TOP + LONG]], 1, 0.42 + 0.12 * Math.sin(f * 0.8 + i * 1.7)); }
      c.strokeStyle = rgba('#3f6f73', 0.95); c.lineWidth = 5; c.stroke(P); // a border the colour of her door
      c.strokeStyle = rgba(C.linen, 0.85); c.lineWidth = 0.7; c.setLineDash([2, 1.6]); c.stroke(spline(side(-1).map(([x, y]) => [x + 4.4, y]), false)); c.stroke(spline(side(1).map(([x, y]) => [x - 4.4, y]), false)); c.setLineDash([]);
      c.textAlign = 'center'; c.textBaseline = 'alphabetic';
      for (const [word, px, d] of [['OVER', 17.5, 0.36], ['HERE', 17.5, 0.62]]) {
        const [x, y] = [at(d), TOP + LONG * d];
        c.font = display(900, px);
        c.fillStyle = rgba(K.light.shadowCol, 0.6); c.fillText(word, x + 0.7, y + 0.9);
        c.fillStyle = mix(C.linen, '#ffffff', 0.35); c.fillText(word, x, y);
      }
      c.save(); c.translate(at(0.72) + 15, TOP + LONG * 0.74); c.rotate(-0.12); c.fillStyle = rgba(mix(C.woolRed, C.linen, 0.35), 0.95); c.fillRect(-3.4, -3.4, 6.8, 6.4); c.strokeStyle = rgba('#20151c', 0.8); c.lineWidth = 0.4; c.setLineDash([1, 0.8]); c.strokeRect(-3.4, -3.4, 6.8, 6.4); c.restore();
      c.globalAlpha = 0.5 * K.wear; c.fillStyle = pattern(c, 'grime', 0.16, 2, 5); c.fillRect(box[0], TOP + 30, box[2] - box[0], LONG); c.globalAlpha = 1;
    },
  });
  paint(ctx, K, rrect(-HALF - 6, TOP - 3.4, HALF * 2 + 12, 3.8, 1.2), { col: C.woodDark, box: [-HALF - 6, TOP - 3.4, HALF + 6, TOP + 0.4], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, ao: 0.5 });
  for (const x of [-24, -12, 0, 12, 24]) paint(ctx, K, rrect(x - 1.2, TOP - 4.2, 2.4, 6.6, 1), { col: C.brass, box: [x - 1.2, TOP - 4.2, x + 1.2, TOP + 2.4], kind: 'cyl', axis: 'y', tex: MAT.tin, gloss: 0.9, ao: 0.3 });
};
