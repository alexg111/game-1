// Working sheets: the figures large, for looking at the drawing while it is made.
//   rig   the skeleton in its poses        cast   the hero, the knight and the crows

import { skeleton, POSES, jitter } from './skeleton.js';
import { fletcher, knight, crow } from './cast.js';
import { bake, put, groundShadow } from './lib/paint.js';
import { rgba } from './lib/color.js';

function stage(ctx, K) {
  const g = ctx.createLinearGradient(0, 0, 0, 720);
  g.addColorStop(0, K.level.sky.high); g.addColorStop(0.7, K.level.sky.mid); g.addColorStop(1, K.level.hills[2]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = K.pal.grassDark; ctx.fillRect(0, 640, 1280, 80);
}
function label(ctx, text, x, y) {
  ctx.fillStyle = rgba('#ffffff', 0.9); ctx.font = "800 16px 'Grandstander'"; ctx.textAlign = 'center';
  ctx.fillText(text, x, y);
}

export function drawRig(ctx, K) {
  stage(ctx, K);
  const list = [
    ['stand', { weapon: 'club' }], ['lurch', { weapon: 'club', hat: 'pan' }], ['stride', { weapon: 'arm', hat: 'colander' }], ['swing', { weapon: 'club', crack: true, gap: true }],
    ['draw', { weapon: 'bow', hat: 'cap' }], ['wind', { weapon: 'club', hat: 'pan' }],
  ];
  const big = list.map(([pose, o]) => bake(K, [-34, -84, 30, 6], 4.6, (c, K2) => skeleton(c, K2, pose, o)));
  big.forEach((spr, i) => groundShadow(ctx, K, spr, 120 + i * 205, 640, { flat: 0.06 }));
  big.forEach((spr, i) => put(ctx, K, spr, 120 + i * 205, 640));
  list.forEach(([pose], i) => label(ctx, pose, 120 + i * 205, 690));
  // and at the size they are in play
  list.forEach(([pose, o], i) => {
    const spr = bake(K, [-34, -84, 30, 6], 1, (c, K2) => skeleton(c, K2, pose, o));
    put(ctx, K, spr, 60 + i * 60, 120);
  });
  ctx.textAlign = 'left';
  ctx.fillStyle = rgba('#ffffff', 0.95); ctx.font = "800 20px 'Grandstander'";
  ctx.fillText('One skeleton: one set of separate parts, placed by a table of joint angles', 420, 56);
  ctx.font = "700 15px 'Nunito'";
  ctx.fillText('Six poses here from the same bones. Hats, weapons and rags are parts too.', 420, 82);
  ctx.fillText('Top left: the same sprites at play size (60 px).', 420, 103);
  ctx.fillText('The light is turned into each part\u2019s own frame before it is shaded, so a limb stays lit from the same side however it is posed.', 420, 124);
}

export function drawCast(ctx, K) {
  stage(ctx, K);
  // the hero, facing right as he does in play
  const hero = bake(K, [-40, -100, 30, 6], 5.4, (c, K2) => fletcher(c, K2, {}), { flip: true });
  groundShadow(ctx, K, hero, 230, 640);
  put(ctx, K, hero, 230, 640);
  label(ctx, 'the Fletcher', 230, 690);
  const kn = bake(K, [-100, -270, 70, 8], 2.3, (c, K2) => knight(c, K2, {}));
  groundShadow(ctx, K, kn, 800, 640);
  put(ctx, K, kn, 800, 640);
  label(ctx, 'barrow knight', 800, 690);
  const c1 = bake(K, [-22, -30, 24, 22], 4.6, (c, K2) => crow(c, K2, { helm: true }));
  put(ctx, K, c1, 1110, 240);
  const c2 = bake(K, [-22, -30, 24, 22], 4.6, (c, K2) => crow(c, K2, { flap: 0.45 }));
  put(ctx, K, c2, 1110, 470);
  label(ctx, 'carrion crow', 1110, 690);
  // at play size
  const h1 = bake(K, [-40, -100, 30, 6], 1, (c, K2) => fletcher(c, K2, {}), { flip: true });
  put(ctx, K, h1, 60, 110);
  const k1 = bake(K, [-100, -270, 70, 8], 1, (c, K2) => knight(c, K2, {}));
  put(ctx, K, k1, 470, 290);
  const cc = bake(K, [-22, -30, 24, 22], 1, (c, K2) => crow(c, K2, { helm: true }));
  put(ctx, K, cc, 150, 80);
}
