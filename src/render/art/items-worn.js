// What a hero puts on: helms, coats, boots and cloaks, laid out as if on a peg. The kettle helm is in props.js, and three
// more of each kind in items-wardrobe.js, which borrows the parts from here. outfit.js hangs the same paintings on the
// heroes: their last argument, when there is one, says what of a thing to leave on the peg.

import { rng } from './rand.js';
import { rgba, mix, darken, lighten } from './color.js';
import { MAT, pattern } from './tex.js';
import { paint, poly, ellipse, rrect, spline, fold, boxOf } from './paint.js';
import { grime, leaf, paperTag, rivet, rust, strap, thread, tube } from './items-parts.js';

const TAU = Math.PI * 2;

/** A row of stitches along a path. */
export function stitches(c, P, col, w = 0.6, on = 1.7, off = 1.2) {
  c.save();
  c.lineCap = 'round'; c.strokeStyle = col; c.lineWidth = w; c.setLineDash([on, off]); c.stroke(P);
  c.restore();
}
/** Loose threads hanging from the points of a hem. */
export function fray(c, K, pts, col, seed = 1) {
  const r = rng(seed);
  c.save();
  c.lineCap = 'round'; c.lineWidth = 0.5;
  for (const [x, y] of pts) for (let i = 0; i < 3; i++) {
    c.strokeStyle = rgba(r() < 0.4 ? darken(col, 0.35) : col, 0.9);
    const dx = (r() - 0.5) * 3;
    c.beginPath(); c.moveTo(x + dx, y - 0.6); c.quadraticCurveTo(x + dx + (r() - 0.5) * 2, y + 1.4, x + dx + (r() - 0.5) * 3, y + 1.6 + r() * 2.4); c.stroke();
  }
  c.restore();
}

// ---- helms -------------------------------------------------------------------------------------------------------

/** It hides the face. The pheasant feathers are harder to account for. `within` paints whoever is in it. */
export function poachershood(c, K, within) {
  const C = K.pal;
  const wool = mix(C.felt, '#4a4630', 0.42);
  // feathers down the back, more of them than one hat needs
  const plume = (x, y, rot, l, col) => {
    c.save(); c.translate(x, y); c.rotate(rot);
    const P = spline([[0, 0], [l * 0.3, -2.3], [l * 0.75, -1.7], [l, 0], [l * 0.7, 1.6], [l * 0.3, 2]], true, 0.6);
    paint(c, K, P, {
      col, box: [0, -2.4, l, 2.1], kind: 'cyl', axis: 'x', tex: MAT.feather, ao: 0.4,
      detail: (g) => { g.strokeStyle = rgba('#2c1a12', 0.75); g.lineWidth = 1.1; for (let u = 4; u < l; u += 3.2) { g.beginPath(); g.moveTo(u, -2.6); g.lineTo(u + 1.4, 0); g.lineTo(u, 2.6); g.stroke(); } g.strokeStyle = rgba('#f4e4bc', 0.8); g.lineWidth = 0.45; g.beginPath(); g.moveTo(0, 0); g.lineTo(l, 0); g.stroke(); },
    });
    c.restore();
  };
  plume(-9, -14, -2.45, 24, '#b9793a'); plume(-11, -11, -2.72, 21, '#c89550'); plume(-12, -8, -2.98, 17, '#9c5a34');
  // the mantle
  const hem = [[-26, 21], [-21, 24.6], [-17, 22.4], [-12, 28], [-6, 25.4], [0, 30], [6, 25.8], [12, 28.6], [17, 22.8], [22, 24.4], [26, 20]];
  const cape = spline([[-11, 8], [-20, 13], ...hem.map(([x, y]) => [x, y, 0.15]), [20, 12], [11, 8], [0, 5]], true, 0.6);
  paint(c, K, cape, {
    col: darken(wool, 0.1), box: [-26, 5, 26, 30], kind: 'ball', tex: MAT.wool, ao: 0.5,
    detail: (g) => { for (const p of [[[-10, 9], [-15, 16], [-17, 24]], [[-3, 11], [-5, 19], [-5, 27]], [[5, 11], [7, 19], [6, 28]], [[11, 9], [16, 15], [18, 24]]]) fold(g, K, p, 0.8, 0.6); grime(g, [-28, 4, 28, 32], 0.7, 0.2, 2); },
  });
  fray(c, K, hem, wool, 3);
  // the hood itself: an old peak, flopped over
  const hood = spline([[-13, 12], [-18.4, 2], [-17.6, -10], [-20, -19, 0.4], [-25.4, -23, 0.2], [-15, -25.4], [-2, -26], [11, -20.6], [17.6, -8], [17, 4], [12.6, 12], [0, 15]], true, 0.6);
  paint(c, K, hood, {
    col: wool, box: [-25, -26, 18, 15], kind: 'ball', tex: MAT.wool, ao: 0.6, light: 1.2,
    detail: (g) => { fold(g, K, [[-19, -19], [-13, -15], [-9.6, -9]], 0.9, 0.7); fold(g, K, [[-17, -4], [-13, -1], [-12, 6]], 0.8, 0.6); fold(g, K, [[-6, -25], [3, -20.6], [11, -13]], 0.7, 0.5); grime(g, [-26, -28, 20, 18], 0.6, 0.22, 6); },
  });
  // a patch, from something red
  const patch = poly([[-14.6, -14.6], [-8.4, -17], [-6.2, -10.4], [-13, -8.4]]);
  paint(c, K, patch, { col: C.woolRed, box: [-14.6, -17, -6.2, -8.4], kind: 'soft', tex: MAT.wool, ao: 0.3 });
  stitches(c, patch, '#e2cf9c', 0.6, 1.1, 1);
  // the opening, and nobody in it
  const face = spline([[1.4, -17], [11.4, -11], [14, -1], [10.4, 9], [2.6, 12.6], [-5.4, 8], [-7.4, -2], [-5, -12]], true, 0.6);
  paint(c, K, face, { col: mix(wool, C.leather, 0.35), box: [-7.4, -17, 14, 12.6], kind: 'soft', tex: MAT.wool, ao: 0.3 });
  const dark = spline([[1.8, -14.6], [9.6, -9.4], [11.6, -1], [8.8, 7], [2.8, 10], [-3.4, 6.2], [-5, -2], [-3, -10.4]], true, 0.6);
  c.save();
  c.fillStyle = '#17121a'; c.fill(dark); c.clip(dark);
  const g = c.createRadialGradient(9, 7, 1, 4, 0, 14); g.addColorStop(0, rgba(mix(wool, K.light.keyCol, 0.2), 0.6)); g.addColorStop(1, rgba(wool, 0)); c.fillStyle = g; c.fillRect(-8, -18, 24, 32);
  if (within) within();
  c.restore();
  stitches(c, face, rgba('#d9c890', 0.7), 0.5, 1.3, 1.2);
  // the lace, done up tight
  thread(c, K, [[-1.6, 11.4], [-3, 16], [-6.4, 21]], C.leather, 1.3, true); thread(c, K, [[4.6, 11.8], [5, 16.4], [8, 20]], C.leather, 1.3, true);
  paint(c, K, ellipse(1.6, 12.4, 3.4, 2.2), { col: C.leather, box: [-1.8, 10.2, 5, 14.6], kind: 'ball', tex: MAT.leather, ao: 0.6 });
}

