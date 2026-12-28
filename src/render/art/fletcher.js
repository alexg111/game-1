// The Fletcher: a hooded archer in a quilted jack, about five and three-quarter heads tall. He stands square to us, as an
// archer does, with his head turned along the arrow. Every part is painted in its own frame, facing left, and hung on
// his joints by the pen (rig.js); the joints all follow from the pose (poses.js) and from where he aims.

import { rgba, mix, lighten } from './color.js';
import { MAT, pattern } from './tex.js';
import { paint, strand, spline, poly, rrect, fold } from './paint.js';
import { RAD, along, frame, ik, limb } from './parts.js';
import { bone, clamp, layDown, legs, lerp, lerp2, turn, within } from './rig.js';
import { bow, bowTips, crossbow } from './bows.js';
import { cloakBehind, cloakFront, dressed } from './outfit.js';
import { freeHand } from './poses.js';
import { table } from '../util.js';
import { breadKnife, toastingFork } from '../weapon-art.js';
import { conkerHeld, goose, hanger, pigeon } from './arsenal.js';

/** His proportions, for the poses. */
export const BUILD = Object.freeze({ leg: 34.4, ankle: 3.2, hip: 36.5, settle: -1.2, stance: [10.8, -11.4], tall: 80 });
const THIGH = 17.6;
const SHIN = 16.8;
const TORSO = 22.9; // hips to neck
const SHOULDER = 8.2; // neck to shoulder
const UPPER = 12;
const FORE = 13.6;
const HAIR = '#6b4a2c'; // when it shows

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

// ---- the parts -------------------------------------------------------------------------------------------------

/** The quiver at his hip, mouth at (0, 0). */
function quiver(ctx, K) {
  const C = K.pal;
  const Ls = K.light.shadowCol;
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
}

const thigh = (far) => (ctx, K) => limb(ctx, K, THIGH, 7.0, 5.2, K.pal.hose, MAT.wool, { far, bulge: 0.06 });

/** The lower leg in fitted hose. */
const calf = (far) => (ctx, K) => limb(ctx, K, SHIN, 5.3, 3.5, K.pal.hose, MAT.wool, {
  far, bulge: 0.12, rimK: 0.4,
  detail: (c) => { fold(c, K, [[-2.4, 1.2], [0, 2.0], [2.4, 1.0]], 0.4, 0.45); fold(c, K, [[-2.2, 2.9], [0.2, 3.5], [2.2, 2.7]], 0.3, 0.3); },
});
/** ... and in a boot to mid calf with its top turned down. */
const shin = (far) => (ctx, K) => {
  const C = K.pal;
  calf(far)(ctx, K);
  ctx.translate(0, 7.6);
  limb(ctx, K, SHIN - 7.6, 5.5, 4.4, C.leatherDark, MAT.leather, {
    far, detail: (c) => { fold(c, K, [[-2.4, 5.6], [0, 6.5], [2.2, 5.6]], 0.4, 0.55); fold(c, K, [[-2.2, 7.6], [0.2, 8.3], [2.2, 7.5]], 0.35, 0.45); },
  });
  const cuff = spline([[-3.2, -0.9], [3.2, -1.1], [3.4, 2.4], [-3.4, 2.7]], true, 0.4);
  paint(ctx, K, cuff, { col: C.leather, box: [-3.4, -1.1, 3.4, 2.7], kind: 'cyl', axis: 'y', tex: MAT.leather, far, ao: 0.7, rimK: 0.6 });
};

/** A shoe, its ankle at (0, 0) and its sole 3.2 below. */
const shoe = (far, toe) => (ctx, K) => {
  const C = K.pal;
  const P = spline([[2.7, -1.4, 0.4], [2.9, 3.1, 0.3], [-toe + 0.6, 3.1, 0.3], [-toe - 0.2, 2.1], [-toe + 1.6, 0.8], [-3.4, -0.9], [-2.5, -2.6]], true, 0.6);
  paint(ctx, K, P, {
    col: C.leatherDark, box: [-toe - 0.3, -2.6, 3, 3.2], kind: 'cyl', axis: 'x', tex: MAT.leather, far, ao: 0.7,
    detail: (c) => { c.fillStyle = rgba('#1c130d', 0.85); c.fillRect(-toe - 1, 2.45, toe + 5, 0.9); c.globalAlpha = 0.45 * K.wear + 0.25; c.fillStyle = pattern(c, 'grime', 0.07, 3, 5); c.fillRect(-toe - 1, 0.6, toe + 5, 2.6); },
  });
};

const LEGS = { thigh: THIGH, shin: SHIN, wide: 5.6, half: 5, paintThigh: thigh, paintShin: shin, paintFoot: (far, side) => shoe(far, far ? (side ? 7.6 : 6.4) : 8.8) };

