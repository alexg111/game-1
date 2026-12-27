// The Clockwork Host's own body: a man made of pressed tin, in livery that was painted on, with a powdered wig, a nutcracker's jaw and
// a key in his back. He is built and posed like the skeleton and the gob (skeleton.js, gob.js): FACING LEFT, feet on (0, 0), about 56
// units to the top of the wig. Degrees, 0 hangs straight down and positive swings FORWARD; lean is the spine's, forward positive;
// tool is the angle of what he holds off his forearm. Three more: spring (how far his head has come off his neck, units), key (how
// far round it is) and sway (which way his tails and his pigtail go).

import { darken, lighten, mix, rgba } from './color.js';
import { ellipse, fold, glow, paint, poly, rrect, spline, strand } from './paint.js';
import { RAD, frame, seg } from './parts.js';
import { MAT, pattern } from './tex.js';

const TAU = Math.PI * 2;
export const ENAMEL = '#f0e3cc';
export const LIVERY = '#97303a';
const GLOVE = '#f4eee0';
const BLACK = '#2a2630';
export const PLATE = [['mottle', 0.22, 'overlay', 0.4], ['grain', 0.07, 'overlay', 0.35]];
const B = { thigh: 9.6, shin: 9.4, upper: 8.6, fore: 8.2, trunk: 16 };
const down = (a, len) => [-Math.sin(a * RAD) * len, Math.cos(a * RAD) * len];
const up = (a, len) => [-Math.sin(a * RAD) * len, -Math.cos(a * RAD) * len];
const add = (p, q) => [p[0] + q[0], p[1] + q[1]];

/** Paint that has come off, and what has come up underneath: for a part's `detail`. */
export function chipped(c, K, x, y, w, h, seed, amt = 1) {
  c.globalAlpha = 0.75 * amt; c.fillStyle = pattern(c, 'rust', 0.11, seed * 13, seed * 7); c.fillRect(x, y, w, h);
  c.globalAlpha = 0.6 * amt; c.fillStyle = pattern(c, 'grime', 0.16, seed * 5, seed * 11); c.fillRect(x, y, w, h);
  c.globalAlpha = 1;
}
export const rivet = (c, K, x, y, r = 0.8, col = K.pal.brass) => { c.fillStyle = rgba(K.light.shadowCol, 0.6); c.beginPath(); c.arc(x + r * 0.3, y + r * 0.4, r, 0, TAU); c.fill(); c.fillStyle = lighten(col, 0.25); c.beginPath(); c.arc(x, y, r * 0.8, 0, TAU); c.fill(); };

