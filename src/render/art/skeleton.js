// The Risen: a cut-out skeleton built from separate bones and posed by a small table of joint angles.
//
// It faces LEFT with its feet on (0, 0) and stands about 60 units tall (60 px in play). Every bone is a part
// painted in its own frame, so a pose is nothing but angles, baked into a sprite (enemies.js).
//
// Angles are degrees. For limbs, 0 hangs straight down and positive swings FORWARD (toward the way it faces);
// for the spine, 0 is upright and positive leans forward.

import { rng } from './rand.js';
import { rgba, mix, darken } from './color.js';
import { MAT, pattern } from './tex.js';
import { paint, strand, spline, poly, ellipse, rrect, fold } from './paint.js';

const RAD = Math.PI / 180;
const down = (a, len) => [-Math.sin(a * RAD) * len, Math.cos(a * RAD) * len];
const up = (a, len) => [-Math.sin(a * RAD) * len, -Math.cos(a * RAD) * len];
const add = (p, q) => [p[0] + q[0], p[1] + q[1]];

/** Proportions, in units: a little over six heads tall, with joints big enough to read at 60 px. */
export const BONES = { femur: 12.8, tibia: 11.8, humerus: 10.4, forearm: 9.4, lumbar: 5.0, chest: 13.4, neck: 2.4, skull: 5.5 };

/** A draw call in a frame at (x, y) turned by `a` degrees. */
function frame(ctx, p, a, fn) {
  ctx.save();
  ctx.translate(p[0], p[1]);
  ctx.rotate(a * RAD);
  fn();
  ctx.restore();
}

// ---- the parts -------------------------------------------------------------------------------------------------

/** A long bone lying along +y from its joint at (0, 0): a shaft, waisted, with a knuckle at each end. */
function longBone(ctx, K, len, o = {}) {
  const C = K.pal;
  const w = o.w || 2.2; // shaft
  const a = o.a || w * 0.86; // half width of the near end
  const b = o.b || w * 0.9; // half width of the far end
  const s = w / 2;
  const P = new Path2D();
  P.moveTo(0, -a * 0.75);
  P.bezierCurveTo(-a * 1.25, -a * 0.8, -a * 1.3, a * 0.9, -s, len * 0.24);
  P.lineTo(-s * 0.86, len * 0.62);
  P.bezierCurveTo(-s, len * 0.8, -b * 1.35, len - b * 1.1, -b * 1.05, len - b * 0.05);
  P.bezierCurveTo(-b * 1.0, len + b * 0.75, -b * 0.15, len + b * 0.8, 0, len + b * 0.28);
  P.bezierCurveTo(b * 0.15, len + b * 0.8, b * 1.0, len + b * 0.75, b * 1.05, len - b * 0.05);
  P.bezierCurveTo(b * 1.35, len - b * 1.1, s, len * 0.8, s * 0.86, len * 0.62);
  P.lineTo(s, len * 0.24);
  P.bezierCurveTo(a * 1.3, a * 0.9, a * 1.25, -a * 0.8, 0, -a * 0.75);
  P.closePath();
  paint(ctx, K, P, {
    col: o.col || C.bone, box: [-Math.max(a, b) * 1.3, -a, Math.max(a, b) * 1.3, len + b], kind: 'cyl', axis: 'y', tex: MAT.bone, far: o.far, ao: 0.75, tx: o.seed || 0,
    detail: (c) => {
      // stained toward the joints, as old bone is
      const g = c.createLinearGradient(0, 0, 0, len);
      g.addColorStop(0, rgba(C.boneDark, 0.55)); g.addColorStop(0.22, rgba(C.boneDark, 0)); g.addColorStop(0.78, rgba(C.boneDark, 0)); g.addColorStop(1, rgba(C.boneDark, 0.6));
      c.fillStyle = g; c.fillRect(-4, -3, 8, len + 6);
      if (o.split) { // two bones side by side: the gap between them
        c.strokeStyle = rgba(K.light.shadowCol, 0.85); c.lineWidth = w * 0.24; c.lineCap = 'round';
        c.beginPath(); c.moveTo(0.1, len * 0.14); c.quadraticCurveTo(-w * 0.14, len * 0.5, 0.1, len * 0.84); c.stroke();
      }
    },
  });
}

/** A hand at the wrist (0, 0), fingers along +y: open and splayed, or closed round something. */
function hand(ctx, K, o = {}) {
  const C = K.pal;
  const col = o.far ? mix(C.bone, K.light.farCol, 0.3) : C.bone;
  const palm = spline([[-1.1, 0], [-1.3, 1.5], [-0.9, 2.5], [0.9, 2.5], [1.3, 1.4], [1.0, 0]], true, 0.6);
  paint(ctx, K, palm, { col: C.bone, box: [-1.4, 0, 1.4, 2.6], kind: 'cyl', axis: 'y', tex: MAT.bone, far: o.far, ao: 0.7 });
  if (o.fist) return;
  const dark = mix(col, K.light.shadowCol, 0.55);
  [[-1.0, -16], [-0.35, -5], [0.35, 5], [1.0, 16]].forEach(([x, a], i) => {
    ctx.save();
    ctx.translate(x, 2.3);
    ctx.rotate((a + (o.splay || 0) * (i - 1.5) * 4) * RAD);
    const len = 2.6 + (i === 1 || i === 2 ? 0.5 : 0);
    const P = new Path2D(); P.moveTo(0, 0); P.lineTo(0.1, len * 0.52); P.lineTo(o.curl ? -0.5 : 0, len);
    strand(ctx, K, P, col, 0.62, { dark, light: mix(col, K.light.keyCol, 0.3) });
    ctx.restore();
  });
  ctx.save(); // thumb
  ctx.translate(-1.2, 0.8); ctx.rotate(-58 * RAD);
  const T = new Path2D(); T.moveTo(0, 0); T.lineTo(0, 2.1);
  strand(ctx, K, T, col, 0.66, { dark });
  ctx.restore();
}

/** Finger bones wrapped round a haft that runs along the frame's y axis through (0, 0). */
function grip(ctx, K, w, far) {
  const C = K.pal;
  const col = far ? mix(C.bone, K.light.farCol, 0.3) : C.bone;
  for (let i = 0; i < 3; i++) {
    const y = -1.3 + i * 1.3;
    const P = new Path2D(); P.moveTo(-w * 0.6, y + 0.3); P.quadraticCurveTo(0, y - 0.35, w * 0.6, y + 0.25);
    strand(ctx, K, P, col, 0.7, { dark: mix(col, K.light.shadowCol, 0.5), light: mix(col, K.light.keyCol, 0.3) });
  }
}

/** A foot at the ankle (0, 0), toes toward -x. */
function foot(ctx, K, o = {}) {
  const C = K.pal;
  const P = spline([[1.5, 1.3, 0.3], [1.0, -0.6], [-0.7, -1.0], [-3.4, 0.3], [-5.7, 1.3, 0.3], [-5.5, 2.1, 0.3], [0.9, 2.1, 0.3]], true, 0.6);
  paint(ctx, K, P, {
    col: C.bone, box: [-5.8, -1.1, 1.6, 2.2], kind: 'cyl', axis: 'x', tex: MAT.bone, far: o.far, ao: 0.7,
    detail: (c) => { c.strokeStyle = rgba(K.light.shadowCol, 0.7); c.lineWidth = 0.28; c.beginPath(); for (const x of [-4.6, -3.7, -2.8]) { c.moveTo(x, 2.1); c.lineTo(x + 1.3, 0.1); } c.stroke(); },
  });
}