const upperArm = (far) => (ctx, K) => limb(ctx, K, UPPER, 6.0, 5.0, K.pal.woolGreen, MAT.wool, { far, detail: (c) => { fold(c, K, [[-2.4, 7.4], [0, 8.4], [2.4, 7.6]], 0.4, 0.45); fold(c, K, [[-2.2, 9.6], [0, 10.4], [2.2, 9.8]], 0.4, 0.4); } });

/** The bow arm below the elbow, with its bracer. */
function bowForearm(ctx, K) {
  const C = K.pal;
  limb(ctx, K, 10.4, 4.8, 3.6, C.woolGreen, MAT.wool);
  paint(ctx, K, rrect(-2.35, 2.4, 4.7, 6.6, 1), { col: C.leather, box: [-2.35, 2.4, 2.35, 9], kind: 'cyl', axis: 'y', tex: MAT.leather, ao: 0.6, detail: (c) => { c.strokeStyle = rgba(C.linen, 0.7); c.lineWidth = 0.22; c.beginPath(); for (let y = 3.4; y < 8.6; y += 1.3) { c.moveTo(-1.1, y); c.lineTo(1.1, y + 0.6); } c.stroke(); } });
}

/** The drawing arm below the elbow, and the hand in its three-fingered glove. */
function drawForearm(ctx, K) {
  const C = K.pal;
  limb(ctx, K, FORE - 3.4, 5.3, 3.6, C.woolGreen, MAT.wool, { detail: (c) => { fold(c, K, [[-2.4, 1.8], [0, 2.9], [2.4, 1.7]], 0.4, 0.5); fold(c, K, [[-2.0, 4.2], [0, 5.0], [2.0, 4.0]], 0.3, 0.3); } });
  ctx.translate(0, FORE - 3.4);
  limb(ctx, K, 3.4, 3.5, 3.3, C.skin, MAT.skin, {
    ao: 0.75,
    detail: (c) => { c.fillStyle = rgba(C.leatherDark, 0.95); c.fillRect(-2, 1.9, 4, 3); c.strokeStyle = rgba(mix(C.skin, K.light.shadowCol, 0.6), 0.8); c.lineWidth = 0.2; c.beginPath(); for (const x of [-0.6, 0.5]) { c.moveTo(x, 0.8); c.lineTo(x, 3.6); } c.stroke(); },
  });
}

/** The jack from neck to belt, hips at (0, 0), the shoulders tipped by `tilt` degrees: quilted wool. */
const jack = (tilt) => (ctx, K) => {
  const c1 = SHOULDER * Math.cos(tilt * RAD);
  const s1 = SHOULDER * Math.sin(tilt * RAD);
  const f = [-c1, 1 - TORSO - s1];
  const b = [c1, 1 - TORSO + s1];
  const body = spline([
    [f[0] - 0.4, f[1] - 1.4], [f[0] - 0.9, f[1] + 5], [-6.7, -8, 0.4], [-6.9, -4.6, 0.3], [6.9, -5.4, 0.3], [6.9, -8, 0.4],
    [b[0] + 0.9, b[1] + 5], [b[0] + 0.4, b[1] - 1.4], [0, -TORSO - 1.2],
  ], true, 0.55);
  paint(ctx, K, body, {
    col: K.pal.woolGreen, box: [-9.8, -TORSO - 3, 9.8, -5], kind: 'cyl', axis: 'y', tex: MAT.wool, ao: 0.5, bounce: false,
    detail: (c) => { // the quilting: stitched channels, each a little roll of padding
      for (let i = -3; i <= 3; i++) fold(c, K, [[i * 2.2, 2 - TORSO], [i * 2, -14], [i * 1.8, -5]], 0.34, 0.42);
    },
  });
};

/**
 * The skirt of the jack from the belt to mid thigh, hips at (0, 0): it hangs on the thighs, the foremost at `a` degrees
 * forward and the hindmost at `b`.
 */
