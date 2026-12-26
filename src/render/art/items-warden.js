// The Warden's weapons as they lie in the stash: two javelins, two sets of darts and two harpoons. Each plays its own joke
// with a straight face; the flavour lines are in src/data/items.js.

import { rgba, mix, darken, lighten } from './color.js';
import { MAT, pattern } from './tex.js';
import { paint, poly, ellipse, rrect, spline } from './paint.js';
import { grime, leaf, paperTag, rivet, rust, stave, strap, thread, tube, wound } from './items-parts.js';

const TAU = Math.PI * 2;

/** Throw the end with the point. The diagram is of the other end, crossed out. */
export function javelin(c, K) {
  const C = K.pal;
  c.rotate(0.74);
  stave(c, K, -20, 38, 4, lighten(C.wood, 0.1), { foot: 0.7, seed: 4 });
  wound(c, K, [[0, 2], [0, 6], [0, 10], [0, 14]], 0, 1, 5.6, C.leather, 7);
  const rag = spline([[-1.6, -17, 0.2], [-8, -12], [-7, -4], [-13, 2, 0.2], [-4, -1.4], [-2, -8], [1.6, -14, 0.2]], true, 0.6);
  paint(c, K, rag, { col: '#b98a36', box: [-13, -17, 1.6, 2], kind: 'soft', tex: MAT.wool, ao: 0.6, detail: (g) => grime(g, [-14, -18, 2, 3], 0.5, 0.2, 4) });
  const head = spline([[0, -44, 0.05], [5.2, -32], [4, -24], [2.2, -18, 0.2], [-2.2, -18, 0.2], [-4, -24], [-5.2, -32]], true, 0.6);
  paint(c, K, head, {
    col: C.iron, box: [-5.2, -44, 5.2, -18], kind: 'cyl', axis: 'y', tex: MAT.iron, gloss: 0.9, ao: 0.5, light: 1.3, detail: (g) => rust(g, [-6, -44, 6, -18], 0.7, 0.15, 3),
    over: (g) => { g.strokeStyle = rgba(K.light.shadowCol, 0.55); g.lineWidth = 0.7; g.beginPath(); g.moveTo(0, -42); g.lineTo(0, -20); g.stroke(); g.strokeStyle = 'rgba(255,255,248,0.7)'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(-0.6, -43); g.quadraticCurveTo(-5, -34, -4.6, -28); g.stroke(); },
  });
  // the diagram
  c.save(); c.translate(4, 17); c.rotate(-0.86);
  thread(c, K, [[-5, -4], [0, 1]], C.linen, 0.8);
  const page = poly([[-2, -1], [21, -2.4], [22, 14.6], [-1, 15.6]]);
  paint(c, K, page, {
    col: C.paper, box: [-2, -2.4, 22, 15.6], kind: 'flat', face: [-0.3, -0.7], tex: [['mottle', 0.2, 'overlay', 0.35]], ao: 0.25,
    detail: (g) => {
      grime(g, [-2, -3, 22, 16], 0.35, 0.16, 6);
      g.strokeStyle = rgba(C.ink, 0.85); g.fillStyle = rgba(C.ink, 0.85); g.lineWidth = 0.9; g.lineCap = 'round';
      const spear = (y) => { g.beginPath(); g.moveTo(3, y); g.lineTo(14, y); g.stroke(); g.beginPath(); g.moveTo(17.6, y); g.lineTo(13.6, y - 1.7); g.lineTo(13.6, y + 1.7); g.fill(); };
      spear(3.4); spear(10.4);
      g.beginPath(); g.arc(16, 3.4, 3.4, 0, TAU); g.strokeStyle = '#5f7d3c'; g.lineWidth = 1; g.stroke(); // this end
      g.strokeStyle = '#a8371f'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(1.6, 8.2); g.lineTo(5.6, 12.6); g.moveTo(5.6, 8.2); g.lineTo(1.6, 12.6); g.stroke(); // not this end
    },
  });
  c.restore();
}