/** The pelvis about its centre (0, 0): the hip bone flaring up to its crest, with the hole below the socket. */
function pelvis(ctx, K, o = {}) {
  const C = K.pal;
  const far = spline([[5.2, -3.4], [1.4, -4.7], [-0.6, -1.6], [1.6, 2.2], [5.0, 0.8]], true, 0.6);
  paint(ctx, K, far, { col: C.boneOld, box: [-0.7, -4.8, 5.3, 2.3], kind: 'soft', tex: MAT.bone, far: 1, ao: 0.6 });
  // the sacrum: the wedge at the back, between the two hip bones
  const sac = spline([[3.9, -3.3], [5.0, -0.6], [4.2, 2.4], [3.0, 0.6]], true, 0.6);
  paint(ctx, K, sac, { col: C.boneOld, box: [3, -3.4, 5.1, 2.5], kind: 'soft', tex: MAT.bone, far: 0.5, ao: 0.6 });
  const P = spline([[3.9, -3.9], [0.4, -4.6], [-3.0, -4.3], [-4.7, -2.7, 0.4], [-3.7, -0.9], [-4.2, 1.7], [-2.5, 3.6], [0.2, 4.0], [1.9, 2.6], [2.5, 0.3], [4.1, -1.3]], true, 0.6);
  const hole = ellipse(-1.75, 2.15, 0.95, 1.15, 0.5);
  paint(ctx, K, P, {
    col: C.bone, box: [-4.8, -4.7, 4.2, 4.1], kind: 'soft', tex: MAT.bone, ao: 0.8,
    detail: (c) => { // the dish of the wing, and the socket the thigh bone sits in
      c.fillStyle = rgba(C.boneDark, 0.5); c.beginPath(); c.ellipse(0.0, -2.0, 2.6, 1.5, -0.2, 0, Math.PI * 2); c.fill();
      c.fillStyle = rgba(K.light.shadowCol, 0.5); c.beginPath(); c.ellipse(0.3, 0.9, 1.7, 1.7, 0, 0, Math.PI * 2); c.fill();
    },
    over: (c) => {
      c.strokeStyle = rgba(K.light.keyCol, 0.6); c.lineWidth = 0.34; c.beginPath(); c.moveTo(-4.4, -2.9); c.quadraticCurveTo(-2.6, -4.5, 3.6, -3.9); c.stroke(); // the crest catches the light
      c.fillStyle = mix(K.light.shadowCol, '#000000', 0.35); c.fill(hole);
      c.strokeStyle = rgba(K.light.keyCol, 0.5); c.lineWidth = 0.25; c.beginPath(); c.ellipse(-1.75, 2.15, 0.95, 1.15, 0.5, 0.4, 2.6); c.stroke();
    },
  });
}

/** A run of vertebrae from p to q. */
function spine(ctx, K, p, q, n, w, far) {
  const C = K.pal;
  const ang = Math.atan2(q[1] - p[1], q[0] - p[0]);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    ctx.save();
    ctx.translate(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t);
    ctx.rotate(ang);
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]) / n;
    const P = rrect(-len * 0.4, -w / 2, len * 0.8, w, len * 0.22);
    paint(ctx, K, P, { col: C.boneOld, box: [-len * 0.4, -w / 2, len * 0.4, w / 2], kind: 'cyl', axis: 'x', tex: MAT.bone, far, ao: 0.8, cast: false });
    ctx.restore();
  }
}

/** The rib cage about its centre (0, 0), breastbone toward -x, spine toward +x. */
function ribcage(ctx, K, o = {}) {
  const C = K.pal;
  // narrow at the neck, widest low down, and open underneath in an arch that rises to the breastbone
  const cage = spline([[1.2, -6.9], [-1.9, -6.5], [-4.0, -4.3], [-5.2, -0.9], [-5.0, 2.2], [-4.2, 3.6, 0.3], [-2.6, 4.6], [-0.6, 6.0], [1.9, 6.6], [3.6, 5.0], [4.6, 1.0], [4.0, -3.9]], true, 0.6);
  // the hollow first: what you see between the ribs
  ctx.save();
  ctx.fillStyle = mix(K.light.shadowCol, '#000000', 0.5);
  ctx.fill(cage);
  ctx.clip(cage);
  ctx.lineCap = 'round';
  for (let i = 0; i < 7; i++) { // far ribs, dim, slanting the other way
    const y = -5.0 + i * 1.75;
    ctx.strokeStyle = rgba(mix(C.boneOld, K.light.shadowCol, 0.66), 0.9); ctx.lineWidth = 0.7;
    ctx.beginPath(); ctx.moveTo(4.0, y + 0.4); ctx.quadraticCurveTo(0, y - 1.6, -4.6, y + 0.6); ctx.stroke();
  }
  ctx.restore();
  // near ribs: each a curved bar of bone from the spine round to the breastbone, lit along its upper edge
  const ribs = new Path2D();
  const shade = new Path2D();
  for (let i = 0; i < 9; i++) {
    const y = -6.0 + i * 1.5;
    const sx = 3.5 + Math.sin((i / 8) * Math.PI) * 0.9; // the back of the cage bows out
    const low = i >= 6;
    const fx = low ? -3.4 + (i - 6) * 1.7 : -4.5 - Math.sin((i / 6) * Math.PI) * 0.5;
    const fy = y + (low ? 2.7 - (i - 6) * 0.3 : 1.7 + i * 0.2);
    const mxx = (sx + fx) / 2 + 0.6;
    const myy = Math.max(y, fy) + 1.3 + i * 0.05;
    ribs.moveTo(sx, y); ribs.quadraticCurveTo(mxx, myy, fx, fy);
    shade.moveTo(sx, y + 0.4); shade.quadraticCurveTo(mxx, myy + 0.42, fx, fy + 0.4);
  }
  const body = new Path2D(cage);
  paint(ctx, K, body, {
    col: 'rgba(0,0,0,0)', box: [-5.4, -7, 4.7, 6.7], kind: 'ball', tex: [], ao: 0, shade: 0, light: 0, bounce: false, contour: false, rim: false, cast: !!o.cast,
    over: (c) => {
      c.lineCap = 'round';
      c.strokeStyle = mix(C.bone, K.light.shadowCol, 0.5); c.lineWidth = 0.96; c.stroke(shade);
      c.strokeStyle = C.bone; c.lineWidth = 0.86; c.stroke(ribs);
      c.strokeStyle = rgba(K.light.keyCol, 0.6); c.lineWidth = 0.24; c.translate(-0.1, -0.25); c.stroke(ribs); c.translate(0.1, 0.25);
      // breastbone: a flat blade down the front
      c.strokeStyle = mix(C.bone, K.light.shadowCol, 0.42); c.lineWidth = 1.9; c.beginPath(); c.moveTo(-3.6, -5.0); c.quadraticCurveTo(-5.3, -1.2, -4.5, 3.0); c.stroke();
      c.strokeStyle = C.bone; c.lineWidth = 1.35; c.beginPath(); c.moveTo(-3.7, -5.0); c.quadraticCurveTo(-5.4, -1.2, -4.6, 3.0); c.stroke();
      // the whole cage turns away from the light toward the spine
      const g = c.createLinearGradient(-5, -3, 4.6, 4);
      g.addColorStop(0, rgba(K.light.shadowCol, 0)); g.addColorStop(0.5, rgba(K.light.shadowCol, 0.1)); g.addColorStop(1, rgba(K.light.shadowCol, 0.58));
      c.globalCompositeOperation = 'source-atop'; c.fillStyle = g; c.fillRect(-6, -7, 11, 14);
    },
  });
  // the outline of the cage is what a contour and a rim light follow
  if (K.contour) { ctx.save(); ctx.strokeStyle = rgba(K.contour.col, K.contour.dark * 0.5); ctx.lineWidth = Math.max(K.contour.w, 0.25); ctx.stroke(cage); ctx.restore(); }
  if (K.light.rim) {
    ctx.save(); ctx.clip(cage); ctx.globalCompositeOperation = 'screen';
    const g = ctx.createLinearGradient(4.6, -3, 0, 1); g.addColorStop(0, rgba(K.light.rim.col, K.light.rim.amt * 0.8)); g.addColorStop(1, rgba(K.light.rim.col, 0));
    ctx.strokeStyle = g; ctx.lineWidth = 1.3; ctx.stroke(cage); ctx.restore();
  }
}