const skirt = (a, b) => (ctx, K) => {
  const C = K.pal;
  const at = (deg, side, len, out) => { const s = Math.sin(deg * RAD); const c = Math.cos(deg * RAD); return [side - s * len - c * out, 0.5 + c * len - s * out]; };
  const f = at(a, -2, 10.6, 4.9 - Math.max(0, a - 40) * 0.05);
  const h = at(b, 2, 10.6, -4.9);
  const f1 = at(a, -2, 11.4, 1);
  const h1 = at(b, 2, 11.4, -1);
  const low = Math.max(f1[1], h1[1]) * 0.55 + 5.4;
  const P = spline([[-6.7, -6.4, 0.3], [-8.2, -1.2], [...f, 0.3], [...f1, 0.3], [-1.6, low, 0.3], [2.2, low + 0.5, 0.3], [...h1, 0.3], [...h, 0.3], [8.4, -1.2], [6.9, -7, 0.3]], true, 0.55);
  const x0 = Math.min(f[0], -8.5) - 0.5;
  const x1 = Math.max(h[0], 8.5) + 0.5;
  const y1 = Math.max(low, f1[1], h1[1]) + 1;
  paint(ctx, K, P, {
    col: C.woolGreen, box: [x0, -8, x1, y1], kind: 'cyl', axis: 'y', tex: MAT.wool, ao: 0.6,
    detail: (c) => {
      const hem = (t) => (t < 0.5 ? lerp2(f, [0, low], t * 2) : lerp2([0, low], h, t * 2 - 1));
      for (let i = 0; i < 7; i++) { const e = hem((i + 0.5) / 7); fold(c, K, [[(i - 3) * 1.8, -8], [(i - 3) * 2.3, 0], [e[0], e[1] + 1]], 0.34, 0.42); }
      // it gathers under the belt
      fold(c, K, [[-4.6, -4.6], [lerp(-6.2, f[0], 0.45), 3], [f[0] * 0.72, f[1] + 1]], 0.6, 0.5);
      fold(c, K, [[3.2, -4.6], [lerp(4.4, h[0], 0.4), 3.4], [h[0] * 0.55, h[1] + 1]], 0.6, 0.5);
      // a patch, and the mud of the road at the hem
      frame(c, [-4.6 - Math.sin(a * RAD) * 5, 4.6 - Math.abs(a) * 0.03], a * 0.7, () => {
        c.fillStyle = rgba(mix(C.hose, C.linen, 0.35), 0.92); c.beginPath(); c.moveTo(-1.8, -1); c.lineTo(1.7, -1.4); c.lineTo(2, 2.2); c.lineTo(-1.4, 2.7); c.closePath(); c.fill();
        c.strokeStyle = rgba('#2c2118', 0.8); c.lineWidth = 0.2; c.setLineDash([0.5, 0.45]); c.stroke(); c.setLineDash([]);
      });
      c.globalAlpha = 0.5 * K.wear + 0.25; c.fillStyle = pattern(c, 'grime', 0.13, 4, 2); c.fillRect(x0, 3, x1 - x0, y1); c.globalAlpha = 1;
    },
  });
};

/** Belt, buckle and pouch, hips at (0, 0). */
function belt(ctx, K) {
  const C = K.pal;
  paint(ctx, K, poly([[-7.2, -7], [7.4, -7.7], [7.7, -5.3], [-7.5, -4.5]]), { col: C.leatherDark, box: [-7.5, -7.7, 7.7, -4.5], kind: 'cyl', axis: 'x', tex: MAT.leather, ao: 0.6 });
  const tail = new Path2D(); tail.moveTo(-3.4, -5.6); tail.quadraticCurveTo(-4.6, -1.7, -3.5, 1);
  strand(ctx, K, tail, C.leatherDark, 1.4, { dark: mix(C.leatherDark, K.light.shadowCol, 0.5) });
  paint(ctx, K, rrect(-4.7, -7.3, 2.9, 3.1, 0.5), { col: C.brass, box: [-4.7, -7.3, -1.8, -4.2], kind: 'ball', tex: MAT.tin, gloss: 1, ao: 0.6, detail: (c) => { c.fillStyle = rgba('#21160d', 0.8); c.fillRect(-3.9, -6.5, 1.3, 1.5); } });
  const pouch = spline([[1.6, -5.7], [6.2, -6.1], [6.8, -0.8], [4.0, 0.4], [1.3, -1.1]], true, 0.6);
  paint(ctx, K, pouch, { col: C.leather, box: [1.3, -6.1, 6.8, 0.4], kind: 'ball', tex: MAT.leather, ao: 0.7, detail: (c) => { fold(c, K, [[1.6, -3.8], [4, -2.9], [6.5, -4]], 0.35, 0.5); } });
}

/** His neck, down to `y`. */
const nape = (ctx, K, y) => paint(ctx, K, poly([[-3.6, -3.4], [1.6, -3.6], [1.8, y - 0.2], [-3.4, y + 0.2]]), { col: mix(K.pal.skin, K.light.shadowCol, 0.35), box: [-4, -4, 2.4, y + 0.4], kind: 'cyl', axis: 'y', tex: MAT.skin, ao: 0.6, shade: 1.2, cast: false });

