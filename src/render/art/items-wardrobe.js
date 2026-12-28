// More of what a hero puts on: three helms, three coats of a kind, three pairs of boots and three cloaks. The first ones,
// and the parts shared here, are in items-worn.js.

import { rng } from './rand.js';
import { rgba, mix, darken, lighten } from './color.js';
import { MAT, pattern } from './tex.js';
import { paint, poly, ellipse, rrect, spline, fold, glow } from './paint.js';
import { FONT, bee, grime, leaf, paperTag, rivet, rust, strap, thread, tube } from './items-parts.js';
import { SLEEVE, boot, cloak, fray, right, stitches } from './items-worn.js';

const TAU = Math.PI * 2;

/** A quill from (0, 0) along x, `l` long, its barbs `w` to each side. */
function plume(c, K, x, y, rot, l, w, col, o = {}) {
  c.save(); c.translate(x, y); c.rotate(rot);
  const P = spline([[0, 0], [l * 0.2, -w * 0.8], [l * 0.6, -w], [l * 0.92, -w * 0.55], [l, 0.6, 0.3], [l * 0.85, w * 0.7], [l * 0.5, w], [l * 0.18, w * 0.6]], true, 0.6);
  paint(c, K, P, {
    col, box: [0, -w, l, w], kind: 'cyl', axis: 'x', tex: MAT.feather, ao: 0.4, light: 1.2, far: o.far, castK: o.castK,
    detail: (g) => {
      g.strokeStyle = rgba(darken(col, 0.45), 0.45); g.lineWidth = 0.4;
      for (let u = 1; u < l; u += 1.5) { g.beginPath(); g.moveTo(u, 0); g.lineTo(u + w * 0.5, -w); g.moveTo(u, 0); g.lineTo(u + w * 0.5, w); g.stroke(); }
      g.strokeStyle = rgba(lighten(col, 0.4), 0.9); g.lineWidth = 0.7; g.beginPath(); g.moveTo(0, 0); g.lineTo(l * 0.96, 0.4); g.stroke();
      if (o.tip) { const t = g.createLinearGradient(l * 0.55, 0, l * 0.8, 0); t.addColorStop(0, rgba(o.tip, 0)); t.addColorStop(1, rgba(o.tip, 0.95)); g.fillStyle = t; g.fillRect(l * 0.5, -w * 1.1, l * 0.6, w * 2.2); }
    },
  });
  c.restore();
}

// ---- helms -------------------------------------------------------------------------------------------------------

/** One careful owner, up to a point. The point went in at the front. */
export function duellistshat(c, K) {
  const C = K.pal;
  const felt = '#5b4a45';
  plume(c, K, 8, -8, -2.62, 31, 6.4, '#efe4cb'); plume(c, K, 11, -7, -2.9, 27, 5.4, '#d9b98c');
  // the brim, turned up on one side
  const brim = spline([[-30, 9], [-22, 3], [-8, 4], [8, 3], [21, -3], [30, -9, 0.4], [31, -1], [22, 13], [2, 19.4], [-18, 17.4]], true, 0.6);
  paint(c, K, brim, { col: felt, box: [-30, -9, 31, 19.4], kind: 'soft', tex: MAT.wool, ao: 0.5, light: 1.3, detail: (g) => { fold(g, K, [[-24, 10], [-8, 13.4], [12, 11], [26, 0]], 0.9, 0.6); grime(g, [-31, -10, 32, 20], 0.6, 0.2, 4); } });
  const edge = new Path2D(); edge.moveTo(-28.6, 9.6); edge.quadraticCurveTo(-16, 19, 2, 18); edge.quadraticCurveTo(22, 14, 29.6, -2); stitches(c, edge, rgba('#d9c08c', 0.7), 0.6, 1.5, 1.2);
  const crown = spline([[-15, 8], [-16.4, -4], [-13, -15, 0.4], [-5, -14, 0.5], [2, -17.4], [11, -15.4, 0.4], [16, -4], [16, 6], [2, 11]], true, 0.6);
  paint(c, K, crown, { col: lighten(felt, 0.05), box: [-16.4, -17.4, 16, 11], kind: 'cyl', axis: 'y', tex: MAT.wool, ao: 0.6, light: 1.3, detail: (g) => { fold(g, K, [[-5, -14], [-3.4, -8], [-4, -3]], 0.9, 0.7); fold(g, K, [[11, -14], [8, -9], [9, -4]], 0.7, 0.5); grime(g, [-17, -18, 17, 12], 0.5, 0.2, 7); } });
  const band = new Path2D(); band.moveTo(-16, 1); band.quadraticCurveTo(0, 6.4, 16.4, -0.6); band.lineTo(16.2, 6); band.quadraticCurveTo(0, 13.6, -15.2, 8); band.closePath();
  paint(c, K, band, { col: C.woolRed, box: [-16, -0.6, 16.4, 12], kind: 'cyl', axis: 'y', tex: MAT.linen, ao: 0.4 });
  paint(c, K, rrect(6.4, 1.4, 7, 7.2, 1), { col: C.brass, box: [6.4, 1.4, 13.4, 8.6], kind: 'ball', tex: MAT.tin, gloss: 1, ao: 0.6 }); c.fillStyle = '#5a2a20'; c.beginPath(); c.roundRect(8.2, 3.2, 3.4, 3.6, 0.5); c.fill();
  // the point
  c.save(); c.translate(-6.4, -6.4); c.rotate(-0.25);
  c.fillStyle = '#140f12'; c.beginPath(); c.ellipse(0, 0, 3.9, 1.5, 0, 0, TAU); c.fill();
  c.strokeStyle = rgba('#a98e7a', 0.9); c.lineWidth = 0.8; c.beginPath(); c.ellipse(0, 0.3, 4.2, 1.8, 0, 0.1, Math.PI - 0.1); c.stroke();
  c.lineWidth = 0.4; c.strokeStyle = rgba('#a98e7a', 0.8); for (const x of [-3, -1, 1.6, 3]) { c.beginPath(); c.moveTo(x, 1.2); c.lineTo(x + 0.6, 3.6); c.stroke(); }
  c.restore();
}

