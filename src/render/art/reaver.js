// The Reaver: a broad man in worn mail with a ginger beard, who throws axes. Five heads tall and nearly half as wide. His
// one concession to comfort is the woolly hat under his helm; the helm has a hole in the top, and the bobble has found it.
// Built and posed like the Fletcher (see rig.js), facing left.

import { rgba, mix, mul, lighten, darken } from './color.js';
import { MAT, pattern } from './tex.js';
import { localDir, paint, strand, spline, poly, rrect, fold, ellipse } from './paint.js';
import { RAD, ik, limb } from './parts.js';
import { bone, clamp, layDown, legs, lerp, lerp2, turn, within } from './rig.js';
import { axe, greatAxe, hammer } from '../weapon-art.js';
import { cloakBehind, cloakFront, dressed } from './outfit.js';
import { freeHand } from './poses.js';
import { table } from '../util.js';
import { ANYBODYS, clapper, flailHandle, flask, gong, gongStick, inHand, pump, torch } from './arsenal.js';

export const BUILD = Object.freeze({ leg: 29, ankle: 3.6, hip: 31.8, settle: -0.6, stance: [9.6, -10.2], tall: 74 });
const THIGH = 15;
const SHIN = 14.2;
const TORSO = 22;
const SHOULDER = 10.6;
const UPPER = 10.8;
const FORE = 12.4;

const GINGER = '#b8602a';
const WOOL = '#5a7184'; // the tunic under the mail, and the hat
const FUR = '#8a7358';

/** Rows of iron rings over what is already painted, inside `box`. */
function mail(c, K, [x0, y0, x1, y1]) {
  const lit = rgba(mix(K.pal.tin, K.light.keyCol, 0.4), 0.62);
  const dark = rgba(mix(K.light.shadowCol, '#000000', 0.35), 0.7);
  for (const [col, dy, w] of [[dark, 0.22, 0.42], [lit, 0, 0.3]]) {
    c.strokeStyle = col; c.lineWidth = w; c.beginPath();
    for (let y = y0, r = 0; y < y1; y += 1.05, r++) for (let x = x0 + (r % 2) * 0.72; x < x1; x += 1.44) { c.moveTo(x + 0.62, y + dy); c.arc(x, y + dy, 0.62, 0.1, Math.PI - 0.1); }
    c.stroke();
  }
  c.globalAlpha = 0.75 * K.wear; c.fillStyle = pattern(c, 'rust', 0.14, x0, y1); c.fillRect(x0, y0, x1 - x0, y1 - y0); c.globalAlpha = 1;
}

/**
 * Fur or hair growing from an edge: tapering locks from `n` places along `pts`, lying the way of `out`, about `len` long
 * and `w` thick. Each picks its own length, lean and shade, but always the same ones. `mid` [x, y, r]: the middle of the
 * whole pelt, for the light on its roundness.
 */
function tufts(ctx, K, pts, n, out, len, col, w, mid) {
  const L = K.light;
  const [lx, ly] = localDir(ctx, L.dir[0], L.dir[1]);
  const base = L.amb ? mul(col, L.amb) : col;
  ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const t = (i / Math.max(1, n - 1)) * (pts.length - 1);
    const j = Math.min(pts.length - 2, Math.floor(t));
    const x = lerp(pts[j][0], pts[j + 1][0], t - j);
    const y = lerp(pts[j][1], pts[j + 1][1], t - j);
    const r = (k) => ((i * k) % 11) / 10 - 0.5;
    const a = Math.atan2(out[1], out[0]) + r(7) * 0.7;
    const l = len * (1 + r(3) * 0.8);
    const c = Math.cos(a);
    const s = Math.sin(a);
    const bend = r(5) * l * 0.45;
    const lit = mid ? ((x + c * l * 0.4 - mid[0]) * lx + (y + s * l * 0.4 - mid[1]) * ly) / mid[2] : 0;
    const shade = clamp(lit * 0.62 + r(4) * 0.5, -1, 1);
    const tone = shade > 0 ? mix(base, L.keyCol, shade * L.keyAmt) : mix(base, L.shadowCol, -shade * L.shadowAmt);
    const mx = x + c * l * 0.55 - s * bend;
    const my = y + s * l * 0.55 + c * bend;
    ctx.fillStyle = tone;
    ctx.beginPath(); ctx.moveTo(x - s * w, y + c * w);
    ctx.quadraticCurveTo(mx - s * w * 0.7, my + c * w * 0.7, x + c * l, y + s * l);
    ctx.quadraticCurveTo(mx + s * w * 0.7, my - c * w * 0.7, x + s * w, y - c * w);
    ctx.fill();
    // hairs in it: one that catches the light and one that does not
    for (const [o, tint, alpha] of [[-0.45, L.keyCol, 0.3 + 0.25 * shade], [0.5, L.shadowCol, 0.5]]) {
      ctx.strokeStyle = rgba(mix(tone, tint, 0.55), Math.max(0.12, alpha)); ctx.lineWidth = w * 0.32;
      ctx.beginPath(); ctx.moveTo(x - s * w * o, y + c * w * o); ctx.quadraticCurveTo(mx - s * w * o, my + c * w * o, x + c * l * 0.94, y + s * l * 0.94); ctx.stroke();
    }
  }
}

// ---- the parts -------------------------------------------------------------------------------------------------

