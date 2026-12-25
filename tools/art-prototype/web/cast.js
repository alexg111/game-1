// The living (and the very large dead): the Fletcher, the barrow knight, and a carrion crow.
// Like the skeleton, each is a cut-out figure: separate parts hung on a few joints, each painted in its own frame.
// All are drawn FACING LEFT with their feet on (0, 0). The hero is baked mirrored (see bake's `flip`), so the
// light still falls on him from the picture's light.

import { rgba, mix, darken, lighten } from './lib/color.js';
import { MAT, pattern } from './lib/tex.js';
import { paint, strand, spline, poly, ellipse, rrect, fold } from './lib/paint.js';

const RAD = Math.PI / 180;
const along = (p, q, d) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [p[0] + ((q[0] - p[0]) * d) / l, p[1] + ((q[1] - p[1]) * d) / l]; };
const FONT = "'Grandstander', 'Trebuchet MS', sans-serif";

function frame(ctx, p, a, fn) {
  ctx.save();
  ctx.translate(p[0], p[1]);
  ctx.rotate(a * RAD);
  fn();
  ctx.restore();
}

/** Where the middle joint of a two-bone limb goes, between p and q. `bend`: +1 or -1 picks the side it bends to. */
function ik(p, q, l1, l2, bend) {
  const dx = q[0] - p[0];
  const dy = q[1] - p[1];
  const full = Math.hypot(dx, dy) || 1;
  const d = Math.min(full, l1 + l2 - 0.001);
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const ux = dx / full;
  const uy = dy / full;
  return [p[0] + ux * a - uy * h * bend, p[1] + uy * a + ux * h * bend];
}

/** A limb segment along +y from (0, 0): a tapering capsule. w0, w1: its widths at the two ends. */
function limb(ctx, K, len, w0, w1, col, tex, o = {}) {
  const a = w0 / 2;
  const b = w1 / 2;
  const bl = 1 + (o.bulge || 0);
  const P = new Path2D();
  P.moveTo(-a, 0);
  P.bezierCurveTo(-a, -a * 1.2, a, -a * 1.2, a, 0);
  P.bezierCurveTo(a * bl, len * 0.35, b * 1.05, len * 0.7, b, len);
  P.bezierCurveTo(b, len + b * 1.2, -b, len + b * 1.2, -b, len);
  P.bezierCurveTo(-b * 1.05, len * 0.7, -a * bl, len * 0.35, -a, 0);
  P.closePath();
  paint(ctx, K, P, { col, box: [-Math.max(a, b) * 1.15, -a, Math.max(a, b) * 1.15, len + b], kind: 'cyl', axis: 'y', tex, ao: 0.65, ...o });
}

/** A limb segment from p to q, and (o.on) anything else that rides on it, drawn in its frame: on(length). */
function seg(ctx, K, p, q, w0, w1, col, tex, o = {}) {
  const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
  ctx.save();
  ctx.translate(p[0], p[1]);
  ctx.rotate(Math.atan2(-(q[0] - p[0]), q[1] - p[1]));
  limb(ctx, K, len, w0, w1, col, tex, o);
  if (o.on) o.on(len);
  ctx.restore();
}

// ---- the Fletcher ----------------------------------------------------------------------------------------------

/** The arrow he shoots: nock at (0, 0), point toward -x. */
export function arrow(ctx, K, len = 30, o = {}) {
  const C = K.pal;
  const P = new Path2D(); P.moveTo(0, 0); P.lineTo(-len, 0);
  strand(ctx, K, P, mix(C.wood, C.bone, 0.5), 0.8, { dark: mix(C.wood, K.light.shadowCol, 0.45) });
  const head = poly([[-len - 4.6, 0], [-len + 0.4, -1.45], [-len + 1.3, 0], [-len + 0.4, 1.45]]);
  paint(ctx, K, head, { col: C.iron, box: [-len - 4.6, -1.5, -len + 1.3, 1.5], kind: 'flat', face: [-0.3, -0.7], tex: MAT.iron, ao: 0.3, gloss: 0.9, cast: false });
  for (const s of [-1, 1]) {
    const fl = poly([[-1.1, 0], [-2.0, s * 1.9], [-6.4, s * 1.9], [-5.2, 0]]);
    paint(ctx, K, fl, { col: o.fletch || mix(C.linen, C.woolRed, 0.25), box: [-6.4, -1.9, -1.1, 1.9], kind: 'flat', face: [0, s], tex: MAT.feather, ao: 0.3, cast: false });
  }
}

/**
 * The Fletcher: a hooded archer at full draw, about five and three-quarter heads tall. He stands square to us,
 * as an archer does, with his head turned along the arrow.
 * @param {object} [o]  aim: degrees above level (default 24)
 */
