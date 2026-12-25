// The weapons as they lie in the stash: four bows, four axes and four pieces of siege gear.
// Each plays its own joke with a straight face; the flavour lines are in src/data/items.js.

import { rng } from './rand.js';
import { rgba, mix, darken, lighten } from './color.js';
import { MAT, pattern } from './tex.js';
import { paint, poly, ellipse, rrect, spline, glow } from './paint.js';
import { FONT, arrow, flame, grime, leaf, paperTag, rivet, rust, stave, strap, thread, tube, wound } from './items-parts.js';

const TAU = Math.PI * 2;
/** Width along a bow's limb: stout at the grip, thin at the tips. */
const limb = (tip, grip) => (t) => tip + (grip - tip) * (1 - Math.abs(2 * t - 1) ** 1.6);

/** The first bow anyone is handed, with the arrow on it back to front: people manage. */
export function shortbow(c, K) {
  const C = K.pal;
  c.rotate(-0.5);
  c.translate(-3, 0);
  thread(c, K, [[-7, -26], [-7, 26]], C.linen, 1);
  const line = tube(c, K, [[-8.4, -28], [-5, -24.5], [4.6, -13], [8.4, 0], [4.6, 13], [-5, 24.5], [-8.4, 28]], limb(2.4, 5.8), C.yew, {
    detail: (g) => grime(g, [-10, -30, 14, 30], 0.55, 0.2, 2),
  });
  wound(c, K, line, 0.42, 0.58, 6.6, C.leather, 6);
  wound(c, K, line, 0.035, 0.075, 3.6, C.linen, 3);
  wound(c, K, line, 0.925, 0.965, 3.6, C.linen, 3);
  thread(c, K, [[-7, 26], [-9.4, 29.5]], C.linen, 0.6); thread(c, K, [[-7, 26], [-5, 30]], C.linen, 0.6);
  arrow(c, K, 29, -21, -1, { head: 4.4, vane: 5, w: 2.5, feather: '#b5452f' });
}

/** A hedge, more or less, with a string on it. */
export function hedgebow(c, K) {
  const C = K.pal;
  const bark = mix(C.woodOld, C.moss, 0.42);
  c.rotate(-0.42);
  c.translate(-3, 0);
  thread(c, K, [[-7, -25], [-6.4, 26]], '#b9b487', 1);
  // the twigs that were never taken off
  tube(c, K, [[2, -17], [8, -21], [12.5, -27.5]], (t) => 2.4 - t * 1.2, bark);
  tube(c, K, [[7.6, 8], [13, 10.5], [17, 9]], (t) => 2.2 - t * 1.1, bark);
  tube(c, K, [[-1, 21], [4, 25.5], [5, 29]], (t) => 2 - t, bark);
  const line = tube(c, K, [[-8.6, -28], [-4, -23], [1.4, -18], [3, -11], [8.4, -5], [7, 3], [8.6, 9], [2, 16.5], [-0.4, 22], [-7.6, 28]], limb(2.8, 6), bark, {
    tex: MAT.wood, gloss: 0.1,
    detail: (g) => {
      g.fillStyle = rgba(darken(bark, 0.5), 0.6);
      for (const [x, y] of [[2, -16], [7, -4], [7.4, 8], [0, 20], [4, -9]]) { g.beginPath(); g.ellipse(x, y, 1.6, 1.1, 0.5, 0, TAU); g.fill(); }
      g.globalAlpha = 0.7; g.fillStyle = pattern(g, 'lichen', 0.14, 3, 8); g.fillRect(-12, -30, 30, 60); g.globalAlpha = 1;
    },
  });
  wound(c, K, line, 0.46, 0.56, 7, '#8a4a38', 4);
  arrow(c, K, -13, 27, 0, { head: 3.6, vane: 3.4, w: 2, feather: C.moss, col: bark });
  const g1 = '#6f8f3e'; const g2 = '#8aa64a';
  leaf(c, K, 12, -27, -0.4, 9.5, g2); leaf(c, K, 10, -24, 0.55, 8.5, g1); leaf(c, K, 7, -21, -2.3, 8, g1);
  leaf(c, K, 16.5, 9, 0.5, 9, g1); leaf(c, K, 15, 9.8, -0.7, 8, g2);
  leaf(c, K, 5, 28, 0.2, 9, g2); leaf(c, K, 3.6, 25.4, -0.5, 7.5, g1);
  leaf(c, K, -5, -25, -2.5, 7.5, g2); leaf(c, K, -7, 27, 2.5, 7, g1);
  // it was in flower at the time
  for (const [x, y] of [[8.4, -24.6], [13.2, 11.6]]) {
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; paint(c, K, ellipse(x + Math.cos(a) * 1.9, y + Math.sin(a) * 1.9, 1.6, 1.6), { col: '#f6ead8', box: [x - 3.6, y - 3.6, x + 3.6, y + 3.6], kind: 'ball', ao: 0.4, castK: 0.4 }); }
    c.fillStyle = '#d9a63a'; c.beginPath(); c.arc(x, y, 1.1, 0, TAU); c.fill();
  }
}

