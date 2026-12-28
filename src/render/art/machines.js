// What the ground of each realm does by itself: the fresh earth of the Barrowfields and the hands in it, the signals and tunnel ends of
// Deepwarren's railway and the rock that comes down from its roof, the belts and presses of the Foundry, and the siege's slings. Everything
// stands on y = 0; machines.js says where, and what is moving.

import { darken, lighten, mix, rgba } from './color.js';
import { ROCK } from './cave.js';
import { ellipse, glow, paint, poly, rrect, spline, strand } from './paint.js';
import { clods, heap, hour, signpost } from './props.js';
import { rng } from './rand.js';
import { write } from './soldier.js';
import { MAT, pattern } from './tex.js';

const TAU = Math.PI * 2;
const FONT = "Grandstander, 'Trebuchet MS', sans-serif";
const CAST = '#4b5a5c'; // the green iron the Foundry makes everything of

// ---- the Barrowfields ----------------------------------------------------------------------------------------------------------------

const NOTICES = [['MIND', 'THE HANDS'], ['NOT', 'FINISHED'], ['BACK', 'SHORTLY'], ['FRESH', 'TODAY']];

/** A stretch of fresh earth, from x = 0 to `w`: turned over in heaps, and not lying still. With a notice. */
export function plot(ctx, K, w, seed) {
  const C = K.pal;
  const r = rng(seed * 61 + 5);
  const top = [[-10, 4, 0.3], [2, -3]];
  for (let x = 22; x < w - 10; x += 22) top.push([x, -4 - r() * 3]);
  paint(ctx, K, spline([...top, [w - 2, -3], [w + 10, 4, 0.3], [w - 6, 13], [w * 0.5, 15], [8, 13]], true, 0.5), {
    col: mix(C.soil, C.soilDark, 0.35), box: [-10, -8, w + 10, 15], kind: 'flat', face: [-0.1, -0.7], tex: MAT.earth, texUnit: 0.5, ao: 0.3, shade: 0.6, detail: (c) => clods(c, K, r, Math.round(w * 0.6), -8, -5, w + 8, 14),
  });
  for (let x = 24; x < w - 16; x += 30 + r() * 10) { ctx.save(); ctx.translate(x, 2 + r() * 3); heap(ctx, K, { w: 19 + r() * 6, h: 7 + r() * 5, seed: Math.round(x) + seed, spade: false }); ctx.restore(); }
  ctx.save(); ctx.translate(-14, 3); signpost(ctx, K, NOTICES[seed % NOTICES.length], { h: 42, bw: 27, px: 8.6, tilt: -0.08 }); ctx.restore();
}

/** An arm out of the ground at (0, 0), about 34 high. `shut`: 0 reaching, 1 closing, 2 it has got something. */
export function grasp(ctx, K, shut) {
  const C = K.pal;
  const tone = { dark: mix(C.boneOld, K.light.shadowCol, 0.5), light: mix(C.bone, K.light.keyCol, 0.35) };
  const rod = (pts, w) => strand(ctx, K, spline(pts, false, 0.5), C.bone, w, tone);
  rod([[2.6, 3], [3.4, -8], [1.7, -17]], 2.4);
  rod([[-2.6, 3], [-1.6, -8], [-2, -17]], 2.6);
  paint(ctx, K, spline([[-3.6, -16], [-4.8, -21], [-4, -25], [4, -25], [4.8, -21], [3.2, -16]], true, 0.5), { col: C.bone, box: [-4.8, -25, 4.8, -16], kind: 'cyl', axis: 'y', tex: MAT.bone, ao: 0.7 });
  const bend = [0, 0.9, 1.75][shut];
  for (let i = 0; i < 4; i++) { // each finger in three, bent to the left as it closes
    let [x, y] = [-3.6 + i * 2.4, -24.4 - (i % 3 ? 1 : 0)];
    let a = (-0.42 + i * 0.27) * (1 - shut * 0.3);
    const pts = [[x, y]];
    for (const len of [5.4, 4, 3]) { x += Math.sin(a) * len; y -= Math.cos(a) * len; pts.push([x, y]); a -= bend * 0.62; }
    rod(pts, 1.9);
  }
  rod([[4, -19], [8.4 - shut, -22.4], [9.4 - shut * 4, -26.6 - shut]], 1.9);
}

