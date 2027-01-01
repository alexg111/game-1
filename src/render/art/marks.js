// What goes over one of the dead, or round it, once it is painted: the light of a status (veil), an elite's dress and
// what it carries, the ice block, the earth it climbs out of, the champion's shaft of light, and the small clean pieces
// of interface over its head. Everything here is baked; enemies.js decides when to draw it.

import { ELITE_COLOR } from '../palette.js';
import { finish, makeCanvas } from '../sprites.js';
import { darken, lighten, mix, rgba } from './color.js';
import { ellipse, fold, glow, paint, poly, spline, strand } from './paint.js';
import { frame } from './parts.js';
import { rng } from './rand.js';
import { MAT, pattern } from './tex.js';

const INK = '#231a22';
const CREAM = '#fdf2d4';
const TAU = Math.PI * 2;

// ---- the light of a status -------------------------------------------------------------------------------------

/** Only the edges of a sprite that look toward (-dx, -dy), in one colour: light caught along them, or snow lying on them. */
function edges(s, w, h, dx, dy, col) {
  const img = makeCanvas(w, h);
  const c = img.getContext('2d');
  c.drawImage(s.img, 0, 0, w, h);
  c.globalCompositeOperation = 'destination-out';
  c.drawImage(s.img, dx, dy, w, h);
  c.globalCompositeOperation = 'source-in';
  c.fillStyle = col;
  c.fillRect(0, 0, w, h);
  return img;
}
function wash(c, w, h, stops) {
  const g = c.createLinearGradient(0, h, 0, 0); // from the ground up
  for (const [t, col] of stops) g.addColorStop(t, col);
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
}

// each paints freely over the whole of a w x h sheet, `px` pixels to a world px; it is cut to the figure afterwards
const VEILS = {
  flash(c, s, w, h) { c.fillStyle = 'rgba(255, 253, 244, 0.93)'; c.fillRect(0, 0, w, h); },
  frost(c, s, w, h, px) { // a cold wash, rime on everything that faces up, and a little of it blown on
    wash(c, w, h, [[0, 'rgba(120, 178, 226, 0.5)'], [1, 'rgba(178, 218, 246, 0.42)']]);
    const r = rng(41);
    c.fillStyle = 'rgba(244, 251, 255, 0.8)';
    for (let i = (w * h) / (px * px * 26); i > 0; i--) { const d = (0.35 + r() * 0.5) * px; c.fillRect(r() * w, r() * h, d, d); }
    c.drawImage(edges(s, w, h, 0.3 * px, 2.6 * px, 'rgba(232, 246, 255, 0.55)'), 0, 0);
    c.drawImage(edges(s, w, h, 0, 1.3 * px, '#fbfeff'), 0, 0);
  },
  burn(c, s, w, h, px) { // lit from below, and hot along the lower edges
    wash(c, w, h, [[0, 'rgba(255, 96, 14, 0.62)'], [0.35, 'rgba(244, 84, 12, 0.3)'], [0.75, 'rgba(190, 60, 20, 0.1)'], [1, 'rgba(150, 50, 24, 0.05)']]);
    c.drawImage(edges(s, w, h, -0.6 * px, -1.4 * px, 'rgba(255, 214, 122, 0.95)'), 0, 0);
  },
  blight(c, s, w, h, px) { // a sickly light, worst in patches
    wash(c, w, h, [[0, 'rgba(78, 130, 24, 0.38)'], [1, 'rgba(110, 158, 44, 0.16)']]);
    const r = rng(67);
    for (let i = (w * h) / (px * px * 190); i > 0; i--) glow(c, r() * w, r() * h, (4 + r() * 6) * px, i & 1 ? '#b9e24e' : '#355c18', 0.55, 'source-over');
    c.drawImage(edges(s, w, h, 1.2 * px, 1.0 * px, 'rgba(214, 246, 120, 0.6)'), 0, 0);
  },
  shock(c, s, w, h, px) { // seen by its own lightning: both edges at once
    wash(c, w, h, [[0, 'rgba(120, 150, 255, 0.2)'], [1, 'rgba(160, 190, 255, 0.34)']]);
    c.drawImage(edges(s, w, h, 1.7 * px, 0.4 * px, 'rgba(255, 250, 200, 0.95)'), 0, 0);
    c.drawImage(edges(s, w, h, -1.7 * px, 0.4 * px, 'rgba(214, 228, 255, 0.9)'), 0, 0);
  },
  tell(c, s, w, h, px) { // red light, from the front and below: he has made up his mind
    wash(c, w, h, [[0, 'rgba(204, 30, 16, 0.5)'], [0.5, 'rgba(214, 38, 20, 0.2)'], [1, 'rgba(226, 60, 30, 0.08)']]);
    c.drawImage(edges(s, w, h, 2.2 * px, -1.2 * px, 'rgba(255, 84, 48, 0.8)'), 0, 0);
    c.drawImage(edges(s, w, h, -2.2 * px, -1.2 * px, 'rgba(255, 84, 48, 0.8)'), 0, 0);
  },
};

