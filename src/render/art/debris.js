// What things come apart into: the loose bones, pots and plates the effects layer throws about. Each is painted about
// its own middle at the size it has on its owner (one unit is one pixel), and light enough to be turned as it tumbles:
// the effects bake several headings of each, every one lit from the same side.

import { darken, mix, rgba } from './color.js';
import { ellipse, fold, paint, poly, rrect, spline, strand } from './paint.js';
import { limb } from './parts.js';
import { rng } from './rand.js';
import { MAT, pattern } from './tex.js';

const TAU = Math.PI * 2;
const hollow = (K) => mix(K.light.shadowCol, '#000000', 0.6);
/** A patch of rust, lichen or grime over whatever is being painted: for a `detail`. */
function wear(c, name, unit, dx, dy, s, alpha) { c.globalAlpha = alpha; c.fillStyle = pattern(c, name, unit, dx, dy); c.fillRect(-s, -s, s * 2, s * 2); c.globalAlpha = 1; }

/** A skull, facing left, its jaw still making a point. */
function skull(c, K) {
  const C = K.pal;
  const jaw = spline([[2.2, 1.6], [2, 4.6], [-0.6, 5.8], [-4.4, 6.7], [-5.4, 5.6], [-4.8, 4.2], [-1, 3.6]], true, 0.5);
  paint(c, K, jaw, { col: C.boneOld, box: [-5.5, 1.5, 2.5, 6.8], kind: 'cyl', axis: 'x', tex: MAT.bone, ao: 0.7 });
  const P = spline([[-5, -1.4, 0.4], [-4.6, -3.6], [-2.4, -5.6], [1.2, -5.9], [4.6, -4], [5.6, -0.6], [4.4, 2.2], [1.6, 2.6, 0.4], [-0.8, 3.9], [-4.4, 4.2, 0.3], [-4.9, 2.4, 0.3], [-4.4, 0]], true, 0.6);
  paint(c, K, P, {
    col: C.bone, box: [-5.2, -6, 5.7, 4.3], kind: 'ball', tex: MAT.bone, ao: 0.7,
    over: (d) => {
      d.fillStyle = hollow(K);
      d.fill(spline([[-4, -0.9], [-2.4, -1.3], [-1, -0.4], [-1.4, 1.4], [-3, 1.7], [-4.1, 0.6]], true, 0.7));
      d.fill(poly([[-4.8, 1.4], [-3.9, 1.8], [-3.9, 2.8], [-4.8, 2.7]]));
      d.strokeStyle = rgba(hollow(K), 0.8); d.lineWidth = 0.35; d.beginPath();
      for (let x = -4.2; x < -1.2; x += 0.75) { d.moveTo(x, 3); d.lineTo(x, 4.3); }
      d.stroke();
      d.strokeStyle = rgba(C.boneDark, 0.8); d.lineWidth = 0.3; d.beginPath(); d.moveTo(0.4, -5.8); d.lineTo(1.2, -4.2); d.lineTo(0.6, -3); d.lineTo(1.8, -1.6); d.stroke();
    },
  });
}

/** A rib cage, all of a piece and looking for its owner. */
function ribs(c, K) {
  const C = K.pal;
  const cage = spline([[1.2, -7], [-2.4, -6.2], [-5.2, -1.4], [-4.4, 3.2], [-0.8, 6], [2.6, 6.2], [4.8, 1], [4, -4.4]], true, 0.6);
  c.save();
  c.fillStyle = rgba(hollow(K), 0.92); c.fill(cage); c.clip(cage);
  const bars = new Path2D();
  for (let i = 0; i < 7; i++) { const y = -5.8 + i * 1.75; bars.moveTo(4.4, y); bars.quadraticCurveTo(0, y + 3, -5.2 + Math.max(0, i - 4) * 1.4, y + 1.6); }
  c.lineCap = 'round';
  c.strokeStyle = mix(C.boneOld, K.light.shadowCol, 0.5); c.lineWidth = 1.3; c.translate(0.2, 0.4); c.stroke(bars); c.translate(-0.2, -0.4);
  c.strokeStyle = K.light.amb ? mix(C.bone, K.light.amb, 0.45) : C.bone; c.lineWidth = 1; c.stroke(bars);
  const g = c.createLinearGradient(-5, -3, 5, 4);
  g.addColorStop(0.3, rgba(K.light.shadowCol, 0)); g.addColorStop(1, rgba(K.light.shadowCol, 0.6));
  c.globalCompositeOperation = 'source-atop'; c.fillStyle = g; c.fillRect(-7, -8, 14, 16);
  c.restore();
  const spine = new Path2D(); spine.moveTo(2.2, -7.4); spine.quadraticCurveTo(5.8, -1, 3, 7);
  strand(c, K, spine, mix(C.boneOld, K.light.shadowCol, 0.18), 1.7, { dark: mix(C.boneOld, K.light.shadowCol, 0.6) });
}