// ---- Deepwarren ----------------------------------------------------------------------------------------------------------------------

/** A signal by the line, 70 high: a lamp on an old coat stand, `lit` when there is something coming. */
export function signal(ctx, K, lit) {
  const C = K.pal;
  for (const d of [-1, 1]) strand(ctx, K, spline([[0, -7], [d * 7, -4], [d * 9, 3]], false, 0.6), C.woodDark, 2.6);
  paint(ctx, K, rrect(-1.9, -58, 3.8, 61, 1.2), { col: C.wood, box: [-1.9, -58, 1.9, 3], kind: 'cyl', axis: 'y', tex: MAT.wood, ao: 0.5 });
  for (const d of [-1, 1]) strand(ctx, K, spline([[0, -46], [d * 8, -47], [d * 9.4, -53]], false, 0.6), C.woodDark, 2);
  paint(ctx, K, poly([[-8, -76], [8, -76], [5, -82], [-5, -82]]), { col: C.ironDark, box: [-8, -82, 8, -76], kind: 'cyl', axis: 'y', tex: MAT.iron, ao: 0.4 });
  paint(ctx, K, rrect(-7.4, -76, 14.8, 18, 3), { col: lit ? '#ff5a3a' : '#5c2a26', box: [-7.4, -76, 7.4, -58], kind: 'ball', gloss: 1, ao: 0.4, rim: false });
  if (lit) { glow(ctx, 0, -67, 11, '#fff0d0', 0.95, 'source-over'); glow(ctx, 0, -67, 44, '#ff4a2a', 0.85); }
  for (const x of [-7.4, 0, 7.4]) { ctx.strokeStyle = hour(K, C.ironDark); ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(x, -76); ctx.lineTo(x, -58); ctx.stroke(); }
  paint(ctx, K, rrect(-8.6, -59, 17.2, 3.2, 1), { col: C.ironDark, box: [-8.6, -59, 8.6, -55.8], kind: 'cyl', axis: 'x', tex: MAT.iron, ao: 0.4 });
}

/** Where the line goes into the wall and comes out of it: 104 across and 92 high, propped with other people's doorposts. */
export function portal(ctx, K) {
  const C = K.pal;
  const hole = spline([[-46, 3, 0.1], [-46, -52], [-30, -80], [0, -88], [30, -80], [46, -52], [46, 3, 0.1]], true, 0.5);
  paint(ctx, K, spline([[-66, 4, 0.2], [-68, -48], [-48, -92], [-6, -108], [40, -98], [66, -58], [68, 4, 0.2]], true, 0.5), { col: ROCK, box: [-68, -108, 68, 4], kind: 'ball', tex: MAT.stone, texUnit: 1.2, ao: 0.6 });
  const g = ctx.createRadialGradient(0, -34, 8, 0, -34, 66);
  g.addColorStop(0, '#07050a'); g.addColorStop(1, '#1c1418');
  ctx.fillStyle = g; ctx.fill(hole);
  for (const d of [-1, 1]) paint(ctx, K, poly([[d * 44, -70], [d * 53, -70], [d * 56, 4], [d * 45, 4]]), { col: C.woodOld, box: [Math.min(d * 44, d * 56), -70, Math.max(d * 44, d * 56), 4], kind: 'cyl', axis: 'y', tex: MAT.wood, tx: d * 30, ao: 0.6 });
  paint(ctx, K, poly([[-62, -86], [60, -90], [62, -70], [-60, -66]]), {
    col: mix(C.woodOld, C.woodDark, 0.3), box: [-62, -90, 62, -66], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, texUnit: 1.3, ao: 0.6, light: 1.15,
    detail: (c) => { c.save(); c.translate(0, -73.6); c.rotate(-0.03); c.font = `900 13px ${FONT}`; c.textAlign = 'center'; c.fillStyle = rgba(K.light.shadowCol, 0.6); write(c, 'STAND CLEAR', 0.6, 0.9); c.fillStyle = mix(C.bone, C.woodOld, 0.2); write(c, 'STAND CLEAR', 0, 0); c.restore(); },
  });
}