/**
 * A status, as light on one baked figure: laid over it, the painting still shows through. Made on first use and kept
 * with the sprite; a large one is made at half its resolution, and so is the flash, which nobody sees for long.
 */
export function veil(s, kind) {
  const kept = s.veils || (s.veils = {});
  if (kept[kind]) return kept[kind];
  const q = kind === 'flash' || s.w * s.h > 24000 ? 0.5 : 1;
  const w = Math.ceil(s.w * q);
  const h = Math.ceil(s.h * q);
  const img = makeCanvas(w, h);
  const c = img.getContext('2d');
  VEILS[kind](c, s, w, h, s.dens * q);
  c.globalCompositeOperation = 'destination-in';
  c.drawImage(s.img, 0, 0, s.w * q, s.h * q);
  return (kept[kind] = { img: finish(img), ox: s.ox * q, oy: s.oy * q, w, h, up: 1 / q });
}

// ---- elites ----------------------------------------------------------------------------------------------------

/** A kite shield about 22 x 34 units, centred on (0, 0): planks, flaking paint, a goose, and an arrow it has already stopped. */
function kiteShield(ctx, K) {
  const C = K.pal;
  const P = spline([[-9.6, -13.4, 0.25], [-5, -16.4], [0, -17.2], [5, -16.4], [9.6, -13.4, 0.25], [10, -5], [6.6, 7.4], [0, 17.4, 0.25], [-6.6, 7.4], [-10, -5]], true, 0.6);
  const box = [-10.2, -17.4, 10.2, 17.5];
  const blue = '#4f86b8';
  paint(ctx, K, P, {
    col: blue, box, kind: 'cyl', axis: 'y', tex: MAT.wood, ao: 0.5, light: 1.25, castK: 1.4,
    detail: (c) => {
      // the goose, in what whitewash there was
      c.fillStyle = rgba('#efe9d6', 0.94);
      c.fill(spline([[-6.4, -8.6, 0.2], [-4.0, -10.2], [-2.2, -8.8], [-1.8, -5.0], [-1.6, -1.6], [2.4, -2.2], [6.8, -4.4, 0.2], [5.8, 1.0], [2.0, 4.2], [-2.0, 3.8], [-4.4, 0.6], [-4.2, -4.2], [-4.4, -7.8]], true, 0.55));
      c.strokeStyle = rgba('#e0a33c', 0.95); c.lineWidth = 0.9; c.lineCap = 'round'; c.beginPath(); c.moveTo(-6.2, -8.6); c.lineTo(-7.9, -8.1); c.moveTo(-0.8, 4); c.lineTo(-1.2, 7.4); c.lineTo(-2.8, 7.8); c.moveTo(1.4, 4); c.lineTo(1.6, 7); c.lineTo(0.2, 7.6); c.stroke();
      c.fillStyle = INK; c.beginPath(); c.arc(-4.2, -8.8, 0.42, 0, TAU); c.fill();
      // paint gone to the bare wood, in chips; the joints between the planks
      c.fillStyle = C.wood;
      const r = rng(12);
      for (let i = 0; i < 13; i++) { const x = -9 + r() * 18; const y = -16 + r() * 30; c.fill(ellipse(x, y, 0.5 + r() * 1.5, 0.4 + r() * 0.9, r() * 3)); }
      for (const x of [-4.9, 0.4, 5.2]) fold(c, K, [[x, -18], [x + 0.2, 0], [x, 18]], 0.5, 0.6);
      c.globalAlpha = 0.7; c.fillStyle = pattern(c, 'grime', 0.14, 4, 1); c.fillRect(-11, -4, 22, 22); c.globalAlpha = 1;
      // the iron round the edge, dented, rusting
      c.strokeStyle = C.iron; c.lineWidth = 3.8; c.stroke(P);
      c.save(); c.globalAlpha = 0.85; c.strokeStyle = pattern(c, 'rust', 0.11, 2, 6); c.lineWidth = 3.8; c.stroke(P); c.restore();
      c.fillStyle = lighten(C.iron, 0.3); for (const [x, y] of [[-8.6, -11], [8.6, -11], [-8.8, -3], [8.8, -3], [-6, 6.8], [6, 6.8], [0, -16], [0, 14.6]]) { c.beginPath(); c.arc(x, y, 0.55, 0, TAU); c.fill(); }
    },
  });
  frame(ctx, [4.4, -7.2], 24, () => { // somebody's arrow, up to the wood
    const A = new Path2D(); A.moveTo(0, 0); A.lineTo(0, -9.6);
    strand(ctx, K, A, C.wood, 0.95, { dark: C.woodDark });
    ctx.fillStyle = mix(C.woolRed, K.light.amb || '#ffffff', K.light.amb ? 0.3 : 0.1);
    ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(-1.7, -7.6); ctx.lineTo(-1.7, -11); ctx.lineTo(0, -9.8); ctx.lineTo(1.7, -11); ctx.lineTo(1.7, -7.6); ctx.closePath(); ctx.fill();
  });
}