/** The cape of his hood over the shoulders, neck at (0, 0). `puff` -1..2: how far the air has got under it. */
const mantle = (puff) => (ctx, K) => {
  const C = K.pal;
  const u = Math.max(0, puff) * 2.6;
  const d = Math.min(0, puff) * -1;
  nape(ctx, K, 4.6); // and the collar of the jack, in the opening
  const P = spline([
    [-2.4, -3], [-7.8, -1.8 - u * 0.3], [-11.4 - u * 0.3, 1.6 - u * 0.7, 0.5], [-12 - u * 0.5 + d, 6.6 - u * 1.4 + d, 0.4], [-9.6 - u * 0.2, 8.6 - u + d, 0.4], [-6.4, 7.2 - u * 0.4 + d, 0.4], [-3.4, 4.6, 0.5], [-0.4, 3.4, 0.5],
    [3.2, 5.2, 0.5], [6.6 + u * 0.2, 7.6 - u * 0.5 + d, 0.4], [9.4 + u * 0.6, 7.4 - u * 1.2 + d, 0.4], [10.6 + u * 0.9, 4.6 - u * 1.4, 0.4], [10.2 + u * 0.5, 1 - u * 0.8, 0.5], [7.4, -2.1 - u * 0.3], [3, -3.1],
  ], true, 0.5);
  paint(ctx, K, P, {
    col: C.woolRed, box: [-13.5, -6, 14, 10], kind: 'soft', tex: MAT.wool, ao: 0.7,
    detail: (c) => {
      for (const [x, s] of [[-8.6, -1], [-5.4, -0.5], [5.2, 0.6], [8.4, 1]]) fold(c, K, [[x * 0.5, -1.8], [x * 0.85, 2.4 - u * 0.4], [x + s * 0.6, 8 - u]], 0.5, 0.5);
      c.globalAlpha = 0.35 * K.wear + 0.15; c.fillStyle = pattern(c, 'grime', 0.12, 2, 8); c.fillRect(-14, 2 - u, 28, 11); c.globalAlpha = 1;
    },
  });
};

/** His head in profile, centre at (0, 0): what shows of the face, and the hood round it, or (`bare`) his own hair. `out`: dazed. */
const head = (out, bare) => (ctx, K) => {
  const C = K.pal;
  const Ls = K.light.shadowCol;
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
      const k = out ? 0.6 : 1;
      g.addColorStop(0, rgba(Ls, 0.9 * k)); g.addColorStop(0.55, rgba(Ls, 0.6 * k)); g.addColorStop(1, rgba(Ls, 0));
      c.globalCompositeOperation = 'multiply'; c.fillStyle = g; c.fillRect(-7, -3.6, 8, 5.4);
      c.globalCompositeOperation = 'source-over';
      c.lineCap = 'round';
      c.strokeStyle = rgba('#20140f', 0.85); c.lineWidth = 0.4; c.beginPath();
      if (out) { c.moveTo(-4.8, -2.1); c.lineTo(-3.1, -2.5); } else { c.moveTo(-4.95, -1.5); c.lineTo(-3.2, -1.35); } // the brow
      c.stroke();
      c.lineWidth = 0.34; c.beginPath();
      if (out) { c.moveTo(-4.6, -0.8); c.quadraticCurveTo(-4, -0.3, -3.4, -0.7); } else { c.moveTo(-4.6, -0.7); c.lineTo(-3.5, -0.62); } // an eye: shut, or narrowed on the target
      c.stroke();
      if (!out) { c.fillStyle = rgba('#fff4dc', 0.55); c.beginPath(); c.arc(-4.25, -0.72, 0.13, 0, Math.PI * 2); c.fill(); }
      c.strokeStyle = rgba('#5a2d22', 0.75); c.lineWidth = 0.28; c.beginPath(); // the mouth: open, or set
      if (out) c.ellipse(-4.6, 3, 0.55, 0.4, 0, 0, Math.PI * 2); else { c.moveTo(-5.15, 2.85); c.lineTo(-4.0, 2.95); }
      c.stroke();
      c.strokeStyle = rgba(mix(C.skin, Ls, 0.6), 0.7); c.lineWidth = 0.26; c.beginPath(); c.moveTo(-5.2, 1.6); c.quadraticCurveTo(-4.7, 1.9, -4.5, 1.4); c.stroke(); // the wing of the nose
    },
  });
  if (bare) {
    const hair = spline([[-4.9, -3.2, 0.3], [-4.4, -5.6], [-1, -7.2], [3, -6.4], [5.4, -3.4], [5.4, 0.6], [4, 4.2, 0.3], [1.6, 4.6, 0.3], [0.7, 1.4], [0.5, -0.8], [-1, -2.6, 0.3], [-3, -2.7]], true, 0.55);
    paint(ctx, K, hair, { col: HAIR, box: [-5, -7.3, 5.6, 4.7], kind: 'ball', tex: [['fiber', 0.1, 'overlay', 0.8]], ao: 0.7, detail: (c) => { fold(c, K, [[-3.6, -5.6], [1.6, -4.4], [3.6, 2]], 0.4, 0.5); fold(c, K, [[-1.4, -6.6], [3.6, -4], [4.6, 1]], 0.35, 0.4); } });
    return;
  }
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
};

