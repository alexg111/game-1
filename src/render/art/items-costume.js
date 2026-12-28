// The rest of what a hero puts on: six helms and six coats that ask for a way of fighting. The parts they share with the
// others are in items-worn.js.

import { rng } from './rand.js';
import { rgba, mix, darken, lighten } from './color.js';
import { MAT } from './tex.js';
import { paint, poly, ellipse, rrect, spline, fold } from './paint.js';
import { grime, leaf, rivet, thread, tube, wound } from './items-parts.js';
import { SLEEVE, right, stitches } from './items-worn.js';

const TAU = Math.PI * 2;

// ---- helms -------------------------------------------------------------------------------------------------------

/** He has not moved since the clock struck ten. Something has noticed. */
export function nightwatchmanscap(c, K) {
  const C = K.pal;
  const navy = '#3d5078';
  const band = new Path2D(); band.moveTo(-21, 0); band.quadraticCurveTo(0, 7, 21, 0); band.lineTo(21.4, 11); band.quadraticCurveTo(0, 19, -20.6, 11); band.closePath();
  const crown = spline([[-22, 3], [-29.6, -6], [-24, -16.6], [-8, -21], [10, -20.6], [26, -15], [30, -5], [21.4, 3], [0, 8]], true, 0.6);
  paint(c, K, crown, { col: navy, box: [-29.6, -21, 30, 8], kind: 'ball', tex: MAT.wool, ao: 0.6, light: 1.3, detail: (g) => { fold(g, K, [[-20, -14], [-14, -6], [-16, 4]], 0.9, 0.6); fold(g, K, [[17, -16], [13, -7], [16, 3]], 0.9, 0.5); fold(g, K, [[-4, -20], [-1, -12], [-3, -4]], 0.7, 0.4); grime(g, [-30, -22, 30, 9], 0.45, 0.2, 4); } });
  const piping = new Path2D(); piping.moveTo(-28.6, -9); piping.quadraticCurveTo(0, 3, 29, -8); c.strokeStyle = darken(C.woolRed, 0.35); c.lineWidth = 1.7; c.stroke(piping); c.strokeStyle = C.woolRed; c.lineWidth = 1; c.stroke(piping);
  paint(c, K, band, { col: darken(navy, 0.22), box: [-21, 0, 21.4, 17], kind: 'cyl', axis: 'y', tex: MAT.wool, ao: 0.5, light: 1.2, detail: (g) => grime(g, [-22, 0, 22, 18], 0.5, 0.2, 2) });
  // the peak, polished, for want of anything else to do
  const peak = spline([[2, 13.4, 0.3], [12, 11.6], [21, 8, 0.3], [32, 13], [31, 17.6], [20, 20], [7, 18.4]], true, 0.6);
  paint(c, K, peak, { col: '#33303c', box: [2, 8, 32, 20], kind: 'soft', tex: MAT.leather, gloss: 1.2, ao: 0.5, light: 1.6 });
  tube(c, K, [[-3, 12.4], [9, 11], [21, 6.4]], () => 2.4, '#4a3a34', { tex: MAT.leather, gloss: 0.5 });
  rivet(c, K, -2.4, 12.2, 1.8, C.brass); rivet(c, K, 20.6, 6.8, 1.8, C.brass);
  // the moon, which he has been told to keep an eye on
  c.save(); c.translate(6.4, -8.4); c.rotate(-0.3);
  const moon = new Path2D(); moon.arc(0, 0, 6.6, 0.7, TAU - 0.7); moon.quadraticCurveTo(-3.4, 0, 6.6 * Math.cos(0.7), 6.6 * Math.sin(0.7)); moon.closePath();
  paint(c, K, moon, { col: C.brass, box: [-6.6, -6.6, 5.4, 6.6], kind: 'ball', tex: MAT.tin, gloss: 1.1, ao: 0.5, light: 1.5 });
  c.restore();
  // a cobweb, and who it belongs to
  c.save(); c.lineCap = 'round';
  const [hx, hy] = [29, -3.4]; const spokes = [[31.4, 13], [27, 12.6], [22.4, 9.4], [20, 4.6]];
  for (const [col, w] of [['rgba(40,34,52,0.45)', 0.9], ['rgba(248,248,252,0.95)', 0.5]]) {
    c.strokeStyle = col; c.lineWidth = w; c.beginPath();
    for (const [x, y] of spokes) { c.moveTo(hx, hy); c.lineTo(x, y); }
    for (const t of [0.35, 0.6, 0.85]) spokes.forEach(([x, y], i) => { const p = [hx + (x - hx) * t, hy + (y - hy) * t]; if (i) { const [px, py] = spokes[i - 1]; const q = [hx + (px - hx) * t, hy + (py - hy) * t]; c.quadraticCurveTo((p[0] + q[0]) / 2 + 0.5, (p[1] + q[1]) / 2 - 1.1, ...p); } else c.moveTo(...p); });
    c.moveTo(-26, 0); c.lineTo(-26, 14); c.stroke();
  }
  c.strokeStyle = '#1d1820'; c.lineWidth = 0.6; c.beginPath(); for (const s of [-1, 1]) for (const [a, b] of [[-2, -3.4], [0, -1], [1.4, 1.8], [2.6, 4]]) { c.moveTo(-26, 16 + a * 0.4); c.quadraticCurveTo(-26 + s * 3, 15 + a, -26 + s * 4, 16.6 + b); } c.stroke();
  c.fillStyle = '#1d1820'; c.beginPath(); c.ellipse(-26, 16.8, 1.9, 2.5, 0, 0, TAU); c.fill(); c.beginPath(); c.arc(-26, 13.8, 1.2, 0, TAU); c.fill();
  c.restore();
}

