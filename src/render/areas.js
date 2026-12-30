// Lingering areas: 'pool' (the heroes' own burning, frozen or blighted ground), 'hazard' (hostile fire left by a
// molten elite), 'telegraph' (a blast about to happen), 'volley' (the stretch of ground the Fletcher's arrows are
// landing on; the arrows themselves are projectiles), 'cataclysm' (the sky over the Hexer's storm), 'banner' (the Warden's
// Bulwark), 'card' (one a hero has left on the ground, to be seen by whoever is after them) and 'whirl' (the Reaver's spin). Ground marks are drawn under the characters; warning rings, hostile flames and
// the whirl are drawn over them, so a crowd can never hide a warning.
//
// A pool of no element is bees, gravy or mud. Three things can look like fire on the ground, and each has its own language: a friendly pool is low and golden, on
// singed turf; a hazard is tall and crimson, smoking, on ground burnt black and split by glowing cracks; a blast about
// to happen is a sphere of red light with a burning rim and a "!" over it, filling from the middle as its time runs out.

import { gravyPool, stewPool } from './art/arsenal.js';
import { BANNER_BOX, BANNER_FRAMES, banner } from './art/banner.js';
import { rgb, rgba } from './art/color.js';
import { bellShape } from './art/bellfounder.js';
import { boulder } from './art/siege.js';
import { clockWeight } from './art/escapement.js';
import { muck } from './art/items-outdoors.js';
import { FONT, thread } from './art/items-parts.js';
import { paint, poly, rrect } from './art/paint.js';
import { clamp as within, fbm, smooth } from './art/rand.js';
import { badFlame, bang, beeAt, billow, bubble, flame, haze, pixels, ramp, shard, snow, softSprite, twinkle, zap } from './bits.js';
import { elementColor } from './palette.js';
import { projectileSprite } from './projectiles.js';
import { TAU } from './shapes.js';
import { SLABS, slabOf } from './roof.js';
import { clamp, clamp01, frac, hash2, idNum, list, num, rand2 } from './util.js';

const FADE = 0.45; // seconds over which a pool dies away
const MAX_R = 1500; // no area is this big; guards the loops below against a wild radius
const radius = (a, d) => clamp(num(a.r, d), 0, MAX_R);
const UNIT = 100; // the radius these ground marks are baked at
const WEIGHT_UP = 60; // how far over the floor the middle of a weight's mark is (sim/escapement.js)
const WEIGHT_CHAIN = 560; // px of chain, which is more than a storey
const WEIGHT_FALL = 0.2; // seconds of the mark it is seen coming down in, then how long it stays, and how long it takes to go up again
const WEIGHT_STAYS = 0.3;
const WEIGHT_RISE = 0.6;

// ---- what is baked ---------------------------------------------------------------------------------------------

/** A patch of ground, 100 to each side and 13 deep, torn at the edge. at(depth 0..1, noise, x, y, out) paints it. */
const patch = (g, key, at) => softSprite(g, `area|${key}`, -108, -18, 108, 18, (c) => {
  pixels(c, -108, -18, 108, 18, (x, y, out) => {
    const n = fbm(x * 0.07 + 40, y * 0.16 + 9, 17, 4);
    const d = 1.08 - Math.hypot(x / 100, y / 13) - (n - 0.4) * 0.7;
    if (d > 0) at(within(d), n, x, y, out);
  });
});
const crack = (x, y) => 1 - Math.abs(fbm(x * 0.055 + 3, y * 0.17 + 5, 23, 3) * 2 - 1) * 7; // thin branching lines, 1 along the middle of one

const CHAR = rgb('#1c1210');
const EMBERS = ['#5a1a0c', '#c9471a', '#ff9f3c', '#ffe2a0'].map(rgb);
const LAVA = ['#3a0608', '#b5141a', '#ff4a26', '#ffc080'].map(rgb);
const GROUND = {
  fire: (d, n, x, y, out) => {
    const hot = smooth(0.5, 0.78, fbm(x * 0.16, y * 0.3, 29, 3)) * d;
    if (hot > 0.12) ramp(EMBERS, hot * 1.5, out); else { out[0] = CHAR[0]; out[1] = CHAR[1]; out[2] = CHAR[2]; }
    out[3] = smooth(0, 0.35, d) * 0.72;
  },
  hazard: (d, n, x, y, out) => {
    const hot = crack(x, y) * smooth(0.02, 0.3, d);
    if (hot > 0) ramp(LAVA, hot * 1.2, out); else { out[0] = CHAR[0] * 0.8; out[1] = CHAR[1] * 0.6; out[2] = CHAR[2] * 0.7; }
    out[3] = smooth(0, 0.22, d) * 0.94;
  },
  frost: (d, n, x, y, out) => {
    const rime = clamp01(0.45 + crack(x * 1.6, y) * 0.5 + (n - 0.4) * 1.4);
    ramp(ICE, rime, out);
    out[3] = smooth(0, 0.3, d) * (0.62 + 0.3 * rime);
  },
  blight: (d, n, x, y, out) => {
    const shine = smooth(0.56, 0.7, fbm(x * 0.05 + 7, y * 0.34, 37, 3));
    ramp(SLIME, 0.15 + n * 0.55 + shine * 0.5 + (d < 0.14 ? 0.3 : 0), out);
    out[3] = smooth(0, 0.12, d) * 0.88;
  },
  storm: (d, n, x, y, out) => {
    const hot = crack(x * 1.3, y) * d * 1.4;
    if (hot > 0) ramp(SPARKS, hot, out); else { out[0] = 42; out[1] = 36; out[2] = 46; }
    out[3] = smooth(0, 0.35, d) * 0.66;
  },
  radiant: (d, n, x, y, out) => { ramp(SPARKS, 0.55 + d * 0.45, out); out[3] = smooth(0, 0.7, d) * 0.7; },
};
const ICE = ['#5f8fb4', '#a9d2ea', '#e3f4fd', '#ffffff'].map(rgb);
const SLIME = ['#2c3f14', '#5b7a24', '#93b33f', '#e4f2a8'].map(rgb);
const SPARKS = ['#7a5a20', '#e8b83a', '#fff0a4', '#ffffff'].map(rgb);

