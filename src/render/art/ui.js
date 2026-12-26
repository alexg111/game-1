// The interface, drawn on the canvas with the same painter as everything else: cream paper with a thin ink edge and
// ink lettering, cream lettering with a dark edge wherever words stand straight on the picture, dark troughs and
// sockets with a cream rim, one gold button. It is lit the same whatever the hour, so it stays clean and readable.
//
// Everything here paints once, into a sprite: (ctx, K, ...plain numbers and words), where K is any kit (g.kit.K). The
// helpers at the end take the Gfx instead and draw every frame from sprites they bake themselves: use those for
// anything that moves.

import { rgba, mix, darken, lighten } from './color.js';
import { pattern } from './tex.js';
import { paint, poly, ellipse, rrect, glow, unitScale } from './paint.js';

export const HEAD = "'Grandstander', 'Trebuchet MS', sans-serif";
export const BODY = "'Nunito', 'Trebuchet MS', sans-serif";
export const INK = '#231a22';
export const CREAM = '#fdf2d4';
export const BLOOD = '#c9432f'; // health
export const SHOUT = '#b53a26'; // the word that shouts, on paper
export const GREEN = '#6f9a54'; // done, behind us, healed
export const PALE = '#f0c39c'; // what a bar has just lost
export const GILT = '#ffd066'; // lettering that is good news

const PAPER = [['mottle', 0.8, 'overlay', 0.35], ['grain', 0.3, 'overlay', 0.35]];

const kits = new WeakMap();
/** The interface has its own steady light, from the upper left, whatever the hour in the picture. */
export function uiKit(K) {
  if (K.ui) return K;
  let U = kits.get(K);
  if (!U) {
    U = {
      ...K, ui: true, fig: false, texK: 0.8, contour: { col: INK, lit: 0.7, dark: 0.95, w: 1.2, px: 1 },
      light: { ...K.light, amb: null, rim: null, bounce: null, dir: [-0.6, -0.8], keyCol: '#fff3dc', keyAmt: 0.26, shadowCol: '#3a2e3a', shadowAmt: 0.36, farCol: '#000000', farAmt: 0, cast: { ...K.light.cast, alpha: 0 } },
    };
    kits.set(K, U);
  }
  return U;
}

// ---- words -----------------------------------------------------------------------------------------------------

/** Words. o: align, stroke + sw (an outline), shadow (a soft dark behind). */
export function words(ctx, K, text, x, y, font, fill, o = {}) {
  ctx.save();
  ctx.font = font;
  ctx.textAlign = o.align || 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.lineJoin = 'round';
  if (o.shadow) { ctx.shadowColor = rgba('#0a0610', o.shadow); ctx.shadowBlur = (o.blur ?? 5) * unitScale(ctx); ctx.shadowOffsetY = 1.5 * unitScale(ctx); }
  if (o.stroke && o.sw) { ctx.strokeStyle = o.stroke; ctx.lineWidth = o.sw; ctx.strokeText(text, x, y); ctx.shadowColor = 'transparent'; }
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
  ctx.restore();
}

/** The colours floating numbers come in: [top, bottom] of the lettering. */
export const TONES = Object.freeze({
  cream: ['#fffaf0', CREAM], gold: ['#ffe58a', '#f0a630'], red: ['#ff9d7c', '#d8432c'], green: ['#e4f6b4', '#8cbf5a'],
});

/** A number knocked out of somebody, centred on (x, y): cream, or another of the TONES. */
export function damage(ctx, K, text, x, y, rot, px, tone = 'cream') {
  const [hi, lo] = TONES[tone] || TONES.cream;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  const fill = ctx.createLinearGradient(0, -px * 0.4, 0, px * 0.36);
  fill.addColorStop(0, hi); fill.addColorStop(1, lo);
  words(ctx, K, text, 0, px * 0.36, `900 ${px}px ${HEAD}`, fill, { align: 'center', stroke: INK, sw: px * 0.24, shadow: 0.45, blur: 4 });
  ctx.restore();
}

// ---- small things ----------------------------------------------------------------------------------------------

