// Two of the Warren-folk who are not all gob: the boiler gob, who has got into somebody's copper and lit it, and the bat rider,
// who is mostly bat. Both face LEFT.

import { darken, lighten, mix, rgba } from './color.js';
import { foot, hand, head, PELT, SKIN, steam } from './gob.js';
import { boxOf, ellipse, fold, glow, paint, poly, rrect, spline, strand } from './paint.js';
import { RAD, frame, ik, seg } from './parts.js';
import { MAT, pattern } from './tex.js';

const TAU = Math.PI * 2;
const down = (a, len) => [-Math.sin(a * RAD) * len, Math.cos(a * RAD) * len];

// ---- the boiler gob ----------------------------------------------------------------------------------------------

const AT_REST = { bob: 0, lean: 0, footN: [-5, 0], footF: [5, 0], armN: [40, 96], armF: [54, 104], heat: 0, lid: 0, jaw: 6, ears: 10, puff: 0 };

/**
 * Feet on (0, 0), about 62 units to the top of his lid.
 * @param {object} pose bob, lean: the boiler, down and forward; footN, footF: [x, how far off the ground]; armN, armF: [upper, fore];
 *   heat: 0..1 how near the boil; lid: how far his lid is off his head, units; puff: which of the jets is going
 */
export function boiler(ctx, K, pose) {
  const p = { ...AT_REST, ...pose };
  const C = K.pal;
  const Ls = K.light.shadowCol;
  const fire = mix('#ff8a34', '#ffe08a', p.heat);
  const leg = (x, [fx, lift], far) => {
    const hip = [x, -17 + p.bob];
    const ank = [fx, -2.7 - lift];
    seg(ctx, K, hip, ik(hip, ank, 7.8, 7.8, 1), 5.4, 4.2, mix(C.hose, C.soilDark, 0.2), MAT.wool, { far });
    seg(ctx, K, ik(hip, ank, 7.8, 7.8, 1), ank, 4, 3, PELT, SKIN, { far });
    frame(ctx, ank, Math.min(34, lift * 5), () => foot(ctx, K, { skin: PELT, far }));
  };
  const arm = (from, [ua, fa], far) => {
    const u = down(ua, 8);
    const el = [from[0] + u[0], from[1] + u[1]];
    const w = down(fa, 7.6);
    const wr = [el[0] + w[0], el[1] + w[1]];
    seg(ctx, K, from, el, 5.4, 4.8, '#8a5a3c', MAT.wool, { far });
    seg(ctx, K, el, wr, 4, 3.2, PELT, SKIN, { far, on: (len) => frame(ctx, [0, len], 0, () => hand(ctx, K, { skin: PELT, far, splay: 1.6 })) });
  };
  const inside = () => { ctx.save(); ctx.translate(0, p.bob - 17); ctx.rotate(-p.lean * RAD); ctx.translate(0, 17); };
  inside(); arm([-5, -41], p.armF, 0.8); ctx.restore();
  leg(4, p.footF, 0.75);
  leg(-3.4, p.footN, 0);
  inside();
  // the head, out of the top of it, and the lid on that
  frame(ctx, [-2.4, -52.5], -p.lean * 0.3, () => head(ctx, K, { jaw: p.jaw, ears: p.ears, look: p.heat }, { skin: mix(PELT, '#c45a45', 0.2 + 0.5 * p.heat), seed: 2 }));
  // the copper: a wash boiler, dented, green in the seams, and a good deal hotter than it was
  const swell = 1 + 0.06 * p.heat;
  ctx.save(); ctx.translate(0, -28); ctx.scale(swell, 1); ctx.translate(0, 28);
  const P = spline([[-14.6, -45.4, 0.25], [-17, -41], [-17.6, -28], [-16.4, -17], [-12.6, -12.6, 0.3], [12.6, -12.6, 0.3], [16.4, -17], [17.6, -28], [17, -41], [14.6, -45.4, 0.25]], true, 0.55);
  paint(ctx, K, P, {
    col: C.copper, box: [-17.8, -45.6, 17.8, -12.4], kind: 'cyl', axis: 'y', tex: MAT.iron, texUnit: 1.4, gloss: 1, ao: 0.7, light: 1.35,
    detail: (c) => {
      c.globalAlpha = 0.75; c.fillStyle = pattern(c, 'lichen', 0.14, 5, 9); c.fillRect(-19, -47, 38, 36); c.globalAlpha = 1;
      for (const y of [-40.4, -18.6]) { c.fillStyle = rgba(darken(C.copper, 0.35), 0.9); c.fillRect(-19, y, 38, 1.2); c.fillStyle = lighten(C.copper, 0.25); for (let x = -15; x <= 15; x += 5) { c.beginPath(); c.arc(x, y + 0.6, 0.8, 0, TAU); c.fill(); } }
      c.fillStyle = rgba(Ls, 0.45); for (const [x, y, a, b] of [[8, -32, 3.6, 2.6], [11, -24, 2, 2.8]]) { c.beginPath(); c.ellipse(x, y, a, b, 0.4, 0, TAU); c.fill(); }
      const soot = c.createLinearGradient(0, -24, 0, -12); soot.addColorStop(0, rgba('#140e0c', 0)); soot.addColorStop(1, rgba('#140e0c', 0.85)); c.fillStyle = soot; c.fillRect(-19, -25, 38, 14);
    },
    over: (c) => { if (p.heat > 0) { glow(c, 0, -20, 26, '#ff5a1e', p.heat, 'screen'); glow(c, -4, -26, 18, '#ff8a34', p.heat * 0.8, 'screen'); } },
  });
  // the door of the firebox, and what is going on behind it
  paint(ctx, K, rrect(-13.4, -24.6, 13, 9.4, 1.6), { col: C.ironDark, box: [-13.4, -24.6, -0.4, -15.2], kind: 'soft', tex: MAT.iron, ao: 0.5, over: (c) => { for (let i = 0; i < 4; i++) { const x = -11.6 + i * 2.7; c.fillStyle = fire; c.fillRect(x, -22.8, 1.5, 5.8); } glow(c, -7, -19, 9, fire, 0.75, 'screen'); } });
  glow(ctx, -7, -19, 12 + 10 * p.heat, fire, 0.4 + 0.45 * p.heat, 'screen');
  // the gauge. It goes up to VERY
  paint(ctx, K, ellipse(-7.8, -33, 5.2, 5.2), { col: '#efe6cf', box: [-13, -38.2, -2.6, -27.8], kind: 'ball', ao: 0.4, light: 1.2, shade: 0.6, detail: (c) => { c.fillStyle = rgba(C.tomato, 0.9); c.beginPath(); c.moveTo(-7.8, -33); c.arc(-7.8, -33, 4.4, -0.7, 0.5); c.fill(); c.strokeStyle = C.ink; c.lineWidth = 0.4; for (let i = 0; i < 7; i++) { const a = 2.6 + i * 0.66; c.beginPath(); c.moveTo(-7.8 + Math.cos(a) * 3.4, -33 + Math.sin(a) * 3.4); c.lineTo(-7.8 + Math.cos(a) * 4.4, -33 + Math.sin(a) * 4.4); c.stroke(); } } });
  ctx.save(); ctx.strokeStyle = C.brass; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(-7.8, -33, 5.2, 0, TAU); ctx.stroke(); const a = 2.7 + p.heat * 3.4 + (p.puff % 2) * 0.12; ctx.strokeStyle = '#a02a1e'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(-7.8, -33); ctx.lineTo(-7.8 + Math.cos(a) * 4, -33 + Math.sin(a) * 4); ctx.stroke(); ctx.restore();
  // straps over the shoulders, and the rolled rim
  paint(ctx, K, rrect(-15.6, -47.4, 31.2, 3.4, 1.6), { col: C.copper, box: [-15.6, -47.4, 15.6, -44], kind: 'cyl', axis: 'x', gloss: 1, ao: 0.5, light: 1.3, tex: MAT.tin });
  // a spout at the back that has started to sing
  const S = new Path2D(); S.moveTo(15.6, -34); S.quadraticCurveTo(22, -35, 22.4, -42);
  strand(ctx, K, S, C.copper, 3, { dark: darken(C.copper, 0.45), light: lighten(C.copper, 0.2) });
  const jet = 0.35 + 0.65 * p.heat;
  steam(ctx, 23, -46, 4 + 3 * jet, 0.7 * jet); steam(ctx, 25.4 + p.puff % 3, -52, 6 + 4 * jet, 0.55 * jet); steam(ctx, 23.4, -60 - p.puff % 2 * 2, 7 + 6 * jet, 0.4 * jet);
  if (p.heat > 0.3) for (const [x, y, s] of [[-17, -44, -1], [16, -20, 1]]) { steam(ctx, x + s * 4, y - 1, 6 * p.heat + 2, 0.6 * p.heat); steam(ctx, x + s * 10, y - 3, 8 * p.heat, 0.4 * p.heat); }
  ctx.restore();
  // the lid of it, for a hat; it lifts as he comes to the boil
  frame(ctx, [-1.6, -59.4 - p.lid], -p.lean * 0.3 - (p.puff % 2 ? 5 : -4) * Math.min(1, p.lid), () => {
    paint(ctx, K, spline([[-10.4, 0.4, 0.3], [-9, -3.4], [-3, -5.6], [4, -5.6], [9.4, -3.4], [11, 0.4, 0.3]], true, 0.6), { col: C.copper, box: [-10.4, -5.8, 11, 0.6], kind: 'ball', tex: MAT.iron, gloss: 1, ao: 0.6, light: 1.35, detail: (c) => { c.globalAlpha = 0.6; c.fillStyle = pattern(c, 'lichen', 0.12, 2, 2); c.fillRect(-11, -6, 23, 7); } });
    paint(ctx, K, rrect(-2.4, -8.6, 5.4, 2.6, 1.2), { col: C.woodDark, box: [-2.4, -8.6, 3, -6], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, ao: 0.5 });
  });
  if (p.lid > 0.4) { steam(ctx, -10, -60, 5, 0.6); steam(ctx, 9, -61, 5.6, 0.6); }
  arm([5, -40.5], p.armN, 0);
  ctx.restore();
}