const thigh = (far) => (ctx, K) => limb(ctx, K, THIGH, 9.2, 7.6, K.pal.hose, MAT.wool, { far, bulge: 0.1, rimK: 0.5, detail: (c) => { fold(c, K, [[-3.8, 9.4], [0, 11], [3.8, 9.8]], 0.5, 0.5); fold(c, K, [[-3.6, 12], [0.4, 13.2], [3.6, 12.2]], 0.45, 0.45); } });

/** Lower leg: breeches gathered at the knee, linen wound round the calf. */
const calf = (far) => (ctx, K) => {
  const C = K.pal;
  limb(ctx, K, SHIN, 7, 5, mix(C.linen, C.hose, 0.35), MAT.linen, {
    far, bulge: 0.14, rimK: 0.6,
    detail: (c) => {
      for (let y = 1.6; y < SHIN; y += 1.9) fold(c, K, [[-4, y + 1.2], [0, y + 0.2], [4, y - 0.9]], 0.35, 0.55);
      c.strokeStyle = rgba(C.leatherDark, 0.95); c.lineWidth = 0.75; c.beginPath(); c.moveTo(-4, 3); c.lineTo(4, 8.2); c.moveTo(4, 3.4); c.lineTo(-4, 8.6); c.stroke();
      c.globalAlpha = 0.5 * K.wear; c.fillStyle = pattern(c, 'grime', 0.1, 5, 1); c.fillRect(-5, 4, 10, 12); c.globalAlpha = 1;
    },
  });
  const knee = spline([[-3.8, -1.6], [0, -3.4], [3.8, -1.6], [4, 1.2], [1.4, 2.4], [-1.6, 2], [-4, 1.5]], true, 0.6);
  paint(ctx, K, knee, { col: C.hose, box: [-4.3, -3.6, 4.3, 2.4], kind: 'cyl', axis: 'y', tex: MAT.wool, far, ao: 0.5, rimK: 0.15 });
};
/** ... and the top of a boot. */
const shin = (far) => (ctx, K) => {
  const C = K.pal;
  calf(far)(ctx, K);
  ctx.translate(0, SHIN - 5.2);
  limb(ctx, K, 5.2, 6.4, 5.4, C.leatherDark, MAT.leather, { far, rimK: 0.5 });
  const f = far ? mix(FUR, K.light.farCol, 0.45) : FUR;
  tufts(ctx, K, [[-3, 0.6], [3, 0.6]], 19, [0, -1], 2.4, f, 0.42, [0, 1, 4]);
  tufts(ctx, K, [[-3.1, -0.4], [3.1, -0.4]], 21, [0, 1], 2.8, f, 0.42, [0, 1, 4]);
};

const boot = (far, side) => (ctx, K) => {
  const C = K.pal;
  const toe = side ? 9.4 : 7;
  const P = spline([[3.4, -1.6, 0.4], [3.6, 3.5, 0.3], [-toe + 0.8, 3.5, 0.3], [-toe - 0.2, 2], [-toe + 1.4, 0], [-4, -1.6], [-2.9, -3]], true, 0.6);
  paint(ctx, K, P, {
    col: C.leatherDark, box: [-toe - 0.3, -3, 3.7, 3.6], kind: 'cyl', axis: 'x', tex: MAT.leather, far, ao: 0.7,
    detail: (c) => {
      c.fillStyle = rgba('#1c130d', 0.85); c.fillRect(-toe - 1, 2.6, toe + 6, 1);
      c.strokeStyle = rgba(C.leather, 0.8); c.lineWidth = 0.6; c.beginPath(); c.moveTo(-4.4, -2); c.lineTo(-3, 3); c.stroke();
      c.globalAlpha = 0.5 * K.wear + 0.25; c.fillStyle = pattern(c, 'grime', 0.08, 1, 6); c.fillRect(-toe - 1, 0.4, toe + 6, 3.2);
    },
  });
};

const LEGS = { thigh: THIGH, shin: SHIN, wide: 7.6, half: 6.4, paintThigh: thigh, paintShin: shin, paintFoot: boot };

/** Upper arm: a mail sleeve with the wool of the tunic showing at the elbow. */
const upperArm = (far) => (ctx, K) => {
  limb(ctx, K, UPPER, 7.8, 6.4, WOOL, MAT.wool, { far, bulge: 0.08, rimK: 0.6 });
  const P = spline([[-4.2, -2], [0, -4], [4.2, -2], [4.3, 4], [4, 8.6, 0.3], [2, 9.4, 0.2], [0, 8.6, 0.2], [-2, 9.5, 0.2], [-4, 8.5, 0.3], [-4.3, 4]], true, 0.5);
  paint(ctx, K, P, { col: K.pal.ironDark, box: [-4.4, -4, 4.4, 9.6], kind: 'cyl', axis: 'y', far, ao: 0.6, rimK: 0.6, detail: (c) => mail(c, K, [-5, -4, 5, 10]) });
};

