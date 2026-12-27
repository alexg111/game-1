// The furniture mover: the largest of the Warren-folk who still does any work, with somebody's wardrobe. It is on his back when he
// walks and in front of him when he does not mean to stop. Drawn FACING LEFT, feet on (0, 0), about 180 units to the top of the
// wardrobe, 140 to the top of his cap.

import { darken, lighten, mix, rgba } from './color.js';
import { foot, head, PELT, SKIN } from './gob.js';
import { boxOf, ellipse, fold, paint, poly, rrect, spline, strand } from './paint.js';
import { RAD, frame, ik, seg } from './parts.js';
import { MAT, pattern } from './tex.js';

const TAU = Math.PI * 2;
const FONT = "Grandstander, 'Trebuchet MS', sans-serif";
const HIPS = [2, -46];
const COAT = '#8a6d49';

/** Standing about, wardrobe up: what a pose leaves out, it takes from here. `ward`: [x, y, degrees] of the middle of it. */
const STAND = {
  x: 0, bob: 0, lean: 18, footN: [-16, 0], footF: [20, 0], ward: [38, -112, 12], front: false,
  handN: [20, -62], handF: [40, -56], head: [6, 0], jaw: 6, sway: 0, ears: 14,
};

/** Is what is being painted going to be seen the other way round? Then the lettering has to be turned back. */
export const mirrored = (ctx) => { const m = ctx.getTransform(); return m.a * m.d - m.b * m.c < 0; };

/** A wardrobe about 66 by 118, its middle at (0, 0). One door does not shut, because there is somebody in it. */
function wardrobe(ctx, K, flip) {
  const C = K.pal;
  const wood = '#7a4b30';
  const Ls = K.light.shadowCol;
  for (const x of [-27, 20]) paint(ctx, K, rrect(x, 56, 8, 7, 2), { col: darken(wood, 0.25), box: [x, 56, x + 8, 63], kind: 'cyl', axis: 'y', tex: MAT.wood, ao: 0.5 });
  paint(ctx, K, rrect(-33, -56, 66, 114, 2), {
    col: wood, box: [-33, -56, 33, 58], kind: 'soft', tex: MAT.wood, texUnit: 1.8, ao: 0.6, light: 1.1, gloss: 0.3,
    detail: (c) => {
      const door = (x, w) => { c.strokeStyle = rgba(Ls, 0.75); c.lineWidth = 1.6; c.strokeRect(x, -50, w, 78); c.strokeStyle = rgba(K.light.keyCol, 0.35); c.lineWidth = 1; c.strokeRect(x + 1.8, -48.4, w - 3.4, 75); c.strokeStyle = rgba(Ls, 0.55); c.lineWidth = 1.2; c.beginPath(); c.roundRect(x + 6, -43, w - 12, 34, 9); c.roundRect(x + 6, -4, w - 12, 27, 4); c.stroke(); };
      door(-29.5, 28.5); door(1, 28.5);
      c.strokeStyle = rgba(Ls, 0.75); c.lineWidth = 1.6; c.strokeRect(-29.5, 33, 59, 20); // the drawer
      c.fillStyle = '#0d080c'; c.beginPath(); c.moveTo(-1.6, -50); c.lineTo(3.4, -50); c.lineTo(4.4, 28); c.lineTo(-1.6, 28); c.closePath(); c.fill(); // ajar
      c.globalAlpha = 0.65; c.fillStyle = pattern(c, 'grime', 0.5, 4, 9); c.fillRect(-34, -58, 68, 118); c.globalAlpha = 1;
      c.strokeStyle = rgba(lighten(wood, 0.4), 0.7); c.lineWidth = 0.9; c.beginPath(); for (const [x, y, l] of [[-24, 8, 14], [12, -30, 18], [16, 42, 9]]) { c.moveTo(x, y); c.lineTo(x + l, y + l * 0.35); } c.stroke(); // it has met some doorways
    },
    over: (c) => {
      for (const y of [-24, -20.4]) { c.fillStyle = '#f0d488'; c.beginPath(); c.ellipse(y === -24 ? 0.4 : 2.6, -22, 0.95, 1.2, 0, 0, TAU); c.fill(); c.fillStyle = '#1a1216'; c.beginPath(); c.arc(y === -24 ? 0.2 : 2.4, -21.8, 0.45, 0, TAU); c.fill(); }
      c.fillStyle = C.brass; for (const [x, y] of [[-6, -12], [8, -12], [-14, 43], [14, 43]]) { c.beginPath(); c.arc(x, y, 1.9, 0, TAU); c.fill(); }
    },
  });
  paint(ctx, K, poly([[-37, -63], [37, -63], [34, -55], [-34, -55]]), { col: lighten(wood, 0.05), box: [-37, -63, 37, -55], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, texUnit: 1.8, ao: 0.5, light: 1.2 }); // cornice
  // a sleeve that got out
  paint(ctx, K, spline([[2, 4, 0.3], [9, 7], [12, 20], [10, 31, 0.3], [3.6, 30, 0.3], [4.6, 18], [1.6, 11, 0.3]], true, 0.6), { col: '#5c7fa0', box: [1.6, 4, 12.2, 31], kind: 'cyl', axis: 'y', tex: MAT.linen, texUnit: 1.6, ao: 0.5, detail: (c) => fold(c, K, [[5, 8], [8, 16], [7, 28]], 0.8, 0.5) });
  // the label, which is right about itself
  frame(ctx, [-15, -27], -176, () => {
    paint(ctx, K, rrect(-11, -8, 22, 16, 1), { col: C.paper, box: [-11, -8, 11, 8], kind: 'flat', face: [-0.4, -0.4], tex: MAT.linen, ao: 0.3, rim: false });
    ctx.save(); if (flip) ctx.scale(-1, 1); ctx.fillStyle = mix(C.tomato, C.ink, 0.15); ctx.textAlign = 'center'; ctx.font = `900 6.4px ${FONT}`; ctx.fillText('THIS', 0, -1.4); ctx.fillText('WAY UP', 0, 5); ctx.restore();
  });
}

