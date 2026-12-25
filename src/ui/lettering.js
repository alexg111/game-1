// The name of the game, cast in bell metal and cracked like one. Painted on a canvas once its font is in.

import { h } from './dom.js';
import { mix, rgba } from '../render/art/color.js';
import { pattern } from '../render/art/tex.js';
import { rng } from '../render/art/rand.js';
import { makeCanvas } from '../render/sprites.js';

const DISPLAY = "'Grandstander', 'Trebuchet MS', sans-serif";

const FONT = '900 40px Grandstander';
let waiting = null;
/** Resolves when the lettering can be painted: the display font is in, or has had long enough to arrive. */
export function letters() {
  waiting ||= Promise.race([
    Promise.all([FONT, '800 20px Grandstander'].map((font) => document.fonts.load(font))).catch(() => null),
    new Promise((done) => { setTimeout(done, 1500); }),
  ]);
  return waiting;
}

const W = 660;
const H = 176;
const INK = '#231a22';
const CRACKED = 4; // which letter has the crack in it

/** The words' own shape, each letter a little out of line with the next. `each(ctx, letter, i)` draws one. */
function set(ctx, text, px, each) {
  const r = rng(19);
  ctx.font = `900 ${px}px ${DISPLAY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.lineJoin = 'round';
  const widths = [...text].map((ch) => ctx.measureText(ch).width * 0.97);
  let x = W / 2 - widths.reduce((sum, w) => sum + w, 0) / 2;
  [...text].forEach((ch, i) => {
    const u = i / (text.length - 1) * 2 - 1;
    ctx.save();
    ctx.translate(x + widths[i] / 2, 122 + 11 * u * u + (r() - 0.5) * 5);
    ctx.rotate(u * 0.05 + (r() - 0.5) * 0.05);
    each(ctx, ch, i);
    ctx.restore();
    x += widths[i];
  });
}

function paint(canvas, text) {
  const S = canvas.width / W;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(S, 0, 0, S, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.font = `900 100px ${DISPLAY}`;
  const px = Math.min(118, (100 * (W - 56)) / (ctx.measureText(text).width * 0.97));
  // the edge: a fine line of ink, and below it the thickness of the metal
  const deep = 7;
  ctx.save();
  ctx.shadowColor = 'rgba(16,9,20,0.65)'; ctx.shadowBlur = 14 * S; ctx.shadowOffsetY = 7 * S;
  set(ctx, text, px, (c, ch) => { c.strokeStyle = INK; c.lineWidth = 3.6; c.strokeText(ch, 0, deep); });
  ctx.restore();
  set(ctx, text, px, (c, ch) => { c.strokeStyle = INK; c.lineWidth = 3.4; for (let i = 0; i <= deep; i += 1.5) c.strokeText(ch, 0, i); });
  set(ctx, text, px, (c, ch) => { for (let i = deep; i > 0; i--) { c.fillStyle = mix('#8a5a2c', '#3a2216', i / deep); c.fillText(ch, 0, i); } });
  // the face, worked on a sheet of its own so that everything stays inside the letters
  const sheet = makeCanvas(canvas.width, canvas.height);
  const c = sheet.getContext('2d');
  c.setTransform(S, 0, 0, S, 0, 0);
  const metal = (dy) => { const g = c.createLinearGradient(0, dy - px * 0.74, 0, dy + px * 0.16); g.addColorStop(0, '#ffe9a6'); g.addColorStop(0.28, '#e9b652'); g.addColorStop(0.6, '#c58436'); g.addColorStop(1, '#80502a'); return g; };
  set(c, text, px, (g, ch) => { g.fillStyle = metal(0); g.fillText(ch, 0, 0); });
  c.globalCompositeOperation = 'source-atop';
  const lay = (name, unit, alpha, dx) => { c.globalAlpha = alpha; c.fillStyle = pattern(c, name, unit, dx, 7); c.fillRect(0, 0, W, H); c.globalAlpha = 1; };
  lay('lichen', 0.4, 0.75, 40); // verdigris, where rain has sat
  lay('rust', 0.4, 0.35, 90);
  const face = makeCanvas(canvas.width, canvas.height);
  const f = face.getContext('2d');
  f.drawImage(sheet, 0, 0);
  // overlays reach past the letters, so they are laid on a copy and cut back to the letters after
  f.setTransform(S, 0, 0, S, 0, 0);
  f.globalCompositeOperation = 'overlay'; f.globalAlpha = 0.55; f.fillStyle = pattern(f, 'mottle', 0.5, 3, 3); f.fillRect(0, 0, W, H); f.globalAlpha = 0.4; f.fillStyle = pattern(f, 'grain', 0.35, 0, 0); f.fillRect(0, 0, W, H); f.globalAlpha = 1;
  // the crack: down through the letter where one word becomes the other, and no intention of stopping
  f.globalCompositeOperation = 'source-over'; f.lineJoin = 'round'; f.lineCap = 'round';
  set(f, text, px, (g, ch, i) => {
    if (i !== CRACKED) return;
    g.scale(px / 100, px / 100);
    const run = (dx, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); [[-22, -92], [-13, -70], [-25, -56], [-9, -40], [-18, -24], [-7, -8], [-12, 12]].forEach(([x, y], k) => (k ? g.lineTo(x + dx, y) : g.moveTo(x + dx, y))); g.moveTo(-9 + dx, -40); g.lineTo(6 + dx, -47); g.lineTo(15 + dx, -36); g.lineTo(27 + dx, -40); g.stroke(); };
    run(1.5, 2.2, 'rgba(255,238,184,0.8)'); run(0, 3, '#2a1712');
  });
  f.globalCompositeOperation = 'destination-in'; f.setTransform(1, 0, 0, 1, 0, 0); f.drawImage(sheet, 0, 0);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(face, 0, 0);
  ctx.setTransform(S, 0, 0, S, 0, 0);
  // light on the upper left edge of every letter
  const lit = makeCanvas(canvas.width, canvas.height);
  const l = lit.getContext('2d');
  l.setTransform(S, 0, 0, S, 0, 0);
  set(l, text, px, (g, ch) => { g.fillStyle = rgba('#fffbe6', 0.85); g.fillText(ch, 0, 0); });
  l.globalCompositeOperation = 'destination-out';
  set(l, text, px, (g, ch) => { g.fillStyle = '#000'; g.fillText(ch, 1.5, 2.1); });
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(lit, 0, 0);
}

/** The title's heading: painted for the eye, plain text for everybody else. */
export function wordmark(text) {
  const canvas = h('canvas', { 'aria-hidden': 'true' });
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  canvas.width = Math.round(W * 1.5 * dpr);
  canvas.height = Math.round(H * 1.5 * dpr);
  letters().then(() => {
    paint(canvas, text);
    if (!document.fonts.check(FONT)) document.fonts.load(FONT).then(() => paint(canvas, text), () => null); // it came late after all
  });
  return h('h1', { class: 'bb-logo', 'aria-label': text }, canvas);
}
