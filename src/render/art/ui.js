// The interface, drawn on the canvas with the same painter as everything else.
//   'painted' (R1): parchment and ink, flat and clean, with a little form on the bar and the studs.
//   'forged'  (R2): physical things: a forged iron bar with a red enamel fill, leather straps with the lettering
//                   branded in, vellum tags and a vellum sheet nailed up for the narrator.
// Either way the words are set large and plain, light on dark or dark on light, so they read at a glance.

import { rng } from './rand.js';
import { rgba, mix, darken, lighten } from './color.js';
import { MAT, pattern } from './tex.js';
import { paint, spline, poly, ellipse, rrect, glow, unitScale } from './paint.js';

export const HEAD = "'Grandstander', 'Trebuchet MS', sans-serif";
export const BODY = "'Nunito', 'Trebuchet MS', sans-serif";
export const INK = '#231a22';
export const CREAM = '#fdf2d4';
const VELLUM = [['mottle', 0.7, 'overlay', 0.42], ['blotch', 1.1, 'multiply', 0.22], ['grain', 0.3, 'overlay', 0.45]];

/** The interface has its own steady light, from the upper left, whatever the hour in the picture. */
export function uiKit(K) {
  const forged = K.level.ui === 'forged';
  return {
    ...K, fig: false, forged, texK: forged ? 1.2 : 0.8,
    contour: forged ? null : { col: INK, lit: 0.7, dark: 0.95, w: 1.2, px: 1 },
    light: { ...K.light, amb: null, rim: null, bounce: null, dir: [-0.6, -0.8], keyCol: '#fff3dc', keyAmt: forged ? 0.5 : 0.26, shadowCol: forged ? '#17131c' : '#3a2e3a', shadowAmt: forged ? 0.62 : 0.36, farCol: '#000000', farAmt: 0, cast: { ...K.light.cast, alpha: 0 } },
  };
}

/** Words. o: align, stroke + sw (an outline), shadow (a soft dark behind), rot. */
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

/** A soft shadow under a shape: how a thing sits on (or just off) the picture. */
function under(ctx, K, P, alpha = 0.45, blur = 6, dy = 3) {
  const OFF = 30000;
  ctx.save();
  ctx.shadowColor = rgba('#07050c', alpha);
  const px = unitScale(ctx);
  ctx.shadowBlur = blur * px;
  ctx.shadowOffsetX = OFF + 1.5 * px;
  ctx.shadowOffsetY = dy * px;
  const m = ctx.getTransform();
  ctx.setTransform(m.a, m.b, m.c, m.d, m.e - OFF, m.f);
  ctx.fillStyle = '#000';
  ctx.fill(P);
  ctx.restore();
}

/** For a sheet's `detail`: the soft darkening that creeps in from the edges of old paper. */
function edgeTone(c, K, P, col, alpha, blur) {
  c.save();
  c.shadowColor = rgba(col, alpha);
  c.shadowBlur = blur * unitScale(c);
  c.strokeStyle = rgba(col, alpha * 0.6);
  c.lineWidth = 2;
  c.stroke(P);
  c.stroke(P);
  c.restore();
}

/** A nail or rivet head. */
function nail(ctx, K, x, y, r = 2.6) {
  paint(ctx, K, ellipse(x, y, r, r), { col: K.pal.ironDark, box: [x - r, y - r, x + r, y + r], kind: 'ball', tex: MAT.iron, texUnit: 0.5, gloss: 0.8, ao: 0.6, light: 1.6 });
}

/** A strip of worn leather, stitched along both edges (forged) — or nothing at all (painted): the words stand alone. */
function strap(ctx, K, x, y, w, h, seed = 1) {
  if (!K.forged) return;
  const r = rng(seed * 31);
  const pts = [];
  for (let i = 0; i <= 8; i++) pts.push([x + (w * i) / 8, y + (r() - 0.5) * 1.2, 0.3]);
  pts.push([x + w + 5, y + h * 0.5, 0.3]);
  for (let i = 8; i >= 0; i--) pts.push([x + (w * i) / 8, y + h + (r() - 0.5) * 1.2, 0.3]);
  pts.push([x - 2, y + h * 0.5, 0.3]);
  const P = spline(pts, true, 0.4);
  under(ctx, K, P, 0.5, 5, 2.5);
  paint(ctx, K, P, {
    col: mix(K.pal.leatherDark, '#1c120c', 0.25), box: [x - 2, y - 1, x + w + 5, y + h + 1], kind: 'cyl', axis: 'x', tex: MAT.leather, texUnit: 1.6, ao: 0.6, shade: 0.8,
    detail: (c) => {
      c.strokeStyle = rgba(K.pal.linen, 0.55); c.lineWidth = 0.9; c.setLineDash([3.2, 2.4]);
      c.beginPath(); c.moveTo(x + 3, y + 3.2); c.lineTo(x + w, y + 3.2); c.moveTo(x + 3, y + h - 3.2); c.lineTo(x + w, y + h - 3.2); c.stroke(); c.setLineDash([]);
      c.globalAlpha = 0.5; c.fillStyle = pattern(c, 'grime', 0.5, seed * 7, 3); c.fillRect(x - 2, y - 1, w + 8, h + 2);
    },
  });
}

