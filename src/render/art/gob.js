// The Warren-folk: a small wide-headed body in somebody else's clothes, built and posed like the skeleton (skeleton.js) but
// with the flesh on. It faces LEFT with its feet on (0, 0) and stands about 50 units to the top of its head.
//
// Poses are written the way the skeleton's are: degrees, 0 hangs straight down and positive swings FORWARD; lean is the
// spine's, forward positive; tool is the angle of what it holds off its forearm. Two more: ears (how far they are down) and
// look (which way the eye goes: 0 ahead, 1 up).

import { darken, lighten, mix, rgba } from './color.js';
import { ellipse, fold, glow, paint, poly, rrect, spline, strand } from './paint.js';
import { RAD, frame, seg } from './parts.js';
import { MAT, pattern } from './tex.js';

const TAU = Math.PI * 2;
export const PELT = '#ae9678'; // clay, more or less: they are never far from it
const PINK = '#c78672';
export const SKIN = [['mottle', 0.2, 'overlay', 0.62], ['pits', 0.1, 'multiply', 0.3], ['grain', 0.08, 'overlay', 0.3]];
const B = { thigh: 7.6, shin: 7.4, upper: 9, fore: 9, trunk: 14.5 };
const down = (a, len) => [-Math.sin(a * RAD) * len, Math.cos(a * RAD) * len];
const up = (a, len) => [-Math.sin(a * RAD) * len, -Math.cos(a * RAD) * len];
const add = (p, q) => [p[0] + q[0], p[1] + q[1]];

/** A broad digging hand at the wrist (0, 0), fingers along +y: four of them, and nails like small spades. */
export function hand(ctx, K, o) {
  const skin = o.skin;
  const nail = mix(K.pal.boneDark, K.pal.soilDark, 0.35);
  const palm = spline([[-2.6, -0.6], [-3.5, 1.8], [-2.6, 4.2], [2.6, 4.2], [3.4, 1.6], [2.4, -0.6]], true, 0.6);
  if (!o.fist) {
    for (const [x, a] of [[-2.3, 20], [-0.8, 6], [0.9, -6], [2.4, -20]]) frame(ctx, [x, 3.2], a * (o.splay ?? 1), () => {
      paint(ctx, K, rrect(-0.95, 0, 1.9, 3.2, 0.9), { col: skin, box: [-1, 0, 1, 3.2], kind: 'cyl', axis: 'y', tex: SKIN, far: o.far, ao: 0.5 });
      paint(ctx, K, poly([[-0.85, 2.6], [0.85, 2.6], [0.4, 5], [-0.4, 5]]), { col: nail, box: [-0.9, 2.6, 0.9, 5], kind: 'cyl', axis: 'y', far: o.far, ao: 0.4 });
    });
  }
  paint(ctx, K, palm, { col: skin, box: [-3.5, -0.6, 3.4, 4.4], kind: 'ball', tex: SKIN, far: o.far, ao: 0.6 });
  if (o.fist) for (const x of [-2.1, -0.7, 0.7, 2.1]) paint(ctx, K, rrect(x - 0.8, 2.2, 1.6, 2.9, 0.8), { col: skin, box: [x - 0.8, 2.2, x + 0.8, 5.1], kind: 'cyl', axis: 'y', tex: SKIN, far: o.far, ao: 0.6, castK: 0.5 });
}

/** A long flat foot at the ankle (0, 0), toes toward -x. `sock`: the only one they had. */
export function foot(ctx, K, o) {
  const P = spline([[2.4, -1.4], [2.7, 1.8, 0.3], [2, 2.7, 0.3], [-8.4, 2.7, 0.3], [-9.6, 1.5], [-7.6, 0], [-3.4, -0.9], [-1.6, -2.4]], true, 0.55);
  paint(ctx, K, P, {
    col: o.sock || o.skin, box: [-9.6, -2.4, 2.7, 2.8], kind: 'cyl', axis: 'x', tex: o.sock ? MAT.wool : SKIN, far: o.far, ao: 0.6,
    detail: (c) => {
      if (o.sock) { c.strokeStyle = rgba(K.pal.linen, 0.8); c.lineWidth = 0.9; c.beginPath(); for (const x of [-7.4, -4.6, -1.8, 1]) { c.moveTo(x, -3); c.lineTo(x - 0.6, 3); } c.stroke(); } else { c.strokeStyle = rgba(K.light.shadowCol, 0.6); c.lineWidth = 0.4; c.beginPath(); for (const x of [-8.2, -6.8, -5.4]) { c.moveTo(x, 2.7); c.lineTo(x + 1.1, 0.6); } c.stroke(); }
    },
  });
}

/** One big soft ear from its root at (0, 0), lying back along +x. */
function ear(ctx, K, o) {
  const P = spline([[-0.6, -1.8], [3.4, -4.4], [9.4, -4.6], [15.4, -1.6], [17.4, 1.6, 0.4], [11.6, 3.2], [5.2, 3.6], [0, 2.2]], true, 0.6);
  paint(ctx, K, P, {
    col: o.skin, box: [-0.6, -4.7, 17.4, 3.7], kind: 'cyl', axis: 'x', tex: SKIN, far: o.far, ao: 0.5,
    detail: (c) => {
      c.fillStyle = rgba(PINK, 0.85); c.fill(spline([[1, -0.6], [4.4, -2.6], [9.4, -2.8], [14, -0.4], [10.4, 1.6], [4.6, 1.9]], true, 0.6));
      fold(c, K, [[1.4, -0.4], [6, -1.2], [12.6, 0]], 0.5, 0.5); fold(c, K, [[3, 1.2], [6.4, 0.4], [9.6, 1]], 0.35, 0.4);
    },
  });
  if (!o.far) { // a bite out of it, and a curtain ring through it
    ctx.save(); ctx.strokeStyle = mix(K.pal.brass, K.light.shadowCol, 0.12); ctx.lineWidth = 0.8; ctx.beginPath(); ctx.arc(11.4, 4.4, 1.9, 0, TAU); ctx.stroke();
    ctx.strokeStyle = rgba('#fff2c4', 0.8); ctx.lineWidth = 0.35; ctx.beginPath(); ctx.arc(11.4, 4.4, 1.9, 3.4, 4.6); ctx.stroke(); ctx.restore();
  }
}