/** One of forty. It came away with a little of the wall. */
export function churchrailing(c, K) {
  const C = K.pal;
  c.rotate(0.5);
  const iron = mix(C.ironDark, '#23262b', 0.3);
  // what is left of the rail, and of the wall
  paint(c, K, rrect(-13, 12, 25, 4.6, 1), { col: iron, box: [-13, 12, 12, 16.6], kind: 'cyl', axis: 'x', tex: MAT.iron, gloss: 0.4, ao: 0.5, detail: (g) => rust(g, [-13, 11, 12, 17], 1, 0.15, 5) });
  tube(c, K, [[0, 32], [0, 10], [0, -10]], () => 5, iron, { tex: MAT.iron, gloss: 0.6, detail: (g) => { rust(g, [-4, -22, 4, 36], 0.95, 0.16, 2); g.globalAlpha = 0.7; g.fillStyle = pattern(g, 'lichen', 0.12, 4, 2); g.fillRect(-4, 6, 8, 30); g.globalAlpha = 1; } });
  const stone = spline([[-11, 40, 0.2], [-12, 32, 0.3], [-5, 28.4, 0.2], [4, 30, 0.3], [11, 28, 0.2], [13, 36, 0.3], [9, 42, 0.2], [-2, 40.6]], true, 0.4);
  paint(c, K, stone, { col: C.stone, box: [-12, 28, 13, 42], kind: 'ball', tex: MAT.stone, ao: 0.7, detail: (g) => { g.globalAlpha = 0.8; g.fillStyle = pattern(g, 'lichen', 0.14, 6, 1); g.fillRect(-13, 27, 27, 16); } });
  // the collar and the finial: a lily, by somebody who had been told about lilies
  c.save(); c.translate(0, 10);
  paint(c, K, ellipse(0, -21, 5, 3.4), { col: iron, box: [-5, -24.4, 5, -17.6], kind: 'ball', tex: MAT.iron, gloss: 0.7, ao: 0.6, detail: (g) => rust(g, [-5, -25, 5, -17], 0.9, 0.15, 4) });
  for (const s of [-1, 1]) {
    const petal = spline([[s * 1.4, -23, 0.2], [s * 7, -27], [s * 12.4, -33], [s * 9.6, -38.6, 0.3], [s * 7.6, -35, 0.3], [s * 4.6, -30], [s * 1, -27, 0.3]], true, 0.6);
    paint(c, K, petal, { col: iron, box: [Math.min(s, s * 12.4), -38.6, Math.max(s, s * 12.4), -23], kind: 'soft', tex: MAT.iron, gloss: 0.6, ao: 0.6, detail: (g) => rust(g, [-13, -39, 13, -22], 0.9, 0.16, s + 5) });
  }
  const spike = spline([[0, -48, 0.05], [4.4, -36], [3.2, -28], [1.8, -23, 0.2], [-1.8, -23, 0.2], [-3.2, -28], [-4.4, -36]], true, 0.6);
  paint(c, K, spike, { col: mix(iron, C.iron, 0.5), box: [-4.4, -48, 4.4, -23], kind: 'cyl', axis: 'y', tex: MAT.iron, gloss: 1, ao: 0.5, light: 1.3, detail: (g) => rust(g, [-5, -40, 5, -22], 0.8, 0.15, 7) });
  c.restore();
  // ivy, which had it first
  thread(c, K, [[-1, 30], [4, 24], [-3, 18], [3.6, 9], [-2.6, 1], [1.4, -6]], '#5d6b33', 1.3, true);
  for (const [x, y, a, l, col] of [[4, 24, -0.4, 9, '#6f8f3e'], [-3.4, 18, 3.4, 9.5, '#5f8038'], [3.6, 9, 0.2, 10, '#7a9a46'], [-2.8, 1, 2.8, 8.5, '#6f8f3e'], [1.4, -6, -0.7, 8, '#8aa64a'], [-8, 12, -2.2, 7, '#6f8f3e']]) leaf(c, K, x, y, a, l, col);
}

