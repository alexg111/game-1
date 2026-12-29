// The Sexton, keeper of the Barrowfields' bell. Drawn FACING LEFT, feet on (0, 0), about 178 units to the top of his hat.
// He digs the graves, so he has a spade; he rings the bell, so he has corks in his ears; he measures people up, so he has
// a tape; and he lives here, so he is in his slippers.

import { darken, lighten, mix, rgba } from './color.js';
import { bellShape } from './bellfounder.js';
import { MAT, pattern } from './tex.js';
import { boxOf, ellipse, fold, glow, paint, poly, rrect, spline, strand } from './paint.js';
import { RAD, frame, ik, seg } from './parts.js';
import { clods, hour } from './props.js';
import { rng } from './rand.js';

const HIPS = [0, -80];
const SHOULDER_N = [-8, -139];
const SHOULDER_F = [12, -140];
const UPPER = 31;
const FORE = 30;
const SHAFT = 80; // from the near hand down to the tip of the spade
const GRIP = 36; // and from there up to its handle, where the other hand goes
const TAU = Math.PI * 2;
/** `a` degrees off straight down, forward (to the left) positive. */
const along = (a, len) => [-Math.sin(a * RAD) * len, Math.cos(a * RAD) * len];

/** Standing about, leaning on the spade: what a pose leaves out, it takes from here. */
const STAND = {
  x: 0, bob: 0, lean: 9, footN: [-12, 0], footF: [11, 0], hand: [-30, -80], spade: 0, both: true, armF: [10, 40],
  head: [6, 0], sway: 0, earth: false, bell: null, tape: 0, under: null, elbow: -1,
};

/** The spade, from the hand that holds its shaft: blade down +y. */
function spade(ctx, K, earth) {
  const C = K.pal;
  paint(ctx, K, rrect(-2, -GRIP, 4, GRIP + SHAFT - 22, 1.6), { col: C.yew, box: [-2, -GRIP, 2, SHAFT - 22], kind: 'cyl', axis: 'y', tex: MAT.wood, ao: 0.5 });
  paint(ctx, K, rrect(-7.5, -GRIP - 3, 15, 4.6, 2.2), { col: C.woodDark, box: [-7.5, -GRIP - 3, 7.5, -GRIP + 1.6], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, ao: 0.5 });
  const blade = spline([[-10, SHAFT - 28, 0.2], [10, SHAFT - 28, 0.2], [10.6, SHAFT - 12], [6, SHAFT - 2], [0, SHAFT + 1], [-6.4, SHAFT - 2.4], [-10.8, SHAFT - 12]], true, 0.5);
  paint(ctx, K, blade, {
    col: C.iron, box: [-11, SHAFT - 28, 11, SHAFT + 1], kind: 'cyl', axis: 'y', tex: MAT.iron, texUnit: 1.6, gloss: 0.7, ao: 0.6,
    detail: (c) => {
      c.globalAlpha = 0.8; c.fillStyle = pattern(c, 'rust', 0.28, 3, 7); c.fillRect(-12, SHAFT - 30, 24, 34);
      c.globalAlpha = 0.9; c.fillStyle = pattern(c, 'grime', 0.3, 1, 5); c.fillRect(-12, SHAFT - 16, 24, 20); c.globalAlpha = 1;
      c.fillStyle = rgba(K.light.shadowCol, 0.5); c.beginPath(); c.moveTo(-2.6, SHAFT - 29); c.lineTo(0, SHAFT - 15); c.lineTo(2.6, SHAFT - 29); c.fill(); // the socket runs down into it
    },
  });
  if (!earth) return;
  const heap = spline([[-13, SHAFT - 20], [-9, SHAFT - 33], [2, SHAFT - 37], [11, SHAFT - 30], [13, SHAFT - 14], [6, SHAFT - 4], [-8, SHAFT - 6]], true, 0.6);
  paint(ctx, K, heap, { col: C.soil, box: [-13, SHAFT - 37, 13, SHAFT - 4], kind: 'ball', tex: MAT.earth, texUnit: 0.5, ao: 0.6, detail: (c) => clods(c, K, rng(5), 14, -13, SHAFT - 37, 13, SHAFT - 4) });
}

