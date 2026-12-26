// More weapons as they lie in the stash: a second longbow and crossbow, the hammers, and a second of each piece of siege
// gear. The first ones are in items-weapons.js.

import { rng } from './rand.js';
import { rgba, mix, darken, lighten } from './color.js';
import { MAT, pattern } from './tex.js';
import { paint, poly, ellipse, rrect, spline, fold, glow } from './paint.js';
import { FONT, arrow, bee, bend, flame, grime, leaf, paperTag, rivet, rust, stave, strap, thread, tube, wound } from './items-parts.js';

const TAU = Math.PI * 2;

/** The bar off a toll gate: the stripes, the counterweight and somebody's receipt are still on it. */
export function tollgatebow(c, K) {
  const C = K.pal;
  c.rotate(0.62);
  const pts = [[-7.4, -37], [-4.4, -32], [3.4, -17], [6, 0], [3.4, 17], [-4.4, 32], [-7.4, 37]];
  thread(c, K, [[-6, -35], [-6, 35]], C.linen, 1.1);
  const line = tube(c, K, pts, (t) => 3.4 + 3.6 * (1 - Math.abs(2 * t - 1) ** 1.6), '#e9dfc6', {
    tex: MAT.wood,
    detail: (g) => { // red and white, as the law requires
      const at = bend(pts);
      for (let i = 2; i < at.length - 4; i += 8) {
        g.fillStyle = C.woolRed;
        g.beginPath(); g.moveTo(at[i][0] - 9, at[i][1] - 2.4); g.lineTo(at[i][0] + 9, at[i][1] + 1); g.lineTo(at[i + 4][0] + 9, at[i + 4][1] + 1); g.lineTo(at[i + 4][0] - 9, at[i + 4][1] - 2.4); g.fill();
      }
      grime(g, [-12, -40, 14, 40], 0.7, 0.2, 3);
      g.globalAlpha = 0.5; g.fillStyle = pattern(g, 'lichen', 0.13, 6, 2); g.fillRect(-12, -40, 26, 80); g.globalAlpha = 1;
    },
  });
  wound(c, K, line, 0.44, 0.56, 8.4, C.leather, 7);
  // the counterweight, which is why it takes a moment
  c.save(); c.translate(-6.4, 35.4); c.rotate(0.42);
  paint(c, K, rrect(-6.4, -4.4, 12.8, 9.6, 1.6), { col: C.ironDark, box: [-6.4, -4.4, 6.4, 5.2], kind: 'cyl', axis: 'y', tex: MAT.iron, gloss: 0.6, ao: 0.6, detail: (g) => rust(g, [-7, -5, 7, 6], 1, 0.15, 4) });
  for (const x of [-3.6, 3.6]) rivet(c, K, x, 0.4, 1.2);
  c.restore();
  strap(c, K, poly([[-9.6, -38.4], [-4.4, -39.4], [-2.6, -34.6], [-7.6, -33.2]]), [-9.6, -39.4, -2.6, -33.2], { rust: 1 });
  c.save(); c.translate(0, 1); arrow(c, K, -13, 31, 0, { head: 4.6, vane: 4.6, vaneLen: 12, w: 2.6, feather: '#5f7a94' }); c.restore();
  c.save(); c.translate(-6, -16); c.rotate(-0.62); paperTag(c, K, -3, 0, 0.12, 15, 10, 'PAID', 5.6); c.restore();
}