/** A dart along y, its point at the top, feathers `col`. */
function dartUp(c, K, col, len = 1) {
  const C = K.pal;
  tube(c, K, [[0, 20 * len], [0, 4], [0, -7]], () => 2.6, C.wood, { castK: 0.6 });
  for (const s of [-1, 1]) {
    paint(c, K, poly([[s * 0.8, 6], [s * 6.4, 13], [s * 6, 25], [s * 0.8, 21]]), {
      col, box: [Math.min(0, s * 6.4), 6, Math.max(0, s * 6.4), 25], kind: 'flat', face: [s * 0.6, -0.4], tex: MAT.feather, ao: 0.4,
      detail: (g) => { g.strokeStyle = rgba(K.light.shadowCol, 0.4); g.lineWidth = 0.4; g.beginPath(); for (let y = 8; y < 26; y += 2) { g.moveTo(0, y); g.lineTo(s * 7, y + 2.4); } g.stroke(); },
    });
  }
  paint(c, K, spline([[-2, 2, 0.2], [-4.2, -4], [-3.8, -11], [-1.8, -15, 0.3], [1.8, -15, 0.3], [3.8, -11], [4.2, -4], [2, 2, 0.2]], true, 0.6), {
    col: C.slate, box: [-4.2, -15, 4.2, 2], kind: 'cyl', axis: 'y', tex: MAT.iron, gloss: 0.6, ao: 0.6, light: 1.2,
    detail: (g) => { g.strokeStyle = rgba(K.light.shadowCol, 0.6); g.lineWidth = 0.6; g.beginPath(); for (const y of [-10, -6.6, -3.2]) { g.moveTo(-5, y); g.lineTo(5, y); } g.stroke(); },
  });
  paint(c, K, poly([[0, -31], [2.6, -18], [1.9, -14.4], [-1.9, -14.4], [-2.6, -18]]), { col: C.iron, box: [-2.6, -31, 2.6, -14.4], kind: 'cyl', axis: 'y', tex: MAT.iron, gloss: 1, ao: 0.4, light: 1.4, detail: (g) => rust(g, [-3, -31, 3, -14], 0.5, 0.14, 6) });
}

/** Three at a time, and tied together in case anybody was tempted. */
export function wardarts(c, K) {
  const C = K.pal;
  c.save(); c.translate(-9, 0); c.rotate(-0.3); dartUp(c, K, '#e4d6b4'); c.restore();
  c.save(); c.translate(9, 0); c.rotate(0.3); dartUp(c, K, '#e4d6b4'); c.restore();
  c.save(); c.translate(0, -3); c.scale(1.08, 1.08); dartUp(c, K, C.woolRed); c.restore();
  const band = spline([[-11, 1, 0.2], [0, 3.6], [11, 1, 0.2], [11.4, 6.6, 0.2], [0, 9.4], [-11.4, 6.6, 0.2]], true, 0.6);
  paint(c, K, band, { col: C.leather, box: [-11.4, 1, 11.4, 9.4], kind: 'cyl', axis: 'x', tex: MAT.leather, ao: 0.6, detail: (g) => { g.strokeStyle = rgba('#e8d3a4', 0.85); g.lineWidth = 0.6; g.setLineDash([1.5, 1.2]); for (const y of [2.6, 7]) { g.beginPath(); g.moveTo(-11, y - 0.8); g.quadraticCurveTo(0, y + 2, 11, y - 0.8); g.stroke(); } g.setLineDash([]); } });
  paint(c, K, rrect(-3, 2.4, 6, 7, 1), { col: C.brass, box: [-3, 2.4, 3, 9.4], kind: 'ball', tex: MAT.tin, gloss: 1, ao: 0.5, over: (g) => { g.fillStyle = 'rgba(30,18,12,0.85)'; g.fillRect(-1.6, 4, 3.2, 3.6); } });
}