/** Tissue paper, plum, one size. There has been gravy. `worn`: there is a head in it. */
export function papercrown(c, K, worn) {
  const col = '#a8486a';
  const pts = [[-26, 2], [-25, -15], [-17, -4], [-11, -23], [-3, -5.4], [2, -26], [8, -5.4], [14, -21.6], [18.4, -6.4], [22, -11.4], [25, -16], [26, 0]];
  // the inside of the back of it
  const back = pts.map(([x, y]) => [x * 0.94 + 3, y * 0.8 - 4]);
  if (!worn) paint(c, K, poly([...back, [24, 8], [-22, 8]]), { col: darken(col, 0.3), box: [-22, -26, 28, 8], kind: 'cyl', axis: 'y', tex: MAT.linen, ao: 0.4 });
  const front = new Path2D(); pts.forEach(([x, y], i) => (i ? front.lineTo(x, y) : front.moveTo(x, y))); front.lineTo(24.4, 15); front.quadraticCurveTo(0, 26, -24.6, 15.4); front.closePath();
  const box = [-26, -26, 26, 21];
  paint(c, K, front, {
    col, box, kind: 'cyl', axis: 'y', ao: 0.35, light: 1.5, shade: 0.8, tex: [['mottle', 0.3, 'overlay', 0.4], ['grain', 0.1, 'overlay', 0.4]],
    detail: (g) => {
      // it came folded, and remembers
      for (const x of [-18, -9, 0, 9, 18]) { g.strokeStyle = rgba('#5a1c38', 0.6); g.lineWidth = 0.7; g.beginPath(); g.moveTo(x, -28); g.lineTo(x * 0.96, 24); g.stroke(); g.strokeStyle = 'rgba(255,214,226,0.55)'; g.beginPath(); g.moveTo(x + 0.9, -28); g.lineTo(x * 0.96 + 0.9, 24); g.stroke(); }
      const r = rng(8); g.lineWidth = 0.4; for (let i = 0; i < 34; i++) { const x = -26 + r() * 50; const y = -14 + r() * 32; g.strokeStyle = r() < 0.5 ? 'rgba(255,220,232,0.4)' : 'rgba(80,20,48,0.4)'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 9, y + (r() - 0.5) * 7); g.stroke(); }
      g.strokeStyle = 'rgba(110,62,20,0.55)'; g.lineWidth = 1.6; g.beginPath(); g.arc(13, 9, 5.4, 0.4, 5.6); g.stroke(); g.fillStyle = 'rgba(110,62,20,0.4)'; g.beginPath(); g.ellipse(-13, 13, 3.4, 1.8, 0.2, 0, TAU); g.fill();
    },
    over: (g) => { g.strokeStyle = 'rgba(255,232,240,0.6)'; g.lineWidth = 0.7; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); },
  });
  // the join, and the corner that went
  paint(c, K, poly([[-23, -3], [-18.6, -1.4], [-18.4, 17.4], [-22.8, 16.2]]), { col: '#e7dcc0', box: [-23, -3, -18.4, 17.4], kind: 'flat', face: [-0.4, -0.4], tex: MAT.linen, ao: 0.2, castK: 0.4 });
  if (!worn) { c.save(); c.translate(17, 24); c.rotate(0.6); paint(c, K, poly([[-4, -1.6], [2.4, -3], [4, 2], [-1, 2.8]]), { col, box: [-4, -3, 4, 2.8], kind: 'flat', face: [0, -1], ao: 0.3, light: 1.3 }); c.restore(); }
}

/** A straw hat, a yard of net, and the reason for both, on the wrong side of it. */
export function beekeepersveil(c, K) {
  const C = K.pal;
  const straw = '#d8b364';
  // the net: what is behind it shows through
  const net = spline([[-20, -8], [-23, 6], [-21, 20], [-15, 28.6], [-5, 26.4], [5, 29.4], [15, 26], [21, 19], [23, 6], [20, -8]], true, 0.5);
  c.save(); c.fillStyle = 'rgba(30,26,34,0.62)'; c.fill(net); c.clip(net);
  c.strokeStyle = 'rgba(12,10,16,0.75)'; c.lineWidth = 0.42; c.beginPath(); for (let i = -30; i < 60; i += 2.1) { c.moveTo(i - 30, -10); c.lineTo(i + 12, 32); c.moveTo(i, -10); c.lineTo(i - 42, 32); } c.stroke();
  c.strokeStyle = 'rgba(226,222,212,0.2)'; c.lineWidth = 0.3; c.translate(0.4, 0.4); c.stroke(); c.translate(-0.4, -0.4);
  for (const x of [-15, -6, 5, 14]) fold(c, K, [[x * 0.9, -8], [x * 1.1, 8], [x * 1.2, 28]], 1.2, 0.5);
  const lit = c.createLinearGradient(-23, 0, 8, 0); lit.addColorStop(0, 'rgba(255,240,206,0.35)'); lit.addColorStop(1, 'rgba(255,240,206,0)'); c.fillStyle = lit; c.fillRect(-24, -10, 48, 42);
  c.restore();
  for (const [x, y, a, s] of [[-7, 4, -0.5, 1.35], [6, 12, 2.5, 1.4], [-10, 17, 0.9, 1.25], [12, 2, -2.2, 1.2]]) bee(c, x, y, a, s);
  tube(c, K, [[-15.4, 25.6], [-5, 23.8], [5, 26.4], [15.4, 23.4]], () => 1.9, C.linen, { tex: MAT.linen }); tube(c, K, [[4, 26], [9, 29], [8, 33]], () => 1.5, C.linen, { tex: MAT.linen });
  // the hat
  const weave = (g, y0, y1, bow) => { g.lineWidth = 0.7; for (let y = y0; y < y1; y += 1.9) { g.strokeStyle = 'rgba(110,74,26,0.55)'; g.beginPath(); g.moveTo(-32, y); g.quadraticCurveTo(0, y + bow, 32, y); g.stroke(); } g.strokeStyle = 'rgba(255,236,180,0.4)'; g.lineWidth = 0.6; for (let x = -30; x < 32; x += 2.6) { g.beginPath(); g.moveTo(x, y0); g.lineTo(x + 2, y1 + 4); g.stroke(); } };
  paint(c, K, spline([[-31, -8], [-20, -13.4], [0, -15], [20, -13.4], [31, -8, 0.5], [20, -3], [0, -1.4], [-20, -3]], true, 0.6), { col: straw, box: [-31, -15, 31, -1.4], kind: 'flat', face: [-0.4, -1], tex: MAT.linen, ao: 0.5, detail: (g) => { weave(g, -16, 0, 4); grime(g, [-32, -16, 32, 0], 0.5, 0.2, 3); } });
  paint(c, K, spline([[-14.6, -10], [-13.6, -21], [-7, -26.4], [7, -26.4], [13.6, -21], [14.6, -10], [0, -6.4]], true, 0.6), { col: straw, box: [-14.6, -26.4, 14.6, -6.4], kind: 'ball', tex: MAT.linen, ao: 0.6, light: 1.2, detail: (g) => { weave(g, -28, -6, 4); grime(g, [-15, -27, 15, -6], 0.4, 0.2, 6); } });
  const band = new Path2D(); band.moveTo(-14.8, -14); band.quadraticCurveTo(0, -9, 14.8, -14); band.lineTo(14.8, -9.6); band.quadraticCurveTo(0, -4.6, -14.8, -9.6); band.closePath();
  paint(c, K, band, { col: '#5f7a94', box: [-14.8, -14, 14.8, -6], kind: 'cyl', axis: 'y', tex: MAT.linen, ao: 0.4 });
  bee(c, 25, -20, 2.7, 1.3); // one that has been let out
}

