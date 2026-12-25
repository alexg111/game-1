// Material textures, generated here with ImageData: nothing is loaded from a file. Each is a small tile that
// repeats without a seam. Grey tiles are used with 'overlay' or 'multiply'; coloured ones carry their own alpha.

import { hash, vnoise, fbm, clamp, smooth } from './rand.js';
import { makeCanvas } from '../sprites.js';

const tiles = new Map();

function tile(name, size, fn) {
  if (tiles.has(name)) return tiles.get(name);
  const cv = makeCanvas(size, size);
  const c = cv.getContext('2d');
  const img = c.createImageData(size, size);
  const d = img.data;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const px = fn(x, y, size);
      const i = (y * size + x) * 4;
      d[i] = px[0]; d[i + 1] = px[1]; d[i + 2] = px[2]; d[i + 3] = px.length > 3 ? px[3] : 255;
    }
  }
  c.putImageData(img, 0, 0);
  tiles.set(name, cv);
  return cv;
}
const grey = (v) => { const g = clamp(v, 0, 255); return [g, g, g]; };

const MAKERS = {
  // fine even grain around mid grey: for 'overlay'
  grain: () => tile('grain', 256, (x, y) => grey(128 + (hash(x, y, 11) - 0.5) * 70 + (vnoise(x / 4, y / 4, 12, 64) - 0.5) * 50)),
  // cloudy stains, white with darker patches: for 'multiply'
  blotch: () => tile('blotch', 256, (x, y) => grey(255 - 120 * smooth(0.42, 0.8, fbm(x / 32, y / 32, 21, 4, 8)))),
  // mottling around mid grey, larger than grain: for 'overlay'
  mottle: () => tile('mottle', 256, (x, y) => grey(128 + (fbm(x / 16, y / 16, 31, 4, 16) - 0.5) * 150)),
  // long streaks along y, around mid grey: wood grain, brushed cloth. For 'overlay'
  fiber: () => tile('fiber', 256, (x, y) => grey(128 + (fbm(x / 4, y / 64, 41, 3, 64, 4) - 0.5) * 150 + (hash(x, y >> 3, 42) - 0.5) * 22)),
  // woven cloth: a fine crossing of threads, for 'overlay'
  weave: () => tile('weave', 64, (x, y) => grey(128 + 34 * Math.sin(((x + y) * Math.PI) / 4) * Math.sin(((x - y) * Math.PI) / 4) + (hash(x, y, 51) - 0.5) * 40)),
  // coarse wool: soft bumps, for 'overlay'
  nap: () => tile('nap', 128, (x, y) => grey(128 + (fbm(x / 4, y / 4, 61, 3, 32) - 0.5) * 120 + (hash(x, y, 62) - 0.5) * 30)),
  // sparse dark pores: old bone, pitted iron. White with dark dots, for 'multiply'
  pits: () => tile('pits', 128, (x, y) => {
    const cell = 8;
    const n = 128 / cell;
    const cx = Math.floor(x / cell);
    const cy = Math.floor(y / cell);
    let v = 255;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const gx = (cx + i + n) % n;
      const gy = (cy + j + n) % n;
      if (hash(gx, gy, 71) > 0.5) continue;
      const px = (cx + i + hash(gx, gy, 72)) * cell;
      const py = (cy + j + hash(gx, gy, 73)) * cell;
      const r = 0.6 + hash(gx, gy, 74) * 1.3;
      const dd = Math.hypot(x - px, y - py);
      if (dd < r) v = Math.min(v, 120 + 135 * (dd / r));
    }
    return grey(v);
  }),
  // rust: orange-brown patches with their own alpha
  rust: () => tile('rust', 256, (x, y) => {
    const n = fbm(x / 32, y / 32, 81, 5, 8);
    const a = smooth(0.46, 0.66, n) * (0.75 + 0.25 * hash(x, y, 82));
    const t = fbm(x / 8, y / 8, 83, 3, 32);
    return [150 + 60 * t, 74 + 44 * t, 34 + 22 * t, 255 * a];
  }),
  // lichen and moss flecks: pale green and ochre spots with alpha
  lichen: () => tile('lichen', 256, (x, y) => {
    const n = fbm(x / 16, y / 16, 91, 4, 16);
    const a = smooth(0.55, 0.7, n) * (0.6 + 0.4 * hash(x, y, 92));
    const t = vnoise(x / 8, y / 8, 93, 32);
    return [150 + 50 * t, 160 + 30 * t, 95 + 30 * t, 255 * a];
  }),
  // speckled stone: for 'overlay'
  stone: () => tile('stone', 256, (x, y) => grey(128 + (hash(x, y, 101) - 0.5) * 60 + (fbm(x / 16, y / 16, 102, 4, 16) - 0.5) * 110)),
  // dirt: dark smears with alpha
  grime: () => tile('grime', 256, (x, y) => {
    const n = fbm(x / 32, y / 16, 111, 4, 8, 16);
    const a = smooth(0.5, 0.78, fbm(x / 32, y / 32, 112, 4, 8)) * 0.9;
    return [58 + 20 * n, 46 + 14 * n, 36 + 10 * n, 255 * a];
  }),
};

