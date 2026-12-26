// Weapons, painted once and used twice: in a hero's hand (art/reaver.js and its neighbours) and in flight
// (projectiles.js). Like all figures they face LEFT: pointed things point along -x with their nock or butt at (0, 0),
// and things that tumble are centred on the middle of their haft, which runs along y with the head at the top.

import { mix, rgba, lighten } from './art/color.js';
import { MAT, pattern } from './art/tex.js';
import { ellipse, fold, glow, paint, poly, rrect, spline, strand } from './art/paint.js';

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

/** A bolt of magic heading for -x, centred: a bright heart in a shell of its colour, unravelling behind. */
export function orb(ctx, K, col) {
  const main = col ? col[0] : '#b070cf';
  const light = col ? col[1] : '#f3d9ff';
  const g = ctx.createLinearGradient(0, 0, 26, 0);
  g.addColorStop(0, rgba(main, 0.75)); g.addColorStop(1, rgba(main, 0));
  ctx.fillStyle = g;
  ctx.fill(spline([[-3, -6.4], [6, -5], [15, -1.6], [26, -2.6, 0.2], [17, 0.6], [25, 2.8, 0.2], [13, 3], [5, 5.6], [-3, 6.4]], true, 0.6));
  glow(ctx, 0, 0, 14, main, 0.8);
  const b = ctx.createRadialGradient(-1.4, -1.4, 0.4, 0, 0, 7);
  b.addColorStop(0, '#ffffff'); b.addColorStop(0.35, light); b.addColorStop(0.75, main); b.addColorStop(1, rgba(mix(main, '#1b1230', 0.45), 0.9));
  ctx.fillStyle = b; ctx.fill(ellipse(0, 0, 7, 7));
  ctx.strokeStyle = rgba(light, 0.8); ctx.lineWidth = 0.6; ctx.beginPath(); ctx.arc(0, 0, 4.4, 2.4, 4.8); ctx.stroke();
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