/** A long bone lying along x. */
function bone(c, K) {
  const P = spline([[-6, -0.9], [-6.6, -2.2], [-8.1, -1.8], [-7.8, 0], [-8.2, 1.8], [-6.6, 2.1], [-5.8, 0.95], [5.8, 0.85], [6.7, 2.1], [8.1, 1.7], [7.7, 0], [8.1, -1.8], [6.6, -2.1], [5.8, -0.9]], true, 0.6);
  paint(c, K, P, {
    col: K.pal.bone, box: [-8.2, -2.2, 8.2, 2.2], kind: 'cyl', axis: 'x', tex: MAT.bone, ao: 0.5,
    detail: (d) => { const g = d.createLinearGradient(-8, 0, 8, 0); g.addColorStop(0, rgba(K.pal.boneDark, 0.6)); g.addColorStop(0.3, rgba(K.pal.boneDark, 0)); g.addColorStop(0.7, rgba(K.pal.boneDark, 0)); g.addColorStop(1, rgba(K.pal.boneDark, 0.6)); d.fillStyle = g; d.fillRect(-9, -3, 18, 6); },
  });
}

/** A splinter of one. */
function sliver(c, K) {
  paint(c, K, poly([[-3.4, -0.5], [-0.6, -1.5], [3.4, -0.7], [1.8, 0.9], [-2.2, 1.2]]), { col: K.pal.bone, box: [-3.4, -1.5, 3.4, 1.2], kind: 'flat', face: [-0.4, -0.7], tex: MAT.bone, ao: 0.2 });
}

/** The saucepan that was a helmet, on its side. */
function pan(c, K) {
  const C = K.pal;
  paint(c, K, poly([[4.6, -1.4], [14.4, -2.6], [14.8, -1], [4.8, 0.6]]), { col: C.ironDark, box: [4.6, -2.6, 14.8, 0.6], kind: 'cyl', axis: 'x', tex: MAT.iron, gloss: 0.5 });
  const P = spline([[-6, 4.4, 0.25], [-6.2, 3.3, 0.3], [-5.4, -3.6, 0.3], [-4.4, -4.6], [4.4, -4.5], [5.4, -3.5, 0.3], [6, 3.4, 0.3], [5.8, 4.4, 0.25]], true, 0.5);
  paint(c, K, P, {
    col: C.copper, box: [-6.3, -4.7, 6.1, 4.5], kind: 'cyl', axis: 'y', tex: MAT.iron, gloss: 0.9, ao: 0.5, light: 1.3,
    detail: (d) => { const g = d.createLinearGradient(0, -4.6, 0, 0); g.addColorStop(0, rgba('#18120f', 0.8)); g.addColorStop(1, rgba('#18120f', 0)); d.fillStyle = g; d.fillRect(-7, -5, 14, 6); wear(d, 'lichen', 0.07, 3, 3, 7, 0.6); },
    over: (d) => { d.strokeStyle = rgba(K.light.shadowCol, 0.7); d.lineWidth = 0.5; d.beginPath(); d.moveTo(-6, 3.1); d.lineTo(6, 3.1); d.stroke(); d.strokeStyle = rgba(K.light.keyCol, 0.6); d.lineWidth = 0.35; d.beginPath(); d.moveTo(-6, 3.7); d.lineTo(5.8, 3.7); d.stroke(); },
  });
}

/** A grave archer's felt cap, feather and all. */
function cap(c, K) {
  const C = K.pal;
  const vane = spline([[1, -2], [4, -6], [10, -9.4], [12, -9.4], [9, -6], [4, -2.4]], true, 0.6);
  paint(c, K, vane, { col: mix(C.wood, C.bone, 0.35), box: [1, -9.6, 12, -2], kind: 'soft', tex: MAT.feather, ao: 0.3 });
  const P = spline([[-8, 3.6, 0.3], [-5.4, 1.8], [-3.6, -2], [0.4, -3.8], [4, -2.2], [6, 1.6], [6.4, 3.4, 0.3], [-1, 3.8]], true, 0.6);
  paint(c, K, P, { col: C.felt, box: [-8, -3.9, 6.5, 4], kind: 'ball', tex: MAT.wool, ao: 0.6, detail: (d) => { d.strokeStyle = rgba(C.leatherDark, 0.9); d.lineWidth = 0.9; d.beginPath(); d.moveTo(-5.4, 2); d.quadraticCurveTo(0, 0.6, 6, 2); d.stroke(); } });
}

