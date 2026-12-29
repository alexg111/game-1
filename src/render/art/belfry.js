// The inside of the bell tower: its walls, a storey high and a bay wide, its boards, and the great bell. Everything is
// painted once under the mission's light, like the rest of the world. The windows are holes: what shows through them is
// the sky that is already there.

import { darken, lighten, mix, rgba } from './color.js';
import { MAT, pattern } from './tex.js';
import { ellipse, fold, paint, poly, rrect, spline, strand } from './paint.js';
import { clods, hour, moss } from './props.js';
import { rng } from './rand.js';

const TAU = Math.PI * 2;
const FONT = "Grandstander, 'Trebuchet MS', sans-serif";

/** A bay of wall: this wide, and a storey high. Its lower left corner is at (0, 0). */
export const BAY = Object.freeze({ w: 400, h: 600 });
const COURSE = 30;
const STONE = 50;
// texture grain that comes out even at the edges of a bay, so that one runs on into the next
const EVEN = BAY.w / 256 / 2;
const WALL = [['stone', EVEN, 'overlay', 0.6], ['blotch', EVEN * 2, 'multiply', 0.3], ['grain', EVEN / 2, 'overlay', 0.3]];

/** An arched opening `w` wide with its sill at `y` and `h` to the crown, its middle at `x`. */
function opening(x, y, w, h) {
  const P = new Path2D();
  const hw = w / 2;
  const spring = y - h + hw * 1.05;
  P.moveTo(x - hw, y); P.lineTo(x - hw, spring);
  P.bezierCurveTo(x - hw, spring - hw * 0.75, x - hw * 0.45, y - h + 4, x, y - h);
  P.bezierCurveTo(x + hw * 0.45, y - h + 4, x + hw, spring - hw * 0.75, x + hw, spring);
  P.lineTo(x + hw, y); P.closePath();
  return P;
}

/** What each kind of bay has in it. `hole`: [x, sill, width, height] of a way through the wall. */
const KINDS = {
  plain: {},
  slit: { hole: [200, -210, 30, 150] },
  window: { hole: [200, -190, 118, 230], bars: true },
  arch: { hole: [200, -66, 300, 420] },
  times: { board: true },
  shelf: { shelf: true },
};
export const BAYS = Object.freeze(Object.keys(KINDS));