/** A soft shadow under a shape: how a thing sits just off the picture. */
function under(ctx, P, alpha = 0.45, blur = 6, dy = 3) {
  const OFF = 30000;
  const px = unitScale(ctx);
  const m = ctx.getTransform();
  ctx.save();
  ctx.shadowColor = rgba('#07050c', alpha);
  ctx.shadowBlur = blur * px;
  ctx.shadowOffsetX = OFF + 1.5 * px;
  ctx.shadowOffsetY = dy * px;
  ctx.setTransform(m.a, m.b, m.c, m.d, m.e - OFF, m.f);
  ctx.fillStyle = '#000';
  ctx.fill(P);
  ctx.restore();
}

/** A heart centred on (cx, cy); s: half its width. */
export function heart(ctx, K0, cx, cy, s, col = '#cf4a35') {
  const K = uiKit(K0);
  const P = new Path2D();
  P.moveTo(cx, cy + s * 0.92);
  P.bezierCurveTo(cx - s * 1.25, cy + s * 0.05, cx - s * 1.1, cy - s * 0.98, cx - s * 0.45, cy - s * 0.88);
  P.bezierCurveTo(cx - s * 0.18, cy - s * 0.84, cx, cy - s * 0.6, cx, cy - s * 0.42);
  P.bezierCurveTo(cx, cy - s * 0.6, cx + s * 0.18, cy - s * 0.84, cx + s * 0.45, cy - s * 0.88);
  P.bezierCurveTo(cx + s * 1.1, cy - s * 0.98, cx + s * 1.25, cy + s * 0.05, cx, cy + s * 0.92);
  P.closePath();
  under(ctx, P, 0.3, 3, 1.5);
  if (!col) { socket(ctx, P); return; }
  paint(ctx, K, P, {
    col, box: [cx - s, cy - s, cx + s, cy + s], kind: 'ball', ao: 0.5, light: 1.4, contourK: 1.4,
    over: (c) => { c.fillStyle = 'rgba(255,240,225,0.55)'; c.beginPath(); c.ellipse(cx - s * 0.45, cy - s * 0.42, s * 0.2, s * 0.13, -0.6, 0, Math.PI * 2); c.fill(); },
  });
}

/** An empty place where something lit could be: dark, with a fine cream rim. */
function socket(ctx, P) {
  ctx.save();
  ctx.fillStyle = rgba(INK, 0.78);
  ctx.fill(P);
  ctx.strokeStyle = rgba(CREAM, 0.6);
  ctx.lineWidth = 1.3;
  ctx.stroke(P);
  ctx.restore();
}

/** A stud: lit in gold (or `col`), or an empty socket. */
export function stud(ctx, K0, cx, cy, r, lit, col) {
  const K = uiKit(K0);
  const P = ellipse(cx, cy, r, r);
  under(ctx, P, 0.3, 2.5, 1.2);
  if (lit) paint(ctx, K, P, { col: col || K.pal.gold, box: [cx - r, cy - r, cx + r, cy + r], kind: 'ball', ao: 0.5, light: 1.6, gloss: 0.8, contourK: 1.3 });
  else socket(ctx, P);
}

/** A standing capsule centred on (cx, cy): something held in reserve, or (not lit) the place it was. */
export function capsule(ctx, K0, cx, cy, w, h, lit) {
  const K = uiKit(K0);
  const P = rrect(cx - w / 2, cy - h / 2, w, h, w / 2);
  under(ctx, P, 0.3, 2.5, 1.2);
  if (lit) paint(ctx, K, P, { col: K.pal.gold, box: [cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2], kind: 'cyl', axis: 'y', ao: 0.4, light: 1.8, contourK: 1.2 });
  else socket(ctx, P);
}

