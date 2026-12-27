// Two of the Clockwork Host who are more clock than anybody: the whirligig, a cuckoo clock that has left the wall, and the wake-up
// call, which goes off. Both face LEFT.

import { chipped, ENAMEL, rivet, shoe, windingKey } from './footman.js';
import { darken, lighten, mix, rgba } from './color.js';
import { ellipse, fold, glow, paint, poly, rrect, spline, strand } from './paint.js';
import { RAD, frame, ik, seg } from './parts.js';
import { MAT, pattern } from './tex.js';

const TAU = Math.PI * 2;
const INKY = '#241f28';

/** A dial, R units across the middle, telling `h` hours and `m` minutes. `backwards`: seen from inside. */
export function dial(ctx, K, x, y, R, h, m, o = {}) {
  paint(ctx, K, ellipse(x, y, R, R), {
    col: o.col || ENAMEL, box: [x - R, y - R, x + R, y + R], kind: 'ball', tex: MAT.tin, ao: 0.4, light: 1.15, shade: 0.7,
    detail: (c) => {
      c.strokeStyle = INKY; c.lineCap = 'butt';
      for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; const long = i % 3 === 0; c.lineWidth = R * (long ? 0.13 : 0.07); c.beginPath(); c.moveTo(x + Math.sin(a) * R * (long ? 0.68 : 0.76), y - Math.cos(a) * R * (long ? 0.68 : 0.76)); c.lineTo(x + Math.sin(a) * R * 0.9, y - Math.cos(a) * R * 0.9); c.stroke(); }
      if (o.wear !== false) { c.globalAlpha = 0.5; c.fillStyle = pattern(c, 'grime', R * 0.02, R * 3, R * 5); c.fillRect(x - R, y - R, R * 2, R * 2); c.globalAlpha = 1; }
    },
  });
  const hand = (a, len, w) => { ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.fillStyle = INKY; ctx.beginPath(); ctx.moveTo(-w * 0.5, R * 0.16); ctx.lineTo(-w, -len * 0.62); ctx.lineTo(0, -len); ctx.lineTo(w, -len * 0.62); ctx.lineTo(w * 0.5, R * 0.16); ctx.closePath(); ctx.fill(); ctx.restore(); };
  hand((h / 12) * TAU, R * 0.56, R * 0.08); hand((m / 60) * TAU, R * 0.84, R * 0.055);
  ctx.fillStyle = K.pal.brass; ctx.beginPath(); ctx.arc(x, y, R * 0.1, 0, TAU); ctx.fill();
}

// ---- the whirligig ----------------------------------------------------------------------------------------------------

/** The bird, on the end of its spring: beak first, and beside itself. (0, 0) is where the spring is fixed to it. */
function bird(ctx, K, gape) {
  const col = '#3f7f96';
  paint(ctx, K, spline([[4, -1, 0.3], [2, -3.6], [-2, -4.4], [-5.6, -3], [-6.4, -0.6], [-4, 2.6], [1, 3], [4.6, 1.4, 0.3]], true, 0.6), { col, box: [-6.4, -4.4, 4.6, 3], kind: 'ball', tex: MAT.wood, ao: 0.5, light: 1.2, gloss: 0.4, detail: (c) => { c.fillStyle = '#e9c46a'; c.beginPath(); c.ellipse(-2, 2.4, 4, 1.8, 0.1, 0, TAU); c.fill(); chipped(c, K, -7, -5, 12, 9, 6, 0.4); } });
  paint(ctx, K, spline([[0, -2.4, 0.2], [4.4, -3.6, 0.2], [7, -1.6, 0.2], [2.4, 0.4, 0.3]], true, 0.4), { col: darken(col, 0.15), box: [0, -3.6, 7, 0.4], kind: 'soft', tex: MAT.wood, ao: 0.4 }); // a wing, carved shut
  for (const d of [-1, 1]) paint(ctx, K, poly([[-5.6, -1.6], [-11.4, -0.8 + d * (0.4 + gape * 2.2)], [-5.4, 0.6]]), { col: '#e08a3a', box: [-11.4, -4, -5.4, 3], kind: 'soft', ao: 0.3, gloss: 0.5 });
  ctx.fillStyle = '#fff6dc'; ctx.beginPath(); ctx.arc(-3.6, -2, 1.35, 0, TAU); ctx.fill(); ctx.fillStyle = INKY; ctx.beginPath(); ctx.arc(-4, -2, 0.7, 0, TAU); ctx.fill();
}