/** A round flask on a strap, about 11 units across, with somebody else's good health in it. */
function flask(ctx, K) {
  const C = K.pal;
  const S = new Path2D(); S.moveTo(9, -19); S.quadraticCurveTo(-1, -15, -0.4, -7);
  strand(ctx, K, S, C.leather, 1.1, { dark: C.leatherDark });
  const neck = poly([[-1.5, -9.4], [1.5, -9.4], [1.9, -4.4], [-1.9, -4.4]]);
  paint(ctx, K, neck, { col: '#b9cdc4', box: [-1.9, -9.4, 1.9, -4.4], kind: 'cyl', axis: 'y', gloss: 1, ao: 0.4 });
  const cork = poly([[-1.6, -11.6], [1.6, -11.6], [1.3, -8.8], [-1.3, -8.8]]);
  paint(ctx, K, cork, { col: '#b98d5c', box: [-1.6, -11.6, 1.6, -8.8], kind: 'cyl', axis: 'y', tex: MAT.leather, ao: 0.5 });
  const P = ellipse(0, 0.6, 5.9, 5.6);
  glow(ctx, 0, 1, 13, '#ff4a5c', 0.5, 'source-over');
  paint(ctx, K, P, {
    col: '#8fa8a0', box: [-5.9, -5, 5.9, 6.2], kind: 'ball', ao: 0.6, shade: 0.5, light: 1.2,
    over: (c) => {
      const g = c.createRadialGradient(-0.6, 2.6, 0.4, 0, 1.6, 6.6); g.addColorStop(0, '#ff9a8c'); g.addColorStop(0.45, '#e2324a'); g.addColorStop(1, '#8c1030');
      c.fillStyle = g; c.beginPath(); c.moveTo(-6, -1.6); c.quadraticCurveTo(-2.6, -0.6, 0.4, -1.5); c.quadraticCurveTo(3.4, -2.3, 6, -1.3); c.lineTo(6, 7); c.lineTo(-6, 7); c.closePath(); c.fill();
      c.fillStyle = 'rgba(255, 224, 214, 0.75)'; for (const [x, y, r] of [[1.9, 1.2, 0.6], [2.8, 3.2, 0.42], [-0.6, 3.6, 0.5]]) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
      c.strokeStyle = 'rgba(255, 255, 255, 0.85)'; c.lineWidth = 0.9; c.lineCap = 'round'; c.beginPath(); c.arc(0, 0.6, 4.3, 3.4, 4.3); c.stroke();
    },
  });
}

/** Cracks wandering over a figure w wide each side of the middle and h high: a few long ones that fork, not a net. */
function cracks(w, h, seed) {
  const r = rng(seed);
  const P = new Path2D();
  const step = Math.max(3, w * 0.2);
  const run = (x, y, a, n) => {
    P.moveTo(x, y);
    for (let i = 0; i < n; i++) {
      const turn = a + (r() - 0.5) * 1.9; // jagged, but it keeps going the way it was going
      x += Math.cos(turn) * step; y += Math.sin(turn) * step;
      P.lineTo(x, y);
      if (i === 1 && n > 3) { run(x, y, a + (r() < 0.5 ? 0.9 : -0.9), n - 3); P.moveTo(x, y); }
    }
  };
  const rowsOf = Math.round(h / (step * 3.4));
  for (let i = 0; i < rowsOf; i++) { const y = -h * (0.06 + (0.9 * (i + 0.5)) / rowsOf); run((i & 1 ? 0.75 : -0.75) * w, y, i & 1 ? Math.PI * 0.94 : 0.2, 6); }
  return P;
}

const flat = (s, col, k = 1) => { // the figure in one colour, for what stands behind it
  const img = makeCanvas(s.w, s.h);
  const c = img.getContext('2d');
  c.drawImage(s.img, 0, 0);
  c.globalCompositeOperation = 'source-atop';
  c.globalAlpha = k;
  c.fillStyle = col;
  c.fillRect(0, 0, s.w, s.h);
  return img;
};

