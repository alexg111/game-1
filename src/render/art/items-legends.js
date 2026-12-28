// The legendaries. Forty of them are their ordinary base's picture with whatever makes them themselves painted on, in
// the frame that picture was painted in (`upright` goes back to the box's); the loaf and the knuckle are pictures of their
// own.

import { rng } from './rand.js';
import { rgba, mix, darken, lighten } from './color.js';
import { MAT, pattern } from './tex.js';
import { paint, poly, ellipse, rrect, spline, fold, glow } from './paint.js';
import { goose } from './arsenal.js';
import { coin } from './props.js';
import { FONT, arrow, flame, grime, leaf, paperTag, rivet, strap, thread, tube } from './items-parts.js';

const TAU = Math.PI * 2;

/** A line of light through points, soft outside and white inside. */
function light(c, pts, col, core = '#ffffff', w = 1, smooth = false) {
  const P = smooth ? spline(pts, false, 0.7) : poly(pts, false);
  c.save();
  c.lineCap = 'round'; c.lineJoin = 'round';
  for (const [k, colour, a] of [[5, col, 0.28], [2.8, col, 0.6], [1.5, mix(col, core, 0.5), 0.95], [0.7, core, 1]]) { c.strokeStyle = rgba(colour, a); c.lineWidth = w * k; c.stroke(P); }
  c.restore();
}
/** Four-pointed glints: [x, y, size]. */
function glints(c, spots, col = '#fff8e0') {
  c.fillStyle = col;
  for (const [x, y, s] of spots) { glow(c, x, y, s * 1.6, '#ffe7a0', 0.6); c.beginPath(); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU - Math.PI / 2; const q = i % 2 ? s * 0.2 : s; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); c.fill(); }
}
/** Something said, or about to be: a cream bubble `w` by `h` about (x, y), its tail toward (tx, ty). */
function bubble(c, K, x, y, w, h, tx, ty, inside) {
  c.save(); c.translate(x, y);
  const a = Math.atan2(ty - y, tx - x);
  const at = (d) => [Math.cos(a + d) * w * 0.42, Math.sin(a + d) * h * 0.42];
  const P = ellipse(0, 0, w / 2, h / 2); P.addPath(poly([at(-0.35), [tx - x, ty - y], at(0.35)]));
  paint(c, K, P, { col: '#fff6e0', box: [-w / 2, -h / 2, w / 2, h / 2], kind: 'soft', ao: 0.2, shade: 0.5, light: 1.2 });
  inside(c);
  c.restore();
}

// ---- weapons -----------------------------------------------------------------------------------------------------

/** The string is not, strictly, string. */
export function stormcallersstring(c) {
  glow(c, -7, 0, 30, '#ffe45a', 0.5);
  light(c, [[-7, -26], [-11, -18], [-3.6, -11], [-10.6, -3], [-3.4, 5], [-10, 13], [-4.4, 19], [-7, 26]], '#ffd23a', '#ffffff', 1.15);
  light(c, [[-10.6, -3], [-17, -7], [-15.4, -12]], '#ffd23a', '#fffbe0', 0.7); light(c, [[-3.4, 5], [2.4, 9.4], [0.6, 13]], '#ffd23a', '#fffbe0', 0.7);
  glints(c, [[-7, -27, 4], [-7, 27, 4]]);
}

/** One of the bolts has already thought better of it. */
export function secondthoughts(c, K) {
  light(c, [[33, -3], [31, -13], [22, -19.6], [8, -21]], '#ffcf6a', '#fff6d8', 0.7, true);
  c.save(); c.translate(9, -21); c.rotate(Math.PI - 0.04); arrow(c, K, 0, 27, 0, { head: 3.8, vane: 3, vaneLen: 8, w: 2.2, feather: '#f0dcae' }); c.restore();
  glints(c, [[31, -13, 3], [-19, -20, 2.4]]);
}

/** With a knocker, for the first half of the joke. */
export function knockknock(c, K) {
  const C = K.pal;
  c.translate(0, -15);
  paint(c, K, ellipse(-1.6, -2, 7.4, 8.4), { col: C.brass, box: [-9, -10.4, 5.8, 6.4], kind: 'ball', tex: MAT.tin, gloss: 1, ao: 0.6, light: 1.4, detail: (g) => { g.globalAlpha = 0.6; g.fillStyle = pattern(g, 'lichen', 0.12, 3, 3); g.fillRect(-10, -11, 17, 18); } });
  const ring = []; for (let i = 0; i <= 14; i++) { const a = -0.5 + (i / 14) * (Math.PI + 1); ring.push([-1.6 + Math.cos(a) * 6.4, 1.6 + Math.sin(a) * 8]); }
  tube(c, K, ring, () => 2.7, mix(C.brass, C.gold, 0.4), { tex: MAT.tin, gloss: 1, light: 1.4 });
  paint(c, K, ellipse(-1.6, 9.8, 3, 2.6), { col: C.gold, box: [-4.6, 7.2, 1.4, 12.4], kind: 'ball', tex: MAT.tin, gloss: 1, ao: 0.6, light: 1.4 });
  rivet(c, K, -1.6, -6.4, 1.6, C.brass);
  for (const [r, a] of [[29, 0.9], [34, 0.55], [39, 0.3]]) { c.strokeStyle = `rgba(255,236,180,${a})`; c.lineWidth = 1.7; c.lineCap = 'round'; c.beginPath(); c.arc(-2, 0, r - 5, -0.34, 0.34); c.stroke(); c.beginPath(); c.arc(2, 0, r - 5, Math.PI - 0.34, Math.PI + 0.34); c.stroke(); }
}

/** It goes round. */
export function revolvingdoor(c) {
  c.translate(0, -11);
  for (let k = 0; k < 3; k++) {
    const a0 = k * (TAU / 3) - 0.5;
    for (let i = 0; i < 14; i++) { c.strokeStyle = rgba(i > 10 ? '#fffbe8' : '#ffdf8e', 0.09 + 0.75 * (i / 14) ** 2); c.lineWidth = 1 + 3.2 * (i / 14); c.lineCap = 'butt'; c.beginPath(); c.arc(0, 0, 23.6 + k * 1.2, a0 + i * 0.1, a0 + (i + 1) * 0.1 + 0.02); c.stroke(); }
  }
  glints(c, [[Math.cos(0.9) * 23.6, Math.sin(0.9) * 23.6, 3.6], [Math.cos(3) * 24.8, Math.sin(3) * 24.8, 3.2]]);
}

/** Something somebody said. */
export function hearsay(c, K, upright) {
  upright(() => {
    c.setLineDash([1.6, 2.4]); c.lineCap = 'round'; c.strokeStyle = 'rgba(255,240,196,0.95)'; c.lineWidth = 1.1; c.beginPath(); c.moveTo(20, -10); c.quadraticCurveTo(30, -2, 22, 5); c.moveTo(19, 14); c.quadraticCurveTo(18, 24, 11, 22); c.stroke(); c.setLineDash([]);
    for (const [x, y, s] of [[21, 14, 10], [10, 28, 8]]) { glow(c, x, y - s * 0.4, s * 1.5, '#ff9a34', 0.55); flame(c, x, y, s, 0.6); }
    bubble(c, K, -14, -18, 25, 15, 5, -19, (g) => { g.fillStyle = K.pal.ink; for (const x of [-6, 0, 6]) { g.beginPath(); g.arc(x, 0, 1.6, 0, TAU); g.fill(); } });
  });
}

/** With the plug, which nobody has been able to put back. */
export function plughole(c, K) {
  const C = K.pal;
  c.save(); c.translate(-13, 15); c.scale(1, 0.62);
  for (let k = 0; k < 3; k++) { const pts = []; for (let i = 0; i < 30; i++) { const t = i / 29; const a = k * (TAU / 3) + t * 5.4; pts.push([Math.cos(a) * (2 + 15 * (1 - t)), Math.sin(a) * (2 + 15 * (1 - t))]); } light(c, pts, '#7cc8f2', '#f4fbff', 1.05, true); }
  c.fillStyle = '#152230'; c.beginPath(); c.arc(0, 0, 4, 0, TAU); c.fill();
  c.restore();
  const chain = [[1, -4], [10, 4], [13, 14], [18, 21]];
  tube(c, K, chain, () => 1.7, C.iron, { tex: MAT.iron, gloss: 1, over: (g, line) => { g.strokeStyle = 'rgba(28,26,36,0.8)'; g.lineWidth = 0.7; line.forEach(([x, y], i) => { if (i % 3 === 0) { g.beginPath(); g.moveTo(x - 1.4, y - 1); g.lineTo(x + 1.4, y + 1); g.stroke(); } }); } });
  c.save(); c.translate(19, 24.6); c.rotate(0.3);
  paint(c, K, poly([[-7, -3.6], [7, -3.6], [5.4, 3.8], [-5.4, 3.8]]), { col: '#38343c', box: [-7, -3.6, 7, 3.8], kind: 'cyl', axis: 'y', gloss: 0.8, ao: 0.5, light: 1.4 }); paint(c, K, ellipse(0, -3.6, 7, 2.2), { col: '#4a4650', box: [-7, -5.8, 7, -1.4], kind: 'flat', face: [0, -1], ao: 0.3, light: 1.4 });
  c.restore();
}

