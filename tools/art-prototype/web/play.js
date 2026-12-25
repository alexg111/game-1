// The gameplay scene: the same moment as the approved mockup (same platforms, hero, crowd, tower, champion,
// interface and banner), redrawn at a realism level.

import { backdrop, bareTree } from './backdrop.js';
import { ground, headstone, tower, ledge, signpost, heap, pit, coin, gem, beam } from './props.js';
import { skeleton, jitter } from './skeleton.js';
import { fletcher, knight, crow, arrow } from './cast.js';
import { bake, put, groundShadow, glow } from './lib/paint.js';
import { rgba, mix, lighten } from './lib/color.js';
import { rng } from './lib/rand.js';
import { pattern } from './lib/tex.js';
import { hud, banner, damage, gravePips, bossBar } from './ui.js';

export const W = 1280;
export const H = 720;
export const GROUND = 600;

const SK = [-38, -88, 34, 6]; // room for a skeleton and whatever it is waving
const at = (ctx, x, y, fn, rot = 0, k = 1) => { ctx.save(); ctx.translate(x, y); if (rot) ctx.rotate(rot); if (k !== 1) ctx.scale(k, k); fn(); ctx.restore(); };

// the horde: [x, pose, what it wears and carries]
const RAGS = ['#8a7a5c', '#6f4a3c', '#5d6650', '#57493c', '#77705f'];
const FRONT = [
  [486, 'lurch', { weapon: 'club', rag: RAGS[0] }], [524, 'lurch', { weapon: 'club', hat: 'pan' }], [566, 'swing', { weapon: 'arm', rag: RAGS[1] }], [606, 'stride', { weapon: 'club', crack: true }],
  [648, 'wind', { weapon: 'club', hat: 'colander', rag: RAGS[2] }], [692, 'lurch', { weapon: 'club', gap: true, rag: RAGS[3] }], [778, 'stride', { weapon: 'club', rag: RAGS[4] }],
  [992, 'stride', { weapon: 'club', hat: 'pan', rag: RAGS[1] }], [1032, 'lurch', { weapon: 'club' }], [1070, 'wind', { weapon: 'arm', gap: true, rag: RAGS[0] }], [1108, 'stride', { weapon: 'club', hat: 'colander' }], [1142, 'lurch', { weapon: 'club', crack: true, rag: RAGS[2] }],
];
const BACK = [[505, 'stride'], [588, 'lurch'], [670, 'stride'], [735, 'lurch'], [1024, 'stride'], [1110, 'lurch']];
const LEDGE = [
  [452, 431, 'stride', { weapon: 'club', rag: RAGS[3] }], [764, 367, 'draw', { weapon: 'bow', hat: 'cap', rag: RAGS[2] }], [804, 367, 'lurch', { weapon: 'club' }], [852, 367, 'stride', { weapon: 'club', hat: 'pan', rag: RAGS[0] }],
  [900, 367, 'swing', { weapon: 'club', rag: RAGS[1] }], [944, 367, 'lurch', { weapon: 'club', gap: true }], [988, 367, 'draw', { weapon: 'bow', hat: 'cap', rag: RAGS[4] }],
];

/** An arrow in the air, its middle at (x, y), flying at `deg` (0: to the right; negative: climbing). */
function flight(ctx, K, x, y, deg, len = 30) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((deg * Math.PI) / 180);
  // the streak it leaves
  const g = ctx.createLinearGradient(-len * 2.3, 0, -len * 0.5, 0);
  g.addColorStop(0, rgba('#fff6dc', 0)); g.addColorStop(1, rgba('#fff6dc', 0.34));
  ctx.strokeStyle = g; ctx.lineWidth = 1.5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-len * 2.3, 0); ctx.lineTo(-len * 0.5, 0); ctx.stroke();
  ctx.scale(-1, 1);
  ctx.translate(len / 2, 0);
  arrow(ctx, K, len);
  ctx.restore();
}

