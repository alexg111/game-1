// The barrow knight: the brute, and at 1.4 times the size the champion. Drawn FACING LEFT, feet on (0, 0).

import { rgba, mix, darken, lighten } from './color.js';
import { MAT, pattern } from './tex.js';
import { paint, spline, poly, ellipse, rrect, fold, unitScale } from './paint.js';
import { RAD, frame, ik, seg } from './parts.js';

// Joints of the trunk, in its own frame, standing straight.
const HIPS = [0, -66]; // it leans about this point
const SHOULDER_N = [-30, -136];
const SHOULDER_F = [31, -137];
const HIP_N = [-15, -68];
const HIP_F = [17, -70];
const UPPER = 32.9; // the arm that holds the club; the far one is a little longer, because nobody measured
const FORE = 30.3;
const THIGH = 30.6;
const SHIN = 29.4;
const down = (a, len) => [-Math.sin(a * RAD) * len, Math.cos(a * RAD) * len];

/** Standing about: what a pose leaves out, it takes from here. */
const STAND = {
  x: 0, bob: 0, lean: 0, footN: [-18, 0], footF: [26, 0], armN: [109, 158], armF: [-40, -2], club: 12,
  belly: [0, 0], head: [0, 0], crown: 9, sway: 0, rattle: 0,
};

/**
 * The barrow knight: a very large, very well-fed champion of the dead, in plate made for a smaller man and a
 * crown made for a smaller head. About 170 units to the top of his helm.
 * @param {object} [pose] angles are degrees in the picture, not off the trunk
 *   x, bob     the trunk, forward (negative) and down
 *   lean       how far it leans forward from the hips
 *   footN, footF   [x, how far off the ground] of each ankle
 *   armN, armF     [upper arm, forearm]: 0 hangs down, positive swings forward
 *   club       which way the club points: 0 straight up, positive back over his shoulder, negative forward
 *   belly      [x, y] the belly has swung out of place; it arrives everywhere a little after he does
 *   head       [nod forward, sink]; crown: how far the crown has slipped
 *   sway       how far the skirt trails behind; rattle: how far the loose plates have bounced
 */