/** A fist or an open hand, for somebody this size, at (0, 0) with the fingers along +y. */
export function bigHand(ctx, K, far, s = 1) {
  ctx.save(); ctx.scale(s, s);
  paint(ctx, K, spline([[-7, -3], [-8.6, 4], [-6, 11.4], [6, 11.6], [8.6, 4], [7, -3]], true, 0.6), { col: PELT, box: [-8.6, -3, 8.6, 11.6], kind: 'ball', tex: SKIN, texUnit: 2.4, far, ao: 0.65, detail: (c) => { for (const x of [-4, -0.2, 3.8]) fold(c, K, [[x, 4], [x, 12]], 0.9, 0.6); } });
  for (const x of [-5.4, -1.8, 1.8, 5.4]) paint(ctx, K, poly([[x - 1.6, 10], [x + 1.6, 10], [x + 0.9, 14.6], [x - 0.9, 14.6]]), { col: mix(K.pal.boneDark, K.pal.soilDark, 0.35), box: [x - 1.6, 10, x + 1.6, 14.6], kind: 'cyl', axis: 'y', far, ao: 0.4 });
  ctx.restore();
}

/** @param {object} [pose] what differs from STAND: x, bob, lean of the trunk; footN, footF: [x, how far off the ground]; ward; front: it is in front of him; handN, handF: where his hands are; head: [nod, sink] */
export function mover(ctx, K, pose) {
  const p = { ...STAND, ...pose };
  const C = K.pal;
  const flip = mirrored(ctx);
  const cos = Math.cos(p.lean * RAD);
  const sin = Math.sin(p.lean * RAD);
  const at = ([x, y]) => { const dx = x - HIPS[0]; const dy = y - HIPS[1]; return [p.x + HIPS[0] + dx * cos + dy * sin, p.bob + HIPS[1] - dx * sin + dy * cos]; };
  const arm = (sh, to, far) => {
    const from = at(sh);
    const elbow = ik(from, to, 27, 27, -1);
    seg(ctx, K, from, elbow, 21, 17, COAT, MAT.wool, { far, texUnit: 2, detail: (c) => { fold(c, K, [[-8, 14], [0, 18], [8, 15]], 1.1, 0.5); fold(c, K, [[-6, 22], [0, 24], [7, 21]], 1, 0.4); } });
    seg(ctx, K, elbow, to, 14, 11, PELT, SKIN, { far, texUnit: 2.4, on: (len) => {
      paint(ctx, K, rrect(-9, -5, 18, 11, 4), { col: lighten(COAT, 0.06), box: [-9, -5, 9, 6], kind: 'cyl', axis: 'y', tex: MAT.wool, texUnit: 2, far, ao: 0.6 });
      frame(ctx, [0, len], 0, () => bigHand(ctx, K, far));
    } });
  };
  const leg = (hx, [fx, lift], far) => {
    const hip = at([hx, -44]);
    const ank = [fx, -7 - lift];
    const knee = ik(hip, ank, 21, 21, 1);
    seg(ctx, K, hip, knee, 24, 18, mix(C.hose, C.soilDark, 0.25), MAT.wool, { far, texUnit: 2, detail: (c) => fold(c, K, [[-8, 12], [0, 16], [8, 12]], 1.1, 0.5) });
    seg(ctx, K, knee, ank, 17, 12, mix(C.hose, C.soilDark, 0.25), MAT.wool, { far, texUnit: 2, detail: (c) => { fold(c, K, [[-7, 5], [0, 8], [7, 5]], 1, 0.45); } });
    strand(ctx, K, spline([[knee[0] - 8, knee[1] + 7], [knee[0], knee[1] + 9], [knee[0] + 8, knee[1] + 6]], false, 0.5), C.linen, 1.8, { dark: darken(C.linen, 0.5) }); // string, below the knee
    frame(ctx, ank, Math.min(30, lift * 1.6), () => { ctx.scale(2.5, 2.5); foot(ctx, K, { skin: PELT, far }); });
  };
  const ward = () => frame(ctx, [p.ward[0], p.ward[1]], p.ward[2], () => wardrobe(ctx, K, flip));

  arm([18, -104], p.handF, 0.75);
  if (!p.front) ward();
  leg(10, p.footF, 0.7);
  leg(-8, p.footN, 0);
  // the warehouse coat, and what is in it, which is mostly shoulders
  const s = p.sway;
  const hem = (x, y, t = 0.35) => [p.x + x + s, y + p.bob * 0.5, t];
  const top = (x, y, t = 0.6) => [...at([x, y]), t];
  const outline = [top(-12, -122), top(-28, -112), top(-32, -88), top(-30, -60), hem(-28, -30), hem(-20, -26), hem(-8, -31), hem(4, -25), hem(18, -30), hem(28, -27), hem(32, -44), top(31, -70), top(32, -100), top(24, -120), top(6, -126)];
  paint(ctx, K, spline(outline, true, 0.55), {
    col: COAT, box: boxOf(outline, 3), kind: 'cyl', axis: 'y', tex: MAT.wool, texUnit: 2.2, ao: 0.7,
    detail: (c) => {
      const line = (pts, w, a) => fold(c, K, pts.map((q) => at(q)), w, a);
      line([[-14, -118], [-17, -84], [-15, -52], [-14, -32]], 1.6, 0.6); line([[8, -112], [12, -80], [8, -40]], 1.4, 0.4); line([[22, -106], [25, -78], [20, -44]], 1.3, 0.4);
      const [px, py] = at([4, -84]); c.save(); c.translate(px, py); c.rotate(-p.lean * RAD); // a breast pocket, and what is in it
      c.fillStyle = rgba(darken(COAT, 0.35), 0.9); c.fillRect(-9, -7, 18, 17); c.strokeStyle = rgba(lighten(COAT, 0.3), 0.8); c.lineWidth = 0.9; c.setLineDash([2, 1.6]); c.strokeRect(-7.6, -5.6, 15.2, 14.2); c.setLineDash([]);
      c.fillStyle = '#d8a83a'; c.fillRect(-4, -16, 2.6, 12); c.fillStyle = C.woolRed; c.fillRect(1.6, -13, 2.6, 9); c.restore();
      for (const y of [-104, -86, -68]) { const [bx, by] = at([-22, y]); c.fillStyle = C.woodDark; c.beginPath(); c.arc(bx, by, 1.9, 0, TAU); c.fill(); }
      const [gx, gy] = at([0, -74]); c.globalAlpha = 0.7; c.fillStyle = pattern(c, 'grime', 0.6, 7, 4); c.fillRect(gx - 60, gy - 60, 120, 120); c.globalAlpha = 1;
    },
  });
  // his head: low between the shoulders, a cap, and across the brow the strap that takes the weight
  frame(ctx, at([-20, -120 + p.head[1]]), -p.lean * 0.4 - p.head[0], () => {
    ctx.scale(2.15, 2.15);
    head(ctx, K, { jaw: p.jaw, ears: p.ears }, {
      skin: PELT, seed: 7,
      hat: (c, k) => {
        const tweed = '#6b5a52';
        if (!p.front) paint(c, k, spline([[-8.6, -3.6, 0.3], [0, -5.4], [8, -4.4, 0.3], [8, -2.6, 0.3], [0, -3.6], [-8.6, -1.8, 0.3]], true, 0.5), { col: C.leather, box: [-8.6, -5.4, 8, -1.8], kind: 'cyl', axis: 'x', tex: MAT.leather, ao: 0.5 });
        paint(c, k, spline([[-7.6, -5, 0.3], [-8, -8], [-3, -11], [4, -11], [9.4, -7.6], [8.4, -4.4, 0.3], [0, -6]], true, 0.6), { col: tweed, box: [-8.1, -11.2, 9.5, -4.2], kind: 'ball', tex: MAT.wool, ao: 0.6, detail: (d) => { d.strokeStyle = rgba(darken(tweed, 0.4), 0.55); d.lineWidth = 0.35; d.beginPath(); for (let x = -8; x < 10; x += 2) { d.moveTo(x, -12); d.lineTo(x + 0.8, -4); } for (const y of [-9.6, -7.6, -5.8]) { d.moveTo(-9, y); d.lineTo(10, y); } d.stroke(); } });
        paint(c, k, spline([[-13, -4.4, 0.3], [-9, -6.8], [-3, -6.8], [-1.4, -5.2, 0.3], [-7, -4.6]], true, 0.6), { col: darken(tweed, 0.14), box: [-13, -7, -1.4, -4.2], kind: 'cyl', axis: 'x', tex: MAT.wool, ao: 0.5 });
      },
    });
  });
  if (!p.front) { // the strap, back to the wardrobe
    const [hx, hy] = at([-4, -132 + p.head[1]]);
    strand(ctx, K, spline([[hx, hy], [p.ward[0] - 16, p.ward[1] - 24]], false, 0.5), C.leather, 3.2, { dark: C.leatherDark });
  } else ward();
  arm([-19, -103], p.handN, 0);
}