/** The key: a brass butterfly on a stem, from the hole it goes in at (0, 0), sticking out along +x. `turn`: degrees round. */
export function windingKey(ctx, K, turn = 0, s = 1) {
  const C = K.pal;
  const flat = Math.cos(turn * RAD);
  ctx.save(); ctx.scale(s, s);
  paint(ctx, K, rrect(-0.6, -1, 6.4, 2, 0.6), { col: C.brass, box: [-0.6, -1, 5.8, 1], kind: 'cyl', axis: 'x', gloss: 1, ao: 0.4, tex: MAT.tin });
  ctx.translate(7.2, 0); ctx.scale(1, Math.sign(flat || 1) * Math.max(0.16, Math.abs(flat)));
  for (const d of [-1, 1]) {
    const P = ellipse(0.4, d * 3.5, 2.7, 3.4, d * 0.18);
    P.addPath(ellipse(0.5, d * 3.7, 1.15, 1.7, d * 0.18));
    ctx.save();
    ctx.fillStyle = mix(C.brass, K.light.shadowCol, 0.1);
    paint(ctx, K, ellipse(0.4, d * 3.5, 2.7, 3.4, d * 0.18), { col: lighten(C.brass, 0.08), box: [-2.4, d > 0 ? 0 : -7, 3.2, d > 0 ? 7 : 0], kind: 'ball', gloss: 1, ao: 0.4, tex: MAT.tin, light: 1.2 });
    ctx.fillStyle = mix(K.light.shadowCol, '#000000', 0.35); ctx.beginPath(); ctx.ellipse(0.5, d * 3.8, 1, 1.6, d * 0.18, 0, TAU); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

/** A white glove at the wrist (0, 0), fingers along +y. */
export function glove(ctx, K, o = {}) {
  const col = o.col || GLOVE;
  paint(ctx, K, spline([[-2.4, -0.8, 0.3], [-3, 1.6], [-2.5, 5, 0.6], [0, 6], [2.5, 5, 0.6], [2.9, 1.6], [2.2, -0.8, 0.3]], true, 0.6), { col, box: [-3, -0.8, 2.9, 6], kind: 'ball', tex: MAT.linen, far: o.far, ao: 0.55, light: 1.1, detail: (c) => { for (const x of o.fist ? [-1.3, 0.1, 1.5] : [-0.8, 0.8]) fold(c, K, [[x, 2.6], [x, 6]], 0.35, 0.5); } });
  if (!o.fist) paint(ctx, K, spline([[-2.4, 0.8, 0.3], [-4.4, 2.2], [-4.6, 4], [-3.4, 4], [-2, 2.8]], true, 0.6), { col, box: [-4.7, 0.8, -2, 4.1], kind: 'cyl', axis: 'y', far: o.far, ao: 0.4 });
  paint(ctx, K, rrect(-2.7, -1.5, 5.4, 1.7, 0.7), { col: darken(col, 0.05), box: [-2.7, -1.5, 2.7, 0.2], kind: 'cyl', axis: 'x', far: o.far, ao: 0.3 });
}

/** A buckled shoe at the ankle (0, 0), toes toward -x. */
export function shoe(ctx, K, o = {}) {
  paint(ctx, K, spline([[2.6, -1.4, 0.3], [2.9, 2.6, 0.1], [0.4, 2.7, 0.1], [0.2, 2.1, 0.1], [-1.6, 2.1], [-7.2, 2.7, 0.3], [-8, 1.6], [-5.6, 0], [-2.4, -0.7], [-1.8, -1.8, 0.3]], true, 0.55), { col: BLACK, box: [-8, -1.8, 2.9, 2.7], kind: 'cyl', axis: 'x', gloss: 0.8, tex: PLATE, far: o.far, ao: 0.5, light: 1.3 });
  if (!o.far) { ctx.save(); ctx.strokeStyle = lighten(K.pal.brass, 0.15); ctx.lineWidth = 0.7; ctx.strokeRect(-4.3, -0.5, 2, 1.7); ctx.restore(); }
}

/** The jaw, which is a nutcracker's, hinged at (0, 0) and dropped `open` units. */
function jawPiece(ctx, K, open) {
  ctx.save(); ctx.translate(0, open);
  if (open > 0.6) { ctx.fillStyle = '#7c2430'; ctx.fillRect(-7.6, -open, 6.4, open + 0.8); ctx.fillStyle = '#f6efdc'; ctx.fillRect(-7.6, -open, 5.6, 1.3); }
  paint(ctx, K, spline([[-8, 0, 0.2], [-1, 0, 0.2], [-1.2, 3.2], [-4.4, 4.2], [-7.6, 3.2]], true, 0.5), { col: ENAMEL, box: [-8, 0, -1, 4.2], kind: 'ball', tex: PLATE, ao: 0.5, over: (c) => { c.fillStyle = '#f9f3e2'; c.fillRect(-7.6, 0, 6, 1.2); c.strokeStyle = rgba(K.light.shadowCol, 0.6); c.lineWidth = 0.25; c.beginPath(); for (let x = -6.6; x < -1.6; x += 1.1) { c.moveTo(x, 0); c.lineTo(x, 1.2); } c.stroke(); } });
  ctx.restore();
}

/** The head about its middle (0, 0), facing -x: enamel, with an expression that was thought suitable. */
export function face(ctx, K, p, o = {}) {
  const open = Math.max(0, p.jaw || 0) / 40 * 5.4;
  const rolls = '#ece8e0';
  const wig = o.wig !== false;
  // the pigtail, and its bow
  if (wig) frame(ctx, [6.4, 2], -14 - (p.sway || 0) * 6, () => {
    paint(ctx, K, spline([[-1.6, 0, 0.3], [-2.4, 5], [-1, 11.6], [0.8, 12, 0.3], [2.2, 5], [1.8, 0, 0.3]], true, 0.6), { col: rolls, box: [-2.4, 0, 2.2, 12], kind: 'cyl', axis: 'y', tex: MAT.tin, ao: 0.5, detail: (c) => { for (let y = 2; y < 12; y += 2) fold(c, K, [[-2.4, y], [0, y + 1], [2.2, y]], 0.4, 0.5); } });
    paint(ctx, K, poly([[-3.6, -0.6], [0, 1], [3.6, -0.8], [3.4, 3], [0, 1.8], [-3.4, 3]]), { col: BLACK, box: [-3.6, -0.8, 3.6, 3], kind: 'soft', gloss: 0.4, ao: 0.3 });
  });
  jawPiece(ctx, K, 3.2 + open);
  const P = spline([[-7, -2.4], [-5.8, -7], [-0.6, -9], [5, -7.4], [7, -1.6], [6, 4], [2.6, 6.6, 0.4], [-0.8, 6.4, 0.2], [-1.2, 3.6, 0.1], [-7.6, 3.4, 0.2], [-7.6, 0.6]], true, 0.55);
  paint(ctx, K, P, {
    col: o.skin || ENAMEL, box: [-7.7, -9, 7, 6.6], kind: 'ball', tex: PLATE, ao: 0.55, gloss: 0.45, light: 1.1,
    detail: (c) => {
      const g = c.createRadialGradient(-2, 1.4, 0.2, -2, 1.4, 2.9); g.addColorStop(0, rgba('#d8604e', 0.95)); g.addColorStop(0.7, rgba('#d8604e', 0.7)); g.addColorStop(1, rgba('#d8604e', 0)); c.fillStyle = g; c.fillRect(-6, -2, 8, 7); // rude health, as supplied
      c.strokeStyle = rgba(K.light.shadowCol, 0.35); c.lineWidth = 0.35; c.beginPath(); c.moveTo(1.8, -9); c.quadraticCurveTo(3.4, -1, 1.8, 7); c.stroke(); // the seam
      chipped(c, K, -8, -10, 16, 18, (o.seed || 1) + 3, 0.55);
    },
    over: (c) => {
      if (o.eye) { o.eye(c, K, p); return; }
      c.fillStyle = '#fffaf0'; c.beginPath(); c.ellipse(-4.5, -2, 1.7, 1.9, 0, 0, TAU); c.fill();
      c.strokeStyle = BLACK; c.lineWidth = 0.4; c.beginPath(); c.ellipse(-4.5, -2, 1.7, 1.9, 0, 0, TAU); c.stroke();
      if (p.out) { c.lineWidth = 0.7; c.beginPath(); c.moveTo(-5.6, -3); c.lineTo(-3.4, -1); c.moveTo(-3.4, -3); c.lineTo(-5.6, -1); c.stroke(); } else { c.fillStyle = BLACK; c.beginPath(); c.arc(-5 , -1.9 - 0.5 * (p.look || 0), 0.9, 0, TAU); c.fill(); c.fillStyle = '#ffffff'; c.beginPath(); c.arc(-5.2, -2.3 - 0.5 * (p.look || 0), 0.3, 0, TAU); c.fill(); }
      c.strokeStyle = BLACK; c.lineWidth = 0.75; c.lineCap = 'round'; c.beginPath(); c.moveTo(-6.4, -5.2); c.quadraticCurveTo(-4.4, -6.9 - 0.4 * (p.look || 0), -2, -5.2); c.stroke(); // an eyebrow that has seen the state of your shoes
    },
  });
  paint(ctx, K, spline([[-7, -1.2, 0.3], [-9.6, 0.4, 0.4], [-7.4, 1.4, 0.3]], true, 0.6), { col: '#e8b49c', box: [-9.6, -1.2, -7, 1.4], kind: 'ball', ao: 0.3, gloss: 0.5 });
  if (o.tash !== false) { ctx.save(); ctx.strokeStyle = o.tash || BLACK; ctx.lineCap = 'round'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(-8, 2.5); ctx.quadraticCurveTo(-5.4, 1.7, -3.4, 3.1); ctx.quadraticCurveTo(-1.8, 4, -1.2, 2.2); ctx.stroke(); ctx.restore(); }
  if (wig) {
    paint(ctx, K, spline([[-6.6, -4.4, 0.3], [-7, -8.6], [-2, -12], [4, -11.4], [8.4, -7], [8.6, 0.4], [6.6, 3.4, 0.4], [5, 0.4], [4, -4.6], [-0.6, -6.6]], true, 0.6), { col: rolls, box: [-7, -12, 8.7, 3.5], kind: 'ball', tex: MAT.tin, ao: 0.6, light: 1.15, detail: (c) => { fold(c, K, [[-6, -6.6], [0, -9.4], [7, -6]], 0.5, 0.45); fold(c, K, [[-5, -9], [1, -11], [7, -8.6]], 0.4, 0.35); chipped(c, K, -8, -13, 17, 17, (o.seed || 1) + 8, 0.5); } });
    for (const [x, y] of [[4.4, -1.6], [4.9, 2.2]]) paint(ctx, K, ellipse(x, y, 3.1, 1.75, -0.1), { col: rolls, box: [x - 3.1, y - 1.8, x + 3.1, y + 1.8], kind: 'cyl', axis: 'x', tex: MAT.tin, ao: 0.6, light: 1.2, detail: (c) => { c.strokeStyle = rgba(K.light.shadowCol, 0.5); c.lineWidth = 0.35; c.beginPath(); c.arc(x - 1.9, y, 0.7, 0, 5); c.stroke(); } });
  }
  if (o.hat) o.hat(ctx, K, p);
}

/** The coat, hips at (0, 0), neck at (0, -B.trunk): tails and all, out of one sheet. */
function coat(ctx, K, o, p) {
  const C = K.pal;
  const h = B.trunk;
  const col = o.coat || LIVERY;
  const s = (p.sway || 0) * 2.4 + Math.max(0, p.lean || 0) * 0.08;
  if (o.tails !== false) paint(ctx, K, spline([[1, -4, 0.3], [5.4, -3, 0.3], [9 + s, 6], [10.6 + s * 1.6, 13.4, 0.2], [6.4 + s * 1.4, 12.4, 0.2], [3.4 + s * 0.6, 6], [0.4, 1.6, 0.3]], true, 0.5), { col: darken(col, 0.1), box: [0, -4, 11 + s * 1.6, 13.5], kind: 'soft', tex: PLATE, ao: 0.5, gloss: 0.3, detail: (c) => { c.strokeStyle = rgba(C.brass, 0.95); c.lineWidth = 0.6; c.beginPath(); c.moveTo(5.4, -2); c.quadraticCurveTo(8.4 + s, 6, 9.8 + s * 1.6, 13); c.stroke(); chipped(c, K, 0, -4, 14, 19, o.seed + 2, 0.9); } });
  const P = spline([[-3.4, -h - 0.8, 0.3], [-6.4, -h + 1.6], [-8.4, -h * 0.55], [-7, -1.6], [-6.8, 3.2, 0.2], [5.8, 3.2, 0.2], [5.6, -2], [6.8, -h * 0.55], [5.4, -h + 1.2], [3, -h - 0.8, 0.3]], true, 0.55);
  paint(ctx, K, P, {
    col, box: [-8.5, -h - 0.8, 6.9, 3.2], kind: 'cyl', axis: 'y', tex: PLATE, ao: 0.6, gloss: 0.55, light: 1.1,
    detail: (c) => {
      if (o.stripes) { c.fillStyle = o.stripes; for (let x = -8; x < 7; x += 2.6) c.fillRect(x, -h - 1, 1.2, h + 5); }
      if (o.trim !== null) { // gold frogging, all of it painted
        c.strokeStyle = lighten(o.trim || C.brass, 0.12); c.lineWidth = 0.9; for (let y = -h + 4; y < 0; y += 3.6) { c.beginPath(); c.moveTo(-8, y + 0.8); c.quadraticCurveTo(-5, y - 0.4, -1.6, y); c.stroke(); }
        c.fillStyle = lighten(C.brass, 0.3); for (let y = -h + 4; y < 0; y += 3.6) { c.beginPath(); c.arc(-1.6, y, 0.85, 0, TAU); c.fill(); }
      }
      c.strokeStyle = rgba(K.light.shadowCol, 0.5); c.lineWidth = 0.4; c.beginPath(); c.moveTo(1.6, -h); c.quadraticCurveTo(3, -h / 2, 1.8, 3); c.stroke();
      for (const y of [-h + 1.6, -h / 2, 1.4]) rivet(c, K, 3.6, y, 0.55, C.tin);
      chipped(c, K, -9, -h - 1, 17, h + 5, o.seed);
      const mud = c.createLinearGradient(0, -2, 0, 4); mud.addColorStop(0, rgba('#2c2420', 0)); mud.addColorStop(1, rgba('#2c2420', 0.55)); c.fillStyle = mud; c.fillRect(-9, -2, 17, 6);
    },
  });
  if (o.jabot !== false) paint(ctx, K, spline([[-3.4, -h - 1.2, 0.3], [-7, -h + 1], [-8.6, -h + 4.6, 0.4], [-6.4, -h + 6.4, 0.4], [-4.6, -h + 4], [-1, -h + 0.8, 0.3]], true, 0.6), { col: '#f3ede0', box: [-8.7, -h - 1.2, -1, -h + 6.5], kind: 'ball', tex: MAT.linen, ao: 0.5, light: 1.15, detail: (c) => { for (const y of [1.4, 3, 4.6]) fold(c, K, [[-8.4, -h + y], [-5.6, -h + y + 0.8], [-3, -h + y - 0.4]], 0.4, 0.5); } });
}

/** Named poses, for whoever only stands about. */
const POSES = { stand: { lean: 1, head: 0, jaw: 0, legN: [6, -2], legF: [-6, -8], armN: [10, 60], armF: [-10, 14], tool: -60 } };

/**
 * Draw one, feet on (0, 0), facing left.
 * @param {object|string} pose
 * @param {object} o  coat, trim (null for none), stripes, tails, jabot, breeches, stocking; wig, hat, tash, eye, skin (of the face); seed;
 *   near, far (from that hand: near(ctx, K, p) turned by the tool's angle), back, front (in the trunk's frame, behind it and over it); key: false for none
 */
export function tinman(ctx, K, pose, o = {}) {
  const p = POSES[pose] || pose;
  o = { seed: 1, ...o };
  const C = K.pal;
  const hipN = [-1.6, 0];
  const hipF = [2.2, -0.4];
  const kneeN = add(hipN, down(p.legN[0], B.thigh));
  const ankN = add(kneeN, down(p.legN[1], B.shin));
  const kneeF = add(hipF, down(p.legF[0], B.thigh));
  const ankF = add(kneeF, down(p.legF[1], B.shin));
  const neck = up(p.lean, B.trunk);
  const fwd = [-Math.cos(p.lean * RAD), Math.sin(p.lean * RAD)];
  const shN = add(neck, [fwd[0] * -0.8 - neck[0] * 0.13, fwd[1] * -0.8 - neck[1] * 0.13]);
  const shF = add(neck, [-fwd[0] * -1 - neck[0] * 0.11, -fwd[1] * -1 - neck[1] * 0.11]);
  const elbN = add(shN, down(p.armN[0], B.upper));
  const wrN = add(elbN, down(p.armN[1], B.fore));
  const elbF = add(shF, down(p.armF[0], B.upper));
  const wrF = add(elbF, down(p.armF[1], B.fore));
  const headA = p.lean * 0.4 + p.head;
  const spring = 2 + (p.spring || 0);
  const headC = add(add(neck, up(headA, 5.6 + spring)), [fwd[0] * 0.9, fwd[1] * 0.9]);
  const floorY = Math.max(ankN[1], ankF[1]);
  const coatCol = o.coat || LIVERY;
  ctx.save();
  ctx.translate(p.x || 0, -(floorY + 2.7) - (p.bob || 0));

  const joint = (at, r, far) => paint(ctx, K, ellipse(at[0], at[1], r, r), { col: far ? darken(C.brass, 0.25) : C.brass, box: [at[0] - r, at[1] - r, at[0] + r, at[1] + r], kind: 'ball', gloss: 1, ao: 0.4, tex: MAT.tin });
  const arm = (sh, elb, wr, far, fist) => {
    seg(ctx, K, sh, elb, 5.6, 4.6, coatCol, PLATE, { far, gloss: 0.4 });
    seg(ctx, K, elb, wr, 4.6, 4.2, coatCol, PLATE, { far, gloss: 0.4, on: (len) => {
      paint(ctx, K, rrect(-3, len - 4, 6, 3.2, 0.8), { col: lighten(o.trim || C.brass, 0.05), box: [-3, len - 4, 3, len - 0.8], kind: 'cyl', axis: 'y', far, ao: 0.5, gloss: 0.6 });
      frame(ctx, [0, len], 0, () => glove(ctx, K, { far, fist }));
    } });
    joint(elb, 1.9, far);
  };
  const leg = (hip, knee, ank, ang, far) => {
    seg(ctx, K, hip, knee, 6, 4.6, o.breeches || '#e4dcc8', PLATE, { far, gloss: 0.3 });
    seg(ctx, K, knee, ank, 4.4, 3, o.stocking || '#f1ebdc', PLATE, { far, gloss: 0.3, detail: (c) => chipped(c, K, -4, -2, 8, 14, o.seed + 4, 0.7) });
    joint(knee, 2, far);
    frame(ctx, ank, ank[1] < floorY - 2 ? Math.max(-50, Math.min(40, ang[1] * 0.7)) : 0, () => shoe(ctx, K, { far }));
  };

  if (o.back) frame(ctx, [0, 0], -p.lean, () => o.back(ctx, K, p));
  if (o.key !== false) frame(ctx, [0, 0], -p.lean, () => frame(ctx, [6, -B.trunk * 0.56], -4, () => windingKey(ctx, K, p.key || 0)));
  arm(shF, elbF, wrF, 0.75, !!o.far);
  if (o.far) frame(ctx, add(wrF, down(p.armF[1], 3)), 0, () => o.far(ctx, K, p));
  leg(hipF, kneeF, ankF, p.legF, 0.7);
  leg(hipN, kneeN, ankN, p.legN, 0);
  frame(ctx, [0, 0], -p.lean, () => { coat(ctx, K, o, p); if (o.front) o.front(ctx, K, p); });
  // the neck is a spring
  const S = new Path2D();
  const base = add(neck, up(p.lean, -0.4));
  const turns = 5;
  S.moveTo(base[0] - 1.8, base[1]);
  for (let i = 1; i <= turns * 2; i++) { const t = i / (turns * 2); const q = up(headA, (1.6 + spring) * t); S.lineTo(base[0] + q[0] + (i % 2 ? 2.1 : -2.1), base[1] + q[1]); }
  strand(ctx, K, S, C.tin, 0.9, { dark: C.ironDark, light: lighten(C.tin, 0.3) });
  frame(ctx, headC, -headA, () => face(ctx, K, p, o));
  const hold = add(wrN, down(p.armN[1], 3));
  if (o.near) frame(ctx, hold, p.armN[1] + 180 + (p.tool || 0), () => o.near(ctx, K, p));
  arm(shN, elbN, wrN, 0, !!o.near);
  ctx.restore();
}

// ---- what the footmen bring to it: each from the hand at (0, 0), along -y ------------------------------------------

/** Three candles, lit. It is always evening in here. */
export function candelabrum(ctx, K) {
  const C = K.pal;
  paint(ctx, K, rrect(-1, -20, 2, 26, 0.9), { col: C.brass, box: [-1, -20, 1, 6], kind: 'cyl', axis: 'y', gloss: 1, tex: MAT.tin, ao: 0.4 });
  for (const y of [-4, -12]) paint(ctx, K, ellipse(0, y, 1.9, 1.3), { col: C.brass, box: [-1.9, y - 1.3, 1.9, y + 1.3], kind: 'ball', gloss: 1, ao: 0.4 });
  const A = new Path2D(); A.moveTo(-6.4, -20); A.quadraticCurveTo(-6, -15.4, 0, -15.6); A.quadraticCurveTo(6, -15.4, 6.4, -20);
  strand(ctx, K, A, C.brass, 1.5, { dark: darken(C.brass, 0.45), light: lighten(C.brass, 0.25) });
  for (const [x, y] of [[-6.4, -20], [0, -21.6], [6.4, -20]]) {
    paint(ctx, K, rrect(x - 1.9, y - 0.8, 3.8, 1.4, 0.6), { col: C.brass, box: [x - 1.9, y - 0.8, x + 1.9, y + 0.6], kind: 'cyl', axis: 'x', gloss: 1, ao: 0.3 });
    paint(ctx, K, rrect(x - 1.1, y - 6, 2.2, 5.4, 0.5), { col: '#f3e8cc', box: [x - 1.1, y - 6, x + 1.1, y - 0.6], kind: 'cyl', axis: 'y', ao: 0.3 });
    glow(ctx, x, y - 8, 7, '#ffb04a', 0.6);
    ctx.fillStyle = '#fff0b0'; ctx.beginPath(); ctx.moveTo(x, y - 10.6); ctx.quadraticCurveTo(x + 1.6, y - 7.4, x, y - 6.2); ctx.quadraticCurveTo(x - 1.6, y - 7.4, x, y - 10.6); ctx.fill();
  }
}

/** A toasting fork the length of a leg, with a slice on it that went cold eleven years ago. */
export function toastingFork(ctx, K) {
  const C = K.pal;
  paint(ctx, K, rrect(-0.8, -22, 1.6, 29, 0.7), { col: C.iron, box: [-0.8, -22, 0.8, 7], kind: 'cyl', axis: 'y', gloss: 0.8, tex: MAT.iron, ao: 0.4 });
  paint(ctx, K, rrect(-1.4, 1, 2.8, 7, 1.2), { col: C.woodDark, box: [-1.4, 1, 1.4, 8], kind: 'cyl', axis: 'y', tex: MAT.wood, ao: 0.4 });
  const T = new Path2D(); for (const x of [-3, 0, 3]) { T.moveTo(x, -32); T.lineTo(x, -24.4); } T.moveTo(-3, -24.4); T.quadraticCurveTo(0, -21.6, 3, -24.4);
  strand(ctx, K, T, C.tin, 1.1, { dark: C.ironDark, light: lighten(C.tin, 0.3) });
  paint(ctx, K, spline([[-5, -26, 0.2], [-5.2, -31.4, 0.4], [-3, -34], [0, -33.4], [3.4, -34], [5.2, -31, 0.4], [4.8, -26, 0.2]], true, 0.5), { col: '#b9803e', box: [-5.2, -34, 5.2, -26], kind: 'flat', face: [-0.3, -0.5], tex: [['pits', 0.12, 'multiply', 0.6], ['mottle', 0.2, 'overlay', 0.6]], ao: 0.7, detail: (c) => { c.strokeStyle = '#6a3e1c'; c.lineWidth = 1.2; c.strokeRect(-5.4, -34.4, 10.8, 8.8); } });
  ctx.save(); ctx.strokeStyle = lighten(C.tin, 0.1); ctx.lineWidth = 0.8; ctx.beginPath(); for (const x of [-3, 0, 3]) { ctx.moveTo(x, -36); ctx.lineTo(x, -33); } ctx.stroke(); ctx.restore();
}

/** The good tray. It has a dent in it the shape of the last guest. */
export function salver(ctx, K) {
  const C = K.pal;
  paint(ctx, K, ellipse(0, -11, 10.6, 12.4), {
    col: '#c4ccd0', box: [-10.6, -23.4, 10.6, 1.4], kind: 'flat', face: [-0.5, -0.4], tex: MAT.tin, ao: 0.5, gloss: 1.2, light: 1.2,
    detail: (c) => { c.strokeStyle = rgba(K.light.shadowCol, 0.5); c.lineWidth = 0.9; c.beginPath(); c.ellipse(0, -11, 7.8, 9.4, 0, 0, TAU); c.stroke(); c.strokeStyle = rgba('#ffffff', 0.6); c.lineWidth = 0.5; c.beginPath(); c.ellipse(-0.4, -11.4, 7.8, 9.4, 0, 0, TAU); c.stroke(); c.fillStyle = rgba(K.light.shadowCol, 0.3); c.beginPath(); c.ellipse(2.4, -13, 3, 4.2, 0.3, 0, TAU); c.fill(); },
  });
  ctx.save(); ctx.strokeStyle = lighten(C.tin, 0.2); ctx.lineWidth = 0.9; ctx.setLineDash([1.5, 1]); ctx.beginPath(); ctx.ellipse(0, -11, 10.2, 12, 0, 0, TAU); ctx.stroke(); ctx.restore();
}

/** A warming pan, full. The bed has been ready since the first winter. */
export function warmingPan(ctx, K) {
  const C = K.pal;
  paint(ctx, K, rrect(-1.1, -18, 2.2, 26, 1), { col: '#6a4630', box: [-1.1, -18, 1.1, 8], kind: 'cyl', axis: 'y', tex: MAT.wood, ao: 0.4, gloss: 0.3 });
  paint(ctx, K, ellipse(0, -25, 7.8, 8), {
    col: C.copper, box: [-7.8, -33, 7.8, -17], kind: 'ball', tex: MAT.iron, gloss: 1.1, ao: 0.6, light: 1.3,
    over: (c) => { for (let i = 0; i < 9; i++) { const a = (i / 8) * TAU; const x = i === 8 ? 0 : Math.cos(a) * 4.2; const y = -25 + (i === 8 ? 0 : Math.sin(a) * 4.2); c.fillStyle = '#ff8a34'; c.beginPath(); c.arc(x, y, 0.95, 0, TAU); c.fill(); c.fillStyle = '#ffe08a'; c.beginPath(); c.arc(x, y, 0.45, 0, TAU); c.fill(); } },
  });
  glow(ctx, 0, -25, 11, '#ff8a34', 0.4);
}

// ---- the others: hats, and what they carry --------------------------------------------------------------------------

/** A bolt thrower, from the hand: a spring in a tube, and a hopper of loose ironmongery on top (+x is up once it is level). `loaded`: there is one ready. */
export const thrower = (loaded = true) => (ctx, K) => {
  const C = K.pal;
  if (loaded) { // the bolt: head first, thread after
    paint(ctx, K, rrect(-1.3, -21.6, 2.6, 6, 0.4), { col: C.iron, box: [-1.3, -21.6, 1.3, -15.6], kind: 'cyl', axis: 'y', gloss: 0.8, tex: MAT.iron, ao: 0.4 });
    paint(ctx, K, poly([[-2.8, -21], [-2.8, -23.4], [-1.4, -24.4], [1.4, -24.4], [2.8, -23.4], [2.8, -21]]), { col: C.tin, box: [-2.8, -24.4, 2.8, -21], kind: 'cyl', axis: 'y', gloss: 0.8, ao: 0.4 });
  }
  paint(ctx, K, rrect(-3, -18, 6, 24, 1.2), { col: C.brass, box: [-3, -18, 3, 6], kind: 'cyl', axis: 'y', gloss: 1, tex: MAT.tin, ao: 0.6, light: 1.15, detail: (c) => { c.fillStyle = '#1b1a22'; c.fillRect(-1.2, -14, 2.4, 13); c.strokeStyle = lighten(C.tin, 0.25); c.lineWidth = 0.6; c.beginPath(); const n = loaded ? 9 : 5; for (let i = 0; i <= n * 2; i++) { const y = -1.6 - (i / (n * 2)) * 11.6; if (i) c.lineTo(i % 2 ? 1 : -1, y); else c.moveTo(-1, y); } c.stroke(); c.globalAlpha = 0.6; c.fillStyle = pattern(c, 'lichen', 0.1, 3, 5); c.fillRect(-3, -18, 6, 24); c.globalAlpha = 1; } });
  for (const y of [-17.4, -1, 4]) paint(ctx, K, rrect(-3.6, y - 0.9, 7.2, 1.9, 0.6), { col: darken(C.brass, 0.12), box: [-3.6, y - 0.9, 3.6, y + 1], kind: 'cyl', axis: 'y', gloss: 1, ao: 0.4 });
  paint(ctx, K, poly([[2.6, -10], [9.4, -13.4], [9.4, -1.4], [2.6, -5]]), { col: C.copper, box: [2.6, -13.4, 9.4, -1.4], kind: 'cyl', axis: 'x', gloss: 0.8, tex: MAT.iron, ao: 0.5 });
  for (const [y, a] of [[-10.6, 0.2], [-7.4, -0.3], [-4.4, 0.4]]) { ctx.save(); ctx.translate(10, y); ctx.rotate(a); ctx.fillStyle = C.ironDark; ctx.fillRect(-1.4, -0.9, 3.6, 1.8); ctx.fillStyle = C.tin; ctx.fillRect(1.6, -1.6, 1.4, 3.2); ctx.restore(); }
};

/** A silk hat, some way past its best, for the under-butler. */
export function topper(ctx, K) {
  paint(ctx, K, spline([[-5.6, -8.4, 0.2], [-6, -19, 0.2], [0, -20.2, 0.3], [6.4, -19, 0.2], [6, -8.4, 0.2]], true, 0.4), { col: '#33303c', box: [-6, -20.2, 6.5, -8.4], kind: 'cyl', axis: 'y', gloss: 0.8, tex: PLATE, ao: 0.6, light: 1.3, detail: (c) => { c.fillStyle = LIVERY; c.fillRect(-7, -11.6, 14, 2.8); chipped(c, K, -7, -21, 14, 13, 5, 0.6); } });
  paint(ctx, K, spline([[-10.4, -7.6, 0.3], [-5, -9.6], [5.6, -9.4], [10, -7, 0.3], [5, -6.6], [-4.6, -6.8]], true, 0.6), { col: '#2c2a34', box: [-10.4, -9.6, 10, -6.6], kind: 'cyl', axis: 'x', gloss: 0.8, ao: 0.4, light: 1.3 });
}

/** The Tinker's oil can, with a drop on the end of it. */
export function oilcan(ctx, K) {
  const C = K.pal;
  const S = new Path2D(); S.moveTo(0, -8); S.quadraticCurveTo(1.4, -15, -3, -22);
  strand(ctx, K, S, C.copper, 1.3, { dark: darken(C.copper, 0.45), light: lighten(C.copper, 0.25) });
  paint(ctx, K, spline([[-5, 1, 0.2], [-5.4, -2.6], [-1.6, -7.6], [-0.9, -10.4, 0.3], [0.9, -10.4, 0.3], [1.6, -7.6], [5.4, -2.6], [5, 1, 0.2]], true, 0.5), { col: C.copper, box: [-5.4, -10.4, 5.4, 1], kind: 'cyl', axis: 'y', gloss: 1.1, tex: MAT.iron, ao: 0.6, light: 1.3 });
  ctx.fillStyle = '#e0a94a'; ctx.beginPath(); ctx.arc(-3.4, -23, 0.9, 0, TAU); ctx.fill();
}

/** An adjustable spanner. It has been adjusted. */
export function spanner(ctx, K) {
  const C = K.pal;
  paint(ctx, K, rrect(-1.3, -12, 2.6, 19, 1), { col: C.iron, box: [-1.3, -12, 1.3, 7], kind: 'cyl', axis: 'y', gloss: 0.7, tex: MAT.iron, ao: 0.4 });
  paint(ctx, K, poly([[-4, -12], [-4.4, -18], [-1.6, -19], [-1.6, -15], [1.6, -15], [1.6, -19], [4.4, -17.6], [4, -12], [1.6, -10], [-1.6, -10]]), { col: C.iron, box: [-4.4, -19, 4.4, -10], kind: 'soft', gloss: 0.7, tex: MAT.iron, ao: 0.4 });
}

/** The Tinker's apron: leather, and most of what he is looking for is in the pocket. In the trunk's frame. */
export function smith(ctx, K) {
  const C = K.pal;
  paint(ctx, K, spline([[-5.4, -14, 0.2], [-8.8, -8], [-8.4, 0], [-9.4, 9.4, 0.2], [2.4, 9.8, 0.2], [2.8, 0], [1.4, -8], [0.6, -14, 0.2]], true, 0.4), { col: C.leather, box: [-9.4, -14, 2.8, 9.8], kind: 'cyl', axis: 'y', tex: MAT.leather, ao: 0.6, light: 1.2, detail: (c) => { c.strokeStyle = rgba(C.linen, 0.6); c.lineWidth = 0.4; c.setLineDash([0.9, 0.7]); c.strokeRect(-7, -4, 7.6, 6); c.setLineDash([]); chipped(c, K, -10, -14, 13, 25, 4, 0.7); fold(c, K, [[-6, 4], [-5.6, 9]], 0.5, 0.5); } });
  ctx.fillStyle = C.tin; ctx.fillRect(-5.8, -7.4, 1.4, 4.4); ctx.fillStyle = C.brass; ctx.fillRect(-3.4, -6.4, 1.4, 3.4); ctx.fillStyle = C.tomato; ctx.fillRect(-1.2, -7, 1.2, 4);
}

/** And his loupe: he looks at everything through it, and is disappointed every time. */
export function loupe(ctx, K) {
  const C = K.pal;
  ctx.save(); ctx.strokeStyle = C.leatherDark; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(-6.6, -4); ctx.quadraticCurveTo(0, -7, 6.8, -3); ctx.stroke(); ctx.restore();
  paint(ctx, K, rrect(-9.6, -4.4, 4.6, 5, 0.8), { col: C.brass, box: [-9.6, -4.4, -5, 0.6], kind: 'cyl', axis: 'x', gloss: 1, ao: 0.4 });
  paint(ctx, K, ellipse(-9.8, -1.9, 1.5, 3), { col: '#8fd0e0', box: [-11.3, -4.9, -8.3, 1.1], kind: 'ball', gloss: 1.6, ao: 0.2, light: 1.6 });
  ctx.save(); ctx.strokeStyle = lighten(C.brass, 0.15); ctx.lineWidth = 0.8; ctx.beginPath(); ctx.ellipse(-9.8, -1.9, 1.5, 3, 0, 0, TAU); ctx.stroke(); ctx.restore();
  // what is left of his hair
  paint(ctx, K, spline([[3, -5.4], [6.8, -6.4], [9.4, -3], [8.4, 1.6], [6, 2.4], [5.6, -1.4]], true, 0.6), { col: '#b9b6b0', box: [3, -6.4, 9.4, 2.4], kind: 'ball', tex: MAT.wool, ao: 0.6 });
}

/** A rack of spare parts on his back, any of which might be yours. In the trunk's frame. */
export function spares(ctx, K) {
  const C = K.pal;
  paint(ctx, K, rrect(4, -19, 12, 21, 1.4), { col: C.woodDark, box: [4, -19, 16, 2], kind: 'soft', tex: MAT.wood, ao: 0.6, light: 1.2, detail: (c) => { c.fillStyle = rgba('#120e10', 0.55); for (const y of [-17, -10, -3]) c.fillRect(5.4, y, 9.2, 4.6); } });
  const cog = (x, y, r, col) => { const n = 8; const P = new Path2D(); for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * TAU; const q = i % 2 ? r : r * 1.3; if (i) P.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); else P.moveTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } P.closePath(); paint(ctx, K, P, { col, box: [x - r * 1.3, y - r * 1.3, x + r * 1.3, y + r * 1.3], kind: 'soft', gloss: 0.8, ao: 0.4, tex: MAT.iron }); ctx.fillStyle = '#1a1820'; ctx.beginPath(); ctx.arc(x, y, r * 0.35, 0, TAU); ctx.fill(); };
  cog(8, -15, 2.4, C.brass); cog(12.6, -13.6, 1.8, C.tin); cog(10, -6.6, 2.5, C.copper);
  paint(ctx, K, spline([[6, -21, 0.3], [6, -26], [10, -27], [10.4, -21, 0.3]], true, 0.6), { col: ENAMEL, box: [6, -27, 10.4, -21], kind: 'ball', ao: 0.5 }); // somebody's hand
  ctx.save(); ctx.strokeStyle = C.tin; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(13, -19); for (let i = 1; i < 8; i++) ctx.lineTo(13 + (i % 2 ? 1.6 : -1), -19 - i * 1.3); ctx.stroke(); ctx.restore();
}

