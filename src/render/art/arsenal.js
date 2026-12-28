// The weapons that are not quite weapons, class by class and then the four that are nobody's: what they look like in the hand and on their way. Painted as in weapon-art.js: facing
// LEFT, long things along -x with their near end at (0, 0), things that tumble or hang centred on (0, 0) unless it says otherwise.

import { darken, lighten, mix, rgba } from './color.js';
import { MAT, pattern } from './tex.js';
import { ellipse, fold, glow, paint, poly, rrect, spline, strand } from './paint.js';
import { lerp, turn } from './rig.js';
import { billow } from '../bits.js';

const TAU = Math.PI * 2;

/** Rust, or whatever it is on things that do not rust, eating in from the edges. */
function worn(c, K, [x0, y0, x1, y1], amount, dx = 0, dy = 0, what = 'rust') {
  c.save();
  c.globalAlpha = Math.min(1, amount * (0.5 + 0.5 * K.wear));
  c.fillStyle = pattern(c, what, 0.12, dx, dy);
  c.fillRect(x0, y0, x1 - x0, y1 - y0);
  c.restore();
}
const line = (pts) => { const P = new Path2D(); pts.forEach(([x, y], i) => (i ? P.lineTo(x, y) : P.moveTo(x, y))); return P; };

// ---- the Fletcher's ------------------------------------------------------------------------------------------------

/** A horse chestnut of some standing, on a string. The string goes up out of it. */
export function conker(ctx, K) {
  const col = '#7a3417';
  paint(ctx, K, spline([[-7.4, 0.6], [-6.4, -4.6], [-1.6, -6.8], [4.4, -5.8], [7.4, -1.2], [6.4, 4.2], [1.4, 6.8], [-4.6, 5.8]], true, 0.6), {
    col, box: [-7.4, -6.8, 7.4, 6.8], kind: 'ball', gloss: 1, ao: 0.5, light: 1.4, tex: [['fiber', 0.2, 'overlay', 0.7]],
    detail: (c) => {
      c.strokeStyle = rgba(darken(col, 0.5), 0.6); c.lineWidth = 0.5; // the grain of it, like polished wood
      for (let i = 0; i < 5; i++) { c.beginPath(); c.ellipse(-1.4, 1.6, 2.4 + i * 1.7, 1.6 + i * 1.3, -0.4, 0, TAU); c.stroke(); }
      c.fillStyle = '#d9bd8c'; c.beginPath(); c.ellipse(2.4, 4.4, 4.2, 2.2, -0.35, 0, TAU); c.fill(); // the pale patch
    },
    over: (c) => { c.fillStyle = 'rgba(255,246,226,0.85)'; c.beginPath(); c.ellipse(-3, -3.4, 1.9, 1, -0.6, 0, TAU); c.fill(); },
  });
  ctx.fillStyle = rgba('#1d0c05', 0.9); ctx.beginPath(); ctx.ellipse(0.6, -5.6, 1.2, 0.7, 0, 0, TAU); ctx.fill(); // where the skewer went
}
/** The same, hanging from the hand at (0, 0). */
export function conkerHeld(ctx, K) {
  strand(ctx, K, line([[0, 0], [0.4, 16]]), K.pal.linen, 0.9, { dark: mix(K.pal.linen, K.light.shadowCol, 0.5) });
  ctx.save(); ctx.translate(0, 21); conker(ctx, K); ctx.restore();
}

/** A wooden coat hanger, a brass hook at the top, somebody's name on it. */
export function hanger(ctx, K) {
  const C = K.pal;
  strand(ctx, K, spline([[0, -3], [0, -8], [3.4, -10.4], [4.4, -14], [1, -16.6], [-3, -14.6]], false, 0.6), C.brass, 1.7, { dark: mix(C.brass, K.light.shadowCol, 0.6) });
  const P = spline([[-20, 6.4, 0.4], [-19, 2.6], [-9, -2.6], [0, -5.2], [9, -2.6], [19, 2.6], [20, 6.4, 0.4], [17, 7.6], [8, 2.6], [0, 0.6], [-8, 2.6], [-17, 7.6]], true, 0.5);
  paint(ctx, K, P, {
    col: mix(C.wood, C.yew, 0.5), box: [-20, -5.4, 20, 7.8], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, ao: 0.6, gloss: 0.5, light: 1.2,
    detail: (c) => { worn(c, K, [-21, -6, 21, 8], 0.35, 4, 2, 'grime'); c.fillStyle = C.brass; c.fillRect(-1.4, -6, 2.8, 8); },
  });
  strand(ctx, K, line([[-17, 7], [17, 7]]), mix(C.wood, C.woodDark, 0.4), 1.7, { dark: mix(C.woodDark, K.light.shadowCol, 0.5) }); // the bar for the trousers
}

/** A pigeon going about its business: `beat` 0..3 of its wings, 4 sitting down. */
export const pigeon = (beat) => (ctx, K) => {
  const C = K.pal;
  const grey = '#8f98a8';
  const sits = beat === 4;
  const wing = (far) => {
    const up = [-13, -5, 7, -2][beat] || 0;
    const P = sits
      ? spline([[-5, -2.4], [2, -4], [10, -0.6], [15.6, 3.2, 0.2], [8, 3.6], [-1, 3]], true, 0.6)
      : spline([[-4.6, -2.4], [-3.6, up * 0.7 - 1.4], [0.6, up - 1], [6.4, up * 1.05, 0.2], [8, up * 0.55, 0.3], [7, up * 0.2 - 1], [4.6, 0.4]], true, 0.5);
    const [y0, y1] = sits ? [-4, 4] : [Math.min(-3, up * 1.1 - 1), Math.max(1, up * 1.1)];
    paint(ctx, K, P, {
      col: far ? darken(grey, 0.25) : lighten(grey, 0.12), box: [-5, y0, 16, y1], kind: 'soft', tex: MAT.feather, ao: 0.5, cast: !far,
      detail: (c) => { c.strokeStyle = rgba('#39404e', 0.85); c.lineWidth = 1.3; c.beginPath(); if (sits) { c.moveTo(4, -3); c.lineTo(7.4, 3.6); c.moveTo(8.4, -1.4); c.lineTo(11, 3.4); } else { c.moveTo(3, up * 0.4); c.lineTo(7.6, up * 0.42); c.moveTo(2.4, up * 0.68); c.lineTo(7.6, up * 0.74); } c.stroke(); },
    });
  };
  if (!sits) wing(true);
  paint(ctx, K, spline([[7, 0.4], [15.6, -0.8, 0.2], [16.4, 1.8, 0.2], [15.4, 3.4, 0.2], [7, 3]], true, 0.4), { col: darken(grey, 0.15), box: [7, -1, 16.4, 3.4], kind: 'soft', tex: MAT.feather, ao: 0.4, detail: (c) => { c.fillStyle = '#39404e'; c.fillRect(13, -1, 2, 5); } });
  paint(ctx, K, spline([[-10.6, -5.4], [-8, -7.6], [-5.2, -6], [-3.4, -3.4], [3, -2.6], [9, 0.6], [6.4, 4], [-1, 5.4], [-7, 3.4], [-9, -1]], true, 0.6), {
    col: grey, box: [-10.6, -7.6, 9, 5.4], kind: 'ball', tex: MAT.feather, ao: 0.6, light: 1.2,
    detail: (c) => { const g = c.createLinearGradient(-9, -4, -5, 2); g.addColorStop(0, 'rgba(78,142,112,0)'); g.addColorStop(0.4, 'rgba(70,146,112,0.9)'); g.addColorStop(0.75, 'rgba(142,84,150,0.85)'); g.addColorStop(1, 'rgba(142,84,150,0)'); c.fillStyle = g; c.fillRect(-11, -5, 9, 9); }, // what it is vain about
  });
  paint(ctx, K, poly([[-10.2, -5.6], [-13.6, -4], [-10, -3.8]]), { col: '#574a44', box: [-13.6, -5.6, -10, -3.8], kind: 'flat', face: [0, -1], cast: false });
  ctx.fillStyle = '#e8752c'; ctx.beginPath(); ctx.arc(-8.6, -5.5, 1, 0, TAU); ctx.fill(); ctx.fillStyle = '#170f0c'; ctx.beginPath(); ctx.arc(-8.7, -5.5, 0.5, 0, TAU); ctx.fill();
  wing(false);
  // the message: rolled up small, with a red thread
  paint(ctx, K, rrect(-1.4, 4.8, 4.6, 2, 0.9), { col: C.paper, box: [-1.4, 4.8, 3.2, 6.8], kind: 'cyl', axis: 'x', ao: 0.4, cast: false, detail: (c) => { c.fillStyle = C.woolRed; c.fillRect(0.2, 4, 0.9, 4); } });
};