/** Taller than most of the people who own one. It takes a moment to draw, and a spider has noticed. */
export function longbow(c, K) {
  const C = K.pal;
  c.rotate(0.7);
  c.translate(-1, 0);
  // the web: it has been a while
  c.save();
  c.strokeStyle = 'rgba(246,244,236,0.8)'; c.lineWidth = 0.4; c.lineJoin = 'round';
  const spokes = [[-4.5, -34], [-4.5, -26], [-4.5, -19], [-3.2, -13], [1.7, -14]];
  c.beginPath(); for (const [x, y] of spokes.slice(1)) { c.moveTo(-3, -31); c.lineTo(x, y); }
  for (const k of [0.4, 0.66, 0.92]) spokes.slice(1).forEach(([x, y], i) => { const px = -3 + (x + 3) * k; const py = -31 + (y + 31) * k; if (i) c.lineTo(px, py); else c.moveTo(px, py); });
  c.stroke();
  c.restore();
  thread(c, K, [[-4.6, -36], [-4.6, 36]], C.linen, 1);
  const line = tube(c, K, [[-6, -39], [-3.6, -34], [2.6, -18], [5, 0], [2.6, 18], [-3.6, 34], [-6, 39]], limb(2.4, 5.6), mix(C.yew, C.woodDark, 0.12), {
    detail: (g) => { // heartwood and sapwood: a yew bow is two colours
      g.strokeStyle = rgba('#e3c08a', 0.55); g.lineWidth = 2;
      g.beginPath(); g.moveTo(-3, -36); g.quadraticCurveTo(13, 0, -3, 36); g.stroke();
      grime(g, [-10, -40, 12, 40], 0.5, 0.2, 4);
    },
  });
  wound(c, K, line, 0.44, 0.56, 6.6, '#9c3b29', 7);
  // broken once, and spliced
  wound(c, K, line, 0.73, 0.8, 5.4, C.linen, 6);
  // horn at the tips
  for (const s of [-1, 1]) paint(c, K, spline([[-3.2, s * 34.5], [-1.6, s * 35.6], [-5.4, s * 40.4], [-6.8, s * 39.4]], true, 0.6), { col: '#d9cfae', box: [-7, s * 37.5 - 3.4, -1.4, s * 37.5 + 3.4], kind: 'cyl', axis: 'y', gloss: 0.6, ao: 0.5 });
  // its arrows are the same length as other people's spears
  c.save(); c.translate(12.4, 1); c.rotate(-Math.PI / 2 + 0.05); arrow(c, K, -27, 28, 0, { head: 3.8, vane: 4.2, vaneLen: 13, w: 2.3, feather: '#e6dcc4' }); c.restore();
  // the spider, on its own thread
  c.save(); c.translate(-9.6, -7); c.rotate(-0.7);
  c.strokeStyle = 'rgba(246,244,236,0.7)'; c.lineWidth = 0.35; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -10); c.stroke();
  c.strokeStyle = '#2a2126'; c.lineWidth = 0.5; c.beginPath(); for (const s of [-1, 1]) for (const a of [-0.9, -0.3, 0.3, 0.9]) { c.moveTo(0, 1); c.quadraticCurveTo(s * 2, 1 + a * 2 - 1, s * 2.9, 1 + a * 3.4); } c.stroke();
  c.fillStyle = '#2a2126'; c.beginPath(); c.ellipse(0, 1.8, 1.4, 1.8, 0, 0, TAU); c.fill();
  c.restore();
}

