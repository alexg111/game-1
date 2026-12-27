// The cavalry: the brute of the Standing Army, and at 1.4 times the size a champion. There was one horse, and in the second year there
// was a stew. This one is oak, and was built to be left outside the gates as a present. Nobody came out for it. Drawn FACING LEFT, the
// middle of its wheels at (0, 0), about 170 units to the top of the rider's plume.

import { darken, lighten, rgba } from './color.js';
import { ellipse, fold, glow, paint, poly, rrect, spline, strand } from './paint.js';
import { RAD, frame, ik, seg } from './parts.js';
import { RED, STRAW, snail, worn, write } from './soldier.js';
import { MAT, pattern } from './tex.js';

const TAU = Math.PI * 2;
const FONT = "Grandstander, 'Trebuchet MS', sans-serif";
const OAK = '#a07748';
const PLANK = [['fiber', 0.3, 'overlay', 0.8], ['mottle', 0.5, 'overlay', 0.35], ['grain', 0.18, 'overlay', 0.25]];
const WHEEL = 19;

/** What a pose leaves out, it takes from here. x, bob; tilt: how far the horse is up on its back wheels, degrees; turn: how far round the wheels are; nod: the head;
 *  lance: degrees above level; hand: where he holds it, over the saddle; lean: the rider's; footN, footF: [x, lift] of the boots that make it go; jaw; sway; steam */
const STAND = { x: 0, bob: 0, tilt: 0, turn: 0, nod: 0, lance: 58, hand: [-20, -104], lean: 2, footN: [-6, 0], footF: [14, 0], jaw: 0, sway: 0, out: false };

function wheel(ctx, K, x, turn, far) {
  const C = K.pal;
  const R = WHEEL;
  ctx.save(); ctx.translate(x, -R + 1);
  paint(ctx, K, ellipse(0, 0, R, R), { col: C.ironDark, box: [-R, -R, R, R], kind: 'ball', tex: MAT.iron, texUnit: 2, far, ao: 0.4, gloss: 0.4 });
  paint(ctx, K, ellipse(0, 0, R - 2.6, R - 2.6), { col: darken(OAK, 0.1), box: [-R, -R, R, R], kind: 'soft', tex: PLANK, far, ao: 0.6, light: 1.1, detail: (c) => { c.save(); c.rotate(turn * RAD); c.strokeStyle = rgba(K.light.shadowCol, 0.7); c.lineWidth = 1.2; for (const y of [-6.4, 6.4]) { c.beginPath(); c.moveTo(-R, y); c.lineTo(R, y); c.stroke(); } c.fillStyle = rgba(OAK, 0.95); c.fillRect(-4, -R, 8, R * 2); c.strokeRect(-4, -R, 8, R * 2); c.restore(); } });
  paint(ctx, K, ellipse(0, 0, 4.4, 4.4), { col: C.iron, box: [-4.4, -4.4, 4.4, 4.4], kind: 'ball', tex: MAT.iron, far, gloss: 0.8, ao: 0.4 });
  ctx.restore();
}