/** A goose, all of it: `beat` 0..3 of its wings, 4 walking about with them folded. Its beak is open. It is generally open. */
export const goose = (beat) => (ctx, K) => {
  const white = '#eee9da';
  const sits = beat === 4;
  const up = [-19, -7, 10, -3][beat] || 0;
  const wing = (far) => {
    const P = sits
      ? spline([[-7, -3.6], [3, -6.4], [14, -3.4], [23, 0.8, 0.2], [13, 4.4], [0, 4.8]], true, 0.6)
      : spline([[-7, -3], [-6.4, up * 0.7 - 2], [0, up - 1.6], [10, up * 1.08, 0.2], [13, up * 0.66, 0.3], [11.6, up * 0.3], [7, 0.8]], true, 0.5);
    paint(ctx, K, P, {
      col: far ? darken(white, 0.2) : white, box: [-7, sits ? -6.4 : Math.min(-4, up * 1.1 - 2), 23, sits ? 5 : Math.max(1.4, up * 1.1)], kind: 'soft', tex: MAT.feather, ao: 0.6,
      detail: (c) => { c.strokeStyle = rgba('#7f8494', 0.6); c.lineWidth = 0.7; c.beginPath(); for (let i = 1; i < 6; i++) { if (sits) { c.moveTo(i * 3.4, -5); c.quadraticCurveTo(i * 3.6 + 2, 0, i * 3.4 + 3.4, 4); } else { c.moveTo(i * 2.2, up * 0.3); c.lineTo(i * 2.4 + 1.4, up * 1.06); } } c.stroke(); },
    });
  };
  if (!sits) wing(true);
  // body, and the tail it is proud of
  paint(ctx, K, spline([[-11, -2.4], [-6, -6], [4, -6.2], [14, -4], [22.6, -6.6, 0.2], [20.4, 0], [13, 5.6], [2, 8], [-7, 5.8], [-11.6, 1.6]], true, 0.6), { col: white, box: [-11.6, -6.6, 22.6, 8], kind: 'ball', tex: MAT.feather, ao: 0.7, light: 1.15, bounce: 1 });
  // the neck, out in front like a poker
  const N = sits ? [[-8, 1], [-13, -4], [-13.6, -13], [-14, -20]] : [[-8, 0], [-15, -1.6], [-22, -5], [-28, -5.4]];
  strand(ctx, K, spline(N, false, 0.6), white, 6, { dark: mix(white, K.light.shadowCol, 0.45) });
  const [hx, hy] = N[3];
  ctx.save(); ctx.translate(hx, hy);
  for (const s of [-1, 1]) paint(ctx, K, spline([[-2, s * 0.4], [-6, s * 2.6], [-11.4, s * 4.2, 0.2], [-5.4, s * 3.4 + 0.6], [-1.6, s * 2.6]], true, 0.4), { col: '#e58a2c', box: [-11.4, -4.4, -1.6, 4.4], kind: 'soft', ao: 0.4, gloss: 0.4, cast: false }); // open
  ctx.fillStyle = '#a3322a'; ctx.beginPath(); ctx.moveTo(-3, 0.5); ctx.lineTo(-8.4, 0); ctx.lineTo(-3, 1.6); ctx.fill(); // and in it, an opinion
  paint(ctx, K, ellipse(0, 0, 4.4, 3.8), { col: white, box: [-4.4, -3.8, 4.4, 3.8], kind: 'ball', tex: MAT.feather, ao: 0.6 });
  ctx.fillStyle = '#17120f'; ctx.beginPath(); ctx.arc(-1.4, -0.9, 0.85, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#4a4038'; ctx.lineWidth = 0.7; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-3.2, -2.6); ctx.lineTo(-0.2, -1.9); ctx.stroke(); // it has been provoked
  ctx.restore();
  for (const x of [2, 6]) { // feet: trailing, or on the ground
    ctx.strokeStyle = '#d9782a'; ctx.lineWidth = 1.6; ctx.beginPath(); if (sits) { ctx.moveTo(x, 7); ctx.lineTo(x, 13); ctx.lineTo(x - 4, 13.6); } else { ctx.moveTo(x + 6, 5.6); ctx.lineTo(x + 14, 7.4 + x * 0.2); } ctx.stroke();
  }
  wing(false);
};

// ---- the Reaver's --------------------------------------------------------------------------------------------------

/** The clapper of a bell without the bell: a ball of iron on what is left of its stalk. */
export function clapper(ctx, K) {
  const C = K.pal;
  paint(ctx, K, rrect(-2.4, -17, 4.8, 10, 1.4), { col: C.ironDark, box: [-2.4, -17, 2.4, -7], kind: 'cyl', axis: 'y', tex: MAT.iron, gloss: 0.6, ao: 0.6, detail: (c) => worn(c, K, [-3, -17, 3, -6], 0.9, 2, 1) });
  ctx.strokeStyle = mix(C.iron, K.light.shadowCol, 0.4); ctx.lineWidth = 1.7; ctx.beginPath(); ctx.ellipse(0, -18, 2.3, 2.6, 0, 0, TAU); ctx.stroke();
  paint(ctx, K, spline([[-10.4, 1], [-8.6, -6], [-2.6, -9], [2.6, -9], [8.6, -6], [10.4, 1], [7, 8], [0, 10.4], [-7, 8]], true, 0.6), {
    col: mix(C.iron, C.ironDark, 0.5), box: [-10.4, -9, 10.4, 10.4], kind: 'ball', tex: MAT.iron, gloss: 0.9, ao: 0.7, light: 1.3,
    detail: (c) => {
      worn(c, K, [-11, -10, 11, 11], 0.7, 3, 6);
      c.fillStyle = rgba(C.brass, 0.75); c.beginPath(); c.ellipse(-9, 2, 2.6, 4.4, 0.2, 0, TAU); c.fill(); // where it used to meet the bell
      c.strokeStyle = rgba(K.light.shadowCol, 0.6); c.lineWidth = 0.7; for (const [x, y, l] of [[2, -3, 3], [5, 3, 2.4], [-2, 5, 2.6]]) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + l, y + l * 0.4); c.stroke(); }
    },
  });
}
/** What he swings it by: a short stave along y with an iron eye at its head. */
export function flailHandle(ctx, K) {
  const C = K.pal;
  paint(ctx, K, spline([[-1.9, -12], [1.9, -12], [2.1, 2], [2.6, 13, 0.3], [-2.6, 13, 0.3], [-2.1, 2]], true, 0.5), { col: C.woodDark, box: [-2.6, -12, 2.6, 13], kind: 'cyl', axis: 'y', tex: MAT.wood, ao: 0.6, detail: (c) => { c.fillStyle = C.leather; c.fillRect(-4, 0, 8, 9); c.strokeStyle = rgba(C.leatherDark, 0.9); c.lineWidth = 0.5; c.beginPath(); for (let y = 0.6; y < 9; y += 1.5) { c.moveTo(-3, y); c.lineTo(3, y - 1); } c.stroke(); } });
  paint(ctx, K, rrect(-2.6, -14.6, 5.2, 4.4, 0.8), { col: C.iron, box: [-2.6, -14.6, 2.6, -10.2], kind: 'cyl', axis: 'y', tex: MAT.iron, gloss: 0.8, ao: 0.5, detail: (c) => worn(c, K, [-3, -15, 3, -10], 0.8, 1, 1) });
  ctx.strokeStyle = mix(C.iron, K.light.shadowCol, 0.35); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.ellipse(0, -16.2, 1.8, 2, 0, 0, TAU); ctx.stroke();
}

