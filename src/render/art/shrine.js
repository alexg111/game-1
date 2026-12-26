// What stands about to be used: a wayside shrine with one of five things in its niche, a chest somebody meant to come back for,
// and the key to it. Painted once under the hour's light, like everything else in the world, feet on (0, 0).

import { BLESSING } from '../../shared/contracts.js';
import { darken, lighten, mix, rgba } from './color.js';
import { ellipse, fold, glow, paint, poly, rrect, spline, strand } from './paint.js';
import { blades, carve, coin, hour, moss } from './props.js';
import { rng } from './rand.js';
import { MAT, pattern } from './tex.js';

const TAU = Math.PI * 2;

/** The light each blessing comes in: the niche, the hero, the HUD. */
export const BLESSING_COLOR = Object.freeze({
  [BLESSING.SPLITSHOT]: '#8fd0ff', [BLESSING.FRENZY]: '#ff9350', [BLESSING.STONESKIN]: '#d5d3ea', [BLESSING.GALE]: '#9deab2', [BLESSING.MIDAS]: '#ffd34f',
});

/** What is in the niche, about its middle, 24 units each way: somebody carved it, and somebody else touched it up. */
export function offering(ctx, K, gives) {
  const C = K.pal;
  const stone = lighten(C.stone, 0.12);
  const carved = (P, box, o) => paint(ctx, K, P, { col: stone, box, kind: 'soft', tex: MAT.stone, ao: 0.6, light: 1.3, ...o });
  if (gives === BLESSING.SPLITSHOT) { // three arrows, going three ways
    for (const a of [-0.5, 0.5, 0]) {
      ctx.save(); ctx.translate(0, 9); ctx.rotate(a);
      carved(rrect(-0.9, -17, 1.8, 19, 0.8), [-0.9, -17, 0.9, 2], { kind: 'cyl', axis: 'y', col: C.yew, tex: MAT.wood });
      carved(poly([[0, -23], [3, -16], [-3, -16]]), [-3, -23, 3, -16], { col: C.iron, tex: MAT.iron, gloss: 0.8 });
      for (const s of [-1, 1]) carved(poly([[0, -2], [s * 2.8, 0.4], [s * 2.8, 4], [0, 1.8]]), [-3, -2, 3, 4], { col: C.woolRed, tex: MAT.feather });
      ctx.restore();
    }
  } else if (gives === BLESSING.FRENZY) { // a drum, and nobody has the sticks under control
    carved(rrect(-8.6, -1, 17.2, 10.6, 2), [-8.6, -1, 8.6, 9.6], { kind: 'cyl', axis: 'y', col: C.woolRed, tex: MAT.wood, detail: (c) => { c.strokeStyle = C.linen; c.lineWidth = 0.9; c.beginPath(); for (let i = 0; i < 6; i++) { c.moveTo(-8.6 + i * 3.5, 0); c.lineTo(-6.8 + i * 3.5, 9); c.lineTo(-5.1 + i * 3.5, 0); } c.stroke(); } });
    carved(ellipse(0, -1, 8.6, 2.9), [-8.6, -3.9, 8.6, 1.9], { kind: 'flat', col: C.bone, tex: MAT.linen });
    for (const s of [-1, 1]) {
      const stick = new Path2D(); stick.moveTo(s * 1.4, -2.4); stick.lineTo(s * -6.4, -12.4);
      strand(ctx, K, stick, C.yew, 1.5, { dark: darken(C.yew, 0.4) });
      carved(ellipse(s * 1.4, -2.4, 1.7, 1.5), [s * 1.4 - 1.7, -3.9, s * 1.4 + 1.7, -0.9], { kind: 'ball', col: C.yew, tex: MAT.wood });
    }
  } else if (gives === BLESSING.STONESKIN) { // an egg, with an expression
    carved(spline([[0, -13], [7, -6], [8.4, 2], [5.4, 8.6], [0, 10], [-5.4, 8.6], [-8.4, 2], [-7, -6]], true, 0.6), [-8.4, -13, 8.4, 10], {
      kind: 'ball', col: C.stone, detail: (c) => {
        c.globalAlpha = 0.7; c.fillStyle = pattern(c, 'lichen', 0.2, 7, 3); c.fillRect(-9, -13, 18, 23); c.globalAlpha = 1;
        c.strokeStyle = rgba(K.light.shadowCol, 0.9); c.lineWidth = 1.3; c.lineCap = 'round';
        c.beginPath(); c.moveTo(-5, -2.6); c.lineTo(-1.6, -1.6); c.moveTo(5, -2.6); c.lineTo(1.6, -1.6); c.moveTo(-2.4, 4.4); c.lineTo(2.6, 4.2); c.stroke();
        c.fillStyle = rgba(K.light.shadowCol, 0.95); for (const x of [-3.2, 3.2]) { c.beginPath(); c.arc(x, 0.2, 0.95, 0, TAU); c.fill(); }
      },
    });
  } else if (gives === BLESSING.GALE) { // one wing
    carved(spline([[-8, 7], [-7.4, -1], [-2.6, -8.6], [5, -12.6, 0.3], [9.4, -12], [6.4, -8.8], [9, -7.6], [5.4, -4.6], [7.4, -3], [3.6, -0.4], [4.8, 1.4], [0.4, 3.6], [-2.4, 8.6]], true, 0.5), [-8, -12.7, 9.5, 8.7], {
      col: mix(C.bone, '#ffffff', 0.25), tex: MAT.feather, detail: (c) => { for (const l of [[[-5, 4], [0, -4], [7, -10]], [[-4, 5.6], [1, -1], [7, -6]], [[-3, 7], [1, 1.6], [6, -2]]]) fold(c, K, l, 0.7, 0.55); },
    });
  } else { // his own likeness, on money
    ctx.save(); ctx.translate(0, 8.4);
    for (const [x, y, r] of [[-5.4, 0, 0.62], [5.6, 0.2, 0.62], [0, -1.6, 0.72], [0.4, -10.4, 0.95]]) { ctx.save(); ctx.translate(x, y); ctx.scale(r, r); coin(ctx, K, 0); ctx.restore(); }
    ctx.restore();
  }
}

