// What holds the roof up over the last of Deepwarren's galleries, and what there is once it no longer does: a prop with its foot on the
// floor, the end of one that has lost its foot, a hole with whatever was in the way of it, and a heap of the rest.

import { darken, lighten, mix, rgba } from './color.js';
import { ROCK, sock } from './cave.js';
import { ellipse, fold, glow, paint, poly, rrect, spline, strand } from './paint.js';
import { pitProp } from './pitboss.js';
import { clods, hour } from './props.js';
import { rng } from './rand.js';
import { MAT, pattern } from './tex.js';

const TAU = Math.PI * 2;
const FONT = "Grandstander, 'Trebuchet MS', sans-serif";
/** A prop: how long each of the lengths it is made of, and how much wider than the one he carries about. */
export const LENGTH = 112;
const WIDER = 1.35;

/** One length of it with its foot at `y`. */
function lengthAt(ctx, K, y) { ctx.save(); ctx.translate(0, y - 20); ctx.scale(WIDER, 1); pitProp(ctx, K); ctx.restore(); }

/** What it holds up the roof with: a board under it, and a strut to each side. The roof is at y = -h. */
function headOf(ctx, K, h) {
  const C = K.pal;
  for (const d of [-1, 1]) {
    const strut = poly([[d * 8, -h + 74], [d * 15, -h + 80], [d * 74, -h + 14], [d * 62, -h + 12]]);
    paint(ctx, K, strut, { col: mix(C.woodOld, C.woodDark, 0.25), box: [Math.min(d * 8, d * 74), -h + 12, Math.max(d * 8, d * 74), -h + 80], kind: 'soft', tex: MAT.wood, ao: 0.5 });
  }
  paint(ctx, K, poly([[-88, -h + 1], [90, -h - 2], [87, -h + 15], [-85, -h + 17]]), {
    col: mix(C.wood, C.woodOld, 0.7), box: [-88, -h - 2, 90, -h + 17], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, ao: 0.6,
    detail: (c) => { for (const y of [5, 10]) fold(c, K, [[-86, -h + y], [0, -h + y + 1], [88, -h + y - 1]], 0.8, 0.4); },
  });
}

/** A prop that is doing its job, `h` from its foot at (0, 0) to the roof. There is a notice on it. */
export function roofProp(ctx, K, h) {
  const C = K.pal;
  headOf(ctx, K, h);
  for (let y = 0; y > -h + LENGTH * 0.5; y -= LENGTH) lengthAt(ctx, K, y);
  for (const d of [-1, 1]) paint(ctx, K, poly([[d * 4, -13], [d * 9, -15], [d * 30, 2], [d * 4, 2]]), { col: C.wood, box: [Math.min(d * 4, d * 30), -15, Math.max(d * 4, d * 30), 2], kind: 'soft', tex: MAT.woodAcross, ao: 0.5 }); // wedges
  ctx.save(); ctx.translate(1, -LENGTH * 1.46); ctx.rotate(-0.05);
  paint(ctx, K, rrect(-25, -17, 50, 35, 2), { col: '#d8c9a0', box: [-25, -17, 25, 18], kind: 'soft', tex: MAT.linen, ao: 0.4, detail: (c) => { c.globalAlpha = 0.5; c.fillStyle = pattern(c, 'grime', 0.5, 3, 8); c.fillRect(-26, -18, 52, 38); } });
  ctx.fillStyle = rgba('#5a1f18', 0.92); ctx.textAlign = 'center';
  ctx.font = `900 13px ${FONT}`; ctx.fillText('ROOF', 0, -4);
  ctx.font = `800 7.4px ${FONT}`; ctx.fillText('PLEASE', 0, 5); ctx.fillText('LEAVE UP', 0, 13);
  for (const x of [-21, 21]) { ctx.fillStyle = hour(K, C.ironDark); ctx.beginPath(); ctx.arc(x, -13, 1.5, 0, TAU); ctx.fill(); }
  ctx.restore();
}

/** The same with its lowest length gone, for as long as that lasts. */
export function propEnd(ctx, K, h) {
  const C = K.pal;
  headOf(ctx, K, h);
  for (let y = -LENGTH; y > -h + LENGTH * 0.5; y -= LENGTH) lengthAt(ctx, K, y);
  for (const [x, y] of [[-7, 10], [-2, 17], [3, 8], [7, 14]]) paint(ctx, K, poly([[x - 2.6, -LENGTH - 5], [x + 2.6, -LENGTH - 5], [x + 0.6, -LENGTH + y]]), { col: lighten(C.wood, 0.25), box: [x - 3, -LENGTH - 5, x + 3, -LENGTH + y], kind: 'soft', tex: MAT.wood, ao: 0.3 }); // splinters
}