export function bay(ctx, K, kind) {
  const C = K.pal;
  const Ls = K.light.shadowCol;
  const what = KINDS[kind];
  const r = rng(300 + BAYS.indexOf(kind) * 77);
  const col = mix(C.stoneTower, C.leather, 0.12);
  const hole = what.hole && opening(...what.hole);

  ctx.save();
  const all = rrect(0, -BAY.h, BAY.w, BAY.h, 0);
  ctx.beginPath(); ctx.rect(0, -BAY.h, BAY.w, BAY.h); ctx.clip();
  paint(ctx, K, all, {
    col, box: [-4000, -BAY.h, 4000, 0], kind: 'flat', face: [-0.5, -0.1], tex: WALL, ao: 0, rim: false, bounce: false, shade: 0.55, light: 0.5,
    detail: (c) => {
      for (let row = 0; row * COURSE < BAY.h; row++) {
        const y = -row * COURSE;
        for (let x = row % 2 ? -STONE / 2 : 0; x < BAY.w; x += STONE) {
          const v = r();
          const tone = v < 0.55 ? rgba(Ls, v * 0.34) : rgba(K.light.keyCol, (v - 0.55) * 0.4);
          if (x >= 0 && x + STONE <= BAY.w) { c.fillStyle = tone; c.fillRect(x, y - COURSE, STONE, COURSE); }
          c.strokeStyle = rgba(Ls, 0.36); c.lineWidth = 1.3; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - COURSE); c.stroke();
          c.strokeStyle = rgba(K.light.keyCol, 0.16); c.lineWidth = 1; c.beginPath(); c.moveTo(x + 1.4, y - 1); c.lineTo(x + 1.4, y - COURSE + 1); c.stroke();
        }
        c.strokeStyle = rgba(Ls, 0.4); c.lineWidth = 1.4; c.beginPath(); c.moveTo(-2, y); c.lineTo(BAY.w + 2, y); c.stroke();
        c.strokeStyle = rgba(K.light.keyCol, 0.2); c.lineWidth = 1; c.beginPath(); c.moveTo(-2, y + 1.4); c.lineTo(BAY.w + 2, y + 1.4); c.stroke();
      }
      c.globalAlpha = 0.3; c.fillStyle = pattern(c, 'grime', EVEN * 1.0, 0, 0); c.fillRect(0, -BAY.h, BAY.w, BAY.h);
      c.globalAlpha = 0.35; c.fillStyle = pattern(c, 'lichen', EVEN, 0, 60); c.fillRect(0, -BAY.h, BAY.w, BAY.h); c.globalAlpha = 1;
      if (!hole) { // a crack that goes round the stones
        c.strokeStyle = rgba(mix(Ls, '#000000', 0.3), 0.7); c.lineWidth = 1.7; c.lineJoin = 'round'; c.beginPath();
        let x = 60 + r() * 60; let y = -BAY.h + 60;
        c.moveTo(x, y); for (let i = 0; i < 9; i++) { if (i % 2) x += (r() - 0.35) * 44; else y += COURSE; c.lineTo(x, y); }
        c.stroke();
      }
    },
  });
  // it is dark up under the boards, and there is dust along the foot of the wall
  const shade = ctx.createLinearGradient(0, -BAY.h, 0, 0);
  for (const [t, a] of [[0, 0.78], [0.12, 0.4], [0.4, 0.14], [0.86, 0.12], [1, 0.42]]) shade.addColorStop(t, rgba(Ls, a));
  ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = shade; ctx.fillRect(0, -BAY.h, BAY.w, BAY.h); ctx.globalCompositeOperation = 'source-over';

  if (hole) {
    const [x, sill, w, h] = what.hole;
    ctx.save(); // dressed stones round the opening, then the thickness of the wall, then the way through
    ctx.lineJoin = 'round';
    ctx.strokeStyle = hour(K, mix(col, C.stone, 0.45)); ctx.lineWidth = 26; ctx.stroke(hole);
    ctx.strokeStyle = rgba(Ls, 0.5); ctx.lineWidth = 1.3;
    for (let i = 0; i <= 10; i++) { const a = Math.PI + (i / 10) * Math.PI; const cx = x + (Math.cos(a) * w) / 2; const cy = sill - h + (w / 2) * 1.05 + (Math.sin(a) * w) / 2; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * 14, cy + Math.sin(a) * 14); ctx.stroke(); }
    ctx.strokeStyle = rgba(mix(col, Ls, 0.75), 1); ctx.lineWidth = 9; ctx.stroke(hole);
    ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = '#000'; ctx.fill(hole);
    ctx.restore();
    ctx.save(); ctx.clip(hole); // the side of the opening that the light falls on
    ctx.lineWidth = 22; ctx.strokeStyle = rgba(hour(K, mix(col, Ls, 0.35)), 1); ctx.translate(K.light.dir[0] < 0 ? 9 : -9, 5); ctx.stroke(hole); ctx.restore();
    const slab = rrect(x - w / 2 - 18, sill - 3, w + 36, 13, 2);
    paint(ctx, K, slab, { col: mix(C.stone, C.stoneDark, 0.3), box: [x - w / 2 - 18, sill - 3, x + w / 2 + 18, sill + 10], kind: 'cyl', axis: 'x', tex: MAT.stone, ao: 0.4, detail: (c) => { c.save(); c.translate(0, sill + 10); moss(c, K, r, x - w / 2 - 18, x + w / 2 + 18, 10); c.restore(); } });
    if (what.bars) for (const at of [-w / 5, w / 5]) paint(ctx, K, rrect(x + at - 2.4, sill - h + 16, 4.8, h - 18, 1), { col: C.ironDark, box: [x + at - 2.4, sill - h + 16, x + at + 2.4, sill], kind: 'cyl', axis: 'y', tex: MAT.iron, ao: 0.4 });
  }
  if (what.board) { // the times of ringing, for anybody who was hoping for a gap
    ctx.save(); ctx.translate(200, -300); ctx.rotate(-0.025);
    paint(ctx, K, rrect(-74, -40, 148, 82, 2), {
      col: mix(C.woodDark, C.leatherDark, 0.5), box: [-74, -40, 74, 42], kind: 'flat', face: [-0.3, -0.3], tex: MAT.woodAcross, texUnit: 1.6, ao: 0.5, shade: 0.6,
      detail: (c) => {
        c.textAlign = 'center'; c.fillStyle = mix(C.bone, '#ffffff', 0.3);
        c.font = `900 17px ${FONT}`; c.fillText('BELL RINGING', 0, -15); c.font = `800 14px ${FONT}`;
        [['MON', 'ALL DAY'], ['TUE', 'ALL DAY'], ['WED', 'LONGER']].forEach(([a, b], i) => { c.textAlign = 'left'; c.fillText(a, -56, 5 + i * 15); c.textAlign = 'right'; c.fillText(b, 58, 5 + i * 15); });
        c.globalCompositeOperation = 'multiply'; c.globalAlpha = 0.5; c.fillStyle = pattern(c, 'grime', 0.5, 5, 5); c.fillRect(-80, -50, 160, 100);
      },
    });
    ctx.restore();
  }
  if (what.shelf) { // somebody lives here
    paint(ctx, K, rrect(120, -262, 160, 9, 1.5), { col: C.woodOld, box: [120, -262, 280, -253], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, ao: 0.5 });
    for (const x of [140, 260]) paint(ctx, K, poly([[x - 3, -253], [x + 3, -253], [x + 3, -236]]), { col: C.woodDark, box: [x - 3, -253, x + 3, -236], kind: 'flat', tex: MAT.wood, ao: 0.4 });
    paint(ctx, K, spline([[150, -262, 0.3], [147, -278], [156, -291], [172, -291], [181, -278], [178, -262, 0.3]], true, 0.6), { col: C.tin, box: [147, -291, 181, -262], kind: 'ball', tex: MAT.tin, gloss: 0.8, ao: 0.5, detail: (c) => { c.globalAlpha = 0.6; c.fillStyle = pattern(c, 'rust', 0.4, 2, 2); c.fillRect(140, -300, 50, 40); } }); // a teapot
    const spout = new Path2D(); spout.moveTo(149, -272); spout.quadraticCurveTo(138, -274, 136, -287); strand(ctx, K, spout, hour(K, C.tin), 4.4);
    const handle = new Path2D(); handle.moveTo(180, -283); handle.quadraticCurveTo(193, -281, 180, -269); strand(ctx, K, handle, hour(K, C.tin), 3);
    paint(ctx, K, ellipse(164, -293, 4, 3), { col: C.tin, box: [160, -296, 168, -290], kind: 'ball', tex: MAT.tin, ao: 0.5 });
    for (const [x, c0] of [[205, C.woolRed], [222, C.woolGreen]]) paint(ctx, K, rrect(x - 6, -276, 12, 14, 2), { col: c0, box: [x - 6, -276, x + 6, -262], kind: 'cyl', axis: 'y', gloss: 0.6, ao: 0.5 }); // two mugs: he had hopes
    paint(ctx, K, rrect(246, -284, 8, 22, 2), { col: '#efe2bd', box: [246, -284, 254, -262], kind: 'cyl', axis: 'y', tex: MAT.linen, ao: 0.4 });
  }
  ctx.restore();
}
/** Where the candle on the shelf burns, in its bay. */
export const CANDLE = Object.freeze([250, -290]);