/** Papier-mâché, and very pleased about something. */
export function fairgroundmask(c, K) {
  const C = K.pal;
  const cream = '#f3e3c0';
  for (const [y, dy, col] of [[-6, -7, C.woolRed], [-2, 5, '#3f6f94']]) { // what it is tied on with
    const P = spline([[-17, y - 2, 0.3], [-24, y + dy * 0.3 - 2.6], [-31, y + dy - 3, 0.3], [-29.4, y + dy, 0.2], [-31.6, y + dy + 3, 0.3], [-24, y + dy * 0.5 + 2.4], [-17, y + 2, 0.3]], true, 0.6);
    paint(c, K, P, { col, box: [-31.6, y - 11, -17, y + 11], kind: 'soft', tex: MAT.linen, ao: 0.4, light: 1.2 });
  }
  // pennants, cut from three sorts of paper
  const cols = ['#3f6f94', C.gold, C.woolRed];
  for (let i = 0; i < 9; i++) {
    const a = -2.75 + i * 0.262; const [x, y] = [-1 + Math.cos(a) * 17, -8 + Math.sin(a) * 17];
    c.save(); c.translate(x, y); c.rotate(a);
    paint(c, K, poly([[-2, -4], [8 + (i % 2) * 2.4, 0], [-2, 4]]), { col: cols[i % 3], box: [-2, -4, 10.4, 4], kind: 'flat', face: [-0.3, -0.5], tex: MAT.linen, ao: 0.3, light: 1.3 });
    c.restore();
  }
  const face = spline([[-13, -23], [1, -26], [13, -21], [16.4, -11], [21, -6.4], [30, -1], [32, 4.4], [27.6, 8], [17.6, 6, 0.4], [17, 9.4], [20.6, 12.6], [18, 19], [11, 25.6], [0, 28], [-12, 22.4], [-19.6, 8], [-20, -11]], true, 0.6);
  const box = [-20, -26, 32, 28];
  paint(c, K, face, {
    col: cream, box, kind: 'ball', ao: 0.55, light: 1.25, gloss: 0.35, tex: [['mottle', 0.3, 'overlay', 0.35], ['grain', 0.1, 'overlay', 0.4]],
    detail: (g) => {
      // a harlequin's half of it
      g.fillStyle = rgba('#b03a30', 0.92); for (let r = 0; r < 8; r++) for (let q = 0; q < 3; q++) { const [x, y] = [-20 + q * 7 + (r % 2) * 3.5, -25 + r * 7.4]; if (x > -7) continue; g.beginPath(); g.moveTo(x, y - 7.4); g.lineTo(x + 3.5, y); g.lineTo(x, y + 7.4); g.lineTo(x - 3.5, y); g.closePath(); g.fill(); }
      const cheek = g.createRadialGradient(7, 7, 0, 7, 7, 7.6); cheek.addColorStop(0, 'rgba(214,74,58,0.95)'); cheek.addColorStop(0.6, 'rgba(214,74,58,0.8)'); cheek.addColorStop(1, 'rgba(214,74,58,0)'); g.fillStyle = cheek; g.fillRect(-2, -2, 18, 18);
      const nose = g.createRadialGradient(30, 3, 0, 30, 3, 8); nose.addColorStop(0, 'rgba(204,58,46,0.95)'); nose.addColorStop(1, 'rgba(204,58,46,0)'); g.fillStyle = nose; g.fillRect(20, -6, 14, 16);
      fold(g, K, [[17, -9], [16, 0], [20, 6]], 1, 0.55);
      grime(g, box, 0.4, 0.2, 3);
    },
  });
  // the eye, and nobody saying whose
  paint(c, K, poly([[7, -21], [13.6, -8.4], [7, 2], [0.4, -8.4]]), { col: C.gold, box: [0.4, -21, 13.6, 2], kind: 'soft', gloss: 0.9, ao: 0.4, light: 1.4, tex: MAT.tin });
  c.fillStyle = '#17121a'; c.beginPath(); c.moveTo(2.6, -7.6); c.quadraticCurveTo(7, -12.6, 11.6, -8); c.quadraticCurveTo(7, -4.6, 2.6, -7.6); c.fill();
  c.lineCap = 'round'; c.strokeStyle = '#2a1d1c'; c.lineWidth = 1.9; c.beginPath(); c.moveTo(-1.6, -16); c.quadraticCurveTo(5, -24.6, 14, -17.4); c.stroke();
  // the grin
  const grin = new Path2D(); grin.moveTo(-7, 11.6); grin.quadraticCurveTo(4, 19.4, 19.6, 12.4); grin.quadraticCurveTo(13, 24.6, 3, 22.4); grin.quadraticCurveTo(-4, 19.6, -7, 11.6); grin.closePath();
  c.fillStyle = '#7a1f1c'; c.fill(grin);
  c.save(); c.clip(grin); c.fillStyle = '#fffaf0'; c.beginPath(); c.moveTo(-7, 11); c.quadraticCurveTo(4, 19, 20, 12); c.lineTo(19, 15.4); c.quadraticCurveTo(5, 22.4, -5, 15.4); c.closePath(); c.fill(); c.strokeStyle = 'rgba(80,40,30,0.7)'; c.lineWidth = 0.5; c.beginPath(); for (let x = -4; x < 19; x += 3) { c.moveTo(x, 10); c.lineTo(x + 0.6, 22); } c.stroke(); c.restore();
  c.strokeStyle = '#a83026'; c.lineWidth = 1.5; c.stroke(grin);
  // where it has been dropped, and what it is made of
  const chip = poly([[-14, 13], [-8.6, 15.4], [-6.4, 20], [-9.4, 22.6], [-13, 19]]);
  c.save(); c.clip(chip); c.fillStyle = '#cfc6b0'; c.fillRect(-16, 10, 12, 16); c.strokeStyle = 'rgba(40,34,40,0.75)'; c.lineWidth = 0.5; c.beginPath(); for (let y = 12; y < 24; y += 1.5) { c.moveTo(-16, y); c.lineTo(-4, y + 2); } c.stroke(); c.restore();
  c.strokeStyle = 'rgba(90,60,40,0.7)'; c.lineWidth = 0.6; c.stroke(chip);
}

/** Tall, conical, and made for putting things out. */
export function candlesnuffer(c, K) {
  const C = K.pal;
  const brass = mix(C.brass, C.gold, 0.25);
  // what it last put out
  c.save(); c.lineCap = 'round';
  for (const [w, a] of [[5, 0.16], [3, 0.24], [1.4, 0.5]]) { c.strokeStyle = `rgba(120,116,128,${a})`; c.lineWidth = w; c.beginPath(); c.moveTo(24, 20); c.bezierCurveTo(33, 13, 19, 5, 26, -4); c.bezierCurveTo(31, -11, 23, -15, 27, -23); c.stroke(); }
  c.restore();
  // a loop for one finger
  const loop = []; for (let i = 0; i <= 14; i++) { const a = -2.5 + (i / 14) * 5.4; loop.push([-22.4 - Math.cos(a) * 6.4, 8.6 + Math.sin(a) * 7]); }
  tube(c, K, loop, () => 3.2, darken(brass, 0.08), { tex: MAT.tin, gloss: 0.8, light: 1.3 });
  const cone = new Path2D(); cone.moveTo(1, -27); cone.quadraticCurveTo(4, -29.6, 6, -26.4); cone.bezierCurveTo(9, -12, 15, 4, 20.6, 16); cone.quadraticCurveTo(0, 25, -20.6, 16); cone.bezierCurveTo(-12, 3, -4, -12, 1, -27); cone.closePath();
  const box = [-20.6, -28.6, 20.6, 21];
  paint(c, K, cone, {
    col: brass, box, kind: 'cyl', axis: 'y', tex: MAT.tin, gloss: 1, ao: 0.6, light: 1.35,
    detail: (g) => {
      const soot = g.createLinearGradient(0, 21, 0, 2); soot.addColorStop(0, 'rgba(26,18,20,0.85)'); soot.addColorStop(0.45, 'rgba(26,18,20,0.35)'); soot.addColorStop(1, 'rgba(26,18,20,0)'); g.fillStyle = soot; g.fillRect(-22, 0, 44, 24);
      for (const [y, w] of [[-14, 6.4], [-1, 12]]) { g.strokeStyle = rgba(darken(brass, 0.55), 0.7); g.lineWidth = 1.2; g.beginPath(); g.moveTo(3 - w, y); g.quadraticCurveTo(3, y + w * 0.42, 3 + w, y); g.stroke(); g.strokeStyle = 'rgba(255,244,206,0.6)'; g.lineWidth = 0.7; g.beginPath(); g.moveTo(3 - w, y + 1.2); g.quadraticCurveTo(3, y + 1.2 + w * 0.42, 3 + w, y + 1.2); g.stroke(); }
      grime(g, box, 0.5, 0.2, 5);
      // somebody has hit it once, from the side, and thought better of it
      const d = g.createRadialGradient(8.6, 6, 0, 8.6, 6, 4.4); d.addColorStop(0, 'rgba(60,40,20,0.6)'); d.addColorStop(1, 'rgba(60,40,20,0)'); g.fillStyle = d; g.fillRect(3, 1, 12, 10); g.strokeStyle = 'rgba(255,244,206,0.7)'; g.lineWidth = 0.8; g.beginPath(); g.arc(8.6, 6, 3.8, 0.1, 1.7); g.stroke();
    },
  });
  // the rim, and wax down one side of it
  const rim = new Path2D(); rim.moveTo(-23.4, 14.6); rim.quadraticCurveTo(0, 25, 23.4, 14.6); rim.lineTo(24, 19); rim.quadraticCurveTo(0, 30.6, -24, 19); rim.closePath();
  paint(c, K, rim, { col: lighten(brass, 0.06), box: [-24, 14.6, 24, 25], kind: 'cyl', axis: 'y', tex: MAT.tin, gloss: 1, ao: 0.4, light: 1.4, detail: (g) => grime(g, [-24, 14, 24, 26], 0.5, 0.2, 9) });
  for (const [x, l] of [[-13, 7], [-9.4, 10.6], [-5.6, 5.4]]) paint(c, K, spline([[x - 1.9, 18, 0.3], [x + 1.9, 18.8, 0.3], [x + 1.6, 18 + l], [x, 20.6 + l], [x - 1.7, 18 + l]], true, 0.6), { col: '#f1e4c0', box: [x - 1.9, 18, x + 1.9, 20.6 + l], kind: 'cyl', axis: 'y', gloss: 0.6, ao: 0.5, light: 1.3 });
  paint(c, K, ellipse(3.6, -28, 3, 3), { col: lighten(brass, 0.1), box: [0.6, -31, 6.6, -25], kind: 'ball', tex: MAT.tin, gloss: 1.2, ao: 0.6, light: 1.5 });
}