/** The answer, sealed. */
export function rightofreply(c, K) {
  const C = K.pal;
  c.save(); c.rotate(-0.12);
  paint(c, K, rrect(-13, -8, 25, 16.4, 0.8), {
    col: C.paper, box: [-13, -8, 12, 8.4], kind: 'flat', face: [-0.3, -0.6], tex: MAT.linen, ao: 0.3, shade: 0.8,
    detail: (g) => { grime(g, [-13, -8, 12, 9], 0.4, 0.2, 3); g.strokeStyle = rgba(C.soil, 0.75); g.lineWidth = 0.8; g.beginPath(); g.moveTo(-13, -8); g.lineTo(-0.5, 2.4); g.lineTo(12, -8); g.stroke(); g.strokeStyle = rgba(C.soil, 0.35); g.beginPath(); g.moveTo(-13, 8.4); g.lineTo(-3.4, 0); g.moveTo(12, 8.4); g.lineTo(2.4, 0); g.stroke(); },
  });
  paint(c, K, spline([[-0.6, -1.8], [2.6, -1], [3.6, 2], [1.8, 4.8], [-1.4, 5.2], [-3.8, 3.2], [-3.6, 0]], true, 0.7), { col: '#b02a1e', box: [-3.8, -1.8, 3.6, 5.2], kind: 'ball', gloss: 0.9, ao: 0.6, light: 1.4 });
  c.strokeStyle = 'rgba(255,214,190,0.8)'; c.lineWidth = 0.7; c.beginPath(); c.moveTo(-1.6, 3.2); c.lineTo(1.2, 0.2); c.moveTo(1.2, 0.2); c.lineTo(-0.4, 0.3); c.moveTo(1.2, 0.2); c.lineTo(1.1, 1.8); c.stroke();
  c.restore();
  glints(c, [[-15, -10, 3.4], [14.6, 9, 2.8]]);
}

/** The bell behind the bar, and everybody's last three. */
export function closingtime(c, K) {
  const C = K.pal;
  c.save(); c.translate(-14, 13); c.rotate(-0.34);
  const bell = spline([[-2.6, -11, 0.3], [2.6, -11, 0.3], [5.6, -6], [6.6, 2], [11, 7.4, 0.3], [-11, 7.4, 0.3], [-6.6, 2], [-5.6, -6]], true, 0.6);
  paint(c, K, ellipse(1.6, 8.6, 2.6, 2.6), { col: C.ironDark, box: [-1, 6, 4.2, 11.2], kind: 'ball', gloss: 1, ao: 0.5 });
  paint(c, K, bell, { col: mix(C.brass, C.gold, 0.4), box: [-11, -11, 11, 7.4], kind: 'cyl', axis: 'y', tex: MAT.tin, gloss: 1, ao: 0.6, light: 1.4, detail: (g) => { g.strokeStyle = 'rgba(82,52,18,0.6)'; g.lineWidth = 0.8; for (const y of [-3, 4.4]) { g.beginPath(); g.moveTo(-10, y); g.quadraticCurveTo(0, y + 2.4, 10, y); g.stroke(); } } });
  tube(c, K, [[0, -11], [0, -16], [0, -21]], (t) => 3.4 + t * 1.6, '#6a3f2c', { gloss: 0.6 });
  c.restore();
  c.strokeStyle = 'rgba(255,238,184,0.9)'; c.lineWidth = 1.4; c.lineCap = 'round';
  for (const [x, y, a] of [[-29, 14, Math.PI], [-1, 22, 0.5]]) for (const r of [3, 6.4]) { c.beginPath(); c.arc(x, y, r, a - 0.7, a + 0.7); c.stroke(); }
}

