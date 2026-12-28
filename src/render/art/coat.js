// An ordinary gentleman: three gobs, one coat. FACING LEFT, feet on (0, 0), about 104 units to the top of the hat. The one on top has the face
// and the hat; the one in the middle has the arms, and would like to see out; the one at the bottom has the feet. They do not agree about
// which way to lean: `lean` is the bottom one's, `mid` and `top` are added on the way up. Degrees as in gob.js.

import { darken, lighten, mix, rgba } from './color.js';
import { foot, hand, head, PELT, SKIN, umbrella } from './gob.js';
import { ellipse, fold, paint, rrect, spline } from './paint.js';
import { RAD, frame, seg } from './parts.js';
import { MAT, pattern } from './tex.js';

const TAU = Math.PI * 2;
const CLOTH = '#6b6352';
const down = (a, len) => [-Math.sin(a * RAD) * len, Math.cos(a * RAD) * len];
const up = (a, len) => [-Math.sin(a * RAD) * len, -Math.cos(a * RAD) * len];
const add = (p, q) => [p[0] + q[0], p[1] + q[1]];

/** A bowler, a size too small, in the head's frame. */
function bowler(ctx, K) {
  ctx.save(); ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = rgba(K.light.shadowCol, 0.42); ctx.fillRect(-9, -5.4, 17, 1.3); ctx.restore();
  paint(ctx, K, spline([[-6, -6.4, 0.2], [-6, -11.4], [-2.6, -15], [2.8, -15], [6.4, -11.4], [6.4, -6.2, 0.2]], true, 0.6), { col: '#3a3638', box: [-6.2, -15.2, 6.6, -6.2], kind: 'ball', tex: MAT.wool, ao: 0.6, light: 1.3, detail: (c) => { c.fillStyle = '#1f1c20'; c.fillRect(-7, -8.6, 14, 2.2); } });
  paint(ctx, K, spline([[-9.6, -7.2, 0.4], [-6, -6.4], [0, -5.8], [6.4, -6.2], [10, -7.4, 0.4], [8.4, -5], [0, -4], [-8, -4.8]], true, 0.6), { col: '#3a3638', box: [-9.6, -7.4, 10, -4], kind: 'cyl', axis: 'x', tex: MAT.wool, ao: 0.5, light: 1.3 });
}
/** A false moustache, not on straight. */
function moustache(ctx, K) {
  frame(ctx, [-8, 3], 8, () => paint(ctx, K, spline([[0, -1.1], [3.4, -0.6], [7, -2.2, 0.3], [4.4, 1.7], [0.4, 1.1], [-3.4, 1.8], [-5, -0.8, 0.3], [-2.6, -0.4]], true, 0.6), { col: '#5a3a22', box: [-5, -2.2, 7, 1.8], kind: 'cyl', axis: 'x', tex: MAT.wool, ao: 0.5, light: 1.2 }));
}
const nose = (ctx, K, x, y, r) => paint(ctx, K, ellipse(x, y, r, r * 0.86, -0.1), { col: mix(PELT, '#c78672', 0.65), box: [x - r, y - r, x + r, y + r], kind: 'ball', tex: SKIN, ao: 0.4, light: 1.3, gloss: 0.4 });