/** Forearm and fist: bare, freckled and hairy, with a leather bracer. The fist closes round (0, FORE). */
function forearm(ctx, K) {
  const C = K.pal;
  limb(ctx, K, FORE - 2.6, 6.4, 4.6, C.skin, MAT.skin, {
    bulge: 0.12,
    detail: (c) => { c.strokeStyle = rgba(GINGER, 0.75); c.lineWidth = 0.28; c.beginPath(); for (let i = 0; i < 16; i++) { const x = ((i * 5) % 9) * 0.6 - 2.4; const y = 0.4 + ((i * 7) % 5) * 0.5; c.moveTo(x, y); c.lineTo(x + 0.4, y + 0.9); } c.stroke(); },
  });
  paint(ctx, K, spline([[-3, 2.8, 0.3], [3, 2.6, 0.3], [2.5, 8.6, 0.3], [-2.5, 8.8, 0.3]], true, 0.4), {
    col: C.leather, box: [-3, 2.6, 3, 8.8], kind: 'cyl', axis: 'y', tex: MAT.leather, ao: 0.6,
    detail: (c) => { c.fillStyle = rgba(C.leatherDark, 0.9); c.fillRect(-4, 3.4, 8, 1.1); c.fillRect(-4, 6.8, 8, 1.1); c.fillStyle = C.brass; c.fillRect(-1.6, 3.2, 1.5, 1.5); c.fillRect(-1.5, 6.6, 1.5, 1.5); },
  });
  const f = spline([[-2.5, FORE - 3], [0, FORE - 3.8], [2.6, FORE - 2.8], [3, FORE], [2, FORE + 2.4], [-1.6, FORE + 2.6], [-3, FORE + 0.4]], true, 0.6);
  paint(ctx, K, f, { col: C.skin, box: [-3.1, FORE - 3.8, 3.1, FORE + 2.7], kind: 'ball', tex: MAT.skin, ao: 0.8, detail: (c) => { c.strokeStyle = rgba(mix(C.skin, K.light.shadowCol, 0.6), 0.8); c.lineWidth = 0.26; c.beginPath(); for (const x of [-1.4, 0, 1.4]) { c.moveTo(x, FORE - 0.4); c.lineTo(x + 0.1, FORE + 2.4); } c.stroke(); } });
}

/** The body from neck to belt, hips at (0, 0), shoulders tipped by `tilt`: mail, a leather jerkin over it, a strap across. */
const trunk = (tilt) => (ctx, K) => {
  const C = K.pal;
  const c1 = SHOULDER * Math.cos(tilt * RAD);
  const s1 = SHOULDER * Math.sin(tilt * RAD);
  const f = [-c1, 1.4 - TORSO - s1];
  const b = [c1, 1.4 - TORSO + s1];
  const P = spline([[f[0] - 0.8, f[1] - 1.6], [f[0] - 1.6, f[1] + 5], [-11, -9], [-10.6, -4.2, 0.3], [10.6, -4.6, 0.3], [11, -9], [b[0] + 1.6, b[1] + 5], [b[0] + 0.8, b[1] - 1.6], [0, -TORSO - 1.4]], true, 0.6);
  paint(ctx, K, P, { col: C.ironDark, box: [-13, -TORSO - 5, 13, -4], kind: 'cyl', axis: 'y', ao: 0.5, bounce: false, detail: (c) => mail(c, K, [-13, -TORSO - 5, 13, -4]) });
  // the jerkin, laced down the front and let out at least twice
  const J = spline([[f[0] + 3.4, f[1] - 1.4, 0.3], [f[0] + 3.8, f[1] + 5], [-8.4, -10], [-9, -4.4, 0.3], [9.2, -4.8, 0.3], [8.8, -10], [b[0] - 3.6, b[1] + 5], [b[0] - 3.4, b[1] - 1.2, 0.3], [3.4, -TORSO + 3.2, 0.3], [-3, -TORSO + 3.4, 0.3]], true, 0.5);
  paint(ctx, K, J, {
    col: C.leather, box: [-9.4, -TORSO - 2, 9.4, -4.4], kind: 'cyl', axis: 'y', tex: MAT.leather, ao: 0.6, rimK: 0.5,
    detail: (c) => {
      c.strokeStyle = rgba('#24160d', 0.85); c.lineWidth = 0.6; c.beginPath(); c.moveTo(-2.6, -TORSO + 3); c.quadraticCurveTo(-3.6, -12, -3, -4); c.stroke();
      c.strokeStyle = rgba(C.linen, 0.85); c.lineWidth = 0.42; c.beginPath(); for (let y = -TORSO + 6; y < -6; y += 2.3) { c.moveTo(-4.4, y); c.lineTo(-1.8, y + 1.5); c.moveTo(-1.8, y); c.lineTo(-4.4, y + 1.5); } c.stroke();
      fold(c, K, [[5.2, -18], [6.4, -12], [5.4, -5]], 0.6, 0.5); fold(c, K, [[-7, -15], [-7.6, -10], [-6.6, -5]], 0.5, 0.45);
      c.fillStyle = rgba(mix(C.woolRed, C.leather, 0.35), 0.95); c.fillRect(3, -11, 4.2, 3.8); // a darn in what happened to be to hand
      c.strokeStyle = rgba('#1f140d', 0.85); c.lineWidth = 0.24; c.setLineDash([0.6, 0.5]); c.strokeRect(3, -11, 4.2, 3.8); c.setLineDash([]);
      c.globalAlpha = 0.45 * K.wear; c.fillStyle = pattern(c, 'grime', 0.14, 6, 3); c.fillRect(-10, -TORSO - 2, 20, 22); c.globalAlpha = 1;
    },
  });
  // the strap that holds the axe on his back
  const st = poly([[b[0] - 5.6, b[1] - 1.2], [b[0] - 2.8, b[1] - 0.6], [-6, -5.2], [-8.8, -6.6]]);
  paint(ctx, K, st, { col: C.leatherDark, box: [-9, -TORSO - 2, 9, -5], kind: 'flat', face: [-0.4, -0.6], tex: MAT.leather, ao: 0.5, rimK: 0.4, detail: (c) => { c.fillStyle = C.brass; c.beginPath(); c.arc(-0.4, -12.4, 0.9, 0, Math.PI * 2); c.fill(); } });
};