/** A piece of rock with its middle at (0, 0), about `s` across. */
export function lump(ctx, K, s, seed, tone = 0.5) {
  const r = rng(seed * 131 + 17);
  const pts = [];
  for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU + r() * 0.5; const d = s * (0.4 + r() * 0.16); pts.push([Math.cos(a) * d, Math.sin(a) * d * 0.78]); }
  paint(ctx, K, poly(pts), {
    col: mix(ROCK, lighten(ROCK, 0.42), tone), box: [-s * 0.55, -s * 0.44, s * 0.55, s * 0.44], kind: 'soft', tex: MAT.stone, tx: seed * 37, ao: 0.7, rimK: 0.9, light: 1.5,
    detail: (c) => { c.strokeStyle = rgba(K.light.shadowCol, 0.5); c.lineWidth = Math.max(0.8, s * 0.03); c.beginPath(); c.moveTo(-s * 0.3, -s * 0.1); c.lineTo(s * 0.02, s * 0.04); c.lineTo(s * 0.12, s * 0.34); c.stroke(); },
  });
}

/** A length of broken timber from (x0, y0) to (x1, y1), split at the far end. */
function beam(ctx, K, x0, y0, x1, y1, w = 15) {
  const C = K.pal;
  const len = Math.hypot(x1 - x0, y1 - y0);
  ctx.save(); ctx.translate(x0, y0); ctx.rotate(Math.atan2(y1 - y0, x1 - x0));
  paint(ctx, K, poly([[0, -w / 2], [len - 12, -w / 2], [len, -w * 0.3], [len - 9, -w * 0.12], [len + 5, w * 0.12], [len - 11, w * 0.24], [len - 4, w / 2], [0, w / 2]]), { col: mix(C.wood, C.woodOld, 0.6), box: [0, -w / 2, len + 5, w / 2], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, ao: 0.5 });
  paint(ctx, K, rrect(len * 0.3, -w / 2 - 1.5, 9, w + 3, 1.5), { col: C.ironDark, box: [len * 0.3, -w / 2 - 1.5, len * 0.3 + 9, w / 2 + 1.5], kind: 'cyl', axis: 'x', tex: MAT.iron, gloss: 0.5, ao: 0.5 });
  ctx.restore();
}

/** What came down, `w` across and `h` high in the middle, on the floor at y = 0. It is as steep as it looks, and no steeper. */
export function roofHeap(ctx, K, w, h, seed) {
  const r = rng(seed * 57 + 5);
  const top = (x) => -h * Math.max(0, 1 - Math.abs(x) / (w / 2));
  beam(ctx, K, -w * 0.12, -h * 0.4, -w * 0.31, -h * 1.12); // behind
  beam(ctx, K, w * 0.2, -h * 0.3, w * 0.42, -h * 0.74, 12);
  const edge = []; for (let i = 0; i <= 14; i++) { const x = -w / 2 + (w * i) / 14; edge.push([x, top(x) + 3 + (r() - 0.5) * 5]); }
  paint(ctx, K, poly([[-w / 2 - 8, 5], ...edge, [w / 2 + 8, 5]]), {
    col: darken(ROCK, 0.25), box: [-w / 2 - 8, -h, w / 2 + 8, 5], kind: 'flat', face: [-0.2, -0.6], tex: MAT.earth, texUnit: 0.8, tx: seed * 29, ao: 0.5, rim: false,
    detail: (c) => clods(c, K, r, 70, -w / 2, -h, w / 2, 4),
  });
  for (let row = 2; row >= 0; row--) { // the large ones at the bottom, and in front
    const n = 7 - row;
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) / n - 0.5 + (r() - 0.5) * 0.06) * w * (0.98 - row * 0.26);
      const s = (39 - row * 5) * (0.8 + r() * 0.35) * Math.min(1, 0.42 + (-top(x) / h) * 1.2);
      ctx.save(); ctx.translate(x, Math.max(top(x) + s * 0.36, -row * h * 0.29 - s * 0.26)); ctx.rotate((r() - 0.5) * 0.8);
      lump(ctx, K, s, seed * 11 + row * 7 + i, r());
      ctx.restore();
    }
  }
  beam(ctx, K, w * 0.2, -h * 0.16, -w * 0.13, -h * 0.5, 13); // and across the front
  sock(ctx, K, w * 0.17, -h * 0.4, '#a8493a', 0.5, true);
}

