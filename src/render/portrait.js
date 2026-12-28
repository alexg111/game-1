// Portraits for the camp screens: one hero on a transparent background, painted by the same code as in a mission.
//
//   drawPortrait(canvas, { classId, look, pose, close })
//
//   classId  a CLASS value; anything else is drawn as the Fletcher, as in the game
//   look     HeroStats.look (what is equipped); may be left out
//   pose     a HeroView anim: 'idle' (the default), 'run', 'jump', 'fall', 'dodge', 'slide', 'slam', 'glide', 'down'
//   close    head and shoulders of a standing hero, filling the canvas: for pictures of thumbnail size
//
// The caller sizes the canvas with CSS. This sets the canvas's backing store to that size in device pixels, clears
// it, and draws the hero as large as fits with a small margin. Call it again after the canvas changes size or the
// hero changes gear; a picture that has been painted once is kept and only copied after that.
//
// In play a hero is put together from baked parts; here he is painted in one go at the size he is shown, which is as
// good as he ever looks. It is always a fine afternoon in the camp, whatever hour the next mission is at.
//
// Portraits are made to stand side by side: every class is drawn at the same scale (the one at which the largest of
// them, with its largest weapon, still fits) and with its feet on the same line; each figure is centred sideways.

import { CLASS } from '../shared/contracts.js';
import { rgba } from './art/color.js';
import { wearOf } from './art/outfit.js';
import { kitFor } from './art/style.js';
import { paintHero } from './heroes.js';
import { heldAs } from './names.js';
import { makeCanvas } from './sprites.js';
import { table } from './util.js';

const MARGIN = 0.05; // share of the canvas kept clear on every side
const MAX_PIXEL_RATIO = 4;
const FINE = 2; // a small portrait is painted at least this many pixels a unit, and shrunk: thin things stay thin
const KNOWN = Object.values(CLASS);
const KEEP = 48; // pictures kept; a camp shows half a dozen

/** What the largest hero with the largest weapon covers in each pose, in units: how wide, and from where above his feet to where below. */
const FRAMES = {
  idle: [72, -102, 3], run: [80, -100, 4], jump: [72, -103, 3], fall: [76, -103, 1], dodge: [100, -91, 8],
  slide: [97, -74, 8], slam: [79, -104, 6], glide: [90, -103, 2], down: [114, -44, 12],
};
/** How each class likes to be painted: what it does with its hands (see the class's own art). */
const HANDS = {
  [CLASS.FLETCHER]: { aim: 24, raise: 1, pull: 1, hand: 1, loaded: true, kick: 0 },
  [CLASS.REAVER]: { aim: 6 },
  [CLASS.HEXER]: { aim: 20, raise: 0.7 },
  [CLASS.WARDEN]: { aim: 4, guard: 0 },
};

/** Where the middle of a close portrait is, from where he stands, and how much it shows (units): no cloak or weapon moves it. */
const CLOSE = table({
  [CLASS.FLETCHER]: [-4, -61, 45], [CLASS.REAVER]: [1, -56, 45], [CLASS.HEXER]: [4.3, -75, 56], [CLASS.WARDEN]: [6, -57, 45],
});

const pictures = new Map(); // what is in it -> { img, mid: the middle of the figure, foot: where it stands, ground: the line it stands on, in its pixels }
const states = new WeakMap(); // canvas -> { w, h }

/** The figure painted at `unit` pixels a unit, with `look` { primary, helm, armor, boots, cloak } on him, cut to what it covers. */
function pictureOf(classId, look, pose, unit) {
  const key = `${classId}|${Object.values(look).join()}|${pose}|${unit.toFixed(3)}`;
  let pic = pictures.get(key);
  if (pic) { pictures.delete(key); pictures.set(key, pic); return pic; } // the ones in use stay
  const kit = kitFor();
  const W = 210;
  const UP = 128;
  const sheet = makeCanvas(W * unit, (UP + 24) * unit);
  const c = sheet.getContext('2d', { willReadFrequently: true });
  c.setTransform(unit, 0, 0, unit, (W / 2) * unit, UP * unit);
  const moving = pose === 'run' || pose === 'dodge' || pose === 'slide';
  const hero = {
    id: 0, classId, vx: moving ? 330 : 0, facing: 1, aim: 0, anim: pose, animT: pose === 'run' ? 0.1 : 1, // mid-stride; flat out when down
    down: pose === 'down', firing: false, charge: 0, ability: null, look,
  };
  c.save();
  paintHero(c, kit, hero, HANDS[classId]);
  c.restore();
  // what it covers, leaving out the last wisp of a glow
  const { data, width, height } = c.getImageData(0, 0, sheet.width, sheet.height);
  let x0 = width; let x1 = -1; let f0 = width; let f1 = -1; // all of him, and what stands on the ground
  const low = (UP - 2) * unit;
  for (let y = 0, i = 3; y < height; y++) {
    for (let x = 0; x < width; x++, i += 4) {
      if (data[i] <= 40) continue;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y > low) { if (x < f0) f0 = x; if (x > f1) f1 = x; }
    }
  }
  // a little shade to stand on, behind everything
  const G = kit.K.light.ground;
  if (f1 > f0) {
    c.globalCompositeOperation = 'destination-over';
    c.setTransform(unit, 0, 0, unit * 0.13, (f0 + f1) / 2 + 3 * unit, UP * unit);
    const r = Math.min(34, 9 + ((f1 - f0) / unit) * 0.5);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, rgba(G.col, 0.42)); g.addColorStop(0.6, rgba(G.col, 0.24)); g.addColorStop(1, rgba(G.col, 0));
    c.fillStyle = g; c.fillRect(-r, -r, r * 2, r * 2);
  }
  pic = { img: sheet, mid: (x0 + x1) / 2, foot: (W / 2) * unit, ground: UP * unit };
  pictures.set(key, pic);
  if (pictures.size > KEEP) pictures.delete(pictures.keys().next().value);
  return pic;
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
  if (!state) { state = { w: 0, h: 0 }; states.set(canvas, state); }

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

  const pose = !o.close && Object.hasOwn(FRAMES, o.pose) ? o.pose : 'idle';
  const [wide, top, bottom] = FRAMES[pose];
  const classId = KNOWN.includes(o.classId) ? o.classId : CLASS.FLETCHER;
  const fit = 1 - 2 * MARGIN;
  const [closeX, closeY, span] = CLOSE[classId];
  const S = o.close ? Math.min(W, H) / span : Math.min((W * fit) / wide, (H * fit) / (bottom - top)); // canvas pixels a unit
  if (!(S > 0)) return;
  const over = Math.max(1, Math.ceil(FINE / S)); // painted this many times larger than shown
  const pic = pictureOf(classId, { primary: heldAs(o.look && o.look.primary), ...wearOf(o.look) }, pose, S * over);
  const x = Math.round(W / 2 - (o.close ? pic.foot / over + S * closeX : pic.mid / over));
  const y = Math.round(H / 2 - S * (o.close ? closeY : (top + bottom) / 2) - pic.ground / over);
  ctx.imageSmoothingEnabled = over > 1;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(pic.img, x, y, pic.img.width / over, pic.img.height / over);
}