export function coat(ctx, K, p) {
  const hips = [p.x || 0, -14 - (p.bob || 0)];
  const lean = p.lean || 0;
  const midA = lean + (p.mid || 0);
  const topA = midA + (p.top || 0);
  const waist = add(hips, up(lean, 24));
  const neck = add(waist, up(midA, 30));
  const fwd = [-Math.cos(midA * RAD), Math.sin(midA * RAD)];
  const sh = add(waist, up(midA, 24));
  // the feet: all that anybody would notice, if they looked down
  for (const [[x, lift], far] of [[p.footF, 0.7], [p.footN, 0]]) {
    const at = [x, -lift];
    seg(ctx, K, [hips[0] + (far ? 2 : -2), hips[1] + 2], [at[0], at[1] - 3], 5, 3.4, PELT, SKIN, { far });
    frame(ctx, [at[0], at[1] - 2.7], lift * -3, () => foot(ctx, K, { skin: PELT, far, sock: far ? '#a8493a' : null }));
  }
  const arm = (root, a, far, fist) => {
    const elb = add(root, down(a[0], 13)); const wr = add(elb, down(a[1], 13));
    seg(ctx, K, root, elb, 9, 7.6, CLOTH, MAT.wool, { far, detail: (c) => fold(c, K, [[-3, 9], [0, 11], [3, 9.6]], 0.5, 0.5) });
    seg(ctx, K, elb, wr, 7.4, 7, CLOTH, MAT.wool, { far, on: (len) => {
      frame(ctx, [0, len + 1.6], 0, () => hand(ctx, K, { skin: PELT, far, fist }));
      paint(ctx, K, rrect(-4.2, len - 3, 8.4, 5, 1.4), { col: darken(CLOTH, 0.12), box: [-4.2, len - 3, 4.2, len + 2], kind: 'cyl', axis: 'y', tex: MAT.wool, far, ao: 0.6 }); // the cuff, which is where the hand starts
    } });
    return add(wr, down(a[1], 4.6));
  };
  arm([sh[0] + 3, sh[1]], p.armF, 0.7, false);
  // the coat: it buttons where one of them stops and the next one starts, and bulges where they do
  const at = (base, a, x, y) => add(base, [Math.cos(a * RAD) * x + Math.sin(a * RAD) * y, -Math.sin(a * RAD) * x + Math.cos(a * RAD) * y]);
  const L = (x, y) => at(hips, lean, x, y);
  const M = (x, y) => at(waist, midA, x, y);
  const s = p.sway || 0;
  const P = spline([M(-4, -31), M(-10, -26), M(-13, -16), M(-10.6, -4), L(-13.4, -16), L(-14.4, -4), [...L(-15 + s, 7), 0.3], [...L(-4 + s, 8.6), 0.3], [...L(13 + s * 1.4, 7.4), 0.3], L(12.6, -6), L(10, -20), M(10.6, -10), M(10.4, -24), M(4.6, -31)], true, 0.6);
  const box = [Math.min(hips[0], neck[0]) - 22, neck[1] - 6, Math.max(hips[0], neck[0]) + 24, hips[1] + 12];
  paint(ctx, K, P, {
    col: CLOTH, box, kind: 'cyl', axis: 'y', tex: MAT.wool, ao: 0.65, light: 1.1,
    detail: (c) => {
      c.save(); c.globalAlpha = 0.28; c.strokeStyle = '#c0a878'; c.lineWidth = 0.7; for (let x = -40; x < 40; x += 5.4) { c.beginPath(); c.moveTo(neck[0] + x, neck[1] - 4); c.lineTo(hips[0] + x, hips[1] + 12); c.stroke(); } for (let y = -80; y < 6; y += 5.4) { c.beginPath(); c.moveTo(-40, y); c.lineTo(40, y); c.stroke(); } c.restore(); // a check
      fold(c, K, [M(-9, -5), M(0, -1), M(9, -5)], 1.1, 0.7); fold(c, K, [M(-8, -1), M(1, 2.6), M(9, -1)], 0.8, 0.5); // somebody's feet, on somebody's shoulders
      fold(c, K, [L(-9, -12), L(-10, -2), L(-11 + s, 8)], 0.8, 0.5); fold(c, K, [L(5, -14), L(6, -2), L(7 + s, 8)], 0.8, 0.5); fold(c, K, [M(4, -24), M(6, -14), M(5, -6)], 0.7, 0.4);
      c.strokeStyle = rgba(K.light.shadowCol, 0.65); c.lineWidth = 0.8; c.beginPath(); c.moveTo(...M(-5, -30)); c.quadraticCurveTo(...M(-8, -14), ...M(-5.6, -1)); c.quadraticCurveTo(...L(-8, -12), ...L(-6.4 + s, 9)); c.stroke(); // where it does up
      const mud = c.createLinearGradient(0, hips[1] - 2, 0, hips[1] + 8); mud.addColorStop(0, rgba(K.pal.soilDark, 0)); mud.addColorStop(1, rgba(K.pal.soilDark, 0.75)); c.fillStyle = mud; c.fillRect(box[0], hips[1] - 2, box[2] - box[0], 14);
      c.globalAlpha = 0.5; c.fillStyle = pattern(c, 'grime', 0.13, 7, 4); c.fillRect(box[0], box[1], box[2] - box[0], box[3] - box[1]); c.globalAlpha = 1;
      // the middle one, seeing out
      const [ex, ey] = M(-8.6, -11);
      c.fillStyle = '#17110f'; c.beginPath(); c.ellipse(ex, ey, 3.4, 4.6, -midA * RAD, 0, TAU); c.fill();
      for (const dx of [-1.3, 1.5]) { c.fillStyle = '#e6c97a'; c.beginPath(); c.ellipse(ex + dx, ey - 1, 1.05, p.peep === 0 ? 0.2 : 1.05, 0, 0, TAU); c.fill(); if (p.peep !== 0) { c.fillStyle = '#17110f'; c.beginPath(); c.arc(ex + dx - 0.35, ey - 1, 0.45, 0, TAU); c.fill(); } }
    },
  });
  nose(ctx, K, ...M(-11.4, -9), 2.2);
  for (const [x, y] of [M(-6.8, -22), M(-7.6, -3), L(-8.2, -9), L(-7.6 + s * 0.4, 1)]) paint(ctx, K, ellipse(x, y, 1.35, 1.35), { col: '#2c2622', box: [x - 1.4, y - 1.4, x + 1.4, y + 1.4], kind: 'ball', gloss: 0.7, ao: 0.4, light: 1.4 });
  // the top one, in the collar
  frame(ctx, add(neck, up(topA, 8)), -topA - (p.head || 0), () => head(ctx, K, { jaw: p.jaw, ears: p.ears ?? 4, look: p.look }, { skin: PELT, seed: 5, hat: bowler, face: moustache }));
  frame(ctx, neck, -(midA + topA) / 2, () => paint(ctx, K, spline([[-8.4, 3.4, 0.3], [-9.4, -2.4, 0.3], [-4, 1.4], [3.4, 1], [8.6, -4, 0.3], [9, 3, 0.3], [0, 6.4]], true, 0.5), { col: lighten(darken(CLOTH, 0.1), 0.04), box: [-9.4, -4, 9, 6.4], kind: 'cyl', axis: 'x', tex: MAT.wool, ao: 0.6 })); // collar up: it is that sort of day
  const root = [sh[0] - fwd[0] * 3, sh[1] + 1.6];
  const elb = add(root, down(p.armN[0], 13)); const wr = add(elb, down(p.armN[1], 13));
  frame(ctx, add(wr, down(p.armN[1], 4.6)), p.armN[1] + 180 + (p.tool || 0), () => { ctx.scale(1.4, 1.4); umbrella(ctx, K); });
  arm(root, p.armN, 0, true);
}