/** Gold, from a distance. Close up it is the top third of a tin can. `worn`: there is a head in it. */
export function tincirclet(c, K, worn) {
  const C = K.pal;
  const gilt = mix(C.gold, C.brass, 0.3);
  // the back of it, seen through the front: nobody painted the inside
  const back = poly([[-25, -1], [-22, -13], [-16, -5], [-9, -17], [-2, -6.6], [5, -17], [12, -5.6], [20, -13.6], [25, -1], [22, 4], [-22, 4]]);
  if (!worn) paint(c, K, back, { col: darken(C.tin, 0.24), box: [-25, -17, 25, 4], kind: 'cyl', axis: 'y', tex: MAT.tin, ao: 0.5, shade: 1.3, detail: (g) => { for (let y = -4; y < 5; y += 2.6) { g.strokeStyle = rgba(K.light.shadowCol, 0.4); g.lineWidth = 0.8; g.beginPath(); g.moveTo(-26, y - 3); g.quadraticCurveTo(0, y - 9, 26, y - 3); g.stroke(); } rust(g, [-26, -18, 26, 6], 0.8, 0.17, 5); } });
  if (!worn) { c.fillStyle = 'rgba(20,14,20,0.45)'; c.beginPath(); c.ellipse(0, 3, 22, 5, 0, 0, TAU); c.fill(); }
  // the front: snipped into points, one of them bent
  const pts = [[-26, -2], [-24, -20], [-15.6, -5], [-11.4, -25], [-3.4, -4.4], [1.4, -28.6], [6.4, -4.4], [12, -24], [17, -9.6], [21.6, -15], [24, -19.4], [23.6, -11], [26, -2]];
  const front = new Path2D();
  pts.forEach(([x, y], i) => (i ? front.lineTo(x, y) : front.moveTo(x, y)));
  front.lineTo(24.6, 14); front.quadraticCurveTo(0, 26, -24.6, 14); front.closePath();
  const box = [-26, -28.6, 26, 20];
  paint(c, K, front, {
    col: gilt, box, kind: 'cyl', axis: 'y', tex: MAT.tin, gloss: 0.9, ao: 0.5, light: 1.3,
    detail: (g) => {
      // where the paint has gone: tin, and then what happens to tin
      const r = rng(31);
      g.fillStyle = C.tin;
      const chip = (x, y, s) => { g.beginPath(); for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; const q = s * (0.55 + r() * 0.6); g.lineTo(x + Math.cos(a) * q * 1.5, y + Math.sin(a) * q); } g.closePath(); g.fill(); };
      for (const [x, y, s] of [[-16, 3, 4.4], [15, 9, 5], [-24, -17, 3.4], [1.4, -27, 3.6], [12, -23, 3], [-3, 17, 4], [20, -3, 3], [-10, -20, 2]]) chip(x, y, s);
      for (let i = 0; i < 26; i++) chip((r() - 0.5) * 50, -4 + r() * 22, 0.5 + r() * 1.1);
      g.lineWidth = 1; // it was a ribbed can
      for (let y = 3; y < 16; y += 3) { g.strokeStyle = rgba(K.light.shadowCol, 0.5); g.beginPath(); g.moveTo(-26, y - 3); g.quadraticCurveTo(0, y + 8, 26, y - 3); g.stroke(); g.save(); g.translate(0, 1.1); g.strokeStyle = rgba(K.light.keyCol, 0.4); g.stroke(); g.restore(); }
      rust(g, box, 0.75, 0.17, 3); grime(g, box, 0.4, 0.2, 5);
      g.strokeStyle = rgba(K.light.shadowCol, 0.6); g.lineWidth = 0.7; g.beginPath(); g.moveTo(-17.6, -4); g.lineTo(-17.6, 18); g.stroke(); // the seam
    },
    over: (g) => { g.strokeStyle = rgba('#fff2c4', 0.55); g.lineWidth = 0.8; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); },
  });
  // the jewel is the bottom of a bottle
  paint(c, K, ellipse(1.6, 7.6, 6.2, 6.2), { col: darken(C.brass, 0.15), box: [-4.6, 1.4, 7.8, 13.8], kind: 'ball', tex: MAT.tin, gloss: 0.8, ao: 0.5 });
  paint(c, K, ellipse(1.6, 7.6, 4.7, 4.7), { col: '#3f8a52', box: [-3.1, 2.9, 6.3, 12.3], kind: 'ball', gloss: 0.6, ao: 0.8, light: 1.3, over: (g) => { glowSpot(g, 3, 9.6, 3.4, '#b6f0a8'); g.strokeStyle = rgba('#1c4a2a', 0.6); g.lineWidth = 0.5; g.beginPath(); g.arc(1.6, 7.6, 2.6, 0, TAU); g.stroke(); g.fillStyle = 'rgba(255,255,255,0.85)'; g.beginPath(); g.ellipse(-0.2, 5.4, 1.3, 0.8, -0.6, 0, TAU); g.fill(); } });
}
const glowSpot = (g, x, y, r, col) => { const s = g.createRadialGradient(x, y, 0, x, y, r); s.addColorStop(0, rgba(col, 0.7)); s.addColorStop(1, rgba(col, 0)); g.fillStyle = s; g.fillRect(x - r, y - r, r * 2, r * 2); };

// ---- coats -------------------------------------------------------------------------------------------------------

export const SLEEVE = [[-11, -22], [-18, -20], [-24, -8], [-28.4, 6.4], [-19, 9.6], [-13.4, -4]];
export const right = (pts) => pts.map(([x, y, t]) => (t === undefined ? [-x, y] : [-x, y, t]));

/** The good blanket. */
export const tartan = (g) => {
  g.lineCap = 'butt';
  for (let i = -8; i < 9; i++) { g.strokeStyle = rgba('#26402f', 0.55); g.lineWidth = 2.4; g.beginPath(); g.moveTo(i * 6.4, -30); g.lineTo(i * 6.4, 32); g.moveTo(-32, i * 6.4); g.lineTo(32, i * 6.4); g.stroke(); g.strokeStyle = rgba('#ecd9a0', 0.55); g.lineWidth = 0.6; g.beginPath(); g.moveTo(i * 6.4 + 3.2, -30); g.lineTo(i * 6.4 + 3.2, 32); g.moveTo(-32, i * 6.4 + 3.2); g.lineTo(32, i * 6.4 + 3.2); g.stroke(); }
};
/** The other one. */
export const stripes = (g) => { for (let i = -9; i < 10; i++) { g.strokeStyle = rgba(i % 3 ? '#4f6d86' : '#a84a34', 0.75); g.lineWidth = i % 3 ? 1.6 : 2.2; g.beginPath(); g.moveTo(-32, i * 4.2 + 1); g.lineTo(32, i * 4.2 + 1); g.stroke(); } };
/** Stitched in diamonds, and stuffed: every diamond is a small pillow. */
export const quilt = (g, K, amt = 0.55) => {
  for (let i = -14; i < 15; i++) for (const s of [-1, 1]) {
    g.strokeStyle = rgba(K.light.shadowCol, amt); g.lineWidth = 0.9; g.beginPath(); g.moveTo(i * 6 - 32 * s, -32); g.lineTo(i * 6 + 32 * s, 32); g.stroke();
    g.strokeStyle = rgba(K.light.keyCol, amt * 0.45); g.lineWidth = 0.7; g.beginPath(); g.moveTo(i * 6 - 32 * s + 0.9, -31.4); g.lineTo(i * 6 + 32 * s + 0.9, 32.6); g.stroke();
  }
};