/** A cudgel lying along x, the business end to the right. */
function club(c, K) {
  c.rotate(-Math.PI / 2);
  c.translate(0, -9);
  limb(c, K, 18, 2, 5, K.pal.wood, MAT.wood, {
    detail: (d) => {
      d.fillStyle = K.pal.ironDark; d.fillRect(-3, 11, 6, 1.4);
      d.fillStyle = K.pal.iron; for (const [x, y] of [[-1.2, 15], [1, 17], [0.2, 14]]) { d.beginPath(); d.arc(x, y, 0.5, 0, TAU); d.fill(); }
      d.strokeStyle = rgba(K.light.shadowCol, 0.5); d.lineWidth = 0.3; d.beginPath(); d.moveTo(-0.4, 1); d.lineTo(-0.9, 16); d.stroke();
    },
  });
}

/** A crow's feather. */
function feather(c, K) {
  const P = spline([[-8.5, 0.6], [-5, -1.6], [2, -2.6], [7.6, -1.2], [8.6, 0.2], [4, 1.7], [-3, 1.8]], true, 0.6);
  paint(c, K, P, {
    col: K.pal.crow, box: [-8.6, -2.7, 8.7, 2], kind: 'cyl', axis: 'x', tex: MAT.feather, light: 1.3, ao: 0.3, rimK: 0.6,
    detail: (d) => { d.strokeStyle = rgba(K.pal.crowSheen, 0.4); d.lineWidth = 0.35; for (let x = -6; x < 8; x += 1.5) { d.beginPath(); d.moveTo(x, 0); d.lineTo(x + 1.6, -2.6); d.moveTo(x, 0); d.lineTo(x + 1.6, 2); d.stroke(); } d.strokeStyle = rgba('#9ba0c0', 0.7); d.lineWidth = 0.4; d.beginPath(); d.moveTo(-10, 0.5); d.lineTo(8, 0); d.stroke(); },
  });
}

/** A scrap of cloth: old shroud, or whatever `col` it was. */
function rag(c, K, col = mix(K.pal.linen, K.pal.soil, 0.4)) {
  const P = spline([[-6, -3, 0.3], [0, -4], [6, -2.4, 0.3], [4.6, 1.6, 0.2], [5.4, 4.4, 0.2], [2, 2.6, 0.2], [0.6, 5.2, 0.2], [-2, 2.8, 0.2], [-5, 4.6, 0.2]], true, 0.5);
  paint(c, K, P, { col, box: [-6, -4, 6, 5.3], kind: 'soft', tex: MAT.linen, ao: 0.4, detail: (d) => { fold(d, K, [[-3, -3], [-2, 0], [-3, 4]], 0.4, 0.5); fold(d, K, [[2, -3], [2.4, 0], [3.4, 4]], 0.4, 0.5); wear(d, 'grime', 0.09, 2, 4, 7, 0.7); } });
}

/** A brass button off a waistcoat that was asked to do too much. */
function button(c, K) {
  paint(c, K, ellipse(0, 0, 2.8, 2.8), { col: K.pal.brass, box: [-2.8, -2.8, 2.8, 2.8], kind: 'ball', tex: MAT.tin, gloss: 1, ao: 0.4, light: 1.5, over: (d) => { d.fillStyle = hollow(K); for (const x of [-0.8, 0.8]) { d.beginPath(); d.arc(x, 0, 0.45, 0, TAU); d.fill(); } } });
}

const iron = (K, dark = 0) => mix(K.pal.iron, K.pal.ironDark, dark);
const rusty = (d, dx, s) => { wear(d, 'rust', 0.22, dx, 7, s, 0.95); wear(d, 'grime', 0.2, 5, dx, s, 0.4); };

