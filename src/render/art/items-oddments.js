// The rest of the trinkets: eight of them, each the thing that does it. The first twelve are in items-trinkets.js.

import { rng } from './rand.js';
import { rgba, mix, darken, lighten } from './color.js';
import { MAT, pattern } from './tex.js';
import { paint, poly, ellipse, rrect, spline, fold, glow } from './paint.js';
import { coin } from './props.js';
import { FONT, grime, rivet, thread, tube, wound } from './items-parts.js';
import { stitches } from './items-worn.js';

const TAU = Math.PI * 2;

/** Assorted. Whoever packed it did not stay to close it. */
export function boxofsplinters(c, K) {
  const C = K.pal;
  const r = rng(23);
  c.rotate(-0.16);
  const splinter = (x, y, a, l) => {
    c.save(); c.translate(x, y); c.rotate(a);
    const w = 0.9 + r() * 0.9; const col = ['#e8c88c', '#d3a864', '#f0d9a6', '#b98a4e'][Math.floor(r() * 4)];
    paint(c, K, poly([[0, -w], [l * 0.6, -w * 0.7], [l, 0.2], [l * 0.5, w * 0.6], [0, w]]), { col, box: [0, -w, l, w], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, ao: 0.3, light: 1.3, castK: 0.7 });
    c.restore();
  };
  // the tray, pulled out to the right, and what is in it
  paint(c, K, poly([[-6, -11], [28, -11], [28, 13], [-6, 13]]), { col: darken(C.wood, 0.35), box: [-6, -11, 28, 13], kind: 'flat', face: [0, -0.2], tex: MAT.woodAcross, ao: 0.8 });
  for (let i = 0; i < 26; i++) splinter(4 + r() * 20, 8 - r() * 9, -Math.PI / 2 + (r() - 0.45) * 1.9, 12 + r() * 13);
  paint(c, K, poly([[-6, 5], [30, 5], [30, 15.4], [-6, 15.4]]), { col: lighten(C.wood, 0.1), box: [-6, 5, 30, 15.4], kind: 'flat', face: [-0.2, -0.3], tex: MAT.woodAcross, ao: 0.4, light: 1.2, detail: (g) => grime(g, [-6, 5, 30, 16], 0.6, 0.2, 4) });
  // the sleeve of it, with a label
  paint(c, K, poly([[-28, -14], [6, -14], [6, -9], [-28, -9]]), { col: '#4c6f8a', box: [-28, -14, 6, -9], kind: 'flat', face: [-0.2, -1], tex: MAT.linen, ao: 0.4, light: 1.3 });
  paint(c, K, poly([[-28, -9], [6, -9], [6, 17], [-28, 17]]), {
    col: '#3f5f7c', box: [-28, -9, 6, 17], kind: 'flat', face: [-0.4, -0.3], tex: MAT.linen, ao: 0.45, light: 1.2,
    detail: (g) => {
      g.fillStyle = '#f0e2be'; g.fillRect(-25.4, -6, 28.6, 20); g.strokeStyle = 'rgba(150,44,34,0.9)'; g.lineWidth = 0.9; g.strokeRect(-24, -4.6, 25.8, 17.2);
      g.fillStyle = 'rgba(40,28,30,0.92)'; g.textAlign = 'center'; g.font = `900 5.2px ${FONT}`; g.fillText('ASSORTED', -11.1, 1.6, 22); g.font = `900 4.2px ${FONT}`; g.fillText('one gross', -11.1, 10.4);
      g.lineCap = 'round'; g.strokeStyle = 'rgba(40,28,30,0.85)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-18, 4.4); g.lineTo(-4, 3.4); g.stroke();
      grime(g, [-28, -9, 6, 17], 0.55, 0.2, 7);
    },
  });
  // a few that have found somebody already
  for (const [x, y, a, l] of [[-27, -18, 0.9, 15], [-31, 4, 0.2, 13], [-8, -23, 1.7, 16], [14, 22, -0.4, 14]]) splinter(x, y, a, l);
}