/** A heart, centred on (cx, cy), s: half its width. */
function heart(ctx, K, cx, cy, s) {
  const C = K.pal;
  const P = new Path2D();
  P.moveTo(cx, cy + s * 0.92);
  P.bezierCurveTo(cx - s * 1.25, cy + s * 0.05, cx - s * 1.1, cy - s * 0.98, cx - s * 0.45, cy - s * 0.88);
  P.bezierCurveTo(cx - s * 0.18, cy - s * 0.84, cx, cy - s * 0.6, cx, cy - s * 0.42);
  P.bezierCurveTo(cx, cy - s * 0.6, cx + s * 0.18, cy - s * 0.84, cx + s * 0.45, cy - s * 0.88);
  P.bezierCurveTo(cx + s * 1.1, cy - s * 0.98, cx + s * 1.25, cy + s * 0.05, cx, cy + s * 0.92);
  P.closePath();
  if (K.forged) {
    under(ctx, K, P, 0.55, 4, 2);
    ctx.save(); ctx.strokeStyle = C.ironDark; ctx.lineWidth = 4.4; ctx.lineJoin = 'round'; ctx.stroke(P); ctx.strokeStyle = rgba('#d8dde6', 0.35); ctx.lineWidth = 1; ctx.translate(-0.7, -0.9); ctx.stroke(P); ctx.restore();
    paint(ctx, K, P, { col: '#a3261f', box: [cx - s, cy - s, cx + s, cy + s], kind: 'ball', gloss: 1.2, ao: 0.8, light: 1.3, tex: [['mottle', 0.3, 'overlay', 0.35]] });
  } else {
    under(ctx, K, P, 0.3, 3, 1.5);
    paint(ctx, K, P, { col: '#cf4a35', box: [cx - s, cy - s, cx + s, cy + s], kind: 'ball', ao: 0.5, light: 1.4, contourK: 1.4, over: (c) => { c.fillStyle = 'rgba(255,240,225,0.55)'; c.beginPath(); c.ellipse(cx - s * 0.45, cy - s * 0.42, s * 0.2, s * 0.13, -0.6, 0, Math.PI * 2); c.fill(); } });
  }
}