/** Light lying on the ground and in the air just over it: 100 to each side. */
const light = (g, col) => softSprite(g, `area|light${col}`, -100, -46, 100, 24, (c) => { haze(c, 0, 4, 100, col, 0.62, 0.2); haze(c, 0, -2, 84, col, 0.34, 0.5); });

/** Light coming down on somewhere: 50 to each side at the foot and a little less further up, 280 high, in streaks, and gone before it is anywhere near what it comes from. */
const shaftOf = (g, el) => softSprite(g, `area|shaft${el}`, -58, -284, 58, 8, (c) => {
  const [main, pale] = elementColor(el).map(rgb);
  pixels(c, -58, -284, 58, 8, (x, y, out) => {
    const up = within(-y / 280);
    const u = Math.abs(x) / (50 - 12 * up);
    if (u > 1.1) return;
    const lit = (1 - u * u * 0.7) * (0.55 + 0.9 * fbm((x / (50 - 12 * up)) * 5 + 9, up * 0.5, 51, 3));
    for (let i = 0; i < 3; i++) out[i] = main[i] + (pale[i] - main[i]) * within(lit);
    out[3] = within(lit) * 0.84 * smooth(1.1, 0.72, u) * smooth(1, 0.3, up) * smooth(8, 0, y);
  });
});

/** A mote of fire on its way up. */
const mote = (g, col, core) => g.sprite(`area|mote${col}`, -5, -5, 5, 5, (c) => { haze(c, 0, 0, 5, col, 0.9); haze(c, 0, 0, 2, core, 1); });

const smoke = (g) => softSprite(g, 'area|smoke', -16, -16, 16, 16, (c) => billow(c, g.kit.K, '#2a2026', 9, 0.6));

/** The rim of a blast to come, radius 100: a ragged ring of heat. Its lower third is dimmer: that part is under the ground. */
const rimOf = (g, v) => softSprite(g, `area|rim${v}`, -114, -114, 114, 114, (c) => pixels(c, -114, -114, 114, 114, (x, y, out) => {
  const r = Math.hypot(x, y);
  if (r < 62 || r > 113) return;
  const n = fbm(x * 0.09 + v * 31, y * 0.09 + v * 17, 43, 3) - 0.5;
  const off = Math.abs(r - 99 - n * 9);
  const heat = 1 - off / 6;
  const glow = r < 99 ? 1 - (99 - r) / 36 : 1 - (r - 99) / 13;
  ramp(LAVA, heat > 0 ? 0.55 + heat * 0.5 : 0.5, out);
  out[3] = (heat > 0 ? 0.35 + 0.65 * smooth(0, 0.6, heat) : 0.35 * within(glow) ** 2) * (1 - 0.72 * smooth(16, 44, y));
}));
const fillOf = (g) => softSprite(g, 'area|fill', -100, -100, 100, 100, (c) => {
  const f = c.createRadialGradient(0, 0, 0, 0, 0, 98);
  for (const [t, a] of [[0, 0.3], [0.5, 0.34], [0.85, 0.5], [1, 0.66]]) f.addColorStop(t, rgba('#d8281a', a));
  c.fillStyle = f; c.beginPath(); c.arc(0, 0, 98, 0, TAU); c.fill();
  c.globalCompositeOperation = 'destination-out';
  const d = c.createLinearGradient(0, 16, 0, 60);
  d.addColorStop(0, 'rgba(0,0,0,0)'); d.addColorStop(1, 'rgba(0,0,0,0.65)');
  c.fillStyle = d; c.fillRect(-100, 0, 200, 100);
});

/** The band of light the arrows are about to come down on, 100 to each side. */
const band = (g) => softSprite(g, 'area|band', -100, -30, 100, 16, (c) => {
  haze(c, 0, 3, 104, '#ffc23c', 1, 0.15);
  c.fillStyle = 'rgba(255, 222, 130, 0.5)';
  for (const [h, a] of [[8, 0.35], [4.5, 0.5], [2, 1]]) { c.globalAlpha = a; c.fillRect(-100, 3 - h / 2, 200, h); }
  c.globalAlpha = 1;
  c.globalCompositeOperation = 'source-atop';
  const m = c.createLinearGradient(-100, 0, 100, 0);
  m.addColorStop(0, 'rgba(255, 246, 210, 0.9)'); m.addColorStop(0.1, 'rgba(255, 246, 210, 0)'); m.addColorStop(0.9, 'rgba(255, 246, 210, 0)'); m.addColorStop(1, 'rgba(255, 246, 210, 0.9)');
  c.fillStyle = m; c.fillRect(-100, -30, 200, 46); // brighter at each end, so it is clear where it stops
});
const post = (g) => softSprite(g, 'area|post', -9, -46, 9, 8, (c) => { c.scale(0.2, 1); haze(c, 0, -14, 32, '#ffd978', 0.85); c.scale(1.6, 0.18); haze(c, 0, 14, 28, '#fff3c4', 0.9); });

