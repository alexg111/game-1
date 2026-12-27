// An assembly forge: a brick oven that bakes staff. The metal goes in at the top, there is some banging, and a footman walks out of the
// door. The middle of its foot is at (0, 0); it is about 116 wide and 100 high, chimney and all.

import { chipped, ENAMEL } from './footman.js';
import { darken, lighten, mix, rgba } from './color.js';
import { ellipse, fold, glow, paint, poly, rrect, spline, strand } from './paint.js';
import { hour, signpost } from './props.js';
import { rng } from './rand.js';
import { MAT, pattern } from './tex.js';

const TAU = Math.PI * 2;
const FONT = "Grandstander, 'Trebuchet MS', sans-serif";
/** The middle of its mouth: where the fire is, and whoever is next. */
export const MOUTH = Object.freeze([-6, -24]);
const RED = '#8a5140';

/** Brickwork over whatever is being painted: for a `detail`. */
function courses(c, K, r, x0, y0, x1, y1, h = 6.4, w = 13) {
  let row = 0;
  for (let y = y1; y > y0 - h; y -= h, row++) {
    for (let x = x0 - (row % 2 ? w / 2 : 0); x < x1; x += w) { const v = r(); c.fillStyle = v < 0.5 ? rgba(K.light.shadowCol, v * 0.5) : rgba(K.light.keyCol, (v - 0.5) * 0.36); c.fillRect(x, y - h, w - 1, h - 1); }
    c.strokeStyle = rgba(K.light.shadowCol, 0.5); c.lineWidth = 0.8; c.beginPath(); c.moveTo(x0, y); c.lineTo(x1, y);
    for (let x = x0 - (row % 2 ? w / 2 : 0); x < x1; x += w) { c.moveTo(x, y); c.lineTo(x, y - h); }
    c.stroke();
  }
}

/**
 * @param {number} stage 0 to 2: how far it has been knocked about
 * @param {string} word  what it says over the door
 */
