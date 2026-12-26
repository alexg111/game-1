// Trinkets: small things, drawn large. Each does one thing, and the picture is of the thing that did it.

import { rng } from './rand.js';
import { rgba, mix, darken, lighten } from './color.js';
import { MAT, pattern } from './tex.js';
import { paint, poly, ellipse, rrect, spline, fold, glow } from './paint.js';
import { FONT, grime, leaf, rust, thread, tube, wound } from './items-parts.js';

const TAU = Math.PI * 2;

/** The sixth of six. The other five are only buttons. */
export function sixthbutton(c, K) {
  const C = K.pal;
  const r = rng(66);
  // what the blast did to whatever was behind it: soot, thrown outward
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * TAU + r() * 0.1; const q = 24 + r() * 7;
    const soot = c.createLinearGradient(Math.cos(a) * 19, Math.sin(a) * 19, Math.cos(a) * q, Math.sin(a) * q);
    soot.addColorStop(0, 'rgba(24,16,18,0.75)'); soot.addColorStop(1, 'rgba(24,16,18,0)');
    c.strokeStyle = soot; c.lineWidth = 1.2 + r() * 2.6; c.beginPath(); c.moveTo(Math.cos(a) * 19, Math.sin(a) * 19); c.lineTo(Math.cos(a) * q, Math.sin(a) * q); c.stroke();
  }
  const brass = mix(C.brass, C.gold, 0.35);
  paint(c, K, ellipse(0.8, 1.4, 22.6, 22.6), { col: darken(brass, 0.45), box: [-22, -21, 23.4, 24], kind: 'ball', tex: MAT.tin, ao: 0.4 });
  const face = ellipse(0, 0, 22, 22);
  paint(c, K, face, {
    col: brass, box: [-22, -22, 22, 22], kind: 'ball', tex: MAT.tin, gloss: 0.9, ao: 0.6, light: 1.4,
    detail: (g) => {
      g.strokeStyle = rgba(darken(brass, 0.6), 0.75); g.lineWidth = 1.5; g.beginPath(); g.arc(0, 0, 17.4, 0, TAU); g.stroke();
      g.strokeStyle = rgba('#fff4c8', 0.6); g.lineWidth = 0.9; g.beginPath(); g.arc(0, 0, 16.3, 0.4, 2.4); g.stroke(); g.beginPath(); g.arc(0, 0, 18.6, 3.4, 5.4); g.stroke();
      // a rope border, and the count: six strokes round the rim, the sixth of them scorched
      for (let i = 0; i < 30; i++) { const a = (i / 30) * TAU; g.strokeStyle = rgba(darken(brass, 0.55), 0.6); g.lineWidth = 0.8; g.beginPath(); g.moveTo(Math.cos(a) * 18.8, Math.sin(a) * 18.8); g.lineTo(Math.cos(a + 0.12) * 21.4, Math.sin(a + 0.12) * 21.4); g.stroke(); }
      g.globalAlpha = 0.5; g.fillStyle = pattern(g, 'lichen', 0.14, 8, 3); g.fillRect(-22, -22, 44, 44); g.globalAlpha = 1;
      grime(g, [-22, -22, 22, 22], 0.5, 0.2, 3);
      for (const [x, y, q, a] of [[16, -14, 17, 0.95], [19, 4, 10, 0.6], [-2, -20, 9, 0.55]]) { const s = g.createRadialGradient(x, y, 0, x, y, q); s.addColorStop(0, rgba('#140e10', a)); s.addColorStop(0.55, rgba('#140e10', a * 0.7)); s.addColorStop(1, 'rgba(20,14,16,0)'); g.fillStyle = s; g.fillRect(-24, -24, 48, 48); }
    },
  });
  // four holes and what is left of the thread
  for (const [x, y] of [[-5.4, -5.4], [5.4, -5.4], [-5.4, 5.4], [5.4, 5.4]]) {
    c.fillStyle = '#17100f'; c.beginPath(); c.arc(x, y, 2.9, 0, TAU); c.fill();
    c.strokeStyle = rgba('#fff0c0', 0.7); c.lineWidth = 0.7; c.beginPath(); c.arc(x, y, 3.1, 0.2, 2.2); c.stroke();
  }
  for (const k of [-1.1, 0, 1.1]) { thread(c, K, [[-5.6 + k, -5 - k], [5.2 + k, 5.6 - k]], '#a8372a', 1); thread(c, K, [[5.6 + k, -5 + k], [-5.2 + k, 5.6 + k]], '#a8372a', 1); }
  thread(c, K, [[5.4, 5.8], [9, 11], [7.6, 16], [11, 21]], '#a8372a', 1, true);
  // still going
  glow(c, 17.6, -17.4, 13, '#ff9a3c', 0.95);
  c.fillStyle = '#ffe9ae'; c.beginPath(); for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU + 0.2; const q = i % 2 ? 1.9 : 6.4 + (i % 4) * 0.9; c.lineTo(17.6 + Math.cos(a) * q, -17.4 + Math.sin(a) * q); } c.closePath(); c.fill();
  c.fillStyle = '#ffffff'; c.beginPath(); c.arc(17.6, -17.4, 1.7, 0, TAU); c.fill();
}

