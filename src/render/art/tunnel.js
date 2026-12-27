// A tunnel mouth: the Warren-folk's front door, one of a great many. A hump of spoil with a hole in it, propped with whatever
// was to hand, which is generally somebody's door frame. The middle of its foot is at (0, 0); it is about 112 wide and 70 high.

import { darken, lighten, mix, rgba } from './color.js';
import { ellipse, fold, glow, paint, poly, rrect, spline, strand } from './paint.js';
import { clods, hour, signpost } from './props.js';
import { rng } from './rand.js';
import { MAT, pattern } from './tex.js';

const TAU = Math.PI * 2;
const FONT = "Grandstander, 'Trebuchet MS', sans-serif";
/** Where the dark in the middle of the hole is, for the eyes. */
export const DARK = Object.freeze([-2, -27]);
const SPOIL = '#6a5250';

/** The hump, `h` high. Stones and a few things that came up with it. */
function hump(ctx, K, r, h, sag) {
  const C = K.pal;
  const P = spline([[-60, 3, 0.3], [-54, -14], [-44, -h * 0.62], [-24, -h * 0.94 + sag], [2, -h + sag * 1.6], [27, -h * 0.9 + sag], [45, -h * 0.58], [55, -12], [61, 3, 0.3]], true, 0.6);
  paint(ctx, K, P, {
    col: SPOIL, box: [-61, -h - 1, 62, 4], kind: 'ball', tex: MAT.earth, texUnit: 0.6, ao: 0.7,
    detail: (c) => {
      clods(c, K, r, 150, -58, -h, 58, 4);
      for (let i = 0; i < 9; i++) { const x = -50 + r() * 100; const y = -4 - r() * h * 0.8; const s = 2.4 + r() * 4.6; paint(c, K, ellipse(x, y, s, s * 0.72, r() * 2), { col: mix(C.stoneDark, SPOIL, 0.3 + r() * 0.3), box: [x - s, y - s, x + s, y + s], kind: 'ball', tex: MAT.stone, ao: 0.7, rim: false, cast: false }); }
    },
  });
  // what they threw out with the earth: a spoon, and a button nobody has come back for
  ctx.save(); ctx.translate(42, -17); ctx.rotate(0.9); paint(ctx, K, rrect(-0.9, -9, 1.8, 11, 0.8), { col: C.tin, box: [-0.9, -9, 0.9, 2], kind: 'cyl', axis: 'y', gloss: 1, ao: 0.3 }); paint(ctx, K, ellipse(0, -11, 2.6, 3.6), { col: C.tin, box: [-2.6, -14.6, 2.6, -7.4], kind: 'ball', gloss: 1, ao: 0.5 }); ctx.restore();
}

/**
 * @param {number} stage 0 to 2: how far it has been knocked in
 * @param {string} word  what is on the lintel
 */
