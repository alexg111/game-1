// The Bellfounder: he made every one of them. A very large man in a leather apron, with the smallest of his bells on his head and a ladle
// that is still full. Drawn FACING LEFT, feet on (0, 0), about 200 units to the crown of the bell. He is not a wicked man. He has simply
// not heard a word that anybody has said to him since he was nineteen.

import { darken, lighten, mix, rgba } from './color.js';
import { ellipse, fold, glow, paint, poly, rrect, spline, strand } from './paint.js';
import { RAD, frame, ik, seg } from './parts.js';
import { write } from './soldier.js';
import { MAT, pattern } from './tex.js';

const TAU = Math.PI * 2;
const FONT = "Grandstander, 'Trebuchet MS', sans-serif";
const HIPS = [2, -62];
const SHIRT = '#d9cdb0';
const HIDE = '#7a4a2c';
const BRONZE = '#b98a3e';
const HOT = '#ffd06a';
const T2 = 2.2; // everything on him is about this much coarser than on anybody else

/** What a pose leaves out, it takes from here. ladle: [x, y, degrees] of where his near hand is on it (0: it lies level, bowl forward); full 0..1; handF; head: [nod, sink]; ring: how far the bell is swinging, degrees; jaw; bare: he has no ladle any more */
const STAND = { x: 0, bob: 0, lean: 3, footN: [-22, 0], footF: [24, 0], ladle: [-40, -88, 26], full: 1, handF: [30, -92], head: [0, 0], ring: 0, jaw: 0, small: false, out: false, bare: false };

/** The ladle: the handle runs back from the hand at (0, 0), and the bowl is on the end of it, 74 forward. It keeps itself level, until it is told. */
function dipper(ctx, K, full, tip) {
  paint(ctx, K, rrect(-70, -3.4, 128, 6.8, 2), { col: K.pal.ironDark, box: [-70, -3.4, 58, 3.4], kind: 'cyl', axis: 'x', tex: MAT.iron, texUnit: T2, ao: 0.4, gloss: 0.5, light: 1.3 });
  paint(ctx, K, ellipse(58, 0, 7, 7), { col: K.pal.iron, box: [51, -7, 65, 7], kind: 'ball', tex: MAT.iron, texUnit: T2, gloss: 0.7, ao: 0.4 });
  ctx.save(); ctx.translate(-84, 0); ctx.rotate(tip);
  if (full > 0.05) glow(ctx, 0, -12, 46, '#ff8a34', 0.55 * full);
  paint(ctx, K, spline([[-27, -12, 0.2], [-24, 8], [-12, 20], [8, 20], [20, 8], [23, -12, 0.2]], true, 0.55), { col: '#55494c', box: [-27, -12, 23, 20], kind: 'ball', tex: MAT.iron, texUnit: T2, ao: 0.6, light: 1.35, gloss: 0.4, over: (c) => { const g = c.createLinearGradient(0, -12, 0, 12); g.addColorStop(0, rgba('#ff7a2a', 0.85 * full)); g.addColorStop(1, rgba('#ff7a2a', 0)); c.fillStyle = g; c.fillRect(-30, -14, 60, 36); } });
  ctx.fillStyle = full > 0.05 ? mix('#4a2a1c', HOT, full) : '#241a1a'; ctx.beginPath(); ctx.ellipse(-2, -12, 24, 4.6, 0, 0, TAU); ctx.fill();
  if (full > 0.3) { ctx.fillStyle = '#fff6d8'; ctx.beginPath(); ctx.ellipse(-6, -12.6, 13, 2.2, 0, 0, TAU); ctx.fill(); }
  ctx.save(); ctx.strokeStyle = K.pal.ironDark; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.ellipse(-2, -12, 25, 5, 0, 0, TAU); ctx.stroke(); ctx.restore();
  ctx.restore();
}

/** What comes out of it: from the lip at (0, 0) to the floor `drop` below. */
function stream(ctx, drop) {
  const g = ctx.createLinearGradient(0, 0, 0, drop); g.addColorStop(0, '#fff0b4'); g.addColorStop(0.5, HOT); g.addColorStop(1, '#ff8a34');
  glow(ctx, 0, drop * 0.5, drop * 0.55, '#ff8a34', 0.5);
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-7, 0); ctx.quadraticCurveTo(-11, drop * 0.3, -6, drop); ctx.lineTo(6, drop); ctx.quadraticCurveTo(4, drop * 0.3, 6, 0); ctx.closePath(); ctx.fill();
  glow(ctx, 0, drop, 30, HOT, 0.9);
  ctx.beginPath(); ctx.ellipse(0, drop, 26, 4.6, 0, 0, TAU); ctx.fill();
}