// ---- the bat rider -----------------------------------------------------------------------------------------------

const BAT = '#5d4a4c';
const WEB = '#8b6660';
// a wing laid flat: where each finger ends, as [distance back from the shoulder, distance out along the span]
const TIPS = [[-3.4, 25], [6.6, 21.4], [12.6, 14.6], [13.6, 6.6]];
const SPAN = 25;

/** A small gob in goggles, in the saddle: (0, 0) is where he sits. */
function rider(ctx, K, o) {
  const C = K.pal;
  const cloth = '#7a4a3a';
  const lean = o.out ? -34 : 16 + (o.tilt || 0) * 0.3;
  ctx.save();
  seg(ctx, K, [-0.6, -1], [-2.6, 4.4], 3.4, 2.6, mix(C.hose, C.soilDark, 0.2), MAT.wool, {});
  frame(ctx, [-2.6, 4.4], 10, () => { ctx.scale(0.55, 0.55); foot(ctx, K, { skin: PELT }); });
  ctx.rotate(-lean * RAD);
  // a scarf, going the other way
  const w = o.wave || 0;
  paint(ctx, K, spline([[1, -8.4, 0.3], [7, -9.6 + w], [13, -7.4 - w], [17.4, -9.4 + w, 0.3], [16.6, -6.6 + w, 0.3], [11.6, -5 - w], [6, -7 + w], [1.2, -6.4, 0.3]], true, 0.6), { col: C.woolRed, box: [1, -11, 17.6, -4], kind: 'cyl', axis: 'x', tex: MAT.wool, ao: 0.4 });
  paint(ctx, K, spline([[-2.6, -8, 0.3], [-3.4, -4], [-2.8, 0.6, 0.3], [2.6, 0.6, 0.3], [3.2, -4], [2.4, -8, 0.3]], true, 0.6), { col: cloth, box: [-3.4, -8, 3.2, 0.6], kind: 'cyl', axis: 'y', tex: MAT.leather, ao: 0.6 });
  frame(ctx, [-1.6, -11], o.out ? 30 : 4, () => {
    ctx.scale(0.52, 0.52);
    head(ctx, K, { jaw: o.gape ? 30 : 6, ears: 24, look: 0 }, {
      skin: PELT, seed: 5, eyes: false,
      hat: (c, k) => paint(c, k, spline([[-8.8, -2.6, 0.3], [-7.8, -8], [-1, -10.2], [6, -8.6], [9.2, -3], [8, 3, 0.3], [4.4, 1], [3.4, -3.4], [-2, -4]], true, 0.6), { col: C.leather, box: [-8.8, -10.3, 9.3, 3], kind: 'ball', tex: MAT.leather, ao: 0.6 }),
      face: (c, k) => { // goggles: the bottoms of two bottles
        c.save(); c.strokeStyle = C.leatherDark; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-8, -1.6); c.lineTo(7, -3); c.stroke(); c.restore();
        paint(c, k, ellipse(-5.2, -1.7, 3.3, 3.1), { col: '#4f8f74', box: [-8.5, -4.8, -1.9, 1.4], kind: 'ball', gloss: 1.2, ao: 0.4, light: 1.6 });
        c.strokeStyle = C.brass; c.lineWidth = 1.1; c.beginPath(); c.ellipse(-5.2, -1.7, 3.3, 3.1, 0, 0, TAU); c.stroke();
        if (o.out) { c.strokeStyle = '#1a1216'; c.lineWidth = 0.9; c.beginPath(); c.moveTo(-6.6, -3); c.lineTo(-3.8, -0.4); c.moveTo(-3.8, -3); c.lineTo(-6.6, -0.4); c.stroke(); }
      },
    });
  });
  // one arm, on the reins
  seg(ctx, K, [-0.6, -6.4], [-5, -3.4], 2.8, 2.3, cloth, MAT.leather, {});
  seg(ctx, K, [-5, -3.4], [-8.4, -3.8 + (o.out ? 5 : 0)], 2.1, 1.7, PELT, SKIN, {});
  ctx.restore();
}

