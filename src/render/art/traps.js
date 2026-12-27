// What stands or hangs about to be set off, or to be jumped on: a barrel that has been left too long, something heavy on a rope and
// the crane it hangs from, and a bed that somebody has put out.

import { darken, lighten, mix, rgba } from './color.js';
import { luggage } from './cave.js';
import { ellipse, fold, glow, paint, poly, rrect, spline, strand } from './paint.js';
import { headstone, hour, moss } from './props.js';
import { rng } from './rand.js';
import { boulder } from './siege.js';
import { MAT, pattern } from './tex.js';

const TAU = Math.PI * 2;
const FONT = "'Grandstander', 'Trebuchet MS', sans-serif";
export const BARREL_R = 21; // half the height of one on its side
/** How far over the underside of a load its ropes come together. */
export const APEX = 104;

const hoop = (ctx, K, w, y) => paint(ctx, K, rrect(-w, y - 2.2, w * 2, 4.4, 1), {
  col: K.pal.ironDark, box: [-w, y - 2.2, w, y + 2.2], kind: 'cyl', axis: 'y', tex: MAT.iron, ao: 0.4, gloss: 0.5,
  detail: (c) => { c.globalAlpha = 0.85; c.fillStyle = pattern(c, 'rust', 0.2, y, 3); c.fillRect(-w, y - 3, w * 2, 6); },
});

/** A barrel standing at (0, 0), 38 wide and 48 high. It has begun to bulge. */
export function barrel(ctx, K) {
  const C = K.pal;
  const Ls = K.light.shadowCol;
  const [leak, board, ...words] = K.level.works ? ['#e0b04a', '#3c4a4a', 'BRANDY', 'BUTTER'] : K.level.cave ? ['#8fae5a', '#4a4030', 'PICKLED', 'EGGS'] : K.level.camp ? ['#c08a3e', '#5a3a30', 'ARMY', 'SOUP'] : ['#8a3f5e', '#5d3a35', 'TURNIP', 'WINE'];
  paint(ctx, K, spline([[-15, -47, 0.2], [15, -47, 0.2], [20, -24], [15.4, 1, 0.2], [-15.4, 1, 0.2], [-20, -24]], true, 0.6), {
    col: mix(C.wood, C.woodDark, 0.15), box: [-20, -47, 20, 1], kind: 'cyl', axis: 'y', tex: MAT.wood, ao: 0.6, light: 1.15,
    detail: (c) => {
      c.strokeStyle = rgba(Ls, 0.7); c.lineWidth = 0.9; c.beginPath();
      for (const x of [-14, -9, -3.4, 2.8, 8.6, 13.6]) { c.moveTo(x * 0.82, -48); c.quadraticCurveTo(x * 1.24, -24, x * 0.82, 2); } c.stroke();
      c.globalAlpha = 0.6; c.fillStyle = pattern(c, 'grime', 0.25, 5, 2); c.fillRect(-20, -48, 40, 50); c.globalAlpha = 1;
      c.fillStyle = rgba(leak, 0.75); // what is getting out
      for (const [x, y, h] of [[-6.4, -40, 15], [-4.6, -40, 8], [10, -33, 21]]) { c.beginPath(); c.ellipse(x, y, 1.5, 1.1, 0, 0, TAU); c.fill(); c.fillRect(x - 0.7, y, 1.4, h); c.beginPath(); c.arc(x, y + h, 1.3, 0, TAU); c.fill(); }
      c.save(); c.translate(0, 1); moss(c, K, rng(8), -16, 16, 10); c.restore();
    },
  });
  paint(ctx, K, ellipse(0, -47, 15, 2.6), { col: mix(C.woodOld, C.woodDark, 0.3), box: [-15, -49.6, 15, -44.4], kind: 'flat', face: [0, -1], tex: MAT.woodAcross, ao: 0.5 });
  for (const [y, w] of [[-41.4, 16.8], [-33.4, 19], [-13, 19.2], [-4.6, 16.8]]) hoop(ctx, K, w, y);
  paint(ctx, K, rrect(-17.6, -32, 35.2, 18, 1), { col: board, box: [-19, -32, 19, -14], kind: 'cyl', axis: 'y', tex: MAT.wood, ao: 0.2, rim: false }); // whitewash would have been too much to ask
  ctx.save(); ctx.textAlign = 'center';
  words.forEach((s, i) => { const y = -24 + i * 8.4; ctx.font = `900 ${s.length > 6 ? 8.2 : 9.6}px ${FONT}`; ctx.fillStyle = rgba(Ls, 0.6); ctx.fillText(s, 0.6, y + 0.7); ctx.fillStyle = mix(hour(K, C.bone), '#fff6dc', 0.35); ctx.fillText(s, 0, y); });
  ctx.restore();
}