/** A crossbow that somebody has married to a pepper mill. Both parties seem content. */
export function peppermill(c, K) {
  const C = K.pal;
  c.rotate(-0.72);
  c.translate(1, 0);
  thread(c, K, [[5.5, -23], [-3, 0], [5.5, 23]], C.linen, 1.1);
  // the mill: turned walnut, waisted, with a brass collar where it comes apart
  const col = mix(C.woodDark, '#7a3f24', 0.4);
  const body = spline([[-29, -5.6, 0.3], [-24, -8.6], [-17, -7.4], [-13, -4.2], [-8, -4.4], [-3, -7.6], [3, -7], [7, -4.4], [19, -3.8, 0.2], [19, 3.8, 0.2], [7, 4.4], [3, 7], [-3, 7.6], [-8, 4.4], [-13, 4.2], [-17, 7.4], [-24, 8.6], [-29, 5.6, 0.3]], true, 0.6);
  paint(c, K, body, {
    col, box: [-29, -8.6, 19, 8.6], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, gloss: 0.7, ao: 0.6, light: 1.3,
    detail: (g) => { g.strokeStyle = rgba(K.light.shadowCol, 0.65); g.lineWidth = 0.8; for (const x of [-25.4, -11, -5.4, 5.6]) { g.beginPath(); g.moveTo(x, -10); g.quadraticCurveTo(x + 2, 0, x, 10); g.stroke(); } grime(g, [-30, -9, 20, 9], 0.45, 0.2, 7); g.fillStyle = rgba(K.light.shadowCol, 0.6); g.fillRect(8, -0.9, 11, 1.8); },
  });
  paint(c, K, rrect(-18.4, -8.6, 3.4, 17.2, 1.2), { col: C.brass, box: [-18.4, -8.6, -15, 8.6], kind: 'cyl', axis: 'x', tex: MAT.tin, gloss: 1, ao: 0.4 });
  tube(c, K, [[4.6, -25], [7.4, -21.6], [13.6, -11], [15.4, 0], [13.6, 11], [7.4, 21.6], [4.6, 25]], (t) => 2.6 + 2.8 * (1 - Math.abs(2 * t - 1) ** 1.6), C.iron, { tex: MAT.iron, gloss: 0.7, detail: (g) => rust(g, [0, -27, 20, 27], 0.95, 0.16, 6) });
  for (const d of [-1, 1]) { c.save(); c.translate(14.4, 0); c.rotate(d * 0.7); for (let i = -1; i <= 1; i++) { c.lineCap = 'round'; c.strokeStyle = darken(C.linen, 0.55); c.lineWidth = 1.7; c.beginPath(); c.moveTo(-5.4, i * 1.7); c.lineTo(5.4, i * 1.7); c.stroke(); c.strokeStyle = C.linen; c.lineWidth = 0.95; c.stroke(); } c.restore(); }
  // three to the turn
  for (const d of [-1, 0, 1]) { c.save(); c.translate(-4, 0); c.rotate(d * 0.17); arrow(c, K, 2, 34 - Math.abs(d) * 2, 0, { head: 3.6, vane: 2.8, vaneLen: 8, w: 2, feather: d ? '#e2d3ac' : '#8c8a86' }); c.restore(); }
  // the crank, and its knob
  tube(c, K, [[-28, 0], [-33.4, 0], [-35, -5], [-33, -13]], () => 2.4, C.iron, { tex: MAT.iron, gloss: 0.8, detail: (g) => rust(g, [-38, -16, -26, 4], 0.7, 0.14, 2) });
  paint(c, K, ellipse(-32.6, -15.4, 3.9, 3.6), { col: C.woolRed, box: [-36.5, -19, -28.7, -11.8], kind: 'ball', gloss: 1, ao: 0.6, light: 1.4 });
  // some of it always gets on the table
  c.fillStyle = '#231a16';
  for (const [x, y, r] of [[26, 8.6, 1.4], [22.4, 12.4, 1.1], [30, 12, 1.2], [17.6, 15.6, 1.3], [26, 16.4, 0.9], [12.4, 27, 1.1]]) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.fillStyle = 'rgba(230,214,188,0.5)'; c.beginPath(); c.arc(x - r * 0.3, y - r * 0.3, r * 0.3, 0, TAU); c.fill(); c.fillStyle = '#231a16'; }
}