/**
 * An elite, made from the plain figure `s`, or from one that has been dressed for its other modifier: a soft glow of its colour round it, and something that would be there without
 * the glow. Shielded: a kite shield, until it breaks. Molten: cracks with fire in them. Splitting: it is two of them,
 * stapled together. Hasted: it is somewhere else already. Leeching: a flask. `spent`: a shield that has gone.
 * @param {object} art the figure's entry in ENEMY_ART: w, h, and gear, where it holds things: [x, y, size]
 */
export function dress(s, mod, spent, art, K, right) {
  const d = s.dens;
  const col = ELITE_COLOR[mod];
  const big = Math.max(1, art.w / 26);
  const p = Math.ceil(7 * d * Math.min(big, 1.5)) + 1;
  const lag = mod === 'hasted' ? Math.ceil(13 * big * d) : mod === 'splitting' ? Math.ceil(6 * big * d) : 0;
  const holds = art.gear && ((mod === 'shielded' && !spent) || mod === 'leeching');
  const [gx, gy, gk] = art.gear || [0, 0, 0];
  const side = right ? -gx : gx;
  // room for the glow, for what trails behind, and for what it holds
  const at = Math.max(p + lag, holds ? Math.ceil((16 * gk - side) * d) - s.ox : 0);
  const over = Math.max(p + lag, holds ? Math.ceil((16 * gk + side) * d) - (s.w - s.ox) : 0);
  const img = makeCanvas(at + s.w + over, s.h + 2 * p);
  const c = img.getContext('2d');
  // the skin: the figure with whatever is wrong with it painted on
  let skin = s.img;
  if (mod === 'molten' || mod === 'splitting') {
    skin = makeCanvas(s.w, s.h);
    const k = skin.getContext('2d');
    k.drawImage(s.img, 0, 0);
    k.setTransform(d, 0, 0, d, s.ox, s.oy);
    k.lineJoin = 'round';
    k.lineCap = 'round';
    if (mod === 'molten') {
      const P = cracks(art.w, art.h, 5);
      k.globalCompositeOperation = 'source-atop';
      k.fillStyle = 'rgba(38, 14, 10, 0.5)'; k.fillRect(-s.ox / d, -s.oy / d, s.w / d, s.h / d); // charred between them
      glow(k, 0, -art.h * 0.5, art.h * 0.56, '#ff5a14', 0.62, 'source-atop'); // the fire is inside
      k.strokeStyle = 'rgba(255, 92, 20, 0.5)'; k.lineWidth = 3 * Math.sqrt(big); k.stroke(P);
      k.strokeStyle = 'rgba(255, 130, 40, 0.9)'; k.lineWidth = 1.7 * Math.sqrt(big); k.stroke(P);
      k.strokeStyle = '#ffe9a0'; k.lineWidth = 0.8 * Math.sqrt(big); k.stroke(P);
    } else { // down the middle, jagged, and closed with staples
      const r = rng(9);
      const pts = [];
      for (let i = 0; i <= 11; i++) pts.push([(i % 2 ? 1 : -1) * (0.05 + r() * 0.1) * art.w + (right ? 1 : -1) * art.w * 0.08, -art.h * (1.02 - i * 0.075)]);
      const P = poly(pts, false);
      k.globalCompositeOperation = 'source-atop';
      k.strokeStyle = 'rgba(140, 74, 224, 0.6)'; k.lineWidth = 4.4 * big; k.stroke(P);
      k.strokeStyle = '#ecdcff'; k.lineWidth = 1.1 * big; k.stroke(P);
      k.strokeStyle = mix(K.pal.ironDark, INK, 0.35); k.lineWidth = 1.5 * big; k.beginPath();
      for (let i = 1; i < pts.length - 1; i += 2) { const y = (pts[i][1] + pts[i + 1][1]) / 2; k.moveTo(pts[i][0] - 4.4 * big, y - big); k.lineTo(pts[i][0] + 3.4 * big, y + big * 0.4); }
      k.stroke();
    }
  }
  if (mod === 'splitting') { // two of it, not quite in the same place
    const ghost = flat(s, col, 0.62);
    c.globalAlpha = 0.5;
    c.drawImage(ghost, at - lag, p); c.drawImage(ghost, at + lag, p);
  } else if (mod === 'hasted') { // where it has just been
    const ghost = flat(s, col, 0.7);
    for (let i = 4; i > 0; i--) { c.globalAlpha = 0.36 - i * 0.065; c.drawImage(ghost, at + ((right ? -1 : 1) * i * lag) / 4, p); }
  }
  c.globalAlpha = spent ? 0.5 : 1;
  for (const [blur, a, n] of [[7, 0.95, 2], [2.2, 1, 1]]) { // the glow: the figure's own shadow, in its colour
    c.shadowColor = rgba(col, a);
    c.shadowBlur = blur * d * Math.min(big, 1.5);
    c.shadowOffsetX = 30000;
    for (let i = 0; i < n; i++) c.drawImage(s.img, at - 30000, p);
  }
  c.shadowColor = 'transparent';
  c.shadowOffsetX = 0;
  c.globalAlpha = 1;
  c.drawImage(skin, at, p);
  if (holds) {
    c.setTransform(right ? -d : d, 0, 0, d, at + s.ox, p + s.oy);
    c.translate(gx, gy);
    c.scale(gk, gk);
    if (mod === 'shielded') { c.rotate(-0.07); kiteShield(c, K); } else flask(c, K);
  }
  return { ox: at + s.ox, oy: p + s.oy, w: img.width, h: img.height, img: finish(img), dens: d, up: s.up, plain: s.plain };
}

