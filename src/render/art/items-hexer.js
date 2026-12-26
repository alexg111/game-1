// The Hexer's weapons as they lie in the stash: two wands, two staves and two censers. Each plays its own joke with a
// straight face; the flavour lines are in src/data/items.js.

import { rgba, mix, darken, lighten } from './color.js';
import { MAT, pattern } from './tex.js';
import { paint, poly, ellipse, rrect, spline, glow } from './paint.js';
import { flame, grime, leaf, paperTag, rivet, rust, stave, strap, thread, tube, wound } from './items-parts.js';

const TAU = Math.PI * 2;

/** The first spell anybody learns is fire. So is the second. The wand has been present for both. */
export function hazelwand(c, K) {
  const C = K.pal;
  c.rotate(0.72);
  const bark = mix(C.wood, C.woodOld, 0.35);
  tube(c, K, [[1, 4], [7, 0], [11, -6]], (t) => 3 - t * 1.4, bark, { castK: 0.6 }); // a side shoot
  leaf(c, K, 10.6, -5.4, -1.1, 11, '#7e9a3c');
  const line = tube(c, K, [[3, 31], [1.4, 22], [-1.6, 8], [1.8, -7], [-0.8, -19], [0.6, -27]], (t) => 6.6 - t * 3.4, bark, {
    detail: (g) => {
      g.fillStyle = rgba(darken(bark, 0.55), 0.7); for (const [x, y] of [[-1, 9], [1.4, -6], [0, -17]]) { g.beginPath(); g.ellipse(x, y, 1.7, 1.1, 0.4, 0, TAU); g.fill(); }
      const s = g.createLinearGradient(0, -28, 0, -6); s.addColorStop(0, 'rgba(18,10,8,0.95)'); s.addColorStop(1, 'rgba(18,10,8,0)'); g.fillStyle = s; g.fillRect(-9, -30, 18, 26); // it has been alight before
      grime(g, [-9, -8, 9, 33], 0.55, 0.2, 4);
    },
  });
  wound(c, K, line, 0.05, 0.26, 7.6, C.woolRed, 8);
  // scorched string, and the instructions: mostly crossed out
  c.save(); c.translate(3, 13); c.rotate(-0.5); paperTag(c, K, 0, 0, 0, 15, 12, 'FIRE', 5); c.restore();
  c.save(); c.rotate(-0.72); const tip = [0.6 * Math.cos(0.72) + 27 * Math.sin(0.72), 0.6 * Math.sin(0.72) - 27 * Math.cos(0.72)];
  flame(c, tip[0], tip[1] + 3, 15, 1.4); c.restore();
}