/** A dinner gong hanging from its cord at (0, 0): bronze, beaten more often than polished. */
export function gong(ctx, K) {
  const C = K.pal;
  for (const s of [-1, 1]) strand(ctx, K, line([[0, 0], [s * 8.4, 11]]), C.woolRed, 1.3, { dark: darken(C.woolRed, 0.5) });
  const bronze = mix(C.brass, C.copper, 0.45);
  paint(ctx, K, ellipse(0, 23, 15.4, 16.4), {
    col: bronze, box: [-15.4, 6.6, 15.4, 39.4], kind: 'soft', tex: MAT.tin, gloss: 0.9, ao: 0.9, light: 1.35,
    detail: (c) => {
      worn(c, K, [-16, 6, 16, 40], 0.4, 2, 5, 'lichen');
      for (const [r, a] of [[14, 0.55], [10.6, 0.4], [6.4, 0.5]]) { c.strokeStyle = rgba(darken(bronze, 0.55), a); c.lineWidth = 0.9; c.beginPath(); c.ellipse(0, 23, r, r * 1.06, 0, 0, TAU); c.stroke(); c.strokeStyle = rgba('#fff0c0', a * 0.8); c.lineWidth = 0.5; c.beginPath(); c.ellipse(-0.5, 22.5, r - 0.7, (r - 0.7) * 1.06, 0, 0, TAU); c.stroke(); }
      c.fillStyle = rgba(darken(bronze, 0.4), 0.28); for (let i = 0; i < 34; i++) { const a = i * 2.4; const r = 3 + ((i * 1.7) % 11.6); c.beginPath(); c.ellipse(Math.cos(a) * r, 23 + Math.sin(a) * r, 0.9, 0.7, a, 0, TAU); c.fill(); } // every one of them a dinner
    },
  });
  paint(ctx, K, ellipse(-0.4, 23, 4.2, 4.6), { col: lighten(bronze, 0.1), box: [-4.6, 18.4, 3.8, 27.6], kind: 'ball', tex: MAT.tin, gloss: 1, ao: 0.4, light: 1.4 });
}
/** The stick that goes with it, along y: a wool-covered head at the top. */
export function gongStick(ctx, K) {
  const C = K.pal;
  paint(ctx, K, spline([[-1.2, -10], [1.2, -10], [1.6, 13, 0.3], [-1.6, 13, 0.3]], true, 0.4), { col: C.wood, box: [-1.6, -10, 1.6, 13], kind: 'cyl', axis: 'y', tex: MAT.wood, ao: 0.5 });
  paint(ctx, K, spline([[-5, -13], [-4, -18.4], [0, -20], [4, -18.4], [5, -13], [3, -9.4], [-3, -9.4]], true, 0.6), { col: C.linen, box: [-5, -20, 5, -9.4], kind: 'ball', tex: MAT.wool, ao: 0.7, detail: (c) => { c.strokeStyle = rgba(C.woolRed, 0.9); c.lineWidth = 1; c.beginPath(); c.moveTo(-5, -11); c.lineTo(5, -11); c.stroke(); worn(c, K, [-6, -20, 6, -9], 0.5, 1, 4, 'grime'); } });
}

/** A stone bottle with a cork on a string, its mouth toward -x, held by its middle at (0, 0). Three crosses on it, for kisses. */
export function flask(ctx, K) {
  const C = K.pal;
  const clay = '#b98a56';
  paint(ctx, K, spline([[-13.4, -1.8, 0.2], [-10, -1.9], [-7, -4.6], [-1, -6.4], [8, -6.4], [9.6, -5, 0.3], [9.6, 5, 0.3], [8, 6.4], [-1, 6.4], [-7, 4.6], [-10, 1.9], [-13.4, 1.8, 0.2]], true, 0.5), {
    col: clay, box: [-13.4, -6.4, 9.6, 6.4], kind: 'cyl', axis: 'x', tex: MAT.linen, gloss: 0.7, ao: 0.7, light: 1.2,
    detail: (c) => {
      c.fillStyle = darken(clay, 0.5); c.fillRect(-14, -7, 8.6, 14);
      c.strokeStyle = '#3c2415'; c.lineWidth = 1; for (const y of [-3.4, 0, 3.4]) { c.beginPath(); c.moveTo(0.6, y - 1.1); c.lineTo(3, y + 1.1); c.moveTo(3, y - 1.1); c.lineTo(0.6, y + 1.1); c.stroke(); }
      worn(c, K, [-14, -7, 10, 7], 0.4, 2, 2, 'grime');
    },
  });
  strand(ctx, K, spline([[-10.6, 1.6], [-9, 6], [-11.4, 8.4]], false, 0.6), C.linen, 0.7);
  paint(ctx, K, rrect(-13.6, 7.4, 4, 3.4, 0.6), { col: C.yew, box: [-13.6, 7.4, -9.6, 10.8], kind: 'cyl', axis: 'x', tex: MAT.wood, ao: 0.4 });
}
/** A lit torch held at (0, 0), the burning end toward -x. */
export function torch(ctx, K) {
  const C = K.pal;
  paint(ctx, K, spline([[6, -1.3], [-14, -1.7], [-14, 1.7], [6, 1.3]], true, 0.3), { col: C.woodDark, box: [-14, -1.7, 6, 1.7], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, ao: 0.5 });
  paint(ctx, K, spline([[-12, -3], [-20, -3.8], [-22.4, 0], [-20, 3.8], [-12, 3]], true, 0.5), { col: '#4a3a2c', box: [-22.4, -3.8, -12, 3.8], kind: 'ball', tex: MAT.linen, ao: 0.6, detail: (c) => { c.strokeStyle = rgba('#1a100a', 0.8); c.lineWidth = 0.6; c.beginPath(); for (let x = -21; x < -12; x += 2) { c.moveTo(x, -4); c.lineTo(x + 1.6, 4); } c.stroke(); } });
  glow(ctx, -20, 0, 15, '#ff8a2a', 0.8);
  for (const [l, w, col] of [[15, 5, '#ff7a1e'], [10, 3.4, '#ffc04a'], [5.6, 1.9, '#fff3c0']]) { ctx.fillStyle = col; ctx.fill(spline([[-15.6, -w * 0.8], [-20.4, -w * 1.2], [-20 - l * 0.55, -w * 0.9], [-20 - l, -w * 1.5, 0.15], [-20 - l * 0.6, w * 0.2], [-21, w * 1.1], [-15.6, w * 0.8]], true, 0.7)); }
}

