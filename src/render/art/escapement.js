// The Great Escapement: the clock the Foundry goes by, and the head of the household. A long case with a pendulum behind the glass, a
// dial for a face, and the works that let the time out one tooth at a time worn behind it like a ruff. Drawn FACING LEFT, feet on
// (0, 0), about 184 units to the top of its finial. Its moustache is its hands: they say what time it is, and what it thinks of it.

import { dial } from './clockwork.js';
import { chipped, PLATE, rivet, windingKey } from './footman.js';
import { darken, lighten, mix, rgba } from './color.js';
import { ellipse, fold, glow, paint, poly, rrect, spline, strand } from './paint.js';
import { RAD, along, frame, ik, seg } from './parts.js';
import { MAT, pattern } from './tex.js';

const TAU = Math.PI * 2;
const WOOD = '#5a2f2a';
const INKY = '#241f28';
const HIPS = [2, -48];
const FACE = [-3, -140];

/** Standing over somebody: what a pose leaves out, it takes from here. */
const STAND = {
  x: 0, y: 0, bob: 0, lean: 1, footN: [-14, 0], footF: [18, 0], handN: [-34, -74], handF: [40, -70], bend: [-1, 1], tash: [-30, 30], jaw: 0, wheel: 0, swing: 0, bob2: 0, out: null, broken: 0, look: 0, head: [0, 0], heat: 0, dead: false,
};

/** The wheel that does the letting out: `n` hooked teeth. The middle of it at (0, 0), `R` to the ends of them. */
export function escapeWheel(ctx, K, R, turn, n = 15) {
  const C = K.pal;
  const P = new Path2D();
  for (let i = 0; i < n; i++) { const a = turn + (i / n) * TAU; const b = turn + ((i + 0.62) / n) * TAU; const p = (t, r) => [Math.cos(t) * r, Math.sin(t) * r]; if (i) P.lineTo(...p(a - 0.05, R * 0.8)); else P.moveTo(...p(a - 0.05, R * 0.8)); P.lineTo(...p(a, R)); P.lineTo(...p(a + 0.07, R)); P.quadraticCurveTo(...p((a + b) / 2, R * 0.82), ...p(b, R * 0.8)); }
  P.closePath();
  // the holes between its spokes are holes
  for (let i = 0; i < 5; i++) { const a = turn + (i / 5) * TAU; const H = new Path2D(); H.arc(0, 0, R * 0.68, a + 0.12, a + TAU / 5 - 0.12); H.arc(0, 0, R * 0.26, a + TAU / 5 - 0.3, a + 0.3, true); H.closePath(); P.addPath(H); }
  paintEvenOdd(ctx, K, P, R, C.brass);
  paint(ctx, K, ellipse(0, 0, R * 0.16, R * 0.16), { col: C.copper, box: [-R * 0.16, -R * 0.16, R * 0.16, R * 0.16], kind: 'ball', gloss: 1, ao: 0.4 });
}

/** paint() clips to a path by its winding; a wheel wants the other rule. A smaller job of it: metal, light, edge. */
function paintEvenOdd(ctx, K, P, R, col) {
  ctx.save();
  ctx.fillStyle = col; ctx.fill(P, 'evenodd'); ctx.clip(P, 'evenodd');
  ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = 0.6; ctx.fillStyle = pattern(ctx, 'mottle', R * 0.012, 3, 7); ctx.fillRect(-R, -R, R * 2, R * 2);
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 0.55; ctx.fillStyle = pattern(ctx, 'lichen', R * 0.01, 9, 2); ctx.fillRect(-R, -R, R * 2, R * 2); ctx.globalAlpha = 1;
  const [lx, ly] = K.light.dir;
  ctx.globalCompositeOperation = 'multiply'; let g = ctx.createLinearGradient(lx * R, ly * R, -lx * R, -ly * R); g.addColorStop(0, rgba(K.light.shadowCol, 0)); g.addColorStop(0.4, rgba(K.light.shadowCol, 0.05)); g.addColorStop(1, rgba(K.light.shadowCol, 0.75)); ctx.fillStyle = g; ctx.fillRect(-R, -R, R * 2, R * 2);
  ctx.globalCompositeOperation = 'screen'; g = ctx.createLinearGradient(lx * R, ly * R, 0, 0); g.addColorStop(0, rgba(K.light.keyCol, 0.55)); g.addColorStop(1, rgba(K.light.keyCol, 0)); ctx.fillStyle = g; ctx.fillRect(-R, -R, R * 2, R * 2);
  ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(K.light.shadowCol, 0.6); ctx.lineWidth = R * 0.05; ctx.stroke(P);
  ctx.restore();
}