export function knight(ctx, K, pose) {
  const p = { ...STAND, ...pose };
  const C = K.pal;
  const Ls = K.light.shadowCol;
  const mt = ctx.getTransform();
  const mirrored = mt.a * mt.d - mt.b * mt.c < 0; // painted facing right: the lettering has to be turned back
  const flesh = K.light.amb ? '#f1d3bd' : C.flesh; // pale flesh is what shows up at night
  const rust = (c, x, y, w, h, a = 0.85, u = 0.3) => { c.globalAlpha = a; c.fillStyle = pattern(c, 'rust', u, x, y); c.fillRect(x, y, w, h); c.globalAlpha = 1; };
  const plate = (P, box, kind, extra = {}) => paint(ctx, K, P, {
    col: C.iron, box, kind, tex: MAT.iron, texUnit: 2, gloss: 0.5, ao: 0.7, ...extra,
    detail: (c) => { rust(c, box[0], box[1], box[2] - box[0], box[3] - box[1], 0.55 + 0.35 * K.wear, extra.u || 0.3); if (extra.detail) extra.detail(c); },
  });
  const rivets = (c, pts, r = 0.9) => { for (const [x, y] of pts) { c.fillStyle = rgba(Ls, 0.6); c.beginPath(); c.arc(x + 0.3, y + 0.35, r, 0, Math.PI * 2); c.fill(); c.fillStyle = rgba(lighten(C.iron, 0.3), 0.95); c.beginPath(); c.arc(x, y, r * 0.8, 0, Math.PI * 2); c.fill(); } };
  // dead flesh: pale, blotched, cold in the shadows and a little raw at the knuckles
  const skinTex = [['mottle', 0.9, 'overlay', 0.5], ['blotch', 0.7, 'multiply', 0.22], ['grain', 0.16, 'overlay', 0.2]];
  const blush = (c, x, y, rx, ry, a = 0.3, col = '#b97a70') => { const R = Math.max(rx, ry); const g = c.createRadialGradient(0, 0, 0, 0, 0, R); g.addColorStop(0, rgba(col, a)); g.addColorStop(1, rgba(col, 0)); c.save(); c.translate(x, y); c.scale(rx / R, ry / R); c.fillStyle = g; c.fillRect(-R, -R, 2 * R, 2 * R); c.restore(); };

  // --- joints ---
  const lean = p.lean;
  const intoTrunk = () => { ctx.save(); ctx.translate(p.x + HIPS[0], p.bob + HIPS[1]); ctx.rotate(-lean * RAD); ctx.translate(-HIPS[0], -HIPS[1]); };
  const fromTrunk = ([x, y]) => { const c = Math.cos(lean * RAD); const n = Math.sin(lean * RAD); const dx = x - HIPS[0]; const dy = y - HIPS[1]; return [p.x + HIPS[0] + dx * c + dy * n, p.bob + HIPS[1] - dx * n + dy * c]; };
  const limbFrom = (at, angle, len) => { const d = down(angle + lean, len); return [at[0] + d[0], at[1] + d[1]]; };
  const elbowN = limbFrom(SHOULDER_N, p.armN[0], UPPER);
  const wristN = limbFrom(elbowN, p.armN[1], FORE);
  const fistN = limbFrom(elbowN, p.armN[1], FORE + 8);
  const elbowF = limbFrom(SHOULDER_F, p.armF[0], 40.5);
  const wristF = limbFrom(elbowF, p.armF[1], 28);

  // --- the far arm, at his back ---
  intoTrunk();
  seg(ctx, K, SHOULDER_F, elbowF, 25, 19, flesh, skinTex, { far: 0.75, bulge: 0.06 });
  seg(ctx, K, elbowF, wristF, 18, 13.5, flesh, skinTex, {
    far: 0.75,
    on: (len) => { const f = spline([[-7, len - 2], [7, len - 2], [7.6, len + 7], [3, len + 11], [-5.5, len + 10], [-7.8, len + 4]], true, 0.6); paint(ctx, K, f, { col: flesh, box: [-7.8, len - 2, 7.6, len + 11], kind: 'ball', tex: skinTex, far: 0.75, ao: 0.75 }); },
  });
  ctx.restore();

  // --- legs: thick, short for what they carry; wrapped shins with a plate strapped on that will not go round ---
  const leg = (hip, [fx, lift], far) => {
    const hipP = fromTrunk(hip);
    const ank = [fx, -9 - lift];
    const knee = ik(hipP, ank, THIGH, SHIN, 1);
    seg(ctx, K, hipP, knee, 31, 23, mix(C.hose, C.soilDark, 0.35), MAT.wool, { far, texUnit: 2, detail: (c) => { fold(c, K, [[-10, 22], [0, 26], [10, 21]], 1.2, 0.5); fold(c, K, [[-6, 8], [-3, 16], [-5, 24]], 1, 0.35); } });
    seg(ctx, K, knee, ank, 22, 14.5, mix(C.linen, C.soil, 0.45), MAT.linen, {
      far, bulge: 0.1, texUnit: 2,
      detail: (c) => { for (let y = 3; y < 30; y += 4.6) fold(c, K, [[-11, y + 2.4], [0, y], [11, y + 2.6]], 0.7, 0.45); }, // the winding of the cloth
      on: (len) => {
        // straps first, then the plate: too narrow by a hand's breadth
        for (const y of [8, 20]) { const s = rrect(-9.8, y, 19.6, 2.6, 1); paint(ctx, K, s, { col: C.leatherDark, box: [-9.8, y, 9.8, y + 2.6], kind: 'cyl', axis: 'y', tex: MAT.leather, far, ao: 0.6 }); }
        const gr = spline([[-10.8, 3], [-4.4, 1.6], [-0.6, 3.4], [-1.4, len - 3.6], [-5.6, len - 2.4], [-8.4, len - 3.6]], true, 0.4);
        plate(gr, [-10.8, 1.6, -0.6, len - 2.4], 'cyl', { axis: 'y', far, u: 0.3, detail: (c) => { fold(c, K, [[-6.2, 3], [-6.6, len - 4]], 0.6, 0.4); rivets(c, [[-2.6, 9.3], [-2.9, 21.3]], 0.8); } });
      },
    });
    frame(ctx, ank, Math.min(24, lift * 1.6), () => { // toes up a little as it comes through
      const shoe = spline([[8.4, -4, 0.4], [9, 8.8, 0.3], [-19, 8.8, 0.3], [-20.4, 5.2], [-12.5, 0.4], [-6, -2.6]], true, 0.55);
      plate(shoe, [-20.4, -4, 9, 9], 'cyl', { axis: 'x', far, u: 0.3, detail: (c) => { for (const xx of [-15.4, -11.2, -7]) fold(c, K, [[xx, 8.6], [xx + 2.6, 4], [xx + 6, 0.4]], 0.6, 0.5); } });
    });
  };
  leg(HIP_F, p.footF, 0.7);
  leg(HIP_N, p.footN, 0);

  intoTrunk(); // everything from here up leans together

  // --- what is left of a surcoat, in what was once a royal colour ---
  const hem = (x, y, t) => [x + p.sway * (y + 66) / 38, y, t]; // it hangs from the belt, so the hem swings the furthest
  const rag = spline([[-27, -66, 0.3], hem(-29, -44), hem(-26, -31, 0.25), hem(-21, -35, 0.25), hem(-16.5, -27, 0.25), hem(-10, -33, 0.25), hem(-4, -26, 0.25), hem(2, -34, 0.25), hem(8.5, -29, 0.25), hem(13, -44), [14, -66, 0.3]], true, 0.5);
  paint(ctx, K, rag, {
    col: C.plum, box: [-29 + Math.min(0, p.sway), -66, 14 + Math.max(0, p.sway), -26], kind: 'cyl', axis: 'y', tex: MAT.linen, texUnit: 2, ao: 0.6,
    detail: (c) => { for (const x of [-20, -10, 0, 8]) fold(c, K, [[x * 0.8 - 4, -64], hem(x - 1, -46), hem(x, -30)], 1.1, 0.5); c.globalAlpha = 0.5 * K.wear + 0.3; c.fillStyle = pattern(c, 'grime', 0.5, 4, 2); c.fillRect(-42, -52, 70, 28); c.globalAlpha = 1; },
  });
  // the belt and what hangs from it: two little plates meant to cover the thighs
  const beltP = spline([[-42, -71], [-20, -64], [10, -65], [36, -72], [36, -64], [10, -57], [-20, -56], [-42, -63]], true, 0.5);
  paint(ctx, K, beltP, { col: C.leatherDark, box: [-43, -73, 37, -56], kind: 'cyl', axis: 'x', tex: MAT.leather, texUnit: 2, ao: 0.6 });
  for (const [x, a0, far] of [[26, -8, 0.5], [-36, 9, 0]]) {
    const a = a0 - p.sway * 0.9 - p.rattle * 3;
    frame(ctx, [x, -62], a, () => {
      const t = spline([[-8.6, 0, 0.3], [8.6, 0, 0.3], [9.2, 17], [0, 23], [-9.2, 17]], true, 0.4);
      plate(t, [-9.2, 0, 9.2, 23], 'cyl', { axis: 'y', far, u: 0.3, detail: (c) => { fold(c, K, [[0, 2], [0, 21]], 0.7, 0.4); rivets(c, [[-5.4, 3], [5.4, 3]], 0.9); } });
    });
  }

  // --- the body: back and flank first, then the belly, which hangs over the belt ---
  const torso = spline([
    [-17, -150], [-30, -146], [-41, -138], [-44, -126, 0.5], [-46, -108], [-44, -84], [-30, -64], [-6, -60],
    [12, -63, 0.45], [28, -65], [41, -73], [47, -92], [47, -116], [43, -134], [34, -144], [16, -150],
  ], true, 0.6);
  paint(ctx, K, torso, {
    col: flesh, box: [-47, -151, 48, -59], kind: 'ball', tex: skinTex, ao: 0.75,
    detail: (c) => {
      blush(c, 36, -84, 16, 22, 0.25, '#8d86a8'); // the cold of the grave, in the flank
      fold(c, K, [[22, -68], [36, -76], [45, -90]], 1.4, 0.5); // a roll above the hip
      fold(c, K, [[30, -100], [40, -104], [46, -112]], 1.1, 0.35);
    },
  });
  const belly = spline([[-40, -124], [-53, -104], [-56, -84], [-49, -66], [-32, -56], [-10, -55], [10, -63], [21, -82], [20, -104], [8, -120], [-16, -128]], true, 0.62);
  ctx.save();
  ctx.translate(p.belly[0] - 16, p.belly[1] - 126); // it hangs from the ribs: what moves is the bottom of it
  ctx.transform(1, 0, p.belly[0] * 0.012, 1 + p.belly[1] * 0.012, 0, 0);
  ctx.translate(16, 126);
  paint(ctx, K, belly, {
    col: flesh, box: [-56, -128, 21, -55], kind: 'ball', tex: skinTex, ao: 0.5, light: 0.85, contour: false, castK: 0.8, rim: false,
    detail: (c) => {
      blush(c, -24, -84, 26, 22, 0.2, '#c98f86');
      blush(c, -30, -60, 30, 9, 0.4, '#8b7a8f'); // the underside, where it hangs
      // the navel, deep set, and the line that runs down from it
      c.fillStyle = rgba(mix(flesh, Ls, 0.75), 0.9); c.beginPath(); c.ellipse(-27, -83, 1.9, 3.4, 0.15, 0, Math.PI * 2); c.fill();
      c.strokeStyle = rgba(lighten(flesh, 0.3), 0.6); c.lineWidth = 0.9; c.beginPath(); c.ellipse(-27, -83, 3.0, 4.6, 0.15, 0.5, 2.4); c.stroke();
      fold(c, K, [[-27, -79], [-28, -70], [-27, -61]], 0.8, 0.25);
      // stretch marks: he did not get this way overnight
      c.strokeStyle = rgba(lighten(flesh, 0.28), 0.5); c.lineWidth = 0.6; c.lineCap = 'round';
      for (const [x, y, l] of [[-46, -80, 7], [-44, -74, 6], [-41, -69, 5], [4, -74, 6], [8, -80, 6]]) { c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + l * 0.5, y + 1.6, x + l, y + 0.4); c.stroke(); }
      // MUM, in a heart: done long ago, by somebody with a needle and no ruler
      c.save();
      c.translate(-1, -99); c.rotate(-0.1);
      const heart = new Path2D();
      heart.moveTo(0, 12.5); heart.bezierCurveTo(-15, 1.5, -13.5, -11.5, -5.6, -10.4); heart.bezierCurveTo(-2.2, -9.8, 0, -6.4, 0, -4.6); heart.bezierCurveTo(0, -6.4, 2.2, -9.8, 5.6, -10.4); heart.bezierCurveTo(13.5, -11.5, 15, 1.5, 0, 12.5);
      c.lineJoin = 'round';
      c.strokeStyle = rgba(C.tattoo, 0.2); c.lineWidth = 2.6; c.stroke(heart);
      c.strokeStyle = rgba(C.tattoo, 0.75); c.lineWidth = 1.15; c.stroke(heart);
      const band = new Path2D(); band.moveTo(-16.5, -3.4); band.quadraticCurveTo(0, -6.4, 16.5, -5.2); band.lineTo(17.2, 3.4); band.quadraticCurveTo(0, 2.4, -15.8, 5.2); band.closePath();
      c.fillStyle = mix(flesh, '#ffffff', 0.12); c.fill(band); c.strokeStyle = rgba(C.tattoo, 0.75); c.lineWidth = 1; c.stroke(band);
      // lettered by hand, not set in a font; and it reads the right way whichever way he faces
      if (mirrored) c.scale(-1, 1);
      c.rotate(mirrored ? 0.03 : -0.05);
      c.strokeStyle = rgba(C.tattoo, 0.9); c.lineWidth = 1.75; c.lineCap = 'round'; c.lineJoin = 'round';
      c.beginPath();
      c.moveTo(-11.2, 2.6); c.lineTo(-10.4, -3.0); c.lineTo(-7.9, 0.6); c.lineTo(-5.6, -3.2); c.lineTo(-4.6, 2.5);
      c.moveTo(-2.3, -3.2); c.bezierCurveTo(-2.9, 3.8, 2.9, 3.6, 2.3, -3.4);
      c.moveTo(4.7, 2.3); c.lineTo(5.5, -3.5); c.lineTo(7.9, 0.2); c.lineTo(10.2, -3.7); c.lineTo(11.2, 2.0);
      c.stroke();
      c.restore();
    },
  });
  // a sticking plaster, applied with care
  frame(ctx, [-39, -99], -62, () => {
    const pl = rrect(-9.5, -3.9, 19, 7.8, 3.6);
    paint(ctx, K, pl, { col: C.plaster, box: [-9.5, -3.9, 9.5, 3.9], kind: 'cyl', axis: 'x', tex: MAT.linen, ao: 0.5, castK: 0.6, detail: (c) => { c.fillStyle = rgba(lighten(C.plaster, 0.3), 0.8); c.fillRect(-3.2, -3.9, 6.4, 7.8); c.fillStyle = rgba(darken(C.plaster, 0.4), 0.6); for (const x of [-6.9, -5.2, 5.2, 6.9]) for (const y of [-1.3, 1.3]) { c.beginPath(); c.arc(x, y, 0.36, 0, Math.PI * 2); c.fill(); } } });
  });

  // its edge pixels are only half covered by the shading above, and pale flesh on pale flesh shows them as a dotted line
  ctx.globalCompositeOperation = 'source-atop';
  ctx.strokeStyle = rgba(mix(flesh, Ls, 0.75), 0.55); ctx.lineWidth = 1.7 / Math.min(1.7, unitScale(ctx)); ctx.stroke(belly);
  ctx.restore();

  // --- the breastplate: it was made for somebody else, and sits on him like a bib. The straps do what they can ---
  for (const [x1, y1, x2, y2] of [[18, -122, 45, -112], [16, -138, 43, -131]]) { const P = poly([[x1, y1 - 2.2], [x2, y2 - 2.2], [x2, y2 + 2.2], [x1, y1 + 2.2]]); paint(ctx, K, P, { col: C.leather, box: [x1, Math.min(y1, y2) - 3, x2, Math.max(y1, y2) + 3], kind: 'cyl', axis: 'x', tex: MAT.leather, texUnit: 2, ao: 0.5 }); }
  ctx.save(); ctx.translate(0, p.rattle);
  const bp = spline([[-30, -147, 0.4], [-38, -134], [-39, -121, 0.4], [-33, -115, 0.35], [-8, -112, 0.4], [16, -116, 0.35], [21, -123, 0.4], [20, -137], [13, -148, 0.4], [-8, -151]], true, 0.6);
  plate(bp, [-39, -151, 21, -112], 'ball', {
    u: 0.42, light: 1.2, rimK: 0.35,
    detail: (c) => {
      fold(c, K, [[-12, -150], [-15, -131], [-12, -113]], 1.0, 0.5); // the keel down the middle
      c.strokeStyle = rgba(Ls, 0.5); c.lineWidth = 1.5; c.lineJoin = 'round'; c.beginPath(); c.moveTo(-36.5, -120.5); c.quadraticCurveTo(-8, -115.5, 18, -121); c.stroke(); // the rolled lower edge
      c.strokeStyle = rgba(K.light.keyCol, 0.4); c.lineWidth = 0.7; c.beginPath(); c.moveTo(-36, -118.4); c.quadraticCurveTo(-8, -113.6, 17, -119); c.stroke();
      rivets(c, [[-33, -127], [-31, -138], [15, -128], [15, -139]], 1.1);
      c.fillStyle = rgba(Ls, 0.5); c.beginPath(); c.ellipse(1, -133, 4.4, 3.2, 0.3, 0, Math.PI * 2); c.fill(); // a dent
      c.strokeStyle = rgba(K.light.keyCol, 0.45); c.lineWidth = 0.6; c.beginPath(); c.ellipse(1, -133, 4.4, 3.2, 0.3, 0.6, 2.6); c.stroke();
    },
  });
  ctx.restore();
  // far shoulder plate, behind the helm
  plate(ellipse(31, -142 + p.rattle * 1.4, 13, 9.5, 0.3), [18, -154, 44, -129], 'ball', { far: 0.7, u: 0.35 });

  // --- neck, chins, and the helm perched on top: a bucket that stops at the ears ---
  const chins = spline([[-20, -149], [-25.5, -153], [-24.5, -159, 0.5], [-19, -162], [5, -162], [9.5, -157], [9, -150], [-5, -146]], true, 0.6);
  paint(ctx, K, chins, {
    col: flesh, box: [-25.5, -162, 9.5, -146], kind: 'cyl', axis: 'x', tex: skinTex, ao: 0.6,
    detail: (c) => { blush(c, -17, -156, 10, 5, 0.42); fold(c, K, [[-23.5, -154.6], [-12, -150.4], [6, -153.6]], 0.8, 0.55); c.fillStyle = rgba('#4d4038', 0.3); c.beginPath(); c.ellipse(-17, -157.5, 8, 3.4, 0.1, 0, Math.PI * 2); c.fill(); },
  });
  frame(ctx, [-7, -158 + p.head[1]], -4 - p.head[0], () => {
    const helm = spline([[-11.4, 1.5, 0.3], [-12.4, -11, 0.4], [-10.4, -21], [0, -24.6], [10.4, -21], [12.4, -11, 0.4], [11.4, 1.5, 0.3], [0, 2.8]], true, 0.6);
    plate(helm, [-12.5, -24.7, 12.5, 2.8], 'cyl', {
      axis: 'y', u: 0.26, light: 1.15,
      detail: (c) => {
        c.fillStyle = '#07060a'; c.fillRect(-11.6, -13.4, 13.2, 2.2); // the sight
        c.fillStyle = rgba(Ls, 0.6); c.fillRect(-11.6, -11.0, 13.2, 0.7);
        c.fillStyle = rgba('#07060a', 0.95); for (const [x, y] of [[-9.4, -6.6], [-9.4, -3.8], [-6.8, -5.2], [-6.8, -2.4], [-4.2, -6.6], [-4.2, -3.8]]) { c.beginPath(); c.arc(x, y, 0.62, 0, Math.PI * 2); c.fill(); } // breathing holes
        fold(c, K, [[3.2, -24], [3.6, -10], [3.2, 2.4]], 0.6, 0.5); // the seam where it was riveted up
        rivets(c, [[5.2, -19.5], [5.4, -10.5], [5.2, -1.5]], 0.75);
        c.fillStyle = rgba(Ls, 0.5); c.beginPath(); c.ellipse(8.2, -15.4, 2.2, 3.0, 0.3, 0, Math.PI * 2); c.fill(); // a dent
        c.strokeStyle = rgba(Ls, 0.55); c.lineWidth = 0.7; c.beginPath(); c.moveTo(-12, -16.6); c.lineTo(12, -16.6); c.stroke(); // the brow band
      },
    });
    // the crown: gold, three points, and no bigger than an egg cup
    frame(ctx, [1.6 + Math.max(0, p.crown - 9) * 0.16, -24.6 + Math.max(0, p.crown - 9) * 0.07], p.crown, () => {
      const crown = poly([[-5.6, 0.9], [-6.2, -5.4], [-3.7, -2.7], [-2.0, -6.9], [0, -3.1], [2.0, -6.9], [3.7, -2.7], [6.2, -5.4], [5.6, 0.9]]);
      paint(ctx, K, crown, { col: C.gold, box: [-6.2, -6.9, 6.2, 0.9], kind: 'cyl', axis: 'y', tex: MAT.tin, gloss: 1.2, ao: 0.6, light: 1.5, detail: (c) => { c.fillStyle = rgba(darken(C.gold, 0.35), 0.8); c.fillRect(-6.4, -0.6, 12.8, 0.5); c.fillStyle = C.tomato; c.beginPath(); c.arc(0, -1.5, 0.95, 0, Math.PI * 2); c.fill(); c.fillStyle = C.gem; c.beginPath(); c.arc(-3.7, -1.3, 0.7, 0, Math.PI * 2); c.arc(3.7, -1.3, 0.7, 0, Math.PI * 2); c.fill(); } });
    });
  });

  // --- the near arm, raised, and the club in its fist ---
  frame(ctx, fistN, p.club + lean, () => {
    // half a tree, banded with iron, the bark still on in places
    const len = 66;
    const P = spline([[-3.6, 12, 0.4], [-3.8, -6], [-5.6, -len * 0.45], [-10.6, -len * 0.72], [-11.8, -len * 0.9], [-6.4, -len - 3.2], [5.4, -len - 2.8], [11.6, -len * 0.88], [10.4, -len * 0.7], [5.6, -len * 0.45], [3.8, -6], [3.6, 12, 0.4]], true, 0.6);
    paint(ctx, K, P, {
      col: C.wood, box: [-11.8, -len - 3.3, 11.7, 12], kind: 'cyl', axis: 'y', tex: MAT.wood, texUnit: 2.2, ao: 0.7,
      detail: (c) => {
        for (let i = 0; i < 6; i++) { const x = -7.4 + i * 2.9; fold(c, K, [[x * 0.4, -8], [x * 0.75, -len * 0.5], [x, -len * 0.97]], 0.6, 0.4); }
        c.fillStyle = rgba(Ls, 0.6); c.beginPath(); c.ellipse(3.6, -len * 0.8, 2.3, 3.3, 0.2, 0, Math.PI * 2); c.fill(); c.beginPath(); c.ellipse(-5.6, -len * 0.66, 1.5, 2.3, 0, 0, Math.PI * 2); c.fill(); // knots
        for (const y of [-len * 0.6, -len * 0.95]) { c.fillStyle = C.ironDark; c.fillRect(-12.5, y, 25, 4.4); rust(c, -12.5, y, 25, 4.4, 0.8, 0.2); c.fillStyle = rgba(Ls, 0.5); c.fillRect(-12.5, y + 4.4, 25, 1.3); rivets(c, [[-6, y + 2.2], [0, y + 2.2], [6, y + 2.2]], 0.8); }
      },
    });
  });
  seg(ctx, K, SHOULDER_N, elbowN, 27, 20, flesh, skinTex, { bulge: 0.08, detail: (c) => { blush(c, 0, 33, 11, 8, 0.35); } });
  seg(ctx, K, elbowN, wristN, 20, 14, flesh, skinTex, {
    on: (len) => {
      // a vambrace that has been let out as far as it will go, and then a bit
      for (const y of [7, 19]) { const s = rrect(-9.4, y, 18.8, 2.4, 1); paint(ctx, K, s, { col: C.leatherDark, box: [-9.4, y, 9.4, y + 2.4], kind: 'cyl', axis: 'y', tex: MAT.leather, ao: 0.6 }); }
      const vb = spline([[-9.6, 3.6], [-2.6, 2.4], [-1.2, len - 5], [-7.6, len - 4]], true, 0.35);
      plate(vb, [-9.6, 2.4, -1.2, len - 4], 'cyl', { axis: 'y', u: 0.3, detail: (c) => { rivets(c, [[-3.4, 8.2], [-3.2, 20.2]], 0.75); } });
      const fist = spline([[-7.4, len - 2.6], [7, len - 2.6], [8.4, len + 5], [5.6, len + 11.4], [-4.4, len + 12], [-8.4, len + 5.4]], true, 0.6);
      paint(ctx, K, fist, {
        col: flesh, box: [-8.4, len - 2.6, 8.4, len + 12], kind: 'ball', tex: skinTex, ao: 0.75,
        detail: (c) => { blush(c, 0, len + 9, 8, 5, 0.45); for (const x of [-4.2, -0.4, 3.4]) fold(c, K, [[x, len + 3.4], [x + 0.4, len + 11.6]], 0.6, 0.45); },
      });
    },
  });
  // the near shoulder plate sits on top of everything: a saucer on a ham
  frame(ctx, [-33, -140 + p.rattle * 1.4], -20 + (p.armN[0] + lean - 109) * 0.12, () => {
    const pd = spline([[-14.5, 3.4], [-13.5, -4.6], [-4, -9.6], [8, -8.2], [14.5, -1.4], [13.4, 5.6], [0, 8.6]], true, 0.6);
    plate(pd, [-14.5, -9.6, 14.5, 8.6], 'ball', { u: 0.36, light: 1.2, detail: (c) => { c.strokeStyle = rgba(Ls, 0.5); c.lineWidth = 1.1; c.beginPath(); c.moveTo(-13.5, 2.2); c.quadraticCurveTo(0, 7.4, 13, 3.6); c.stroke(); rivets(c, [[-9.5, 3.6], [0, 6.0], [9.5, 3.9]], 0.85); } });
  });
  ctx.restore();
}