/** A garden syringe of the largest size, butt at (0, 0): brass, a wooden plunger, and a tin of gravy slung under it. */
export function pump(ctx, K) {
  const C = K.pal;
  strand(ctx, K, line([[9, 0], [-8, 0]]), C.iron, 1.8, { dark: C.ironDark });
  paint(ctx, K, rrect(7.4, -5.4, 3.2, 10.8, 1.4), { col: C.wood, box: [7.4, -5.4, 10.6, 5.4], kind: 'cyl', axis: 'y', tex: MAT.wood, ao: 0.5 });
  // the tin, and what is running down it
  paint(ctx, K, rrect(-24, 3, 12, 12.4, 1.2), {
    col: C.tin, box: [-24, 3, -12, 15.4], kind: 'cyl', axis: 'y', tex: MAT.tin, gloss: 0.8, ao: 0.7,
    detail: (c) => { c.fillStyle = C.paper; c.fillRect(-25, 6.4, 14, 6.4); c.fillStyle = C.woolRed; c.fillRect(-25, 6.4, 14, 1.1); c.fillRect(-25, 11.7, 14, 1.1); c.fillStyle = '#4a2812'; for (const [x, l] of [[-22, 5], [-18.6, 8.4], [-14.4, 4]]) { c.beginPath(); c.roundRect(x, 2, 1.7, l, 0.8); c.fill(); } worn(c, K, [-25, 3, -11, 16], 0.5, 1, 3); },
  });
  const barrel = (x0, x1, r, col) => paint(ctx, K, rrect(x0, -r, x1 - x0, r * 2, 0.9), { col, box: [x0, -r, x1, r], kind: 'cyl', axis: 'x', tex: MAT.tin, gloss: 1, ao: 0.6, light: 1.3, detail: (c) => worn(c, K, [x0, -r, x1, r], 0.45, 3, 1, 'lichen') });
  barrel(-32, -4, 4.4, C.brass);
  barrel(-5.4, -2.6, 5.2, mix(C.brass, C.copper, 0.4)); barrel(-33.6, -31, 5.2, mix(C.brass, C.copper, 0.4));
  paint(ctx, K, spline([[-33, -3.4, 0.2], [-37, -1.8], [-44, -1.4, 0.2], [-45.4, -2.2, 0.2], [-45.4, 2.2, 0.2], [-44, 1.4, 0.2], [-37, 1.8], [-33, 3.4, 0.2]], true, 0.4), { col: C.copper, box: [-45.4, -3.4, -33, 3.4], kind: 'cyl', axis: 'x', tex: MAT.tin, gloss: 1, ao: 0.5 });
  ctx.fillStyle = GRAVY; ctx.fill(spline([[-45, 0.6], [-46.4, 3], [-45.2, 5.6], [-43.8, 3]], true, 0.6)); // it drips
}
const GRAVY = '#5e3314';
/** A squirt of gravy on its way, toward -x, with a lump in it. */
export function gravy(ctx, K) {
  paint(ctx, { ...K, wear: 0 }, spline([[-9, 0.4], [-6, -4.6], [0, -5], [6, -2.6], [15, -1.4, 0.2], [7, 0.8], [13, 3, 0.2], [4, 4], [-4, 5]], true, 0.6), {
    col: GRAVY, box: [-9, -5, 15, 5], kind: 'ball', gloss: 1, ao: 0.4, light: 1.6, cast: false, tex: [['mottle', 0.2, 'overlay', 0.4]],
    over: (c) => { c.fillStyle = 'rgba(255,226,180,0.8)'; c.beginPath(); c.ellipse(-4, -2.4, 2.2, 0.9, -0.3, 0, TAU); c.fill(); },
  });
  ctx.fillStyle = GRAVY; for (const [x, y, r] of [[17, -3, 1.3], [19, 2.4, 1], [12, 6, 1.1]]) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
}
/** The same on the ground, about 48 to each side of (0, 0): shiny, and it has a skin on it. */
export function gravyPool(ctx, K) {
  const P = spline([[-46, 1], [-38, -3.4], [-24, -3], [-12, -5.6], [4, -4.4], [18, -6], [33, -3.4], [46, 0.4], [38, 4.4], [22, 4], [8, 6.4], [-8, 5], [-24, 6], [-38, 4]], true, 0.6);
  paint(ctx, { ...K, wear: 0 }, P, {
    col: GRAVY, box: [-46, -6, 46, 6.4], kind: 'soft', gloss: 1, ao: 0.7, cast: false, tex: [['mottle', 0.3, 'overlay', 0.4]],
    over: (c) => { c.strokeStyle = 'rgba(255,224,178,0.55)'; c.lineWidth = 1; c.lineCap = 'round'; for (const [x, y, w] of [[-26, -0.6, 12], [2, -2, 16], [27, 0, 9]]) { c.beginPath(); c.ellipse(x, y, w, 1.8, 0, Math.PI * 1.05, Math.PI * 1.8); c.stroke(); } },
  });
  for (const [x, y, r] of [[-15, 1, 2.6], [12, 1.4, 2], [30, -1, 1.6]]) paint(ctx, K, ellipse(x, y, r * 1.3, r * 0.8), { col: lighten(GRAVY, 0.12), box: [x - r * 1.3, y - r, x + r * 1.3, y + r], kind: 'ball', gloss: 0.7, ao: 0.4 }); // lumps
}

// ---- the Hexer's ---------------------------------------------------------------------------------------------------

/** A reading glass the size of a dinner plate, held at (0, 0), its lens toward -x. */
export function lens(ctx, K) {
  const C = K.pal;
  paint(ctx, K, spline([[7, -1.7, 0.3], [-4, -2.3], [-11, -1.5], [-11, 1.5], [-4, 2.3], [7, 1.7, 0.3]], true, 0.5), { col: C.woodDark, box: [-11, -2.3, 7, 2.3], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, gloss: 0.5, ao: 0.5, detail: (c) => { c.fillStyle = C.brass; c.fillRect(-11, -3, 2.4, 6); c.fillRect(4.4, -3, 1.4, 6); } });
  const glass = ctx.createRadialGradient(-24, -3, 1, -22, 0, 11);
  glass.addColorStop(0, 'rgba(255,252,232,0.9)'); glass.addColorStop(0.4, 'rgba(255,238,186,0.55)'); glass.addColorStop(1, 'rgba(168,206,214,0.5)');
  ctx.fillStyle = glass; ctx.fill(ellipse(-22, 0, 10.6, 11.4));
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1.2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.ellipse(-22, 0, 7.8, 8.6, 0, Math.PI * 1.08, Math.PI * 1.45); ctx.stroke();
  for (const [w, col] of [[3, mix(C.brass, K.light.shadowCol, 0.65)], [2.1, C.brass], [0.7, lighten(C.brass, 0.5)]]) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.ellipse(-22, 0, 11, 11.8, 0, 0, TAU); ctx.stroke(); }
  glow(ctx, -24, 0, 13, '#ffd878', 0.5);
}

/** A panel out of a chapel window, held by its lower corner at (0, 0) and standing up from there: some of the saint is still in it. */
export function pane(ctx, K) {
  const C = K.pal;
  ctx.save(); ctx.translate(-9, -5);
  const arch = spline([[-11.4, 13, 0.1], [-11.4, -8, 0.2], [-8, -15.6], [0, -20.6, 0.2], [8, -15.6], [11.4, -8, 0.2], [11.4, 13, 0.1]], true, 0.4);
  ctx.save(); ctx.clip(arch);
  const bits = [ // [colour, corners]
    ['#3d6ea8', [[-12, -21], [0, -21], [-3, -11], [-12, -8]]], ['#b03a35', [[0, -21], [12, -21], [12, -8], [3, -11]]], ['#e3b64a', [[-4.6, -12], [4.6, -12], [4.6, -4], [-4.6, -4]]],
    ['#4e9462', [[-12, -8], [-3, -11], [-4.6, 3], [-12, 4]]], ['#7a4c96', [[12, -8], [3, -11], [4.6, 3], [12, 4]]], ['#c9553a', [[-4.6, -4], [4.6, -4], [6, 14], [-6, 14]]],
    ['#e0c060', [[-12, 4], [-4.6, 3], [-6, 14], [-12, 14]]], ['#4a86b8', [[12, 4], [4.6, 3], [6, 14], [12, 14]]],
  ];
  for (const [col, at] of bits) { ctx.fillStyle = col; ctx.fill(poly(at)); }
  const sun = ctx.createLinearGradient(-11, -20, 11, 14); sun.addColorStop(0, 'rgba(255,250,224,0.6)'); sun.addColorStop(0.5, 'rgba(255,240,200,0.12)'); sun.addColorStop(1, 'rgba(255,240,200,0.4)'); ctx.fillStyle = sun; ctx.fillRect(-12, -21, 24, 36);
  ctx.strokeStyle = '#26221f'; ctx.lineWidth = 1.2; ctx.lineJoin = 'round'; for (const [, at] of bits) ctx.stroke(poly(at));
  ctx.fillStyle = '#ecc7a0'; ctx.beginPath(); ctx.arc(0, -7.6, 2.9, 0, TAU); ctx.fill(); ctx.lineWidth = 0.6; ctx.stroke(); // he is looking the other way
  ctx.fillStyle = '#26221f'; ctx.fillRect(-1.6, -8.2, 1, 0.7); ctx.fillRect(0.7, -8.2, 1, 0.7); ctx.beginPath(); ctx.moveTo(-1.2, -5.7); ctx.lineTo(1.2, -6.1); ctx.stroke();
  ctx.restore();
  for (const [w, col] of [[3, mix(C.slate, K.light.shadowCol, 0.6)], [1.8, C.slate], [0.6, lighten(C.slate, 0.4)]]) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke(arch); }
  glow(ctx, 0, -4, 20, '#ffe9a8', 0.4);
  ctx.restore();
}