/** A floor of boards from wall to wall, to stand on at y = 0, with its joists showing underneath. */
export function boards(ctx, K, w, seed) {
  const C = K.pal;
  const r = rng(seed * 13 + 9);
  for (let x = 46; x < w; x += 118) paint(ctx, K, rrect(x - 11, 10, 22, 17, 1), { col: C.woodDark, box: [x - 11, 10, x + 11, 27], kind: 'cyl', axis: 'x', tex: MAT.wood, ao: 0.6 });
  paint(ctx, K, rrect(-4, 0, w + 8, 13, 0), {
    col: mix(C.wood, C.woodOld, 0.4), box: [-4, 0, w + 4, 13], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, texUnit: 1.6, tx: seed * 41, ao: 0.3,
    detail: (c) => {
      for (let x = r() * 60; x < w; x += 70 + r() * 90) { c.fillStyle = rgba(K.light.shadowCol, 0.75); c.fillRect(x, 0, 1.8, 13); for (const d of [-6, 7]) { c.fillStyle = hour(K, C.ironDark); c.beginPath(); c.arc(x + d, 4, 1.2, 0, TAU); c.fill(); } }
      c.globalAlpha = 0.6; c.fillStyle = pattern(c, 'grime', 0.7, seed * 31, 0); c.fillRect(0, 0, w, 14); c.globalAlpha = 1;
      clods(c, K, r, Math.round(w / 16), 0, 0, w, 4);
    },
  });
  ctx.save(); ctx.lineCap = 'round'; // straw, and a good deal of other people's soil
  for (let x = 6; x < w - 6; x += 7 + r() * 22) { ctx.strokeStyle = rgba(hour(K, r() < 0.6 ? '#c9a95c' : C.grass), 0.85); ctx.lineWidth = 0.9; const l = 4 + r() * 9; ctx.beginPath(); ctx.moveTo(x, 1); ctx.lineTo(x + (r() - 0.5) * l * 2, -r() * l * 0.8); ctx.stroke(); }
  ctx.restore();
}