/** The board came too. The score is chalked on it: they need a double. */
export function taverndarts(c, K) {
  const C = K.pal;
  c.rotate(-0.08);
  paint(c, K, ellipse(0, 1, 27, 27), { col: C.woodDark, box: [-27, -26, 27, 28], kind: 'ball', tex: MAT.wood, ao: 0.7, detail: (g) => grime(g, [-27, -27, 27, 29], 0.6, 0.2, 4) }); // the bark of it
  const face = ellipse(0, 1, 23.4, 23.4);
  paint(c, K, face, {
    col: '#cfa872', box: [-23.4, -22.4, 23.4, 24.4], kind: 'soft', tex: MAT.linen, ao: 0.4, light: 1.1,
    detail: (g) => {
      for (const [r, col] of [[20.4, rgba('#7f2f20', 0.85)], [13.4, rgba('#2f5a4c', 0.85)], [5, rgba('#7f2f20', 0.9)]]) { g.strokeStyle = col; g.lineWidth = r === 5 ? 3.4 : 2.6; g.beginPath(); g.arc(0, 1, r, 0, TAU); g.stroke(); }
      g.strokeStyle = rgba('#20140e', 0.75); g.lineWidth = 0.6; for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + 0.26; g.beginPath(); g.moveTo(Math.cos(a) * 6.4, 1 + Math.sin(a) * 6.4); g.lineTo(Math.cos(a) * 23, 1 + Math.sin(a) * 23); g.stroke(); }
      g.fillStyle = rgba('#1c120c', 0.7); for (const [x, y] of [[-9, -4], [4, 14], [-14, 8], [11, -12], [8, 3], [-3, -15], [15, 9], [-6, 11]]) { g.beginPath(); g.arc(x, y, 0.8, 0, TAU); g.fill(); } // everybody's near misses
    },
  });
  for (const [x, y, a, col] of [[-10, -4, -0.95, '#e4d6b4'], [3, 12, -0.6, '#3f6f73'], [6, -8, -0.8, C.woolRed]]) { // seen end on, near enough
    c.save(); c.translate(x, y); c.rotate(a + Math.PI * 0.5 + 0.6); c.scale(0.58, 0.58); c.translate(0, 27); dartUp(c, K, col); c.restore();
  }
  c.save(); c.translate(14, 13); c.rotate(0.22); paperTag(c, K, 0, 0, 0, 15, 12, 'x2 ?', 6); c.restore();
}

/** Coils of rope hanging at (x, y). */
function coil(c, K, x, y, w, h, col) {
  for (const [k, dx] of [[1, 0], [0.82, 2.4], [0.92, -2], [0.7, 0.6]]) {
    const P = new Path2D(); P.ellipse(x + dx, y + h * 0.5 * k, w * 0.5 * k, h * 0.5 * k, 0.1 * dx, 0, TAU);
    c.lineCap = 'round'; c.strokeStyle = mix(darken(col, 0.5), K.light.shadowCol, 0.4); c.lineWidth = 3.1; c.stroke(P);
    c.strokeStyle = col; c.lineWidth = 2; c.stroke(P);
    c.save(); c.strokeStyle = rgba(darken(col, 0.45), 0.7); c.lineWidth = 2; c.setLineDash([0.6, 1.7]); c.stroke(P); c.restore();
  }
}