/**
 * A cuckoo clock under a rotor, its body centred on (0, 0): about 30 units across, 44 with the rotor.
 * @param {object} o rotor: how far round it is, radians; tilt: degrees nose up; out: 0..1 how far the bird has come; swing: which way the weights hang;
 *   gape: 0..1; dead: the rotor has stopped, and so has everything else
 */
export function whirligig(ctx, K, o = {}) {
  const C = K.pal;
  const wood = '#8a5a34';
  ctx.save();
  ctx.rotate((o.tilt || 0) * RAD);
  // the weights, two pine cones that are nothing of the kind, and the pendulum
  const w = o.swing || 0;
  for (const [x, len, lag] of [[-4.6, 15, 1], [5, 19, 0.8]]) {
    const P = new Path2D(); P.moveTo(x, 8); P.quadraticCurveTo(x + w * lag, 8 + len * 0.5, x + w * lag * 2.2, 8 + len);
    strand(ctx, K, P, C.brass, 0.6, { lit: false });
    ctx.save(); ctx.translate(x + w * lag * 2.2, 8 + len); ctx.rotate(-w * 0.09);
    paint(ctx, K, spline([[-1.6, 0, 0.3], [-2.3, 3], [0, 7, 0.4], [2.3, 3], [1.6, 0, 0.3]], true, 0.6), { col: C.ironDark, box: [-2.3, 0, 2.3, 7], kind: 'cyl', axis: 'y', tex: MAT.iron, gloss: 0.6, ao: 0.6, light: 1.3 });
    ctx.restore();
  }
  // the rotor, behind and over the roof: four spoons
  const stopped = o.dead;
  const blades = (front) => {
    for (let i = 0; i < 4; i++) {
      const a = (o.rotor || 0) + (i / 4) * TAU;
      const near = Math.sin(a) > 0;
      if (near !== front) continue;
      const len = Math.cos(a);
      ctx.save(); ctx.translate(0, -21); ctx.scale(Math.abs(len) < 0.12 ? 0.12 * Math.sign(len || 1) : len, 1);
      const droop = stopped ? 5 : -1.4 + 1.2 * Math.sin(a);
      paint(ctx, K, spline([[1, -0.6, 0.2], [12, -0.6 + droop * 0.6, 0.2], [17, -2.2 + droop], [23, -1 + droop], [22.4, 1.8 + droop], [16.6, 1.6 + droop], [12, 0.6 + droop * 0.6, 0.2], [1, 0.8, 0.2]], true, 0.5), { col: C.tin, box: [1, -3 + Math.min(0, droop), 23, 3 + Math.max(0, droop)], kind: 'cyl', axis: 'x', gloss: 1.1, tex: MAT.tin, ao: 0.4, light: 1.2, far: front ? 0 : 0.4 });
      ctx.restore();
    }
  };
  if (!stopped) { ctx.save(); ctx.globalAlpha = 0.2; ctx.fillStyle = lighten(C.tin, 0.4); ctx.beginPath(); ctx.ellipse(0, -21.6, 23, 3.4, 0, 0, TAU); ctx.fill(); ctx.restore(); }
  blades(false);
  paint(ctx, K, rrect(-1, -22, 2, 9, 0.6), { col: C.brass, box: [-1, -22, 1, -13], kind: 'cyl', axis: 'y', gloss: 1, ao: 0.4 });
  // the house
  paint(ctx, K, poly([[-11, -6], [11, -6], [9.6, 9.6], [-9.6, 9.6]]), {
    col: wood, box: [-11, -6, 11, 9.6], kind: 'cyl', axis: 'y', tex: MAT.wood, ao: 0.6, light: 1.2,
    detail: (c) => { c.strokeStyle = rgba(K.light.shadowCol, 0.5); c.lineWidth = 0.5; for (const x of [-6, 0, 6]) { c.beginPath(); c.moveTo(x, -8); c.lineTo(x * 0.92, 10); c.stroke(); } c.globalAlpha = 0.5; c.fillStyle = pattern(c, 'grime', 0.13, 3, 9); c.fillRect(-12, -7, 24, 18); c.globalAlpha = 1; },
  });
  for (const [x, a] of [[-10, 0.5], [10, -0.5]]) paint(ctx, K, spline([[x, 8, 0.3], [x - 4 * Math.sign(a) * -1, 11], [x, 13.4, 0.4], [x + 3 * Math.sign(a), 10.6]], true, 0.6), { col: '#5d7a44', box: [x - 4, 8, x + 4, 13.4], kind: 'ball', tex: MAT.wood, ao: 0.5 }); // carved leaves
  dial(ctx, K, 0, 2.6, 5.8, 3, 41);
  // the doors, and whoever lives there
  const out = o.out || 0;
  ctx.fillStyle = '#150f14'; ctx.fillRect(-4, -12.6, 8, 7.4);
  if (out > 0.05) {
    const len = 4 + out * 15;
    const S = new Path2D(); S.moveTo(0, -8.8); for (let i = 1; i <= 12; i++) S.lineTo(-(len * i) / 12, -8.8 + (i % 2 ? 1.9 : -1.9)); S.lineTo(-len, -8.8);
    strand(ctx, K, S, C.tin, 0.9, { dark: C.ironDark, light: lighten(C.tin, 0.3) });
    ctx.save(); ctx.translate(-len - 2.6, -8.8 + (stopped ? 9 : 0)); ctx.rotate(stopped ? -1.2 : 0); bird(ctx, K, o.gape || 0); ctx.restore();
  }
  // the roof, over everything
  paint(ctx, K, poly([[-15.6, -4.4], [0, -18], [15.6, -4.4], [13, -2.4], [0, -13.6], [-13, -2.4]]), { col: '#7c4032', box: [-15.6, -18, 15.6, -2.4], kind: 'soft', tex: MAT.wood, ao: 0.5, light: 1.25, detail: (c) => { c.strokeStyle = rgba(K.light.shadowCol, 0.5); c.lineWidth = 0.45; for (let i = -5; i < 6; i++) { c.beginPath(); c.moveTo(i * 2.8, -18); c.lineTo(i * 2.8, 0); c.stroke(); } } });
  for (const d of [-1, 1]) { ctx.save(); ctx.translate(d * 4, -12.4); ctx.scale(out > 0.05 ? 0.35 * d : -d * 0.96, 1); paint(ctx, K, rrect(0, 0, 4, 7.2, 0.4), { col: '#a5702f', box: [0, 0, 4, 7.2], kind: 'soft', tex: MAT.wood, ao: 0.4 }); ctx.restore(); }
  blades(true);
  ctx.restore();
}