/** Three sweeps of steel, seen from straight above: each a bright edge with the air it has cut trailing behind it. */
const sweep = (g) => softSprite(g, 'area|sweep', -104, -104, 104, 104, (c) => pixels(c, -104, -104, 104, 104, (x, y, out) => {
  const r = Math.hypot(x, y);
  if (r < 58 || r > 103) return;
  const turn = frac(Math.atan2(y, x) / TAU + 1) * 3; // which of the three, and how far along it
  const t = (turn % 1) * 1.18; // 0 at the tail, 1 at the blade
  if (t > 1) return;
  const wide = 6 + 34 * t;
  const body = within((r - (101 - wide)) / wide) * (r < 101 ? 1 : (103 - r) / 2);
  const edge = within(1 - Math.abs(r - 98.5) / (1.4 + 2.6 * t));
  const [red, green, blue] = turn < 1 ? [255, 224, 150] : [238, 244, 250];
  out[0] = red; out[1] = green; out[2] = blue;
  out[3] = Math.min(1, body * body * 0.55 * t + edge * t * 1.1) * smooth(1, 0.97, t);
}));

// ---- the areas -------------------------------------------------------------------------------------------------

function pool(g, a, id) {
  const ctx = g.ctx;
  const el = elementColor(a.element) ? a.element : 'fire';
  const col = elementColor(el);
  const k = clamp01(num(a.ttl, 9) / FADE);
  const r = radius(a, 60) * (0.55 + 0.45 * k);
  const x = num(a.x);
  const y = num(a.y);
  const deep = clamp(r * 0.13, 6, 13) / 13;
  const s = patch(g, el, GROUND[el]);
  ctx.globalAlpha = k;
  g.blitXY(s, x, y + 4, (r / UNIT) * s.up, deep * s.up);
  const l = light(g, el === 'fire' ? '#ff9a3a' : col[0]);
  ctx.globalAlpha = k * (0.75 + 0.12 * Math.sin(g.t * 9 + id) + 0.08 * Math.sin(g.t * 23));
  g.blitXY(l, x, y, (r / 78) * l.up, l.up);
  ctx.globalAlpha = 1;
  const n = Math.max(2, Math.floor(r / (el === 'fire' ? 11 : 15)));
  const tick = Math.floor(g.t * 12);
  for (let i = 0; i < n; i++) {
    const fx = x - r * 0.84 + ((i + 0.5) * r * 1.68) / n + (rand2(i, id + 3) - 0.5) * 7;
    const size = (0.7 + 0.5 * rand2(i, id)) * (0.35 + 0.65 * k);
    if (el === 'fire') g.blitK(flame(g, (tick + i * 5 + id) % 6), fx, y + 3 + (i % 3) * 2, size);
    else if (el === 'frost') g.blitK(shard(g), fx, y + 3 + (i % 3) * 2, size);
    else if (el === 'storm') {
      if (hash2(i + id, tick) % 3) g.blit(zap(g, (tick + i) % 3), fx, y - 4 - (hash2(i, tick) % 12));
    } else if (el === 'blight') {
      const p = frac(g.t * 0.8 + rand2(i, id));
      g.blitK(bubble(g), fx, y - p * 20, (1.2 - p * 0.7) * size);
    } else g.blitK(twinkle(g), fx, y - 6 - rand2(i, id + 7) * 12, 0.3 + 0.6 * Math.abs(Math.sin(g.t * 4 + i * 1.9)));
  }
  if (el === 'fire') rising(g, x, y, r, 4, id, mote(g, '#ff9a34', '#fff0b8'), k);
  else if (el === 'frost') rising(g, x, y, r, 4, id, snow(g), k * 0.8);
}

/** A shaft of light: behind whoever stands in it, and (front) a little of it before them. There is always dust in one. */
function shaft(g, a, id, front) {
  const { ctx } = g;
  const el = elementColor(a.element) ? a.element : 'radiant';
  const [main, pale] = elementColor(el);
  const [x, y, r, high] = [num(a.x), num(a.y), radius(a, 50), num(a.high)];
  const k = clamp01(num(a.ttl, 9) / FADE);
  const s = shaftOf(g, el);
  const draw = (alpha) => { ctx.globalAlpha = alpha * k; g.blitXY(s, x, y + 3, (r / 50) * s.up, (high / 280) * s.up); };
  if (front) { draw(0.3); ctx.globalAlpha = 1; return; }
  const l = light(g, main);
  ctx.globalAlpha = 0.8 * k;
  g.blitXY(l, x, y, (r / 70) * l.up, 0.8 * l.up);
  draw(0.86 + 0.06 * Math.sin(g.t * 2.3 + id));
  const m = mote(g, main, pale);
  for (let i = 0; i < 9; i++) {
    const p = frac(g.t * (0.05 + 0.05 * rand2(i, id)) + rand2(i, id + 11));
    ctx.globalAlpha = k * Math.sin(p * Math.PI) * (0.55 + 0.45 * Math.sin(g.t * 2 + i * 1.9));
    g.blitK(m, x + (rand2(i, id + 5) * 2 - 1) * r * 0.75 + Math.sin(g.t * 0.8 + i * 2) * 6, y - high * (0.06 + 0.7 * (1 - p)), 0.5 + 0.4 * rand2(i, id + 3));
  }
  ctx.globalAlpha = 1;
}

