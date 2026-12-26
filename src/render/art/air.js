// The air between us and the picture: light pouring in from the sun's side, a breath of mist along the ground on a
// misty night, and a darkening toward the corners. Laid over the whole world, under the interface. It is all soft, so
// it is worked out small, once, and stretched over the view.

import { VIEW_H, VIEW_W } from '../../shared/contracts.js';
import { GROUND_SCREEN_Y as FLOOR } from '../camera.js';
import { enlarge, makeCanvas } from '../sprites.js';
import { mix, rgb } from './color.js';
import { clamp, hash } from './rand.js';

const Q = 0.25; // size it is baked at

/** Pixel by pixel: the browser's own gradients are dithered in a pattern that shows once they are stretched. */
function bakeAir(kit) {
  const w = VIEW_W * Q;
  const h = VIEW_H * Q;
  const img = makeCanvas(w, h);
  const c = img.getContext('2d');
  const data = c.createImageData(w, h);
  const d = data.data;
  const { level, light } = kit.K;
  const { sky, air, grade } = level;
  const [sun, haze, dark] = [sky.sun[2], air.haze, light.shadowCol].map(rgb);
  for (let j = 0, o = 0; j < h; j++) {
    const y = (j + 0.5) / Q;
    const mist = air.mist * 0.2 * clamp(y < FLOOR + 3 ? (y - FLOOR + 26) / 29 : (FLOOR + 22 - y) / 19);
    for (let i = 0; i < w; i++, o += 4) {
      const x = (i + 0.5) / Q;
      const pour = (0.12 + 0.06 * air.glow) * clamp(1 - Math.hypot(x + 60, y - FLOOR + 220) / 900);
      const out = Math.hypot(x - VIEW_W / 2, y - VIEW_H * 0.48);
      const corner = grade.vignette * clamp((out - VIEW_H * 0.42) / (VIEW_W * 0.72 - VIEW_H * 0.42));
      // three thin veils, one over the other
      let a = pour;
      const col = [...sun];
      for (const [veil, alpha] of [[haze, mist], [dark, corner]]) {
        if (alpha <= 0) continue;
        const both = alpha + a * (1 - alpha);
        for (let k = 0; k < 3; k++) col[k] += (veil[k] - col[k]) * (alpha / both);
        a = both;
      }
      d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = a * 255 + hash(i, j, 5) - 0.5;
    }
  }
  c.putImageData(data, 0, 0);
  return img;
}

/**
 * Call with the origin at the view's top-left corner.
 * @param {number} [day] under a light that has a night (art/style.js): how much of it is over, 0..1
 */
export function drawAir(g, day = 1) {
  let img = g.cache.get('air');
  if (!img) {
    const D = Math.min(g.S, 1);
    img = enlarge(bakeAir(g.kit), VIEW_W * D, VIEW_H * D);
    g.cache.set('air', img);
  }
  g.dev();
  g.ctx.drawImage(img, g.ox, g.oy, Math.round(VIEW_W * g.S), Math.round(VIEW_H * g.S));
  const { night } = g.kit.K.level;
  if (!night || day >= 1) return;
  g.ctx.globalCompositeOperation = 'multiply';
  g.ctx.fillStyle = mix(night.veil, '#ffffff', day);
  g.ctx.fillRect(g.ox, g.oy, Math.round(VIEW_W * g.S), Math.round(VIEW_H * g.S));
  g.ctx.globalCompositeOperation = 'source-over';
}
