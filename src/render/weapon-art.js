// Weapons, painted once and used twice: in a hero's hand (art/reaver.js and its neighbours) and in flight
// (projectiles.js). Like all figures they face LEFT: pointed things point along -x with their nock or butt at (0, 0),
// and things that tumble are centred on the middle of their haft, which runs along y with the head at the top.

import { mix, rgba, lighten } from './art/color.js';
import { MAT, pattern } from './art/tex.js';
import { ellipse, fold, glow, paint, poly, rrect, spline, strand, unitScale } from './art/paint.js';
import { bee } from './art/items-parts.js';
import { billow, fireball, soft } from './bits.js';
import { BURN } from './particles.js';
import { makeCanvas } from './sprites.js';

/** Rust eating in from the edges, for a part's `detail`. */
function rusty(c, K, box, amount, dx = 0, dy = 0) {
  c.save();
  c.globalAlpha = Math.min(1, amount * (0.5 + 0.5 * K.wear));
  c.fillStyle = pattern(c, 'rust', 0.11, dx, dy);
  c.fillRect(box[0], box[1], box[2] - box[0], box[3] - box[1]);
  c.restore();
}

/** A wooden haft along y from y0 to y1, `w` thick, with a leather grip from g0 to g1. */
function haft(ctx, K, y0, y1, w, g0, g1, bow = 0.6) {
  const C = K.pal;
  const m = (y0 + y1) / 2;
  const P = spline([[-w / 2, y0], [w / 2, y0], [w / 2 + bow, m], [w * 0.62, y1 - 1.5], [w * 0.5, y1], [-w * 0.5, y1], [-w * 0.62, y1 - 1.5], [-w / 2 + bow, m]], true, 0.5);
  paint(ctx, K, P, {
    col: C.wood, box: [-w * 0.7, y0, w * 0.7 + bow, y1], kind: 'cyl', axis: 'y', tex: MAT.wood, ao: 0.5,
    detail: (c) => {
      c.fillStyle = C.leatherDark; c.fillRect(-w, g0, w * 2 + bow, g1 - g0);
      c.strokeStyle = rgba(C.leather, 0.9); c.lineWidth = 0.35; c.beginPath();
      for (let y = g0 + 0.8; y < g1; y += 1.3) { c.moveTo(-w, y); c.lineTo(w + bow, y - 0.9); }
      c.stroke();
      c.globalAlpha = 0.5 * K.wear; c.fillStyle = pattern(c, 'grime', 0.1, 3, 7); c.fillRect(-w, y0, w * 2 + bow, y1 - y0);
    },
  });
}

/** The ground edge of a blade through `pts`: bright, and not as straight as it was. */
function edge(c, K, pts, w) {
  const E = spline(pts, false, 0.5);
  c.strokeStyle = rgba(mix('#e6ebf0', K.light.shadowCol, K.light.amb ? 0.25 : 0.05), 0.85); c.lineWidth = w; c.stroke(E);
  c.fillStyle = rgba(K.light.shadowCol, 0.7);
  for (let i = 1; i < pts.length - 1; i++) { c.beginPath(); c.arc(pts[i][0] - 0.1, pts[i][1] + 0.8, 0.45, 0, Math.PI * 2); c.fill(); } // nicks
}

/** A hand axe with a bearded blade toward -x. */
export function axe(ctx, K) {
  const C = K.pal;
  haft(ctx, K, -13, 13.5, 2.3, 5, 11.5);
  const rim = [[-9.4, -15.6], [-10.7, -10], [-10.2, -4.6], [-8.2, -0.4]];
  const P = spline([[2.1, -12.6, 0.3], [2.2, -7, 0.3], [-1.7, -6.6, 0.4], [-4.8, -4], [-8.2, -0.4, 0.2], [-10.2, -4.6], [-10.7, -10], [-9.4, -15.6, 0.2], [-5.4, -13.4], [-1.6, -12.8, 0.4]], true, 0.55);
  paint(ctx, K, P, {
    col: C.iron, box: [-10.9, -15.8, 2.3, 0], kind: 'soft', tex: MAT.iron, ao: 0.7, gloss: 0.7,
    detail: (c) => { rusty(c, K, [-11, -16, 3, 0], 0.85, 1, 2); c.strokeStyle = rgba(K.light.shadowCol, 0.5); c.lineWidth = 0.4; c.beginPath(); c.moveTo(-1.8, -13); c.lineTo(-1.8, -6.4); c.stroke(); },
    over: (c) => edge(c, K, rim, 1.5),
  });
}

/** The great axe: two blades, a long haft, and somebody's attempt at decoration. */
export function greatAxe(ctx, K) {
  const C = K.pal;
  haft(ctx, K, -19.5, 21, 2.9, 7, 18, 0.4);
  for (const s of [1, -1]) {
    const rim = [[s * 11.8, -26], [s * 14.4, -19.5], [s * 14.2, -12.5], [s * 11, -5.6]];
    const P = spline([[s * 1, -20.6, 0.3], [s * 5, -20.4], [s * 11.8, -26, 0.2], [s * 14.4, -19.5], [s * 14.2, -12.5], [s * 11, -5.6, 0.2], [s * 5, -12.2], [s * 1, -12, 0.3]], true, 0.55);
    paint(ctx, K, P, {
      col: C.iron, box: [Math.min(0, s * 14.6), -26.2, Math.max(0, s * 14.6), -5.4], kind: 'soft', tex: MAT.iron, ao: 0.7, gloss: 0.6,
      detail: (c) => {
        rusty(c, K, [-15, -27, 15, -5], 0.8, s * 6, 3);
        c.strokeStyle = rgba(K.light.shadowCol, 0.55); c.lineWidth = 0.5; c.beginPath(); c.arc(s * 6.4, -16.2, 2, 0, Math.PI * 2); c.stroke();
      },
      over: (c) => edge(c, K, rim, 1.9),
    });
  }
  paint(ctx, K, rrect(-2.4, -21.6, 4.8, 10.4, 0.8), { col: C.ironDark, box: [-2.4, -21.6, 2.4, -11.2], kind: 'cyl', axis: 'y', tex: MAT.iron, ao: 0.6, gloss: 0.4, detail: (c) => rusty(c, K, [-3, -22, 3, -11], 0.7, 3, 1) });
}

/** A throwing hammer: a block of iron on a stick. */
export function hammer(ctx, K) {
  const C = K.pal;
  haft(ctx, K, -10, 14, 2.4, 5, 12);
  const P = spline([[-11, -17.6, 0.2], [-9.6, -19, 0.3], [8.4, -19, 0.3], [9.8, -17.4, 0.2], [9.8, -9, 0.2], [8.4, -7.6, 0.3], [-9.6, -7.6, 0.3], [-11, -9, 0.2]], true, 0.4);
  paint(ctx, K, P, {
    col: C.ironDark, box: [-11, -19, 9.8, -7.6], kind: 'cyl', axis: 'x', tex: MAT.iron, ao: 0.7, gloss: 0.6,
    detail: (c) => { rusty(c, K, [-12, -20, 11, -7], 0.8, 2, 5); c.strokeStyle = rgba(K.light.shadowCol, 0.6); c.lineWidth = 0.5; c.beginPath(); for (const x of [-7.6, -2.6, 2, 6.6]) { c.moveTo(x, -20); c.lineTo(x, -7); } c.stroke(); },
  });
}

