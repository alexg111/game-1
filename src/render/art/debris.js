// What things come apart into: the loose bones, pots and plates the effects layer throws about. Each is painted about
// its own middle at the size it has on its owner (one unit is one pixel), and light enough to be turned as it tumbles:
// the effects bake several headings of each, every one lit from the same side.

import { rakeUp } from './arsenal.js';
import { bellShape } from './bellfounder.js';
import { pot } from './bronze.js';
import { dial } from './clockwork.js';
import { clockWeight, pendulum } from './escapement.js';
import { RED, STRAW, drum, kettle, loaf, snail, stick } from './soldier.js';
import { darken, lighten, mix, rgba } from './color.js';
import { glove, windingKey } from './footman.js';
import { ellipse, fold, paint, poly, rrect, spline, strand } from './paint.js';
import { limb } from './parts.js';
import { note } from './musicbox.js';
import { rng } from './rand.js';
import { MAT, pattern } from './tex.js';
import { cloche } from './waiter.js';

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

// ---- what the Warren-folk leave: nobody has ever seen where they go, only what they were carrying ----------------

/** A sock, on its way to being lost again. */
function oddSock(c, K, i) {
  const col = ['#a8493a', '#7d8fae', '#5f7a5c'][i];
  const P = spline([[-7, -4.6, 0.2], [-1, -5, 0.2], [0.4, 1], [4.4, 2], [8, 4], [7.4, 7.4], [1, 7.2], [-4.6, 5.4], [-6.4, 1]], true, 0.6);
  paint(c, K, P, { col, box: [-7, -5, 8.2, 7.6], kind: 'cyl', axis: 'y', tex: MAT.wool, ao: 0.5, detail: (d) => { d.fillStyle = rgba(K.pal.linen, 0.85); for (let y = -5; y < 8; y += i === 1 ? 20 : 3.8) d.fillRect(-9, y, 18, 1.7); } });
}
/** A spoon. */
function spoon(c, K) {
  paint(c, K, rrect(-9, -0.8, 13, 1.6, 0.7), { col: K.pal.tin, box: [-9, -0.8, 4, 0.8], kind: 'cyl', axis: 'x', gloss: 1.1, ao: 0.3, light: 1.3 });
  paint(c, K, ellipse(6.4, 0, 3.8, 2.6), { col: K.pal.tin, box: [2.6, -2.6, 10.2, 2.6], kind: 'ball', gloss: 1.2, ao: 0.5, light: 1.3 });
}
/** A cup, for once without its saucer. */
function teacup(c, K) {
  const china = '#dfe3df';
  const H = new Path2D(); H.arc(6, 0, 2.6, -1.4, 1.5); strand(c, K, H, china, 1.2, { dark: darken(china, 0.4) });
  paint(c, K, spline([[-6, -4.4, 0.3], [6, -4.4, 0.3], [4.4, 2], [2, 4.6, 0.3], [-2, 4.6, 0.3], [-4.4, 2]], true, 0.6), { col: china, box: [-6, -4.4, 6, 4.6], kind: 'cyl', axis: 'y', gloss: 1, ao: 0.5, light: 1.3, detail: (d) => { d.strokeStyle = rgba('#3f6a8c', 0.85); d.lineWidth = 0.9; d.beginPath(); d.moveTo(-6, -2.8); d.lineTo(6, -2.8); d.stroke(); } });
}
/** A brass doorknob. */
function knob(c, K) { paint(c, K, ellipse(0, 0, 4.2, 4.2), { col: K.pal.brass, box: [-4.2, -4.2, 4.2, 4.2], kind: 'ball', tex: MAT.tin, gloss: 1.2, ao: 0.5, light: 1.4 }); paint(c, K, rrect(3, -1, 5, 2, 0.4), { col: K.pal.iron, box: [3, -1, 8, 1], kind: 'cyl', axis: 'x', ao: 0.3 }); }
/** Whatever it had on its head. */
function cosy(c, K, i) {
  const col = ['#b5553f', '#d9b46a', K.pal.copper][i];
  paint(c, K, spline([[-8, 5, 0.3], [-8.4, 0], [-4, -6], [1, -7.4], [6, -5.4], [8.6, 0], [8, 5, 0.3], [0, 6.4]], true, 0.6), { col, box: [-8.5, -7.5, 8.7, 6.5], kind: 'ball', tex: i === 2 ? MAT.iron : MAT.wool, gloss: i === 2 ? 1 : 0, ao: 0.6, light: 1.2, detail: (d) => { d.fillStyle = rgba(K.pal.linen, 0.8); d.fillRect(-9, 1.6, 18, 1.8); } });
}
/** The lid of a copper, and a length of somebody's wardrobe. */
function potLid(c, K) { paint(c, K, spline([[-10.6, 2.4, 0.3], [-8, -2], [0, -4], [8, -2], [10.6, 2.4, 0.3], [0, 4]], true, 0.6), { col: K.pal.copper, box: [-10.6, -4, 10.6, 4], kind: 'ball', tex: MAT.iron, gloss: 1, ao: 0.6, light: 1.3 }); paint(c, K, ellipse(0, -4.6, 2, 1.7), { col: K.pal.woodDark, box: [-2, -6.3, 2, -2.9], kind: 'ball', ao: 0.4 }); }
function slat(c, K, i) { paint(c, K, poly([[-12, -3], [9, -3.4], [12.6, -1], [10, 0.6], [12, 3.2], [-11, 3.4], [-13, 0.4]]), { col: i ? '#6b4028' : '#7a4b30', box: [-13, -3.4, 12.6, 3.4], kind: 'flat', face: [-0.4, -0.7], tex: MAT.woodAcross, texUnit: 1.2, ao: 0.4, detail: (d) => { if (i) { d.fillStyle = K.pal.brass; d.beginPath(); d.arc(-4, 0, 1.7, 0, TAU); d.fill(); } } }); }
/** The Pit Boss's hat, and first prize. */
function bowler(c, K) { paint(c, K, spline([[-13, 4, 0.3], [-14, -4], [-8, -12], [2, -14], [11, -10], [15, -3], [14, 4, 0.3]], true, 0.6), { col: '#2f2a33', box: [-14, -14, 15, 4], kind: 'ball', tex: MAT.wool, ao: 0.6, light: 1.5, gloss: 0.4, detail: (d) => { d.fillStyle = K.pal.woolRed; d.fillRect(-15, -1, 31, 4); d.fillStyle = K.pal.brass; d.fillRect(-9, -9, 14, 7); } }); paint(c, K, spline([[-23, 4, 0.4], [-10, 2.4], [10, 2.6], [23, 2, 0.4], [14, 7.6], [-14, 7.6]], true, 0.6), { col: '#2f2a33', box: [-23, 2, 23, 7.6], kind: 'cyl', axis: 'x', tex: MAT.wool, ao: 0.5, light: 1.4 }); }
function rosette(c, K) { for (const a of [0.3, -0.3]) { c.save(); c.rotate(a); paint(c, K, rrect(-2, 2, 4.4, 12, 0.5), { col: '#3f6fa8', box: [-2, 2, 2.4, 14], kind: 'cyl', axis: 'y', tex: MAT.linen, ao: 0.4 }); c.restore(); } paint(c, K, ellipse(0, 0, 7.6, 7.6), { col: '#3f6fa8', box: [-7.6, -7.6, 7.6, 7.6], kind: 'ball', tex: MAT.linen, ao: 0.4, light: 1.3 }); paint(c, K, ellipse(0, 0, 4.6, 4.6), { col: K.pal.gold, box: [-4.6, -4.6, 4.6, 4.6], kind: 'ball', gloss: 1, ao: 0.4, light: 1.3 }); }
/** A tuft of wool, off a jumper. */
function fluff(c, K, i) { paint(c, K, spline([[-3, 0], [-1.6, -1.8], [0.8, -2.2], [3, -0.6], [2.2, 1.4], [-0.6, 2]], true, 0.7), { col: ['#6d7f8e', '#a3553f', '#c2a75c'][i], box: [-3, -2.2, 3, 2], kind: 'ball', tex: MAT.wool, ao: 0.3 }); }