/** For tent pegs. This one gave up. */
export function tentmallet(c, K) {
  const C = K.pal;
  c.rotate(0.46);
  const line = tube(c, K, [[1.4, 31], [0, 20], [-0.6, 4], [0, -14]], (t) => (t < 0.08 ? 6.4 - t * 14 : 4.8), C.wood, { detail: (g) => grime(g, [-6, -20, 8, 34], 0.6, 0.2, 5) });
  wound(c, K, line, 0.06, 0.3, 5.8, '#8a5a3a', 8);
  // the head: a short length of elm, a good deal flatter at both ends than it was
  c.save(); c.translate(0, -15);
  const head = spline([[-20, -10.6, 0.4], [-17.4, -12.4, 0.4], [0, -12.8], [17.4, -12.4, 0.4], [20, -10.6, 0.4], [20.6, 0], [20, 10.6, 0.4], [17.4, 12.4, 0.4], [0, 12.8], [-17.4, 12.4, 0.4], [-20, 10.6, 0.4], [-20.6, 0]], true, 0.6);
  paint(c, K, head, {
    col: lighten(C.wood, 0.1), box: [-20.6, -12.8, 20.6, 12.8], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, ao: 0.6, light: 1.2,
    detail: (g) => {
      g.strokeStyle = rgba(C.woodDark, 0.6); g.lineWidth = 0.7;
      for (let i = 0; i < 7; i++) { const y = -10 + i * 3.3; g.beginPath(); g.moveTo(-21, y); g.bezierCurveTo(-8, y + 1.6, 6, y - 1.6, 21, y + 0.6); g.stroke(); }
      g.fillStyle = rgba(C.woodDark, 0.8); g.beginPath(); g.ellipse(9, 4, 3, 1.7, 0.2, 0, TAU); g.fill();
      grime(g, [-21, -13, 21, 13], 0.6, 0.2, 8);
      // the ends are bruised, and one has split
      for (const s of [-1, 1]) { const e = g.createLinearGradient(s * 21, 0, s * 13, 0); e.addColorStop(0, 'rgba(52,34,20,0.75)'); e.addColorStop(1, 'rgba(52,34,20,0)'); g.fillStyle = e; g.fillRect(s > 0 ? 13 : -21, -13, 8, 26); }
      g.strokeStyle = 'rgba(28,18,12,0.85)'; g.lineWidth = 0.9; g.beginPath(); g.moveTo(21, -3); g.lineTo(15, -2); g.lineTo(11, -4); g.stroke();
    },
  });
  for (const x of [-14.6, 11.4]) strap(c, K, rrect(x, -13.4, 3.4, 26.8, 0.9), [x, -13.4, x + 3.4, 13.4], { axis: 'x', rust: 1 });
  paint(c, K, rrect(-3.2, -14.8, 6.4, 3.2, 0.8), { col: C.woodDark, box: [-3.2, -14.8, 3.2, -11.6], kind: 'flat', face: [0, -1], tex: MAT.woodAcross, ao: 0.4 });
  c.restore();
  // the peg, bent double, with its rope still on
  c.save(); c.translate(17, 15); c.rotate(-0.5);
  tube(c, K, [[-3, -8], [-2.6, 1], [1, 7], [8, 8.4], [13, 5]], (t) => 5 - t * 3, '#c9a46e', { detail: (g) => grime(g, [-6, -10, 16, 12], 0.5, 0.2, 3) });
  tube(c, K, [[-7, -4.6], [-2.4, -3.4], [2.6, -4.8], [4, -9], [9, -11.4]], () => 2, C.linen, { tex: MAT.linen });
  c.restore();
}