/** A jam jar on its bottom at (0, 0), tied down with cloth, and full of glow-worms. `halo`: how far their light carries. */
export function wormJar(ctx, K, halo = 26) {
  const C = K.pal;
  glow(ctx, 0, -9, halo, '#ffe06a', 0.75, 'source-over', 0.95);
  const jar = spline([[-6.8, -1, 0.3], [-7.4, -5], [-7.2, -13], [-5, -16, 0.4], [5, -16, 0.4], [7.2, -13], [7.4, -5], [6.8, -1, 0.3], [4, 0], [-4, 0]], true, 0.5);
  paint(ctx, { ...K, wear: 0 }, jar, { col: '#c9c86a', box: [-7.4, -16, 7.4, 0], kind: 'cyl', axis: 'y', gloss: 1, ao: 0.5, light: 1.3, detail: (c) => { const g = c.createRadialGradient(0, -7, 1, 0, -7, 10); g.addColorStop(0, '#fffbd0'); g.addColorStop(0.5, '#f3e27a'); g.addColorStop(1, 'rgba(120,132,60,0.7)'); c.fillStyle = g; c.fillRect(-8, -17, 16, 18); c.strokeStyle = '#58702e'; c.lineWidth = 1; c.beginPath(); c.moveTo(-3, 0); c.quadraticCurveTo(-4, -6, -1.6, -10); c.moveTo(3, 0); c.quadraticCurveTo(3.4, -5, 5, -8); c.stroke(); } });
  for (const [x, y, a] of [[-2.4, -4.4, 0.4], [2.6, -8.4, -0.7], [-3, -11, 1.1], [3.2, -3, 0.1]]) { // residents
    ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    ctx.fillStyle = '#4a3a20'; ctx.beginPath(); ctx.ellipse(-0.7, 0, 1.9, 0.9, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(1.4, 0, 1.1, 0, TAU); ctx.fill();
    ctx.restore(); glow(ctx, x + 1, y, 4.6, '#fff39a', 0.9);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 0.9; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-5.4, -12.4); ctx.lineTo(-5.6, -4.4); ctx.stroke();
  paint(ctx, K, spline([[-7.6, -13.4, 0.2], [-6.4, -17], [-3, -19.4], [3, -19.2], [6.4, -17], [8, -13, 0.2], [4, -14.4, 0.2], [0, -12.8, 0.2], [-4, -14.6, 0.2]], true, 0.4), { col: C.woolGreen, box: [-7.8, -19.4, 8, -12.8], kind: 'ball', tex: MAT.linen, ao: 0.6, detail: (c) => { c.strokeStyle = rgba(C.linen, 0.75); c.lineWidth = 0.5; for (let x = -7; x < 8; x += 2.4) { c.beginPath(); c.moveTo(x, -20); c.lineTo(x, -12); c.stroke(); } } });
  strand(ctx, K, line([[-6.6, -15.8], [6.6, -15.8]]), C.linen, 1.1);
}

/** A green bottle, held at (0, 0), its mouth toward -x and something coming out of it. */
export function draught(ctx, K) {
  const C = K.pal;
  const green = '#4f7f6c';
  paint(ctx, { ...K, wear: 0 }, spline([[-17.4, -2, 0.2], [-10, -2], [-6, -5.4], [0, -6.6], [9, -6.6], [10.6, -5, 0.3], [10.6, 5, 0.3], [9, 6.6], [0, 6.6], [-6, 5.4], [-10, 2], [-17.4, 2, 0.2]], true, 0.5), {
    col: green, box: [-17.4, -6.6, 10.6, 6.6], kind: 'cyl', axis: 'x', gloss: 1, ao: 0.6, light: 1.4,
    detail: (c) => { const g = c.createRadialGradient(1, 0, 0, 1, 0, 9); g.addColorStop(0, 'rgba(236,250,255,0.9)'); g.addColorStop(1, 'rgba(160,212,220,0)'); c.fillStyle = g; c.fillRect(-18, -7, 29, 14); c.fillStyle = C.paper; c.fillRect(2.4, -4, 5.6, 8); c.strokeStyle = '#5c4a34'; c.lineWidth = 0.5; c.beginPath(); for (const x of [4, 5.4, 6.6]) { c.moveTo(x, -2.6); c.lineTo(x, 2.4); } c.stroke(); },
  });
  ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 0.9; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-5, -3.6); ctx.lineTo(1, -4.8); ctx.lineTo(8, -4.8); ctx.stroke();
  paint(ctx, K, rrect(-18.4, -2.7, 2.6, 5.4, 0.8), { col: lighten(green, 0.15), box: [-18.4, -2.7, -15.8, 2.7], kind: 'cyl', axis: 'x', gloss: 1, ao: 0.4 });
  curls(ctx, -20, 0, 0.7);
}
/** Cold air with somewhere to be, making for -x from (x, y). */
function curls(ctx, x, y, a) {
  ctx.lineCap = 'round';
  for (const [w, k, col] of [[3.4, 0.35, '#bfe4f4'], [1.2, 1, '#ffffff']]) {
    ctx.strokeStyle = rgba(col, a * k); ctx.lineWidth = w;
    for (const [dy, l, s] of [[-1.6, 13, -1], [0, 19, 1], [1.6, 11, 1]]) { // a wisp, and the curl on the end of it
      ctx.beginPath(); ctx.moveTo(x + 4, y + dy);
      ctx.bezierCurveTo(x - l * 0.4, y + dy + s * 1.6, x - l * 0.6, y + dy * 2 - s * 3.6, x - l, y + dy * 3 - s * 1.4);
      ctx.bezierCurveTo(x - l - 4.4, y + dy * 3 + s * 1.4, x - l - 2.4, y + dy * 3 + s * 5.4, x - l + 1.4, y + dy * 3 + s * 2.6);
      ctx.stroke();
    }
  }
}
/** A gust on its way, 34 in radius: more felt than seen. `col`: the colours of what is carried in it. */
export function gust(ctx, K, col) {
  const tint = col ? mix('#eaf6fb', col[0], 0.35) : '#eaf6fb';
  ctx.save(); ctx.scale(1.5, 1.5);
  for (const [x, y, r, s] of [[6, -6, 0.8, 1], [-7, 5, 0.9, 2], [2, 7, 0.7, 4]]) { ctx.save(); ctx.translate(x, y); ctx.scale(r, r); billow(ctx, K, tint, s, 0.34, true); ctx.restore(); }
  ctx.restore();
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) { // three arms of it, winding in
    const a0 = i * 2.1;
    for (let k = 0; k < 9; k++) { const u = k / 9; const r = 29 * (1 - u) + 3; ctx.strokeStyle = rgba('#ffffff', 0.55 * Math.sin(Math.PI * (0.15 + u * 0.8))); ctx.lineWidth = 0.8 + 2.6 * Math.sin(Math.PI * u); ctx.beginPath(); ctx.arc(0, 0, r, a0 + u * 2.3, a0 + (u + 0.12) * 2.3); ctx.stroke(); }
  }
  ctx.fillStyle = '#ffffff'; for (const [x, y, r] of [[-16, -10, 1.6], [12, 15, 1.3], [18, -13, 1.2], [-6, 20, 1.1]]) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
}

// ---- the Warden's --------------------------------------------------------------------------------------------------