/** The head about its middle (0, 0), facing -x: wide, low, and mostly nose. */
export function head(ctx, K, p, o) {
  const skin = o.skin;
  const deep = mix(K.light.shadowCol, '#000000', 0.55);
  const jaw = Math.max(0, p.jaw || 0) / 40; // 0 shut, 1 as far as it goes
  frame(ctx, [2.6, -2.6], (p.ears ?? 8) - 14, () => ear(ctx, K, { skin, far: 0.7 }));
  const chin = 6.2 + jaw * 3.4;
  const P = spline([[-7.4, -3.4], [-4.8, -7], [0, -8.4], [5.2, -7], [8, -2.6], [7.6, 2.4], [4.4, 5.8], [-1, chin + 0.6], [-6, chin], [-9, 4 + jaw * 2], [-9.6, 1.4], [-8.4, -0.8]], true, 0.6);
  paint(ctx, K, P, {
    col: skin, box: [-9.7, -8.5, 8.1, 10.4], kind: 'ball', tex: SKIN, ao: 0.6,
    detail: (c) => {
      c.fillStyle = rgba(PINK, 0.35); c.beginPath(); c.ellipse(-3.4, 2.4, 3.6, 2.4, 0.1, 0, TAU); c.fill(); // cheeks that are never in the sun
      // it has spent its life squinting: lines over the brow, a bag under the eye, crow's feet, a jowl
      fold(c, K, [[-6.8, -4], [-4.2, -5.2], [-0.6, -4.6]], 0.45, 0.55); fold(c, K, [[-6, -5.6], [-3, -6.6], [0.8, -6]], 0.35, 0.4);
      fold(c, K, [[-6.4, 0.3], [-4.4, 0.9], [-2.2, 0]], 0.42, 0.6);
      for (const dy of [-0.9, 0.1, 1.1]) fold(c, K, [[-1.7, -1.6 + dy * 0.4], [0.9, -1.8 + dy * 1.5]], 0.3, 0.45);
      fold(c, K, [[2.2, 5.4], [3.4, 2.6], [2, 0.2]], 0.5, 0.5); fold(c, K, [[4.6, 4.6], [5.6, 2.4], [5, 0]], 0.35, 0.35);
      c.fillStyle = rgba(darken(skin, 0.4), 0.55); for (const [x, y, s] of [[-1.2, 5.2, 0.5], [1.4, -3.4, 0.4], [-7.6, 2.4, 0.35]]) { c.beginPath(); c.arc(x, y, s, 0, TAU); c.fill(); } // warts and all
      c.strokeStyle = rgba(darken(skin, 0.6), 0.5); c.lineWidth = 0.2; c.beginPath(); for (let i = 0; i < 16; i++) { const x = -7.6 + ((i * 2.7) % 9.4); const y = 4.6 + ((i * 1.9) % 2.4); c.moveTo(x, y); c.lineTo(x - 0.3, y + 0.8); } c.stroke();
      c.globalAlpha = 0.55; c.fillStyle = pattern(c, 'grime', 0.1, o.seed * 7, o.seed * 3); c.fillRect(-10, -9, 19, 20); c.globalAlpha = 1;
    },
    over: (c) => {
      // the mouth: as wide as the head, with something to show in it
      const y = 3.6;
      if (jaw > 0.15) {
        const M = spline([[-8.8, y], [-4, y - 0.7], [2.2, y - 0.2, 0.3], [-1, y + 1 + jaw * 3.6], [-6.4, y + 1 + jaw * 3.8]], true, 0.6);
        c.fillStyle = deep; c.fill(M);
        c.fillStyle = rgba('#b0525a', 0.8); c.beginPath(); c.ellipse(-3.6, y + 1.4 + jaw * 2.8, 2.6, 1.2, 0, 0, TAU); c.save(); c.clip(M); c.fill(); c.restore();
        c.fillStyle = mix(K.pal.bone, '#ffffff', 0.25); for (const [x, w, h] of [[-6.9, 1.2, 1.5]]) { c.beginPath(); c.moveTo(x, y - 0.4); c.lineTo(x + w, y - 0.5); c.lineTo(x + w * 0.55, y - 0.4 + h); c.closePath(); c.fill(); }
      } else {
        c.strokeStyle = rgba(deep, 0.85); c.lineWidth = 0.6; c.lineCap = 'round'; c.beginPath(); c.moveTo(-9, y - 0.3); c.quadraticCurveTo(-4, y + 1.2, 2.2, y - 0.6); c.stroke();
        c.fillStyle = mix(K.pal.bone, K.pal.boneDark, 0.3); c.beginPath(); c.moveTo(-6.4, y + 0.4); c.lineTo(-5.3, y + 0.6); c.lineTo(-5.9, y - 0.9); c.closePath(); c.fill(); // the one that sticks up
      }
      // the eye: small, close in, and lit from inside like a cat's
      if (o.eyes === false) return;
      c.fillStyle = rgba(deep, 0.7); c.beginPath(); c.ellipse(-4.6, -1.6, 2.3, 1.6, 0.1, 0, TAU); c.fill();
      c.fillStyle = '#e6c97a'; c.beginPath(); c.ellipse(-4.8, -1.6, 1.35, 1, 0.1, 0, TAU); c.fill();
      c.fillStyle = '#1a1216'; c.beginPath(); c.arc(-5.2, -1.6 - 0.45 * (p.look || 0), 0.58, 0, TAU); c.fill();
      c.fillStyle = '#fffbe6'; c.beginPath(); c.arc(-5, -2 - 0.45 * (p.look || 0), 0.26, 0, TAU); c.fill();
      c.strokeStyle = rgba(darken(skin, 0.3), 1); c.lineWidth = 0.7; c.lineCap = 'round'; c.beginPath(); c.moveTo(-6.6, -1.9); c.quadraticCurveTo(-4.8, -3.2, -2.6, -2); c.stroke(); // a heavy lid
      c.strokeStyle = rgba(darken(skin, 0.62), 0.95); c.lineWidth = 1.1; c.beginPath(); c.moveTo(-7.2, -3); c.quadraticCurveTo(-5, -4.3, -2, -3.4 - jaw); c.stroke(); // and a brow with plans
    },
  });
  // the nose arrives first
  paint(ctx, K, ellipse(-9.6, 0.4, 3.1, 2.7, -0.1), { col: mix(skin, PINK, 0.65), box: [-12.7, -2.4, -6.5, 3.1], kind: 'ball', tex: SKIN, ao: 0.4, light: 1.3, gloss: 0.4, over: (c) => { c.fillStyle = rgba(deep, 0.6); c.beginPath(); c.ellipse(-11, 1.7, 0.8, 0.5, 0.4, 0, TAU); c.fill(); } });
  if (o.hat) o.hat(ctx, K, p);
  frame(ctx, [4, -2.2], p.ears ?? 8, () => ear(ctx, K, { skin }));
  if (o.face) o.face(ctx, K, p);
}

/**
 * The jumper: it was somebody's best. In the trunk's frame, hips at (0, 0), neck at (0, -B.trunk). `swing`: how far the hem is off
 * straight down, because a jumper that size goes its own way.
 */