/** A handbell, held by its handle at (0, 0), mouth away along +y. */
function handbell(ctx, K) {
  const C = K.pal;
  paint(ctx, K, rrect(-2.2, -4, 4.4, 15, 2), { col: C.woodDark, box: [-2.2, -4, 2.2, 11], kind: 'cyl', axis: 'y', tex: MAT.wood, ao: 0.5 });
  ctx.fillStyle = hour(K, C.ironDark); ctx.beginPath(); ctx.arc(0, 32, 2.6, 0, TAU); ctx.fill();
  const P = spline([[-4, 10, 0.3], [4, 10, 0.3], [6.4, 19], [10.6, 29, 0.3], [-10.6, 29, 0.3], [-6.4, 19]], true, 0.5);
  paint(ctx, K, P, { col: mix(C.brass, C.gold, 0.4), box: [-10.6, 10, 10.6, 29], kind: 'cyl', axis: 'y', tex: MAT.tin, gloss: 1.2, ao: 0.6, light: 1.3, detail: (c) => fold(c, K, [[-9, 25], [0, 26.4], [9, 25]], 0.7, 0.5) });
}

/** His hat, with a candle on the brim. The middle of the brim is at (0, 0). */
function hat(ctx, K) {
  const C = K.pal;
  const felt = mix('#4b4552', C.leatherDark, 0.35);
  const crown = spline([[-11.5, 1, 0.3], [-12, -10], [-8, -19], [1, -20.5], [9.6, -17.5], [12.4, -8], [12, 1, 0.3]], true, 0.6);
  paint(ctx, K, crown, {
    col: felt, box: [-12, -20.5, 12.4, 1], kind: 'cyl', axis: 'y', tex: MAT.wool, texUnit: 1.6, ao: 0.6,
    detail: (c) => { fold(c, K, [[-7, -18], [-1, -14.6], [7, -17]], 1.2, 0.6); c.fillStyle = hour(K, C.plum); c.fillRect(-13, -5.6, 27, 4.4); c.globalAlpha = 0.7; c.fillStyle = pattern(c, 'grime', 0.3, 5, 5); c.fillRect(-13, -21, 27, 23); c.globalAlpha = 1; },
  });
  const brim = spline([[-24, 2.4], [-13, -0.8], [2, -1.4], [15, -0.4], [22, 3.6], [10, 4.4], [-9, 4.2]], true, 0.6);
  paint(ctx, K, brim, { col: felt, box: [-24, -1.6, 22, 4.6], kind: 'cyl', axis: 'x', tex: MAT.wool, texUnit: 1.6, ao: 0.5 });
  // the candle: a stub in its own wax
  paint(ctx, K, spline([[-20.4, 1.6, 0.3], [-19.8, -8, 0.3], [-14.8, -8.4, 0.3], [-14, 0.8], [-11.6, 1.6], [-17, 3.2], [-22, 2.8]], true, 0.5), { col: '#efe2bd', box: [-22, -8.4, -11.6, 3.2], kind: 'cyl', axis: 'y', tex: MAT.linen, ao: 0.4, light: 1.3 });
  const bright = K.level.air.glow;
  glow(ctx, -17.2, -13, 10 + 14 * bright, '#ffb347', 0.45 + 0.35 * bright, 'source-over');
  ctx.fillStyle = '#ffd56e'; ctx.beginPath(); ctx.moveTo(-17.2, -18.6); ctx.quadraticCurveTo(-13.8, -12.2, -17.2, -8.6); ctx.quadraticCurveTo(-20.6, -12.2, -17.2, -18.6); ctx.fill();
  ctx.fillStyle = '#fff8d8'; ctx.beginPath(); ctx.ellipse(-17.2, -11, 1.1, 2.1, 0, 0, TAU); ctx.fill();
}