/** Did their best: an anvil, a stick, and rather a lot of rope. */
export function anvilonastick(c, K) {
  const C = K.pal;
  c.rotate(0.2);
  const line = tube(c, K, [[3, 33], [1, 22], [2.4, 8], [0, -4]], () => 4.4, mix(C.woodOld, '#6f5a3e', 0.4), { detail: (g) => grime(g, [-6, -6, 10, 36], 0.6, 0.2, 9) });
  // it was a branch this morning
  tube(c, K, [[1.6, 18], [7, 14.4], [10, 9.6]], (t) => 2.4 - t, C.woodOld); leaf(c, K, 9.8, 10, -0.9, 8, '#7a9a3e'); leaf(c, K, 8, 13, 0.3, 7, '#6a8a36');
  const iron = mix(C.ironDark, C.iron, 0.45);
  const A = new Path2D();
  A.moveTo(-28, -22.4); A.quadraticCurveTo(-20, -21, -13, -24.4); A.lineTo(22, -24.4); A.lineTo(22, -16); A.quadraticCurveTo(12, -14, 8.4, -8);
  A.quadraticCurveTo(8.6, -3.4, 15, -0.4); A.lineTo(15, 4.6); A.lineTo(-13, 4.6); A.lineTo(-13, -0.4); A.quadraticCurveTo(-7, -3.4, -6.8, -8); A.quadraticCurveTo(-10, -13.4, -17, -14.6); A.quadraticCurveTo(-24, -16, -28, -22.4); A.closePath();
  paint(c, K, A, {
    col: iron, box: [-28, -24.4, 22, 4.6], kind: 'soft', tex: MAT.iron, gloss: 0.8, ao: 0.6, light: 1.35,
    detail: (g) => { rust(g, [-29, -25, 23, 6], 1, 0.18, 7); grime(g, [-29, -25, 23, 6], 0.5, 0.2, 2); g.fillStyle = '#17141a'; g.beginPath(); g.ellipse(15.6, -20.4, 2, 1, 0, 0, TAU); g.fill(); },
    over: (g) => { // the face, polished by other people's work
      const s = g.createLinearGradient(0, -24.4, 0, -20.6); s.addColorStop(0, 'rgba(240,243,244,0.85)'); s.addColorStop(1, 'rgba(240,243,244,0)'); g.fillStyle = s; g.fillRect(-13, -24.6, 36, 4.4);
      g.strokeStyle = rgba(K.light.shadowCol, 0.6); g.lineWidth = 0.7; g.beginPath(); g.moveTo(-13, -24); g.lineTo(-12.6, -14.6); g.stroke();
    },
  });
  // the rope, round and over and through
  const cord = (pts) => tube(c, K, pts, () => 2.3, '#cbb27c', { tex: MAT.linen });
  cord([[-5, 5.4], [-9.4, -6], [-4, -16], [1.4, -25.4]]); cord([[8, 5.4], [10.4, -6], [4.4, -16], [-2, -25.4]]); cord([[-7.4, -9.6], [0.6, -8], [9, -9.6]]);
  wound(c, K, line, 0.62, 0.86, 6.8, '#cbb27c', 6);
  tube(c, K, [[4, 8.6], [8.4, 12], [6.4, 18.6]], () => 1.9, '#cbb27c', { tex: MAT.linen });
}