// ---- coats -------------------------------------------------------------------------------------------------------

/** Velvet, stuffed with bran, and put to its ordinary use. */
export function pincushionvest(c, K) {
  const C = K.pal;
  const red = '#a8382c';
  const lobe = (P, box, seed, cx) => paint(c, K, P, {
    col: red, box, kind: 'soft', tex: MAT.wool, ao: 0.7, light: 1.25,
    detail: (g) => { for (const y of [-14, -4, 7, 17]) for (const k of [-0.5, 0.5]) fold(g, K, [[cx, y - 5], [cx + k * 18, y + 1], [cx + k * 22, y + 7]], 0.9, 0.5); grime(g, box, 0.5, 0.2, seed); },
  });
  // seen down the arms and the neck: the lining
  paint(c, K, spline([[-10, -24], [0, -19], [10, -24], [13, -14], [0, -8], [-13, -14]], true, 0.5), { col: '#cbb589', box: [-13, -24, 13, -8], kind: 'soft', tex: MAT.linen, ao: 0.6, shade: 1.4 });
  lobe(spline([[-17, -23, 0.3], [-9, -25.4, 0.3], [-4.6, -14], [-0.4, -7, 0.3], [0, 27, 0.3], [-8, 29], [-17.4, 26, 0.4], [-18.6, 8], [-15.4, -6], [-20.6, -14, 0.4]], true, 0.5), [-20.6, -25.4, 0, 29], 2, -10);
  lobe(spline([[17, -23, 0.3], [9, -25.4, 0.3], [4.6, -14], [0.4, -7, 0.3], [0, 27, 0.3], [8, 29], [17.4, 26, 0.4], [18.6, 8], [15.4, -6], [20.6, -14, 0.4]], true, 0.5), [0, -25.4, 20.6, 29], 5, 10);
  // green felt leaves at the neck, as on the ones shaped like a tomato
  for (const [x, y, a] of [[-12, -22, 0.7], [-7, -17, 1.1], [12, -22, 2.45], [7, -17, 2.05]]) leaf(c, K, x, y, a, 10, '#5d7a3c');
  const seam = new Path2D(); seam.moveTo(0, -7); seam.lineTo(0, 27); stitches(c, seam, rgba('#f0dcae', 0.85), 0.8, 1.6, 1.4);
  // a tape measure, for the shoulders
  tube(c, K, [[-15, -24], [-13, -10], [-15.6, 6], [-13, 17]], () => 3.2, '#e8d9a0', { tex: MAT.linen, over: (g, line) => { g.strokeStyle = 'rgba(40,28,20,0.8)'; g.lineWidth = 0.45; line.forEach(([x, y], i) => { if (i % 2) { g.beginPath(); g.moveTo(x - 1.7, y); g.lineTo(x + (i % 4 === 1 ? 1.4 : -0.2), y); g.stroke(); } }); } });
  // pins, all of them the wrong way round
  const heads = ['#e9e2cf', '#3f7a86', '#e6b84c', '#2c2430', '#e9e2cf', '#7a3a5a'];
  const r = rng(41);
  for (const [x, y, a] of [[-18, 2, -2.9], [-19, 14, 3], [-17, -16, -2.5], [18, 3, -0.2], [18.6, 15, 0.12], [17, -16, -0.6], [-8, -2, -2.2], [8, 0, -0.9], [-7, 12, -2.6], [9, 13, -0.5], [-5, 22, -2.3], [6, 24, -0.8], [11, -12, -1.1]]) {
    const l = 8.4 + r() * 3.6; const x2 = x + Math.cos(a) * l; const y2 = y + Math.sin(a) * l;
    thread(c, K, [[x, y], [x2, y2]], '#dfe3e6', 0.75);
    c.fillStyle = '#ffffff'; c.beginPath(); c.arc(x2, y2, 0.45, 0, TAU); c.fill();
    const h = heads[Math.floor(r() * heads.length)];
    paint(c, K, ellipse(x, y, 1.9, 1.9), { col: h, box: [x - 1.9, y - 1.9, x + 1.9, y + 1.9], kind: 'ball', gloss: 1, ao: 0.6, light: 1.5 });
  }
}