/** A javelin, butt at (0, 0): a long ash shaft, a leaf-shaped head, a twist of cloth behind it. */
export function javelin(ctx, K, col) {
  const C = K.pal;
  const S = new Path2D(); S.moveTo(0, 0); S.lineTo(-46, 0);
  strand(ctx, K, S, mix(C.wood, C.bone, 0.25), 1.5, { dark: mix(C.wood, K.light.shadowCol, 0.5) });
  for (const x of [-22, -24, -26]) { const w = new Path2D(); w.moveTo(x, -0.8); w.lineTo(x - 1, 0.8); strand(ctx, K, w, C.leatherDark, 0.7); }
  const rag = spline([[-41, -0.4, 0.3], [-37, 2.4], [-32, 2.2], [-28.6, 4.4, 0.2], [-30.6, 1.2], [-36, 0]], true, 0.5);
  paint(ctx, K, rag, { col: col || C.woolRed, box: [-41, -0.6, -28.6, 4.5], kind: 'soft', tex: MAT.wool, ao: 0.5, cast: false });
  const head = spline([[-56, 0, 0.1], [-49.6, -2.7], [-45, -1.2, 0.3], [-43.6, 0, 0.3], [-45, 1.2, 0.3], [-49.6, 2.7]], true, 0.5);
  paint(ctx, K, head, { col: C.iron, box: [-56, -2.8, -43.6, 2.8], kind: 'soft', tex: MAT.iron, ao: 0.5, gloss: 0.9, detail: (c) => { rusty(c, K, [-57, -3, -43, 3], 0.6, 4, 4); c.strokeStyle = rgba(K.light.keyCol, 0.6); c.lineWidth = 0.35; c.beginPath(); c.moveTo(-55, 0); c.lineTo(-45, 0); c.stroke(); } });
}

/** A war dart, its feathers at (0, 0): a hand's length of lead and iron with a goose's opinion on the end of it. */
export function dart(ctx, K, col) {
  const C = K.pal;
  const S = new Path2D(); S.moveTo(-2, 0); S.lineTo(-15, 0);
  strand(ctx, K, S, C.wood, 1.5, { dark: mix(C.wood, K.light.shadowCol, 0.5) });
  for (const s of [-1, 1]) {
    paint(ctx, K, poly([[-1.4, s * 0.5], [1.6, s * 4], [-6.4, s * 3.6], [-9, s * 0.5]]), {
      col: col || (s < 0 ? '#e9dcc0' : C.woolRed), box: [-9, Math.min(s * 0.5, s * 4), 1.6, Math.max(s * 0.5, s * 4)], kind: 'flat', face: [0, s], tex: MAT.feather, ao: 0.4, cast: false,
      detail: (c) => { c.strokeStyle = rgba(K.light.shadowCol, 0.4); c.lineWidth = 0.3; c.beginPath(); for (let x = -8; x < 1; x += 1.5) { c.moveTo(x, s * 0.5); c.lineTo(x + 1.6, s * 4); } c.stroke(); },
    });
  }
  paint(ctx, K, spline([[-12, -1.3, 0.2], [-15.4, -2.4], [-19, -2.2], [-21, -1.1, 0.3], [-21, 1.1, 0.3], [-19, 2.2], [-15.4, 2.4], [-12, 1.3, 0.2]], true, 0.6), { col: C.slate, box: [-21, -2.4, -12, 2.4], kind: 'cyl', axis: 'x', tex: MAT.iron, gloss: 0.5, ao: 0.6 }); // the weight
  paint(ctx, K, poly([[-29, 0], [-22.6, -1.5], [-20.4, -1.1], [-20.4, 1.1], [-22.6, 1.5]]), { col: C.iron, box: [-29, -1.5, -20.4, 1.5], kind: 'cyl', axis: 'x', tex: MAT.iron, gloss: 0.9, ao: 0.4, detail: (c) => rusty(c, K, [-29, -2, -20, 2], 0.5, 3, 1) });
}
/** The next three, fanned in the hand at (0, 0). */
export function darts(ctx, K) {
  for (const a of [-0.24, 0.24, 0]) { ctx.save(); ctx.rotate(a); ctx.translate(7, 0); dart(ctx, K); ctx.restore(); }
}

/** A harpoon, butt at (0, 0): ash, an eye for the rope, and a head that goes in more easily than it comes out. */
export function harpoon(ctx, K, col) {
  const C = K.pal;
  const S = new Path2D(); S.moveTo(0, 0); S.lineTo(-42, 0);
  strand(ctx, K, S, C.woodOld, 2, { dark: mix(C.woodOld, K.light.shadowCol, 0.55) });
  for (const x of [-3, -4.4, -5.8, -20, -21.4]) { const w = new Path2D(); w.moveTo(x, -1.1); w.lineTo(x - 0.8, 1.1); strand(ctx, K, w, col || C.linen, 0.9); } // whipped with cord
  paint(ctx, K, rrect(-46, -1.5, 7, 3, 0.8), { col: C.ironDark, box: [-46, -1.5, -39, 1.5], kind: 'cyl', axis: 'x', tex: MAT.iron, gloss: 0.6, ao: 0.5, detail: (c) => rusty(c, K, [-46, -2, -39, 2], 0.9, 1, 2) });
  const head = poly([[-62, 0], [-53, -4.6], [-46.4, -7], [-49.4, -2.4], [-45.6, -1], [-45.6, 1], [-49.4, 2.4], [-46.4, 7], [-53, 4.6]]);
  paint(ctx, K, head, {
    col: C.iron, box: [-62, -7, -45.6, 7], kind: 'cyl', axis: 'x', tex: MAT.iron, gloss: 0.9, ao: 0.5, detail: (c) => rusty(c, K, [-63, -8, -45, 8], 0.8, 5, 2),
    over: (c) => { c.strokeStyle = rgba('#eef2f4', 0.7); c.lineWidth = 0.8; c.beginPath(); c.moveTo(-61, -0.4); c.lineTo(-53, -4.4); c.lineTo(-46.8, -6.6); c.stroke(); },
  });
}
/** The same in the hand, its butt at (0, 0), with the rope that comes back with it. */
export function harpoonHeld(ctx, K) {
  const cord = mix(K.pal.linen, K.pal.leather, 0.35);
  for (const [w, h, x] of [[7, 11, -21], [5.4, 13, -22.4], [6.2, 9.4, -19.6]]) { const P = new Path2D(); P.ellipse(x, h * 0.55, w * 0.5, h * 0.56, 0.12, 0, Math.PI * 2); strand(ctx, K, P, cord, 1.2, { dark: mix(cord, K.light.shadowCol, 0.55) }); }
  harpoon(ctx, K);
}

/** A boat hook held by its pole, butt at (0, 0): a spike to push with and a hook to pull with, as fitted to boats. */
export function boathook(ctx, K) {
  const C = K.pal;
  const P = new Path2D(); P.moveTo(0, 0); P.lineTo(-70, 0);
  strand(ctx, K, P, mix(C.wood, C.woodOld, 0.35), 2.2, { dark: mix(C.woodOld, K.light.shadowCol, 0.55) });
  for (const x of [-26, -27.4, -28.8, -30.2, -40, -41.4, -42.8]) { const w = new Path2D(); w.moveTo(x, -1.2); w.lineTo(x - 0.8, 1.2); strand(ctx, K, w, C.linen, 0.9); } // tarred twine, where the hands go
  paint(ctx, K, rrect(-73, -1.8, 9, 3.6, 0.8), { col: C.brass, box: [-73, -1.8, -64, 1.8], kind: 'cyl', axis: 'x', tex: MAT.tin, gloss: 0.9, ao: 0.5, detail: (c) => { c.globalAlpha = 0.6; c.fillStyle = pattern(c, 'lichen', 0.12, 2, 5); c.fillRect(-74, -3, 11, 6); c.globalAlpha = 1; } });
  const head = spline([[-72, -1.6, 0.2], [-78, -1.4], [-85.6, 0, 0.1], [-78, 1.4], [-74.4, 1.8], [-75.6, 5], [-73, 7.4], [-68.4, 6.6], [-66.4, 3.6, 0.1], [-67.2, 8.4], [-72.4, 10.8], [-78, 7.8], [-78.6, 2.6, 0.3], [-72, 1.6, 0.2]], true, 0.55);
  paint(ctx, K, head, { col: C.iron, box: [-85.6, -1.7, -66, 10.9], kind: 'soft', tex: MAT.iron, gloss: 0.8, ao: 0.5, detail: (c) => rusty(c, K, [-86, -2, -65, 12], 0.8, 4, 1), over: (c) => { c.strokeStyle = rgba('#eef2f4', 0.6); c.lineWidth = 0.6; c.beginPath(); c.moveTo(-84.6, -0.2); c.lineTo(-76, -1); c.stroke(); } });
}