/** A small gold crown standing on (cx, y); s: half its width. */
export function crown(ctx, K0, cx, y, s = 7.6) {
  const K = uiKit(K0);
  const k = s / 7.6;
  const P = poly([[-7, 0], [-7.6, -8.4], [-3.6, -4.6], [0, -10.2], [3.6, -4.6], [7.6, -8.4], [7, 0]].map(([px, py]) => [cx + px * k, y + py * k]));
  under(ctx, P, 0.4, 3, 1.5);
  paint(ctx, K, P, {
    col: K.pal.gold, box: [cx - s, y - 10.2 * k, cx + s, y], kind: 'cyl', axis: 'y', gloss: 1, ao: 0.5, light: 1.5, contourK: 1.2,
    detail: (c) => { c.fillStyle = rgba(darken(K.pal.gold, 0.5), 0.55); c.fillRect(cx - s, y - 2.6 * k, s * 2, 0.9 * k); },
  });
}

/** A little brass bell hanging from (x, y), its loop at the top; s: half its width at the lip. */
export function bell(ctx, K0, x, y, s = 7) {
  const K = uiKit(K0);
  const C = K.pal;
  const clap = ellipse(x, y + s * 2.35, s * 0.28, s * 0.28);
  paint(ctx, K, clap, { col: C.ironDark, box: [x - s * 0.3, y + s * 2, x + s * 0.3, y + s * 2.7], kind: 'ball', contourK: 0.8 });
  const loop = ellipse(x, y + s * 0.12, s * 0.2, s * 0.2);
  ctx.save(); ctx.strokeStyle = INK; ctx.lineWidth = s * 0.3; ctx.stroke(loop); ctx.strokeStyle = C.brass; ctx.lineWidth = s * 0.14; ctx.stroke(loop); ctx.restore();
  const P = new Path2D();
  P.moveTo(x, y + s * 0.25);
  P.bezierCurveTo(x + s * 0.72, y + s * 0.25, x + s * 0.56, y + s * 1.3, x + s, y + s * 2);
  P.lineTo(x + s * 0.92, y + s * 2.24);
  P.lineTo(x - s * 0.92, y + s * 2.24);
  P.lineTo(x - s, y + s * 2);
  P.bezierCurveTo(x - s * 0.56, y + s * 1.3, x - s * 0.72, y + s * 0.25, x, y + s * 0.25);
  P.closePath();
  paint(ctx, K, P, {
    col: '#d9a13c', box: [x - s, y + s * 0.25, x + s, y + s * 2.24], kind: 'cyl', axis: 'y', gloss: 1.1, ao: 0.4, light: 1.6, shade: 1.3, contourK: 1.1,
    detail: (c) => { c.strokeStyle = rgba(darken(C.gold, 0.6), 0.7); c.lineWidth = s * 0.1; c.beginPath(); c.moveTo(x - s, y + s * 1.78); c.lineTo(x + s, y + s * 1.78); c.stroke(); },
  });
}

// ---- bars ------------------------------------------------------------------------------------------------------

/** The empty part of a bar: a dark trough with a cream edge. */
export function trough(ctx, K, x, y, w, h) {
  const P = rrect(x, y, w, h, h / 2);
  under(ctx, P, 0.35, 4, 2);
  ctx.save();
  ctx.fillStyle = rgba(INK, 0.92);
  ctx.fill(P);
  ctx.strokeStyle = rgba(CREAM, 0.95);
  ctx.lineWidth = Math.min(1.8, h * 0.16);
  ctx.stroke(P);
  ctx.restore();
}

/** What a bar is filled with: a rounded strip of enamel. */
export function filling(ctx, K, x, y, w, h, col) {
  if (!(w > 0.5)) return;
  const P = rrect(x, y, w, h, h / 2);
  ctx.save();
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, lighten(col, 0.2)); g.addColorStop(0.5, col); g.addColorStop(1, darken(col, 0.22));
  ctx.fillStyle = g;
  ctx.fill(P);
  ctx.clip(P);
  ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = 0.35; ctx.fillStyle = pattern(ctx, 'fiber', 0.6, x, y, 90); ctx.fillRect(x, y, w, h); // the drag of the brush
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(255,244,225,0.32)'; ctx.fillRect(x + h * 0.22, y + h * 0.12, w - h * 0.44, h * 0.12);
  ctx.restore();
}

