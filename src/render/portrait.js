// Portraits for the camp screens: one hero on a transparent background, drawn by the same code as in a mission.
//
//   drawPortrait(canvas, { classId, look, pose })
//
//   classId  a CLASS value; anything else is drawn as the Fletcher, as in the game
//   look     HeroStats.look (what is equipped); may be left out
//   pose     a HeroView anim: 'idle' (the default), 'run', 'jump', 'fall', 'dodge', 'slide', 'slam', 'glide', 'down'
//
// The caller sizes the canvas with CSS. This sets the canvas's backing store to that size in device pixels, clears
// it, and draws the hero as large as fits with a small margin. Call it again after the canvas changes size or the
// hero changes gear; it keeps nothing but caches.
//
// Portraits are made to stand side by side: every class is drawn at the same scale (the one at which the largest of
// them, with its largest weapon, still fits) and with its feet on the same line; each figure is centred sideways.

import { CLASS } from '../shared/contracts.js';
import { CLASSES, CLASS_IDS } from '../data/classes.js';
import { createGfx } from './gfx.js';
import { drawHero } from './heroes.js';
import { list } from './util.js';

const POSES = ['idle', 'run', 'jump', 'fall', 'dodge', 'slide', 'slam', 'glide', 'down'];
const AIM = -0.7; // radians: the weapon raised, which also keeps the figure compact
const MARGIN = 0.07; // share of the canvas kept clear on every side
const MAX_PIXEL_RATIO = 4;
const KNOWN = Object.values(CLASS);
/** What a hero covers when nothing can be measured: the standing Fletcher's box, relative to the feet. */
const FALLBACK = Object.freeze({ x0: -42, y0: -98, x1: 92, y1: 6 });

// Bounds are measured once per class, gear and pose by drawing the hero on a scratch canvas and reading it back.
const PROBE_W = 480;
const PROBE_H = 360;
const PROBE_X = 240; // where the feet stand on the scratch canvas
const PROBE_Y = 270;
let probe = null;
const measured = new Map();
const frames = new Map();
const states = new WeakMap(); // canvas -> { g, w, h }

function heroFor(classId, look, pose) {
  const moving = pose === 'run' || pose === 'dodge' || pose === 'slide';
  return {
    id: 0, classId, x: 0, y: 0, vx: moving ? 330 : 0, vy: 0, facing: 1, aim: AIM,
    anim: pose, animT: pose === 'run' ? 0.09 : 1, // mid-stride; flat out when down
    hp: 1, maxHp: 1, down: pose === 'down', invuln: false, firing: false, charge: 0, ability: null,
    look: look && typeof look === 'object' ? look : null,
  };
}

/** The box the drawn hero covers, relative to its feet, in world pixels. */
function boundsOf(hero) {
  const look = hero.look || {};
  const cls = KNOWN.includes(hero.classId) ? hero.classId : CLASS.FLETCHER;
  const key = `${cls}|${hero.anim}|${look.primary}|${look.heavy}|${look.helm}|${look.armor}|${look.boots}|${look.cloak}`;
  let box = measured.get(key);
  if (box) return box;
  box = FALLBACK;
  if (typeof document !== 'undefined') {
    if (!probe) {
      const canvas = document.createElement('canvas');
      canvas.width = PROBE_W;
      canvas.height = PROBE_H;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (ctx) probe = { ctx, g: createGfx(ctx) };
    }
    if (probe) {
      const { ctx, g } = probe;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, PROBE_W, PROBE_H);
      g.scale(1);
      g.origin(PROBE_X, PROBE_Y);
      g.t = 0;
      g.dirty();
      drawHero(g, hero, undefined, true);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      const data = ctx.getImageData(0, 0, PROBE_W, PROBE_H).data;
      let x0 = PROBE_W;
      let y0 = PROBE_H;
      let x1 = -1;
      let y1 = -1;
      for (let y = 0, i = 3; y < PROBE_H; y++) {
        for (let x = 0; x < PROBE_W; x++, i += 4) {
          if (data[i] < 16) continue;
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
        }
      }
      if (x1 >= 0) box = Object.freeze({ x0: x0 - PROBE_X, y0: y0 - PROBE_Y, x1: x1 + 1 - PROBE_X, y1: y1 + 1 - PROBE_Y });
    }
  }
  if (measured.size > 300) measured.clear(); // gear comes in a few dozen kinds; this is only a guard
  measured.set(key, box);
  return box;
}

/** The frame every portrait of a pose is fitted to: wide and tall enough for every class with any of its weapons. */
function frameOf(pose) {
  let frame = frames.get(pose);
  if (frame) return frame;
  let w = 0;
  let y0 = Infinity;
  let y1 = -Infinity;
  for (const id of CLASS_IDS) {
    const cls = CLASSES[id];
    for (const primary of [null, ...list(cls && cls.families)]) {
      const box = boundsOf(heroFor(id, primary ? { primary } : null, pose));
      w = Math.max(w, box.x1 - box.x0);
      y0 = Math.min(y0, box.y0);
      y1 = Math.max(y1, box.y1);
    }
  }
  frame = w > 0 ? { w, y0, y1 } : { w: FALLBACK.x1 - FALLBACK.x0, y0: FALLBACK.y0, y1: FALLBACK.y1 };
  frames.set(pose, frame);
  return frame;
}

/**
 * Draw one hero into `canvas`.
 * @param {HTMLCanvasElement} canvas sized by CSS; its backing store is set here
 * @param {{classId?: string, look?: object, pose?: string}} [options]
 */
export function drawPortrait(canvas, options) {
  const o = options && typeof options === 'object' ? options : {};
  const ctx = canvas && typeof canvas.getContext === 'function' ? canvas.getContext('2d') : null;
  if (!ctx) return;
  let state = states.get(canvas);
  if (!state) { state = { g: createGfx(ctx), w: 0, h: 0 }; states.set(canvas, state); }

  // The backing store follows the CSS size. A canvas with no CSS size takes its layout size from the backing store
  // itself; that case is recognised (its layout size is what was set here last time) and left alone, so it cannot grow.
  const dpr = Math.min(MAX_PIXEL_RATIO, (typeof window !== 'undefined' && window.devicePixelRatio) || 1);
  const cssW = canvas.clientWidth;
  const cssH = canvas.clientHeight;
  if (cssW > 0 && cssH > 0 && !(dpr !== 1 && cssW === state.w && cssH === state.h)) {
    const w = Math.max(1, Math.round(cssW * dpr));
    const h = Math.max(1, Math.round(cssH * dpr));
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    state.w = w;
    state.h = h;
  }
  const W = canvas.width;
  const H = canvas.height;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.clearRect(0, 0, W, H);

  const pose = POSES.includes(o.pose) ? o.pose : 'idle';
  const hero = heroFor(o.classId, o.look, pose);
  const own = boundsOf(hero);
  const frame = frameOf(pose);
  const top = Math.min(frame.y0, own.y0);
  const bottom = Math.max(frame.y1, own.y1);
  const fit = 1 - 2 * MARGIN;
  const S = Math.min((W * fit) / Math.max(frame.w, own.x1 - own.x0), (H * fit) / (bottom - top));
  if (!(S > 0)) return;
  const g = state.g;
  g.scale(S, true);
  g.origin(W / 2 - (S * (own.x0 + own.x1)) / 2, H / 2 - (S * (top + bottom)) / 2);
  g.t = 0;
  g.dirty();
  drawHero(g, hero, undefined, true);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
}