/** Black, with a daisy. The lining is nobody's business. `worn`: without its sleeves. */
export function undertakerscoat(c, K, worn) {
  const C = K.pal;
  const black = '#3a3644';
  const cloth = (P, box, seed, more) => paint(c, K, P, { col: black, box, kind: 'soft', tex: MAT.wool, ao: 0.55, light: 1.5, detail: (g) => { if (more) more(g); grime(g, box, 0.35, 0.2, seed); } });
  // the lining, which is cheerful
  paint(c, K, poly([[-10, 2], [10, 2], [13, 27], [-13, 27]]), { col: '#d9973c', box: [-13, 2, 13, 27], kind: 'cyl', axis: 'y', tex: MAT.linen, ao: 0.6, detail: (g) => { g.fillStyle = 'rgba(168,56,42,0.85)'; for (let i = 0; i < 40; i++) { g.beginPath(); g.arc(-12 + (i % 6) * 5 + (Math.floor(i / 6) % 2) * 2.4, 4 + Math.floor(i / 6) * 4, 1, 0, TAU); g.fill(); } } });
  if (!worn) cloth(spline(SLEEVE.map((p) => [...p, 0.35]), true, 0.4), [-28.4, -22, -11, 9.6], 2, (g) => fold(g, K, [[-16, -16], [-22, -4], [-24, 6]], 0.9, 0.5));
  if (!worn) cloth(spline(right(SLEEVE).map((p) => [...p, 0.35]), true, 0.4), [11, -22, 28.4, 9.6], 3, (g) => fold(g, K, [[16, -16], [22, -4], [24, 6]], 0.9, 0.5));
  for (const s of [-1, 1]) { // white cuffs, and a tail each side
    if (!worn) paint(c, K, s < 0 ? poly([[-29, 6], [-18.6, 9.4], [-19.2, 12], [-29.6, 8.8]]) : poly([[29, 6], [18.6, 9.4], [19.2, 12], [29.6, 8.8]]), { col: '#efe7d2', box: s < 0 ? [-29.6, 6, -18.6, 12] : [18.6, 6, 29.6, 12], kind: 'flat', face: [0, -0.4], tex: MAT.linen, ao: 0.3 });
    cloth(poly([[s * 13, -23], [s * 5, -25], [s * 1.4, -4], [s * 3, 10], [s * 9, 30], [s * 20, 28.6], [s * 15.4, 8], [s * 14, -6]]), s < 0 ? [-20, -25, -1.4, 30] : [1.4, -25, 20, 30], 5 + s, (g) => { fold(g, K, [[s * 13, 6], [s * 13, 18], [s * 16, 29]], 1, 0.6); fold(g, K, [[s * 8, 8], [s * 8, 18], [s * 11, 29]], 0.8, 0.5); });
  }
  paint(c, K, poly([[-5, -24], [5, -24], [2.4, -5], [-2.4, -5]]), { col: '#efe7d2', box: [-5, -24, 5, -5], kind: 'flat', face: [-0.2, -0.3], tex: MAT.linen, ao: 0.5 }); // a clean shirt front, all of six inches of it
  paint(c, K, poly([[0, -21.4], [-4.4, -24], [-4, -18.6], [0, -20.4], [4, -18.6], [4.4, -24]]), { col: black, box: [-4.4, -24, 4.4, -18.6], kind: 'soft', light: 1.6, ao: 0.4 });
  for (const s of [-1, 1]) paint(c, K, poly([[s * 6, -25.4], [s * 12.4, -18], [s * 8.4, -15], [s * 10, -12], [s * 1.6, -2.4], [s * 3.4, -20]]), { col: '#4a4656', box: s < 0 ? [-12.4, -25.4, -1.6, -2.4] : [1.6, -25.4, 12.4, -2.4], kind: 'flat', face: [s * 0.3, -0.6], gloss: 0.5, light: 1.7, ao: 0.4, tex: MAT.linen });
  for (const [x, y] of [[-3.4, 1], [3.6, 1], [-4.2, 6], [4.4, 6]]) rivet(c, K, x, y, 1.3, '#6d6a78');
  // the daisy
  c.save(); c.translate(9.4, -13.6);
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; c.save(); c.rotate(a); paint(c, K, ellipse(3.6, 0, 2.7, 1.35), { col: '#fbf6e8', box: [0.9, -1.35, 6.3, 1.35], kind: 'soft', ao: 0.3, castK: 0.5 }); c.restore(); }
  paint(c, K, ellipse(0, 0, 2, 2), { col: '#eab33a', box: [-2, -2, 2, 2], kind: 'ball', ao: 0.5, light: 1.5 });
  c.restore();
  leaf(c, K, 12, -10, 0.9, 6, '#6f8f3e');
}

/**
 * With braces. Not everybody has moved out. `worn`: somebody has moved in, so the dark inside does not show; nor does the
 * name, which would be back to front half the time.
 */