/** What a pump leaves behind, gravy, or a pot, dinner, or a pair of boots, mud. */
function puddle(g, a, id) {
  const k = clamp01(num(a.ttl, 9) / FADE);
  const s = a.by === 'unwipedboots' ? g.sprite('area|mud', -48, -9, 48, 9, (c) => mudPool(c, g.kit.K)) : a.by === 'stockpot' ? g.sprite('area|stew', -48, -9, 48, 9, (c) => stewPool(c, g.kit.K)) : g.sprite('area|gravy', -48, -9, 48, 9, (c) => gravyPool(c, g.kit.K));
  g.ctx.globalAlpha = k;
  g.blitXY(s, num(a.x), num(a.y) + 2 + (id % 3), ((id % 2 ? -1 : 1) * radius(a, 48)) / 48, 0.9);
  g.ctx.globalAlpha = 1;
}

const mudPool = (c, K) => muck(c, K, [[-46, 1], [-37, -3.6], [-26, -2.4], [-14, -5.4], [2, -4], [15, -6.2], [30, -3], [46, 0.6], [35, 4.6], [20, 3.4], [6, 6.6], [-10, 4.6], [-25, 6], [-39, 3.6]], [-46, -6.2, 46, 6.6]);

/** Back in five minutes. A card on a little easel, and how far off it is not to be believed. */
function card(g, a, id) {
  const { ctx } = g;
  const x = num(a.x);
  const y = num(a.y);
  const r = radius(a, 110);
  const ttl = num(a.ttl, 9);
  const l = light(g, '#ffe2a0');
  ctx.globalAlpha = 0.5;
  g.blitXY(l, x, y, (r / 88) * l.up, 0.7 * l.up);
  g.world();
  ctx.globalAlpha = 0.5 + 0.2 * Math.sin(g.t * 6);
  ctx.strokeStyle = '#fff3cf'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.ellipse(x, y + 3, r, r * 0.055, 0, 0, TAU); ctx.stroke();
  ctx.globalAlpha = 1;
  const s = g.sprite('@area|card', -25, -44, 25, 4, (c) => { // ("@": it has words on it)
    const { K } = g.kit;
    for (const d of [-1, 1]) thread(c, K, [[d * 3, -30], [d * 13, 1]], K.pal.wood, 2);
    thread(c, K, [[0, -30], [1, -1]], K.pal.woodDark, 1.6);
    paint(c, K, rrect(-21, -41, 42, 27, 1.6), { col: '#fbf3dc', box: [-21, -41, 21, -14], kind: 'flat', face: [-0.2, -0.4], ao: 0.3, shade: 0.7, detail: (cx) => { cx.strokeStyle = 'rgba(150,44,34,0.9)'; cx.lineWidth = 1.2; cx.strokeRect(-19, -39, 38, 23); cx.fillStyle = 'rgba(40,28,30,0.95)'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.font = `900 8.4px ${FONT}`; cx.fillText('BACK IN', 0, -32.4, 34); cx.fillText('5 MINS', 0, -22.6, 34); } });
    paint(c, K, poly([[-16, -14], [16, -14], [16, -12], [-16, -12]]), { col: K.pal.wood, box: [-16, -14, 16, -12], kind: 'cyl', axis: 'x', ao: 0.4 });
  });
  g.blitRot(s, x, y, ttl < 0.8 ? Math.sin(g.t * 46 + id) * 0.09 : 0); // it has begun to have doubts
}

/** What a beehive leaves behind: nothing on the ground, and a good deal in the air. */
function swarm(g, a, id) {
  const { ctx } = g;
  const k = clamp01(num(a.ttl, 9) / FADE);
  const r = radius(a, 60);
  const x = num(a.x);
  const y = num(a.y);
  const s = smoke(g);
  ctx.globalAlpha = 0.16 * k; // the thick of it
  for (let i = 0; i < 4; i++) g.blitXY(s, x + Math.sin(g.t * 1.3 + i * 1.7) * r * 0.5, y - 34 + Math.cos(g.t * 1.7 + i) * 12, (r / 34) * s.up, 2.2 * s.up);
  ctx.globalAlpha = k;
  const n = clamp(Math.round(r / 6), 6, 26);
  for (let i = 0; i < n; i++) { // each on a loop of its own, facing the way it goes
    const w = 2.6 + 3 * rand2(i, id);
    const at = g.t * w + i * 2.4;
    const wide = r * (0.35 + 0.6 * rand2(i, id + 5));
    const high = 14 + 24 * rand2(i, id + 9);
    const b = beeAt(g, Math.floor(g.t * 30 + i) % 2);
    const heading = Math.atan2(2 * high * Math.cos(at * 2), wide * Math.cos(at));
    g.blitRot(b, x + Math.sin(at) * wide, y - 40 + Math.sin(at * 2) * high, heading);
  }
  ctx.globalAlpha = 1;
}

/** A few small lights rising out of a stretch of ground and going out. */
function rising(g, x, y, r, n, id, s, k) {
  for (let i = 0; i < n; i++) {
    const p = frac(g.t * (0.5 + 0.3 * rand2(i, id)) + rand2(i, id + 11));
    g.ctx.globalAlpha = k * (1 - p) * Math.min(1, p * 6);
    g.blit(s, x + (rand2(i + Math.floor(g.t), id) * 2 - 1) * r * 0.8 + Math.sin(g.t * 3 + i * 2) * 5, y - p * 52);
  }
  g.ctx.globalAlpha = 1;
}