const inset = (h) => Math.max(1.6, h * 0.15); // from the edge of a trough to what fills it

/** A bar standing still: how full (0..1), in a colour. For one that changes, see liveBar. */
export function bar(ctx, K, x, y, w, h, frac, col = BLOOD) {
  const q = inset(h);
  trough(ctx, K, x, y, w, h);
  filling(ctx, K, x + q, y + q, (w - q * 2) * frac, h - q * 2, col);
}

/** A champion's bar, centred on cx, with his crown at the head of it. */
export function bossBar(ctx, K, cx, y, w, frac, h = 10) {
  bar(ctx, K, cx - w / 2, y, w, h, frac);
  crown(ctx, K, cx - w / 2 - h * 1.2, y + h * 0.9, h * 0.76);
}

/** Small studs over a grave, centred on cx: how nearly it is closed. */
export function gravePips(ctx, K, cx, y, n, lit) {
  for (let i = 0; i < n; i++) stud(ctx, K, cx + (i - (n - 1) / 2) * 19, y, 6.5, i < lit);
}

// ---- paper -----------------------------------------------------------------------------------------------------

/** A piece of paper with a thin ink edge. `lift`: how far it stands off what is under it. */
function sheet(ctx, K, P, box, col, lift, o = {}) {
  under(ctx, P, 0.3 + lift * 0.012, 2 + lift, 1 + lift * 0.5);
  paint(ctx, K, P, { col, box, kind: 'flat', face: [0, -1], tex: PAPER, ao: 0, shade: 0.5, contourK: 1.5, ...o });
}

/** A rounded tag with a few words on it: cream, or a colour of its own with cream lettering. */
export function tag(ctx, K0, x, y, w, h, text = '', font = `800 14px ${HEAD}`, col = null) {
  const K = uiKit(K0);
  sheet(ctx, K, rrect(x, y, w, h, h / 2), [x, y, x + w, y + h], col || K.pal.paper, 2);
  if (text) words(ctx, K, text, x + w / 2, y + h / 2 + 5, font, col ? CREAM : INK, { align: 'center' });
}

/**
 * The narrator's banner, centred on (0, 0): a ribbon with his line on it. If the line opens with a shout ("BONG!"),
 * the shout is set in red. `w` is the width of the card; the tails stick out 26 to each side of it.
 */
export function banner(ctx, K0, w, h, line, px = 36) {
  const K = uiKit(K0);
  const paper = K.pal.paper;
  const x = -w / 2;
  const y = -h / 2;
  for (const s of [-1, 1]) { // swallow-tailed ends, tucked behind
    const tail = poly([[s * (w / 2 - 14), y + 9], [s * (w / 2 + 26), y + 9], [s * (w / 2 + 14), y + h / 2 + 5], [s * (w / 2 + 26), y + h + 1], [s * (w / 2 - 14), y + h + 1]]);
    sheet(ctx, K, tail, [-w / 2 - 26, y + 9, w / 2 + 26, y + h + 1], darken(paper, 0.2), 3, { shade: 0.9, contourK: 1.6 });
  }
  sheet(ctx, K, rrect(x, y, w, h, 7), [x, y, x + w, y + h], paper, 7, {
    contourK: 2, detail: (c) => { c.strokeStyle = rgba(INK, 0.3); c.lineWidth = 1.1; c.strokeRect(x + 6, y + 6, w - 12, h - 12); },
  });
  const font = `900 ${px}px ${HEAD}`;
  const [, shout, rest] = /^([A-Z]+!)?(.*)$/.exec(line);
  ctx.font = font;
  const w1 = shout ? ctx.measureText(shout).width : 0;
  const x0 = -(w1 + ctx.measureText(rest).width) / 2;
  if (shout) words(ctx, K, shout, x0, px * 0.36, font, SHOUT);
  words(ctx, K, rest, x0 + w1, px * 0.36, font, INK);
}