/** Three blankets, and they can all still be counted. `worn`: only the front of it, down to the belt. */
export function quiltedcoat(c, K, worn) {
  const C = K.pal;
  const box = [-29, -26, 29, 30];
  const piece = (P, b, col, cloth, o = {}) => paint(c, K, P, { col, box: b, kind: o.kind || 'cyl', axis: 'y', tex: MAT.wool, ao: 0.5, detail: (g) => { if (cloth) cloth(g); quilt(g, K, o.quilt); grime(g, box, 0.55, 0.22, o.seed || 1); }, ...o });
  // sleeves behind, body in two halves, and a skirt let in from the third blanket
  if (!worn) {
    piece(spline(SLEEVE.map((p) => [...p, 0.35]), true, 0.4), [-28.4, -22, -11, 9.6], '#d9cba6', stripes, { seed: 3 });
    piece(spline(right(SLEEVE).map((p) => [...p, 0.35]), true, 0.4), [11, -22, 28.4, 9.6], C.woolRed, tartan, { seed: 5 });
  }
  const hem = [[17.4, 28], [10, 26.4], [4, 29.4], [-3, 27], [-10, 29.4], [-17.6, 27.4]];
  if (!worn) piece(poly([[-14.6, 6], [14.6, 6], ...hem]), [-17.6, 6, 17.6, 29.4], '#7f7a5c', null, { seed: 7 });
  piece(poly([[-13, -23], [-4.6, -24.4], [1.4, -15], [1.4, 10.6], [-15.2, 9.4], [-14, -6]]), [-20, -24, 14, 11], C.woolRed, tartan, { seed: 9 });
  piece(poly([[13, -23], [4.6, -24.4], [0.4, -14.6], [0.4, 10.6], [15.2, 9.4], [14, -6]]), [-14, -24, 18, 11], '#d9cba6', stripes, { seed: 11 });
  // collar
  paint(c, K, spline([[-7, -25.4], [0, -22.6], [7, -25.4], [8.6, -22, 0.3], [0.6, -15.6, 0.2], [-8.6, -22, 0.3]], true, 0.5), { col: C.leather, box: [-8.6, -25.4, 8.6, -15.6], kind: 'soft', tex: MAT.leather, ao: 0.5 });
  c.fillStyle = 'rgba(24,16,20,0.85)'; c.beginPath(); c.ellipse(0, -24.4, 5, 1.8, 0, 0, TAU); c.fill();
  // toggles, no two alike
  [[-11, C.wood], [-3.4, C.bone], [4.4, C.brass]].forEach(([y, col]) => {
    thread(c, K, [[-6.4, y], [0, y + 0.4], [6.4, y]], '#e2cf9c', 1.1, true);
    paint(c, K, rrect(-3.4, y - 1.4, 6.8, 2.9, 1.4), { col, box: [-3.4, y - 1.4, 3.4, y + 1.5], kind: 'cyl', axis: 'x', ao: 0.5, light: 1.2 });
  });
  if (worn) return;
  // a rope belt, and the optimism coming out of the hem
  tube(c, K, [[-15.4, 9.8], [-6, 11.6], [6, 11.6], [15.4, 9.8]], () => 2.6, '#c8b07a', { tex: MAT.linen });
  tube(c, K, [[-4, 11.6], [-6, 17], [-5, 22]], () => 1.9, '#c8b07a', { tex: MAT.linen }); 
  fray(c, K, [...hem, [-24, 8.4], [24, 8.4]], '#e8dcb8', 9);
}

/** An open brass buckle round (0, 0). */
export const buckle = (c, K) => {
  const P = rrect(-3.4, -3.2, 6.8, 6.4, 1.2);
  c.strokeStyle = darken(K.pal.brass, 0.5); c.lineWidth = 1.9; c.stroke(P); c.strokeStyle = lighten(K.pal.brass, 0.15); c.lineWidth = 1; c.stroke(P); c.beginPath(); c.moveTo(-3, 0); c.lineTo(3.2, 0); c.stroke();
};
/** Rows of rings from (x0, y0) to (x1, y1), hanging `bow(x)` lower at x. */
export const mail = (g, x0, y0, x1, y1, bow) => {
  g.lineWidth = 0.62;
  for (let row = 0, y = y0; y < y1; y += 2.35, row++) for (let x = x0 + (row % 2) * 1.35; x < x1; x += 2.7) {
    const yy = y + bow(x);
    g.strokeStyle = 'rgba(22,18,30,0.85)'; g.beginPath(); g.arc(x + 0.25, yy + 0.35, 1.3, 0, TAU); g.stroke();
    g.strokeStyle = 'rgba(222,226,228,0.75)'; g.beginPath(); g.arc(x, yy, 1.3, Math.PI * 0.85, Math.PI * 1.9); g.stroke();
  }
};