/** The burnt patch under a hazard. (x, y) is where the molten elite stood: the fire spreads r to each side. */
function scorch(g, a, id) {
  const ctx = g.ctx;
  const k = clamp01(num(a.ttl, 9) / FADE);
  const r = radius(a, 34) * (0.55 + 0.45 * k);
  const x = num(a.x);
  const y = num(a.y);
  const s = patch(g, 'hazard', GROUND.hazard);
  ctx.globalAlpha = Math.min(1, k * 1.5);
  g.blitXY(s, x, y + 4, ((r + 6) / UNIT) * s.up, (clamp(r * 0.26, 8, 14) / 13) * s.up);
  const l = light(g, '#ff2a18');
  ctx.globalAlpha = k * (0.8 + 0.2 * Math.sin(g.t * 13 + id));
  g.blitXY(l, x, y, (r / 62) * l.up, 1.25 * l.up);
  ctx.globalAlpha = 1;
}

/** A hazard's flames, drawn over whoever is standing in them. They flicker, and die down as the fire burns out. */
function hazardFlames(g, a, id) {
  const ctx = g.ctx;
  const k = clamp01(num(a.ttl, 9) / FADE);
  const r = radius(a, 34) * (0.55 + 0.45 * k);
  const x = num(a.x);
  const y = num(a.y);
  const n = clamp(Math.round(r / 10), 2, 24);
  const tick = Math.floor(g.t * 12);
  const s = smoke(g);
  for (let i = 0; i < Math.min(4, 1 + r / 30); i++) { // black smoke going up from it
    const p = frac(g.t * 0.55 + rand2(i, id + 5));
    ctx.globalAlpha = 0.5 * k * (1 - p) * Math.min(1, p * 5);
    g.blitK(s, x + (rand2(i, id) * 2 - 1) * r * 0.6 + p * 12, y - 26 - p * 52, (0.7 + p) * s.up);
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < n; i++) {
    const u = n > 1 ? i / (n - 1) : 0.5;
    const mid = 1 - Math.abs(u - 0.5) * 0.9; // tallest in the middle
    const size = (0.72 + 0.5 * mid + 0.2 * rand2(i, id)) * (0.4 + 0.6 * k);
    g.blitK(badFlame(g, (tick + i * 5 + id) % 6), x - r * 0.84 + u * r * 1.68, y + 4 + (i % 2) * 3, size);
  }
  rising(g, x, y - 10, r, 3, id, mote(g, '#ff4a26', '#ffd8a8'), k);
}

/** Draw something that must not show through the soil: nothing lands below the front edge of the ground at `gy`. */
function aboveGround(g, gy, fn) {
  const { ctx } = g;
  g.world();
  ctx.save();
  ctx.beginPath(); ctx.rect(-1e6, gy - 1e6, 2e6, 1e6 + 14); ctx.clip();
  fn();
  ctx.restore();
  g.dirty();
}

function telegraphFill(g, a, progress) {
  const ctx = g.ctx;
  const x = num(a.x);
  const y = num(a.y);
  const r = radius(a, 60);
  const s = fillOf(g);
  ctx.globalAlpha = (0.42 + 0.14 * Math.sin(g.t * 14)) * (a.by === 'lob' ? 0.55 : 1); // (there may be a good many of those)
  g.blitK(s, x, y, (r / 98) * s.up);
  if (progress > 0) { ctx.globalAlpha = 0.75; g.blitK(s, x, y, ((r * progress) / 98) * s.up); } // fills up as time runs out
  ctx.globalAlpha = 1;
}

function telegraphRing(g, a) {
  const ctx = g.ctx;
  const x = num(a.x);
  const y = num(a.y);
  const r = radius(a, 60);
  const s = rimOf(g, Math.floor(g.t * 12) % 3);
  g.blitK(s, x, y, (r / 99) * s.up);
  const m = mote(g, '#ff4a26', '#ffd8a8');
  for (let i = 0; i < 9; i++) { // embers coming off the rim
    const p = frac(g.t * 1.1 + i * 0.37);
    const b = -Math.PI * (0.06 + 0.88 * rand2(i, Math.floor(g.t * 1.1 + i * 0.37)));
    ctx.globalAlpha = 1 - p;
    g.blit(m, x + Math.cos(b) * r, y + Math.sin(b) * r - p * 26);
  }
  ctx.globalAlpha = 1;
  if (r >= 40 && a.by !== 'lob') g.blitK(bang(g), x, y - r, 1.1 + 0.12 * Math.sin(g.t * 20));
}

function volleyMark(g, a, id) {
  const ctx = g.ctx;
  const x = num(a.x);
  const y = num(a.y);
  const r = radius(a, 300);
  const s = band(g);
  ctx.globalAlpha = 0.8 + 0.2 * Math.sin(g.t * 10);
  g.blitXY(s, x, y + 5, (r / UNIT) * s.up, s.up);
  ctx.globalAlpha = 1;
  const p = post(g);
  g.blitK(p, x - r, y + 8, p.up);
  g.blitK(p, x + r, y + 8, p.up);
  const tw = twinkle(g);
  for (let i = 0; i < 6; i++) { // glints running along it
    const at = frac(g.t * 0.35 + i / 6 + id * 0.17);
    g.blitK(tw, x - r + at * r * 2, y + 7, 0.75 * Math.abs(Math.sin(g.t * 6 + i * 2.1)));
  }
}