/** The gold button: the one thing on a screen to press. */
export function button(ctx, K0, x, y, w, h, text, px = 20) {
  const K = uiKit(K0);
  const P = rrect(x, y, w, h, h / 2);
  under(ctx, P, 0.4, 6, 4);
  paint(ctx, K, P, { col: '#e9b541', box: [x, y, x + w, y + h], kind: 'cyl', axis: 'x', tex: [['mottle', 0.6, 'overlay', 0.3], ['grain', 0.3, 'overlay', 0.3]], ao: 0.4, shade: 0.9, light: 1.5, contourK: 2 });
  words(ctx, K, text, x + w / 2, y + h / 2 + px * 0.35, `900 ${px}px ${HEAD}`, INK, { align: 'center' });
}

/** Break text into lines no wider than maxW, in the context's current font. */
function wrap(ctx, text, maxW) {
  const out = [];
  let line = '';
  for (const word of text.split(' ')) {
    const tryLine = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(tryLine).width > maxW) { out.push(line); line = word; } else line = tryLine;
  }
  if (line) out.push(line);
  return out;
}

/**
 * An item card. `icon(ctx)` draws the thing itself, centred on (0, 0), about 56 across.
 * it: { name: [line, line], kind: "RARE · HELM · LEVEL 1", ink: the colour `kind` is set in, stats: [..], flavour }
 */
export function itemCard(ctx, K0, x, y, w, h, it, icon) {
  const K = uiKit(K0);
  sheet(ctx, K, rrect(x, y, w, h, 10), [x, y, x + w, y + h], K.pal.paper, 9, {
    contourK: 1.8,
    detail: (c) => {
      c.strokeStyle = rgba(INK, 0.3); c.lineWidth = 1; c.strokeRect(x + 7, y + 7, w - 14, h - 14);
      c.beginPath(); c.moveTo(x + 16, y + 106); c.lineTo(x + w - 16, y + 106); c.stroke();
    },
  });
  // the well the thing sits in
  const ix = x + 16;
  const iy = y + 18;
  const is = 70;
  const well = rrect(ix, iy, is, is, 9);
  const g = ctx.createRadialGradient(ix + is / 2, iy + is / 2 - 6, 4, ix + is / 2, iy + is / 2, is * 0.8);
  g.addColorStop(0, '#a9c3cf'); g.addColorStop(1, '#58788f');
  ctx.save();
  ctx.fillStyle = g; ctx.fill(well);
  ctx.strokeStyle = rgba(INK, 0.85); ctx.lineWidth = 1.6; ctx.stroke(well);
  ctx.translate(ix + is / 2, iy + is / 2 + 2);
  icon(ctx);
  ctx.restore();
  // what it is: the name is set as large as the card allows
  const tx = ix + is + 14;
  let px = 17;
  for (; px > 12; px -= 0.5) { ctx.font = `800 ${px}px ${HEAD}`; if (Math.max(...it.name.map((ln) => ctx.measureText(ln).width)) <= x + w - 14 - tx) break; }
  it.name.forEach((ln, i) => words(ctx, K, ln, tx, y + 42 + i * 21, `800 ${px}px ${HEAD}`, INK));
  words(ctx, K, it.kind, tx, y + 88, `800 11px ${HEAD}`, it.ink || '#2a68a8');
  // what it does
  it.stats.forEach((st, i) => {
    words(ctx, K, '+', x + 20, y + 128 + i * 21, `900 15px ${HEAD}`, '#3c7a35');
    words(ctx, K, st.replace(/^\+/, ''), x + 32, y + 128 + i * 21, `800 14px ${HEAD}`, INK);
  });
  // and what the narrator thinks of it
  const aside = `italic 700 12.5px ${BODY}`;
  ctx.font = aside;
  wrap(ctx, it.flavour, w - 40).forEach((ln, i) => words(ctx, K, ln, x + 20, y + 174 + i * 15.5, aside, mix(INK, '#6a5a50', 0.45)));
}

// ---- every frame, from sprites ---------------------------------------------------------------------------------

