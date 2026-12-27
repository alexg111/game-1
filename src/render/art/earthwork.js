// What a hero runs up: a grassed-over barrow; in Deepwarren a heap of spoil with boards laid over it, in the Foundry one of coal; and a gangplank
// on trestles.

import { darken, mix, rgba } from './color.js';
import { ellipse, paint, poly, rrect } from './paint.js';
import { clods, hour, moss, sod } from './props.js';
import { rng } from './rand.js';
import { MAT, pattern } from './tex.js';

const TAU = Math.PI * 2;

/** Draw along a slope: what `draw(length)` paints from (0, 0) to the right goes from (x0, y0) to (x1, y1). */
function along(ctx, [x0, y0], [x1, y1], draw) {
  ctx.save();
  ctx.translate(x0, y0);
  ctx.rotate(Math.atan2(y1 - y0, x1 - x0));
  draw(Math.hypot(x1 - x0, y1 - y0));
  ctx.restore();
}

/** A hill standing on the ground line y = 0. `top`: its outline from left to right, [x, y] with y up to its height below zero. */
export function earthwork(ctx, K, top, seed) {
  const C = K.pal;
  const { indoors: cave, works } = K.level; // (nothing grows on either)
  const Ls = K.light.shadowCol;
  const r = rng(seed * 83 + 7);
  const x0 = top[0][0];
  const x1 = top[top.length - 1][0];
  const high = Math.min(...top.map((p) => p[1]));
  const yAt = (x) => { const i = Math.max(1, top.findIndex((p) => p[0] >= x)); const [ax, ay] = top[i - 1]; const [bx, by] = top[i]; return ay + ((by - ay) * (x - ax)) / (bx - ax || 1); };
  const body = works ? '#33323a' : cave ? mix('#6b5a62', '#6e5650', 0.5) : mix(C.grass, C.grassDark, 0.62);
  paint(ctx, K, poly([[x0, 3], ...top.map(([x, y]) => [x, y + 3]), [x1, 3]]), {
    col: body, box: [x0, high, x1, 3], kind: 'flat', face: [-0.15, -0.55], tex: cave ? MAT.earth : [['fiber', 0.4, 'overlay', 0.45], ['mottle', 0.8, 'overlay', 0.6], ['blotch', 0.7, 'multiply', 0.3]], texUnit: 0.7, tx: seed * 37, ao: 0.25, shade: 0.55, rim: false,
    detail: (c) => {
      const area = (x1 - x0) * -high;
      for (let i = 0; i < area / 9000 + 1; i++) { // where the earth shows through
        const x = x0 + r() * (x1 - x0); const y = yAt(x) * (0.15 + r() * 0.5);
        c.save(); c.translate(x, y); c.scale(26 + r() * 34, 9 + r() * 10);
        const bare = c.createRadialGradient(0, 0, 0.2, 0, 0, 1);
        bare.addColorStop(0, rgba(cave ? darken(body, 0.35) : C.soil, 0.8)); bare.addColorStop(1, rgba(cave ? body : C.soil, 0));
        c.fillStyle = bare; c.fillRect(-1, -1, 2, 2); c.restore();
      }
      if (works) for (let i = 0; i < area / 95; i++) { // coal, down to the last lump of it
        const x = x0 + r() * (x1 - x0); const y = yAt(x) + 7 + r() * -yAt(x); const s = 3 + r() * 6;
        paint(c, K, poly([[x - s, y + s * 0.2], [x - s * 0.5, y - s * 0.7], [x + s * 0.4, y - s * 0.8], [x + s, y - s * 0.1], [x + s * 0.5, y + s * 0.7], [x - s * 0.6, y + s * 0.6]]), { col: mix('#26252c', '#4a4a56', r()), box: [x - s, y - s, x + s, y + s], kind: 'soft', tex: MAT.stone, ao: 0.6, gloss: 0.5, rim: false, cast: false });
      } else clods(c, K, r, Math.round(area / (cave ? 500 : 1500)), x0, high, x1, 2);
      if (!cave) for (let i = 0; i < area / 26; i++) { // tussocks, each blade its own green
        const x = x0 + r() * (x1 - x0); const y = yAt(x) + 5 + r() * (-yAt(x) - 2);
        c.strokeStyle = rgba(r() < 0.55 ? C.grassDark : mix(C.grass, K.light.keyCol, r() * 0.25), 0.55); c.lineWidth = 0.7 + r() * 0.6;
        c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + (r() - 0.5) * 2, y - 3, x + (r() - 0.5) * 5, y - 4 - r() * 5); c.stroke();
      }
      c.globalAlpha = 0.5; c.fillStyle = pattern(c, 'grime', 0.7, seed * 19, 6); c.fillRect(x0, high, x1 - x0, 6 - high); c.globalAlpha = 1;
    },
    over: (c) => { // rounder than it is: lit along the brow, and dark at the foot
      const g = c.createLinearGradient(0, high, 0, 3);
      g.addColorStop(0, rgba(Ls, 0)); g.addColorStop(1, rgba(Ls, 0.55));
      c.globalCompositeOperation = 'multiply'; c.fillStyle = g; c.fillRect(x0, high, x1 - x0, 6 - high);
      c.globalCompositeOperation = 'source-over'; c.lineJoin = 'round'; // the turf over the brow does not stop at a line
      for (const [w, a] of [[62, 0.1], [44, 0.16], [30, 0.3]]) { c.strokeStyle = rgba(hour(K, works ? '#5a4a3e' : cave ? '#8a7458' : mix(C.grass, C.grassDark, 0.3)), a); c.lineWidth = w; c.stroke(poly(top, false)); }
      if (cave) return;
      for (let x = x0 + 4; x < x1 - 4; x += 1.7) { // and hangs down it
        const y = yAt(x) + 5 + r() * 7;
        c.strokeStyle = rgba(hour(K, r() < 0.5 ? C.grass : C.grassDark), 0.75); c.lineWidth = 0.8 + r() * 0.5;
        c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + (r() - 0.5) * 3, y + 5, x + (r() - 0.5) * 6, y + 8 + r() * 9); c.stroke();
      }
    },
  });
  if (!works) for (let x = x0 + 14 + r() * 10; x < x1 - 14; x += 24 + r() * 34) { // the kerb: stones that somebody once set round it
    const s = Math.min(15, -yAt(x) * 0.5) * (0.6 + r() * 0.5);
    if (s < 5) continue;
    paint(ctx, K, ellipse(x, -s * 0.42, s, s * 0.72, (r() - 0.5) * 0.3), { col: mix(C.stone, C.stoneDark, 0.3 + r() * 0.5), box: [x - s, -s * 1.2, x + s, s * 0.4], kind: 'ball', tex: MAT.stone, ao: 0.6, rimK: 0.5, detail: (c) => moss(c, K, r, x - s, x + s, s * 0.9) });
  }
  for (let i = 1; i < top.length; i++) along(ctx, top[i - 1], top[i], (len) => sod(ctx, K, -2, len + 2, seed + i * 3));
}