/** Rock that comes down from the roof: `w` along, its underside at y = 0 and joined to the rest of it at -h. */
export function hangingRock(ctx, K, w, h) {
  const Ls = K.light.shadowCol;
  const r = rng(w * 3 + h);
  const under = [];
  for (let x = 26; x < w - 14; x += 24 + r() * 12) under.push([x, (r() - 0.55) * 7, 0.4]);
  for (let i = 0; i < w / 40; i++) { // roots, as everywhere else overhead
    const x = 14 + r() * (w - 28); const len = 10 + r() * r() * 34;
    ctx.strokeStyle = rgba(hour(K, K.pal.woodDark), 0.8); ctx.lineWidth = 0.8 + r() * 1.2; ctx.beginPath(); ctx.moveTo(x, -4); ctx.quadraticCurveTo(x + (r() - 0.5) * 12, len * 0.6, x + (r() - 0.5) * 18, len); ctx.stroke();
  }
  const P = spline([[-46, -h - 60, 0.2], [-22, -h + 6], [-3, -h * 0.55], [1, -20], [10, -3], ...under, [w - 9, -4], [w - 1, -22], [w + 4, -h * 0.5], [w + 24, -h + 8], [w + 48, -h - 60, 0.2]], true, 0.5);
  paint(ctx, K, P, {
    col: ROCK, box: [-46, -h - 60, w + 48, 6], kind: 'flat', face: [0, 0.5], tex: MAT.stone, texUnit: 1.6, tx: w, ao: 0.4, shade: 1, rimK: 0.5, bounce: false,
    detail: (c) => {
      for (let i = 0; i < (w * h) / 2600; i++) { const x = r() * w; const y = -r() * h; const s = 12 + r() * 34; c.fillStyle = rgba(r() < 0.5 ? Ls : K.light.keyCol, 0.07 + r() * 0.08); c.beginPath(); c.moveTo(x - s, y); c.lineTo(x - s * 0.3, y - s * 0.6); c.lineTo(x + s, y - s * 0.4); c.lineTo(x + s * 0.7, y + s * 0.3); c.closePath(); c.fill(); }
      c.strokeStyle = rgba(Ls, 0.6); c.lineWidth = 1.3; c.lineJoin = 'round';
      for (let i = 0; i < w / 80; i++) { let x = r() * w; let y = -r() * h; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (r() - 0.5) * 34; y += (r() - 0.3) * 22; c.lineTo(x, y); } c.stroke(); }
      c.globalAlpha = 0.5; c.fillStyle = pattern(c, 'lichen', 0.7, w * 0.3, 9); c.fillRect(-46, -60, w + 94, 70); c.globalAlpha = 1;
      const dark = c.createLinearGradient(0, -h - 60, 0, 0); dark.addColorStop(0, rgba(mix(Ls, '#000000', 0.4), 0.8)); dark.addColorStop(0.6, rgba(Ls, 0.2)); dark.addColorStop(1, rgba(Ls, 0)); c.fillStyle = dark; c.fillRect(-48, -h - 62, w + 98, h + 70);
    },
    over: (c) => { c.strokeStyle = rgba(K.light.keyCol, 0.2); c.lineWidth = 4; c.stroke(spline([[1, -20], [10, -3], ...under, [w - 9, -4], [w - 1, -22]], false, 0.5)); },
  });
  ctx.save(); // no line where it leaves the roof
  ctx.globalCompositeOperation = 'destination-out';
  const join = ctx.createLinearGradient(0, -h - 20, 0, -h + 34); join.addColorStop(0, 'rgba(0,0,0,1)'); join.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = join; ctx.fillRect(-52, -h - 22, w + 104, 58);
  ctx.restore();
  for (let i = 0; i < w / 130; i++) { const x = 20 + r() * (w - 40); glow(ctx, x, 1, 12, K.level.cave ? K.level.cave.glow : '#9fe0d0', 0.4); }
}