/** The shrine itself, about 46 wide and 92 high, its niche lit in the colour of what it gives, or, once it has given it, not. */
export function shrine(ctx, K, gives, lit) {
  const C = K.pal;
  const Ls = K.light.shadowCol;
  const r = rng(61);
  const col = mix(C.stoneTower, C.stone, 0.4);
  const light = BLESSING_COLOR[gives] || BLESSING_COLOR[BLESSING.MIDAS];
  const stone = (P, box, o) => paint(ctx, K, P, { col, box, kind: 'soft', tex: MAT.stone, ao: 0.45, ...o });
  // two steps, the plinth, the housing, the roof
  stone(poly([[-29, 4], [-28, -6], [28, -6], [29, 4]]), [-29, -6, 29, 4], { kind: 'cyl', axis: 'x', col: C.stoneDark });
  stone(poly([[-23, -5], [-22.4, -13], [22.4, -13], [23, -5]]), [-23, -13, 23, -5], { kind: 'cyl', axis: 'x' });
  stone(poly([[-16, -12], [-15, -38], [15, -38], [16, -12]]), [-16, -38, 16, -12], {
    kind: 'cyl', axis: 'y',
    detail: (c) => { c.strokeStyle = rgba(Ls, 0.45); c.lineWidth = 0.9; c.strokeRect(-10.5, -33, 21, 16); c.globalAlpha = 0.8; c.fillStyle = pattern(c, 'grime', 0.4, 3, 9); c.fillRect(-17, -39, 34, 28); c.globalAlpha = 1; moss(c, K, r, -16, 16, 20); },
  });
  carve(ctx, K, 'ASK', 0, -21.4, 11, {});
  const niche = new Path2D(); niche.moveTo(-13.4, -43); niche.lineTo(-13.4, -62); niche.quadraticCurveTo(-12.6, -72, 0, -76); niche.quadraticCurveTo(12.6, -72, 13.4, -62); niche.lineTo(13.4, -43); niche.closePath();
  stone(poly([[-20, -37], [-20, -72], [-15, -78], [15, -78], [20, -72], [20, -37]]), [-20, -78, 20, -37], {
    kind: 'cyl', axis: 'y', light: 0.8,
    detail: (c) => {
      c.fillStyle = mix(mix(col, Ls, 0.72), '#120c10', 0.5); c.fill(niche);
      if (lit) { c.save(); c.clip(niche); const g = c.createRadialGradient(0, -55, 2, 0, -57, 24); g.addColorStop(0, rgba(lighten(light, 0.5), 0.95)); g.addColorStop(0.5, rgba(light, 0.62)); g.addColorStop(1, rgba(light, 0.12)); c.fillStyle = g; c.fillRect(-20, -80, 40, 42); c.restore(); }
      c.strokeStyle = rgba(K.light.keyCol, 0.4); c.lineWidth = 1; c.stroke(niche);
      c.globalAlpha = 0.6; c.fillStyle = pattern(c, 'lichen', 0.36, 11, 5); c.fillRect(-20, -78, 7, 41); c.fillRect(13.6, -78, 7, 41); c.globalAlpha = 1;
    },
  });
  ctx.save(); ctx.translate(0, -55); if (!lit) ctx.globalAlpha = 0.5; offering(ctx, K, gives); ctx.restore();
  stone(poly([[-25, -76], [0, -96], [25, -76], [21, -72.6], [0, -89], [-21, -72.6]]), [-25, -96, 25, -72], { kind: 'soft', col: C.stoneDark, detail: (c) => { c.globalAlpha = 0.85; c.fillStyle = pattern(c, 'lichen', 0.3, 2, 8); c.fillRect(-26, -97, 52, 26); c.globalAlpha = 1; } });
  paint(ctx, K, poly([[-21, -74], [0, -90.6], [21, -74]]), { col: C.slate, box: [-21, -91, 21, -74], kind: 'flat', face: [-0.3, -0.5], tex: MAT.stone, ao: 0.5, detail: (c) => { c.strokeStyle = rgba(Ls, 0.5); c.lineWidth = 0.7; c.beginPath(); for (const y of [-86, -82, -78]) { c.moveTo(-24, y); c.lineTo(24, y); } c.stroke(); } });
  for (const [x, h] of [[-19.6, 8], [-24.6, 4.4], [19.4, 6.4]]) { // candles, for as long as there is something to ask
    paint(ctx, K, rrect(x - 1.9, -13 - h, 3.8, h, 1), { col: '#f1e6c6', box: [x - 1.9, -13 - h, x + 1.9, -13], kind: 'cyl', axis: 'y', tex: MAT.linen, ao: 0.4, light: 1.3 });
    if (!lit) continue;
    glow(ctx, x, -17 - h, 9, '#ffb347', 0.5, 'source-over');
    ctx.fillStyle = '#ffe08a'; ctx.beginPath(); ctx.moveTo(x, -20.6 - h); ctx.quadraticCurveTo(x + 2.2, -15.4 - h, x, -13 - h); ctx.quadraticCurveTo(x - 2.2, -15.4 - h, x, -20.6 - h); ctx.fill();
  }
  blades(ctx, K, -29, 29, 4, { seed: 71, h: 6, density: 0.8 });
}