/** A bone on a cord, corked. There is something in it. */
export function marrowcharm(c, K) {
  const C = K.pal;
  thread(c, K, [[-17, -28], [-11, -14], [-1.6, -1]], C.leather, 2.2, true);
  thread(c, K, [[17, -28], [10, -15], [1.4, -1]], C.leather, 2.2, true);
  c.save();
  c.translate(0, 6); c.rotate(-0.55);
  // the cork end first, so that the bone closes round it
  paint(c, K, poly([[19, -4.4], [29, -3.6], [29, 3.6], [19, 4.4]]), { col: '#c79a62', box: [19, -4.4, 29, 4.4], kind: 'cyl', axis: 'x', tex: MAT.stone, ao: 0.5, detail: (g) => { const r = rng(5); g.fillStyle = rgba('#5a3a20', 0.7); for (let i = 0; i < 16; i++) { g.beginPath(); g.ellipse(20 + r() * 9, (r() - 0.5) * 7, 0.7, 0.4, r() * 3, 0, TAU); g.fill(); } } });
  const bone = spline([[-19, -4.4], [-23, -9.4], [-29, -9], [-30.4, -3.6], [-27.6, 0], [-30.4, 4], [-28.4, 9.4], [-22.6, 9.4], [-18.6, 4.6], [-6, 3.8], [8, 4], [17, 5.6], [22.4, 6.6, 0.3], [23.4, 0, 0.4], [22.4, -6.6, 0.3], [17, -5.6], [8, -4], [-6, -3.8]], true, 0.6);
  paint(c, K, bone, {
    col: C.bone, box: [-30.4, -9.4, 23.4, 9.4], kind: 'cyl', axis: 'x', tex: MAT.bone, ao: 0.7, light: 1.2, gloss: 0.25,
    detail: (g) => {
      const s = g.createLinearGradient(-30, 0, -16, 0); s.addColorStop(0, 'rgba(120,88,50,0.6)'); s.addColorStop(1, 'rgba(120,88,50,0)'); g.fillStyle = s; g.fillRect(-31, -10, 16, 20);
      grime(g, [-31, -10, 24, 10], 0.6, 0.2, 9);
      // a tally somebody scratched into it, and did not finish
      g.strokeStyle = rgba('#4a3420', 0.85); g.lineWidth = 0.7; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(8.4 + i * 1.8, -2); g.lineTo(8 + i * 1.8, 2.2); g.stroke(); } g.beginPath(); g.moveTo(7, 1.2); g.lineTo(15, -1.2); g.stroke();
      g.strokeStyle = rgba('#4a3420', 0.7); g.lineWidth = 0.6; g.beginPath(); g.moveTo(-16, -3.6); g.lineTo(-12.4, -0.6); g.lineTo(-13.4, 2.6); g.stroke();
    },
  });
    c.restore();
  // it has been known to seep
  const drip = spline([[21.4, -1.6, 0.3], [25, -2.4, 0.3], [25.4, 3], [23.6, 8.4], [21.9, 3.4]], true, 0.6);
  paint(c, K, drip, { col: '#8a4a2c', box: [21.4, -2.4, 25.4, 8.4], kind: 'cyl', axis: 'y', gloss: 1.1, ao: 0.5, light: 1.4 });
  // the binding, and three beads that do not match
  c.save(); c.translate(0, 6); c.rotate(-0.55); wound(c, K, [[-6, 0], [0, 0], [6, 0]], 0.1, 0.72, 10, C.leather, 5); c.restore();
  for (const [x, y, q, col] of [[-4.2, -5.4, 3.3, '#a8342a'], [3.6, -5.8, 2.8, '#3f7a86'], [-0.2, -0.6, 3.1, C.brass]]) paint(c, K, ellipse(x, y, q, q), { col, box: [x - q, y - q, x + q, y + q], kind: 'ball', gloss: 0.9, ao: 0.6, light: 1.4 });
}

/** A ring of bramble with a pin through it, and through most people who have tried it on. */
export function bramblebrooch(c, K) {
  const C = K.pal;
  const stem = '#6a4a42';
  c.translate(0, 0.6);
  leaf(c, K, 13, -14, -0.7, 14, '#5f7f3a'); leaf(c, K, -15, 12, 2.4, 14, '#54733a');
  const thorn = (a, R, out) => {
    c.save(); c.rotate(a); c.translate(R, 0); if (!out) c.scale(-1, 1);
    paint(c, K, poly([[1, -2.8], [8, 1.8], [1, 2.4]]), { col: mix(stem, '#c98a5a', 0.45), box: [1, -2.8, 8, 2.4], kind: 'soft', ao: 0.4, light: 1.3 });
    c.restore();
  };
  const hoop = (R, wob, ph, w, col) => { const pts = []; for (let i = 0; i <= 20; i++) { const a = (i / 20) * TAU + ph; const q = R + wob * Math.sin(a * 5 + ph); pts.push([Math.cos(a) * q, Math.sin(a) * q]); } return tube(c, K, pts, () => w, col, { tex: MAT.wood }); };
  for (let i = 0; i < 9; i++) thorn(i * 0.7 + 0.3, 19.4, true);
  for (let i = 0; i < 6; i++) thorn(i * 1.05 + 0.9, 16.4, false);
  hoop(18, 1.4, 0, 4.4, stem);
  hoop(17.6, -1.7, 0.6, 3.2, mix(stem, C.moss, 0.45));
  // the pin
  c.save(); c.rotate(-0.72);
  paint(c, K, poly([[-28, -1], [24, -1.1], [31, 0], [24, 1.1], [-28, 1]]), { col: C.iron, box: [-28, -1.1, 31, 1.1], kind: 'cyl', axis: 'x', tex: MAT.iron, gloss: 1, ao: 0.3, light: 1.5, detail: (g) => rust(g, [-28, -2, 31, 2], 0.8, 0.15, 3) });
  c.strokeStyle = darken(C.iron, 0.5); c.lineWidth = 2.6; c.beginPath(); c.arc(-27, 0, 3, 0, TAU); c.stroke(); c.strokeStyle = lighten(C.iron, 0.25); c.lineWidth = 1.2; c.stroke();
  c.restore();
  // blackberries, one of them not ready
  const berry = (x, y, q, col) => {
    const r = rng(Math.round(x * 7 + y));
    const spots = [[0, 0]]; for (let ringN = 1; ringN < 3; ringN++) for (let i = 0; i < ringN * 5; i++) { const a = (i / (ringN * 5)) * TAU + ringN; spots.push([Math.cos(a) * q * 0.42 * ringN, Math.sin(a) * q * 0.42 * ringN]); }
    spots.reverse();
    for (const [dx, dy] of spots) paint(c, K, ellipse(x + dx, y + dy, q * 0.3, q * 0.3), { col: mix(col, '#7a3a5a', r() * 0.3), box: [x + dx - q * 0.3, y + dy - q * 0.3, x + dx + q * 0.3, y + dy + q * 0.3], kind: 'ball', gloss: 1, ao: 0.7, light: 1.6, castK: 0.6 });
    for (let i = 0; i < 5; i++) leaf(c, K, x, y - q * 0.75, -Math.PI / 2 + (i - 2) * 0.75, q * 0.7, '#7a9444');
  };
  berry(-14.4, 14.6, 7, '#2e2036'); berry(-3.4, 18.8, 6.4, '#34233c'); berry(15.4, -12.4, 5.6, '#a8342e');
}