/** The barrow knight's helm, empty at last. */
function helm(c, K) {
  const P = spline([[-11, 13, 0.25], [-12, 2, 0.3], [-9.6, -9], [0, -13.4], [9.6, -9], [12, 2, 0.3], [11, 13, 0.25], [0, 15]], true, 0.6);
  paint(c, K, P, {
    col: iron(K), box: [-12, -13.5, 12, 15], kind: 'cyl', axis: 'y', tex: MAT.iron, texUnit: 2, gloss: 0.8, ao: 0.6, light: 1.2,
    detail: (d) => { rusty(d, 11, 16); d.strokeStyle = rgba(K.light.shadowCol, 0.6); d.lineWidth = 1; d.beginPath(); d.moveTo(-1, -13); d.lineTo(-1.4, 15); d.stroke(); },
    over: (d) => { d.fillStyle = hollow(K); d.fillRect(-10.4, -1.6, 15.4, 2.6); for (const [x, y] of [[-7, 5], [-4, 5], [-7, 8], [-4, 8]]) { d.beginPath(); d.arc(x, y, 0.8, 0, TAU); d.fill(); } },
  });
}

/** One of his plates. */
function plate(c, K) {
  const P = spline([[-15, 6, 0.3], [-13, -4], [-4, -10], [6, -9.6], [14, -3], [15.4, 7, 0.3], [4, 9], [-6, 9]], true, 0.6);
  paint(c, K, P, {
    col: iron(K, 0.2), box: [-15, -10, 15.4, 9], kind: 'ball', tex: MAT.iron, texUnit: 2, gloss: 0.8, ao: 0.6,
    detail: (d) => { rusty(d, 40, 17); d.fillStyle = rgba(K.light.shadowCol, 0.4); d.beginPath(); d.ellipse(3, -2, 4, 3, 0.4, 0, TAU); d.fill(); },
    over: (d) => { d.strokeStyle = rgba(K.light.keyCol, 0.5); d.lineWidth = 0.8; d.beginPath(); d.moveTo(-14, 5); d.quadraticCurveTo(0, 7.6, 14.6, 5.6); d.stroke(); d.fillStyle = iron(K, 0.6); for (const x of [-11, 0, 11]) { d.beginPath(); d.arc(x, 4.6, 1.2, 0, TAU); d.fill(); } },
  });
}

/** One of his boots. */
function boot(c, K) {
  const P = spline([[8, -9, 0.3], [9.6, 6, 0.3], [9, 8.6, 0.2], [-13, 8.8, 0.2], [-14, 5.6], [-8, 0.6], [-1.4, -2.2], [-1.6, -9, 0.3]], true, 0.5);
  paint(c, K, P, {
    col: iron(K, 0.4), box: [-14, -9, 9.8, 9], kind: 'cyl', axis: 'x', tex: MAT.iron, texUnit: 2, gloss: 0.6, ao: 0.6,
    detail: (d) => { rusty(d, 70, 15); d.strokeStyle = rgba(K.light.shadowCol, 0.7); d.lineWidth = 0.9; d.beginPath(); for (const x of [-9, -5, -1]) { d.moveTo(x, 9); d.quadraticCurveTo(x + 3, 4, x + 2, -2); } d.stroke(); },
  });
}

/** His tiny crown. */
function crown(c, K) {
  const P = poly([[-7.6, 5], [-8.4, -4], [-4, 0.4], [0, -6], [4, 0.4], [8.4, -4], [7.6, 5]]);
  paint(c, K, P, { col: K.pal.gold, box: [-8.4, -6, 8.4, 5], kind: 'cyl', axis: 'y', gloss: 1.1, light: 1.5, ao: 0.4, tex: MAT.tin, detail: (d) => { d.fillStyle = rgba(darken(K.pal.gold, 0.5), 0.6); d.fillRect(-9, 2.2, 18, 1); d.fillStyle = K.pal.woolRed; d.beginPath(); d.arc(0, 0.6, 1.2, 0, TAU); d.fill(); } });
}

/** A lump knocked off a headstone. */
function chip(c, K, i) {
  const r = rng(i * 17 + 3);
  const pts = [];
  for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU + r() * 0.5; const d = 4 + r() * 3; pts.push([Math.cos(a) * d, Math.sin(a) * d * 0.8]); }
  paint(c, K, poly(pts), { col: K.pal.stone, box: [-7, -5.6, 7, 5.6], kind: 'ball', tex: MAT.stone, texUnit: 0.5, ao: 0.5, detail: (d) => wear(d, 'lichen', 0.1, i * 9, 2, 8, 0.6) });
}