/** Four thousand rings, and the tag that says so. `worn`: only the front of it, down to the belt. */
export function ringmail(c, K, worn) {
  const C = K.pal;
  const steel = mix(C.iron, C.ironDark, 0.3);
  const part = (P, box, bow, seed) => paint(c, K, P, { col: steel, box, kind: 'cyl', axis: 'y', tex: MAT.iron, ao: 0.5, light: 1.1, detail: (g) => { mail(g, box[0], box[1], box[2] + 3, box[3] + 3, bow); rust(g, box, 0.85, 0.19, seed); } });
  if (!worn) for (const s of [-1, 1]) {
    const pts = s < 0 ? SLEEVE : right(SLEEVE);
    part(spline(pts.map((p) => [...p, 0.35]), true, 0.4), s < 0 ? [-28.4, -22, -11, 9.6] : [11, -22, 28.4, 9.6], (x) => Math.abs(x) * 0.35 - 5, s + 4);
    const cuff = s < 0 ? poly([[-29, 5.6], [-18.6, 9], [-19.4, 12], [-30, 8.6]]) : poly([[29, 5.6], [18.6, 9], [19.4, 12], [30, 8.6]]);
    paint(c, K, cuff, { col: C.leather, box: s < 0 ? [-30, 5.6, -18.6, 12] : [18.6, 5.6, 30, 12], kind: 'soft', tex: MAT.leather, ao: 0.4 });
  }
  const dag = []; for (let i = 0; i <= 6; i++) { dag.push([17 - i * 5.66, 24]); if (i < 6) dag.push([17 - i * 5.66 - 2.83, 29]); }
  const body = poly([[-12.6, -23], [-5, -24.6], [0, -20], [5, -24.6], [12.6, -23], [14, -6], [14.6, 8], ...dag, [-14.6, 8], [-14, -6]]);
  part(body, [-17, -24.6, 17, 29], (x) => 2 * Math.cos(x / 9), 2);
  // a leather collar and belt
  paint(c, K, spline([[-8, -25], [0, -20.6], [8, -25], [9, -21, 0.3], [0, -15.6], [-9, -21, 0.3]], true, 0.5), { col: C.leather, box: [-9, -25, 9, -15.6], kind: 'soft', tex: MAT.leather, ao: 0.5, detail: (g) => grime(g, [-9, -25, 9, -15], 0.6, 0.15, 3) });
  c.fillStyle = 'rgba(20,14,20,0.85)'; c.beginPath(); c.ellipse(0, -24, 5.4, 2, 0, 0, TAU); c.fill();
  const belt = new Path2D(); belt.moveTo(-15, 5.4); belt.quadraticCurveTo(0, 9, 15, 5.4); belt.lineTo(15.4, 9.8); belt.quadraticCurveTo(0, 13.6, -15.4, 9.8); belt.closePath();
  if (!worn) paint(c, K, belt, { col: C.leather, box: [-15.4, 5.4, 15.4, 13], kind: 'cyl', axis: 'y', tex: MAT.leather, ao: 0.5, detail: (g) => grime(g, [-16, 5, 16, 14], 0.6, 0.15, 8) });
  if (!worn) { c.save(); c.translate(-2.4, 9.6); buckle(c, K); c.restore(); }
  // one ring is off a curtain
  c.strokeStyle = darken(C.brass, 0.5); c.lineWidth = 1.7; c.beginPath(); c.arc(-6.4, -7, 2.7, 0, TAU); c.stroke(); c.strokeStyle = lighten(C.brass, 0.2); c.lineWidth = 0.9; c.beginPath(); c.arc(-6.6, -7.2, 2.7, 0, TAU); c.stroke();
  if (!worn) paperTag(c, K, 8, 11.6, -0.09, 16, 9.4, '4000', 6);
}