/** A cap that keeps accounts. */
export function tallymanscap(c, K) {
  const C = K.pal;
  const tweed = '#8d7048';
  // a pencil, chewed
  c.save(); c.translate(-20, -9); c.rotate(-0.92);
  paint(c, K, rrect(-13, -1.9, 27, 3.8, 0.5), { col: '#c9762e', box: [-13, -1.9, 14, 1.9], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, ao: 0.4, light: 1.3, detail: (g) => { g.fillStyle = 'rgba(90,44,14,0.7)'; for (const x of [-11, -9.4, -7.6]) g.fillRect(x, -2, 0.8, 4); } });
  paint(c, K, poly([[14, -1.9], [20.6, 0], [14, 1.9]]), { col: '#ead2a0', box: [14, -1.9, 20.6, 1.9], kind: 'cyl', axis: 'x', ao: 0.3 }); c.fillStyle = '#2a2430'; c.beginPath(); c.moveTo(18.4, -0.7); c.lineTo(21, 0); c.lineTo(18.4, 0.7); c.fill();
  c.restore();
  const crown = spline([[-24, 9, 0.4], [-29, -2], [-23, -13.4], [-8, -19], [9, -18], [23, -10], [27, 0], [24, 8, 0.4], [0, 13]], true, 0.6);
  const box = [-29, -19, 27, 13];
  paint(c, K, crown, {
    col: tweed, box, kind: 'ball', tex: MAT.wool, ao: 0.6, light: 1.3,
    detail: (g) => {
      g.lineWidth = 0.6; for (let i = -9; i < 10; i++) for (const s of [-1, 1]) { g.strokeStyle = s < 0 ? 'rgba(58,40,24,0.4)' : 'rgba(238,214,160,0.3)'; g.beginPath(); g.moveTo(i * 5 - 20 * s, -22); g.lineTo(i * 5 + 20 * s, 16); g.stroke(); }
      for (const p of [[[-1, -18.6], [-12, -8], [-17, 8]], [[1, -18.6], [2, -6], [0, 11]], [[3, -18], [14, -8], [18, 7]]]) fold(g, K, p, 0.8, 0.55);
      grime(g, box, 0.5, 0.2, 5);
      // chalk: so far today
      g.lineCap = 'round'; g.strokeStyle = 'rgba(255,252,240,0.95)'; g.lineWidth = 1.15;
      for (const [x, y] of [[-19, -4], [-5.4, -11], [8, -8]]) { g.beginPath(); for (let i = 0; i < 4; i++) { g.moveTo(x + i * 2.5, y - 3.4 + (i % 2) * 0.7); g.lineTo(x + i * 2.5 + 0.5, y + 4); } g.moveTo(x - 1.8, y + 3); g.lineTo(x + 9.6, y - 2.6); g.stroke(); }
    },
  });
  paint(c, K, ellipse(1, -18.8, 3, 1.9), { col: darken(tweed, 0.1), box: [-2, -20.7, 4, -16.9], kind: 'ball', tex: MAT.wool, ao: 0.5, light: 1.3 });
  const peak = spline([[3, 13, 0.3], [14, 11], [25, 6.4, 0.3], [32.6, 11.4], [30.4, 16.4], [19, 18.6], [7, 17.4]], true, 0.6);
  paint(c, K, peak, { col: darken(tweed, 0.14), box: [3, 6.4, 32.6, 18.6], kind: 'soft', tex: MAT.wool, ao: 0.5, light: 1.4, detail: (g) => { stitches(g, spline([[5, 16], [18, 17], [30, 14]], false, 0.6), rgba('#ead8a8', 0.7), 0.5, 1.4, 1.2); } });
  // twelve beads on a wire: when they are all at one end it is somebody's lucky moment
  const wire = (t) => [-25.4 + t * 50, 6.6 + 7.4 * 4 * t * (1 - t) * 0.75];
  thread(c, K, Array.from({ length: 13 }, (_, i) => wire(i / 12)), '#d9b560', 1.3, true);
  for (let i = 0; i < 12; i++) { const [x, y] = wire(i < 9 ? 0.05 + i * 0.066 : 0.76 + (i - 9) * 0.07); const col = i === 11 ? C.woolRed : i % 2 ? '#e8d7ae' : '#3f6f74'; paint(c, K, ellipse(x, y, 1.75, 2.7), { col, box: [x - 1.75, y - 2.7, x + 1.75, y + 2.7], kind: 'ball', gloss: 0.9, ao: 0.6, light: 1.5, castK: 0.6 }); }
}

/** There is no band. There does not seem to need to be. */
export function bandmastershat(c, K) {
  const C = K.pal;
  const red = '#b23c2e';
  // the plume, fuller than regulation
  for (const [x, y, rot, l, w, col] of [[11, -9, -1.86, 22, 5.4, '#e6dcc4'], [13, -9, -1.2, 21, 5.2, '#e6dcc4'], [12, -8, -1.53, 25, 6.4, '#fbf5e6']]) {
    c.save(); c.translate(x, y); c.rotate(rot);
    const P = spline([[0, -1], [l * 0.3, -w * 0.8], [l * 0.75, -w], [l, -w * 0.3], [l * 0.97, w * 0.6], [l * 0.7, w], [l * 0.3, w * 0.8], [0, 1]], true, 0.6);
    paint(c, K, P, { col, box: [0, -w, l, w], kind: 'cyl', axis: 'x', tex: MAT.feather, ao: 0.4, light: 1.3, detail: (g) => { g.strokeStyle = 'rgba(120,100,80,0.4)'; g.lineWidth = 0.45; for (let u = 0; u < l; u += 1.3) { g.beginPath(); g.moveTo(u, 0); g.lineTo(u + 3, -w); g.moveTo(u, 0); g.lineTo(u + 3, w); g.stroke(); } const t = g.createLinearGradient(l * 0.5, 0, l, 0); t.addColorStop(0, rgba(red, 0)); t.addColorStop(1, rgba(red, 0.75)); g.fillStyle = t; g.fillRect(l * 0.4, -w - 1, l, w * 2 + 2); } });
    c.restore();
  }
  // the lid, then the drum of it
  paint(c, K, ellipse(0, -10, 21.4, 5), { col: '#3a3038', box: [-21.4, -15, 21.4, -5], kind: 'flat', face: [-0.2, -1], tex: MAT.leather, ao: 0.4, light: 1.3 });
  const drum = new Path2D(); drum.moveTo(-21.4, -9.4); drum.quadraticCurveTo(0, -0.4, 21.4, -9.4); drum.lineTo(17.4, 17); drum.quadraticCurveTo(0, 25, -17.4, 17); drum.closePath();
  const box = [-21.4, -9.4, 21.4, 21];
  paint(c, K, drum, { col: red, box, kind: 'cyl', axis: 'y', tex: MAT.wool, ao: 0.6, light: 1.35, detail: (g) => { fold(g, K, [[-12, -5], [-11, 6], [-12, 18]], 0.8, 0.4); grime(g, box, 0.45, 0.2, 6); } });
  const hoop = (y0, w0, y1, w1, bow, col) => { const P = new Path2D(); P.moveTo(-w0, y0); P.quadraticCurveTo(0, y0 + bow, w0, y0); P.lineTo(w1, y1); P.quadraticCurveTo(0, y1 + bow, -w1, y1); P.closePath(); paint(c, K, P, { col, box: [-w0, y0, w0, y1 + bow * 0.5], kind: 'cyl', axis: 'y', tex: MAT.tin, gloss: 0.7, ao: 0.4, light: 1.3, detail: (g) => { g.strokeStyle = rgba(darken(col, 0.5), 0.6); g.lineWidth = 0.6; for (let x = -22; x < 23; x += 2) { g.beginPath(); g.moveTo(x, y0 - 1); g.lineTo(x + 2, y1 + bow); g.stroke(); } } }); };
  hoop(-10.4, 21.8, -6, 21, 9, C.gold); hoop(12, 18.6, 17.4, 17.8, 8, '#33303c');
  // cord, looped from side to side, and a tassel
  tube(c, K, [[-20, -3], [-10, 8.6], [4, 9.6], [19.6, -3]], () => 1.9, C.gold, { tex: MAT.linen, light: 1.4 }); tube(c, K, [[-20, -3], [-11, 4], [3, 5], [19.6, -3]], () => 1.5, darken(C.gold, 0.12), { tex: MAT.linen, light: 1.3 });
  tube(c, K, [[-20, -4], [-22.4, 3], [-21, 9]], () => 1.6, C.gold, { tex: MAT.linen }); paint(c, K, poly([[-22.6, 8], [-19.6, 8], [-18.4, 17], [-24, 17]]), { col: C.gold, box: [-24, 8, -18.4, 17], kind: 'cyl', axis: 'y', tex: MAT.wool, ao: 0.5, light: 1.3 });
  // a horn, for a badge
  c.save(); c.translate(3.6, -0.4); c.rotate(-0.2);
  const horn = []; for (let i = 0; i <= 14; i++) { const a = 0.6 + (i / 14) * 5.2; horn.push([Math.cos(a) * 4.7, Math.sin(a) * 4.7]); }
  tube(c, K, horn, (t) => 1.6 + t * 1.8, lighten(C.brass, 0.08), { tex: MAT.tin, gloss: 1.2, light: 1.5 });
  paint(c, K, poly([[3, -4.2], [9.4, -8], [11, 1.6], [4, -0.6]]), { col: lighten(C.brass, 0.1), box: [3, -8, 11, 1.6], kind: 'ball', tex: MAT.tin, gloss: 1.1, ao: 0.5, light: 1.5 });
  c.restore();
  const peak = spline([[-2, 21, 0.3], [9, 19.6], [18, 15.4, 0.3], [29, 20.6], [27, 25.6], [15, 27.6], [2, 25.6]], true, 0.6);
  paint(c, K, peak, { col: '#33303c', box: [-2, 15.4, 29, 27.6], kind: 'soft', tex: MAT.leather, gloss: 1.3, ao: 0.5, light: 1.6 });
}

