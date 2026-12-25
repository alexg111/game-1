// The Fletcher, a cut-out figure: separate parts hung on a few joints, each painted in its own frame. Drawn FACING
// LEFT with his feet on (0, 0); the pose that faces right is painted again under a mirrored transform.

import { rgba, mix, lighten } from './color.js';
import { MAT, pattern } from './tex.js';
import { paint, strand, spline, poly, rrect, fold } from './paint.js';
import { RAD, along, frame, ik, seg } from './parts.js';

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