/** A pheasant's tail feather in the hood, quill at (0, 0): the one vanity. */
function plume(ctx, K) {
  const C = K.pal;
  const vane = spline([[0, 0.6], [0.95, -2.4], [1.05, -7.5], [0.3, -12.4], [-0.45, -8.6], [-0.8, -4.4], [-0.5, -1.2]], true, 0.6);
  paint(ctx, K, vane, {
    col: mix(C.feather, C.wood, 0.42), box: [-0.9, -12.4, 1.2, 0.6], kind: 'soft', tex: MAT.feather, ao: 0.4,
    detail: (c) => { c.strokeStyle = rgba('#3b2616', 0.75); c.lineWidth = 0.42; for (let y = -1.6; y > -12; y -= 1.5) { c.beginPath(); c.moveTo(-1.2, y + 0.7); c.lineTo(0.2, y); c.lineTo(1.4, y + 0.6); c.stroke(); } c.strokeStyle = rgba('#f4e3b4', 0.8); c.lineWidth = 0.18; c.beginPath(); c.moveTo(0, 0.6); c.quadraticCurveTo(0.5, -6, 0.3, -12.1); c.stroke(); },
  });
}

/** His travelling cape thrown wide for a glide, neck at (0, 0): one of four beats of its flutter. */
const cape = (beat) => (ctx, K) => {
  const C = K.pal;
  const w = Math.sin((beat / 4) * Math.PI * 2) * 1.6;
  const v = Math.cos((beat / 4) * Math.PI * 2) * 1.6;
  const P = spline([
    [-6, 1, 0.3], [-9, -9 + w * 0.3], [-4, -20 + w], [8, -27 + v * 0.7], [24, -28 + w], [39, -21 + v], [46, -10 - w, 0.3],
    [40, -11 - v * 0.6, 0.3], [35, -7 + w, 0.3], [29, -9.5, 0.3], [23, -4.5 - w, 0.3], [18, -6, 0.3], [12, 1 + v * 0.5, 0.3], [6, 3, 0.3],
  ], true, 0.55);
  paint(ctx, K, P, {
    col: mix(C.woolRed, C.leatherDark, 0.28), box: [-10, -30, 47, 4], kind: 'ball', tex: MAT.wool, texUnit: 1.4, ao: 0.6,
    detail: (c) => {
      for (const [x, y, m, n] of [[45, -12, 24, -19], [35, -8, 19, -15], [23, -5, 13, -11], [-5, -16, -3, -8]]) fold(c, K, [[2, 0], [m, n + w * 0.4], [x, y]], 0.9, 0.55);
      frame(c, [21, -19], -14, () => { // mended, more than once
        c.fillStyle = rgba(mix(C.woolGreen, C.linen, 0.25), 0.95); c.fillRect(-3, -2.4, 6.4, 5.2);
        c.strokeStyle = rgba('#2a1d16', 0.85); c.lineWidth = 0.3; c.setLineDash([0.8, 0.7]); c.strokeRect(-3, -2.4, 6.4, 5.2); c.setLineDash([]);
      });
      c.globalAlpha = 0.5 * K.wear + 0.2; c.fillStyle = pattern(c, 'grime', 0.2, 3, 2); c.fillRect(-10, -14, 58, 18); c.globalAlpha = 1;
    },
  });
};

/** How gear sits on him: see outfit.js. */
const FIT = {
  torso: TORSO, shoulder: SHOULDER, arm: [UPPER, 6.6, 5.6], leg: [SHIN, 5.7, 4.7], fore: 8.4, ankle: 3.2,
  chest: 'jack', skirted: true, skirt: [7.1, 8.6, 2, 5.1], helm: [0.3, -2.7, 0.98],
  bare: { head: (out) => head(out, true), shin: calf, neck: (ctx, K) => nape(ctx, K, 1.6) },
};

// ---- putting him together --------------------------------------------------------------------------------------

/**
 * Draw him.
 * @param {object} plain  the pen: see rig.js
 * @param {object} p     the pose, from poses.js
 * @param {object} act   aim: degrees above level; pull 0..1: how far the string is drawn; hand: where the string hand is,
 *                       0 at the bow, 1 at the jaw, more when it has just let go; loaded: an arrow on the string;
 *                       raise 0..1: the bow up and ready; kick 0..1: the moment after a shot; family of the weapon; clock;
 *                       wear: what he has on (outfit.js)
 * @returns {number[]} where the arrow leaves the bow
 */