/** The pendulum, from its top at (0, 0), hanging along +y: a rod `len` long and a bob the size of a warming pan. */
export function pendulum(ctx, K, len, r = 13) {
  const C = K.pal;
  paint(ctx, K, rrect(-1.6, 0, 3.2, len, 1), { col: C.brass, box: [-1.6, 0, 1.6, len], kind: 'cyl', axis: 'y', gloss: 1, tex: MAT.tin, texUnit: 2, ao: 0.5 });
  paint(ctx, K, ellipse(0, len, r, r), { col: C.gold, box: [-r, len - r, r, len + r], kind: 'ball', gloss: 1.3, tex: MAT.tin, texUnit: 2, ao: 0.6, light: 1.2, detail: (c) => { c.strokeStyle = rgba(K.light.shadowCol, 0.5); c.lineWidth = 1; c.beginPath(); c.arc(0, len, r * 0.72, 0, TAU); c.stroke(); } });
}

/** A white glove and what holds it on, at (0, 0) with the fingers along +y. `point`: one finger out. */
function bigGlove(ctx, K, far, o) {
  paint(ctx, K, spline([[-5.6, -2, 0.3], [-7, 4], [-5.6, 11], [0, 13], [5.6, 11], [6.8, 4], [5.4, -2, 0.3]], true, 0.6), { col: '#f4eee0', box: [-7, -2, 6.8, 13], kind: 'ball', tex: MAT.linen, texUnit: 1.8, far, ao: 0.6, light: 1.1, detail: (c) => { for (const x of [-3, 0.2, 3.4]) fold(c, K, [[x, 5], [x, 13]], 0.7, 0.5); } });
  if (o.point) paint(ctx, K, rrect(-2.4, 9, 4.2, 11, 2), { col: '#f4eee0', box: [-2.4, 9, 1.8, 20], kind: 'cyl', axis: 'y', tex: MAT.linen, far, ao: 0.4 });
  paint(ctx, K, rrect(-6.4, -5, 12.8, 5, 1.6), { col: '#8c2f38', box: [-6.4, -5, 6.4, 0], kind: 'cyl', axis: 'y', tex: PLATE, gloss: 0.6, far, ao: 0.5 });
}

/**
 * @param {object} [pose] what differs from STAND: x, y (how far off the floor), bob, lean of the case; footN, footF: [x, how far off the floor]; handN, handF: where its hands
 *   are; bend: which way each elbow goes; tash: [near, far] degrees each half of its moustache is below level; wheel: radians; swing: degrees the pendulum behind the glass is out;
 *   out: [x, y, degrees] when the pendulum is in its hand instead; high: its near hand is over its head; point: a finger out; head: [nod, sink]; heat: 0..1; dead: it has run down;
 *   broken: which of its parts are gone, as bits: 1 the pendulum, 2 the weights at its shoulders, 4 the key in its back (ENEMIES.escapement.breakable)
 */