/** What a hasted one is running from: a wasp, about 11 px long, facing left; v: which way its wings are. */
export const wasp = (g, v) => g.sprite(`ov|wasp${v}`, -10, -9, 10, 7, (c) => {
  c.scale(1.35, 1.35);
  glow(c, 1, 0, 6, '#ffd84a', 0.55, 'source-over');
  c.fillStyle = 'rgba(236, 244, 250, 0.72)';
  c.fill(ellipse(v ? 0.6 : 1.6, v ? -3.6 : -2.2, 3.4, 1.5, v ? -1.1 : -0.25)); c.fill(ellipse(v ? -0.6 : 0.2, v ? -3.4 : -2.4, 2.8, 1.3, v ? -1.5 : -0.5));
  const P = spline([[-1.4, -1.0], [1.4, -1.5], [4.4, 0.2], [5.4, 1.6, 0.2], [2.6, 1.6], [-0.6, 1.2]], true, 0.6);
  c.fillStyle = '#f2b92c'; c.fill(P);
  c.save(); c.clip(P); c.strokeStyle = '#241a16'; c.lineWidth = 1; c.beginPath(); for (const x of [0.6, 2.4, 4.1]) { c.moveTo(x, -2); c.lineTo(x + 0.4, 3); } c.stroke(); c.restore();
  c.fillStyle = '#2a1e18'; c.fill(ellipse(-2.0, 0, 1.5, 1.35));
  c.fillStyle = 'rgba(255, 240, 190, 0.7)'; c.fillRect(0.2, -1.1, 2, 0.5);
});

/** A tick, in red ink, over the head of whoever has just been read out. */
export const tick = (g) => g.sprite('ov|tick', -12, -12, 13, 11, (c) => {
  c.lineCap = 'round'; c.lineJoin = 'round';
  const P = new Path2D(); P.moveTo(-6.4, 0.4); P.lineTo(-2, 5.4); P.quadraticCurveTo(1.6, -3, 8, -7.4);
  for (const [w, col] of [[7, 'rgba(35, 26, 34, 0.7)'], [5.4, '#fdf2d4'], [2.8, '#c9432f']]) { c.lineWidth = w; c.strokeStyle = col; c.stroke(P); }
});

/** A mote of light: embers, dust in the sun, and what a flask draws in. */
export const mote = (g, col, name) => g.sprite(`ov|mote${name}`, -5, -5, 5, 5, (c) => {
  glow(c, 0, 0, 5, col, 0.8, 'source-over');
  c.fillStyle = lighten(col, 0.6); c.beginPath(); c.arc(0, 0, 1.05, 0, TAU); c.fill();
});

/** A soft pool of light, r units across at zoom 1: behind a lantern, or under a champion. */
export const aura = (g, col, name) => g.sprite(`ov|aura${name}`, -40, -40, 40, 40, (c) => glow(c, 0, 0, 40, col, 0.9, 'source-over'));

// ---- ice, earth, and the light on a champion ---------------------------------------------------------------------