/** The hem of his mail from the belt to mid thigh, over a wool tunic; `a` and `b` are the thighs under it. */
const skirt = (a, b) => (ctx, K) => {
  const C = K.pal;
  const at = (deg, side, len, out) => { const s = Math.sin(deg * RAD); const c = Math.cos(deg * RAD); return [side - s * len - c * out, 0.5 + c * len - s * out]; };
  const cloth = (len, out, col, detail, tex) => {
    const f = at(a, -3, len, out - Math.max(0, a - 40) * 0.05);
    const h = at(b, 3, len, -out);
    const f1 = at(a, -3, len + 0.8, 1);
    const h1 = at(b, 3, len + 0.8, -1);
    const low = Math.max(f1[1], h1[1]) * 0.55 + len * 0.52;
    const P = spline([[-10.4, -6, 0.3], [-11.2, -1], [...f, 0.3], [...f1, 0.3], [-1.6, low, 0.3], [2.4, low + 0.4, 0.3], [...h1, 0.3], [...h, 0.3], [11.4, -1], [10.4, -6.4, 0.3]], true, 0.55);
    const box = [Math.min(f[0], -11.4) - 0.5, -7, Math.max(h[0], 11.6) + 0.5, Math.max(low, f1[1], h1[1]) + 1];
    paint(ctx, K, P, { col, box, kind: 'cyl', axis: 'y', tex, ao: 0.6, detail: (c) => detail(c, box, f, h) });
  };
  cloth(12.6, 6, WOOL, (c, box, f, h) => {
    for (const x of [-0.8, -0.35, 0.1, 0.5, 0.85]) fold(c, K, [[x * 9, 0], [x < 0 ? -x * f[0] * 1 : x * h[0], 13]], 0.6, 0.5);
    c.globalAlpha = 0.6 * K.wear; c.fillStyle = pattern(c, 'grime', 0.13, 2, 9); c.fillRect(box[0], 4, box[2] - box[0], 12); c.globalAlpha = 1;
  }, MAT.wool);
  cloth(9, 6.2, C.ironDark, (c, box, f, h) => { mail(c, K, box); fold(c, K, [[-6, -4], [f[0] * 0.7, f[1]]], 0.8, 0.5); fold(c, K, [[5, -4], [h[0] * 0.65, h[1]]], 0.8, 0.5); });
  // the belt, doing its best
  paint(ctx, K, poly([[-11, -7.4], [11, -8], [11.2, -4.2], [-11.2, -3.6]]), { col: C.leatherDark, box: [-11.2, -8, 11.2, -3.6], kind: 'cyl', axis: 'x', tex: MAT.leather, ao: 0.6, detail: (c) => { c.fillStyle = rgba(C.brass, 0.9); for (let x = -9.6; x < 10; x += 2.4) { c.beginPath(); c.arc(x, -5.7, 0.5, 0, Math.PI * 2); c.fill(); } } });
  paint(ctx, K, rrect(-6.4, -8.6, 5.6, 5.8, 1), { col: C.brass, box: [-6.4, -8.6, -0.8, -2.8], kind: 'ball', tex: MAT.tin, gloss: 1, ao: 0.7, detail: (c) => { c.fillStyle = rgba('#21160d', 0.85); c.beginPath(); c.roundRect(-5, -7.2, 2.8, 3, 0.5); c.fill(); c.globalAlpha = 0.5; c.fillStyle = pattern(c, 'rust', 0.1, 1, 1); c.fillRect(-7, -9, 7, 7); } });
};

/** A mantle of fur over the shoulders, neck at (0, 0). */
function fur(ctx, K) {
  const P = spline([[-3, -3.6], [-9, -2.6], [-13.2, 1], [-12.8, 4.4], [-9.4, 5.2], [-5, 4.2], [0, 5], [5, 4.6], [9.6, 5.4], [12.8, 4.2], [13, 0.6], [9, -2.9], [3.2, -3.8]], true, 0.6);
  paint(ctx, K, P, { col: FUR, box: [-14, -4, 14, 6.4], kind: 'soft', tex: MAT.wool, ao: 0.8 });
  const rows = [
    [[[-13, 2.4], [-9, 4.6], [0, 4.6], [9, 4.8], [13, 2.2]], 64, 3.6, darken(FUR, 0.18)],
    [[[-12.6, -0.4], [-8, 1.8], [0, 2.2], [8, 2], [12.6, -0.6]], 60, 3.4, FUR],
    [[[-10, -2.4], [-6, -1], [0, 0], [6, -1.2], [10, -2.6]], 46, 3.2, mix(FUR, K.pal.boneOld, 0.22)],
  ];
  for (const [pts, n, len, col] of rows) {
    const half = Math.ceil(pts.length / 2);
    tufts(ctx, K, pts.slice(0, half), n >> 1, [-0.45, 0.9], len, col, 0.46, [0, 1, 15]);
    tufts(ctx, K, pts.slice(half - 1), n >> 1, [0.45, 0.9], len, col, 0.46, [0, 1, 15]);
  }
}