/** A jar of last winter. It has not melted; it has not been told to. */
export function jarofjanuary(c, K) {
  const C = K.pal;
  // what has got out so far
  paint(c, K, spline([[-26, 25], [-14, 21.6], [2, 23], [17, 21.4], [27, 25.4], [15, 29.4], [-4, 28.4], [-18, 30]], true, 0.6), { col: '#e8f3f8', box: [-26, 21, 27, 30], kind: 'flat', face: [-0.2, -1], ao: 0.4, tex: [['mottle', 0.2, 'overlay', 0.4]] });
  const jar = spline([[-9, -13, 0.3], [-16.4, -6], [-18, 4], [-16.8, 20], [-13, 25, 0.4], [13, 25, 0.4], [16.8, 20], [18, 4], [16.4, -6], [9, -13, 0.3]], true, 0.6);
  paint(c, K, jar, {
    col: '#6f9fbd', box: [-18, -13, 18, 25], kind: 'ball', gloss: 0.5, ao: 0.7, light: 0.9, tex: [['mottle', 0.3, 'overlay', 0.25]],
    detail: (g) => { // a short dark afternoon, some time ago
      const s = g.createLinearGradient(0, -13, 0, 20); s.addColorStop(0, '#3f5f86'); s.addColorStop(0.55, '#8fb3cc'); s.addColorStop(1, '#e6eef2'); g.fillStyle = s; g.fillRect(-19, -14, 38, 40);
      g.fillStyle = '#f4f9fb'; g.beginPath(); g.moveTo(-20, 13); g.quadraticCurveTo(-8, 6.4, 2, 11); g.quadraticCurveTo(10, 14, 20, 8); g.lineTo(20, 27); g.lineTo(-20, 27); g.fill();
      g.strokeStyle = '#3a2c2a'; g.lineCap = 'round'; // a tree with nothing on it
      const br = (x, y, a, l, w) => { if (l < 1.6) return; const x2 = x + Math.cos(a) * l; const y2 = y + Math.sin(a) * l; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke(); br(x2, y2, a - 0.5, l * 0.7, w * 0.66); br(x2, y2, a + 0.42, l * 0.66, w * 0.62); };
      br(5, 12.4, -1.62, 6.6, 1.5);
      g.fillStyle = '#ffffff'; const r = rng(12); for (let i = 0; i < 30; i++) { g.globalAlpha = 0.5 + r() * 0.5; g.beginPath(); g.arc(-15 + r() * 30, -9 + r() * 24, 0.4 + r() * 0.55, 0, TAU); g.fill(); }
    },
    over: (g) => {
      g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 1.5; g.lineCap = 'round'; g.beginPath(); g.moveTo(-13.6, -4.6); g.quadraticCurveTo(-16, 4, -14.6, 14); g.stroke(); g.lineWidth = 0.7; g.beginPath(); g.moveTo(-10.6, -6.6); g.quadraticCurveTo(-12.4, -2, -12.4, 2); g.stroke();
      g.fillStyle = 'rgba(240,250,255,0.75)'; g.beginPath(); g.moveTo(-18, 25); for (let i = 0; i <= 12; i++) g.lineTo(-18 + i * 3, 21 - (i % 2 ? 4 : 0) - Math.abs(i - 6) * 0.7); g.lineTo(18, 25); g.fill(); // frost from the bottom up
    },
  });
  paint(c, K, rrect(-10, -16.4, 20, 4.4, 1.8), { col: '#a9cbdc', box: [-10, -16.4, 10, -12], kind: 'cyl', axis: 'x', gloss: 1, ao: 0.3 });
  // the lid: a scrap of cloth, tied down hard
  paint(c, K, spline([[-12.6, -13.4], [-10.6, -17], [-8.4, -21.6], [0, -23.6], [8.4, -21.6], [10.6, -17], [13, -13], [8, -14.4], [3, -12.6], [-3, -14.2], [-8, -12.4]], true, 0.6), {
    col: C.woolRed, box: [-12.6, -23.6, 13, -12.4], kind: 'ball', tex: MAT.linen, ao: 0.7, light: 1.2,
    detail: (g) => { g.fillStyle = 'rgba(244,234,210,0.85)'; for (let i = 0; i < 26; i++) { g.beginPath(); g.arc(-12 + (i % 7) * 4.1, -22.4 + Math.floor(i / 7) * 3, 0.75, 0, TAU); g.fill(); } },
  });
  tube(c, K, [[-10.4, -16.6], [0, -15.2], [10.4, -16.6]], () => 1.7, C.linen, { tex: MAT.linen });
  // icicles off the rim
  for (const [x, l] of [[-7.4, 7], [-3.6, 4.6], [6.4, 6], [9.4, 3.4]]) paint(c, K, poly([[x - 1.3, -12.2], [x + 1.3, -12.2], [x + 0.2, -12.2 + l]]), { col: '#d9eef8', box: [x - 1.3, -12.2, x + 1.3, -12.2 + l], kind: 'cyl', axis: 'y', gloss: 1, ao: 0.2 });
  paperTag(c, K, 9.4, -14, -0.16, 14, 9, 'JAN', 5.6);
  glow(c, -2, 6, 26, '#cfeaff', 0.35);
}