/**
 * The skull about the middle of its brain case (0, 0), facing -x and turned a little toward us.
 * `jaw`: degrees open; `asleep`: the eye is shut. Drawn from life rather than from a pirate flag: a brow, an eye socket with a rim, the
 * open pear of the nose, a cheekbone running back to the ear, and a lower jaw that hangs from a hinge.
 */
function skull(ctx, K, o = {}) {
  const C = K.pal;
  const r = rng(o.seed || 3);
  const deep = mix(K.light.shadowCol, '#000000', 0.62);
  const tooth = mix(C.bone, '#fffaf0', 0.5);
  // the lower jaw first: the cheekbone and the upper teeth overlap it
  ctx.save();
  ctx.translate(1.75, 2.0);
  ctx.rotate(-(o.jaw || 0) * RAD);
  const jawP = spline([
    [0.35, -0.6, 0.4], [0.95, 0.3], [0.5, 3.0, 0.5], // the back of it, down to the angle
    [-0.9, 3.95], [-3.6, 4.5], [-5.45, 4.75], [-6.2, 4.1], // along the bottom to the chin
    [-6.15, 3.0, 0.35], [-5.95, 2.45, 0.3], // up the front of the chin to the teeth
    [-3.2, 2.2, 0.3], [-2.1, 1.3], [-1.55, -0.3, 0.4], // the tooth line, and up to the hinge
  ], true, 0.6);
  paint(ctx, K, jawP, {
    col: C.boneOld, box: [-6.3, -0.7, 1.0, 4.8], kind: 'cyl', axis: 'x', tex: MAT.bone, ao: 0.8, tx: 9,
    detail: (c) => {
      // lower teeth: a paler band, cut into teeth
      c.fillStyle = rgba(tooth, 0.85);
      c.beginPath(); c.moveTo(-6.1, 2.4); c.lineTo(-3.1, 2.15); c.lineTo(-3.0, 3.0); c.lineTo(-6.0, 3.25); c.closePath(); c.fill();
      c.strokeStyle = rgba(deep, 0.8); c.lineWidth = 0.17; c.beginPath();
      for (let x = -5.6; x < -3.2; x += 0.56) { c.moveTo(x, 2.3); c.lineTo(x + 0.03, 3.15); }
      c.stroke();
      c.strokeStyle = rgba(C.boneDark, 0.9); c.lineWidth = 0.22; c.beginPath(); c.moveTo(-6.0, 3.3); c.lineTo(-3.0, 3.05); c.stroke();
      // the hollow where the jaw muscle sat
      c.fillStyle = rgba(C.boneDark, 0.45); c.beginPath(); c.ellipse(-0.3, 2.0, 0.9, 1.5, 0.3, 0, Math.PI * 2); c.fill();
    },
  });
  ctx.restore();
  // the skull proper
  const P = spline([
    [-4.75, -1.15, 0.35], // the brow
    [-4.45, -3.0], [-3.1, -4.6], [-0.5, -5.3], [2.4, -4.9], [4.5, -3.2], [5.3, -0.6], [4.8, 1.6], // forehead, crown, the back of the head
    [3.3, 2.9], [1.6, 2.6, 0.4], // the base of the skull, to behind the hinge
    [0.2, 2.85, 0.4], [-1.2, 3.7, 0.35], // under the cheekbone, forward to the back teeth
    [-2.6, 3.95, 0.3], [-4.4, 4.25, 0.3], // the upper tooth line
    [-4.85, 3.5, 0.35], [-5.05, 2.75, 0.3], // the front of the upper jaw, up to the nose
    [-4.6, 2.2, 0.3], [-5.15, 1.0, 0.3], // the notch of the nose, the tip of its bone
    [-4.5, -0.25, 0.35], // the dip between nose and brow
  ], true, 0.6);
  paint(ctx, K, P, {
    col: C.bone, box: [-5.3, -5.4, 5.4, 4.3], kind: 'ball', tex: MAT.bone, ao: 0.85, tx: o.seed || 0,
    detail: (c) => {
      // hollows: the temple behind the eye, and the dip under the cheekbone
      c.fillStyle = rgba(C.boneDark, 0.55);
      c.beginPath(); c.ellipse(0.9, 0.1, 2.3, 1.8, -0.25, 0, Math.PI * 2); c.fill();
      c.fillStyle = rgba(K.light.shadowCol, 0.45);
      c.beginPath(); c.ellipse(-1.0, 2.75, 1.7, 0.75, 0.08, 0, Math.PI * 2); c.fill();
      // upper teeth: a paler band
      c.fillStyle = rgba(tooth, 0.85);
      c.beginPath(); c.moveTo(-4.7, 3.3); c.lineTo(-1.5, 3.0); c.lineTo(-1.2, 3.75); c.lineTo(-4.4, 4.3); c.closePath(); c.fill();
      // sutures: the seams of the skull
      c.strokeStyle = rgba(C.boneDark, 0.85); c.lineWidth = 0.15; c.lineJoin = 'round';
      c.beginPath(); let x = 0.2; let y = -5.3; c.moveTo(x, y);
      for (let i = 0; i < 8; i++) { x += 0.28 + r() * 0.4; y += 0.45 + r() * 0.45; c.lineTo(x + (i % 2 ? 0.22 : -0.22), y); }
      c.stroke();
      if (o.crack) { c.strokeStyle = rgba(deep, 0.9); c.lineWidth = 0.24; c.beginPath(); c.moveTo(-2.0, -4.9); c.lineTo(-2.5, -3.7); c.lineTo(-1.7, -3.0); c.lineTo(-2.3, -2.1); c.moveTo(-1.7, -3.0); c.lineTo(-0.9, -2.7); c.stroke(); }
    },
    over: (c) => {
      // the eye socket: deep under the brow, a little light getting in at the bottom
      const sock = spline([[-3.85, -0.8], [-2.6, -1.15], [-1.35, -0.75], [-1.05, 0.45], [-1.6, 1.45], [-2.9, 1.7], [-3.9, 1.05], [-4.1, 0.0]], true, 0.7);
      const g = c.createLinearGradient(0, -1.2, 0, 1.8);
      g.addColorStop(0, deep); g.addColorStop(0.6, deep); g.addColorStop(1, mix(deep, C.boneDark, 0.35));
      c.fillStyle = g; c.fill(sock);
      c.lineCap = 'round';
      c.strokeStyle = rgba(K.light.shadowCol, 0.55); c.lineWidth = 0.5; c.beginPath(); c.moveTo(-4.3, -0.9); c.quadraticCurveTo(-2.7, -1.9, -0.9, -0.8); c.stroke(); // the brow overhangs
      c.strokeStyle = rgba(K.light.keyCol, 0.7); c.lineWidth = 0.28; c.beginPath(); c.moveTo(-4.0, 1.2); c.quadraticCurveTo(-2.9, 2.05, -1.45, 1.55); c.stroke(); // light on the lower rim
      c.strokeStyle = rgba(K.light.keyCol, 0.4); c.lineWidth = 0.34; c.beginPath(); c.moveTo(-4.5, -1.55); c.quadraticCurveTo(-2.9, -2.45, -1.0, -1.5); c.stroke(); // and along the brow
      if (o.asleep) { // how a thing without eyelids sleeps is its own business
        const lid = spline([[-4.0, -0.7], [-2.6, -1.05], [-1.25, -0.7], [-1.1, 0.35], [-2.6, 1.0], [-4.0, 0.5]], true, 0.7);
        c.fillStyle = mix(C.boneOld, K.light.shadowCol, 0.22); c.fill(lid);
        c.strokeStyle = rgba(deep, 0.9); c.lineWidth = 0.34; c.beginPath(); c.moveTo(-4.0, 0.5); c.quadraticCurveTo(-2.6, 1.5, -1.1, 0.4); c.stroke();
      }
      // the nose: an open pear, seen from the side
      const nose = spline([[-4.95, 1.15], [-4.3, 1.3], [-3.95, 2.25], [-4.4, 2.75], [-4.9, 2.4]], true, 0.6);
      c.fillStyle = deep; c.fill(nose);
      // the cheekbone: a bar running back to the ear, lit on top, dark beneath
      c.strokeStyle = rgba(K.light.shadowCol, 0.6); c.lineWidth = 0.5; c.beginPath(); c.moveTo(-2.3, 2.35); c.quadraticCurveTo(-0.4, 2.5, 1.5, 2.0); c.stroke();
      c.strokeStyle = rgba(K.light.keyCol, 0.6); c.lineWidth = 0.34; c.beginPath(); c.moveTo(-2.5, 1.9); c.quadraticCurveTo(-0.5, 2.05, 1.4, 1.55); c.stroke();
      // the ear hole
      c.fillStyle = rgba(deep, 0.85); c.beginPath(); c.ellipse(2.25, 1.75, 0.42, 0.5, 0, 0, Math.PI * 2); c.fill();
      // teeth: cut the band into teeth, and shade the gum line
      c.strokeStyle = rgba(C.boneDark, 0.9); c.lineWidth = 0.2; c.beginPath(); c.moveTo(-4.75, 3.3); c.lineTo(-1.5, 3.0); c.stroke();
      c.strokeStyle = rgba(deep, 0.8); c.lineWidth = 0.17; c.beginPath();
      for (let tx = -4.15; tx < -1.5; tx += 0.56) { c.moveTo(tx, 3.2); c.lineTo(tx + 0.06, 4.2 - (tx + 4.15) * 0.17); }
      c.stroke();
      if (o.gap) { c.fillStyle = deep; c.fillRect(-3.62, 3.3, 0.6, 0.95); } // the one that got away
    },
  });
}