/** A block of ice round a figure w each side of the middle and h high, standing on (0, 0). */
export function ice(c, kit, w, h) {
  const r = rng(Math.round(w * 7 + h));
  const air = kit.K.light.amb;
  const white = air ? mix('#ffffff', air, 0.45) : '#ffffff';
  const blue = air ? mix('#9fd0ee', air, 0.6) : '#a5d6f0';
  const deep = air ? '#4c6ba6' : '#5b9cc6';
  const n = (k) => (r() - 0.5) * k * w;
  const T = -h;
  // a rough block: a front face, a side it turns away to, and a top with a lip of snow
  const front = [[-w + n(0.1), 2], [-w * 1.04 + n(0.1), T * 0.55], [-w * 0.9, T * 0.94], [-w * 0.32, T * 1.0 + n(0.06)], [w * 0.52, T * 0.96], [w * 0.56 + n(0.08), T * 0.5], [w * 0.6, 3]];
  const side = [[w * 0.52, T * 0.96], [w * 0.92, T * 0.86], [w * 1.04 + n(0.06), T * 0.42], [w * 0.98, 0], [w * 0.6, 3], [w * 0.56, T * 0.5]];
  const F = poly(front);
  const S = poly(side);
  const g = c.createLinearGradient(-w, T, w * 0.6, 0);
  g.addColorStop(0, rgba(white, 0.62)); g.addColorStop(0.3, rgba(blue, 0.34)); g.addColorStop(0.7, rgba(blue, 0.3)); g.addColorStop(1, rgba(deep, 0.5));
  c.fillStyle = g; c.fill(F);
  c.fillStyle = rgba(deep, 0.52); c.fill(S);
  c.save(); // what is frozen into it: planes of light, cracks, air
  const all = new Path2D(); all.addPath(F); all.addPath(S);
  c.clip(all);
  c.lineCap = 'round';
  for (let i = 0; i < 4; i++) { const y = T * (0.15 + i * 0.22); c.fillStyle = rgba(white, 0.1 + 0.08 * (i & 1)); c.beginPath(); c.moveTo(-w * 1.1, y); c.lineTo(-w * 0.1, y - h * 0.17); c.lineTo(w * 0.6, y - h * 0.06); c.lineTo(w * 0.6, y + h * 0.02); c.lineTo(-w * 0.2, y - h * 0.09); c.lineTo(-w * 1.1, y + h * 0.1); c.fill(); }
  c.strokeStyle = rgba(white, 0.8);
  for (const [x, y, a] of [[-w * 0.62, T * 0.2, -1.1], [w * 0.24, T * 0.78, 1.9], [w * 0.8, T * 0.24, -1.9]]) {
    c.lineWidth = 0.9; c.beginPath(); let px = x; let py = y; c.moveTo(px, py);
    for (let i = 0; i < 4; i++) { px += Math.cos(a + (r() - 0.5) * 1.4) * w * 0.24; py += Math.sin(a + (r() - 0.5) * 1.4) * w * 0.24; c.lineTo(px, py); if (i === 1) { c.lineTo(px + n(0.4), py + n(0.4)); c.moveTo(px, py); } }
    c.stroke();
  }
  c.fillStyle = rgba(white, 0.6); for (let i = 0; i < 14; i++) { c.beginPath(); c.arc(n(1.7), T * r(), 0.4 + r() * 0.8, 0, TAU); c.fill(); }
  const fog = c.createLinearGradient(0, 4, 0, T * 0.24); fog.addColorStop(0, rgba(white, 0.75)); fog.addColorStop(1, rgba(white, 0)); c.fillStyle = fog; c.fillRect(-w * 1.2, T * 0.24, w * 2.4, -T * 0.24 + 4);
  c.restore();
  c.lineJoin = 'round'; // the arrises, which is where ice is bright
  c.strokeStyle = rgba(white, 0.95); c.lineWidth = 1.3; c.beginPath(); c.moveTo(...front[1]); for (const q of [front[2], front[3], front[4]]) c.lineTo(...q); c.lineTo(...front[5]); c.lineTo(...front[6]); c.stroke();
  c.strokeStyle = rgba(white, 0.5); c.lineWidth = 0.9; c.beginPath(); c.moveTo(...front[1]); c.lineTo(...front[0]); c.moveTo(...side[0]); for (const q of [side[1], side[2], side[3]]) c.lineTo(...q); c.stroke();
  const snow = spline([[-w * 0.95, T * 0.92], [-w * 0.6, T * 1.0], [-w * 0.2, T * 1.035], [w * 0.3, T * 1.0], [w * 0.62, T * 0.985], [w * 0.95, T * 0.86], [w * 0.7, T * 0.92], [w * 0.2, T * 0.955], [-w * 0.35, T * 0.97]], true, 0.6);
  c.fillStyle = white; c.fill(snow);
}