export function forge(ctx, K, stage, word) {
  const C = K.pal;
  const Ls = K.light.shadowCol;
  const r = rng(410 + stage);
  const { fire = '#ff8a3c', hot = '#ffd27a' } = K.level.works || {};
  // the chimney, and the hopper that the metal goes into
  ctx.save(); ctx.translate(35, -64); ctx.rotate([0, 0.05, 0.2][stage]);
  paint(ctx, K, rrect(-9, -40, 18, 46, 1), { col: RED, box: [-9, -40, 9, 6], kind: 'cyl', axis: 'y', tex: MAT.stone, texUnit: 0.6, ao: 0.6, detail: (c) => courses(c, K, r, -9, -40, 9, 6, 6, 9) });
  paint(ctx, K, rrect(-11, -43, 22, 6, 1), { col: lighten(RED, 0.06), box: [-11, -43, 11, -37], kind: 'cyl', axis: 'y', tex: MAT.stone, texUnit: 0.6, ao: 0.5 });
  ctx.restore();
  paint(ctx, K, poly([[-44, -92 + stage * 5], [-12, -94 + stage * 3], [-20, -66], [-36, -66]]), { col: C.iron, box: [-44, -94, -12, -66], kind: 'cyl', axis: 'y', tex: MAT.iron, texUnit: 1.4, gloss: 0.7, ao: 0.6, detail: (c) => chipped(c, K, -46, -96, 36, 32, 4, 1) });
  for (const [x, y, a, col] of [[-37, -94, 0.3, C.brass], [-28, -97, -0.4, C.tin], [-19, -95, 0.7, C.copper]]) { ctx.save(); ctx.translate(x, y + stage * 4); ctx.rotate(a); paint(ctx, K, rrect(-5, -3, 10, 6, 1), { col, box: [-5, -3, 5, 3], kind: 'soft', gloss: 0.9, tex: MAT.iron, ao: 0.4 }); ctx.restore(); }
  // the oven
  const top = -70 + stage * 3;
  const body = spline([[-55, 3, 0.1], [-55, -34], [-46, top + 8], [-20, top], [22, top - 1], [46, top + 9], [55, -34], [55, 3, 0.1]], true, 0.5);
  paint(ctx, K, body, {
    col: RED, box: [-55, -72, 55, 3], kind: 'ball', tex: MAT.stone, texUnit: 0.8, ao: 0.65, light: 1.15,
    detail: (c) => {
      courses(c, K, r, -56, -74, 56, 3);
      c.globalAlpha = 0.65; c.fillStyle = pattern(c, 'grime', 0.5, stage * 9, 4); c.fillRect(-56, -74, 112, 78); c.globalAlpha = 1;
      const soot = c.createRadialGradient(MOUTH[0], -40, 10, MOUTH[0], -40, 46); soot.addColorStop(0, rgba('#120c0c', 0.85)); soot.addColorStop(1, rgba('#120c0c', 0)); c.fillStyle = soot; c.fillRect(-56, -90, 112, 94);
      if (stage) { c.strokeStyle = '#150c0c'; c.lineWidth = 2; c.lineJoin = 'miter'; for (const pts of [[[30, -70], [34, -56], [28, -46], [37, -32], [32, -20]], ...(stage > 1 ? [[[-46, -60], [-40, -48], [-47, -36], [-39, -20], [-44, -6]], [[8, -72], [12, -62], [4, -56]]] : [])]) { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); } }
    },
  });
  if (stage) for (const [x, y] of stage > 1 ? [[36, -40], [44, -26], [-48, -30], [20, -66]] : [[38, -36]]) { ctx.fillStyle = '#1a0f0e'; ctx.fillRect(x - 6, y - 3, 12, 6); glow(ctx, x, y, 9, fire, 0.8); }
  // the mouth, and what is keeping warm in it
  const hole = spline([[-31, 2, 0.1], [-31, -26], [-24, -44], [MOUTH[0], -51], [12, -44], [19, -26], [19, 2, 0.1]], true, 0.6);
  ctx.save(); ctx.fillStyle = '#1c0b08'; ctx.fill(hole); ctx.clip(hole);
  const g = ctx.createRadialGradient(MOUTH[0], -8, 2, MOUTH[0], -14, 42);
  g.addColorStop(0, hot); g.addColorStop(0.28, fire); g.addColorStop(0.7, rgba('#8a2a14', 0.9)); g.addColorStop(1, rgba('#2a0d0a', 0));
  ctx.globalAlpha = [1, 0.85, 0.6][stage]; ctx.fillStyle = g; ctx.fillRect(-34, -54, 56, 58); ctx.globalAlpha = 1;
  // three heads on hooks, not yet given anything to think about
  ctx.strokeStyle = '#1a1216'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-32, -42); ctx.lineTo(20, -42); ctx.stroke();
  for (const [x, i] of [[-21, 0], [-6, 1], [9, 2]]) { if (i === 1 && stage === 2) continue; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, -42); ctx.lineTo(x, -36); ctx.stroke(); ctx.fillStyle = mix('#33160f', ENAMEL, 0.22); ctx.beginPath(); ctx.ellipse(x, -31, 4.4, 5.6, 0, 0, TAU); ctx.fill(); ctx.fillStyle = rgba(hot, 0.35); ctx.beginPath(); ctx.ellipse(x, -28, 3.6, 2.6, 0, 0, TAU); ctx.fill(); }
  ctx.restore();
  ctx.save(); ctx.lineJoin = 'round'; ctx.strokeStyle = hour(K, darken(RED, 0.28)); ctx.lineWidth = 6; ctx.stroke(spline([[-34, 2, 0.1], [-34, -26], [-26, -46], [MOUTH[0], -54], [14, -46], [22, -26], [22, 2, 0.1]], false, 0.6)); ctx.strokeStyle = rgba(hot, 0.55); ctx.lineWidth = 1.4; ctx.stroke(hole); ctx.restore();
  // the way out: rollers, and a footprint
  paint(ctx, K, poly([[-28, 0], [16, 0], [22, 8], [-36, 8]]), { col: C.ironDark, box: [-36, 0, 22, 8], kind: 'flat', face: [0, -1], tex: MAT.iron, ao: 0.4, rim: false, detail: (c) => { c.fillStyle = rgba(C.tin, 0.8); for (let x = -32; x < 20; x += 6) c.fillRect(x, 0, 3, 9); const l = c.createLinearGradient(0, 0, 0, 8); l.addColorStop(0, rgba(fire, 0.75)); l.addColorStop(1, rgba(fire, 0)); c.fillStyle = l; c.fillRect(-36, 0, 60, 8); } });
  // what it says over the door
  ctx.save(); ctx.translate(MOUTH[0], -60 + stage * 4); ctx.rotate([-0.015, 0.08, 0.27][stage]);
  paint(ctx, K, rrect(-36, -8, 72, 16, 3), {
    col: '#2f4f63', box: [-36, -8, 36, 8], kind: 'soft', tex: MAT.tin, texUnit: 1.4, gloss: 0.7, ao: 0.5, light: 1.2,
    detail: (c) => { c.strokeStyle = lighten(C.brass, 0.1); c.lineWidth = 1.2; c.strokeRect(-33.6, -5.8, 67.2, 11.6); c.font = `900 11.5px ${FONT}`; c.textAlign = 'center'; c.fillStyle = '#f3ead2'; c.fillText(word, 0, 4.1); chipped(c, K, -37, -9, 74, 18, 3 + stage, 0.7); },
  });
  ctx.restore();
  // a gauge, which is happy
  paint(ctx, K, ellipse(40, -44, 6.4, 6.4), { col: '#efe6cf', box: [33.6, -50.4, 46.4, -37.6], kind: 'ball', ao: 0.4, light: 1.2, shade: 0.6, detail: (c) => { c.fillStyle = rgba(C.tomato, 0.9); c.beginPath(); c.moveTo(40, -44); c.arc(40, -44, 5.4, -0.9, 0.4); c.fill(); } });
  ctx.save(); ctx.strokeStyle = C.brass; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(40, -44, 6.4, 0, TAU); ctx.stroke(); const a = [-0.2, -1.6, 2.4][stage]; ctx.strokeStyle = '#241f28'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(40, -44); ctx.lineTo(40 + Math.cos(a) * 4.8, -44 + Math.sin(a) * 4.8); ctx.stroke(); ctx.restore();
}