/** The stone is glass and the feather is a receipt. */
export function magpiering(c, K) {
  const C = K.pal;
  const gold = mix(C.gold, C.brass, 0.45);
  // the feather, laid through the band
  c.save(); c.translate(-7, 27); c.rotate(-0.86); c.scale(1.16, 1.16);
  const F = spline([[-10, 0], [2, -4.6], [18, -6], [32, -4], [40, 0.6], [30, 5], [16, 5.6], [2, 4]], true, 0.6);
  paint(c, K, F, {
    col: '#262632', box: [-10, -6, 40, 5.6], kind: 'cyl', axis: 'x', tex: MAT.feather, gloss: 0.5, ao: 0.4, light: 1.2,
    detail: (g) => {
      const s = g.createLinearGradient(0, 0, 40, 0); s.addColorStop(0.25, 'rgba(52,116,140,0)'); s.addColorStop(0.5, 'rgba(52,116,150,0.75)'); s.addColorStop(0.8, 'rgba(70,64,140,0.6)'); s.addColorStop(1, 'rgba(38,38,50,0)'); g.fillStyle = s; g.fillRect(-10, 0, 52, 7);
      g.fillStyle = 'rgba(240,238,228,0.95)'; g.beginPath(); g.moveTo(3, -0.4); g.quadraticCurveTo(14, -7.4, 31, -4.4); g.lineTo(26, -0.4); g.closePath(); g.fill();
      g.strokeStyle = rgba('#0e0e16', 0.45); g.lineWidth = 0.4; for (let x = 0; x < 40; x += 1.6) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 3.4, -6.4); g.moveTo(x, 0); g.lineTo(x + 3.4, 6.4); g.stroke(); }
      g.strokeStyle = '#d8d2c0'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(-10, 0); g.lineTo(38, 0.4); g.stroke();
    },
  });
  c.restore();
  // the band: stouter at the bottom, where it has been worn smooth
  const cx = -4; const cy = 9;
  const pts = []; for (let i = 0; i <= 24; i++) { const a = -Math.PI / 2 + (i / 24) * TAU; pts.push([cx + Math.cos(a) * 16.6, cy + Math.sin(a) * 16]); }
  tube(c, K, pts, (t) => 4 + 2.8 * Math.sin(t * Math.PI), gold, { tex: MAT.tin, gloss: 0.7, light: 1.3, detail: (g) => grime(g, [-30, -20, 30, 34], 0.6, 0.2, 4) });
  // the setting: four claws, on the principle of the bird
  c.save(); c.translate(cx, cy - 18); c.scale(1.12, 1.12);
  paint(c, K, spline([[-8.6, 3], [-5, 7], [5, 7], [8.6, 3], [5, 0.6], [-5, 0.6]], true, 0.5), { col: gold, box: [-8.6, 0.6, 8.6, 7], kind: 'cyl', axis: 'y', tex: MAT.tin, gloss: 0.8, ao: 0.6 });
  const G = poly([[-6.4, -11.4], [6.4, -11.4], [12, -4.4], [0, 7], [-12, -4.4]]);
  paint(c, K, G, {
    col: '#3f8fd0', box: [-12, -11.4, 12, 7], kind: 'soft', shade: 0.8, light: 1.4, ao: 0.2, gloss: 0.6,
    detail: (g) => {
      const fac = (pts, tone, a) => { g.fillStyle = rgba(tone, a); g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
      fac([[-6.4, -11.4], [6.4, -11.4], [4.6, -5.4], [-4.6, -5.4]], '#ffffff', 0.5); fac([[-12, -4.4], [-6.4, -11.4], [-4.6, -5.4]], '#ffffff', 0.28); fac([[6.4, -11.4], [12, -4.4], [4.6, -5.4]], '#0a2a60', 0.25);
      fac([[4.6, -5.4], [12, -4.4], [0, 7]], '#0a2a60', 0.45); fac([[-12, -4.4], [-4.6, -5.4], [0, 7]], '#0a2a60', 0.15);
      g.strokeStyle = 'rgba(232,246,255,0.8)'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(-12, -4.4); g.lineTo(-4.6, -5.4); g.lineTo(4.6, -5.4); g.lineTo(12, -4.4); g.moveTo(-6.4, -11.4); g.lineTo(-4.6, -5.4); g.lineTo(0, 7); g.lineTo(4.6, -5.4); g.lineTo(6.4, -11.4); g.stroke();
    },
  });
  for (const [x, y, q] of [[-10.4, 0.6, -0.5], [10.4, 0.6, 0.5], [-3.6, 4.4, -0.2], [3.6, 4.4, 0.2]]) { c.save(); c.translate(x, y); c.rotate(q); paint(c, K, spline([[-1.4, 4], [-1.5, -2], [0, -6, 0.3], [1.5, -2], [1.4, 4]], true, 0.6), { col: lighten(gold, 0.1), box: [-1.5, -6, 1.5, 4], kind: 'cyl', axis: 'y', gloss: 0.9, ao: 0.5, light: 1.4 }); c.restore(); }
  c.fillStyle = '#ffffff'; const star = (x, y, s) => { c.beginPath(); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU - Math.PI / 2; const q = i % 2 ? s * 0.24 : s; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); c.fill(); };
  star(-5, -9.4, 4.4); star(7, -5, 2.2);
  c.restore();
}