/** A bread knife held by its handle at (0, 0), its teeth down: longer than bread has ever needed. */
export function breadKnife(ctx, K) {
  const C = K.pal;
  const teeth = [];
  for (let x = -26; x < -5; x += 1.5) teeth.push([x, 2.5, 0.1], [x + 0.75, 1.7, 0.1]);
  const P = spline([[-4.6, -1.6, 0.1], [-24, -1.8], [-28.4, -0.4], [-28, 1.8], ...teeth, [-4.6, 2, 0.1]], true, 0.3);
  paint(ctx, K, P, { col: C.iron, box: [-28.4, -1.9, -4.6, 2.6], kind: 'cyl', axis: 'x', tex: MAT.iron, gloss: 1, ao: 0.4, detail: (c) => rusty(c, K, [-29, -3, -4, 3], 0.35, 2, 4), over: (c) => { c.strokeStyle = rgba('#f4f7f8', 0.8); c.lineWidth = 0.55; c.beginPath(); c.moveTo(-5, 1.5); c.lineTo(-26, 1.7); c.stroke(); } });
  paint(ctx, K, rrect(-5.4, -2, 9.6, 4.2, 1.6), { col: C.wood, box: [-5.4, -2, 4.2, 2.2], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, ao: 0.5, detail: (c) => { c.fillStyle = C.brass; for (const x of [-3.4, 2.2]) { c.beginPath(); c.arc(x, 0, 0.6, 0, Math.PI * 2); c.fill(); } } });
}

/** A toasting fork, its handle's end at (0, 0): a yard and a half of twisted iron, and what was for breakfast. */
export function toastingFork(ctx, K) {
  const C = K.pal;
  const S = new Path2D(); S.moveTo(-12, 0); S.lineTo(-62, 0);
  strand(ctx, K, S, C.iron, 1.8, { dark: mix(C.ironDark, K.light.shadowCol, 0.4) });
  ctx.strokeStyle = rgba(K.light.shadowCol, 0.5); ctx.lineWidth = 0.4; ctx.beginPath(); for (let x = -58; x < -14; x += 2.2) { ctx.moveTo(x, -0.9); ctx.lineTo(x + 1.4, 0.9); } ctx.stroke();
  for (const s of [-1, 1]) { const T = spline([[-61, 0], [-63.4, s * 4.6], [-68, s * 5.2], [-80, s * 4.6, 0.1]], false, 0.6); strand(ctx, K, T, C.iron, 1.5, { dark: mix(C.ironDark, K.light.shadowCol, 0.4) }); }
  const M = new Path2D(); M.moveTo(-60, 0); M.lineTo(-83, 0); strand(ctx, K, M, C.iron, 1.5, { dark: mix(C.ironDark, K.light.shadowCol, 0.4) });
  paint(ctx, K, rrect(-13, -2, 15, 4, 1.4), { col: C.wood, box: [-13, -2, 2, 2], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, ao: 0.5, detail: (c) => { c.fillStyle = rgba('#24170f', 0.6); c.fillRect(-13, -2, 3, 4); } });
  paint(ctx, K, rrect(-14.6, -2.3, 2.4, 4.6, 0.6), { col: C.brass, box: [-14.6, -2.3, -12.2, 2.3], kind: 'cyl', axis: 'x', tex: MAT.tin, gloss: 1, ao: 0.4 });
}

/** A very large book, held by the strap at (0, 0) and hanging along -x: one in calf and brass, or (`borrowed`) one in blue cloth with frost on it. */
export const tome = (borrowed) => (ctx, K) => {
  const C = K.pal;
  const cover = borrowed ? mix('#3f6186', C.plum, 0.2) : mix(C.woolRed, C.leatherDark, 0.4);
  const strapOf = new Path2D(); strapOf.moveTo(1, -0.6); strapOf.lineTo(-10, -2); strapOf.moveTo(1, 0.6); strapOf.lineTo(-10, 2);
  strand(ctx, K, strapOf, C.leather, 1.5, { dark: C.leatherDark });
  paint(ctx, K, rrect(-33.6, -9.6, 24, 20.6, 1), { col: mix(cover, K.light.shadowCol, 0.45), box: [-33.6, -9.6, -9.6, 11], kind: 'flat', face: [0, 1], tex: MAT.leather, ao: 0.4 }); // the back board
  paint(ctx, K, rrect(-32.4, -9, 22, 18.8, 0.6), { col: C.paper, box: [-32.4, -9, -10.4, 9.8], kind: 'flat', face: [0, 1], ao: 0.4, detail: (c) => { c.strokeStyle = rgba('#7a6a4a', 0.7); c.lineWidth = 0.25; c.beginPath(); for (let y = 8; y < 10; y += 0.4) { c.moveTo(-33, y); c.lineTo(-10, y); } c.stroke(); } });
  paint(ctx, K, rrect(-33.8, -11, 24.2, 18.6, 1.1), {
    col: cover, box: [-33.8, -11, -9.6, 7.6], kind: 'soft', tex: borrowed ? MAT.linen : MAT.leather, ao: 0.7, gloss: borrowed ? 0.2 : 0.5,
    detail: (c) => {
      c.strokeStyle = rgba(borrowed ? C.linen : C.brass, 0.85); c.lineWidth = 0.6; c.strokeRect(-31.6, -8.8, 19.8, 14.2);
      if (borrowed) { c.fillStyle = C.paper; c.fillRect(-27, -5.4, 10.6, 6.4); c.fillStyle = rgba(C.woolRed, 0.9); c.fillRect(-26, -4, 8.6, 1.1); c.fillRect(-26, -1.6, 6, 1.1); } else { c.beginPath(); c.arc(-21.7, -1.7, 3.6, 0, Math.PI * 2); c.stroke(); c.fillStyle = rgba(C.brass, 0.9); c.beginPath(); c.arc(-21.7, -1.7, 1.6, 0, Math.PI * 2); c.fill(); }
      c.globalAlpha = 0.4 * K.wear + 0.15; c.fillStyle = pattern(c, 'grime', 0.13, 3, 5); c.fillRect(-34, -11, 25, 19); c.globalAlpha = 1;
    },
  });
  if (borrowed) { // it has been out in all weathers, one of them its own
    const rime = ctx.createLinearGradient(-34, 0, -20, 0); rime.addColorStop(0, rgba('#f4fbff', 0.95)); rime.addColorStop(1, rgba('#cfe6f6', 0));
    ctx.fillStyle = rime; ctx.fill(rrect(-33.8, -11, 16, 18.6, 1.1));
    paint(ctx, K, poly([[-33.6, -8], [-37, -6.6], [-33.6, -5], [-33.6, -2.6], [-36, -1], [-33.6, 0.4], [-33.6, 2.6], [-36.8, 4.2], [-33.6, 6]]), { col: '#dff0fa', box: [-37, -8, -33.4, 6], kind: 'cyl', axis: 'x', gloss: 1, ao: 0.2, cast: false });
  } else for (const [x, y] of [[-33.8, -11], [-13.4, -11], [-33.8, 3.8], [-13.4, 3.8]]) paint(ctx, K, rrect(x, y, 3.8, 3.8, 0.7), { col: C.brass, box: [x, y, x + 3.8, y + 3.8], kind: 'ball', tex: MAT.tin, gloss: 1, ao: 0.5 }); // corners that have met other corners
  glow(ctx, -34, -1, 13, borrowed ? '#bfe6ff' : '#ffe06a', 0.4);
};