/** A bell with a wide mouth, `w` across and 0.95 as high, its lip on y = 0. */
export function bellShape(ctx, K, w, o = {}) {
  const h = w * 0.95;
  const q = w / 2;
  paint(ctx, K, rrect(-w * 0.11, -h - w * 0.13, w * 0.22, w * 0.18, w * 0.05), { col: darken(BRONZE, 0.1), box: [-w * 0.11, -h - w * 0.13, w * 0.11, -h + w * 0.05], kind: 'cyl', axis: 'y', tex: MAT.tin, texUnit: T2, gloss: 0.8, ao: 0.5 });
  paint(ctx, K, spline([[-q, 0, 0.2], [-q * 0.8, -h * 0.2], [-q * 0.62, -h * 0.62], [-q * 0.42, -h * 0.94], [0, -h], [q * 0.42, -h * 0.94], [q * 0.62, -h * 0.62], [q * 0.8, -h * 0.2], [q, 0, 0.2]], true, 0.5), {
    col: BRONZE, box: [-q, -h, q, 0], kind: 'cyl', axis: 'y', tex: MAT.tin, texUnit: T2, gloss: 1.2, ao: 0.6, light: 1.35,
    detail: (c) => {
      c.strokeStyle = rgba(darken(BRONZE, 0.35), 0.9); c.lineWidth = w * 0.022; for (const y of [0.1, 0.17, 0.72, 0.78]) { c.beginPath(); c.moveTo(-q, -h * y); c.quadraticCurveTo(0, -h * y + w * 0.07, q, -h * y); c.stroke(); }
      c.globalAlpha = 0.5; c.fillStyle = pattern(c, 'lichen', 0.5, 4, 8); c.fillRect(-q, -h, w, h); c.globalAlpha = 1;
      if (o.words) { c.fillStyle = darken(BRONZE, 0.5); c.textAlign = 'center'; c.font = `900 ${w * 0.15}px ${FONT}`; o.words.forEach((s, i) => write(c, s, 0, -h * 0.46 + i * w * 0.16)); }
    },
  });
}