/** What is left of a shroud, knotted round the hips: it gives a skeleton some weight in a crowd. About the pelvis. */
function rag(ctx, K, o = {}) {
  const C = K.pal;
  const col = o.col || mix(C.linen, C.soil, 0.38);
  const r = rng((o.seed || 5) * 13 + 1);
  const sway = o.sway ?? 1.4; // it trails a little behind the way they are going
  const pts = [[-5.1, -3.3, 0.3], [-1.0, -4.5], [4.7, -3.5, 0.3]];
  const n = 7;
  for (let i = 0; i <= n; i++) { const t = i / n; pts.push([5.6 + sway - t * (10.2 + sway * 0.4), 6.2 + (i % 2 ? 2.8 : 0.2) + r() * 1.6 - Math.abs(t - 0.5) * 1.6, 0.22]); }
  const P = spline(pts, true, 0.5);
  paint(ctx, K, P, {
    col, box: [-5.2, -4.5, 7.2, 10.6], kind: 'cyl', axis: 'y', tex: MAT.linen, ao: 0.6, far: o.far,
    detail: (c) => {
      fold(c, K, [[-2.6, -3.4], [-2.2, 2], [-3.0 + sway * 0.3, 8]], 0.45, 0.5);
      fold(c, K, [[1.0, -3.6], [1.8, 2], [2.2 + sway * 0.6, 8.4]], 0.45, 0.5);
      fold(c, K, [[3.6, -3], [4.4, 2], [5.0 + sway * 0.8, 7.4]], 0.4, 0.4);
      c.globalAlpha = 0.45 * K.wear + 0.3; c.fillStyle = pattern(c, 'grime', 0.09, (o.seed || 1) * 3, 4); c.fillRect(-6, 0, 14, 11); c.globalAlpha = 1;
    },
  });
  // the knot of rope that holds it up
  const rope = new Path2D(); rope.moveTo(-5.0, -3.2); rope.quadraticCurveTo(-0.6, -4.5, 4.7, -3.4);
  strand(ctx, K, rope, mix(C.linen, C.wood, 0.5), 0.9, { dark: mix(C.wood, K.light.shadowCol, 0.5) });
  const knot = ellipse(-3.4, -3.1, 0.9, 0.9);
  paint(ctx, K, knot, { col: mix(C.linen, C.wood, 0.5), box: [-4.3, -4, -2.5, -2.2], kind: 'ball', ao: 0.7 });
}

// ---- what they wear and carry ------------------------------------------------------------------------------------