/** The lid of a dustbin, seen from just off its edge, its handle in the middle at (0, 0). */
export function lid(ctx, K) {
  const C = K.pal;
  paint(ctx, K, ellipse(0, 0, 14.4, 13.4), {
    col: C.tin, box: [-14.4, -13.4, 14.4, 13.4], kind: 'soft', tex: MAT.tin, gloss: 1, ao: 0.9, light: 1.25,
    detail: (c) => {
      for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; c.strokeStyle = rgba(K.light.shadowCol, 0.45); c.lineWidth = 1.1; c.beginPath(); c.moveTo(Math.cos(a) * 5.4, Math.sin(a) * 5); c.lineTo(Math.cos(a) * 11.4, Math.sin(a) * 10.6); c.stroke(); c.strokeStyle = 'rgba(255,255,255,0.4)'; c.lineWidth = 0.6; c.beginPath(); c.moveTo(Math.cos(a) * 5.4 - 0.7, Math.sin(a) * 5 - 0.6); c.lineTo(Math.cos(a) * 11.4 - 0.7, Math.sin(a) * 10.6 - 0.6); c.stroke(); }
      c.strokeStyle = rgba(K.light.shadowCol, 0.6); c.lineWidth = 0.9; c.beginPath(); c.ellipse(0, 0, 12.4, 11.6, 0, 0, TAU); c.stroke();
      worn(c, K, [-15, -14, 15, 14], 0.55, 2, 4);
      c.fillStyle = rgba(K.light.shadowCol, 0.4); c.beginPath(); c.ellipse(6.4, -5.4, 2.8, 1.9, 0.7, 0, TAU); c.fill(); // a dent for each of them
      c.beginPath(); c.ellipse(-7.4, 4.4, 2.2, 1.5, -0.5, 0, TAU); c.fill();
    },
  });
  strand(ctx, K, spline([[-4.4, 0.6], [-3.4, -3.4], [3.4, -3.4], [4.4, 0.6]], false, 0.6), C.iron, 2.2, { dark: C.ironDark });
}

/** Most of the door of a barn, held by its middle at (0, 0): wider than she is, and a good deal wider than a shield. */
export function barnDoor(ctx, K) {
  const C = K.pal;
  const red = mix('#8c3f30', C.woodOld, 0.3);
  for (let i = 0; i < 5; i++) {
    const x = -16 + i * 6.5;
    const top = -31 + [2, 0, 1.4, -1, 2.6][i];
    const foot = 23 + [0, 2.4, -1.6, 1, -0.4][i];
    paint(ctx, K, poly([[x, top], [x + 6.3, top + (i % 2 ? 0.9 : -0.6)], [x + 6.3, foot], [x + 3, foot - (i % 2 ? 1.6 : 0)], [x, foot + 0.6]]), {
      col: i === 3 ? C.woodOld : red, box: [x, top - 1, x + 6.4, foot + 1], kind: 'cyl', axis: 'y', tex: MAT.wood, texUnit: 1.2, ao: 0.5,
      detail: (c) => { worn(c, K, [x, top, x + 7, foot + 1], 0.6, i * 9, i * 4, 'grime'); c.fillStyle = rgba(C.woodOld, 0.8); for (let k = 0; k < 4; k++) c.fillRect(x + ((k * 2.3) % 5), top + ((k * 17 + i * 11) % 46), 0.9, 6); },
    });
  }
  const board = (p, q, w) => { // the Z across it
    const a = Math.atan2(q[1] - p[1], q[0] - p[0]); const [dx, dy] = [Math.sin(a) * w, -Math.cos(a) * w];
    paint(ctx, K, poly([[p[0] + dx, p[1] + dy], [q[0] + dx, q[1] + dy], [q[0] - dx, q[1] - dy], [p[0] - dx, p[1] - dy]]), { col: mix(C.linen, C.woodOld, 0.45), box: [Math.min(p[0], q[0]) - w, Math.min(p[1], q[1]) - w, Math.max(p[0], q[0]) + w, Math.max(p[1], q[1]) + w], kind: 'soft', tex: MAT.woodAcross, ao: 0.6, detail: (c) => worn(c, K, [-18, -32, 18, 26], 0.5, 3, 8, 'grime') });
  };
  board([-14, 13], [14, -20], 2); board([-15.6, -21], [16, -21], 2.5); board([-15.6, 14], [16, 14], 2.5);
  for (const [x, y] of [[-12, -21], [12.4, -21], [-12, 14], [12.4, 14], [0, -21], [0, 14]]) { ctx.fillStyle = C.ironDark; ctx.beginPath(); ctx.arc(x, y, 1, 0, TAU); ctx.fill(); ctx.fillStyle = rgba('#ffffff', 0.5); ctx.beginPath(); ctx.arc(x - 0.3, y - 0.3, 0.35, 0, TAU); ctx.fill(); }
  for (const [x, y, a] of [[-6, -9, 0.5], [7, -2, -0.4], [-10, 3, 0.2], [2, 5, 0.9]]) { ctx.strokeStyle = rgba('#e8d6b0', 0.8); ctx.lineWidth = 0.8; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * 5, y + Math.sin(a) * 5); ctx.stroke(); } // those who did hit it
  strand(ctx, K, spline([[2, -8], [6, -11.6], [10, -8], [9.4, -3], [6, -1.6]], false, 0.6), C.iron, 2.1, { dark: C.ironDark }); // a horseshoe, for luck
}

/** A curtain pole, butt at (0, 0): brass knobs, rings, and as much of the curtain as would come. */
export function curtainPole(ctx, K) {
  const C = K.pal;
  paint(ctx, K, rrect(-68, -1.8, 68, 3.6, 1.6), { col: mix(C.woodDark, C.woolRed, 0.12), box: [-68, -1.8, 0, 1.8], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, gloss: 0.6, ao: 0.5 });
  const knob = (x) => {
    paint(ctx, K, rrect(x < -10 ? x : x - 2, -2.6, 3, 5.2, 0.8), { col: C.brass, box: [x - 2, -2.6, x + 3, 2.6], kind: 'cyl', axis: 'x', tex: MAT.tin, gloss: 1, ao: 0.4 });
    const o = x < -10 ? -4.6 : 4.4;
    paint(ctx, K, x < -10 ? spline([[x, -3.4], [x - 5, -4.4], [x - 15, 0, 0.1], [x - 5, 4.4], [x, 3.4]], true, 0.5) : ellipse(x + o, 0, 4, 4.2), { col: C.brass, box: x < -10 ? [x - 15, -4.4, x, 4.4] : [x, -4.2, x + 8.4, 4.2], kind: 'ball', tex: MAT.tin, gloss: 1, ao: 0.5, light: 1.3, detail: (c) => worn(c, K, [x - 15, -5, x + 9, 5], 0.35, 2, 2, 'lichen') });
  };
  // the curtain, blown back along the pole
  const cloth = spline([[-61, 1], [-50, 1.4], [-38, 1.4], [-36, 6], [-28, 10], [-22, 17, 0.2], [-31, 15.6, 0.2], [-37, 20.4, 0.2], [-43, 14], [-52, 13, 0.2], [-56, 7]], true, 0.6);
  paint(ctx, K, cloth, { col: C.woolRed, box: [-61, 1, -22, 20.4], kind: 'soft', tex: MAT.wool, ao: 0.7, detail: (c) => { for (const x of [-56, -50, -44, -39]) fold(c, K, [[x, 1], [x + 5, 8], [x + 16, 16]], 1.1, 0.6); c.strokeStyle = rgba(C.feather, 0.85); c.lineWidth = 0.9; c.beginPath(); c.moveTo(-55, 8.4); c.quadraticCurveTo(-44, 13, -37, 18); c.stroke(); } });
  for (const x of [-60, -54, -48, -42, -30, -17]) { ctx.strokeStyle = mix(C.brass, K.light.shadowCol, 0.4); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.ellipse(x, 0, 1.3, 3.1, 0, 0, TAU); ctx.stroke(); ctx.strokeStyle = lighten(C.brass, 0.3); ctx.lineWidth = 0.5; ctx.beginPath(); ctx.ellipse(x - 0.2, -0.2, 1.3, 3.1, 0, Math.PI, Math.PI * 1.7); ctx.stroke(); }
  knob(-68); knob(0);
}