/** Every dent is a story. One of them is a short story about a horse. `worn`: only the plate. */
export function dentedplate(c, K, worn) {
  const C = K.pal;
  const steel = mix(C.iron, C.tin, 0.25);
  // the straps, still done up over nobody's shoulders
  if (!worn) for (const s of [-1, 1]) {
    tube(c, K, [[s * 9.4, -17], [s * 11.6, -25.6], [s * 16.6, -26.6], [s * 18.6, -17]], () => 4.4, C.leather, { tex: MAT.leather });
  }
  // the dark inside of the neck
  if (!worn) { c.fillStyle = '#1e1820'; c.beginPath(); c.ellipse(0, -18.4, 11.4, 4.4, 0, 0, TAU); c.fill(); }
  // the lames at the waist, lowest first
  if (!worn) for (let i = 2; i >= 0; i--) {
    const y = 13.4 + i * 4.8; const w = 16 + i * 2.6;
    const L = new Path2D(); L.moveTo(-w, y); L.quadraticCurveTo(0, y + 5.4, w, y); L.lineTo(w + 1.6, y + 5.4); L.quadraticCurveTo(0, y + 11.6, -w - 1.6, y + 5.4); L.closePath();
    strap(c, K, L, [-w - 2, y, w + 2, y + 9], { col: darken(steel, 0.08), axis: 'y', rust: 1, gloss: 0.7, detail: (g) => { g.strokeStyle = rgba(K.light.keyCol, 0.35); g.lineWidth = 0.7; g.beginPath(); g.moveTo(-w - 1, y + 4.6); g.quadraticCurveTo(0, y + 10.6, w + 1, y + 4.6); g.stroke(); } });
    for (const s of [-1, 1]) rivet(c, K, s * (w - 2.6), y + 3.8, 1);
  }
  const plate = spline([[-10.4, -20, 0.3], [0, -14.4], [10.4, -20, 0.3], [18.6, -19, 0.3], [17.4, -10], [22.6, -1.6], [21, 9], [15.6, 17, 0.4], [0, 20], [-15.6, 17, 0.4], [-21, 9], [-22.6, -1.6], [-17.4, -10], [-18.6, -19, 0.3]], true, 0.55);
  const box = [-22.6, -20, 22.6, 20];
  const dent = (g, x, y, rx, ry, rot) => { // pushed in: dark on the side the light comes from, bright on the far lip
    g.save(); g.translate(x, y); g.rotate(rot);
    const d = g.createRadialGradient(-rx * 0.15, -rx * 0.15, 0, 0, 0, rx); d.addColorStop(0, rgba(K.light.shadowCol, 0.5)); d.addColorStop(0.7, rgba(K.light.shadowCol, 0.55)); d.addColorStop(1, rgba(K.light.shadowCol, 0));
    g.scale(1, ry / rx); g.fillStyle = d; g.beginPath(); g.arc(0, 0, rx, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(255,246,222,0.7)'; g.lineWidth = rx * 0.17; g.lineCap = 'round'; g.beginPath(); g.arc(0, 0, rx * 0.92, 0.1 - rot, 1.75 - rot); g.stroke();
    g.restore();
  };
  paint(c, K, plate, {
    col: steel, box, kind: 'ball', tex: MAT.iron, gloss: 0.8, ao: 0.6, light: 1.35,
    detail: (g) => {
      rust(g, box, 1, 0.2, 4); grime(g, box, 0.6, 0.2, 6);
      g.strokeStyle = rgba(K.light.shadowCol, 0.4); g.lineWidth = 1; g.beginPath(); g.moveTo(1, -14); g.quadraticCurveTo(2.4, 4, 0.4, 20); g.stroke();
      g.strokeStyle = rgba(K.light.keyCol, 0.4); g.lineWidth = 0.8; g.beginPath(); g.moveTo(-0.4, -14); g.quadraticCurveTo(0.8, 4, -1, 20); g.stroke();
    },
    over: (g) => {
      dent(g, -12, 9.4, 4.8, 3.6, 0.4); dent(g, 14.6, 12, 3.4, 2.6, -0.4); dent(g, -14.4, -12.6, 2.8, 2.2, 0.2); dent(g, 4.6, 14.4, 2.4, 1.8, 0);
      // the horse
      g.save(); g.translate(9.4, -2.6); g.rotate(0.42); g.lineCap = 'butt';
      const shoe = new Path2D(); shoe.moveTo(-4.4, 5.6); shoe.bezierCurveTo(-7.6, -2.4, -4.4, -7.4, 0, -7.4); shoe.bezierCurveTo(4.4, -7.4, 7.6, -2.4, 4.4, 5.6);
      g.strokeStyle = rgba(K.light.shadowCol, 0.7); g.lineWidth = 3.2; g.stroke(shoe);
      g.save(); g.translate(0.8, 0.9); g.strokeStyle = 'rgba(255,246,222,0.55)'; g.lineWidth = 0.7; g.stroke(shoe); g.restore();
      g.fillStyle = 'rgba(20,14,24,0.8)'; for (const [x, y] of [[-5.4, 2], [-5.6, -2.4], [-3.2, -5.8], [3.2, -5.8], [5.6, -2.4], [5.4, 2]]) { g.beginPath(); g.arc(x, y, 0.65, 0, TAU); g.fill(); }
      g.restore();
    },
  });
  // the rolled neck
  const roll = new Path2D(); roll.moveTo(-10.6, -20); roll.quadraticCurveTo(0, -9.6, 10.6, -20);
  c.save(); c.lineCap = 'round'; c.strokeStyle = darken(steel, 0.5); c.lineWidth = 3; c.stroke(roll); c.strokeStyle = lighten(steel, 0.25); c.lineWidth = 1.4; c.translate(-0.2, -0.5); c.stroke(roll); c.restore();
  // first aid
  c.save(); c.translate(-9.6, -3.4); c.rotate(-0.5);
  paint(c, K, rrect(-6.4, -2.2, 12.8, 4.4, 2.2), { col: C.plaster, box: [-6.4, -2.2, 6.4, 2.2], kind: 'soft', tex: MAT.linen, ao: 0.3, detail: (g) => { g.fillStyle = 'rgba(255,236,216,0.55)'; g.fillRect(-2.2, -2.2, 4.4, 4.4); g.fillStyle = 'rgba(120,60,46,0.5)'; for (const x of [-4.6, -3.4, 3.4, 4.6]) for (const y of [-0.9, 0.9]) { g.beginPath(); g.arc(x, y, 0.3, 0, TAU); g.fill(); } } });
  c.restore();
  for (const s of [-1, 1]) { rivet(c, K, s * 14.4, -16.2, 1.3, C.brass); }
}

// ---- boots -------------------------------------------------------------------------------------------------------

/** A tall boot from the side, toe to the right, its sole on y = 0. */
const BOOT = [[-9, -36, 0.2], [5, -37, 0.2], [5.4, -24], [6.4, -14], [13, -10.4], [20.6, -7.4], [23.4, -3], [22.6, -0.6, 0.3], [-9.6, -0.6, 0.3], [-10.6, -6], [-8.4, -16], [-8.6, -26]];
export function boot(c, K, col, o = {}) {
  const C = K.pal;
  paint(c, K, spline(BOOT, true, 0.5), {
    col, box: [-10.6, -37, 23.4, 0], kind: 'soft', tex: MAT.leather, gloss: 0.35, ao: 0.6, light: 1.2, far: o.far,
    detail: (g) => {
      fold(g, K, [[-9, -13], [-3, -10.6], [5, -13.4]], 0.8, 0.7); fold(g, K, [[-9, -18], [-2, -16.4], [6, -18]], 0.7, 0.5); fold(g, K, [[6, -11.4], [9, -7], [8, -2]], 0.6, 0.5);
      const s = new Path2D(); s.moveTo(9.4, -11.6); s.quadraticCurveTo(12.6, -6, 11.4, -0.4); stitches(g, s, rgba('#d9c08c', 0.75), 0.5, 1.2, 1);
      const m = g.createLinearGradient(0, -9, 0, 0); m.addColorStop(0, rgba(C.soil, 0)); m.addColorStop(1, rgba(C.soil, 0.95)); g.fillStyle = m; g.fillRect(-12, -9, 38, 10);
      grime(g, [-12, -38, 25, 2], 0.6, 0.2, o.seed || 1);
      if (o.detail) o.detail(g);
    },
  });
  if (o.sole !== false) {
    paint(c, K, poly([[-10.6, -1.6], [23, -1.4], [22.4, 1.6], [-0.6, 1.4], [-1.2, 2.8], [-10.4, 2.8]]), { col: C.leatherDark, box: [-10.6, -1.6, 23, 2.8], kind: 'cyl', axis: 'x', tex: MAT.leather, ao: 0.4, far: o.far });
  }
}

/** A wing at (x, y), spread to the left. Borrowed from a goose, and not returned. */
export const wing = (c, K, x, y, k, far) => {
  c.save(); c.translate(x, y); c.scale(k, k);
  for (const [rot, l, w] of [[-2.35, 19, 3.6], [-2.62, 18, 3.4], [-2.9, 15.4, 3.1], [-3.2, 11.6, 2.8]]) {
    c.save(); c.rotate(rot);
    paint(c, K, spline([[0, -1], [l * 0.4, -w * 0.7], [l * 0.85, -w * 0.5], [l, 0.6], [l * 0.7, w * 0.6], [l * 0.3, w * 0.6], [0, 1]], true, 0.6), { col: '#eee6d2', box: [0, -w, l, w], kind: 'cyl', axis: 'x', tex: MAT.feather, ao: 0.4, far, detail: (g) => { g.strokeStyle = rgba('#7c7468', 0.5); g.lineWidth = 0.4; g.beginPath(); g.moveTo(0, 0); g.lineTo(l, 0.4); g.stroke(); grime(g, [0, -w, l, w], 0.4, 0.15, l); } });
    c.restore();
  }
  paint(c, K, ellipse(0, 0, 2.4, 2.4), { col: K.pal.brass, box: [-2.4, -2.4, 2.4, 2.4], kind: 'ball', gloss: 0.8, ao: 0.5, far });
  c.restore();
};

/** Fast in one direction. They came with somebody's post still in them. */
export function courierboots(c, K) {
  const C = K.pal;
  c.rotate(0.07);
  c.save(); c.translate(-7.4, 20.6); c.scale(0.94, 0.94); boot(c, K, darken(C.leather, 0.12), { far: 0.6, seed: 4 }); wing(c, K, -3.4, -18, 0.95, 0.5); c.restore();
  c.save(); c.translate(3.6, 26);
  // the letter
  c.save(); c.translate(-2.4, -36); c.rotate(-0.14);
  paint(c, K, rrect(-6.4, -9.4, 14.6, 13, 0.4), { col: C.paper, box: [-6.4, -9.4, 8.2, 3.6], kind: 'flat', face: [-0.3, -0.6], tex: MAT.linen, ao: 0.2, shade: 0.7, detail: (g) => { g.strokeStyle = rgba(C.soil, 0.7); g.lineWidth = 0.6; g.beginPath(); g.moveTo(-6.4, -9.4); g.lineTo(0.9, -3); g.lineTo(8.2, -9.4); g.stroke(); } });
  paint(c, K, ellipse(0.9, -3.2, 2.5, 2.3), { col: '#a8281e', box: [-1.6, -5.6, 3.4, -0.8], kind: 'ball', gloss: 0.8, ao: 0.6, light: 1.3 });
  c.restore();
  boot(c, K, mix(C.leather, '#a4622e', 0.3), { seed: 2 });
  // the cuff, turned down, and a strap
  paint(c, K, spline([[-9.8, -37, 0.2], [5.8, -38, 0.2], [6.8, -31, 0.3], [-1.6, -29.4], [-9.8, -30, 0.3]], true, 0.5), { col: lighten(C.leather, 0.12), box: [-9.8, -38, 6.8, -29], kind: 'cyl', axis: 'y', tex: MAT.leather, ao: 0.5 });
  paint(c, K, poly([[-9.6, -14.4], [6.6, -16.4], [7, -13], [-9.8, -10.8]]), { col: C.leatherDark, box: [-9.8, -16.4, 7, -10.8], kind: 'cyl', axis: 'y', tex: MAT.leather, ao: 0.4 });
  wing(c, K, -3, -14, 1.12, 0);
  c.restore();
}

const GREASE = '#e9c94e';
/** One clog from the side, toe to the right, its sole on y = 2. */
export const clog = (c, K, x, y, k, far, seed) => {
  const C = K.pal;
  c.save(); c.translate(x, y); c.scale(k, k);
  const P = spline([[-19, -14, 0.4], [-20.6, -4], [-18, 2, 0.3], [-9, 2, 0.2], [-8, 0, 0.2], [2, 0, 0.2], [4, 2, 0.2], [18, 1.6], [25.4, -4], [27.6, -14.6, 0.25], [21, -10.4], [12, -13.4], [3, -18.4], [-7, -19], [-15.6, -17.6]], true, 0.6);
  paint(c, K, P, {
    col: lighten(C.wood, 0.1), box: [-20.6, -19, 27.6, 2], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, gloss: 0.6, ao: 0.6, light: 1.25, far,
    detail: (g) => {
      g.strokeStyle = rgba(C.woodDark, 0.5); g.lineWidth = 0.6; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(-20, -2 - i * 2.6); g.bezierCurveTo(-4, -4 - i * 3, 8, -1 - i * 1.6, 27, -6 - i * 1.5); g.stroke(); }
      grime(g, [-22, -20, 28, 3], 0.5, 0.2, seed);
      g.strokeStyle = rgba(K.light.shadowCol, 0.7); g.lineWidth = 0.6; g.beginPath(); g.moveTo(15, 1); g.lineTo(18, -5); g.lineTo(17, -9); g.stroke();
    },
  });
  // where the foot goes
  const hole = ellipse(-9, -16.2, 8.6, 3.2, 0.03);
  paint(c, K, ellipse(-9, -16.2, 10, 4.2, 0.03), { col: lighten(C.wood, 0.2), box: [-19, -20.4, 1, -12], kind: 'flat', face: [0, -1], tex: MAT.woodAcross, ao: 0.2, far });
  c.fillStyle = '#231812'; c.fill(hole);
  // butter along the sole, running
  const B = spline([[-20.6, -4.6], [-10, -5.6], [0, -4.4], [12, -5.8], [24.6, -6.4], [24, -1], [20.6, 1, 0.3], [19, 6, 0.4], [16.6, 1.4, 0.3], [4, 2, 0.3], [0.4, 1], [-4, 1.6, 0.3], [-5.6, 5, 0.4], [-7.4, 1.6, 0.3], [-18, 3]], true, 0.6);
  paint(c, K, B, { col: GREASE, box: [-20.6, -6.4, 24.6, 6], kind: 'cyl', axis: 'x', gloss: 1.1, ao: 0.6, light: 1.4, far, over: (g) => { g.fillStyle = 'rgba(255,254,236,0.95)'; for (const [a, b, w] of [[-14, -2.6, 4], [8, -3, 5.4], [-1, -2.2, 1.6]]) { g.beginPath(); g.ellipse(a, b, w, 0.8, -0.04, 0, TAU); g.fill(); } } });
  c.restore();
};