/** A saucepan worn as a helmet: drawn in the skull's frame, handle to the back. */
function saucepan(ctx, K, o = {}) {
  const C = K.pal;
  const handle = poly([[4.2, -4.2], [13.2, -5.6], [13.6, -4.5], [4.4, -2.8]]);
  paint(ctx, K, handle, { col: C.ironDark, box: [4.2, -5.6, 13.6, -2.8], kind: 'cyl', axis: 'x', tex: MAT.iron, ao: 0.6, gloss: 0.4 });
  const hole = ellipse(12.3, -4.8, 0.5, 0.42);
  ctx.fillStyle = mix(K.light.shadowCol, '#000', 0.5); ctx.fill(hole);
  const P = spline([[-5.4, -2.0, 0.25], [-5.7, -2.55, 0.25], [-5.35, -3.0, 0.25], [-4.9, -7.0, 0.3], [-4.2, -7.6], [3.9, -7.5], [4.6, -6.9, 0.3], [5.0, -3.1, 0.25], [5.45, -2.6, 0.25], [5.2, -2.0, 0.25]], true, 0.5);
  paint(ctx, K, P, {
    col: C.copper, box: [-5.7, -7.6, 5.5, -2], kind: 'cyl', axis: 'y', tex: MAT.iron, gloss: 0.8, ao: 0.6, light: 1.3,
    detail: (c) => {
      // soot where the fire was, verdigris in the dents, a dent
      const g = c.createLinearGradient(0, -7.6, 0, -4.4);
      g.addColorStop(0, rgba('#18120f', 0.85)); g.addColorStop(1, rgba('#18120f', 0));
      c.fillStyle = g; c.fillRect(-6, -8, 12, 4);
      c.globalAlpha = 0.5 + 0.3 * K.wear; c.fillStyle = pattern(c, 'lichen', 0.07, 3, 3); c.fillRect(-6, -8, 12, 7); c.globalAlpha = 1;
      c.fillStyle = rgba(K.light.shadowCol, 0.5); c.beginPath(); c.ellipse(-1.9, -5.0, 1.3, 1.0, 0.3, 0, Math.PI * 2); c.fill();
      c.strokeStyle = rgba(K.light.keyCol, 0.55); c.lineWidth = 0.22; c.beginPath(); c.ellipse(-1.9, -5.0, 1.3, 1.0, 0.3, 0.3, 2.4); c.stroke();
    },
    over: (c) => { c.strokeStyle = rgba(K.light.shadowCol, 0.7); c.lineWidth = 0.4; c.beginPath(); c.moveTo(-5.5, -2.9); c.lineTo(5.3, -2.9); c.stroke(); c.strokeStyle = rgba(K.light.keyCol, 0.6); c.lineWidth = 0.28; c.beginPath(); c.moveTo(-5.5, -2.45); c.lineTo(5.0, -2.45); c.stroke(); },
  });
  // the shadow of the rim across the brow
  ctx.save(); ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = rgba(K.light.shadowCol, 0.5); ctx.fillRect(-5.2, -2.0, 10, 1.1); ctx.restore();
}

/** A colander worn as a helmet: a tin dome full of holes, with its foot ring on top and a handle each side. */
function colander(ctx, K) {
  const C = K.pal;
  const ear = (x) => { const P = new Path2D(); P.moveTo(x, -3.6); P.quadraticCurveTo(x + (x > 0 ? 2.6 : -2.6), -4.6, x + (x > 0 ? 0.4 : -0.4), -5.9); strand(ctx, K, P, C.tin, 0.9, { dark: mix(C.tin, K.light.shadowCol, 0.6) }); };
  ear(4.8);
  const ring = rrect(-2.2, -9.0, 4.4, 1.5, 0.5);
  paint(ctx, K, ring, { col: C.tin, box: [-2.2, -9, 2.2, -7.5], kind: 'cyl', axis: 'y', tex: MAT.tin, gloss: 0.7, ao: 0.6 });
  const P = spline([[-5.7, -2.3, 0.25], [-5.5, -3.2, 0.3], [-4.6, -6.3], [-2.0, -8.0], [2.0, -8.0], [4.6, -6.3], [5.5, -3.2, 0.3], [5.7, -2.3, 0.25]], true, 0.6);
  paint(ctx, K, P, {
    col: C.tin, box: [-5.8, -8.1, 5.8, -2.2], kind: 'ball', tex: MAT.tin, gloss: 0.9, ao: 0.6, light: 1.4,
    detail: (c) => {
      c.fillStyle = rgba(mix(K.light.shadowCol, '#000', 0.4), 0.95);
      for (let row = 0; row < 3; row++) for (let i = -3; i <= 3; i++) { const x = i * 1.35 + (row % 2) * 0.65; const y = -4.0 - row * 1.25; if (Math.abs(x) > 4.6 - row * 0.9) continue; c.beginPath(); c.arc(x, y, 0.32, 0, Math.PI * 2); c.fill(); }
      c.globalAlpha = 0.5 * K.wear + 0.15; c.fillStyle = pattern(c, 'rust', 0.08, 5, 1); c.fillRect(-6, -8.2, 12, 6.2); c.globalAlpha = 1;
    },
    over: (c) => { c.strokeStyle = rgba(K.light.shadowCol, 0.65); c.lineWidth = 0.4; c.beginPath(); c.moveTo(-5.6, -3.0); c.lineTo(5.6, -3.0); c.stroke(); },
  });
  ear(-4.8);
  ctx.save(); ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = rgba(K.light.shadowCol, 0.5); ctx.fillRect(-5.2, -2.3, 10, 1.1); ctx.restore();
}

/** A hunter's felt cap with a long feather, and (o.patch) a leather patch over the aiming eye. */
function archerKit(ctx, K, o = {}) {
  const C = K.pal;
  if (o.patch !== false) { // the strap goes round first
    const S = new Path2D(); S.moveTo(-4.6, -1.5); S.quadraticCurveTo(0, -3.0, 5.1, -0.6);
    strand(ctx, K, S, C.leatherDark, 0.5, { lit: false });
    const patch = spline([[-4.3, -1.3], [-1.0, -1.2], [-0.95, 0.6], [-2.6, 2.1], [-4.25, 1.3]], true, 0.6);
    paint(ctx, K, patch, { col: C.leatherDark, box: [-4.3, -1.3, -0.9, 2.1], kind: 'soft', tex: MAT.leather, ao: 0.6 });
  }
  // the feather first (it is tucked in behind), sweeping back
  ctx.save();
  ctx.translate(1.4, -6.2); ctx.rotate(0.5);
  const vane = spline([[0, 0], [1.4, -2.6], [2.0, -7.5], [1.0, -12.6], [0.3, -13.6], [-0.4, -11.5], [-0.9, -6.5], [-0.6, -2.2]], true, 0.6);
  paint(ctx, K, vane, {
    col: mix(C.wood, C.bone, 0.62), box: [-1, -13.6, 2.1, 0], kind: 'soft', tex: MAT.feather, ao: 0.4, light: 1.4, shade: 0.7,
    detail: (c) => { c.strokeStyle = rgba(C.woodDark, 0.8); c.lineWidth = 0.5; for (let y = -2; y > -13; y -= 1.7) { c.beginPath(); c.moveTo(-1.2, y + 0.9); c.lineTo(2.2, y - 0.4); c.stroke(); } c.strokeStyle = rgba(C.bone, 0.9); c.lineWidth = 0.22; c.beginPath(); c.moveTo(0.2, 0); c.quadraticCurveTo(0.9, -7, 0.4, -13.2); c.stroke(); },
  });
  ctx.restore();
  const cap = spline([[-7.6, -2.2, 0.3], [-5.0, -3.6], [-3.3, -6.6], [0.4, -8.2], [3.6, -6.9], [5.4, -3.9], [5.6, -2.5, 0.3], [2.0, -2.9], [-3.0, -2.6]], true, 0.6);
  paint(ctx, K, cap, {
    col: C.felt, box: [-7.7, -8.3, 5.7, -2.1], kind: 'ball', tex: MAT.wool, ao: 0.7,
    detail: (c) => { c.strokeStyle = rgba(K.light.shadowCol, 0.6); c.lineWidth = 0.5; c.beginPath(); c.moveTo(-5.2, -3.7); c.quadraticCurveTo(0, -5.2, 5.4, -3.9); c.stroke(); c.strokeStyle = rgba(C.leatherDark, 0.9); c.lineWidth = 0.7; c.beginPath(); c.moveTo(-5.0, -3.35); c.quadraticCurveTo(0, -4.75, 5.4, -3.5); c.stroke(); },
  });
  ctx.save(); ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = rgba(K.light.shadowCol, 0.45); ctx.fillRect(-5.2, -2.4, 10, 1.0); ctx.restore();
}