export function cavalry(ctx, K, pose) {
  const p = { ...STAND, ...pose };
  const C = K.pal;
  const oak = (P, box, o = {}) => paint(ctx, K, P, { col: OAK, box, kind: 'soft', tex: PLANK, ao: 0.6, light: 1.15, ...o });
  // everything above the wheels tips about the back axle
  const PIV = [46, -WHEEL];
  const a = p.tilt * RAD;
  const at = ([x, y]) => { const dx = x - PIV[0]; const dy = y - PIV[1]; return [p.x + PIV[0] + dx * Math.cos(a) - dy * Math.sin(a), p.bob + PIV[1] + dx * Math.sin(a) + dy * Math.cos(a)]; };
  const tipped = (fn) => { ctx.save(); ctx.translate(p.x + PIV[0], p.bob + PIV[1]); ctx.rotate(a); ctx.translate(-PIV[0], -PIV[1]); fn(); ctx.restore(); };
  const boot = ([fx, lift], hip, far) => { // his own legs come down through it: that is the engine
    const from = at(hip);
    const ank = [p.x + fx, -5 - lift];
    const knee = ik(from, ank, 27, 25, 1);
    seg(ctx, K, from, knee, 13, 11, '#5b4c42', MAT.wool, { far, texUnit: 2 });
    seg(ctx, K, knee, ank, 11, 8, '#5b4c42', MAT.wool, { far, texUnit: 2, detail: (c) => worn(c, K, -8, -6, 16, 36, 5, 0.8) });
    frame(ctx, ank, Math.min(34, lift * 1.8), () => paint(ctx, K, spline([[6, -7, 0.3], [6.6, 5, 0.1], [-13, 5.2, 0.2], [-16, 2], [-12, -1.6], [-6, -3], [-5.4, -7.4, 0.3]], true, 0.5), { col: '#4a3428', box: [-16, -7.4, 6.6, 5.2], kind: 'cyl', axis: 'x', tex: MAT.leather, texUnit: 2, far, ao: 0.6, light: 1.2 }));
  };
  const back = at([46, -WHEEL]); const front = at([-46, -WHEEL]);
  ctx.save(); ctx.translate(back[0] + 5, back[1] + WHEEL); wheel(ctx, K, 0, p.turn + 40, 0.6); ctx.restore();
  ctx.save(); ctx.translate(front[0] + 5, front[1] + WHEEL); wheel(ctx, K, 0, p.turn, 0.6); ctx.restore();
  boot(p.footF, [10, -62], 0.7);
  tipped(() => {
    // the far legs, which are planks
    for (const x of [-36, 38]) oak(poly([[x - 5, -66], [x + 7, -66], [x + 6, -20], [x - 4, -20]]), [x - 5, -66, x + 7, -20], { far: 0.55, axis: 'y', kind: 'cyl' });
    strand(ctx, K, spline([[56, -84], [70, -78 + p.sway], [74, -50 + p.sway * 2]], false, 0.6), '#c9b68c', 7, { dark: '#8a7a54', light: '#e4d6b0' }); // a tail, of rope
  });
  boot(p.footN, [2, -60], 0);
  tipped(() => {
    // the body: a barrel, with planks on it
    oak(spline([[-52, -88], [-34, -96], [4, -92], [44, -97], [60, -86], [58, -62], [42, -54], [0, -51], [-38, -54], [-54, -66]], true, 0.6), [-54, -97, 60, -51], {
      kind: 'ball',
      detail: (c) => {
        c.strokeStyle = rgba(K.light.shadowCol, 0.65); c.lineWidth = 1.4; for (const d of [-86, -76, -66, -58]) { c.beginPath(); c.moveTo(-56, d + 2); c.quadraticCurveTo(0, d + 6, 62, d); c.stroke(); }
        c.fillStyle = K.pal.ironDark; for (const x of [-44, -14, 20, 50]) for (const y of [-80, -70, -61]) { c.beginPath(); c.arc(x, y, 1.1, 0, TAU); c.fill(); }
        c.fillStyle = darken(OAK, 0.32); c.fillRect(22, -82, 25, 24); c.strokeStyle = rgba('#1c120c', 0.85); c.lineWidth = 1.1; c.strokeRect(22, -82, 25, 24); c.fillStyle = K.pal.iron; for (const y of [-79, -64]) c.fillRect(19, y, 8, 3); // a hatch, which is not to be mentioned
        c.globalAlpha = 0.5; c.fillStyle = pattern(c, 'grime', 0.6, 7, 3); c.fillRect(-56, -98, 118, 50); c.globalAlpha = 1;
      },
    });
    for (const x of [-42, 44]) oak(poly([[x - 6, -68], [x + 7, -68], [x + 6, -18], [x - 5, -18]]), [x - 6, -68, x + 7, -18], { kind: 'cyl', axis: 'y' });
    // its neck and head: a man was sent to look at a horse, and this is what he could remember
    ctx.save(); ctx.translate(-42, -84); ctx.rotate(p.nod * RAD);
    oak(spline([[14, 4, 0.3], [-14, 14, 0.3], [-24, -14], [-30, -36], [-18, -46], [-6, -40], [4, -20]], true, 0.5), [-30, -46, 14, 14], { detail: (c) => { c.strokeStyle = rgba(K.light.shadowCol, 0.55); c.lineWidth = 1.2; c.beginPath(); c.moveTo(-6, 12); c.quadraticCurveTo(-14, -14, -20, -40); c.stroke(); c.globalAlpha = 0.5; c.fillStyle = pattern(c, 'grime', 0.6, 2, 9); c.fillRect(-32, -48, 48, 64); c.globalAlpha = 1; } });
    if (p.jaw > 2) frame(ctx, [-26, -30], p.jaw * -0.6, () => oak(poly([[2, -2], [-28, 6], [-27, 11], [4, 6]]), [-28, -2, 4, 11], { col: darken(OAK, 0.08) }));
    oak(spline([[-12, -50, 0.3], [-30, -46], [-54, -32, 0.3], [-58, -22, 0.4], [-52, -16, 0.3], [-34, -22], [-14, -28, 0.3]], true, 0.4), [-58, -50, -12, -16], {
      detail: (c) => { c.strokeStyle = rgba('#1c120c', 0.85); c.lineWidth = 1.3; c.beginPath(); c.moveTo(-55, -21); c.lineTo(-38, -26); c.stroke(); c.fillStyle = '#1c120c'; c.beginPath(); c.arc(-53, -27, 1.6, 0, TAU); c.fill(); c.globalAlpha = 0.5; c.fillStyle = pattern(c, 'grime', 0.6, 5, 2); c.fillRect(-60, -52, 50, 38); c.globalAlpha = 1; },
      over: (c) => { c.fillStyle = '#fbf4de'; c.beginPath(); c.ellipse(-31, -37, 4.6, 5, 0, 0, TAU); c.fill(); c.strokeStyle = '#1c120c'; c.lineWidth = 1; c.stroke(); c.fillStyle = '#1c120c'; c.beginPath(); c.arc(-32.6, -36.4, 1.9, 0, TAU); c.fill(); c.lineWidth = 1.6; c.beginPath(); c.moveTo(-36, -44); c.lineTo(-26, -43); c.stroke(); },
    });
    for (const [x, y, r] of [[-15, -53, -0.2], [-9, -50, 0.2]]) frame(ctx, [x, y], r / RAD, () => oak(poly([[-3.6, 4], [0, -9], [4, 4]]), [-3.6, -9, 4, 4], {})); // ears
    for (let i = 0; i < 6; i++) strand(ctx, K, spline([[-8 + i * 3.4, -45 + i * 8], [2 + i * 3, -48 + i * 8 + p.sway], [8 + i * 2.6, -38 + i * 8 + p.sway]], false, 0.6), '#c9b68c', 4, { dark: '#8a7a54' });
    strand(ctx, K, spline([[-46, -22], [-20, -30], [16, -22]], false, 0.5), C.leather, 2.4, { dark: C.leatherDark });
    ctx.restore();
    // a cloth over it, with the snail on, and what it was for
    paint(ctx, K, spline([[-22, -95, 0.2], [20, -95, 0.2], [24, -72], [26 + p.sway, -50, 0.2], [2 + p.sway, -45, 0.4], [-24 + p.sway, -50, 0.2], [-24, -72]], true, 0.4), { col: RED, box: [-24, -95, 28, -45], kind: 'cyl', axis: 'y', tex: MAT.wool, texUnit: 2, ao: 0.55, light: 1.2, detail: (c) => { c.fillStyle = STRAW; c.beginPath(); c.moveTo(0, -97); c.lineTo(30, -97); c.lineTo(30, -40); c.lineTo(0, -40); c.fill(); c.save(); c.translate(-11, -70); snail(c, STRAW, 21); c.restore(); worn(c, K, -28, -98, 60, 56, 4, 0.8); c.save(); c.translate(13, -66); c.rotate(-0.06); c.fillStyle = '#6a3226'; c.textAlign = 'center'; c.font = `900 9px ${FONT}`; write(c, 'A', 0, -8); write(c, 'GIFT', 0, 2); c.restore(); } });
  });
  // the rider
  const seat = at([4, -92]);
  const lean = p.lean + p.tilt * 0.3;
  const trunk = 40;
  const neck = [seat[0] - Math.sin(lean * RAD) * trunk, seat[1] - Math.cos(lean * RAD) * trunk];
  const inTrunk = (fn) => frame(ctx, seat, -lean, fn);
  const hand = at(p.hand);
  const shF = [neck[0] + 7, neck[1] + 9];
  const shN = [neck[0] + 1, neck[1] + 10];
  const steel = '#a9b0b4';
  const arm = (sh, to, far, bend) => {
    const elb = ik(sh, to, 21, 20, bend);
    seg(ctx, K, sh, elb, 13, 11, '#b9ab8c', MAT.linen, { far, texUnit: 2 });
    seg(ctx, K, elb, to, 11, 8, steel, MAT.iron, { far, texUnit: 2, gloss: 0.8, detail: (c) => { c.globalAlpha = 0.5; c.fillStyle = pattern(c, 'rust', 0.25, 4, 4); c.fillRect(-8, -6, 16, 32); c.globalAlpha = 1; } });
    paint(ctx, K, ellipse(sh[0], sh[1], 9, 8.4), { col: steel, box: [sh[0] - 9, sh[1] - 8.4, sh[0] + 9, sh[1] + 8.4], kind: 'ball', tex: MAT.iron, texUnit: 2, far, gloss: 0.9, ao: 0.5 });
    paint(ctx, K, ellipse(to[0], to[1], 6, 6), { col: C.leather, box: [to[0] - 6, to[1] - 6, to[0] + 6, to[1] + 6], kind: 'ball', tex: MAT.leather, far, ao: 0.5 });
  };
  arm(shF, at([-34, -108]), 0.6, -1);
  inTrunk(() => {
    paint(ctx, K, spline([[-12, 4, 0.3], [-17, -14], [-15, -32], [-7, -43, 0.3], [9, -43, 0.3], [15, -30], [15, -12], [13, 5, 0.3]], true, 0.55), { col: RED, box: [-17, -43, 15, 5], kind: 'cyl', axis: 'y', tex: MAT.wool, texUnit: 2, ao: 0.6, light: 1.2, detail: (c) => { c.fillStyle = STRAW; c.beginPath(); c.moveTo(-1, -46); c.quadraticCurveTo(-5, -20, -2, 8); c.lineTo(20, 8); c.lineTo(20, -46); c.fill(); c.save(); c.translate(-9, -24); snail(c, STRAW, 13); c.restore(); fold(c, K, [[6, -36], [8, -14], [6, 4]], 1, 0.5); worn(c, K, -18, -44, 36, 50, 8, 0.8); } });
    paint(ctx, K, rrect(-16, -6, 31, 5, 1.6), { col: C.leatherDark, box: [-16, -6, 15, -1], kind: 'cyl', axis: 'y', tex: MAT.leather, texUnit: 2, ao: 0.4 });
  });
  frame(ctx, [neck[0] - 2, neck[1] - 13], -lean * 0.5 - (p.out ? 20 : 0), () => {
    // a great helm, with a sunshade
    strand(ctx, K, spline([[4, -14], [16, -27 + p.sway], [34, -20 + p.sway * 2]], false, 0.6), '#f0e8d6', 8, { dark: '#b9ab92' });
    paint(ctx, K, spline([[-12, -12, 0.3], [-2, -17], [11, -13, 0.3], [12, 10, 0.3], [0, 15], [-11, 11, 0.3], [-14, 0, 0.3]], true, 0.35), {
      col: steel, box: [-14, -17, 12, 15], kind: 'cyl', axis: 'y', tex: MAT.iron, texUnit: 2, gloss: 1, ao: 0.6, light: 1.25,
      detail: (c) => { c.globalAlpha = 0.6; c.fillStyle = pattern(c, 'rust', 0.25, 9, 2); c.fillRect(-15, -18, 28, 34); c.globalAlpha = 1; c.fillStyle = '#120e12'; c.fillRect(-14, -4, 13, 3.4); for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(-10 + (i % 3) * 3.4, 4 + (i > 2 ? 3.4 : 0), 0.9, 0, TAU); c.fill(); } c.strokeStyle = rgba(C.brass, 0.95); c.lineWidth = 1.8; c.beginPath(); c.moveTo(-3, -17); c.lineTo(-4, 14); c.stroke(); },
      over: (c) => { if (!p.out) { c.fillStyle = '#fff4d4'; for (const x of [-10.4, -6]) { c.beginPath(); c.arc(x, -2.4, 0.9, 0, TAU); c.fill(); } } },
    });
  });
  // the lance: a fence rail, with the last of the bunting on it
  const lance = () => {
    ctx.save(); ctx.translate(hand[0], hand[1]); ctx.rotate(p.lance * RAD);
    paint(ctx, K, poly([[-104, -1.6], [-104, 1.6], [46, 4], [46, -4]]), { col: '#d3bd8c', box: [-104, -4, 46, 4], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, texUnit: 1.6, ao: 0.4, light: 1.15, detail: (c) => { c.fillStyle = RED; for (let x = -100; x < 46; x += 22) { c.beginPath(); c.moveTo(x, -5); c.lineTo(x + 9, -5); c.lineTo(x + 15, 5); c.lineTo(x + 6, 5); c.fill(); } } });
    paint(ctx, K, spline([[-101, -4, 0.2], [-118, 0, 0.1], [-101, 4, 0.2]], true, 0.4), { col: '#c4ccd0', box: [-118, -4, -101, 4], kind: 'cyl', axis: 'x', tex: MAT.tin, gloss: 1, ao: 0.4 });
    paint(ctx, K, spline([[-13, -3, 0.2], [-5, -11, 0.2], [-3, 0], [-5, 11, 0.2], [-13, 3, 0.2]], true, 0.4), { col: steel, box: [-13, -11, -3, 11], kind: 'cyl', axis: 'x', tex: MAT.iron, texUnit: 2, gloss: 0.9, ao: 0.5 });
    ctx.restore();
  };
  lance();
  arm(shN, hand, 0, -1);
  ctx.save(); ctx.translate(back[0] - 3, back[1] + WHEEL); wheel(ctx, K, 0, p.turn + 40, 0); ctx.restore();
  ctx.save(); ctx.translate(front[0] - 3, front[1] + WHEEL); wheel(ctx, K, 0, p.turn, 0); ctx.restore();
  if (p.dust) for (let i = 0; i < 4; i++) glow(ctx, 66 + i * 11, -6 - (i % 2) * 7, 9 + i * 2.4, lighten(K.pal.soil, 0.35), 0.5 * p.dust, 'source-over');
}