/** He has been asked to hold that ring for a hundred and forty years. */
export function brassknocker(c, K) {
  const C = K.pal;
  const brass = mix(C.brass, C.gold, 0.35);
  const metal = (P, box, o = {}) => paint(c, K, P, { col: brass, box, kind: 'ball', tex: MAT.tin, gloss: 0.9, ao: 0.6, light: 1.35, ...o });
  // the plate behind him
  metal(spline([[0, -30, 0.3], [13, -23], [20, -10], [17, 6], [9, 13], [0, 15], [-9, 13], [-17, 6], [-20, -10], [-13, -23]], true, 0.6), [-20, -30, 20, 15], { col: darken(brass, 0.22), detail: (g) => { grime(g, [-20, -30, 20, 15], 0.7, 0.2, 3); } });
  for (const [x, y] of [[0, -26.4], [-15, 4.4], [15, 4.4]]) rivet(c, K, x, y, 1.5, C.brass);
  // his face: ears, cheeks, a brow that has had enough
  for (const s of [-1, 1]) metal(ellipse(s * 13, -8, 3.4, 5), s < 0 ? [-16.4, -13, -9.6, -3] : [9.6, -13, 16.4, -3]);
  metal(spline([[-12, -14], [-7, -22], [0, -23.6], [7, -22], [12, -14], [12.4, -4], [9, 6], [0, 10.6], [-9, 6], [-12.4, -4]], true, 0.6), [-12.4, -23.6, 12.4, 10.6], { detail: (g) => { fold(g, K, [[-7, -19], [0, -17.4], [7, -19]], 0.8, 0.6); fold(g, K, [[-6, -16], [0, -14.8], [6, -16]], 0.7, 0.5); grime(g, [-13, -24, 13, 11], 0.6, 0.2, 5); } });
  for (const s of [-1, 1]) {
    c.fillStyle = 'rgba(38,22,12,0.85)'; c.beginPath(); c.ellipse(s * 5, -8.6, 2.9, 1.9, s * 0.12, 0, TAU); c.fill();
    metal(ellipse(s * 5, -8.2, 1.7, 1.4), s < 0 ? [-6.7, -9.6, -3.3, -6.8] : [3.3, -9.6, 6.7, -6.8], { light: 1.6 });
    metal(spline([[s * 1.4, -9.8, 0.3], [s * 5, -12.6], [s * 10, -12.4, 0.3], [s * 9.4, -9.8], [s * 5, -10.2]], true, 0.6), s < 0 ? [-10, -12.6, -1.4, -9.8] : [1.4, -12.6, 10, -9.8], { col: lighten(brass, 0.1) });
    metal(ellipse(s * 7, -0.6, 3.6, 3.4), s < 0 ? [-10.6, -4, -3.4, 2.8] : [3.4, -4, 10.6, 2.8], { ao: 0.3 });
    metal(spline([[0, 0.4, 0.3], [s * 4.6, -0.2], [s * 10, 3.6], [s * 12.4, 8.6, 0.3], [s * 7, 7], [s * 1, 4.6, 0.3]], true, 0.6), s < 0 ? [-12.4, -0.2, 0, 8.6] : [0, -0.2, 12.4, 8.6], { col: darken(brass, 0.05), detail: (g) => { g.strokeStyle = 'rgba(70,42,16,0.6)'; g.lineWidth = 0.5; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(s * (1 + i * 1.6), 0); g.lineTo(s * (3.4 + i * 1.8), 8); g.stroke(); } } });
  }
  metal(spline([[-1.6, -11], [1.6, -11], [2.6, -3], [3.4, 0.4], [0, 2.4], [-3.4, 0.4], [-2.6, -3]], true, 0.6), [-3.4, -11, 3.4, 2.4], { col: lighten(brass, 0.12) });
  // the ring, between his teeth
  const ring = []; for (let i = 0; i <= 22; i++) { const a = -Math.PI / 2 + 0.22 + (i / 22) * (TAU - 0.44); ring.push([Math.cos(a) * 12, 16.6 + Math.sin(a) * 11]); }
  tube(c, K, ring, () => 3.9, lighten(brass, 0.06), { tex: MAT.tin, gloss: 1, light: 1.4 });
  c.fillStyle = '#23150e'; c.beginPath(); c.ellipse(0, 6.4, 4.6, 2.4, 0, 0, TAU); c.fill(); c.fillStyle = '#f0d890'; for (const x of [-3, -1, 1]) c.fillRect(x, 4.4, 1.7, 1.9);
  metal(ellipse(0, 27.4, 4.4, 3.6), [-4.4, 23.8, 4.4, 31], { col: lighten(brass, 0.1), gloss: 1.2 });
  // it gets it
  c.lineCap = 'round'; for (const s of [-1, 1]) for (const [q, a] of [[17, 0.9], [22, 0.5]]) { c.strokeStyle = `rgba(255,232,170,${a})`; c.lineWidth = 1.7; c.beginPath(); c.arc(0, 19, q, s < 0 ? Math.PI - 0.5 : -0.1, s < 0 ? Math.PI + 0.1 : 0.5); c.stroke(); }
}