/** The head in profile, centre at (0, 0): nose, brow, woolly hat, and the helm on top of it unless he is `bare`. `out`: dazed. */
const head = (out, bare) => (ctx, K) => {
  const C = K.pal;
  const Ls = K.light.shadowCol;
  const face = spline([[-4.8, -3.4, 0.4], [-5.9, -1.7], [-5.6, -0.6, 0.3], [-7.6, 1.2, 0.4], [-7.5, 2.3, 0.4], [-5.7, 2.7, 0.3], [-5.6, 4.6], [-3, 6], [1, 5], [2.4, 1], [1.6, -3]], true, 0.6);
  paint(ctx, K, face, {
    col: mix(C.skin, '#c9705a', 0.16), box: [-7.7, -3.5, 2.5, 6], kind: 'ball', tex: MAT.skin, ao: 0.6, cast: false,
    detail: (c) => { c.fillStyle = rgba('#b2492f', 0.42); c.beginPath(); c.ellipse(-6.6, 1.7, 1.5, 1, 0, 0, Math.PI * 2); c.fill(); c.beginPath(); c.ellipse(-3.4, 2.2, 1.7, 1.1, 0, 0, Math.PI * 2); c.fill(); }, // out in all weathers
    over: (c) => {
      const g = c.createLinearGradient(0, -3.4, 0, 0.6); g.addColorStop(0, rgba(Ls, 0.8)); g.addColorStop(1, rgba(Ls, 0));
      c.globalCompositeOperation = 'multiply'; c.fillStyle = g; c.fillRect(-8, -3.6, 11, 4.4); c.globalCompositeOperation = 'source-over';
      c.lineCap = 'round'; c.strokeStyle = rgba('#20140f', 0.85); c.lineWidth = 0.42; c.beginPath();
      if (out) { c.moveTo(-5.1, 0.3); c.quadraticCurveTo(-4.4, 0.8, -3.7, 0.3); } else { c.moveTo(-5.2, 0.1); c.lineTo(-3.8, 0.2); }
      c.stroke();
      if (!out) { c.fillStyle = rgba('#fff4dc', 0.6); c.beginPath(); c.arc(-4.8, 0, 0.16, 0, Math.PI * 2); c.fill(); }
      c.strokeStyle = rgba(mix(C.skin, Ls, 0.6), 0.6); c.lineWidth = 0.3; c.beginPath(); c.moveTo(-6, 2.6); c.quadraticCurveTo(-5.2, 2.6, -5.1, 1.7); c.stroke();
    },
  });
  // a brow like a hedge
  tufts(ctx, K, [[-2.8, -1.1], [-5.6, -1.5]], 9, out ? [-0.5, -0.9] : [-0.9, 0.5], 1.9, GINGER, 0.42);
  ctx.translate(0.2, -1.3);
  // the hat: its rolled edge below the helm, and a flap over the ear with a tie that is never tied
  const tie = new Path2D(); tie.moveTo(3.2, 5.6); tie.quadraticCurveTo(4.4, 9, 3.2, 12);
  strand(ctx, K, tie, mix(WOOL, C.linen, 0.4), 0.8, { dark: mix(WOOL, Ls, 0.5) });
  paint(ctx, K, ellipse(3.1, 12.8, 1, 1.5), { col: C.linen, box: [2.1, 11.3, 4.1, 14.3], kind: 'ball', tex: MAT.wool, ao: 0.6 });
  const knit = (P, box) => paint(ctx, K, P, {
    col: WOOL, box, kind: 'soft', tex: MAT.wool, ao: 0.7, rimK: 0.6,
    detail: (c) => { c.strokeStyle = rgba(C.linen, 0.85); c.lineWidth = 0.55; c.beginPath(); for (let x = box[0]; x < box[2]; x += 1.6) { c.moveTo(x, box[1] + 2); c.lineTo(x + 0.8, box[1] + 1.1); c.lineTo(x + 1.6, box[1] + 2); } c.stroke(); c.strokeStyle = rgba(Ls, 0.35); c.lineWidth = 0.25; c.beginPath(); for (let x = box[0]; x < box[2]; x += 0.8) { c.moveTo(x, box[1]); c.lineTo(x, box[3]); } c.stroke(); },
  });
  knit(spline([[0.6, -1.5, 0.3], [6.4, -1.8, 0.3], [6.2, 2.6], [4.4, 6.2], [2.4, 6.2], [0.8, 2.6]], true, 0.5), [0.5, -1.8, 6.5, 6.4]);
  knit(spline([[-6.4, -3.4, 0.4], [7, -3.6, 0.4], [7.3, -0.4, 0.4], [-0.4, -0.2], [-6.4, -0.8, 0.4]], true, 0.4), [-6.6, -3.7, 7.4, 0]);
  const dome = spline([[-7.2, -2.6, 0.2], [-6.9, -6], [-3.6, -9.6], [0.4, -10.4], [4.4, -9.4], [7.4, -5.8], [7.7, -2.6, 0.2]], true, 0.6);
  if (bare) { // the rest of the hat
    knit(dome, [-7.3, -10.5, 7.8, -2.4]);
    knit(spline([[-6.6, -3.6, 0.4], [7.2, -3.8, 0.4], [7.5, -0.6, 0.4], [-0.4, -0.4], [-6.6, -1, 0.4]], true, 0.4), [-6.7, -3.9, 7.5, 0]);
  }
  // the helm: a plain iron cap that has stopped a great deal, and the bobble
  paint(ctx, K, ellipse(0.5, -11.5, 2.5, 2.3), { col: C.linen, box: [-2, -13.8, 3, -9.2], kind: 'ball', tex: MAT.wool, ao: 0.8, detail: (c) => { c.strokeStyle = rgba(WOOL, 0.75); c.lineWidth = 0.4; c.beginPath(); for (let i = 0; i < 9; i++) { const a = i * 0.7; c.moveTo(0.5, -11.5); c.lineTo(0.5 + Math.cos(a) * 2.6, -11.5 + Math.sin(a) * 2.4); } c.stroke(); } });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; tufts(ctx, K, [[0.5 + Math.cos(a) * 1.6, -11.5 + Math.sin(a) * 1.5], [0.5 + Math.cos(a + 1) * 1.6, -11.5 + Math.sin(a + 1) * 1.5]], 5, [Math.cos(a + 0.5), Math.sin(a + 0.5)], 1.3, i % 2 ? C.linen : mix(C.linen, WOOL, 0.45), 0.4, [0.5, -11.5, 3]); }
  if (bare) return;
  paint(ctx, K, dome, {
    col: C.iron, box: [-7.3, -10.5, 7.8, -2.4], kind: 'ball', tex: MAT.iron, ao: 0.7, gloss: 0.7,
    detail: (c) => {
      c.globalAlpha = 0.95; c.fillStyle = pattern(c, 'rust', 0.12, 3, 4); c.fillRect(-8, -11, 16, 9); c.globalAlpha = 1;
      c.strokeStyle = rgba(Ls, 0.6); c.lineWidth = 0.5; c.beginPath(); c.moveTo(0.4, -10.4); c.quadraticCurveTo(-1.6, -7, -1.2, -2.6); c.stroke();
    },
    over: (c) => { // the dent, and whoever made it
      c.fillStyle = rgba(Ls, 0.62); c.beginPath(); c.ellipse(3.6, -6.8, 1.9, 1.3, 0.7, 0, Math.PI * 2); c.fill();
      c.strokeStyle = rgba(K.light.keyCol, 0.6); c.lineWidth = 0.35; c.beginPath(); c.ellipse(3.6, -6.8, 1.9, 1.3, 0.7, 0.3, 2.2); c.stroke();
      c.strokeStyle = rgba('#e8edf2', 0.45); c.lineWidth = 0.3; c.beginPath(); c.moveTo(-5.4, -5.4); c.lineTo(-2.8, -6.8); c.moveTo(-5, -4.6); c.lineTo(-3.4, -5.4); c.stroke();
    },
  });
  paint(ctx, K, spline([[-7.8, -3.9, 0.3], [8, -4, 0.3], [8.3, -2, 0.3], [-8, -1.8, 0.3]], true, 0.3), { col: C.ironDark, box: [-8.1, -4, 8.4, -1.8], kind: 'cyl', axis: 'x', tex: MAT.iron, ao: 0.5, gloss: 0.6, detail: (c) => { c.globalAlpha = 0.8; c.fillStyle = pattern(c, 'rust', 0.1, 7, 1); c.fillRect(-9, -5, 18, 4); c.globalAlpha = 1; c.fillStyle = C.tin; for (let x = -6.6; x < 8; x += 2.7) { c.beginPath(); c.arc(x, -2.9, 0.42, 0, Math.PI * 2); c.fill(); } } });
};

