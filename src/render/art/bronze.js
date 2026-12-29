// The end of the siege, when the last floor is cast with everybody on it: the bronze, and the hoist the Bellfounder goes up on ahead of it.
// The hoist's board has its top on y = 0 and its middle at x = 0, and a chain from the roof to each end of it.

import { bellShape } from './bellfounder.js';
import { darken, lighten, mix, rgba } from './color.js';
import { ellipse, glow, paint, rrect, spline, strand } from './paint.js';
import { rng } from './rand.js';
import { write } from './soldier.js';
import { MAT } from './tex.js';

const TAU = Math.PI * 2;
const FONT = "Grandstander, 'Trebuchet MS', sans-serif";
const BRONZE = '#b98a3e';

/** Half the board's length, where the chains are. */
export const STAGE = 92;
/** A length of the chain, from y = 0 up. It goes on for as long as it is asked to. */
export const LINKS = 98;

/** What he stands on: two planks and some iron, and what it says it can carry. */
export function stage(ctx, K) {
  const C = K.pal;
  for (const [y, h, col] of [[0, 8, C.wood], [7, 9, darken(C.wood, 0.12)]]) paint(ctx, K, rrect(-STAGE - 14, y, STAGE * 2 + 28, h, 1.6), { col, box: [-STAGE - 14, y, STAGE + 14, y + h], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, texUnit: 1.6, tx: y * 9, ao: 0.5, light: 1.15 });
  for (const x of [-STAGE, -34, 34, STAGE]) paint(ctx, K, rrect(x - 5, -2, 10, 20, 1.4), { col: C.iron, box: [x - 5, -2, x + 5, 18], kind: 'cyl', axis: 'y', tex: MAT.iron, gloss: 0.7, ao: 0.5 });
  for (const x of [-STAGE, STAGE]) strand(ctx, K, ellipse(x, -8, 6, 7), C.iron, 3, { dark: C.ironDark });
  paint(ctx, K, rrect(-30, 11, 60, 19, 1.4), { col: '#e4cf9c', box: [-30, 11, 30, 30], kind: 'flat', face: [-0.2, -0.3], tex: MAT.woodAcross, ao: 0.4, detail: (c) => { c.textAlign = 'center'; c.fillStyle = '#7a2a22'; c.font = `900 12px ${FONT}`; write(c, '1 PERSON', 0, 25); } });
}

/** LINKS px of chain. */
export function chain(ctx, K) {
  const P = new Path2D();
  for (let y = 0, i = 0; y > -LINKS; y -= 7, i++) { P.moveTo(0, y); P.ellipse(0, y - 3.5, i % 2 ? 1.5 : 3, 4.4, 0, Math.PI / 2, Math.PI / 2 + TAU); }
  strand(ctx, K, P, K.pal.iron, 1.7, { dark: K.pal.ironDark, light: lighten(K.pal.iron, 0.25) });
}