/** Three bolts at once, and a cushion for the sit-down. */
export function clatterbow(c, K) {
  const C = K.pal;
  c.rotate(-0.72);
  c.translate(1, 0);
  // the stock
  const stock = new Path2D();
  stock.moveTo(-30, -4.4); stock.lineTo(-12, -4.6); stock.quadraticCurveTo(-9, -4.2, -6, -3.8); stock.lineTo(19, -3.6); stock.lineTo(19, 3.6); stock.lineTo(-6, 3.8); stock.quadraticCurveTo(-9, 4.2, -12, 4.6); stock.lineTo(-30, 4.4); stock.closePath();
  paint(c, K, stock, {
    col: C.wood, box: [-30, -4.6, 19, 4.6], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, ao: 0.4,
    detail: (g) => { grime(g, [-30, -5, 20, 5], 0.6, 0.2, 5); g.fillStyle = rgba(K.light.shadowCol, 0.6); g.fillRect(-4, -0.8, 23, 1.6); },
  });
  thread(c, K, [[4.5, -24.5], [-4, 0], [4.5, 24.5]], C.linen, 1.1);
  tube(c, K, [[3.6, -26.5], [6.5, -23], [13.4, -12], [15.4, 0], [13.4, 12], [6.5, 23], [3.6, 26.5]], limb(2.6, 5.4), C.iron, { tex: MAT.iron, gloss: 0.7, detail: (g) => rust(g, [0, -28, 20, 28], 0.95, 0.16, 4) });
  // lashings where the steel crosses the stock
  for (const d of [-1, 1]) { c.save(); c.translate(14.4, 0); c.rotate(d * 0.7); for (let i = -1; i <= 1; i++) { c.lineCap = 'round'; c.strokeStyle = darken(C.linen, 0.55); c.lineWidth = 1.7; c.beginPath(); c.moveTo(-5.4, i * 1.7); c.lineTo(5.4, i * 1.7); c.stroke(); c.strokeStyle = C.linen; c.lineWidth = 0.95; c.stroke(); } c.restore(); }
  // the bolts, spread like a hand of cards: all three go at once
  for (const d of [-1, 1]) { c.save(); c.translate(-6, 0); c.rotate(d * 0.25); arrow(c, K, 1, 33, 0, { head: 3.6, vane: 3, vaneLen: 8, w: 2, feather: '#e2d3ac' }); c.restore(); }
  arrow(c, K, -4, 31, 0, { head: 4, vane: 3.2, vaneLen: 9, w: 2.3, feather: '#b5452f' });
  // the nut and the trigger
  rivet(c, K, -5.6, 0, 2, C.brass);
  // the cushion
  const cu = spline([[-31.6, -9, 0.3], [-23, -8.8], [-14.4, -9, 0.3], [-14.4, 0], [-14.4, 9, 0.3], [-23, 8.8], [-31.6, 9, 0.3], [-31.6, 0]], true, 0.6);
  paint(c, K, cu, {
    col: C.plum, box: [-32, -9.4, -14, 9.4], kind: 'ball', tex: MAT.wool, ao: 0.7, light: 1.2,
    detail: (g) => { g.strokeStyle = rgba('#cda24a', 0.8); g.lineWidth = 0.8; g.stroke(cu); g.strokeStyle = rgba(K.light.shadowCol, 0.6); g.lineWidth = 0.6; for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; g.beginPath(); g.moveTo(-23 + Math.cos(a) * 1.6, Math.sin(a) * 1.6); g.lineTo(-23 + Math.cos(a) * 5, Math.sin(a) * 5); g.stroke(); } grime(g, [-32, -10, -13, 10], 0.4, 0.2, 7); },
  });
  rivet(c, K, -23, 0, 1.3, '#cda24a');
  for (const [x, y] of [[-31.6, -9], [-14.4, -9], [-31.6, 9], [-14.4, 9]]) { c.strokeStyle = '#a57f34'; c.lineWidth = 0.7; for (let i = -1; i <= 1; i++) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.sign(x + 23) * 2.6 + i * 0.9, y + Math.sign(y) * 2.6 - i * 0.9); c.stroke(); } }
}

/** An axe head at (0, 0), its edge to the right: `o.r` how far the edge reaches, `o.up`/`o.down` its corners. */
function axeHead(c, K, o) {
  const C = K.pal;
  const { r, up, down, neck = 4.6, seed = 1 } = o;
  const P = new Path2D();
  P.moveTo(-3.4, -neck); P.quadraticCurveTo(r * 0.4, -neck - 0.4, r * 0.78, up);
  P.quadraticCurveTo(r * 1.22, (up + down) * 0.4, r * (o.beard ?? 0.72), down);
  P.quadraticCurveTo(r * 0.42, neck + 1.4, -3.4, neck); P.closePath();
  const box = [-3.4, up, r * 1.08, down];
  paint(c, K, P, {
    col: mix(C.iron, C.tin, 0.3), box, kind: 'soft', tex: MAT.iron, gloss: 0.6, ao: 0.45, light: 1.3, shade: 0.9,
    detail: (g) => {
      rust(g, box, 1, 0.17, seed);
      grime(g, box, 0.5, 0.2, seed);
    },
    over: (g) => {
      // the ground edge: bright, with a shoulder behind it, and notched
      const e = new Path2D();
      e.moveTo(r * 0.78, up); e.quadraticCurveTo(r * 1.22, (up + down) * 0.4, r * (o.beard ?? 0.72), down);
      const shine = g.createLinearGradient(0, up, 0, down);
      shine.addColorStop(0, 'rgba(238,241,240,0.85)'); shine.addColorStop(0.5, 'rgba(206,212,214,0.7)'); shine.addColorStop(1, 'rgba(150,156,164,0.65)');
      g.strokeStyle = shine; g.lineWidth = r * 0.19; g.stroke(e);
      g.strokeStyle = rgba(K.light.shadowCol, 0.4); g.lineWidth = r * 0.03;
      g.save(); g.translate(-r * 0.105, 0); g.stroke(e); g.restore();
      g.strokeStyle = 'rgba(255,252,240,0.7)'; g.lineWidth = r * 0.04; g.stroke(e);
      rust(g, box, 0.45, 0.13, seed + 2);
      const q = rng(seed * 17);
      for (let i = 0; i < 4; i++) { const t = 0.15 + q() * 0.7; const x = (1 - t) * (1 - t) * r * 0.78 + 2 * t * (1 - t) * r * 1.22 + t * t * r * (o.beard ?? 0.72); const y = (1 - t) * (1 - t) * up + 2 * t * (1 - t) * (up + down) * 0.4 + t * t * down; g.fillStyle = rgba(K.light.shadowCol, 0.85); g.beginPath(); g.moveTo(x + 0.6, y - 0.9); g.lineTo(x - 1.3, y); g.lineTo(x + 0.6, y + 0.8); g.fill(); }
    },
  });
}
/** The iron behind the haft: the poll. */
function poll(c, K, w, h, col = K.pal.ironDark) {
  paint(c, K, rrect(-w, -h, w, h * 2, 0.8), { col, box: [-w, -h, 0, h], kind: 'cyl', axis: 'x', tex: MAT.iron, gloss: 0.5, ao: 0.5, detail: (g) => rust(g, [-w, -h, 0, h], 0.9, 0.16, 9) });
}