/** A bar: how full, in a colour. */
export function bar(ctx, K, x, y, w, h, frac, col) {
  const C = K.pal;
  if (K.forged) {
    const frame = rrect(x - 4, y - 4, w + 8, h + 8, 5);
    under(ctx, K, frame, 0.55, 6, 3);
    paint(ctx, K, frame, {
      col: mix(C.ironDark, '#22232a', 0.3), box: [x - 4, y - 4, x + w + 4, y + h + 4], kind: 'cyl', axis: 'x', tex: MAT.iron, texUnit: 1.4, ao: 0.7, gloss: 0.5,
      detail: (c) => { c.globalAlpha = 0.6; c.fillStyle = pattern(c, 'rust', 0.4, x, y); c.fillRect(x - 4, y - 4, w + 8, h + 8); c.globalAlpha = 1; },
    });
    // the trough, and the enamel in it
    const tr = rrect(x + 2, y + 1.5, w - 4, h - 3, 2.5);
    ctx.save();
    ctx.fillStyle = '#0b090e'; ctx.fill(tr); ctx.clip(tr);
    const fw = (w - 6) * frac;
    const g = ctx.createLinearGradient(0, y + 1.5, 0, y + h - 1.5);
    g.addColorStop(0, lighten(col, 0.18)); g.addColorStop(0.45, col); g.addColorStop(1, darken(col, 0.45));
    ctx.fillStyle = g; ctx.fillRect(x + 3, y + 1.5, fw, h - 3);
    ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = 0.5; ctx.fillStyle = pattern(ctx, 'mottle', 0.5, x, y); ctx.fillRect(x + 3, y + 1.5, fw, h - 3);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(255,235,220,0.4)'; ctx.fillRect(x + 4, y + 3.2, fw - 3, 1.5); // the shine on the enamel
    ctx.fillStyle = 'rgba(255,225,200,0.55)'; ctx.fillRect(x + 3 + fw - 1.5, y + 1.5, 1.5, h - 3); // its bright end
    const sh = ctx.createLinearGradient(0, y + 1.5, 0, y + 7); sh.addColorStop(0, 'rgba(0,0,0,0.6)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sh; ctx.fillRect(x, y, w, 8); // the frame's shadow inside the trough
    ctx.restore();
    for (const nx of [x - 0.5, x + w + 0.5]) nail(ctx, K, nx, y + h / 2, 2.2);
    if (w > 150) for (const q of [0.25, 0.5, 0.75]) { ctx.fillStyle = rgba('#0b090e', 0.7); ctx.fillRect(x + w * q - 0.7, y - 3, 1.4, 3.4); }
    return;
  }
  const tr = rrect(x, y, w, h, h / 2);
  under(ctx, K, tr, 0.35, 4, 2);
  ctx.save();
  ctx.fillStyle = rgba(INK, 0.92); ctx.fill(tr);
  ctx.strokeStyle = rgba(CREAM, 0.95); ctx.lineWidth = 1.8; ctx.stroke(tr);
  ctx.clip(tr);
  const fw = (w - 6) * frac;
  const fill = rrect(x + 3, y + 3, fw, h - 6, (h - 6) / 2);
  const g = ctx.createLinearGradient(0, y + 3, 0, y + h - 3);
  g.addColorStop(0, lighten(col, 0.2)); g.addColorStop(0.5, col); g.addColorStop(1, darken(col, 0.22));
  ctx.fillStyle = g; ctx.fill(fill);
  ctx.save(); ctx.clip(fill);
  ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = 0.35; ctx.fillStyle = pattern(ctx, 'fiber', 0.6, x, y, 90); ctx.fillRect(x, y, w, h); // the drag of the brush
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(255,244,225,0.32)'; ctx.fillRect(x + 6, y + 4.6, fw - 8, 1.6);
  ctx.restore();
  ctx.restore();
}

/** A stud: lit or not. */
export function stud(ctx, K, cx, cy, r, lit) {
  const C = K.pal;
  const P = ellipse(cx, cy, r, r);
  if (K.forged) {
    under(ctx, K, P, 0.5, 3, 1.5);
    paint(ctx, K, P, { col: C.ironDark, box: [cx - r, cy - r, cx + r, cy + r], kind: 'ball', tex: MAT.iron, texUnit: 0.8, ao: 0.7, gloss: 0.5, light: 1.3 });
    const inner = ellipse(cx, cy, r * 0.56, r * 0.56);
    ctx.save(); ctx.fillStyle = '#0b090e'; ctx.fill(inner); ctx.restore();
    if (lit) {
      const g = ctx.createRadialGradient(cx - r * 0.12, cy - r * 0.15, 0, cx, cy, r * 0.56);
      g.addColorStop(0, '#fff1b8'); g.addColorStop(0.45, '#f6a63a'); g.addColorStop(1, '#b84a1c');
      ctx.save(); ctx.fillStyle = g; ctx.fill(inner); ctx.restore();
      glow(ctx, cx, cy, r * 2.3, '#ff9a3c', 0.5);
    }
    return;
  }
  under(ctx, K, P, 0.3, 2.5, 1.2);
  if (lit) {
    paint(ctx, K, P, { col: C.gold, box: [cx - r, cy - r, cx + r, cy + r], kind: 'ball', ao: 0.5, light: 1.6, gloss: 0.8, contourK: 1.3 });
  } else {
    ctx.save(); ctx.fillStyle = rgba(INK, 0.78); ctx.fill(P); ctx.strokeStyle = rgba(CREAM, 0.6); ctx.lineWidth = 1.3; ctx.stroke(P); ctx.restore();
  }
}

/** A small tag with a few dark words on it: parchment (painted) or vellum held by two nails (forged). */
export function tag(ctx, K, x, y, w, h, text, font = `800 14px ${HEAD}`) {
  const C = K.pal;
  if (K.forged) {
    const r = rng(77);
    const pts = [];
    const n = 9;
    for (let i = 0; i <= n; i++) pts.push([x + (w * i) / n, y + (r() - 0.5) * 1.6, 0.35]);
    for (let i = n; i >= 0; i--) pts.push([x + (w * i) / n, y + h + (r() - 0.5) * 1.6, 0.35]);
    const P = spline(pts, true, 0.45);
    under(ctx, K, P, 0.55, 6, 3);
    paint(ctx, K, P, { col: C.vellum, box: [x, y - 1, x + w, y + h + 1], kind: 'flat', face: [-0.2, -1], tex: VELLUM, ao: 0, shade: 0.5, detail: (c) => edgeTone(c, K, P, '#5a3a1c', 0.6, 5) });
    nail(ctx, K, x + 7, y + h / 2, 2.2); nail(ctx, K, x + w - 7, y + h / 2, 2.2);
  } else {
    const P = rrect(x, y, w, h, h / 2);
    under(ctx, K, P, 0.32, 4, 2);
    paint(ctx, K, P, { col: C.paper, box: [x, y, x + w, y + h], kind: 'flat', face: [0, -1], tex: [['mottle', 0.6, 'overlay', 0.3], ['grain', 0.3, 'overlay', 0.3]], ao: 0, shade: 0.5, contourK: 1.5 });
  }
  words(ctx, K, text, x + w / 2, y + h / 2 + 5, font, INK, { align: 'center' });
}

/**
 * The narrator's banner: a sheet with his line on it, and a second line under it.
 * The first word of the line (up to the first space) is set in red, the way a scribe marks an opening.
 */
export function banner(ctx, K0, cx, cy, w, h, rot, line, sub) {
  const K = uiKit(K0);
  const C = K.pal;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  const x = -w / 2;
  const y = -h / 2;
  if (K.forged) {
    const r = rng(123);
    const pts = [];
    const n = 22;
    for (let i = 0; i <= n; i++) pts.push([x + (w * i) / n, y + (r() - 0.5) * 2.4 + Math.sin(i * 0.9) * 0.6, 0.35]);
    for (let i = 1; i < 4; i++) pts.push([x + w + (r() - 0.5) * 2.2, y + (h * i) / 4, 0.35]);
    for (let i = n; i >= 0; i--) pts.push([x + (w * i) / n, y + h + (r() - 0.5) * 2.4, 0.35]);
    for (let i = 3; i > 0; i--) pts.push([x + (r() - 0.5) * 2.2, y + (h * i) / 4, 0.35]);
    const P = spline(pts, true, 0.45);
    under(ctx, K, P, 0.6, 10, 6);
    paint(ctx, K, P, {
      col: C.vellum, box: [x - 2, y - 2, x + w + 2, y + h + 2], kind: 'flat', face: [-0.25, -1], tex: VELLUM, texUnit: 1.5, ao: 0, shade: 0.55,
      detail: (c) => {
        edgeTone(c, K, P, '#5a3a1c', 0.7, 9);
        // foxing, a tide mark, and the corner somebody has been at
        c.globalAlpha = 0.3; c.fillStyle = pattern(c, 'grime', 0.9, 40, 12); c.fillRect(x, y, w, h); c.globalAlpha = 1;
        const g = c.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, rgba('#6b4a2a', 0.28)); g.addColorStop(0.12, rgba('#6b4a2a', 0)); g.addColorStop(0.88, rgba('#6b4a2a', 0)); g.addColorStop(1, rgba('#6b4a2a', 0.3));
        c.fillStyle = g; c.fillRect(x, y, w, h);
        c.strokeStyle = rgba('#5a3d24', 0.35); c.lineWidth = 1; c.strokeRect(x + 7, y + 6, w - 14, h - 12); // ruled by the scribe
      },
    });
    for (const [nx, ny] of [[x + 9, y + 8], [x + w - 9, y + 8], [x + 9, y + h - 8], [x + w - 9, y + h - 8]]) nail(ctx, K, nx, ny, 2.9);
  } else {
    // a painted ribbon: swallow-tailed ends tucked behind, then the strip itself
    for (const s of [-1, 1]) {
      const tail = poly([[s * (w / 2 - 14), y + 9], [s * (w / 2 + 26), y + 9], [s * (w / 2 + 14), y + h / 2 + 5], [s * (w / 2 + 26), y + h + 1], [s * (w / 2 - 14), y + h + 1]]);
      under(ctx, K, tail, 0.3, 5, 3);
      paint(ctx, K, tail, { col: darken(C.paper, 0.2), box: [-w / 2 - 26, y + 9, w / 2 + 26, y + h + 1], kind: 'flat', face: [0, -1], tex: [['mottle', 0.6, 'overlay', 0.3]], ao: 0, shade: 0.9, contourK: 1.6 });
    }
    const P = rrect(x, y, w, h, 7);
    under(ctx, K, P, 0.38, 8, 4);
    paint(ctx, K, P, {
      col: C.paper, box: [x, y, x + w, y + h], kind: 'flat', face: [0, -1], tex: [['mottle', 0.8, 'overlay', 0.35], ['grain', 0.3, 'overlay', 0.35]], ao: 0, shade: 0.5, contourK: 2,
      detail: (c) => { c.strokeStyle = rgba(INK, 0.3); c.lineWidth = 1.1; c.strokeRect(x + 6, y + 6, w - 12, h - 12); },
    });
  }
  // the line: its first word in red
  const font = `900 36px ${HEAD}`;
  ctx.font = font;
  const cut = line.indexOf(' ');
  const first = line.slice(0, cut);
  const rest = line.slice(cut);
  const w1 = ctx.measureText(first).width;
  const w2 = ctx.measureText(rest).width;
  const x0 = -(w1 + w2) / 2;
  const red = K.forged ? '#8f2318' : '#b53a26';
  words(ctx, K, first, x0, 13, font, red, {});
  words(ctx, K, rest, x0 + w1, 13, font, INK, {});
  ctx.restore();
  if (sub) words(ctx, K, sub, cx + 3, cy + h / 2 + 30, `800 18px ${BODY}`, CREAM, { align: 'center', stroke: rgba(INK, 0.92), sw: 4.5, shadow: 0.5 });
}

