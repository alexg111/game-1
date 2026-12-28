// Pictures of items for the camp: one painting for each of the bases in src/data/items.js, and for each legendary.
//
//   drawItemIcon(canvas, baseId, { rarity, size })
//
//   baseId   an item base's id, or a legendary's; one this file has no painting of gets a plainer relative (by family, then by slot)
//   rarity   0..4: from rare up, a soft light in that rarity's colour lies behind the thing. May be left out
//   size     the canvas's width in CSS pixels, for a caller that has just measured it; by default it is read here
//
// The canvas is sized by CSS and square; its backing store is set here to the size in device pixels. A stash shows
// eighty of these at once, so each base is painted once, a few milliseconds a frame, brought down to each size it is
// wanted at once, and copied to every canvas that shows it. A canvas is empty (or shows the picture from another size)
// until its painting is ready, a few frames at the worst; warmItemIcons() paints them all ahead of time. Call again
// when the canvas changes size.
//
// The light is always the afternoon's, whatever hour the mission is: these lie on a card, not in a field.

import { BASE_BY_ID } from '../data/items.js';
import { ITEM_ART, ITEM_BOX } from './art/items.js';
import { rgba } from './art/color.js';
import { kitFor } from './art/style.js';
import { warmTextures } from './art/tex.js';
import { RARITY_COLOR } from './palette.js';
import { makeCanvas } from './sprites.js';

const SLICE = 7; // ms of painting a frame
const MAX_PIXEL_RATIO = 4;
const PAINTED = [128, 256, 512]; // sizes things are painted at: always at least 1.75 times the size shown, while there is one
const MAX_PIXELS = 6e6; // of finished pictures kept; the oldest go first (a window being resized asks for many sizes)
const GLOW = [0, 0, 0.3, 0.45, 0.6]; // how strongly each rarity shines behind its thing

// ---- painting in slices ----------------------------------------------------------------------------------------

const queue = [];
let running = false;

function slice() {
  const t0 = performance.now();
  while (queue.length > 0 && performance.now() - t0 < SLICE) queue.shift()();
  if (queue.length > 0) requestAnimationFrame(slice);
  else running = false;
}

/** Run these functions in order, a few milliseconds of them a frame. The camp paints its backdrop this way too. */
export function inSlices(...jobs) {
  queue.push(...jobs);
  if (!running) { running = true; requestAnimationFrame(slice); }
}

let texturesAsked = false;
/** Make the material textures ahead of the first painting: they are the slow part, and are made once. */
export function warmPaint() {
  if (texturesAsked) return;
  texturesAsked = true;
  inSlices(...warmTextures());
}

// ---- the pictures ----------------------------------------------------------------------------------------------

/** A plainer relative for a base without a painting: by weapon family or heavy kind, then by slot. */
const FAMILY = {
  shortbow: 'shortbow', longbow: 'longbow', crossbow: 'clatterbow', handaxe: 'handaxe', greataxe: 'greataxe', knife: 'breadknives', tome: 'unabridged',
  lob: 'firepot', bolt: 'ballistabolt', cone: 'thunderhorn', placed: 'powderkeg', drink: 'medicinalbrandy', rush: 'churchpew',
  helm: 'kettlehelm', armor: 'ringmail', boots: 'courierboots', cloak: 'grasshoppercape', trinket: 'magpiering',
};
function artOf(baseId) {
  if (Object.hasOwn(ITEM_ART, baseId)) return baseId;
  const base = BASE_BY_ID[baseId];
  return (base && FAMILY[base.family]) || 'magpiering';
}

const pictures = new Map(); // `art|px` -> finished picture, oldest first
const sizes = new Map(); // art -> px it was last finished at: a stand-in while another size is painted
const wanted = new Map(); // canvas -> { art, px, rarity }: what it is waiting for
const asked = new Set(); // `art|px` in the queue
let kept = 0;