/** Closed: cold, and somebody has hung the sign on it. One glove did not get out. */
export function forgeOut(ctx, K) {
  const C = K.pal;
  const r = rng(431);
  paint(ctx, K, spline([[-56, 3, 0.1], [-55, -18], [-46, -34], [-30, -30, 0.2], [-22, -44, 0.2], [-2, -38], [10, -46, 0.2], [26, -34], [44, -38, 0.2], [54, -16], [56, 3, 0.1]], true, 0.4), { col: darken(RED, 0.18), box: [-56, -46, 56, 3], kind: 'ball', tex: MAT.stone, texUnit: 0.8, ao: 0.7, detail: (c) => { courses(c, K, r, -57, -48, 57, 3); c.globalAlpha = 0.8; c.fillStyle = pattern(c, 'grime', 0.5, 3, 4); c.fillRect(-57, -48, 114, 52); c.globalAlpha = 1; } });
  ctx.fillStyle = '#0d0909'; ctx.fill(spline([[-28, 2, 0.1], [-28, -16], [-18, -26], [-4, -28], [8, -24], [16, -14], [16, 2, 0.1]], true, 0.6));
  for (const [x, y, a] of [[-44, 0, 0.3], [-14, 1, -0.2], [28, 0, 0.5], [46, 1, -0.4], [6, -2, 0.9]]) { ctx.save(); ctx.translate(x, y - 3); ctx.rotate(a); paint(ctx, K, rrect(-6.5, -3.4, 13, 6.8, 0.8), { col: RED, box: [-6.5, -3.4, 6.5, 3.4], kind: 'soft', tex: MAT.stone, texUnit: 0.6, ao: 0.6 }); ctx.restore(); }
  paint(ctx, K, spline([[18, 1, 0.3], [17, -4], [21, -8], [27, -7], [29, -2], [27, 1, 0.3]], true, 0.6), { col: '#f4eee0', box: [17, -8, 29, 1], kind: 'ball', tex: MAT.linen, ao: 0.6 });
  fold(ctx, K, [[21, -7], [22, -2]], 0.6, 0.5);
  strand(ctx, K, spline([[-52, -20], [-58, -40], [-50, -56]], false, 0.6), C.iron, 3, { dark: C.ironDark });
  ctx.save(); ctx.translate(-8, -12); signpost(ctx, K, ['OUT OF', 'ORDER'], { h: 40, bw: 27, px: 10.5, tilt: -0.06 }); ctx.restore();
}