/** @param {object} [pose] what differs from STAND. `hand`: where the near hand is; `spade`: which way the spade points from it (null: he has let go of it); `bell`: which way the handbell points, held instead; `under`: how far over one of the big ones hangs that has come down on his head */
export function sexton(ctx, K, pose) {
  const p = { ...STAND, ...pose };
  const C = K.pal;
  const Ls = K.light.shadowCol;
  const coat = '#77705a';
  const flesh = K.light.amb ? '#e6d6c0' : mix(C.flesh, C.bone, 0.4);
  const skinTex = [['mottle', 0.5, 'overlay', 0.45], ['grain', 0.14, 'overlay', 0.2]];
  const cos = Math.cos(p.lean * RAD);
  const sin = Math.sin(p.lean * RAD);
  /** A point of the trunk, standing straight, in the picture: it leans forward about the hips. */
  const at = ([x, y]) => { const dx = x - HIPS[0]; const dy = y - HIPS[1]; return [p.x + HIPS[0] + dx * cos + dy * sin, p.bob + HIPS[1] - dx * sin + dy * cos]; };
  const inTrunk = (fn) => { ctx.save(); ctx.translate(p.x + HIPS[0], p.bob + HIPS[1]); ctx.rotate(-p.lean * RAD); ctx.translate(-HIPS[0], -HIPS[1]); fn(); ctx.restore(); };
  const handN = p.hand;
  const grip = p.spade === null ? null : (([dx, dy]) => [handN[0] - dx, handN[1] - dy])(along(p.spade, GRIP - 3));

  const arm = (from, to, far) => {
    const elbow = ik(from, to, UPPER, FORE, far ? -1 : p.elbow);
    seg(ctx, K, from, elbow, 17, 14, coat, MAT.wool, { far, texUnit: 1.8, detail: (c) => fold(c, K, [[-6, 20], [0, 24], [6, 21]], 1, 0.45) });
    seg(ctx, K, elbow, to, 14, 12.5, coat, MAT.wool, {
      far, texUnit: 1.8,
      on: (len) => { // a bony hand out of a cuff that has frayed back to the elbow of its last owner
        paint(ctx, K, spline([[-4.4, len - 3], [4.2, len - 3], [5.4, len + 4], [3, len + 9.4], [-3.4, len + 9], [-5, len + 3]], true, 0.6), { col: flesh, box: [-5, len - 3, 5.4, len + 9.4], kind: 'ball', tex: skinTex, far, ao: 0.7, detail: (c) => { for (const x of [-2.6, 0, 2.4]) fold(c, K, [[x, len + 2], [x, len + 9]], 0.5, 0.45); } });
        paint(ctx, K, rrect(-7.4, len - 7, 14.8, 6, 2), { col: lighten(coat, 0.08), box: [-7.4, len - 7, 7.4, len - 1], kind: 'cyl', axis: 'y', tex: MAT.wool, texUnit: 1.8, far, ao: 0.6 });
      },
    });
  };
  const slipper = ([fx, lift], far) => {
    const ankle = [fx, -8 - lift];
    const hip = at([far ? 7 : -5, -80]);
    const knee = ik(hip, ankle, 38, 38, 1);
    seg(ctx, K, hip, knee, 17, 13, C.hose, MAT.wool, { far, texUnit: 1.8 });
    seg(ctx, K, knee, ankle, 13, 8.5, C.hose, MAT.wool, { far, texUnit: 1.8 });
    frame(ctx, ankle, Math.min(28, lift * 1.8), () => {
      const s = spline([[6.6, -4, 0.4], [7.6, 7.6, 0.3], [-16, 7.8, 0.3], [-19, 3.4], [-13, -1], [-5, -3.6]], true, 0.55);
      paint(ctx, K, s, {
        col: C.woolRed, box: [-19, -4, 7.6, 7.8], kind: 'cyl', axis: 'x', tex: MAT.wool, texUnit: 1.4, far, ao: 0.6,
        detail: (c) => { // tartan
          c.lineWidth = 1.3; c.strokeStyle = rgba(C.woolGreen, 0.8); c.beginPath(); for (let x = -17; x < 8; x += 6) { c.moveTo(x, -5); c.lineTo(x - 1.6, 9); } for (const y of [0, 5]) { c.moveTo(-20, y); c.lineTo(9, y); } c.stroke();
          c.lineWidth = 0.5; c.strokeStyle = rgba(C.gold, 0.8); c.beginPath(); for (let x = -14; x < 8; x += 6) { c.moveTo(x, -5); c.lineTo(x - 1.6, 9); } c.moveTo(-20, 2.6); c.lineTo(9, 2.6); c.stroke();
        },
      });
      paint(ctx, K, ellipse(-15.6, 0.4, 3.6, 3.2, 0.2), { col: C.linen, box: [-19.2, -2.8, -12, 3.6], kind: 'ball', tex: MAT.wool, far, ao: 0.6 }); // a pompom
    });
  };

  if (p.both && grip) arm(at(SHOULDER_F), grip, 0.7);
  else {
    const sh = at(SHOULDER_F);
    const [ax, ay] = along(p.armF[0] + p.lean, UPPER);
    const [bx, by] = along(p.armF[1] + p.lean, FORE);
    arm(sh, [sh[0] + ax + bx, sh[1] + ay + by], 0.7);
  }
  slipper(p.footF, 0.65);
  slipper(p.footN, 0);

  // --- the coat: it hangs from the shoulders to the shins, and the hem goes where it likes ---
  const hem = (x, y, t = 0.35) => [p.x + x + p.sway * ((y + 80) / 62), y + p.bob * 0.4, t]; // cloth hangs straight down from the hips, whatever he does above them
  const top = (x, y, t = 0.55) => [...at([x, y]), t];
  const outline = [
    top(-13, -146), top(-20, -138), top(-19, -112), top(-17, -84), hem(-23, -48), hem(-27, -20), hem(-20, -24), hem(-14, -17), hem(-6, -22), hem(2, -15), hem(9, -21), hem(17, -16), hem(25, -22),
    hem(23, -50), top(18, -84), top(22, -112), top(23, -134), top(16, -146), top(2, -150),
  ];
  const [bx, by] = at([0, -84]);
  paint(ctx, K, spline(outline, true, 0.55), {
    col: coat, box: boxOf(outline, 3), kind: 'cyl', axis: 'y', tex: MAT.wool, texUnit: 2, ao: 0.7,
    detail: (c) => {
      const line = (pts, w, a) => fold(c, K, pts.map(([x, y]) => (y > -80 ? hem(x, y).slice(0, 2) : at([x, y]))), w, a);
      line([[-6, -140], [-9, -108], [-8, -80], [-10, -20]], 1.4, 0.6); // where it buttons, if it still did
      line([[4, -78], [6, -48], [5, -18]], 1.3, 0.45); line([[14, -80], [16, -50], [18, -20]], 1.2, 0.4); line([[-15, -76], [-19, -48], [-20, -24]], 1.1, 0.4);
      for (const y of [-126, -110, -94]) { const [x0, y0] = at([-12, y]); c.fillStyle = hour(K, C.brass); c.beginPath(); c.arc(x0, y0, 1.7, 0, TAU); c.fill(); c.fillStyle = rgba(Ls, 0.5); c.beginPath(); c.arc(x0 + 0.4, y0 + 0.5, 0.7, 0, TAU); c.fill(); }
      // a patch, and clay up to the knee: he has been at work
      const [qx, qy] = at([8, -98]); c.save(); c.translate(qx, qy); c.rotate(0.12 - p.lean * RAD); c.fillStyle = hour(K, C.plum); c.fillRect(-6, -7, 12, 14); c.strokeStyle = rgba(hour(K, C.linen), 0.8); c.lineWidth = 0.8; c.setLineDash([2, 1.6]); c.strokeRect(-6, -7, 12, 14); c.restore();
      const clay = c.createLinearGradient(0, -52, 0, -14); clay.addColorStop(0, rgba(C.soil, 0)); clay.addColorStop(1, rgba(mix(C.soil, C.rust, 0.3), 0.85)); c.fillStyle = clay; c.fillRect(bx - 60, -54, 120, 44);
      c.globalAlpha = 0.8; c.fillStyle = pattern(c, 'grime', 0.6, 9, 4); c.fillRect(bx - 60, by - 70, 120, 150); c.globalAlpha = 1;
    },
  });

  inTrunk(() => {
    // --- the head, on a neck that has spent sixty years looking into holes ---
    frame(ctx, [-5, -146 + p.head[1]], -p.head[0], () => {
      paint(ctx, K, poly([[-5, 2], [7, 2], [6, -9], [-4, -9]]), { col: flesh, box: [-5, -9, 7, 2], kind: 'cyl', axis: 'y', tex: skinTex, ao: 0.7, shade: 1.2 });
      const face = spline([[7.6, -27], [9.4, -17], [6.6, -7], [-1, -2.6], [-8.4, -3.4], [-10, -9], [-9.4, -13], [-15.4, -14.4, 0.35], [-10.6, -21], [-10.4, -28]], true, 0.6);
      paint(ctx, K, face, {
        col: flesh, box: [-15.4, -28, 9.4, -2.6], kind: 'ball', tex: skinTex, ao: 0.65,
        detail: (c) => {
          c.fillStyle = rgba(mix(flesh, Ls, 0.75), 0.75); c.beginPath(); c.ellipse(-6.2, -18.8, 2.9, 2.5, 0.1, 0, TAU); c.fill(); // the socket, and a small light in it
          c.fillStyle = '#ffd98a'; c.beginPath(); c.arc(-7, -18.6, 0.95, 0, TAU); c.fill();
          fold(c, K, [[-1.4, -16], [0.6, -11], [-1, -6]], 0.8, 0.5); // a hollow cheek
          c.strokeStyle = rgba(mix(flesh, Ls, 0.8), 0.8); c.lineWidth = 0.9; c.beginPath(); c.moveTo(-9.4, -7.6); c.quadraticCurveTo(-6, -8.4, -3.4, -6.6); c.stroke(); // a mouth with no opinion
        },
      });
      const grey = mix(C.stone, C.linen, 0.3);
      const hair = (pts, box) => paint(ctx, K, spline(pts, true, 0.6), { col: grey, box, kind: 'soft', tex: MAT.feather, ao: 0.5, castK: 0.5 });
      hair([[1.6, -20], [6.6, -21], [8.4, -12], [4, -3.4], [-1.6, -1.6], [-0.6, -7], [2, -12]], [-1.6, -21, 8.4, -1.6]); // whiskers
      hair([[-14.4, -10.4], [-9.6, -12.4], [-3.6, -10.6], [-3.4, -7], [-8.8, -8.8], [-13.6, -5.8]], [-14.4, -12.4, -3.4, -5.8]); // a moustache
      hair([[-11.6, -22.6], [-7.6, -24.4], [-2.6, -22.8], [-3.4, -21], [-7.8, -21.8]], [-11.6, -24.4, -2.6, -21]); // one eyebrow, sufficient
      // a cork in the ear, on a string so that he does not lose it
      paint(ctx, K, ellipse(4.6, -17.6, 3, 3.6, 0.2), { col: flesh, box: [1.6, -21, 7.6, -14], kind: 'ball', tex: skinTex, ao: 0.6 });
      strand(ctx, K, spline([[5.6, -17], [11.6, -9], [9.4, 1], [3, 5]], false, 0.6), hour(K, C.tomato), 0.9, { lit: false });
      paint(ctx, K, rrect(2.6, -20, 5.4, 4.6, 1.2), { col: C.wood, box: [2.6, -20, 8, -15.4], kind: 'cyl', axis: 'x', tex: MAT.wood, ao: 0.6, light: 1.2 });
      if (p.under === null) frame(ctx, [-1, -26], -7, () => hat(ctx, K));
      else frame(ctx, [-2, -44], p.under, () => { ctx.translate(0, 46); bellShape(ctx, K, 56); }); // it is a better fit than the hat
    });
    // --- the collar, turned up, and the tape ---
    paint(ctx, K, spline([[-15, -138], [-16.4, -148], [-9, -150.4], [-3, -144], [6, -146], [14, -152], [18, -146], [15, -137], [0, -132]], true, 0.5), { col: darken(coat, 0.12), box: [-16.4, -152, 18, -132], kind: 'cyl', axis: 'x', tex: MAT.wool, texUnit: 1.8, ao: 0.6 });
    const tape = (pts, seed) => {
      const P = spline(pts, false, 0.6);
      ctx.save(); ctx.lineCap = 'butt';
      ctx.strokeStyle = rgba(Ls, 0.45); ctx.lineWidth = 7; ctx.stroke(P);
      ctx.strokeStyle = mix(hour(K, '#f3d468'), '#f3d468', 0.45); ctx.lineWidth = 5.4; ctx.stroke(P);
      ctx.strokeStyle = hour(K, C.ink); ctx.lineWidth = 2.6; ctx.setLineDash([0.9, 3.6]); ctx.lineDashOffset = seed; ctx.stroke(P);
      ctx.restore();
    };
    tape([[8, -146], [-2, -138], [-7, -126], [-6 + p.tape * 0.5, -108], [-8 + p.tape, -92]], 0);
    tape([[-11, -146], [-13.4, -134], [-13, -118], [-14.6 + p.tape * 0.8, -104]], 2);
  });

  // --- what he has in his hands ---
  if (p.spade !== null) frame(ctx, handN, p.spade, () => spade(ctx, K, p.earth));
  if (p.bell !== null) frame(ctx, handN, p.bell, () => handbell(ctx, K));
  arm(at(SHOULDER_N), handN, 0);
}