function jumper(ctx, K, o, swing) {
  const C = K.pal;
  const h = B.trunk;
  const s = swing;
  const P = spline([[-3.2, -h - 1.2], [-6.6, -h + 1.6], [-8.2, -h * 0.45], [-8.6, 0], [-8 + s, 5.4, 0.3], [-5 + s, 4.4, 0.3], [-1.6 + s, 5.8, 0.3], [2 + s, 4.4, 0.3], [5.4 + s, 5.9, 0.3], [8 + s, 4.6, 0.3], [8.2, -1], [7.6, -h * 0.5], [6, -h + 1.4], [3, -h - 1.2]], true, 0.55);
  paint(ctx, K, P, {
    col: o.cloth, box: [-9, -h - 1.4, 9, 6], kind: 'cyl', axis: 'y', tex: MAT.wool, ao: 0.6,
    detail: (c) => {
      if (o.stripe) { c.strokeStyle = o.stripe; c.lineWidth = 2; for (let y = -h + 2; y < 6; y += 4.4) { c.beginPath(); c.moveTo(-10, y); c.quadraticCurveTo(0, y + 1.8, 10, y); c.stroke(); } }
      fold(c, K, [[-4, -h + 2], [-5, -4], [-6 + s, 5]], 0.5, 0.45); fold(c, K, [[2, -h + 3], [2.6, -4], [2 + s, 5]], 0.5, 0.45); fold(c, K, [[5, -h + 4], [6, -3], [6.4 + s, 4]], 0.4, 0.35);
      c.save(); c.translate(2.2, -5); c.rotate(0.14); c.fillStyle = mix(o.cloth, C.brass, 0.5); c.fillRect(-2.2, -2.2, 4.4, 4.4); c.strokeStyle = rgba(C.linen, 0.85); c.lineWidth = 0.42; c.setLineDash([0.9, 0.7]); c.strokeRect(-1.9, -1.9, 3.8, 3.8); c.restore();
      const mud = c.createLinearGradient(0, -2, 0, 6); mud.addColorStop(0, rgba(C.soilDark, 0)); mud.addColorStop(1, rgba(C.soilDark, 0.8)); c.fillStyle = mud; c.fillRect(-10, -2, 20, 9);
      c.globalAlpha = 0.6; c.fillStyle = pattern(c, 'grime', 0.13, o.seed * 11, 4); c.fillRect(-10, -h - 2, 20, 24); c.globalAlpha = 1;
    },
  });
  paint(ctx, K, spline([[-4.6, -h + 0.4], [0, -h + 1.8], [4.4, -h + 0.4], [4, -h - 2], [0, -h - 1.2], [-4.2, -h - 2]], true, 0.5), { col: darken(o.cloth, 0.14), box: [-4.6, -h - 2, 4.6, -h + 1.8], kind: 'cyl', axis: 'x', tex: MAT.wool, ao: 0.6 }); // a collar for a longer neck
}

/** Named poses, for whoever only stands about. */
export const POSES = {
  stand: { lean: 10, head: 4, jaw: 4, legN: [10, -6], legF: [-8, -14], armN: [14, 40], armF: [-6, 20], tool: -30 },
};

/**
 * Draw one, feet on (0, 0), facing left. A pose with `hang` is one that is up on the roof: its hands are at (0, -46) and the
 * rest of it is where they put it.
 * @param {object|string} pose
 * @param {object} o  skin, cloth, stripe (of the jumper), sock (the colour of one, on the far foot), seed;
 *                    hat, face (in the head's frame), near, far (from that hand: near(ctx, K, p) turned by the tool's angle), back, front (in
 *                    the trunk's frame, behind it and over it), grips: true if the far hand holds something as well
 */
export function gob(ctx, K, pose, o = {}) {
  const p = POSES[pose] || pose;
  o = { skin: PELT, cloth: '#6d7f8e', seed: 1, ...o };
  const hipN = [-1.8, 0];
  const hipF = [2.4, -0.4];
  const kneeN = add(hipN, down(p.legN[0], B.thigh));
  const ankN = add(kneeN, down(p.legN[1], B.shin));
  const kneeF = add(hipF, down(p.legF[0], B.thigh));
  const ankF = add(kneeF, down(p.legF[1], B.shin));
  const neck = up(p.lean, B.trunk);
  const fwd = [-Math.cos(p.lean * RAD), Math.sin(p.lean * RAD)];
  const shN = add(neck, [fwd[0] * -0.4 - neck[0] * 0.14, fwd[1] * -0.4 - neck[1] * 0.14]);
  const shF = add(neck, [-fwd[0] * -1.2 - neck[0] * 0.12, -fwd[1] * -1.2 - neck[1] * 0.12]);
  const elbN = add(shN, down(p.armN[0], B.upper));
  const wrN = add(elbN, down(p.armN[1], B.fore));
  const elbF = add(shF, down(p.armF[0], B.upper));
  const wrF = add(elbF, down(p.armF[1], B.fore));
  const headA = p.lean * 0.45 + p.head;
  const headC = add(add(neck, up(headA, 6.4)), [fwd[0] * 3.4, fwd[1] * 3.4]);
  const floorY = Math.max(ankN[1], ankF[1]);
  ctx.save();
  if (p.hang) { const top = Math.min(wrN[1], wrF[1]); ctx.translate((p.x || 0), -46 - top - 1); } else ctx.translate(p.x || 0, -(floorY + 2.7) - (p.bob || 0));

  const arm = (sh, elb, wr, ang, far, fist) => {
    seg(ctx, K, sh, elb, 5.6, 4.8, o.cloth, MAT.wool, { far, detail: (c) => { if (o.stripe) { c.fillStyle = o.stripe; for (let y = 1; y < B.upper; y += 4.4) c.fillRect(-4, y, 8, 2); } fold(c, K, [[-2.4, 6], [0, 7.4], [2.4, 6.4]], 0.4, 0.5); } });
    seg(ctx, K, elb, wr, 4, 3.2, o.skin, SKIN, {
      far,
      on: (len) => {
        paint(ctx, K, rrect(-3.1, -1.4, 6.2, 4.6, 1.8), { col: o.cloth, box: [-3.1, -1.4, 3.1, 3.2], kind: 'cyl', axis: 'y', tex: MAT.wool, far, ao: 0.6 }); // the sleeve, pushed up
        frame(ctx, [0, len], 0, () => hand(ctx, K, { skin: o.skin, far, fist, splay: p.splay }));
      },
    });
  };
  const leg = (hip, knee, ank, ang, far, sock) => {
    seg(ctx, K, hip, knee, 5.8, 4.4, o.breeches || mix(K.pal.hose, K.pal.soilDark, 0.25), MAT.wool, { far });
    seg(ctx, K, knee, ank, sock ? 4.2 : 3.7, sock ? 3.6 : 2.9, sock || o.skin, sock ? MAT.wool : SKIN, { far, detail: sock ? (c) => { c.fillStyle = rgba(K.pal.linen, 0.8); for (let y = 0.6; y < 9; y += 2.8) c.fillRect(-3, y, 6, 1.1); } : undefined });
    frame(ctx, ank, ank[1] < floorY - 2.4 || p.hang ? Math.max(-60, Math.min(40, ang[1] * 0.8)) : 0, () => foot(ctx, K, { skin: o.skin, far, sock }));
  };

  if (o.back) frame(ctx, [0, 0], -p.lean, () => o.back(ctx, K, p));
  arm(shF, elbF, wrF, p.armF, 0.75, !!o.far || !!p.hang);
  if (o.far) frame(ctx, add(wrF, down(p.armF[1], 3)), 0, () => o.far(ctx, K, p));
  leg(hipF, kneeF, ankF, p.legF, 0.7, o.sock);
  leg(hipN, kneeN, ankN, p.legN, 0, null);
  frame(ctx, [0, 0], -p.lean, () => { jumper(ctx, K, o, p.hang ? 0 : p.lean * 0.12 + (p.sway || 0)); if (o.front) o.front(ctx, K, p); });
  frame(ctx, headC, -headA, () => head(ctx, K, p, o));
  const hold = add(wrN, down(p.armN[1], 3));
  const tool = p.armN[1] + 180 + (p.tool || 0);
  if (o.near) frame(ctx, hold, tool, () => o.near(ctx, K, p));
  arm(shN, elbN, wrN, p.armN, 0, !!o.near || !!p.hang);
  ctx.restore();
}