/** The same barrel on its side, seen from the end: the middle of it at (0, 0). It is drawn turning. */
export function barrelEnd(ctx, K) {
  const C = K.pal;
  const Ls = K.light.shadowCol;
  const R = BARREL_R;
  paint(ctx, K, ellipse(0, 0, R, R), { col: C.ironDark, box: [-R, -R, R, R], kind: 'ball', tex: MAT.iron, ao: 0.5, gloss: 0.4, detail: (c) => { c.fillStyle = pattern(c, 'rust', 0.22, 2, 2); c.fillRect(-R, -R, R * 2, R * 2); } });
  paint(ctx, K, ellipse(0, 0, R - 3, R - 3), {
    col: mix(C.woodOld, C.wood, 0.5), box: [-R, -R, R, R], kind: 'soft', tex: MAT.woodAcross, ao: 0.7,
    detail: (c) => { c.strokeStyle = rgba(Ls, 0.7); c.lineWidth = 1; c.beginPath(); for (const y of [-10.6, -3.6, 3.6, 10.6]) { c.moveTo(-R, y); c.lineTo(R, y); } c.stroke(); c.fillStyle = rgba(Ls, 0.85); c.beginPath(); c.arc(4, -7, 2.6, 0, TAU); c.fill(); },
  });
}

const rope = (ctx, K, pts, w = 2.4) => strand(ctx, K, spline(pts, false), K.pal.linen, w, { dark: K.pal.leatherDark });

/** The best chandelier, 92 across. It was polished this morning, as it is every morning. */
function chandelier(ctx, K) {
  const C = K.pal;
  const brass = (P, box, axis = 'x', o) => paint(ctx, K, P, { col: C.brass, box, kind: 'cyl', axis, tex: MAT.tin, gloss: 0.9, ao: 0.4, light: 1.2, ...o });
  for (const d of [-1, 0, 1]) strand(ctx, K, spline([[d * 40, -44], [d * 22, -78], [0, -APEX]], false), C.iron, 1.8);
  brass(spline([[-5, -96, 0.2], [5, -96, 0.2], [8, -70], [14, -46], [8, -18], [0, -4], [-8, -18], [-14, -46], [-8, -70]], true, 0.6), [-14, -96, 14, -4], 'y');
  for (const [w, y] of [[44, -40], [27, -66]]) {
    brass(spline([[-w, y, 0.2], [-w * 0.5, y + 10], [w * 0.5, y + 10], [w, y, 0.2], [w * 0.5, y + 4], [-w * 0.5, y + 4]], true, 0.6), [-w, y, w, y + 11]);
    for (let i = -2; i <= 2; i++) {
      const x = (i * w) / 2; const cy = y + 6 * (1 - Math.abs(i) / 2);
      brass(poly([[x - 5, cy - 3], [x + 5, cy - 3], [x + 3, cy + 2], [x - 3, cy + 2]]), [x - 5, cy - 3, x + 5, cy + 2]);
      paint(ctx, K, rrect(x - 2, cy - 15, 4, 12.6, 1), { col: '#f2ead4', box: [x - 2, cy - 15, x + 2, cy - 2.4], kind: 'cyl', axis: 'y', ao: 0.4 });
      glow(ctx, x, cy - 19, 13, '#ffb85a', 0.55); glow(ctx, x, cy - 18.6, 4, '#fff3cf', 0.95);
      if (i % 2 === 0 || w > 30) paint(ctx, K, ellipse(x, cy + 8, 2.2, 4.4), { col: '#cfe4ea', box: [x - 2.2, cy + 3.6, x + 2.2, cy + 12.4], kind: 'ball', gloss: 1.2, ao: 0.3 }); // cut glass
    }
  }
}