/** Made for bells. Two prongs, still humming, and a wasp's nest of weather between them. */
export function tuningfork(c, K) {
  const C = K.pal;
  c.rotate(0.5);
  const steel = mix(C.iron, C.tin, 0.55);
  const prong = (s) => {
    c.strokeStyle = 'rgba(255,250,235,0.5)'; c.lineWidth = 0.6; // it has not stopped
    for (const d of [3, 5.4]) { c.beginPath(); c.moveTo(s * (8.6 + d), -26 + d); c.quadraticCurveTo(s * (10.2 + d), -14, s * (8.6 + d), -4 - d * 0.6); c.stroke(); }
  };
  prong(-1); prong(1);
  const P = new Path2D();
  P.moveTo(-10.6, -31); P.lineTo(-5.8, -31); P.lineTo(-5.8, -4); P.quadraticCurveTo(-5.4, 3.6, 0, 3.6); P.quadraticCurveTo(5.4, 3.6, 5.8, -4); P.lineTo(5.8, -31); P.lineTo(10.6, -31); P.lineTo(10.6, -3); P.quadraticCurveTo(10, 8.4, 2.8, 9.8); P.lineTo(2.6, 25); P.lineTo(-2.6, 25); P.lineTo(-2.8, 9.8); P.quadraticCurveTo(-10, 8.4, -10.6, -3); P.closePath();
  paint(c, K, P, {
    col: steel, box: [-10.6, -31, 10.6, 25], kind: 'soft', tex: MAT.iron, gloss: 0.9, ao: 0.6, light: 1.4,
    detail: (g) => { rust(g, [-11, -31, 11, 25], 0.6, 0.17, 3); grime(g, [-11, 2, 11, 25], 0.5, 0.2, 5); },
    over: (g) => { g.strokeStyle = 'rgba(255,255,250,0.75)'; g.lineWidth = 0.8; g.beginPath(); for (const x of [-9.7, 6.7]) { g.moveTo(x, -30); g.lineTo(x, -4); } g.stroke(); },
  });
  paint(c, K, ellipse(0, 28, 4.2, 4.2), { col: C.brass, box: [-4.2, 23.8, 4.2, 32.2], kind: 'ball', tex: MAT.tin, gloss: 1, ao: 0.6 });
  const line = [[0, 11], [0, 14], [0, 17], [0, 20], [0, 23]];
  wound(c, K, line, 0, 1, 7, '#6b4a52', 6);
  // the note it is tuned to
  glow(c, 0, -22, 17, '#ffd93b', 0.75);
  const Z = (pts, w, col) => { c.strokeStyle = col; c.lineWidth = w; c.lineJoin = 'round'; c.lineCap = 'round'; c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); };
  const arc = [[-5.6, -27], [-2, -23], [-3, -20], [1.6, -22], [1, -17.6], [5.6, -19]];
  Z(arc, 3.4, 'rgba(255,198,46,0.75)'); Z(arc, 1.3, '#fffef2');
  const low = [[-5.6, -11], [-1.6, -8.4], [-0.6, -11.6], [2.4, -7.6], [5.6, -9]];
  Z(low, 2.4, 'rgba(255,198,46,0.6)'); Z(low, 0.9, '#fffef2');
}