// ---- what turned up down here: hats ------------------------------------------------------------------------------
// each in the head's frame

const hatShadow = (ctx, K, y = -4.6) => { ctx.save(); ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = rgba(K.light.shadowCol, 0.42); ctx.fillRect(-9, y, 17, 1.3); ctx.restore(); };

/** A tea cosy, with the hole for the spout. */
export function teaCosy(ctx, K) {
  const C = K.pal;
  const col = '#b5553f';
  hatShadow(ctx, K);
  paint(ctx, K, spline([[-8.2, -3.6, 0.3], [-8.2, -9], [-4, -14.4], [1, -15.8], [6, -13.6], [8.6, -8], [8.4, -3.2, 0.3], [0, -4.8]], true, 0.6), {
    col, box: [-8.6, -15.8, 8.7, -3], kind: 'ball', tex: MAT.wool, texUnit: 1.6, ao: 0.6, light: 1.2,
    detail: (c) => {
      c.strokeStyle = rgba(C.linen, 0.95); c.lineWidth = 1.5; c.beginPath(); for (let x = -9; x < 9; x += 3) { c.moveTo(x, -8.6); c.lineTo(x + 1.5, -6.6); c.lineTo(x + 3, -8.6); } c.stroke();
      for (let x = -6; x <= 6; x += 3) fold(c, K, [[x, -4], [x * 0.9, -9], [x * 0.35, -14.6]], 0.4, 0.4);
      c.fillStyle = mix(K.light.shadowCol, '#000000', 0.5); c.beginPath(); c.ellipse(-7.4, -7.4, 1.2, 2.2, 0.1, 0, TAU); c.fill();
    },
  });
  paint(ctx, K, ellipse(1, -17.2, 2.7, 2.5), { col: C.linen, box: [-1.7, -19.7, 3.7, -14.7], kind: 'ball', tex: MAT.wool, ao: 0.6 }); // the bobble
}

/** A lampshade, fringed. It is on straight, which is somehow worse. */
export function lampshade(ctx, K) {
  const C = K.pal;
  hatShadow(ctx, K);
  const col = '#d9b46a';
  ctx.save(); ctx.strokeStyle = mix(C.woolRed, K.light.shadowCol, 0.15); ctx.lineWidth = 0.7; ctx.beginPath(); for (let x = -10.4; x <= 10.6; x += 1.25) { ctx.moveTo(x, -4.6); ctx.lineTo(x, -2 + Math.sin(x * 3) * 0.5); } ctx.stroke(); ctx.restore();
  paint(ctx, K, poly([[-5.2, -15.4], [5.4, -15.4], [11, -4.2], [-10.8, -4.2]]), {
    col, box: [-10.8, -15.4, 11, -4.2], kind: 'cyl', axis: 'y', tex: MAT.linen, ao: 0.5, light: 1.2,
    detail: (c) => {
      for (const [a, b] of [[-8, -3.6], [-3, -1.4], [3, 1.6], [8, 4]]) fold(c, K, [[a, -4], [b, -15.4]], 0.4, 0.45);
      c.fillStyle = rgba(C.woolRed, 0.9); c.fillRect(-12, -6, 24, 1.8); c.fillRect(-7, -15.6, 14, 1.3);
      for (const [x, y] of [[-6, -9], [0, -11.4], [5.6, -8.6]]) { for (let i = 0; i < 5; i++) { const a = i * 1.257; c.fillStyle = rgba('#a8493a', 0.8); c.beginPath(); c.ellipse(x + Math.cos(a) * 1.1, y + Math.sin(a), 0.8, 0.55, a, 0, TAU); c.fill(); } }
      c.globalAlpha = 0.45; c.fillStyle = pattern(c, 'grime', 0.15, 5, 3); c.fillRect(-12, -16, 24, 13); c.globalAlpha = 1;
    },
  });
}

/** A jelly mould, copper, for best. */
export function jellyMould(ctx, K) {
  const C = K.pal;
  hatShadow(ctx, K);
  const pts = [[-8.4, -3.8, 0.3]];
  for (const [x, y] of [[-8.2, -8.6], [-6.4, -9.6], [-5.6, -13], [-3, -12.4], [-1.4, -15.8], [1.6, -15.8], [3, -12.4], [5.8, -13], [6.6, -9.6], [8.4, -8.6]]) pts.push([x, y]);
  pts.push([8.6, -3.8, 0.3]);
  paint(ctx, K, spline(pts, true, 0.6), {
    col: C.copper, box: [-8.5, -16, 8.7, -3.8], kind: 'cyl', axis: 'y', tex: MAT.iron, gloss: 1, ao: 0.6, light: 1.35,
    detail: (c) => { for (const x of [-5, -1.8, 1.8, 5]) fold(c, K, [[x * 1.15, -4], [x, -9], [x * 0.5, -15]], 0.6, 0.6); c.globalAlpha = 0.6; c.fillStyle = pattern(c, 'lichen', 0.09, 3, 8); c.fillRect(-9, -16, 18, 13); c.globalAlpha = 1; },
  });
  paint(ctx, K, rrect(-9.4, -5, 19, 1.8, 0.8), { col: C.copper, box: [-9.4, -5, 9.6, -3.2], kind: 'cyl', axis: 'x', gloss: 0.8, ao: 0.4 });
}

/** One sock, worn as it is meant to be, if it is a hat. */
export function sockHat(col = '#7d8fae') {
  return (ctx, K, p) => {
    hatShadow(ctx, K);
    const s = (p.sway || 0) * 2 + (p.lean || 0) * 0.14;
    paint(ctx, K, spline([[-8.2, -3.6, 0.3], [-7.2, -8.4], [-2, -11.4], [4, -11.6], [9.6, -9.4 + s * 0.2], [15 + s * 0.3, -4 + s], [17.4, 2.6 + s, 0.4], [13, 1.6 + s], [9.4, -3.4], [7.8, -3]], true, 0.6), {
      col, box: [-8.3, -12, 18, 4], kind: 'cyl', axis: 'x', tex: MAT.wool, texUnit: 1.4, ao: 0.6,
      detail: (c) => { c.strokeStyle = rgba(K.pal.linen, 0.85); c.lineWidth = 1.5; for (const x of [-3, 2, 7, 12]) { c.beginPath(); c.moveTo(x, -13); c.quadraticCurveTo(x + 2, -6, x - 1, 4); c.stroke(); } },
    });
    paint(ctx, K, spline([[-8.8, -5.4, 0.3], [0, -6.8], [8.4, -4.8, 0.3], [8.2, -2.4, 0.3], [0, -4.2], [-8.8, -3, 0.3]], true, 0.5), { col: lighten(col, 0.14), box: [-8.8, -6.8, 8.4, -2.4], kind: 'cyl', axis: 'x', tex: MAT.wool, ao: 0.5 });
  };
}

// ---- and what they hit people with: held at (0, 0), running up -y -----------------------------------------------