/** What holds a ledge inside the tower: a timber bracket let into the wall, its top at (0, 0). `dir`: which way it leans. */
export function bracket(ctx, K, dir) {
  const C = K.pal;
  const col = mix(C.woodOld, C.woodDark, 0.35);
  paint(ctx, K, rrect(-4, 0, 8, 52, 1), { col, box: [-4, 0, 4, 52], kind: 'cyl', axis: 'y', tex: MAT.wood, ao: 0.5 });
  paint(ctx, K, poly([[-dir * 2, 46], [dir * 5, 50], [dir * 44, 6], [dir * 36, 4]]), { col, box: [Math.min(-2 * dir, 44 * dir), 4, Math.max(-2 * dir, 44 * dir), 50], kind: 'soft', tex: MAT.wood, ao: 0.4 });
  paint(ctx, K, rrect(-6.5, 38, 13, 9, 1.5), { col: C.ironDark, box: [-6.5, 38, 6.5, 47], kind: 'cyl', axis: 'x', tex: MAT.iron, ao: 0.5 });
}

/** The great bell: the middle of its lower rim at (0, 0), its headstock at y = -BELL_TOP. `stage`: how far it has been broken, 0 to 2. */
export const BELL_TOP = 158;
export function greatBell(ctx, K, stage, words = [['RISE', -82, 20], ['AND SHINE', -61, 14.5]]) {
  const C = K.pal;
  const Ls = K.light.shadowCol;
  paint(ctx, K, rrect(-52, -BELL_TOP - 9, 104, 20, 3), { col: C.woodDark, box: [-52, -BELL_TOP - 9, 52, -BELL_TOP + 11], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, texUnit: 1.6, ao: 0.5 });
  for (const x of [-30, 30]) paint(ctx, K, rrect(x - 5, -BELL_TOP - 11, 10, 30, 1.5), { col: C.ironDark, box: [x - 5, -BELL_TOP - 11, x + 5, -BELL_TOP + 19], kind: 'cyl', axis: 'y', tex: MAT.iron, ao: 0.5 });
  // the clapper, just showing
  paint(ctx, K, ellipse(6, 6, 13, 14), { col: C.ironDark, box: [-7, -8, 19, 20], kind: 'ball', tex: MAT.iron, gloss: 0.7, ao: 0.7 });
  const P = new Path2D();
  P.moveTo(-20, -146); P.bezierCurveTo(-46, -142, -44, -96, -54, -52); P.bezierCurveTo(-59, -28, -70, -14, -78, -2); P.quadraticCurveTo(0, 14, 78, -2); P.bezierCurveTo(70, -14, 59, -28, 54, -52); P.bezierCurveTo(44, -96, 46, -142, 20, -146); P.closePath();
  paint(ctx, K, P, {
    col: mix(C.brass, C.copper, 0.45), box: [-78, -146, 78, 10], kind: 'cyl', axis: 'y', tex: MAT.iron, texUnit: 2.4, gloss: 1, ao: 0.7, light: 1.5,
    detail: (c) => {
      for (const [y, w, b] of [[-122, 42, 5], [-114, 43, 5], [-34, 59, 9], [-22, 66, 10]]) fold(c, K, [[-w, y - b], [0, y], [w, y - b]], 2, 0.55);
      c.globalAlpha = 0.45; c.fillStyle = pattern(c, 'rust', 0.9, 3, 9); c.fillRect(-80, -150, 160, 164);
      c.globalAlpha = 0.5; for (const [x, y, a, b, t] of [[-34, -60, 12, 26, 0.2], [30, -96, 8, 22, -0.1], [52, -18, 16, 8, 0.2], [-58, -12, 14, 7, -0.3], [4, -130, 16, 6, 0]]) { c.fillStyle = '#5f9a80'; c.beginPath(); c.ellipse(x, y, a, b, t, 0, TAU); c.fill(); } c.globalAlpha = 1; // verdigris
      // the founder's good wishes, cast round the waist: [words, y, size]
      c.textAlign = 'center';
      words.forEach(([s, y, px]) => { c.font = `900 ${px}px ${FONT}`; c.fillStyle = rgba(K.light.keyCol, 0.55); c.fillText(s, -0.9, y - 0.9); c.fillStyle = rgba(mix(Ls, C.copper, 0.25), 0.9); c.fillText(s, 0.6, y + 0.7); });
      const crack = (pts, w) => { const Q = poly(pts, false); c.lineJoin = 'miter'; c.strokeStyle = rgba(K.light.keyCol, 0.6); c.lineWidth = w; c.save(); c.translate(1.6, 1); c.stroke(Q); c.restore(); c.strokeStyle = '#140c10'; c.lineWidth = w; c.stroke(Q); };
      if (stage >= 1) crack([[30, 8], [22, -16], [34, -34], [20, -58], [31, -80], [22, -98]], 3.4);
      if (stage >= 2) { crack([[-40, 6], [-28, -20], [-41, -44], [-24, -72], [-36, -104], [-20, -128], [-26, -146]], 4.2); crack([[-24, -72], [-4, -60], [12, -74], [20, -58]], 3); crack([[-28, -20], [-8, -10], [2, 8]], 2.6); }
    },
  });
  if (stage >= 2) { ctx.save(); ctx.globalCompositeOperation = 'destination-out'; ctx.fill(poly([[34, 14], [30, 2], [40, -8], [44, 2], [56, -12], [62, 14]])); ctx.restore(); } // and a bite out of the rim
}

