// Measurements for the report: what it costs to bake these figures at load, how much memory the sprites take,
// and how long a frame of blitting them takes. Run with `node render.mjs r1 bench --scale 1` (or 2).

import { skyCanvas, backdrop } from './backdrop.js';
import { skeleton, jitter, POSES } from './skeleton.js';
import { fletcher, knight, crow } from './cast.js';
import { ground, tower, ledge } from './props.js';
import { bake, put } from './lib/paint.js';
import { tileOf } from './lib/tex.js';

const now = () => performance.now();
const med = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];

/** A shadow baked once per pose: the silhouette laid flat, sheared and blurred, as a sprite of its own. */
function bakeShadow(K, spr) {
  const g = K.light.ground;
  const w = Math.ceil(spr.cv.width + spr.cv.height * g.shear + 40);
  const h = Math.ceil(spr.cv.height * g.flat + 40);
  const cv = new OffscreenCanvas(w, h);
  const c = cv.getContext('2d');
  const OFF = 30000;
  c.shadowColor = `rgba(8,11,28,${g.alpha})`;
  c.shadowBlur = g.blur * K.S;
  c.shadowOffsetX = OFF;
  c.setTransform(1, 0, -g.shear, -g.flat, 20 + spr.ox * K.S - OFF, 20);
  c.drawImage(spr.cv, -spr.ox * K.S, -spr.oy * K.S);
  return cv;
}

export function drawBench(ctx, K) {
  const out = [];
  const S = K.S;
  // 1. textures
  let t = now();
  for (const n of ['grain', 'blotch', 'mottle', 'fiber', 'weave', 'nap', 'pits', 'rust', 'lichen', 'stone', 'grime']) tileOf(n);
  out.push(`textures (11 tiles) ${(now() - t).toFixed(0)} ms`);
  // 2. baking figures
  const poses = Object.keys(POSES);
  const times = [];
  const sprites = [];
  for (let i = 0; i < 40; i++) {
    const pose = poses[i % poses.length];
    t = now();
    const spr = bake(K, [-38, -88, 34, 6], 1, (c, K2) => skeleton(c, K2, jitter(pose, i, 6), { weapon: i % 3 ? 'club' : 'arm', hat: ['pan', 'colander', null][i % 3], rag: i % 2 ? '#6f4a3c' : null, seed: i }));
    times.push(now() - t);
    sprites.push(spr);
  }
  const px = sprites[0].cv.width * sprites[0].cv.height;
  out.push(`skeleton pose: median ${med(times).toFixed(1)} ms, max ${Math.max(...times).toFixed(1)} ms, ${sprites[0].cv.width}x${sprites[0].cv.height} px = ${((px * 4) / 1024).toFixed(0)} KiB`);
  t = now(); const hero = bake(K, [-40, -100, 30, 6], 1, (c, K2) => fletcher(c, K2, {}), { flip: true }); const tHero = now() - t;
  out.push(`hero: ${tHero.toFixed(1)} ms, ${hero.cv.width}x${hero.cv.height} = ${((hero.cv.width * hero.cv.height * 4) / 1024).toFixed(0)} KiB`);
  t = now(); const kn = bake(K, [-100, -270, 70, 8], 1, (c, K2) => knight(c, K2, {})); const tKn = now() - t;
  out.push(`knight: ${tKn.toFixed(1)} ms, ${kn.cv.width}x${kn.cv.height} = ${((kn.cv.width * kn.cv.height * 4) / 1024).toFixed(0)} KiB`);
  t = now(); const cr = bake(K, [-22, -30, 24, 22], 1.3, (c, K2) => crow(c, K2, {})); const tCr = now() - t;
  out.push(`crow: ${tCr.toFixed(1)} ms, ${cr.cv.width}x${cr.cv.height} = ${((cr.cv.width * cr.cv.height * 4) / 1024).toFixed(0)} KiB`);
  t = now(); const shadows = sprites.map((s) => bakeShadow(K, s)); const tSh = (now() - t) / sprites.length;
  out.push(`shadow sprite: ${tSh.toFixed(2)} ms each, ${shadows[0].width}x${shadows[0].height} = ${((shadows[0].width * shadows[0].height * 4) / 1024).toFixed(0)} KiB`);
  // 3. the backdrop, baked once per area
  t = now(); const sky = skyCanvas(K, 1280, 604, 1); const tSky = now() - t;
  const bg = new OffscreenCanvas(1280 * S, 720 * S);
  const b = bg.getContext('2d');
  b.setTransform(S, 0, 0, S, 0, 0);
  t = now();
  backdrop(b, K, 1280, 720, 600);
  b.save(); b.translate(1030, 610); b.rotate(-0.052); tower(b, K); b.restore();
  ledge(b, K, 166, 436, 308, 600, [192, 436], 1);
  ledge(b, K, 718, 372, 334, 600, [744, 1014], 2);
  ground(b, K, 1280, 720, 600);
  const tBg = now() - t;
  out.push(`sky alone (1280x604, per pixel) ${tSky.toFixed(0)} ms; whole backdrop with tower, ledges and ground ${tBg.toFixed(0)} ms, ${bg.width}x${bg.height} = ${((bg.width * bg.height * 4) / 1048576).toFixed(1)} MiB`);
  // 4. frames: the backdrop, then N enemies as a shadow blit and a body blit each
  for (const n of [36, 90, 150]) {
    const ft = [];
    for (let f = 0; f < 120; f++) {
      t = now();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(bg, 0, 0);
      for (let i = 0; i < n; i++) {
        const k = (i * 7 + f) % sprites.length;
        const x = ((i * 137 + f * 3) % 1240) + 20;
        const y = 602 - (i % 5 === 0 ? 235 : 0);
        ctx.drawImage(shadows[k], Math.round(x * S - 20 - sprites[k].ox * S), Math.round(y * S - 20));
      }
      for (let i = 0; i < n; i++) {
        const k = (i * 7 + f) % sprites.length;
        const x = ((i * 137 + f * 3) % 1240) + 20;
        const y = 602 - (i % 5 === 0 ? 235 : 0);
        ctx.drawImage(sprites[k].cv, Math.round((x - sprites[k].ox) * S), Math.round((y - sprites[k].oy) * S));
      }
      ctx.drawImage(hero.cv, Math.round((330 - hero.ox) * S), Math.round((601 - hero.oy) * S));
      ctx.drawImage(kn.cv, Math.round((1201 - kn.ox) * S), Math.round((603 - kn.oy) * S));
      ctx.getImageData(0, 0, 1, 1); // make the canvas finish the work before the clock is read
      ft.push(now() - t);
    }
    out.push(`frame with ${n} enemies: median ${med(ft).toFixed(2)} ms, worst ${Math.max(...ft).toFixed(2)} ms`);
  }
  ctx.setTransform(S, 0, 0, S, 0, 0);
  // 5. the hero painted live instead of baked (one full paint)
  const lt = [];
  for (let i = 0; i < 12; i++) { t = now(); ctx.save(); ctx.translate(330, 601); ctx.scale(-1, 1); fletcher(ctx, K, { aim: 10 + i * 3 }); ctx.restore(); ctx.getImageData(0, 0, 1, 1); lt.push(now() - t); }
  out.push(`hero painted live (not baked): median ${med(lt).toFixed(1)} ms per paint`);
  console.log(`[r2] bench ${K.level.key} at ${S}x:\n  ${out.join('\n  ')}`);
  return out.join(' | ');
}