/** A pillbox hat, with the number he will give you for your coat. */
export function pillbox(ctx, K) {
  const C = K.pal;
  paint(ctx, K, rrect(-5.6, -14.6, 11.4, 6.6, 1.2), { col: '#33506e', box: [-5.6, -14.6, 5.8, -8], kind: 'cyl', axis: 'y', tex: PLATE, gloss: 0.5, ao: 0.6, light: 1.2, detail: (c) => { c.fillStyle = lighten(C.brass, 0.1); c.fillRect(-6, -10, 13, 1.2); c.fillRect(-6, -14.4, 13, 1); chipped(c, K, -6, -15, 13, 8, 9, 0.6); } });
  strand(ctx, K, spline([[1.4, -8.2], [0.6, 2], [-2.2, 6.8]], false, 0.5), BLACK, 0.6, { lit: false });
}

/** Other people's coats, over one arm. From the hand, hanging straight down. */
export function coats(ctx, K) {
  const rows = [['#5c6f52', 1.4, 17], ['#7a5a3a', -1.6, 19], ['#4d4a68', 0.2, 15]];
  for (const [col, x, len] of rows) paint(ctx, K, spline([[x - 4.4, -5, 0.3], [x - 5.4, 4], [x - 4.6, len, 0.3], [x - 0.4, len - 2], [x + 3.6, len + 0.6, 0.3], [x + 4.6, 4], [x + 3.6, -5, 0.3]], true, 0.5), { col, box: [x - 5.4, -5, x + 4.6, len + 0.6], kind: 'cyl', axis: 'y', tex: MAT.wool, ao: 0.6, detail: (c) => { fold(c, K, [[x - 2, -3], [x - 2.6, 6], [x - 2, len]], 0.6, 0.5); fold(c, K, [[x + 1.4, -3], [x + 1.8, 6], [x + 1.4, len]], 0.5, 0.45); } });
}

