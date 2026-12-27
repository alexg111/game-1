// The dumb waiter: the brute of the Clockwork Host, and at 1.4 times the size a champion. A very large tin waiter with a hatch in his
// front, where the lift is, and a dish of his own, under a cover, that nobody has ever sent back. Drawn FACING LEFT, feet on (0, 0),
// about 160 units to the top of his parting.

import { chipped, ENAMEL, PLATE, rivet } from './footman.js';
import { darken, lighten, mix, rgba } from './color.js';
import { boxOf, ellipse, fold, glow, paint, poly, rrect, spline, strand } from './paint.js';
import { RAD, frame, ik, seg } from './parts.js';
import { MAT, pattern } from './tex.js';

const TAU = Math.PI * 2;
const HIPS = [2, -50];
const COAT = '#434c6c';
const INKY = '#241f28';

/** Standing about with the dish up on one hand: what a pose leaves out, it takes from here. `dish`: [x, y, degrees] of the foot of it; lid: units the cover is off. */
const STAND = {
  x: 0, bob: 0, lean: 2, footN: [-18, 0], footF: [22, 0], dish: [-56, -98, 0], lid: 0, handN: [-54, -92], handF: [44, -62], head: [0, 0], jaw: 0, hatch: 0, key: 0, sway: 0, steam: 0.4, out: false,
};

/** A silver dish and its cover, 58 across: (0, 0) is the middle of its foot. */
export function cloche(ctx, K, lid = 0, steam = 0) {
  const C = K.pal;
  const silver = '#c6ced2';
  paint(ctx, K, spline([[-32, -5, 0.3], [-24, 0], [24, 0], [32, -5, 0.3], [20, -7], [-20, -7]], true, 0.5), { col: silver, box: [-32, -7, 32, 0], kind: 'cyl', axis: 'x', gloss: 1.2, tex: MAT.tin, texUnit: 2, ao: 0.5, light: 1.2 });
  if (lid > 2) { // it was a pudding
    paint(ctx, K, spline([[-17, -6, 0.3], [-15, -17], [0, -22], [15, -17], [17, -6, 0.3]], true, 0.6), { col: '#6a3f28', box: [-17, -22, 17, -6], kind: 'ball', tex: [['pits', 0.3, 'multiply', 0.6], ['mottle', 0.5, 'overlay', 0.5]], ao: 0.6, gloss: 0.5 });
    glow(ctx, 0, -18, 26, '#ff9a4a', 0.55); ctx.fillStyle = '#5c7a3c'; ctx.beginPath(); ctx.ellipse(-3, -23, 4, 1.8, -0.5, 0, TAU); ctx.ellipse(4, -23, 4, 1.8, 0.5, 0, TAU); ctx.fill();
  }
  ctx.save(); ctx.translate(0, -lid); ctx.rotate(-lid * 0.012);
  paint(ctx, K, spline([[-26, -5, 0.2], [-25, -20], [-13, -33], [0, -36], [13, -33], [25, -20], [26, -5, 0.2]], true, 0.55), {
    col: silver, box: [-26, -36, 26, -5], kind: 'ball', gloss: 1.4, tex: MAT.tin, texUnit: 2, ao: 0.6, light: 1.25,
    detail: (c) => { c.strokeStyle = rgba(K.light.shadowCol, 0.5); c.lineWidth = 1.2; c.beginPath(); c.moveTo(-26, -10); c.quadraticCurveTo(0, -6, 26, -10); c.stroke(); c.fillStyle = rgba(K.light.shadowCol, 0.35); for (const [x, y, a] of [[9, -20, 5], [-14, -14, 3.4]]) { c.beginPath(); c.ellipse(x, y, a, a * 0.8, 0.4, 0, TAU); c.fill(); } c.globalAlpha = 0.45; c.fillStyle = pattern(c, 'rust', 0.4, 3, 8); c.fillRect(-28, -14, 56, 12); c.globalAlpha = 1; },
    over: (c) => { c.fillStyle = rgba('#ffffff', 0.75); c.beginPath(); c.ellipse(-12, -24, 6, 2.6, -0.7, 0, TAU); c.fill(); },
  });
  paint(ctx, K, ellipse(0, -39, 3.6, 3.6), { col: C.brass, box: [-3.6, -42.6, 3.6, -35.4], kind: 'ball', gloss: 1.2, ao: 0.4, tex: MAT.tin });
  ctx.restore();
  for (let i = 0; i < 3; i++) if (steam > 0) glow(ctx, -14 + i * 14, -46 - (i % 2) * 9 - lid, 10 + 5 * steam, '#eef2ee', 0.3 * steam, 'source-over');
}