/** Where it came down from: a hole `w` wide, the edge of it along y = 0, going up into the dark. */
export function roofHole(ctx, K, w, seed) {
  const C = K.pal;
  const Ls = K.light.shadowCol;
  const r = rng(seed * 71 + 3);
  const up = 158;
  const rim = (k, dy) => {
    const out = [];
    for (let i = 0; i <= 16; i++) { const a = Math.PI * (i / 16); const j = 0.94 + r() * 0.13; out.push([-Math.cos(a) * (w / 2) * k * (i === 0 || i === 16 ? 1 : j), dy - Math.sin(a) ** 0.7 * up * k * j, 0.25]); }
    return [[-(w / 2) * k, 26, 0.2], ...out, [(w / 2) * k, 26, 0.2]];
  };
  const hole = spline(rim(1, 0), true, 0.35);
  // the way up: newly broken rock, and then nothing to see
  paint(ctx, K, hole, {
    col: lighten(ROCK, 0.1), box: [-w / 2 - 8, -up * 1.1, w / 2 + 8, 26], kind: 'flat', face: [0, 0.7], tex: MAT.stone, texUnit: 1.2, tx: seed * 41, ao: 0.5, cast: false, rim: false, shade: 1.1,
    detail: (c) => {
      for (let i = 0; i < 24; i++) { const x = (r() - 0.5) * w; const y = -r() * up; const s = 9 + r() * 24; c.fillStyle = rgba(r() < 0.5 ? Ls : K.light.keyCol, 0.12 + r() * 0.14); c.beginPath(); c.moveTo(x - s, y); c.lineTo(x, y - s * 0.7); c.lineTo(x + s, y - s * 0.2); c.lineTo(x + s * 0.4, y + s * 0.5); c.closePath(); c.fill(); }
    },
  });
  ctx.save(); ctx.clip(hole);
  const dark = hour(K, mix(Ls, '#05060c', 0.75));
  for (const [k, a] of [[0.95, 0.35], [0.88, 0.5], [0.8, 0.8], [0.72, 1]]) { ctx.fillStyle = rgba(dark, a); ctx.fill(spline(rim(k, 6), true, 0.35)); }
  ctx.restore();
  // somebody lives up there, and is having a look
  const gx = (seed % 2 ? -1 : 1) * w * 0.17;
  glow(ctx, gx, -21, 30, K.level.cave.glow, 0.3);
  for (const d of [-1, 1]) { ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.ellipse(gx + d * 6.4, -21, 3.6, 3, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#1a1210'; ctx.beginPath(); ctx.arc(gx + d * 6.4 + 0.6, -19.6, 1.4, 0, TAU); ctx.fill(); }
  // what was holding it together
  beam(ctx, K, -w / 2 - 6, -66, -w * 0.3, -38);
  beam(ctx, K, w / 2 + 6, -96, w * 0.27, -76, 13);
  for (let i = 0; i < 12; i++) {
    const side = i % 2 ? 1 : -1; const x = side * (w / 2 - 4 - r() * w * 0.13); const y = -up * (0.1 + r() * 0.5); const len = 22 + r() * 44;
    strand(ctx, K, spline([[x, y], [x + (r() - 0.5) * 10, y + len * 0.5], [x + (r() - 0.5) * 18, y + len]], false), mix(C.woodOld, C.soilDark, r() * 0.6), 1 + r() * 1.3);
  }
  // and what of it has not made up its mind, which is in the room
  beam(ctx, K, -w / 2 + 2, -8, -w / 2 + 34, 78, 14);
  beam(ctx, K, w / 2 - 4, -4, w / 2 - 20, 54, 11);
  sock(ctx, K, w / 2 - 46, -2, '#7d8fae', 0.1);
  strand(ctx, K, spline([[w / 2 - 14, -14], [w / 2 - 32, 2], [w / 2 - 48, -2]], false), C.linen, 1.1);
  // and the edge of what still holds
  for (const d of [-1, 1]) for (let i = 0; i < 3; i++) { ctx.save(); ctx.translate(d * (w / 2 + 3 - i * 5), 8 - i * 21); lump(ctx, K, 30 - i * 3, seed * 5 + i + (d + 1) * 9, 0.7); ctx.restore(); }
}

/** One of the things that a quarter of a roof is, on its way down. */
export function roofSlab(ctx, K, v) {
  if (v === 3) { beam(ctx, K, -46, 10, 44, -12, 17); return; }
  lump(ctx, K, [104, 78, 62][v], 40 + v, 0.45);
  paint(ctx, K, ellipse(-10, 4, 7, 4.4), { col: darken(ROCK, 0.3), box: [-17, 0, -3, 9], kind: 'ball', tex: MAT.stone, ao: 0.4 });
}