export function herringbarrel(c, K, worn) {
  const C = K.pal;
  // whoever has not
  c.save(); c.translate(7.4, -17); c.rotate(-1.15);
  const fish = '#8fa9b4';
  paint(c, K, spline([[-4, -4.2], [6, -3.2], [12, -1.4], [15, 0], [12, 1.6], [6, 3.4], [-4, 4.2]], true, 0.6), { col: fish, box: [-4, -4.2, 15, 4.2], kind: 'cyl', axis: 'x', gloss: 1, ao: 0.6, light: 1.4, tex: [['mottle', 0.15, 'overlay', 0.5]] });
  paint(c, K, poly([[13.6, 0], [21.4, -6], [19, 0], [21.8, 5.4]]), { col: darken(fish, 0.2), box: [13.6, -6, 21.8, 5.4], kind: 'flat', face: [0, -0.8], ao: 0.4, detail: (g) => { g.strokeStyle = 'rgba(30,40,50,0.5)'; g.lineWidth = 0.4; for (const y of [-4, -2, 0, 2, 4]) { g.beginPath(); g.moveTo(14, 0); g.lineTo(22, y * 1.4); g.stroke(); } } });
  c.restore();
  // the braces, crossing behind and coming over the top
  for (const s of [-1, 1]) tube(c, K, [[s * 11, -10], [s * 11.4, -22], [s * 7, -28.4], [s * -2, -24]], () => 4, '#8c3a30', { tex: MAT.linen });
  const wide = (y) => 15.6 + 4.6 * (1 - ((y - 5) / 21) ** 2);
  if (!worn) { c.fillStyle = '#1d1512'; c.beginPath(); c.ellipse(0, -15.6, 14.6, 4.6, 0, 0, TAU); c.fill(); }
  if (!worn) { c.strokeStyle = lighten(C.woodOld, 0.1); c.lineWidth = 1.6; c.beginPath(); c.ellipse(0, -15.6, 15, 4.8, 0, Math.PI, TAU); c.stroke(); }
  const body = new Path2D(); body.moveTo(-15.6, -16); body.quadraticCurveTo(-25, 5, -15.6, 27); body.quadraticCurveTo(0, 32, 15.6, 27); body.quadraticCurveTo(25, 5, 15.6, -16); body.quadraticCurveTo(0, -9.4, -15.6, -16); body.closePath();
  paint(c, K, body, {
    col: mix(C.woodOld, '#9a8a74', 0.4), box: [-20.2, -16, 20.2, 30], kind: 'cyl', axis: 'y', tex: MAT.wood, ao: 0.5,
    detail: (g) => {
      g.lineWidth = 0.7; for (let i = -3; i <= 3; i++) { const x = i * 5.6; g.strokeStyle = rgba(K.light.shadowCol, 0.75); g.beginPath(); g.moveTo(x * 0.78, -17); g.quadraticCurveTo(x * 1.24, 5, x * 0.78, 31); g.stroke(); }
      grime(g, [-21, -18, 21, 32], 0.8, 0.22, 6);
      g.font = `900 7.4px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(38,44,56,0.85)'; if (!worn) g.fillText('HERRING', 0, 5.4);
      g.lineWidth = 1; g.strokeStyle = 'rgba(38,44,56,0.8)'; g.beginPath(); g.moveTo(-7, 14.4); g.quadraticCurveTo(0, 10.4, 7, 14.4); g.quadraticCurveTo(0, 18.4, -7, 14.4); g.moveTo(-7, 14.4); g.lineTo(-10.4, 11.8); g.moveTo(-7, 14.4); g.lineTo(-10.4, 17); g.stroke();
      const s = g.createLinearGradient(0, 30, 0, 14); s.addColorStop(0, 'rgba(60,84,60,0.55)'); s.addColorStop(1, 'rgba(60,84,60,0)'); g.fillStyle = s; g.fillRect(-21, 14, 42, 18); // damp
    },
  });
  for (const y of [-9.6, 21.6]) { const h = wide(y) * 1.0; const H = new Path2D(); H.moveTo(-h, y - 1.8); H.quadraticCurveTo(0, y + 5, h, y - 1.8); H.lineTo(h, y + 1.8); H.quadraticCurveTo(0, y + 8.6, -h, y + 1.8); H.closePath(); strap(c, K, H, [-h, y - 2, h, y + 6], { axis: 'y', rust: 1 }); }
  for (const s of [-1, 1]) { paint(c, K, rrect(s * 11 - 2.6, -11, 5.2, 9, 1), { col: C.leather, box: [s * 11 - 2.6, -11, s * 11 + 2.6, -2], kind: 'soft', tex: MAT.leather, ao: 0.5 }); rivet(c, K, s * 11, -4.6, 1.5, C.brass); }
}

// ---- boots -------------------------------------------------------------------------------------------------------

/** One buckled shoe from the side, toe to the right, its sole on y = 3. */
export const shoe = (c, K, x, y, rot, k, far, seed) => {
  const C = K.pal;
  c.save(); c.translate(x, y); c.rotate(rot); c.scale(k, k);
  const P = spline([[-19, -14, 0.3], [-19.4, -4], [-18, 1, 0.3], [21, 1, 0.3], [25.6, -2.6], [22, -8.4], [11, -11.4], [3, -17.4, 0.3], [-4, -14], [-12, -16.4, 0.3]], true, 0.6);
  c.fillStyle = '#1b1412'; c.beginPath(); c.ellipse(-8, -14.6, 10.6, 3, 0.03, 0, TAU); c.fill();
  paint(c, K, P, {
    col: far ? '#4a3a3a' : '#5a4442', box: [-19.4, -17.4, 25.6, 1], kind: 'soft', tex: MAT.leather, gloss: 0.6, ao: 0.6, light: 1.35, far,
    detail: (g) => {
      fold(g, K, [[8, -11], [11, -6], [10, 0]], 0.8, 0.7); fold(g, K, [[12, -10.6], [15, -6], [14, 0]], 0.7, 0.5); grime(g, [-20, -18, 26, 2], 0.6, 0.2, seed);
      const m = g.createLinearGradient(0, -6, 0, 1); m.addColorStop(0, rgba(C.soil, 0)); m.addColorStop(1, rgba(C.soil, 0.9)); g.fillStyle = m; g.fillRect(-20, -6, 46, 8);
    },
  });
  paint(c, K, poly([[-19.4, 0], [24, 0], [22.4, 3], [-8, 2.6], [-8.6, 5.4], [-19, 5.4]]), { col: C.leatherDark, box: [-19.4, 0, 24, 5.4], kind: 'cyl', axis: 'x', tex: MAT.leather, ao: 0.4, far });
  // a buckle that is not silver
  paint(c, K, poly([[-3, -17.6], [6, -18.6], [9, -10], [0, -9.4]]), { col: darken('#5a4442', 0.2), box: [-3, -18.6, 9, -9.4], kind: 'soft', tex: MAT.leather, ao: 0.4, far });
  paint(c, K, rrect(-0.6, -16.6, 7.4, 6.4, 1.2), { col: C.tin, box: [-0.6, -16.6, 6.8, -10.2], kind: 'ball', tex: MAT.tin, gloss: 1, ao: 0.6, light: 1.4, far, detail: (g) => rust(g, [-1, -17, 7, -10], 0.6, 0.14, seed) }); c.fillStyle = '#33272a'; c.beginPath(); c.roundRect(1.4, -14.8, 3.4, 2.9, 0.6); c.fill();
  // a toe has got out
  if (!far) { c.fillStyle = '#1b1412'; c.beginPath(); c.ellipse(20.4, -4.4, 3.5, 2.6, 0.4, 0, TAU); c.fill(); paint(c, K, ellipse(21, -4.2, 2.6, 2), { col: C.skin, box: [18.4, -6.2, 23.6, -2.2], kind: 'ball', tex: MAT.skin, ao: 0.5, light: 1.3 }); }
  c.restore();
};

/** Bought on credit. Resoled on credit. Seldom in the same street for long. */
export function debtorsshoes(c, K) {
  const C = K.pal;
  // the street behind, going by
  c.strokeStyle = 'rgba(255,246,222,0.6)'; c.lineCap = 'round'; for (const [x, y, l, w] of [[-31, -13, 13, 1], [-33, -5, 9, 0.7], [-32, 8, 12, 1], [-34, 16, 15, 0.8], [-30, 22, 9, 0.6]]) { c.lineWidth = w; c.beginPath(); c.moveTo(x, y); c.lineTo(x + l, y); c.stroke(); }
  shoe(c, K, 3, -4, -0.36, 0.94, 0.5, 3);
  shoe(c, K, 3.4, 20, 0.05, 1.04, 0, 7);
  // what the hurry is about
  c.save(); c.translate(-18.6, 23); c.rotate(-0.24); paint(c, K, poly([[-7, -5.4], [6.4, -4.6], [7, 5], [-6.4, 5.4]]), { col: C.paper, box: [-7, -5.4, 7, 5.4], kind: 'flat', face: [-0.3, -0.7], tex: MAT.linen, ao: 0.2, detail: (g) => { g.fillStyle = 'rgba(152,40,30,0.95)'; g.font = `900 6.6px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('DUE', 0, 0.6); } }); c.restore();
}