/** Made for whales. The tally is on the tag. */
export function harpoon(c, K) {
  const C = K.pal;
  c.rotate(0.62);
  const rope = mix(C.linen, C.leather, 0.3);
  stave(c, K, -16, 38, 5, mix(C.woodOld, C.wood, 0.4), { foot: 0.94, seed: 9 });
  tube(c, K, [[0, -9], [0, -18], [0, -26]], () => 4.6, C.ironDark, { tex: MAT.iron, gloss: 0.6, detail: (g) => rust(g, [-4, -27, 4, -8], 0.9, 0.15, 3) });
  const head = poly([[0, -46], [6, -34], [14.6, -21.6], [4.4, -25.4], [2.6, -21], [-2.6, -21], [-4.4, -25.4], [-14.6, -21.6], [-6, -34]]);
  paint(c, K, head, {
    col: C.iron, box: [-14.6, -46, 14.6, -21], kind: 'cyl', axis: 'y', tex: MAT.iron, gloss: 0.9, ao: 0.5, light: 1.3, detail: (g) => rust(g, [-15, -46, 15, -20], 0.9, 0.17, 5),
    over: (g) => { g.lineJoin = 'round'; g.strokeStyle = 'rgba(240,244,246,0.8)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-14, -21.8); g.lineTo(-6, -34); g.lineTo(-0.3, -45.4); g.stroke(); g.strokeStyle = rgba(K.light.shadowCol, 0.6); g.lineWidth = 0.7; g.beginPath(); g.moveTo(0, -45); g.lineTo(0, -22); g.stroke(); },
  });
  wound(c, K, [[0, -12], [0, -8], [0, -4]], 0, 1, 6.6, rope, 6);
  coil(c, K, 7, 3, 19, 25, rope);
  wound(c, K, [[0, 1], [0, 4], [0, 7]], 0, 1, 6.4, rope, 4);
  c.save(); c.translate(-3, 17); c.rotate(-0.5); paperTag(c, K, 0, 0, 0, 24, 13, 'WHALES: 0', 4.4); c.restore();
}

/** Nobody has mentioned a boat. This was on the end of it. */
export function boathook(c, K) {
  const C = K.pal;
  c.rotate(0.6);
  stave(c, K, -20, 38, 5, mix(C.woodOld, '#7d8a78', 0.25), { seed: 12, detail: (g) => { g.fillStyle = rgba('#a8402c', 0.8); g.fillRect(-4, 20, 8, 6); g.fillStyle = rgba('#efe4c8', 0.85); g.fillRect(-4, 26, 8, 6); g.globalAlpha = 0.7; g.fillStyle = pattern(g, 'lichen', 0.13, 2, 5); g.fillRect(-4, -4, 8, 22); } });
  strap(c, K, rrect(-3.6, -22, 7.2, 9, 1), [-3.6, -22, 3.6, -13], { rust: 1 });
  rivet(c, K, 0, -17.6, 1.3);
  // the spike, and the hook that gives it its name
  paint(c, K, spline([[-2.6, -21, 0.2], [-2, -31], [0, -43, 0.05], [2, -31], [2.6, -21, 0.2]], true, 0.5), { col: C.iron, box: [-2.6, -43, 2.6, -21], kind: 'cyl', axis: 'y', tex: MAT.iron, gloss: 0.9, ao: 0.4, light: 1.3, detail: (g) => rust(g, [-3, -43, 3, -20], 0.7, 0.15, 8) });
  const hook = tube(c, K, [[1.6, -22], [8.6, -25.4], [14.6, -22], [15, -13.6], [10.6, -9.4]], (t) => 4.6 - t * 2.6, C.iron, { tex: MAT.iron, gloss: 0.7, detail: (g) => rust(g, [0, -28, 18, -6], 0.95, 0.16, 6) });
  // weed
  for (const [x, y, l, col] of [[8, -23, 17, '#4f6b34'], [12.6, -23, 13, '#62803c'], [5, -22, 12, '#3f5a30']]) { const P = spline([[x, y], [x - 2.4, y + l * 0.4], [x + 1.6, y + l * 0.7], [x - 1, y + l]], false, 0.7); c.lineCap = 'round'; c.strokeStyle = darken(col, 0.4); c.lineWidth = 3; c.stroke(P); c.strokeStyle = col; c.lineWidth = 1.8; c.stroke(P); }
  // the boat, for the record
  const [hx, hy] = hook[hook.length - 1];
  c.save(); c.translate(hx - 1, hy + 9); c.rotate(-0.44);
  const sheet = (pts, face, box) => paint(c, K, poly(pts), { col: C.paper, box, kind: 'flat', face, ao: 0.3, tex: [['mottle', 0.2, 'overlay', 0.35]], light: 1.2, detail: (g) => { grime(g, box, 0.35, 0.16, 7); g.fillStyle = rgba(C.ink, 0.35); for (let y = box[1] + 3; y < box[3]; y += 2) g.fillRect(box[0] + 3, y, 9, 0.5); } });
  sheet([[-7, 0], [0, -11], [7, 0]], [-0.6, -0.6], [-7, -11, 7, 0]);
  sheet([[0, -11], [7, 0], [0, 0]], [0.8, -0.2], [0, -11, 7, 0]);
  sheet([[-14, -4], [-7, 1], [0, 0], [7, 1], [14, -4], [8, 7], [-8, 7]], [0, 0.4], [-14, -4, 14, 7]);
  thread(c, K, [[0, -11], [0.6, -15]], C.linen, 0.9);
  c.restore();
}