/** A drum, for a very small regiment. */
export function drummersthimble(c, K) {
  const C = K.pal;
  const steel = mix(C.tin, C.iron, 0.4);
  // two matches, for sticks
  const match = (x, y, rot) => { c.save(); c.translate(x, y); c.rotate(rot); paint(c, K, rrect(-1.5, -20, 3, 42, 0.5), { col: '#dcc08a', box: [-1.5, -20, 1.5, 22], kind: 'cyl', axis: 'y', tex: MAT.wood, ao: 0.4 }); paint(c, K, ellipse(0, -21.4, 2.8, 3.8), { col: '#a8382a', box: [-2.8, -25.2, 2.8, -17.6], kind: 'ball', tex: MAT.stone, ao: 0.6, light: 1.3 }); c.restore(); };
  match(-8, -7, -0.62); match(9, -7, 0.62);
  c.translate(0, 3);
  const body = new Path2D(); body.moveTo(-11, -14); body.bezierCurveTo(-11, -27, 11, -27, 11, -14); body.lineTo(16, 20); body.quadraticCurveTo(0, 29.6, -16, 20); body.closePath();
  paint(c, K, body, {
    col: steel, box: [-16, -24, 16, 25], kind: 'cyl', axis: 'y', tex: MAT.tin, gloss: 0.8, ao: 0.6, light: 1.3,
    detail: (g) => {
      // the dimples that catch the needle
      for (let row = 0; row < 5; row++) for (let i = -4; i <= 4; i++) { const k = (i + (row % 2) * 0.5) / 4.2; if (Math.abs(k) > 0.97) continue; const w = 10.4 + row * 0.5; const x = w * Math.sin(k * 1.42); const y = -20 + row * 3.5 + 1.4 * (1 - k * k); const q = 1.15 * Math.cos(k * 1.2) + 0.2; g.fillStyle = 'rgba(28,26,40,0.75)'; g.beginPath(); g.ellipse(x, y, q, 1.15, 0, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,250,232,0.6)'; g.lineWidth = 0.4; g.beginPath(); g.ellipse(x + 0.2, y + 0.25, q, 1.15, 0, 0.2, 2); g.stroke(); }
      rust(g, [-17, -25, 17, 27], 0.7, 0.18, 6); grime(g, [-17, -25, 17, 27], 0.5, 0.2, 2);
    },
  });
  // painted like a drum: a blue band, two red hoops, and cord in between
  const hoop = (y, w, h, col, bow) => { const P = new Path2D(); P.moveTo(-w, y); P.quadraticCurveTo(0, y + bow, w, y); P.lineTo(w + h * 0.12, y + h); P.quadraticCurveTo(0, y + h + bow, -w - h * 0.12, y + h); P.closePath(); paint(c, K, P, { col, box: [-w - 1, y, w + 1, y + h + bow * 0.6], kind: 'cyl', axis: 'y', tex: MAT.tin, ao: 0.4, detail: (g) => { rust(g, [-w - 1, y, w + 1, y + h + bow], 0.6, 0.16, y); grime(g, [-w - 1, y, w + 1, y + h + bow], 0.6, 0.16, y); } }); };
  hoop(1, 13.4, 16, '#3f5f86', 5);
  c.save(); c.lineJoin = 'round'; c.lineCap = 'round';
  for (const [lw, col, dx] of [[2.3, 'rgba(26,18,20,0.75)', 0.4], [1.3, '#e9dcb6', 0]]) { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); for (let i = 0; i <= 8; i++) { const k = i / 4 - 1; const top = i % 2 === 0; const x = (top ? 13.2 : 15) * Math.sin(k * 1.4); const y = (top ? 2.6 : 17.6) + 2.6 * (1 - k * k); if (i) c.lineTo(x + dx, y + dx); else c.moveTo(x + dx, y + dx); } c.stroke(); }
  c.restore();
  hoop(-1.4, 13.6, 4.2, '#a8382a', 5); hoop(16.4, 16.4, 4.8, '#a8382a', 6);
}