/** The beard, chin at (0, 0): down to his chest, with an iron ring in the end of it. */
function beard(ctx, K) {
  const P = spline([[-5.4, -2.6], [-6.4, 0.6], [-5.8, 4.4], [-3.6, 9], [-1.4, 12.6, 0.3], [1, 9.6], [3.8, 5], [5.2, 0], [5.4, -5.2, 0.4], [3.4, -5], [0.6, -2.4], [-3, -2.4]], true, 0.6);
  paint(ctx, K, P, { col: darken(GINGER, 0.12), box: [-6.7, -5.4, 5.5, 12.8], kind: 'ball', ao: 0.7, tex: [['fiber', 0.12, 'overlay', 0.6]], light: 1.1 });
  // it grows in layers, the longest underneath
  const round = [-0.6, 2, 9];
  for (const [pts, n, dir, len, col] of [
    [[[-5.4, 2], [-1.6, 8.6]], 24, [0.4, 0.95], 5.4, darken(GINGER, 0.12)], [[[4.6, 1.6], [-0.6, 8.8]], 26, [-0.4, 0.95], 5.4, darken(GINGER, 0.16)],
    [[[-5.6, -1], [-1, 3.8]], 26, [0.14, 1], 5.8, GINGER], [[[5, -3.4], [0.2, 3.8]], 28, [-0.24, 0.95], 5.8, darken(GINGER, 0.06)],
    [[[-5, -2], [0, -2.2], [5, -4.8]], 34, [-0.04, 1], 5, lighten(GINGER, 0.05)],
  ]) tufts(ctx, K, pts, n, dir, len, col, 0.55, round);
  paint(ctx, K, rrect(-2.8, 9.4, 2.9, 2, 0.6), { col: K.pal.iron, box: [-2.8, 9.4, 0.1, 11.4], kind: 'cyl', axis: 'y', tex: MAT.iron, ao: 0.5, gloss: 0.9 });
  // the moustache, over where a mouth must be
  tufts(ctx, K, [[-4.6, -3.4], [-5.8, -2.8]], 11, [-0.5, 0.88], 4.2, lighten(GINGER, 0.1), 0.6, round);
  tufts(ctx, K, [[-4.8, -3.6], [-2.4, -2.8]], 16, [0.75, 0.66], 4.8, lighten(GINGER, 0.06), 0.6, round);
}