/** A ballista bolt, butt at (0, 0): a young tree with an iron point and wooden vanes. */
export function spear(ctx, K) {
  const C = K.pal;
  const P = spline([[0, -1.9, 0.2], [-50, -1.6, 0.2], [-50, 1.6, 0.2], [0, 1.9, 0.2]], true, 0.3);
  paint(ctx, K, P, {
    col: C.woodDark, box: [-50, -1.9, 0, 1.9], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, ao: 0.5,
    detail: (c) => { c.fillStyle = C.ironDark; c.fillRect(-20, -3, 2, 6); c.fillRect(-36, -3, 2, 6); c.fillStyle = rgba(C.linen, 0.8); c.fillRect(-29, -3, 3, 6); },
  });
  for (const s of [-1, 1]) {
    const v = poly([[-1, s * 1.4], [-2.5, s * 5.2], [-13, s * 4.4], [-16, s * 1.4]]);
    paint(ctx, K, v, { col: C.wood, box: [-16, Math.min(s * 1.4, s * 5.2), -1, Math.max(s * 1.4, s * 5.2)], kind: 'flat', face: [0, s], tex: MAT.woodAcross, ao: 0.5, cast: false });
  }
  const head = poly([[-66, 0], [-52, -4.4], [-49, -2.2], [-46, -1.9], [-46, 1.9], [-49, 2.2], [-52, 4.4]]);
  paint(ctx, K, head, { col: C.iron, box: [-66, -4.4, -46, 4.4], kind: 'cyl', axis: 'x', tex: MAT.iron, ao: 0.6, gloss: 0.9, detail: (c) => rusty(c, K, [-67, -5, -45, 5], 0.8, 1, 6) });
}

/** A tongue of flame standing on (x, y). It gives its own light, so the hour does not touch it. */
function tongue(ctx, x, y, h, col, core) {
  glow(ctx, x, y - h * 0.4, h * 1.5, col, 0.55);
  const f = (k, c, a) => { ctx.fillStyle = rgba(c, a); ctx.fill(spline([[x - h * 0.26 * k, y], [x - h * 0.34 * k, y - h * 0.34 * k], [x - h * 0.05 * k, y - h * 0.62 * k], [x + h * 0.12, y - h * k, 0.2], [x + h * 0.2 * k, y - h * 0.55 * k], [x + h * 0.34 * k, y - h * 0.24 * k], [x + h * 0.2 * k, y]], true, 0.6)); };
  f(1, col, 0.75); f(0.72, mix(col, core, 0.55), 0.85); f(0.42, core, 0.95);
}

/** A firepot, centred: a clay pot stopped with a burning rag. */
export function firepot(ctx, K, col) {
  const C = K.pal;
  const P = spline([[-4.4, -8.4, 0.3], [-5, -6, 0.3], [-9, -1.6], [-9, 4.4], [-5.4, 9.6], [5.4, 9.6], [9, 4.4], [9, -1.6], [5, -6, 0.3], [4.4, -8.4, 0.3]], true, 0.5);
  paint(ctx, K, P, {
    col: '#a8643c', box: [-9.6, -8.6, 9.6, 9.8], kind: 'ball', tex: MAT.stone, ao: 0.7, gloss: 0.25,
    detail: (c) => {
      c.fillStyle = rgba('#2a1a14', 0.5); c.fillRect(-10, -9, 20, 4.4); // soot
      c.strokeStyle = rgba('#e9c9a0', 0.55); c.lineWidth = 0.7; c.beginPath(); for (let x = -9; x < 9; x += 3) { c.moveTo(x, 1); c.lineTo(x + 1.5, 3); c.lineTo(x + 3, 1); } c.stroke();
      c.strokeStyle = rgba('#241410', 0.8); c.lineWidth = 0.45; c.beginPath(); c.moveTo(3, -5); c.lineTo(5.2, -1); c.lineTo(4.2, 1.6); c.lineTo(6.4, 4.6); c.stroke(); // it leaks
    },
  });
  paint(ctx, K, spline([[-3.4, -7.4], [-3.8, -10.6], [0, -12], [3.8, -10.4], [3.4, -7.4]], true, 0.5), { col: C.linen, box: [-3.9, -12, 3.9, -7.4], kind: 'ball', tex: MAT.linen, ao: 0.7, bounce: false });
  tongue(ctx, 0, -10, 12, col ? col[0] : '#ff8a2a', '#fff3c0');
}

/** A jar of last winter, centred, tied down with a scrap of cloth. */
export function jar(ctx, K) {
  const C = K.pal;
  glow(ctx, 0, 1, 17, '#cfeaff', 0.45, 'source-over');
  const P = spline([[-5.4, -7, 0.3], [-9, -2.6], [-9.2, 6], [-6.6, 10, 0.4], [6.6, 10, 0.4], [9.2, 6], [9, -2.6], [5.4, -7, 0.3]], true, 0.6);
  paint(ctx, K, P, {
    col: '#7fb0ce', box: [-9.4, -7, 9.4, 10], kind: 'ball', ao: 0.6, gloss: 0.8, tex: [['mottle', 0.2, 'overlay', 0.3]],
    detail: (c) => { c.fillStyle = '#f4f9fb'; c.fill(spline([[-10, 4], [-3, 1.4], [3, 4], [10, 0.6], [10, 11, 0.2], [-10, 11, 0.2]], true, 0.5)); c.fillStyle = 'rgba(255,255,255,0.9)'; for (const [x, y] of [[-5, -3], [-1, -5], [3, -2.4], [6, -4], [-3, 0], [1, 1]]) { c.beginPath(); c.arc(x, y, 0.7, 0, Math.PI * 2); c.fill(); } },
    over: (c) => { c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 0.9; c.lineCap = 'round'; c.beginPath(); c.moveTo(-7, -2); c.quadraticCurveTo(-8, 2, -7, 6); c.stroke(); },
  });
  paint(ctx, K, spline([[-7, -6.4], [-5, -10], [0, -12], [5, -10], [7, -6.2], [2, -7.4], [-2, -6.4]], true, 0.6), { col: C.woolRed, box: [-7, -12, 7, -6], kind: 'ball', tex: MAT.linen, ao: 0.6 });
}

/** A straw hive, centred, and the first of whoever lives in it. */
export function hive(ctx, K) {
  const straw = '#d2a550';
  [10.6, 11, 9.8, 7.4, 4].forEach((w, i) => {
    const y = 9 - i * 4.8;
    paint(ctx, K, rrect(-w, y - 3, w * 2, 6, 3), { col: i % 2 ? straw : mix(straw, '#7a5420', 0.12), box: [-w, y - 3, w, y + 3], kind: 'cyl', axis: 'x', tex: MAT.linen, ao: 0.6, detail: (c) => { c.strokeStyle = 'rgba(84,54,24,0.7)'; c.lineWidth = 0.7; c.beginPath(); for (let x = -w + (i % 2) * 2; x < w; x += 4) { c.moveTo(x, y - 3); c.lineTo(x + 1.4, y + 3); } c.stroke(); } });
  });
  ctx.fillStyle = '#1a100c'; ctx.beginPath(); ctx.arc(0, 8, 3.2, Math.PI, 0); ctx.lineTo(3.2, 12); ctx.lineTo(-3.2, 12); ctx.fill();
  for (const [x, y, a] of [[-14, -4, -0.6], [13, -9, 2.5], [4, 6, 0.4]]) bee(ctx, x, y, a, 0.9);
}