// ---- the Foundry ---------------------------------------------------------------------------------------------------------------------

/** How long one plate of a belt is. They come round again and again. */
export const PLATE = 36;

/** What a belt runs on: two drums, and iron down the side. From x = 0 to `w`, the belt itself on y = 0. */
export function beltBed(ctx, K, w) {
  const C = K.pal;
  paint(ctx, K, rrect(4, 3, w - 8, 14, 2), {
    col: CAST, box: [4, 3, w - 4, 17], kind: 'cyl', axis: 'x', tex: MAT.iron, texUnit: 1.4, gloss: 0.4, ao: 0.5,
    detail: (c) => { c.fillStyle = rgba('#0f1516', 0.7); for (let x = 26; x < w - 18; x += 22) { c.beginPath(); c.arc(x, 10.5, 4.4, 0, TAU); c.fill(); } },
  });
  for (let x = 26; x < w - 18; x += 22) paint(ctx, K, ellipse(x, 10.5, 3.2, 3.2), { col: C.tin, box: [x - 3.2, 7.3, x + 3.2, 13.7], kind: 'ball', gloss: 0.9, ao: 0.3, rim: false, cast: false });
  for (const x of [7, w - 7]) paint(ctx, K, ellipse(x, 9, 9.4, 9.4), { col: C.brass, box: [x - 9.4, -0.4, x + 9.4, 18.4], kind: 'ball', tex: MAT.tin, gloss: 0.9, ao: 0.5, detail: (c) => { c.fillStyle = C.ironDark; c.beginPath(); c.arc(x, 9, 2.6, 0, TAU); c.fill(); } });
}

/** One plate of it, going to the right: an arrow, so that nobody can say that they had not been told. */
export function beltPlate(ctx, K) {
  const C = K.pal;
  paint(ctx, K, rrect(0.8, -3.4, PLATE - 1.6, 7, 1.2), { col: mix(C.leather, C.leatherDark, 0.4), box: [0, -3.4, PLATE, 3.6], kind: 'cyl', axis: 'x', tex: MAT.leather, ao: 0.4, light: 1.2 });
  ctx.fillStyle = hour(K, '#e8b84a');
  for (const x of [9, 19]) { ctx.beginPath(); ctx.moveTo(x, -2.4); ctx.lineTo(x + 3.4, -2.4); ctx.lineTo(x + 8.4, 0.2); ctx.lineTo(x + 3.4, 2.8); ctx.lineTo(x, 2.8); ctx.lineTo(x + 5, 0.2); ctx.closePath(); ctx.fill(); }
}

/** What a press comes down on, let into the floor: striped, for those who can take a hint. `w` across, its top on y = 0. */
export function anvil(ctx, K, w) {
  paint(ctx, K, rrect(-w / 2 - 6, -2, w + 12, 11, 1.6), {
    col: '#d9a53a', box: [-w / 2 - 6, -2, w / 2 + 6, 9], kind: 'cyl', axis: 'x', tex: MAT.iron, texUnit: 1.2, gloss: 0.5, ao: 0.5,
    detail: (c) => { c.fillStyle = '#231f24'; for (let x = -w / 2 - 14; x < w / 2 + 10; x += 20) { c.beginPath(); c.moveTo(x, 10); c.lineTo(x + 10, 10); c.lineTo(x + 20, -3); c.lineTo(x + 10, -3); c.closePath(); c.fill(); } c.globalAlpha = 0.6; c.fillStyle = pattern(c, 'grime', 0.4, 3, 7); c.fillRect(-w, -4, w * 2, 16); },
  });
}

/** How tall the head of a press is, and how much of the rod over it is painted. */
export const HEAD = 88;
export const ROD = 620;