export function fletcher(ctx, K, o = {}) {
  const C = K.pal;
  const aim = o.aim ?? 24;
  const av = [-Math.cos(aim * RAD), -Math.sin(aim * RAD)]; // the way the arrow points
  const pv = [av[1], -av[0]]; // square to it: down the bow
  const Ls = K.light.shadowCol;

  // --- the pose: every joint follows from the aim ---
  const hip = [1.2, -36.5];
  const lean = 2.0 + aim * 0.07; // he leans back from the waist as he aims up
  const neck = [hip[0] + lean, -59.4];
  const tilt = aim * 0.42 * RAD; // the shoulders tip with the shot
  const sw = 8.2;
  const shBow = [neck[0] - sw * Math.cos(tilt), neck[1] + 1.0 - sw * Math.sin(tilt)];
  const shDraw = [neck[0] + sw * Math.cos(tilt), neck[1] + 1.0 + sw * Math.sin(tilt)];
  const headC = [neck[0] - 1.4, neck[1] - 6.7];
  const headA = aim * 0.3;
  const anchor = [headC[0] - 1.2, headC[1] + 5.1]; // the string hand comes to the jaw
  const reach = 25.2; // shoulder to the grip of the bow
  const ex = anchor[0] - shBow[0];
  const ey = anchor[1] - shBow[1];
  const bq = ex * av[0] + ey * av[1];
  const L = -bq + Math.sqrt(Math.max(0, bq * bq - (ex * ex + ey * ey - reach * reach))); // the length of the draw
  const nockTo = [anchor[0] + av[0] * L, anchor[1] + av[1] * L]; // where the arrow crosses the bow
  const gripAt = [nockTo[0] + pv[0] * 1.7, nockTo[1] + pv[1] * 1.7]; // the fist, just under the arrow
  const elbowBow = ik(shBow, gripAt, 12.0, 13.6, -1);
  const elbowDraw = [shDraw[0] + 8.4 * Math.cos(tilt) - 2.0 * Math.sin(tilt), shDraw[1] + 8.4 * Math.sin(tilt) + 2.0 * Math.cos(tilt)]; // back, and a little low
  const ankF = [-10.8, -3.2];
  const ankB = [11.4, -3.0];
  const hipF = [hip[0] - 2.7, hip[1] + 0.4];
  const hipB = [hip[0] + 2.9, hip[1] + 0.6];
  const kneeF = ik(hipF, ankF, 17.6, 16.8, 1);
  const kneeB = ik(hipB, ankB, 17.6, 16.8, 1);
  const wst = [hip[0] + lean * 0.35, hip[1] - 7.2];
  const green = C.woolGreen;

  // --- behind him: the quiver at his hip ---
  frame(ctx, [hip[0] + 9.2, hip[1] - 9.4], 26, () => {
    for (let i = 0; i < 4; i++) {
      frame(ctx, [-1.7 + i * 1.15, 1.2], -90 + (i - 1.5) * 6, () => {
        const sh = new Path2D(); sh.moveTo(0, 0); sh.lineTo(6.6 + (i % 2) * 0.9, 0);
        strand(ctx, K, sh, mix(C.wood, C.bone, 0.45), 0.6, { dark: mix(C.wood, Ls, 0.45) });
        for (const s of [-1, 1]) { const fl = poly([[6.8 + (i % 2) * 0.9, 0], [5.9, s * 1.3], [2.6, s * 1.3], [3.4, 0]]); paint(ctx, K, fl, { col: mix(C.linen, i % 2 ? C.feather : C.woolRed, 0.3), box: [2.6, -1.3, 7.7, 1.3], kind: 'flat', face: [0, s], ao: 0.3, cast: false }); }
      });
    }
    const q = spline([[-2.9, 0], [2.9, 0], [2.3, 15.5], [0, 16.8], [-2.3, 15.5]], true, 0.4);
    paint(ctx, K, q, {
      col: C.leather, box: [-3, 0, 3, 16.8], kind: 'cyl', axis: 'y', tex: MAT.leather, ao: 0.7,
      detail: (c) => { c.fillStyle = rgba(C.leatherDark, 0.9); c.fillRect(-3, 0, 6, 2.2); c.fillRect(-3, 10.4, 6, 1.3); c.strokeStyle = rgba(C.linen, 0.6); c.lineWidth = 0.22; c.beginPath(); for (let y = 3.4; y < 10; y += 1.5) { c.moveTo(-0.9, y); c.lineTo(0.9, y + 0.7); } c.stroke(); },
    });
  });
  // --- legs: fitted hose, boots to mid calf with the tops turned down ---
  const leg = (hipP, knee, ank, far, toe) => {
    seg(ctx, K, hipP, knee, 7.0, 5.2, C.hose, MAT.wool, { far, bulge: 0.06 });
    seg(ctx, K, knee, ank, 5.3, 3.5, C.hose, MAT.wool, {
      far, bulge: 0.12,
      detail: (c) => { fold(c, K, [[-2.4, 1.2], [0, 2.0], [2.4, 1.0]], 0.4, 0.45); fold(c, K, [[-2.2, 2.9], [0.2, 3.5], [2.2, 2.7]], 0.3, 0.3); },
    });
    const top = along(knee, ank, 7.6);
    seg(ctx, K, top, ank, 5.5, 4.4, C.leatherDark, MAT.leather, {
      far,
      detail: (c) => { fold(c, K, [[-2.4, 5.6], [0, 6.5], [2.2, 5.6]], 0.4, 0.55); fold(c, K, [[-2.2, 7.6], [0.2, 8.3], [2.2, 7.5]], 0.35, 0.45); },
      on: () => { const cuff = spline([[-3.2, -0.9], [3.2, -1.1], [3.4, 2.4], [-3.4, 2.7]], true, 0.4); paint(ctx, K, cuff, { col: C.leather, box: [-3.4, -1.1, 3.4, 2.7], kind: 'cyl', axis: 'y', tex: MAT.leather, far, ao: 0.7 }); },
    });
    const [ax, ay] = ank;
    const shoe = spline([[ax + 2.7, ay - 1.4, 0.4], [ax + 2.9, -0.1, 0.3], [ax - toe + 0.6, -0.1, 0.3], [ax - toe - 0.2, -1.1], [ax - toe + 1.6, -2.4], [ax - 3.4, ay - 0.9], [ax - 2.5, ay - 2.6]], true, 0.6);
    paint(ctx, K, shoe, {
      col: C.leatherDark, box: [ax - toe - 0.3, ay - 2.6, ax + 3, 0], kind: 'cyl', axis: 'x', tex: MAT.leather, far, ao: 0.7,
      detail: (c) => { c.fillStyle = rgba('#1c130d', 0.85); c.fillRect(ax - toe - 1, -0.75, toe + 5, 0.9); c.globalAlpha = 0.45 * K.wear + 0.25; c.fillStyle = pattern(c, 'grime', 0.07, 3, 5); c.fillRect(ax - toe - 1, -2.6, toe + 5, 2.6); },
    });
  };
  leg(hipB, kneeB, ankB, 0.45, 6.4);
  leg(hipF, kneeF, ankF, 0, 8.8);

  // --- the upper arms: under the cape of the hood ---
  seg(ctx, K, shBow, elbowBow, 6.0, 4.9, green, MAT.wool, { detail: (c) => { fold(c, K, [[-2.2, 9.6], [0, 10.4], [2.2, 9.8]], 0.4, 0.4); } });
  seg(ctx, K, shDraw, elbowDraw, 6.0, 5.2, green, MAT.wool, { far: 0.25, detail: (c) => { fold(c, K, [[-2.4, 6.4], [0, 7.4], [2.4, 6.6]], 0.4, 0.45); } });

  // --- the jack: quilted wool, belted, its skirt to mid thigh ---
  const body = spline([
    [shBow[0] - 0.4, shBow[1] - 1.4], [shBow[0] - 0.9, shBow[1] + 5], [wst[0] - 6.7, wst[1] - 0.8, 0.4],
    [wst[0] - 8.3, wst[1] + 6.4], [hip[0] - 10.4, hip[1] + 9.8, 0.3],
    [hip[0] - 6.6, hip[1] + 10.9, 0.3], [hip[0] - 2.6, hip[1] + 10.3, 0.3], [hip[0] + 2.8, hip[1] + 11.0, 0.3], [hip[0] + 7.2, hip[1] + 10.1, 0.3], [hip[0] + 10.6, hip[1] + 9.4, 0.3],
    [wst[0] + 8.5, wst[1] + 6.2], [wst[0] + 6.9, wst[1] - 0.8, 0.4],
    [shDraw[0] + 0.9, shDraw[1] + 5], [shDraw[0] + 0.4, shDraw[1] - 1.4], [neck[0], neck[1] - 1.2],
  ], true, 0.55);
  paint(ctx, K, body, {
    col: green, box: [hip[0] - 10.5, neck[1] - 3, hip[0] + 10.7, hip[1] + 11], kind: 'cyl', axis: 'y', tex: MAT.wool, ao: 0.7,
    detail: (c) => {
      // the quilting: stitched channels, each a little roll of padding
      for (let i = -3; i <= 3; i++) {
        const top = [neck[0] + i * 2.2, neck[1] + 2];
        const mid = [wst[0] + i * 1.8, wst[1]];
        const bot = [hip[0] + i * 2.9, hip[1] + 11];
        fold(c, K, [top, mid, bot], 0.34, 0.42);
      }
      // the skirt gathers under the belt
      fold(c, K, [[wst[0] - 4.6, wst[1] + 2.6], [hip[0] - 6.2, hip[1] + 4], [hip[0] - 7.6, hip[1] + 10.6]], 0.6, 0.5);
      fold(c, K, [[wst[0] + 3.2, wst[1] + 2.6], [hip[0] + 4.4, hip[1] + 4.4], [hip[0] + 5.0, hip[1] + 10.8]], 0.6, 0.5);
      // a patch, and the mud of the road at the hem
      c.fillStyle = rgba(mix(C.hose, C.linen, 0.35), 0.92); c.beginPath(); c.moveTo(hip[0] - 6.4, hip[1] + 3.6); c.lineTo(hip[0] - 2.9, hip[1] + 3.2); c.lineTo(hip[0] - 2.6, hip[1] + 6.8); c.lineTo(hip[0] - 6.0, hip[1] + 7.3); c.closePath(); c.fill();
      c.strokeStyle = rgba('#2c2118', 0.8); c.lineWidth = 0.2; c.setLineDash([0.5, 0.45]); c.stroke(); c.setLineDash([]);
      c.globalAlpha = 0.5 * K.wear + 0.25; c.fillStyle = pattern(c, 'grime', 0.13, 4, 2); c.fillRect(hip[0] - 11, hip[1] + 3, 22, 9); c.globalAlpha = 1;
    },
  });
  // belt, buckle, the tail of the belt, and a pouch
  const belt = poly([[wst[0] - 7.2, wst[1] + 0.2], [wst[0] + 7.4, wst[1] - 0.5], [wst[0] + 7.7, wst[1] + 1.9], [wst[0] - 7.5, wst[1] + 2.7]]);
  paint(ctx, K, belt, { col: C.leatherDark, box: [wst[0] - 7.5, wst[1] - 0.5, wst[0] + 7.7, wst[1] + 2.7], kind: 'cyl', axis: 'x', tex: MAT.leather, ao: 0.6 });
  const tailB = new Path2D(); tailB.moveTo(wst[0] - 3.4, wst[1] + 1.6); tailB.quadraticCurveTo(wst[0] - 4.6, wst[1] + 5.5, wst[0] - 3.5, wst[1] + 8.2);
  strand(ctx, K, tailB, C.leatherDark, 1.4, { dark: mix(C.leatherDark, Ls, 0.5) });
  const buckle = rrect(wst[0] - 4.7, wst[1] - 0.1, 2.9, 3.1, 0.5);
  paint(ctx, K, buckle, { col: C.brass, box: [wst[0] - 4.7, wst[1] - 0.1, wst[0] - 1.8, wst[1] + 3], kind: 'ball', tex: MAT.tin, gloss: 1, ao: 0.6, detail: (c) => { c.fillStyle = rgba('#21160d', 0.8); c.fillRect(wst[0] - 3.9, wst[1] + 0.7, 1.3, 1.5); } });
  const pouch = spline([[wst[0] + 1.6, wst[1] + 1.5], [wst[0] + 6.2, wst[1] + 1.1], [wst[0] + 6.8, wst[1] + 6.4], [wst[0] + 4.0, wst[1] + 7.6], [wst[0] + 1.3, wst[1] + 6.1]], true, 0.6);
  paint(ctx, K, pouch, { col: C.leather, box: [wst[0] + 1.3, wst[1] + 1.1, wst[0] + 6.8, wst[1] + 7.6], kind: 'ball', tex: MAT.leather, ao: 0.7, detail: (c) => { fold(c, K, [[wst[0] + 1.6, wst[1] + 3.4], [wst[0] + 4, wst[1] + 4.3], [wst[0] + 6.5, wst[1] + 3.2]], 0.35, 0.5); } });

  // --- the bow arm's forearm, with its bracer ---
  const wristBow = along(elbowBow, gripAt, 10.4);
  seg(ctx, K, elbowBow, wristBow, 4.8, 3.6, green, MAT.wool, {
    on: () => {
      const br = rrect(-2.35, 2.4, 4.7, 6.6, 1);
      paint(ctx, K, br, { col: C.leather, box: [-2.35, 2.4, 2.35, 9], kind: 'cyl', axis: 'y', tex: MAT.leather, ao: 0.6, detail: (c) => { c.strokeStyle = rgba(C.linen, 0.7); c.lineWidth = 0.22; c.beginPath(); for (let y = 3.4; y < 8.6; y += 1.3) { c.moveTo(-1.1, y); c.lineTo(1.1, y + 0.6); } c.stroke(); } });
    },
  });

  // --- the bow: a yew stave bent to the draw. Its frame runs down the bow, with +x back toward the archer ---
  const hh = 27.5;
  const bend = 9.6;
  const xAt = (t) => bend * t * t - 0.9;
  const tipLocal = [[xAt(-1), -hh], [xAt(1), hh]];
  const toPicture = (lx, ly) => [nockTo[0] - av[0] * lx + pv[0] * ly, nockTo[1] - av[1] * lx + pv[1] * ly];
  frame(ctx, nockTo, aim, () => {
    const n = 16;
    const wAt = (t) => 1.3 - 0.85 * Math.abs(t);
    const P = new Path2D();
    for (let i = 0; i <= n; i++) { const t = (i / n) * 2 - 1; const x = xAt(t) - wAt(t) / 2; if (i) P.lineTo(x, t * hh); else P.moveTo(x, t * hh); }
    for (let i = n; i >= 0; i--) { const t = (i / n) * 2 - 1; P.lineTo(xAt(t) + wAt(t) / 2, t * hh); }
    P.closePath();
    paint(ctx, K, P, {
      col: C.yew, box: [-1.7, -hh, bend, hh], kind: 'cyl', axis: 'y', tex: MAT.wood, ao: 0.5,
      detail: (c) => {
        c.fillStyle = C.leatherDark; c.fillRect(-2, -1.4, 4, 6.2); // the grip
        c.fillStyle = rgba('#241a12', 0.9); c.fillRect(-2, -hh, bend + 3, 1.6); c.fillRect(-2, hh - 1.6, bend + 3, 1.6); // horn at the tips
        c.fillStyle = rgba(C.linen, 0.9); c.fillRect(-2, hh * 0.46, bend + 3, 1.5 + K.wear); // where it has been bound up
      },
    });
    // the fist round the grip
    const fist = spline([[-1.9, -0.3], [0.6, -0.9], [2.0, 0.6], [2.1, 3.2], [0.4, 4.4], [-1.9, 3.6]], true, 0.6);
    paint(ctx, K, fist, { col: C.skin, box: [-1.9, -0.9, 2.1, 4.4], kind: 'ball', tex: MAT.skin, ao: 0.75, detail: (c) => { c.strokeStyle = rgba(mix(C.skin, Ls, 0.6), 0.8); c.lineWidth = 0.22; c.beginPath(); for (const y of [0.8, 1.8, 2.8]) { c.moveTo(-1.8, y); c.lineTo(0.5, y - 0.2); } c.stroke(); } });
  });

  // --- the hood's cape over the shoulders ---
  const m = (dx, dy) => [neck[0] + dx * Math.cos(tilt) - dy * Math.sin(tilt), neck[1] + dx * Math.sin(tilt) + dy * Math.cos(tilt)];
  const cape = [m(-2.4, -3.0), m(-7.8, -1.8), [...m(-11.4, 1.6), 0.5], [...m(-12.0, 6.6), 0.4], [...m(-9.6, 8.6), 0.4], [...m(-6.4, 7.2), 0.4], [...m(-3.4, 4.6), 0.5], [...m(-0.4, 3.4), 0.5], [...m(3.2, 5.2), 0.5], [...m(6.6, 7.6), 0.4], [...m(9.4, 7.4), 0.4]];
  cape.push([...m(10.6, 4.6), 0.4], [...m(10.2, 1.0), 0.5], m(7.4, -2.1), m(3.0, -3.1));
  // the neck, and the collar of the jack, in the opening of the cape
  const throat = poly([m(-3.6, -3.4), m(1.6, -3.6), m(1.8, 4.4), m(-3.4, 4.8)]);
  paint(ctx, K, throat, { col: mix(C.skin, Ls, 0.35), box: [neck[0] - 4, neck[1] - 4, neck[0] + 2.4, neck[1] + 5], kind: 'cyl', axis: 'y', tex: MAT.skin, ao: 0.6, shade: 1.2, cast: false, contour: false });
  paint(ctx, K, spline(cape, true, 0.5), {
    col: C.woolRed, box: [neck[0] - 12.6, neck[1] - 6, neck[0] + 12.8, neck[1] + 12.6], kind: 'soft', tex: MAT.wool, ao: 0.7,
    detail: (c) => {
      for (const [x, s2] of [[-8.6, -1], [-5.4, -0.5], [5.2, 0.6], [8.4, 1]]) fold(c, K, [m(x * 0.5, -1.8), m(x * 0.85, 2.4), m(x + s2 * 0.6, 8)], 0.5, 0.5);
      c.globalAlpha = 0.35 * K.wear + 0.15; c.fillStyle = pattern(c, 'grime', 0.12, 2, 8); c.fillRect(neck[0] - 13, neck[1] + 2, 26, 11); c.globalAlpha = 1;
    },
  });

  // --- the head, turned along the arrow: what shows of the face, and the hood round it ---
  frame(ctx, headC, headA, () => {
    const face = spline([[-3.6, -3.4, 0.4], [-4.85, -2.2], [-5.1, -1.2, 0.35], [-4.9, -0.45, 0.3], [-6.2, 1.2, 0.3], [-5.3, 1.75, 0.3], [-5.45, 2.4, 0.3], [-5.05, 2.85, 0.25], [-5.3, 3.35, 0.3], [-4.95, 4.7], [-3.7, 5.5], [-1.6, 4.9], [0.2, 3.6], [0.6, 1.2], [0.2, -2.6]], true, 0.6);
    paint(ctx, K, face, {
      col: C.skin, box: [-6.3, -3.5, 0.7, 5.7], kind: 'ball', tex: MAT.skin, ao: 0.6, cast: false,
      detail: (c) => {
        c.fillStyle = rgba('#b9705c', 0.3); c.beginPath(); c.ellipse(-3.3, 1.6, 1.5, 1.1, 0, 0, Math.PI * 2); c.fill(); // weathered cheek
        c.fillStyle = rgba('#4a3a30', 0.34); c.beginPath(); c.ellipse(-3.6, 4.0, 2.4, 1.6, -0.3, 0, Math.PI * 2); c.fill(); // a few days of beard
      },
      over: (c) => {
        // the hood throws its shadow down over the eyes
        const g = c.createLinearGradient(0, -3.6, 0, 1.7);
        g.addColorStop(0, rgba(Ls, 0.9)); g.addColorStop(0.55, rgba(Ls, 0.6)); g.addColorStop(1, rgba(Ls, 0));
        c.globalCompositeOperation = 'multiply'; c.fillStyle = g; c.fillRect(-7, -3.6, 8, 5.4);
        c.globalCompositeOperation = 'source-over';
        c.lineCap = 'round';
        c.strokeStyle = rgba('#20140f', 0.85); c.lineWidth = 0.4; c.beginPath(); c.moveTo(-4.95, -1.5); c.lineTo(-3.2, -1.35); c.stroke(); // the brow, drawn down
        c.lineWidth = 0.34; c.beginPath(); c.moveTo(-4.6, -0.7); c.lineTo(-3.5, -0.62); c.stroke(); // an eye narrowed on the target
        c.fillStyle = rgba('#fff4dc', 0.55); c.beginPath(); c.arc(-4.25, -0.72, 0.13, 0, Math.PI * 2); c.fill();
        c.strokeStyle = rgba('#5a2d22', 0.75); c.lineWidth = 0.28; c.beginPath(); c.moveTo(-5.15, 2.85); c.lineTo(-4.0, 2.95); c.stroke(); // the mouth, set
        c.strokeStyle = rgba(mix(C.skin, Ls, 0.6), 0.7); c.lineWidth = 0.26; c.beginPath(); c.moveTo(-5.2, 1.6); c.quadraticCurveTo(-4.7, 1.9, -4.5, 1.4); c.stroke(); // the wing of the nose
      },
    });
    const hood = spline([[-5.5, -3.6, 0.35], [-4.2, -5.7], [-0.6, -6.8], [3.4, -5.9], [6.6, -3.6, 0.35], [8.4, -1.2, 0.3], [6.0, -0.2, 0.4], [5.6, 2.2], [4.8, 5.8], [3.0, 8.2, 0.4], [0.6, 8.0, 0.4], [-0.6, 6.2, 0.4], [-0.9, 4.4], [-0.3, 2.4], [-0.2, -0.4], [-1.5, -2.7], [-4.1, -3.8, 0.35]], true, 0.6);
    paint(ctx, K, hood, {
      col: C.woolRed, box: [-5.6, -6.9, 6.6, 7.9], kind: 'ball', tex: MAT.wool, ao: 0.75,
      detail: (c) => {
        fold(c, K, [[1.0, -6.2], [3.8, -1.4], [3.2, 5.2]], 0.5, 0.5);
        fold(c, K, [[-2.2, -5.6], [0.9, -2.2], [1.1, 3.4]], 0.4, 0.35);
        // the edge of the opening is turned back and stitched down
        c.strokeStyle = rgba(lighten(C.woolRed, 0.16), 0.75); c.lineWidth = 0.75; c.lineJoin = 'round';
        c.beginPath(); c.moveTo(-5.3, -3.5); c.lineTo(-4.0, -3.5); c.quadraticCurveTo(-0.6, -2.6, 0.1, -0.2); c.quadraticCurveTo(0.2, 3.0, -0.5, 4.6); c.lineTo(-0.2, 7.2); c.stroke();
        // a patch, sewn on with more enthusiasm than skill
        c.fillStyle = mix(C.woolGreen, C.linen, 0.3); c.beginPath(); c.moveTo(2.3, -3.9); c.lineTo(4.7, -3.2); c.lineTo(4.4, -0.8); c.lineTo(2.0, -1.2); c.closePath(); c.fill();
        c.strokeStyle = rgba('#2a1d16', 0.85); c.lineWidth = 0.2; c.beginPath();
        for (const [x, y, dx, dy] of [[2.1, -2.6, 0.8, 0.2], [3.5, -3.9, 0.2, 0.8], [4.8, -2.0, -0.8, -0.1], [3.2, -0.8, -0.1, -0.8]]) { c.moveTo(x - dx * 0.5, y - dy * 0.5); c.lineTo(x + dx * 0.5, y + dy * 0.5); }
        c.stroke();
      },
      over: (c) => { // the dark inside the edge of the hood
        c.strokeStyle = rgba(mix(Ls, '#000', 0.4), 0.7); c.lineWidth = 0.55; c.lineJoin = 'round';
        c.beginPath(); c.moveTo(-4.1, -3.65); c.quadraticCurveTo(-1.2, -2.9, -0.35, -0.4); c.quadraticCurveTo(-0.3, 2.6, -1.0, 4.4); c.stroke();
      },
    });
    // a pheasant's tail feather in the hood: the one vanity
    frame(ctx, [1.2, -5.2], 34, () => {
      const vane = spline([[0, 0.6], [0.95, -2.4], [1.05, -7.5], [0.3, -12.4], [-0.45, -8.6], [-0.8, -4.4], [-0.5, -1.2]], true, 0.6);
      paint(ctx, K, vane, {
        col: mix(C.feather, C.wood, 0.42), box: [-0.9, -12.4, 1.2, 0.6], kind: 'soft', tex: MAT.feather, ao: 0.4,
        detail: (c) => { c.strokeStyle = rgba('#3b2616', 0.75); c.lineWidth = 0.42; for (let y = -1.6; y > -12; y -= 1.5) { c.beginPath(); c.moveTo(-1.2, y + 0.7); c.lineTo(0.2, y); c.lineTo(1.4, y + 0.6); c.stroke(); } c.strokeStyle = rgba('#f4e3b4', 0.8); c.lineWidth = 0.18; c.beginPath(); c.moveTo(0, 0.6); c.quadraticCurveTo(0.5, -6, 0.3, -12.1); c.stroke(); },
      });
    });
  });

  // --- the drawing arm comes across to the jaw; three fingers on the string ---
  const wristDraw = along(elbowDraw, anchor, Math.hypot(anchor[0] - elbowDraw[0], anchor[1] - elbowDraw[1]) - 3.4);
  seg(ctx, K, elbowDraw, wristDraw, 5.3, 3.6, green, MAT.wool, { detail: (c) => { fold(c, K, [[-2.4, 1.8], [0, 2.9], [2.4, 1.7]], 0.4, 0.5); fold(c, K, [[-2.0, 4.2], [0, 5.0], [2.0, 4.0]], 0.3, 0.3); } });
  seg(ctx, K, wristDraw, anchor, 3.5, 3.3, C.skin, MAT.skin, {
    ao: 0.75,
    detail: (c) => { c.fillStyle = rgba(C.leatherDark, 0.95); c.fillRect(-2, 1.9, 4, 3); c.strokeStyle = rgba(mix(C.skin, Ls, 0.6), 0.8); c.lineWidth = 0.2; c.beginPath(); for (const x of [-0.6, 0.5]) { c.moveTo(x, 0.8); c.lineTo(x, 3.6); } c.stroke(); },
  });
  // the string, and the arrow on it
  const tA = toPicture(tipLocal[0][0], tipLocal[0][1]);
  const tB = toPicture(tipLocal[1][0], tipLocal[1][1]);
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = rgba(mix(C.linen, Ls, 0.5), 0.95); ctx.lineWidth = 0.42;
  ctx.beginPath(); ctx.moveTo(tA[0], tA[1]); ctx.lineTo(anchor[0], anchor[1]); ctx.lineTo(tB[0], tB[1]); ctx.stroke();
  ctx.strokeStyle = rgba(lighten(C.linen, 0.2), 0.9); ctx.lineWidth = 0.18;
  ctx.beginPath(); ctx.moveTo(tA[0] - 0.12, tA[1]); ctx.lineTo(anchor[0] - 0.12, anchor[1]); ctx.lineTo(tB[0] - 0.12, tB[1]); ctx.stroke();
  ctx.restore();
  frame(ctx, anchor, aim, () => arrow(ctx, K, L + 3.6));
}