// ---- what the Standing Army leave: their kit. They have been told that they can go home -------------------------------------------------

/** A kettle hat, still warm. */
const kettleHat = (c, K) => { c.translate(0, 8); kettle()(c, K, {}); };
/** The tabard, neatly dropped. */
function tabard(c, K) { paint(c, K, spline([[-10, -6, 0.3], [-3, -8], [3, -8], [10, -5, 0.3], [8, 7, 0.2], [2, 5], [-7, 8, 0.2]], true, 0.4), { col: RED, box: [-10, -8, 10, 8], kind: 'soft', tex: MAT.wool, ao: 0.5, light: 1.2, detail: (d) => { d.fillStyle = STRAW; d.fillRect(1, -9, 12, 20); d.save(); d.translate(-4, 0); snail(d, STRAW, 8); d.restore(); } }); }
/** The end of a pike that was worth keeping. */
function pikeHead(c, K) { c.rotate(1.5); c.translate(0, 9); paint(c, K, rrect(-1, -4, 2, 14, 0.6), { col: K.pal.wood, box: [-1, -4, 1, 10], kind: 'cyl', axis: 'y', tex: MAT.wood, ao: 0.4 }); paint(c, K, spline([[-1.2, -4, 0.2], [-2.9, -8], [0, -17, 0.1], [2.9, -8], [1.2, -4, 0.2]], true, 0.4), { col: K.pal.tin, box: [-2.9, -17, 2.9, -4], kind: 'cyl', axis: 'y', gloss: 1, ao: 0.4 }); }
/** Bread. It does not break; it chips. */
function crust(c, K, i) { if (i) { paint(c, K, poly([[-3, -2], [2, -3], [3.4, 1], [-1, 2.6]]), { col: '#b9803e', box: [-3, -3, 3.4, 2.6], kind: 'ball', tex: [['pits', 0.12, 'multiply', 0.6]], ao: 0.4 }); return; } loaf(c, K, 1); }
/** A wheel off the cavalry, and the end of the horse that went first. */
function woodenWheel(c, K) { paint(c, K, ellipse(0, 0, 14, 14), { col: K.pal.ironDark, box: [-14, -14, 14, 14], kind: 'ball', tex: MAT.iron, ao: 0.4 }); paint(c, K, ellipse(0, 0, 12, 12), { col: '#a07748', box: [-12, -12, 12, 12], kind: 'ball', tex: MAT.wood, ao: 0.6, detail: (d) => { d.strokeStyle = rgba(K.light.shadowCol, 0.7); d.lineWidth = 1.2; for (const y of [-4, 4]) { d.beginPath(); d.moveTo(-14, y); d.lineTo(14, y); d.stroke(); } } }); paint(c, K, ellipse(0, 0, 3, 3), { col: K.pal.iron, box: [-3, -3, 3, 3], kind: 'ball', gloss: 0.8, ao: 0.4 }); }
/** A drum, and a stick. */
const lostDrum = (c, K) => { c.translate(9.6, -1); drum(c, K, {}); };
const lostStick = (c, K) => { c.rotate(1.5); c.translate(0, 5); stick(false)(c, K); };
/** The bell that was on his head. He will want to have a word with somebody. */
const crownBell = (c, K) => { c.translate(0, 22); bellShape(c, K, 46, { words: ['TOP'] }); };
/** A collar, with a name on it. He will want it back; he will want everything back. */
function collar(c, K) { paint(c, K, spline([[-8, -2, 0.3], [0, 1.4], [8, -2, 0.3], [8, 1.4, 0.3], [0, 5], [-8, 1.4, 0.3]], true, 0.6), { col: RED, box: [-8, -2, 8, 5], kind: 'cyl', axis: 'y', tex: MAT.leather, ao: 0.5, light: 1.2 }); paint(c, K, ellipse(0, 6.6, 2.8, 2.8), { col: K.pal.brass, box: [-2.8, 3.8, 2.8, 9.4], kind: 'ball', tex: MAT.tin, gloss: 1.1, ao: 0.4, light: 1.4 }); }
/** A piece of a tent. */
function canvas(c, K, i) { paint(c, K, poly([[-8, -4], [2, -6], [9, -2], [6, 5], [-4, 4]]), { col: i ? RED : '#e6dab8', box: [-8, -6, 9, 5], kind: 'soft', tex: MAT.linen, ao: 0.4, light: 1.15 }); }