/** A powder keg, centred: small, tarred, hooped, and lit. */
export function keg(ctx, K) {
  const C = K.pal;
  const P = spline([[-7.6, -10.6, 0.2], [7.6, -10.6, 0.2], [10, 0], [7.6, 11.4, 0.2], [-7.6, 11.4, 0.2], [-10, 0]], true, 0.6);
  paint(ctx, K, P, {
    col: C.wood, box: [-10, -10.6, 10, 11.4], kind: 'cyl', axis: 'y', tex: MAT.wood, ao: 0.6,
    detail: (c) => {
      c.strokeStyle = rgba('#2c2016', 0.75); c.lineWidth = 0.4; c.beginPath(); for (const x of [-7, -4.4, -1.5, 1.6, 4.5, 7]) { c.moveTo(x * 0.8, -11); c.quadraticCurveTo(x * 1.25, 0, x * 0.8, 12); } c.stroke();
      c.globalAlpha = 0.55; c.fillStyle = pattern(c, 'grime', 0.12, 2, 2); c.fillRect(-10, -11, 20, 23);
    },
  });
  for (const [y, w] of [[-7.4, 8.7], [-2.6, 9.8], [4.2, 9.7], [8.8, 8.6]]) {
    paint(ctx, K, rrect(-w, y - 1, w * 2, 2.1, 0.6), { col: C.ironDark, box: [-w, y - 1, w, y + 1.1], kind: 'cyl', axis: 'y', tex: MAT.iron, ao: 0.4, gloss: 0.4, detail: (c) => rusty(c, K, [-w, y - 1, w, y + 1.1], 0.9, y, 1) });
  }
  const f = new Path2D(); f.moveTo(1.6, -10.4); f.quadraticCurveTo(2, -15, 6.6, -15.2); f.quadraticCurveTo(9.4, -15.4, 9.4, -18);
  strand(ctx, K, f, C.linen, 1, { dark: C.leatherDark });
  glow(ctx, 9.4, -18.4, 9, '#ffb040', 0.9);
  ctx.strokeStyle = '#fff1b8'; ctx.lineWidth = 0.6; ctx.lineCap = 'round'; ctx.beginPath();
  for (let i = 0; i < 7; i++) { const a = i * 0.9 + 0.3; const r = 2.6 + (i % 3) * 1.3; ctx.moveTo(9.4 + Math.cos(a), -18.4 + Math.sin(a)); ctx.lineTo(9.4 + Math.cos(a) * r, -18.4 + Math.sin(a) * r); }
  ctx.stroke();
}

/** A wizard's staff held at (0, 0) and pointing along -x: old ash, shod with iron, and a light caught in three prongs. */
export const staff = (bright) => (ctx, K) => {
  const C = K.pal;
  const prong = (s, far) => paint(ctx, K, spline([[-24, s * 0.4, 0.2], [-28.4, s * 3.4], [-33.6, s * 6.2], [-41.6, s * 3.6, 0.1], [-35, s * 4.3], [-29.4, s * 1.4]], true, 0.6), {
    col: C.ironDark, box: [-41.6, Math.min(0, s * 6.2), -24, Math.max(0, s * 6.2)], kind: 'cyl', axis: 'x', tex: MAT.iron, far, ao: 0.5, gloss: 0.7, detail: (c) => rusty(c, K, [-42, -7, -23, 7], 0.9, s * 4, 2),
  });
  const P = spline([[31, -1.2, 0.2], [14, -1.7], [2, -1.3], [-12, -1.8], [-26, -1.3, 0.2], [-26, 1.3, 0.2], [-13, 1.4], [0, 1.7], [15, 1.3], [31, 1.4, 0.2]], true, 0.5);
  paint(ctx, K, P, {
    col: mix(C.wood, C.woodOld, 0.5), box: [-26, -1.8, 31, 1.8], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, ao: 0.5,
    detail: (c) => {
      c.fillStyle = rgba('#2a1d14', 0.7); for (const [x, y] of [[20, -0.4], [9, 0.5], [-9, -0.6]]) { c.beginPath(); c.ellipse(x, y, 1.1, 0.5, 0, 0, Math.PI * 2); c.fill(); } // knots
      c.fillStyle = C.leatherDark; c.fillRect(-3.4, -3, 7.6, 6);
      c.strokeStyle = rgba(C.leather, 0.9); c.lineWidth = 0.4; c.beginPath(); for (let x = -3; x < 4.4; x += 1.3) { c.moveTo(x, -3); c.lineTo(x + 0.8, 3); } c.stroke();
    },
  });
  paint(ctx, K, rrect(26, -1.9, 5.6, 3.8, 0.6), { col: C.iron, box: [26, -1.9, 31.6, 1.9], kind: 'cyl', axis: 'x', tex: MAT.iron, gloss: 0.6, ao: 0.5, detail: (c) => rusty(c, K, [26, -2, 32, 2], 0.9, 2, 1) });
  prong(-1, 0.4);
  glow(ctx, -34.4, 0, 13 + 6 * bright, '#ffd778', 0.7);
  const stone = ctx.createRadialGradient(-35.4, -1, 0.3, -34.4, 0, 4.6);
  stone.addColorStop(0, '#ffffff'); stone.addColorStop(0.4, '#fff1c2'); stone.addColorStop(0.8, '#f0b84e'); stone.addColorStop(1, '#a8692a');
  ctx.fillStyle = stone; ctx.fill(spline([[-39, 0], [-36.4, -3.4, 0.3], [-32.4, -3.2, 0.3], [-29.8, 0], [-32.6, 3.2, 0.3], [-36.6, 3.2, 0.3]], true, 0.4));
  glow(ctx, -34.4, 0, 5 + 3 * bright, '#fffbe6', 0.8);
  prong(1, 0);
  paint(ctx, K, rrect(-27.6, -2.3, 4, 4.6, 0.8), { col: C.brass, box: [-27.6, -2.3, -23.6, 2.3], kind: 'cyl', axis: 'x', tex: MAT.tin, gloss: 0.9, ao: 0.5 });
};

/** A censer on its chain, held at (0, 0) and hanging along -x: brass, pierced, alight inside, and overdue a polish. */
export function censer(ctx, K) {
  const C = K.pal;
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) { // the chain
    const x = -1 - i * 2.4;
    ctx.strokeStyle = mix(C.brass, K.light.shadowCol, i % 2 ? 0.6 : 0.35); ctx.lineWidth = i % 2 ? 0.8 : 0.6;
    ctx.beginPath(); if (i % 2) { ctx.moveTo(x + 0.9, 0); ctx.lineTo(x - 1.5, 0); } else ctx.ellipse(x - 0.3, 0, 1.5, 1, 0, 0, Math.PI * 2); ctx.stroke();
  }
  const tarnish = (c) => { c.globalAlpha = 0.65; c.fillStyle = pattern(c, 'lichen', 0.12, 3, 5); c.fillRect(-36, -9, 24, 18); };
  const holes = (c, r) => { for (const [x, y] of r) { c.fillStyle = '#ff9a34'; c.beginPath(); c.arc(x, y, 0.95, 0, Math.PI * 2); c.fill(); c.fillStyle = '#fff1b4'; c.beginPath(); c.arc(x, y, 0.45, 0, Math.PI * 2); c.fill(); } };
  paint(ctx, K, spline([[-31.4, -2.2, 0.2], [-34.4, -4, 0.2], [-34.8, 4, 0.2], [-31.4, 2.2, 0.2]], true, 0.3), { col: C.brass, box: [-34.8, -4, -31.4, 4], kind: 'cyl', axis: 'x', tex: MAT.tin, gloss: 0.7, ao: 0.6, detail: tarnish });
  paint(ctx, K, spline([[-23.4, -7, 0.2], [-28.4, -6.4], [-32, -2.4, 0.4], [-32, 2.4, 0.4], [-28.4, 6.4], [-23.4, 7, 0.2]], true, 0.6), { col: C.brass, box: [-32, -7, -23.4, 7], kind: 'ball', tex: MAT.tin, gloss: 1, ao: 0.6, detail: tarnish, over: (c) => holes(c, [[-26.6, -3.6], [-27, 0], [-26.6, 3.6]]) });
  paint(ctx, K, spline([[-23, -6.4, 0.2], [-19.4, -4.8], [-16.4, -1.6, 0.4], [-14.4, 0, 0.2], [-16.4, 1.6, 0.4], [-19.4, 4.8], [-23, 6.4, 0.2]], true, 0.6), { col: mix(C.brass, C.copper, 0.25), box: [-23, -6.4, -14.4, 6.4], kind: 'ball', tex: MAT.tin, gloss: 1, ao: 0.6, detail: tarnish, over: (c) => holes(c, [[-20.6, -2.6], [-20.6, 2.6]]) });
  paint(ctx, K, rrect(-24.4, -7.6, 1.8, 15.2, 0.8), { col: C.brass, box: [-24.4, -7.6, -22.6, 7.6], kind: 'cyl', axis: 'x', tex: MAT.tin, gloss: 1, ao: 0.4 });
  glow(ctx, -26, 0, 14, '#ff9a34', 0.3);
}