const plum = '#7d4a78';
/** One slipper from the side, toe to the right, its sole on y = 4. */
export const slipper = (c, K, seed) => {
  const C = K.pal;
  paint(c, K, poly([[-20, 1], [22, 1], [20, 4], [-18, 4]]), { col: C.leatherDark, box: [-20, 1, 22, 4], kind: 'cyl', axis: 'x', tex: MAT.leather, ao: 0.4 });
  paint(c, K, spline([[-19, -8], [-8, -10.6], [4, -10], [6, 0, 0.3], [-19, 2, 0.3]], true, 0.6), { col: darken(plum, 0.25), box: [-19, -10.6, 6, 2], kind: 'soft', tex: MAT.wool, ao: 0.6 });
  paint(c, K, spline([[-3, -10], [2, -18, 0.4], [10, -17], [20, -9], [24.6, -2], [22, 2, 0.3], [-2, 2, 0.3]], true, 0.6), {
    col: plum, box: [-3, -18, 24.6, 2], kind: 'ball', tex: MAT.wool, ao: 0.6, light: 1.35, gloss: 0.2,
    detail: (g) => { fold(g, K, [[4, -14], [9, -7], [8, 1]], 0.7, 0.4); grime(g, [-4, -19, 25, 3], 0.4, 0.2, seed); g.font = `900 9px ${FONT}`; g.textAlign = 'center'; g.fillStyle = '#e8c15a'; g.save(); g.rotate(0.35); g.fillText('L', 9.6, -8.4); g.restore(); },
  });
  // fleece round the opening
  const r = rng(seed); for (let i = 0; i < 15; i++) { const t = i / 14; const x = -20 + t * 24; const y = -8.6 - Math.sin(t * Math.PI) * 2.6 - (t > 0.72 ? (t - 0.72) * 30 : 0); const q = 2.6 + r() * 0.9; paint(c, K, ellipse(x, y, q, q * 0.9), { col: '#efe6d0', box: [x - q, y - q, x + q, y + q], kind: 'ball', tex: MAT.wool, ao: 0.4, castK: 0.4 }); }
};

/** Two left slippers. One of them is over there. */
export function absentslippers(c, K) {
  const C = K.pal;
  // the one that has gone: what is left is the shape, and some of the sparkle
  c.save(); c.translate(7, -9); c.rotate(-0.1);
  c.save(); c.globalAlpha = 0.34; slipper(c, K, 3); c.restore();
  c.strokeStyle = 'rgba(255,248,226,0.85)'; c.lineWidth = 0.9; c.setLineDash([2.4, 2]); c.stroke(spline([[-22, -9], [-8, -13.4], [2, -20, 0.4], [12, -18], [22, -9.4], [26.4, -1], [22, 5, 0.3], [-20, 5, 0.3]], true, 0.6)); c.setLineDash([]);
  c.restore();
  c.fillStyle = '#fff8e0'; const star = (x, y, s) => { c.beginPath(); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU - Math.PI / 2; const q = i % 2 ? s * 0.22 : s; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); c.fill(); };
  for (const [x, y, s] of [[31, -20, 4.4], [-14, -25, 3.4], [14, -32, 3], [33, -5, 2.4], [-20, -13, 2]]) star(x, y, s);
  glow(c, 9, -14, 24, '#e6c8ff', 0.28);
  c.save(); c.translate(-5, 18); c.scale(1.06, 1.06); slipper(c, K, 8); c.restore();
}