/** All there is to see of him while he digs: the floor coming up, and a hat. `shake`: about to come out of it. */
export function sextonUnder(ctx, K, f, shake) {
  const C = K.pal;
  const r = rng(40 + f);
  const lift = shake ? 5 : 0;
  const mound = spline([[-36, 3, 0.3], [-25, -8 - lift], [-9, -15 - lift - f % 2], [8, -15 - lift + f % 2], [25, -8 - lift], [38, 3, 0.3], [0, 7]], true, 0.6);
  ctx.save();
  ctx.translate(-2, -20 - lift - (f % 2) * 1.6);
  ctx.rotate(((f % 2 ? 7 : -5) * RAD) * (shake ? 1.6 : 1));
  hat(ctx, K);
  ctx.restore();
  paint(ctx, K, mound, { col: C.soil, box: [-36, -17 - lift, 38, 7], kind: 'cyl', axis: 'x', tex: MAT.earth, texUnit: 0.6, ao: 0.5, detail: (c) => clods(c, K, r, 34, -36, -17 - lift, 38, 7) });
  for (let i = 0; i < 9; i++) { // what he throws out behind him
    const x = 14 + r() * 34; const y = -6 - r() * (shake ? 44 : 26); const s = 1.4 + r() * 3;
    paint(ctx, K, ellipse(x * (shake && i % 2 ? -1 : 1), y, s, s * 0.8, r() * 3), { col: C.soil, box: [x - s, y - s, x + s, y + s], kind: 'ball', tex: MAT.earth, texUnit: 0.4, ao: 0.4, cast: false });
  }
}