/** A cudgel: held at (0, 0), running up -y. */
function club(ctx, K, o = {}) {
  const C = K.pal;
  const len = o.len || 17;
  const P = spline([[-0.95, 2.6, 0.4], [-0.9, -2], [-1.3, -len * 0.5], [-2.3, -len * 0.82], [-2.0, -len - 0.2], [0, -len - 1.1], [2.0, -len - 0.2], [2.3, -len * 0.82], [1.3, -len * 0.5], [0.9, -2], [0.95, 2.6, 0.4]], true, 0.6);
  paint(ctx, K, P, {
    col: C.wood, box: [-2.4, -len - 1.2, 2.4, 2.7], kind: 'cyl', axis: 'y', tex: MAT.wood, far: o.far, ao: 0.7,
    detail: (c) => {
      c.strokeStyle = rgba(K.light.shadowCol, 0.55); c.lineWidth = 0.24;
      c.beginPath(); c.moveTo(-0.5, -3); c.lineTo(-0.9, -len * 0.75); c.moveTo(0.5, -5); c.lineTo(0.9, -len * 0.9); c.stroke();
      c.fillStyle = rgba(K.light.shadowCol, 0.6); c.beginPath(); c.ellipse(0.6, -len * 0.7, 0.55, 0.8, 0, 0, Math.PI * 2); c.fill();
      // an iron band, and nails through the business end
      c.fillStyle = C.ironDark; c.fillRect(-2.5, -len * 0.62, 5, 1.2);
      c.globalAlpha = 0.8; c.fillStyle = pattern(c, 'rust', 0.05, 2, 2); c.fillRect(-2.5, -len * 0.62, 5, 1.2); c.globalAlpha = 1;
      c.fillStyle = C.iron; for (const [x, y] of [[-1.1, -len * 0.84], [0.9, -len * 0.92], [0.1, -len * 0.76]]) { c.beginPath(); c.arc(x, y, 0.4, 0, Math.PI * 2); c.fill(); }
    },
  });
}

/** Its own arm, pressed into service as a club: held by the shoulder end at (0, 0), the hand flopping at the far end. */
function armClub(ctx, K) {
  frame(ctx, [0, 1.5], 180, () => longBone(ctx, K, BONES.humerus, { w: 2.1 }));
  frame(ctx, [0, 1.5 - BONES.humerus], 180 + 14, () => {
    longBone(ctx, K, BONES.forearm, { w: 2.3, split: true });
    frame(ctx, [0, BONES.forearm + 0.6], 26, () => hand(ctx, K, { splay: 1.5, curl: true }));
  });
  const joint = ellipse(0, 1.5 - BONES.humerus, 1.25, 1.25);
  paint(ctx, K, joint, { col: K.pal.boneOld, box: [-1.3, -BONES.humerus + 0.2, 1.3, -BONES.humerus + 2.8], kind: 'ball', tex: MAT.bone, ao: 0.8 });
}

/** A longbow held at its grip (0, 0), limbs along y, belly toward -x. `pullPt`: where the string is drawn back to; left out, it hangs straight. */
function bow(ctx, K, o = {}) {
  const C = K.pal;
  const h = o.h || 19;
  const bend = 4.2 + (o.pullPt ? Math.max(0, o.pullPt[0]) * 0.22 : 0);
  const pull = o.pullPt || [bend * 0.2, 0];
  const pts = [];
  for (let i = 0; i <= 12; i++) { const t = i / 12 * 2 - 1; pts.push([-bend * (1 - t * t) + bend * 0.2, t * h]); }
  const P = new Path2D();
  const wAt = (t) => 0.95 - 0.55 * Math.abs(t);
  pts.forEach(([x, y], i) => { const t = i / 12 * 2 - 1; if (i) P.lineTo(x - wAt(t), y); else P.moveTo(x - wAt(t), y); });
  for (let i = 12; i >= 0; i--) { const t = i / 12 * 2 - 1; P.lineTo(pts[i][0] + wAt(t), pts[i][1]); }
  P.closePath();
  // the string, behind the stave
  const tipA = pts[0]; const tipB = pts[12];
  const S = new Path2D(); S.moveTo(tipA[0], tipA[1]); S.lineTo(pull[0], pull[1]); S.lineTo(tipB[0], tipB[1]);
  ctx.save(); ctx.strokeStyle = K.light.amb ? mix(C.linen, K.light.shadowCol, 0.15) : mix(C.linen, C.leatherDark, 0.7); ctx.lineWidth = 0.45; ctx.stroke(S); ctx.restore(); // light at night, dark by day
  paint(ctx, K, P, {
    col: C.yew, box: [-bend - 1, -h, 2, h], kind: 'cyl', axis: 'y', tex: MAT.wood, ao: 0.5, far: o.far,
    detail: (c) => { c.fillStyle = C.leatherDark; c.fillRect(-bend - 1, -2.2, 6, 4.4); if (o.mended) { c.fillStyle = C.linen; c.fillRect(-bend - 1, h * 0.42, 6, 2.2); c.strokeStyle = rgba(K.light.shadowCol, 0.6); c.lineWidth = 0.2; c.beginPath(); c.moveTo(-bend, h * 0.42 + 0.7); c.lineTo(3, h * 0.42 + 0.9); c.moveTo(-bend, h * 0.42 + 1.5); c.lineTo(3, h * 0.42 + 1.6); c.stroke(); } },
  });
}

/** An arrow of bone, nocked at (0, 0) and pointing along -x. */
function boneArrow(ctx, K, len = 17) {
  const C = K.pal;
  const P = new Path2D(); P.moveTo(0, 0); P.lineTo(-len, 0);
  strand(ctx, K, P, C.boneOld, 0.62, { dark: mix(C.boneOld, K.light.shadowCol, 0.5) });
  const head = poly([[-len - 3.4, 0], [-len + 0.4, -1.25], [-len + 0.4, 1.25]]);
  paint(ctx, K, head, { col: C.ironDark, box: [-len - 3.4, -1.3, -len + 0.4, 1.3], kind: 'flat', face: [-0.5, -0.6], tex: MAT.iron, ao: 0.4, gloss: 0.6 });
  ctx.save(); ctx.fillStyle = rgba(mix(C.linen, K.light.shadowCol, 0.25), 0.95);
  ctx.beginPath(); ctx.moveTo(-0.6, 0); ctx.lineTo(-1.4, -1.5); ctx.lineTo(-4.4, -1.5); ctx.lineTo(-3.4, 0); ctx.lineTo(-4.4, 1.5); ctx.lineTo(-1.4, 1.5); ctx.closePath(); ctx.fill(); ctx.restore();
}