/** Off a church, with a piece of the church. */
export function lightningrod(c, K) {
  const C = K.pal;
  c.rotate(-0.72);
  const rod = rrect(-32, -1.9, 54, 3.8, 1);
  paint(c, K, rod, { col: mix(C.iron, C.ironDark, 0.4), box: [-32, -1.9, 22, 1.9], kind: 'cyl', axis: 'x', tex: MAT.iron, gloss: 0.8, ao: 0.4, detail: (g) => rust(g, [-33, -3, 23, 3], 1, 0.16, 5) });
  // the bracket, the nails, and the slate they were in
  paint(c, K, poly([[-31, 3], [-15, 2], [-12, 13], [-17, 17.4], [-24, 14], [-32, 16]]), { col: C.slate, box: [-32, 2, -12, 17.4], kind: 'flat', face: [-0.2, -0.4], tex: MAT.stone, ao: 0.5, detail: (g) => { g.strokeStyle = rgba(K.light.shadowCol, 0.6); g.lineWidth = 0.6; g.beginPath(); g.moveTo(-28, 4); g.lineTo(-24, 14); g.moveTo(-32, 9.4); g.lineTo(-14, 8); g.stroke(); g.globalAlpha = 0.7; g.fillStyle = pattern(g, 'lichen', 0.16, 3, 1); g.fillRect(-33, 1, 22, 18); } });
  for (const x of [-27, -17]) { strap(c, K, rrect(x - 1.6, -4.4, 3.2, 11.6, 0.7), [x - 1.6, -4.4, x + 1.6, 7.2], { rust: 1 }); rivet(c, K, x, 5.2, 1.1); }
  // a glass ball, for the look of it
  paint(c, K, ellipse(2, 0, 6.6, 6.6), { col: '#3f7a86', box: [-4.6, -6.6, 8.6, 6.6], kind: 'ball', gloss: 1, ao: 0.7, light: 1.5, over: (g) => { glow(g, 4.4, 3, 5, '#d6fbff', 0.8); g.fillStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.ellipse(-0.4, -2.8, 1.8, 1, 0.8, 0, TAU); g.fill(); } });
  for (const x of [-5.4, 8]) paint(c, K, rrect(x - 1, -3.4, 2.4, 6.8, 0.8), { col: C.brass, box: [x - 1, -3.4, x + 1.4, 3.4], kind: 'cyl', axis: 'x', tex: MAT.tin, gloss: 1, ao: 0.4 });
  // copper, wound round it by somebody in a hurry
  const coil = []; for (let i = 0; i <= 24; i++) coil.push([10 + i * 0.5, Math.sin(i * 1.05) * 3.4]);
  tube(c, K, coil, () => 1.5, C.copper, { tex: MAT.tin, gloss: 0.9 });
  const tip = poly([[37, 0], [25, -3.2], [21, -2], [21, 2], [25, 3.2]]);
  paint(c, K, tip, { col: C.copper, box: [21, -3.2, 37, 3.2], kind: 'cyl', axis: 'x', tex: MAT.tin, gloss: 1, ao: 0.4, light: 1.4, detail: (g) => { g.globalAlpha = 0.7; g.fillStyle = pattern(g, 'lichen', 0.12, 2, 7); g.fillRect(20, -4, 18, 8); } });
  // still full
  glow(c, 35, 0, 17, '#ffe45a', 0.75);
  c.lineJoin = 'round'; c.lineCap = 'round';
  for (const pts of [[[37, 0], [31, -7], [33.4, -10.4], [25, -17]], [[36, 1], [30.4, 7.4], [32.6, 11], [23, 16.4], [24, 20]], [[27, -2], [21, -9], [23, -12]]]) for (const [w, col] of [[3, 'rgba(255,214,60,0.6)'], [1.5, '#fff3a4'], [0.7, '#ffffff']]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); }
}