/** Light drawn out behind something heading for -x: soft at the front, gone `len` behind it. */
function wake(ctx, len, w, col, a) {
  const g = ctx.createLinearGradient(-w * 0.6, 0, len, 0);
  g.addColorStop(0, rgba(col, 0)); g.addColorStop(0.14, rgba(col, a)); g.addColorStop(0.5, rgba(col, a * 0.4)); g.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = g;
  ctx.fill(spline([[-w * 0.6, 0], [0, -w * 0.5], [len * 0.4, -w * 0.3], [len, 0, 0.1], [len * 0.4, w * 0.3], [0, w * 0.5]], true, 0.6));
}
const tiles = new Map(); // what is made of noise, by what it is and how dense: it can only be painted upright, and is slow
/** Draw something made of noise, `r` to each side of (0, 0), whichever way the picture is turned. */
export function noisy(ctx, name, r, draw) {
  const dens = Math.max(0.5, unitScale(ctx));
  const key = `${name}|${dens.toFixed(2)}`;
  let tile = tiles.get(key);
  if (!tile) {
    if (tiles.size > 60) tiles.clear();
    tile = makeCanvas(r * 2 * dens, r * 2 * dens);
    const c = tile.getContext('2d');
    c.setTransform(dens, 0, 0, dens, r * dens, r * dens);
    draw(c);
    tiles.set(key, tile);
  }
  ctx.drawImage(tile, -r, -r, r * 2, r * 2);
}
/** A ball of an element about `r` across the middle: the same stuff its explosions are made of. */
function ball(ctx, r, element, seed) {
  const cols = BURN[element] || BURN.radiant;
  const body = ctx.createRadialGradient(-r * 0.2, -r * 0.1, 0, 0, 0, r * 1.05);
  for (const [t, i, a] of [[0, 5, 1], [0.3, 4, 1], [0.62, 3, 0.95], [0.85, 2, 0.7], [1, 1, 0]]) body.addColorStop(t, rgba(cols[i], a));
  ctx.fillStyle = body; ctx.fill(ellipse(0, 0, r * 1.05, r * 1.05));
  ctx.save(); ctx.globalAlpha = 0.6; ctx.scale(r / 19, r / 19); noisy(ctx, `ball${element}${seed}`, 32, (c) => fireball(c, seed, cols, 0.12)); ctx.restore();
}

/** A lick of an element on its way out, 34 in radius: hottest in the middle, and coming apart. */
export function breathe(ctx, element) {
  glow(ctx, 0, 0, 34, BREATH[element] || BREATH.fire, 0.55, 'source-over');
  for (const [x, y, r, seed] of [[9, 7, 13, 5], [-9, -6, 14, 3], [2, -1, 17, 2]]) { ctx.save(); ctx.translate(x, y); ball(ctx, r, element, seed); ctx.restore(); }
  glow(ctx, 0, 0, 13, '#fff6cf', 0.75, 'source-over');
}
const BREATH = { fire: '#ff8a2a', frost: '#9fd8f4', storm: '#ffe06a', blight: '#9cc24a', radiant: '#ffe9a0' };

/** A breath of a censer's smoke, 34 in radius: thick, coloured by what is burning, with sparks of it inside. */
export const smoke = (ctx, K, col) => noisy(ctx, `smoke${col && col[0]}`, 40, (c) => breath(c, K, col));
function breath(ctx, K, col) {
  const main = col ? col[0] : '#b9b0ba';
  const light = col ? col[1] : '#f0eaf0';
  glow(ctx, 0, 0, 34, main, 0.42, 'source-over');
  for (let i = 0; i < 9; i++) {
    const a = i < 8 ? 0.5 + 0.1 * (i % 3) : 0.7;
    const [x, y, k, seed] = i < 8 ? [Math.cos(i * 0.785) * 18, Math.sin(i * 0.785) * 18, 1 + 0.12 * (i % 3), i * 3 + 2] : [0, 0, 1.6, 23];
    ctx.save(); ctx.translate(x, y); ctx.scale(k, k); billow(ctx, K, mix(main, '#cfc6c4', 0.42), seed, a, true); ctx.restore();
  }
  for (const [x, y, r] of [[-13, 3, 4], [6, -14, 3.4], [12, 7, 4.4], [-3, 13, 3.4], [-6, -8, 5]]) { glow(ctx, x, y, r * 1.6, light, 0.6); glow(ctx, x, y, r * 0.5, '#ffffff', 0.7); }
  ctx.globalCompositeOperation = 'destination-in';
  const round = ctx.createRadialGradient(0, 0, 0, 0, 0, 35);
  round.addColorStop(0, '#000'); round.addColorStop(0.6, 'rgba(0,0,0,0.92)'); round.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = round; ctx.fillRect(-40, -40, 80, 80);
  ctx.globalCompositeOperation = 'source-over';
}

/**
 * One strike of a Cataclysm coming down along -x, its head at (0, 0). Every element has its own: a falling coal, an
 * icicle, a fork of lightning, a gob of something, a shaft of light.
 */
export function strike(ctx, K, col, element) {
  const main = col ? col[0] : '#b070cf';
  const light = col ? col[1] : '#f3d9ff';
  if (element === 'storm') {
    const fork = [[-4, 0], [12, 7], [20, -4], [44, 5], [54, -6], [82, 4], [92, -4], [128, 2]];
    const P = new Path2D(); fork.forEach(([x, y], i) => (i ? P.lineTo(x, y) : P.moveTo(x, y)));
    const Q = new Path2D(); Q.moveTo(44, 5); Q.lineTo(30, 15); Q.lineTo(24, 12); Q.lineTo(12, 20);
    glow(ctx, 0, 0, 22, main, 0.8);
    soft(ctx, P, main, 0.8, 6, 8); soft(ctx, P, light, 1, 1.4, 4); soft(ctx, Q, light, 0.9, 1, 2);
    ctx.strokeStyle = '#ffffff'; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.lineWidth = 2; ctx.stroke(P); ctx.lineWidth = 1; ctx.stroke(Q);
    return;
  }
  if (element === 'radiant') {
    wake(ctx, 150, 24, main, 0.7); wake(ctx, 150, 11, light, 0.95); wake(ctx, 130, 4, '#ffffff', 1);
    glow(ctx, 0, 0, 24, main, 0.9); glow(ctx, 0, 0, 9, '#ffffff', 1);
    return;
  }
  wake(ctx, 104, 26, main, 0.75); wake(ctx, 74, 13, light, 0.85);
  if (element === 'frost') {
    const P = poly([[-20, 0], [-6, -5.6], [12, -6.4], [27, -2], [22, 1.4], [30, 3.6], [10, 6.4], [-5, 5.2]]);
    glow(ctx, 0, 0, 24, main, 0.6);
    paint(ctx, { ...K, wear: 0 }, P, { col: '#a9d8ef', box: [-20, -6.4, 30, 6.4], kind: 'cyl', axis: 'x', gloss: 1, ao: 0.2, cast: false, tex: [['mottle', 0.2, 'overlay', 0.4]], detail: (c) => { c.fillStyle = 'rgba(255,255,255,0.6)'; c.fill(poly([[-20, 0], [-6, -5.6], [12, -6.4], [27, -2]])); c.strokeStyle = 'rgba(38,92,140,0.4)'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(-18, 0); c.lineTo(22, 1); c.moveTo(-4, 5); c.lineTo(8, 0.6); c.stroke(); } });
    glow(ctx, -12, -1, 9, '#ffffff', 0.7);
    return;
  }
  // fire, blight and anything else: a lump of it, coming apart behind
  glow(ctx, 0, 0, 26, main, 0.8);
  for (const [x, y, r, seed] of [[38, -3, 5, 5], [25, 4, 7, 4], [12, -2, 10, 3], [0, 0, 14, 2]]) { ctx.save(); ctx.translate(x, y); ball(ctx, r, element, seed); ctx.restore(); }
  glow(ctx, -3, 0, 9, '#ffffff', 0.8, 'source-over');
}