/**
 * A bat with somebody on it, its body centred on (0, 0), about 40 units from nose to tail.
 * @param {object} o wing: [root, tip] how high the wing is raised at the shoulder and at its end, degrees; fold: 0..1 drawn in; tilt: degrees
 *   the nose points up; gape: 0..1; out: true when it is out cold; wave: which way the scarf goes
 */
export function batRider(ctx, K, o = {}) {
  const C = K.pal;
  const [root, tip] = o.wing || [50, 60];
  const drawn = o.fold || 0;
  ctx.save();
  ctx.rotate((o.tilt || 0) * RAD);
  const wing = (far) => {
    const lift = far ? -10 : 10;
    const reach = 1 - 0.42 * drawn;
    const at = (x, s) => { const u = Math.max(0, s) / SPAN; const mid = (root + (tip - root) * u * 0.6 + lift) * RAD; return [x + drawn * 0.6 * Math.max(0, s), -Math.sin(mid) * s * reach]; };
    const wrist = [-4.4, 11.5];
    const pts = [[...at(-1.4, 0), 0.3], [...at(...wrist), 0.25]];
    TIPS.forEach((t, i) => { // the web hangs in a curve from the end of one finger to the end of the next
      pts.push([...at(t[0], t[1]), 0.15]);
      const n = TIPS[i + 1] || [7.4, 0];
      pts.push([...at((t[0] + n[0]) / 2 - 2.6, (t[1] + n[1]) / 2 - 1.6), 0.6]);
    });
    pts.push([...at(7.4, 0), 0.3]);
    const box = boxOf(pts, 1);
    paint(ctx, K, spline(pts, true, 0.55), {
      col: far ? darken(WEB, 0.2) : WEB, box, kind: 'soft', tex: MAT.leather, far: far ? 0.6 : 0, ao: 0.4, shade: 0.8,
      detail: (c) => {
        c.lineCap = 'round';
        c.strokeStyle = rgba(K.light.shadowCol, 0.35); c.lineWidth = 0.35; for (let i = 0; i < 5; i++) { const [x0, y0] = at(-1 + i * 2, 4 + i); const [x1, y1] = at(6 + i * 1.6, 6 + i * 3); c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + 1.4, x1, y1); c.stroke(); } // veins
        c.strokeStyle = darken(BAT, far ? 0.4 : 0.1); c.lineWidth = 1.2; for (const t of TIPS) { c.beginPath(); c.moveTo(...at(...wrist)); c.lineTo(...at(t[0] * 0.98, t[1] * 0.98)); c.stroke(); }
      },
    });
    const arm = new Path2D(); arm.moveTo(...at(0, 0)); arm.lineTo(...at(...wrist));
    strand(ctx, K, arm, far ? darken(BAT, 0.3) : BAT, 2.4, { dark: darken(BAT, 0.5) });
    const thumb = new Path2D(); thumb.moveTo(...at(...wrist)); thumb.lineTo(...at(wrist[0] - 2.8, wrist[1] + 0.6));
    strand(ctx, K, thumb, C.boneDark, 0.8);
  };
  frame(ctx, [0, -2.4], -8, () => wing(true));
  // feet, and a stub of tail
  ctx.save(); ctx.strokeStyle = darken(BAT, 0.35); ctx.lineWidth = 1; ctx.lineCap = 'round'; ctx.beginPath(); for (const y of [1.6, 3.4]) { ctx.moveTo(8, y); ctx.lineTo(13.6, y + (o.out ? 4 : 1.4)); for (const d of [-1.4, 0, 1.4]) { ctx.moveTo(13.6, y + (o.out ? 4 : 1.4)); ctx.lineTo(15.6, y + (o.out ? 4 : 1.4) + d); } } ctx.stroke(); ctx.restore();
  const body = spline([[-9.4, -1.4], [-5, -5.4], [3, -5], [9.4, -1], [8, 3.6], [0.6, 5.8], [-6.6, 4]], true, 0.6);
  paint(ctx, K, body, { col: BAT, box: [-9.4, -5.6, 9.5, 5.9], kind: 'ball', tex: [['fiber', 0.09, 'overlay', 0.7, 80], ['nap', 0.1, 'overlay', 0.5]], ao: 0.6, light: 1.2 });
  // the head: ears, a nose like a dropped tart, and very good hearing
  const gape = (o.gape || 0) * 26;
  frame(ctx, [-11.4, -3], 0, () => {
    const er = (x, a, far) => frame(ctx, [x, -3], a, () => paint(ctx, K, spline([[-2, 0.6, 0.3], [-2.8, -5], [-0.6, -10.6, 0.3], [2.2, -5.4], [2.2, 0.6, 0.3]], true, 0.6), { col: far ? darken(BAT, 0.15) : BAT, box: [-2.8, -10.6, 2.3, 0.7], kind: 'soft', tex: MAT.leather, far: far ? 0.5 : 0, ao: 0.5, detail: (c) => { c.fillStyle = rgba('#b0766a', 0.7); c.beginPath(); c.ellipse(-0.4, -4.4, 1, 3.6, 0, 0, TAU); c.fill(); } }));
    er(-0.6, -12, true); er(2, 8, false);
    if (gape) frame(ctx, [-1.4, 1.4], -gape, () => paint(ctx, K, spline([[0.6, -0.6, 0.3], [-4, -0.2], [-4.6, 1], [0, 2, 0.3]], true, 0.6), { col: darken(BAT, 0.1), box: [-4.7, -0.7, 0.7, 2], kind: 'cyl', axis: 'x', ao: 0.5 }));
    paint(ctx, K, spline([[-6.4, 0.2], [-5.2, -2.6], [-1.4, -4.6], [3.4, -3.4], [4.4, 0.6], [1.6, 3.2], [-3, 2.8]], true, 0.6), {
      col: BAT, box: [-6.5, -4.7, 4.5, 3.3], kind: 'ball', tex: [['nap', 0.09, 'overlay', 0.6]], ao: 0.6, light: 1.2,
      over: (c) => {
        c.fillStyle = '#120c10'; c.beginPath(); c.arc(-2.6, -1.4, 0.85, 0, TAU); c.fill(); if (!o.out) { c.fillStyle = '#ffd98a'; c.beginPath(); c.arc(-2.8, -1.6, 0.36, 0, TAU); c.fill(); }
        c.fillStyle = '#efe6d2'; for (const x of [-4.8, -3.2]) { c.beginPath(); c.moveTo(x, 1.6); c.lineTo(x + 0.9, 1.6); c.lineTo(x + 0.4, 3.2); c.closePath(); c.fill(); }
      },
    });
    paint(ctx, K, spline([[-7.4, 0.4], [-6.6, -2], [-5.2, -1.4], [-5, 0.6], [-6.2, 1.2]], true, 0.6), { col: '#b0766a', box: [-7.4, -2, -5, 1.2], kind: 'ball', tex: SKIN, ao: 0.4 });
  });
  // the saddle: a cushion, off a good chair
  paint(ctx, K, rrect(-4.4, -7.6, 10, 3.4, 1.6), { col: '#8a4a58', box: [-4.4, -7.6, 5.6, -4.2], kind: 'cyl', axis: 'x', tex: MAT.wool, ao: 0.5, light: 1.2 });
  const girth = new Path2D(); girth.moveTo(0, -5); girth.quadraticCurveTo(-0.8, 1, 0.4, 5.6); strand(ctx, K, girth, C.leather, 1.2, { dark: C.leatherDark });
  frame(ctx, [0.6, -7], 0, () => rider(ctx, K, o));
  const rein = new Path2D(); rein.moveTo(-8, -9.4 + (o.out ? 7 : 0)); rein.quadraticCurveTo(-10, -5, -13.6, -1.4); strand(ctx, K, rein, C.leather, 0.6, { lit: false });
  frame(ctx, [1.4, -2.6], 4, () => wing(false));
  ctx.restore();
}
