// Heavies from about the house, and one from the church: the last four. The others are in items-weapons.js and items-arms.js.

import { rng } from './rand.js';
import { rgba, mix, darken, lighten } from './color.js';
import { MAT } from './tex.js';
import { paint, poly, ellipse, rrect, spline, glow } from './paint.js';
import { FONT, grime, rivet, rust, strap, thread, tube, wound } from './items-parts.js';

const TAU = Math.PI * 2;

/** One spoonful, as required. The spoon came with it. */
export function medicinalbrandy(c, K) {
  const C = K.pal;
  c.rotate(0.1);
  // the spoon, which has been chosen with care
  c.save(); c.translate(18, 4); c.rotate(0.16);
  paint(c, K, rrect(-1.7, -8, 3.4, 34, 1.5), { col: C.tin, box: [-1.7, -8, 1.7, 26], kind: 'cyl', axis: 'y', tex: MAT.tin, gloss: 0.9, ao: 0.4 });
  paint(c, K, spline([[0, -31], [7.4, -26], [8.4, -16], [3, -7.4], [-3, -7.4], [-8.4, -16], [-7.4, -26]], true, 0.6), { col: C.tin, box: [-8.4, -31, 8.4, -7.4], kind: 'ball', tex: MAT.tin, gloss: 0.6, ao: 0.7, detail: (g) => rust(g, [-9, -32, 9, -7], 0.35, 0.16, 3) });
  paint(c, K, spline([[0, -28.6], [5.4, -24.6], [6.2, -16.4], [2, -10], [-2, -10], [-6.2, -16.4], [-5.4, -24.6]], true, 0.6), { col: darken(C.tin, 0.22), box: [-6.2, -28.6, 6.2, -10], kind: 'ball', gloss: 1, ao: 0.8, light: 0.6 });
  c.restore();
  // the bottle
  const glass = '#7a4a22';
  const B = spline([[-3.6, -21, 0.2], [3.6, -21, 0.2], [4, -13], [6.4, -9.4], [12.6, -4], [13.6, 4], [13.4, 26, 0.3], [11, 29.4, 0.3], [-11, 29.4, 0.3], [-13.4, 26, 0.3], [-13.6, 4], [-12.6, -4], [-6.4, -9.4], [-4, -13]], true, 0.55);
  c.save(); c.translate(-6, 0);
  paint(c, K, rrect(-2.9, -29, 5.8, 10, 1.4), { col: '#c69a62', box: [-2.9, -29, 2.9, -19], kind: 'cyl', axis: 'y', tex: MAT.leather, ao: 0.4 });
  paint(c, K, B, {
    col: glass, box: [-13.6, -21, 13.6, 29.4], kind: 'cyl', axis: 'y', gloss: 1, ao: 0.6, light: 1.3,
    detail: (g) => { // it was full on Sunday
      const f = g.createLinearGradient(0, -2, 0, 29); f.addColorStop(0, '#e08a2a'); f.addColorStop(1, '#a8501a'); g.fillStyle = f; g.fillRect(-14, 0.4, 28, 30); g.fillStyle = 'rgba(255,214,130,0.9)'; g.beginPath(); g.ellipse(0, 0.4, 13.4, 1.6, 0, 0, TAU); g.fill();
    },
    over: (g) => { g.lineCap = 'round'; g.strokeStyle = 'rgba(255,248,226,0.8)'; g.lineWidth = 1.7; g.beginPath(); g.moveTo(-10.4, 0); g.quadraticCurveTo(-10, -3, -6.4, -6.4); g.moveTo(-10.8, 5); g.lineTo(-10.8, 9); g.stroke(); g.lineWidth = 1; g.beginPath(); g.moveTo(-2, -19); g.lineTo(-2.2, -13); g.stroke(); },
  });
  paint(c, K, rrect(-4.6, -21.6, 9.2, 3.2, 1.2), { col: glass, box: [-4.6, -21.6, 4.6, -18.4], kind: 'cyl', axis: 'y', gloss: 1, ao: 0.4, light: 1.4 });
  // what it says, and then what it says underneath
  paint(c, K, poly([[-12.6, 5.4], [12.8, 4.6], [12.8, 24.4], [-12.6, 24.8]]), {
    col: C.paper, box: [-12.6, 4.6, 12.8, 24.8], kind: 'cyl', axis: 'y', tex: MAT.linen, ao: 0.3, shade: 0.8,
    detail: (g) => {
      grime(g, [-13, 4, 13, 25], 0.5, 0.2, 6); g.strokeStyle = 'rgba(60,92,66,0.9)'; g.lineWidth = 0.8; g.strokeRect(-11, 6.8, 22, 16);
      g.fillStyle = 'rgba(36,26,28,0.95)'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 5.6px ${FONT}`; g.fillText('MEDICINE', 0, 11.4, 20); g.font = `900 3.7px ${FONT}`; g.fillText('take one spoon', 0, 16.6, 19.6); g.fillText('as often as you like', 0, 20.6, 19.6);
    },
  });
  // tied on
  thread(c, K, [[-4, -14.6], [4, -15], [10, -12], [22, -2]], '#e2cd94', 0.9, true); for (const y of [-15.6, -14.2]) thread(c, K, [[-4.2, y], [0, y + 0.8], [4.2, y]], '#e2cd94', 0.8, true);
  c.restore();
}

const OAK = '#8a5a30';
/** A pew from the front, `l` long, its seat at (0, 0) and its feet at y = 14. */
export function pew(c, K, l) {
  const C = K.pal;
  const h = l / 2;
  const plank = (y0, y1, col, o = {}) => paint(c, K, rrect(-h + 2, y0, l - 4, y1 - y0, 0.8), { col, box: [-h + 2, y0, h - 2, y1], kind: 'flat', face: [0, -0.2], tex: MAT.woodAcross, ao: 0.4, light: 1.1, ...o });
  // the back: a rail, and panels nobody has ever leaned on for long
  plank(-19, -1, darken(OAK, 0.22), { detail: (g) => { g.fillStyle = rgba('#2a180c', 0.55); for (let x = -h + 6; x < h - 8; x += 11) { g.beginPath(); g.roundRect(x, -14.6, 8.6, 12, [4.3, 4.3, 0.4, 0.4]); g.fill(); g.fillStyle = rgba('#c08a52', 0.35); g.fillRect(x + 7.4, -10, 0.7, 7.4); g.fillStyle = rgba('#2a180c', 0.55); } } });
  paint(c, K, rrect(-h + 1, -21.4, l - 2, 4.4, 1.6), { col: lighten(OAK, 0.06), box: [-h + 1, -21.4, h - 1, -17], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, gloss: 0.4, ao: 0.4, light: 1.3 });
  // the seat, polished by the parish
  plank(-1.6, 3.2, lighten(OAK, 0.14), { gloss: 0.6, kind: 'cyl', axis: 'x', light: 1.4 });
  plank(3.2, 10, darken(OAK, 0.34), { ao: 0.7 });
  // the ends, with a poppy head on each
  for (const s of [-1, 1]) {
    c.save(); c.translate(s * h, 0); c.scale(s, 1);
    paint(c, K, spline([[-5, 14.4, 0.2], [2.6, 14.4, 0.2], [2.4, 3], [4, -2], [1.6, -14], [2.4, -21], [0, -27.4, 0.3], [-3.4, -25.6], [-3, -20], [-5, -13], [-5.4, 0]], true, 0.5), { col: OAK, box: [-5.4, -27.4, 4, 14.4], kind: 'cyl', axis: 'y', tex: MAT.wood, gloss: 0.3, ao: 0.6, light: 1.2, detail: (g) => { g.strokeStyle = rgba('#2a180c', 0.7); g.lineWidth = 0.7; g.beginPath(); g.moveTo(-3.6, 11); g.quadraticCurveTo(-4, 2, -2.6, -8); g.quadraticCurveTo(-1, -14, 0.6, -8); g.quadraticCurveTo(1, 2, 0.8, 11); g.stroke(); } });
    c.restore();
  }
}
/** Third from the front, on the left. There has been a letter. */
export function churchpew(c, K) {
  const C = K.pal;
  c.rotate(-0.42);
  c.lineCap = 'round'; c.strokeStyle = 'rgba(255,246,222,0.75)'; for (const [x, y, l, w] of [[-40, -15, 9, 1.2], [-44, -4, 11, 1], [-41, 8, 9, 1.2]]) { c.lineWidth = w; c.beginPath(); c.moveTo(x, y); c.lineTo(x + l, y); c.stroke(); }
  pew(c, K, 60);
  // whose it is
  paint(c, K, rrect(-9.4, -20.4, 18.8, 6.2, 0.8), { col: C.brass, box: [-9.4, -20.4, 9.4, -14.2], kind: 'flat', face: [-0.3, -0.6], tex: MAT.tin, gloss: 0.9, ao: 0.4, light: 1.3, detail: (g) => { g.fillStyle = 'rgba(54,34,12,0.95)'; g.font = `900 4.4px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('RESERVED', 0, -17.1, 17); } });
  // a hymn book, left where it was
  c.save(); c.translate(13, -3); c.rotate(0.08); paint(c, K, poly([[-5, -3.4], [4.6, -4.2], [6.4, 0.6], [-3.4, 1.4]]), { col: '#8a2f2c', box: [-5, -4.2, 6.4, 1.4], kind: 'flat', face: [0, -1], tex: MAT.leather, ao: 0.4, light: 1.3 }); paint(c, K, poly([[-3.4, 1.4], [6.4, 0.6], [6.4, 2.4], [-3.4, 3.2]]), { col: C.paper, box: [-3.4, 0.6, 6.4, 3.2], kind: 'flat', face: [0, 0], ao: 0.3 }); c.restore();
}