const BOARD = 9; // px thick

/** A gangplank from (0, y0) to (w, y1), the ground at y = 0: three boards, battens to keep feet on, and a trestle under the middle. */
export function gangplank(ctx, K, w, y0, y1) {
  const C = K.pal;
  const Ls = K.light.shadowCol;
  const r = rng(Math.round(w * 3 + y0 * 7 + y1));
  const mid = (y0 + y1) / 2;
  if (mid < -34) { // the trestle: two legs, a brace, and the bar the boards lie on
    const top = mid + BOARD;
    const spread = Math.min(26, 10 - top * 0.12);
    for (const d of [-1, 1]) paint(ctx, K, poly([[w / 2 + d * 5 - 4, top], [w / 2 + d * 5 + 4, top], [w / 2 + d * spread + 4.6, 3], [w / 2 + d * spread - 4.6, 3]]), { col: mix(C.woodOld, C.woodDark, 0.3 + r() * 0.2), box: [w / 2 - spread - 5, top, w / 2 + spread + 5, 3], kind: 'cyl', axis: 'y', tex: MAT.wood, ty: r() * 80, ao: 0.5 });
    if (top < -60) paint(ctx, K, rrect(w / 2 - spread * 0.7, top * 0.42, spread * 1.4, 6, 1), { col: C.woodOld, box: [w / 2 - spread, top * 0.42, w / 2 + spread, top * 0.42 + 6], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, ao: 0.5 });
  }
  along(ctx, [0, y0], [w, y1], (len) => {
    paint(ctx, K, poly([[-3, 0.6], [len * 0.4, 0], [len + 3, 0.4], [len + 4, BOARD - 0.6], [len * 0.55, BOARD], [-4, BOARD - 0.4]]), {
      col: C.wood, box: [-4, 0, len + 4, BOARD], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, tx: r() * 90, ao: 0.4, light: 1.15,
      detail: (c) => {
        c.strokeStyle = rgba(Ls, 0.6); c.lineWidth = 0.8;
        for (const y of [3.4, 6.2]) { c.beginPath(); c.moveTo(-4, y); c.lineTo(len + 4, y + (r() - 0.5)); c.stroke(); }
        c.globalAlpha = 0.6; c.fillStyle = pattern(c, 'grime', 0.4, r() * 90, 3); c.fillRect(-4, 0, len + 8, BOARD); c.globalAlpha = 1;
      },
    });
    for (let x = 16; x < len - 8; x += 27) {
      paint(ctx, K, rrect(x - 3.4, -3, 6.8, 4.6, 1), { col: mix(C.woodOld, C.woodDark, r() * 0.6), box: [x - 3.4, -3, x + 3.4, 1.6], kind: 'cyl', axis: 'x', tex: MAT.wood, tx: x, ao: 0.5, rimK: 0.6 });
      ctx.fillStyle = hour(K, C.ironDark); ctx.beginPath(); ctx.arc(x, -1, 0.8, 0, TAU); ctx.fill();
    }
  });
}