/** Two buttons, a washer, and the rest of it real. */
export function collectionplate(c, K) {
  const C = K.pal;
  const wood = '#8a4f34';
  // in more of a hurry
  c.lineCap = 'round'; for (const [y, x0, x1, a] of [[4, -33, -27, 0.75], [10, -34, -25, 0.6], [16, -31, -22, 0.45]]) { c.strokeStyle = `rgba(255,240,200,${a})`; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x0, y); c.lineTo(x1, y + 1); c.stroke(); }
  c.rotate(0.06);
  paint(c, K, ellipse(1, 13, 27, 12), { col: darken(wood, 0.2), box: [-26, 1, 28, 25], kind: 'cyl', axis: 'y', tex: MAT.woodAcross, gloss: 0.7, ao: 0.6, light: 1.2 });
  paint(c, K, ellipse(1, 9, 29, 12.6), { col: wood, box: [-28, -3.6, 30, 21.6], kind: 'ball', tex: MAT.woodAcross, gloss: 0.9, ao: 0.4, light: 1.4, detail: (g) => grime(g, [-29, -4, 31, 22], 0.5, 0.2, 4) });
  paint(c, K, ellipse(1, 8.6, 24, 9.6), { col: '#3d6b4c', box: [-23, -1, 25, 18.2], kind: 'soft', tex: MAT.wool, ao: 0.9, shade: 1.1 });
  const money = [[-13, 9, 0.8], [15, 9, 0.8], [-6, 13, 0.85], [8, 13, 0.85], [0, 10, 0.85], [-9, 4, 0.8], [10, 4, 0.8], [1, 3, 0.85], [-4, -2, 0.8], [5, -2.6, 0.8], [0, -8, 0.82]];
  money.sort((a, b) => a[1] - b[1]).forEach(([x, y, s], i) => { c.save(); c.translate(x, y); c.rotate((i % 5) * 0.3 - 0.6); c.scale(s, s * 0.78); coin(c, K, i); c.restore(); });
  // two buttons and a washer
  const button = (x, y, col) => { paint(c, K, ellipse(x, y, 3.7, 2.9), { col, box: [x - 3.7, y - 2.9, x + 3.7, y + 2.9], kind: 'ball', gloss: 0.8, ao: 0.5, light: 1.4 }); c.fillStyle = 'rgba(28,18,20,0.85)'; for (const [dx, dy] of [[-0.9, -0.6], [0.9, -0.6], [-0.9, 0.7], [0.9, 0.7]]) { c.beginPath(); c.arc(x + dx, y + dy, 0.45, 0, TAU); c.fill(); } };
  button(-16, 13, C.woolRed); button(3, 16.4, '#4c7a92');
  c.strokeStyle = darken(C.iron, 0.4); c.lineWidth = 3; c.beginPath(); c.ellipse(16.4, 13.4, 3, 2.2, 0, 0, TAU); c.stroke(); c.strokeStyle = lighten(C.iron, 0.2); c.lineWidth = 1.7; c.stroke();
  // one still on its way
  c.save(); c.translate(12, -21); c.rotate(0.5); c.scale(0.95, 0.95); coin(c, K, 1); c.restore();
  c.setLineDash([1.6, 2.6]); c.strokeStyle = 'rgba(255,240,196,0.9)'; c.lineWidth = 1.1; c.beginPath(); c.moveTo(26, -30); c.quadraticCurveTo(21, -28, 18, -26); c.moveTo(8, -14); c.lineTo(5, -9); c.stroke(); c.setLineDash([]);
  glow(c, 1, -2, 24, '#ffe08a', 0.35);
}