/** A number knocked out of somebody. */
export function damage(ctx, K0, text, x, y, rot, px, big) {
  const K = uiKit(K0);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  let fill = CREAM;
  if (big) { const g = ctx.createLinearGradient(0, -px * 0.8, 0, 0); g.addColorStop(0, '#ffe58a'); g.addColorStop(1, '#f0a630'); fill = g; }
  words(ctx, K, text, 0, 0, `900 ${px}px ${HEAD}`, fill, { align: 'center', stroke: INK, sw: px * 0.24, shadow: 0.45, blur: 4 });
  ctx.restore();
}

/** Small studs over a grave: how nearly it is closed. */
export function gravePips(ctx, K0, cx, y, n, lit) {
  const K = uiKit(K0);
  for (let i = 0; i < n; i++) stud(ctx, K, cx + (i - (n - 1) / 2) * 19, y, 6.5, i < lit);
}

/** The champion's bar, with his crown at the end of it. */
export function bossBar(ctx, K0, cx, y, w, frac) {
  const K = uiKit(K0);
  bar(ctx, K, cx - w / 2, y, w, 10, frac, K.forged ? '#c5322a' : '#c9432f');
  const C = K.pal;
  const cr = poly([[-7, 4], [-7.6, -4.4], [-3.6, -0.6], [0, -6.2], [3.6, -0.6], [7.6, -4.4], [7, 4]]);
  ctx.save();
  ctx.translate(cx - w / 2 - 12, y + 5);
  under(ctx, K, cr, 0.4, 3, 1.5);
  paint(ctx, K, cr, { col: C.gold, box: [-7.6, -6.2, 7.6, 4], kind: 'cyl', axis: 'y', gloss: 1, ao: 0.5, light: 1.5, contourK: 1.2 });
  ctx.restore();
}