/** Turned earth where one of them is coming up: a low torn heap about 40 wide on (0, 0), crumbs thrown out round it. */
export function earth(c, K) {
  const C = K.pal;
  const r = rng(29);
  const top = [];
  for (let i = 0; i <= 13; i++) { const t = i / 13; top.push([-21 + t * 42, 2.8 - Math.sin(t * Math.PI) ** 1.15 * (6.4 + r() * 3.6), 0.2]); }
  const heap = spline([...top, [15, 4.2, 0.3], [4, 5.4], [-8, 4.8], [-17, 4.0, 0.3]], true, 0.45);
  paint(c, K, heap, {
    col: C.soil, box: [-21, -7.4, 21, 5.4], kind: 'soft', tex: MAT.earth, texUnit: 0.5, ao: 0.7, rimK: 0.8, light: 1.3,
    detail: (d) => { // damp underneath
      const g = d.createLinearGradient(0, -5, 0, 5); g.addColorStop(0, rgba(C.soilDark, 0)); g.addColorStop(1, rgba('#1d1410', 0.7)); d.fillStyle = g; d.fillRect(-21, -7, 42, 13);
    },
  });
  for (let i = 0; i < 34; i++) { // clods along the top of it, crumbs down the front, some of them already rolled off
    const t = r() * 2 - 1;
    const x = t * 23; const high = Math.sin(((t + 1) / 2) * Math.PI) ** 1.15 * 8;
    const y = i < 14 ? 3 - high * (0.86 + r() * 0.2) : 4.6 - high * r(); const s = i < 14 ? 1.0 + r() * 1.5 : 0.35 + r() * 0.8;
    const clod = poly([[x - s, y + s * 0.3], [x - s * 0.5, y - s * 0.7], [x + s * 0.5, y - s * 0.8], [x + s, y - s * 0.05], [x + s * 0.4, y + s * 0.6]]);
    paint(c, K, clod, { col: i % 3 ? C.soil : C.soilDark, box: [x - s, y - s, x + s, y + s], kind: 'soft', tex: MAT.earth, texUnit: 0.3, ao: 0.3, rim: false, castK: 0.6 });
  }
  if (!K.level.indoors) for (const [x0, n] of [[-23, 7], [17, 7]]) { // turf, torn and thrown over
    for (let i = 0; i < n; i++) { const x = x0 + r() * 5; const col = r() < 0.5 ? C.grassDark : C.grass; const P = new Path2D(); P.moveTo(x, 4.6); P.quadraticCurveTo(x + (r() - 0.5) * 2, 3, x + (r() - 0.5) * 6, 1.6 - r() * 2.6); strand(c, K, P, K.light.amb ? mix(col, K.light.shadowCol, 0.5) : col, 0.55); }
  }
}

/**
 * Light falling on a champion, from the sun or the moon: a slanted shaft `h` tall ending in a pool about (0, 0), `w`
 * wide. Very soft, so it is baked small: draw it `up` times its size, with 'lighter'.
 */
export function shaft(g, w, h) {
  const night = g.kit.K.level.air.glow && !g.kit.K.level.indoors; // (there is no moon down there: a lamp will have to do)
  const col = night ? '#9db8f0' : '#ffd98a';
  const lean = (night ? 0.42 : -0.46) * h; // from where the light in the sky is
  const q = 0.25;
  const S = g.S * q;
  const x0 = Math.min(0, lean) - w * 1.3;
  const x1 = Math.max(0, lean) + w * 1.3;
  const img = makeCanvas((x1 - x0) * S, (h + w * 0.6) * S);
  const c = img.getContext('2d');
  c.setTransform(S, 0, 0, S, -x0 * S, h * S);
  for (const [k, a] of [[1, 0.2], [0.7, 0.15], [0.4, 0.17]]) { // a few beams, one inside the other: only their blurred shadows are drawn
    const P = poly([[lean - w * 0.46 * k, -h], [lean + w * 0.46 * k, -h], [w * 0.86 * k, 0], [-w * 0.86 * k, 0]]);
    c.save();
    c.shadowColor = rgba(col, a); c.shadowBlur = w * 0.22 * k * S; c.shadowOffsetX = 30000;
    c.translate(-30000 / S, 0);
    c.fill(P);
    c.restore();
  }
  c.globalCompositeOperation = 'destination-in'; // gone before it reaches the sky, and at the ground
  const f = c.createLinearGradient(0, -h, 0, 0);
  f.addColorStop(0, rgba(col, 0)); f.addColorStop(0.35, rgba(col, 0.6)); f.addColorStop(0.88, rgba(col, 1)); f.addColorStop(1, rgba(col, 0));
  c.fillStyle = f; c.fillRect(x0, -h, x1 - x0, h + w);
  c.globalCompositeOperation = 'source-over';
  glow(c, 0, 0, w * 1.15, col, 0.6, 'source-over', 0.2);
  return { img, ox: -x0 * S, oy: h * S, w: img.width, h: img.height, up: 1 / q };
}

// ---- the interface over their heads: small, clean, the same whatever the hour -------------------------------------