/** Clogs, and the butter somebody has not owned up to. */
export function greasedclogs(c, K) {
  const C = K.pal;
  // the slick they stand on
  const slick = spline([[-29, 24], [-18, 20.6], [0, 22], [18, 20], [30, 23.4], [22, 28.6], [2, 27.4], [-16, 29.6]], true, 0.6);
  paint(c, K, slick, { col: GREASE, box: [-29, 20, 30, 29.6], kind: 'flat', face: [-0.3, -1], ao: 0.5, gloss: 0.7, shade: 0.8, over: (g) => { g.strokeStyle = 'rgba(255,252,226,0.9)'; g.lineWidth = 0.9; g.lineCap = 'round'; g.beginPath(); g.moveTo(-23, 23.4); g.quadraticCurveTo(-12, 21.4, -2, 23); g.moveTo(12, 25.6); g.lineTo(20, 25); g.stroke(); } });
  clog(c, K, -4, 7, 0.94, 0.55, 3);
  clog(c, K, 1.4, 21, 1.06, 0, 6);
}

/** For settling arguments from above. */
export function millstoneboots(c, K) {
  const C = K.pal;
  const one = (x, y, k, far, seed) => {
    c.save(); c.translate(x, y); c.scale(k, k);
    // the stone, on its flat: a rim, and the furrowed face round the boot
    const rim = new Path2D(); rim.moveTo(-17, 0); rim.lineTo(-17, 8); rim.bezierCurveTo(-17, 16.4, 27, 16.4, 27, 8); rim.lineTo(27, 0); rim.closePath();
    paint(c, K, rim, { col: C.stoneDark, box: [-17, 0, 27, 14.4], kind: 'cyl', axis: 'y', tex: MAT.stone, ao: 0.5, far, detail: (g) => { grime(g, [-18, 0, 28, 16], 0.8, 0.22, seed); g.globalAlpha = 0.7; g.fillStyle = pattern(g, 'lichen', 0.2, seed * 9, 2); g.fillRect(-18, 0, 46, 16); g.globalAlpha = 1; g.fillStyle = rgba(K.light.shadowCol, 0.7); g.beginPath(); g.moveTo(17, 11); g.lineTo(20.4, 6); g.lineTo(22, 11.6); g.fill(); } });
    paint(c, K, ellipse(5, 0, 22, 6.6), { col: C.stone, box: [-17, -6.6, 27, 6.6], kind: 'flat', face: [-0.2, -1], tex: MAT.stone, ao: 0.3, far, detail: (g) => { g.strokeStyle = rgba(K.light.shadowCol, 0.65); g.lineWidth = 0.9; for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU; g.beginPath(); g.moveTo(5 + Math.cos(a) * 9, Math.sin(a) * 2.6); g.lineTo(5 + Math.cos(a + 0.25) * 21, Math.sin(a + 0.25) * 6.2); g.stroke(); } } });
    c.save(); c.translate(0, 1.6); boot(c, K, far ? darken(C.leatherDark, 0.05) : mix(C.leatherDark, C.leather, 0.35), { far, seed, sole: false }); c.restore();
    // bolted on
    for (const [ax, ay, bx, by] of [[-9.4, -14, -10.6, 4.6], [14, -8.4, 16, 5]]) strap(c, K, poly([[ax - 1.9, ay], [ax + 1.9, ay - 0.4], [bx + 2.2, by + 5], [bx - 2, by + 5]]), [Math.min(ax, bx) - 2.2, ay - 0.4, Math.max(ax, bx) + 2.2, by + 5], { axis: 'y', rust: 1 });
    strap(c, K, poly([[-9.8, -16.6], [6.8, -17.6], [7.4, -13], [-9.4, -12]]), [-9.8, -17.6, 7.4, -12], { axis: 'y', rust: 1 });
    for (const [rx, ry] of [[-10.4, 7.4], [16, 7.6], [-6, -14.6], [3.4, -15.2]]) rivet(c, K, rx, ry, 1.15);
    c.restore();
  };
  one(-8.4, 7.4, 0.86, 0.55, 5);
  one(0, 14.4, 1.02, 0, 2);
}