/** Filled in, stamped and filed, all of it beforehand. */
export function amereformality(c, K, upright) {
  upright(() => {
    c.save(); c.translate(11, 15); c.rotate(0.16);
    paint(c, K, poly([[-13, -15], [9, -15], [13, -11], [13, 14], [-13, 14]]), {
      col: K.pal.paper, box: [-13, -15, 13, 14], kind: 'flat', face: [-0.2, -0.6], tex: MAT.linen, ao: 0.3, shade: 0.7,
      detail: (g) => { grime(g, [-13, -15, 13, 14], 0.35, 0.2, 4); g.fillStyle = K.pal.ink; g.font = `900 4.4px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('FORM 27', -1.6, -10.6); g.strokeStyle = rgba(K.pal.ink, 0.5); g.lineWidth = 0.6; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(-10, -5.4 + i * 3.6); g.lineTo(i === 4 ? 0 : 10, -5.4 + i * 3.6); g.stroke(); } },
    });
    paint(c, K, poly([[9, -15], [9, -11], [13, -11]]), { col: '#d8c8a0', box: [9, -15, 13, -11], kind: 'flat', face: [0.4, -0.4], ao: 0.3 });
    // the stamp was the quick part
    c.save(); c.translate(0.6, 3); c.rotate(-0.34); c.globalAlpha = 0.88; c.strokeStyle = '#b3261c'; c.lineWidth = 1.2; c.stroke(rrect(-12.6, -4.6, 25.2, 9.2, 1.4)); c.fillStyle = '#b3261c'; c.font = `900 6px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('AGREED', 0, 0.5, 22); c.restore();
    c.restore();
    c.save(); c.translate(-20, 19); c.rotate(-0.24);
    paint(c, K, rrect(-7, 3.6, 14, 4.4, 1), { col: '#8c2f2a', box: [-7, 3.6, 7, 8], kind: 'cyl', axis: 'y', gloss: 0.5, ao: 0.5 });
    tube(c, K, [[0, 4], [0, -2], [0, -6]], (t) => 5.6 - t * 2, '#6a4a30', { gloss: 0.5 });
    paint(c, K, ellipse(0, -8.6, 4.8, 4.6), { col: '#6a4a30', box: [-4.8, -13.2, 4.8, -4], kind: 'ball', tex: MAT.wood, gloss: 0.8, ao: 0.5, light: 1.3 });
    c.restore();
    glints(c, [[25, -3, 2.8], [-26, 5, 2.4]]);
  });
}

/** A quorum, or most of one. */
export function thewholegaggle(c, K, upright) {
  upright(() => {
    for (const [x, y, k, turn, flip, beat] of [[17, -14, 0.62, -0.12, 1, 2], [5, -19.6, 0.42, -0.2, 1, 0], [20, 21, 0.66, 0.05, 1, 4], [-17, 23, 0.56, -0.05, -1, 4]]) {
      c.save(); c.translate(x, y); c.rotate(turn); c.scale(flip * k, k); goose(beat)(c, K); c.restore();
    }
    for (const [x, y, a] of [[-25.6, -6, 2.9], [25, -25, -0.7], [2, 25.4, 1.6]]) { c.save(); c.translate(x, y); c.rotate(a); c.strokeStyle = 'rgba(255,240,196,0.95)'; c.lineWidth = 1.3; c.lineCap = 'round'; for (const d of [-0.5, 0, 0.5]) { c.beginPath(); c.moveTo(Math.cos(d) * 2.4, Math.sin(d) * 2.4); c.lineTo(Math.cos(d) * 6, Math.sin(d) * 6); c.stroke(); } c.restore(); }
  });
}

/** Down they go, one after the other. The first had done nothing to the last. */
export function mindyourbacks(c, K, upright) {
  upright(() => {
    const spots = [[0, 1], [3, 2], [1, 3], [2, 2]];
    [[-20, 20, 1.18], [-9, 18.6, 0.84], [3.4, 17, 0.46], [16, 15.6, 0.08]].forEach(([x, y, a], i) => {
      c.save(); c.translate(x, y + 9); c.rotate(a);
      paint(c, K, rrect(-5.4, -21, 10.8, 21, 1.6), { col: K.pal.bone, box: [-5.4, -21, 5.4, 0], kind: 'soft', tex: MAT.linen, gloss: 0.7, ao: 0.6, light: 1.25,
        detail: (g) => { g.strokeStyle = 'rgba(70,50,40,0.8)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(-4, -10.5); g.lineTo(4, -10.5); g.stroke(); g.fillStyle = K.pal.ink; spots[i].forEach((n, half) => { for (let k = 0; k < n; k++) { g.beginPath(); g.arc((k - (n - 1) / 2) * 2.8, -15.6 + half * 10 + (n === 3 ? (k - 1) * 2.4 : 0), 1.15, 0, TAU); g.fill(); } }); } });
      c.restore();
    });
    c.lineCap = 'round'; for (const [r, a] of [[33, 0.9], [38, 0.5]]) { c.strokeStyle = `rgba(255,236,180,${a})`; c.lineWidth = 1.5; c.beginPath(); c.arc(-6, 30, r, -1.15, -0.62); c.stroke(); }
  });
}

/** Three of them have asked it to stop. */
export function stillgoing(c, K, upright) {
  upright(() => {
    for (const [r, a0, w] of [[29, 0.62, 1.15], [25.6, 2.5, 0.8], [29, 3.7, 1]]) {
      const round = (from, to) => Array.from({ length: 13 }, (_, i) => { const a = a0 + from + (i / 12) * (to - from); return [Math.cos(a) * r, Math.sin(a) * r * 0.94]; });
      c.save(); c.globalAlpha = 0.55; light(c, round(0, 0.8), '#ffd98a', '#fff6dc', w * 0.6, true); c.restore();
      light(c, round(0.62, 1.45), '#ffcf6a', '#fffbe8', w, true);
    }
    // what came of trying
    for (const [x, y, a] of [[-24, 22, 0.5], [26, -20, -0.7]]) { c.save(); c.translate(x, y); c.rotate(a); paint(c, K, rrect(-6, -3.4, 12, 6.8, 2.6), { col: '#efe2c4', box: [-6, -3.4, 6, 3.4], kind: 'soft', tex: MAT.linen, ao: 0.5, light: 1.2 }); c.fillStyle = 'rgba(178,58,46,0.9)'; c.fillRect(-1, -2.3, 2, 4.6); c.fillRect(-2.3, -1, 4.6, 2); c.restore(); }
    glints(c, [[21, 20, 3.6], [-28, -7, 3]]);
  });
}

/** The fourth. */
export function finalnotice(c, K, upright) {
  upright(() => {
    c.save(); c.translate(4, 8); c.rotate(-0.13);
    paint(c, K, rrect(-22, -11, 44, 26, 0.8), {
      col: K.pal.paper, box: [-22, -11, 22, 15], kind: 'flat', face: [-0.2, -0.6], tex: MAT.linen, ao: 0.4, shade: 0.8,
      detail: (g) => { grime(g, [-22, -11, 22, 15], 0.35, 0.2, 6); g.fillStyle = '#b3261c'; g.fillRect(-22, -11, 44, 3); g.fillRect(-22, 12, 44, 3); g.font = `900 9.4px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('FINAL', 0, -2.4, 38); g.fillText('NOTICE', 0, 6.8, 38); },
    });
    // the last of the warmth in it
    for (const [x, l] of [[-19, 6], [-13, 10], [-6, 5], [1, 8], [9, 12], [15, 6], [20, 9]]) paint(c, K, poly([[x - 2, 14.6], [x + 2, 14.6], [x + 0.2, 14.6 + l]]), { col: '#d6ecf8', box: [x - 2, 14.6, x + 2, 14.6 + l], kind: 'cyl', axis: 'y', gloss: 1, ao: 0.3, light: 1.35 });
    c.restore();
    glow(c, 4, 10, 26, '#9fd8ff', 0.3);
    glints(c, [[-21, -6, 3.4], [27, 19, 3]], '#eef9ff');
  });
}

/** By order. */
export function hosepipeban(c, K, upright) {
  upright(() => {
    // as it has been since June
    c.save(); c.translate(-18, -17);
    glow(c, 0, 0, 24, '#ffb43a', 0.85);
    c.fillStyle = '#ffd76a'; for (let i = 0; i < 12; i++) { c.save(); c.rotate((i / 12) * TAU + 0.1); c.beginPath(); c.moveTo(9.6, -1.8); c.lineTo(i % 2 ? 14 : 16.6, 0); c.lineTo(9.6, 1.8); c.closePath(); c.fill(); c.restore(); }
    paint(c, K, ellipse(0, 0, 8.4, 8.4), { col: '#ffcf4a', box: [-8.4, -8.4, 8.4, 8.4], kind: 'ball', ao: 0.2, light: 1.5, gloss: 0.6 });
    c.restore();
    // the hose, with a knot in it to be on the safe side
    const green = '#4f7a3c';
    tube(c, K, [[31, 16], [22, 12], [12, 15], [8, 22], [14, 28], [22, 25], [20, 17], [11, 18], [2, 25], [-8, 27]], () => 4.6, green, { gloss: 0.7, tex: MAT.leather });
    tube(c, K, [[8.4, 21], [13, 17.4], [20.4, 18.4]], () => 4.8, lighten(green, 0.06), { gloss: 0.7, tex: MAT.leather });
    c.save(); c.translate(-9, 27); c.rotate(0.12);
    paint(c, K, poly([[1, -3.2], [-7, -2.4], [-12, -1.3], [-12, 1.3], [-7, 2.4], [1, 3.2]]), { col: K.pal.brass, box: [-12, -3.2, 1, 3.2], kind: 'cyl', axis: 'x', tex: MAT.tin, gloss: 1, ao: 0.5, light: 1.4 });
    c.restore();
    glints(c, [[-2, -26, 3], [26, 9, 2.4]]);
  });
}

/** The sign was here first. */
export function flytipping(c, K, upright) {
  upright(() => {
    c.save(); c.translate(-17.4, 2); c.rotate(-0.12);
    tube(c, K, [[0, 28], [0.4, 8], [0, -14]], () => 4.2, K.pal.woodOld, {});
    paint(c, K, rrect(-11, -24, 25, 17, 1.4), { col: '#efe6cc', box: [-11, -24, 14, -7], kind: 'flat', face: [-0.2, -0.5], tex: MAT.wood, ao: 0.5, detail: (g) => { grime(g, [-11, -24, 14, -7], 0.5, 0.2, 5); g.strokeStyle = '#b3261c'; g.lineWidth = 1.4; g.stroke(rrect(-9.6, -22.6, 22.2, 14.2, 1)); g.fillStyle = K.pal.ink; g.font = `900 6px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('NO', 1.5, -18.6); g.fillText('TIPPING', 1.5, -12.4, 19); } });
    for (const [x, y] of [[-9, -22], [12, -9]]) rivet(c, K, x, y, 1, K.pal.iron);
    c.restore();
    // what was on it when nobody was looking
    c.save(); c.translate(19, 24); c.rotate(0.34);
    paint(c, K, spline([[-8, -6, 0.3], [-2, -6.4, 0.3], [-1.4, 0], [6, 1.4], [8.4, 5, 0.3], [-8, 5.4, 0.3]], true, 0.5), { col: '#5a4032', box: [-8, -6.4, 8.4, 5.4], kind: 'ball', tex: MAT.leather, gloss: 0.4, ao: 0.6, light: 1.2 });
    c.fillStyle = '#2a1c18'; c.beginPath(); c.ellipse(-5, -5.8, 2.6, 1, 0, 0, TAU); c.fill();
    c.restore();
    for (const [x, y, r] of [[4, 28, 2.6], [30, 28, 2], [9, 23.4, 1.7]]) paint(c, K, ellipse(x, y, r, r * 0.8), { col: '#8d8478', box: [x - r, y - r, x + r, y + r], kind: 'ball', tex: MAT.iron, ao: 0.5 });
    glints(c, [[4, -27, 2.8]]);
  });
}

/** The board behind them, with nothing left to add. */
export function onehundredandeighty(c, K, upright) {
  upright(() => {
    c.save(); c.translate(0, 18); c.rotate(-0.05);
    paint(c, K, rrect(-20, -11, 40, 23, 1.6), { col: K.pal.woodDark, box: [-20, -11, 20, 12], kind: 'soft', tex: MAT.woodAcross, ao: 0.6, light: 1.2 });
    paint(c, K, rrect(-17.4, -8.6, 34.8, 18.2, 0.8), { col: '#2c332f', box: [-17.4, -8.6, 17.4, 9.6], kind: 'flat', face: [-0.2, -0.4], ao: 0.6, detail: (g) => {
      g.globalAlpha = 0.25; g.fillStyle = '#e8efe6'; g.beginPath(); g.ellipse(7, -3, 11, 4, -0.3, 0, TAU); g.fill(); g.globalAlpha = 1; // where the last score was
      g.fillStyle = '#f6f3e6'; g.font = `900 17px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('180', 0, 0.6, 31);
      g.strokeStyle = 'rgba(246,243,230,0.9)'; g.lineWidth = 1; g.lineCap = 'round'; g.beginPath(); g.moveTo(-13, 7.8); g.quadraticCurveTo(0, 6.4, 13, 7.6); g.stroke();
    } });
    c.restore();
    for (const [x, y, a] of [[0, -24.6, -Math.PI / 2], [-22, -18, -2.5], [22, -18, -0.64]]) { c.save(); c.translate(x, y); c.rotate(a); c.strokeStyle = 'rgba(255,232,160,0.95)'; c.lineWidth = 1.5; c.lineCap = 'round'; for (const d of [-0.55, 0, 0.55]) { c.beginPath(); c.moveTo(Math.cos(d) * 1.6, Math.sin(d) * 1.6); c.lineTo(Math.cos(d) * 6, Math.sin(d) * 6); c.stroke(); } c.restore(); }
    glints(c, [[-26, 6, 3], [27, 28, 2.6]]);
  });
}

/** Whatever is in it, there is a good deal of it, and it has stars. */
export function bottomlesskeg(c, K) {
  const hole = ellipse(0, 5, 12.6, 13.4);
  paint(c, K, ellipse(0, 5, 14.4, 15.2), { col: K.pal.ironDark, box: [-14.4, -10.2, 14.4, 20.2], kind: 'ball', tex: MAT.iron, gloss: 0.8, ao: 0.4 });
  c.save(); c.clip(hole);
  const deep = c.createRadialGradient(0, 5, 1, 0, 5, 14); deep.addColorStop(0, '#0a0814'); deep.addColorStop(0.55, '#1c1838'); deep.addColorStop(1, '#4a3a78'); c.fillStyle = deep; c.fillRect(-15, -11, 30, 32);
  for (let k = 0; k < 2; k++) { const pts = []; for (let i = 0; i < 24; i++) { const t = i / 23; const a = k * Math.PI + t * 4.6; pts.push([Math.cos(a) * 12 * (1 - t * 0.85), 5 + Math.sin(a) * 12.6 * (1 - t * 0.85)]); } light(c, pts, '#8a6ad8', '#e6d8ff', 0.6, true); }
  const r = rng(9); for (let i = 0; i < 34; i++) { const a = r() * TAU; const q = Math.sqrt(r()) * 12; c.fillStyle = `rgba(255,248,226,${0.4 + r() * 0.6})`; c.beginPath(); c.arc(Math.cos(a) * q, 5 + Math.sin(a) * q, 0.3 + r() * 0.6, 0, TAU); c.fill(); }
  c.restore();
  glints(c, [[-4, -1, 2.8], [5, 10, 2.2]]);
}

/** The same again, with feeling. */
export function encore(c, K) {
  const note = (x, y, s, rot) => { c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s); glow(c, 0, 0, 11, '#ffd77a', 0.5); const P = new Path2D(); P.ellipse(-2, 4, 3.4, 2.5, -0.4, 0, TAU); P.rect(0.6, -8, 1.5, 11.6); P.moveTo(0.6, -8); P.quadraticCurveTo(7, -6.4, 6, -0.4); P.quadraticCurveTo(5, -4, 2.1, -4.4); P.closePath(); paint(c, K, P, { col: K.pal.gold, box: [-5.4, -8, 7, 6.5], kind: 'soft', gloss: 1, ao: 0.3, light: 1.5 }); c.restore(); };
  note(18, 20, 1.15, 0.2); note(27.4, 9, 0.8, -0.1); note(7, 27, 0.75, 0.3);
  // thrown by somebody who had not understood it was over
  c.save(); c.translate(-13, -13); c.rotate(-0.5);
  tube(c, K, [[0, 3], [2, 12], [0, 21]], () => 1.6, '#5a7a34'); leaf(c, K, 1.6, 11, 0.4, 7, '#5f7f3a');
  for (const [x, y, q, k] of [[-3.4, 0, 4.4, 0.15], [3.4, 0, 4.4, 0.05], [0, 2.4, 4.6, 0], [0, -2.4, 4, 0.1], [0, 0, 2.4, 0.3]]) paint(c, K, ellipse(x, y, q, q * 0.9), { col: darken('#c8322c', k), box: [x - q, y - q, x + q, y + q], kind: 'ball', tex: MAT.wool, ao: 0.6, light: 1.3, castK: 0.6 });
  c.restore();
}

// ---- worn --------------------------------------------------------------------------------------------------------

/** First prize. It does not say what for. */
export function unearnedconfidence(c, K) {
  const blue = '#3f5fa0';
  c.save(); c.translate(15, 5.4); c.rotate(0.1);
  for (const s of [-1, 1]) paint(c, K, poly([[s * 1, 4], [s * 7, 4], [s * 8.4, 20], [s * 5, 17], [s * 1.6, 20]]), { col: darken(blue, 0.1), box: s < 0 ? [-8.4, 4, -1, 20] : [1, 4, 8.4, 20], kind: 'soft', tex: MAT.linen, ao: 0.5 });
  for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; c.save(); c.rotate(a); paint(c, K, poly([[4, -2.6], [11.4, -2.9], [12.4, 0], [11.4, 2.9], [4, 2.6]]), { col: i % 2 ? blue : lighten(blue, 0.12), box: [4, -2.9, 12.4, 2.9], kind: 'cyl', axis: 'x', tex: MAT.linen, ao: 0.4, castK: 0.5 }); c.restore(); }
  paint(c, K, ellipse(0, 0, 7.6, 7.6), { col: '#f6ead0', box: [-7.6, -7.6, 7.6, 7.6], kind: 'ball', ao: 0.4, light: 1.2, tex: MAT.linen });
  c.fillStyle = K.pal.ink; c.font = `900 8px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('1st', 0, 0.8);
  c.restore();
  glints(c, [[-24, -21, 4.4], [1.4, -30, 4], [-11.4, -27, 2.6]]);
}

/** A nib in the band, still wet. */
export function sharpremark(c, K) {
  const C = K.pal;
  c.save(); c.translate(-20, -19); c.rotate(0.86);
  tube(c, K, [[-16, 0], [-6, 0.6], [6, 0]], (t) => 2.4 + t * 2, '#6a3f2c', { tex: MAT.woodAcross, gloss: 0.7 });
  paint(c, K, rrect(4, -2.6, 5, 5.2, 0.8), { col: C.brass, box: [4, -2.6, 9, 2.6], kind: 'cyl', axis: 'x', tex: MAT.tin, gloss: 1, ao: 0.4 });
  paint(c, K, poly([[9, -2.8], [15, -2], [24, 0], [15, 2], [9, 2.8]]), { col: C.gold, box: [9, -2.8, 24, 2.8], kind: 'cyl', axis: 'x', tex: MAT.tin, gloss: 1, ao: 0.4, light: 1.4, over: (g) => { g.strokeStyle = 'rgba(40,24,16,0.85)'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(13, 0); g.lineTo(24, 0); g.stroke(); g.beginPath(); g.arc(13, 0, 0.9, 0, TAU); g.stroke(); } });
  c.restore();
  glow(c, -4, 0, 12, '#ffcf6a', 0.75);
  c.strokeStyle = '#fff4cc'; c.lineCap = 'round'; for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + 0.2; c.lineWidth = i % 2 ? 0.8 : 1.5; c.beginPath(); c.moveTo(-4 + Math.cos(a) * 4, Math.sin(a) * 4); c.lineTo(-4 + Math.cos(a) * (i % 2 ? 7.6 : 11), Math.sin(a) * (i % 2 ? 7.6 : 11)); c.stroke(); }
}

/** The sign, hung where nobody can say they did not see it. */
export function donotdisturb(c, K) {
  thread(c, K, [[-11, -20], [-1, 0.6], [11, -20]], K.pal.linen, 1.4, true);
  c.save(); c.translate(0, 8); c.rotate(-0.07);
  paint(c, K, rrect(-17, -8.4, 34, 19, 2.4), {
    col: '#a8372a', box: [-17, -8.4, 17, 10.6], kind: 'flat', face: [-0.3, -0.6], tex: MAT.woodAcross, ao: 0.4, light: 1.2, gloss: 0.4,
    detail: (g) => { g.strokeStyle = 'rgba(248,232,196,0.85)'; g.lineWidth = 0.9; g.stroke(rrect(-15, -6.4, 30, 15, 1.6)); g.fillStyle = '#fbf0d6'; g.font = `900 6.6px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('DO NOT', 0, -1.6); g.fillText('DISTURB', 0, 5.4); grime(g, [-17, -9, 17, 11], 0.35, 0.2, 5); },
  });
  c.restore();
  glints(c, [[-19, -3, 3.2], [19, 16, 2.8]]);
}

/** A list. One thing on it has not been done. */
export function unfinishedbusiness(c, K) {
  c.save(); c.translate(-9.4, 1); c.rotate(-0.13);
  paint(c, K, poly([[-7, -10], [7, -10.4], [7.4, 11], [4, 10], [0, 11.4], [-4, 10], [-7.2, 11]]), {
    col: K.pal.paper, box: [-7.2, -10.4, 7.4, 11.4], kind: 'flat', face: [-0.3, -0.6], tex: MAT.linen, ao: 0.3, shade: 0.7,
    detail: (g) => {
      g.lineCap = 'round';
      [-6.4, -2.4, 1.6, 5.8].forEach((y, i) => { g.strokeStyle = 'rgba(42,30,34,0.75)'; g.lineWidth = 0.9; g.beginPath(); g.moveTo(-1.4, y); g.lineTo(4 + (i % 2) * 1.4, y); g.stroke(); g.strokeRect(-5.2, y - 1.3, 2.6, 2.6); if (i < 3) { g.strokeStyle = '#a8281e'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-5.4, y - 0.2); g.lineTo(-4.2, y + 1.2); g.lineTo(-1.8, y - 2.2); g.stroke(); } });
    },
  });
  c.restore();
  glow(c, -12, 7, 6, '#ffd77a', 0.7);
  glints(c, [[-13.4, 7, 3.6], [21, -20, 3.4]]);
}

/** Once was enough. */
export function quarrymansboots(c, K) {
  for (const s of [-1, 1]) {
    light(c, [[s * 12 + 4, 26], [s * 20 + 4, 23.6], [s * 25 + 4, 27.4], [s * 33 + 4, 24.6]], '#ffb347', '#fff4cf', 1);
    light(c, [[s * 20 + 4, 23.6], [s * 23 + 4, 19]], '#ffb347', '#fff4cf', 0.6);
    for (const [x, y, q] of [[21, 17, 2.4], [27, 14, 1.8], [30, 20, 2.2], [24, 9, 1.4]]) paint(c, K, poly([[s * x + 4 - q, y + q * 0.6], [s * x + 4 - q * 0.4, y - q], [s * x + 4 + q, y - q * 0.4], [s * x + 4 + q * 0.7, y + q]]), { col: K.pal.stone, box: [s * x + 4 - q, y - q, s * x + 4 + q, y + q], kind: 'ball', tex: MAT.stone, ao: 0.5, light: 1.3 });
  }
  glow(c, 4, 27, 30, '#ffb347', 0.55, 'screen', 0.24);
}

/** A way across. */
export function steppingstones(c, K) {
  const C = K.pal;
  const skull = (x, y, s, tilt) => {
    c.save(); c.translate(x, y); c.rotate(tilt); c.scale(s, s);
    paint(c, K, spline([[-6, -1], [-4.6, -5.6], [0, -7], [4.6, -5.6], [6, -1], [4, 2.4], [3.4, 5.4, 0.3], [-3.4, 5.4, 0.3], [-4, 2.4]], true, 0.6), { col: C.bone, box: [-6, -7, 6, 5.4], kind: 'ball', tex: MAT.bone, ao: 0.6, light: 1.3 });
    c.fillStyle = '#1d1512'; for (const k of [-1, 1]) { c.beginPath(); c.ellipse(k * 2.5, -0.9, 1.7, 1.9, k * 0.2, 0, TAU); c.fill(); } c.beginPath(); c.moveTo(0, 1); c.lineTo(-0.9, 2.8); c.lineTo(0.9, 2.8); c.fill();
    c.strokeStyle = '#1d1512'; c.lineWidth = 0.6; c.beginPath(); for (const k of [-1.8, 0, 1.8]) { c.moveTo(k, 3.8); c.lineTo(k, 5.4); } c.stroke();
    c.restore();
  };
  skull(-27, 25, 1.12, -0.16); skull(-12, 31, 1.2, 0.1); skull(31, 19, 0.95, 0.24);
  c.setLineDash([1.6, 2.4]); c.lineCap = 'round'; c.strokeStyle = 'rgba(255,240,196,0.95)'; c.lineWidth = 1.1; c.beginPath(); c.moveTo(-28, 14); c.quadraticCurveTo(-22, 2, -14, 19); c.stroke(); c.setLineDash([]);
  glints(c, [[-28, 11, 3]]);
}

/** Hem first. */
export function cindercloak(c, K) {
  glow(c, 0, 26, 34, '#ff7a24', 0.6, 'screen', 0.5);
  for (const [x, y, h, l] of [[-25, 25, 12, -1.6], [-19, 24, 10, 1], [-14.6, 30, 14, -1], [-8, 26, 10, 1.4], [0, 31, 15, 0.6], [7, 26, 10, -1], [14.6, 30, 14, 1.2], [20, 24, 10, -0.6], [25.6, 25, 12, 1.8]]) flame(c, x, y + 1.6, h, l);
  const r = rng(17); for (let i = 0; i < 18; i++) { const x = -26 + r() * 52; const y = -14 + r() * 30; c.fillStyle = r() < 0.5 ? '#ffd98a' : '#ff9a3c'; c.beginPath(); c.arc(x, y, 0.5 + r() * 0.7, 0, TAU); c.fill(); }
  fold(c, K, [[-14, 6], [-12, 14], [-15, 20]], 0.9, 0.7);
}

/** Gone away. Back Tuesday. */
export function longweekend(c, K) {
  c.save(); c.translate(24, -18);
  glow(c, 0, 0, 17, '#ffd34a', 0.7);
  for (let i = 0; i < 12; i++) { c.save(); c.rotate((i / 12) * TAU); c.fillStyle = '#f2bb3a'; c.beginPath(); c.moveTo(8.4, -1.4); c.lineTo(12.8, 0); c.lineTo(8.4, 1.4); c.fill(); c.restore(); }
  paint(c, K, ellipse(0, 0, 7.4, 7.4), { col: '#f6c944', box: [-7.4, -7.4, 7.4, 7.4], kind: 'ball', gloss: 0.6, ao: 0.4, light: 1.4 });
  c.strokeStyle = '#6a4410'; c.lineWidth = 0.9; c.lineCap = 'round'; for (const s of [-1, 1]) { c.beginPath(); c.arc(s * 2.7, -0.6, 1.3, 0.2, Math.PI - 0.2); c.stroke(); } c.beginPath(); c.arc(0, 2, 2, 0.3, Math.PI - 0.3); c.stroke();
  c.restore();
  c.save(); c.translate(0, -7); c.scale(1.2, 1.2); paperTag(c, K, 0, 0, -0.08, 28, 10, 'BACK TUES', 4); c.restore();
}

/** The time of year, and what it thinks of it. */
export function outofseason(c, K) {
  // somebody is in after all
  for (const [x, y] of [[1.6, -3], [7.4, -2.2]]) { glow(c, x, y, 6, '#ffd23a', 0.9); c.fillStyle = '#fff6c8'; c.beginPath(); c.moveTo(x - 2.3, y - 1.2); c.quadraticCurveTo(x, y - 1.6, x + 2.2, y + (x < 4 ? 0.6 : -1.4)); c.quadraticCurveTo(x, y + 2, x - 2.3, y - 1.2); c.fill(); c.fillStyle = '#3a2408'; c.beginPath(); c.ellipse(x + 0.2, y - 0.1, 0.45, 1.05, 0, 0, TAU); c.fill(); }
  // the calendar, answered
  c.save(); c.translate(-13, 17); c.rotate(-0.14);
  paint(c, K, poly([[-9, -8.4], [9, -8.4], [9.4, 7], [5, 10], [-9.2, 9.6]]), {
    col: K.pal.paper, box: [-9.2, -8.4, 9.4, 10], kind: 'flat', face: [-0.3, -0.6], tex: MAT.linen, ao: 0.3, shade: 0.7,
    detail: (g) => { g.fillStyle = '#a8372a'; g.fillRect(-10, -9, 20, 5); g.fillStyle = '#fbf0d6'; g.font = `900 4px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('CLOSED', 0, -6.2); g.fillStyle = 'rgba(42,30,34,0.8)'; for (let r = 0; r < 4; r++) for (let q = 0; q < 6; q++) g.fillRect(-7.2 + q * 2.6, -1.8 + r * 2.8, 1.3, 1.3); },
  });
  c.restore();
  c.save(); c.translate(-14, 18); c.rotate(-0.52); arrow(c, K, -13, 17, 0, { head: 3.4, vane: 3, vaneLen: 8, w: 1.9, feather: '#b9793a' }); c.restore();
  // whatever the calendar says, it is autumn
  for (const [x, y, a, l, col] of [[21, -20, 0.6, 9, '#d9752c'], [25, -4, 2, 8, '#c84a2c'], [19, 17, -0.4, 8, '#e0a63a']]) leaf(c, K, x, y, a, l, col);
}

/** Half of what was asked for, twice as often. */
export function halfmeasures(c, K) {
  const C = K.pal;
  const brass = mix(C.brass, C.gold, 0.35);
  c.save(); c.translate(14, 15); c.rotate(0.12);
  glow(c, 0, -3, 22, '#ffc84a', 0.75);
  const cup = (P, box, o = {}) => paint(c, K, P, { col: brass, box, kind: 'cyl', axis: 'y', tex: MAT.tin, gloss: 1.1, ao: 0.55, light: 1.45, ...o });
  cup(poly([[-2.4, -1], [2.4, -1], [7.4, 13], [-7.4, 13]]), [-7.4, -1, 7.4, 13]);
  const top = new Path2D(); top.moveTo(-10, -15); top.quadraticCurveTo(0, -10.4, 10, -15); top.lineTo(2.6, 0); top.lineTo(-2.6, 0); top.closePath();
  cup(top, [-10, -15, 10, 0], { detail: (g) => { g.strokeStyle = 'rgba(70,42,16,0.8)'; g.lineWidth = 0.7; for (const [y, w] of [[-9.6, 4], [-6.4, 2.4]]) { g.beginPath(); g.moveTo(-w, y); g.lineTo(w, y); g.stroke(); } } });
  cup(rrect(-3.2, -1.6, 6.4, 3, 1.2), [-3.2, -1.6, 3.2, 1.4]);
  // honey, to the line
  paint(c, K, ellipse(0, -15, 10, 3.2), { col: darken(brass, 0.4), box: [-10, -18.2, 10, -11.8], kind: 'flat', face: [0, 0.3], ao: 0.4 });
  paint(c, K, ellipse(0, -14.3, 8, 2.1), { col: '#f2a62a', box: [-8, -16.4, 8, -12.2], kind: 'soft', gloss: 1.4, ao: 0.4, light: 1.7 });
  paint(c, K, spline([[-9.6, -14.6, 0.3], [-6.4, -13, 0.3], [-5.8, -7], [-6.8, -3.4], [-8.2, -7]], true, 0.6), { col: '#f2a62a', box: [-9.6, -14.6, -5.8, -3.4], kind: 'cyl', axis: 'y', gloss: 1.4, ao: 0.4, light: 1.6 });
  c.fillStyle = 'rgba(56,32,12,0.9)'; c.font = `900 8px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('\u00bd', 0, 7.6);
  c.restore();
  glints(c, [[25, -3, 4], [5, 28, 3]]);
}

/** Forward to seven people, or else. */
export function chainletter(c, K) {
  const C = K.pal;
  const link = (x, y, rot, flat) => {
    c.save(); c.translate(x, y); c.rotate(rot);
    const P = flat ? rrect(-3.4, -0.9, 6.8, 1.8, 0.9) : rrect(-3.6, -2.2, 7.2, 4.4, 2.2);
    c.lineJoin = 'round'; c.strokeStyle = 'rgba(58,30,10,0.85)'; c.lineWidth = 2.7; c.stroke(P); c.strokeStyle = C.gold; c.lineWidth = 1.6; c.stroke(P); c.strokeStyle = 'rgba(255,250,214,0.9)'; c.lineWidth = 0.5; c.stroke(P);
    c.restore();
  };
  const at = (t) => [-26 + t * 52, -8 + Math.sin(t * Math.PI) * 13 + t * 2];
  glow(c, 0, 4, 30, '#ffd05a', 0.45, 'screen', 0.6);
  for (let i = 0; i <= 13; i++) { const [x, y] = at(i / 13); const [x2, y2] = at(i / 13 + 0.02); link(x, y, Math.atan2(y2 - y, x2 - x), i % 2 === 1); }
  const letter = (x, y, rot, s) => {
    c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s);
    paint(c, K, rrect(-9, -6, 18, 12, 0.7), { col: C.paper, box: [-9, -6, 9, 6], kind: 'flat', face: [-0.3, -0.6], tex: MAT.linen, ao: 0.3, shade: 0.7, detail: (g) => { grime(g, [-9, -6, 9, 6], 0.4, 0.2, x + 30); g.strokeStyle = rgba(C.soil, 0.8); g.lineWidth = 0.8; g.beginPath(); g.moveTo(-9, -6); g.lineTo(0, 1.6); g.lineTo(9, -6); g.stroke(); } });
    paint(c, K, spline([[0, -1.6], [2.4, -0.6], [2.6, 2], [0.4, 3.6], [-2.2, 2.6], [-2.6, 0]], true, 0.7), { col: '#b02a1e', box: [-2.6, -1.6, 2.6, 3.6], kind: 'ball', gloss: 0.9, ao: 0.6, light: 1.5 });
    c.restore();
  };
  letter(-19.6, -1, -0.24, 0.86); letter(0.6, 6.4, 0.08, 1); letter(20, 0.4, 0.3, 0.86);
  glints(c, [[-27, -11, 3.2], [28, -8, 3.6]]);
}

/** One of theirs, and nine of yours. It balances, if you are not particular. */
export function titfortat(c, K) {
  const C = K.pal;
  const brass = mix(C.brass, C.gold, 0.35);
  const metal = (P, box, o = {}) => paint(c, K, P, { col: brass, box, kind: 'cyl', axis: 'y', tex: MAT.tin, gloss: 1, ao: 0.5, light: 1.45, ...o });
  glow(c, 0, 4, 26, '#ffd77a', 0.5);
  metal(rrect(-1.3, -8, 2.6, 25, 1), [-1.3, -8, 1.3, 17]);
  metal(spline([[-8, 20, 0.3], [-5, 16.4], [5, 16.4], [8, 20, 0.3]], true, 0.4), [-8, 16.4, 8, 20]);
  c.save(); c.translate(0, -7); c.rotate(0.24);
  metal(poly([[-16, -0.9], [0, -2], [16, -0.9], [16, 0.9], [0, 2], [-16, 0.9]]), [-16, -2, 16, 2], { axis: 'x' });
  c.restore();
  metal(ellipse(0, -8, 2.8, 2.8), [-2.8, -10.8, 2.8, -5.2], { kind: 'ball' });
  const pin = (x, y, a, l, col) => { const [x2, y2] = [x + Math.cos(a) * l, y + Math.sin(a) * l]; thread(c, K, [[x, y], [x2, y2]], '#e9edf0', 0.9); paint(c, K, ellipse(x2, y2, 1.5, 1.5), { col, box: [x2 - 1.5, y2 - 1.5, x2 + 1.5, y2 + 1.5], kind: 'ball', gloss: 1, ao: 0.5, light: 1.5 }); };
  const pan = (x, y, fill) => {
    const [bx, by] = [x, x < 0 ? -10.8 : -3.2];
    for (const s of [-1, 1]) thread(c, K, [[bx, by], [x + s * 7, y]], '#e2c46a', 0.7);
    fill();
    const P = new Path2D(); P.moveTo(x - 7.6, y); P.quadraticCurveTo(x, y + 8, x + 7.6, y); P.quadraticCurveTo(x, y + 2, x - 7.6, y); P.closePath();
    metal(P, [x - 7.6, y, x + 7.6, y + 4.4]);
  };
  pan(-15.4, 3, () => pin(-18, 3, -0.5, 7, '#3f7a86'));
  pan(15.4, 11, () => { for (const [i, col] of ['#e9e2cf', '#a8382c', '#e6b84c', '#3f7a86', '#7a3a5a', '#e9e2cf', '#2c2430', '#e6b84c', '#a8382c'].entries()) pin(11 + i * 1.1, 11, -2.7 + i * 0.29, 9 + (i % 3) * 1.4, col); });
  glints(c, [[-29, -13, 3], [30, -14, 3], [-31, 13, 2.6], [31, 17, 3]]);
}

// ---- trinkets ----------------------------------------------------------------------------------------------------

/** It has been the last one for some time. */
export function lastloaf(c, K) {
  const crust = '#b8743a';
  c.scale(0.92, 0.92); c.translate(-1.6, 1.6);
  glow(c, 0, 2, 32, '#ffdf96', 0.55);
  // the cloth it lives in
  paint(c, K, spline([[-29, 13], [-18, 9], [0, 12], [18, 8], [30, 13], [25, 24], [12, 21.6], [2, 26.6], [-12, 22.6], [-25, 25]], true, 0.6), {
    col: '#efe4cb', box: [-29, 8, 30, 26.6], kind: 'soft', tex: MAT.linen, ao: 0.5,
    detail: (g) => { g.lineWidth = 2.4; g.strokeStyle = 'rgba(168,56,42,0.55)'; for (let i = -30; i < 32; i += 7) { g.beginPath(); g.moveTo(i, 4); g.lineTo(i + 2, 30); g.stroke(); } for (const y of [13, 20]) { g.beginPath(); g.moveTo(-30, y); g.quadraticCurveTo(0, y + 4, 31, y); g.stroke(); } },
  });
  // the loaf: a cottage tin, risen over the top of itself
  const loaf = spline([[-24, 15, 0.3], [-25, 4], [-28, -4], [-23, -14], [-9, -18.6], [6, -18.4], [17, -14], [20, -5], [17, 3], [17.4, 15.6, 0.3], [0, 18]], true, 0.6);
  paint(c, K, loaf, {
    col: crust, box: [-28, -18.6, 20, 18], kind: 'ball', ao: 0.7, light: 1.35, gloss: 0.4, tex: [['mottle', 0.2, 'overlay', 0.6], ['blotch', 0.1, 'multiply', 0.45], ['grain', 0.09, 'overlay', 0.3]],
    detail: (g) => {
      const b = g.createLinearGradient(0, 18, 0, 2); b.addColorStop(0, 'rgba(238,200,140,0.7)'); b.addColorStop(1, 'rgba(238,200,140,0)'); g.fillStyle = b; g.fillRect(-29, 0, 50, 20);
      for (const x of [-18, -8, 2]) { g.fillStyle = 'rgba(244,214,156,0.9)'; g.fill(spline([[x, -16], [x + 4, -11], [x + 5, -4], [x + 2, -9], [x - 2, -14]], true, 0.6)); g.strokeStyle = 'rgba(84,42,16,0.6)'; g.lineWidth = 0.7; g.beginPath(); g.moveTo(x - 1, -16); g.quadraticCurveTo(x + 4.6, -11, x + 5.4, -4); g.stroke(); }
      g.strokeStyle = 'rgba(84,42,16,0.5)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-26, -1); g.quadraticCurveTo(-4, 5, 18, 0); g.stroke();
    },
  });
  // the cut end, and another slice where there was none
  const cut = (x, y, rot, k) => {
    c.save(); c.translate(x, y); c.rotate(rot); c.scale(k, k);
    const P = spline([[-6.6, 13, 0.3], [-6.8, 1], [-9, -5], [-6, -12.6], [0, -14.4], [6, -12.6], [9, -5], [6.8, 1], [6.6, 13, 0.3]], true, 0.6);
    paint(c, K, P, { col: '#f4dfae', box: [-9, -14.4, 9, 13], kind: 'flat', face: [-0.2, -0.5], ao: 0.4, tex: [['mottle', 0.14, 'overlay', 0.6]], detail: (g) => { const r = rng(5); g.fillStyle = 'rgba(176,126,66,0.45)'; for (let i = 0; i < 26; i++) { g.beginPath(); g.ellipse(-7 + r() * 14, -11 + r() * 22, 0.5 + r() * 0.8, 0.4 + r() * 0.5, r() * 3, 0, TAU); g.fill(); } } });
    c.strokeStyle = crust; c.lineWidth = 1.7; c.stroke(P); c.strokeStyle = 'rgba(84,42,16,0.45)'; c.lineWidth = 0.5; c.stroke(P);
    c.restore();
  };
  cut(17, 1.6, 0.04, 1); cut(27, 8, 0.42, 0.94);
  // steam, though nobody has lit an oven
  c.lineCap = 'round'; for (const [x, w] of [[-14, 1.6], [-4, 2], [6, 1.5]]) { c.strokeStyle = 'rgba(255,250,232,0.5)'; c.lineWidth = w; c.beginPath(); c.moveTo(x, -21); c.bezierCurveTo(x - 4, -25, x + 5, -28, x + 1, -33); c.stroke(); }
}

/** His, still. */
export function misersknuckle(c, K) {
  const C = K.pal;
  const gold = mix(C.gold, C.brass, 0.2);
  const orbit = (front) => { for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU + 0.35; if ((Math.sin(a) > 0) !== front) continue; c.save(); c.translate(Math.cos(a) * 26, 1 + Math.sin(a) * 10.4 - Math.cos(a) * 6); c.rotate(Math.cos(a) * 0.5); const s = 0.72 + 0.16 * Math.sin(a); c.scale(s, s); coin(c, K, i); c.restore(); } };
  c.strokeStyle = 'rgba(255,222,130,0.55)'; c.lineWidth = 1.6; c.setLineDash([5, 3.4]); c.beginPath(); c.ellipse(0, 1, 27, 11.6, -0.22, Math.PI, TAU); c.stroke(); c.setLineDash([]);
  orbit(false);
  // three bones of a finger, crooked as if to say come here
  const bone = (x, y, rot, l, w) => { c.save(); c.translate(x, y); c.rotate(rot); paint(c, K, spline([[-l / 2, -w * 0.9], [-l / 2 + 3, -w * 0.62], [0, -w * 0.46], [l / 2 - 3, -w * 0.6], [l / 2, -w * 0.86], [l / 2 + 1.8, 0], [l / 2, w * 0.86], [l / 2 - 3, w * 0.6], [0, w * 0.46], [-l / 2 + 3, w * 0.62], [-l / 2, w * 0.9], [-l / 2 - 1.8, 0]], true, 0.6), { col: C.bone, box: [-l / 2 - 1.8, -w, l / 2 + 1.8, w], kind: 'cyl', axis: 'x', tex: MAT.bone, ao: 0.7, light: 1.3, detail: (g) => grime(g, [-l, -w, l, w], 0.6, 0.18, l) }); c.restore(); };
  bone(-3, 18, -1.35, 21, 7); bone(1, -4, -1.6, 17, 6.2); bone(6.4, -19, -0.9, 12, 5);
  // the ring they could not get off
  strap(c, K, rrect(-9, 8, 14, 5, 2), [-9, 8, 5, 13], { axis: 'y', col: gold, rust: 0.1, gloss: 1 });
  paint(c, K, poly([[-6.4, 3.6], [2, 3], [4, 7.4], [-2, 11], [-7.6, 7.8]]), { col: '#a8283a', box: [-7.6, 3, 4, 11], kind: 'ball', gloss: 1, ao: 0.5, light: 1.6, over: (g) => { g.fillStyle = 'rgba(255,232,232,0.8)'; g.beginPath(); g.moveTo(-6, 4.4); g.lineTo(-1, 4); g.lineTo(-3, 6.6); g.fill(); } });
  c.strokeStyle = 'rgba(255,222,130,0.55)'; c.lineWidth = 1.6; c.setLineDash([5, 3.4]); c.beginPath(); c.ellipse(0, 1, 27, 11.6, -0.22, 0, Math.PI); c.stroke(); c.setLineDash([]);
  orbit(true);
}

/** A drum with something to say, and lit. */
export function drumroll(c, K) {
  // where the sticks have just been
  for (const s of [-1, 1]) for (const [turn, a] of [[0.42, 0.16], [0.26, 0.26], [0.13, 0.4]]) {
    c.save(); c.translate(s * 8.4, -10); c.rotate(s * (0.62 - turn)); c.globalAlpha = a;
    c.fillStyle = '#f3dca6'; c.fill(rrect(-1.5, -18, 3, 27, 0.6)); c.fillStyle = '#ffb347'; c.fill(ellipse(0, -21, 3, 4));
    c.restore();
  }
  for (const [x, l] of [[-20.6, -1.4], [21.6, 1.4]]) flame(c, x, -22.4, 8.4, l);
  for (const [w, a] of [[15, 0.95], [21, 0.6], [27, 0.35]]) { c.strokeStyle = `rgba(255,226,140,${a})`; c.lineWidth = 1.7; c.lineCap = 'round'; for (const s of [-1, 1]) { c.beginPath(); c.arc(0, -8, w + 4, s < 0 ? Math.PI - 0.3 : -0.3, s < 0 ? Math.PI + 0.3 : 0.3); c.stroke(); } }
  glow(c, 0, -20, 15, '#ffd23a', 0.7);
  c.strokeStyle = '#fff6d0'; for (let i = 0; i < 9; i++) { const a = -Math.PI + (i / 8) * Math.PI; c.lineWidth = i % 2 ? 0.9 : 1.6; c.beginPath(); c.moveTo(Math.cos(a) * 5, -23 + Math.sin(a) * 3); c.lineTo(Math.cos(a) * (i % 2 ? 9 : 12.6), -23 + Math.sin(a) * (i % 2 ? 6 : 8.6)); c.stroke(); }
}

/** It has been standing there, thinking about it, for some time. */
export function camelsback(c, K) {
  const C = K.pal;
  const brass = mix(C.brass, C.gold, 0.3);
  const cast = (P, box, o = {}) => paint(c, K, P, { col: brass, box, kind: 'ball', tex: MAT.tin, gloss: 1, ao: 0.6, light: 1.4, ...o });
  glow(c, 0, 4, 34, '#ffdf96', 0.5);
  c.save(); c.translate(-1, 1);
  for (const [x, far] of [[-9.4, 0.5], [9, 0.5], [-6, 0], [11.6, 0]]) cast(spline([[x - 2.2, 8, 0.3], [x - 1.4, 17], [x - 1.8, 24], [x - 3, 26.4, 0.3], [x + 2, 26.4, 0.3], [x + 1.2, 17], [x + 2.4, 8, 0.3]], true, 0.5), [x - 3, 8, x + 2.4, 26.4], { kind: 'cyl', axis: 'y', far });
  tube(c, K, [[14, 4], [18.4, 9], [17.4, 16]], () => 1.8, brass, { tex: MAT.tin, gloss: 0.8 });
  cast(spline([[-13, 5], [-9, -2], [-2, -3.6], [1, -9], [6, -8.6], [9, -2], [15, 3], [14, 11], [4, 13.4], [-9, 13]], true, 0.6), [-13, -9, 15, 13.4]);
  // the neck, and a face that is past surprise
  cast(spline([[-9, 4, 0.3], [-14, 9], [-20, 5], [-21, -4], [-19, -9.4], [-15.4, -8.4], [-16.4, -1], [-14.4, 3], [-9.4, -1, 0.3]], true, 0.6), [-21, -9.4, -9, 9]);
  cast(spline([[-15, -11.4], [-20, -13.6], [-27.6, -9.6], [-29, -6.4], [-25, -4.8], [-18, -5.4], [-15, -7]], true, 0.6), [-29, -13.6, -15, -4.8]);
  cast(ellipse(-15.6, -12.6, 1.2, 2.2, 0.4), [-17, -15, -14, -10]);
  c.strokeStyle = 'rgba(56,34,14,0.9)'; c.lineWidth = 0.9; c.lineCap = 'round'; c.beginPath(); c.moveTo(-23.4, -9.6); c.lineTo(-20.6, -9.4); c.moveTo(-28, -6.4); c.quadraticCurveTo(-26, -5.6, -24, -6.4); c.stroke();
  // everything it has been told not to worry about
  const r = rng(31);
  paint(c, K, spline([[-10, -4], [-13, -11], [-7, -20], [3, -25], [13, -20], [18, -10], [14, -2], [6, -8], [0, -8]], true, 0.6), { col: '#d3a63e', box: [-13, -25, 18, -2], kind: 'ball', tex: MAT.linen, ao: 0.7, light: 1.4 });
  for (let i = 0; i < 60; i++) { const a = r() * TAU; const q = Math.sqrt(r()); const [x, y] = [2.5 + Math.cos(a) * 14 * q, -13 + Math.sin(a) * 9.6 * q]; const t = -0.2 + (r() - 0.5) * 1.5; const l = 4 + r() * 5; thread(c, K, [[x - Math.cos(t) * l, y - Math.sin(t) * l], [x + Math.cos(t) * l, y + Math.sin(t) * l]], ['#f0cf6a', '#e6c057', '#c89a34', '#fae6a0'][Math.floor(r() * 4)], 0.9 + r() * 0.4); }
  tube(c, K, [[-6, -2], [-7.4, -12], [2.6, -24.4], [12.6, -14], [11, 3]], () => 1.7, '#a8372a', { tex: MAT.linen });
  c.restore();
  glints(c, [[15, -25, 4], [-28, -15, 2.6]]);
}

/** Left by the back way, with the sideboard. */
export function moonlightflit(c, K, upright) {
  upright(() => {
    c.save(); c.translate(22, -20); // somebody has been waiting for one of these
    glow(c, 0, 0, 19, '#cfe0ff', 0.7);
    paint(c, K, spline([[-1, -9.4], [5.4, -7.4], [9, -1], [6.8, 6], [0, 9.2], [-4.4, 8], [1.4, 4.6], [3.4, -1], [1, -6.4]], true, 0.6), { col: '#f4ecd2', box: [-4.4, -9.4, 9, 9.2], kind: 'ball', tex: MAT.stone, ao: 0.4, light: 1.4 });
    c.restore();
    // on tiptoe, and what has been brought
    c.setLineDash([1.6, 2.4]); c.lineCap = 'round'; c.strokeStyle = 'rgba(206,222,255,0.95)'; c.lineWidth = 1.1; c.beginPath(); c.moveTo(-30, -3); c.quadraticCurveTo(-22, -14, -14, -4); c.quadraticCurveTo(-8, -12, -2, -7); c.stroke(); c.setLineDash([]);
    c.save(); c.translate(-20, -20); c.rotate(-0.3);
    tube(c, K, [[-10, 11], [2, 1], [13, -8]], () => 2, '#a87a48', { tex: MAT.woodAcross });
    paint(c, K, spline([[2, 0, 0.3], [9, -4], [13, 3], [10, 11], [1, 12], [-4, 6]], true, 0.6), { col: '#b8433a', box: [-4, -4, 13, 12], kind: 'ball', tex: MAT.linen, ao: 0.6, light: 1.3, detail: (g) => { g.fillStyle = 'rgba(255,240,214,0.9)'; for (let i = 0; i < 16; i++) { g.beginPath(); g.arc(-2 + (i % 4) * 4.2 + (i >> 2) % 2 * 2, -2 + (i >> 2) * 4, 0.8, 0, TAU); g.fill(); } } });
    c.restore();
  });
}

/** Since a week last Thursday. */
export function backinfiveminutes(c, K, upright) {
  upright(() => {
    c.save(); c.translate(-12, -14); c.rotate(-0.1);
    thread(c, K, [[-10, -4], [0, -14], [10, -4]], K.pal.linen, 0.9);
    rivet(c, K, 0, -14.4, 1.7, K.pal.brass);
    paint(c, K, rrect(-16, -4.6, 32, 18, 1.4), { col: '#fbf3dc', box: [-16, -4.6, 16, 13.4], kind: 'flat', face: [-0.3, -0.6], tex: MAT.linen, ao: 0.3, shade: 0.7, detail: (g) => { grime(g, [-16, -5, 16, 14], 0.35, 0.2, 4); g.strokeStyle = 'rgba(150,44,34,0.9)'; g.lineWidth = 0.9; g.strokeRect(-14.4, -3, 28.8, 14.8); g.fillStyle = 'rgba(40,28,30,0.95)'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 6px ${FONT}`; g.fillText('BACK IN', 0, 1.2, 26); g.fillText('5 MINS', 0, 7.8, 26); } });
    c.restore();
    glints(c, [[-29, -16, 3], [6, -4, 2.6]]);
  });
}

/** Whooo. */
export function ghoststory(c, K) {
  glow(c, 0, 0, 34, '#cfe6ff', 0.42);
  // two holes, as described; the scissors are still about somewhere
  for (const s of [-1, 1]) { c.fillStyle = '#1b1722'; c.beginPath(); c.ellipse(s * 5.4, -2.4, 3.4, 4.6, s * 0.12, 0, TAU); c.fill(); c.strokeStyle = 'rgba(120,108,96,0.9)'; c.lineWidth = 0.6; c.setLineDash([1.2, 1]); c.stroke(ellipse(s * 5.4, -2.4, 4.2, 5.4, s * 0.12)); c.setLineDash([]); glow(c, s * 5.4, -2, 3.4, '#bfe4ff', 0.9); }
  c.fillStyle = '#1b1722'; c.beginPath(); c.ellipse(0, 8.4, 2.6, 4, 0, 0, TAU); c.fill();
  c.lineCap = 'round'; for (const s of [-1, 1]) for (const [x, y, a] of [[25, -4, 0.8], [29, 6, 0.5]]) { c.strokeStyle = `rgba(214,234,255,${a})`; c.lineWidth = 1.5; c.beginPath(); c.moveTo(s * x, y - 5); c.quadraticCurveTo(s * (x + 3), y - 2, s * x, y + 1); c.quadraticCurveTo(s * (x - 3), y + 4, s * x, y + 7); c.stroke(); }
}

/** With the first still going down. */
export function seconds(c, K) {
  const C = K.pal;
  // the tail of it
  c.save(); c.translate(0, 9); c.rotate(0.24);
  paint(c, K, spline([[-3, -4], [3, -4], [3.6, 4], [1.6, 9], [6.4, 14.4, 0.2], [0, 12.4], [-6.4, 14.4, 0.2], [-1.6, 9], [-3.6, 4]], true, 0.6), { col: '#8fb4c6', box: [-6.4, -4, 6.4, 14.4], kind: 'cyl', axis: 'y', tex: MAT.tin, gloss: 1, ao: 0.6, light: 1.4, detail: (g) => { g.strokeStyle = 'rgba(40,70,92,0.6)'; g.lineWidth = 0.5; for (let y = -2; y < 9; y += 2) for (const x of [-2, 0, 2]) { g.beginPath(); g.arc(x, y, 1.1, 0.3, Math.PI - 0.3); g.stroke(); } } });
  c.restore();
  // down, up, and down again
  light(c, [[-28, -14], [-23, 16], [-19, 22], [-13, 8], [-7, -1]], '#7cc8f2', '#f4fbff', 0.9, true);
  light(c, [[13, 26], [20, 6], [26, -4], [29, 10], [30, 24]], '#7cc8f2', '#f4fbff', 0.9, true);
  c.fillStyle = '#f4fbff'; for (const [x, y, a] of [[-19, 23, Math.PI / 2], [30, 26, Math.PI / 2]]) { c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(3.4, 0); c.lineTo(-2.4, -3); c.lineTo(-2.4, 3); c.closePath(); c.fill(); c.restore(); }
  glints(c, [[-28, -16, 3], [26, -6, 3]], C.paper);
}

/** It has been in there since the spring. */
export function rainyday(c, K, upright) {
  upright(() => {
    // the jar it is kept in, for as long as it stays
    c.save(); c.translate(-15, 13); c.rotate(-0.12);
    glow(c, 0, 0, 17, '#ffe45a', 0.6);
    paint(c, K, spline([[-7, -9.4, 0.3], [-10.4, -5], [-10.4, 9], [-8, 12, 0.4], [8, 12, 0.4], [10.4, 9], [10.4, -5], [7, -9.4, 0.3]], true, 0.6), { col: '#5d7f92', box: [-10.4, -9.4, 10.4, 12], kind: 'ball', gloss: 1, ao: 0.6, light: 1.3, over: (g) => { g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 1.1; g.lineCap = 'round'; g.beginPath(); g.moveTo(-8, -3); g.quadraticCurveTo(-8.6, 3, -7.8, 7); g.stroke(); } });
    light(c, [[2, -7], [-3, -1], [2, 1], [-2.6, 9]], '#ffd23a', '#ffffff', 0.9);
    paint(c, K, rrect(-8, -13, 16, 4.6, 1.2), { col: K.pal.brass, box: [-8, -13, 8, -8.4], kind: 'cyl', axis: 'y', tex: MAT.tin, gloss: 1, ao: 0.4, light: 1.3 });
    paperTag(c, K, 7, -10, -0.5, 13, 7.4, 'KEEP', 3.6);
    c.restore();
    // and what it is for
    c.save(); c.translate(16, 20);
    for (const [x, y, r] of [[-7, 0, 6], [7, 0.4, 6], [0, -3.4, 7.6]]) paint(c, K, ellipse(x, y, r, r * 0.8), { col: '#7a7f94', box: [x - r, y - r, x + r, y + r], kind: 'ball', ao: 0.4, light: 1.2 });
    c.strokeStyle = 'rgba(170,204,236,0.95)'; c.lineWidth = 1; c.lineCap = 'round'; for (const x of [-9, -4, 1, 6]) { c.beginPath(); c.moveTo(x, 6); c.lineTo(x - 1.6, 10.4); c.stroke(); }
    c.restore();
  });
}

/** With the path. */
export function bettermousetrap(c, K, upright) {
  upright(() => {
    // the smell of it, going round
    for (const s of [-1, 1]) light(c, [[s * 5 + 8, -21], [s * 14 + 6, -27], [s * 22 + 4, -21], [s * 28 + 2, -26]], '#ffd76a', '#fffbe0', 0.62, true);
    // first prize
    c.save(); c.translate(-21, 17); c.rotate(-0.16);
    for (const s of [-1, 1]) paint(c, K, poly([[0, 2], [s * 6, 2], [s * 8, 15], [s * 4.4, 12.4], [s * 1.4, 15.4]]), { col: '#8c2f2a', box: s < 0 ? [-8, 2, 0, 15.4] : [0, 2, 8, 15.4], kind: 'cyl', axis: 'y', tex: MAT.linen, ao: 0.5 });
    paint(c, K, ellipse(0, 0, 8, 8), { col: K.pal.gold, box: [-8, -8, 8, 8], kind: 'ball', tex: MAT.tin, gloss: 1, ao: 0.6, light: 1.4, detail: (g) => { g.strokeStyle = 'rgba(110,70,14,0.75)'; g.lineWidth = 0.8; g.stroke(ellipse(0, 0, 6.2, 6.2)); g.fillStyle = 'rgba(92,56,12,0.95)'; g.font = `900 6px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('1ST', 0, 0.5, 11); } });
    c.restore();
    glints(c, [[-27, 9, 3], [27, -8, 2.8]]);
    // the queue
    for (const [x, y, k] of [[8, 26, 1], [17, 24.6, 0.86], [25, 22.6, 0.74]]) { c.save(); c.translate(x, y); c.scale(k, k); c.fillStyle = '#4a3f44'; c.beginPath(); c.ellipse(0, 0, 4.6, 2.8, 0, 0, TAU); c.fill(); c.beginPath(); c.arc(-4, -1.4, 2, 0, TAU); c.fill(); c.fillStyle = '#d99a92'; c.beginPath(); c.arc(-3.4, -3.4, 1.2, 0, TAU); c.arc(-5.9, -1, 0.5, 0, TAU); c.fill(); c.strokeStyle = '#d99a92'; c.lineWidth = 0.8; c.lineCap = 'round'; c.beginPath(); c.moveTo(4.4, 0.6); c.quadraticCurveTo(8, 2.4, 9.6, -0.6); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.arc(-4.6, -1.8, 0.4, 0, TAU); c.fill(); c.restore(); }
  });
}

/** With everybody it has been promoted over. */
export function agrowingconcern(c, K) {
  const C = K.pal;
  // how it has been doing
  light(c, [[-28, 12], [-20, 5], [-14, 8], [-4, -6], [4, -2], [19, -24]], '#ffcf5a', '#fffbe0', 1);
  c.fillStyle = '#fff3cc'; c.beginPath(); c.moveTo(24, -30); c.lineTo(22.6, -20.6); c.lineTo(14.4, -26.4); c.closePath(); c.fill();
  // a hand, a boot and a hat, a good deal flatter than they were
  c.save(); c.translate(-6, 29);
  paint(c, K, spline([[-20, 1], [-14, -2.4], [-6, -1.6], [2, -3], [10, -1.8], [18, -2.4], [23, 0.6], [12, 3], [-6, 3], [-17, 2.8]], true, 0.6), { col: C.woolGreen, box: [-20, -3, 23, 3], kind: 'cyl', axis: 'x', tex: MAT.wool, ao: 0.6 });
  paint(c, K, spline([[23, 2], [22, -4, 0.3], [25, -5.4], [28.4, -2, 0.3], [28, 2.4]], true, 0.5), { col: C.leatherDark, box: [22, -5.4, 28.4, 2.4], kind: 'ball', tex: MAT.leather, ao: 0.5, gloss: 0.4 });
  paint(c, K, ellipse(-23, 0, 4, 2.6), { col: C.bone, box: [-27, -2.6, -19, 2.6], kind: 'ball', tex: MAT.bone, ao: 0.4 });
  c.restore();
  c.save(); c.translate(-20, -21); // its latest
  for (const s of [-1, 1]) paint(c, K, poly([[0, 3], [s * 4, 2], [s * 6, 12], [s * 3, 10], [s * 0.6, 12.4]]), { col: C.woolRed, box: [Math.min(0, s * 6), 2, Math.max(0, s * 6), 12.4], kind: 'cyl', axis: 'y', tex: MAT.linen, ao: 0.4 });
  paint(c, K, ellipse(0, 0, 6, 6), { col: C.gold, box: [-6, -6, 6, 6], kind: 'ball', tex: MAT.tin, gloss: 1, ao: 0.5, light: 1.4 });
  c.restore();
  glints(c, [[-24, -26, 3], [27, 5, 2.6]]);
}

/** With the score. */
export function everysingletime(c, K, upright) {
  upright(() => {
    c.save(); c.translate(-10, -13); c.rotate(-0.1);
    paint(c, K, rrect(-15, -10, 30, 20, 1.2), {
      col: K.pal.paper, box: [-15, -10, 15, 10], kind: 'flat', face: [-0.2, -0.6], tex: MAT.linen, ao: 0.3, shade: 0.7,
      detail: (g) => {
        grime(g, [-15, -10, 15, 10], 0.35, 0.2, 2); g.strokeStyle = K.pal.ink; g.lineWidth = 1.2; g.lineCap = 'round';
        for (const [x, y] of [[-11, -7], [1, -7], [-11, 1.4]]) { g.beginPath(); for (let i = 0; i < 4; i++) { g.moveTo(x + i * 2.4, y); g.lineTo(x + i * 2.4 - 0.4, y + 5.6); } g.moveTo(x - 1.8, y + 4.6); g.lineTo(x + 8.6, y + 0.8); g.stroke(); }
        g.beginPath(); for (let i = 0; i < 2; i++) { g.moveTo(1 + i * 2.4, 1.4); g.lineTo(0.6 + i * 2.4, 7); } g.stroke();
      },
    });
    rivet(c, K, 0, -8.6, 1.3, K.pal.iron);
    c.restore();
    glow(c, 21, -12, 13, '#ffd76a', 0.55); // what they see
    glints(c, [[13, -14, 4], [21, -20, 3], [28, -13, 4], [21, -7, 2.6]]);
  });
}
