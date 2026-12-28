// What a hero puts on to go out in: four pairs of boots and four cloaks. The first ones, and the parts shared here, are in
// items-worn.js.

import { rng } from './rand.js';
import { rgba, mix, darken, lighten } from './color.js';
import { MAT, pattern } from './tex.js';
import { paint, poly, ellipse, rrect, spline, fold } from './paint.js';
import { FONT, arrow, grime, leaf, rivet, rust, thread, tube } from './items-parts.js';
import { boot, cloak } from './items-worn.js';

const TAU = Math.PI * 2;

// ---- boots -------------------------------------------------------------------------------------------------------

/** A rosette, `r` across the middle of it, with two tails. */
export const rosette = (c, K, x, y, r, col, text) => {
  c.save(); c.translate(x, y);
  for (const s of [-1, 1]) paint(c, K, poly([[s * r * 0.1, 0], [s * r * 0.75, 0], [s * r * 1.05, r * 2.3], [s * r * 0.66, r * 1.95], [s * r * 0.36, r * 2.4]]), { col: darken(col, 0.12), box: s < 0 ? [-r * 1.05, 0, 0, r * 2.4] : [0, 0, r * 1.05, r * 2.4], kind: 'cyl', axis: 'y', tex: MAT.linen, ao: 0.5 });
  const frill = []; for (let i = 0; i < 28; i++) { const a = (i / 28) * TAU; const q = i % 2 ? r * 1.08 : r * 0.94; frill.push([Math.cos(a) * q, Math.sin(a) * q]); }
  paint(c, K, poly(frill), { col, box: [-r * 1.1, -r * 1.1, r * 1.1, r * 1.1], kind: 'ball', tex: MAT.linen, ao: 0.6, light: 1.3, detail: (g) => { g.strokeStyle = rgba(darken(col, 0.5), 0.5); g.lineWidth = r * 0.05; g.beginPath(); for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; g.moveTo(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5); g.lineTo(Math.cos(a) * r * 1.1, Math.sin(a) * r * 1.1); } g.stroke(); } });
  paint(c, K, ellipse(0, 0, r * 0.62, r * 0.62), { col: '#f6ecd2', box: [-r * 0.62, -r * 0.62, r * 0.62, r * 0.62], kind: 'ball', ao: 0.4, light: 1.2, detail: (g) => { if (!text) return; g.fillStyle = K.pal.ink; g.font = `900 ${r * 0.56}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 0, r * 0.05); } });
  c.restore();
};
const HIDE = '#a9743c';
/** Mud as high as it goes on a boot painted by `boot`. */
const mire = (g, K, y, col) => { const m = g.createLinearGradient(0, y, 0, y + 4); m.addColorStop(0, rgba(col, 0)); m.addColorStop(0.5, rgba(col, 0.9)); m.addColorStop(1, rgba(col, 1)); g.fillStyle = m; g.fillRect(-12, y, 38, 40); };

/** They took second. There were two in the class. */
export function cattlemarketboots(c, K) {
  const C = K.pal;
  // the stick that goes with the job
  tube(c, K, [[-27, 29], [-19, 2], [-12, -26], [-6, -31], [0, -27]], () => 2.6, '#a87a48', { tex: MAT.woodAcross });
  c.save(); c.translate(-7, 18.6); c.scale(0.92, 0.92); boot(c, K, darken(HIDE, 0.16), { far: 0.6, seed: 3, detail: (g) => mire(g, K, -11, C.soil) }); c.restore();
  c.save(); c.translate(3.4, 26); c.scale(1.02, 1.02);
  boot(c, K, HIDE, { seed: 7, detail: (g) => mire(g, K, -9, C.soil) });
  // a cap over the toe, which has been trodden on by experts
  paint(c, K, spline([[12.6, -10.4, 0.3], [20.4, -7.4], [23.4, -3], [22.6, -1.4, 0.3], [14.2, -1.4, 0.3]], true, 0.6), { col: C.iron, box: [12.6, -10.4, 23.4, -1.4], kind: 'ball', tex: MAT.iron, gloss: 0.8, ao: 0.6, detail: (g) => { rust(g, [12, -11, 24, -1], 0.7, 0.15, 4); fold(g, K, [[15, -8], [18, -5.6], [21, -5.4]], 0.8, 0.8); } });
  // tied under the knee with twine
  for (const y of [-27.4, -25.4]) tube(c, K, [[-9, y], [-2, y + 1.4], [5.8, y - 0.4]], () => 1.5, '#d8b25e', { tex: MAT.linen });
  tube(c, K, [[4, -26], [8.4, -28.4], [10.6, -25.4], [6, -25.6]], () => 1.1, '#d8b25e', { tex: MAT.linen }); tube(c, K, [[4.6, -25.6], [8, -22.6], [10.4, -21.4]], () => 1.1, '#d8b25e', { tex: MAT.linen });
  c.restore();
  rosette(c, K, 20, -14, 8.6, '#3f6ca8', '2ND');
}

const MOULD = '#6d7c3f';
/** A dahlia looking at us. */
export const dahlia = (c, K, x, y, r) => {
  for (const [n, q, w, col] of [[12, 1, 0.34, '#b8324c'], [10, 0.74, 0.3, '#d24a5c'], [7, 0.46, 0.24, '#ea7a78']]) for (let i = 0; i < n; i++) {
    c.save(); c.translate(x, y); c.rotate((i / n) * TAU + q);
    paint(c, K, spline([[0, 0], [r * q * 0.6, -r * w], [r * q, 0, 0.3], [r * q * 0.6, r * w]], true, 0.6), { col, box: [0, -r * w, r * q, r * w], kind: 'cyl', axis: 'x', ao: 0.5, light: 1.2, castK: 0.6 });
    c.restore();
  }
  paint(c, K, ellipse(x, y, r * 0.2, r * 0.2), { col: '#e8b83c', box: [x - r * 0.2, y - r * 0.2, x + r * 0.2, y + r * 0.2], kind: 'ball', ao: 0.4 });
};

/** Hardy, if put in before the frosts. */
export function allotmentboots(c, K) {
  const C = K.pal;
  // what has come up in the one behind
  tube(c, K, [[-11, -14], [-13.4, -22], [-11, -27]], () => 1.6, '#5e7c38', { tex: MAT.linen });
  leaf(c, K, -12, -18, -2.7, 9, '#6f9440'); leaf(c, K, -12.4, -20, -0.5, 8, '#6f9440');
  c.save(); c.translate(-9.6, 17); c.scale(0.92, 0.92); boot(c, K, darken(MOULD, 0.14), { far: 0.5, seed: 9, sole: false }); c.restore();
  c.save(); c.translate(3.4, 25); boot(c, K, MOULD, { seed: 5, sole: false });
  paint(c, K, spline([[-9.8, -37, 0.2], [5.8, -38, 0.2], [6.2, -32.6, 0.3], [-1.6, -31.4], [-9.8, -32, 0.3]], true, 0.5), { col: lighten(MOULD, 0.2), box: [-9.8, -38, 6.2, -31], kind: 'cyl', axis: 'y', tex: MAT.leather, ao: 0.5 });
  paint(c, K, rrect(-6.6, -25, 8.4, 9, 1), { col: '#c08a5a', box: [-6.6, -25, 1.8, -16], kind: 'soft', tex: MAT.leather, ao: 0.4 }); // mended
  c.restore();
  // in, and well firmed down
  paint(c, K, spline([[-31, 29.6, 0.3], [-26, 22], [-18, 18.6], [-9, 20.6], [2, 17.4], [13, 19.4], [22, 17.6], [29, 23], [32, 29.6, 0.3]], true, 0.6), {
    col: C.soil, box: [-31, 17.4, 32, 29.6], kind: 'cyl', axis: 'x', tex: MAT.earth, texUnit: 0.6, ao: 0.6, light: 1.3,
    detail: (g) => { const r = rng(12); for (let i = 0; i < 26; i++) { g.fillStyle = r() < 0.4 ? rgba('#8d6c4e', 0.8) : rgba('#2c2018', 0.7); g.beginPath(); g.ellipse(-29 + r() * 58, 21 + r() * 8, 0.8 + r() * 1.4, 0.6 + r() * 0.8, r(), 0, TAU); g.fill(); } },
  });
  // and labelled
  c.save(); c.translate(24, 13); c.rotate(0.14);
  paint(c, K, poly([[-7.4, -9], [7.4, -9], [7.4, -1.4], [1.5, 0], [0.6, 13], [-0.6, 13], [-1.5, 0], [-7.4, -1.4]]), { col: '#e2c792', box: [-7.4, -9, 7.4, 13], kind: 'flat', face: [-0.3, -0.5], tex: MAT.woodAcross, ao: 0.4, light: 1.2, detail: (g) => { g.fillStyle = 'rgba(42,28,24,0.9)'; g.font = `900 5px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('BOOTS', 0, -4.8, 13); } });
  c.restore();
  dahlia(c, K, -11.4, -23.6, 8.4);
}