export function rollingPin(ctx, K) {
  const C = K.pal;
  for (const [y0, y1, w] of [[3.4, -2, 1.1], [-18, -22, 1.1]]) paint(ctx, K, rrect(-w, y1, w * 2, y0 - y1, w), { col: C.woolRed, box: [-w, y1, w, y0], kind: 'cyl', axis: 'y', tex: MAT.wood, ao: 0.5 });
  paint(ctx, K, rrect(-2.7, -18.4, 5.4, 16, 2), { col: '#c9a273', box: [-2.7, -18.4, 2.7, -2.4], kind: 'cyl', axis: 'y', tex: MAT.wood, ao: 0.6, detail: (c) => { c.fillStyle = rgba('#efe6d2', 0.5); for (let i = 0; i < 6; i++) { c.beginPath(); c.ellipse(-2 + ((i * 1.7) % 4), -4 - i * 2.3, 1, 0.7, i, 0, TAU); c.fill(); } } }); // flour
}
export function umbrella(ctx, K) {
  const C = K.pal;
  const H = new Path2D(); H.moveTo(0, -1); H.lineTo(0, 4); H.quadraticCurveTo(0, 8, 3, 7.6); H.quadraticCurveTo(5.2, 7, 4.6, 4.6);
  strand(ctx, K, H, C.wood, 1.7, { dark: C.woodDark });
  paint(ctx, K, spline([[-1.2, -1.6, 0.3], [-3.2, -6], [-2.6, -14], [-0.7, -21.4], [0, -24.6, 0.3], [0.7, -21.4], [2.8, -13.6], [3, -6], [1.2, -1.6, 0.3]], true, 0.5), {
    col: '#35404e', box: [-3.3, -24.6, 3.1, -1.6], kind: 'cyl', axis: 'y', tex: MAT.linen, ao: 0.6,
    detail: (c) => { fold(c, K, [[-1.4, -3], [-1.2, -12], [0, -22]], 0.4, 0.6); fold(c, K, [[1.2, -3], [1, -12], [0, -22]], 0.4, 0.6); c.fillStyle = C.leatherDark; c.fillRect(-4, -8, 8, 1.3); },
  });
}
export function fryingPan(ctx, K) {
  const C = K.pal;
  paint(ctx, K, rrect(-1, -12, 2, 15.4, 0.9), { col: C.ironDark, box: [-1, -12, 1, 3.4], kind: 'cyl', axis: 'y', tex: MAT.iron, ao: 0.5 });
  paint(ctx, K, ellipse(0, -17.4, 5.4, 6.6), {
    col: C.ironDark, box: [-5.4, -24, 5.4, -10.8], kind: 'ball', tex: MAT.iron, gloss: 0.6, ao: 0.6, light: 1.3,
    detail: (c) => { c.strokeStyle = rgba(lighten(C.iron, 0.3), 0.7); c.lineWidth = 0.6; c.beginPath(); c.ellipse(0, -17.4, 4.3, 5.4, 0, 0, TAU); c.stroke(); c.globalAlpha = 0.6; c.fillStyle = pattern(c, 'rust', 0.1, 4, 4); c.fillRect(-6, -25, 12, 15); c.globalAlpha = 1; c.fillStyle = '#efe6d0'; c.beginPath(); c.ellipse(1, -16.6, 2.2, 1.9, 0.3, 0, TAU); c.fill(); c.fillStyle = '#e2a93a'; c.beginPath(); c.arc(1.2, -16.6, 0.95, 0, TAU); c.fill(); }, // breakfast
  });
}
export function poker(ctx, K) {
  const C = K.pal;
  const S = new Path2D(); S.moveTo(0, 2.6); S.lineTo(0, -21); S.moveTo(0, -16.6); S.quadraticCurveTo(-4.4, -17, -4.2, -21);
  strand(ctx, K, S, C.iron, 1.5, { dark: C.ironDark, light: lighten(C.iron, 0.2) });
  paint(ctx, K, ellipse(0, 3.8, 1.8, 1.8), { col: C.brass, box: [-1.8, 2, 1.8, 5.6], kind: 'ball', gloss: 1, ao: 0.5, light: 1.3 });
  glow(ctx, 0, -20.4, 4.6, '#ff7a2a', 0.75, 'source-over'); // it was in somebody's fire quite recently
}

// ---- people with a trade -----------------------------------------------------------------------------------------

/** The slinger's hat: a flowerpot, and what is left of what was in it. */
export function flowerpot(ctx, K, p) {
  const C = K.pal;
  hatShadow(ctx, K);
  const s = p.sway || 0;
  const stem = new Path2D(); stem.moveTo(1, -15); stem.bezierCurveTo(2, -21, 6, -23, 9 + s, -20); stem.moveTo(0, -15); stem.quadraticCurveTo(-1, -19, -4 + s, -20);
  strand(ctx, K, stem, '#7c7a45', 0.9, { dark: '#4b4a2c' });
  paint(ctx, K, ellipse(10 + s, -18.4, 2.4, 1.9, 0.5), { col: '#a8503f', box: [7 + s, -20.6, 12.6 + s, -16.4], kind: 'ball', tex: MAT.linen, ao: 0.5 });
  const clay = '#b9683f';
  paint(ctx, K, poly([[-5.6, -15], [5.8, -15], [8.4, -7], [-8.2, -7]]), { col: clay, box: [-8.2, -15, 8.4, -7], kind: 'cyl', axis: 'y', tex: MAT.stone, ao: 0.5, light: 1.2, detail: (c) => { c.globalAlpha = 0.6; c.fillStyle = pattern(c, 'lichen', 0.1, 6, 2); c.fillRect(-9, -16, 18, 10); c.globalAlpha = 1; c.strokeStyle = rgba(K.light.shadowCol, 0.8); c.lineWidth = 0.5; c.beginPath(); c.moveTo(3, -15); c.lineTo(2, -11.6); c.lineTo(4, -9.4); c.lineTo(3.4, -7); c.stroke(); } });
  paint(ctx, K, rrect(-9.4, -7.6, 19, 3.9, 0.8), { col: lighten(clay, 0.06), box: [-9.4, -7.6, 9.6, -3.7], kind: 'cyl', axis: 'y', tex: MAT.stone, ao: 0.5, light: 1.2 });
}