/** Everything that stays put on the screen. */
export function hud(ctx, K0, W, H) {
  const K = uiKit(K0);
  const C = K.pal;
  const f = K.forged;
  const light = (text, x, y, font, o = {}) => words(ctx, K, text, x, y, font, CREAM, { stroke: rgba(INK, 0.94), sw: f ? 3.2 : 4.2, shadow: 0.5, ...o });

  // --- top left: who he is, and how he is doing ---
  if (f) { strap(ctx, K, 18, 14, 176, 30, 1); words(ctx, K, 'Fletcher \u00b7 Level 6', 30, 35.5, `800 17px ${HEAD}`, '#f3e3bd', { shadow: 0.6, blur: 2 }); } else light('Fletcher \u00b7 Level 6', 30, 36, `800 17px ${HEAD}`);
  heart(ctx, K, 43, 59.5, 12.5);
  bar(ctx, K, 64, 49, 220, 20, 0.62, f ? '#c5322a' : '#c9432f');
  for (let i = 0; i < 5; i++) stud(ctx, K, 38 + i * 22, 87, 8, i < 3);
  light('Fervor +75%', 144, 92, `700 14px ${HEAD}`);

  // --- top centre: the job in hand ---
  tag(ctx, K, W / 2 - 87.7, 22, 175.4, 29, 'Graves closed: 1 of 3');

  // --- top right: the takings ---
  if (f) strap(ctx, K, 1128, 15, 134, 30, 2);
  ctx.font = `800 16px ${HEAD}`;
  const gw = ctx.measureText('1,284 gold').width;
  if (f) words(ctx, K, '1,284 gold', 1250, 36, `800 16px ${HEAD}`, '#f3e3bd', { align: 'right', shadow: 0.6, blur: 2 }); else light('1,284 gold', 1250, 37, `800 16px ${HEAD}`, { align: 'right' });
  ctx.save();
  ctx.translate(1250 - gw - 13, 30.5);
  ctx.scale(1.15, 1.15);
  const cP = ellipse(0, 0, 7, 7);
  under(ctx, K, cP, 0.4, 3, 1.5);
  paint(ctx, K, cP, { col: C.gold, box: [-7, -7, 7, 7], kind: 'ball', gloss: 1, ao: 0.5, light: 1.5, contourK: 1.1, detail: (c) => { c.strokeStyle = rgba(darken(C.gold, 0.5), 0.75); c.lineWidth = 0.8; c.beginPath(); c.arc(0, 0, 4.9, 0, Math.PI * 2); c.stroke(); } });
  ctx.restore();
  light('212 bonked', 1250, f ? 62 : 58, `700 14px ${HEAD}`, { align: 'right' });

  // --- bottom left: what he can do about it ---
  const dx = 52;
  const dy = 678;
  const ring = ellipse(dx, dy, 22, 22);
  under(ctx, K, ring, 0.5, 6, 3);
  if (f) {
    paint(ctx, K, ring, { col: mix(C.ironDark, '#22232a', 0.3), box: [dx - 22, dy - 22, dx + 22, dy + 22], kind: 'ball', tex: MAT.iron, texUnit: 1.4, ao: 0.7, gloss: 0.5, detail: (c) => { c.globalAlpha = 0.55; c.fillStyle = pattern(c, 'rust', 0.4, 3, 9); c.fillRect(dx - 22, dy - 22, 44, 44); c.globalAlpha = 1; } });
    paint(ctx, K, ellipse(dx, dy, 16.5, 16.5), { col: mix(C.copper, '#3a2414', 0.45), box: [dx - 16.5, dy - 16.5, dx + 16.5, dy + 16.5], kind: 'ball', tex: MAT.tin, ao: 0.9, gloss: 0.6 });
  } else {
    ctx.save(); ctx.fillStyle = rgba(INK, 0.9); ctx.fill(ring); ctx.strokeStyle = rgba(CREAM, 0.95); ctx.lineWidth = 2; ctx.stroke(ring); ctx.restore();
  }
  // how nearly ready: an arc round the rim
  ctx.save();
  ctx.strokeStyle = f ? '#f6a63a' : C.gold; ctx.lineWidth = f ? 2.6 : 3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(dx, dy, f ? 19.2 : 17.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * 0.72); ctx.stroke();
  // three arrows going up together
  ctx.strokeStyle = f ? '#f3e3bd' : CREAM; ctx.fillStyle = f ? '#f3e3bd' : CREAM; ctx.lineWidth = 1.7;
  for (const [ax, a] of [[-6.5, -0.32], [0, 0], [6.5, 0.32]]) {
    ctx.save(); ctx.translate(dx + ax, dy + 1); ctx.rotate(a);
    ctx.beginPath(); ctx.moveTo(0, 8); ctx.lineTo(0, -5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -10.5); ctx.lineTo(-3, -4.6); ctx.lineTo(3, -4.6); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
  light('Q: Volley', 86, 673, `800 15px ${HEAD}`);
  light('Right click: Firepot, 2 left', 86, 694, `800 15px ${HEAD}`);
}

// ---- the close-up sheet's interface pieces -----------------------------------------------------------------------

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

/** A small name under a figure. */
export function label(ctx, K0, text, x, y, o = {}) {
  const K = uiKit(K0);
  words(ctx, K, text, x, y, `${o.weight || 800} ${o.px || 11.5}px ${HEAD}`, o.col || CREAM, { align: o.align || 'center', stroke: rgba(INK, 0.92), sw: 3.4, shadow: 0.35, blur: 3 });
}

/** The tag that names the level, top left. */
export function levelTag(ctx, K0, x, y, text) {
  const K = uiKit(K0);
  ctx.font = `800 13px ${HEAD}`;
  const w = ctx.measureText(text).width + (K.forged ? 44 : 30);
  tag(ctx, K, x, y, w, 27, text, `800 13px ${HEAD}`);
}

/** Heart, bar and Fervor studs, as on the playing screen. */
export function vitals(ctx, K0, x, y, w) {
  const K = uiKit(K0);
  heart(ctx, K, x + 13, y + 10.5, 12.5);
  bar(ctx, K, x + 34, y, w - 34, 20, 0.62, K.forged ? '#c5322a' : '#c9432f');
  for (let i = 0; i < 5; i++) stud(ctx, K, x + 7.5 + i * 18.5, y + 39, 7, i < 3);
  words(ctx, K, 'Fervor +75%', x + 93, y + 43.5, `700 12px ${HEAD}`, CREAM, { stroke: rgba(INK, 0.94), sw: 3.2, shadow: 0.5 });
}

/** The button that starts a run. */
export function button(ctx, K0, x, y, w, h, text) {
  const K = uiKit(K0);
  const C = K.pal;
  if (K.forged) {
    const P = rrect(x, y, w, h, 6);
    under(ctx, K, P, 0.6, 8, 4);
    paint(ctx, K, P, {
      col: mix(C.ironDark, '#24252c', 0.25), box: [x, y, x + w, y + h], kind: 'cyl', axis: 'x', tex: MAT.iron, texUnit: 1.6, ao: 0.8, gloss: 0.6,
      detail: (c) => {
        c.globalAlpha = 0.6; c.fillStyle = pattern(c, 'rust', 0.5, x + 9, y + 3); c.fillRect(x, y, w, h); c.globalAlpha = 1;
        c.strokeStyle = 'rgba(0,0,0,0.55)'; c.lineWidth = 1.6; c.strokeRect(x + 5.5, y + 5.5, w - 11, h - 11); // a chased border
        c.strokeStyle = 'rgba(255,240,220,0.22)'; c.lineWidth = 1; c.strokeRect(x + 6.6, y + 6.6, w - 11, h - 11);
      },
    });
    for (const [nx, ny] of [[x + 9, y + 9], [x + w - 9, y + 9], [x + 9, y + h - 9], [x + w - 9, y + h - 9]]) nail(ctx, K, nx, ny, 2.4);
    // the words are cut in, and filled with something pale
    words(ctx, K, text, x + w / 2, y + h / 2 + 6, `900 20px ${HEAD}`, 'rgba(0,0,0,0.7)', { align: 'center' });
    words(ctx, K, text, x + w / 2, y + h / 2 + 7.4, `900 20px ${HEAD}`, '#f6e7c0', { align: 'center' });
    return;
  }
  const P = rrect(x, y, w, h, h / 2);
  under(ctx, K, P, 0.4, 6, 4);
  paint(ctx, K, P, { col: '#e9b541', box: [x, y, x + w, y + h], kind: 'cyl', axis: 'x', tex: [['mottle', 0.6, 'overlay', 0.3], ['grain', 0.3, 'overlay', 0.3]], ao: 0.4, shade: 0.9, light: 1.5, contourK: 2 });
  words(ctx, K, text, x + w / 2, y + h / 2 + 7, `900 20px ${HEAD}`, INK, { align: 'center' });
}

/**
 * An item card. `icon(ctx)` draws the thing itself, centred on (0, 0), about 56 across.
 * it: { name: [line, line], kind, stats: [..], flavour }
 */
export function itemCard(ctx, K0, x, y, w, h, it, icon) {
  const K = uiKit(K0);
  const C = K.pal;
  const f = K.forged;
  const rare = f ? '#2c5a86' : '#2a68a8';
  let P;
  if (f) {
    const r = rng(211);
    const pts = [];
    const n = 12;
    for (let i = 0; i <= n; i++) pts.push([x + (w * i) / n, y + (r() - 0.5) * 2.2, 0.35]);
    for (let i = 1; i < 8; i++) pts.push([x + w + (r() - 0.5) * 2.2, y + (h * i) / 8, 0.35]);
    for (let i = n; i >= 0; i--) pts.push([x + (w * i) / n, y + h + (r() - 0.5) * 2.2, 0.35]);
    for (let i = 7; i > 0; i--) pts.push([x + (r() - 0.5) * 2.2, y + (h * i) / 8, 0.35]);
    P = spline(pts, true, 0.45);
  } else P = rrect(x, y, w, h, 10);
  under(ctx, K, P, f ? 0.6 : 0.4, 10, 5);
  paint(ctx, K, P, {
    col: f ? C.vellum : C.paper, box: [x - 2, y - 2, x + w + 2, y + h + 2], kind: 'flat', face: [-0.2, -1], tex: f ? VELLUM : [['mottle', 0.8, 'overlay', 0.35], ['grain', 0.3, 'overlay', 0.35]], texUnit: f ? 1.5 : 1, ao: 0, shade: 0.5, contourK: 1.8,
    detail: (c) => {
      if (f) edgeTone(c, K, P, '#5a3a1c', 0.7, 9);
      if (f) { c.globalAlpha = 0.28; c.fillStyle = pattern(c, 'grime', 0.9, 4, 60); c.fillRect(x, y, w, h); c.globalAlpha = 1; }
      c.strokeStyle = rgba(f ? '#5a3d24' : INK, f ? 0.4 : 0.3); c.lineWidth = 1; c.strokeRect(x + 7, y + 7, w - 14, h - 14);
      c.strokeStyle = rgba(f ? '#5a3d24' : INK, 0.3); c.beginPath(); c.moveTo(x + 16, y + 106); c.lineTo(x + w - 16, y + 106); c.stroke();
    },
  });
  // the well the thing sits in
  const ix = x + 16; const iy = y + 18; const is = 70;
  const well = rrect(ix, iy, is, is, f ? 4 : 9);
  if (f) {
    const frame = rrect(ix - 4, iy - 4, is + 8, is + 8, 5);
    paint(ctx, K, frame, { col: mix(C.ironDark, '#24252c', 0.25), box: [ix - 4, iy - 4, ix + is + 4, iy + is + 4], kind: 'flat', face: [-0.4, -0.8], tex: MAT.iron, texUnit: 1.4, ao: 0.8, gloss: 0.4, detail: (c) => { c.globalAlpha = 0.55; c.fillStyle = pattern(c, 'rust', 0.45, 3, 3); c.fillRect(ix - 4, iy - 4, is + 8, is + 8); } });
    ctx.save(); const g = ctx.createRadialGradient(ix + is / 2, iy + is / 2, 4, ix + is / 2, iy + is / 2, is * 0.75); g.addColorStop(0, '#3b4161'); g.addColorStop(1, '#10121f'); ctx.fillStyle = g; ctx.fill(well); ctx.restore();
    for (const [nx, ny] of [[ix - 0.5, iy - 0.5], [ix + is + 0.5, iy - 0.5], [ix - 0.5, iy + is + 0.5], [ix + is + 0.5, iy + is + 0.5]]) nail(ctx, K, nx, ny, 2);
  } else {
    ctx.save(); const g = ctx.createRadialGradient(ix + is / 2, iy + is / 2 - 6, 4, ix + is / 2, iy + is / 2, is * 0.8); g.addColorStop(0, '#a9c3cf'); g.addColorStop(1, '#58788f'); ctx.fillStyle = g; ctx.fill(well); ctx.strokeStyle = rgba(INK, 0.85); ctx.lineWidth = 1.6; ctx.stroke(well); ctx.restore();
  }
  ctx.save(); ctx.translate(ix + is / 2, iy + is / 2 + 2); icon(ctx); ctx.restore();
  // what it is
  const tx = ix + is + 14;
  let px = 17; // the name is set as large as the card allows
  for (; px > 12; px -= 0.5) { ctx.font = `800 ${px}px ${HEAD}`; if (Math.max(...it.name.map((ln) => ctx.measureText(ln).width)) <= x + w - 14 - tx) break; }
  it.name.forEach((ln, i) => words(ctx, K, ln, tx, y + 42 + i * 21, `800 ${px}px ${HEAD}`, INK));
  words(ctx, K, it.kind, tx, y + 88, `800 11px ${HEAD}`, rare);
  // what it does
  it.stats.forEach((st, i) => {
    words(ctx, K, '+', x + 20, y + 128 + i * 21, `900 15px ${HEAD}`, f ? '#39622f' : '#3c7a35');
    words(ctx, K, st.replace(/^\+/, ''), x + 32, y + 128 + i * 21, `800 14px ${HEAD}`, INK);
  });
  // and what the narrator thinks of it
  ctx.font = `italic 700 12.5px ${BODY}`;
  wrap(ctx, it.flavour, w - 40).forEach((ln, i) => words(ctx, K, ln, x + 20, y + 174 + i * 15.5, `italic 700 12.5px ${BODY}`, mix(INK, f ? '#6b4a2a' : '#6a5a50', 0.45)));
  if (f) { // a seal for its rarity, pressed on over the corner
    const sx = x + w - 9; const sy = y + 9;
    const r = rng(9);
    const pts = [];
    for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; const rr = 15 + (r() - 0.5) * 4; pts.push([sx + Math.cos(a) * rr, sy + Math.sin(a) * rr]); }
    const S = spline(pts, true, 0.7);
    under(ctx, K, S, 0.5, 4, 2);
    paint(ctx, K, S, { col: '#2b5f96', box: [sx - 17, sy - 17, sx + 17, sy + 17], kind: 'ball', gloss: 1.1, ao: 0.9, light: 1.3, over: (c) => { c.strokeStyle = 'rgba(8,20,40,0.55)'; c.lineWidth = 1.4; c.beginPath(); c.arc(sx, sy, 9.5, 0, Math.PI * 2); c.stroke(); c.fillStyle = 'rgba(8,20,40,0.6)'; c.beginPath(); c.moveTo(sx - 4.4, sy + 3.6); c.quadraticCurveTo(sx - 4, sy - 5.4, sx, sy - 5.8); c.quadraticCurveTo(sx + 4, sy - 5.4, sx + 4.4, sy + 3.6); c.closePath(); c.fill(); c.beginPath(); c.arc(sx, sy + 5.2, 1.5, 0, Math.PI * 2); c.fill(); } });
  }
}

/** Short notes on what the level does: [[heading, text], ...]. */
export function captions(ctx, K0, x, y, w, items) {
  const K = uiKit(K0);
  let cy = y;
  for (const [head, text] of items) {
    words(ctx, K, head, x, cy + 10, `800 10.5px ${HEAD}`, K.forged ? '#f0b257' : '#f3c257', { shadow: 0.6, blur: 2 });
    ctx.font = `700 11.5px ${BODY}`;
    const lines = wrap(ctx, text, w);
    lines.forEach((ln, i) => words(ctx, K, ln, x, cy + 24 + i * 13.8, `700 11.5px ${BODY}`, '#f6ecd4', { shadow: 0.65, blur: 2 }));
    cy += 24 + lines.length * 13.8 + 1.5;
  }
}