/** Brings light to dark streets. The pole has a ladder's worth of notches in it, one a street. */
export function lamplighterpole(c, K) {
  const C = K.pal;
  c.rotate(0.62);
  stave(c, K, -12, 34, 5, mix(C.wood, C.woodDark, 0.25), {
    foot: 1.1, seed: 5,
    detail: (g) => { g.strokeStyle = rgba('#1e130c', 0.9); g.lineWidth = 0.9; for (let i = 0, y = 6; y < 25; y += 2.3, i++) { g.beginPath(); g.moveTo(-3, y); g.lineTo(i % 5 === 4 ? 1.6 : -0.6, y); g.stroke(); } },
  });
  strap(c, K, rrect(-3.4, 29, 6.8, 5.4, 0.8), [-3.4, 29, 3.4, 34.4]);
  // the hook for the shutters
  const hook = new Path2D(); hook.moveTo(2, -4); hook.quadraticCurveTo(13, -5, 13.6, -13);
  c.lineCap = 'round'; c.strokeStyle = darken(C.iron, 0.55); c.lineWidth = 3.4; c.stroke(hook); c.strokeStyle = lighten(C.iron, 0.1); c.lineWidth = 1.7; c.stroke(hook);
  // the lantern
  glow(c, 0, -23, 24, '#ffe98a', 0.85);
  const glass = poly([[-7, -13], [-9.6, -30], [9.6, -30], [7, -13]]);
  const lit = c.createRadialGradient(0, -21, 1, 0, -21, 13);
  lit.addColorStop(0, '#ffffff'); lit.addColorStop(0.35, '#fff6cf'); lit.addColorStop(0.75, '#f7cf6a'); lit.addColorStop(1, '#c98a34');
  c.fillStyle = lit; c.fill(glass);
  flame(c, 0, -14.6, 11, 0.4);
  for (const [x0, x1] of [[-7, -9.6], [0, 0], [7, 9.6]]) { c.strokeStyle = '#231a18'; c.lineWidth = 1.7; c.beginPath(); c.moveTo(x0, -13); c.lineTo(x1, -30); c.stroke(); c.strokeStyle = rgba(C.brass, 0.9); c.lineWidth = 0.6; c.beginPath(); c.moveTo(x0 - 0.3, -13); c.lineTo(x1 - 0.3, -30); c.stroke(); }
  paint(c, K, rrect(-8.4, -14.4, 16.8, 3.4, 0.8), { col: C.brass, box: [-8.4, -14.4, 8.4, -11], kind: 'cyl', axis: 'x', tex: MAT.tin, gloss: 1, ao: 0.4 });
  const roof = spline([[-11, -29.4, 0.2], [-6.6, -33.4], [-2.4, -37, 0.3], [2.4, -37, 0.3], [6.6, -33.4], [11, -29.4, 0.2]], true, 0.4);
  paint(c, K, roof, { col: C.copper, box: [-11, -37, 11, -29.4], kind: 'cyl', axis: 'y', tex: MAT.tin, gloss: 0.8, ao: 0.5, detail: (g) => { g.globalAlpha = 0.75; g.fillStyle = pattern(g, 'lichen', 0.13, 4, 8); g.fillRect(-12, -38, 24, 10); } });
  rivet(c, K, 0, -38, 1.7, C.brass);
  // two moths, who regard this as their street
  for (const [x, y, a] of [[-14.6, -25, 0.5], [13, -33, -0.6]]) {
    c.save(); c.translate(x, y); c.rotate(a);
    for (const s of [-1, 1]) paint(c, K, spline([[0, 0, 0.2], [s * 3.8, -2.8], [s * 4.4, 0.4], [s * 1.6, 2]], true, 0.6), { col: '#e6d6b2', box: [Math.min(0, s * 4.4), -2.8, Math.max(0, s * 4.4), 2], kind: 'flat', face: [0, -1], ao: 0.4, tex: MAT.feather });
    c.fillStyle = '#5b4636'; c.beginPath(); c.ellipse(0, 0, 0.7, 2, 0, 0, TAU); c.fill(); c.restore();
  }
}