/** Up there long enough, a man is taken for part of the steeple. */
export function steeplejackscap(c, K) {
  const C = K.pal;
  const hide = '#9a7442';
  // the flaps, and what they are tied with
  for (const s of [-1, 1]) {
    paint(c, K, spline([[s * 18, 6, 0.3], [s * 23, 14], [s * 19, 24], [s * 13, 21], [s * 11.6, 9, 0.3]], true, 0.6), { col: darken(hide, 0.14), box: s < 0 ? [-23, 6, -11.6, 24] : [11.6, 6, 23, 24], kind: 'soft', tex: MAT.leather, ao: 0.5, light: 1.2 });
    thread(c, K, [[s * 17, 21], [s * 13, 27], [s * 15, 31]], C.linen, 1.4, true);
  }
  const dome = spline([[-20, 11, 0.4], [-22, 0], [-16, -10], [0, -14.6], [16, -10], [22, 0], [20, 11, 0.4], [0, 16]], true, 0.6);
  const box = [-22, -14.6, 22, 16];
  paint(c, K, dome, {
    col: hide, box, kind: 'ball', tex: MAT.leather, ao: 0.6, light: 1.35, gloss: 0.3,
    detail: (g) => {
      for (const x of [-11, 0, 11]) { const P = new Path2D(); P.moveTo(x * 0.3, -15); P.quadraticCurveTo(x * 1.2, -4, x * 1.15, 15); g.strokeStyle = rgba(K.light.shadowCol, 0.6); g.lineWidth = 0.9; g.stroke(P); g.save(); g.translate(1.5, 0); stitches(g, P, rgba('#f0dcae', 0.75), 0.6, 1.4, 1.2); g.restore(); }
      grime(g, box, 0.6, 0.2, 3);
      g.fillStyle = 'rgba(240,238,228,0.95)'; for (const [x, y, q] of [[14.6, -4, 2.2], [15.4, -1.4, 1.3], [-15, 2, 1.7]]) { g.beginPath(); g.ellipse(x, y, q * 0.8, q * 1.5, 0.3, 0, TAU); g.fill(); } // evidence of tenants
    },
  });
  // the rope he is not tied to
  for (const [y, k] of [[9.4, 1], [12.6, 0.96]]) { const line = tube(c, K, [[-21.6 * k, y - 3], [-10, y + 2.6], [0, y + 3.6], [10, y + 2.6], [21.6 * k, y - 3]], () => 3.5, '#cdb27a', { tex: MAT.linen, light: 1.2 }); wound(c, K, line, 0, 1, 3.5, '#cdb27a', 26); }
  // the tenants
  const r = rng(12);
  c.fillStyle = '#3a2a1c'; c.beginPath(); c.ellipse(0, -16.6, 16, 6.4, 0, 0, TAU); c.fill();
  const twig = (front) => {
    for (let i = 0; i < 46; i++) {
      const a = (front ? 0 : Math.PI) + r() * Math.PI; const q = 0.82 + r() * 0.3; const [x, y] = [Math.cos(a) * 16.4 * q, -16.4 + Math.sin(a) * 6.8 * q];
      const l = 5 + r() * 8; const t = Math.atan2(Math.cos(a) * 6.8, -Math.sin(a) * 16.4) + (r() - 0.5) * 0.9; const [dx, dy] = [Math.cos(t) * l / 2, Math.sin(t) * l / 2];
      thread(c, K, [[x - dx, y - dy], [x + dx, y + dy]], ['#8a6a42', '#a88a56', '#6a4f32', '#c4a566'][Math.floor(r() * 4)], 0.8 + r() * 0.7);
    }
  };
  twig(false);
  for (const [x, y, rot] of [[-6.6, -20.4, -0.3], [6.4, -20.6, 0.35], [0, -21.4, 0]]) { c.save(); c.translate(x, y); c.rotate(rot); paint(c, K, ellipse(0, 0, 4.5, 6), { col: '#86b9c0', box: [-4.5, -6, 4.5, 6], kind: 'ball', gloss: 0.5, ao: 0.6, light: 1.4, detail: (g) => { g.fillStyle = 'rgba(70,56,60,0.65)'; for (let i = 0; i < 14; i++) { g.beginPath(); g.arc((r() - 0.5) * 8, (r() - 0.5) * 11, 0.25 + r() * 0.4, 0, TAU); g.fill(); } } }); c.restore(); }
  twig(true);
}

// ---- coats -------------------------------------------------------------------------------------------------------

/** One of the two sleeves lying at a coat's sides; `turn`: the colour of what is turned back at its end. */
const arm = (c, K, s, col, tex, detail, turn, more = {}) => {
  paint(c, K, spline((s < 0 ? SLEEVE : right(SLEEVE)).map((p) => [...p, 0.35]), true, 0.4), { col, box: s < 0 ? [-28.4, -22, -11, 9.6] : [11, -22, 28.4, 9.6], kind: 'cyl', axis: 'y', tex, ao: 0.5, light: 1.2, detail, ...more });
  if (turn) paint(c, K, spline([[s * 30, 4.6, 0.3], [s * 18, 8.6, 0.3], [s * 18.6, 13, 0.3], [s * 30.6, 9.4, 0.3]], true, 0.4), { col: turn, box: s < 0 ? [-30.6, 4.6, -18, 13] : [18, 4.6, 30.6, 13], kind: 'soft', tex: MAT.linen, ao: 0.4, light: 1.2 });
};
/** The dark inside of a collar. */
const nobody = (c, y = -24, w = 5.4) => { c.fillStyle = 'rgba(22,15,20,0.88)'; c.beginPath(); c.ellipse(0, y, w, 2, 0, 0, TAU); c.fill(); };

export const GOWN = '#4a7f84';
/** The stripes of a dressing gown: two and a thin one. */
export const ticking = (g) => { for (let x = -36; x < 37; x += 6) { g.fillStyle = 'rgba(28,52,62,0.6)'; g.fillRect(x, -34, 2, 70); g.fillStyle = 'rgba(236,214,160,0.7)'; g.fillRect(x + 3.6, -34, 0.6, 70); } };