/** The chest, about 60 wide. Shut, it has a padlock on it and somebody's opinion; open, it has had something in it. */
export function chest(ctx, K, open) {
  const C = K.pal;
  const Ls = K.light.shadowCol;
  const wood = mix(C.wood, C.woodDark, 0.25);
  const iron = (P, box, axis) => paint(ctx, K, P, { col: C.ironDark, box, kind: 'cyl', axis, tex: MAT.iron, gloss: 0.6, ao: 0.5, detail: (c) => { c.globalAlpha = 0.85; c.fillStyle = pattern(c, 'rust', 0.16, 4, 2); c.fillRect(box[0], box[1], box[2] - box[0], box[3] - box[1]); c.globalAlpha = 1; } });
  const planks = (c, x0, x1, ys) => { c.strokeStyle = rgba(Ls, 0.6); c.lineWidth = 0.9; c.beginPath(); for (const y of ys) { c.moveTo(x0, y); c.lineTo(x1, y); } c.stroke(); c.globalAlpha = 0.7; c.fillStyle = pattern(c, 'grime', 0.3, 5, 4); c.fillRect(x0, -60, x1 - x0, 62); c.globalAlpha = 1; };
  if (open) { // the lid, thrown back, and what is left of the lining
    paint(ctx, K, poly([[-28, -25], [-25.6, -49], [25.6, -49], [28, -25]]), { col: wood, box: [-28, -49, 28, -25], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, ao: 0.6 });
    paint(ctx, K, poly([[-24, -26], [-22, -45.4], [22, -45.4], [24, -26]]), { col: C.plum, box: [-24, -45.4, 24, -26], kind: 'soft', tex: MAT.wool, ao: 0.7, detail: (c) => { for (const x of [-13, 0, 13]) fold(c, K, [[x, -45], [x * 1.04, -26]], 1, 0.5); } });
    for (const x of [-20, 20]) iron(poly([[x - 2.6, -25], [x * 0.93 - 2.4, -49.6], [x * 0.93 + 2.4, -49.6], [x + 2.6, -25]]), [x - 4, -50, x + 4, -25], 'y');
    ctx.fillStyle = mix(Ls, '#000000', 0.55); ctx.fill(ellipse(0, -26, 26, 4.6)); // the dark inside
  } else {
    paint(ctx, K, spline([[-29, -25, 0.2], [-28.4, -36], [-22, -43], [0, -45.6], [22, -43], [28.4, -36], [29, -25, 0.2]], true, 0.5), { col: wood, box: [-29, -46, 29, -25], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, ao: 0.55, light: 1.1, detail: (c) => planks(c, -29, 29, [-38, -31]) });
  }
  paint(ctx, K, rrect(-28.4, -26, 56.8, 26, 1.5), { col: wood, box: [-28.4, -26, 28.4, 0], kind: 'flat', face: [-0.4, -0.5], tex: MAT.woodAcross, texUnit: 1.4, ao: 0.55, detail: (c) => { planks(c, -28.4, 28.4, [-17.6, -9]); moss(c, K, rng(17), -28, 28, 9); } });
  for (const x of [-20, 20]) iron(rrect(x - 3, -26.6, 6, 27, 1), [x - 3, -26.6, x + 3, 0.4], 'y');
  if (!open) for (const x of [-20, 20]) iron(spline([[x - 3, -26, 0.2], [x * 0.98 - 3, -35], [x * 0.94 - 2.8, -43.4, 0.3], [x * 0.94 + 2.8, -43.8, 0.3], [x * 0.98 + 3, -35], [x + 3, -26, 0.2]], true, 0.5), [x - 4, -44, x + 4, -26], 'y');
  iron(rrect(-29, -27.4, 58, 3.6, 1), [-29, -27.4, 29, -23.8], 'x');
  if (open) return;
  // a brass plate, for the avoidance of doubt; and the lock under it
  paint(ctx, K, rrect(-11, -40.4, 22, 9, 1.2), { col: C.brass, box: [-11, -40.4, 11, -31.4], kind: 'flat', face: [-0.5, -0.6], tex: MAT.tin, gloss: 0.7, ao: 0.4, light: 1.2 });
  ctx.save(); ctx.fillStyle = hour(K, '#3a2410'); ctx.font = "900 7.4px 'Trebuchet MS', sans-serif"; ctx.textAlign = 'center'; ctx.fillText('MINE', 0, -33.4); ctx.restore();
  const hasp = new Path2D(); hasp.arc(0, -20, 5, Math.PI, 0);
  strand(ctx, K, hasp, C.iron, 2.6, { dark: darken(C.iron, 0.45) });
  paint(ctx, K, rrect(-8, -20, 16, 13.4, 3), { col: mix(C.brass, C.rust, 0.25), box: [-8, -20, 8, -6.6], kind: 'ball', tex: MAT.tin, gloss: 0.9, ao: 0.6, light: 1.2, detail: (c) => { c.fillStyle = '#1c130c'; c.beginPath(); c.arc(0, -14.6, 1.9, 0, TAU); c.fill(); c.fillRect(-0.9, -14.4, 1.8, 5); } });
}