/** Forty nails to a sole. One of them is showing you. */
export function hobnailboots(c, K) {
  const C = K.pal;
  // the far boot, kicked up: the sole of it, and all forty
  c.save(); c.translate(-9, -8); c.rotate(-0.5);
  paint(c, K, spline([[-9, -22, 0.4], [-9.6, -10], [-7, -2], [-11.6, 9], [-11, 20], [-4, 27], [4.6, 26], [10, 18], [9.4, 7], [6, -3], [8.4, -12], [7.4, -21, 0.4], [0, -24.6]], true, 0.6), {
    col: '#6a4a30', box: [-11.6, -24.6, 10, 27], kind: 'soft', tex: MAT.leather, ao: 0.6, light: 1.2,
    detail: (g) => { grime(g, [-12, -25, 11, 28], 0.8, 0.2, 5); g.strokeStyle = 'rgba(24,16,12,0.7)'; g.lineWidth = 0.9; g.beginPath(); g.moveTo(-10, -5); g.quadraticCurveTo(0, -2.4, 8, -6); g.stroke(); },
  });
  for (const [y, n, w] of [[-20, 3, 4.6], [-15.4, 4, 6.4], [-10.6, 4, 6.2], [2, 3, 5], [6.6, 4, 7.4], [11.2, 5, 8.6], [15.8, 5, 8.4], [20.4, 4, 6.4], [24, 2, 2.4]]) for (let i = 0; i < n; i++) rivet(c, K, -0.8 + (n > 1 ? (i / (n - 1) - 0.5) * 2 * w : 0), y, 1.35, '#a9adb2');
  strap(c, K, poly([[-8.6, -21.6], [-7, -24], [0, -25.6], [6, -24], [7.6, -21.4], [5, -22.4], [0, -23.4], [-5, -22.4]]), [-8.6, -25.6, 7.6, -21.4], { rust: 0.9 });
  c.restore();
  // the near one, planted
  c.save(); c.translate(4.6, 25.4); c.scale(1.02, 1.02);
  boot(c, K, mix(C.leatherDark, C.leather, 0.5), { seed: 11, sole: false, detail: (g) => { g.strokeStyle = '#d8c69a'; g.lineWidth = 1; g.lineCap = 'round'; for (let i = 0; i < 5; i++) { const y = -31 + i * 4.6; g.beginPath(); g.moveTo(1.4, y); g.lineTo(7, y + 2.6); g.moveTo(1.4, y + 2.6); g.lineTo(7, y); g.stroke(); } } });
  paint(c, K, poly([[-11, -2], [23.4, -1.8], [23, 1.8], [-0.4, 1.8], [-1, 3.4], [-10.8, 3.4]]), { col: '#6a4a30', box: [-11, -2, 23.4, 3.4], kind: 'cyl', axis: 'x', tex: MAT.leather, ao: 0.4 });
  for (const x of [-9, -6, -3, 3, 6.4, 9.8, 13.2, 16.6, 20]) rivet(c, K, x, x < 0 ? 4 : 2.6, 1.3, '#a9adb2');
  paint(c, K, spline([[13, -10.6, 0.3], [20.6, -7.6], [23.6, -3], [22.8, -1.4, 0.3], [14.6, -1.4, 0.3]], true, 0.6), { col: C.iron, box: [13, -10.6, 23.6, -1.4], kind: 'ball', tex: MAT.iron, gloss: 0.8, ao: 0.6, detail: (g) => rust(g, [12, -11, 24, -1], 0.9, 0.15, 6) });
  c.restore();
}

// ---- cloaks ------------------------------------------------------------------------------------------------------

/** Sixteen geese, in rows. It does not quite touch whatever it is put down on. */
export function goosedownmantle(c, K, part) {
  const C = K.pal;
  if (!part) { c.fillStyle = 'rgba(30,26,44,0.28)'; c.beginPath(); c.ellipse(1, 31, 17, 2.6, 0, 0, TAU); c.fill(); } // its shadow, some way below
  const row = (y, half, n, l, w, tone) => { for (let i = 0; i < n; i++) { const t = n > 1 ? i / (n - 1) : 0.5; const x = (t - 0.5) * 2 * half; plume(c, K, x, y - Math.abs(t - 0.5) * 3, Math.PI / 2 - (t - 0.5) * 0.75, l, w, i % 3 ? tone : darken(tone, 0.07), { castK: 0.7 }); } };
  const white = '#f3ecdb';
  if (part !== 'front') { row(8, 21, 11, 18, 3.4, darken(white, 0.12)); row(0, 19, 10, 17, 3.5, darken(white, 0.06)); row(-8, 16, 9, 16, 3.5, white); row(-15, 12.4, 7, 14, 3.5, lighten(white, 0.15)); }
  if (part === 'back') return;
  // down at the collar
  const r = rng(16); for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI; const x = -Math.cos(a) * 13.4; const y = -18 + Math.sin(a) * 5 + (r() - 0.5) * 2; const q = 2.7 + r() * 1.2; paint(c, K, ellipse(x, y, q, q), { col: '#fbf7ec', box: [x - q, y - q, x + q, y + q], kind: 'ball', tex: MAT.wool, ao: 0.35, castK: 0.4 }); }
  c.fillStyle = 'rgba(26,20,28,0.75)'; c.beginPath(); c.ellipse(0, -20.4, 7.6, 2.2, 0, 0, TAU); c.fill();
  // the clasp: two orange feet, crossed
  for (const s of [-1, 1]) { c.save(); c.translate(s * 2.4, -13); c.rotate(s * 0.5); paint(c, K, poly([[-1, -4], [1, -4], [1.4, 0], [5, 6], [1.6, 4.8], [0, 7.4], [-1.6, 4.8], [-5, 6], [-1.4, 0]]), { col: '#e08a34', box: [-5, -4, 5, 7.4], kind: 'soft', tex: MAT.leather, ao: 0.5, light: 1.3 }); c.restore(); }
  if (part) return;
  // some that have not come down
  plume(c, K, 25, -20, -0.7, 9, 2, white); plume(c, K, -29, -8, 0.5, 8, 1.8, white); plume(c, K, 26, 16, 0.9, 7, 1.6, white);
}