/** Where an arrow has just landed: a flash, a puff of grave dust, and chips of bone on their way somewhere else. */
function burst(ctx, K, x, y, s = 1, seed = 1) {
  const C = K.pal;
  const r = rng(seed * 97);
  glow(ctx, x, y, 30 * s, '#fff1c8', 0.5);
  ctx.save();
  ctx.translate(x, y);
  // dust
  for (let i = 0; i < 7; i++) {
    const a = r() * Math.PI * 2; const d = (8 + r() * 13) * s; const rr = (4 + r() * 5) * s;
    const g = ctx.createRadialGradient(Math.cos(a) * d, Math.sin(a) * d, 0, Math.cos(a) * d, Math.sin(a) * d, rr);
    g.addColorStop(0, rgba(mix(C.bone, C.stone, 0.5), 0.5)); g.addColorStop(1, rgba(C.stone, 0));
    ctx.fillStyle = g; ctx.fillRect(Math.cos(a) * d - rr, Math.sin(a) * d - rr, rr * 2, rr * 2);
  }
  // the flash: thin rays
  ctx.fillStyle = rgba('#fffbe8', 0.85);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + r() * 0.5; const l = (8 + r() * 11) * s; const w = (0.9 + r() * 0.8) * s;
    ctx.save(); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(5 * s, -w); ctx.lineTo(5 * s + l, 0); ctx.lineTo(5 * s, w); ctx.closePath(); ctx.fill(); ctx.restore();
  }
  // chips of bone
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI * 0.15 + (r() - 0.5) * 2.6; const d = (14 + r() * 16) * s;
    ctx.save(); ctx.translate(Math.cos(a) * d, Math.sin(a) * d); ctx.rotate(r() * 6);
    ctx.fillStyle = C.bone; ctx.strokeStyle = rgba(K.light.shadowCol, 0.75); ctx.lineWidth = 0.6;
    ctx.beginPath(); ctx.moveTo(-2.2 * s, -0.8 * s); ctx.lineTo(1.8 * s, -1.2 * s); ctx.lineTo(2.4 * s, 0.9 * s); ctx.lineTo(-1.6 * s, 1.1 * s); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

/** Mist lying in the hollows behind the place where the fighting is: it sets the figures off against the dark. */
export function mistBehind(ctx, K, W, floor) {
  const air = K.level.air;
  if (!(air.mist > 0)) return;
  ctx.save();
  for (let i = 0; i < 3; i++) {
    const y = floor - 92 + i * 34;
    const gm = ctx.createLinearGradient(0, y - 52, 0, y + 52);
    gm.addColorStop(0, rgba(air.haze, 0)); gm.addColorStop(0.5, rgba(air.haze, air.mist * (0.34 + i * 0.1))); gm.addColorStop(1, rgba(air.haze, 0));
    ctx.fillStyle = gm; ctx.fillRect(0, y - 52, W, 104);
  }
  // and thicker banks of it here and there
  const r = rng(909);
  for (let i = 0; i < 16; i++) {
    const x = r() * W; const y = floor - 112 + r() * 96; const rx = 90 + r() * 190; const ry = 14 + r() * 22;
    ctx.save(); ctx.translate(x, y); ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, rgba(air.haze, air.mist * (0.1 + r() * 0.12))); g.addColorStop(1, rgba(air.haze, 0));
    ctx.fillStyle = g; ctx.fillRect(-rx, -rx, rx * 2, rx * 2);
    ctx.restore();
  }
  ctx.restore();
}