// ---- the wake-up call -------------------------------------------------------------------------------------------------------

const AT_REST = { bob: 0, lean: 0, footN: [-6, 0], footF: [6, 0], ring: 0, hammer: 0, heat: 0, key: 0 };

/**
 * An alarm clock on legs. Feet on (0, 0), about 62 units to the top of its bells.
 * @param {object} pose bob, lean; footN, footF: [x, how far off the ground]; ring: 0..1 how hard it is going; hammer: -1..1 which bell it is at; heat: 0..1 how
 *   near the hour; key: degrees
 */
export function alarm(ctx, K, pose) {
  const p = { ...AT_REST, ...pose };
  const C = K.pal;
  const col = '#c9543c';
  const leg = (x, [fx, lift], far) => {
    const hip = [x, -15 + p.bob];
    const ank = [fx, -2.7 - lift];
    const knee = ik(hip, ank, 7.4, 7.4, 1);
    seg(ctx, K, hip, knee, 3.4, 2.8, C.brass, MAT.tin, { far, gloss: 1 });
    seg(ctx, K, knee, ank, 2.8, 2.4, C.brass, MAT.tin, { far, gloss: 1 });
    frame(ctx, ank, Math.min(34, lift * 5), () => shoe(ctx, K, { far }));
  };
  leg(5, p.footF, 0.7);
  leg(-4.4, p.footN, 0);
  ctx.save();
  ctx.translate(0, p.bob - 16); ctx.rotate(-p.lean * RAD); ctx.translate(0, 16);
  frame(ctx, [15, -30], 0, () => windingKey(ctx, K, p.key, 1.05));
  // the bells, on their posts, and the hammer that is for one of them and then the other
  const shiver = p.ring * 1.6 * (p.hammer < 0 ? -1 : 1);
  for (const d of [1, -1]) {
    frame(ctx, [d * 9.4, -45], d * 24 + (p.hammer * d > 0 ? shiver * 3 : 0), () => {
      paint(ctx, K, rrect(-0.9, -4, 1.8, 6, 0.5), { col: C.iron, box: [-0.9, -4, 0.9, 2], kind: 'cyl', axis: 'y', gloss: 0.8, ao: 0.4 });
      paint(ctx, K, spline([[-7.6, -3.6, 0.2], [-7, -8], [-2.6, -11.4], [2.6, -11.4], [7, -8], [7.6, -3.6, 0.2]], true, 0.55), { col: C.brass, box: [-7.6, -11.6, 7.6, -3.6], kind: 'ball', gloss: 1.2, tex: MAT.tin, ao: 0.6, light: 1.25, far: d > 0 ? 0.25 : 0, detail: (c) => { c.globalAlpha = 0.5; c.fillStyle = pattern(c, 'lichen', 0.12, 4 + d, 7); c.fillRect(-8, -12, 16, 9); c.globalAlpha = 1; } });
      ctx.fillStyle = darken(C.brass, 0.3); ctx.beginPath(); ctx.arc(0, -11.8, 1.1, 0, TAU); ctx.fill();
    });
  }
  frame(ctx, [0, -45], p.hammer * 26, () => {
    paint(ctx, K, rrect(-0.6, -10, 1.2, 11, 0.4), { col: C.iron, box: [-0.6, -10, 0.6, 1], kind: 'cyl', axis: 'y', gloss: 0.8, ao: 0.3 });
    paint(ctx, K, ellipse(0, -10.6, 2, 2), { col: C.ironDark, box: [-2, -12.6, 2, -8.6], kind: 'ball', gloss: 0.9, ao: 0.4, light: 1.3 });
  });
  if (p.ring > 0.3) { ctx.save(); ctx.strokeStyle = rgba('#fff0c0', 0.55 * p.ring); ctx.lineWidth = 0.9; ctx.lineCap = 'round'; for (const d of [-1, 1]) for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(d * 13, -53, 10 + i * 3.4, d > 0 ? -0.7 : Math.PI - 0.5, d > 0 ? 0.5 : Math.PI + 0.7); ctx.stroke(); } ctx.restore(); }
  // the case
  const R = 16.4;
  paint(ctx, K, ellipse(0, -30, R, R), { col, box: [-R, -30 - R, R, -30 + R], kind: 'ball', tex: MAT.tin, gloss: 1, ao: 0.6, light: 1.2, detail: (c) => chipped(c, K, -R, -30 - R, R * 2, R * 2, 4, 1) });
  // and a face that has been up since four. It is always one minute to
  dial(ctx, K, -1.6, -30, 12.6, 8, 59 - 4 * (1 - p.heat), { col: mix('#f6ecd2', '#ffb070', p.heat * 0.6), wear: true });
  ctx.save(); ctx.strokeStyle = C.brass; ctx.lineWidth = 1.7; ctx.beginPath(); ctx.arc(-1.6, -30, 12.8, 0, TAU); ctx.stroke(); ctx.strokeStyle = rgba('#fff2c4', 0.8); ctx.lineWidth = 0.6; ctx.beginPath(); ctx.arc(-1.6, -30, 13, 3.3, 4.6); ctx.stroke(); ctx.restore();
  // two eyes, open, over it
  for (const x of [-8.6, 0.6]) { ctx.fillStyle = '#fffaf0'; ctx.beginPath(); ctx.ellipse(x, -34, 3, 3.4 + p.heat, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = INKY; ctx.lineWidth = 0.6; ctx.stroke(); ctx.fillStyle = INKY; ctx.beginPath(); ctx.arc(x - 0.9, -33.6, 1.15 - p.heat * 0.4, 0, TAU); ctx.fill(); }
  ctx.strokeStyle = INKY; ctx.lineWidth = 0.9; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-12, -38.6 - p.heat); ctx.lineTo(-6.6, -40 - p.heat * 2); ctx.moveTo(-1.6, -40 - p.heat * 2); ctx.lineTo(3.8, -38.6 - p.heat); ctx.stroke();
  if (p.heat > 0) glow(ctx, -1, -30, 22, '#ff7a2c', p.heat * 0.7, 'screen');
  for (const [x, y] of [[13.4, -22], [13.4, -38]]) rivet(ctx, K, x, y, 0.9);
  ctx.restore();
}
