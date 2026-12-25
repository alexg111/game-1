// The air between us and the picture: light pouring in from the sun's side, a breath of mist along the ground on a
// misty night, and a darkening toward the corners. Laid over the whole world, under the interface. It is all soft, so
// it is baked small once and stretched over the view.

import { VIEW_H, VIEW_W } from '../../shared/contracts.js';
import { GROUND_SCREEN_Y as FLOOR } from '../camera.js';
import { makeCanvas } from '../sprites.js';
import { rgba } from './color.js';

const Q = 0.25; // size it is baked at

function bakeAir(kit) {
  const img = makeCanvas(VIEW_W * Q, VIEW_H * Q);
  const c = img.getContext('2d');
  const { level, light } = kit.K;
  const { sky, air, grade } = level;
  c.setTransform(Q, 0, 0, Q, 0, 0);
  const all = (fill) => { c.fillStyle = fill; c.fillRect(0, 0, VIEW_W, VIEW_H); };
  const sun = c.createRadialGradient(-60, FLOOR - 220, 0, -60, FLOOR - 220, 900);
  sun.addColorStop(0, rgba(sky.sun[2], 0.12 + 0.06 * air.glow));
  sun.addColorStop(1, rgba(sky.sun[2], 0));
  all(sun);
  if (air.mist > 0) {
    const m = c.createLinearGradient(0, FLOOR - 26, 0, FLOOR + 22);
    m.addColorStop(0, rgba(air.haze, 0)); m.addColorStop(0.6, rgba(air.haze, air.mist * 0.2)); m.addColorStop(1, rgba(air.haze, 0));
    c.fillStyle = m;
    c.fillRect(0, FLOOR - 26, VIEW_W, 48);
  }
  const v = c.createRadialGradient(VIEW_W / 2, VIEW_H * 0.46, VIEW_H * 0.42, VIEW_W / 2, VIEW_H * 0.5, VIEW_W * 0.72);
  v.addColorStop(0, rgba(light.shadowCol, 0));
  v.addColorStop(1, rgba(light.shadowCol, grade.vignette));
  all(v);
  return img;
}

/** Call with the origin at the view's top-left corner. */
export function drawAir(g) {
  let img = g.cache.get('air');
  if (!img) { img = bakeAir(g.kit); g.cache.set('air', img); }
  g.dev();
  g.ctx.drawImage(img, g.ox, g.oy, VIEW_W * g.S, VIEW_H * g.S);
}