/** A sock with a doorknob in the toe of it, from the hand at (0, 0), hanging or flying along -y. `full`: the knob is still in it. */
export const sock = (full = true) => (ctx, K) => {
  const C = K.pal;
  const P = spline([[-1.5, 2, 0.3], [-1.7, -5], [-1.9, -11], [-3.2, -14.4], [-5.8, -16.6], [-4.6, -19.4], [-0.4, -19.2], [1.7, -16], [1.8, -8], [1.5, 2, 0.3]], true, 0.6);
  paint(ctx, K, P, { col: '#8f3f36', box: [-6, -19.6, 2, 2], kind: 'cyl', axis: 'y', tex: MAT.wool, ao: 0.6, detail: (c) => { c.strokeStyle = rgba(C.linen, 0.9); c.lineWidth = 1.4; for (let y = 0; y > -14; y -= 3.4) { c.beginPath(); c.moveTo(-3, y); c.lineTo(3, y - 0.4); c.stroke(); } } });
  if (full) paint(ctx, K, ellipse(-2.2, -17, 3, 2.7), { col: '#8f3f36', box: [-5.2, -19.7, 0.8, -14.3], kind: 'ball', tex: MAT.wool, ao: 0.6, over: (c) => { c.fillStyle = rgba(C.brass, 0.9); c.beginPath(); c.arc(-3, -17.6, 1, 0, TAU); c.fill(); } }); // it is coming through the toe
};
/** A string of spare doorknobs, worn across. In the trunk's frame. */
export function knobs(ctx, K) {
  const C = K.pal;
  const S = new Path2D(); S.moveTo(-5.4, -13); S.quadraticCurveTo(-2, -4, 7.4, -1);
  strand(ctx, K, S, C.leather, 1.2, { dark: C.leatherDark });
  for (const [x, y, col] of [[-4.2, -9.4, C.brass], [-1.6, -6, '#d9d3c4'], [2, -3.4, C.brass], [5.8, -1.6, C.iron]]) paint(ctx, K, ellipse(x, y, 1.9, 1.9), { col, box: [x - 1.9, y - 1.9, x + 1.9, y + 1.9], kind: 'ball', gloss: 1, ao: 0.5, light: 1.35 });
}

/** A breath of steam. */
export const steam = (ctx, x, y, r, a) => glow(ctx, x, y, r, '#f4eee4', a, 'source-over');

/** The tea gob's cap, gathered, with a frill. */
export function mobCap(ctx, K) {
  const C = K.pal;
  hatShadow(ctx, K);
  paint(ctx, K, spline([[-7.6, -4.4, 0.3], [-9.6, -9.4], [-5, -14], [1, -15], [7.4, -13], [10, -8], [8, -3.6, 0.3]], true, 0.6), { col: '#e4dcc6', box: [-9.8, -15, 10, -3.4], kind: 'ball', tex: MAT.linen, ao: 0.6, detail: (c) => { for (const x of [-6, -3, 0, 3, 6]) fold(c, K, [[x, -5], [x * 1.1, -9], [x * 0.5, -13.6]], 0.45, 0.5); } });
  const frill = []; for (let i = 0; i <= 14; i++) frill.push([-9.8 + i * 1.44, -2.6 + (i % 2 ? 1 : -0.6), 0.4]);
  paint(ctx, K, spline([...frill, [9.6, -5, 0.3], [0, -6.6], [-9.2, -5.4, 0.3]], true, 0.5), { col: '#efe8d6', box: [-10, -6.6, 10.6, -1.4], kind: 'cyl', axis: 'x', tex: MAT.linen, ao: 0.5 });
}
/** Her apron, starched. In the trunk's frame. */
export function apron(ctx, K, p) {
  const s = p.lean * 0.12 + (p.sway || 0);
  paint(ctx, K, spline([[-5.6, -10.4, 0.3], [-1, -11.4], [1.8, -9.4, 0.3], [2.6, -4], [3 + s, 4.6, 0.3], [-3 + s, 6, 0.3], [-8.4 + s, 4.4, 0.3], [-8.4, -3]], true, 0.5), { col: '#ddd6c2', box: [-8.8, -11.4, 3.6, 6.2], kind: 'cyl', axis: 'y', tex: MAT.linen, ao: 0.5, light: 1.2, detail: (c) => { fold(c, K, [[-3, -10], [-3.6, -2], [-3 + s, 6]], 0.4, 0.45); c.fillStyle = rgba('#8a5a34', 0.4); for (const [x, y, r] of [[-5, -2, 1.5], [-1, 2, 1.1], [-6, 3, 0.8]]) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); } } }); // tea
}
/** The urn, strapped on, a good deal wider than she is. In the trunk's frame, behind it. */
export function urn(ctx, K, p) {
  const C = K.pal;
  const hot = p.steam || 0;
  ctx.save(); ctx.translate(12.6, -8);
  for (const y of [-6, 5]) { const S = new Path2D(); S.moveTo(-16, y - 1); S.quadraticCurveTo(-8, y - 3, 0, y); strand(ctx, K, S, C.leather, 1.5, { dark: C.leatherDark }); }
  paint(ctx, K, rrect(-6.6, 12, 13.2, 3, 1), { col: C.ironDark, box: [-6.6, 12, 6.6, 15], kind: 'cyl', axis: 'y', tex: MAT.iron, ao: 0.5 });
  glow(ctx, 0, 13, 9, '#ff8a34', 0.55, 'source-over', 0.5);
  paint(ctx, K, spline([[-8, 12, 0.3], [-9.4, 2], [-8.6, -9], [-6, -13.6, 0.3], [6, -13.6, 0.3], [8.6, -9], [9.4, 2], [8, 12, 0.3]], true, 0.55), {
    col: '#b7a27c', box: [-9.6, -13.8, 9.6, 12.2], kind: 'cyl', axis: 'y', tex: MAT.tin, gloss: 1.1, ao: 0.6, light: 1.35,
    detail: (c) => { for (const y of [-9.6, 8.6]) { c.fillStyle = rgba(C.brass, 0.95); c.fillRect(-10, y, 20, 1.8); } c.globalAlpha = 0.55; c.fillStyle = pattern(c, 'rust', 0.12, 3, 5); c.fillRect(-10, -14, 20, 27); c.globalAlpha = 1; c.fillStyle = rgba(K.light.shadowCol, 0.4); c.beginPath(); c.ellipse(3, -2, 2.6, 3.4, 0.3, 0, TAU); c.fill(); },
  });
  paint(ctx, K, spline([[-7, -13.2, 0.3], [-4, -16.6], [0, -17.4], [4, -16.6], [7, -13.2, 0.3]], true, 0.6), { col: '#b7a27c', box: [-7, -17.5, 7, -13], kind: 'ball', tex: MAT.tin, gloss: 1, ao: 0.5, light: 1.3 });
  paint(ctx, K, ellipse(0, -18.6, 1.7, 1.5), { col: C.woodDark, box: [-1.7, -20.1, 1.7, -17.1], kind: 'ball', ao: 0.5 });
  const T = new Path2D(); T.moveTo(8.6, 7); T.lineTo(12.4, 7); T.lineTo(12.4, 10); strand(ctx, K, T, C.brass, 1.7, { dark: darken(C.brass, 0.4) });
  for (const [x, y, r] of [[1, -23, 4], [3.4, -28, 5.4], [1.4, -34, 6.4 * (0.6 + hot)]]) steam(ctx, x, y, r, 0.4 + hot * 0.4);
  ctx.restore();
}
/** A cup and saucer, held level whatever the arm is doing. */
export function cup(ctx, K) {
  const china = '#dfe3df';
  paint(ctx, K, ellipse(-1, 0.6, 5, 1.5), { col: china, box: [-6, -0.9, 4, 2.1], kind: 'cyl', axis: 'x', gloss: 0.8, ao: 0.5, light: 1.3 });
  const H = new Path2D(); H.arc(2.8, -2.6, 1.7, -1.5, 1.7); strand(ctx, K, H, china, 0.8, { dark: darken(china, 0.4) });
  paint(ctx, K, spline([[-4.4, -5.2, 0.3], [2.6, -5.2, 0.3], [1.8, -1.6], [0, 0, 0.3], [-2, 0, 0.3], [-3.7, -1.6]], true, 0.6), { col: china, box: [-4.4, -5.2, 2.6, 0], kind: 'cyl', axis: 'y', gloss: 1, ao: 0.5, light: 1.35, detail: (c) => { c.strokeStyle = rgba('#3f6a8c', 0.85); c.lineWidth = 0.7; c.beginPath(); c.moveTo(-5, -4); c.lineTo(3, -4); c.stroke(); } });
  steam(ctx, -1, -8, 2.4, 0.45); steam(ctx, 0.4, -11.4, 3, 0.35);
}
export function ladle(ctx, K) {
  const C = K.pal;
  paint(ctx, K, rrect(-0.8, -15, 1.6, 18, 0.8), { col: C.tin, box: [-0.8, -15, 0.8, 3], kind: 'cyl', axis: 'y', tex: MAT.tin, gloss: 0.8, ao: 0.4 });
  paint(ctx, K, spline([[-0.6, -14, 0.3], [-5.4, -14.8, 0.3], [-5.2, -18], [-2.4, -19.4], [0.6, -17.6]], true, 0.6), { col: C.tin, box: [-5.5, -19.4, 0.8, -14], kind: 'ball', tex: MAT.tin, gloss: 1, ao: 0.6, light: 1.3 });
}