export function escapement(ctx, K, pose) {
  const p = { ...STAND, ...pose };
  const C = K.pal;
  ctx.save();
  ctx.translate(0, -p.y);
  const cos = Math.cos(p.lean * RAD);
  const sin = Math.sin(p.lean * RAD);
  const at = ([x, y]) => { const dx = x - HIPS[0]; const dy = y - HIPS[1]; return [p.x + HIPS[0] + dx * cos + dy * sin, p.bob + HIPS[1] - dx * sin + dy * cos]; };
  const inCase = (fn) => { ctx.save(); ctx.translate(...at(HIPS)); ctx.rotate(-p.lean * RAD); ctx.translate(-HIPS[0], -HIPS[1]); fn(); ctx.restore(); };
  const ball = ([x, y], r, far) => paint(ctx, K, ellipse(x, y, r, r), { col: far ? darken(C.brass, 0.25) : C.brass, box: [x - r, y - r, x + r, y + r], kind: 'ball', gloss: 1, ao: 0.5, tex: MAT.tin, texUnit: 2 });
  const rod = (a, b, w, far) => seg(ctx, K, a, b, w, w * 0.8, far ? darken(C.brass, 0.1) : C.brass, MAT.tin, { far, texUnit: 2, gloss: 1 });
  const arm = (sh, to, far, bend) => {
    const from = at(sh);
    const elbow = ik(from, to, 34, 33, bend);
    seg(ctx, K, from, along(from, elbow, 20), 14, 11, '#8c2f38', PLATE, { far, texUnit: 2, gloss: 0.6 }); // a sleeve, as far as the budget went
    rod(along(from, elbow, 16), elbow, 7, far);
    rod(elbow, to, 6.4, far);
    ball(elbow, 5.6, far); ball(from, 7, far);
    frame(ctx, to, (Math.atan2(-(to[0] - elbow[0]), to[1] - elbow[1]) / RAD), () => bigGlove(ctx, K, far, { point: p.point && !far }));
  };
  const leg = (hx, [fx, lift], far) => {
    const hip = at([hx, -46]);
    const ank = [fx, -7 - lift];
    const knee = ik(hip, ank, 21, 21, 1);
    rod(hip, knee, 9, far); rod(knee, ank, 7.4, far); ball(knee, 5.6, far);
    // its feet are pallets: one catches while the other lets go
    frame(ctx, ank, Math.min(30, lift * 1.4), () => paint(ctx, K, spline([[6, -5, 0.3], [9, 6.6, 0.1], [-13, 7, 0.1], [-19, 1.6, 0.2], [-15.6, 2, 0.2], [-6, -4, 0.3]], true, 0.4), { col: C.iron, box: [-19, -5, 9, 7], kind: 'cyl', axis: 'x', gloss: 0.8, tex: MAT.iron, texUnit: 2, far, ao: 0.5 }));
  };
  const gone = (bit) => (p.broken & bit) !== 0;
  /** A weight at its shoulder: it hangs straight down, whatever the case is doing. Or what is left of the chain. */
  const weight = (x, far) => {
    ctx.save(); ctx.translate(...at([x, -121])); ctx.rotate((p.swing * -0.25 + (gone(2) ? (far ? -16 : 12) : 0)) * RAD);
    const links = new Path2D(); for (let i = 0; i < (gone(2) ? 2 : 3); i++) { links.moveTo(0, i * 5); links.ellipse(0, i * 5 + 2.4, i % 2 ? 1.1 : 1.9, 2.9, 0, -Math.PI / 2, TAU - Math.PI / 2); }
    strand(ctx, K, links, C.iron, 1.2, { dark: C.ironDark, light: lighten(C.iron, 0.25) });
    if (!gone(2)) { ctx.translate(0, 47); ctx.scale(0.62, 0.62); clockWeight(ctx, K, 0); if (far) { ctx.globalAlpha = 0.28; ctx.fillStyle = K.light.shadowCol; ctx.fill(rrect(-16, -54, 32, 54, 3)); } }
    ctx.restore();
  };
  const holdOut = () => { if (p.out && !gone(1)) { ctx.save(); ctx.translate(p.out[0], p.out[1]); ctx.rotate(p.out[2] * RAD); pendulum(ctx, K, 62, 15); ctx.restore(); } };

  // the works, behind its head, the key they are wound with, and the yoke its weights hang from
  inCase(() => {
    ctx.save(); ctx.translate(28, -152); ctx.rotate(-14 * RAD);
    if (gone(4)) { // it went off at the neck, and what turned it is showing
      paint(ctx, K, poly([[0, -3], [24, -3], [27, -1], [24.6, 0.6], [26.4, 2.6], [0, 3]]), { col: C.brass, box: [0, -3, 27, 3], kind: 'cyl', axis: 'x', gloss: 1, tex: MAT.tin, texUnit: 2, ao: 0.5 });
      ctx.strokeStyle = '#fff0c0'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(24, -3); ctx.lineTo(27, -1); ctx.lineTo(24.6, 0.6); ctx.lineTo(26.4, 2.6); ctx.stroke();
    } else { ctx.translate(9, 0); windingKey(ctx, K, p.dead ? 62 : (p.wheel / TAU) * 900, 3.4); }
    ctx.restore();
    ctx.save(); ctx.translate(4, -134); escapeWheel(ctx, K, 50, p.wheel); ctx.restore();
    paint(ctx, K, spline([[-36, -119, 0.4], [-34, -124], [0, -118], [34, -124], [36, -119, 0.4], [0, -111]], true, 0.5), { col: C.brass, box: [-36, -124, 36, -111], kind: 'cyl', axis: 'x', gloss: 1, tex: MAT.tin, texUnit: 2, ao: 0.5 });
  });
  weight(33, true);
  arm([20, -104], p.handF, 0.7, p.bend[1]);
  if (p.high) arm([-20, -103], p.handN, 0, p.bend[0]); // up past its ear, not across its face
  leg(10, p.footF, 0.7);
  leg(-8, p.footN, 0);
  inCase(() => {
    // the case: plinth, trunk with its door, and a hood over the top of that
    paint(ctx, K, spline([[-20, -108, 0.2], [-22, -58], [-27, -52, 0.3], [-27, -40, 0.2], [27, -40, 0.2], [27, -52, 0.3], [22, -58], [20, -108, 0.2]], true, 0.3), {
      col: WOOD, box: [-27, -108, 27, -40], kind: 'cyl', axis: 'y', tex: MAT.wood, texUnit: 1.9, gloss: 0.5, ao: 0.6, light: 1.3,
      detail: (c) => { c.strokeStyle = rgba(K.light.shadowCol, 0.6); c.lineWidth = 1.2; c.strokeRect(-23, -51, 46, 8); c.globalAlpha = 0.5; c.fillStyle = pattern(c, 'grime', 0.5, 4, 9); c.fillRect(-28, -108, 56, 68); c.globalAlpha = 1; },
    });
    const G = rrect(-15.4, -103, 23, 45, 3);
    paint(ctx, K, rrect(-17.6, -105.4, 27.4, 49.8, 4), { col: C.brass, box: [-17.6, -105.4, 9.8, -55.6], kind: 'soft', gloss: 1, tex: MAT.tin, texUnit: 2, ao: 0.4 });
    ctx.save(); ctx.fillStyle = '#17131c'; ctx.fill(G); ctx.clip(G);
    if (gone(1)) { // nothing in there but the hook, and a door with most of its glass out
      glow(ctx, -4, -62, 18, '#4a6a8a', 0.35);
      strand(ctx, K, new Path2D('M -4 -106 L -4 -99 L -1.6 -95.6'), C.brass, 1.6, { dark: C.ironDark, light: lighten(C.brass, 0.3) });
      for (const shard of [[[-15.4, -103], [-3, -103], [-9, -95], [-12, -97], [-15.4, -84]], [[7.6, -103], [7.6, -86], [3.6, -96], [1, -103]], [[-15.4, -58], [-15.4, -70], [-11, -65], [-6, -67], [-1, -58]], [[7.6, -58], [7.6, -73], [4, -64], [1.4, -58]]]) { const P = poly(shard); ctx.fillStyle = rgba('#dff4ff', 0.4); ctx.fill(P); ctx.strokeStyle = rgba('#ffffff', 0.75); ctx.lineWidth = 0.7; ctx.stroke(P); }
    } else {
      glow(ctx, -4, -62, 24, p.dead ? '#4a6a8a' : '#ffa24a', 0.5 + 0.4 * p.heat);
      if (!p.out) { ctx.translate(-4, -106); ctx.rotate(p.swing * RAD); pendulum(ctx, K, 34, 7.6); }
    }
    ctx.restore();
    if (!gone(1)) { ctx.save(); ctx.clip(G); ctx.fillStyle = rgba('#dff4ff', 0.16); ctx.beginPath(); ctx.moveTo(-15, -70); ctx.lineTo(4, -104); ctx.lineTo(11, -104); ctx.lineTo(-10, -58); ctx.lineTo(-16, -58); ctx.fill(); ctx.restore(); }
    // a tail coat, painted down either side of the door, and a stripe of medals for punctuality
    for (const [x0, x1] of [[-21.6, -18], [11, 21.6]]) paint(ctx, K, poly([[x0, -107], [x1, -107], [x1 + 0.6, -57], [x0 - 0.4, -57]]), { col: '#8c2f38', box: [x0 - 0.4, -107, x1 + 0.6, -57], kind: 'soft', tex: PLATE, texUnit: 2, gloss: 0.7, ao: 0.4, detail: (c) => chipped(c, K, x0, -108, 14, 52, 6, 0.6) });
    for (const [i, col] of ['#eabb3e', '#aab2b4', '#4fa0e8'].entries()) { ctx.fillStyle = col; ctx.fillRect(12.8 + i * 2.8, -99, 2, 5); ctx.beginPath(); ctx.arc(13.8 + i * 2.8, -92, 1.5, 0, TAU); ctx.fill(); }
    for (const y of [-86, -78, -70, -62]) rivet(ctx, K, 14.6, y, 1.4);
  });
  // the hood, and its face
  const [hx, hy] = at(FACE);
  frame(ctx, [hx, hy + p.head[1]], -p.lean * 0.5 - p.head[0], () => {
    paint(ctx, K, spline([[-27, 28, 0.2], [-27, 22, 0.2], [-24, 20, 0.2], [-24, -18, 0.2], [-27, -21, 0.2], [-17, -31, 0.4], [-9, -29, 0.5], [-4, -34, 0.2], [4, -34, 0.2], [9, -29, 0.5], [17, -31, 0.4], [27, -21, 0.2], [24, -18, 0.2], [24, 20, 0.2], [27, 22, 0.2], [27, 28, 0.2]], true, 0.4), {
      col: WOOD, box: [-27, -34, 27, 28], kind: 'soft', tex: MAT.wood, texUnit: 1.9, gloss: 0.5, ao: 0.5, light: 1.25,
      detail: (c) => { c.strokeStyle = rgba(K.light.shadowCol, 0.6); c.lineWidth = 1.2; c.beginPath(); c.moveTo(-28, 21); c.lineTo(28, 21); c.moveTo(-28, -19.6); c.lineTo(28, -19.6); c.stroke(); c.globalAlpha = 0.45; c.fillStyle = pattern(c, 'grime', 0.5, 2, 3); c.fillRect(-28, -35, 56, 64); c.globalAlpha = 1; },
    });
    for (const x of [-22, 22]) paint(ctx, K, spline([[x - 2, -25, 0.3], [x - 3, -29], [x, -35, 0.3], [x + 3, -29], [x + 2, -25, 0.3]], true, 0.6), { col: C.brass, box: [x - 3, -35, x + 3, -25], kind: 'ball', gloss: 1, ao: 0.4 });
    paint(ctx, K, spline([[-6, -33, 0.3], [-7, -38], [-3, -44], [0, -47, 0.3], [3, -44], [7, -38], [6, -33, 0.3]], true, 0.6), { col: C.brass, box: [-7, -47, 7, -33], kind: 'ball', gloss: 1.2, tex: MAT.tin, ao: 0.5 }); // a small bell, for a hat
    dial(ctx, K, -2, 0, 20.6, 12, 0, { col: mix('#f3e8cf', '#ffb888', p.heat * 0.5) });
    // it has no use for the hands up there. It wears them
    paint(ctx, K, ellipse(-2, 0, 14, 14), { col: mix('#f3e8cf', '#ffb888', p.heat * 0.5), box: [-16, -14, 12, 14], kind: 'ball', ao: 0, gloss: 0.4, tex: PLATE, shade: 0.5 });
    ctx.save(); ctx.strokeStyle = C.brass; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(-2, 0, 21, 0, TAU); ctx.stroke(); ctx.strokeStyle = rgba('#fff2c4', 0.8); ctx.lineWidth = 0.7; ctx.beginPath(); ctx.arc(-2, 0, 21.4, 3.3, 4.7); ctx.stroke(); ctx.restore();
    const ink = (w) => { ctx.strokeStyle = INKY; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.beginPath(); };
    for (const [x, r] of [[-10.6, 4.2], [1.4, 4.6]]) {
      ctx.fillStyle = '#fffaf0'; ctx.beginPath(); ctx.ellipse(x, -4.6, r * 0.86, r, 0, 0, TAU); ctx.fill(); ink(0.8); ctx.ellipse(x, -4.6, r * 0.86, r, 0, 0, TAU); ctx.stroke();
      if (p.dead) { ink(1.2); ctx.moveTo(x - 2.4, -7); ctx.lineTo(x + 2.4, -2.2); ctx.moveTo(x + 2.4, -7); ctx.lineTo(x - 2.4, -2.2); ctx.stroke(); continue; }
      ctx.fillStyle = INKY; ctx.beginPath(); ctx.arc(x - 1.2, -4.2 - p.look * 2, 1.7, 0, TAU); ctx.fill(); ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x - 1.8, -5 - p.look * 2, 0.6, 0, TAU); ctx.fill();
      ctx.fillStyle = mix('#e2d4b8', C.boneDark, 0.3); ctx.beginPath(); ctx.ellipse(x, -7.6 - (p.look > 0 ? 1.4 : 0), r * 0.95, r * 0.5, 0, Math.PI, TAU); ctx.fill(); // a lid, half down
    }
    ink(1.5); ctx.moveTo(-15.6, -10.4 - p.jaw * 0.05); ctx.lineTo(-7.4, -11.4 - p.jaw * 0.12); ctx.moveTo(-2.4, -11.8 - p.jaw * 0.12); ctx.lineTo(6.4, -10.4 - p.jaw * 0.05); ctx.stroke();
    if (p.jaw > 6) { ctx.fillStyle = '#5a1c26'; ctx.beginPath(); ctx.ellipse(-4.6, 9.6, 5, 1.4 + p.jaw * 0.11, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#f6efdc'; ctx.fillRect(-7.8, 8.4 - p.jaw * 0.08, 6.4, 1.6); }
    paint(ctx, K, ellipse(-4.8, 1.8, 2.7, 2.4), { col: C.brass, box: [-7.5, -0.6, -2.1, 4.2], kind: 'ball', gloss: 1.2, ao: 0.4 }); // the arbor, for a nose
    const hand = (a, len) => { ctx.save(); ctx.translate(-4.8, 4.6); ctx.rotate(a * RAD); ctx.fillStyle = INKY; ctx.beginPath(); ctx.moveTo(0, -1); ctx.quadraticCurveTo(len * 0.35, -2.6, len * 0.62, -2); ctx.lineTo(len * 0.62, -3.2); ctx.lineTo(len, 0); ctx.lineTo(len * 0.62, 3.2); ctx.lineTo(len * 0.62, 2); ctx.quadraticCurveTo(len * 0.35, 1.8, 0, 1.2); ctx.closePath(); ctx.fill(); ctx.restore(); };
    hand(180 - p.tash[0], 11.6); hand(p.tash[1], 14.6);
    if (p.heat > 0) glow(ctx, -2, 0, 24, '#ff8a3c', p.heat * 0.45, 'screen');
  });
  weight(-33, false);
  holdOut();
  if (!p.high) arm([-20, -103], p.handN, 0, p.bend[0]);
  ctx.restore();
}

/** One of its weights, on `len` of chain, the foot of it at (0, 0): what comes down when it strikes. */
export function clockWeight(ctx, K, len = 150) {
  const C = K.pal;
  const chain = new Path2D(); for (let y = -len; y < -62; y += 7) { chain.moveTo(0, y); chain.ellipse(0, y + 3.5, y % 2 ? 1.3 : 2.3, 3.4, 0, -Math.PI / 2, TAU - Math.PI / 2); }
  strand(ctx, K, chain, C.iron, 1.2, { dark: C.ironDark, light: lighten(C.iron, 0.25) });
  paint(ctx, K, rrect(-4, -63, 8, 7, 2), { col: C.brass, box: [-4, -63, 4, -56], kind: 'cyl', axis: 'y', gloss: 1, tex: MAT.tin, ao: 0.4 });
  paint(ctx, K, spline([[-13, -54, 0.2], [-16, -50, 0.3], [-16, -4, 0.3], [-13, 0, 0.2], [13, 0, 0.2], [16, -4, 0.3], [16, -50, 0.3], [13, -54, 0.2]], true, 0.3), {
    col: '#6f747c', box: [-16, -54, 16, 0], kind: 'cyl', axis: 'y', gloss: 0.9, tex: MAT.iron, texUnit: 1.6, ao: 0.6, light: 1.2,
    detail: (c) => { c.fillStyle = lighten(C.brass, 0.05); c.fillRect(-17, -46, 34, 4); c.fillRect(-17, -10, 34, 4); chipped(c, K, -17, -55, 34, 56, 3, 0.9); },
  });
}