/** A glove the size of a loaf at (0, 0), fingers along +y. */
function mitt(ctx, K, far) {
  paint(ctx, K, spline([[-7, -3, 0.3], [-8.8, 4], [-7, 13], [0, 15.4], [7, 13], [8.6, 4], [7, -3, 0.3]], true, 0.6), { col: '#f2ecdd', box: [-8.8, -3, 8.6, 15.4], kind: 'ball', tex: MAT.linen, texUnit: 2.2, far, ao: 0.6, light: 1.1, detail: (c) => { for (const x of [-4, 0, 4]) fold(c, K, [[x, 5], [x, 15]], 0.8, 0.55); c.globalAlpha = 0.5; c.fillStyle = pattern(c, 'grime', 0.3, 4, 4); c.fillRect(-9, -4, 18, 20); c.globalAlpha = 1; } });
}

/** @param {object} [pose] what differs from STAND: x, bob, lean of the trunk; footN, footF: [x, how far off the ground]; dish, lid; handN, handF: where his hands are; head: [nod, sink]; hatch: 0..1 open; key: degrees */
export function waiter(ctx, K, pose) {
  const p = { ...STAND, ...pose };
  const C = K.pal;
  const cos = Math.cos(p.lean * RAD);
  const sin = Math.sin(p.lean * RAD);
  const at = ([x, y]) => { const dx = x - HIPS[0]; const dy = y - HIPS[1]; return [p.x + HIPS[0] + dx * cos + dy * sin, p.bob + HIPS[1] - dx * sin + dy * cos]; };
  const inTrunk = (fn) => { ctx.save(); ctx.translate(...at(HIPS)); ctx.rotate(-p.lean * RAD); ctx.translate(-HIPS[0], -HIPS[1]); fn(); ctx.restore(); };
  const ball = ([x, y], r, far) => paint(ctx, K, ellipse(x, y, r, r), { col: far ? darken(C.brass, 0.25) : C.brass, box: [x - r, y - r, x + r, y + r], kind: 'ball', gloss: 1, ao: 0.5, tex: MAT.tin, texUnit: 2 });
  const arm = (sh, to, far, bend) => {
    const from = at(sh);
    const elbow = ik(from, to, 27, 27, bend);
    seg(ctx, K, from, elbow, 19, 15, COAT, PLATE, { far, texUnit: 2, gloss: 0.6, detail: (c) => chipped(c, K, -10, -10, 20, 44, 7, 0.35) });
    seg(ctx, K, elbow, to, 14, 11, COAT, PLATE, { far, texUnit: 2, gloss: 0.6, on: (len) => {
      paint(ctx, K, rrect(-7.6, len - 9, 15.2, 8, 2), { col: '#f0ead8', box: [-7.6, len - 9, 7.6, len - 1], kind: 'cyl', axis: 'y', far, ao: 0.5, gloss: 0.4 }); // a cuff, and a link in it
      if (!far) { ctx.fillStyle = C.brass; ctx.beginPath(); ctx.arc(-3, len - 5, 1.6, 0, TAU); ctx.fill(); }
      frame(ctx, [0, len], 0, () => mitt(ctx, K, far));
    } });
    ball(elbow, 7, far);
  };
  const leg = (hx, [fx, lift], far) => {
    const hip = at([hx, -46]);
    const ank = [fx, -8 - lift];
    const knee = ik(hip, ank, 22, 21, 1);
    seg(ctx, K, hip, knee, 20, 15, '#3c3a46', PLATE, { far, texUnit: 2, gloss: 0.4 });
    seg(ctx, K, knee, ank, 14, 10, '#3c3a46', PLATE, { far, texUnit: 2, gloss: 0.4, detail: (c) => chipped(c, K, -8, -6, 16, 32, 3, 0.7) });
    ball(knee, 6.6, far);
    frame(ctx, ank, Math.min(28, lift * 1.6), () => {
      paint(ctx, K, spline([[8, -4, 0.3], [9, 7.6, 0.1], [1, 8, 0.1], [0, 6, 0.1], [-6, 6.2], [-22, 8, 0.3], [-24, 4], [-17, -1], [-7, -4, 0.3]], true, 0.55), { col: INKY, box: [-24, -4, 9, 8], kind: 'cyl', axis: 'x', gloss: 1, tex: PLATE, texUnit: 2, far, ao: 0.5, light: 1.5 });
      if (!far) { ctx.fillStyle = '#efe9da'; ctx.beginPath(); ctx.ellipse(-4, -2.4, 6, 3.2, 0.2, 0, TAU); ctx.fill(); } // spats
    });
  };
  const dish = () => frame(ctx, [p.dish[0], p.dish[1]], p.dish[2], () => cloche(ctx, K, p.lid, p.steam));

  arm([22, -118], p.handF, 0.7, -1);
  leg(12, p.footF, 0.7);
  leg(-10, p.footN, 0);
  // his key, which takes two
  inTrunk(() => frame(ctx, [36, -88], 0, () => {
    paint(ctx, K, rrect(-2, -2.6, 15, 5.2, 1.4), { col: C.brass, box: [-2, -2.6, 13, 2.6], kind: 'cyl', axis: 'x', gloss: 1, tex: MAT.tin, texUnit: 2, ao: 0.5 });
    const flat = Math.max(0.18, Math.abs(Math.cos(p.key * RAD)));
    ctx.save(); ctx.translate(16, 0); ctx.scale(1, flat);
    for (const d of [-1, 1]) { paint(ctx, K, ellipse(1, d * 9, 6.4, 8.4, d * 0.15), { col: C.brass, box: [-5.4, d > 0 ? 0 : -18, 7.6, d > 0 ? 18 : 0], kind: 'ball', gloss: 1, tex: MAT.tin, texUnit: 2, ao: 0.5, light: 1.15 }); ctx.fillStyle = mix(K.light.shadowCol, '#000000', 0.4); ctx.beginPath(); ctx.ellipse(1.2, d * 9.6, 2.6, 4, d * 0.15, 0, TAU); ctx.fill(); }
    ctx.restore();
  }));
  // the trunk: tails, a white front, and the hatch
  const s = p.sway;
  const tail = [[...at([16, -54]), 0.3], [...at([34, -58]), 0.3], [p.x + 44 + s, -30 + p.bob], [p.x + 46 + s * 1.5, -8 + p.bob * 0.4, 0.2], [p.x + 30 + s, -12 + p.bob * 0.4, 0.2], [p.x + 18, -34 + p.bob]];
  paint(ctx, K, spline(tail, true, 0.5), { col: darken(COAT, 0.12), box: boxOf(tail, 3), kind: 'soft', tex: PLATE, texUnit: 2, ao: 0.5, gloss: 0.5 });
  inTrunk(() => {
    const T = spline([[-14, -134, 0.3], [-31, -124], [-38, -98], [-38, -68], [-32, -44, 0.3], [32, -44, 0.3], [38, -70], [37, -102], [30, -126], [14, -134, 0.3]], true, 0.55);
    paint(ctx, K, T, {
      col: COAT, box: [-38.5, -134, 38.5, -43], kind: 'cyl', axis: 'y', tex: PLATE, texUnit: 2.2, ao: 0.65, gloss: 0.7, light: 1.15,
      detail: (c) => {
        c.fillStyle = '#eee7d6'; c.beginPath(); c.moveTo(-26, -136); c.quadraticCurveTo(-46, -92, -30, -42); c.lineTo(2, -42); c.quadraticCurveTo(12, -92, 0, -136); c.closePath(); c.fill(); // the shirt front, starched for good
        c.strokeStyle = rgba(K.light.shadowCol, 0.5); c.lineWidth = 1; c.beginPath(); c.moveTo(24, -132); c.quadraticCurveTo(30, -88, 24, -44); c.stroke();
        for (const y of [-124, -104, -84, -64, -50]) rivet(c, K, 28, y, 1.5, C.tin);
        chipped(c, K, -40, -136, 80, 94, 5, 0.42);
      },
    });
    // the hatch: two shelves, a rope, and somebody's soup
    const o = p.hatch;
    paint(ctx, K, rrect(-31, -104, 34, 44, 2), { col: '#a07a48', box: [-31, -104, 3, -60], kind: 'soft', tex: MAT.wood, texUnit: 1.6, ao: 0.5, light: 1.15 });
    ctx.fillStyle = '#17121a'; ctx.fillRect(-28, -101, 28, 38);
    glow(ctx, -14, -72, 18, '#ff9a4a', 0.5 + 0.4 * o);
    ctx.save(); ctx.strokeStyle = C.linen; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(-3.4, -101); ctx.lineTo(-3.4, -63); ctx.stroke();
    ctx.fillStyle = C.woodOld; ctx.fillRect(-28, -82, 28, 2.2); ctx.fillRect(-28, -65, 28, 2.2);
    ctx.fillStyle = '#e8e2d2'; for (const [x, y, w] of [[-24, -84, 10], [-12, -84, 7], [-25, -67, 8], [-14, -67, 9]]) { ctx.beginPath(); ctx.ellipse(x + w / 2, y + 0.6, w / 2, 2, 0, 0, TAU); ctx.fill(); ctx.fillRect(x + 1, y - 2, w - 2, 2.6); } ctx.restore();
    if (o < 0.5) paint(ctx, K, rrect(-28, -101, 28, 38 * (1 - o * 1.6), 1), { col: '#8f6a3e', box: [-28, -101, 0, -63], kind: 'soft', tex: MAT.woodAcross, texUnit: 1.6, ao: 0.5, light: 1.1, detail: (c) => { c.fillStyle = C.brass; c.fillRect(-18, -70, 8, 2.4); c.strokeStyle = rgba(K.light.shadowCol, 0.5); c.lineWidth = 1; c.strokeRect(-25, -98, 22, 32); } });
    // a bow tie, which was a separate order
    for (const d of [-1, 1]) paint(ctx, K, poly([[-15, -128], [-15 + d * 11, -133.6], [-15 + d * 11, -121.6]]), { col: '#8c2f38', box: [-27, -134, -3, -121], kind: 'soft', tex: PLATE, gloss: 0.6, ao: 0.4 });
    paint(ctx, K, ellipse(-15, -127.6, 3, 3.2), { col: '#7a2630', box: [-18, -131, -12, -124], kind: 'ball', ao: 0.4 });
  });
  // the head: small, on a short spring, parted down the middle. He has never said anything, and does not need to
  const nk = at([-10, -133]);
  const S = new Path2D(); const lift = 5 + (p.out ? 14 : 0); S.moveTo(nk[0] - 5, nk[1]); for (let i = 1; i <= 8; i++) S.lineTo(nk[0] + (i % 2 ? 5 : -5), nk[1] - (lift * i) / 8);
  strand(ctx, K, S, C.tin, 2, { dark: C.ironDark, light: lighten(C.tin, 0.3) });
  frame(ctx, [nk[0] - 1, nk[1] - 13 - lift + p.head[1] + 5], -p.lean * 0.4 - p.head[0], () => {
    ctx.scale(1.75, 1.75);
    const open = p.jaw / 40 * 5;
    ctx.save(); ctx.translate(0, 3 + open);
    if (open > 0.6) { ctx.fillStyle = '#7c2430'; ctx.fillRect(-7.4, -open, 7, open + 0.6); ctx.fillStyle = '#f6efdc'; ctx.fillRect(-7.4, -open, 6, 1.2); }
    paint(ctx, K, spline([[-7.8, 0, 0.2], [0, 0, 0.2], [-0.6, 3.6], [-4, 5], [-7.2, 3.6]], true, 0.5), { col: ENAMEL, box: [-7.8, 0, 0, 5], kind: 'ball', tex: PLATE, ao: 0.5 });
    ctx.restore();
    paint(ctx, K, spline([[-7, -2], [-5.8, -7], [0, -9], [6, -7], [7.4, -1], [5.8, 5], [1, 7, 0.4], [-0.4, 3.4, 0.1], [-7.6, 3.2, 0.2], [-7.6, 0.6]], true, 0.55), {
      col: ENAMEL, box: [-7.7, -9, 7.5, 7], kind: 'ball', tex: PLATE, ao: 0.55, gloss: 0.5, light: 1.1,
      detail: (c) => { const g = c.createRadialGradient(-1.6, 1.4, 0.2, -1.6, 1.4, 2.8); g.addColorStop(0, rgba('#d8604e', 0.9)); g.addColorStop(1, rgba('#d8604e', 0)); c.fillStyle = g; c.fillRect(-6, -2, 9, 7); chipped(c, K, -8, -10, 16, 18, 12, 0.6); },
      over: (c) => {
        c.strokeStyle = INKY; c.lineCap = 'round';
        if (p.out) { c.lineWidth = 0.7; c.beginPath(); c.moveTo(-5.6, -3); c.lineTo(-3.4, -1); c.moveTo(-3.4, -3); c.lineTo(-5.6, -1); c.stroke(); } else { c.lineWidth = 0.9; c.beginPath(); c.moveTo(-6, -2); c.quadraticCurveTo(-4.4, -1.1, -2.8, -2); c.stroke(); } // eyes down, as is proper
        c.lineWidth = 0.7; c.beginPath(); c.moveTo(-6.6, -4.6 - open * 0.2); c.lineTo(-2.4, -4.9 - open * 0.3); c.stroke();
      },
    });
    paint(ctx, K, spline([[-7, -1, 0.3], [-10.4, 1, 0.4], [-7.2, 1.8, 0.3]], true, 0.6), { col: '#e8b49c', box: [-10.4, -1, -7, 1.8], kind: 'ball', ao: 0.3, gloss: 0.5 });
    ctx.save(); ctx.strokeStyle = INKY; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(-8.2, 2.8); ctx.lineTo(-3.4, 2.6); ctx.stroke(); ctx.restore();
    paint(ctx, K, spline([[-6.8, -4.4, 0.3], [-6.4, -8.6], [-1.4, -10], [1, -9.2, 0.2], [5, -9.6], [8.2, -5], [7.8, 1.6, 0.3], [5.4, -1.4], [3, -5.4], [-1.6, -6.4]], true, 0.6), { col: '#2a2430', box: [-6.8, -10, 8.3, 1.7], kind: 'ball', tex: PLATE, gloss: 1.2, ao: 0.5, light: 1.5, detail: (c) => { c.strokeStyle = ENAMEL; c.lineWidth = 0.7; c.beginPath(); c.moveTo(-0.4, -10); c.quadraticCurveTo(-0.6, -8, -1.4, -6); c.stroke(); } });
  });
  dish();
  arm([-24, -117], p.handN, 0, p.elbow || -1);
}