/** What the bell hangs from: a beam from wall to wall, its middle at y = 0. */
export function bellFrame(ctx, K, w) {
  const C = K.pal;
  paint(ctx, K, rrect(-6, -16, w + 12, 32, 2), { col: mix(C.woodOld, C.woodDark, 0.5), box: [-6, -16, w + 6, 16], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, texUnit: 2, ao: 0.5, detail: (c) => { c.globalAlpha = 0.6; c.fillStyle = pattern(c, 'grime', 0.9, 7, 0); c.fillRect(-6, -18, w + 12, 36); } });
}

/** What the rope the bell is rung by looks like, `len` long, hanging from (0, 0). There is a knot, and a woolly grip. */
export function bellRope(ctx, K, len, wool = K.pal.woolRed) {
  const rope = hour(K, mix(K.pal.linen, K.pal.woodOld, 0.35));
  const P = spline([[0, 0], [3, len * 0.4], [-2, len * 0.8], [0, len]], false, 0.6);
  strand(ctx, K, P, rope, 4, { dark: darken(rope, 0.4), light: lighten(rope, 0.1) });
  ctx.save(); ctx.strokeStyle = rgba(K.light.shadowCol, 0.4); ctx.lineWidth = 4; ctx.setLineDash([1, 4]); ctx.stroke(P); ctx.restore();
  paint(ctx, K, rrect(-6, len * 0.72, 12, 46, 6), { col: wool, box: [-6, len * 0.72, 6, len * 0.72 + 46], kind: 'cyl', axis: 'y', tex: MAT.wool, texUnit: 1.6, ao: 0.6 });
}

/** A strip of the ward under a shut hatch, `w` wide: light hanging down from the boards at y = 0. */
export function hatchWard(ctx, K, w) {
  const night = K.level.air.glow > 0;
  const g = ctx.createLinearGradient(0, 0, 0, 90);
  g.addColorStop(0, rgba(night ? '#bfe2ff' : '#fffdf2', 0.62)); g.addColorStop(0.12, rgba(night ? '#a9d8ff' : '#f2fbff', 0.32)); g.addColorStop(1, rgba(night ? '#c9b6ff' : '#ffe9d2', 0));
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, 90);
  const r = rng(17);
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < w / 7; i++) { const x = r() * w; const l = 18 + r() * r() * 70; const t = ctx.createLinearGradient(0, 0, 0, l); t.addColorStop(0, rgba(r() < 0.6 ? '#a9d8ff' : '#c9b6ff', 0.34)); t.addColorStop(1, rgba('#a9d8ff', 0)); ctx.fillStyle = t; ctx.fillRect(x, 0, 1 + r() * 2.4, l); }
  ctx.globalCompositeOperation = 'source-over';
}