/** The air itself: light and haze over the whole picture, a darkening toward the corners, and a little grain. */
export function atmosphere(ctx, K, W, H, floor) {
  const lv = K.level;
  const air = lv.air;
  const k = W / 1280;
  // light pours in from the sun's side
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const g = ctx.createRadialGradient(-60, floor - 220, 0, -60, floor - 220, 900 * Math.max(k, 0.7));
  g.addColorStop(0, rgba(lv.sky.sun[2], 0.13 + 0.1 * (air.glow || 0))); g.addColorStop(1, rgba(lv.sky.sun[2], 0));
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.restore();
  // a last breath of mist along the ground, in front of everything
  if (air.mist > 0) {
    ctx.save();
    const gm = ctx.createLinearGradient(0, floor - 26, 0, floor + 22);
    gm.addColorStop(0, rgba(air.haze, 0)); gm.addColorStop(0.6, rgba(air.haze, air.mist * 0.2)); gm.addColorStop(1, rgba(air.haze, 0));
    ctx.fillStyle = gm; ctx.fillRect(0, floor - 26, W, 48);
    ctx.restore();
  }
  const gr = lv.grade;
  if (gr.tint) { ctx.save(); ctx.globalCompositeOperation = 'soft-light'; ctx.fillStyle = rgba(gr.tint, 0.3); ctx.fillRect(0, 0, W, H); ctx.restore(); }
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  const v = ctx.createRadialGradient(W / 2, H * 0.46, Math.min(W, H) * 0.42, W / 2, H * 0.5, Math.max(W, H) * 0.72);
  v.addColorStop(0, rgba(K.light.shadowCol, 0)); v.addColorStop(1, rgba(K.light.shadowCol, gr.vignette));
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  ctx.restore();
  ctx.save();
  ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = gr.grain;
  ctx.fillStyle = pattern(ctx, 'grain', 1 / K.S, 0, 0); ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

export function drawPlay(ctx, K) {
  const C = K.pal;
  const air = K.level.air;
  backdrop(ctx, K, W, H, GROUND);
  mistBehind(ctx, K, W, GROUND);

  // --- scenery ---
  bareTree(ctx, K, 104, 606, 250, 7, mix(C.woodDark, '#17121c', 0.5), mix(C.woodOld, K.light.keyCol, 0.15));
  at(ctx, 1030, 610, () => tower(ctx, K), (-3 * Math.PI) / 180);
  at(ctx, 70, 603, () => headstone(ctx, K, { w: 36, h: 62, seed: 1, tilt: -0.08 }));
  at(ctx, 152, 603, () => headstone(ctx, K, { kind: 'cross', w: 36, h: 56, seed: 2, tilt: 0.1 }));
  at(ctx, 250, 603, () => headstone(ctx, K, { w: 34, h: 46, seed: 3, tilt: 0.03, lines: false }));
  at(ctx, 567, 603, () => headstone(ctx, K, { kind: 'point', w: 32, h: 52, seed: 4, tilt: 0.06 }));
  ledge(ctx, K, 166, 436, 308, GROUND, [192, 436], 1);
  ledge(ctx, K, 718, 372, 334, GROUND, [744, 1014], 2);
  ground(ctx, K, W, H, GROUND);

  // --- the back of the crowd, set back in the air ---
  BACK.forEach(([x, pose], i) => {
    const spr = bake(K, SK, 0.86, (c, K2) => skeleton(c, K2, jitter(pose, 300 + i, 9), { weapon: 'club', seed: 40 + i, rag: i % 2 ? RAGS[i % 5] : null }));
    put(ctx, K, spr, x, 595, { haze: [mix(K.level.hills[2], K.light.shadowCol, 0.45), 0.6] });
  });

  at(ctx, 806, 600, () => signpost(ctx, K, 'MIND THE', 'GRAVE'), 0, 1.12);
  at(ctx, 936, 602, () => headstone(ctx, K, { w: 46, h: 80, seed: 6, text: 'BRB', px: 18, tilt: 0.02 }));
  at(ctx, 806, 603, () => heap(ctx, K, { w: 27 }));
  // the open grave, and the next one out of it
  const climber = bake(K, SK, 1, (c, K2) => skeleton(c, K2, 'climb', { sunk: 25, seed: 9 }));
  at(ctx, 880, 600, () => pit(ctx, K, () => put(ctx, K, climber, 4, 14)));

  // --- loot ---
  beam(ctx, K, 280, 598, 128);
  at(ctx, 280, 592, () => gem(ctx, K));
  for (const [x, y, k] of [[392, 594, 0], [410, 596, 1], [446, 594, 2]]) at(ctx, x, y, () => coin(ctx, K, k));

  // --- on the ledges ---
  LEDGE.forEach(([x, y, pose, o], i) => {
    const spr = bake(K, SK, 1, (c, K2) => skeleton(c, K2, jitter(pose, 500 + i, pose === 'draw' ? 2 : 7), { ...o, seed: 20 + i }));
    groundShadow(ctx, K, spr, x, y, { flat: 0.05, alpha: 0.8, foot: 12, dy: 0.5 });
    put(ctx, K, spr, x, y);
  });

  // --- crows ---
  [[250, 300, false, 0.9], [560, 330, false, 0.55], [704, 296, true, 0.85], [1180, 330, false, 0.7]].forEach(([x, y, helm, flap]) => {
    const spr = bake(K, [-22, -30, 24, 22], 1.3, (c, K2) => crow(c, K2, { helm, flap }));
    put(ctx, K, spr, x, y);
  });

  // --- the champion ---
  const kn = bake(K, [-100, -270, 70, 8], 1, (c, K2) => knight(c, K2, {}));
  groundShadow(ctx, K, kn, 1201, 603, { foot: 58, fx: 4, flat: 0.1 });
  put(ctx, K, kn, 1201, 603);

  // --- the front of the crowd ---
  const front = FRONT.map(([x, pose, o], i) => {
    const spr = bake(K, SK, 1, (c, K2) => skeleton(c, K2, jitter(pose, 700 + i, 7), { ...o, seed: 60 + i }));
    return [x, spr];
  });
  for (const [x, spr] of front) groundShadow(ctx, K, spr, x, 602, { foot: 13 });
  for (const [x, spr] of front) put(ctx, K, spr, x, 602);
  // one of them has just been shot off his feet
  const struck = bake(K, SK, 1, (c, K2) => skeleton(c, K2, 'hit', { weapon: 'club', seed: 3, crack: true }));
  groundShadow(ctx, K, struck, 640, 603, { alpha: 0.6, foot: 10 });
  put(ctx, K, struck, 634, 590, { rot: 0.2 });

  // --- the Fletcher ---
  const hero = bake(K, [-40, -100, 30, 6], 1, (c, K2) => fletcher(c, K2, {}), { flip: true });
  groundShadow(ctx, K, hero, 330, 601, { foot: 17 });
  put(ctx, K, hero, 330, 601);

  // --- arrows in the air, and where two have landed ---
  for (const [x, y] of [[470, 476], [570, 432], [660, 392]]) flight(ctx, K, x, y, -24);
  for (const [x, y] of [[462, 562], [598, 560]]) flight(ctx, K, x, y, -2);
  burst(ctx, K, 480, 556, 1, 1);
  burst(ctx, K, 752, 338, 0.9, 2);

  atmosphere(ctx, K, W, H, GROUND);

  // --- the interface ---
  gravePips(ctx, K, 880, 490, 4, 2);
  bossBar(ctx, K, 1204, 408, 92, 0.78);
  damage(ctx, K, '24!', 462, 512, (-8 * Math.PI) / 180, 22, false);
  damage(ctx, K, '71!!', 598, 492, (6 * Math.PI) / 180, 30, true);
  damage(ctx, K, '24!', 776, 296, (-6 * Math.PI) / 180, 22, false);
  banner(ctx, K, 640, 111.5, 472.3, 63, (-2 * Math.PI) / 180, 'BONG! Here they come!', 'From both sides. Rude.');
  hud(ctx, K, W, H);
}