/** A bearskin on his back that fills like a sail, neck at (0, 0). */
const pelt = (beat) => (ctx, K) => {
  const w = Math.sin((beat / 4) * Math.PI * 2) * 1.6;
  const v = Math.cos((beat / 4) * Math.PI * 2) * 1.6;
  const P = spline([[-7, 2, 0.3], [-10, -10], [-3, -21 + w], [10, -28 + v], [27, -27 + w], [40, -18 + v], [45, -7 - w, 0.3], [36, -6 + v, 0.3], [31, -1 + w, 0.3], [24, -5, 0.3], [17, 0 - w, 0.3], [8, 3, 0.3]], true, 0.55);
  paint(ctx, K, P, { col: darken(FUR, 0.18), box: [-11, -30, 46, 5], kind: 'ball', tex: MAT.wool, texUnit: 1.5, ao: 0.7, detail: (c) => { for (const [x, y] of [[43, -9], [30, -3], [16, -2]]) fold(c, K, [[2, 0], [x * 0.55, y - 12], [x, y]], 1.1, 0.5); for (let i = 0; i < 90; i++) { const x = -8 + ((i * 17) % 53); const y = -28 + ((i * 11) % 31); c.strokeStyle = rgba(i % 2 ? darken(FUR, 0.5) : lighten(FUR, 0.2), 0.5); c.lineWidth = 0.5; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 2.4, y + 1.6); c.stroke(); } } });
  tufts(ctx, K, [[44, -8], [36, -6], [31, -2], [24, -5], [17, -1], [8, 2]], 56, [0.4, 0.9], 4, darken(FUR, 0.1), 0.6, [20, -14, 26]);
};

/** How gear sits on him: see outfit.js. */
const FIT = {
  torso: TORSO, shoulder: SHOULDER, arm: [UPPER, 8.4, 7], leg: [SHIN, 6.6, 5.6], fore: 8, ankle: 3.6,
  chest: 'trunk', skirted: true, skirt: [10.8, 11.6, 3, 6.2], helm: [0.5, -3.6, 1.12],
  bare: { head: (out) => head(out, true), shin: calf },
};

// ---- putting him together --------------------------------------------------------------------------------------

const HELD = table({ greataxe: ['greataxe', greatAxe, [-17, -29, 17, 24], 13], hammer: ['hammer', hammer, [-13, -22, 12, 16], 9], bellclapper: ['flail', flailHandle, [-4, -19, 4, 14], -4], dinnergong: ['gongstick', gongStick, [-6, -21, 6, 14], -8] });
const HAND_AXE = ['axe', axe, [-13, -18, 5, 16], 8.5];

/** What he holds, by its haft: `at` the fist, `deg` the turn of the haft from upright. */
function hold(pen, family, at, deg) {
  const [name, draw, box, grip] = HELD[family] || HAND_AXE;
  pen.part(name, turn(at, deg, 0, -grip), deg, box, draw);
}

/**
 * Draw him.
 * @param {object} act  aim: degrees above level; swing: where his throwing hand is, in degrees round the shoulder from the
 *                      line of the throw, positive up and over the back; reach 0..1: how far the arm is stretched; loaded:
 *                      an axe in it; raise 0..1: ready to throw; whirl: spinning, an axe in each hand; family; clock
 * @returns {number[]} where the axe leaves his hand
 */