/** The one he pours from up there: as much as four of the one in his hand. The hook is at (0, 0), and it hangs from that. */
export function pot(ctx, K) {
  const C = K.pal;
  const y = 40;
  strand(ctx, K, spline([[-31, y], [-25, 16], [0, 2], [25, 16], [31, y]], false, 0.6), C.iron, 4.4, { dark: C.ironDark });
  paint(ctx, K, ellipse(0, 1, 6, 6), { col: C.iron, box: [-6, -5, 6, 7], kind: 'ball', tex: MAT.iron, gloss: 0.7, ao: 0.4 });
  glow(ctx, 0, y - 6, 54, '#ff8a34', 0.6);
  paint(ctx, K, spline([[-34, y - 4, 0.2], [-31, y + 26], [-18, y + 42, 0.4], [18, y + 42, 0.4], [31, y + 26], [34, y - 4, 0.2]], true, 0.5), {
    col: '#55494c', box: [-34, y - 4, 34, y + 42], kind: 'cyl', axis: 'y', tex: MAT.iron, texUnit: 1.8, ao: 0.6, light: 1.35, gloss: 0.4,
    over: (c) => { const g = c.createLinearGradient(0, y - 4, 0, y + 26); g.addColorStop(0, 'rgba(255,122,42,0.9)'); g.addColorStop(1, 'rgba(255,122,42,0)'); c.fillStyle = g; c.fillRect(-36, y - 6, 72, 34); },
  });
  ctx.fillStyle = '#ffc04a'; ctx.beginPath(); ctx.ellipse(0, y - 3, 33, 5.6, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#fff6d8'; ctx.beginPath(); ctx.ellipse(-4, y - 3.6, 19, 2.8, 0, 0, TAU); ctx.fill();
}

/** His row of them, on a bar with its middle hooked on at (0, 0). The third from the left is the cracked one. */
export function rowOfBells(ctx, K) {
  const C = K.pal;
  paint(ctx, K, rrect(-52, -3, 104, 6.4, 2), { col: C.iron, box: [-52, -3, 52, 3.4], kind: 'cyl', axis: 'x', tex: MAT.iron, gloss: 0.7, ao: 0.5 });
  for (const [x, w] of [[-38, 34], [-6, 28], [20, 23], [41, 19]]) {
    ctx.save(); ctx.translate(x, w * 1.1 + 4);
    ctx.fillStyle = C.ironDark; ctx.beginPath(); ctx.ellipse(1, 1, w * 0.13, w * 0.13, 0, 0, TAU); ctx.fill();
    bellShape(ctx, K, w);
    if (w === 23) { ctx.strokeStyle = '#3a2410'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(-2, -5); ctx.lineTo(-5, -9); ctx.lineTo(-2, -14); ctx.stroke(); }
    ctx.restore();
  }
}

/** How long one piece of the top of the bronze is, and how far down it goes before it is all one colour. */
export const SKIN = 320;
export const DEEP = 74;
/** The top of it: bright, with what has set already going round on it. */
export function skin(ctx, v) {
  const g = ctx.createLinearGradient(0, -4, 0, DEEP); g.addColorStop(0, '#fff3c0'); g.addColorStop(0.05, '#ffd45e'); g.addColorStop(0.22, '#ff9c2e'); g.addColorStop(0.6, '#ec6a1c'); g.addColorStop(1, '#cf4d16');
  ctx.fillStyle = g; ctx.fillRect(0, 0, SKIN + 2, DEEP);
  const r = rng(77 + v * 13);
  for (let i = 0; i < 15; i++) { // what floats: darker at the top, where the air gets at it, and lit from under
    const x = 20 + r() * (SKIN - 40);
    const y = 4 + r() ** 1.6 * 46;
    const w = 9 + r() * 24;
    ctx.fillStyle = rgba(mix('#7a2c12', '#b04a16', r()), 0.75 - y * 0.009); ctx.beginPath(); ctx.ellipse(x, y, w, 1.6 + w * 0.12, (r() - 0.5) * 0.1, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba('#ffe08a', 0.55 - y * 0.007); ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(x, y + 1, w, 1.6 + w * 0.12, 0, 0.15, Math.PI - 0.15); ctx.stroke();
  }
}

/** A piece of the floor afterwards, `w` long: cast, and not quite level. Somebody has left a boot in it. */
export function cast(ctx, K, w, v) {
  const r = rng(5 + v);
  const top = []; for (let x = 0; x <= w; x += w / 8) top.push([x, x === 0 || x > w - 1 ? -3 : -3 + (r() - 0.5) * 2.4]);
  paint(ctx, K, spline([...top, [w, 7, 0.1], [0, 7, 0.1]], true, 0.4), { col: BRONZE, box: [0, -4, w, 7], kind: 'cyl', axis: 'x', tex: MAT.tin, texUnit: 2.2, tx: v * 60, gloss: 1.1, ao: 0.4, light: 1.25 });
  if (v === 1) { ctx.save(); ctx.translate(w * 0.6, -3); paint(ctx, K, spline([[-7, -15, 0.2], [-8, 2], [16, 2], [17, -3], [7, -6], [4, -15, 0.2]], true, 0.5), { col: '#4a3426', box: [-8, -15, 17, 2], kind: 'soft', tex: MAT.leather, ao: 0.6, light: 1.2 }); ctx.restore(); }
}