/** Something heavy, the middle of its underside at (0, 0): spare headstones in a sling; in Deepwarren somebody's furniture, in the Foundry the lights, and outside the castle something for the castle. */
export function load(ctx, K) {
  const C = K.pal;
  if (K.level.works) { chandelier(ctx, K); return; }
  for (const d of [-1, 1]) rope(ctx, K, [[d * 34, -8], [d * 26, -62], [0, -APEX]], 2);
  if (K.level.camp) boulder(ctx, K); else if (K.level.cave) { ctx.save(); ctx.translate(-44, 0); luggage(ctx, K, 88, 62, 5); ctx.restore(); } else {
    const lie = (x, y, a, o) => { ctx.save(); ctx.translate(x, y); ctx.rotate(a); headstone(ctx, K, { lines: false, ...o }); ctx.restore(); };
    lie(-46, -14, Math.PI / 2 + 0.03, { kind: 'round', w: 27, h: 84, seed: 4 }); // flat, as they come from the mason
    lie(47, -38, -Math.PI / 2 + 0.05, { kind: 'shoulder', w: 25, h: 80, seed: 9 });
    headstone(ctx, K, { kind: 'round', w: 38, h: 32, tilt: -0.05, seed: 23, text: 'SPARE', px: 10.5, textY: 0.42, y: 0 });
  }
  for (const d of [-1, 1]) rope(ctx, K, [[d * 40, -58], [d * 45, -28], [d * 30, 1.5], [0, 3]], 2.8);
  rope(ctx, K, [[-46, -31], [-14, -28], [16, -29.6], [46, -31]], 2.4);
  paint(ctx, K, ellipse(0, -APEX, 5, 6), { col: C.iron, box: [-5, -APEX - 6, 5, -APEX + 6], kind: 'ball', tex: MAT.iron, gloss: 0.8, ao: 0.5, detail: (c) => { c.fillStyle = mix(K.light.shadowCol, '#000000', 0.5); c.beginPath(); c.arc(0, -APEX, 2, 0, TAU); c.fill(); } });
}

/** `len` px of rope hanging from (0, 0). */
export function line(ctx, K, len) {
  rope(ctx, K, [[0, 0], [0.4, len * 0.5], [0, len]], 2.6);
  ctx.strokeStyle = rgba(K.light.shadowCol, 0.45); ctx.lineWidth = 0.7; ctx.beginPath();
  for (let y = 3; y < len; y += 5) { ctx.moveTo(-1.2, y); ctx.lineTo(1.4, y + 2.4); } ctx.stroke();
}

/** The mason's crane: its foot at (0, 0), `h` high, with an arm that reaches out `reach` to the right, where the rope goes over a wheel. */
export function crane(ctx, K, h, reach) {
  const C = K.pal;
  const wood = mix(C.woodOld, C.woodDark, 0.25);
  const spar = (x, y, a, len, w) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    paint(ctx, K, rrect(-4, -w / 2, len + 8, w, 1.4), { col: wood, box: [-4, -w / 2, len + 4, w / 2], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, tx: len, ao: 0.5, detail: (c) => fold(c, K, [[0, -1], [len * 0.4, 1], [len, 0]], 0.9, 0.5) });
    ctx.restore();
  };
  spar(-30, 0, -Math.atan2(h * 0.4, 30), Math.hypot(30, h * 0.4), 9);
  paint(ctx, K, poly([[-8, 3], [-6.6, -h], [6.6, -h], [8, 3]]), { col: wood, box: [-8, -h, 8, 3], kind: 'cyl', axis: 'y', tex: MAT.wood, ao: 0.5, detail: (c) => { fold(c, K, [[-2, -h + 8], [-1, -h / 2], [-2.6, -8]], 1, 0.5); moss(c, K, rng(12), -8, 8, 30); } });
  spar(2, -h + 64, -Math.atan2(56, reach * 0.62), Math.hypot(56, reach * 0.62), 8);
  spar(-22, -h + 6, 0, reach + 24, 13);
  for (const x of [0]) paint(ctx, K, rrect(x - 8, -h - 2, 16, 17, 1.4), { col: C.ironDark, box: [x - 8, -h - 2, x + 8, -h + 15], kind: 'cyl', axis: 'x', tex: MAT.iron, ao: 0.5, gloss: 0.4, detail: (c) => { c.fillStyle = pattern(c, 'rust', 0.25, 3, 3); c.fillRect(x - 9, -h - 3, 18, 19); } });
  paint(ctx, K, ellipse(reach, -h + 15, 8, 8), { col: C.woodDark, box: [reach - 8, -h + 7, reach + 8, -h + 23], kind: 'ball', tex: MAT.wood, ao: 0.6, detail: (c) => { c.fillStyle = C.iron; c.beginPath(); c.arc(reach, -h + 15, 2.4, 0, TAU); c.fill(); } });
}