/** The half of the Reaver's whirl on this side of him (front) or behind him: a flat spin, seen from a little above. */
function whirl(g, a, id, front) {
  const ctx = g.ctx;
  const x = num(a.x);
  const y = num(a.y);
  const r = radius(a, 90);
  const spin = g.t * 15 + id;
  const s = sweep(g);
  const cx = x * g.S + g.ox;
  const cy = y * g.S + g.oy;
  const k = (r / 97) * s.up;
  ctx.save();
  g.dev();
  const R = r * 1.2 * g.S;
  ctx.beginPath(); ctx.rect(cx - R, front ? cy : cy - R, R * 2, R); ctx.clip();
  ctx.translate(cx, cy); ctx.scale(k, k * 0.42); ctx.rotate(spin);
  if (!front) ctx.globalAlpha = 0.7;
  ctx.drawImage(s.img, -s.ox, -s.oy);
  ctx.restore();
  g.dirty();
  const axe = projectileSprite(g, 'axe', a.element);
  for (let i = 0; i < 2; i++) {
    const b = spin * 0.8 + i * Math.PI;
    if ((Math.sin(b) > 0) === front) g.blitRot(axe, x + Math.cos(b) * r * 0.8, y + Math.sin(b) * r * 0.34, b * 2.5);
  }
}

/** The banner of a Bulwark, and the ground it covers: a ring of light laid flat, and a lamp's worth of glow round the cloth. */
function standard(g, a, id) {
  const { ctx } = g;
  const x = num(a.x);
  const y = num(a.y);
  const r = radius(a, 200);
  const age = num(a.age, 9);
  const k = clamp01(num(a.ttl, 9) / 0.4);
  const drop = 1 - clamp01(age / 0.12); // it arrives from above, quickly
  const l = light(g, '#ffd27a');
  ctx.globalAlpha = 0.55 * k;
  g.blitXY(l, x, y, (r / 88) * l.up, 0.8 * l.up);
  g.world();
  const open = r * (1 - (1 - clamp01(age / 0.35)) ** 3);
  for (const [w, alpha, col] of [[9, 0.16, '#ffcf66'], [4, 0.4, '#ffdf96'], [1.5, 0.95, '#fff6d6']]) {
    ctx.globalAlpha = alpha * k * (0.85 + 0.15 * Math.sin(g.t * 5));
    ctx.strokeStyle = col; ctx.lineWidth = w;
    ctx.beginPath(); ctx.ellipse(x, y + 4, open, open * 0.055, 0, 0, TAU); ctx.stroke();
  }
  const p = post(g);
  for (const side of [-1, 1]) { ctx.globalAlpha = 0.7 * k; g.blitK(p, x + side * open, y + 6, 0.8 * p.up); }
  ctx.globalAlpha = 1;
  rising(g, x, y, r, 5, id, mote(g, '#ffce5c', '#fff6d0'), k * 0.8);
  const halo = haloOf(g);
  ctx.globalAlpha = 0.75 * k;
  g.blitK(halo, x, y - 88, halo.up);
  ctx.globalAlpha = k;
  const s = clothOf(g, Math.floor(g.t * 9) % BANNER_FRAMES);
  if (!drop) g.shadow(s, x, y, 12);
  g.blit(s, x, y - drop * 90 + (1 - k) * 20);
  ctx.globalAlpha = 1;
}
const clothOf = (g, frame) => g.sprite(`@area|banner${frame}`, ...BANNER_BOX, (c) => banner(frame)(c, g.kit.KF)); // ("@": it has words on it)
const haloOf = (g) => softSprite(g, 'area|halo', -80, -80, 80, 80, (c) => haze(c, 0, 0, 80, '#ffdf96', 0.7));

/** A bank of cloud about 90 to each side, black on top and lit from underneath by what it is about to let go of. */
const thunderhead = (g, el, v) => softSprite(g, `area|cloud${el}${v}`, -104, -50, 104, 54, (c) => {
  const [main, pale] = elementColor(el) || elementColor('storm');
  const { K } = g.kit;
  haze(c, 0, -14, 100, '#1a1524', 1, 0.34);
  for (let i = 0; i < 8; i++) {
    const x = -62 + i * 17 + rand2(i, v) * 12;
    const y = -12 - Math.sin((i / 7) * Math.PI) * 10 + rand2(i, v + 5) * 16;
    c.save(); c.translate(x, y); c.scale(2.9, 2.1); billow(c, K, '#352d44', i + v * 13, 0.8, true); c.restore();
  }
  c.globalCompositeOperation = 'source-atop'; // the light under it
  const lit = c.createLinearGradient(0, -6, 0, 26);
  lit.addColorStop(0, rgba(main, 0)); lit.addColorStop(0.7, rgba(main, 0.38)); lit.addColorStop(1, rgba(pale, 0.55));
  c.fillStyle = lit; c.fillRect(-104, -50, 208, 104);
});