export function fletcher(plain, p, act) {
  const { aim } = act;
  const pen = dressed(plain, act.wear, FIT);
  const up = Math.max(0, aim);
  const dn = Math.max(0, -aim);
  const ready = act.raise * (1 - p.low);
  const single = SINGLE[act.held];
  const blades = act.family === 'knife' || !!single; // no bow in it
  const into = !blades ? 0 : act.held === 'toastingfork' || single ? 15 * Math.max(0, act.push) * (single ? 0.6 : 1) : 14 * act.follow; // he goes in after a blow
  const lean = p.lean + into * ready - (4 + up * 0.15 - dn * 0.24 + 5 * act.kick) * lerp(0.5, 1, ready) * (1 - p.low); // he bends at the waist to aim up or down
  const hip = [-p.u, -p.h];
  const back = (x, y) => turn(hip, -lean, x, y);
  const neck = back(0, -TORSO);
  const tilt = clamp(aim * 0.42 * lerp(0.6, 1, ready), -30, 34) * (1 - p.low) - lean * 0.45; // the shoulders tip with the shot
  const shBow = turn(neck, tilt, -SHOULDER, 1);
  const shDraw = turn(neck, tilt, SHOULDER, 1);
  const nod = clamp(aim, -70, 78) * 0.42 * (1 - p.low) + p.head;
  const headC = turn(neck, nod * 0.5, -1.4, -6.7);

  layDown(pen, p, 9);

  cloakBehind(pen, act, p, neck);
  if (p.wide > 0.05 && !act.wear.cloak) pen.part(`cape${Math.floor(act.clock * 11) % 4}`, turn(neck, 0, 1, 1), -lean * 0.5 - 24 * (1 - p.wide), [-12, -32, 50, 8], cape(Math.floor(act.clock * 11) % 4), false, p.wide);
  const [ka, kb] = legs(pen, p, lean, LEGS);

  // the arms, from the arrow back to the shoulders
  const A = (blades && p.low < 0.5 ? knifeArms : aimArms)(act, { neck, tilt, shBow, shDraw, headC, nod, ready, p });
  bone(pen, 'armB', shBow, A.elbowBow, UPPER, 4, upperArm(0));
  bone(pen, 'armD', shDraw, A.elbowDraw, UPPER, 4, upperArm(0.25));

  const tq = clamp(Math.round((tilt + lean) / 8), -4, 5) * 8;
  pen.part(`jack${tq}`, hip, -lean, [-11, -30, 18, 7], (c, K) => { frame(c, [9.2, -9.4], 26, () => quiver(c, K)); jack(tq)(c, K); }); // the quiver behind him, at his hip
  pen.part(`skirt${ka},${kb}`, hip, -lean, [-19, -9, 19, 17], (c, K) => { skirt(ka, kb)(c, K); belt(c, K); }, true);

  if (act.family === 'crossbow') {
    pen.part(`crossbow${act.loaded ? 1 : 0}`, A.grip, A.turn, [-28, -13, 14, 13], crossbow(act.loaded));
  }
  const wrist = along(A.elbowBow, A.fist, Math.hypot(A.fist[0] - A.elbowBow[0], A.fist[1] - A.elbowBow[1]) - 3.2);
  bone(pen, 'foreB', A.elbowBow, wrist, 10.4, 4, bowForearm, true);
  if (blades) { if (p.low < 0.5) A.near(pen); } else if (act.family !== 'crossbow') {
    const tall = act.family === 'longbow';
    const q = Math.round(act.pull * 4) / 4;
    pen.part(`${tall ? 'long' : 'short'}bow${q}`, A.nockTo, A.turn, [-4, -36, 13, 36], (c, K) => { bow(tall, q)(c, K); fist(c, K); });
  } else pen.part('fist', A.fist, A.turn, [-3, -2, 3, 6], fist);

  const puff = clamp(Math.round(p.lift + Math.max(0, p.wind) * 0.35), -1, 1);
  pen.part(`mantle${puff}`, neck, tilt, [-15, -8, 16, 11], mantle(puff), true);
  cloakFront(pen, act, neck, tilt, FIT);
  pen.part('plume', turn(headC, nod, 1.2, -5.2), nod + 34 + p.wind * 26 - p.lift * 20, [-2, -13, 2, 1.5], plume);
  pen.part(p.low > 0.5 ? 'headOut' : 'head', headC, nod, [-7.5, -8, 9.5, 9.5], head(p.low > 0.5), true);

  if (blades && p.low < 0.5) A.far(pen);
  if (act.family !== 'crossbow' && !blades && p.low < 0.5) { // the string runs behind the fingers
    const [ta, tb] = bowTips(act.family === 'longbow', act.pull).map((q) => turn(A.nockTo, A.turn, q[0], q[1]));
    const dark = rgba(mix(pen.K.pal.linen, pen.K.light.shadowCol, 0.5), 0.95);
    const mid = act.kick > 0 ? turn(A.string, A.turn, Math.sin(act.clock * 190) * 1.5 * act.kick, 0) : A.string; // it hums
    pen.line([ta, mid, tb], 0.42, dark);
    if (pen.fine) pen.line([ta, mid, tb].map((q) => [q[0] - 0.12, q[1]]), 0.18, rgba(lighten(pen.K.pal.linen, 0.2), pen.K.light.amb ? 0.6 : 0.9));
    if (act.loaded) pen.part('arrow', A.string, A.turn, [-36, -3, 1, 3], (c, K) => arrow(c, K, 30));
  }
  bone(pen, 'foreD', A.elbowDraw, A.hand, FORE, 4, drawForearm, true);
  return A.nockTo;
}