export function reaver(plain, p, act) {
  const { aim } = act;
  const pen = dressed(plain, act.wear, FIT);
  const ready = act.raise * (1 - p.low);
  const lean = p.lean + (3 - Math.max(0, aim) * 0.16 + Math.max(0, -aim) * 0.22 + 5 * act.follow) * (1 - p.low);
  const hip = [-p.u, -p.h];
  const back = (x, y) => turn(hip, -lean, x, y);
  const neck = back(-1, -TORSO);
  const tilt = clamp(aim * 0.36 * lerp(0.4, 1, ready) + 9 * ready - 22 * act.follow, -26, 32) * (1 - p.low) - lean * 0.45;
  const shN = turn(neck, tilt, -SHOULDER, 2);
  const shF = turn(neck, tilt, SHOULDER, 2);
  const nod = clamp(aim, -60, 60) * 0.4 * (1 - p.low) + p.head;
  const headC = turn(neck, nod * 0.5, -2.4, -6);
  const av = [-Math.cos(aim * RAD), -Math.sin(aim * RAD)];
  layDown(pen, p, 11);

  cloakBehind(pen, act, p, neck);
  if (p.wide > 0.05 && !act.wear.cloak) { const beat = Math.floor(act.clock * 10) % 4; pen.part(`pelt${beat}`, turn(neck, 0, 1, 1), -lean * 0.4 - 24 * (1 - p.wide), [-13, -32, 50, 10], pelt(beat), false, p.wide); }
  if (p.low < 0.5) pen.part('axe', back(6, -13), 128 - lean, HAND_AXE[2], axe); // the spare
  const [ka, kb] = legs(pen, p, lean, LEGS);

  // the throwing arm goes round behind him; the other points the way
  let handF; let handN; let haft;
  const round = (o, deg, r) => { const a = (aim + deg) * RAD; return [o[0] - Math.cos(a) * r, o[1] - Math.sin(a) * r]; };
  if (p.low > 0.5) { handF = [shF[0] - 5, shF[1] - 20.5]; handN = turn(neck, tilt, -7, 17); haft = 10; } else if (act.whirl) {
    handN = [shN[0] - 18.5, shN[1] - 1 + Math.sin(act.clock * 31) * 1.5]; handF = [shF[0] + 18.5, shF[1] + 1 + Math.sin(act.clock * 31) * 1.5]; haft = 90;
  } else {
    const rest = turn(shF, tilt, -1.5, 7.5 - 9 * p.arms); // the axe over his shoulder
    handF = lerp2(rest, round(shF, act.swing, lerp(13, 22.5, act.reach)), clamp(ready * 1.2, 0, 1));
    handN = lerp2([shN[0] - 8 - 5 * p.arms, shN[1] + 15 - 13 * p.arms], [shN[0] + av[0] * 21.5, shN[1] + av[1] * 21.5], ready);
    handN = freeHand(act, handN, shN, turn(headC, nod, -8, 4), 22.5);
    haft = lerp(52, aim + act.swing - 85, clamp(ready * 1.2, 0, 1));
    if (act.swung && act.family === 'greataxe' && ready > 0.5) handN = within(shN, turn(handF, haft, 0, 11), UPPER + FORE - 1); // it takes both hands
  }
  if (act.family === 'spray' && p.low < 0.5 && !act.whirl) {
    if (act.held === 'gravypump') { // from the hip, both hands on it
      handF = within(shF, lerp2(handF, [neck[0] + 4 + av[0] * 2, neck[1] + 15 + av[1] * 2 + act.follow * 6], ready), UPPER + FORE - 1);
      handN = within(shN, lerp2(handN, [handF[0] + av[0] * 21, handF[1] + av[1] * 21 + 2], Math.max(ready, act.deedW ? 0 : 0.4)), UPPER + FORE - 1);
    } else handF = lerp2(handF, turn(headC, nod, -9, 4), ready); // a mouthful, and past the torch in the other
  }
  const elbowF = ik(shF, handF, UPPER, FORE, p.low > 0.5 || (ready > 0.5 && act.swing > 60 && act.swing < 175) ? 1 : -1);
  const elbowN = ik(shN, handN, UPPER, FORE, -1);
  bone(pen, 'armF', shF, elbowF, UPPER, 5, upperArm(0.3));
  const over = act.whirl || p.low > 0.5 || ready < 0.5 || Math.abs(act.swing) < 100; // thrown forward the arm comes across his chest; drawn back it is behind him
  const spray = act.family === 'spray' && p.low < 0.5 && !act.whirl;
  const throwing = () => { if (act.family === 'anybody' && !act.whirl) inHand(pen, ANYBODYS[act.held], act, handF, ready); else if (act.loaded) hold(pen, HELD[act.held] ? act.held : act.family, handF, haft); if (act.held === 'fireeatersflask' && spray) pen.part('flask', handF, lerp(60, 8 + nod, ready), [-15, -8, 11, 12], flask); bone(pen, 'foreF', elbowF, handF, FORE, 4.6, forearm, over); };
  if (!over) throwing();
  bone(pen, 'armN', shN, elbowN, UPPER, 5, upperArm(0));

  const tq = clamp(Math.round((tilt + lean) / 8), -4, 5) * 8;
  pen.part(`trunk${tq}`, hip, -lean, [-14, -31, 14, -3], trunk(tq));
  pen.part(`skirt${ka},${kb}`, hip, -lean, [-22, -10, 22, 18], skirt(ka, kb), true);
  pen.part('fur', neck, tilt, [-18, -8, 18, 12], fur, true);
  cloakFront(pen, act, neck, tilt, FIT);
  pen.part(p.low > 0.5 ? 'headOut' : 'head', headC, nod, [-9, -15, 9.5, 15.5], head(p.low > 0.5), true);
  pen.part('beard', turn(headC, nod, -1, 6.4), nod * 0.6 + 4 + p.wind * -16 + p.lift * 24, [-9, -6, 6, 15], beard, true);
  if (act.whirl) hold(pen, act.family, handN, -90);
  if (spray && act.held === 'gravypump') pen.part('pump', handF, lerp(-16, aim, ready), [-49, -7, 12, 17], pump);
  else if (spray) pen.part(`torch${Math.floor(act.clock * 9) % 2}`, handN, lerp(62, aim, ready), [-40, -17, 8, 17], (c, K) => { if (Math.floor(act.clock * 9) % 2) c.scale(1, -1); torch(c, K); });
  if (act.held === 'dinnergong' && p.low < 0.5 && !act.whirl) pen.part('gong', handN, act.follow * -14 + p.wind * -10, [-18, -2, 18, 41], gong, true);
  if (act.held === 'bellclapper' && p.low < 0.5 && !act.whirl && !act.out) { // it hangs from the end of its chain
    const eye = turn(handF, haft, 0, -13);
    const end = [eye[0] + 3 + 3 * Math.sin(act.clock * 2.6) + p.wind * 6, eye[1] + 9];
    pen.line([eye, end], 2, pen.K.pal.ironDark);
    pen.part('clapper', [end[0], end[1] + 18], 0, [-12, -22, 12, 12], clapper);
  }
  bone(pen, 'foreN', elbowN, handN, FORE, 4.6, forearm, true);
  if (over) throwing();
  if (act.held === 'bellclapper') return turn(handF, haft, 0, -13); // the end of its chain is there
  return round(shF, 4, 20);
}