/** Cut a filling to length: its left part, then its rounded end. */
function cut(g, s, x, y, frac) {
  const full = s.w - s.ox * 2;
  const h = s.h;
  const n = Math.round(full * Math.min(1, frac));
  if (n < 1) return;
  const end = Math.min(Math.ceil(n / 2), Math.ceil(h / 2));
  g.dev();
  const dx = Math.round(x * g.S) + g.ox;
  const dy = Math.round(y * g.S) + g.oy - s.oy;
  g.ctx.drawImage(s.img, s.ox, 0, n - end, h, dx, dy, n - end, h);
  g.ctx.drawImage(s.img, s.ox + full - end, 0, end, h, dx + n - end, dy, end, h);
}

/**
 * A bar whose value changes: the trough and the filling are baked once per size and colour, and the filling is cut to
 * length. `lost`: 0..1, how full it was a moment ago; the difference shows pale until it catches up.
 */
export function liveBar(g, x, y, w, h, frac, lost = 0, col = BLOOD) {
  const K = g.kit.K;
  const q = inset(h);
  const iw = w - q * 2;
  const ih = h - q * 2;
  const strip = (c) => g.sprite(`ui|fill|${w}|${h}|${c}`, 0, 0, iw, ih, (cx) => filling(cx, K, 0, 0, iw, ih, c));
  g.blit(g.sprite(`ui|trough|${w}|${h}`, -4, -4, w + 6, h + 8, (c) => trough(c, K, 0, 0, w, h)), x, y);
  if (lost > frac) cut(g, strip(PALE), x + q, y + q, lost);
  cut(g, strip(col), x + q, y + q, frac);
}

/**
 * One line of cream (or `fill`) lettering with a dark edge, as a sprite anchored at the left end of its baseline; `tw`
 * is its width. For words that seldom change: each is kept for as long as its light lasts.
 */
export function sign(g, text, px, fill = CREAM, font = `800 ${px}px ${HEAD}`) {
  const key = `@ui|${font}|${fill}|${text}`; // "@": baked again when the web fonts arrive
  let s = g.cache.get(key);
  if (!s) {
    g.ctx.font = font;
    const tw = g.ctx.measureText(text).width;
    s = g.sprite(key, -6, -px - 5, tw + 6, px * 0.35 + 8, (c) => words(c, g.kit.K, text, 0, 0, font, fill, { stroke: rgba(INK, 0.94), sw: 2.2 + px * 0.13, shadow: 0.5 }));
    s.tw = tw;
  }
  return s;
}

/** Draw such a line. align: 0 left, 0.5 centre, 1 right. Returns its width. */
export function put(g, s, x, y, align = 0) {
  g.blit(s, x - s.tw * align, y);
  return s.tw;
}

/** The same lettering drawn straight onto the canvas, for counters that change many times a second. */
export function live(g, text, x, y, px, align = 0, fill = CREAM) {
  const ctx = g.ctx;
  g.world();
  ctx.font = `800 ${px}px ${HEAD}`;
  ctx.textAlign = align === 1 ? 'right' : align === 0.5 ? 'center' : 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.lineJoin = 'round';
  const sw = 2.2 + px * 0.13;
  ctx.strokeStyle = 'rgba(10, 6, 16, 0.3)'; ctx.lineWidth = sw + 1.4; ctx.strokeText(text, x, y + 1.6);
  ctx.strokeStyle = INK; ctx.lineWidth = sw; ctx.strokeText(text, x, y);
  ctx.fillStyle = fill; ctx.fillText(text, x, y);
}

/** A blank tag at least `w` wide, as a sprite whose anchor is its centre. Widths go up in steps, so few are baked. */
export function blankTag(g, w, h, col = null) {
  const half = Math.ceil(w / 8) * 4;
  return g.sprite(`ui|tag|${half}|${h}|${col}`, -half - 5, -h / 2 - 5, half + 7, h / 2 + 8, (c) => tag(c, g.kit.K, -half, -h / 2, half * 2, h, '', undefined, col));
}

/** A soft light, to lie behind something that wants to be noticed. */
export const halo = (g, col, r) => g.sprite(`ui|halo|${col}|${r}`, -r, -r, r, r, (c) => glow(c, 0, 0, r, col, 0.8, 'source-over'));