/** For wood. There is some still in it. */
export function handaxe(c, K) {
  const C = K.pal;
  c.rotate(0.5);
  c.translate(-4, 1);
  const line = tube(c, K, [[2.6, 29], [0.4, 22], [-0.8, 8], [0.4, -8], [0, -23]], (t) => (t < 0.1 ? 6.6 - t * 14 : 5.2), C.wood, { detail: (g) => grime(g, [-6, -26, 8, 32], 0.6, 0.2, 1) });
  wound(c, K, line, 0.12, 0.36, 6, C.leather, 8);
  c.save(); c.translate(0.2, -13);
  poll(c, K, 6.4, 4.4);
  axeHead(c, K, { r: 21, up: -11.5, down: 16, beard: 0.6, seed: 3 });
  // the eye and its wedge
  paint(c, K, rrect(-3.6, -6, 7, 12, 1.4), { col: C.ironDark, box: [-3.6, -6, 3.4, 6], kind: 'cyl', axis: 'y', tex: MAT.iron, gloss: 0.6, ao: 0.5, detail: (g) => rust(g, [-4, -6, 4, 6], 0.8, 0.15, 2) });
  // a chip of the last thing that behaved like wood
  c.save(); c.translate(20.4, 2.4); c.rotate(-0.5);
  paint(c, K, poly([[-4.4, -1.7], [5, -3.2], [8.6, -0.8], [6.6, 0.2], [8, 1.8], [-3, 2.2]]), { col: '#d9b27c', box: [-4.4, -3.2, 8.6, 2.2], kind: 'flat', face: [-0.2, -0.8], tex: MAT.woodAcross, ao: 0.4 });
  c.restore();
  c.restore();
}

/** One hatchet, for hanging in pairs. */
function hatchet(c, K, seed) {
  const C = K.pal;
  const line = tube(c, K, [[1.6, 27], [0, 20], [-0.6, 4], [0, -20]], (t) => (t < 0.1 ? 5.4 - t * 10 : 4.4), seed % 2 ? C.wood : mix(C.wood, C.woodDark, 0.35), { detail: (g) => grime(g, [-6, -26, 8, 32], 0.6, 0.2, seed) });
  wound(c, K, line, 0.1, 0.24, 5, seed % 2 ? C.leather : '#6b4a52', 5);
  c.save(); c.translate(0, -12.5);
  poll(c, K, 5.6, 3.4);
  axeHead(c, K, { r: 15.5, up: -9, down: 9.4, beard: 0.74, neck: 3.8, seed: seed + 4 });
  paint(c, K, rrect(-3, -4.8, 6, 9.6, 1.2), { col: C.ironDark, box: [-3, -4.8, 3, 4.8], kind: 'cyl', axis: 'y', tex: MAT.iron, gloss: 0.6, ao: 0.5, detail: (g) => rust(g, [-3, -5, 3, 5], 0.8, 0.15, seed) });
  c.restore();
}
/** Two of them, and the matter of the spare is still open. */
export function hatchets(c, K) {
  c.save(); c.translate(3.4, -1); c.scale(-1, 1); c.rotate(0.62); hatchet(c, K, 2); c.restore();
  c.save(); c.translate(-3.4, -1); c.rotate(0.62); hatchet(c, K, 1); c.restore();
  paperTag(c, K, -15.5, 14.4, 0.12, 21, 9.6, 'SPARE', 6);
  paperTag(c, K, 15.5, 14.4, -0.1, 21, 9.6, 'SPARE', 6);
}

/** Great is a measurement: the haft is marked in inches. */
export function greataxe(c, K) {
  const C = K.pal;
  c.rotate(0.36);
  stave(c, K, -26, 32, 5, mix(C.wood, '#e2c48e', 0.3), {
    foot: 1.12, seed: 6,
    detail: (g) => {
      g.strokeStyle = rgba('#241812', 0.9); g.lineWidth = 0.75;
      for (let i = 0, y = 7; y < 23; y += 2.1, i++) { g.beginPath(); g.moveTo(2.8, y); g.lineTo(i % 4 === 0 ? -1.8 : 0.6, y); g.stroke(); }
    },
  });
  for (const y of [25, 30]) strap(c, K, rrect(-3.2, y - 1.5, 6.4, 3, 0.6), [-3.2, y - 1.5, 3.2, y + 1.5]);
  c.save(); c.translate(0, -11);
  c.save(); c.scale(-1, 1); axeHead(c, K, { r: 22.5, up: -15.5, down: 16, beard: 0.78, neck: 4.4, seed: 8 }); c.restore();
  axeHead(c, K, { r: 22.5, up: -15.5, down: 16, beard: 0.78, neck: 4.4, seed: 5 });
  paint(c, K, rrect(-4.2, -8, 8.4, 16, 1.6), { col: C.ironDark, box: [-4.2, -8, 4.2, 8], kind: 'cyl', axis: 'y', tex: MAT.iron, gloss: 0.7, ao: 0.5, detail: (g) => rust(g, [-5, -8, 5, 8], 0.8, 0.15, 3) });
  rivet(c, K, 0, -4.4, 1.3); rivet(c, K, 0, 4.4, 1.3);
  c.restore();
  paint(c, K, poly([[-2.4, -25], [0, -33], [2.4, -25]]), { col: C.iron, box: [-2.4, -33, 2.4, -25], kind: 'cyl', axis: 'y', tex: MAT.iron, gloss: 0.8, ao: 0.4 });
}