/** The Hexer's Cataclysm: the sky closes over whoever is near, and flickers. The strikes themselves are projectiles. */
function cataclysm(g, a, id) {
  const { ctx } = g;
  const el = elementColor(a.element) ? a.element : 'storm';
  const [main] = elementColor(el);
  const ttl = num(a.ttl, 1);
  const k = Math.min(clamp01(num(a.age, 1) / 0.35), clamp01(ttl / 0.5));
  const half = radius(a, 300) + 70; // to either side of the hero: a little wider than what comes down out of it
  g.dev();
  ctx.save();
  ctx.translate(num(a.x) * g.S + g.ox, 0);
  ctx.scale((half + 60) * g.S, ctx.canvas.height * 0.75);
  const veil = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  veil.addColorStop(0, `rgba(16,11,28,${0.7 * k})`); veil.addColorStop(0.6, `rgba(20,14,34,${0.4 * k})`); veil.addColorStop(1, 'rgba(20,14,34,0)');
  ctx.fillStyle = veil; ctx.fillRect(-1, 0, 2, 1);
  ctx.restore();
  const top = -g.oy / g.S;
  for (const [row, dy, size, speed] of [[0, 16, 1.5, 26], [1, 52, 1.15, -34]]) {
    const n = Math.ceil((2 * half) / (128 * size)) + 1;
    for (let i = 0; i < n; i++) {
      const s = thunderhead(g, el, (i + row) % 3);
      const x = (frac(i / n + (g.t * speed) / (2 * half)) * 2 - 1) * half; // they drift from one edge to the other, and are thin at both
      ctx.globalAlpha = k * (row ? 0.95 : 0.9) * clamp01((half - Math.abs(x)) / 110);
      g.blitK(s, num(a.x) + x, top + dy - (1 - k) * 60 + Math.sin(g.t * 1.4 + i * 2) * 4, size * s.up);
    }
  }
  if (hash2(Math.floor(g.t * 16), id) % 3 === 0) { // something moves inside it
    const l = light(g, main);
    ctx.globalAlpha = 0.8 * k;
    g.blitXY(l, num(a.x) + (rand2(Math.floor(g.t * 16), 3) * 2 - 1) * (half - 70), top + 50, 2.6 * l.up, 1.6 * l.up);
  }
  ctx.globalAlpha = 1;
}

/** Something this renderer has not been told about: a pale light where it is. */
function unknown(g, a) {
  const l = light(g, '#fff0cc');
  g.blitXY(l, num(a.x), num(a.y), (radius(a, 40) / 80) * l.up, l.up);
}

/** Small jobs that bake the areas of a fight, and of the hero's own ability, for the renderer's prepare(). */
export const warmAreas = (g, hero) => [
  () => patch(g, 'fire', GROUND.fire), () => patch(g, 'hazard', GROUND.hazard), () => { light(g, '#ff9a3a'); light(g, '#ff2a18'); smoke(g); mote(g, '#ff9a34', '#fff0b8'); mote(g, '#ff4a26', '#ffd8a8'); },
  ...[0, 1, 2].map((v) => () => rimOf(g, v)), () => { fillOf(g); bang(g); }, () => { band(g); post(g); }, () => sweep(g),
  ...[0, 1, 2, 3, 4, 5].flatMap((v) => [() => flame(g, v), () => badFlame(g, v)]), () => { for (let v = 0; v < 3; v++) zap(g, v); },
  ...(hero && hero.classId === 'warden' ? Array.from({ length: BANNER_FRAMES }, (_, frame) => () => clothOf(g, frame)) : []),
  ...(hero && hero.classId === 'hexer' ? [0, 1, 2].map((v) => () => thunderhead(g, elementColor(hero.element) ? hero.element : 'storm', v)) : []),
  ...(hero && hero.look && hero.look.primary === 'chapelcenser' ? [() => shaftOf(g, elementColor(hero.element) ? hero.element : 'radiant')] : []),
];

/** One of the Great Escapement's weights, its foot at (x, y), on the end of its chain. */
const weightOf = (g) => g.sprite('area|weight', -19, -WEIGHT_CHAIN, 19, 3, (c) => clockWeight(c, g.kit.KF, WEIGHT_CHAIN));

/** One of the Bellfounder's, the size it is by the time it gets down, its lip at (x, y). */
const fallenOf = (g) => g.sprite('area|bell', -56, -122, 56, 6, (c) => bellShape(c, g.kit.KBIG, 104));
const BELL_UP = 34; // how far over the floor the middle of a bell's mark is (sim/bellfounder.js)
const BELL_FALL = 0.24; // seconds of the mark it is seen coming down in, then how long it rocks where it landed, and how long it takes to be gone
const BELL_STAYS = 0.4;
const BELL_GOES = 0.35;

/** One of the stones that come over the wall, the middle of it at (0, 0). It is addressed. */
const boulderOf = (g) => g.sprite('@area|boulder', -40, -40, 40, 40, (c) => { c.scale(0.74, 0.74); c.translate(0, 33); boulder(c, g.kit.KF); });
const ROOF_FALL = 0.3; // the same, of a quarter of the roof
const BOULDER_FALL = 0.42; // seconds of the mark it is seen coming down in, from up and to one side