// What is held in one hand and let go of: the name of the part, its painter, what it covers, how it is turned at rest and
// when it is about to go, and where it is held, in its own frame.
const SINGLE = table({
  champconker: ['conker', conkerHeld, [-9, -1, 9, 30], 0, 0, [0, 0]],
  coathanger: ['hanger', hanger, [-22, -18, 22, 10], 80, 60, [4, 14]],
  homingpigeons: ['pigeon', pigeon(4), [-15, -9, 18, 8], 0, -10, [0, -5]],
  loosegoose: ['goose', goose(4), [-28, -26, 25, 16], 4, -8, [0, -2]],
});

/**
 * With cutlery: a knife in each hand, taking turns, the one that waits held up in front of him; or both hands on a long fork.
 * near, far: draw what each hand holds, before the forearm that holds it.
 */
function knifeArms(act, { neck, tilt, shBow, shDraw, headC, nod, ready, p }) {
  const { aim } = act;
  const av = [-Math.cos(aim * RAD), -Math.sin(aim * RAD)];
  const nothing = () => {};
  const joints = (fistC, hand) => ({ turn: aim, nockTo: fistC, fist: fistC, grip: null, string: hand, hand, elbowBow: ik(shBow, fistC, UPPER, FORE, -1), elbowDraw: ik(shDraw, hand, UPPER, FORE, -1) });
  if (SINGLE[act.held]) { // the near hand has it; the other is out for balance
    const [name, draw, box, slack, taut, [gx, gy]] = SINGLE[act.held];
    const out = lerp(14, 23, Math.max(0, act.push));
    const fore = within(shBow, lerp2([shBow[0] - 10, shBow[1] + 13 - 12 * p.arms], [shBow[0] + av[0] * out, shBow[1] + av[1] * out - 7 * Math.max(0, -act.push)], ready), UPPER + FORE - 1);
    const rear = freeHand(act, lerp2([shDraw[0] + 6, shDraw[1] + 17 - 13 * p.arms], [shDraw[0] + 9, shDraw[1] + 8], ready), shDraw, turn(headC, nod, -7, 3), 23);
    const deg = lerp(slack, taut + (act.held === 'coathanger' ? aim : 0), ready);
    return { ...joints(fore, rear), near: (pen) => { if (act.loaded) pen.part(name, turn(fore, deg, gx, gy), deg, box, draw); pen.part('fist', fore, lerp(-40, aim, ready), [-3, -2, 3, 6], fist); }, far: nothing };
  }
  if (act.held === 'toastingfork') {
    const point = lerp(52, aim, ready);
    const dir = [-Math.cos(point * RAD), -Math.sin(point * RAD)];
    const chest = turn(neck, tilt * 0.6, 1, 11 - 5 * p.arms);
    const rear = freeHand(act, within(shDraw, [chest[0] + av[0] * 13 * act.push * ready, chest[1] + av[1] * 13 * act.push * ready], UPPER + FORE - 1), shDraw, turn(headC, nod, -7, 3), 23);
    const butt = [rear[0] - dir[0] * 5, rear[1] - dir[1] * 5];
    const fore = within(shBow, [butt[0] + dir[0] * 25, butt[1] + dir[1] * 25], UPPER + 13);
    return { ...joints(fore, rear), nockTo: [butt[0] + dir[0] * 60, butt[1] + dir[1] * 60], near: (pen) => { pen.part('toastingfork', butt, point, [-85, -7, 4, 7], toastingFork); pen.part('fist', fore, point, [-3, -2, 3, 6], fist); }, far: nothing };
  }
  const blow = (sh) => { const a = (aim + act.swing) * RAD; const r = lerp(13, 24, act.reach); return [sh[0] - Math.cos(a) * r, sh[1] - Math.sin(a) * r]; };
  const wait = (sh, out) => [sh[0] + av[0] * out - 1, sh[1] + av[1] * out + 7 - 9 * p.arms];
  const left = act.shots % 2 === 1; // whose turn it is
  const rest = [[shBow[0] - 5, shBow[1] + 18 - 14 * p.arms], [shDraw[0] + 5, shDraw[1] + 18 - 14 * p.arms]];
  const fore = lerp2(rest[0], left ? wait(shBow, 15) : blow(shBow), ready);
  const back = freeHand(act, lerp2(rest[1], left ? blow(shDraw) : wait(shDraw, 17), ready), shDraw, turn(headC, nod, -7, 3), 23);
  const knife = (pen, at, striking) => pen.part('breadknife', at, lerp(-58, striking ? aim + act.swing : aim + 48, ready), [-31, -5, 6, 6], breadKnife);
  return {
    ...joints(fore, back), nockTo: left ? back : fore,
    near: (pen) => { knife(pen, fore, !left); pen.part('fist', fore, lerp(-58, left ? aim + 48 : aim + act.swing, ready), [-3, -2, 3, 6], fist); },
    far: (pen) => knife(pen, back, left),
  };
}