/** Black since it was bought, though not when. The brush goes with it. */
export function sweepscloak(c, K, part) {
  const C = K.pal;
  if (part !== 'front') {
    // the brush, over one shoulder: cane, and a sunburst of bristle
    tube(c, K, [[-24, 29], [-6, 0], [15, -22]], () => 2.2, '#b08a54', { tex: MAT.woodAcross });
    c.save(); c.translate(18, -23.6);
    const r = rng(23); for (let i = 0; i < 90; i++) { const a = (i / 90) * TAU; const l = 11 + r() * 3; c.strokeStyle = r() < 0.35 ? '#6b5a50' : '#2a2226'; c.lineWidth = 0.9; c.lineCap = 'round'; c.beginPath(); c.moveTo(Math.cos(a) * 2, Math.sin(a) * 2); c.lineTo(Math.cos(a + 0.12) * l, Math.sin(a + 0.12) * l); c.stroke(); }
    rivet(c, K, 0, 0, 2.6, C.brass); c.restore();
    // a hem that has started to go up like smoke
    const soot = '#46414c';
    if (!part) for (const [x, y, q, a] of [[-24, 20, 8, 0.5], [23, 20, 9, 0.5], [-28, 10, 6, 0.4], [28, 9, 7, 0.4], [30, -1, 5, 0.3], [-31, 1, 4.6, 0.28]]) { const g = c.createRadialGradient(x, y, 0, x, y, q); g.addColorStop(0, `rgba(58,52,62,${a})`); g.addColorStop(0.6, `rgba(58,52,62,${a * 0.6})`); g.addColorStop(1, 'rgba(58,52,62,0)'); c.fillStyle = g; c.fillRect(x - q, y - q, q * 2, q * 2); }
    const hem = [[16, -6], [22, 8], [29, 13, 0.2], [24, 17], [27, 25, 0.2], [17, 22], [12, 30], [6, 23.6], [0, 30.6], [-7, 24], [-13, 30], [-17, 22], [-27, 25, 0.2], [-24, 17], [-29, 13, 0.2], [-22, 8], [-16, -6]];
    cloak(c, K, soot, hem, { folds: 6, seed: 9, mud: 0.2, grime: 0.9, fray: '#2e2a32', detail: (g) => { for (const [x, y, q] of [[-12, 4, 10], [10, 14, 12], [4, -10, 8]]) { const s = g.createRadialGradient(x, y, 0, x, y, q); s.addColorStop(0, 'rgba(16,14,20,0.6)'); s.addColorStop(1, 'rgba(16,14,20,0)'); g.fillStyle = s; g.fillRect(x - q, y - q, q * 2, q * 2); } } });
  }
  if (part === 'back') return;
  paint(c, K, spline([[-9, -25.4], [0, -21], [9, -25.4], [13, -19, 0.3], [6, -13.4], [0, -11.6], [-6, -13.4], [-13, -19, 0.3]], true, 0.5), { col: '#8c3a30', box: [-13, -25.4, 13, -11.6], kind: 'ball', tex: MAT.wool, ao: 0.6, light: 1.2, detail: (g) => { fold(g, K, [[-9, -20], [-3, -15], [0, -13]], 0.7, 0.6); grime(g, [-14, -26, 14, -11], 0.8, 0.2, 5); g.fillStyle = 'rgba(240,226,196,0.8)'; for (let i = 0; i < 14; i++) { g.beginPath(); g.arc(-11 + (i % 7) * 3.7, -21 + Math.floor(i / 7) * 5, 0.7, 0, TAU); g.fill(); } } });
  tube(c, K, [[-2, -13], [-5, -6], [-3.4, -1]], (t) => 4.4 - t * 1.4, '#8c3a30', { tex: MAT.wool }); tube(c, K, [[2, -13], [4.4, -8], [3.4, -4]], (t) => 4 - t * 1.4, '#8c3a30', { tex: MAT.wool });
}

/** White, tipped with black, and the head points the way you are about to go. */
export function gannetcape(c, K, part) {
  const white = '#ece5d6';
  // wings folded back for the drop: long black-tipped quills, outermost first
  if (part !== 'front') for (const s of [-1, 1]) for (let i = 0; i < 6; i++) plume(c, K, s * (13 - i * 2), -18 + i * 1.4, Math.PI / 2 - s * (0.52 - i * 0.08), 48 - i * 3.4, 3.4, i % 2 ? white : darken(white, 0.06), { tip: '#26232c', castK: 0.8 });
  const hem = [[12, -4], [13.4, 8], [9, 17], [4, 23], [0, 30, 0.15], [-4, 23], [-9, 17], [-13.4, 8], [-12, -4]];
  if (part !== 'front') cloak(c, K, white, hem, { folds: 5, seed: 12, mud: 0.1, grime: 0.35, fray: '#d9d0bd', detail: (g) => { g.lineWidth = 0.6; for (let row = 0; row < 9; row++) for (let i = -4; i <= 4; i++) { const y = -6 + row * 4; const x = (i + (row % 2) * 0.5) * 3.6; g.strokeStyle = 'rgba(96,86,96,0.4)'; g.beginPath(); g.arc(x, y, 1.9, 0.3, Math.PI - 0.3); g.stroke(); } } });
  if (part === 'back') return;
  // the hood: a head the colour of straw, with a beak for a clasp
  paint(c, K, spline([[-11, -25], [0, -28.4], [11, -25], [13.4, -18], [8, -9], [0, -4.4], [-8, -9], [-13.4, -18]], true, 0.6), { col: '#e2bf72', box: [-13.4, -28.4, 13.4, -4.4], kind: 'ball', tex: MAT.wool, ao: 0.6, light: 1.2, detail: (g) => { const s = g.createLinearGradient(0, -28, 0, -4); s.addColorStop(0, 'rgba(236,229,214,0)'); s.addColorStop(1, 'rgba(236,229,214,0.75)'); g.fillStyle = s; g.fillRect(-14, -29, 28, 26); grime(g, [-14, -29, 14, -4], 0.3, 0.2, 2); } });
  c.fillStyle = 'rgba(24,18,24,0.8)'; c.beginPath(); c.ellipse(0, -25, 6.4, 2, 0, 0, TAU); c.fill();
  for (const s of [-1, 1]) { c.fillStyle = '#5b86a0'; c.beginPath(); c.arc(s * 6, -15.6, 2.6, 0, TAU); c.fill(); c.fillStyle = '#d8ecf2'; c.beginPath(); c.arc(s * 6, -15.6, 1.8, 0, TAU); c.fill(); c.fillStyle = '#171218'; c.beginPath(); c.arc(s * 6, -15.2, 1.1, 0, TAU); c.fill(); }
  paint(c, K, spline([[-4, -14.4, 0.4], [4, -14.4, 0.4], [2.4, -5], [0, 6, 0.1], [-2.4, -5]], true, 0.6), { col: '#8fa6b0', box: [-4, -14.4, 4, 6], kind: 'cyl', axis: 'y', gloss: 1, ao: 0.6, light: 1.3, detail: (g) => { g.strokeStyle = 'rgba(28,28,38,0.8)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(0, -14); g.lineTo(0, 5); g.stroke(); } });
}