const paintings = new Map(); // `art|size` -> the thing itself, large: kept, for the next size it is wanted at
/** The size to paint a thing at that will be shown `px` across. Bringing it down keeps a string or a stitch smooth. */
const paintedAt = (px) => PAINTED.find((size) => size >= px * 1.75) || PAINTED[PAINTED.length - 1];
function painting(art, size) {
  const key = `${art}|${size}`;
  let raw = paintings.get(key);
  if (!raw) {
    raw = makeCanvas(size, size);
    const c = raw.getContext('2d');
    c.setTransform(size / ITEM_BOX, 0, 0, size / ITEM_BOX, size / 2, size / 2);
    ITEM_ART[art](c, kitFor().KF);
    paintings.set(key, raw);
  }
  return raw;
}

function finish(art, px) {
  // laid on the card: its shadow falls away from the light
  const done = makeCanvas(px, px);
  const d = done.getContext('2d');
  d.imageSmoothingQuality = 'high';
  d.shadowColor = 'rgba(22,16,32,0.55)';
  d.shadowBlur = px * 0.05;
  d.shadowOffsetX = px * 0.018;
  d.shadowOffsetY = px * 0.035;
  d.drawImage(painting(art, paintedAt(px)), 0, 0, px, px);
  return done;
}

function show(canvas, picture, rarity) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  ctx.clearRect(0, 0, w, w);
  const shine = GLOW[rarity] || 0;
  if (shine > 0) {
    const g = ctx.createRadialGradient(w / 2, w * 0.48, 0, w / 2, w * 0.48, w * 0.5);
    g.addColorStop(0, rgba(RARITY_COLOR[rarity], shine));
    g.addColorStop(1, rgba(RARITY_COLOR[rarity], 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, w);
  }
  if (picture) ctx.drawImage(picture, 0, 0, w, w);
}

function make(art, px) {
  const key = `${art}|${px}`;
  asked.delete(key);
  const waiting = [...wanted].filter(([, want]) => want.art === art && want.px === px);
  if (waiting.length === 0) return; // everybody has gone, or wants another size by now
  const picture = finish(art, px);
  pictures.set(key, picture);
  sizes.set(art, px);
  kept += px * px;
  for (const [old, gone] of pictures) {
    if (kept <= MAX_PIXELS || gone === picture) break;
    pictures.delete(old);
    kept -= gone.width * gone.width;
  }
  for (const [canvas, want] of waiting) {
    wanted.delete(canvas);
    show(canvas, picture, want.rarity);
  }
}

/**
 * Show an item base's picture on a square canvas.
 * @param {HTMLCanvasElement} canvas
 * @param {string} baseId
 * @param {{rarity?:number, size?:number}} [options]
 */
export function drawItemIcon(canvas, baseId, { rarity = 0, size = canvas.clientWidth } = {}) {
  const dpr = Math.min(MAX_PIXEL_RATIO, window.devicePixelRatio || 1);
  const px = Math.round((size || canvas.width) * dpr);
  if (px < 1) return;
  if (canvas.width !== px || canvas.height !== px) { canvas.width = px; canvas.height = px; }
  const art = artOf(baseId);
  const key = `${art}|${px}`;
  const ready = pictures.get(key);
  show(canvas, ready || pictures.get(`${art}|${sizes.get(art)}`), rarity);
  if (ready) { wanted.delete(canvas); return; }
  wanted.set(canvas, { art, px, rarity });
  warmPaint();
  if (!asked.has(key)) { asked.add(key); inSlices(() => make(art, px)); }
}

let warmed = false;
/** Paint every item ahead of time, for a screen with a moment to spare (the title). */
export function warmItemIcons() {
  if (warmed) return;
  warmed = true;
  warmPaint();
  const size = paintedAt(48 * Math.min(MAX_PIXEL_RATIO, window.devicePixelRatio || 1));
  inSlices(...Object.keys(ITEM_ART).map((art) => () => { painting(art, size); }));
}

/** Resolves when nothing is waiting to be painted (for the harness, which takes pictures of the pictures). */
export function painted() {
  return new Promise((done) => {
    const look = () => { if (running) requestAnimationFrame(look); else done(); };
    look();
  });
}