/** The empty bar: a cream frame round a dark trough. */
export const barFrame = (g, w, h) => g.sprite(`ov|bar${w}x${h}`, -w / 2 - 3, -2, w / 2 + 3, h + 5, (c) => {
  c.fillStyle = 'rgba(7, 5, 12, 0.35)'; c.beginPath(); c.roundRect(-w / 2 - 0.4, 1.2, w + 1.6, h + 0.6, h / 2); c.fill(); // it floats a little off the picture
  c.beginPath(); c.roundRect(-w / 2 + 0.6, 0.6, w - 1.2, h - 1.2, h / 2 - 0.6);
  c.fillStyle = INK; c.fill();
  c.strokeStyle = CREAM; c.lineWidth = 1.3; c.stroke();
});
/** What is in it, full: draw as much of its width as there is health. */
export const barFill = (g, w, h) => g.sprite(`ov|fill${w}x${h}`, 0, 0, w, h, (c) => {
  const f = c.createLinearGradient(0, 0, 0, h);
  f.addColorStop(0, lighten('#c9432f', 0.22)); f.addColorStop(0.5, '#c9432f'); f.addColorStop(1, darken('#c9432f', 0.24));
  c.fillStyle = f; c.beginPath(); c.roundRect(0, 0, w, h, h / 2); c.fill();
  c.fillStyle = 'rgba(255, 244, 225, 0.35)'; c.fillRect(h / 2, h * 0.2, w - h, h * 0.22);
});
/** What an old hand has at the end of its bar: stripes for long service. */
export const stripes = (g) => g.sprite('ov|stripes', -9, -9, 9, 10, (c) => {
  c.lineCap = 'round'; c.lineJoin = 'round';
  const both = () => { c.beginPath(); for (const y of [-3.6, 1.4]) { c.moveTo(-5, y); c.lineTo(0, y + 3.8); c.lineTo(5, y); } c.stroke(); };
  c.strokeStyle = INK; c.lineWidth = 5; both();
  c.strokeStyle = '#ffd76a'; c.lineWidth = 2.2; both();
});
/** The small gold crown at the end of a champion's bar. */
export const barCrown = (g) => g.sprite('ov|crown', -12, -11, 12, 9, (c) => {
  const P = poly([[-8, 5], [-8.8, -5], [-4.2, -0.8], [0, -7.4], [4.2, -0.8], [8.8, -5], [8, 5]]);
  c.lineJoin = 'round';
  c.fillStyle = 'rgba(7, 5, 12, 0.35)'; c.translate(0.6, 1.4); c.fill(P); c.translate(-0.6, -1.4);
  const f = c.createLinearGradient(-8, 0, 8, 0); f.addColorStop(0, '#ffe08a'); f.addColorStop(0.45, '#eabb3e'); f.addColorStop(1, '#b8842a');
  c.strokeStyle = INK; c.lineWidth = 2.2; c.stroke(P); c.fillStyle = f; c.fill(P);
  c.fillStyle = '#c9432f'; c.beginPath(); c.arc(0, 1.6, 1.3, 0, TAU); c.fill();
  c.strokeStyle = 'rgba(255, 250, 225, 0.8)'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(-6.6, 3.7); c.lineTo(6.6, 3.7); c.stroke();
});
/** The stud beside an elite's bar: a dark button in a cream ring, with the sign of what is special about it. */
export const eliteStud = (g, mod, spent) => g.sprite(`ov|stud${mod}${spent ? 'x' : ''}`, -11, -11, 11, 12, (c) => {
  const col = spent ? '#9a98a0' : ELITE_COLOR[mod];
  c.fillStyle = 'rgba(7, 5, 12, 0.35)'; c.beginPath(); c.arc(0.6, 1.4, 8.6, 0, TAU); c.fill();
  c.beginPath(); c.arc(0, 0, 8, 0, TAU); c.fillStyle = INK; c.fill(); c.strokeStyle = CREAM; c.lineWidth = 1.4; c.stroke();
  c.fillStyle = col; c.strokeStyle = col; c.lineWidth = 1.9; c.lineCap = 'round'; c.lineJoin = 'round';
  const line = (...pts) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); };
  if (mod === 'shielded') {
    c.fill(spline([[-4.2, -4.4, 0.2], [0, -5.2], [4.2, -4.4, 0.2], [3.8, 0.6], [0, 5.4, 0.2], [-3.8, 0.6]], true, 0.6));
    if (spent) { c.strokeStyle = INK; c.lineWidth = 1.5; line([1.4, -6], [-1.2, -1.6], [1.4, 0.8], [-0.8, 6]); } // cracked through
  } else if (mod === 'molten') c.fill(spline([[0.6, -6, 0.2], [2.2, -2.4], [4.2, 0.8], [3.2, 4.4], [0, 5.4], [-3.2, 4.4], [-4, 1], [-2.4, -1.8, 0.2], [-1.4, 0]], true, 0.6));
  else if (mod === 'splitting') { c.beginPath(); c.arc(-2.9, 0, 2.4, 0, TAU); c.arc(2.9, 0, 2.4, 0, TAU); c.fill(); } else if (mod === 'hasted') { line([-4, -3.4], [-0.8, 0], [-4, 3.4]); line([0.8, -3.4], [4, 0], [0.8, 3.4]); } else c.fill(spline([[0, -6, 0.15], [2.8, -0.8], [3.6, 2.4], [0, 5.4], [-3.6, 2.4], [-2.8, -0.8]], true, 0.6));
});