/** Always points north. It is a cockerel, it is iced over, and it has stopped turning. */
export function weathervane(c, K) {
  const C = K.pal;
  c.rotate(0.3);
  tube(c, K, [[0, 35], [0.4, 14], [0, -9]], () => 4, C.ironDark, { tex: MAT.iron, gloss: 0.6, detail: (g) => rust(g, [-5, -10, 5, 36], 0.95, 0.16, 6) });
  // the points of the compass; somebody has been over the N again
  for (const [x, y] of [[-15, 0], [15, 0]]) { c.strokeStyle = darken(C.iron, 0.55); c.lineWidth = 2.6; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, 6 + y); c.lineTo(x, 6 + y); c.stroke(); c.strokeStyle = lighten(C.iron, 0.05); c.lineWidth = 1.2; c.stroke(); }
  const letter = (x, pts, col) => { c.strokeStyle = darken(col, 0.55); c.lineWidth = 3.6; c.lineJoin = 'round'; c.beginPath(); pts.forEach(([a, b], i) => (i ? c.lineTo(x + a, 6 + b) : c.moveTo(x + a, 6 + b))); c.stroke(); c.strokeStyle = col; c.lineWidth = 1.9; c.stroke(); };
  letter(18.6, [[-2.8, 4.2], [-2.8, -4.2], [2.8, 4.2], [2.8, -4.2]], '#cfe9f6');
  letter(-18.6, [[2.6, -3.2], [0, -4.4], [-2.4, -2.6], [2.4, 2.4], [0, 4.4], [-2.6, 3]], C.iron);
  paint(c, K, ellipse(0, 6, 3.6, 3.6), { col: C.iron, box: [-3.6, 2.4, 3.6, 9.6], kind: 'ball', tex: MAT.iron, gloss: 0.8, ao: 0.6, detail: (g) => rust(g, [-4, 2, 4, 10], 0.9, 0.15, 2) });
  // the cockerel, cut from sheet
  const cock = spline([
    [18, -29.4, 0.1], [13, -26.8, 0.3], [13.6, -22.4], [10.8, -21.6, 0.3], [10.4, -15], [3.6, -9.6], [-4.4, -10.2], [-9, -13.4, 0.3], // beak, wattle, breast
    [-20, -10.8, 0.1], [-13.4, -17.2, 0.3], [-24.4, -20.4, 0.1], [-14.6, -22.6, 0.3], [-22, -31.6, 0.1], [-10.8, -26.6, 0.3], [-11.6, -37.6, 0.1], [-5.6, -24.6, 0.4], // four plumes
    [0.4, -20.8], [5, -25], [6.6, -31.4], [5.6, -36.2, 0.2], [8.8, -34.2, 0.2], [9.6, -38.6, 0.2], [11.6, -34.4, 0.2], [14.4, -36.6, 0.2], [14, -31.8], // back, neck and comb
  ], true, 0.55);
  glow(c, 0, -20, 26, '#9fdcff', 0.4);
  paint(c, K, cock, {
    col: mix(C.copper, '#5f9a92', 0.45), box: [-24.4, -38.6, 18, -9.4], kind: 'soft', tex: MAT.tin, gloss: 0.6, ao: 0.5, light: 1.2,
    detail: (g) => {
      g.globalAlpha = 0.7; g.fillStyle = pattern(g, 'lichen', 0.14, 2, 6); g.fillRect(-25, -39, 44, 30); g.globalAlpha = 1;
      g.fillStyle = 'rgba(176,58,40,0.75)'; g.fillRect(4, -40, 12, 6.4); g.beginPath(); g.ellipse(12.6, -23.6, 2, 2.8, 0, 0, TAU); g.fill(); // what is left of the paint
      g.strokeStyle = rgba(K.light.shadowCol, 0.55); g.lineWidth = 0.7; g.beginPath(); for (const [x, y] of [[-18, -12], [-21.4, -20.4], [-19.4, -29.6], [-11, -35]]) { g.moveTo(-5.4, -17); g.lineTo(x, y); } g.moveTo(-3.6, -19); g.quadraticCurveTo(1.6, -10.6, 7.4, -17.4); g.quadraticCurveTo(2, -20, -3.6, -19); g.stroke();
      const f = g.createLinearGradient(0, -36, 0, -18); f.addColorStop(0, 'rgba(240,250,255,0.95)'); f.addColorStop(1, 'rgba(214,238,250,0)'); g.fillStyle = f; g.globalAlpha = 0.7; g.fillRect(-25, -39, 44, 22); g.globalAlpha = 1; // rime
    },
    over: (g) => { g.fillStyle = '#1c1418'; g.beginPath(); g.arc(12.6, -30.6, 0.9, 0, TAU); g.fill(); },
  });
  // icicles, all blown the same way
  for (const [x, y, l] of [[-15, -12.6, 8], [-7.4, -11.6, 6], [-2.4, -9.6, 6], [4.6, -10, 7], [-11, 7.4, 6], [9.6, 7.4, 7.6]]) {
    paint(c, K, poly([[x - 1.5, y], [x + 1.6, y], [x - 1.4, y + l]]), { col: '#bfe4f6', box: [x - 1.6, y, x + 1.6, y + l], kind: 'cyl', axis: 'y', gloss: 1, ao: 0.1, light: 1.5, castK: 0.5, over: (g) => { g.fillStyle = 'rgba(255,255,255,0.7)'; g.fillRect(x - 1, y, 0.8, l * 0.6); } });
  }
}

