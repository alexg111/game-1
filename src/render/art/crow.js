// A carrion crow: the flyer. Drawn FACING LEFT, body centred on (0, 0).

import { rgba, mix } from './color.js';
import { MAT, pattern } from './tex.js';
import { paint, spline, ellipse, fold } from './paint.js';
import { frame } from './parts.js';

/** A crow on the wing, facing left, body centred on (0, 0). o.helm: the one that came prepared. o.flap: 0..1. */
export function crow(ctx, K, o = {}) {
  const C = K.pal;
  const flap = o.flap ?? 0.85;
  const sheen = (c, x, y, w, h, a = 0.8) => { const g = c.createLinearGradient(x, y, x + w * 0.7, y + h); g.addColorStop(0, rgba(C.crowSheen, a)); g.addColorStop(0.55, rgba(C.crowSheen, 0)); c.fillStyle = g; c.fillRect(x, y, w, h); };
  // a wing, from the shoulder at (0, 0): the arm of it rises to the wrist, and the long feathers fan back from there
  const wing = (far) => {
    ctx.save();
    ctx.scale(1, flap);
    const tips = [[11, -21], [14.2, -18.4], [16.3, -15.2], [17.3, -11.8], [17.2, -8.4], [15.6, -5.4], [13, -3], [10, -1.3], [6.6, 0.3]];
    const pts = [[-0.6, 0.6, 0.4], [0.4, -6.2], [3.6, -13.2], [8, -18.6]];
    tips.forEach(([x, y], i) => { pts.push([x, y, 0.2]); if (i < tips.length - 1) { const [nx, ny] = tips[i + 1]; pts.push([(x + nx) / 2 - (x - 4) * 0.13, (y + ny) / 2 - (y + 13) * 0.13 + 0.6, 0.2]); } });
    pts.push([3, 1.8, 0.4]);
    paint(ctx, K, spline(pts, true, 0.5), {
      col: far ? mix(C.crow, '#000000', 0.2) : C.crow, box: [-1, -21.5, 17.5, 2], kind: 'soft', tex: MAT.feather, far: far ? 0.55 : 0, ao: 0.45, shade: 0.8,
      detail: (c) => {
        sheen(c, -1, -22, 12, 16, 0.7);
        // each long feather, and the shorter ones that cover their roots
        c.strokeStyle = rgba('#06060b', 0.75); c.lineWidth = 0.34; c.lineCap = 'round';
        tips.forEach(([x, y]) => { c.beginPath(); c.moveTo(3.4 + (x - 11) * 0.08, -10.5 + (y + 21) * 0.36); c.lineTo(x - 0.5, y + 0.5); c.stroke(); });
        c.strokeStyle = rgba(C.crowSheen, 0.5); c.lineWidth = 0.3;
        for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(2.4 + i * 0.75, -9.6 + i * 1.7, 1.9, -0.4, 1.3); c.stroke(); }
      },
    });
    ctx.restore();
  };
  // tail
  const tail = spline([[5.6, -1.6], [15.2, -3.2, 0.3], [16.9, -1.4, 0.3], [15.4, -0.4, 0.3], [17.2, 1.2, 0.3], [15.2, 2.0, 0.3], [16.2, 3.6, 0.3], [5.6, 2.6]], true, 0.5);
  paint(ctx, K, tail, { col: C.crow, box: [5.6, -3.2, 17.2, 3.6], kind: 'cyl', axis: 'x', tex: MAT.feather, ao: 0.5, detail: (c) => { sheen(c, 6, -3.5, 12, 4, 0.5); c.strokeStyle = rgba('#06060b', 0.7); c.lineWidth = 0.3; c.beginPath(); c.moveTo(6.5, -0.4); c.lineTo(15.6, -0.6); c.moveTo(6.5, 1.2); c.lineTo(15.4, 1.9); c.stroke(); } });
  frame(ctx, [3.4, -1.6], -16, () => wing(true));
  // legs, trailing
  ctx.save(); ctx.strokeStyle = '#191613'; ctx.lineWidth = 0.6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(2, 3.4); ctx.lineTo(7.2, 5.4); ctx.lineTo(9.4, 4.9); ctx.moveTo(7.2, 5.4); ctx.lineTo(9.2, 6.4); ctx.moveTo(4, 3.4); ctx.lineTo(8.6, 4.2); ctx.stroke(); ctx.restore();
  const body = spline([[-8.4, -2.2], [-4, -4.9], [3.2, -4.3], [8.6, -0.8], [5.4, 3.3], [-1.6, 4.5], [-6.6, 2.6]], true, 0.6);
  paint(ctx, K, body, { col: C.crow, box: [-8.4, -4.9, 8.6, 4.5], kind: 'ball', tex: MAT.feather, ao: 0.6, light: 1.3, detail: (c) => { sheen(c, -8, -5.5, 13, 7); } });
  // head, the heavy beak, the ruff at the throat
  const beak = spline([[-12.4, -5.0, 0.3], [-15.6, -4.4], [-18.6, -2.2, 0.3], [-15.4, -2.0, 0.3], [-12.2, -1.6, 0.3]], true, 0.5);
  paint(ctx, K, beak, { col: C.beak, box: [-18.6, -5, -12.2, -1.6], kind: 'cyl', axis: 'x', gloss: 0.9, ao: 0.5, detail: (c) => { c.strokeStyle = rgba('#000', 0.6); c.lineWidth = 0.22; c.beginPath(); c.moveTo(-18.2, -2.4); c.lineTo(-12.6, -3.0); c.stroke(); } });
  const head = spline([[-13.0, -4.6], [-10.6, -7.4], [-7.2, -7.0], [-5.4, -4.2], [-6.2, -0.8], [-9.6, 0.6, 0.3], [-10.4, -0.6, 0.3], [-12.4, -1.4]], true, 0.6);
  paint(ctx, K, head, {
    col: C.crow, box: [-13, -7.4, -5.4, 0.6], kind: 'ball', tex: MAT.feather, ao: 0.6, light: 1.3,
    detail: (c) => { sheen(c, -13.5, -8, 8, 6); c.strokeStyle = rgba('#06060b', 0.7); c.lineWidth = 0.26; for (const x of [-11.2, -10.2, -9.2, -8.2]) { c.beginPath(); c.moveTo(x, -1.6); c.lineTo(x + 0.5, 0.3); c.stroke(); } },
    over: (c) => { c.fillStyle = '#0a0808'; c.beginPath(); c.arc(-10.8, -4.5, 0.85, 0, Math.PI * 2); c.fill(); c.fillStyle = 'rgba(255,255,255,0.85)'; c.beginPath(); c.arc(-11.05, -4.75, 0.26, 0, Math.PI * 2); c.fill(); c.strokeStyle = rgba(C.crowSheen, 0.7); c.lineWidth = 0.22; c.beginPath(); c.arc(-10.8, -4.5, 1.15, 0, Math.PI * 2); c.stroke(); },
  });
  if (o.helm) { // a kettle hat with a chin strap, as issued
    ctx.save(); ctx.strokeStyle = C.leatherDark; ctx.lineWidth = 0.5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-7.2, -6.2); ctx.quadraticCurveTo(-7.4, -2.2, -9.6, -0.2); ctx.stroke(); ctx.restore();
    frame(ctx, [-9.3, -6.6], -8, () => {
      const brim = ellipse(0, 0, 6.2, 1.45);
      paint(ctx, K, brim, { col: C.iron, box: [-6.2, -1.45, 6.2, 1.45], kind: 'cyl', axis: 'x', tex: MAT.tin, gloss: 0.9, ao: 0.6 });
      const dome = spline([[-3.9, -0.3, 0.3], [-3.2, -4.0], [0, -5.4], [3.2, -4.0], [3.9, -0.3, 0.3]], true, 0.6);
      paint(ctx, K, dome, { col: C.tin, box: [-3.9, -5.4, 3.9, -0.3], kind: 'ball', tex: MAT.tin, gloss: 1, ao: 0.6, light: 1.5, detail: (c) => { c.globalAlpha = 0.55; c.fillStyle = pattern(c, 'rust', 0.06, 1, 1); c.fillRect(-4, -5.5, 8, 5.5); c.globalAlpha = 1; fold(c, K, [[0, -5.3], [0, -0.4]], 0.3, 0.5); } });
    });
  }
  frame(ctx, [0.6, -2.2], 4, () => wing(false));
}