/** Opens no larder in particular. The cheese was already attached. */
export function larderkey(c, K) {
  const C = K.pal;
  const iron = mix(C.brass, C.ironDark, 0.3);
  c.save();
  c.translate(2, -1); c.rotate(-0.78);
  const part = (P, box, o = {}) => paint(c, K, P, { col: iron, box, kind: 'cyl', axis: 'x', tex: MAT.iron, gloss: 0.7, ao: 0.5, light: 1.3, detail: (g) => { rust(g, box, 0.9, 0.17, box[0] + 40); g.globalAlpha = 0.5; g.fillStyle = pattern(g, 'lichen', 0.13, 6, 1); g.fillRect(box[0], box[1], box[2] - box[0], box[3] - box[1]); g.globalAlpha = 1; }, ...o });
  // the bow: three loops, like a clover
  const lobe = (x, y) => { const pts = []; for (let i = 0; i <= 16; i++) { const a = (i / 16) * TAU; pts.push([x + Math.cos(a) * 5.6, y + Math.sin(a) * 5.6]); } tube(c, K, pts, () => 4, iron, { tex: MAT.iron, gloss: 0.7, detail: (g) => rust(g, [-40, -16, -8, 16], 0.9, 0.17, 3) }); };
  lobe(-22, -6.6); lobe(-22, 6.6); lobe(-30.4, 0);
  part(rrect(-16.4, -4, 4.4, 8, 1.6), [-16.4, -4, -12, 4]);
  part(rrect(-13, -2.5, 42, 5, 1.4), [-13, -2.5, 29, 2.5]);
  part(rrect(-8.6, -3.5, 3, 7, 1.2), [-8.6, -3.5, -5.6, 3.5]);
  // the bit, with a maze cut in it
  const bit = poly([[15, 2], [27, 2], [27, 14.6], [23.4, 14.6], [23.4, 10], [20.6, 10], [20.6, 14.6], [15, 14.6], [15, 9.4], [17.4, 9.4], [17.4, 6.4], [15, 6.4]]);
  part(bit, [15, 2, 27, 14.6], { kind: 'soft' });
  c.restore();
  // the string, and what is on the end of it
  thread(c, K, [[-19.4, 17], [-13, 23.4], [-3, 20.4], [4, 11.6]], '#d9c79a', 1.5, true);
  c.save(); c.translate(11.4, 16.6); c.rotate(0.16);
  const side = poly([[-13, -1.6], [13.4, 2.6], [13.4, 11.6], [-13, 8.4]]);
  const cheese = '#e6b84c';
  paint(c, K, poly([[-13, -1.6], [5.4, -9], [13.4, 2.6]]), { col: lighten(cheese, 0.12), box: [-13, -9, 13.4, 2.6], kind: 'flat', face: [-0.2, -1], tex: MAT.skin, ao: 0.3 });
  paint(c, K, side, {
    col: cheese, box: [-13, -1.6, 13.4, 11.6], kind: 'flat', face: [-0.35, 0], tex: MAT.skin, ao: 0.4, shade: 0.8,
    detail: (g) => { for (const [x, y, q] of [[-6, 3, 2], [1.4, 6.6, 2.6], [8, 6.4, 1.7], [-1.4, 1.6, 1.2], [-10, 6, 1.3]]) { g.fillStyle = rgba('#8a5a18', 0.75); g.beginPath(); g.ellipse(x, y, q, q * 0.85, 0.2, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,240,190,0.8)'; g.lineWidth = 0.5; g.beginPath(); g.ellipse(x, y, q, q * 0.85, 0.2, 0.2, 2.2); g.stroke(); } },
  });
  // the rind, and a bite with small teeth in it
  c.fillStyle = 'rgba(152,52,34,0.95)'; c.beginPath(); c.moveTo(13.4, 2.6); c.lineTo(15, 2); c.lineTo(15, 11.4); c.lineTo(13.4, 11.6); c.closePath(); c.fill(); c.beginPath(); c.moveTo(5.4, -9); c.lineTo(6.8, -9.4); c.lineTo(15, 2); c.lineTo(13.4, 2.6); c.closePath(); c.fill();
  c.restore();
}

/** For finding faults with. The fault is in there somewhere, waving. */
export function jewellersloupe(c, K) {
  const C = K.pal;
  const brass = mix(C.brass, C.gold, 0.25);
  c.rotate(-0.2);
  // the case it swings out of
  const wing = spline([[6, 8], [16, 7], [27, 16], [29, 26], [21, 30], [10, 24], [2, 15]], true, 0.6);
  paint(c, K, wing, { col: C.leatherDark, box: [2, 7, 29, 30], kind: 'ball', tex: MAT.leather, gloss: 0.7, ao: 0.6, light: 1.3, detail: (g) => grime(g, [1, 6, 30, 31], 0.6, 0.2, 3), over: (g) => { g.strokeStyle = rgba(brass, 0.9); g.lineWidth = 1.2; g.stroke(wing); } });
  // the glass: a tooth, very much enlarged, with a crack in it
  paint(c, K, ellipse(-6, -6, 23, 23), { col: darken(brass, 0.1), box: [-29, -29, 17, 17], kind: 'ball', tex: MAT.tin, gloss: 1, ao: 0.5, light: 1.3, detail: (g) => { g.globalAlpha = 0.6; g.fillStyle = pattern(g, 'lichen', 0.13, 4, 2); g.fillRect(-30, -30, 48, 48); g.globalAlpha = 1; for (let i = 0; i < 44; i++) { const a = (i / 44) * TAU; g.strokeStyle = 'rgba(52,34,16,0.7)'; g.lineWidth = 0.9; g.beginPath(); g.moveTo(-6 + Math.cos(a) * 21, -6 + Math.sin(a) * 21); g.lineTo(-6 + Math.cos(a) * 23.4, -6 + Math.sin(a) * 23.4); g.stroke(); } } });
  const lens = ellipse(-6, -6, 18.6, 18.6);
  c.save(); c.fillStyle = '#8fb6c4'; c.fill(lens); c.clip(lens);
  const deep = c.createRadialGradient(-10, -10, 2, -6, -6, 20); deep.addColorStop(0, '#dcecec'); deep.addColorStop(0.6, '#9cc0c8'); deep.addColorStop(1, '#3f6472'); c.fillStyle = deep; c.fillRect(-26, -26, 42, 42);
  paint(c, K, spline([[-17, -13, 0.4], [-9, -17.6], [-5.4, -14.6], [-1, -17.8], [6.4, -12, 0.4], [7.4, 0], [4.4, 12], [0.6, 11], [-2.6, 1.6], [-7, 1.4], [-10.4, 11.4], [-14.6, 11], [-18, 0]], true, 0.6), { col: C.bone, box: [-18, -17.8, 7.4, 12], kind: 'ball', tex: MAT.bone, gloss: 0.6, ao: 0.6, light: 1.2 });
  c.strokeStyle = '#3a2a1c'; c.lineCap = 'round'; c.lineWidth = 1.3; c.beginPath(); c.moveTo(2, -16); c.lineTo(-1.6, -10.6); c.lineTo(1.6, -6.4); c.lineTo(-2, -1); c.stroke(); c.lineWidth = 0.7; c.beginPath(); c.moveTo(1.6, -6.4); c.lineTo(5, -4.6); c.moveTo(-1.6, -10.6); c.lineTo(-5, -9.4); c.stroke();
  c.fillStyle = 'rgba(255,255,255,0.55)'; c.beginPath(); c.moveTo(-23, -8); c.quadraticCurveTo(-20, -21, -7, -23.4); c.quadraticCurveTo(-16, -17, -18, -5); c.closePath(); c.fill();
  c.restore();
  c.strokeStyle = 'rgba(38,24,12,0.8)'; c.lineWidth = 0.9; c.stroke(lens);
  paint(c, K, ellipse(12, 13, 4.2, 4.2), { col: brass, box: [7.8, 8.8, 16.2, 17.2], kind: 'ball', tex: MAT.tin, gloss: 1, ao: 0.6, light: 1.4 }); c.strokeStyle = 'rgba(52,32,14,0.85)'; c.lineWidth = 0.9; c.beginPath(); c.moveTo(9.8, 15); c.lineTo(14.2, 11); c.stroke();
  thread(c, K, [[26, 27], [31, 20], [28, 9], [32, 0]], '#7a3a32', 1.6, true);
}

const nail = (c, K, x, y, rot, l = 13) => {
  c.save(); c.translate(x, y); c.rotate(rot);
  paint(c, K, poly([[0, -0.9], [l - 3, -0.7], [l, 0], [l - 3, 0.7], [0, 0.9]]), { col: K.pal.iron, box: [0, -0.9, l, 0.9], kind: 'cyl', axis: 'x', tex: MAT.iron, gloss: 0.9, ao: 0.4, light: 1.4, detail: (g) => rust(g, [0, -1, l, 1], 0.8, 0.13, l + x) });
  paint(c, K, ellipse(-0.4, 0, 1.1, 2.5), { col: K.pal.ironDark, box: [-1.5, -2.5, 0.7, 2.5], kind: 'cyl', axis: 'y', tex: MAT.iron, gloss: 0.8, ao: 0.4, light: 1.4 });
  c.restore();
};
/** A bag of nails, and a hole, and the consequences. */
export function bagofnails(c, K) {
  const C = K.pal;
  const sack = '#b79a6a';
  for (const [x, y, a, l] of [[-5, -20, -1.9, 13], [1, -21, -1.4, 14], [6, -19, -1.05, 12]]) nail(c, K, x + Math.cos(a) * l, y + Math.sin(a) * l, a + Math.PI, l);
  const bag = spline([[-7, -14, 0.3], [-14, -6], [-19.4, 8], [-17, 22], [-6, 26.6], [9, 26], [18.4, 20], [19, 7], [13, -7], [7, -14, 0.3]], true, 0.6);
  paint(c, K, bag, {
    col: sack, box: [-19.4, -14, 19, 26.6], kind: 'ball', tex: MAT.linen, ao: 0.7, light: 1.2,
    detail: (g) => {
      g.strokeStyle = 'rgba(82,58,28,0.35)'; g.lineWidth = 0.45; g.beginPath(); for (let i = -22; i < 24; i += 1.7) { g.moveTo(i, -16); g.lineTo(i + 1, 28); g.moveTo(-22, i + 4); g.lineTo(22, i + 4.6); } g.stroke();
      fold(g, K, [[-4, -13], [-9, -2], [-11, 12]], 1, 0.6); fold(g, K, [[3, -13], [6, 0], [4, 14]], 1, 0.6); fold(g, K, [[-14, 18], [-4, 21], [8, 20]], 0.8, 0.5);
      grime(g, [-20, -15, 20, 27], 0.7, 0.2, 6);
    },
  });
  paint(c, K, spline([[-7.4, -13], [-11, -18.6], [-5, -17], [-1, -20.4], [4, -17], [10.6, -19.4], [7.4, -13]], true, 0.6), { col: lighten(sack, 0.06), box: [-11, -20.4, 10.6, -13], kind: 'soft', tex: MAT.linen, ao: 0.6 });
  tube(c, K, [[-8, -13], [0, -11.2], [8, -13]], () => 2.4, C.leather, { tex: MAT.leather }); tube(c, K, [[5, -12.4], [11, -8], [10, -1]], () => 1.7, C.leather, { tex: MAT.leather });
  // the hole
  const hole = spline([[4, 9.6], [9, 7], [14.6, 10], [15, 16], [9.6, 19], [4.6, 15.6]], true, 0.6);
  c.fillStyle = '#1b1311'; c.fill(hole);
  c.strokeStyle = 'rgba(222,196,142,0.9)'; c.lineWidth = 0.6; const r = rng(3); for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; c.beginPath(); c.moveTo(9.6 + Math.cos(a) * 5.6, 13 + Math.sin(a) * 5.6); c.lineTo(9.6 + Math.cos(a) * (3.4 - r() * 1.6), 13 + Math.sin(a) * (3.4 - r() * 1.6)); c.stroke(); }
  for (const [x, y, a, l] of [[8, 14, 0.5, 14], [11, 11, -0.24, 13], [27, 22, 2.5, 12], [18, 28, 0.1, 11], [-24, 26, -0.4, 11], [28, 4, 1.3, 10]]) nail(c, K, x, y, a, l);
}

/** The frog has not agreed to any of this. */
export function froginabox(c, K) {
  const C = K.pal;
  const green = '#6f9a3c';
  const skin = (P, box, o = {}) => paint(c, K, P, { col: green, box, kind: 'ball', ao: 0.6, light: 1.3, gloss: 0.6, tex: [['mottle', 0.16, 'overlay', 0.7], ['blotch', 0.08, 'multiply', 0.5]], ...o });
  // the lid, thrown back
  c.save(); c.translate(-3, -5); c.rotate(-0.5); paint(c, K, poly([[-22, -24], [20, -22], [20, -4], [-22, -5]]), { col: C.wood, box: [-22, -24, 20, -4], kind: 'flat', face: [-0.5, -0.4], tex: MAT.woodAcross, ao: 0.5, detail: (g) => { grime(g, [-23, -25, 21, -3], 0.6, 0.2, 2); g.fillStyle = '#231712'; for (const x of [-15, -5, 5, 14]) { g.beginPath(); g.arc(x, -14, 1.9, 0, TAU); g.fill(); } } }); c.restore();
  c.fillStyle = '#1d1411'; c.fill(poly([[-22, -4], [22, -4], [18, -11], [-18, -11]]));
  // the frog: a back, two eyes and a mouth that says so
  skin(spline([[-15, 6], [-15, -6], [-9, -14], [0, -15.4], [9, -14], [15, -6], [15, 6]], true, 0.6), [-15, -15.4, 15, 6]);
  paint(c, K, spline([[-13, 6], [-12, -1.6], [0, 1.4], [12, -1.6], [13, 6]], true, 0.5), { col: '#dfe0a4', box: [-13, -1.6, 13, 6], kind: 'soft', ao: 0.4, tex: [['mottle', 0.2, 'overlay', 0.4]] });
  c.strokeStyle = '#2b3416'; c.lineWidth = 1.3; c.lineCap = 'round'; c.beginPath(); c.moveTo(-12.4, -3.4); c.quadraticCurveTo(0, 1.6, 12.4, -3.4); c.stroke();
  for (const s of [-1, 1]) {
    skin(ellipse(s * 8.4, -16.4, 5.6, 5.4), [s * 8.4 - 5.6, -21.8, s * 8.4 + 5.6, -11]);
    paint(c, K, ellipse(s * 8.6, -17, 4, 4), { col: '#e8b83a', box: [s * 8.6 - 4, -21, s * 8.6 + 4, -13], kind: 'ball', gloss: 1, ao: 0.5, light: 1.3 });
    c.fillStyle = '#141014'; c.beginPath(); c.ellipse(s * 8.6, -17.6, 3, 1.4, 0, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,255,255,0.9)'; c.beginPath(); c.arc(s * 8.6 - 1.6, -18.8, 0.9, 0, TAU); c.fill();
    c.fillStyle = 'rgba(38,48,18,0.8)'; c.beginPath(); c.arc(s * 1.8, -8.4, 0.6, 0, TAU); c.fill();
  }
  // the box
  paint(c, K, rrect(-23, 2, 46, 25, 1), {
    col: lighten(C.wood, 0.05), box: [-23, 2, 23, 27], kind: 'flat', face: [-0.3, -0.5], tex: MAT.woodAcross, ao: 0.5, light: 1.1,
    detail: (g) => { g.fillStyle = rgba(C.woodDark, 0.8); g.fillRect(-24, 13.6, 48, 1); g.fillStyle = '#231712'; for (const x of [-14, -5, 5, 14]) { g.beginPath(); g.arc(x, 8, 1.9, 0, TAU); g.fill(); } grime(g, [-24, 1, 24, 28], 0.7, 0.2, 5); g.font = `900 7px ${FONT}`; g.textAlign = 'center'; g.fillStyle = 'rgba(48,28,16,0.8)'; g.fillText('THIS WAY UP', 0, 22.6, 34); },
  });
  for (const x of [-23, 19]) paint(c, K, rrect(x, 1, 4, 27, 0.8), { col: C.woodDark, box: [x, 1, x + 4, 28], kind: 'cyl', axis: 'y', tex: MAT.wood, ao: 0.4 });
  // fingers over the edge, and one long leg already leaving
  for (const s of [-1, 1]) for (const k of [-1, 0, 1]) { tube(c, K, [[s * 11 + k * 2.4, 0], [s * 11 + k * 3, 6]], () => 2, green, { tex: [['mottle', 0.2, 'overlay', 0.5]] }); skin(ellipse(s * 11 + k * 3.1, 7, 1.7, 1.6), [s * 11 + k * 3.1 - 1.7, 5.4, s * 11 + k * 3.1 + 1.7, 8.6]); }
  tube(c, K, [[19, 1], [28, -9], [27, 5], [31, 17]], (t) => 6.4 - 3.4 * t, green, { tex: [['mottle', 0.2, 'overlay', 0.6]] });
  for (const a of [-0.2, 0.5, 1.2]) tube(c, K, [[31, 16], [31 + Math.cos(a) * 6, 17 + Math.sin(a) * 6]], () => 1.8, green, { tex: [['mottle', 0.2, 'overlay', 0.5]] });
}

/** Three minutes, near enough. */
export function eggtimer(c, K) {
  const C = K.pal;
  // the egg, which is what this has all been about
  c.save(); c.translate(15.4, 13); c.rotate(0.16);
  paint(c, K, spline([[-9, 3], [-6, -9], [0, -14.4], [6, -9], [9, 3], [6, 11.4], [0, 13.4], [-6, 11.4]], true, 0.75), { col: '#d9a878', box: [-9, -14.4, 9, 13.4], kind: 'ball', ao: 0.7, light: 1.4, gloss: 0.3, tex: [['mottle', 0.1, 'overlay', 0.4]], detail: (g) => { const r = rng(7); g.fillStyle = 'rgba(122,72,38,0.5)'; for (let i = 0; i < 34; i++) { g.beginPath(); g.arc(-8 + r() * 16, -12 + r() * 24, 0.3 + r() * 0.4, 0, TAU); g.fill(); } } });
  c.restore();
  c.save(); c.translate(-6, 0); c.rotate(-0.06);
  // the glass
  const bulb = new Path2D(); bulb.moveTo(-11.4, -21); bulb.bezierCurveTo(-12.4, -8, -2.6, -5.4, -1.5, 0); bulb.bezierCurveTo(-2.6, 5.4, -12.4, 8, -11.4, 21); bulb.lineTo(11.4, 21); bulb.bezierCurveTo(12.4, 8, 2.6, 5.4, 1.5, 0); bulb.bezierCurveTo(2.6, -5.4, 12.4, -8, 11.4, -21); bulb.closePath();
  c.save(); c.fillStyle = 'rgba(176,208,214,0.6)'; c.fill(bulb); c.clip(bulb);
  const sand = '#d98f4c';
  c.fillStyle = sand; c.beginPath(); c.moveTo(-13, -12); c.quadraticCurveTo(0, -8.6, 13, -12); c.lineTo(3, -2); c.lineTo(1, 1); c.lineTo(-1, 1); c.lineTo(-3, -2); c.fill(); c.fillRect(-0.5, 0, 1, 14); c.beginPath(); c.moveTo(-13, 21); c.quadraticCurveTo(-5, 18, 0, 10.6); c.quadraticCurveTo(5, 18, 13, 21); c.fill();
  c.globalAlpha = 0.6; c.fillStyle = pattern(c, 'grain', 0.1, 2, 2); c.globalCompositeOperation = 'overlay'; c.fillRect(-13, -22, 26, 44); c.globalAlpha = 1; c.globalCompositeOperation = 'multiply';
  const sh = c.createLinearGradient(-12, 0, 12, 0); sh.addColorStop(0.4, 'rgba(68,58,88,0)'); sh.addColorStop(1, 'rgba(68,58,88,0.65)'); c.fillStyle = sh; c.fillRect(-13, -22, 26, 44); c.globalCompositeOperation = 'source-over';
  c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 1.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(-8.6, -18.4); c.quadraticCurveTo(-8.6, -11, -5, -7); c.moveTo(-8.6, 18.4); c.quadraticCurveTo(-9, 12, -5.6, 7.6); c.stroke();
  c.restore(); c.strokeStyle = 'rgba(28,40,50,0.55)'; c.lineWidth = 0.7; c.stroke(bulb);
  // the frame: turned posts, two boards
  for (const x of [-14, 14]) tube(c, K, [[x, -21], [x, -10], [x, 0], [x, 10], [x, 21]], (t) => 3 + 1.4 * Math.abs(Math.sin(t * Math.PI * 4)), '#8a4a34', { gloss: 0.4 });
  for (const y of [-27, 21]) { paint(c, K, rrect(-18.6, y, 37.2, 6, 2.4), { col: '#8a4a34', box: [-18.6, y, 18.6, y + 6], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, gloss: 0.6, ao: 0.5, light: 1.3, detail: (g) => grime(g, [-19, y, 19, y + 6], 0.5, 0.2, y + 30) }); }
  c.restore();
}

/** It was the last one, so somebody kept it. In velvet. */
export function laststraw(c, K) {
  const C = K.pal;
  c.rotate(-0.12);
  const wood = '#6a3f2c';
  const panel = (P, box, face, lined) => { paint(c, K, P, { col: wood, box, kind: 'flat', face, tex: MAT.woodAcross, gloss: 0.4, ao: 0.5, light: 1.2, detail: (g) => grime(g, box, 0.5, 0.2, box[1] + 40) }); paint(c, K, lined, { col: '#3f4f7e', box, kind: 'soft', tex: MAT.wool, ao: 0.8, light: 1.1 }); };
  panel(poly([[-27, -27], [27, -27], [29, -4], [-29, -4]]), [-29, -27, 29, -4], [0, -0.2], poly([[-23.4, -24], [23.4, -24], [25, -6], [-25, -6]]));
  c.save(); c.font = `800 6.4px ${FONT}`; c.textAlign = 'center'; c.fillStyle = 'rgba(232,206,140,0.9)'; c.fillText('THE LAST', 0, -12.6); c.restore();
  panel(poly([[-29, -4], [29, -4], [31, 20], [-31, 20]]), [-31, -4, 31, 20], [0, -1], poly([[-25.6, -1.4], [25.6, -1.4], [27, 16.4], [-27, 16.4]]));
  paint(c, K, poly([[-31, 20], [31, 20], [30, 27], [-30, 27]]), { col: darken(wood, 0.1), box: [-31, 20, 31, 27], kind: 'flat', face: [-0.2, 0.3], tex: MAT.woodAcross, ao: 0.4 });
  for (const x of [-18, 18]) paint(c, K, rrect(x - 3, -6.6, 6, 5, 0.8), { col: C.brass, box: [x - 3, -6.6, x + 3, -1.6], kind: 'cyl', axis: 'x', tex: MAT.tin, gloss: 1, ao: 0.4 });
  // the straw, bent where the camel was
  const line = tube(c, K, [[-23, 14], [-8, 8.4], [1, 6.6], [7, 1.4], [20, -1], [30, -6]], (t) => 2.6 - t * 0.5, '#e6c057', { tex: MAT.linen, gloss: 0.8, light: 1.4, over: (g) => { g.strokeStyle = 'rgba(120,80,24,0.75)'; g.lineWidth = 0.7; for (const [x, y] of [[-14, 10.4], [3, 5.4], [17, -0.4]]) { g.beginPath(); g.moveTo(x - 0.8, y - 2.4); g.lineTo(x + 0.6, y + 2.4); g.stroke(); } } });
  thread(c, K, [[28, -5], [32, -9.4]], '#e6c057', 0.7); thread(c, K, [[28, -5], [33, -5.4]], '#e6c057', 0.7);
  wound(c, K, line, 0.27, 0.34, 4.6, '#a8372a', 3);
  for (const pts of [[[-9, 8.6], [-14, 3], [-11.4, 1], [-8.6, 7.6]], [[-9, 8.6], [-3, 1.6], [-1, 4.4], [-8.4, 8.8]], [[-9, 9], [-12, 14.6]], [[-8.4, 9], [-5, 15]]]) thread(c, K, pts, '#a8372a', 1.3, true);
  glow(c, 4, 4, 22, '#ffe9a4', 0.3);
}

/** An arm's length, on a short arm. */
export function shortruler(c, K) {
  const C = K.pal;
  c.rotate(-0.66);
  const wood = '#d3a864';
  const P = poly([[-28, -8], [21, -8], [17.6, -4.6], [23.4, -2.4], [18, 0.6], [25, 3], [19.4, 5], [22, 8], [-28, 8]]);
  paint(c, K, P, {
    col: wood, box: [-28, -8, 25, 8], kind: 'flat', face: [-0.4, -0.7], tex: MAT.woodAcross, ao: 0.4, light: 1.3, gloss: 0.3,
    detail: (g) => {
      g.fillStyle = 'rgba(248,224,170,0.9)'; g.beginPath(); g.moveTo(15, -8); g.lineTo(26, -8); g.lineTo(26, 8); g.lineTo(18, 8); g.lineTo(16, 2); g.closePath(); g.globalAlpha = 0.6; g.fill(); g.globalAlpha = 1; // clean wood, at the break
      g.strokeStyle = 'rgba(38,24,14,0.9)'; for (let i = 0; i < 20; i++) { const x = -25 + i * 2.3; g.lineWidth = i % 4 === 0 ? 0.9 : 0.55; g.beginPath(); g.moveTo(x, 8); g.lineTo(x, i % 4 === 0 ? 1.4 : i % 2 ? 5 : 3.6); g.stroke(); }
      g.font = `900 7px ${FONT}`; g.fillStyle = 'rgba(38,24,14,0.9)'; g.textAlign = 'center'; for (const [n, x] of [['1', -15.8], ['2', -6.6], ['3', 2.6], ['4', 11.8]]) g.fillText(n, x, 0.4);
      grime(g, [-29, -9, 26, 9], 0.6, 0.2, 4);
      g.fillStyle = 'rgba(38,44,92,0.65)'; g.beginPath(); g.ellipse(-20, -4, 4, 2.2, 0.4, 0, TAU); g.fill(); // ink
    },
    over: (g) => { g.fillStyle = rgba(C.brass, 0.95); g.fillRect(-29, 7, 52, 1.4); g.fillStyle = 'rgba(255,246,206,0.7)'; g.fillRect(-29, 7, 52, 0.4); },
  });
  c.fillStyle = '#231712'; c.beginPath(); c.arc(-24.4, 0, 1.7, 0, TAU); c.fill(); c.strokeStyle = 'rgba(255,236,190,0.7)'; c.lineWidth = 0.5; c.beginPath(); c.arc(-24.4, 0.1, 1.9, 0.3, 2.6); c.stroke();
  thread(c, K, [[-24.4, 0], [-33, -5], [-30, -13], [-23, -10], [-24.4, 0]], '#a8372a', 1.3, true);
  // splinters that did not come along
  for (const [x, y, a, l] of [[29, -6, 0.2, 6], [31, 3, -0.3, 5], [27, 10, 0.6, 4.6]]) { c.save(); c.translate(x, y); c.rotate(a); paint(c, K, poly([[0, -0.9], [l, 0], [0, 0.8]]), { col: '#f0d49a', box: [0, -0.9, l, 0.9], kind: 'flat', face: [0, -1], ao: 0.2 }); c.restore(); }
}