/** A carpet bag, on his back. `full`: with something in it that chinks. In the trunk's frame; `p.swing` radians. */
export const carpetBag = (full) => (ctx, K, p) => {
  const C = K.pal;
  const w = full ? 11 : 7;
  const h = full ? 17 : 13;
  ctx.save(); ctx.translate(6, -13); ctx.rotate(p.swing || 0);
  strand(ctx, K, spline([[-4, -2], [2, -5], [7, -1]], false, 0.6), C.leather, 1.6, { dark: C.leatherDark });
  paint(ctx, K, spline([[3 - w * 0.4, 0, 0.3], [3 - w * 0.8, h * 0.5], [3 - w * 0.7, h, 0.4], [4 + w * 0.7, h, 0.4], [4 + w * 0.85, h * 0.5], [4 + w * 0.4, 0, 0.3]], true, 0.6), {
    col: '#7d4650', box: [3 - w, 0, 4 + w, h], kind: 'ball', tex: MAT.wool, ao: 0.65, light: 1.2,
    detail: (c) => { c.strokeStyle = rgba('#d8b46a', 0.8); c.lineWidth = 0.8; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = 3 - w + i * 6; const y = 1 + j * 5; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 2.4, y + 2.4); c.lineTo(x, y + 4.8); c.lineTo(x - 2.4, y + 2.4); c.closePath(); c.stroke(); } chipped(c, K, 3 - w, 0, w * 2, h, 6, 0.5); },
  });
  paint(ctx, K, rrect(3 - w * 0.45, -1.2, w + 1, 2.4, 1), { col: C.brass, box: [3 - w * 0.45, -1.2, 4 + w * 0.55, 1.2], kind: 'cyl', axis: 'x', gloss: 1, ao: 0.4 });
  if (full) for (const [x, y] of [[0, -2], [4, -3], [7, -1.6]]) paint(ctx, K, ellipse(x, y, 2, 1.9), { col: C.gold, box: [x - 2, y - 1.9, x + 2, y + 1.9], kind: 'ball', gloss: 1.2, ao: 0.3 });
  ctx.restore();
};