/** A blacksmith's bellows, still warm. */
export function smithsbellows(c, K) {
  const C = K.pal;
  c.rotate(0.62);
  // handles at the back
  for (const s of [-1, 1]) tube(c, K, [[-14, s * 5], [-22, s * 7.4], [-32, s * 7]], (t) => 4 + 1.6 * t, C.wood, { detail: (g) => grime(g, [-36, -12, -10, 12], 0.6, 0.2, s + 4) });
  // the leather, folded like a concertina between two boards
  const lung = spline([[-17, -13], [-6, -18], [6, -15], [16, -6], [19, 0], [16, 6], [6, 15], [-6, 18], [-17, 13], [-20, 0]], true, 0.6);
  paint(c, K, lung, {
    col: darken(C.leather, 0.2), box: [-20, -18, 19, 18], kind: 'ball', tex: MAT.leather, ao: 0.7,
    detail: (g) => { for (let i = -4; i <= 4; i++) fold(g, K, [[-19, i * 3.6], [-4, i * 4.6], [16, i * 1.4]], 0.9, 0.7); },
  });
  const board = spline([[-19, -8], [-10, -13], [2, -11.6], [12, -5.4], [17.4, 0, 0.3], [12, 5.4], [2, 11.6], [-10, 13], [-19, 8], [-20.6, 0]], true, 0.6);
  paint(c, K, board, {
    col: lighten(C.wood, 0.05), box: [-20.6, -13, 17.4, 13], kind: 'soft', tex: MAT.woodAcross, ao: 0.6, light: 1.2,
    detail: (g) => {
      grime(g, [-21, -14, 18, 14], 0.6, 0.2, 4);
      const s = g.createLinearGradient(17, 0, -4, 0); s.addColorStop(0, 'rgba(24,14,12,0.9)'); s.addColorStop(1, 'rgba(24,14,12,0)'); g.fillStyle = s; g.fillRect(-6, -14, 24, 28); // scorched at the business end
      g.fillStyle = '#1a1210'; g.beginPath(); g.arc(-7, 0, 3.3, 0, TAU); g.fill();
      g.strokeStyle = rgba('#2a1a12', 0.75); g.lineWidth = 0.8; g.beginPath(); g.arc(-7, 0, 6, 0, TAU); g.stroke();
      g.font = `900 6px ${FONT}`; g.textAlign = 'center'; g.fillStyle = rgba('#2a1a12', 0.75); g.save(); g.translate(5, 0); g.rotate(-Math.PI / 2); g.fillText('HOT', 0, 2); g.restore();
    },
  });
  for (const [x, y] of [[-16.6, -7.6], [-9.4, -11], [0, -10], [9, -5.4], [-16.6, 7.6], [-9.4, 11], [0, 10], [9, 5.4], [-18.4, 0]]) rivet(c, K, x, y, 1.2, C.brass);
  // the nozzle, and the forge's contribution
  paint(c, K, poly([[15, -4.4], [32, -2.4], [32, 2.4], [15, 4.4]]), { col: C.iron, box: [15, -4.4, 32, 4.4], kind: 'cyl', axis: 'x', tex: MAT.iron, gloss: 0.7, ao: 0.5, detail: (g) => rust(g, [14, -5, 33, 5], 0.9, 0.15, 3) });
  strap(c, K, rrect(14, -5.2, 3.4, 10.4, 0.8), [14, -5.2, 17.4, 5.2], { rust: 0.8 });
  glow(c, 31, 0, 13, '#ff8a2c', 0.9);
  c.save(); c.translate(31, 0); c.rotate(Math.PI / 2); flame(c, 0, 0, 13, 1); flame(c, -2.4, 0.6, 8, -1.4); flame(c, 2.6, 0.6, 8.6, 1.6); c.restore();
  c.fillStyle = '#ffd98a'; for (const [x, y, r] of [[40, -8, 0.8], [43, 4, 0.7], [36, 9, 0.9]]) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
}