/** A pot of incense on chains, seen from the front. `lid` paints whatever is on top. */
function hung(c, K, body, col, holes) {
  const C = K.pal;
  for (const x of [-13, 0, 13]) thread(c, K, [[x, 4], [x * 0.55, -14], [0, -31]], mix(C.brass, C.iron, 0.3), 1.2);
  for (const x of [-13, 0, 13]) for (let i = 1; i < 6; i++) { const t = i / 6; const px = x * (1 - t) * (1 - t * 0.1); const py = 4 - t * 35; c.strokeStyle = darken(C.brass, 0.45); c.lineWidth = 0.9; c.beginPath(); c.ellipse(px, py, 1.3, 1.9, -x * 0.02, 0, TAU); c.stroke(); }
  c.strokeStyle = darken(C.brass, 0.5); c.lineWidth = 3; c.beginPath(); c.arc(0, -33.4, 3.8, 0, TAU); c.stroke(); c.strokeStyle = C.brass; c.lineWidth = 1.5; c.stroke();
  paint(c, K, body, {
    col, box: [-17, 1, 17, 30], kind: 'ball', tex: MAT.tin, gloss: 1, ao: 0.6, light: 1.3,
    detail: (g) => { g.globalAlpha = 0.7; g.fillStyle = pattern(g, 'lichen', 0.15, 5, 2); g.fillRect(-18, 0, 36, 31); g.globalAlpha = 1; grime(g, [-18, 16, 18, 31], 0.6, 0.2, 8); },
    over: (g) => { for (const [x, y, r] of holes) { g.fillStyle = '#ff8a2a'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.fillStyle = '#fff2b8'; g.beginPath(); g.arc(x, y, r * 0.5, 0, TAU); g.fill(); } },
  });
}
/** Smoke going up from (x, y): soft curls, `col` at the bottom. */
function plume(c, x, y, h, col, lean) {
  for (let i = 0; i < 14; i++) {
    const t = i / 13; const px = x + Math.sin(t * 5 + lean) * (2 + t * 5) + t * lean * 5; const py = y - t * h; const r = 3 + t * 7;
    const g = c.createRadialGradient(px, py, 0, px, py, r); const a = 0.42 * (1 - t) + 0.05;
    g.addColorStop(0, rgba(col, a)); g.addColorStop(1, rgba(col, 0)); c.fillStyle = g; c.fillRect(px - r, py - r, r * 2, r * 2);
  }
}

/** On loan from a chapel. It is still labelled. */
export function chapelcenser(c, K) {
  const C = K.pal;
  c.rotate(0.12);
  plume(c, -7, 4, 32, '#fff3c4', -0.8); plume(c, 9, 4, 28, '#fff3c4', 0.9);
  const body = spline([[-15.6, 6, 0.2], [-16.4, 14], [-9.6, 23.4], [-5, 25.6, 0.3], [-7.4, 30, 0.2], [7.4, 30, 0.2], [5, 25.6, 0.3], [9.6, 23.4], [16.4, 14], [15.6, 6, 0.2]], true, 0.6);
  hung(c, K, body, C.brass, [[-10, 13, 1.7], [-3.4, 14.4, 1.7], [3.4, 14.4, 1.7], [10, 13, 1.7]]);
  const lid = spline([[-15.6, 5, 0.2], [-12, -3.4], [-5.4, -8.6], [0, -13.6, 0.2], [5.4, -8.6], [12, -3.4], [15.6, 5, 0.2]], true, 0.6);
  paint(c, K, lid, {
    col: lighten(C.brass, 0.08), box: [-15.6, -13.6, 15.6, 5], kind: 'ball', tex: MAT.tin, gloss: 1, ao: 0.6, light: 1.4,
    detail: (g) => { g.globalAlpha = 0.6; g.fillStyle = pattern(g, 'lichen', 0.15, 1, 7); g.fillRect(-16, -14, 32, 20); },
    over: (g) => { // a cross of holes: it was a serious object once
      for (const [x, y] of [[0, -6.4], [0, -3], [0, 0.4], [-3.4, -3], [3.4, -3], [-8.4, 0.6], [8.4, 0.6]]) { g.fillStyle = '#ffb84a'; g.beginPath(); g.arc(x, y, 1.2, 0, TAU); g.fill(); g.fillStyle = '#fffbe0'; g.beginPath(); g.arc(x, y, 0.6, 0, TAU); g.fill(); }
    },
  });
  paint(c, K, rrect(-17, 3.4, 34, 4, 1.6), { col: C.brass, box: [-17, 3.4, 17, 7.4], kind: 'cyl', axis: 'x', tex: MAT.tin, gloss: 1, ao: 0.4 });
  rivet(c, K, 0, -14.4, 2, C.brass);
  glow(c, 0, 6, 26, '#ffe08a', 0.35);
  c.save(); c.translate(15, 9); c.rotate(-0.24); paperTag(c, K, 0, 0, 0, 19, 13, 'CHAPEL', 4.6); c.restore();
}