// ---- what the Clockwork Host leave: they have only come undone ---------------------------------------------------------------------

/** A wheel with teeth on it, from somewhere in the middle. */
function cog(c, K, i) {
  const r = [6.4, 4.8, 3.8][i];
  const n = [11, 9, 8][i];
  const col = [K.pal.brass, K.pal.tin, K.pal.copper][i];
  const P = new Path2D();
  for (let k = 0; k < n * 4; k++) { const a = (k / (n * 4)) * TAU; const d = k % 4 < 2 ? r : r * 0.76; if (k) P.lineTo(Math.cos(a) * d, Math.sin(a) * d); else P.moveTo(Math.cos(a) * d, Math.sin(a) * d); }
  P.closePath();
  paint(c, K, P, { col, box: [-r, -r, r, r], kind: 'ball', tex: MAT.iron, gloss: 1, ao: 0.4, light: 1.3, over: (d) => { d.fillStyle = hollow(K); d.beginPath(); d.arc(0, 0, r * 0.22, 0, TAU); for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU + 0.4; d.moveTo(Math.cos(a) * r * 0.5 + r * 0.15, Math.sin(a) * r * 0.5); d.arc(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, r * 0.15, 0, TAU); } d.fill(); } });
}
/** A spring, relieved. */
function coil(c, K) { const P = new Path2D(); P.moveTo(-10, 0); for (let k = 0; k <= 40; k++) { const t = k / 40; P.lineTo(-10 + 20 * t + 2.2 * Math.sin(t * TAU * 5), 4.4 * Math.cos(t * TAU * 5)); } strand(c, K, P, K.pal.tin, 1.3, { dark: K.pal.ironDark, light: lighten(K.pal.tin, 0.35) }); }
/** A nut, or a screw, one of which is always left over. */
function nut(c, K, i) {
  if (i) { paint(c, K, rrect(-4, -0.9, 7, 1.8, 0.4), { col: K.pal.tin, box: [-4, -0.9, 3, 0.9], kind: 'cyl', axis: 'x', gloss: 1, ao: 0.3 }); paint(c, K, rrect(-5.4, -2.4, 2, 4.8, 0.6), { col: K.pal.tin, box: [-5.4, -2.4, -3.4, 2.4], kind: 'cyl', axis: 'y', gloss: 1, ao: 0.3 }); return; }
  const P = poly(Array.from({ length: 6 }, (_, k) => [Math.cos((k / 6) * TAU) * 3.6, Math.sin((k / 6) * TAU) * 3.6]));
  paint(c, K, P, { col: K.pal.brass, box: [-3.6, -3.6, 3.6, 3.6], kind: 'ball', gloss: 1, ao: 0.4, light: 1.3, over: (d) => { d.fillStyle = hollow(K); d.beginPath(); d.arc(0, 0, 1.5, 0, TAU); d.fill(); } });
}
const looseKey = (c, K) => { c.translate(-4, 0); windingKey(c, K, 0, 1.1); };
/** A powdered wig, with nobody in it. */
function wig(c, K) { paint(c, K, spline([[-8, 4, 0.3], [-9, -2], [-4, -7.6], [3, -7.8], [8.4, -3], [9, 4], [6, 6.6, 0.4], [4, 2], [-2, 0.6], [-5, 3]], true, 0.6), { col: '#ece8e0', box: [-9, -7.8, 9, 6.6], kind: 'ball', tex: MAT.tin, ao: 0.6, light: 1.2, detail: (d) => { fold(d, K, [[-8, -2], [0, -5.4], [8, -2]], 0.5, 0.5); wear(d, 'grime', 0.12, 3, 5, 10, 0.5); } }); }
/** What comes off the Great Escapement, as large as it was on it. */
const lostPendulum = (c, K) => { c.translate(0, -30); pendulum(c, K, 44, 10); };
const lostWeight = (c, K) => { c.scale(0.62, 0.62); c.translate(0, 28); clockWeight(c, K, 0); };
/** The Bellfounder's: the pot off one of his chains, and one of the row off the other. */
const lostPot = (c, K) => { c.scale(0.8, 0.8); c.translate(0, -50); pot(c, K); };
const smallBell = (c, K) => { c.translate(0, 13); bellShape(c, K, 27); };
const lostKey = (c, K) => { c.translate(-13, 0); windingKey(c, K, 0, 3.4); };
const lostGlove = (c, K) => { c.translate(0, -3); glove(c, K, {}); };
/** One hand of a clock. It does not mean anything by itself. */
function clockHand(c, K) { c.fillStyle = '#241f28'; c.beginPath(); c.moveTo(-12, -1.2); c.quadraticCurveTo(-2, -2.4, 4, -1.8); c.lineTo(4, -4); c.lineTo(13, 0); c.lineTo(4, 4); c.lineTo(4, 1.8); c.quadraticCurveTo(-2, 2.2, -12, 1.2); c.closePath(); c.fill(); c.strokeStyle = rgba(K.light.keyCol, 0.5); c.lineWidth = 0.6; c.stroke(); }
const lostDial = (c, K) => dial(c, K, 0, 0, 12, 4, 10);
/** The cover of a dish, going round and round on its rim. */
const dishCover = (c, K) => { c.translate(0, 9); c.scale(0.56, 0.56); cloche(c, K, 0, 0); };
/** A brick, out of a forge. */
function brick(c, K, i) { paint(c, K, poly([[-8, -4], [6 + i, -4.6], [8, -1], [7, 4], [-7.4, 4.4], [-9, 0]]), { col: i ? '#7c4a3a' : '#8c5642', box: [-9, -4.6, 8, 4.4], kind: 'soft', tex: MAT.stone, texUnit: 0.5, ao: 0.5, detail: (d) => wear(d, 'grime', 0.12, i * 7, 4, 10, 0.7) }); }