/** A press, `w` across, the face of it on y = 0, with the rod that drives it. It inspects things. */
export function press(ctx, K, w) {
  const C = K.pal;
  paint(ctx, K, rrect(-13, -HEAD - ROD, 26, ROD + 6, 1), {
    col: C.iron, box: [-13, -HEAD - ROD, 13, -HEAD + 6], kind: 'cyl', axis: 'y', tex: MAT.iron, texUnit: 1.4, gloss: 0.8, ao: 0.5, light: 1.1,
    detail: (c) => { c.fillStyle = rgba('#12161a', 0.65); for (let y = -HEAD - ROD; y < -HEAD; y += 12) c.fillRect(3, y, 11, 6); },
  });
  paint(ctx, K, poly([[-w * 0.3, -HEAD + 2], [-19, -HEAD - 17], [19, -HEAD - 17], [w * 0.3, -HEAD + 2]]), { col: C.brass, box: [-w * 0.3, -HEAD - 17, w * 0.3, -HEAD + 2], kind: 'cyl', axis: 'y', tex: MAT.tin, gloss: 0.9, ao: 0.5 });
  paint(ctx, K, rrect(-w / 2, -HEAD, w, HEAD - 12, 4), {
    col: CAST, box: [-w / 2, -HEAD, w / 2, -12], kind: 'soft', tex: MAT.iron, texUnit: 1.6, gloss: 0.6, ao: 0.6, light: 1.2,
    detail: (c) => { c.globalAlpha = 0.7; c.fillStyle = pattern(c, 'rust', 0.4, 5, 5); c.fillRect(-w / 2, -HEAD, w, HEAD); c.globalAlpha = 1; c.strokeStyle = rgba('#0f1516', 0.6); c.lineWidth = 2; c.strokeRect(-w / 2 + 9, -HEAD + 9, w - 18, HEAD - 30); },
  });
  paint(ctx, K, rrect(-w * 0.36, -HEAD + 24, w * 0.72, 27, 2), {
    col: C.brass, box: [-w * 0.36, -HEAD + 24, w * 0.36, -HEAD + 51], kind: 'flat', face: [-0.2, -0.4], tex: MAT.tin, gloss: 0.8, ao: 0.4, light: 1.2,
    detail: (c) => { c.font = `900 11.5px ${FONT}`; c.textAlign = 'center'; c.fillStyle = 'rgba(255,240,190,0.7)'; c.fillText('INSPECTED', 0, -HEAD + 42.4); c.fillStyle = '#3a2410'; c.fillText('INSPECTED', 0, -HEAD + 41.6); },
  });
  for (const x of [-w / 2 + 7, w / 2 - 7]) for (const y of [-HEAD + 7, -22]) { ctx.fillStyle = hour(K, lighten(C.iron, 0.2)); ctx.beginPath(); ctx.arc(x, y, 2.4, 0, TAU); ctx.fill(); }
  paint(ctx, K, rrect(-w / 2 - 3, -14, w + 6, 14, 1.6), { col: darken(C.iron, 0.1), box: [-w / 2 - 3, -14, w / 2 + 3, 0], kind: 'cyl', axis: 'x', tex: MAT.iron, gloss: 1, ao: 0.5, light: 1.3 });
}

// ---- the siege -----------------------------------------------------------------------------------------------------------------------

/** Where a sling's arm turns: so far along from the middle of its seat, and so far up. */
export const PIVOT = Object.freeze([78, -34]);