// ---- cloaks ------------------------------------------------------------------------------------------------------

/**
 * A cloak hanging from its collar at (0, -24), hem points given, folds down it, and holes in it if it has any. The painters of whole cloaks take a `part`:
 * 'back' for what hangs behind whoever wears it, 'front' for what is over the shoulders; without one they paint it all.
 */
export function cloak(c, K, col, hem, o = {}) {
  const w = o.shoulder ?? 11;
  const pts = [[-7, -24.6], [0, -22.6], [7, -24.6], [w, -20], ...hem.map(([x, y, t]) => [x, y, t ?? 0.3]), [-w, -20]];
  const box = boxOf(hem);
  box[1] = -25;
  const P = spline(pts, true, 0.5);
  for (const [x, y, r] of o.holes || []) { P.moveTo(x + r, y); P.arc(x, y, r, 0, TAU, true); } // the other way round, which leaves them out
  paint(c, K, P, {
    col, box, kind: 'soft', tex: o.tex || MAT.wool, ao: 0.45, light: 1.1, shade: 0.9,
    detail: (g) => {
      if (o.under) o.under(g);
      // folds: they fan out from the collar and deepen toward the hem
      const n = o.folds ?? 6;
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) / n * 2 - 1;
        const x1 = u * w * 0.9; const x2 = u * (box[2] - box[0]) * 0.42 + (box[0] + box[2]) / 2;
        const P = new Path2D(); P.moveTo(x1, -21); P.quadraticCurveTo((x1 + x2) * 0.44, 2, x2, box[3] + 1);
        for (const [dx, colr, a, lw] of [[1.3, K.light.shadowCol, 0.18, 5], [0.7, K.light.shadowCol, 0.28, 2.6], [0, K.light.shadowCol, 0.3, 1], [-1.9, K.light.keyCol, 0.2, 2.4]]) { g.save(); g.translate(dx, 0); g.strokeStyle = rgba(colr, a); g.lineWidth = lw; g.stroke(P); g.restore(); }
      }
      if (o.detail) o.detail(g);
      const m = g.createLinearGradient(0, box[3] - 14, 0, box[3]); m.addColorStop(0, rgba(K.pal.soilDark, 0)); m.addColorStop(1, rgba(K.pal.soilDark, o.mud ?? 0.6)); g.fillStyle = m; g.fillRect(box[0], box[3] - 14, box[2] - box[0], 15);
      grime(g, box, o.grime ?? 0.5, 0.22, o.seed || 1);
    },
  });
  fray(c, K, hem.filter(([, y]) => y > box[3] - 8), o.fray || col, o.seed || 2);
}

/** Cut like a wing case, veins and all, and clasped with the reason why. */
export function grasshoppercape(c, K, part) {
  const C = K.pal;
  const green = '#7d9c44';
  const hem = [[17, -4], [23.4, 12], [26.4, 25], [21, 22.4], [15, 30], [8, 25], [0, 31], [-8, 25], [-15, 30], [-21, 22.4], [-26.4, 25], [-23.4, 12], [-17, -4]];
  if (part !== 'front') cloak(c, K, green, hem, {
    folds: 4, seed: 4, mud: 0.5,
    detail: (g) => { // the veins of a wing, stitched in
      g.lineCap = 'round';
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
        const x1 = s * (3 + i * 2.2); const x2 = s * (4 + i * 6.4);
        g.strokeStyle = rgba('#d3dc8a', 0.75); g.lineWidth = 0.7; g.beginPath(); g.moveTo(x1, -20); g.quadraticCurveTo(x1 + s * i * 1.4, 4, x2, 28); g.stroke();
        for (let k = 0; k < 6; k++) { const t = 0.3 + k * 0.12; const y = -20 + 48 * t; const xa = x1 + (x2 - x1) * t * t; g.lineWidth = 0.45; g.beginPath(); g.moveTo(xa, y); g.lineTo(xa + s * (2 + i * 0.9 + k * 0.5), y + 2.6); g.stroke(); }
      }
    },
  });
  if (part === 'back') return;
  // the collar, a leaf either side
  paint(c, K, spline([[-9, -25.4], [0, -21], [9, -25.4], [12.6, -20, 0.3], [0, -14.4], [-12.6, -20, 0.3]], true, 0.5), { col: darken(green, 0.25), box: [-12.6, -25.4, 12.6, -14.4], kind: 'soft', tex: MAT.wool, ao: 0.5 });
  leaf(c, K, -2, -18, Math.PI + 0.5, 12, '#90ab4c'); leaf(c, K, 2, -18, -0.5, 12, '#90ab4c');
  // the clasp: a brass grasshopper, about to
  c.save(); c.translate(0, -15);
  c.lineCap = 'round'; c.lineJoin = 'round';
  for (const s of [-1, 1]) for (const [lw, col] of [[2.2, darken(C.brass, 0.55)], [1.1, lighten(C.brass, 0.15)]]) { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.moveTo(s * 1.6, 2.4); c.lineTo(s * 9.4, -5.6); c.lineTo(s * 8, 8.4); c.lineTo(s * 10.6, 9.4); c.moveTo(s * 1.4, -1); c.lineTo(s * 4.4, 2.6); c.moveTo(s * 0.6, -4.6); c.quadraticCurveTo(s * 2, -8.4, s * 5.4, -9.4); c.stroke(); }
  paint(c, K, spline([[0, -6.4], [2.6, -4], [2.9, 1], [1.4, 8.6], [0, 10.4], [-1.4, 8.6], [-2.9, 1], [-2.6, -4]], true, 0.6), { col: C.brass, box: [-2.9, -6.4, 2.9, 10.4], kind: 'cyl', axis: 'y', tex: MAT.tin, gloss: 1, ao: 0.6, light: 1.4, detail: (g) => { g.strokeStyle = rgba(darken(C.brass, 0.6), 0.8); g.lineWidth = 0.5; for (let y = 1; y < 9; y += 1.7) { g.beginPath(); g.moveTo(-3, y); g.lineTo(3, y); g.stroke(); } g.beginPath(); g.moveTo(-3, -2.4); g.lineTo(3, -2.4); g.stroke(); } });
  for (const s of [-1, 1]) { c.fillStyle = '#2a2018'; c.beginPath(); c.arc(s * 1.9, -4.8, 0.9, 0, TAU); c.fill(); }
  c.restore();
}