/** A scrap of coloured paper. */
const paper = (col) => (c, K, i) => paint(c, K, poly([[-5, -2.4 + i * 0.4], [4.6, -3], [5.2, 2.2], [-4.4, 2.8]]), { col, box: [-5, -3, 5.2, 2.8], kind: 'flat', face: [-0.3, -0.8], tex: [['mottle', 0.2, 'overlay', 0.4]], ao: 0, rimK: 0.5 });

/** name -> [radius of the box it is painted in, draw(ctx, K, variant), and how many there are of it if there is more than one]. */
export const DEBRIS = Object.freeze({
  skull: [9, skull], ribs: [10, ribs], bone: [10, bone], sliver: [5, sliver], pan: [16, pan], cap: [14, cap], club: [14, club], feather: [11, feather], rag: [8, (c, K) => rag(c, K)], scrap: [8, (c, K) => rag(c, K, K.pal.plum)], button: [4, button],
  helm: [18, helm], plate: [18, plate], boot: [17, boot], crown: [10, crown], chip: [8, chip], clod: [6, clod], board: [11, board], hoop: [15, hoop], boss: [6, boss], lock: [14, lock],
  oddsock: [11, oddSock, 3], spoon: [12, spoon], teacup: [10, teacup], knob: [9, knob], cosy: [10, cosy, 3], potlid: [12, potLid], slat: [14, slat, 2], bowler: [24, bowler], rosette: [16, rosette], fluff: [4, fluff, 3],
  cog: [8, cog, 3], coil: [13, coil], nut: [6, nut, 2], key: [14, looseKey], wig: [11, wig], glove: [9, lostGlove], bob: [36, lostPendulum], ingot: [23, lostWeight], bigkey: [27, lostKey], pot: [40, lostPot], smallbell: [18, smallBell], hand: [14, clockHand], dial: [14, lostDial], cover: [20, dishCover], brick: [10, brick, 2],
  kettle: [15, kettleHat], tabard: [12, tabard], pikehead: [16, pikeHead], crust: [10, crust, 2], wheel: [15, woodenWheel], drum: [15, lostDrum], stick: [12, lostStick], crownbell: [32, crownBell], canvas: [10, canvas, 2],
  collar: [11, collar], note: [17, note], rake: [32, rakeUp],
  paperGold: [7, paper('#dba638')], paperRed: [7, paper('#b0402c')], paperCream: [7, paper('#efe2c0')],
});