/**
 * What is left of one, for now: its bones in a heap where it fell, about 24 units high, the skull on top having a nap.
 * @param {object} [o] hat and weapon as in skeleton(): what it wore lies with it
 * @param {number} [f] 0 breathing out, 1 breathing in, 2 and 3 rattling: about to get up
 */
export function bonePile(ctx, K, o = {}, f = 0) {
  const up = f > 1 ? 1 : 0;
  const j = f === 3 ? 1 : -1;
  const at = (x, y, a, fn) => frame(ctx, [x + up * j * 0.5, y - 1.2 - up * (0.6 + 0.5 * j)], a + up * j * 3, fn);
  at(14.5, -2.6, 86, () => longBone(ctx, K, BONES.tibia, { w: 2.0, a: 1.9, far: 0.5, seed: 8 }));
  at(-1, -2.4, 78, () => longBone(ctx, K, BONES.femur, { w: 2.1, a: 1.6, b: 2.05, far: 0.4, seed: 7 }));
  at(7.6, -4.6, 0, () => { ctx.scale(-1, 1); pelvis(ctx, K); });
  if (o.weapon === 'club') at(4.5, -3.0, 108 - up * j * 4, () => club(ctx, K, { len: o.len }));
  if (o.weapon === 'arm') at(6, -3.6, 104 - up * j * 4, () => armClub(ctx, K));
  at(-3.4, -5.6, -72, () => ribcage(ctx, K, { cast: true }));
  if (o.rag) at(6.2, -5.4, 62, () => { ctx.scale(0.8, 0.8); rag(ctx, K, { col: o.rag === true ? null : o.rag, seed: o.seed, sway: 0 }); });
  at(12.8, -6.4, 58, () => longBone(ctx, K, BONES.humerus, { w: 2.1, seed: 5 }));
  at(-9.6, -1.9, -82, () => { longBone(ctx, K, BONES.forearm, { w: 2.3, a: 1.5, split: true, seed: 2 }); frame(ctx, [0, BONES.forearm + 0.4], -8, () => hand(ctx, K, { splay: 1.4 })); });
  at(15.6, -2.2, 0, () => foot(ctx, K));
  // the head, on one side, on the nearest soft thing; it comes up to look round when the rest starts moving
  frame(ctx, [-3.4 + up * j * 0.7, -13.2 - up * 2.4 - (f === 1 ? 0.3 : 0)], up ? 4 + j * 9 : -34, () => {
    ctx.scale(BONES.skull / 4.9, BONES.skull / 4.9);
    skull(ctx, K, { jaw: up ? 10 + j * 8 : f === 1 ? 15 : 6, crack: o.crack, gap: o.gap, seed: o.seed, asleep: !up });
    if (o.hat === 'pan') saucepan(ctx, K);
    else if (o.hat === 'colander') colander(ctx, K);
  });
}

// ---- poses -----------------------------------------------------------------------------------------------------

/**
 * Named poses. Each is nothing but angles (see the top of the file):
 *   lean, head, jaw; legN / legF: [thigh, shin]; armN / armF: [upper arm, forearm]; tool: weapon angle off the forearm;
 *   x: how far the hips are off the middle of the feet; for a bow: aim (degrees its arrow points above level) and nock (true: the near hand has the string, an arrow on it)
 */
export const POSES = {
  stand: { lean: 3, head: 0, jaw: 4, legN: [6, -4], legF: [-8, -10], armN: [12, 38], armF: [-10, 16], tool: -30 },
  lurch: { lean: 14, head: -6, jaw: 16, legN: [34, 6], legF: [-26, -52], armN: [128, 150], armF: [44, 96], tool: -18 },
  stride: { lean: 9, head: -3, jaw: 8, legN: [-22, -44], legF: [30, 12], armN: [140, 172], armF: [-30, 20], tool: -26 },
  swing: { lean: 20, head: 4, jaw: 22, legN: [40, 14], legF: [-30, -38], armN: [62, 96], armF: [70, 118], tool: 24 },
  wind: { lean: -4, head: -10, jaw: 12, legN: [16, -8], legF: [-18, -30], armN: [164, 206], armF: [20, 70], tool: -50 },
  hit: { lean: -22, head: -24, jaw: 30, legN: [48, 40], legF: [10, -30], armN: [-40, 10], armF: [-70, -30], tool: -80 },
  climb: { lean: 16, head: -14, jaw: 10, legN: [10, 0], legF: [0, 0], armN: [118, 96], armF: [100, 84], tool: 0 },
  draw: { lean: -4, head: 2, jaw: 3, legN: [14, -2], legF: [-16, -12], armN: [-96, 98], armF: [96, 98], tool: 0, aim: 6, nock: true },
};

/** Angles a little off a named pose, by seed: no two of a crowd stand alike. */
export function jitter(pose, seed, amt = 7) {
  const r = rng(seed * 7919 + 13);
  const j = (v) => v + (r() - 0.5) * 2 * amt;
  const p = POSES[pose] || pose;
  return { lean: j(p.lean) * 0.8, head: j(p.head), jaw: Math.max(0, j(p.jaw)), legN: p.legN.map(j), legF: p.legF.map(j), armN: p.armN.map(j), armF: p.armF.map(j), tool: j(p.tool) };
}

/**
 * Draw a skeleton, feet on (0, 0), facing left.
 * @param {object} pose   a pose table (see POSES)
 * @param {object} [o]    hat: 'pan' | 'colander' | 'cap'; weapon: 'club' | 'arm' | 'bow' | null;
 *                        patch (archer's eye patch), crack, gap (a missing tooth), sunk: units of leg below the ground
 */