/** Still on the line it was borrowed from. */
export function bedsheetcloak(c, K, part) {
  const C = K.pal;
  const hem = [[15, -10], [20, 8], [24, 27], [17, 24.6], [10, 29.6], [2, 26], [-6, 30], [-14, 25.4], [-23.6, 28], [-20, 8], [-15, -10]];
  if (!part) tube(c, K, [[-34, -22.4], [-12, -19.4], [12, -19.4], [34, -22.4]], () => 1.7, '#cdbb8e', { tex: MAT.linen, castK: 0.3 });
  if (part !== 'front') cloak(c, K, '#f1ead8', hem, {
    folds: 5, seed: 6, tex: MAT.linen, mud: 0.42, grime: 0.35, fray: '#efe7d2', shoulder: 13,
    under: (g) => { for (let i = -5; i < 6; i++) { g.strokeStyle = rgba(i % 2 ? '#6e95b4' : '#8fb0c6', 0.85); g.lineWidth = i % 2 ? 1.9 : 0.8; g.beginPath(); g.moveTo(i * 2.4, -26); g.quadraticCurveTo(i * 3, 2, i * 4.6, 32); g.stroke(); } },
  });
  // darned
  const patch = poly([[8.6, 6], [15.8, 4.8], [17, 12], [9.6, 13.4]]);
  if (part !== 'front') { paint(c, K, patch, { col: '#c98a74', box: [8.6, 4.8, 17, 13.4], kind: 'soft', tex: MAT.wool, ao: 0.3, detail: (g) => { g.fillStyle = 'rgba(248,236,214,0.8)'; for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(9.6 + (i % 3) * 2.8, 6.4 + Math.floor(i / 3) * 2.6, 0.7, 0, TAU); g.fill(); } } });
  stitches(c, patch, '#5a463a', 0.6, 1.1, 1); }
  if (part === 'back') return;
  // the hem of the turned-down top
  const top = new Path2D(); top.moveTo(-13, -21); top.quadraticCurveTo(0, -17.4, 13, -21); top.lineTo(14.4, -14.6); top.quadraticCurveTo(0, -10.4, -14.4, -14.6); top.closePath();
  paint(c, K, top, { col: '#f6f0e0', box: [-14.4, -21, 14.4, -11], kind: 'cyl', axis: 'x', tex: MAT.linen, ao: 0.4, shade: 0.7 });
  const st = new Path2D(); st.moveTo(-14, -15.6); st.quadraticCurveTo(0, -11.6, 14, -15.6); stitches(c, st, '#a89a80', 0.5, 1.2, 1);
  // two pegs
  for (const [x, rot] of [[-10.4, -0.05], [10.4, 0.07]]) {
    c.save(); c.translate(x, -21); c.rotate(rot);
    paint(c, K, poly([[-2.9, -7], [-0.5, -7.4], [-0.3, 8.6], [-2.4, 8]]), { col: C.wood, box: [-2.9, -7.4, -0.3, 8.6], kind: 'cyl', axis: 'y', tex: MAT.wood, ao: 0.4 });
    paint(c, K, poly([[2.9, -7], [0.5, -7.4], [0.3, 8.6], [2.4, 8]]), { col: C.wood, box: [0.3, -7.4, 2.9, 8.6], kind: 'cyl', axis: 'y', tex: MAT.wood, ao: 0.4 });
    c.strokeStyle = '#4a4a50'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-3, 0.4); c.lineTo(3, 0); c.stroke(); c.strokeStyle = '#b9bcc0'; c.lineWidth = 0.6; c.stroke();
    c.restore();
  }
}

/** Cut like the bird: a rust-red throat, a blue-black back, and two long tails that turn before you do. */
export function swallowtailcloak(c, K, part) {
  const C = K.pal;
  const blue = '#3c4f7c';
  const hem = [[16.6, -8], [20, 6], [25, 19], [29.4, 31, 0.1], [20, 25], [12, 16], [5.4, 9], [0, 12.6, 0.2], [-5.4, 9], [-12, 16], [-20, 25], [-29.4, 31, 0.1], [-25, 19], [-20, 6], [-16.6, -8]];
  // the pale lining, showing between the tails
  if (!part) paint(c, K, spline([[-13, 0], [13, 0], [18, 21, 0.3], [8, 16], [0, 21, 0.3], [-8, 16], [-18, 21, 0.3]], true, 0.5), { col: '#e6d9ba', box: [-18, 0, 18, 21], kind: 'soft', tex: MAT.linen, ao: 0.4, shade: 1.2, detail: (g) => grime(g, [-20, 0, 20, 22], 0.5, 0.2, 3) });
  if (part !== 'front') cloak(c, K, blue, hem, {
    folds: 5, seed: 8, mud: 0.35, shoulder: 12,
    detail: (g) => { // a gloss, as on feathers, and rows of cut cloth laid like them
      g.lineWidth = 0.7;
      for (let row = 0; row < 8; row++) for (let i = -9; i <= 9; i++) { const y = -8 + row * 4.6; const x = (i + (row % 2) * 0.5) * 4.4; g.strokeStyle = rgba('#1c2544', 0.6); g.beginPath(); g.arc(x, y + Math.abs(x) * 0.16, 2.3, 0.25, Math.PI - 0.25); g.stroke(); g.strokeStyle = rgba('#93a8dc', 0.28); g.beginPath(); g.arc(x, y - 0.8 + Math.abs(x) * 0.16, 2.3, 0.5, Math.PI - 0.5); g.stroke(); }
    },
  });
  if (part === 'back') return;
  // the throat
  paint(c, K, spline([[-10, -25.4], [0, -21.6], [10, -25.4], [15, -17.4, 0.3], [8, -10], [0, -7.4], [-8, -10], [-15, -17.4, 0.3]], true, 0.55), { col: '#a64a2c', box: [-15, -25.4, 15, -7.4], kind: 'ball', tex: MAT.wool, ao: 0.6, light: 1.2, detail: (g) => { fold(g, K, [[-10, -20], [-4, -14], [0, -10]], 0.7, 0.6); fold(g, K, [[10, -20], [5, -14], [1, -10]], 0.7, 0.6); grime(g, [-16, -26, 16, -7], 0.5, 0.2, 2); } });
  c.fillStyle = 'rgba(22,14,18,0.8)'; c.beginPath(); c.ellipse(0, -23.6, 6, 1.9, 0, 0, TAU); c.fill();
  // held shut with a button and good intentions
  thread(c, K, [[-6, -14], [0, -12.6], [6, -14.4]], '#d9c48e', 1, true);
  rivet(c, K, 0, -12.8, 2.5, C.brass);
}