export function createAreas() {
  const bells = new Map(); // area id -> { x, y, at }: the same, for the Bellfounder's row of them
  const weights = new Map(); // area id -> { x, y, at }: where a weight comes down, and when (by g.t); it is wound up again after

  /** The weights: down in the last moment of their mark, there long enough to be looked at, and up again. */
  function drawWeights(g, all) {
    for (const a of all) if (a && a.kind === 'telegraph' && a.by === 'weight') weights.set(a.id, { x: num(a.x), y: num(a.y) + WEIGHT_UP, at: g.t + num(a.ttl) });
    for (const [id, w] of weights) {
      const t = g.t - w.at; // seconds since it landed
      if (t > WEIGHT_STAYS + WEIGHT_RISE || t < -30) { weights.delete(id); continue; }
      if (t < -WEIGHT_FALL) continue;
      const up = t < 0 ? (1 - (1 + t / WEIGHT_FALL) ** 2) * WEIGHT_CHAIN : t < WEIGHT_STAYS ? 0 : (((t - WEIGHT_STAYS) / WEIGHT_RISE) ** 2) * WEIGHT_CHAIN;
      g.blit(weightOf(g), w.x, w.y - up);
    }
  }

  /** The bells: each comes down in the last moment of its mark, rocks, and is broken up for the next. */
  function drawBells(g, all) {
    for (const a of all) if (a && a.kind === 'telegraph' && a.by === 'bell') bells.set(a.id, { x: num(a.x), y: num(a.y) + BELL_UP, at: g.t + num(a.ttl) });
    for (const [id, b] of bells) {
      const t = g.t - b.at;
      if (t > BELL_STAYS + BELL_GOES || t < -30) { bells.delete(id); continue; }
      if (t < -BELL_FALL) continue;
      const gone = clamp01((t - BELL_STAYS) / BELL_GOES);
      g.ctx.globalAlpha = 1 - gone;
      g.blitRot(fallenOf(g), b.x, b.y - (t < 0 ? (1 - (1 + t / BELL_FALL) ** 2) * 620 : 0), t > 0 ? 0.13 * Math.exp(-t * 6) * Math.sin(t * 34) : 0);
      g.ctx.globalAlpha = 1;
    }
  }

  /** The stones: each comes down in the last moment of its mark, turning. What is left of it is the effects' business. */
  function drawBoulders(g, all) {
    for (const a of all) {
      if (!a || a.kind !== 'telegraph' || a.by !== 'boulder' || !(num(a.ttl, 9) < BOULDER_FALL)) continue;
      const u = num(a.ttl) / BOULDER_FALL;
      const side = idNum(a.id) % 2 ? 1 : -1;
      g.blitRot(boulderOf(g), num(a.x) + side * 170 * u, num(a.y) - 18 - 620 * u * (0.7 + 0.3 * u), side * u * 5);
    }
  }

  /** A quarter of the roof: down in the last moment of its mark, in pieces. */
  function drawRoofFall(g, all) {
    for (const a of all) {
      if (!a || a.kind !== 'telegraph' || a.by !== 'roof' || !(num(a.ttl, 9) < ROOF_FALL)) continue;
      const u = num(a.ttl) / ROOF_FALL;
      for (let i = 0; i < 11; i++) {
        const [r1, r2, r3] = [rand2(i, 3), rand2(i, 7), rand2(i, 11)];
        const k = Math.max(0, u * (1.15 + r3 * 0.35) - r3 * 0.3); // (some are down before the others)
        g.blitRot(slabOf(g, i % SLABS), num(a.x) + (((i * 5) % 11) / 10 - 0.5) * 330 + (r1 - 0.5) * 30, num(a.y) + 56 - r2 * 36 - 470 * k * (2 - k), (r1 - 0.5) * 2 + k * (r2 - 0.5) * 5);
      }
    }
  }

  const firstTtl = new Map(); // area id -> the longest ttl seen, to know how far along a telegraph is

  function progressOf(a) {
    const ttl = num(a.ttl, -1);
    if (ttl < 0) return 0;
    const first = Math.max(firstTtl.get(a.id) || 0, ttl);
    firstTtl.set(a.id, first);
    return first > 0 ? clamp01(1 - ttl / first) : 0;
  }

  return {
    /** Ground marks, and whatever is behind the characters, drawn before them. */
    under(g, areas, left, right, groundY) {
      const all = list(areas);
      if (firstTtl.size > 64) firstTtl.clear();
      for (const a of all) {
        if (!a) continue;
        const r = num(a.r, 60);
        if (!(a.x + r > left && a.x - r < right)) continue;
        const id = idNum(a.id);
        if (a.high > 0) shaft(g, a, id, false);
        else if (a.kind === 'pool') { if (a.element) pool(g, a, id); else if (a.by) puddle(g, a, id); }
        else if (a.kind === 'hazard') scorch(g, a, id);
        else if (a.kind === 'telegraph') aboveGround(g, groundY, () => telegraphFill(g, a, progressOf(a)));
        else if (a.kind === 'volley') volleyMark(g, a, id);
        else if (a.kind === 'whirl') whirl(g, a, id, false);
        else if (a.kind === 'card') card(g, a, id);
        else if (a.kind === 'banner') standard(g, { ...a, age: progressOf(a) * firstTtl.get(a.id) }, id);
        else if (a.kind === 'cataclysm') cataclysm(g, { ...a, age: progressOf(a) * firstTtl.get(a.id) }, id);
        else unknown(g, a);
      }
    },
    /** Warnings, hostile flames and the near side of the whirl, drawn after the characters. */
    over(g, areas, left, right, groundY) {
      aboveGround(g, groundY, () => { drawWeights(g, list(areas)); drawBells(g, list(areas)); drawBoulders(g, list(areas)); drawRoofFall(g, list(areas)); });
      for (const a of list(areas)) {
        if (!a) continue;
        const r = num(a.r, 60);
        if (!(a.x + r > left && a.x - r < right)) continue;
        if (a.kind === 'telegraph') aboveGround(g, groundY, () => telegraphRing(g, a));
        else if (a.kind === 'hazard') hazardFlames(g, a, idNum(a.id));
        else if (a.kind === 'whirl') whirl(g, a, idNum(a.id), true);
        else if (a.high > 0) shaft(g, a, idNum(a.id), true);
        else if (a.kind === 'pool' && !a.element && !a.by) swarm(g, a, idNum(a.id));
      }
    },
  };
}