/** The tallyman: an eyeshade, a pencil behind the ear, and somebody else's spectacles. */
export function eyeshade(ctx, K) {
  const C = K.pal;
  hatShadow(ctx, K, -3.4);
  const hair = mix(C.woodDark, C.stoneDark, 0.4); // two strands, combed across
  ctx.save(); ctx.strokeStyle = hair; ctx.lineWidth = 0.6; ctx.lineCap = 'round'; for (const d of [0, 1.3, 2.6]) { ctx.beginPath(); ctx.moveTo(6 - d * 0.4, -5.6 - d * 0.6); ctx.quadraticCurveTo(0, -10.2 - d * 0.2, -5, -7.4 - d * 0.5); ctx.stroke(); } ctx.restore();
  paint(ctx, K, spline([[-8.6, -4.8, 0.3], [0, -6.6], [8, -4.4, 0.3], [8, -2.6, 0.3], [0, -4.6], [-8.6, -2.8, 0.3]], true, 0.5), { col: C.leatherDark, box: [-8.6, -6.6, 8, -2.6], kind: 'cyl', axis: 'x', tex: MAT.leather, ao: 0.5 });
  paint(ctx, K, spline([[-5, -4.8, 0.3], [-10, -4.6], [-15.6, -1.6], [-14.6, -0.6], [-9.6, -2.6], [-4.6, -2.8, 0.3]], true, 0.55), { col: '#3d8a6c', box: [-15.7, -4.9, -4.6, -0.6], kind: 'cyl', axis: 'x', gloss: 1, ao: 0.4, light: 1.4 });
  frame(ctx, [5.4, -4.6], -72, () => { paint(ctx, K, rrect(-0.8, -9, 1.6, 12, 0.3), { col: '#d8a83a', box: [-0.8, -9, 0.8, 3], kind: 'cyl', axis: 'y', tex: MAT.wood, ao: 0.4 }); paint(ctx, K, poly([[-0.8, -9], [0.8, -9], [0, -11.4]]), { col: C.bone, box: [-0.8, -11.4, 0.8, -9], kind: 'cyl', axis: 'y', ao: 0.3 }); });
}
export function pinceNez(ctx, K) {
  ctx.save();
  ctx.fillStyle = rgba('#dff0ff', 0.3); ctx.beginPath(); ctx.arc(-5, -1.5, 2.2, 0, TAU); ctx.fill();
  ctx.strokeStyle = mix(K.pal.brass, K.light.shadowCol, 0.1); ctx.lineWidth = 0.6; ctx.stroke();
  ctx.strokeStyle = rgba('#ffffff', 0.9); ctx.lineWidth = 0.4; ctx.beginPath(); ctx.arc(-5, -1.5, 1.6, 3.3, 4.7); ctx.stroke();
  ctx.restore();
}
/** A hand brush, for getting it out of the corners. */
export function brush(ctx, K) {
  const C = K.pal;
  paint(ctx, K, rrect(-1.2, -7, 2.4, 10, 1.1), { col: C.woolRed, box: [-1.2, -7, 1.2, 3], kind: 'cyl', axis: 'y', tex: MAT.wood, ao: 0.5 });
  paint(ctx, K, rrect(-1.6, -17, 3.2, 10.6, 1), { col: C.woolRed, box: [-1.6, -17, 1.6, -6.4], kind: 'cyl', axis: 'y', tex: MAT.wood, ao: 0.5 });
  ctx.save(); ctx.strokeStyle = mix(C.woodDark, K.light.shadowCol, 0.25); ctx.lineWidth = 0.6; ctx.beginPath(); for (let y = -16.6; y < -7; y += 0.8) { ctx.moveTo(-1.4, y); ctx.lineTo(-5 - Math.sin(y * 5) * 0.5, y + 0.3); } ctx.stroke(); ctx.restore();
}
/** A pillowcase, over the far shoulder. In the trunk's frame, behind it. `full`: with what it has found so far in it. */
export const pillowcase = (full) => (ctx, K, p) => {
  const C = K.pal;
  ctx.save(); ctx.translate(3, -13); ctx.rotate(p.swing || 0);
  const P = full ? spline([[-2, -1, 0.3], [4, -4], [12, -3], [20, 3], [23.4, 12], [20, 20.6, 0.35], [8, 21.6, 0.35], [3.4, 13], [1.6, 5]], true, 0.6) : spline([[-2, -1, 0.3], [4, -3.6], [9, -1.4], [11.6, 6], [12.4, 17, 0.3], [5.4, 18.4, 0.3], [4.4, 9], [2.6, 3.6]], true, 0.6);
  const box = full ? [-2, -4.2, 23.6, 21.8] : [-2, -3.8, 12.5, 18.6];
  if (full) { // a bent fork, and the spout of a watering can
    paint(ctx, K, rrect(4.4, -14, 1.6, 13, 0.7), { col: C.tin, box: [4.4, -14, 6, -1], kind: 'cyl', axis: 'y', gloss: 1, ao: 0.4 }); for (const x of [2.8, 4.8, 6.8]) paint(ctx, K, rrect(x - 0.4, -18.4, 0.9, 5, 0.4), { col: C.tin, box: [x - 0.4, -18.4, x + 0.5, -13.4], kind: 'cyl', axis: 'y', gloss: 1, ao: 0.3 });
    const S = new Path2D(); S.moveTo(10, -2); S.lineTo(16, -11); strand(ctx, K, S, C.copper, 1.9, { dark: darken(C.copper, 0.4) }); paint(ctx, K, ellipse(16.4, -11.8, 2.4, 1.3, -0.9), { col: C.copper, box: [13.8, -14, 19, -9.6], kind: 'ball', gloss: 0.8, ao: 0.4 });
  }
  paint(ctx, K, P, {
    col: '#d6cdb8', box, kind: full ? 'ball' : 'cyl', axis: 'y', tex: MAT.linen, texUnit: 1.4, ao: 0.6,
    detail: (c) => {
      c.strokeStyle = rgba('#6c86a8', 0.65); c.lineWidth = 0.9; for (let i = -1; i < 9; i++) { c.beginPath(); c.moveTo(i * 3 + 2, -6); c.quadraticCurveTo(i * 3.6 + (full ? 3 : 1), 8, i * 3 + (full ? 4 : 2), 24); c.stroke(); } // ticking
      for (const l of full ? [[[3, -2], [9, 6], [9, 18]], [[8, -2], [16, 6], [17, 18]]] : [[[2, -1], [6, 6], [7, 17]]]) fold(c, K, l, 0.8, 0.5);
      c.globalAlpha = 0.55; c.fillStyle = pattern(c, 'grime', 0.16, 7, 3); c.fillRect(-3, -6, 28, 30); c.globalAlpha = 1;
    },
  });
  ctx.restore();
};
/** Sleeve garters and a waistcoat: he works in an office. In the trunk's frame. */
export function waistcoat(ctx, K, p) {
  const s = p.lean * 0.1;
  paint(ctx, K, spline([[-5.8, -12.4, 0.3], [-1, -11.4, 0.3], [1.4, -6], [1.6 + s, 0.8, 0.3], [-3 + s, 2.8, 0.3], [-8.6, 0.6, 0.3], [-8.2, -7]], true, 0.5), { col: '#4c3f57', box: [-8.8, -12.4, 1.8, 2.8], kind: 'cyl', axis: 'y', tex: MAT.wool, ao: 0.6, detail: (c) => { for (const y of [-9, -5.6, -2.2]) { c.fillStyle = K.pal.brass; c.beginPath(); c.arc(-6.4, y, 0.7, 0, TAU); c.fill(); } c.strokeStyle = K.pal.brass; c.lineWidth = 0.5; c.beginPath(); c.moveTo(-6, -4); c.quadraticCurveTo(-3, -1.4, 0.4, -4); c.stroke(); } });
}