/** A bolt of magic heading for -x, centred: a knot of its element with a bright heart, coming apart behind. */
export function orb(ctx, K, col, element) {
  const main = col ? col[0] : '#ffe98a';
  const light = col ? col[1] : '#fffdf0';
  wake(ctx, 27, 13, main, 0.85); wake(ctx, 18, 7, light, 0.9);
  glow(ctx, 0, 0, 14, main, 0.7);
  ctx.save(); ctx.translate(8, 1.5); ball(ctx, 4.4, element, 4); ctx.restore();
  ball(ctx, 7.4, element, 2);
  glow(ctx, -1.4, -0.6, 4.4, '#ffffff', 0.8, 'source-over');
}

/** A shockwave rolling toward -x, about 44 tall, centred: a curl of hard-pressed air, and the turf it takes with it. */
export function crest(ctx, K) {
  const C = K.pal;
  const at = (col) => (K.light.amb ? mix(col, K.light.shadowCol, 0.35) : col);
  const dust = at(mix(C.stone, C.soil, 0.4));
  for (const [x, y, r, a] of [[24, 13, 14, 0.42], [12, 9, 15, 0.5], [34, 17, 9, 0.3], [4, 4, 12, 0.42], [15, -2, 11, 0.26], [-4, 13, 11, 0.5]]) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgba(dust, a)); g.addColorStop(0.6, rgba(dust, a * 0.55)); g.addColorStop(1, rgba(dust, 0));
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // the turf, heaved up and torn along its front
  const sod = spline([[22, 22, 0.2], [12, 16], [4, 9], [-3, 2, 0.3], [-9, 1, 0.3], [-13, 7], [-18, 14], [-25, 22, 0.2]], true, 0.6);
  paint(ctx, K, sod, { col: C.soil, box: [-25, 0, 22, 22], kind: 'ball', tex: MAT.earth, ao: 0.6, detail: (c) => { for (const [x, y] of [[-14, 14], [-4, 10], [6, 15]]) fold(c, K, [[x - 4, y + 7], [x, y], [x + 6, y - 2]], 0.8, 0.5); } });
  ctx.lineCap = 'round';
  for (let i = 0; i < 34; i++) { // grass along the top of it, laid back by the wind
    const t = i / 33;
    const x = -24 + t * 42;
    const y = t < 0.45 ? 21 - t * 46 : 1 + (t - 0.45) * 32;
    const h = 2.2 + ((i * 7) % 5) * 0.5;
    ctx.strokeStyle = at(i % 3 ? C.grass : C.grassDark); ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.moveTo(x, y + 1); ctx.quadraticCurveTo(x, y - h * 0.7, x + 2.6, y - h); ctx.stroke();
  }
  // the air itself: a pale curl, brightest along its leading edge
  const curl = (w, a) => {
    const g = ctx.createLinearGradient(-24, 0, -24 + w, 0);
    g.addColorStop(0, rgba('#fffaf0', a)); g.addColorStop(0.35, rgba('#fff0cf', a * 0.45)); g.addColorStop(1, rgba('#fff0cf', 0));
    ctx.fillStyle = g;
    ctx.fill(spline([[-25, 22, 0.2], [-23, 8], [-19, -8], [-8, -22, 0.1], [-11 + w * 0.3, -8], [-14 + w * 0.5, 8], [-16 + w * 0.6, 22, 0.2]], true, 0.6));
  };
  curl(34, 0.5); curl(12, 0.75);
  for (const [x, y, r] of [[-15, -14, 1.5], [-2, -17, 1.1], [3, -9, 1.9], [11, -14, 1.2], [-8, -6, 1.4], [18, -6, 1]]) paint(ctx, K, ellipse(x, y, r * 1.3, r, 0.4), { col: C.soilDark, box: [x - r * 1.3, y - r, x + r * 1.3, y + r], kind: 'ball', tex: MAT.earth, ao: 0.4 });
}

/** The grave archers' arrow, nock at (0, 0): a sliver of bone and a dark barbed point. */
export function boneArrow(ctx, K) {
  const C = K.pal;
  const S = spline([[0, -1.5], [2.2, -2.3], [2.8, -0.7], [2.2, 0], [2.8, 0.7], [2.2, 2.3], [0, 1.5], [-6, 0.9], [-24, 0.8, 0.2], [-24, -0.8, 0.2], [-6, -0.9]], true, 0.5);
  paint(ctx, K, S, { col: lighten(C.bone, 0.15), box: [-24, -2.4, 2.8, 2.4], kind: 'cyl', axis: 'x', tex: MAT.bone, ao: 0.4 });
  for (const s of [-1, 1]) paint(ctx, K, poly([[-1.6, s * 0.8], [-1.2, s * 3.2], [-7.4, s * 3], [-9, s * 0.8]]), { col: C.crow, box: [-9, Math.min(s * 0.8, s * 3.2), -1.2, Math.max(s * 0.8, s * 3.2)], kind: 'flat', face: [0, s], tex: MAT.feather, ao: 0.3, cast: false });
  const head = poly([[-34.5, 0], [-24.4, -4.1], [-26, -1.4], [-22.6, 0], [-26, 1.4], [-24.4, 4.1]]);
  paint(ctx, K, head, { col: '#2a2430', box: [-34.5, -4.2, -22.6, 4.2], kind: 'cyl', axis: 'x', tex: MAT.iron, ao: 0.3, gloss: 0.8 });
}

/** A lump of somebody else's grave, on its way over. */
export function clod(ctx, K) {
  const C = K.pal;
  paint(ctx, K, spline([[-9, 1], [-7, -7], [1, -9], [8, -5], [10, 2], [5, 8], [-4, 8]], true, 0.65), {
    col: mix(C.soil, C.soilDark, 0.25), box: [-9, -9, 10, 8], kind: 'ball', tex: MAT.earth, texUnit: 0.45, ao: 0.5,
    detail: (c) => { c.fillStyle = rgba(lighten(C.soil, 0.25), 0.8); for (const [x, y, r] of [[-4, -3, 1.6], [3, -5, 1.2], [4, 3, 1.8], [-3, 4, 1.1]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); } },
  });
  ctx.lineCap = 'round'; ctx.strokeStyle = C.grass; ctx.lineWidth = 1;
  for (const [x, y] of [[-6, -7], [-3, -9], [0, -10]]) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 2, y - 3.4); ctx.stroke(); }
}