/** A wheel off something smaller, `r` across, `far`: on the other side. */
export const castor = (c, K, x, y, r, far) => {
  const C = K.pal;
  paint(c, K, ellipse(x, y, r, r), { col: C.ironDark, box: [x - r, y - r, x + r, y + r], kind: 'ball', tex: MAT.iron, gloss: 0.8, ao: 0.6, far, detail: (g) => rust(g, [x - r, y - r, x + r, y + r], 0.6, 0.14, r) });
  paint(c, K, ellipse(x, y, r * 0.7, r * 0.7), { col: '#b9462f', box: [x - r * 0.7, y - r * 0.7, x + r * 0.7, y + r * 0.7], kind: 'flat', face: [-0.3, -0.5], tex: MAT.wood, ao: 0.5, far, detail: (g) => { g.strokeStyle = rgba('#3c1712', 0.75); g.lineWidth = r * 0.14; g.beginPath(); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.3; g.moveTo(x, y); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.stroke(); } });
  rivet(c, K, x, y, r * 0.24, C.brass);
};
const TAN = '#c08650';
/** One low shoe on wheels, toe to the right, what it rolls on at y = 6. */
export const roller = (c, K, far, seed) => {
  const C = K.pal;
  c.fillStyle = '#1b1412'; c.beginPath(); c.ellipse(-8, -15.6, 10, 3, 0.03, 0, TAU); c.fill();
  paint(c, K, spline([[-19, -15, 0.3], [-19.4, -7], [-18, -3, 0.3], [21, -3, 0.3], [24.6, -6], [21, -11.4], [11, -13.6], [3, -18.4, 0.3], [-4, -15], [-12, -17.4, 0.3]], true, 0.6), {
    col: far ? darken(TAN, 0.2) : TAN, box: [-19.4, -18.4, 24.6, -3], kind: 'soft', tex: MAT.leather, gloss: 0.4, ao: 0.6, light: 1.3, far,
    detail: (g) => { fold(g, K, [[8, -13], [10.6, -9], [10, -3]], 0.8, 0.7); grime(g, [-20, -19, 26, -2], 0.5, 0.2, seed); g.strokeStyle = '#efe0bc'; g.lineWidth = 1; g.lineCap = 'round'; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(1 + i * 3.4, -17 + i * 1.8); g.lineTo(4.4 + i * 3, -11.6 + i * 1.2); g.stroke(); } },
  });
  paint(c, K, rrect(-21, -4, 46, 3.4, 1), { col: C.wood, box: [-21, -4, 25, -0.6], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, ao: 0.4, light: 1.2, far });
  for (const x of [-14, 17]) castor(c, K, x, 1.6, 5.4, far);
};