/** Retired from forestry. It still has some of the orchard on it. */
export function orchardfeller(c, K) {
  const C = K.pal;
  c.rotate(0.44);
  c.translate(-6, 1);
  const line = tube(c, K, [[5.6, 31], [2.2, 25], [-0.8, 10], [0.6, -6], [0, -25]], (t) => (t < 0.1 ? 7.6 - t * 18 : 5.4), mix(C.woodOld, C.woodDark, 0.25), { detail: (g) => grime(g, [-8, -28, 10, 34], 0.7, 0.2, 8) });
  wound(c, K, line, 0.42, 0.5, 6, C.linen, 4);
  c.save(); c.translate(0, -12.5);
  poll(c, K, 9, 6.4);
  axeHead(c, K, { r: 27, up: -15.4, down: 19, beard: 0.62, neck: 7, seed: 12 });
  paint(c, K, rrect(-4, -8, 8, 16, 1.4), { col: C.ironDark, box: [-4, -8, 4, 8], kind: 'cyl', axis: 'y', tex: MAT.iron, gloss: 0.6, ao: 0.5, detail: (g) => rust(g, [-5, -8, 5, 8], 0.85, 0.15, 6) });
  c.restore();
  // the incident: an apple, cored on the corner of the blade
  c.save(); c.translate(15.6, 9.4); c.rotate(-0.3);
  const apple = new Path2D();
  apple.moveTo(0, -6.6); apple.bezierCurveTo(4, -9.4, 10, -7, 9.4, -0.4); apple.bezierCurveTo(9, 6, 4.4, 9.8, 0, 8); apple.bezierCurveTo(-4.4, 9.8, -9, 6, -9.4, -0.4); apple.bezierCurveTo(-10, -7, -4, -9.4, 0, -6.6); apple.closePath();
  paint(c, K, apple, {
    col: '#c43a26', box: [-9.6, -8.6, 9.6, 9], kind: 'ball', gloss: 0.6, ao: 0.6, light: 1.5, tex: [['mottle', 0.2, 'overlay', 0.4]],
    detail: (g) => {
      const y = g.createRadialGradient(5, 4, 0, 5, 4, 10); y.addColorStop(0, 'rgba(232,186,76,0.85)'); y.addColorStop(1, 'rgba(232,186,76,0)'); g.fillStyle = y; g.fillRect(-10, -10, 20, 20);
      g.fillStyle = '#4a1a12'; g.beginPath(); g.ellipse(0, -6.4, 2.6, 1, 0, 0, TAU); g.fill();
    },
    over: (g) => { g.fillStyle = 'rgba(255,248,230,0.75)'; g.beginPath(); g.ellipse(-4.4, -3.4, 1.7, 1, -0.7, 0, TAU); g.fill(); },
  });
  thread(c, K, [[0, -6.2], [0.6, -9], [2.4, -11]], C.woodDark, 1.4, true);
  leaf(c, K, 1.4, -9.4, -0.25, 9, '#7a9a3e');
  c.restore();
}