/** Two kippers, a perforated bucket, and a wizard with somewhere to be on Thursday. */
export function kippersmoker(c, K) {
  const C = K.pal;
  c.rotate(-0.1);
  plume(c, 0, 0, 32, '#cfc4b8', 0.5); plume(c, -8, 0, 26, '#b9aea6', -0.7);
  const body = spline([[-14, 4, 0.1], [-11, 28, 0.2], [11, 28, 0.2], [14, 4, 0.1]], true, 0.2);
  hung(c, K, body, mix(C.ironDark, C.iron, 0.4), [-8.4, -2.8, 2.8, 8.4].flatMap((x) => [[x, 13, 1.3], [x * 0.92, 18.4, 1.3], [x * 0.84, 23.6, 1.4]]));
  strap(c, K, rrect(-14.6, 7, 29.2, 2.8, 0.8), [-14.6, 7, 14.6, 9.8], { rust: 1 });
  // the kippers, hung over the rim by the tail
  const kipper = (x, a, seed) => {
    c.save(); c.translate(x, -4); c.rotate(a);
    const P = spline([[0, 14, 0.2], [-1.4, 9], [-5.6, 3], [-5.4, -6], [-2, -12.6], [0, -14, 0.2], [2, -12.6], [5.4, -6], [5.6, 3], [1.4, 9]], true, 0.6);
    paint(c, K, spline([[0, 9, 0.2], [-4.4, 16.6, 0.2], [0, 14.4, 0.3], [4.4, 16.6, 0.2]], true, 0.3), { col: '#7c5426', box: [-4.4, 9, 4.4, 16.6], kind: 'flat', face: [0, 1], tex: MAT.leather, ao: 0.5 });
    paint(c, K, P, {
      col: '#b8803a', box: [-5.7, -14, 5.7, 14], kind: 'cyl', axis: 'y', tex: MAT.leather, gloss: 0.7, ao: 0.6, light: 1.3,
      detail: (g) => {
        g.strokeStyle = rgba('#5a3416', 0.7); g.lineWidth = 0.6; g.beginPath(); g.moveTo(0, -12); g.lineTo(0, 10); for (let y = -8; y < 8; y += 2.4) { g.moveTo(0, y); g.lineTo(-5, y - 2.6); g.moveTo(0, y); g.lineTo(5, y - 2.6); } g.stroke();
        g.globalAlpha = 0.5; g.fillStyle = pattern(g, 'grime', 0.14, seed, 3); g.fillRect(-6, -15, 12, 30);
      },
      over: (g) => { g.fillStyle = '#20140e'; for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 1.7, -10.6, 0.8, 0, TAU); g.fill(); } },
    });
    c.restore();
  };
  kipper(-8, 0.24, 2); kipper(7.6, -0.2, 9);
  strap(c, K, rrect(-15, 1.6, 30, 3.8, 1), [-15, 1.6, 15, 5.4], { rust: 0.9 });
  glow(c, 0, 20, 22, '#ff8a2c', 0.45);
}
