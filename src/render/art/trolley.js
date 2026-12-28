// The sweet trolley: two shelves, four castors, a white cloth, and everything on it made of tin and wound up some time ago. It has a key in the
// end of it and somewhere to be. FACING LEFT, castors on (0, 0), about 90 units to the top of the cake. `spin`: how far its castors
// are round (0..1); `wobble` -1..1: which way the pudding is going; `lean`: degrees, forward positive.

import { darken, lighten, mix, rgba } from './color.js';
import { ENAMEL, PLATE, chipped, rivet, windingKey } from './footman.js';
import { ellipse, fold, glow, paint, rrect, spline, strand } from './paint.js';
import { RAD, frame } from './parts.js';
import { MAT } from './tex.js';

const TAU = Math.PI * 2;
const TOP = -46; // the upper shelf
const LOW = -20;

function castor(ctx, K, x, spin, far) {
  const C = K.pal;
  paint(ctx, K, rrect(x - 1.6, -13, 3.2, 8, 1), { col: C.brass, box: [x - 1.6, -13, x + 1.6, -5], kind: 'cyl', axis: 'y', gloss: 0.8, far, ao: 0.4 });
  paint(ctx, K, ellipse(x, -6, 6, 6), { col: C.ironDark, box: [x - 6, -12, x + 6, 0], kind: 'ball', tex: MAT.iron, far, ao: 0.6, light: 1.3 });
  paint(ctx, K, ellipse(x, -6, 4.2, 4.2), { col: C.brass, box: [x - 4.2, -10.2, x + 4.2, -1.8], kind: 'ball', gloss: 0.8, far, ao: 0.4, cast: false, detail: (c) => { c.strokeStyle = rgba(K.light.shadowCol, 0.8); c.lineWidth = 1.1; for (let i = 0; i < 3; i++) { const a = (i / 3 + spin) * Math.PI; c.beginPath(); c.moveTo(x - Math.cos(a) * 4.2, -6 - Math.sin(a) * 4.2); c.lineTo(x + Math.cos(a) * 4.2, -6 + Math.sin(a) * 4.2); c.stroke(); } } });
  ctx.fillStyle = lighten(C.brass, 0.3); ctx.beginPath(); ctx.arc(x, -6, 1.1, 0, TAU); ctx.fill();
}
function shelf(ctx, K, y, w) {
  paint(ctx, K, rrect(-w, y, w * 2, 3.6, 1.6), { col: K.pal.brass, box: [-w, y, w, y + 3.6], kind: 'cyl', axis: 'x', gloss: 1, tex: MAT.tin, ao: 0.4 });
}
/** Three storeys, for a wedding that did not go ahead. */
function cake(ctx, K, x, y, tilt) {
  frame(ctx, [x, y], tilt, () => {
    for (const [w, h, y0] of [[11, 8, 0], [8, 7, -8], [5, 6.4, -15]]) {
      paint(ctx, K, spline([[-w, y0, 0.2], [-w, y0 - h + 1.4, 0.4], [-w + 1.6, y0 - h, 0.3], [w - 1.6, y0 - h, 0.3], [w, y0 - h + 1.4, 0.4], [w, y0, 0.2]], true, 0.4), {
        col: '#f6ecdc', box: [-w, y0 - h, w, y0], kind: 'cyl', axis: 'y', tex: PLATE, ao: 0.5, gloss: 0.4, light: 1.1,
        detail: (c) => { c.fillStyle = '#e07f92'; for (let i = -w; i < w; i += 3.4) { c.beginPath(); c.arc(i + 1.7, y0 - h + 1.2, 1.7, 0, Math.PI); c.fill(); } c.fillStyle = '#c34f5c'; for (let i = -w + 1; i < w; i += 3) { c.beginPath(); c.arc(i + 0.6, y0 - 1, 0.7, 0, TAU); c.fill(); } },
      });
    }
    for (const [cx, col] of [[-1.5, '#2c2a33'], [1.7, '#f4f1ea']]) { paint(ctx, K, spline([[cx - 1.3, -21.4, 0.2], [cx - 1, -25], [cx, -26], [cx + 1, -25], [cx + 1.3, -21.4, 0.2]], true, 0.5), { col, box: [cx - 1.3, -26, cx + 1.3, -21.4], kind: 'cyl', axis: 'y', ao: 0.4 }); ctx.fillStyle = '#f0cdb0'; ctx.beginPath(); ctx.arc(cx, -26.8, 1.15, 0, TAU); ctx.fill(); }
  });
}
/** A jelly, which goes the way the trolley was going. */
function jelly(ctx, K, x, y, w) {
  const s = w * 2.6;
  paint(ctx, K, ellipse(x, y - 0.6, 10, 1.7), { col: '#e8e6e0', box: [x - 10, y - 2.3, x + 10, y + 1.1], kind: 'ball', tex: MAT.tin, gloss: 0.8, ao: 0.4 });
  paint(ctx, K, spline([[x - 8, y - 1.4, 0.3], [x - 7.4 + s * 0.4, y - 7], [x - 5 + s * 0.8, y - 9.4], [x - 5.4 + s, y - 13.4], [x - 1.6 + s * 1.2, y - 16.4], [x + 2.6 + s * 1.2, y - 16], [x + 5.4 + s, y - 13], [x + 5 + s * 0.8, y - 9.4], [x + 7.6 + s * 0.4, y - 6.6], [x + 8, y - 1.4, 0.3]], true, 0.6), {
    col: '#c43a44', box: [x - 10, y - 17, x + 11, y - 1], kind: 'ball', ao: 0.4, gloss: 1, light: 1.5, shade: 0.7,
    detail: (c) => { for (const d of [-4, 0, 4]) fold(c, K, [[x + d + s, y - 15], [x + d * 1.3 + s * 0.6, y - 8], [x + d * 1.6, y - 2]], 0.6, 0.45); glow(c, x + 3 + s, y - 5, 7, '#ff9a6a', 0.6, 'source-over'); },
  });
  paint(ctx, K, ellipse(x + 0.6 + s * 1.3, y - 17.6, 1.8, 1.7), { col: '#8e1f2c', box: [x - 1.2 + s * 1.3, y - 19.4, x + 2.4 + s * 1.3, y - 15.8], kind: 'ball', gloss: 1, ao: 0.4, light: 1.4 });
}
/** Trifle, in cross-section, in a glass dish. */
function trifle(ctx, K, x, y) {
  paint(ctx, K, spline([[x - 8, y - 10, 0.2], [x - 6.6, y - 3], [x - 2, y - 0.8, 0.4], [x + 2, y - 0.8, 0.4], [x + 6.6, y - 3], [x + 8, y - 10, 0.2]], true, 0.5), { col: '#ecd08a', box: [x - 8, y - 10, x + 8, y - 0.8], kind: 'cyl', axis: 'y', gloss: 0.9, ao: 0.5, light: 1.2, detail: (c) => { c.fillStyle = '#b5313e'; c.fillRect(x - 9, y - 4.4, 18, 4); c.fillStyle = '#c99a5c'; c.fillRect(x - 9, y - 6.4, 18, 2.1); } });
  paint(ctx, K, spline([[x - 7.6, y - 9.6], [x - 5, y - 13], [x - 1, y - 12], [x + 2, y - 14], [x + 6, y - 12], [x + 7.6, y - 9.6], [x, y - 8.8]], true, 0.6), { col: '#fbf4e6', box: [x - 7.6, y - 14, x + 7.6, y - 8.8], kind: 'ball', ao: 0.4, light: 1.2 });
}
function eclairs(ctx, K, x, y) {
  for (const [dx, dy] of [[-5, 0], [5, 0], [0, -4.6]]) paint(ctx, K, rrect(x + dx - 5.4, y + dy - 5, 10.8, 5, 2.4), { col: '#cf9a56', box: [x + dx - 5.4, y + dy - 5, x + dx + 5.4, y + dy], kind: 'cyl', axis: 'x', tex: PLATE, ao: 0.5, detail: (c) => { c.fillStyle = '#4c2c1e'; c.fillRect(x + dx - 5.4, y + dy - 5, 10.8, 2.2); } });
}