export function tunnelMouth(ctx, K, stage, word) {
  const C = K.pal;
  const Ls = K.light.shadowCol;
  const r = rng(210 + stage);
  const wood = mix(C.woodOld, C.leather, 0.35);
  hump(ctx, K, r, 71, stage * 4);
  // the hole, and as far down it as the lamp goes
  const hole = spline([[-29, 1, 0.2], [-30, -26], [-25, -44 + stage * 5], [-2, -51 + stage * 9], [22, -44 + stage * 6], [28, -26], [27, 1, 0.2]], true, 0.6);
  ctx.save();
  ctx.fillStyle = '#07060b'; ctx.fill(hole); ctx.clip(hole);
  const g = ctx.createRadialGradient(-2, -6, 2, -2, -14, 44);
  g.addColorStop(0, rgba(hour(K, darken(SPOIL, 0.2)), 0.75)); g.addColorStop(0.45, rgba(hour(K, darken(SPOIL, 0.5)), 0.4)); g.addColorStop(1, 'rgba(7,6,11,0)');
  ctx.fillStyle = g; ctx.fillRect(-34, -56, 68, 60);
  for (const [x, y, s] of [[-12, -4, 0.74], [-6, -10, 0.52], [-3, -14, 0.34]]) { ctx.strokeStyle = rgba(hour(K, wood), 0.5 * s); ctx.lineWidth = 5 * s; ctx.beginPath(); ctx.moveTo(x - 14 * s, 0); ctx.lineTo(x - 12 * s, y - 34 * s); ctx.lineTo(x + 30 * s, y - 34 * s); ctx.lineTo(x + 32 * s, 0); ctx.stroke(); } // props, going away
  ctx.restore();
  // a doormat
  paint(ctx, K, poly([[-25, 1], [22, 1], [27, 7], [-31, 7]]), { col: '#8a6a45', box: [-31, 1, 27, 7], kind: 'flat', face: [0, -1], tex: MAT.linen, ao: 0.4, rim: false, detail: (c) => { c.strokeStyle = rgba(Ls, 0.5); c.lineWidth = 0.7; for (let x = -30; x < 27; x += 2.4) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x - 1, 8); c.stroke(); } } });
  // the frame. It came off a house, and the house is presumably aware of it
  const jamb = (x, lean, h) => { ctx.save(); ctx.translate(x, 2); ctx.rotate(lean); paint(ctx, K, rrect(-5.4, -h, 10.8, h, 1), { col: wood, box: [-5.4, -h, 5.4, 0], kind: 'cyl', axis: 'y', tex: MAT.wood, texUnit: 1.4, ao: 0.6, detail: (c) => { fold(c, K, [[-1.6, -h + 2], [-1.8, -4]], 0.8, 0.5); if (stage) { c.strokeStyle = rgba('#120b0d', 0.85); c.lineWidth = 1.2; c.beginPath(); c.moveTo(-6, -h * 0.6); c.lineTo(-1, -h * 0.55); c.lineTo(1, -h * 0.63); c.lineTo(6, -h * 0.58); c.stroke(); } } }); ctx.restore(); };
  jamb(-32, stage * 0.05, 52 - stage * 3);
  jamb(31, -stage * 0.09, 52 - stage * 4);
  ctx.save(); // the lintel, with a word on it
  ctx.translate(0, -53 + stage * 5); ctx.rotate([-0.02, 0.07, 0.2][stage]);
  paint(ctx, K, rrect(-43, -7.5, 86, 15, 1.6), {
    col: lighten(wood, 0.06), box: [-43, -7.5, 43, 7.5], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, texUnit: 1.5, ao: 0.6, light: 1.2,
    detail: (c) => {
      c.globalAlpha = 0.5; c.fillStyle = pattern(c, 'grime', 0.5, stage * 9, 3); c.fillRect(-44, -8, 88, 16); c.globalAlpha = 1;
      c.font = `900 12px ${FONT}`; c.textAlign = 'center'; c.fillStyle = rgba(K.light.keyCol, 0.3); c.fillText(word, -0.5, 3.7); c.fillStyle = rgba('#efe4c8', 0.92); c.fillText(word, 0, 4.2);
      if (stage === 2) { c.strokeStyle = rgba('#120b0d', 0.9); c.lineWidth = 1.6; c.beginPath(); c.moveTo(20, -8); c.lineTo(16, -2); c.lineTo(22, 2); c.lineTo(18, 8); c.stroke(); }
    },
  });
  ctx.restore();
  if (stage < 2) { // a jam jar with something in it that shines
    const y = -40 + stage * 5;
    strand(ctx, K, spline([[38, -50 + stage * 6], [38.6, y - 7]], false), C.linen, 0.8);
    ctx.fillStyle = rgba('#bfeee0', 0.3); ctx.fill(rrect(34, y - 6, 9, 11, 2.4));
    ctx.strokeStyle = rgba('#e6fff6', 0.7); ctx.lineWidth = 0.7; ctx.stroke(rrect(34, y - 6, 9, 11, 2.4));
    ctx.fillStyle = hour(K, C.ironDark); ctx.fillRect(34, y - 8, 9, 2.4);
    glow(ctx, 38.5, y, 17, '#ffc06a', 0.85); glow(ctx, 38.5, y + 1, 4, '#fff2cc', 1, 'source-over');
  }
  if (stage === 2) { // most of the roof has come in
    const spill = spline([[-30, 4, 0.2], [-24, -7], [-9, -17], [8, -13], [20, -6], [27, 4, 0.2]], true, 0.6);
    paint(ctx, K, spill, { col: darken(SPOIL, 0.1), box: [-30, -17, 27, 5], kind: 'ball', tex: MAT.earth, texUnit: 0.5, ao: 0.6, detail: (c) => clods(c, K, r, 40, -28, -16, 25, 4) });
  }
}

/** Closed: it has come in altogether, and somebody has been round with a board. One foot of a slipper is still showing. */
export function tunnelClosed(ctx, K) {
  const C = K.pal;
  const r = rng(231);
  hump(ctx, K, r, 46, 0);
  for (const [x, y, a, w] of [[-20, -22, 0.5, 46], [16, -26, -0.42, 50]]) { ctx.save(); ctx.translate(x, y); ctx.rotate(a); paint(ctx, K, rrect(-w / 2, -4.6, w, 9.2, 1), { col: mix(C.woodOld, C.leather, 0.35), box: [-w / 2, -4.6, w / 2, 4.6], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, texUnit: 1.4, ao: 0.6 }); ctx.restore(); }
  paint(ctx, K, spline([[-46, -4, 0.3], [-30, -13], [-8, -20], [18, -17], [40, -9], [50, 4, 0.3], [-48, 4, 0.3]], true, 0.6), { col: SPOIL, box: [-48, -20, 50, 5], kind: 'soft', tex: MAT.earth, texUnit: 0.6, ao: 0.6, detail: (c) => clods(c, K, r, 80, -46, -19, 48, 4) });
  paint(ctx, K, spline([[24, -2, 0.3], [27, -9], [34, -11], [41, -5], [41, 1, 0.3], [25, 1.6, 0.3]], true, 0.6), { col: C.woolRed, box: [24, -11, 41.5, 2], kind: 'cyl', axis: 'x', tex: MAT.wool, ao: 0.6 });
  ctx.save(); ctx.translate(-6, -14); signpost(ctx, K, ['CLOSED'], { h: 38, bw: 27, px: 11.5, tilt: 0.07 }); ctx.restore();
}
