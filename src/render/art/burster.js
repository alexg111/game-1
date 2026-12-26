// The bog lantern: a dead man who has been filling with marsh gas since they buried him, and is nearly full. His
// waistcoat is down to its last button, there is a cork in his mouth, and the bobble of his nightcap is alight.
// Drawn FACING LEFT, feet on (0, 0), about 62 units to the top of his head.

import { rgba, mix, darken, lighten } from './color.js';
import { MAT, pattern } from './tex.js';
import { paint, spline, ellipse, rrect, fold, glow, boxOf } from './paint.js';
import { RAD, frame, ik, seg } from './parts.js';

const COAT = '#7b4a63';
const PALLOR = '#c9c7a4';
const CORK = '#b98d5c';
const LAMP = ['#d6ee74', '#ffb636', '#ffd45e']; // marsh gas; and what it turns into, on its way out
const down = (a, len) => [-Math.sin(a * RAD) * len, Math.cos(a * RAD) * len];

const STAND = {
  bob: 0, lean: 0, puff: 0, footN: [-5, 0], footF: [5, 0], armN: [48, 96], armF: [62, 104], heat: 0, spark: 0,
  cap: [[-3.6, -65.4], [2.6, -67.6], [8.6, -64.6], [12, -57.6]],
};

/** The colour of his insides at a given heat, 0..1. */
export const lampColour = (heat) => (heat < 0.5 ? mix(LAMP[0], LAMP[1], heat * 2) : mix(LAMP[1], LAMP[2], heat * 2 - 1));

/** A tapering tube along a line of points: the nightcap. */
function tube(line, w0, w1) {
  const left = [];
  const right = [];
  line.forEach(([x, y], i) => {
    const a = line[Math.max(0, i - 1)];
    const b = line[Math.min(line.length - 1, i + 1)];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const w = (w0 + (w1 - w0) * (i / (line.length - 1))) / 2;
    const nx = (-(b[1] - a[1]) / l) * w;
    const ny = ((b[0] - a[0]) / l) * w;
    left.push([x + nx, y + ny]);
    right.unshift([x - nx, y - ny]);
  });
  return [...left, ...right];
}

/**
 * @param {object} [pose]
 *   bob, lean  the body, down and forward; puff: 0..1 how much further it has swollen
 *   footN, footF  [x, how far off the ground]; armN, armF: [upper arm, forearm], 0 hanging, positive forward
 *   cap        the line of his nightcap from the crown of his head to its burning end
 *   heat       0..1 how close he is; spark: which flicker of the flame
 */