/** A straw skep, occupied. */
export function beehive(c, K) {
  const C = K.pal;
  const straw = '#d2a550';
  paint(c, K, poly([[-25, 20], [25, 20], [28, 25.6], [-28, 25.6]]), { col: C.woodOld, box: [-28, 20, 28, 25.6], kind: 'flat', face: [-0.2, -0.8], tex: MAT.woodAcross, ao: 0.4, detail: (g) => grime(g, [-29, 19, 29, 27], 0.6, 0.2, 2) });
  for (const x of [-20, 16]) paint(c, K, rrect(x, 25.4, 5, 4.6, 0.6), { col: C.woodDark, box: [x, 25.4, x + 5, 30], kind: 'cyl', axis: 'y', tex: MAT.wood, ao: 0.4 });
  // rope of straw, coil on coil: lowest first
  const wide = [21.4, 22, 21.6, 20.2, 17.6, 13.6, 8];
  wide.forEach((w, i) => {
    const y = 17.4 - i * 6;
    const P = rrect(-w, y - 3.8, w * 2, 7.6, 3.8);
    paint(c, K, P, {
      col: i % 2 ? straw : darken(straw, 0.06), box: [-w, y - 3.8, w, y + 3.8], kind: 'cyl', axis: 'x', tex: MAT.linen, ao: 0.6, light: 1.2, castK: 0.7,
      detail: (g) => {
        g.lineWidth = 0.5; const r = rng(i + 3); for (let k = 0; k < 40; k++) { g.strokeStyle = rgba(r() < 0.5 ? '#7a5420' : '#f6dc9c', 0.5); const x = -w + r() * w * 2; g.beginPath(); g.moveTo(x, y - 4 + r() * 2); g.lineTo(x + 4, y + 2 + r() * 2); g.stroke(); }
        g.strokeStyle = 'rgba(84,54,24,0.7)'; g.lineWidth = 0.9; for (let x = -w + ((i % 2) * 3); x < w; x += 6) { g.beginPath(); g.moveTo(x, y - 4); g.lineTo(x + 2, y + 4); g.stroke(); }
        const s = g.createLinearGradient(-w, 0, w, 0); s.addColorStop(0.3, 'rgba(68,58,88,0)'); s.addColorStop(1, 'rgba(68,58,88,0.6)'); g.globalCompositeOperation = 'multiply'; g.fillStyle = s; g.fillRect(-w, y - 4, w * 2, 8);
      },
    });
  });
  tube(c, K, [[-4, -22], [-3, -27], [2.4, -28], [4, -22.4]], () => 2.6, straw, { tex: MAT.linen }); // to carry it by, in theory
  const door = new Path2D(); door.moveTo(-6, 21); door.lineTo(-6, 15); door.arc(0, 15, 6, Math.PI, 0); door.lineTo(6, 21); door.closePath();
  c.fillStyle = '#1a100c'; c.fill(door); c.strokeStyle = 'rgba(246,220,156,0.55)'; c.lineWidth = 0.9; c.stroke(door);
  // on their way to see who that was
  bee(c, -1, 17, 0.4, 0.9);
  for (const [x, y, a, s] of [[-27, -9, -0.5, 1.15], [25, -16, 2.6, 1.2], [19, 4, 0.7, 1.1], [-14, -25, 1.2, 1], [29, 9, -2.4, 0.95], [-24, 9, 2.9, 1]]) bee(c, x, y, a, s);
}
