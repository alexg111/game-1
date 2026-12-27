// A dispatch pigeon: the Standing Army's flyer. Rounder than a crow, and much more certain of itself. Drawn FACING LEFT, body centred on
// (0, 0), about 38 units from beak to tail. It has carried the same letter for eleven years, because nobody at either end will sign for it.

import { darken, lighten, mix, rgba } from './color.js';
import { boxOf, ellipse, fold, paint, poly, rrect, spline, strand } from './paint.js';
import { RAD, frame } from './parts.js';
import { MAT } from './tex.js';

const TAU = Math.PI * 2;
const GREY = '#8e97a8';
const SLATE = '#5b6478';
const FEATHERS = [[9, 20], [12, 18.4], [14.4, 16], [15.6, 13], [15.8, 9.8], [14.6, 6.4], [12.4, 3], [9, 0]]; // [back from the shoulder, out along the span]

/**
 * @param {object} [o]
 *   wing  [root, tip] how high it is raised at the shoulder and at its end, degrees; fold 0..1 how far it is drawn in
 *   tilt  degrees the beak points up; out: true, out cold; puff 0..1: how full of itself it is; gape 0..1
 */
export function pigeon(ctx, K, o = {}) {
  const C = K.pal;
  const [root, tip] = o.wing || [55, 68];
  const drawn = o.fold || 0;
  const puff = o.puff || 0;
  ctx.save();
  ctx.rotate((o.tilt || 0) * RAD);
  const wing = (far) => {
    const lift = far ? -10 : 10;
    const at = (x, s) => { const mid = (root + ((tip - root) * s) / 42 + lift) * RAD; return [x + drawn * 0.6 * s, -Math.sin(mid) * s * (1 - 0.36 * drawn)]; };
    const pts = [[...at(-2, -0.6), 0.4], [...at(-0.6, 8)], [...at(3, 16)], [...at(6.4, 20.4), 0.4]];
    FEATHERS.forEach(([x, s], i) => { pts.push([...at(x, s), 0.3]); const n = FEATHERS[i + 1]; if (n) pts.push([...at((x + n[0]) / 2 - 1.1, (s + n[1]) / 2 - 0.4), 0.3]); });
    const box = boxOf(pts, 0.6);
    const under = root > -lift;
    paint(ctx, K, spline(pts, true, 0.5), {
      col: far ? darken(GREY, 0.18) : under ? lighten(GREY, 0.12) : GREY, box, kind: 'soft', tex: MAT.feather, far: far ? 0.5 : 0, ao: 0.45, light: 1.1,
      detail: (c) => {
        c.lineCap = 'round'; // two bars, as on every pigeon there has ever been
        for (const [a, b] of [[0.62, 2.4], [0.36, 2]]) { c.strokeStyle = rgba(SLATE, 0.9); c.lineWidth = b; c.beginPath(); FEATHERS.forEach(([x, s], i) => { const q = at(x * a + 1, s * 0.96); if (i) c.lineTo(...q); else c.moveTo(...q); }); c.stroke(); }
        c.strokeStyle = rgba(SLATE, 0.55); c.lineWidth = 0.4; c.beginPath(); for (const [x, s] of FEATHERS) { c.moveTo(...at(x * 0.5, s * 0.92)); c.lineTo(...at(x - 0.4, s - 0.2)); } c.stroke();
      },
    });
  };
  paint(ctx, K, spline([[6, -2, 0.3], [17, -4.4, 0.3], [18.4, -1.4, 0.4], [18, 2.2, 0.3], [6, 3]], true, 0.4), { col: GREY, box: [6, -4.4, 18.4, 3], kind: 'cyl', axis: 'x', tex: MAT.feather, ao: 0.5, detail: (c) => { c.fillStyle = SLATE; c.fillRect(14.6, -6, 2.6, 10); fold(c, K, [[7, 0], [18, -0.8]], 0.4, 0.5); } });
  frame(ctx, [2.4, -2.6], -12, () => wing(true));
  // the letter, on two legs that are otherwise unemployed
  ctx.save(); ctx.strokeStyle = '#c4614c'; ctx.lineWidth = 0.9; ctx.lineCap = 'round'; ctx.beginPath(); for (const x of [-0.6, 2.4]) { ctx.moveTo(x, 4.6); ctx.lineTo(x + (o.out ? 1 : 2), 8); } ctx.stroke(); ctx.restore();
  frame(ctx, [2.6, 9.6], o.out ? 24 : 6, () => {
    paint(ctx, K, rrect(-6.6, -2.4, 13.2, 6.6, 0.8), { col: '#f1e7cc', box: [-6.6, -2.4, 6.6, 4.2], kind: 'soft', tex: MAT.linen, ao: 0.4, light: 1.15, detail: (c) => { c.strokeStyle = rgba('#5a4636', 0.7); c.lineWidth = 0.6; c.beginPath(); c.moveTo(-6.6, -2.4); c.lineTo(0, 1.4); c.lineTo(6.6, -2.4); c.stroke(); } });
    ctx.fillStyle = '#a8322a'; ctx.beginPath(); ctx.arc(0, 1.2, 1.7, 0, TAU); ctx.fill();
  });
  const b = 1 + puff * 0.16;
  paint(ctx, K, spline([[-10.4 * b, -2.4], [-7.4, -6.6 * b], [1.6, -5.4], [8.6, -1.4], [6.4, 3.2], [0, 6 * b], [-7.6 * b, 5 * b]], true, 0.6), {
    col: lighten(GREY, 0.06), box: [-10.6 * b, -7 * b, 8.8, 6.2 * b], kind: 'ball', tex: MAT.feather, ao: 0.6, light: 1.25,
    detail: (c) => { const g = c.createRadialGradient(-9, -3, 0.5, -8, -2, 7.4); g.addColorStop(0, rgba('#5aa08a', 0.95)); g.addColorStop(0.5, rgba('#8a5f96', 0.75)); g.addColorStop(1, rgba('#8a5f96', 0)); c.fillStyle = g; c.fillRect(-13, -9, 14, 15); },
  });
  // the strap of its satchel. There is nothing in the satchel; it is a satchel for the look of the thing
  strand(ctx, K, spline([[-5.4, -6.4], [-3.4, 0], [0, 5.4]], false, 0.5), C.leather, 1.2, { dark: C.leatherDark });
  frame(ctx, [-10.6, -6.4], o.out ? -16 : 0, () => {
    const gape = (o.gape || 0) * 20;
    for (const [a, col] of [[gape, darken('#d9a05a', 0.2)], [0, '#d9a05a']]) frame(ctx, [-4.2, 0.4], -a, () => paint(ctx, K, spline([[0.4, -1.2, 0.3], [-4.6, 0.5, 0.2], [0.4, 1, 0.3]], true, 0.4), { col, box: [-4.6, -1.2, 0.4, 1], kind: 'cyl', axis: 'x', ao: 0.3, gloss: 0.5 }));
    paint(ctx, K, ellipse(0, 0, 4.8, 4.6), { col: SLATE, box: [-4.8, -4.6, 4.8, 4.6], kind: 'ball', tex: MAT.feather, ao: 0.5, light: 1.3 });
    paint(ctx, K, ellipse(-4.2, -0.8, 1.1, 0.9), { col: '#e9e4da', box: [-5.3, -1.7, -3.1, 0.1], kind: 'ball', ao: 0.2 });
    if (o.out) { ctx.save(); ctx.strokeStyle = '#efe6d2'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(-3, -2); ctx.lineTo(-1, 0); ctx.moveTo(-1, -2); ctx.lineTo(-3, 0); ctx.stroke(); ctx.restore(); } else {
      ctx.fillStyle = '#e8792e'; ctx.beginPath(); ctx.arc(-1.7, -0.9, 1.5, 0, TAU); ctx.fill(); ctx.fillStyle = '#1a1214'; ctx.beginPath(); ctx.arc(-1.9, -0.9, 0.75, 0, TAU); ctx.fill(); ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(-2.1, -1.2, 0.26, 0, TAU); ctx.fill();
    }
    // a very small forage cap, on straight
    paint(ctx, K, poly([[-3.8, -3.4], [-2.6, -7.2], [4, -6.4], [4, -2.8]]), { col: '#b2432f', box: [-3.8, -7.2, 4, -2.8], kind: 'soft', tex: MAT.wool, ao: 0.4, light: 1.2 });
    ctx.save(); ctx.strokeStyle = mix(C.brass, '#ffffff', 0.2); ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(-3.8, -3.7); ctx.lineTo(4, -3.1); ctx.stroke(); ctx.restore();
  });
  frame(ctx, [-0.6, -3], 3, () => wing(false));
  ctx.restore();
}