export function burster(ctx, K, pose) {
  const p = { ...STAND, ...pose };
  const C = K.pal;
  const Ls = K.light.shadowCol;
  const night = K.level.air.glow;
  const lamp = lampColour(p.heat);
  const lit = 0.62 + 0.38 * Math.max(p.heat, night * 0.6);
  const skin = [['mottle', 0.35, 'overlay', 0.45], ['grain', 0.1, 'overlay', 0.2]];
  const grow = 1 + 0.09 * p.puff;

  const hip = (x) => [x, -19 + p.bob];
  const leg = (x, [fx, lift], far) => {
    const h = hip(x);
    const ank = [fx, -3 - lift];
    const knee = ik(h, ank, 8.8, 9, 1);
    seg(ctx, K, h, knee, 4.6, 3.6, mix(C.hose, C.soilDark, 0.2), MAT.wool, { far });
    // a stocking that has given up half way
    seg(ctx, K, knee, ank, 3.0, 2.5, mix(C.linen, C.stoneDark, 0.3), MAT.linen, {
      far,
      on: (len) => { const roll = rrect(-2.1, len * 0.42, 4.2, 1.9, 0.9); paint(ctx, K, roll, { col: C.linen, box: [-2.1, len * 0.42, 2.1, len * 0.42 + 1.9], kind: 'cyl', axis: 'y', tex: MAT.linen, far, ao: 0.6 }); },
    });
    frame(ctx, ank, Math.min(30, lift * 5), () => {
      const shoe = spline([[2.3, -0.6, 0.4], [2.6, 2.9, 0.25], [-6.4, 2.9, 0.25], [-6.8, 1.5], [-3.9, 0.2], [-1.6, -1.2]], true, 0.55);
      paint(ctx, K, shoe, {
        col: C.leatherDark, box: [-6.8, -1.2, 2.6, 2.9], kind: 'cyl', axis: 'x', tex: MAT.leather, far, ao: 0.6, gloss: 0.4,
        over: (c) => { c.fillStyle = far ? darken(C.brass, 0.5) : C.brass; c.fillRect(-3.6, -0.2, 1.7, 1.5); }, // the buckle he was buried in
      });
    });
  };
  const arm = (from, [ua, fa], far) => {
    const u = down(ua + p.lean, 7.6);
    const el = [from[0] + u[0], from[1] + u[1]];
    const w = down(fa + p.lean, 7);
    const wr = [el[0] + w[0], el[1] + w[1]];
    seg(ctx, K, from, el, 6.4, 5.2, C.linen, MAT.linen, { far, detail: (c) => { fold(c, K, [[-2.6, 3], [0, 4.2], [2.6, 3.2]], 0.5, 0.5); } });
    seg(ctx, K, el, wr, 3.0, 2.3, PALLOR, skin, {
      far,
      on: (len) => {
        const cuff = rrect(-2.6, -1.0, 5.2, 2.8, 1.2);
        paint(ctx, K, cuff, { col: C.linen, box: [-2.6, -1, 2.6, 1.8], kind: 'cyl', axis: 'y', tex: MAT.linen, far, ao: 0.6 });
        ctx.save(); // fingers, spread
        ctx.lineCap = 'round'; ctx.lineWidth = 1.0; ctx.strokeStyle = far ? mix(PALLOR, K.light.farCol, 0.45) : K.light.amb ? mix(PALLOR, K.light.amb, 0.5) : PALLOR;
        ctx.beginPath(); for (const a of [-44, -12, 14, 40]) { const d = down(a, 3.2); ctx.moveTo(0, len + 0.6); ctx.lineTo(d[0], len + 0.6 + d[1]); } ctx.stroke();
        ctx.restore();
      },
    });
  };

  const intoTrunk = () => { ctx.save(); ctx.translate(0, p.bob - 19); ctx.rotate(-p.lean * RAD); ctx.translate(0, 19); };
  intoTrunk();
  arm([-3.5, -46], p.armF, 0.8);
  ctx.restore();
  leg(3.2, p.footF, 0.75);
  leg(-2.6, p.footN, 0);

  intoTrunk();
  const seat = spline([[-9.6, -22], [9.4, -22], [10.4, -17], [6.6, -12.4], [2.6, -12.6], [0.2, -14.6], [-2.6, -12.4], [-7, -12.4], [-10.2, -16.6]], true, 0.5);
  paint(ctx, K, seat, { col: mix(C.hose, C.soilDark, 0.35), box: [-10.2, -22, 10.4, -12.4], kind: 'cyl', axis: 'y', tex: MAT.wool, ao: 0.6 });
  // --- the body: one shirt, stretched as far as a shirt goes, with a light on inside it ---
  ctx.save();
  ctx.translate(0, -17); ctx.scale(grow, grow + 0.02 * p.puff); ctx.translate(0, 17);
  const ball = spline([[0, -50.6], [-9.4, -48.4], [-16.2, -40.4], [-19.4, -29.4], [-17.2, -20.4], [-8, -15.6], [4, -15.4], [15.2, -18.6], [19.4, -27.6], [16.8, -39.2], [9.6, -47.8]], true, 0.6);
  const box = [-19.5, -50.7, 19.5, -15];
  paint(ctx, K, ball, {
    col: C.linen, box, kind: 'ball', tex: MAT.linen, ao: 0.6,
    over: (c) => { glow(c, -13, -31, 19, lamp, Math.min(1, lit * 1.25), 'source-over'); glow(c, -14, -40, 6, lighten(lamp, 0.7), 0.9, 'source-over'); glow(c, -12.5, -24.5, 8, lighten(lamp, 0.7), 0.95, 'source-over'); },
  });
  // the waistcoat: a front that will not meet, held by one button
  const near = [[-3.6, -50.4], [-8.0, -45.4], [-11.4, -39.6], [-15.4, -32.4, 0.25], [-12.0, -26.6], [-9.0, -21.6], [-8.6, -13.2, 0.2]];
  const away = [[-6.6, -49.8, 0.3], [-11.8, -45.6], [-15.0, -40.0], [-16.6, -32.4, 0.25], [-17.6, -26.4], [-17.2, -21.4], [-17.0, -15.4, 0.2]];
  // the hem has come undone and hangs in points, front and back
  const back = spline([...near, [-5, -14.6, 0.2], [-1.6, -13.4, 0.2], [2, -15.2, 0.2], [6.4, -13.6, 0.2], [9.6, -16, 0.2], [14.6, -14.9, 0.2], [17, -19.6], [20, -27.8], [17.4, -39.6], [9.8, -48.6, 0.3]], true, 0.55);
  const front = spline([...away, [-18.4, -18.6], [-20.1, -28.8], [-16.9, -40.4], [-9.8, -48.9]], true, 0.55);
  const strain = (c, x, y, list) => { for (const [dx, dy, w] of list) fold(c, K, [[x, y], [x + dx * 0.5, y + dy * 0.36], [x + dx, y + dy]], w, 0.55); };
  const cloth = (P, b, extra) => paint(ctx, K, P, { col: COAT, box: b, kind: 'ball', tex: MAT.wool, texUnit: 1.2, ao: 0.6, castK: 0.7, light: 1.2, ...extra });
  cloth(front, [-20.1, -49.9, -6.6, -15.4], {
    kind: 'soft',
    detail: (c) => { strain(c, -16.2, -32.4, [[-3, -7, 0.4], [-3.4, 5, 0.4]]); },
  });
  cloth(back, [-20, -50.5, 20, -13.2], {
    detail: (c) => {
      strain(c, -15, -32.4, [[13, -8, 0.6], [15, -1, 0.7], [12, 7, 0.6], [8, -13, 0.5]]); // every thread in it pulls toward the button
      fold(c, K, [[14.6, -20], [17, -27], [15.4, -34]], 0.8, 0.5); fold(c, K, [[-4, -17.4], [2, -20.4], [9, -18.4]], 0.7, 0.45);
      // threadbare over the top, muddy at the hem
      c.globalAlpha = 0.5; c.globalCompositeOperation = 'overlay'; c.fillStyle = pattern(c, 'mottle', 0.42, 7, 2); c.fillRect(-20, -51, 41, 39); c.globalCompositeOperation = 'source-over';
      c.globalAlpha = 0.9; c.fillStyle = pattern(c, 'grime', 0.13, 3, 5); c.fillRect(-20, -30, 41, 18); c.globalAlpha = 1;
      const mud = c.createLinearGradient(0, -22, 0, -13); mud.addColorStop(0, rgba(C.soilDark, 0)); mud.addColorStop(1, rgba(C.soilDark, 0.75)); c.fillStyle = mud; c.fillRect(-20, -22, 41, 10);
      // the side seam has gone, and been sewn up with whatever was to hand
      c.strokeStyle = rgba(Ls, 0.8); c.lineWidth = 1.5; c.lineCap = 'round'; const seam = spline([[5, -50], [9.6, -40], [10.4, -29], [7, -14.6]], false, 0.6); c.stroke(seam);
    },
    over: (c) => {
      const seam = spline([[5, -50], [9.6, -40], [10.4, -29], [7, -14.6]], false, 0.6);
      if (p.heat > 0) { // the cloth itself lets the light through now, and his ribs show against it
        glow(c, 0, -31, 32, '#ff6a14', p.heat, 'screen'); glow(c, -5, -31, 26, '#ff8a1e', 0.9 * p.heat, 'screen'); glow(c, -7, -30, 15, lamp, 0.75 * p.heat, 'screen');
        c.save(); c.globalCompositeOperation = 'multiply'; c.strokeStyle = rgba('#7a2413', 0.62 * p.heat); c.lineWidth = 1.3; c.lineCap = 'round'; c.beginPath();
        for (let i = 0; i < 4; i++) { const y = -43 + i * 5.4; c.moveTo(6, y); c.quadraticCurveTo(-2, y + 5.4, -9.4 - i * 0.6, y + 3.2); }
        c.stroke(); c.restore();
      }
      c.save(); c.globalCompositeOperation = 'screen'; c.lineCap = 'round';
      c.strokeStyle = rgba(lamp, 0.22 * lit); c.lineWidth = 5.4; c.stroke(seam); c.lineWidth = 3.2; c.stroke(seam);
      c.strokeStyle = rgba(lighten(lamp, 0.35), lit); c.lineWidth = 0.7 + 0.8 * p.heat; c.stroke(seam);
      c.restore();
      c.strokeStyle = mix(C.linen, Ls, night * 0.35); c.lineWidth = 0.62; c.beginPath();
      for (const [x, y, a] of [[6.8, -46.6, 0.5], [8.6, -42.6, 0.3], [9.9, -38, 0.15], [10.5, -33.2, 0], [10.4, -28.4, -0.1], [9.8, -23.8, -0.2], [8.4, -19, -0.3]]) { const n = Math.cos(a) * 1.9; const m = Math.sin(a) * 1.9; c.moveTo(x - n, y - m - 0.6); c.lineTo(x + n, y + m + 0.6); }
      c.stroke();
    },
  });
  // light spilling out along the edges of the gap
  glow(ctx, -14.5, -39, 6, lamp, 0.5 * lit, 'source-atop'); glow(ctx, -13.5, -24.5, 7.5, lamp, 0.55 * lit, 'source-atop');
  // a leather patch and a scrap of somebody's curtain
  const patch = (x, y, a, w, h, col, tex) => frame(ctx, [x, y], a, () => {
    const P = rrect(-w / 2, -h / 2, w, h, 0.8);
    paint(ctx, K, P, { col, box: [-w / 2, -h / 2, w / 2, h / 2], kind: 'soft', tex, ao: 0.4, castK: 0.4, rimK: 0.4 });
    ctx.strokeStyle = rgba(mix(C.linen, Ls, 0.2), 0.9); ctx.lineWidth = 0.42; ctx.setLineDash([1.1, 0.9]); ctx.strokeRect(-w / 2 + 0.7, -h / 2 + 0.7, w - 1.4, h - 1.4); ctx.setLineDash([]);
  });
  patch(-0.6, -23.4, -9, 9, 7.6, C.leather, MAT.leather);
  patch(14, -36.4, 14, 5, 6, mix(C.brass, C.wood, 0.3), MAT.linen);
  // a watch chain; he is not going to need the time
  ctx.save(); ctx.strokeStyle = mix(C.brass, Ls, night * 0.4); ctx.lineWidth = 0.75; ctx.setLineDash([1.0, 0.45]); ctx.beginPath(); ctx.moveTo(-14.6, -31.6); ctx.quadraticCurveTo(-8, -26.6, -2.4, -32.8); ctx.stroke(); ctx.restore();
  if (p.puff < 1) { // the last button
    const b = ellipse(-15.6, -32.4, 1.75, 1.9);
    paint(ctx, K, b, { col: C.brass, box: [-17.4, -34.3, -13.8, -30.5], kind: 'ball', gloss: 1.2, ao: 0.6, light: 1.6 });
  }
  ctx.restore();

  // --- the head, wedged into what is left of his collar ---
  ctx.save();
  ctx.translate(0, -16.5 * (grow - 1) * 2);
  const collar = spline([[-12.6, -48.4], [-8, -51.6], [0, -51.8], [5.6, -48.8], [0, -46.6], [-8, -46.4]], true, 0.6);
  paint(ctx, K, collar, { col: C.linen, box: [-12.6, -51.8, 5.6, -46.4], kind: 'cyl', axis: 'x', tex: MAT.linen, ao: 0.6 });
  const face = spline([[-9.8, -60], [-11.0, -57.4], [-12.9, -55.4, 0.35], [-11.6, -54.2, 0.35], [-11.6, -51.6], [-9, -48.9], [-3.6, -48.2], [1.0, -50.6], [2.4, -55.2], [0.4, -60.4], [-5, -62.4]], true, 0.6);
  paint(ctx, K, face, { col: PALLOR, box: [-12.9, -62.4, 2.4, -48.2], kind: 'ball', tex: skin, ao: 0.6, detail: (c) => { c.fillStyle = rgba('#7c6f86', 0.5); c.beginPath(); c.ellipse(-8.1, -56.4, 2.7, 2.3, 0, 0, Math.PI * 2); c.fill(); } });
  const ear = ellipse(0.2, -55.2, 1.2, 1.8, 0.2);
  paint(ctx, K, ear, { col: PALLOR, box: [-1, -57, 1.4, -53.4], kind: 'ball', tex: skin, ao: 0.7 });
  // cheeks: he is holding his breath, for everybody's sake
  const cheek = ellipse(-6.2, -52.0, 4.7, 3.3, -0.16);
  paint(ctx, K, cheek, { col: mix(PALLOR, '#c07f6c', 0.3), box: [-10.9, -55.4, -1.5, -48.6], kind: 'ball', tex: skin, ao: 0.1, light: 1.0, shade: 0.55, castK: 0.35, rim: false, bounce: false });
  const bung = spline([[-10.6, -53.6, 0.25], [-15.4, -54.5, 0.25], [-15.9, -50.6, 0.25], [-10.8, -50.9, 0.25]], true, 0.4);
  paint(ctx, K, bung, { col: CORK, box: [-15.9, -54.5, -10.6, -50.6], kind: 'cyl', axis: 'x', tex: [['pits', 0.09, 'multiply', 0.8], ['mottle', 0.2, 'overlay', 0.5]], ao: 0.6, light: 1.3 });
  // the eye, which knows: bagged below, lidded above, and turned up toward the flame
  ctx.save();
  ctx.fillStyle = rgba('#5d4a5e', 0.55); ctx.beginPath(); ctx.ellipse(-8.5, -56.3, 2.3, 1.9, 0.1, 0, Math.PI * 2); ctx.fill();
  const open = 0.95 + 0.6 * p.heat;
  const eye = ellipse(-8.8, -56.6, 1.45, open, 0.05);
  ctx.fillStyle = K.light.amb ? '#c4c4cc' : '#e2dcc8'; ctx.fill(eye); ctx.clip(eye);
  ctx.fillStyle = '#231a1e'; ctx.beginPath(); ctx.arc(-9.0, -57.0 - 0.3 * p.heat, 0.78, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.save(); ctx.lineCap = 'round';
  ctx.strokeStyle = rgba('#3a2b30', 0.85); ctx.lineWidth = 0.5; ctx.beginPath(); ctx.moveTo(-10.4, -57.0); ctx.quadraticCurveTo(-9, -58.0 - open * 0.45, -7.2, -56.9); ctx.stroke();
  ctx.strokeStyle = rgba('#6f5f5a', 0.9); ctx.lineWidth = 0.75; ctx.beginPath(); ctx.moveTo(-11.0, -58.5 - 0.5 * p.heat); ctx.quadraticCurveTo(-9.4, -59.9 - 0.8 * p.heat, -7.0, -58.9 - 0.2 * p.heat); ctx.stroke();
  ctx.restore();

  // --- the nightcap he was laid out in, and the end of it, which is alight ---
  const line = [[-3.8, -58.6], [-4, -61.6], ...p.cap];
  const pts = tube(line, 13.4, 1.8);
  const cb = boxOf(pts, 1);
  const cap = spline(pts, true, 0.55);
  paint(ctx, K, cap, {
    col: mix(C.linen, C.stoneDark, 0.22), box: cb, kind: 'soft', tex: MAT.linen, ao: 0.6,
    detail: (c) => { // mattress ticking: thin stripes the length of it, faded, and singed toward the end
      c.lineWidth = 0.62; c.strokeStyle = rgba(mix(C.woolRed, C.plum, 0.3), 0.6);
      for (const t of [-0.72, -0.36, 0, 0.36, 0.72]) {
        const [l, r] = [pts.slice(0, line.length), pts.slice(line.length).reverse()];
        c.stroke(spline(l.map((q, i) => [q[0] + ((r[i][0] - q[0]) * (t + 1)) / 2, q[1] + ((r[i][1] - q[1]) * (t + 1)) / 2]), false, 0.55));
      }
      const [tx, ty] = line[line.length - 1];
      glow(c, tx, ty, 8, '#2a1a14', 0.9, 'source-over');
      c.globalAlpha = 0.5; c.fillStyle = pattern(c, 'grime', 0.12, 2, 9); c.fillRect(cb[0], cb[1], cb[2] - cb[0], cb[3] - cb[1]); c.globalAlpha = 1;
    },
  });
  const band = spline([[-11.2, -59.6, 0.3], [-4, -61.6], [2.6, -58.8, 0.3], [2.8, -56.8, 0.3], [-4, -59.2], [-11.4, -57.8, 0.3]], true, 0.5);
  paint(ctx, K, band, { col: C.linen, box: [-11.4, -61.6, 2.8, -56.8], kind: 'cyl', axis: 'x', tex: MAT.linen, ao: 0.6 });
  const [ex, ey] = line[line.length - 1];
  const bob = ellipse(ex, ey, 2.1, 2.1);
  paint(ctx, K, bob, { col: '#3b2a26', box: [ex - 2.1, ey - 2.1, ex + 2.1, ey + 2.1], kind: 'ball', tex: MAT.wool, ao: 0.4, rim: false, over: (c) => { glow(c, ex, ey, 2.6, '#ff8a34', 1, 'source-over'); } });
  wickFlame(ctx, ex, ey - 0.6, 1 + 0.5 * p.heat, p.spark);
  ctx.restore();

  arm([4.6, -45.2 - 3 * p.puff], p.armN, 0);
  ctx.restore();
}

/** A small flame standing on (x, y): it burns upright whatever it is tied to. */
function wickFlame(ctx, x, y, k, v) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  glow(ctx, 0, -2.5, 8.5, '#ffb04a', 0.6, 'source-over');
  const lick = (v - 1) * 0.9;
  const flame = (w, h, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, 0.8); ctx.bezierCurveTo(-w, 0.4, -w * 0.9, -h * 0.45, lick, -h); ctx.bezierCurveTo(w * 0.7, -h * 0.5, w, 0.3, 0, 0.8); ctx.fill(); };
  flame(2.7, 7.6 + (v % 2), '#f08a2c');
  flame(1.8, 5.4, '#ffd667');
  flame(1.0, 3.2, '#fff6d8');
  ctx.restore();
}