/** A good length of it, and a label nobody has read. */
export function sparefuse(c, K) {
  const cord = '#cdb488';
  const fleck = (g, line) => { g.strokeStyle = 'rgba(128,40,32,0.8)'; g.lineWidth = 1; line.forEach(([x, y], i) => { if (i % 3 === 0) { g.beginPath(); g.moveTo(x - 1.6, y - 1.4); g.lineTo(x + 1.6, y + 1.4); g.stroke(); } }); };
  // the coil, back turns first
  for (let k = 0; k < 5; k++) {
    const pts = []; const ry = 15.4 - k * 0.5; const oy = 6 - k * 2.6;
    for (let i = 0; i <= 20; i++) { const a = 0.4 + (i / 20) * TAU; pts.push([-2 + Math.cos(a) * (21 - (k % 2) * 1.4), oy + Math.sin(a) * ry * 0.72 + Math.cos(a * 2 + k) * 0.6]); }
    tube(c, K, pts, () => 3.9, k % 2 ? darken(cord, 0.08) : cord, { tex: MAT.linen, light: 1.2, over: fleck });
  }
  // tied round, twice, by somebody careful
  for (const [x, y, rot] of [[-21, 1, 1.45], [17, 3, 1.7]]) { c.save(); c.translate(x, y); c.rotate(rot); wound(c, K, [[-5, 0], [0, 0], [5, 0]], 0, 1, 11, '#a8372a', 4); c.restore(); }
  // the loose end, which is not as spare as it says
  tube(c, K, [[4, 12.6], [16, 17], [25, 11], [24, -2], [17, -10], [20, -19]], () => 3.7, cord, { tex: MAT.linen, light: 1.3, over: fleck });
  glow(c, 20.6, -22, 14, '#ff9a3c', 0.95);
  const r = rng(4); c.lineCap = 'round'; for (let i = 0; i < 15; i++) { const a = r() * TAU; const l = 5 + r() * 6.4; c.strokeStyle = r() < 0.5 ? '#ffe9ae' : '#ffb347'; c.lineWidth = 0.6 + r() * 0.7; c.beginPath(); c.moveTo(20.6 + Math.cos(a) * 2.4, -21.6 + Math.sin(a) * 2.4); c.lineTo(20.6 + Math.cos(a) * l, -21.6 + Math.sin(a) * l); c.stroke(); }
  c.fillStyle = '#ffffff'; c.beginPath(); c.arc(20.6, -21.6, 2.3, 0, TAU); c.fill();
  // the label
  thread(c, K, [[-9, 12], [-13, 17]], '#e9dcb6', 1);
  c.save(); c.translate(-13, 20); c.rotate(-0.12);
  paint(c, K, poly([[-14, -5.4], [11, -5.4], [14.4, 0], [11, 5.8], [-14, 5.8]]), { col: K.pal.paper, box: [-14, -5.4, 14.4, 5.8], kind: 'flat', face: [-0.3, -0.6], tex: MAT.linen, ao: 0.3, shade: 0.7, detail: (g) => { grime(g, [-15, -6, 15, 6], 0.4, 0.2, 2); g.fillStyle = 'rgba(40,28,30,0.9)'; g.font = `900 7px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('SPARE', -1.6, 0.6); } });
  c.restore();
}

/** It is going round. So is what was on it. */
export function borrowedhandkerchief(c, K) {
  const blue = '#4a6f9c';
  // the air about it
  for (const [x, y, q, a] of [[-21, 15, 13, 0.55], [22, 11, 12, 0.5], [17, -19, 11, 0.4]]) glow(c, x, y, q, '#a9c46a', a, 'source-over');
  const cloth = spline([[-3, -26, 0.3], [3, -27, 0.3], [8, -17], [17, -9], [27, -2, 0.3], [22, 8], [25, 22, 0.3], [13, 19], [4, 28, 0.3], [-4, 20], [-16, 26, 0.3], [-19, 12], [-28, 5, 0.3], [-17, -7], [-8, -16]], true, 0.6);
  const box = [-28, -27, 27, 28];
  paint(c, K, cloth, {
    col: blue, box, kind: 'soft', tex: MAT.linen, ao: 0.6, light: 1.3,
    detail: (g) => {
      g.fillStyle = 'rgba(244,240,228,0.95)'; for (let i = -6; i < 7; i++) for (let j = -6; j < 7; j++) { const [x, y] = [i * 6 + (j % 2 ? 3 : 0), j * 5.2]; g.beginPath(); g.ellipse(x * (0.72 + (y + 27) * 0.008), y, 1.35, 1.2, 0, 0, TAU); g.fill(); }
      for (const p of [[[0, -25], [-9, -8], [-15, 24]], [[0, -25], [-3, -4], [-4, 19]], [[1, -25], [8, -4], [12, 18]], [[1, -25], [14, -7], [22, 7]], [[-1, -25], [-12, -8], [-19, 11]]]) fold(g, K, p, 1.4, 0.65);
      g.strokeStyle = 'rgba(244,240,228,0.9)'; g.lineWidth = 3; g.stroke(cloth); g.strokeStyle = 'rgba(60,84,120,0.7)'; g.lineWidth = 0.6; g.stroke(spline([[24, 0], [20, 8], [22, 19], [13, 16.4], [4, 24.6], [-4, 17], [-14, 22.4], [-17, 11], [-24, 5]], false, 0.6));
      const wet = g.createRadialGradient(6, 9, 0, 6, 9, 8); wet.addColorStop(0, 'rgba(150,176,72,0.95)'); wet.addColorStop(0.7, 'rgba(150,176,72,0.7)'); wet.addColorStop(1, 'rgba(150,176,72,0)'); g.fillStyle = wet; g.beginPath(); g.ellipse(6, 9, 7.4, 5, 0.3, 0, TAU); g.fill();
    },
  });
  paint(c, K, spline([[-4.4, -21], [-5.6, -27], [-2, -31, 0.3], [0.6, -28], [4, -31.4, 0.3], [6, -26], [4, -21]], true, 0.6), { col: '#efe9da', box: [-5.6, -31.4, 6, -21], kind: 'soft', tex: MAT.linen, ao: 0.6 });
  // whose it was; and whose it was after that
  c.save(); c.translate(-10, 10); c.rotate(0.14);
  paint(c, K, rrect(-6, -5, 12, 10, 0.8), { col: '#f4efe0', box: [-6, -5, 6, 5], kind: 'flat', face: [-0.2, -0.5], tex: MAT.linen, ao: 0.25, castK: 0.4 });
  c.fillStyle = '#8a2f28'; c.font = `italic 900 7.4px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('H', 0, 0.6); c.strokeStyle = '#2a2430'; c.lineWidth = 1.1; c.lineCap = 'round'; c.beginPath(); c.moveTo(-4.4, 2.6); c.lineTo(4.4, -2.4); c.stroke();
  c.restore();
  // what is looking for somebody new
  c.lineCap = 'round';
  for (const [x, y, d, w] of [[-21, 14, -1, 1.7], [23, 12, 1, 1.7], [14, -18, 1, 1.4], [-17, -14, -1, 1.2]]) for (const [k, a] of [[2.4, 0.3], [1, 0.85]]) { c.strokeStyle = `rgba(126,150,52,${a})`; c.lineWidth = w * k; c.beginPath(); c.moveTo(x, y + 6); c.bezierCurveTo(x + d * 6, y + 3, x - d * 1, y - 3, x + d * 5, y - 6); c.quadraticCurveTo(x + d * 8.6, y - 8, x + d * 7, y - 10.6); c.stroke(); }
}

/** Put on with care, and taken off with more. */
export function sundaygloves(c, K) {
  const white = '#f6f3ea';
  // the cloth they are kept on
  paint(c, K, spline([[-28, -16, 0.2], [0, -21], [28, -15, 0.2], [25, 6], [29, 25, 0.2], [2, 22], [-27, 27, 0.2], [-24, 5]], true, 0.5), { col: '#3a4468', box: [-28, -21, 29, 27], kind: 'soft', tex: MAT.wool, ao: 0.6, light: 1.3, detail: (g) => { fold(g, K, [[-24, -10], [-6, -4], [20, -12]], 1, 0.5); fold(g, K, [[-20, 20], [2, 14], [24, 19]], 1, 0.5); } });
  const glove = (x, y, rot, flip) => {
    c.save(); c.translate(x, y); c.rotate(rot); c.scale(flip, 1);
    const part = (P, box) => paint(c, K, P, { col: white, box, kind: 'cyl', axis: 'y', tex: MAT.linen, ao: 0.5, light: 1.1, shade: 0.8, bounce: 0.6 });
    const finger = (fx, fy, a, l, w) => { c.save(); c.translate(fx, fy); c.rotate(a); part(spline([[-w, 2, 0.3], [-w, -l * 0.7], [0, -l], [w, -l * 0.7], [w, 2, 0.3]], true, 0.7), [-w, -l, w, 2]); c.restore(); };
    finger(8.6, 3, 0.95, 13, 2.5); // the thumb
    for (const [fx, a, l] of [[-6.4, -0.16, 13.4], [-2.2, -0.05, 16.4], [2.2, 0.06, 16], [6, 0.17, 13]]) finger(fx, -5, a, l, 2.35);
    part(spline([[-8.8, -6, 0.3], [0, -7.4], [8.4, -6, 0.3], [9.4, 4], [7, 13, 0.3], [-7, 13, 0.3], [-9, 4]], true, 0.5), [-9, -7.4, 9.4, 13]);
    for (const k of [-4, 0, 4]) { c.strokeStyle = 'rgba(120,124,150,0.75)'; c.lineWidth = 0.7; c.lineCap = 'round'; c.beginPath(); c.moveTo(k * 1.05, -4); c.lineTo(k * 0.9, 5); c.stroke(); }
    const cuff = spline([[-7.4, 12, 0.3], [7.4, 12, 0.3], [9, 18.6], [0, 20], [-9, 18.6]], true, 0.4);
    part(cuff, [-9, 12, 9, 20]); stitches(c, poly([[-7.4, 13.6], [7.4, 13.6]], false), 'rgba(120,124,150,0.9)', 0.5, 1.2, 1);
    paint(c, K, ellipse(0, 15.6, 1.7, 1.7), { col: '#f3e6cf', box: [-1.7, 13.9, 1.7, 17.3], kind: 'ball', gloss: 1.4, ao: 0.7, light: 1.6 });
    c.restore();
  };
  glove(9, 3.6, 0.42, 1); glove(-8, 3, -0.3, 1);
  // so clean that it can be heard
  c.fillStyle = '#ffffff'; for (const [x, y, s] of [[-19, -17, 5], [19, -20, 4], [1, 9, 3]]) { glow(c, x, y, s * 1.7, '#fff3c8', 0.7); c.beginPath(); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU - Math.PI / 2; const q = i % 2 ? s * 0.18 : s; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); c.fill(); }
}

/** Two spoons, as it turns out, and a great deal of string. */
export function longspoon(c, K) {
  const C = K.pal;
  const wood = '#b98148';
  c.rotate(0.78);
  // steam, from whatever they are having
  c.lineCap = 'round'; for (const [x, a] of [[-4.6, 0.55], [2, 0.7], [7, 0.45]]) { c.save(); c.translate(x, -24); c.rotate(-0.78); c.strokeStyle = `rgba(255,250,232,${a})`; c.lineWidth = 1.7; c.beginPath(); c.moveTo(0, -1); c.bezierCurveTo(-3.4, -4.6, 3.6, -6.6, 0, -11); c.stroke(); c.restore(); }
  const stick = (P, box, o = {}) => paint(c, K, P, { col: wood, box, kind: 'cyl', axis: 'y', tex: MAT.wood, ao: 0.5, light: 1.3, gloss: 0.3, ...o });
  stick(rrect(1.4, 0, 3.6, 38, 1.6), [1.4, 0, 5, 38], { col: darken(wood, 0.12) }); // the second one's handle
  stick(spline([[-2, -14], [-1.6, 8], [-2, 18], [0, 19.6], [2, 18], [1.6, 8], [2, -14]], true, 0.4), [-2, -14, 2, 19.6]);
  // tied, and tied again to be sure
  for (const [y0, y1] of [[2, 7.4], [12.4, 17]]) wound(c, K, [[1.6, y0], [1.6, (y0 + y1) / 2], [1.6, y1]], 0, 1, 9, '#e4d5ac', 4);
  thread(c, K, [[5.6, 15], [10, 17.4], [9, 22]], '#e4d5ac', 1.2, true); thread(c, K, [[5.6, 4.6], [9.4, 5], [11, 9]], '#e4d5ac', 1.2, true);
  // the business end
  const bowl = spline([[0, -34], [8, -31], [10, -22], [6, -13.4], [0, -11.4], [-6, -13.4], [-10, -22], [-8, -31]], true, 0.6);
  stick(bowl, [-10, -34, 10, -11.4], { kind: 'ball', ao: 0.6, detail: (g) => grime(g, [-10, -34, 10, -11], 0.5, 0.2, 5) });
  const soup = spline([[0, -31], [6, -28.6], [7.4, -22], [4.4, -16], [0, -14.6], [-4.4, -16], [-7.4, -22], [-6, -28.6]], true, 0.6);
  paint(c, K, soup, { col: '#c8682e', box: [-7.4, -31, 7.4, -14.6], kind: 'soft', gloss: 0.9, ao: 0.8, light: 1.3 });
  c.save(); c.clip(soup); for (const [x, y, q, col] of [[-3, -25, 2.1, '#e9b04a'], [2.6, -20, 1.8, '#7f9a44'], [3, -27, 1.3, '#f0dcae'], [-2.4, -18.6, 1.2, '#7f9a44']]) paint(c, K, ellipse(x, y, q, q * 0.8), { col, box: [x - q, y - q, x + q, y + q], kind: 'ball', gloss: 0.6, ao: 0.5, light: 1.3 }); c.restore();
  // how far that is from the table
  c.strokeStyle = rgba(C.soilDark, 0.85); c.lineWidth = 0.6; for (let y = 23; y < 36; y += 3) { c.beginPath(); c.moveTo(1.8, y); c.lineTo(3.6, y); c.stroke(); }
}

/** It is a sock. What is in it is a private matter. */
export function cobblestoneinasock(c, K) {
  const C = K.pal;
  const knit = '#b8433a';
  c.save(); c.translate(-2, -2); c.rotate(0.3);
  // the leg of it, stretched, and the weight at the end
  const sock = spline([[-8, -27, 0.3], [4, -29, 0.3], [4.6, -16], [4, -4], [13, 3], [17, 14], [12, 25], [0, 29], [-12, 25], [-16, 13], [-11, 2], [-6, -6], [-7.4, -17]], true, 0.6);
  const box = [-16, -29, 17, 29];
  paint(c, K, sock, {
    col: knit, box, kind: 'soft', tex: MAT.wool, ao: 0.65, light: 1.3,
    detail: (g) => {
      for (let i = 0; i < 9; i++) { const y = -24 + i * 6.4; const bow = y < -4 ? 1.4 : 4.4; g.strokeStyle = i % 2 ? '#efe3c6' : '#3f5f7c'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(-20, y); g.quadraticCurveTo(0, y + bow, 20, y); g.stroke(); }
      g.strokeStyle = 'rgba(40,20,24,0.28)'; g.lineWidth = 0.5; for (let x = -18; x < 19; x += 1.7) { g.beginPath(); g.moveTo(x * 0.4 - 1, -30); g.quadraticCurveTo(x * 0.45, -6, x, 8); g.lineTo(x * 0.9, 30); g.stroke(); }
      // the stone, trying to be seen
      const lit = g.createRadialGradient(-5, 8, 1, 0, 14, 17); lit.addColorStop(0, 'rgba(255,240,214,0.55)'); lit.addColorStop(0.6, 'rgba(255,240,214,0)'); g.fillStyle = lit; g.fillRect(-18, -4, 38, 36);
      fold(g, K, [[-4, -4], [-9, 2], [-13, 9]], 0.9, 0.6); fold(g, K, [[2, -3], [7, 2], [13, 8]], 0.9, 0.6); fold(g, K, [[-1, -4], [-1, 0], [-3, 5]], 0.7, 0.5);
      grime(g, box, 0.5, 0.2, 6);
    },
  });
  // a hole, and an alibi coming out of it
  const hole = spline([[-1, 9], [5, 5.4], [12, 8], [14, 15], [10, 21.6], [3, 22], [-2, 16.4]], true, 0.6);
  c.save(); c.fillStyle = '#241a1c'; c.fill(hole); c.clip(hole);
  paint(c, K, spline([[-3, 6], [6, 3, 0.4], [15, 6], [17, 16], [12, 24, 0.4], [2, 25], [-4, 17]], true, 0.5), { col: C.stoneDark, box: [-4, 3, 17, 25], kind: 'ball', tex: MAT.stone, ao: 0.8, light: 1.1, detail: (g) => { g.globalAlpha = 0.7; g.fillStyle = pattern(g, 'lichen', 0.13, 3, 4); g.fillRect(-5, 2, 24, 24); } }); c.restore();
  c.lineWidth = 0.7; c.lineCap = 'round'; const r = rng(8); for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU + r() * 0.2; const [x, y] = [6 + Math.cos(a) * 7.7, 14 + Math.sin(a) * 8.2]; const l = 0.6 + r() * 2.4; c.strokeStyle = i % 3 ? darken(knit, 0.15) : '#efe3c6'; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x - Math.cos(a) * l, y - Math.sin(a) * l, x - Math.cos(a + 0.5) * l * 1.3, y - Math.sin(a + 0.5) * l * 1.3); c.stroke(); }
  // ribbing at the top, and a knot in it
  paint(c, K, spline([[-9, -28.6, 0.3], [5, -31, 0.3], [5.6, -23.4, 0.3], [-8.4, -21.4, 0.3]], true, 0.3), { col: '#efe3c6', box: [-9, -31, 5.6, -21.4], kind: 'cyl', axis: 'y', tex: MAT.wool, ao: 0.5, light: 1.2, detail: (g) => { g.strokeStyle = 'rgba(90,60,50,0.55)'; g.lineWidth = 0.7; for (let x = -9; x < 7; x += 1.8) { g.beginPath(); g.moveTo(x, -32); g.lineTo(x + 0.4, -20); g.stroke(); } } });
  c.restore();
  // it has been somewhere at speed
  c.lineCap = 'round'; for (const [q, a] of [[33, 0.85], [28.6, 0.5]]) { c.strokeStyle = `rgba(255,240,200,${a})`; c.lineWidth = 1.6; c.beginPath(); c.arc(0, -26, q + 8, 0.98, 1.24); c.stroke(); }
  // and there is dust, and a chip or two
  for (const [x, y, q] of [[22, 22, 2.1], [27, 16, 1.5], [25.4, 27, 1.7]]) paint(c, K, poly([[x - q, y + q * 0.6], [x - q * 0.4, y - q], [x + q, y - q * 0.4], [x + q * 0.7, y + q]]), { col: C.stoneDark, box: [x - q, y - q, x + q, y + q], kind: 'ball', tex: MAT.stone, ao: 0.5, light: 1.3 });
}