/** Bought at the top of the hill. */
export function downhillshoes(c, K) {
  const C = K.pal;
  c.rotate(0.3);
  // the hill, and what has been left of the view
  paint(c, K, poly([[-38, 24.6], [38, 24.6], [38, 29], [-38, 29.4]]), { col: C.grass, box: [-38, 24.6, 38, 29.4], kind: 'cyl', axis: 'x', tex: MAT.earth, texUnit: 0.5, ao: 0.4 });
  c.strokeStyle = 'rgba(255,246,222,0.7)'; c.lineCap = 'round'; for (const [x, y, l, w] of [[-36, -10, 14, 1.1], [-38, -2, 9, 0.8], [-35, 11, 11, 1.1], [-38, 18, 14, 0.8], [-33, -18, 9, 0.7]]) { c.lineWidth = w; c.beginPath(); c.moveTo(x, y); c.lineTo(x + l, y); c.stroke(); }
  c.save(); c.translate(4.4, -7); c.rotate(-0.26); c.scale(0.94, 0.94); roller(c, K, 0.5, 4); c.restore();
  c.save(); c.translate(0.4, 18.4); c.scale(1.06, 1.06); roller(c, K, 0, 9); c.restore();
}

const MUD = '#6b4a2c';
/** A mess of mud between points, wet. */
export const muck = (c, K, pts, box, far) => paint(c, K, spline(pts, true, 0.7), {
  col: MUD, box, kind: 'soft', tex: MAT.earth, texUnit: 0.5, gloss: 0.7, ao: 0.6, light: 1.3, far,
  detail: (g) => { const r = rng(Math.round(box[2] * 7)); for (let i = 0; i < 12; i++) { g.fillStyle = r() < 0.5 ? rgba('#a07a4e', 0.7) : rgba('#33210f', 0.6); g.beginPath(); g.ellipse(box[0] + r() * (box[2] - box[0]), box[1] + r() * (box[3] - box[1]), 0.5 + r() * 1.3, 0.4 + r() * 0.7, r(), 0, TAU); g.fill(); } },
});