export function skeleton(ctx, K, pose, o = {}) {
  const B = BONES;
  const p = POSES[pose] || pose;
  const ownArm = o.weapon === 'arm';
  // joints, from the pelvis out
  const hipN = [-0.3, 1.1];
  const hipF = [1.5, 0.4];
  const kneeN = add(hipN, down(p.legN[0], B.femur));
  const ankleN = add(kneeN, down(p.legN[1], B.tibia));
  const kneeF = add(hipF, down(p.legF[0], B.femur));
  const ankleF = add(kneeF, down(p.legF[1], B.tibia));
  const waist = up(p.lean * 0.6, B.lumbar);
  const chest = add(waist, up(p.lean, B.chest * 0.5));
  const collar = add(waist, up(p.lean, B.chest - 1.2));
  const fwd = [-Math.cos(p.lean * RAD), Math.sin(p.lean * RAD)]; // toward the breastbone
  const shN = add(collar, [fwd[0] * 0.6, fwd[1] * 0.6 + 0.9]);
  const shF = add(collar, [-fwd[0] * 1.6, -fwd[1] * 1.6 - 0.3]);
  const elbN = add(shN, down(p.armN[0], B.humerus));
  const wrN = add(elbN, down(p.armN[1], B.forearm));
  const elbF = add(shF, down(p.armF[0], B.humerus));
  const wrF = add(elbF, down(p.armF[1], B.forearm));
  const neck = add(waist, up(p.lean, B.chest + 0.3));
  const headA = p.lean * 0.7 + p.head;
  const skullC = add(add(neck, up(headA, B.neck + B.skull * 0.7)), [fwd[0] * 1.4, fwd[1] * 1.4]);
  // stand it on the ground
  const floorY = Math.max(ankleN[1], ankleF[1]);
  const low = floorY + 2.1 - (o.sunk || 0);
  ctx.save();
  ctx.translate(p.x || 0, -low);

  const arm = (sh, elb, wr, ang, far, holds) => {
    frame(ctx, sh, ang[0], () => longBone(ctx, K, B.humerus, { w: 2.1, far, seed: far ? 5 : 1 }));
    frame(ctx, elb, ang[1], () => {
      longBone(ctx, K, B.forearm, { w: 2.3, a: 1.5, split: true, far, seed: far ? 6 : 2 });
      frame(ctx, [0, B.forearm + 0.5], 0, () => hand(ctx, K, { far, fist: !!holds, splay: 1 }));
    });
  };
  const leg = (hip, knee, ankle, ang, far) => {
    frame(ctx, hip, ang[0], () => longBone(ctx, K, B.femur, { w: 2.1, a: 1.6, b: 2.05, far, seed: far ? 7 : 3 }));
    frame(ctx, knee, ang[1], () => {
      const fib = new Path2D(); fib.moveTo(1.35, 1.2); fib.quadraticCurveTo(1.6, B.tibia * 0.5, 1.2, B.tibia - 0.4);
      strand(ctx, K, fib, far ? mix(K.pal.boneOld, K.light.farCol, 0.4) : K.pal.boneOld, 0.62, { dark: mix(K.pal.boneOld, K.light.shadowCol, 0.55) });
      longBone(ctx, K, B.tibia, { w: 2.0, a: 1.95, b: 1.4, far, seed: far ? 8 : 4 });
    });
    const kf = down((ang[0] + ang[1]) / 2 + 90, 1.5); // just in front of the joint
    const kc = ellipse(knee[0] + kf[0], knee[1] + kf[1], 0.6, 0.95, ((ang[0] + ang[1]) / 2) * RAD);
    paint(ctx, K, kc, { col: K.pal.boneOld, box: [knee[0] + kf[0] - 1.1, knee[1] + kf[1] - 1.1, knee[0] + kf[0] + 1.1, knee[1] + kf[1] + 1.1], kind: 'ball', tex: MAT.bone, far, ao: 0.8, contourK: 0.6 });
    frame(ctx, ankle, ankle[1] < floorY - 2.6 ? Math.max(-55, Math.min(40, ang[1] * 0.7)) : 0, () => foot(ctx, K, { far }));
  };

  const hold = add(wrN, down(p.armN[1], 2.0));
  const bowHand = add(wrF, down(p.armF[1], 2.2));
  // far side first
  if (!ownArm) {
    arm(shF, elbF, wrF, p.armF, 1, o.weapon === 'bow');
    if (o.weapon === 'bow') {
      const aim = p.aim || 0;
      const dx = hold[0] - bowHand[0];
      const dy = hold[1] - bowHand[1];
      const pullPt = p.nock ? [dx * Math.cos(aim * RAD) + dy * Math.sin(aim * RAD), -dx * Math.sin(aim * RAD) + dy * Math.cos(aim * RAD)] : null;
      frame(ctx, bowHand, aim, () => bow(ctx, K, { far: 0.5, pullPt, mended: K.wear > 0.6 }));
    }
  }
  leg(hipF, kneeF, ankleF, p.legF, 1);
  spine(ctx, K, [2.2, -2.6], add(waist, [2.3, 1.6]), 4, 2.5, 0.15);
  frame(ctx, [0.2, 0], -p.lean * 0.5, () => pelvis(ctx, K));
  // collar bones, then the cage over them
  const collarBone = (to, far) => { const P = new Path2D(); const st = add(collar, [fwd[0] * 3.9, fwd[1] * 3.9 + 0.4]); P.moveTo(st[0], st[1]); P.quadraticCurveTo((st[0] + to[0]) / 2, Math.min(st[1], to[1]) - 0.9, to[0], to[1] - 0.5); strand(ctx, K, P, far ? mix(K.pal.boneOld, K.light.farCol, 0.4) : K.pal.bone, 0.95, { dark: mix(K.pal.boneOld, K.light.shadowCol, 0.5), light: mix(K.pal.bone, K.light.keyCol, 0.3) }); };
  collarBone(shF, 1);
  frame(ctx, chest, -p.lean, () => ribcage(ctx, K, { cast: true }));
  spine(ctx, K, add(neck, [0.9, 0.4]), add(skullC, [1.6, 2.6]), 3, 1.7, 0.2);
  collarBone(shN, 0);
  leg(hipN, kneeN, ankleN, p.legN, 0);
  if (o.rag) frame(ctx, [0.2, 0], -p.lean * 0.5, () => rag(ctx, K, { col: o.rag === true ? null : o.rag, seed: o.seed, sway: 0.6 + Math.abs(p.legN[0] - p.legF[0]) * 0.03 }));
  if (ownArm) { // the socket where the arm used to be
    const stump = ellipse(shF[0], shF[1], 1.3, 1.3);
    paint(ctx, K, stump, { col: K.pal.boneOld, box: [shF[0] - 1.3, shF[1] - 1.3, shF[0] + 1.3, shF[1] + 1.3], kind: 'ball', tex: MAT.bone, far: 1, ao: 0.8 });
  }
  // head
  frame(ctx, skullC, -headA, () => {
    ctx.scale(B.skull / 4.9, B.skull / 4.9); // the head is drawn for a 4.9-unit skull
    skull(ctx, K, { jaw: p.jaw, crack: o.crack, gap: o.gap, seed: o.seed });
    if (o.hat === 'pan') saucepan(ctx, K);
    else if (o.hat === 'colander') colander(ctx, K);
    else if (o.hat === 'cap') archerKit(ctx, K, { patch: o.patch });
  });
  // near arm and what it holds
  if (o.weapon === 'club') frame(ctx, hold, p.armN[1] + 180 + p.tool, () => club(ctx, K, { len: o.len }));
  if (ownArm) frame(ctx, hold, p.armN[1] + 180 + p.tool, () => armClub(ctx, K));
  arm(shN, elbN, wrN, p.armN, 0, o.weapon === 'bow' ? p.nock : !!o.weapon);
  if (o.weapon === 'club' || ownArm) frame(ctx, hold, p.armN[1] + 180 + p.tool, () => grip(ctx, K, 2.2, 0));
  if (o.weapon === 'bow' && p.nock) { // the hand at the string, an arrow on it
    const a = Math.atan2(bowHand[1] - hold[1], bowHand[0] - hold[0]) / RAD + 180;
    frame(ctx, hold, a, () => boneArrow(ctx, K, Math.hypot(bowHand[0] - hold[0], bowHand[1] - hold[1]) + 4.5));
  }
  ctx.restore();
}