// ---- the barrow knight -----------------------------------------------------------------------------------------

/**
 * The barrow knight: a very large, very well-fed champion of the dead, in plate made for a smaller man and a
 * crown made for a smaller head. Faces left, about 170 units to the top of his helm.
 */
export function knight(ctx, K0, o = {}) {
  const K = { ...K0, castScale: 2.6 };
  const C = K.pal;
  const Ls = K.light.shadowCol;
  const flesh = K.light.amb ? '#f1d3bd' : C.flesh; // pale flesh is what shows up at night
  const rust = (c, x, y, w, h, a = 0.85, u = 0.3) => { c.globalAlpha = a; c.fillStyle = pattern(c, 'rust', u, x, y); c.fillRect(x, y, w, h); c.globalAlpha = 1; };
  const plate = (P, box, kind, extra = {}) => paint(ctx, K, P, {
    col: C.iron, box, kind, tex: MAT.iron, texUnit: 2, gloss: 0.5, ao: 0.7, ...extra,
    detail: (c) => { rust(c, box[0], box[1], box[2] - box[0], box[3] - box[1], 0.55 + 0.35 * K.wear, extra.u || 0.3); if (extra.detail) extra.detail(c); },
  });
  const rivets = (c, pts, r = 0.9) => { for (const [x, y] of pts) { c.fillStyle = rgba(Ls, 0.6); c.beginPath(); c.arc(x + 0.3, y + 0.35, r, 0, Math.PI * 2); c.fill(); c.fillStyle = rgba(lighten(C.iron, 0.3), 0.95); c.beginPath(); c.arc(x, y, r * 0.8, 0, Math.PI * 2); c.fill(); } };
  // dead flesh: pale, blotched, cold in the shadows and a little raw at the knuckles
  const skinTex = [['mottle', 0.9, 'overlay', 0.5], ['blotch', 0.7, 'multiply', 0.22], ['grain', 0.16, 'overlay', 0.2]];
  const blush = (c, x, y, rx, ry, a = 0.3, col = '#b97a70') => { const R = Math.max(rx, ry); const g = c.createRadialGradient(0, 0, 0, 0, 0, R); g.addColorStop(0, rgba(col, a)); g.addColorStop(1, rgba(col, 0)); c.save(); c.translate(x, y); c.scale(rx / R, ry / R); c.fillStyle = g; c.fillRect(-R, -R, 2 * R, 2 * R); c.restore(); };

  // --- joints ---
  const shN = [-30, -136];
  const elbowN = o.elbow || [-61, -147];
  const wristN = o.wrist || [-72.5, -175];
  const fistN = along(elbowN, wristN, Math.hypot(wristN[0] - elbowN[0], wristN[1] - elbowN[1]) + 8);
  const shF = [31, -137];
  const elbowF = [57, -106];
  const wristF = [58, -78];
  const hipN = [-15, -68]; const kneeN = [-21, -38]; const ankN = [-18, -9];
  const hipF = [17, -70]; const kneeF = [22, -40]; const ankF = [26, -9];

  // --- the far arm, hanging at his back ---
  seg(ctx, K, shF, elbowF, 25, 19, flesh, skinTex, { far: 0.75, bulge: 0.06 });
  seg(ctx, K, elbowF, wristF, 18, 13.5, flesh, skinTex, {
    far: 0.75,
    on: (len) => { const f = spline([[-7, len - 2], [7, len - 2], [7.6, len + 7], [3, len + 11], [-5.5, len + 10], [-7.8, len + 4]], true, 0.6); paint(ctx, K, f, { col: flesh, box: [-7.8, len - 2, 7.6, len + 11], kind: 'ball', tex: skinTex, far: 0.75, ao: 0.75 }); },
  });

  // --- legs: thick, short for what they carry; wrapped shins with a plate strapped on that will not go round ---
  const leg = (hipP, knee, ank, far) => {
    seg(ctx, K, hipP, knee, 31, 23, mix(C.hose, C.soilDark, 0.35), MAT.wool, { far, texUnit: 2, detail: (c) => { fold(c, K, [[-10, 22], [0, 26], [10, 21]], 1.2, 0.5); fold(c, K, [[-6, 8], [-3, 16], [-5, 24]], 1, 0.35); } });
    seg(ctx, K, knee, ank, 22, 14.5, mix(C.linen, C.soil, 0.45), MAT.linen, {
      far, bulge: 0.1, texUnit: 2,
      detail: (c) => { for (let y = 3; y < 30; y += 4.6) fold(c, K, [[-11, y + 2.4], [0, y], [11, y + 2.6]], 0.7, 0.45); }, // the winding of the cloth
      on: (len) => {
        // straps first, then the plate: too narrow by a hand's breadth
        for (const y of [8, 20]) { const s = rrect(-9.8, y, 19.6, 2.6, 1); paint(ctx, K, s, { col: C.leatherDark, box: [-9.8, y, 9.8, y + 2.6], kind: 'cyl', axis: 'y', tex: MAT.leather, far, ao: 0.6 }); }
        const gr = spline([[-10.8, 3], [-4.4, 1.6], [-0.6, 3.4], [-1.4, len - 3.6], [-5.6, len - 2.4], [-8.4, len - 3.6]], true, 0.4);
        plate(gr, [-10.8, 1.6, -0.6, len - 2.4], 'cyl', { axis: 'y', far, u: 0.3, detail: (c) => { fold(c, K, [[-6.2, 3], [-6.6, len - 4]], 0.6, 0.4); rivets(c, [[-2.6, 9.3], [-2.9, 21.3]], 0.8); } });
      },
    });
    const [ax, ay] = ank;
    const shoe = spline([[ax + 8.4, ay - 4, 0.4], [ax + 9, -0.2, 0.3], [ax - 19, -0.2, 0.3], [ax - 20.4, -3.8], [ax - 12.5, -8.6], [ax - 6, ay - 2.6]], true, 0.55);
    plate(shoe, [ax - 20.4, ay - 4, ax + 9, 0], 'cyl', { axis: 'x', far, u: 0.3, detail: (c) => { for (const xx of [-15.4, -11.2, -7]) fold(c, K, [[ax + xx, -0.4], [ax + xx + 2.6, -5], [ax + xx + 6, -8.6]], 0.6, 0.5); } });
  };
  leg(hipF, kneeF, ankF, 0.7);
  leg(hipN, kneeN, ankN, 0);

  // --- what is left of a surcoat, in what was once a royal colour ---
  const rag = spline([[-27, -66, 0.3], [-29, -44], [-26, -31, 0.25], [-21, -35, 0.25], [-16.5, -27, 0.25], [-10, -33, 0.25], [-4, -26, 0.25], [2, -34, 0.25], [8.5, -29, 0.25], [13, -44], [14, -66, 0.3]], true, 0.5);
  paint(ctx, K, rag, {
    col: C.plum, box: [-29, -66, 14, -26], kind: 'cyl', axis: 'y', tex: MAT.linen, texUnit: 2, ao: 0.6,
    detail: (c) => { for (const x of [-20, -10, 0, 8]) fold(c, K, [[x * 0.8 - 4, -64], [x - 1, -46], [x, -30]], 1.1, 0.5); c.globalAlpha = 0.5 * K.wear + 0.3; c.fillStyle = pattern(c, 'grime', 0.5, 4, 2); c.fillRect(-30, -52, 46, 28); c.globalAlpha = 1; },
  });
  // the belt and what hangs from it: two little plates meant to cover the thighs
  const beltP = spline([[-47, -71], [-20, -64], [10, -65], [43, -73], [44, -65], [10, -57], [-20, -56], [-48, -63]], true, 0.5);
  paint(ctx, K, beltP, { col: C.leatherDark, box: [-48, -73, 44, -56], kind: 'cyl', axis: 'x', tex: MAT.leather, texUnit: 2, ao: 0.6 });
  for (const [x, a, far] of [[26, -8, 0.5], [-36, 9, 0]]) {
    frame(ctx, [x, -62], a, () => {
      const t = spline([[-8.6, 0, 0.3], [8.6, 0, 0.3], [9.2, 17], [0, 23], [-9.2, 17]], true, 0.4);
      plate(t, [-9.2, 0, 9.2, 23], 'cyl', { axis: 'y', far, u: 0.3, detail: (c) => { fold(c, K, [[0, 2], [0, 21]], 0.7, 0.4); rivets(c, [[-5.4, 3], [5.4, 3]], 0.9); } });
    });
  }

  // --- the body: back and flank first, then the belly, which hangs over the belt ---
  const torso = spline([
    [-17, -150], [-30, -146], [-41, -138], [-44, -126, 0.5], [-46, -108], [-44, -84], [-30, -64], [-6, -60],
    [12, -63, 0.45], [28, -65], [41, -73], [47, -92], [47, -116], [43, -134], [34, -144], [16, -150],
  ], true, 0.6);
  paint(ctx, K, torso, {
    col: flesh, box: [-47, -151, 48, -59], kind: 'ball', tex: skinTex, ao: 0.75,
    detail: (c) => {
      blush(c, 36, -84, 16, 22, 0.25, '#8d86a8'); // the cold of the grave, in the flank
      fold(c, K, [[22, -68], [36, -76], [45, -90]], 1.4, 0.5); // a roll above the hip
      fold(c, K, [[30, -100], [40, -104], [46, -112]], 1.1, 0.35);
    },
  });
  const belly = spline([[-40, -124], [-53, -104], [-56, -84], [-49, -66], [-32, -56], [-10, -55], [10, -63], [21, -82], [20, -104], [8, -120], [-16, -128]], true, 0.62);
  paint(ctx, K, belly, {
    col: flesh, box: [-56, -128, 21, -55], kind: 'ball', tex: skinTex, ao: 0.5, light: 0.85, contour: false, castK: 0.8, rim: false,
    detail: (c) => {
      blush(c, -24, -84, 26, 22, 0.2, '#c98f86');
      blush(c, -30, -60, 30, 9, 0.4, '#8b7a8f'); // the underside, where it hangs
      // the navel, deep set, and the line that runs down from it
      c.fillStyle = rgba(mix(flesh, Ls, 0.75), 0.9); c.beginPath(); c.ellipse(-27, -83, 1.9, 3.4, 0.15, 0, Math.PI * 2); c.fill();
      c.strokeStyle = rgba(lighten(flesh, 0.3), 0.6); c.lineWidth = 0.9; c.beginPath(); c.ellipse(-27, -83, 3.0, 4.6, 0.15, 0.5, 2.4); c.stroke();
      fold(c, K, [[-27, -79], [-28, -70], [-27, -61]], 0.8, 0.25);
      // stretch marks: he did not get this way overnight
      c.strokeStyle = rgba(lighten(flesh, 0.28), 0.5); c.lineWidth = 0.6; c.lineCap = 'round';
      for (const [x, y, l] of [[-46, -80, 7], [-44, -74, 6], [-41, -69, 5], [4, -74, 6], [8, -80, 6]]) { c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + l * 0.5, y + 1.6, x + l, y + 0.4); c.stroke(); }
      // MUM, in a heart: done long ago, by somebody with a needle and no ruler
      c.save();
      c.translate(-1, -99); c.rotate(-0.1);
      const heart = new Path2D();
      heart.moveTo(0, 12.5); heart.bezierCurveTo(-15, 1.5, -13.5, -11.5, -5.6, -10.4); heart.bezierCurveTo(-2.2, -9.8, 0, -6.4, 0, -4.6); heart.bezierCurveTo(0, -6.4, 2.2, -9.8, 5.6, -10.4); heart.bezierCurveTo(13.5, -11.5, 15, 1.5, 0, 12.5);
      c.lineJoin = 'round';
      c.strokeStyle = rgba(C.tattoo, 0.2); c.lineWidth = 2.6; c.stroke(heart);
      c.strokeStyle = rgba(C.tattoo, 0.75); c.lineWidth = 1.15; c.stroke(heart);
      const band = new Path2D(); band.moveTo(-16.5, -3.4); band.quadraticCurveTo(0, -6.4, 16.5, -5.2); band.lineTo(17.2, 3.4); band.quadraticCurveTo(0, 2.4, -15.8, 5.2); band.closePath();
      c.fillStyle = mix(flesh, '#ffffff', 0.12); c.fill(band); c.strokeStyle = rgba(C.tattoo, 0.75); c.lineWidth = 1; c.stroke(band);
      c.fillStyle = rgba(C.tattoo, 0.85); c.font = `900 8.4px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
      c.rotate(-0.05); c.fillText('MUM', 0.5, 2.9);
      c.restore();
    },
  });
  // a sticking plaster, applied with care
  frame(ctx, [-39, -99], -62, () => {
    const pl = rrect(-9.5, -3.9, 19, 7.8, 3.6);
    paint(ctx, K, pl, { col: C.plaster, box: [-9.5, -3.9, 9.5, 3.9], kind: 'cyl', axis: 'x', tex: MAT.linen, ao: 0.5, castK: 0.6, detail: (c) => { c.fillStyle = rgba(lighten(C.plaster, 0.3), 0.8); c.fillRect(-3.2, -3.9, 6.4, 7.8); c.fillStyle = rgba(darken(C.plaster, 0.4), 0.6); for (const x of [-6.9, -5.2, 5.2, 6.9]) for (const y of [-1.3, 1.3]) { c.beginPath(); c.arc(x, y, 0.36, 0, Math.PI * 2); c.fill(); } } });
  });

  // --- the breastplate: it was made for somebody else, and sits on him like a bib. The straps do what they can ---
  for (const [x1, y1, x2, y2] of [[18, -122, 45, -112], [16, -138, 43, -131]]) { const P = poly([[x1, y1 - 2.2], [x2, y2 - 2.2], [x2, y2 + 2.2], [x1, y1 + 2.2]]); paint(ctx, K, P, { col: C.leather, box: [x1, Math.min(y1, y2) - 3, x2, Math.max(y1, y2) + 3], kind: 'cyl', axis: 'x', tex: MAT.leather, texUnit: 2, ao: 0.5 }); }
  const bp = spline([[-30, -147, 0.4], [-38, -134], [-39, -121, 0.4], [-33, -115, 0.35], [-8, -112, 0.4], [16, -116, 0.35], [21, -123, 0.4], [20, -137], [13, -148, 0.4], [-8, -151]], true, 0.6);
  plate(bp, [-39, -151, 21, -112], 'ball', {
    u: 0.42, light: 1.2, rimK: 0.35,
    detail: (c) => {
      fold(c, K, [[-12, -150], [-15, -131], [-12, -113]], 1.0, 0.5); // the keel down the middle
      c.strokeStyle = rgba(Ls, 0.5); c.lineWidth = 1.5; c.lineJoin = 'round'; c.beginPath(); c.moveTo(-36.5, -120.5); c.quadraticCurveTo(-8, -115.5, 18, -121); c.stroke(); // the rolled lower edge
      c.strokeStyle = rgba(K.light.keyCol, 0.4); c.lineWidth = 0.7; c.beginPath(); c.moveTo(-36, -118.4); c.quadraticCurveTo(-8, -113.6, 17, -119); c.stroke();
      rivets(c, [[-33, -127], [-31, -138], [15, -128], [15, -139]], 1.1);
      c.fillStyle = rgba(Ls, 0.5); c.beginPath(); c.ellipse(1, -133, 4.4, 3.2, 0.3, 0, Math.PI * 2); c.fill(); // a dent
      c.strokeStyle = rgba(K.light.keyCol, 0.45); c.lineWidth = 0.6; c.beginPath(); c.ellipse(1, -133, 4.4, 3.2, 0.3, 0.6, 2.6); c.stroke();
    },
  });
  // far shoulder plate, behind the helm
  plate(ellipse(31, -142, 13, 9.5, 0.3), [18, -152, 44, -132], 'ball', { far: 0.7, u: 0.35 });

  // --- neck, chins, and the helm perched on top: a bucket that stops at the ears ---
  const chins = spline([[-20, -149], [-25.5, -153], [-24.5, -159, 0.5], [-19, -162], [5, -162], [9.5, -157], [9, -150], [-5, -146]], true, 0.6);
  paint(ctx, K, chins, {
    col: flesh, box: [-25.5, -162, 9.5, -146], kind: 'cyl', axis: 'x', tex: skinTex, ao: 0.6,
    detail: (c) => { blush(c, -17, -156, 10, 5, 0.42); fold(c, K, [[-23.5, -154.6], [-12, -150.4], [6, -153.6]], 0.8, 0.55); c.fillStyle = rgba('#4d4038', 0.3); c.beginPath(); c.ellipse(-17, -157.5, 8, 3.4, 0.1, 0, Math.PI * 2); c.fill(); },
  });
  frame(ctx, [-7, -158], -4, () => {
    const helm = spline([[-11.4, 1.5, 0.3], [-12.4, -11, 0.4], [-10.4, -21], [0, -24.6], [10.4, -21], [12.4, -11, 0.4], [11.4, 1.5, 0.3], [0, 2.8]], true, 0.6);
    plate(helm, [-12.5, -24.7, 12.5, 2.8], 'cyl', {
      axis: 'y', u: 0.26, light: 1.15,
      detail: (c) => {
        c.fillStyle = '#07060a'; c.fillRect(-11.6, -13.4, 13.2, 2.2); // the sight
        c.fillStyle = rgba(Ls, 0.6); c.fillRect(-11.6, -11.0, 13.2, 0.7);
        c.fillStyle = rgba('#07060a', 0.95); for (const [x, y] of [[-9.4, -6.6], [-9.4, -3.8], [-6.8, -5.2], [-6.8, -2.4], [-4.2, -6.6], [-4.2, -3.8]]) { c.beginPath(); c.arc(x, y, 0.62, 0, Math.PI * 2); c.fill(); } // breathing holes
        fold(c, K, [[3.2, -24], [3.6, -10], [3.2, 2.4]], 0.6, 0.5); // the seam where it was riveted up
        rivets(c, [[5.2, -19.5], [5.4, -10.5], [5.2, -1.5]], 0.75);
        c.fillStyle = rgba(Ls, 0.5); c.beginPath(); c.ellipse(8.2, -15.4, 2.2, 3.0, 0.3, 0, Math.PI * 2); c.fill(); // a dent
        c.strokeStyle = rgba(Ls, 0.55); c.lineWidth = 0.7; c.beginPath(); c.moveTo(-12, -16.6); c.lineTo(12, -16.6); c.stroke(); // the brow band
      },
    });
    // the crown: gold, three points, and no bigger than an egg cup
    frame(ctx, [1.6, -24.6], 9, () => {
      const crown = poly([[-5.6, 0.9], [-6.2, -5.4], [-3.7, -2.7], [-2.0, -6.9], [0, -3.1], [2.0, -6.9], [3.7, -2.7], [6.2, -5.4], [5.6, 0.9]]);
      paint(ctx, K, crown, { col: C.gold, box: [-6.2, -6.9, 6.2, 0.9], kind: 'cyl', axis: 'y', tex: MAT.tin, gloss: 1.2, ao: 0.6, light: 1.5, detail: (c) => { c.fillStyle = rgba(darken(C.gold, 0.35), 0.8); c.fillRect(-6.4, -0.6, 12.8, 0.5); c.fillStyle = C.tomato; c.beginPath(); c.arc(0, -1.5, 0.95, 0, Math.PI * 2); c.fill(); c.fillStyle = C.gem; c.beginPath(); c.arc(-3.7, -1.3, 0.7, 0, Math.PI * 2); c.arc(3.7, -1.3, 0.7, 0, Math.PI * 2); c.fill(); } });
    });
  });

  // --- the near arm, raised, and the club in its fist ---
  const clubA = o.club ?? 12;
  frame(ctx, fistN, clubA, () => {
    // half a tree, banded with iron, the bark still on in places
    const len = 66;
    const P = spline([[-3.6, 12, 0.4], [-3.8, -6], [-5.6, -len * 0.45], [-10.6, -len * 0.72], [-11.8, -len * 0.9], [-6.4, -len - 3.2], [5.4, -len - 2.8], [11.6, -len * 0.88], [10.4, -len * 0.7], [5.6, -len * 0.45], [3.8, -6], [3.6, 12, 0.4]], true, 0.6);
    paint(ctx, K, P, {
      col: C.wood, box: [-11.8, -len - 3.3, 11.7, 12], kind: 'cyl', axis: 'y', tex: MAT.wood, texUnit: 2.2, ao: 0.7,
      detail: (c) => {
        for (let i = 0; i < 6; i++) { const x = -7.4 + i * 2.9; fold(c, K, [[x * 0.4, -8], [x * 0.75, -len * 0.5], [x, -len * 0.97]], 0.6, 0.4); }
        c.fillStyle = rgba(Ls, 0.6); c.beginPath(); c.ellipse(3.6, -len * 0.8, 2.3, 3.3, 0.2, 0, Math.PI * 2); c.fill(); c.beginPath(); c.ellipse(-5.6, -len * 0.66, 1.5, 2.3, 0, 0, Math.PI * 2); c.fill(); // knots
        for (const y of [-len * 0.6, -len * 0.95]) { c.fillStyle = C.ironDark; c.fillRect(-12.5, y, 25, 4.4); rust(c, -12.5, y, 25, 4.4, 0.8, 0.2); c.fillStyle = rgba(Ls, 0.5); c.fillRect(-12.5, y + 4.4, 25, 1.3); rivets(c, [[-6, y + 2.2], [0, y + 2.2], [6, y + 2.2]], 0.8); }
      },
    });
  });
  seg(ctx, K, shN, elbowN, 27, 20, flesh, skinTex, { bulge: 0.08, detail: (c) => { blush(c, 0, 33, 11, 8, 0.35); } });
  seg(ctx, K, elbowN, wristN, 20, 14, flesh, skinTex, {
    on: (len) => {
      // a vambrace that has been let out as far as it will go, and then a bit
      for (const y of [7, 19]) { const s = rrect(-9.4, y, 18.8, 2.4, 1); paint(ctx, K, s, { col: C.leatherDark, box: [-9.4, y, 9.4, y + 2.4], kind: 'cyl', axis: 'y', tex: MAT.leather, ao: 0.6 }); }
      const vb = spline([[-9.6, 3.6], [-2.6, 2.4], [-1.2, len - 5], [-7.6, len - 4]], true, 0.35);
      plate(vb, [-9.6, 2.4, -1.2, len - 4], 'cyl', { axis: 'y', u: 0.3, detail: (c) => { rivets(c, [[-3.4, 8.2], [-3.2, 20.2]], 0.75); } });
      const fist = spline([[-7.4, len - 2.6], [7, len - 2.6], [8.4, len + 5], [5.6, len + 11.4], [-4.4, len + 12], [-8.4, len + 5.4]], true, 0.6);
      paint(ctx, K, fist, {
        col: flesh, box: [-8.4, len - 2.6, 8.4, len + 12], kind: 'ball', tex: skinTex, ao: 0.75,
        detail: (c) => { blush(c, 0, len + 9, 8, 5, 0.45); for (const x of [-4.2, -0.4, 3.4]) fold(c, K, [[x, len + 3.4], [x + 0.4, len + 11.6]], 0.6, 0.45); },
      });
    },
  });
  // the near shoulder plate sits on top of everything: a saucer on a ham
  frame(ctx, [-33, -140], -20, () => {
    const pd = spline([[-14.5, 3.4], [-13.5, -4.6], [-4, -9.6], [8, -8.2], [14.5, -1.4], [13.4, 5.6], [0, 8.6]], true, 0.6);
    plate(pd, [-14.5, -9.6, 14.5, 8.6], 'ball', { u: 0.36, light: 1.2, detail: (c) => { c.strokeStyle = rgba(Ls, 0.5); c.lineWidth = 1.1; c.beginPath(); c.moveTo(-13.5, 2.2); c.quadraticCurveTo(0, 7.4, 13, 3.6); c.stroke(); rivets(c, [[-9.5, 3.6], [0, 6.0], [9.5, 3.9]], 0.85); } });
  });
}

// ---- a carrion crow --------------------------------------------------------------------------------------------

/** A crow on the wing, facing left, body centred on (0, 0). o.helm: the one that came prepared. o.flap: 0..1. */
export function crow(ctx, K, o = {}) {
  const C = K.pal;
  const flap = o.flap ?? 0.85;
  const sheen = (c, x, y, w, h, a = 0.8) => { const g = c.createLinearGradient(x, y, x + w * 0.7, y + h); g.addColorStop(0, rgba(C.crowSheen, a)); g.addColorStop(0.55, rgba(C.crowSheen, 0)); c.fillStyle = g; c.fillRect(x, y, w, h); };
  // a wing, from the shoulder at (0, 0): the arm of it rises to the wrist, and the long feathers fan back from there
  const wing = (far) => {
    ctx.save();
    ctx.scale(1, flap);
    const tips = [[11, -21], [14.2, -18.4], [16.3, -15.2], [17.3, -11.8], [17.2, -8.4], [15.6, -5.4], [13, -3], [10, -1.3], [6.6, 0.3]];
    const pts = [[-0.6, 0.6, 0.4], [0.4, -6.2], [3.6, -13.2], [8, -18.6]];
    tips.forEach(([x, y], i) => { pts.push([x, y, 0.2]); if (i < tips.length - 1) { const [nx, ny] = tips[i + 1]; pts.push([(x + nx) / 2 - (x - 4) * 0.13, (y + ny) / 2 - (y + 13) * 0.13 + 0.6, 0.2]); } });
    pts.push([3, 1.8, 0.4]);
    paint(ctx, K, spline(pts, true, 0.5), {
      col: far ? mix(C.crow, '#000000', 0.2) : C.crow, box: [-1, -21.5, 17.5, 2], kind: 'soft', tex: MAT.feather, far: far ? 0.55 : 0, ao: 0.45, shade: 0.8,
      detail: (c) => {
        sheen(c, -1, -22, 12, 16, 0.7);
        // each long feather, and the shorter ones that cover their roots
        c.strokeStyle = rgba('#06060b', 0.75); c.lineWidth = 0.34; c.lineCap = 'round';
        tips.forEach(([x, y]) => { c.beginPath(); c.moveTo(3.4 + (x - 11) * 0.08, -10.5 + (y + 21) * 0.36); c.lineTo(x - 0.5, y + 0.5); c.stroke(); });
        c.strokeStyle = rgba(C.crowSheen, 0.5); c.lineWidth = 0.3;
        for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(2.4 + i * 0.75, -9.6 + i * 1.7, 1.9, -0.4, 1.3); c.stroke(); }
      },
    });
    ctx.restore();
  };
  // tail
  const tail = spline([[5.6, -1.6], [15.2, -3.2, 0.3], [16.9, -1.4, 0.3], [15.4, -0.4, 0.3], [17.2, 1.2, 0.3], [15.2, 2.0, 0.3], [16.2, 3.6, 0.3], [5.6, 2.6]], true, 0.5);
  paint(ctx, K, tail, { col: C.crow, box: [5.6, -3.2, 17.2, 3.6], kind: 'cyl', axis: 'x', tex: MAT.feather, ao: 0.5, detail: (c) => { sheen(c, 6, -3.5, 12, 4, 0.5); c.strokeStyle = rgba('#06060b', 0.7); c.lineWidth = 0.3; c.beginPath(); c.moveTo(6.5, -0.4); c.lineTo(15.6, -0.6); c.moveTo(6.5, 1.2); c.lineTo(15.4, 1.9); c.stroke(); } });
  frame(ctx, [3.4, -1.6], -16, () => wing(true));
  // legs, trailing
  ctx.save(); ctx.strokeStyle = '#191613'; ctx.lineWidth = 0.6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(2, 3.4); ctx.lineTo(7.2, 5.4); ctx.lineTo(9.4, 4.9); ctx.moveTo(7.2, 5.4); ctx.lineTo(9.2, 6.4); ctx.moveTo(4, 3.4); ctx.lineTo(8.6, 4.2); ctx.stroke(); ctx.restore();
  const body = spline([[-8.4, -2.2], [-4, -4.9], [3.2, -4.3], [8.6, -0.8], [5.4, 3.3], [-1.6, 4.5], [-6.6, 2.6]], true, 0.6);
  paint(ctx, K, body, { col: C.crow, box: [-8.4, -4.9, 8.6, 4.5], kind: 'ball', tex: MAT.feather, ao: 0.6, light: 1.3, detail: (c) => { sheen(c, -8, -5.5, 13, 7); } });
  // head, the heavy beak, the ruff at the throat
  const beak = spline([[-12.4, -5.0, 0.3], [-15.6, -4.4], [-18.6, -2.2, 0.3], [-15.4, -2.0, 0.3], [-12.2, -1.6, 0.3]], true, 0.5);
  paint(ctx, K, beak, { col: C.beak, box: [-18.6, -5, -12.2, -1.6], kind: 'cyl', axis: 'x', gloss: 0.9, ao: 0.5, detail: (c) => { c.strokeStyle = rgba('#000', 0.6); c.lineWidth = 0.22; c.beginPath(); c.moveTo(-18.2, -2.4); c.lineTo(-12.6, -3.0); c.stroke(); } });
  const head = spline([[-13.0, -4.6], [-10.6, -7.4], [-7.2, -7.0], [-5.4, -4.2], [-6.2, -0.8], [-9.6, 0.6, 0.3], [-10.4, -0.6, 0.3], [-12.4, -1.4]], true, 0.6);
  paint(ctx, K, head, {
    col: C.crow, box: [-13, -7.4, -5.4, 0.6], kind: 'ball', tex: MAT.feather, ao: 0.6, light: 1.3,
    detail: (c) => { sheen(c, -13.5, -8, 8, 6); c.strokeStyle = rgba('#06060b', 0.7); c.lineWidth = 0.26; for (const x of [-11.2, -10.2, -9.2, -8.2]) { c.beginPath(); c.moveTo(x, -1.6); c.lineTo(x + 0.5, 0.3); c.stroke(); } },
    over: (c) => { c.fillStyle = '#0a0808'; c.beginPath(); c.arc(-10.8, -4.5, 0.85, 0, Math.PI * 2); c.fill(); c.fillStyle = 'rgba(255,255,255,0.85)'; c.beginPath(); c.arc(-11.05, -4.75, 0.26, 0, Math.PI * 2); c.fill(); c.strokeStyle = rgba(C.crowSheen, 0.7); c.lineWidth = 0.22; c.beginPath(); c.arc(-10.8, -4.5, 1.15, 0, Math.PI * 2); c.stroke(); },
  });
  if (o.helm) { // a kettle hat with a chin strap, as issued
    ctx.save(); ctx.strokeStyle = C.leatherDark; ctx.lineWidth = 0.5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-7.2, -6.2); ctx.quadraticCurveTo(-7.4, -2.2, -9.6, -0.2); ctx.stroke(); ctx.restore();
    frame(ctx, [-9.3, -6.6], -8, () => {
      const brim = ellipse(0, 0, 6.2, 1.45);
      paint(ctx, K, brim, { col: C.iron, box: [-6.2, -1.45, 6.2, 1.45], kind: 'cyl', axis: 'x', tex: MAT.tin, gloss: 0.9, ao: 0.6 });
      const dome = spline([[-3.9, -0.3, 0.3], [-3.2, -4.0], [0, -5.4], [3.2, -4.0], [3.9, -0.3, 0.3]], true, 0.6);
      paint(ctx, K, dome, { col: C.tin, box: [-3.9, -5.4, 3.9, -0.3], kind: 'ball', tex: MAT.tin, gloss: 1, ao: 0.6, light: 1.5, detail: (c) => { c.globalAlpha = 0.55; c.fillStyle = pattern(c, 'rust', 0.06, 1, 1); c.fillRect(-4, -5.5, 8, 5.5); c.globalAlpha = 1; fold(c, K, [[0, -5.3], [0, -0.4]], 0.3, 0.5); } });
    });
  }
  frame(ctx, [0.6, -2.2], 4, () => wing(false));
}