/** A brass bedstead, 104 wide, the middle of its foot at (0, 0). It is made up, in case. */
export function bed(ctx, K) {
  const C = K.pal;
  const Ls = K.light.shadowCol;
  const brass = (P, box, axis = 'y') => paint(ctx, K, P, { col: C.brass, box, kind: 'cyl', axis, tex: MAT.tin, gloss: 0.8, ao: 0.4, light: 1.15 });
  const end = (x, h) => { // a rail at the head or the foot: two posts would be behind one another from here
    brass(rrect(x - 2.6, -h, 5.2, h + 1, 1.4), [x - 2.6, -h, x + 2.6, 1]);
    brass(ellipse(x, -h - 3, 4.4, 4.4), [x - 4.4, -h - 7.4, x + 4.4, -h + 1.4]);
  };
  end(-49, 58);
  brass(rrect(-49, -14, 98, 3.4, 1), [-49, -14, 49, -10.6], 'x');
  for (let x = -40; x < 44; x += 10) { const coil = new Path2D(); coil.moveTo(x - 3, -12); for (let i = 1; i < 5; i++) coil.lineTo(x + (i % 2 ? 3 : -3), -12 - i * 1.7); strand(ctx, K, coil, C.iron, 1.2); } // the point of it
  const tick = '#d9cdb0';
  paint(ctx, K, spline([[-46, -18, 0.2], [-46, -30], [-30, -33], [0, -31.6], [30, -33], [46, -30], [46, -18, 0.2]], true, 0.5), {
    col: tick, box: [-46, -33, 46, -18], kind: 'cyl', axis: 'x', tex: MAT.linen, ao: 0.5, light: 1.2,
    detail: (c) => { c.strokeStyle = rgba('#5a6f94', 0.7); c.lineWidth = 1.6; for (let x = -43; x < 46; x += 6.4) { c.beginPath(); c.moveTo(x, -34); c.lineTo(x, -17); c.stroke(); } },
  });
  paint(ctx, K, spline([[-46, -31, 0.2], [-44, -41], [-33, -43.6], [-22, -40], [-20, -32, 0.2]], true, 0.6), { col: lighten(tick, 0.25), box: [-46, -44, -20, -31], kind: 'ball', tex: MAT.linen, ao: 0.6, light: 1.25, detail: (c) => fold(c, K, [[-40, -40], [-34, -36], [-26, -37]], 0.8, 0.5) });
  const quilt = K.level.cave ? ['#5f7a5c', '#c2a05c', '#7d5f78'] : [C.woolRed, C.linen, C.felt];
  paint(ctx, K, spline([[-18, -33.4, 0.2], [4, -35.4], [30, -35], [47, -32], [50, -22], [48.6, -12, 0.2], [30, -9.4], [10, -12.4], [-8, -9.6], [-18, -12, 0.2]], true, 0.5), {
    col: quilt[0], box: [-18, -35.4, 50, -9], kind: 'soft', tex: MAT.wool, ao: 0.55, light: 1.15,
    detail: (c) => {
      for (let i = 0; i < 7; i++) for (let j = 0; j < 3; j++) if ((i + j) % 2) { c.fillStyle = rgba(quilt[1 + ((i + j * 2) % 4 > 1 ? 1 : 0)], 0.85); c.fillRect(-18 + i * 10, -35 + j * 9, 10, 9); }
      c.strokeStyle = rgba(Ls, 0.4); c.lineWidth = 0.6; c.setLineDash([1.6, 1.4]); c.beginPath(); for (let i = 0; i < 7; i++) { c.moveTo(-18 + i * 10, -36); c.lineTo(-18 + i * 10, -8); } for (let j = 0; j < 4; j++) { c.moveTo(-18, -35 + j * 9); c.lineTo(52, -35 + j * 9); } c.stroke(); c.setLineDash([]);
      for (const x of [2, 24, 40]) fold(c, K, [[x, -33], [x + 2, -22], [x - 1, -10]], 1, 0.5);
    },
  });
  end(49, 42);
  ctx.fillStyle = darken(hour(K, C.brass), 0.4); for (const x of [-49, 49]) { ctx.beginPath(); ctx.ellipse(x, 1, 4.6, 1.6, 0, 0, TAU); ctx.fill(); }
}