/** A clay pot of bad intentions, already leaving its puddle. */
export function firepot(c, K) {
  const C = K.pal;
  const clay = '#a85e3a';
  // the puddle, and what lives on it
  const pud = spline([[-25, 26], [-14, 22.4], [2, 23.4], [16, 22], [27, 25.6], [18, 29.6], [0, 28.8], [-16, 30.4]], true, 0.6);
  paint(c, K, pud, { col: '#2a1a14', box: [-25, 22, 27, 30.4], kind: 'flat', face: [0, -1], ao: 0, shade: 0.4, light: 0.3, over: (g) => { glow(g, 0, 25, 24, '#ff8a2c', 0.8, 'screen', 0.3); g.strokeStyle = 'rgba(255,196,110,0.7)'; g.lineWidth = 0.8; g.stroke(pud); } });
  flame(c, -20, 26, 9, -1); flame(c, 21, 25.6, 11, 1.2);
  // the pot
  const body = spline([[-6.4, -10.4, 0.3], [-15, -3], [-18.6, 8], [-14, 19.6], [-7, 24.4, 0.4], [7, 24.4, 0.4], [14, 19.6], [18.6, 8], [15, -3], [6.4, -10.4, 0.3]], true, 0.6);
  paint(c, K, body, {
    col: clay, box: [-18.6, -10.4, 18.6, 24.4], kind: 'ball', tex: MAT.stone, ao: 0.7, light: 1.2, gloss: 0.3,
    detail: (g) => {
      g.strokeStyle = rgba(darken(clay, 0.5), 0.8); g.lineWidth = 0.9; // thrown on a wheel: rings, and a scratched zigzag
      for (const y of [-2, 15.6]) { g.beginPath(); g.moveTo(-20, y - 1); g.quadraticCurveTo(0, y + 4, 20, y - 1); g.stroke(); }
      g.beginPath(); for (let i = 0; i <= 14; i++) { const x = -19.6 + i * 2.8; const y = 3 + 4.4 * (1 - (x / 20) ** 2) + (i % 2 ? 3.4 : -1); if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.lineWidth = 1.2; g.stroke();
      const s = g.createLinearGradient(0, 24, 0, 8); s.addColorStop(0, 'rgba(20,12,10,0.8)'); s.addColorStop(1, 'rgba(20,12,10,0)'); g.fillStyle = s; g.fillRect(-20, 6, 40, 20);
      const t = g.createLinearGradient(0, -11, 0, -1); t.addColorStop(0, 'rgba(20,12,10,0.7)'); t.addColorStop(1, 'rgba(20,12,10,0)'); g.fillStyle = t; g.fillRect(-20, -12, 40, 12);
    },
    over: (g) => { // it has begun to leak, from the inside
      g.lineJoin = 'round';
      for (const [w, col] of [[2.6, 'rgba(255,120,30,0.55)'], [1.1, '#ffd48a']]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(7, -1); g.lineTo(5, 6); g.lineTo(9.4, 10); g.lineTo(7.6, 17); g.moveTo(9.4, 10); g.lineTo(13, 12.4); g.stroke(); }
      glow(g, 8, 8, 13, '#ff8a2c', 0.6);
    },
  });
  // neck, lip and a wad of rag
  paint(c, K, rrect(-6.6, -14, 13.2, 5.4, 1), { col: darken(clay, 0.1), box: [-6.6, -14, 6.6, -8.6], kind: 'cyl', axis: 'y', tex: MAT.stone, ao: 0.5 });
  paint(c, K, rrect(-8.6, -17, 17.2, 4.4, 2), { col: lighten(clay, 0.06), box: [-8.6, -17, 8.6, -12.6], kind: 'cyl', axis: 'x', tex: MAT.stone, ao: 0.4, light: 1.3 });
  paint(c, K, spline([[-5, -15.6], [-6, -19], [-2, -21.4], [2.4, -20.4], [5.6, -21.6], [6, -17.6], [4.4, -15.6]], true, 0.6), { col: C.linen, box: [-6, -21.6, 6, -15.4], kind: 'soft', tex: MAT.linen, ao: 0.6, detail: (g) => { const s = g.createLinearGradient(0, -22, 0, -16); s.addColorStop(0, 'rgba(20,10,8,0.9)'); s.addColorStop(1, 'rgba(20,10,8,0)'); g.fillStyle = s; g.fillRect(-7, -22, 14, 7); } });
  flame(c, 0.4, -18.6, 13.4, 2);
}

/** Meant for a ballista. Somebody has fitted it with the handle off a suitcase. */
export function ballistabolt(c, K) {
  const C = K.pal;
  c.rotate(-0.72);
  const shaft = rrect(-27, -3.6, 48, 7.2, 1);
  // the vanes: planks, nailed on
  for (const d of [-1, 1]) {
    const V = poly([[-36, d * 11], [-24, d * 11.4], [-12, d * 3.2], [-34, d * 3.2]]);
    paint(c, K, V, {
      col: mix(C.woodOld, '#a04a34', 0.55), box: [-36, Math.min(d * 3, d * 11.4), -12, Math.max(d * 3, d * 11.4)], kind: 'flat', face: [0, d < 0 ? -1 : 0.4], tex: MAT.woodAcross, ao: 0.4,
      detail: (g) => { grime(g, [-36, -12, -12, 12], 0.7, 0.2, d + 3); g.strokeStyle = rgba(K.light.shadowCol, 0.5); g.lineWidth = 0.5; g.beginPath(); g.moveTo(-35, d * 7.4); g.lineTo(-17, d * 7.2); g.stroke(); },
    });
    rivet(c, K, -29, d * 5.4, 0.9); rivet(c, K, -20, d * 5, 0.9);
  }
  paint(c, K, shaft, {
    col: C.wood, box: [-27, -3.6, 21, 3.6], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, ao: 0.4,
    detail: (g) => { grime(g, [-30, -4, 22, 4], 0.6, 0.2, 5); g.strokeStyle = rgba(K.light.shadowCol, 0.5); g.lineWidth = 0.6; g.beginPath(); g.moveTo(-10, 0.6); g.lineTo(6, 1.4); g.moveTo(2, -1.6); g.lineTo(16, -1.2); g.stroke(); },
  });
  // the head: more plough than arrow
  const head = poly([[40, 0], [21, -11.4], [24.4, -3.6], [17, -3.8], [17, 3.8], [24.4, 3.6], [21, 11.4]]);
  paint(c, K, head, {
    col: C.iron, box: [17, -11.4, 40, 11.4], kind: 'cyl', axis: 'x', tex: MAT.iron, gloss: 0.8, ao: 0.4, light: 1.3,
    detail: (g) => rust(g, [16, -12, 41, 12], 1, 0.18, 4),
    over: (g) => { g.strokeStyle = rgba('#eef1f3', 0.8); g.lineWidth = 0.9; g.beginPath(); g.moveTo(21, -11.4); g.lineTo(40, 0); g.stroke(); g.strokeStyle = rgba(K.light.shadowCol, 0.7); g.lineWidth = 0.7; g.beginPath(); g.moveTo(39, 0); g.lineTo(24, 0); g.stroke(); },
  });
  for (const x of [-26.6, 13]) strap(c, K, rrect(x, -4.4, 4.4, 8.8, 0.8), [x, -4.4, x + 4.4, 4.4]);
  // the handle
  const line = tube(c, K, [[-11, -4], [-10, -9.6], [-3.4, -11.8], [3.4, -9.6], [4.4, -4]], (t) => 3 + 2 * Math.sin(t * Math.PI), C.leather, { tex: MAT.leather, gloss: 0.5 });
  c.save(); c.strokeStyle = rgba('#e8d3a4', 0.85); c.lineWidth = 0.5; c.setLineDash([1.3, 1.1]); c.beginPath(); line.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); c.restore();
  for (const x of [-11, 4.4]) {
    paint(c, K, rrect(x - 2.2, -4.6, 4.4, 9.4, 0.8), { col: C.leatherDark, box: [x - 2.2, -4.6, x + 2.2, 4.8], kind: 'cyl', axis: 'x', tex: MAT.leather, ao: 0.4 });
    rivet(c, K, x, -2.2, 1.2, C.brass);
  }
}