/** For somebody who is not to be got up yet. `worn`: only the front of it, down to the cord. */
export function dressinggown(c, K, worn) {
  const C = K.pal;
  const rose = '#9a4650';
  const cloth = (g) => { ticking(g); grime(g, [-30, -26, 30, 32], 0.35, 0.2, 4); };
  if (!worn) for (const s of [-1, 1]) arm(c, K, s, GOWN, MAT.wool, (g) => { ticking(g); fold(g, K, [[s * 16, -16], [s * 21, -5], [s * 24, 6]], 0.9, 0.5); }, rose);
  const panel = (P, box, folds) => paint(c, K, P, { col: GOWN, box, kind: 'cyl', axis: 'y', tex: MAT.wool, ao: 0.55, light: 1.25, detail: (g) => { cloth(g); for (const f of folds) fold(g, K, f, 0.9, 0.55); } });
  panel(poly([[13, -23], [4, -24.6], [-3, 9], [-3, 29], [18.4, 29], [15.4, 8], [14, -6]]), [-3, -24.6, 18.4, 29], [[[11, 12], [12, 20], [14, 29]], [[5, 12], [5, 20], [6, 29]]]);
  panel(poly([[-13, -23], [-4, -24.6], [5.4, 9], [7.4, 30], [-18.4, 30], [-15.4, 8], [-14, -6]]), [-18.4, -24.6, 7.4, 30], [[[-11, 12], [-12, 20], [-14, 30]], [[-4, 12], [-4, 20], [-5, 30]]]);
  // the collar, which is most of it
  const roll = (pts, box) => paint(c, K, spline(pts, true, 0.55), { col: rose, box, kind: 'soft', tex: MAT.wool, ao: 0.6, light: 1.35, detail: (g) => { for (let i = -10; i < 12; i++) for (const s of [-1, 1]) { g.strokeStyle = rgba(K.light.shadowCol, 0.35); g.lineWidth = 0.6; g.beginPath(); g.moveTo(i * 4 - 30 * s, -30); g.lineTo(i * 4 + 30 * s, 20); g.stroke(); } } });
  roll([[4, -26, 0.3], [11, -23.6], [12.4, -14], [4.6, 1], [0, 8.4, 0.3], [-2.4, 3], [3.4, -9], [5, -18]], [-2.4, -26, 12.4, 8.4]);
  roll([[-4, -26, 0.3], [-11, -23.6], [-12.4, -14], [-4, 2], [4.6, 10.4, 0.3], [5.4, 5], [-2.6, -9], [-5, -18]], [-12.4, -26, 5.4, 10.4]);
  nobody(c);
  // the breast pocket: a handkerchief, and how he is doing
  paint(c, K, poly([[-13, -10], [-5.8, -9], [-6.4, 0], [-12.6, -0.6]]), { col: darken(GOWN, 0.08), box: [-13, -10, -5.8, 0], kind: 'flat', face: [-0.3, -0.4], tex: MAT.wool, ao: 0.4 });
  c.save(); c.translate(-8.4, -8); c.rotate(0.24); paint(c, K, rrect(-1.1, -10, 2.2, 11, 1.1), { col: '#e9f0f2', box: [-1.1, -10, 1.1, 1], kind: 'cyl', axis: 'y', gloss: 1.2, ao: 0.3, light: 1.5 }); c.fillStyle = '#c22f26'; c.fillRect(-0.35, -8, 0.7, 9); c.restore();
  if (worn) return;
  paint(c, K, poly([[8, 14], [16, 13.4], [17, 23], [8.6, 23.6]]), { col: darken(GOWN, 0.06), box: [8, 13.4, 17, 23.6], kind: 'flat', face: [0.2, -0.4], tex: MAT.wool, ao: 0.4, detail: ticking });
  tube(c, K, [[-15.6, 8.4], [-6, 11], [2, 11.4], [15.6, 8.4]], () => 3, C.gold, { tex: MAT.linen, light: 1.3, over: (g, line) => { g.strokeStyle = 'rgba(110,66,20,0.6)'; g.lineWidth = 0.6; line.forEach(([x, y], i) => { if (i % 2) { g.beginPath(); g.moveTo(x - 1.4, y - 1.6); g.lineTo(x + 1.4, y + 1.6); g.stroke(); } }); } });
  tassels(c, K, 1, 11.4, 1);
}
/** The two ends of a cord, tied at (x, y). */
export function tassels(c, K, x, y, s) {
  const { gold } = K.pal;
  c.save(); c.translate(x, y); c.scale(s, s);
  for (const [dx, l] of [[-3, 12], [3.4, 9]]) {
    tube(c, K, [[0, 0], [dx * 0.8, l * 0.5], [dx, l]], () => 1.9, gold, { tex: MAT.linen, light: 1.2 });
    paint(c, K, poly([[dx - 1.4, l], [dx + 1.4, l], [dx + 2.5, l + 6.4], [dx - 2.5, l + 6.4]]), { col: gold, box: [dx - 2.5, l, dx + 2.5, l + 6.4], kind: 'cyl', axis: 'y', tex: MAT.wool, ao: 0.5, light: 1.3 });
  }
  paint(c, K, ellipse(0, 0, 2.7, 2.3), { col: gold, box: [-2.7, -2.3, 2.7, 2.3], kind: 'ball', tex: MAT.linen, ao: 0.6, light: 1.3 });
  c.restore();
}

export const WINE = '#7f3a5c';
/** Cloth cut open to show better cloth. */
export const slashed = (g, K) => {
  for (let i = -5; i < 6; i++) for (let j = -4; j < 5; j++) {
    const [x, y] = [i * 7.6 + (j % 2 ? 3.8 : 0), j * 9];
    g.fillStyle = rgba(K.light.shadowCol, 0.5); g.beginPath(); g.moveTo(x, y - 4.6); g.quadraticCurveTo(x + 2.5, y, x, y + 4.8); g.quadraticCurveTo(x - 1.9, y, x, y - 4.6); g.fill();
    g.fillStyle = '#e2b24a'; g.beginPath(); g.moveTo(x, y - 3.8); g.quadraticCurveTo(x + 1.7, y, x, y + 3.9); g.quadraticCurveTo(x - 1.5, y, x, y - 3.8); g.fill();
  }
};