/** The fist round the grip of a bow, just under where the arrow crosses it at (0, 0). */
function fist(ctx, K) {
  const C = K.pal;
  const P = spline([[-1.9, -0.3], [0.6, -0.9], [2.0, 0.6], [2.1, 3.2], [0.4, 4.4], [-1.9, 3.6]], true, 0.6);
  paint(ctx, K, P, { col: C.skin, box: [-1.9, -0.9, 2.1, 4.4], kind: 'ball', tex: MAT.skin, ao: 0.75, detail: (c) => { c.strokeStyle = rgba(mix(C.skin, K.light.shadowCol, 0.6), 0.8); c.lineWidth = 0.22; c.beginPath(); for (const y of [0.8, 1.8, 2.8]) { c.moveTo(-1.8, y); c.lineTo(0.5, y - 0.2); } c.stroke(); } });
}

const BRACE = 4.4; // the grip to the string of a bow at rest

/** Where the hands and elbows go. The arrow lies exactly along the aim; everything else gives way to it. */
function aimArms(act, b) {
  const { aim, hand } = act;
  const { neck, tilt, shBow, shDraw, headC, nod, ready, p } = b;
  const av = [-Math.cos(aim * RAD), -Math.sin(aim * RAD)]; // the way the arrow points
  const pv = [av[1], -av[0]]; // square to it: down the bow
  if (p.low > 0.5) return limp(b);
  const jaw = turn(headC, nod, -1.2, 5.1); // the string hand comes to the jaw
  const chest = turn(neck, tilt * 0.6, -1.5, 9.5 - 6 * p.arms);
  const anchor = lerp2(chest, jaw, ready);
  const cross = act.family === 'crossbow';
  const reach = lerp(17.5, 25.2, ready) - (cross ? 5 : 0) - act.kick * 0.8 - (hand < 0.5 ? 4 * (1 - hand * 2) * ready : 0); // shoulder to grip: he gives a little to nock the next one
  const ex = anchor[0] - shBow[0];
  const ey = anchor[1] - shBow[1];
  const bq = ex * av[0] + ey * av[1];
  const len = Math.max(BRACE + 1, -bq + Math.sqrt(Math.max(0, bq * bq - (ex * ex + ey * ey - reach * reach)))); // the length of the full draw
  const on = (d) => [anchor[0] + av[0] * d, anchor[1] + av[1] * d];
  const nockTo = on(len); // where the arrow crosses the bow
  const fistAt = [nockTo[0] + pv[0] * 1.7, nockTo[1] + pv[1] * 1.7];
  const string = on((len - BRACE) * (1 - act.pull));
  let at = act.loaded ? string : on((len - BRACE) * (1 - hand) - (hand > 1 ? 14 * (hand - 1) : 0));
  let grip = null;
  let fistC = fistAt;
  if (cross) { // the stock lies along the aim: one hand under it, one at the tiller
    grip = on(len - 6 - act.kick * 3);
    fistC = turn(grip, aim, -6, 1.6);
    at = turn(grip, aim, 7.4, 2.4);
  }
  at = freeHand(act, at, shDraw, turn(headC, nod, -7, 3), 23);
  // the elbow of the drawing arm goes straight back at full draw, and out to the side when the hand is at the bow
  const full = [shDraw[0] + 8.4 * Math.cos(tilt * RAD) - 2 * Math.sin(tilt * RAD), shDraw[1] + 8.4 * Math.sin(tilt * RAD) + 2 * Math.cos(tilt * RAD)];
  const bent = ik(shDraw, at, UPPER, FORE, -1);
  const e = (cross ? 0.35 : clamp(hand, 0, 1)) * (1 - (act.deedW || 0)); // (a loaded string takes the hand with it)
  return {
    turn: aim, nockTo, fist: fistC, grip, string, hand: at,
    elbowBow: ik(shBow, fistC, UPPER, FORE, -1), elbowDraw: lerp2(bent, full, e * e * (3 - 2 * e)),
  };
}

/** Knocked flat: the bow lies along him, held to his chest out of habit; the other arm is thrown out past his head. */
function limp({ neck, shBow, shDraw }) {
  const nockTo = [neck[0] - 10.5, neck[1] + 17];
  const hand = [shDraw[0] - 4, shDraw[1] - 21];
  return { turn: 0, nockTo, fist: [nockTo[0] + 0.4, nockTo[1] + 2], grip: nockTo, string: nockTo, hand, elbowBow: ik(shBow, nockTo, UPPER, FORE, 1), elbowDraw: [shDraw[0] - 3, shDraw[1] - 11] };
}