/** It plays one note, and the note is written on it in case of doubt. */
export function thunderhorn(c, K) {
  const C = K.pal;
  c.translate(-1, 1);
  const width = (t) => 3.8 + 18.6 * t ** 1.35;
  // the strap it hangs by
  thread(c, K, [[-20, 21], [-22, 4], [-6, -10], [7, -4]], C.leatherDark, 2, true);
  const horn = tube(c, K, [[-27, 13], [-22, 20], [-11, 21], [2, 14], [11, 1], [15.4, -13]], width, '#d8c49a', {
    tex: MAT.bone, gloss: 0.45,
    detail: (g) => { // pale at the bell, nearly black at the mouthpiece, and ringed like any horn
      const d = g.createLinearGradient(-28, 16, 14, -8); d.addColorStop(0, 'rgba(38,24,18,0.95)'); d.addColorStop(0.4, 'rgba(74,46,28,0.7)'); d.addColorStop(1, 'rgba(120,86,48,0)');
      g.fillStyle = d; g.fillRect(-32, -30, 70, 64);
      grime(g, [-32, -30, 34, 34], 0.5, 0.22, 6);
    },
  });
  // brass bands
  const at = (t) => horn[Math.round(t * (horn.length - 1))];
  const ring = (t, w) => {
    const [x, y] = at(t); const [x2, y2] = at(Math.min(1, t + 0.03));
    c.save(); c.translate(x, y); c.rotate(Math.atan2(y2 - y, x2 - x));
    const h = width(t) / 2 + 0.8;
    paint(c, K, spline([[-w / 2, -h, 0.2], [w / 2, -h - 0.4, 0.2], [w / 2 + 1.6, 0], [w / 2, h + 0.4, 0.2], [-w / 2, h, 0.2], [-w / 2 + 1.6, 0]], true, 0.6), {
      col: C.brass, box: [-w / 2, -h, w / 2 + 1.4, h], kind: 'cyl', axis: 'x', tex: MAT.tin, gloss: 1, ao: 0.4, light: 1.3,
      detail: (g) => { g.globalAlpha = 0.55; g.fillStyle = pattern(g, 'lichen', 0.13, t * 90, 4); g.fillRect(-w, -h - 1, w * 2 + 2, h * 2 + 2); },
    });
    c.restore();
  };
  ring(0.13, 3); ring(0.46, 3.4);
  // the one note, inlaid
  c.save(); c.translate(6.6, 8.6); c.rotate(0.12); c.scale(1.08, 1.08);
  c.fillStyle = '#2a1c18'; c.strokeStyle = '#2a1c18'; c.lineWidth = 1.5; c.lineCap = 'round';
  c.beginPath(); c.ellipse(-1.4, 3.4, 2.9, 2.1, -0.4, 0, TAU); c.fill(); c.beginPath(); c.moveTo(1, 2.6); c.lineTo(1, -6.6); c.quadraticCurveTo(1.6, -4, 4.6, -3); c.stroke();
  c.restore();
  // the bell of it
  c.save(); c.translate(16.6, -16.6); c.rotate(0.3);
  paint(c, K, ellipse(0, 0, 13, 6.8), { col: C.brass, box: [-13, -6.8, 13, 6.8], kind: 'soft', tex: MAT.tin, gloss: 1, ao: 0.3, light: 1.5, detail: (g) => { g.globalAlpha = 0.5; g.fillStyle = pattern(g, 'lichen', 0.13, 4, 4); g.fillRect(-13, -7, 26, 14); } });
  const hole = ellipse(0.2, 0.3, 10, 4.7);
  c.fillStyle = '#1c1214'; c.fill(hole);
  c.save(); c.clip(hole); const d = c.createLinearGradient(-8, -4, 8, 5); d.addColorStop(0, 'rgba(0,0,0,0.5)'); d.addColorStop(1, 'rgba(206,164,110,0.65)'); c.fillStyle = d; c.fillRect(-12, -6, 24, 12); c.restore();
  // the note was a strong one: a split, stitched with wire
  c.strokeStyle = 'rgba(30,18,16,0.9)'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(-6.4, 4.6); c.lineTo(-7.4, 8); c.lineTo(-5.6, 11); c.lineTo(-7, 14); c.stroke();
  for (const [x, y] of [[-7, 8.4], [-6, 11.4]]) { c.strokeStyle = '#c7ccd0'; c.lineWidth = 0.7; c.beginPath(); c.moveTo(x - 1.8, y - 0.4); c.lineTo(x + 1.8, y + 0.6); c.stroke(); }
  c.restore();
  // the mouthpiece
  c.save(); c.translate(-27, 12); c.rotate(-0.55);
  paint(c, K, rrect(-3, -4.4, 6, 4.8, 1.2), { col: C.brass, box: [-3, -4.4, 3, 0.4], kind: 'cyl', axis: 'y', tex: MAT.tin, gloss: 1, ao: 0.5 });
  c.restore();
}