/** There was a second helping. `worn`: only the front of it, down to the belt. */
export function feastdaydoublet(c, K, worn) {
  const C = K.pal;
  const box = [-20, -26, 20, 26];
  if (!worn) {
    for (const s of [-1, 1]) arm(c, K, s, WINE, MAT.wool, (g) => slashed(g, K), '#efe6d2');
    for (let i = -3; i <= 3; i++) paint(c, K, poly([[i * 5 - 2.8, 13], [i * 5 + 2.8, 13], [i * 5.8 + 3.2, 26 - Math.abs(i)], [i * 5.8 - 3.2, 26 - Math.abs(i)]]), { col: i % 2 ? WINE : darken(WINE, 0.12), box: [i * 5.8 - 3.2, 13, i * 5.8 + 3.2, 26], kind: 'flat', face: [i * -0.2, -0.3], tex: MAT.wool, ao: 0.4, light: 1.2 });
  }
  // let out, twice: a wedge of whatever there was, each side
  for (const s of [-1, 1]) {
    paint(c, K, spline([[s * 12.6, -14, 0.3], [s * 17.6, -4], [s * 20.6, 7], [s * 17, 16, 0.3], [s * 11, 16, 0.3]], true, 0.6), { col: '#c99a4e', box: s < 0 ? [-20.6, -14, -11, 16] : [11, -14, 20.6, 16], kind: 'cyl', axis: 'y', tex: MAT.linen, ao: 0.5 });
  }
  const body = spline([[-12.6, -23, 0.3], [-4, -25, 0.3], [4, -25, 0.3], [12.6, -23, 0.3], [13.4, -12], [16.4, -1], [17, 9], [13.4, 16.6, 0.4], [0, 18.4], [-13.4, 16.6, 0.4], [-17, 9], [-16.4, -1], [-13.4, -12]], true, 0.55);
  paint(c, K, body, {
    col: WINE, box, kind: 'ball', tex: MAT.wool, ao: 0.6, light: 1.35,
    detail: (g) => {
      g.save(); g.beginPath(); g.rect(-20, -26, 13.6, 52); g.rect(6.4, -26, 14, 52); g.clip(); slashed(g, K); g.restore();
      for (const y of [-4, 3, 9]) for (const s of [-1, 1]) fold(g, K, [[s * 1, y], [s * 5, y - 1.6], [s * 9, y - 4]], 0.7, 0.6); // it pulls, from every button
      g.fillStyle = 'rgba(74,38,16,0.6)'; g.beginPath(); g.ellipse(-8.6, 9.4, 3.4, 2, 0.3, 0, TAU); g.ellipse(-10.6, 12.8, 1.1, 1.6, 0, 0, TAU); g.fill();
    },
  });
  for (const s of [-1, 1]) { const P = new Path2D(); P.moveTo(s * 13, -14); P.quadraticCurveTo(s * 17, 0, s * 13.6, 16); c.save(); c.translate(s * 0.7, 0); c.setLineDash([0.8, 2.2]); c.strokeStyle = '#efe0b4'; c.lineWidth = 2.6; c.stroke(P); c.restore(); }
  // where the third button was
  paint(c, K, spline([[0, -3.4, 0.3], [3.4, 1.6], [0, 7, 0.3], [-3.4, 1.6]], true, 0.6), { col: '#f3ecda', box: [-3.4, -3.4, 3.4, 7], kind: 'ball', tex: MAT.linen, ao: 0.5, light: 1.2 });
  const line = new Path2D(); line.moveTo(0, -12); line.lineTo(0, -3.4); line.moveTo(0, 7); line.lineTo(0, 18); c.strokeStyle = rgba(darken(WINE, 0.6), 0.85); c.lineWidth = 0.9; c.stroke(line);
  for (const y of [-8, -4.4, 8.6, 13.4]) rivet(c, K, 0, y, 1.7, C.gold);
  thread(c, K, [[1.4, 2], [5, 4.6], [6.4, 8]], '#efe0b4', 0.7, true); rivet(c, K, 6.6, 9.4, 1.7, C.gold); // still attached, in a manner of speaking
  // his napkin
  const bib = spline([[-8.6, -25, 0.3], [8.6, -25, 0.3], [9.6, -17.4], [5, -11.6], [0, -7.4, 0.3], [-5.4, -11], [-9.6, -17.4]], true, 0.5);
  paint(c, K, bib, { col: '#f4eedf', box: [-9.6, -25, 9.6, -7.4], kind: 'soft', tex: MAT.linen, ao: 0.5, light: 1.1, detail: (g) => { fold(g, K, [[-5, -24], [-4, -18], [-1, -11]], 0.7, 0.45); fold(g, K, [[5, -24], [4, -18], [1, -11]], 0.7, 0.45); g.strokeStyle = 'rgba(176,58,46,0.75)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(-8.4, -18); g.lineTo(0, -9.4); g.lineTo(8.4, -18); g.stroke(); g.fillStyle = 'rgba(138,74,28,0.65)'; g.beginPath(); g.ellipse(3.6, -15.4, 1.6, 1.1, 0.4, 0, TAU); g.ellipse(-2.4, -13.4, 0.9, 0.7, 0, 0, TAU); g.fill(); } });
  nobody(c);
}

export const DRAB = '#b0936a';
/** The stripes of an apron. */
export const awning = (g) => { g.fillStyle = 'rgba(58,92,132,0.88)'; for (let x = -34; x < 35; x += 5.6) g.fillRect(x, -34, 2.6, 70); };

/** With somewhere to put the leeks. `worn`: only the front of it, down to the belt. */
export function marketdaycoat(c, K, worn) {
  const C = K.pal;
  if (!worn) for (const s of [-1, 1]) arm(c, K, s, DRAB, MAT.wool, (g) => { fold(g, K, [[s * 15, -14], [s * 21, -4], [s * 25, 6]], 1, 0.55); fold(g, K, [[s * 19, -14], [s * 24, -4], [s * 26, 2]], 0.8, 0.4); }, '#8a6a42');
  if (!worn) for (const s of [-1, 1]) for (const y of [-6, -3]) paint(c, K, spline([[s * 18.6, y - 1.6], [s * 26, y + 0.6], [s * 26.4, y + 3.4], [s * 18.6, y + 1.8]], true, 0.4), { col: '#7a5a36', box: s < 0 ? [-26.4, y - 1.6, -18.6, y + 3.4] : [18.6, y - 1.6, 26.4, y + 3.4], kind: 'soft', tex: MAT.leather, ao: 0.4 }); // elbows, where the crowd is
  const body = poly([[-13.4, -23], [-5, -25], [5, -25], [13.4, -23], [15, -6], [16, 10], [20, 28], [0, 30.6], [-20, 28], [-16, 10], [-15, -6]]);
  paint(c, K, body, { col: DRAB, box: [-20, -25, 20, 30.6], kind: 'cyl', axis: 'y', tex: MAT.wool, ao: 0.55, light: 1.2, detail: (g) => { fold(g, K, [[-13, 10], [-14, 19], [-17, 29]], 1, 0.6); fold(g, K, [[13, 10], [14, 19], [17, 29]], 1, 0.6); grime(g, [-20, -25, 20, 31], 0.6, 0.2, 7); } });
  // an apron over that
  const apron = poly([[-8, -13], [8, -13], [9.4, 1], [13.4, 7], [14.4, 27], [0, 29], [-14.4, 27], [-13.4, 7], [-9.4, 1]]);
  for (const s of [-1, 1]) tube(c, K, [[s * 7.4, -12], [s * 7, -19], [s * 4.6, -24.4]], () => 2.4, '#efe6d2', { tex: MAT.linen });
  paint(c, K, apron, { col: '#f1e9d6', box: [-14.4, -13, 14.4, 29], kind: 'cyl', axis: 'y', tex: MAT.linen, ao: 0.45, light: 1.1, detail: (g) => { awning(g); for (const x of [-7, 1, 8]) fold(g, K, [[x, 10], [x * 1.1, 18], [x * 1.25, 29]], 0.9, 0.45); grime(g, [-15, -13, 15, 30], 0.5, 0.2, 3); } });
  paint(c, K, spline([[-8, -25.6], [0, -22], [8, -25.6], [10, -21, 0.3], [4, -15.6, 0.3], [0, -20], [-4, -15.6, 0.3], [-10, -21, 0.3]], true, 0.5), { col: '#8a6a42', box: [-10, -25.6, 10, -15.6], kind: 'soft', tex: MAT.leather, ao: 0.5, light: 1.2 });
  nobody(c);
  // the shopping: a leek, two carrots and a loaf's worth of pocket
  c.save(); if (worn) c.translate(0, -3);
  c.save(); c.translate(3.6, 2); c.rotate(0.22);
  for (const [a, l, k] of [[-0.42, 15, 0], [0.36, 14, 0.1], [0, 17, 0.04]]) { c.save(); c.rotate(a); paint(c, K, spline([[-1.6, 0, 0.3], [-2.6, -l * 0.6], [-0.4, -l, 0.3], [2.4, -l * 0.55], [1.6, 0, 0.3]], true, 0.6), { col: darken('#5f8a48', k), box: [-2.6, -l, 2.4, 0], kind: 'cyl', axis: 'y', tex: [['fiber', 0.1, 'overlay', 0.6]], ao: 0.4, light: 1.3 }); c.restore(); }
  paint(c, K, rrect(-2.3, -2, 4.6, 12, 1.6), { col: '#eef0d8', box: [-2.3, -2, 2.3, 10], kind: 'cyl', axis: 'y', ao: 0.4, light: 1.2 });
  c.restore();
  for (const [x, y, rot] of [[-7, 4, -0.34], [-2.4, 3, 0.02]]) { c.save(); c.translate(x, y); c.rotate(rot); for (const a of [-0.5, 0, 0.5]) leaf(c, K, 0, -2, -Math.PI / 2 + a, 7.4, '#6f9444'); paint(c, K, spline([[-2.3, -2, 0.3], [0, -3.4], [2.3, -2, 0.3], [1.6, 6], [0, 13, 0.3], [-1.6, 6]], true, 0.6), { col: '#e07a2c', box: [-2.3, -3.4, 2.3, 13], kind: 'cyl', axis: 'y', gloss: 0.4, ao: 0.5, light: 1.4, detail: (g) => { g.strokeStyle = 'rgba(130,56,14,0.6)'; g.lineWidth = 0.4; for (const u of [0, 2.4, 5]) { g.beginPath(); g.moveTo(-2, u); g.lineTo(0.4, u + 0.3); g.stroke(); } } }); c.restore(); }
  const pocket = poly([[-11, 6.6], [10, 6.6], [10.4, 17.6], [-11.4, 17.6]]);
  paint(c, K, pocket, { col: '#f1e9d6', box: [-11.4, 6.6, 10.4, 17.6], kind: 'cyl', axis: 'y', tex: MAT.linen, ao: 0.4, light: 1.15, detail: (g) => { g.save(); g.rotate(Math.PI / 2); awning(g); g.restore(); } });
  stitches(c, poly([[-10.4, 7.6], [9.4, 7.6]], false), '#a8372a', 0.7, 1.5, 1.2);
  c.restore();
  if (worn) return;
  // onions, over the shoulder
  tube(c, K, [[-12.4, -23], [-14.4, -12], [-13, 1]], () => 1.6, '#c8b07a', { tex: MAT.linen });
  for (const [x, y] of [[-15.4, -14], [-12.4, -10], [-15.8, -6.4], [-12.4, -2], [-15, 2]]) paint(c, K, spline([[x, y - 4.4, 0.2], [x + 3.3, y - 0.6], [x + 1.6, y + 3], [x, y + 3.4], [x - 1.6, y + 3], [x - 3.3, y - 0.6]], true, 0.6), { col: '#c98a3e', box: [x - 3.3, y - 4.4, x + 3.3, y + 3.4], kind: 'ball', gloss: 0.8, ao: 0.6, light: 1.5, castK: 0.7, detail: (g) => { g.strokeStyle = 'rgba(120,60,20,0.5)'; g.lineWidth = 0.4; for (const k of [-1.6, 0, 1.6]) { g.beginPath(); g.moveTo(x, y - 4); g.quadraticCurveTo(x + k * 1.6, y, x, y + 3.4); g.stroke(); } } });
}

export const TIDE = '#34505c';
/** Everything he has nothing to do with. `worn`: only the front of it, down to the belt. */
export function freetraderscoat(c, K, worn) {
  const C = K.pal;
  const cloth = (P, box, folds, seed) => paint(c, K, P, { col: TIDE, box, kind: 'soft', tex: MAT.wool, ao: 0.55, light: 1.45, detail: (g) => { for (const f of folds) fold(g, K, f, 1, 0.55); const salt = g.createLinearGradient(0, 30, 0, 16); salt.addColorStop(0, 'rgba(226,232,224,0.4)'); salt.addColorStop(1, 'rgba(226,232,224,0)'); g.fillStyle = salt; g.fillRect(-32, 14, 64, 20); grime(g, box, 0.35, 0.2, seed); } });
  if (!worn) for (const s of [-1, 1]) { arm(c, K, s, TIDE, MAT.wool, (g) => fold(g, K, [[s * 16, -16], [s * 22, -4], [s * 24, 6]], 0.9, 0.5), darken(TIDE, 0.2), { light: 1.45 }); rivet(c, K, s * 22, 9.4, 1.2, C.brass); rivet(c, K, s * 26, 8, 1.2, C.brass); }
  // the lining: pockets, and pockets in the pockets
  const lining = poly([[-12, -23], [12, -23], [14, 8], [17, 29], [-17, 29], [-14, 8]]);
  paint(c, K, lining, { col: '#c08f4a', box: [-17, -23, 17, 29], kind: 'cyl', axis: 'y', tex: MAT.linen, ao: 0.7, shade: 1.1, detail: (g) => { g.strokeStyle = 'rgba(110,64,24,0.5)'; g.lineWidth = 0.5; for (let y = -22; y < 30; y += 2.6) { g.beginPath(); g.moveTo(-18, y); g.lineTo(18, y); g.stroke(); } } });
  paint(c, K, poly([[-4.4, -24], [4.4, -24], [3, -9], [-3, -9]]), { col: '#e9e0c8', box: [-4.4, -24, 4.4, -9], kind: 'cyl', axis: 'y', tex: MAT.linen, ao: 0.5 });
  const row = (y) => { paint(c, K, poly([[-10.6, y], [10.6, y], [10.9, y + 7], [-10.9, y + 7]]), { col: '#a87a3c', box: [-10.9, y, 10.9, y + 7], kind: 'cyl', axis: 'y', tex: MAT.linen, ao: 0.4 }); for (const x of [-3.6, 3.6]) stitches(c, poly([[x, y], [x, y + 7]], false), '#f0dcae', 0.6, 1.2, 1); stitches(c, poly([[-10, y + 1.1], [10, y + 1.1]], false), '#f0dcae', 0.6, 1.2, 1); };
  const bottle = (x, y, col) => { paint(c, K, spline([[x - 2.2, y, 0.3], [x - 2.2, y - 5], [x - 0.9, y - 7, 0.4], [x - 0.9, y - 10.4, 0.3], [x + 0.9, y - 10.4, 0.3], [x + 0.9, y - 7, 0.4], [x + 2.2, y - 5], [x + 2.2, y, 0.3]], true, 0.5), { col, box: [x - 2.2, y - 10.4, x + 2.2, y], kind: 'cyl', axis: 'y', gloss: 1.3, ao: 0.5, light: 1.5 }); paint(c, K, rrect(x - 1, y - 12, 2, 2.2, 0.4), { col: '#c79a62', box: [x - 1, y - 12, x + 1, y - 9.8], kind: 'cyl', axis: 'y', ao: 0.3 }); };
  const candle = (x, y, h) => { paint(c, K, rrect(x - 1.1, y - h, 2.2, h, 0.4), { col: '#f4ead0', box: [x - 1.1, y - h, x + 1.1, y], kind: 'cyl', axis: 'y', ao: 0.4, light: 1.2 }); c.strokeStyle = '#2a1d18'; c.lineWidth = 0.6; c.beginPath(); c.moveTo(x, y - h); c.lineTo(x + 0.4, y - h - 1.6); c.stroke(); };
  const watch = (x, y) => { thread(c, K, [[x, y - 3], [x + 1.6, y - 6.4], [x + 4, y - 7]], C.gold, 0.8, true); paint(c, K, ellipse(x, y, 3, 3), { col: C.gold, box: [x - 3, y - 3, x + 3, y + 3], kind: 'ball', gloss: 1, ao: 0.5, light: 1.4 }); c.fillStyle = '#fbf6e6'; c.beginPath(); c.arc(x, y, 2, 0, TAU); c.fill(); c.strokeStyle = '#2a2028'; c.lineWidth = 0.45; c.beginPath(); c.moveTo(x, y - 1.4); c.lineTo(x, y); c.lineTo(x + 1, y + 0.4); c.stroke(); };
  bottle(-7, 3, '#4c8a52'); candle(-0.9, 2, 6.4); candle(1.5, 2, 8.4); watch(7.2, -2.4); row(1);
  if (!worn) { watch(-7.4, 11.4); bottle(0, 17, '#8a4a2c'); candle(6, 16, 6); candle(8.4, 16, 7.6); row(15); }
  for (const s of [-1, 1]) {
    cloth(poly([[s * 13, -23], [s * 5, -25], [s * 7.4, -12], [s * 11, 4], [s * 14.4, 30], [s * 22, 28.6], [s * 16, 8], [s * 14.4, -6]]), s < 0 ? [-22, -25, -5, 30] : [5, -25, 22, 30], [[[s * 14, 8], [s * 15.6, 18], [s * 18.4, 29]]], 5 + s);
    paint(c, K, spline([[s * 4, -26.4, 0.3], [s * 11, -25], [s * 14.4, -18, 0.3], [s * 11, -11, 0.3], [s * 6.4, -15]], true, 0.5), { col: lighten(TIDE, 0.1), box: s < 0 ? [-14.4, -26.4, -4, -11] : [4, -26.4, 14.4, -11], kind: 'soft', tex: MAT.wool, ao: 0.5, light: 1.6 }); // turned up, against the weather and other people
    rivet(c, K, s * 12.4, -5, 1.4, C.brass); rivet(c, K, s * 13.2, 1, 1.4, C.brass);
  }
  nobody(c, -24.4, 4.4);
}

export const SHEET = '#efe9da';
/** What the shirt has in place of a pattern. */
export const pinstripe = (g) => { g.fillStyle = 'rgba(84,122,164,0.65)'; for (let x = -36; x < 37; x += 4.4) g.fillRect(x, -36, 0.8, 74); };

/** Somebody has been got out of bed. `worn`: only the front of it, down to where a belt would be. */
export function nightshirt(c, K, worn) {
  const cuff = '#f8f4ea';
  if (!worn) for (const s of [-1, 1]) arm(c, K, s, SHEET, MAT.linen, (g) => { pinstripe(g); fold(g, K, [[s * 15, -15], [s * 21, -4], [s * 25, 6]], 0.9, 0.45); fold(g, K, [[s * 19, -14], [s * 23, -4], [s * 25, 2]], 0.7, 0.35); }, cuff);
  const hem = [[20, 26, 0.3], [13, 29.6], [6, 27.6], [0, 30.4], [-7, 27.8], [-14, 30], [-20, 26.4, 0.3]];
  const body = spline([[-13, -23, 0.3], [-4, -25, 0.3], [4, -25, 0.3], [13, -23, 0.3], [15, -6], [17, 10], ...hem, [-17, 10], [-15, -6]], true, 0.5);
  paint(c, K, body, {
    col: SHEET, box: [-20, -25, 20, 30.4], kind: 'cyl', axis: 'y', tex: MAT.linen, ao: 0.5, light: 1.05,
    detail: (g) => {
      pinstripe(g);
      for (const f of [[[-9, -8], [-10, 8], [-13, 28]], [[-4, 4], [-4, 16], [-5, 28]], [[5, 2], [6, 14], [6, 28]], [[10, -8], [11, 8], [14, 27]]]) fold(g, K, f, 1.1, 0.5);
      grime(g, [-20, -25, 20, 31], 0.3, 0.2, 4);
      g.strokeStyle = 'rgba(112,66,34,0.45)'; g.lineWidth = 1.2; g.beginPath(); g.arc(9, 13, 3.4, 0.5, 5.8); g.stroke(); // cocoa
    },
  });
  // three buttons' worth of front
  paint(c, K, poly([[-2.6, -20], [2.6, -20], [2.6, 2], [0, 4.6], [-2.6, 2]]), { col: '#f8f4ea', box: [-2.6, -20, 2.6, 4.6], kind: 'soft', tex: MAT.linen, ao: 0.35, light: 1.1 });
  for (const y of [-13.6, -7.4, -1.2]) rivet(c, K, 0, y, 1.3, '#d9cfb6');
  // a patch, from a tablecloth
  const patch = poly([[-12, 1], [-4.6, 0], [-3.8, 7.4], [-11.4, 8.4]]);
  paint(c, K, patch, { col: '#f3ead6', box: [-12, 0, -3.8, 8.4], kind: 'soft', tex: MAT.linen, ao: 0.3, detail: (g) => { g.fillStyle = 'rgba(176,58,46,0.6)'; for (let i = -3; i < 4; i++) { g.fillRect(-8 + i * 2.6, -2, 1.2, 12); g.fillRect(-13, 4 + i * 2.6, 11, 1.2); } } });
  stitches(c, patch, '#7a4a34', 0.6, 1.2, 1);
  // the frill, which was a present
  const frill = []; for (let i = 0; i <= 18; i++) { const a = Math.PI * (0.02 + (i / 18) * 0.96); const q = i % 2 ? 1.34 : 1.12; frill.push([Math.cos(a) * 8.4 * q, -25.4 + Math.sin(a) * 6 * q, 0.7]); }
  paint(c, K, spline([...frill, [-7, -26.4, 0.3], [0, -22.4], [7, -26.4, 0.3]], true, 0.6), { col: '#fbf8f0', box: [-11.4, -26.4, 11.4, -17], kind: 'soft', tex: MAT.linen, ao: 0.5, light: 1.1, detail: (g) => { for (let i = 1; i < 18; i += 2) { const [x, y] = frill[i + (i % 2 ? 1 : 0)]; fold(g, K, [[x * 0.62, -25.4 + (y + 25.4) * 0.62], [x * 1.05, -25.4 + (y + 25.4) * 1.05]], 0.6, 0.6); } } });
  nobody(c, -25, 5.6);
}

/** All of it is horse, and none of it is comfortable. */
export function horsehairvest(c, K) {
  const C = K.pal;
  const hair = '#7a5636';
  const r = rng(77);
  const bristle = (x, y, a, l, w) => { c.strokeStyle = rgba(['#2e1f18', '#4f3524', '#a67c4e', '#c9a26c'][Math.floor(r() * 4)], 0.9); c.lineWidth = w; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a) * l * 0.6, y + Math.sin(a) * l * 0.6, x + Math.cos(a + 0.3) * l, y + Math.sin(a + 0.3) * l + l * 0.12); c.stroke(); };
  c.lineCap = 'round';
  // out of every edge
  const edge = [[-17, -23], [-20, -14], [-15.4, -6], [-17.4, 4], [-18.4, 14], [-17.6, 26], [-9, 28.6], [0, 27.4], [9, 28.6], [17.6, 26], [18.4, 14], [17.4, 4], [15.4, -6], [20, -14], [17, -23]];
  edge.forEach(([x, y], i) => { const [nx, ny] = edge[Math.min(edge.length - 1, i + 1)]; for (let k = 0; k < 13; k++) { const t = r(); const [px, py] = [x + (nx - x) * t, y + (ny - y) * t]; bristle(px * 0.96, py * 0.98, Math.atan2(py * 0.7, px) + (r() - 0.5) * 0.9, 3 + r() * 3.6, 0.5 + r() * 0.4); } });
  paint(c, K, spline([[-10, -24], [0, -19], [10, -24], [13, -14], [0, -8], [-13, -14]], true, 0.5), { col: '#4a3424', box: [-13, -24, 13, -8], kind: 'soft', tex: MAT.leather, ao: 0.6, shade: 1.3 });
  for (const s of [-1, 1]) {
    const P = spline([[s * 17, -23, 0.3], [s * 9, -25.4, 0.3], [s * 4.6, -14], [s * 1, -7, 0.3], [s * 1, 27, 0.3], [s * 8, 29], [s * 17.4, 26, 0.4], [s * 18.4, 12], [s * 15.4, -6], [s * 20.4, -14, 0.4]], true, 0.5);
    const box = s < 0 ? [-20.4, -25.4, -1, 29] : [1, -25.4, 20.4, 29];
    paint(c, K, P, { col: hair, box, kind: 'soft', tex: MAT.wool, ao: 0.7, light: 1.2, detail: (g) => { grime(g, box, 0.7, 0.2, 6 + s); } });
    c.save(); c.clip(P);
    for (let i = 0; i < 420; i++) { const [x, y] = [s * (r() * 21), -27 + r() * 57]; bristle(x, y, Math.PI / 2 + (r() - 0.5) * 1.7, 2.4 + r() * 3.4, 0.45 + r() * 0.4); }
    c.restore();
    paint(c, K, spline([[s * 8.4, -25.8, 0.3], [s * 11, -25.2, 0.3], [s * 6.6, -14], [s * 3.6, -6], [s * 3.6, 27, 0.3], [s * 0.6, 27, 0.3], [s * 0.6, -8, 0.3], [s * 4, -15]], true, 0.5), { col: C.leather, box: s < 0 ? [-11, -25.8, -0.6, 27] : [0.6, -25.8, 11, 27], kind: 'soft', tex: MAT.leather, ao: 0.5, light: 1.3, castK: 0.7 });
  }
  for (const y of [-4, 2.4, 8.8, 15.2]) { thread(c, K, [[-2.6, y], [2.6, y + 4]], '#e2cf9c', 1.1); thread(c, K, [[2.6, y], [-2.6, y + 4]], '#e2cf9c', 1.1); }
  thread(c, K, [[-0.4, 19], [-4, 23], [-3, 27]], '#e2cf9c', 1.1, true); thread(c, K, [[0.4, 19], [3.4, 22], [5, 27]], '#e2cf9c', 1.1, true);
  // something to reach the middle of the back with
  c.save(); c.translate(10.4, 6); c.rotate(0.5);
  paint(c, K, rrect(-1.2, -15, 2.4, 34, 1), { col: '#d3ab6a', box: [-1.2, -15, 1.2, 19], kind: 'cyl', axis: 'y', tex: MAT.wood, ao: 0.4, light: 1.3 });
  for (const [x, a] of [[-2.7, -0.3], [-0.9, -0.08], [0.9, 0.1], [2.7, 0.32]]) { c.save(); c.translate(x * 0.7, -17); c.rotate(a); paint(c, K, spline([[-0.9, 2, 0.3], [-0.9, -4], [0, -6.4, 0.3], [0.9, -4], [0.9, 2, 0.3]], true, 0.5), { col: '#d3ab6a', box: [-0.9, -6.4, 0.9, 2], kind: 'cyl', axis: 'y', ao: 0.4, light: 1.3 }); c.restore(); }
  paint(c, K, spline([[-3.4, -18], [3.4, -18], [2.6, -13.4], [0, -11.6], [-2.6, -13.4]], true, 0.6), { col: '#d3ab6a', box: [-3.4, -18, 3.4, -11.6], kind: 'ball', tex: MAT.wood, ao: 0.5, light: 1.3 });
  c.restore();
}
