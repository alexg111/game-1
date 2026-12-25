// A carrion crow: the flyer. Drawn FACING LEFT, body centred on (0, 0), about 36 units from beak to tail.

import { rgba, mix } from './color.js';
import { MAT, pattern } from './tex.js';
import { paint, spline, boxOf, ellipse, fold } from './paint.js';
import { RAD, frame } from './parts.js';

// A wing laid flat: [distance back from the shoulder, distance out along the span]. The tips of the long feathers, from
// the outermost round to the body; the one that would be fourth is missing, and has been for some time.
const TIPS = [[11, 21], [14.2, 18.4], [16.3, 15.2], null, [17.2, 8.4], [15.6, 5.4], [13, 3], [10, 1.3], [6.6, -0.3]];
const SPAN = 21;
const VIEW = 11; // degrees: we look up at a bird a little, so a level wing still shows its underside

/**
 * A crow on the wing.
 * @param {object} [o]
 *   wing   [root, tip] how high the wing is raised at the shoulder and at its end, in degrees: 90 is straight up, 0 is
 *          out toward us, negative is below the body
 *   fold   0..1 how far the wings are drawn in and swept back; ahead: 0..1 how far they reach forward
 *   tilt   degrees the bill points up (negative: down)
 *   legs   'trail', 'reach' (talons first) or 'limp'
 *   gape   0..1 how wide the bill is open
 *   out    true: out cold
 *   helm   the one that came prepared
 */