export function bellfounder(ctx, K, pose) {
  const p = { ...STAND, ...pose };
  const C = K.pal;
  const cos = Math.cos(p.lean * RAD);
  const sin = Math.sin(p.lean * RAD);
  const at = ([x, y]) => { const dx = x - HIPS[0]; const dy = y - HIPS[1]; return [p.x + HIPS[0] + dx * cos + dy * sin, p.bob + HIPS[1] - dx * sin + dy * cos]; };
  const inTrunk = (fn) => { ctx.save(); ctx.translate(...at(HIPS)); ctx.rotate(-p.lean * RAD); ctx.translate(-HIPS[0], -HIPS[1]); fn(); ctx.restore(); };
  const skin = '#c98e6a';
  const paw = ([x, y], far, up) => paint(ctx, K, spline([[x - 9, y - 7], [x + 1, y - 10], [x + 9.4, y - 5], [x + 9, y + 6], [x, y + 10], [x - 9.4, y + 6]], true, 0.6), { col: far ? skin : '#7d5236', box: [x - 9.6, y - 10, x + 9.6, y + 10], kind: 'ball', tex: MAT.leather, texUnit: T2, far, ao: 0.6, detail: (c) => { for (const d of [-4, 0, 4]) fold(c, K, up ? [[x + d, y - 9], [x + d, y]] : [[x - 8, y + d], [x, y + d]], 0.8, 0.6); } });
  const arm = (sh, to, far, bend) => {
    const from = at(sh);
    const elb = ik(from, to, 36, 34, bend);
    seg(ctx, K, from, elb, 29, 24, SHIRT, MAT.linen, { far, texUnit: T2, detail: (c) => { for (const y of [6, 16, 26]) fold(c, K, [[-13, y], [0, y + 4], [13, y - 1]], 1, 0.5); } });
    seg(ctx, K, elb, to, 21, 15, skin, MAT.skin, { far, texUnit: T2, detail: (c) => { c.strokeStyle = rgba('#5a3626', 0.5); c.lineWidth = 0.6; for (let i = 0; i < 26; i++) { const x = -8 + ((i * 5.3) % 16); const y = 4 + ((i * 7.7) % 26); c.beginPath(); c.moveTo(x, y); c.lineTo(x - 1.4, y + 2.6); c.stroke(); } c.fillStyle = rgba('#a8483a', 0.55); for (const [x, y, r] of [[-3, 12, 2.4], [4, 22, 1.8]]) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); } } });
    paint(ctx, K, ellipse(elb[0], elb[1], 13.4, 12), { col: lighten(SHIRT, 0.03), box: [elb[0] - 13.4, elb[1] - 12, elb[0] + 13.4, elb[1] + 12], kind: 'ball', tex: MAT.linen, texUnit: T2, far, ao: 0.5, light: 1.1 }); // the sleeve, rolled
    return elb;
  };
  const leg = (hx, [fx, lift], far) => {
    const hip = at([hx, -60]);
    const ank = [p.x + fx, -9 - lift];
    const knee = ik(hip, ank, 28, 26, 1);
    seg(ctx, K, hip, knee, 29, 22, '#4f4640', MAT.wool, { far, texUnit: T2 });
    seg(ctx, K, knee, ank, 21, 16, '#4f4640', MAT.wool, { far, texUnit: T2 });
    frame(ctx, ank, Math.min(26, lift * 1.4), () => {
      paint(ctx, K, spline([[11, -12, 0.3], [12, 9, 0.1], [-24, 9.4, 0.3], [-28, 4], [-20, -2], [-10, -5], [-9.4, -12.4, 0.3]], true, 0.55), { col: '#3e2c22', box: [-28, -12.4, 12, 9.4], kind: 'cyl', axis: 'x', tex: MAT.leather, texUnit: T2, far, ao: 0.6, gloss: 0.2, light: 1.2 });
      paint(ctx, K, spline([[-13, -1.6, 0.3], [-23, 1], [-28, 5.6], [-24, 9.4, 0.3], [-14, 9.4, 0.3]], true, 0.5), { col: C.iron, box: [-28, -1.6, -13, 9.4], kind: 'ball', tex: MAT.iron, texUnit: T2, far, gloss: 0.7, ao: 0.4 }); // toecaps. He learnt that one the first day
    });
  };

  arm([25, -146], [p.handF[0] + p.x, p.handF[1]], 0.6, 1);
  if (p.small) { ctx.save(); ctx.translate(p.handF[0] + p.x, p.handF[1] + 40); bellShape(ctx, K, 30); ctx.restore(); }
  paw([p.handF[0] + p.x, p.handF[1]], 0.5, p.small);
  leg(15, p.footF, 0.65);
  leg(-10, p.footN, 0);
  inTrunk(() => {
    paint(ctx, K, spline([[-19, -161, 0.3], [-37, -150], [-46, -120], [-48, -88], [-39, -56, 0.3], [39, -56, 0.3], [47, -90], [43, -126], [34, -152], [18, -161, 0.3]], true, 0.55), { col: SHIRT, box: [-48, -161, 48, -55], kind: 'cyl', axis: 'y', tex: MAT.linen, texUnit: T2, ao: 0.65, light: 1.12, detail: (c) => { fold(c, K, [[26, -150], [34, -110], [30, -62]], 1.4, 0.5); fold(c, K, [[38, -140], [44, -104], [38, -70]], 1.2, 0.4); c.globalAlpha = 0.5; c.fillStyle = pattern(c, 'grime', 0.5, 3, 7); c.fillRect(-50, -164, 100, 112); c.globalAlpha = 1; } });
    // the apron: leather, scorched, and with everything he needs in the pocket, which is a sandwich
    paint(ctx, K, spline([[-31, -146, 0.2], [-1, -148, 0.2], [9, -116], [15, -84], [17, -30, 0.2], [-36, -26, 0.2], [-50, -58], [-50, -92], [-40, -124]], true, 0.4), {
      col: HIDE, box: [-50, -148, 17, -26], kind: 'cyl', axis: 'y', tex: MAT.leather, texUnit: T2, ao: 0.6, light: 1.2,
      detail: (c) => {
        c.strokeStyle = rgba(C.linen, 0.5); c.lineWidth = 1; c.setLineDash([3, 2.4]); c.beginPath(); c.moveTo(-28, -142); c.lineTo(-4, -144); c.quadraticCurveTo(10, -100, 12, -34); c.lineTo(-32, -30); c.stroke(); c.setLineDash([]);
        for (const [x, y, r] of [[-26, -112, 7], [-8, -126, 4], [-34, -70, 9], [2, -58, 6], [-18, -40, 7]]) { const g = c.createRadialGradient(x, y, 0.5, x, y, r); g.addColorStop(0, rgba('#1a0e0a', 0.85)); g.addColorStop(1, rgba('#1a0e0a', 0)); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
        c.fillStyle = darken(HIDE, 0.16); c.fillRect(-32, -98, 32, 24); c.strokeStyle = rgba(C.linen, 0.5); c.strokeRect(-32, -98, 32, 24);
      },
    });
    paint(ctx, K, poly([[-24, -108], [-10, -110], [-8, -96], [-23, -95]]), { col: '#e4cf9c', box: [-24, -110, -8, -95], kind: 'soft', tex: MAT.linen, ao: 0.4 });
    for (const x of [-4, 2]) paint(ctx, K, rrect(x - 1.6, -114, 3.2, 20, 1), { col: x < 0 ? C.iron : C.wood, box: [x - 1.6, -114, x + 1.6, -94], kind: 'cyl', axis: 'y', gloss: 0.6, ao: 0.4 });
    paint(ctx, K, rrect(-32, -96, 32, 5, 1), { col: darken(HIDE, 0.08), box: [-32, -96, 0, -91], kind: 'cyl', axis: 'x', tex: MAT.leather, texUnit: T2, ao: 0.3, cast: false });
    strand(ctx, K, spline([[-30, -145], [-22, -160], [-8, -166]], false, 0.6), C.leatherDark, 4);
    paint(ctx, K, rrect(-49, -80, 96, 7, 2), { col: C.leatherDark, box: [-49, -80, 47, -73], kind: 'cyl', axis: 'y', tex: MAT.leather, texUnit: T2, ao: 0.4, light: 1.2 });
  });
  // the head: what shows of it is beard
  const nk = at([-6, -160]);
  frame(ctx, [nk[0] - 5, nk[1] - 9 + p.head[1]], -p.lean * 0.4 - p.head[0], () => {
    const j = p.jaw / 40;
    paint(ctx, K, spline([[-17, -10, 0.3], [-19, 0], [-13, 10 + j * 6], [0, 13 + j * 4], [13, 7], [16, -8, 0.3]], true, 0.6), { col: skin, box: [-19, -10, 16, 20], kind: 'ball', tex: MAT.skin, texUnit: T2, ao: 0.6 });
    paint(ctx, K, spline([[-20, -3, 0.3], [-24, 8 + j * 4], [-20, 24 + j * 7], [-10, 36 + j * 7, 0.4], [-2, 27 + j * 6], [10, 20], [16, 4], [15, -8, 0.3], [4, 0], [-8, 1]], true, 0.6), { col: '#c96f34', box: [-24, -8, 16, 44], kind: 'cyl', axis: 'y', tex: [['fiber', 0.3, 'overlay', 0.95], ['mottle', 0.4, 'overlay', 0.4]], ao: 0.6, light: 1.2, detail: (c) => { for (const x of [-18, -12, -6, 0, 7]) fold(c, K, [[x, 2], [x - 1, 14], [x * 0.5 - 5, 32]], 1, 0.5); } });
    if (j > 0.1) { ctx.fillStyle = '#4a1a1c'; ctx.beginPath(); ctx.ellipse(-13, 7 + j * 3, 6, 1.4 + j * 6, 0.1, 0, TAU); ctx.fill(); }
    ctx.save(); ctx.strokeStyle = '#d9824a'; ctx.lineCap = 'round'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-24, 3); ctx.quadraticCurveTo(-16, 0, -11, 3); ctx.quadraticCurveTo(-4, 7, 1, 3); ctx.stroke(); ctx.restore();
    paint(ctx, K, ellipse(-20, -3.4, 6.4, 5.4), { col: mix(skin, '#c4553f', 0.5), box: [-26.4, -8.8, -13.6, 2], kind: 'ball', tex: MAT.skin, texUnit: T2, ao: 0.4, light: 1.2 });
    // and the bell. He put it on to see if it would fit
    frame(ctx, [0, -34], p.ring, () => { ctx.save(); ctx.translate(-2, 29); bellShape(ctx, K, 52, { words: ['TOP'] }); ctx.restore(); });
    if (p.out) for (const s of [-1, 1]) { ctx.save(); ctx.strokeStyle = rgba(HOT, 0.9); ctx.lineWidth = 2; for (const r of [38, 46]) { ctx.beginPath(); ctx.arc(-2, -26, r, s < 0 ? Math.PI - 0.5 : -0.5, s < 0 ? Math.PI + 0.5 : 0.5); ctx.stroke(); } ctx.restore(); }
  });
  // the ladle, then the arm that has it
  const [lx, ly, la] = [p.ladle[0] + p.x, p.ladle[1], p.ladle[2]];
  if (!p.bare) frame(ctx, [lx, ly], la, () => dipper(ctx, K, p.full, p.pour ? -la * RAD - 1.15 : -la * RAD));
  if (p.pour) { const [bx, by] = [lx - 84 * Math.cos(la * RAD), ly - 84 * Math.sin(la * RAD)]; ctx.save(); ctx.translate(bx - 22, by + 6); stream(ctx, -(by + 6) - 2); ctx.restore(); }
  arm([-4, -143], [lx, ly], 0, -1);
  paw([lx, ly], 0, false);
}