/** The mat is as good as new. */
export function unwipedboots(c, K) {
  const C = K.pal;
  for (const [x, y, a] of [[-25, 9, 0.1], [-21, -2, -0.1]]) { c.save(); c.translate(x, y); c.rotate(a); muck(c, K, [[-5, -1.4], [0, -2.2], [5.6, -1.2], [6, 1], [0, 1.9], [-5.4, 1.2]], [-5.4, -2.2, 6, 1.9]); c.restore(); }
  c.save(); c.translate(-2.4, 2.4); c.scale(0.86, 0.86); boot(c, K, darken('#7a5636', 0.12), { far: 0.5, seed: 8, sole: false, detail: (g) => mire(g, K, -19, MUD) }); muck(c, K, [[-13, 4, 0.3], [-13.6, -4], [-10, -9], [-2, -7], [6, -10], [14, -8], [23, -8.6], [27, -2], [27, 4, 0.3], [18, 5.6], [6, 4], [-4, 6]], [-13.6, -10, 27, 6], 0.5); c.restore();
  c.save(); c.translate(3, 13.4); c.scale(0.92, 0.92);
  boot(c, K, '#7a5636', { seed: 14, sole: false, detail: (g) => mire(g, K, -20, MUD) });
  muck(c, K, [[-14, 3.6, 0.3], [-15, -4], [-11, -10], [-4, -8], [2, -13], [9, -9.6], [16, -12], [24, -8], [28, -3], [28.6, 3.6, 0.3], [18, 5], [8, 3.4], [-4, 5.4]], [-15, -13, 28.6, 5.4]);
  for (const [x, y] of [[8, -24], [-6, -28], [-2, -20]]) muck(c, K, [[x - 1.8, y - 1], [x + 0.4, y - 1.8], [x + 2, y], [x + 0.4, y + 2.6], [x - 1.2, y + 1.4]], [x - 1.8, y - 1.8, x + 2, y + 2.6]);
  // some of the hedge has come too
  leaf(c, K, 19, -10, -0.8, 7, '#8a9a44'); tube(c, K, [[-11, -8], [-17, -12], [-19, -17]], () => 1.1, C.woodDark, { tex: MAT.woodAcross });
  c.restore();
  paint(c, K, poly([[-27, 18.6], [27, 18.6], [32, 31], [-32, 31]]), {
    col: '#cfa25c', box: [-32, 18.6, 32, 31], kind: 'flat', face: [-0.1, -1], tex: MAT.linen, ao: 0.4, light: 1.3,
    detail: (g) => { g.strokeStyle = 'rgba(92,60,24,0.75)'; g.lineWidth = 0.9; g.stroke(poly([[-24.6, 20], [24.6, 20], [28.6, 29.4], [-28.6, 29.4]])); g.fillStyle = 'rgba(70,42,18,0.92)'; g.font = `900 9.4px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('PLEASE WIPE', 0, 25, 50); },
  });
}

// ---- cloaks ------------------------------------------------------------------------------------------------------

const SLATE = '#66728a';
/** One slate, hung from (x, y) by a nail, `w` wide and `h` long. */
export const slate = (c, K, x, y, w, h, col, seed) => {
  const r = rng(seed); const n = (k) => (r() - 0.5) * k;
  const P = poly([[x - w / 2, y], [x + w / 2, y], [x + w / 2 + n(0.6), y + h + n(1)], [x + w * 0.2, y + h + n(1.4)], [x - w * 0.16, y + h + n(1.4)], [x - w / 2 + n(0.6), y + h + n(1)]]);
  paint(c, K, P, { col, box: [x - w / 2 - 0.4, y, x + w / 2 + 0.4, y + h + 1], kind: 'flat', face: [-0.4, -0.6], tex: MAT.stone, texUnit: 0.6, ao: 0.5, light: 1.1, detail: (g) => { g.strokeStyle = rgba(lighten(col, 0.4), 0.4); g.lineWidth = 0.4; g.beginPath(); g.moveTo(x - w * 0.3, y + h * 0.4); g.lineTo(x + w * 0.2, y + h * 0.56); g.stroke(); } });
};

/** Five dozen, less two. It is a dry cloak, but not a quiet one. */
export function rooferscloak(c, K, part) {
  const C = K.pal;
  const hem = [[17, -8], [21, 8], [25, 27], [12, 29.4], [0, 28], [-12, 29.4], [-25, 27], [-21, 8], [-17, -8]];
  if (part !== 'front') {
    cloak(c, K, '#8b7657', hem, { folds: 4, seed: 7, mud: 0.4, shoulder: 13, tex: MAT.linen });
    for (let row = 6; row >= 0; row--) { // laid from the bottom, as they should be
      const y = -17 + row * 6.3; const half = 12.4 + row * 1.9; const n = 5 + (row >> 1);
      for (let i = 0; i < n; i++) {
        if ((row === 4 && i === 1) || (row === 2 && i === 4)) continue; // these have gone down already
        const w = (half * 2) / n; const x = -half + w * (i + 0.5) + (row % 2 ? 0.8 : -0.8);
        slate(c, K, x, y, w - 0.3, 8.2, [SLATE, darken(SLATE, 0.12), mix(SLATE, '#7c6a86', 0.4), lighten(SLATE, 0.08)][(row * 5 + i * 3) % 4], row * 17 + i);
        c.fillStyle = rgba('#d8c9a0', 0.9); c.beginPath(); c.arc(x, y + 1.6, 0.5, 0, TAU); c.fill();
      }
    }
  }
  if (part === 'back') return;
  // lead at the shoulders, dressed down
  paint(c, K, spline([[-10, -25.4], [0, -21], [10, -25.4], [15.4, -18, 0.3], [8, -12.6], [0, -10.4], [-8, -12.6], [-15.4, -18, 0.3]], true, 0.5), { col: '#8f979e', box: [-15.4, -25.4, 15.4, -10.4], kind: 'ball', tex: MAT.tin, gloss: 0.5, ao: 0.6, detail: (g) => { fold(g, K, [[-10, -21], [-4, -15], [0, -12]], 0.7, 0.6); fold(g, K, [[10, -21], [5, -15], [1, -12]], 0.7, 0.6); grime(g, [-16, -26, 16, -10], 0.5, 0.2, 3); } });
  c.fillStyle = 'rgba(24,18,24,0.8)'; c.beginPath(); c.ellipse(0, -23.4, 6.2, 2, 0, 0, TAU); c.fill();
  // held shut with a slater's nail
  tube(c, K, [[-6, -15], [0, -13.4], [7, -16]], () => 1.7, C.copper, { tex: MAT.tin, gloss: 1 }); rivet(c, K, -6.4, -15, 2, C.copper);
  if (part) return;
  c.save(); c.translate(27, 11); c.rotate(0.5); slate(c, K, 0, -5, 8, 10.4, SLATE, 5); c.restore();
  c.strokeStyle = 'rgba(255,246,222,0.75)'; c.lineCap = 'round'; c.lineWidth = 0.9; for (const [x, y, l] of [[22, -8, 7], [27, -11, 9], [31.4, -7, 6]]) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + 0.6, y + l); c.stroke(); }
}

/** One seed on its way somewhere, `s` large. */
export const seed = (c, x, y, s, a = 0) => {
  c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s); c.lineCap = 'round';
  c.strokeStyle = 'rgba(255,253,244,0.95)'; c.lineWidth = 0.34; c.beginPath(); for (let i = 0; i < 11; i++) { const b = -Math.PI / 2 + (i - 5) * 0.27; c.moveTo(0, 0); c.lineTo(Math.cos(b) * 4, Math.sin(b) * 4); } c.stroke();
  c.strokeStyle = 'rgba(240,232,208,0.95)'; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 5); c.stroke();
  c.strokeStyle = '#6a4a2c'; c.lineWidth = 0.9; c.beginPath(); c.moveTo(0, 5); c.lineTo(0, 6.8); c.stroke();
  c.restore();
};
/** What it has instead of a clasp and a fur: a dandelion clock. `gone`: how much of it is somewhere else by now, from the right. */
const clock = (c, x, y, r, gone = 0) => {
  const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(255,252,240,0.85)'); g.addColorStop(0.7, 'rgba(250,246,230,0.45)'); g.addColorStop(1, 'rgba(250,246,230,0)'); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  c.lineCap = 'round';
  for (let i = 0; i < 46; i++) {
    const a = i * 2.39996; const q = r * Math.sqrt((i + 0.5) / 46); const [u, v] = [Math.cos(a) * q, Math.sin(a) * q];
    if (u > r * (1 - 2 * gone) && v < r * 0.4) continue;
    c.strokeStyle = 'rgba(255,253,244,0.95)'; c.lineWidth = r * 0.034; c.beginPath(); c.moveTo(x, y); c.lineTo(x + u, y + v); for (let k = -2; k <= 2; k++) { const b = a + k * 0.5; c.moveTo(x + u, y + v); c.lineTo(x + u + Math.cos(b) * r * 0.2, y + v + Math.sin(b) * r * 0.2); } c.stroke();
  }
  c.fillStyle = '#8a7a4c'; c.beginPath(); c.arc(x, y, r * 0.16, 0, TAU); c.fill();
};

/** Not to be worn upwind of a lawn. */
export function dandelioncape(c, K, part) {
  const green = '#6d9a3c';
  // cut like the leaf, which was named after a lion's teeth by somebody who had seen both
  const hem = [[15, -8], [22, -2, 0.1], [18, 4], [26, 11, 0.1], [20, 15], [28, 26, 0.1], [16, 22], [9, 30, 0.1], [4, 24], [0, 31, 0.1], [-4, 24], [-9, 30, 0.1], [-16, 22], [-28, 26, 0.1], [-20, 15], [-26, 11, 0.1], [-18, 4], [-22, -2, 0.1], [-15, -8]];
  if (part !== 'front') cloak(c, K, green, hem, {
    folds: 3, seed: 5, mud: 0.3, grime: 0.35,
    detail: (g) => { // its veins
      g.lineCap = 'round'; g.strokeStyle = 'rgba(214,232,150,0.85)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(0, -20); g.lineTo(0, 30); g.stroke();
      g.lineWidth = 0.6; for (const s of [-1, 1]) for (const [y, x, t] of [[-10, 18, -2], [-3, 22, 9], [6, 25, 23], [12, 9, 28]]) { g.beginPath(); g.moveTo(0, y); g.quadraticCurveTo(s * x * 0.5, y + 1, s * x, t); g.stroke(); }
    },
  });
  if (part === 'back') return;
  // yellow at the neck, and further on in the year at the clasp
  const petals = (r0, n, l, col) => { for (let i = 0; i < n; i++) { const a = Math.PI * (0.04 + 0.92 * (i / (n - 1))); const [x, y] = [Math.cos(a) * r0 * 1.3, -20.6 + Math.sin(a) * r0 * 0.55]; c.save(); c.translate(x, y); c.rotate(a * 0.9 + 0.16); paint(c, K, poly([[0, -1], [l * 0.9, -1.3], [l, 0], [l * 0.9, 1.3], [0, 1]]), { col, box: [0, -1.3, l, 1.3], kind: 'cyl', axis: 'x', ao: 0.3, light: 1.3, castK: 0.5 }); c.restore(); } };
  petals(8, 21, 7.4, '#e0a020'); petals(6.4, 17, 6, '#f2c230');
  c.fillStyle = 'rgba(40,30,14,0.8)'; c.beginPath(); c.ellipse(0, -21.6, 7.4, 2.2, 0, 0, TAU); c.fill();
  clock(c, 0, -9.6, 6.4, part ? 0 : 0.16);
  if (!part) for (const [x, y, s, a] of [[13, -20, 0.95, 0.5], [21, -27, 1.1, 0.7], [29, -17, 0.9, 0.9], [25, -7, 0.75, 0.6], [14, -30, 0.7, 0.3]]) seed(c, x, y, s, a);
}

/** One moth, from above, `s` large. */
export const moth = (c, K, x, y, a, s) => {
  c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s);
  for (const k of [-1, 1]) for (const [pts, box, col] of [[[[0, 0.6], [k * 4, 1], [k * 5, 4.4], [k * 1.6, 5]], [-5, 0.6, 5, 5], '#a8926a'], [[[0, -2], [k * 5, -5.4], [k * 8.6, -3.6], [k * 6.4, 1], [0, 1.4]], [-8.6, -5.4, 8.6, 1.4], '#c9b388']]) paint(c, K, spline(pts, true, 0.6), { col, box, kind: 'soft', tex: MAT.wool, ao: 0.4, light: 1.3, detail: (g) => { g.fillStyle = 'rgba(92,66,40,0.75)'; g.beginPath(); g.arc(k * 5, -2.4, 0.9, 0, TAU); g.arc(k * 3, 2.8, 0.7, 0, TAU); g.fill(); } });
  paint(c, K, ellipse(0, 0.4, 1.4, 4), { col: '#8a7048', box: [-1.4, -3.6, 1.4, 4.4], kind: 'cyl', axis: 'y', tex: MAT.wool, ao: 0.4 });
  c.strokeStyle = '#5c452c'; c.lineWidth = 0.4; c.lineCap = 'round'; c.beginPath(); for (const k of [-1, 1]) { c.moveTo(k * 0.4, -3.4); c.quadraticCurveTo(k * 1.4, -5.4, k * 2.8, -5.8); } c.stroke();
  c.restore();
};
// where they have been: [x, y, across]. None of them is anywhere near where the arrows go, says whoever sold it
const EATEN = [[-8, -4, 3.4], [6.6, -8, 2.2], [9, 4, 3.8], [-2, 5.6, 2.4], [-13.6, 10, 2.8], [2.6, 15, 4], [-8, 18.6, 3], [14.4, 16.4, 2.6], [-17, 21, 1.8], [10.4, 24, 2]];

/** What is left has been let out. */
export function motheatencloak(c, K, part) {
  const C = K.pal;
  const wine = '#8a4a4a';
  const hem = [[16, -8], [20.6, 6], [25, 24], [20, 21.4, 0.2], [17, 28], [10, 25.6], [6, 30.4, 0.2], [1, 26], [-5, 29], [-9, 24.4, 0.2], [-14, 29.4], [-19, 25], [-24, 26.6], [-20.6, 6], [-16, -8]];
  if (part !== 'front') {
    cloak(c, K, wine, hem, {
      folds: 5, seed: 11, mud: 0.35, shoulder: 12, holes: EATEN,
      detail: (g) => { for (const [x, y, r] of EATEN) { const s = g.createRadialGradient(x, y, r * 0.8, x, y, r * 1.9); s.addColorStop(0, 'rgba(226,186,160,0.85)'); s.addColorStop(1, 'rgba(226,186,160,0)'); g.fillStyle = s; g.fillRect(x - r * 2, y - r * 2, r * 4, r * 4); } },
    });
    const r = rng(31); c.lineCap = 'round'; c.lineWidth = 0.4; // threads across what is not there
    for (const [x, y, q] of EATEN) for (let i = 0; i < 5; i++) { const a = r() * TAU; const l = q * (0.5 + r() * 0.5); c.strokeStyle = rgba(lighten(wine, 0.25), 0.9); c.beginPath(); c.moveTo(x + Math.cos(a) * q, y + Math.sin(a) * q); c.lineTo(x + Math.cos(a + 0.4) * (q - l), y + Math.sin(a + 0.4) * (q - l)); c.stroke(); }
  }
  if (part === 'back') return;
  // a collar that was fur, on one side
  paint(c, K, spline([[-10, -25.4], [0, -21], [10, -25.4], [13.4, -19, 0.3], [6, -13.6], [0, -12], [-6, -13.6], [-13.4, -19, 0.3]], true, 0.5), { col: darken(wine, 0.22), box: [-13.4, -25.4, 13.4, -12], kind: 'ball', tex: MAT.wool, ao: 0.6 });
  const f = rng(8); for (let i = 0; i < 46; i++) { const t = f(); const x = -13 + t * 17; const y = -24 + f() * 7.4 + Math.abs(x + 4) * 0.12; const l = 2 + f() * 2.2; c.strokeStyle = [rgba('#c8a878', 0.95), rgba('#94744c', 0.95), rgba('#e2cba0', 0.95)][i % 3]; c.lineWidth = 0.8; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 0.8 + f() * 1.6, y + l); c.stroke(); }
  c.fillStyle = 'rgba(24,16,20,0.8)'; c.beginPath(); c.ellipse(0, -23.6, 6, 1.9, 0, 0, TAU); c.fill();
  moth(c, K, 0, -13.6, 0, 0.92); // the clasp, or so it was thought
  if (part) return;
  moth(c, K, 25, -14, 0.7, 0.86); moth(c, K, -25, -2, -0.5, 0.74); moth(c, K, 27, 7, 1.2, 0.6);
  thread(c, K, [[-24, 26.6], [-27, 29], [-24, 31.6]], lighten(wine, 0.2), 0.5, true);
}

const WAX = '#5d6b46';
/** It was over a coal heap, and has not mentioned it. */
export function tarpaulin(c, K, part) {
  const C = K.pal;
  const hem = [[18, -8, 0.1], [22, 8], [26, 28, 0.1], [9, 27], [-8, 29], [-25.4, 27, 0.1], [-22, 8], [-18, -8, 0.1]];
  if (part !== 'front') {
    cloak(c, K, WAX, hem, {
      folds: 3, seed: 13, mud: 0.5, grime: 0.7, shoulder: 15, tex: MAT.linen, fray: '#4c5839',
      detail: (g) => { // folded in eight for eleven years
        for (const y of [-6, 9, 22]) fold(g, K, [[-26, y], [0, y + 0.6], [26, y]], 0.6, 0.6);
        if (!part) { g.save(); g.translate(0, 3); g.rotate(-0.04); g.fillStyle = 'rgba(236,226,196,0.85)'; g.font = `900 9.4px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('KEEP', 0, -3.6); g.fillText('DRY', 0, 6); g.restore(); } // (on a back it would read the wrong way round half the time)
        g.globalAlpha = 0.5; g.fillStyle = pattern(g, 'blotch', 0.16, 4, 8); g.globalCompositeOperation = 'multiply'; g.fillRect(-28, -26, 56, 56); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      },
    });
    for (const s of [-1, 1]) for (const [x, y] of [[17.6, -4], [20.4, 9], [23.4, 23.6], [8, 25]]) { rivet(c, K, s * x, y, 1.9, C.brass); c.fillStyle = '#1a1612'; c.beginPath(); c.arc(s * x, y, 0.85, 0, TAU); c.fill(); }
    // the weather
    c.save(); c.translate(-12.6, 14.6); c.rotate(0.72); arrow(c, K, 17, -1, 0, { head: 1.4, vane: 3, vaneLen: 7, w: 1.7, feather: '#c94b38' }); c.restore();
  }
  if (part === 'back') return;
  paint(c, K, spline([[-10, -25.6], [0, -21], [10, -25.6], [16, -17.4, 0.2], [7, -12], [0, -14], [-7, -12], [-16, -17.4, 0.2]], true, 0.4), { col: lighten(WAX, 0.08), box: [-16, -25.6, 16, -12], kind: 'ball', tex: MAT.linen, gloss: 0.3, ao: 0.6, detail: (g) => { fold(g, K, [[-10, -21], [-5, -16], [-3, -13]], 0.7, 0.6); fold(g, K, [[10, -21], [5, -16], [3, -13]], 0.7, 0.6); grime(g, [-16, -26, 16, -12], 0.6, 0.2, 6); } });
  c.fillStyle = 'rgba(24,18,20,0.8)'; c.beginPath(); c.ellipse(0, -23.6, 6.4, 2, 0, 0, TAU); c.fill();
  // lashed down
  for (const s of [-1, 1]) { rivet(c, K, s * 7, -15.8, 1.8, C.brass); c.fillStyle = '#1a1612'; c.beginPath(); c.arc(s * 7, -15.8, 0.8, 0, TAU); c.fill(); }
  const rope = '#d3b67c'; tube(c, K, [[-7, -15.8], [0, -13.8], [7, -15.8]], () => 1.9, rope, { tex: MAT.linen });
  for (const s of [-1, 1]) { tube(c, K, [[0, -14], [s * 5, -11], [s * 4.6, -7], [s * 1, -12.6]], () => 1.4, rope, { tex: MAT.linen }); tube(c, K, [[0, -14], [s * 2.4, -8], [s * 3.4, -3.4]], () => 1.4, rope, { tex: MAT.linen }); }
}