export function crow(ctx, K, o = {}) {
  const C = K.pal;
  const [root, tip] = o.wing || [58, 70];
  const drawn = o.fold || 0;
  const legs = o.legs || 'trail';
  ctx.save();
  ctx.rotate((o.tilt || 0) * RAD);
  const sheen = (c, x, y, w, h, a = 0.8) => { const g = c.createLinearGradient(x, y, x + w * 0.7, y + h); g.addColorStop(0, rgba(C.crowSheen, a)); g.addColorStop(0.55, rgba(C.crowSheen, 0)); c.fillStyle = g; c.fillRect(x, y, w, h); };
  // a wing, from the shoulder at (0, 0): the arm of it rises to the wrist, and the long feathers fan back from there. It
  // bends along its span, so each point's height is added up from the shoulder out.
  const wing = (far) => {
    const lift = far ? -VIEW : VIEW;
    const reach = 1 - 0.38 * drawn;
    const at = (x, s) => {
      const u = Math.max(0, s) / SPAN;
      const mid = ((root + (tip - root) * u * 0.5) + lift) * RAD; // the average slope from the shoulder to here
      return [x + (drawn * 0.62 - (o.ahead || 0)) * Math.max(0, s), -Math.sin(mid) * s * reach];
    };
    const under = root > -lift; // raised, it shows its paler, duller underside
    const pts = [[...at(-0.6, -0.6), 0.4], [...at(0.4, 6.2)], [...at(3.6, 13.2)], [...at(8, 18.6)]];
    TIPS.forEach((t, i) => {
      if (!t) return;
      const next = TIPS[i + 1] || TIPS[i + 2];
      pts.push([...at(t[0], t[1]), 0.2]);
      if (!next) return;
      const deep = TIPS[i + 1] ? 0.13 : 0.5; // the notch between two feathers, and the hole where one used to be
      const mx = (t[0] + next[0]) / 2;
      const ms = (t[1] + next[1]) / 2;
      pts.push([...at(mx - (mx - 4) * deep, ms - (ms - 13) * deep * 0.6 - 0.4), 0.2]);
    });
    pts.push([...at(3, -1.8), 0.4]);
    const box = boxOf(pts, 0.6);
    paint(ctx, K, spline(pts, true, 0.5), {
      col: far ? mix(C.crow, '#000000', 0.2) : under ? mix(C.crow, C.crowSheen, 0.12) : C.crow, box, kind: 'soft', tex: MAT.feather, far: far ? 0.55 : 0, ao: 0.45, shade: 0.8,
      detail: (c) => {
        sheen(c, box[0], box[1], box[2] - box[0], box[3] - box[1], under ? 0.45 : 0.8);
        // each long feather, and the shorter ones that cover their roots
        c.lineCap = 'round';
        c.strokeStyle = rgba('#06060b', 0.75); c.lineWidth = 0.34; c.beginPath();
        for (const t of TIPS) if (t) { c.moveTo(...at(3.4 + (t[0] - 11) * 0.08, 10.5 - (21 - t[1]) * 0.36)); c.lineTo(...at(t[0] - 0.5, t[1] - 0.5)); }
        c.stroke();
        c.strokeStyle = rgba(C.crowSheen, 0.5); c.lineWidth = 0.3; c.beginPath();
        for (let i = 0; i < 6; i++) { const [x, y] = at(2.4 + i * 0.75, 9.6 - i * 1.7); c.moveTo(x + 1.75, y - 0.74); c.arc(x, y, 1.9, -0.4, 1.3); }
        c.stroke();
      },
    });
  };
  // tail
  const tail = spline([[5.6, -1.6], [15.2, -3.2, 0.3], [16.9, -1.4, 0.3], [15.4, -0.4, 0.3], [17.2, 1.2, 0.3], [15.2, 2.0, 0.3], [16.2, 3.6, 0.3], [5.6, 2.6]], true, 0.5);
  paint(ctx, K, tail, { col: C.crow, box: [5.6, -3.2, 17.2, 3.6], kind: 'cyl', axis: 'x', tex: MAT.feather, ao: 0.5, detail: (c) => { sheen(c, 6, -3.5, 12, 4, 0.5); c.strokeStyle = rgba('#06060b', 0.7); c.lineWidth = 0.3; c.beginPath(); c.moveTo(6.5, -0.4); c.lineTo(15.6, -0.6); c.moveTo(6.5, 1.2); c.lineTo(15.4, 1.9); c.stroke(); } });
  frame(ctx, [3.2, -1.8], -14, () => wing(true));
  leg(ctx, 4, legs, true);
  leg(ctx, 2, legs, false);
  const body = spline([[-8.4, -2.2], [-4, -4.9], [3.2, -4.3], [8.6, -0.8], [5.4, 3.3], [-1.6, 4.5], [-6.6, 2.6]], true, 0.6);
  paint(ctx, K, body, { col: C.crow, box: [-8.4, -4.9, 8.6, 4.5], kind: 'ball', tex: MAT.feather, ao: 0.6, light: 1.3, detail: (c) => { sheen(c, -8, -5.5, 13, 7); } });
  // head, the heavy beak, the ruff at the throat
  const gape = (o.gape || 0) * 24;
  if (gape) { // the lower half of the bill, dropped open, and the dark between
    frame(ctx, [-12, -2.6], -gape, () => { const low = spline([[0, -0.6, 0.3], [-4.8, 0.1, 0.3], [0.2, 1.3, 0.3]], true, 0.5); paint(ctx, K, low, { col: C.beak, box: [-4.8, -0.6, 0.3, 1.3], kind: 'cyl', axis: 'x', gloss: 0.6, ao: 0.4 }); });
  }
  const beak = spline([[-12.4, -5.0, 0.3], [-15.6, -4.4], [-18.6, -2.2, 0.3], [-15.4, gape ? -2.6 : -2.0, 0.3], [-12.2, gape ? -2.4 : -1.6, 0.3]], true, 0.5);
  paint(ctx, K, beak, { col: C.beak, box: [-18.6, -5, -12.2, -1.6], kind: 'cyl', axis: 'x', gloss: 0.9, ao: 0.5, detail: (c) => { c.strokeStyle = rgba('#000', 0.6); c.lineWidth = 0.22; c.beginPath(); c.moveTo(-18.2, -2.4); c.lineTo(-12.6, -3.0); c.stroke(); } });
  const head = spline([[-13.0, -4.6], [-10.6, -7.4], [-7.2, -7.0], [-5.4, -4.2], [-6.2, -0.8], [-9.6, 0.6, 0.3], [-10.4, -0.6, 0.3], [-12.4, -1.4]], true, 0.6);
  paint(ctx, K, head, {
    col: C.crow, box: [-13, -7.4, -5.4, 0.6], kind: 'ball', tex: MAT.feather, ao: 0.6, light: 1.3,
    detail: (c) => { sheen(c, -13.5, -8, 8, 6); c.strokeStyle = rgba('#06060b', 0.7); c.lineWidth = 0.26; for (const x of [-11.2, -10.2, -9.2, -8.2]) { c.beginPath(); c.moveTo(x, -1.6); c.lineTo(x + 0.5, 0.3); c.stroke(); } },
    over: (c) => {
      if (o.out) { c.strokeStyle = rgba(C.crowSheen, 0.95); c.lineWidth = 0.4; c.beginPath(); c.arc(-10.8, -5.0, 1.0, 0.35, Math.PI - 0.35); c.stroke(); return; } // a lid, shut
      c.fillStyle = '#0a0808'; c.beginPath(); c.arc(-10.8, -4.5, 0.85, 0, Math.PI * 2); c.fill(); c.fillStyle = 'rgba(255,255,255,0.85)'; c.beginPath(); c.arc(-11.05, -4.75, 0.26, 0, Math.PI * 2); c.fill(); c.strokeStyle = rgba(C.crowSheen, 0.7); c.lineWidth = 0.22; c.beginPath(); c.arc(-10.8, -4.5, 1.15, 0, Math.PI * 2); c.stroke();
    },
  });
  if (o.helm) { // a kettle hat with a chin strap, as issued
    ctx.save(); ctx.strokeStyle = C.leatherDark; ctx.lineWidth = 0.5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-7.2, -6.2); ctx.quadraticCurveTo(-7.4, -2.2, -9.6, -0.2); ctx.stroke(); ctx.restore();
    frame(ctx, [-9.3, -6.6], o.out ? 26 : -8, () => {
      const brim = ellipse(0, 0, 6.2, 1.45);
      paint(ctx, K, brim, { col: C.iron, box: [-6.2, -1.45, 6.2, 1.45], kind: 'cyl', axis: 'x', tex: MAT.tin, gloss: 0.9, ao: 0.6 });
      const dome = spline([[-3.9, -0.3, 0.3], [-3.2, -4.0], [0, -5.4], [3.2, -4.0], [3.9, -0.3, 0.3]], true, 0.6);
      paint(ctx, K, dome, { col: C.tin, box: [-3.9, -5.4, 3.9, -0.3], kind: 'ball', tex: MAT.tin, gloss: 1, ao: 0.6, light: 1.5, detail: (c) => { c.globalAlpha = 0.55; c.fillStyle = pattern(c, 'rust', 0.06, 1, 1); c.fillRect(-4, -5.5, 8, 5.5); c.globalAlpha = 1; fold(c, K, [[0, -5.3], [0, -0.4]], 0.3, 0.5); } });
    });
  }
  frame(ctx, [0.6, -2.2], 3, () => wing(false));
  ctx.restore();
}

/** One thin black leg from under the body at x: folded back along the tail, reaching for something, or past caring. */
function leg(ctx, x, how, far) {
  const [kx, ky, fx, fy] = how === 'reach' ? [-1.6, 3.6, -5.4, 4.4] : how === 'limp' ? [1.2, 3.4, -0.8, 6.6] : [5.2, 2.0, 7.4, 1.5];
  const a = Math.atan2(fy - ky, fx - kx);
  ctx.save();
  ctx.translate(x, far ? 2.6 : 3.4);
  ctx.strokeStyle = far ? '#0f0d0c' : '#231e19'; ctx.lineWidth = 0.7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(kx, ky); ctx.lineTo(fx, fy);
  for (const t of [-0.6, 0, 0.6]) { ctx.moveTo(fx, fy); ctx.lineTo(fx + Math.cos(a + t) * 2.2, fy + Math.sin(a + t) * 2.2); }
  ctx.stroke();
  ctx.restore();
}