/** One job per texture, to make them all ahead of time. */
export const warmTextures = () => Object.keys(MAKERS).map((name) => () => { MAKERS[name](); });

/** The tile canvas of a texture. */
export const tileOf = (name) => MAKERS[name]();

/**
 * A repeating fill of a texture. `unit`: how many of the current drawing units one tile pixel covers, so a
 * texture keeps its grain size on the object whatever size the object is drawn at. `rot`: degrees, for grain
 * that should run another way.
 */
export function pattern(ctx, name, unit = 1, dx = 0, dy = 0, rot = 0) {
  const p = ctx.createPattern(tileOf(name), 'repeat');
  let m = new DOMMatrix([unit, 0, 0, unit, dx, dy]);
  if (rot) m = m.rotate(rot);
  p.setTransform(m);
  return p;
}

/** The usual texture stacks for the materials of this world, as `tex` lists for paint(). */
export const MAT = {
  bone: [['pits', 0.11, 'multiply', 0.55], ['mottle', 0.2, 'overlay', 0.4], ['grain', 0.09, 'overlay', 0.3]],
  iron: [['mottle', 0.22, 'overlay', 0.5], ['pits', 0.1, 'multiply', 0.35], ['grain', 0.07, 'overlay', 0.4]],
  tin: [['mottle', 0.25, 'overlay', 0.35], ['grain', 0.07, 'overlay', 0.3]],
  wood: [['fiber', 0.16, 'overlay', 0.75], ['mottle', 0.3, 'overlay', 0.3], ['grain', 0.09, 'overlay', 0.25]],
  woodAcross: [['fiber', 0.16, 'overlay', 0.75, 90], ['mottle', 0.3, 'overlay', 0.3], ['grain', 0.09, 'overlay', 0.25]],
  stone: [['stone', 0.3, 'overlay', 0.65], ['blotch', 0.45, 'multiply', 0.4], ['grain', 0.1, 'overlay', 0.3]],
  wool: [['nap', 0.13, 'overlay', 0.55], ['weave', 0.07, 'overlay', 0.35]],
  linen: [['weave', 0.07, 'overlay', 0.45], ['mottle', 0.25, 'overlay', 0.25]],
  leather: [['mottle', 0.18, 'overlay', 0.5], ['grain', 0.07, 'overlay', 0.4]],
  skin: [['mottle', 0.3, 'overlay', 0.22], ['grain', 0.08, 'overlay', 0.15]],
  earth: [['stone', 0.4, 'overlay', 0.6], ['blotch', 0.6, 'multiply', 0.5], ['grain', 0.25, 'overlay', 0.4]],
  feather: [['fiber', 0.1, 'overlay', 0.5, 20]],
};