/** An iron key as long as a hand, standing on its bit about (0, 0), 27 high. The label says what it is for, in case. */
export function key(ctx, K) {
  const C = K.pal;
  const metal = (P, box, o) => paint(ctx, K, P, { col: lighten(C.brass, 0.1), box, kind: 'cyl', axis: 'y', tex: MAT.tin, gloss: 1, ao: 0.45, light: 1.4, ...o });
  const bow = new Path2D(); bow.arc(0, -21, 6.6, 0, TAU); bow.moveTo(3.2, -21); bow.arc(0, -21, 3.2, 0, TAU, true);
  metal(rrect(-1.6, -16, 3.2, 16, 1), [-1.6, -16, 1.6, 0]);
  metal(poly([[1.2, -7.4], [7.4, -7.4], [7.4, -4.4], [5, -4.4], [5, -2.8], [7.4, -2.8], [7.4, 0], [1.2, 0]]), [1.2, -7.4, 7.4, 0]);
  metal(rrect(-2.8, -16.4, 5.6, 2.6, 1), [-2.8, -16.4, 2.8, -13.8], { axis: 'x' });
  metal(bow, [-6.6, -27.6, 6.6, -14.4], { kind: 'ball' });
  const string = new Path2D(); string.moveTo(-3, -18); string.quadraticCurveTo(-9, -16, -9.4, -11);
  strand(ctx, K, string, C.linen, 0.7);
  ctx.save(); ctx.translate(-9.6, -11); ctx.rotate(0.16);
  paint(ctx, K, poly([[-3.4, 1.6], [0, -1], [3.4, 1.6], [3.4, 9.4], [-3.4, 9.4]]), { col: C.paper, box: [-3.4, -1, 3.4, 9.4], kind: 'flat', face: [-0.5, -0.6], tex: MAT.linen, ao: 0.4, light: 1.4, detail: (c) => { c.strokeStyle = rgba(C.ink, 0.75); c.lineWidth = 0.6; c.beginPath(); for (const y of [3.4, 5.4, 7.4]) { c.moveTo(-2, y); c.lineTo(2, y); } c.stroke(); } });
  ctx.restore();
}