/** A lump of turf and earth. */
function clod(c, K, i) {
  const r = rng(i * 29 + 5);
  const pts = [];
  for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; const d = 3.2 + r() * 1.8; pts.push([Math.cos(a) * d, Math.sin(a) * d * 0.85]); }
  paint(c, K, spline(pts, true, 0.7), { col: mix(K.pal.soil, K.pal.soilDark, r() * 0.6), box: [-5, -4.4, 5, 4.4], kind: 'ball', tex: MAT.earth, texUnit: 0.5, ao: 0.4 });
}

// a shield comes apart into painted boards, a length of its iron rim, and the boss
const PAINT = '#3f78a6';
function board(c, K, i) {
  const P = poly([[-9, -3], [-6, -3.6], [7.4, -3.2], [9.4, -1], [8, 0.4], [9, 3.2], [-7.4, 3.4], [-9.6, 1.2]]);
  paint(c, K, P, {
    col: PAINT, box: [-9.6, -3.6, 9.4, 3.4], kind: 'flat', face: [-0.5, -0.7], tex: MAT.woodAcross, texUnit: 1.2, ao: 0.4,
    detail: (d) => { d.fillStyle = K.pal.wood; d.fill(poly([[4 - i, -4], [9.6, -4], [9.6, 4], [6 - i * 2, 4], [7 - i, 0]])); if (i) { d.fillStyle = '#e6e0cf'; d.fill(spline([[-7, 4], [-5, -1], [-1, -2.4], [1, 0], [-1.6, 4]], true, 0.6)); } wear(d, 'grime', 0.12, i * 11, 3, 10, 0.5); },
  });
}
function hoop(c, K) {
  const P = new Path2D(); P.arc(0, 9, 13, -2.2, -0.9);
  strand(c, K, P, iron(K, 0.2), 2.4, { dark: iron(K, 0.9), light: mix(K.pal.iron, K.light.keyCol, 0.4) });
}
function boss(c, K) {
  paint(c, K, ellipse(0, 0, 4.6, 4.6), { col: iron(K), box: [-4.6, -4.6, 4.6, 4.6], kind: 'ball', tex: MAT.iron, gloss: 1, ao: 0.6, light: 1.3, detail: (d) => wear(d, 'rust', 0.12, 3, 9, 5, 0.8) });
}

/** The padlock off a gate. */
function lock(c, K) {
  const P = new Path2D(); P.moveTo(-5, 0); P.lineTo(-5, -5); P.arc(0, -5, 5, Math.PI, 0); P.lineTo(5, -3.4);
  strand(c, K, P, iron(K), 2.6, { dark: iron(K, 1), light: mix(K.pal.iron, K.light.keyCol, 0.4) });
  paint(c, K, rrect(-8, -1, 16, 13, 2.4), { col: K.pal.brass, box: [-8, -1, 8, 12], kind: 'cyl', axis: 'y', tex: MAT.tin, gloss: 0.9, ao: 0.5, light: 1.3, detail: (d) => wear(d, 'lichen', 0.12, 4, 4, 13, 0.6), over: (d) => { d.fillStyle = hollow(K); d.beginPath(); d.arc(0, 4, 1.7, 0, TAU); d.fill(); d.fillRect(-0.8, 4, 1.6, 4); } });
}

/** A scrap of coloured paper. */
const paper = (col) => (c, K, i) => paint(c, K, poly([[-5, -2.4 + i * 0.4], [4.6, -3], [5.2, 2.2], [-4.4, 2.8]]), { col, box: [-5, -3, 5.2, 2.8], kind: 'flat', face: [-0.3, -0.8], tex: [['mottle', 0.2, 'overlay', 0.4]], ao: 0, rimK: 0.5 });

/** name -> [radius of the box it is painted in, draw(ctx, K, variant)]. */
export const DEBRIS = Object.freeze({
  skull: [9, skull], ribs: [10, ribs], bone: [10, bone], sliver: [5, sliver], pan: [16, pan], cap: [14, cap], club: [14, club], feather: [11, feather], rag: [8, (c, K) => rag(c, K)], scrap: [8, (c, K) => rag(c, K, K.pal.plum)], button: [4, button],
  helm: [18, helm], plate: [18, plate], boot: [17, boot], crown: [10, crown], chip: [8, chip], clod: [6, clod], board: [11, board], hoop: [15, hoop], boss: [6, boss], lock: [14, lock],
  paperGold: [7, paper('#dba638')], paperRed: [7, paper('#b0402c')], paperCream: [7, paper('#efe2c0')],
});