/** A wheelbarrow going -x, its wheel on the ground at y = 0 and its handles' ends at (0, -31), where hands are. */
export const barrow = (turn) => (ctx, K) => {
  const C = K.pal;
  const wheel = [-49, -8.6];
  // legs and shafts
  strand(ctx, K, line([[-19, -14], [-22, -3]]), C.woodDark, 2.4, { dark: mix(C.woodDark, K.light.shadowCol, 0.5) });
  const shaft = (dy, col) => strand(ctx, K, line([[0, -31 + dy], [-16, -17 + dy], [wheel[0] + 1, wheel[1] + dy * 0.4]]), col, 2.8, { dark: mix(col, K.light.shadowCol, 0.55) });
  shaft(-2.4, C.woodDark);
  // the tray: boards, sloping up at the front
  paint(ctx, K, poly([[-16, -14.8], [-13, -27], [-46, -31], [-52, -28.6], [-41, -10.4]]), {
    col: C.wood, box: [-52, -31, -13, -10.4], kind: 'soft', tex: MAT.woodAcross, texUnit: 1.3, ao: 0.8,
    detail: (c) => { c.strokeStyle = rgba(K.light.shadowCol, 0.6); c.lineWidth = 0.8; for (const k of [0.34, 0.66]) { c.beginPath(); c.moveTo(-14.4 + k * 1.4, -14.4 - k * 12.6); c.lineTo(-41 - k * 11, -12.4 - k * 16.2); c.stroke(); } worn(c, K, [-53, -32, -12, -11], 0.6, 3, 5, 'grime'); c.fillStyle = rgba(C.moss, 0.6); c.fillRect(-46, -15, 28, 2.4); },
  });
  paint(ctx, K, poly([[-13, -27], [-46, -31], [-52, -28.6], [-49.4, -31.8], [-45, -33.2], [-12.4, -29]]), { col: darken(C.wood, 0.3), box: [-52, -33.2, -12.4, -27], kind: 'flat', face: [0, -1], tex: MAT.woodAcross, ao: 0.4 });
  shaft(0, C.woodOld);
  // the one wheel
  for (const [w, col] of [[4.4, mix(C.ironDark, K.light.shadowCol, 0.4)], [2.4, C.woodDark], [0.8, C.iron]]) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(wheel[0], wheel[1], 6.8, 0, TAU); ctx.stroke(); }
  for (let i = 0; i < 3; i++) { const a = turn * (Math.PI / 12) + (i * Math.PI) / 3; strand(ctx, K, line([[wheel[0] - Math.cos(a) * 6, wheel[1] - Math.sin(a) * 6], [wheel[0] + Math.cos(a) * 6, wheel[1] + Math.sin(a) * 6]]), C.wood, 1.5, { dark: C.woodDark }); }
  paint(ctx, K, ellipse(wheel[0], wheel[1], 2, 2), { col: C.iron, box: [wheel[0] - 2, wheel[1] - 2, wheel[0] + 2, wheel[1] + 2], kind: 'ball', tex: MAT.iron, gloss: 0.8 });
  strand(ctx, K, line([[1, -32], [-4.6, -27]]), C.leather, 3.6, { dark: C.leatherDark });
};

// ---- anybody's -----------------------------------------------------------------------------------------------------

const RIND = '#d79a3a';
/** A whole cheese, 20 in radius, seen flat on: waxed, tied up with string, and somebody has had a go at the edge. */
export function cheese(ctx, K) {
  const P = spline([[-20, 0], [-17.4, -10], [-10, -17.4], [0, -20], [10, -17.4], [15.4, -12.8, 0.2], [13.2, -9.6, 0.4], [15, -6.4, 0.3], [18.6, -6.6, 0.2], [20, 0], [17.4, 10], [10, 17.4], [0, 20], [-10, 17.4], [-17.4, 10]], true, 0.62);
  paint(ctx, K, P, { col: darken(RIND, 0.22), box: [-20, -20, 20, 20], kind: 'soft', tex: MAT.leather, ao: 0.8, gloss: 0.5 });
  paint(ctx, K, spline([[-17, 0], [-14.8, -8.6], [-8.6, -14.8], [0, -17], [7.6, -15.2], [12.2, -11.8, 0.2], [10.6, -8.8, 0.4], [13, -4.4, 0.3], [16.4, -4.2, 0.2], [17, 0], [14.8, 8.6], [8.6, 14.8], [0, 17], [-8.6, 14.8], [-14.8, 8.6]], true, 0.62), {
    col: RIND, box: [-17, -17, 17, 17], kind: 'soft', tex: MAT.leather, ao: 0.4, gloss: 0.6, light: 1.25, cast: false,
    detail: (c) => {
      worn(c, K, [-18, -18, 18, 18], 0.4, 3, 6, 'lichen');
      c.strokeStyle = rgba(darken(RIND, 0.5), 0.6); c.lineWidth = 0.9; // the maker's mark: a cow, or a table
      c.stroke(ellipse(0, 1, 7.6, 7.6)); c.fillStyle = rgba(darken(RIND, 0.5), 0.6); c.fill(rrect(-4.4, -2, 8.4, 4.4, 1.4)); for (const x of [-4, -1.6, 1, 3]) c.fillRect(x, 1.6, 1, 4); c.fillRect(-6.4, -3.6, 3, 3);
      for (const [x, y, r] of [[-11, 6, 1.7], [10.4, 7.4, 1.3], [-8, -9.4, 1.2], [2, 13, 1.5]]) { c.fillStyle = rgba('#7a4a18', 0.55); c.beginPath(); c.ellipse(x, y, r, r * 0.8, 0.4, 0, TAU); c.fill(); }
    },
  });
  ctx.fillStyle = '#f3dc96'; ctx.fill(spline([[15.4, -12.8, 0.2], [11.8, -11.4, 0.2], [10.6, -8.8, 0.4], [13, -4.8, 0.2], [18.6, -6.6, 0.2], [15, -6.4, 0.3], [13.2, -9.6, 0.4]], true, 0.4)); // what it is like inside
  for (const a of [0.5, 2.1]) strand(ctx, K, line([[Math.cos(a) * -19.6, Math.sin(a) * -19.6], [Math.cos(a) * 19.6, Math.sin(a) * 19.6]]), K.pal.linen, 0.9, { dark: mix(K.pal.linen, K.light.shadowCol, 0.5) });
}

/** A garden rake lying along the ground from its butt at (0, 0) toward -x, its teeth up. */
export function rake(ctx, K) {
  const C = K.pal;
  paint(ctx, K, spline([[0.6, -1.3, 0.3], [0.6, 1.3, 0.3], [-24, 1.1], [-46, 1.2, 0.2], [-46, -1.1, 0.2], [-24, -1.4]], true, 0.4), { col: mix(C.wood, C.yew, 0.5), box: [-46, -1.4, 0.6, 1.3], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, ao: 0.4, light: 1.2 });
  strand(ctx, K, line([[-40, 0], [-49, -0.4]]), C.iron, 3, { dark: C.ironDark }); // the socket
  strand(ctx, K, line([[-45, 3.6], [-53, -3.4]]), C.iron, 2.7, { dark: C.ironDark }); // the head, going away from us
  for (let i = 0; i < 5; i++) { const x = -45.2 - i * 1.9; const y = 3 - i * 1.66; strand(ctx, K, spline([[x, y], [x - 0.5, y - 5], [x + 1.4, y - 9.6]], false, 0.6), i % 2 ? C.iron : C.rust, 1.25, { dark: C.ironDark }); }
  strand(ctx, K, line([[-7, -1.2], [-7, 1.2]]), C.woolRed, 1.8); // so that somebody can find it
}
/** The same as it is when it has been trodden on: upright on its teeth, the handle where a face would be, its middle at (0, 0). */
export function rakeUp(ctx, K) { ctx.translate(-2, -24); ctx.rotate(-Math.PI / 2); rake(ctx, K); }