/** Not ale. This has been established. */
export function powderkeg(c, K) {
  const C = K.pal;
  c.translate(-1, 4);
  c.rotate(-0.06);
  const side = (y) => 13.6 + 4.6 * (1 - ((y - 3) / 20) ** 2);
  const body = new Path2D();
  body.moveTo(-13.6, -17); body.quadraticCurveTo(-23.4, 3, -13.6, 23); body.quadraticCurveTo(0, 27.6, 13.6, 23); body.quadraticCurveTo(23.4, 3, 13.6, -17); body.closePath();
  paint(c, K, body, {
    col: C.wood, box: [-18.4, -17, 18.4, 26], kind: 'cyl', axis: 'y', tex: MAT.wood, ao: 0.5,
    detail: (g) => {
      g.lineWidth = 0.7;
      for (let i = -3; i <= 3; i++) { const x = i * 5; g.strokeStyle = rgba(K.light.shadowCol, 0.75); g.beginPath(); g.moveTo(x * 0.78, -18); g.quadraticCurveTo(x * 1.22, 3, x * 0.78, 27); g.stroke(); g.strokeStyle = rgba(K.light.keyCol, 0.25); g.beginPath(); g.moveTo(x * 0.78 + 0.7, -18); g.quadraticCurveTo(x * 1.22 + 0.7, 3, x * 0.78 + 0.7, 27); g.stroke(); }
      grime(g, [-19, -18, 19, 28], 0.8, 0.22, 3);
      g.font = `900 9.4px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      for (const [dx, col] of [[0.5, rgba('#1a100c', 0.6)], [0, '#efe0bc']]) { g.fillStyle = col; g.fillText('NOT', dx - 0.5, 1.4 + dx); g.fillText('ALE', dx + 0.5, 10.4 + dx); }
      g.globalAlpha = 0.45; g.globalCompositeOperation = 'multiply'; g.fillStyle = pattern(g, 'blotch', 0.12, 5, 9); g.fillRect(-19, -6, 38, 24);
    },
  });
  // hoops
  for (const y of [-12.6, -5.4, 16.6, 22]) {
    const h = side(y) * 0.99; const s = 2.2;
    const H = new Path2D(); H.moveTo(-h, y - s / 2 - 0.4); H.quadraticCurveTo(0, y + 4.2, h, y - s / 2 - 0.4); H.lineTo(h, y + s / 2 + 0.6); H.quadraticCurveTo(0, y + 4.4 + s, -h, y + s / 2 + 0.6); H.closePath();
    strap(c, K, H, [-h, y - 2, h, y + 5], { axis: 'y', rust: 1 });
  }
  // the lid, sunk inside the rim, and a scatter of what is in it
  paint(c, K, ellipse(0, -17, 13.8, 4.6), { col: C.woodDark, box: [-13.8, -21.6, 13.8, -12.4], kind: 'flat', face: [0, -1], tex: MAT.woodAcross, ao: 0.2 });
  paint(c, K, ellipse(0.3, -16.6, 11.8, 3.5), { col: C.woodOld, box: [-12, -20, 12, -13], kind: 'flat', face: [0, -0.8], tex: MAT.woodAcross, ao: 0.6, detail: (g) => { const r = rng(4); g.fillStyle = '#1c1618'; for (let i = 0; i < 26; i++) { g.beginPath(); g.arc((r() - 0.5) * 16 + 3, -16.6 + (r() - 0.5) * 5, 0.35 + r() * 0.4, 0, TAU); g.fill(); } } });
  // the fuse, which is already lit. Briskly
  tube(c, K, [[2, -17], [1, -23], [6, -27], [12, -25], [15.4, -28.6]], () => 1.9, '#cbb98e', { tex: MAT.linen });
  glow(c, 15.6, -29, 11, '#ffb14a', 0.95);
  c.fillStyle = '#fff3c4';
  c.beginPath(); for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; const r = i % 2 ? 1.5 : i % 4 ? 4.4 : 6.2; c.lineTo(15.6 + Math.cos(a) * r, -29 + Math.sin(a) * r); } c.fill();
  c.fillStyle = '#ff9a2e'; for (const [x, y] of [[21, -25], [23, -30], [19, -23], [10, -31]]) { c.beginPath(); c.arc(x, y, 0.8, 0, TAU); c.fill(); }
}