/** What it all stands on, for one that throws to the right: a frame, and a board, painted for whoever cannot tell which way it points. */
export function slingFrame(ctx, K, dir) {
  const C = K.pal;
  const [px, py] = PIVOT;
  const beam = (x0, y0, x1, y1, w) => { const a = Math.atan2(y1 - y0, x1 - x0); const len = Math.hypot(x1 - x0, y1 - y0); ctx.save(); ctx.translate(x0, y0); ctx.rotate(a); paint(ctx, K, rrect(0, -w / 2, len, w, 1.4), { col: C.woodOld, box: [0, -w / 2, len, w / 2], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, tx: x0, ao: 0.5 }); ctx.restore(); };
  beam(px - 30, 0, px + 34, 0, 8);
  beam(px - 24, 0, px + 1, py - 4, 7); beam(px + 28, 0, px - 1, py - 4, 7);
  ctx.save(); ctx.translate(-60, 2); // the board
  paint(ctx, K, rrect(-2, -56, 4, 58, 1), { col: C.woodOld, box: [-2, -56, 2, 2], kind: 'cyl', axis: 'y', tex: MAT.wood, ao: 0.5 });
  paint(ctx, K, poly([[-20, -66], [16, -67], [29, -55], [16, -43], [-20, -44]]), {
    col: '#a8493a', box: [-20, -67, 29, -43], kind: 'flat', face: [-0.3, -0.3], tex: MAT.woodAcross, ao: 0.5, light: 1.1,
    detail: (c) => { c.font = `900 11.5px ${FONT}`; c.textAlign = 'center'; c.fillStyle = '#f6ead0'; write(c, dir > 0 ? 'OVER' : 'BACK', 0, -51); },
  });
  ctx.restore();
}

/** Its arm, turning about (0, 0) and lying as it does when it is loaded: the seat out at the far end, a crate of something heavy at the near. */
export function slingArm(ctx, K) {
  const C = K.pal;
  const [px, py] = PIVOT;
  const a = Math.atan2(-py, -px); // along the arm, down to the seat
  const len = Math.hypot(px, py);
  ctx.save();
  ctx.rotate(a);
  paint(ctx, K, rrect(-34, -4, len + 26, 8, 2), { col: C.wood, box: [-34, -4, len - 8, 4], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, texUnit: 1.2, ao: 0.5, light: 1.15 });
  for (const x of [14, 40, 64]) paint(ctx, K, rrect(x, -5, 5, 10, 1), { col: C.linen, box: [x, -5, x + 5, 5], kind: 'cyl', axis: 'y', tex: MAT.linen, ao: 0.5 });
  ctx.restore();
  const [sx, sy] = [-px, -py]; // the seat: a laundry basket's worth of leather, level with the ground
  paint(ctx, K, spline([[sx - 34, sy - 3, 0.2], [sx + 32, sy - 3, 0.2], [sx + 24, sy + 6], [sx - 26, sy + 6]], true, 0.5), { col: C.leather, box: [sx - 34, sy - 3, sx + 32, sy + 6], kind: 'cyl', axis: 'x', tex: MAT.leather, ao: 0.6, light: 1.2, detail: (c) => { c.strokeStyle = rgba('#f0dcae', 0.6); c.lineWidth = 0.9; c.setLineDash([3, 2.4]); c.beginPath(); c.moveTo(sx - 28, sy); c.lineTo(sx + 26, sy); c.stroke(); } });
  const [bx, by] = [-Math.cos(a) * 38, -Math.sin(a) * 38]; // and what brings it up
  paint(ctx, K, rrect(bx - 14, by - 9, 30, 25, 2), { col: C.woodDark, box: [bx - 14, by - 9, bx + 16, by + 16], kind: 'soft', tex: MAT.woodAcross, ao: 0.6, light: 1.15, detail: (c) => { c.strokeStyle = rgba(K.light.shadowCol, 0.7); c.lineWidth = 1; for (const y of [by - 1, by + 7]) { c.beginPath(); c.moveTo(bx - 14, y); c.lineTo(bx + 16, y); c.stroke(); } } });
  for (const [x, y, s] of [[bx - 6, by - 12, 6], [bx + 5, by - 13, 7]]) paint(ctx, K, ellipse(x, y, s, s * 0.86), { col: C.stone, box: [x - s, y - s, x + s, y + s], kind: 'ball', tex: MAT.stone, ao: 0.5 });
  paint(ctx, K, ellipse(0, 0, 6, 6), { col: C.iron, box: [-6, -6, 6, 6], kind: 'ball', tex: MAT.iron, gloss: 0.7, ao: 0.5 });
}