/** Not the good one. The good one is for visitors. */
export function chamberpot(c, K) {
  const C = K.pal;
  c.rotate(-0.24);
  const china = '#eef0ea'; const blue = '#3f62a0';
  // what is coming out of it, going over the side
  for (const [x, y, r, a] of [[-15, -25, 9, 0.34], [4, -29, 10, 0.3], [17, -24, 8, 0.32], [-3, -20, 10, 0.4]]) { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(164,196,84,${a})`); g.addColorStop(1, 'rgba(164,196,84,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
  // the handle
  tube(c, K, [[20, 1], [28.4, -3], [31, 5], [26, 13], [19, 14]], () => 4.2, china, { tex: MAT.tin, gloss: 1, light: 1.2 });
  paint(c, K, spline([[-19.6, -7, 0.3], [19.6, -7, 0.3], [20.4, 0], [24, 9], [20, 19], [12, 24, 0.3], [-12, 24, 0.3], [-20, 19], [-24, 9], [-20.4, 0]], true, 0.6), {
    col: china, box: [-24, -7, 24, 24], kind: 'ball', tex: MAT.tin, gloss: 1, ao: 0.6, light: 1.1,
    detail: (g) => { // hand painted, by somebody who had been told what it was
      g.strokeStyle = blue; g.lineWidth = 1.3; for (const y of [-2.4, 17.4]) { g.beginPath(); g.moveTo(-24, y); g.quadraticCurveTo(0, y + 5, 24, y); g.stroke(); }
      for (const [x, y, q] of [[-8, 7.4, 4.6], [7, 8.4, 5]]) { g.fillStyle = blue; for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; g.beginPath(); g.ellipse(x + Math.cos(a) * q * 0.62, y + Math.sin(a) * q * 0.62, q * 0.44, q * 0.28, a, 0, TAU); g.fill(); } g.fillStyle = '#e2b23c'; g.beginPath(); g.arc(x, y, q * 0.28, 0, TAU); g.fill(); }
      g.lineWidth = 0.9; g.beginPath(); g.moveTo(-14, 13); g.quadraticCurveTo(-2, 18, 12, 13.6); g.moveTo(-17, 2); g.quadraticCurveTo(-15, 8, -14, 13); g.stroke(); g.fillStyle = blue; for (const [x, y, a] of [[-15, 5, 0.6], [-2, 15, 0.2], [13, 11, -0.6]]) { g.beginPath(); g.ellipse(x, y, 2.6, 1.1, a, 0, TAU); g.fill(); }
      g.strokeStyle = 'rgba(66,58,60,0.75)'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(15, -8); g.lineTo(13, -1); g.lineTo(15, 3); g.lineTo(12.4, 7); g.stroke();
    },
  });
  // the rim, and how full it is
  paint(c, K, ellipse(0, -8, 25, 6.6), { col: china, box: [-25, -14.6, 25, -1.4], kind: 'flat', face: [-0.2, -1], tex: MAT.tin, gloss: 1, ao: 0.4, light: 1.2 });
  paint(c, K, ellipse(0, -7.8, 18.6, 4), { col: '#8c9c34', box: [-18.6, -11.8, 18.6, -3.8], kind: 'flat', face: [0, -0.6], ao: 0.9, gloss: 0.6, detail: (g) => { g.strokeStyle = 'rgba(214,226,128,0.85)'; g.lineWidth = 0.9; for (const [x, y, w] of [[-5, -8, 8], [6, -6.8, 6]]) { g.beginPath(); g.ellipse(x, y, w, w * 0.24, 0, 0.3, 3.4); g.stroke(); } } });
  // and that it is not staying there
  for (const [x, y, q] of [[-24, -17, 2.2], [-28, -10, 1.5], [-19, -22, 1.4]]) paint(c, K, spline([[x, y - q * 1.6, 0.2], [x + q, y], [x, y + q], [x - q, y]], true, 0.7), { col: '#a4b23e', box: [x - q, y - q * 1.6, x + q, y + q], kind: 'ball', gloss: 1, ao: 0.5, light: 1.3 });
}

/** The cheese, a good way past it. */
export const cheese = (c, K, x, y, s) => {
  c.save(); c.translate(x, y); c.scale(s, s);
  paint(c, K, poly([[-8, 4], [7, 4], [7, -2.4], [-8, 0]]), { col: '#e9b63e', box: [-8, -2.4, 7, 4], kind: 'flat', face: [-0.3, -0.2], tex: [['mottle', 0.2, 'overlay', 0.4]], ao: 0.4, detail: (g) => { g.fillStyle = 'rgba(146,92,20,0.8)'; for (const [a, b, r] of [[-3, 2, 1.1], [1.6, 0.6, 1.5], [4.8, 2.8, 0.9]]) { g.beginPath(); g.ellipse(a, b, r, r * 0.85, 0, 0, TAU); g.fill(); } } });
  paint(c, K, poly([[-8, 0], [7, -2.4], [3, -7]]), { col: '#f6cf62', box: [-8, -7, 7, 0], kind: 'flat', face: [0, -1], ao: 0.3, light: 1.3 });
  c.restore();
};
/** The trap, set, seen from low down in front: `across` wide, its board on the ground at y = 0. */
export function trap(c, K, across) {
  const C = K.pal;
  const k = across / 60;
  c.save(); c.scale(k, k);
  const top = poly([[-24, -13], [24, -13], [30, -3], [-30, -3]]);
  paint(c, K, poly([[-30, -3], [30, -3], [30, 0.6], [-30, 0.6]]), { col: darken(C.wood, 0.25), box: [-30, -3, 30, 0.6], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, ao: 0.4 });
  paint(c, K, top, { col: lighten(C.wood, 0.2), box: [-30, -13, 30, -3], kind: 'flat', face: [-0.1, -1], tex: MAT.woodAcross, ao: 0.3, light: 1.2, detail: (g) => { grime(g, [-30, -13, 30, -3], 0.5, 0.2, 5); g.strokeStyle = 'rgba(150,44,34,0.75)'; g.lineWidth = 0.9; g.strokeRect(9.6, -11, 13, 5.6); g.fillStyle = 'rgba(150,44,34,0.95)'; g.save(); g.transform(1, 0, 0.3, 0.72, 0, 0); g.font = `900 5.8px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('LARGE', 18.6, -11, 12); g.restore(); } });
  // the spring across the middle, and what it wants to do
  tube(c, K, [[-5, -14.4], [-5.4, -8], [-3.4, -2.6]], () => 4.4, C.iron, { tex: MAT.iron, gloss: 1, over: (g) => { g.strokeStyle = 'rgba(26,24,32,0.85)'; g.lineWidth = 0.8; g.beginPath(); for (let y = -15; y < -1; y += 1.6) { g.moveTo(-8, y); g.lineTo(-1, y + 1); } g.stroke(); } });
  tube(c, K, [[-4.6, -13.4], [-22, -14.6], [-26, -9.6], [-27, -4.8], [-20, -4.2], [-3.6, -4]], () => 1.9, C.ironDark, { tex: MAT.iron, gloss: 1, light: 1.4 });
  cheese(c, K, 4, -10.4, 0.95);
  tube(c, K, [[13, -8.4], [2, -14], [-12, -13.6], [-24, -9.4]], () => 1, C.iron, { tex: MAT.iron, gloss: 1, light: 1.4 }); // the only thing that is stopping it
  c.restore();
}
/** It says on the box that it is humane. It does not say to whom. */
export function largemousetrap(c, K) {
  const C = K.pal;
  c.rotate(-0.14);
  // the board, from above
  paint(c, K, poly([[-29, 17], [25, 25], [25, 28.4], [-29, 20.4]]), { col: darken(C.wood, 0.3), box: [-29, 17, 25, 28.4], kind: 'flat', face: [0, 0.2], tex: MAT.woodAcross, ao: 0.4 });
  paint(c, K, poly([[-22, -16], [31, -9], [25, 25], [-29, 17]]), {
    col: lighten(C.wood, 0.22), box: [-29, -16, 31, 25], kind: 'flat', face: [-0.2, -0.8], tex: MAT.woodAcross, ao: 0.3, light: 1.2,
    detail: (g) => {
      grime(g, [-29, -16, 31, 25], 0.6, 0.2, 5);
      g.save(); g.translate(12.4, 14.6); g.rotate(0.14); g.strokeStyle = 'rgba(150,44,34,0.85)'; g.lineWidth = 1; g.strokeRect(-10.4, -5, 21, 10); g.fillStyle = 'rgba(150,44,34,0.95)'; g.font = `900 7px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('LARGE', 0, 0.4, 19); g.restore();
    },
  });
  // the bar, drawn right back, and the spring that has been waiting to talk to somebody about it
  tube(c, K, [[-1.6, -12], [-19, -14.6], [-22.6, -12], [-26.6, 12.4], [-24, 15], [-6.4, 17]], () => 3, C.iron, { tex: MAT.iron, gloss: 1, light: 1.4 });
  tube(c, K, [[-0.4, -14.6], [-3.4, 3], [-6.4, 19.6]], () => 6.6, C.ironDark, { tex: MAT.iron, gloss: 0.9, light: 1.3, over: (g) => { g.lineWidth = 1.1; for (let i = 0; i < 17; i++) { const y = -14 + i * 2; g.strokeStyle = i % 2 ? 'rgba(226,230,236,0.7)' : 'rgba(18,16,24,0.8)'; g.beginPath(); g.moveTo(-8 - i * 0.3, y); g.lineTo(6 - i * 0.3, y + 2); g.stroke(); } } });
  paint(c, K, spline([[2, -7], [14, -8], [20, -3], [17, 4], [4, 4]], true, 0.4), { col: C.brass, box: [2, -8, 20, 4], kind: 'flat', face: [-0.2, -1], tex: MAT.tin, gloss: 0.8, ao: 0.5 });
  tube(c, K, [[19, -2], [6, -8.4], [-10, -4.6], [-25, 2]], () => 1.7, C.tin, { tex: MAT.tin, gloss: 1, light: 1.4 }); // the only thing that is stopping it
  for (const [x, y] of [[21, -2], [-1.6, -11], [-6, 16]]) rivet(c, K, x, y, 1.7, C.tin);
  cheese(c, K, 11, -6, 1.5);
  // somebody has thought about it
  c.save(); c.translate(-14, 26); c.fillStyle = 'rgba(52,36,30,0.7)'; for (const [x, y] of [[0, 0], [6, 2], [12, 1.6]]) { c.beginPath(); c.arc(x, y, 1.1, 0, TAU); c.arc(x - 1.2, y - 1.5, 0.5, 0, TAU); c.arc(x + 0.2, y - 1.9, 0.5, 0, TAU); c.arc(x + 1.5, y - 1.4, 0.5, 0, TAU); c.fill(); } c.restore();
}