// ---- the one who goes underneath ----------------------------------------------------------------------------------------

/** A pudding basin with a candle stuck to the front of it: how he sees where he is going. */
export function candleHat(ctx, K) {
  hatShadow(ctx, K);
  paint(ctx, K, spline([[-8.4, -3.4, 0.3], [-7.4, -9], [-2.6, -12.4], [3, -12.4], [7.4, -9], [8.2, -3, 0.3]], true, 0.6), {
    col: '#e9e0cb', box: [-8.5, -12.6, 8.3, -3], kind: 'ball', tex: MAT.tin, gloss: 0.5, ao: 0.6, light: 1.15,
    detail: (c) => { c.strokeStyle = '#4b76a8'; c.lineWidth = 1.1; for (const y of [-5.6, -7.4]) { c.beginPath(); c.moveTo(-9, y - 0.4); c.quadraticCurveTo(0, y + 0.8, 9, y); c.stroke(); } c.globalAlpha = 0.7; c.fillStyle = pattern(c, 'grime', 0.12, 9, 3); c.fillRect(-9, -13, 18, 11); },
  });
  paint(ctx, K, rrect(-9.6, -4.8, 18.8, 2.1, 1), { col: '#e9e0cb', box: [-9.6, -4.8, 9.2, -2.7], kind: 'cyl', axis: 'x', tex: MAT.tin, gloss: 0.4, ao: 0.4 });
  paint(ctx, K, rrect(-8.6, -14, 3, 7.4, 0.8), { col: '#f3ead0', box: [-8.6, -14, -5.6, -6.6], kind: 'cyl', axis: 'y', tex: MAT.linen, ao: 0.4, light: 1.2 });
  paint(ctx, K, ellipse(-6.8, -7, 2.6, 1.2), { col: '#efe4c4', box: [-9.4, -8.2, -4.2, -5.8], kind: 'ball', ao: 0.3 }); // it has run
  glow(ctx, -7.1, -16.4, 11, '#ffb84a', 0.6, 'source-over');
  ctx.fillStyle = '#ffdf7a'; ctx.beginPath(); ctx.moveTo(-7.1, -20.6); ctx.quadraticCurveTo(-5.2, -16.4, -7.1, -14.2); ctx.quadraticCurveTo(-9, -16.4, -7.1, -20.6); ctx.fill();
  ctx.fillStyle = '#fff8dc'; ctx.beginPath(); ctx.ellipse(-7.1, -15.7, 0.7, 1.3, 0, 0, TAU); ctx.fill();
}
/** The bottoms of two bottles, on a strap. */
export function bottleEyes(ctx, K) {
  ctx.save(); ctx.strokeStyle = K.pal.leatherDark; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-3, -2.4); ctx.quadraticCurveTo(3, -3.4, 7.8, -1.6); ctx.stroke(); ctx.restore();
  for (const [x, r] of [[-7.4, 2], [-3.9, 2.7]]) {
    paint(ctx, K, ellipse(x, -1.9, r + 0.6, r + 0.8), { col: K.pal.brass, box: [x - r - 0.6, -1.9 - r - 0.8, x + r + 0.6, -1.9 + r + 0.8], kind: 'ball', gloss: 0.8, ao: 0.4 });
    paint(ctx, K, ellipse(x, -1.9, r - 0.2, r), { col: '#5f9a6c', box: [x - r, -1.9 - r, x + r, -1.9 + r], kind: 'ball', gloss: 1, ao: 0.5, cast: false, over: (c) => { c.strokeStyle = rgba('#d9ffd8', 0.7); c.lineWidth = 0.4; c.beginPath(); c.arc(x, -1.9, r * 0.5, 0, TAU); c.stroke(); } });
  }
}
/** A pick, held low on the handle at (0, 0), running up -y. */
export function pickaxe(ctx, K) {
  const C = K.pal;
  paint(ctx, K, rrect(-1.1, -25, 2.2, 29, 1), { col: C.wood, box: [-1.1, -25, 1.1, 4], kind: 'cyl', axis: 'y', tex: MAT.wood, ao: 0.5 });
  paint(ctx, K, spline([[-13, -18.6, 0.2], [-6.4, -24.6], [0, -26.2], [6.4, -24.6], [12, -18, 0.2], [5.6, -21.6], [0, -22.4], [-6, -21.4]], true, 0.6), { col: C.iron, box: [-13, -26.2, 12, -18], kind: 'cyl', axis: 'x', tex: MAT.iron, gloss: 0.7, ao: 0.5, light: 1.2, detail: (c) => { c.globalAlpha = 0.6; c.fillStyle = pattern(c, 'rust', 0.1, 2, 6); c.fillRect(-5, -27, 10, 8); } });
}
/** A coil of rope and a shovelful of somewhere else, on his back. */
export function coil(ctx, K) {
  for (const [r, y] of [[5.4, -8], [5, -6.4], [5.2, -4.8]]) { ctx.save(); ctx.translate(7.4, y); ctx.scale(0.62, 1); const P = new Path2D(); P.arc(0, 0, r, 0, TAU); strand(ctx, K, P, '#b49765', 1.7, { dark: '#7d6440', light: '#d8bd8a' }); ctx.restore(); }
}