const STEW = '#a5602c';
/** A stockpot hanging by its handle from (0, 0): black outside, full, and not to be hurried. */
export function pot(ctx, K) {
  const C = K.pal;
  strand(ctx, K, line([[4, 12], [12.4, -1.6]]), C.wood, 1.9, { dark: C.woodDark }); // the spoon
  paint(ctx, K, ellipse(0, 11.6, 11, 3), { col: STEW, box: [-11, 8.6, 11, 14.6], kind: 'soft', gloss: 1, ao: 0.4, light: 1.3 });
  for (const [x, y, col] of [[-5, 11, '#df8428'], [1, 12.6, '#86a13c'], [-1.4, 10.4, '#e6cf96'], [6, 11.8, '#df8428']]) { ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(x, y, 1.7, 1, 0, 0, TAU); ctx.fill(); }
  paint(ctx, K, spline([[-12, 11.4, 0.2], [-6, 14], [0, 14.6], [6, 14], [12, 11.4, 0.2], [13, 19], [10.4, 27], [6, 30, 0.4], [-6, 30, 0.4], [-10.4, 27], [-13, 19]], true, 0.55), {
    col: C.ironDark, box: [-13, 11.4, 13, 30], kind: 'ball', tex: MAT.iron, gloss: 0.6, ao: 0.7, light: 1.3,
    detail: (c) => { worn(c, K, [-14, 10, 14, 31], 0.4, 5, 2); c.strokeStyle = rgba('#120f14', 0.6); c.lineWidth = 0.8; c.beginPath(); c.moveTo(-13, 18.4); c.quadraticCurveTo(0, 22, 13, 18.4); c.stroke(); c.fillStyle = STEW; c.beginPath(); c.ellipse(-7, 15.6, 1.3, 3.2, 0.1, 0, TAU); c.fill(); }, // it has boiled over
  });
  strand(ctx, K, spline([[-11.6, 13], [-10.4, 4], [-4, -0.6], [4, -0.6], [10.4, 4], [11.6, 13]], false, 0.6), C.iron, 1.5, { dark: C.ironDark });
  for (const s of [-1, 1]) { ctx.fillStyle = C.iron; ctx.beginPath(); ctx.arc(s * 11.6, 13.4, 1.6, 0, TAU); ctx.fill(); }
  ctx.save(); ctx.translate(-2, 2); ctx.scale(0.34, 0.5); billow(ctx, K, '#f3ead8', 2, 0.34, true); ctx.restore(); // it is hot
}
/** A helping of it on its way: about 11 in radius, and nothing anybody can pick out is the same as anything else. */
export function helping(ctx, K) {
  paint(ctx, { ...K, wear: 0 }, spline([[-9, 1], [-7.4, -5.4], [-1, -7.6], [6, -6], [8.4, -1], [14, -2.6, 0.2], [8.6, 3], [11, 7, 0.2], [4, 6.6], [-2.6, 8], [-7.6, 5.4]], true, 0.6), {
    col: STEW, box: [-9, -7.6, 14, 8], kind: 'ball', gloss: 1, ao: 0.4, light: 1.5, cast: false, tex: [['mottle', 0.2, 'overlay', 0.4]],
    over: (c) => { c.fillStyle = 'rgba(255,232,190,0.75)'; c.beginPath(); c.ellipse(-3.6, -4, 2.6, 1, -0.4, 0, TAU); c.fill(); },
  });
  bits(ctx, K, [[-4.6, 2.4, 0], [2, -2.8, 1], [4.6, 3, 2], [-1, 5, 1]]);
  ctx.fillStyle = STEW; for (const [x, y, r] of [[16, 1.6, 1.4], [14.6, 9, 1], [-11.4, -6, 1.2]]) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
}
/** What is in it: carrot, a pea, a dumpling. */
function bits(ctx, K, list) {
  for (const [x, y, what] of list) paint(ctx, K, ellipse(x, y, [2.4, 1.5, 3.2][what], [1.7, 1.5, 2.4][what], 0.4), { col: ['#e0842a', '#8aa63e', '#ead9ae'][what], box: [x - 3.2, y - 2.4, x + 3.2, y + 2.4], kind: 'ball', gloss: 0.6, ao: 0.4, light: 1.3, cast: false });
}
/** And where it lands, about 48 to each side of (0, 0): still steaming. */
export function stewPool(ctx, K) {
  const P = spline([[-46, 0.6], [-36, -3.8], [-22, -2.6], [-10, -5.4], [6, -4.6], [20, -5.8], [34, -3], [46, 0.8], [36, 4.6], [21, 3.6], [6, 6.2], [-9, 4.8], [-25, 6.2], [-39, 3.8]], true, 0.6);
  paint(ctx, { ...K, wear: 0 }, P, { col: STEW, box: [-46, -5.8, 46, 6.2], kind: 'soft', gloss: 1, ao: 0.6, light: 1.3, cast: false, tex: [['mottle', 0.3, 'overlay', 0.4]], over: (c) => { c.strokeStyle = 'rgba(255,234,196,0.6)'; c.lineWidth = 1; c.lineCap = 'round'; for (const [x, y, w] of [[-24, -0.4, 11], [6, -1.8, 14], [30, 0, 8]]) { c.beginPath(); c.ellipse(x, y, w, 1.7, 0, Math.PI * 1.05, Math.PI * 1.8); c.stroke(); } } });
  bits(ctx, K, [[-30, 0.6, 0], [-14, -1.6, 2], [-3, 2, 1], [9, -1.4, 0], [19, 1.6, 2], [31, -0.6, 1], [-22, 3, 1]]);
}

/** A pig's bladder, blown up, laced into most of an old boot and good for a while yet: 14 in radius. */
export function bladder(ctx, K) {
  const C = K.pal;
  const hide = mix(C.leather, C.linen, 0.42);
  paint(ctx, K, spline([[-13.6, 1], [-11.6, -7.4], [-4.4, -13], [4.8, -12.6], [12, -6.8], [13.8, 1.4], [10, 9.6], [2, 13.4], [-7, 11.6], [-12.2, 6.6]], true, 0.62), {
    col: hide, box: [-13.6, -13, 13.8, 13.4], kind: 'ball', tex: MAT.leather, ao: 0.6, gloss: 0.5, light: 1.3,
    detail: (c) => {
      c.fillStyle = rgba(C.leather, 0.75); c.fill(spline([[-14, -4], [-4, -6.4], [2, -14], [-8, -15]], true, 0.4)); c.fill(spline([[4, 14], [6, 5], [14, 1], [15, 12]], true, 0.4)); // two panels off the boot
      worn(c, K, [-15, -14, 15, 14], 0.5, 7, 3, 'grime');
      c.strokeStyle = rgba(C.leatherDark, 0.85); c.lineWidth = 0.8; for (const pts of [[[-14, -4], [-4, -6.4], [2, -14]], [[4, 14], [6, 5], [14, 1]], [[-4, -6.4], [6, 5]]]) c.stroke(line(pts));
    },
  });
  ctx.lineCap = 'round'; ctx.strokeStyle = C.linen; ctx.lineWidth = 1.1; // the lacing
  for (let i = 0; i < 5; i++) { const x = -3 + i * 2; const y = -5.2 + i * 2.3; ctx.beginPath(); ctx.moveTo(x - 1.9, y + 1.5); ctx.lineTo(x + 1.9, y - 1.5); ctx.stroke(); }
  strand(ctx, K, spline([[-9, 8.6], [-12.4, 11], [-12, 14.4]], false, 0.6), C.linen, 1.5, { dark: C.leatherDark }); // where it was tied off
}

/**
 * The four of them as they are held: the name of the part, its painter, what it covers, how it is turned at rest and when it is about to
 * go, where its (0, 0) is from the fist, and whether it points the way of the aim.
 */
export const ANYBODYS = {
  wheelofcheese: ['cheese', (c, K) => { c.scale(0.8, 0.8); cheese(c, K); }, [-17, -17, 17, 17], 20, -10, [-3, 9]], // smaller until it is on its way: there is somebody behind it
  rakeinthegrass: ['rake', rake, [-56, -14, 3, 7], 66, 24, [19, 0], true],
  stockpot: ['pot', pot, [-15, -12, 17, 32], 0, 0, [0, 0]],
  pigsbladder: ['bladder', bladder, [-15, -15, 16, 16], 0, 0, [-4, 6]],
};
/** One of those, or anything else described that way, in the fist at `at`. */
export function inHand(pen, [name, draw, box, slack, taut, [x, y], aims], { aim, loaded }, at, ready) {
  const deg = lerp(slack, taut + (aims ? aim : 0), ready);
  if (loaded) pen.part(name, turn(at, deg, x, y), deg, box, draw);
}