/** The sound of the bell, running along the floor: three crests of it, the first the tallest. */
export function ripple(ctx, K) {
  const night = K.level.air.glow > 0;
  for (const [x, h, w, a] of [[22, 24, 3, 0.35], [6, 34, 4.4, 0.6], [-12, 46, 6.4, 1]]) {
    const g = ctx.createLinearGradient(0, 20 - h, 0, 20);
    g.addColorStop(0, rgba('#ffe9a8', 0)); g.addColorStop(0.35, rgba('#ffdf8a', a * 0.75)); g.addColorStop(1, rgba(night ? '#fff6d2' : '#fffbe6', a));
    ctx.strokeStyle = g; ctx.lineWidth = w; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x + 8, 20 - h); ctx.quadraticCurveTo(x - 9, 20 - h * 0.45, x + 5, 20); ctx.stroke();
  }
}

/** A brass doorknob, on its way over with its spindle behind it. Whoever's door it was will have noticed by now. */
export function doorknob(ctx, K) {
  const C = K.pal;
  paint(ctx, K, rrect(3, -1.7, 11, 3.4, 0.5), { col: C.iron, box: [3, -1.7, 14, 1.7], kind: 'cyl', axis: 'x', tex: MAT.iron, ao: 0.4 });
  paint(ctx, K, ellipse(4, 0, 2, 4.4), { col: C.brass, box: [2, -4.4, 6, 4.4], kind: 'cyl', axis: 'y', gloss: 1, ao: 0.5 });
  paint(ctx, K, ellipse(-2, 0, 6, 6.2), { col: C.brass, box: [-8, -6.2, 4, 6.2], kind: 'ball', tex: MAT.tin, gloss: 1.2, ao: 0.6, light: 1.5, over: (c) => { c.strokeStyle = rgba(K.light.shadowCol, 0.45); c.lineWidth = 0.7; c.beginPath(); c.ellipse(-3, 0, 2.6, 3.2, 0, 0, 7); c.stroke(); } });
}

/** Two notes on one stem, in brass: slow, and sharp. The middle of it at (0, 0). */
export function note(ctx, K) {
  const { brass } = K.pal;
  for (const [x, y] of [[-6, 7], [5, 5.4]]) paint(ctx, K, ellipse(x, y, 4.6, 3.4, -0.4), { col: brass, box: [x - 5, y - 4, x + 5, y + 4], kind: 'ball', gloss: 1.1, tex: MAT.tin, ao: 0.4, light: 1.3 });
  for (const [x, y] of [[-2.2, 6], [8.8, 4.4]]) paint(ctx, K, rrect(x - 0.9, y - 17, 1.8, 17, 0.6), { col: brass, box: [x - 0.9, y - 17, x + 0.9, y], kind: 'cyl', axis: 'y', gloss: 1, ao: 0.3, light: 1.3 });
  paint(ctx, K, poly([[-3.2, -11.4], [9.8, -13], [9.8, -8.4], [-3.2, -6.8]]), { col: brass, box: [-3.2, -13, 9.8, -6.8], kind: 'cyl', axis: 'x', gloss: 1.1, tex: MAT.tin, ao: 0.4, light: 1.3 });
}

/** A bolt, of the hardware kind, head first with its nut coming along behind. Nobody will say what it was holding up. */
export function hexBolt(ctx, K) {
  const C = K.pal;
  paint(ctx, K, rrect(-2, -2.1, 17, 4.2, 0.6), { col: C.tin, box: [-2, -2.1, 15, 2.1], kind: 'cyl', axis: 'x', tex: MAT.iron, gloss: 1, ao: 0.4, light: 1.3, detail: (c) => { c.strokeStyle = rgba(K.light.shadowCol, 0.7); c.lineWidth = 0.6; c.beginPath(); for (let x = 2; x < 16; x += 1.7) { c.moveTo(x, -2.4); c.lineTo(x + 1, 2.4); } c.stroke(); } });
  paint(ctx, K, poly([[9, -4.2], [12.6, -4.2], [12.6, 4.2], [9, 4.2]]), { col: C.brass, box: [9, -4.2, 12.6, 4.2], kind: 'cyl', axis: 'x', gloss: 1.1, ao: 0.4, light: 1.3 });
  paint(ctx, K, poly([[-7.4, -3.4], [-5.6, -5.8], [-1.6, -5.8], [-1.6, 5.8], [-5.6, 5.8], [-7.4, 3.4]]), { col: C.tin, box: [-7.4, -5.8, -1.6, 5.8], kind: 'cyl', axis: 'x', tex: MAT.iron, gloss: 1.2, ao: 0.5, light: 1.4, detail: (c) => { c.strokeStyle = rgba(K.light.shadowCol, 0.55); c.lineWidth = 0.7; c.beginPath(); c.moveTo(-8, -1.9); c.lineTo(-1, -1.9); c.moveTo(-8, 1.9); c.lineTo(-1, 1.9); c.stroke(); } });
}

/** A cart, laden, the middle of it at (0, 0) and its wheels at y = 22: mostly spoil, and a chair. */
export function mineCart(ctx, K) {
  const C = K.pal;
  const wood = mix(C.woodOld, C.woodDark, 0.3);
  // what is in it
  for (const [x, y, a, h] of [[6, -14, 0.3, 26], [15, -13, 0.34, 24]]) { ctx.save(); ctx.translate(x, y); ctx.rotate(a); paint(ctx, K, rrect(-1.5, -h, 3, h, 1), { col: '#8a5a38', box: [-1.5, -h, 1.5, 0], kind: 'cyl', axis: 'y', tex: MAT.wood, ao: 0.4 }); ctx.restore(); }
  ctx.save(); ctx.translate(14, -32); ctx.rotate(0.3); paint(ctx, K, rrect(-6, -2, 13, 4, 1), { col: '#8a5a38', box: [-6, -2, 7, 2], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, ao: 0.4 }); ctx.restore();
  paint(ctx, K, spline([[-27, -10], [-20, -21], [-8, -25], [4, -21], [16, -20], [26, -10], [0, -6]], true, 0.6), { col: '#6a5250', box: [-27, -25, 26, -6], kind: 'ball', tex: MAT.earth, texUnit: 0.5, ao: 0.6 });
  // the cart
  paint(ctx, K, poly([[-31, -13], [31, -13], [25, 11], [-25, 11]]), {
    col: wood, box: [-31, -13, 31, 11], kind: 'soft', tex: MAT.woodAcross, texUnit: 1.4, ao: 0.6,
    detail: (c) => { c.strokeStyle = rgba(K.light.shadowCol, 0.6); c.lineWidth = 1.1; for (const y of [-5, 3]) { c.beginPath(); c.moveTo(-32, y); c.lineTo(32, y); c.stroke(); } rusty(c, K, [-32, -14, 32, 12], 0.4, 3, 3); },
  });
  for (const x of [-22, 22]) paint(ctx, K, poly([[x - 3, -15], [x + 3, -15], [x * 0.82 + 3, 12], [x * 0.82 - 3, 12]]), { col: C.ironDark, box: [x * 0.82 - 4, -15, x + 4, 12], kind: 'cyl', axis: 'y', tex: MAT.iron, ao: 0.4 });
  paint(ctx, K, rrect(-33, -16, 66, 5, 1.4), { col: C.ironDark, box: [-33, -16, 33, -11], kind: 'cyl', axis: 'x', tex: MAT.iron, gloss: 0.6, ao: 0.4 });
  for (const x of [-15, 15]) paint(ctx, K, ellipse(x, 14, 8, 8), {
    col: C.iron, box: [x - 8, 6, x + 8, 22], kind: 'ball', tex: MAT.iron, gloss: 0.5, ao: 0.6,
    detail: (c) => { c.strokeStyle = rgba('#120d10', 0.8); c.lineWidth = 2; for (let i = 0; i < 3; i++) { const a = i * 1.047 + 0.3; c.beginPath(); c.moveTo(x - Math.cos(a) * 5.4, 14 - Math.sin(a) * 5.4); c.lineTo(x + Math.cos(a) * 5.4, 14 + Math.sin(a) * 5.4); c.stroke(); } c.beginPath(); c.arc(x, 14, 6, 0, 7); c.stroke(); },
  });
}