export function trolley(ctx, K, p) {
  const C = K.pal;
  const w = p.wobble || 0;
  const spin = p.spin || 0;
  for (const x of [-17, 25]) castor(ctx, K, x, spin + 0.2, 0.7);
  ctx.save();
  if (p.lean) { ctx.translate(p.lean > 0 ? -24 : 24, 0); ctx.rotate(-p.lean * RAD); ctx.translate(p.lean > 0 ? 24 : -24, 0); }
  // legs, the far pair first; the handle, which nobody is holding
  for (const [x, far] of [[-19, 0.6], [27, 0.6]]) paint(ctx, K, rrect(x - 1.5, TOP, 3, -TOP - 11, 1.2), { col: C.brass, box: [x - 1.5, TOP, x + 1.5, -11], kind: 'cyl', axis: 'y', gloss: 0.8, tex: MAT.tin, far, ao: 0.4 });
  const H = new Path2D(); H.moveTo(30, TOP + 2); H.lineTo(38, TOP - 8); H.lineTo(41, TOP - 8); strand(ctx, K, H, C.brass, 2.4, { dark: darken(C.brass, 0.4), light: lighten(C.brass, 0.25) });
  paint(ctx, K, rrect(38.4, TOP - 9.6, 6, 3.4, 1.6), { col: ENAMEL, box: [38.4, TOP - 9.6, 44.4, TOP - 6.2], kind: 'cyl', axis: 'x', gloss: 0.6, ao: 0.4 });
  // the works, underneath, and the key that winds them
  paint(ctx, K, rrect(-14, -17, 30, 10, 3), { col: '#7d2a33', box: [-14, -17, 16, -7], kind: 'cyl', axis: 'x', tex: PLATE, gloss: 0.5, ao: 0.6, detail: (c) => { chipped(c, K, -15, -18, 32, 12, 4, 0.8); for (const x of [-10, 1, 12]) rivet(c, K, x, -14.6); } });
  frame(ctx, [30, -30], 0, () => windingKey(ctx, K, p.key || 0, 1.25));
  shelf(ctx, K, LOW, 31);
  trifle(ctx, K, -17, LOW); eclairs(ctx, K, 4, LOW); trifle(ctx, K, 21, LOW);
  // a cloth, with an edge to it
  const hem = []; for (let i = 0; i <= 12; i++) { const t = i / 12; hem.push([33 - t * 66 + w * 1.6, TOP + 9 + (i % 2 ? 3.2 : 0)]); }
  shelf(ctx, K, TOP, 32);
  paint(ctx, K, spline([[-32.6, TOP + 0.4, 0.2], [32.6, TOP + 0.4, 0.2], ...hem], true, 0.5), { col: '#f4eee2', box: [-34, TOP, 35, TOP + 13], kind: 'cyl', axis: 'x', tex: MAT.linen, ao: 0.4, light: 1.1, detail: (c) => { for (let x = -28; x < 30; x += 9) fold(c, K, [[x, TOP + 1], [x + 1 + w, TOP + 12]], 0.6, 0.4); c.strokeStyle = rgba('#a7404c', 0.7); c.lineWidth = 0.8; c.beginPath(); c.moveTo(-34, TOP + 7.4); c.lineTo(35, TOP + 7.4); c.stroke(); } });
  cake(ctx, K, 14, TOP, -w * 5);
  jelly(ctx, K, -13, TOP, w);
  // a bell, so that people can get out of the way
  frame(ctx, [-30, TOP - 1], w * 20, () => { paint(ctx, K, spline([[-3.6, 0, 0.2], [-2.8, -4], [0, -6], [2.8, -4], [3.6, 0, 0.2]], true, 0.6), { col: C.brass, box: [-3.6, -6, 3.6, 0], kind: 'ball', gloss: 1, ao: 0.4, light: 1.3 }); ctx.fillStyle = darken(C.brass, 0.4); ctx.beginPath(); ctx.arc(0, -6.8, 1, 0, TAU); ctx.fill(); });
  for (const [x, far] of [[-27, 0], [19, 0]]) paint(ctx, K, rrect(x - 1.7, TOP + 3, 3.4, -TOP - 14, 1.2), { col: C.brass, box: [x - 1.7, TOP + 3, x + 1.7, -11], kind: 'cyl', axis: 'y', gloss: 0.9, tex: MAT.tin, far, ao: 0.4 });
  if (p.out) glow(ctx, 4, -24, 20, mix('#2b2233', '#000000', 0.2), 0.25, 'source-atop');
  ctx.restore();
  for (const x of [-25, 17]) castor(ctx, K, x, spin, 0);
}
