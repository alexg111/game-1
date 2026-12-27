// The moving parts of the effects layer: particles, floating numbers, rings of light, explosions, streaks of air, the
// shove's gust, a heavy bolt's streak, a horn's blast and the Toll's waves. fx.js decides what to throw; this module
// keeps it moving, retires it and draws it.
//
// A particle is one sprite blit. Solid things (bones, pots, plates) are baked at several headings and turn as they fall;
// smoke and dust swell and thin out; fire and sparks give off light, so they are added to the picture in a second pass
// and cool as they die. Everything is capped.

import { rgba } from './art/color.js';
import { DEBRIS as PIECES } from './art/debris.js';
import { damage } from './art/ui.js';
import { billow, fireball, haze, shard, softSprite, twinkle, zap } from './bits.js';
import { HEAL } from './palette.js';
import { TAU, circ, plus, seg } from './shapes.js';
import { clamp, clamp01, easeOut, easeOutBack, easeOutCubic, table } from './util.js';

const MAX_PARTICLES = 420;
const BUSY = 260; // above this many live particles, new bursts are thinned out
const MAX_NUMBERS = 48;
const MAX_RINGS = 24;
const MAX_BLASTS = 12;
const MAX_LINES = 24;
const TILTS = [-0.14, -0.1, -0.05, 0.06, 0.1]; // damage numbers lean a little
const NUMBERS_KEPT = 300; // sprites of numbers remembered

// How a particle's size and strength run over its life (u in 0..1).
export const POP = 0; // jumps in, then dies away: flashes, glints
export const DEBRIS = 1; // solid until it goes, near the end: bones, chips
export const PUFF = 2; // swells and thins out: dust and smoke
const sizeAt = (c, u) => (c === POP ? (u < 0.25 ? 0.4 + 0.6 * easeOutBack(u / 0.25) : 1 - (u - 0.25) * 0.4)
  : c === DEBRIS ? 1 : 0.55 + 0.75 * easeOut(u));
const strengthAt = (c, u) => (c === POP ? (u < 0.3 ? 1 : 1 - ((u - 0.3) / 0.7) ** 2)
  : c === DEBRIS ? (u < 0.75 ? 1 : 1 - (u - 0.75) / 0.25) : u < 0.12 ? 0.4 + 5 * u : (1 - (u - 0.12) / 0.88) ** 1.4);

/** The styles of floating text: a tone of the interface's lettering, and its size. */
export const NUMBER = {
  HIT: { tone: 'cream', px: 22 }, CRIT: { tone: 'gold', px: 30 }, HURT: { tone: 'red', px: 25 }, HEAL: { tone: 'green', px: 22 }, GOLD: { tone: 'gold', px: 17 },
};

// ---- what can be thrown ----------------------------------------------------------------------------------------

/** What each element burns like: from the coolest to the hottest, and the light it throws. */
export const BURN = table({
  fire: ['#23100c', '#a8300f', '#e8641a', '#ff9a2e', '#ffd267', '#fff7d6'],
  frost: ['#7f9db4', '#9dbdd3', '#bcd6e6', '#d8eaf4', '#eef8fd', '#ffffff'],
  storm: ['#3a2f3c', '#a5761e', '#efbb34', '#ffe06a', '#fff4b8', '#ffffff'],
  blight: ['#27331a', '#4c7324', '#7fae38', '#aed659', '#dcf39a', '#f8ffe0'],
  radiant: ['#7a5c30', '#c99a48', '#f2cd74', '#ffe9a8', '#fff7da', '#ffffff'],
});
export const burnOf = (element) => (BURN[element] ? element : 'fire');
const SMOKE = table({ fire: '#4b434a', frost: '#a9c4d6', storm: '#5b5560', blight: '#84a044', radiant: '#cbb98c' });

/** A flash where something has struck: thin uneven rays round a soft light. */
const flash = (col, core, n, reach) => (c, K, v) => {
  haze(c, 0, 0, reach * 1.05, col, 0.8);
  c.fillStyle = core;
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.6 * Math.abs(Math.sin(i * 7.3 + v * 5.1))) / n) * TAU + v;
    const l = reach * (0.5 + 0.5 * Math.abs(Math.sin(i * 12.9 + v * 3.7)));
    const w = 0.8 + 0.7 * Math.abs(Math.sin(i * 4.1 + v));
    c.save(); c.rotate(a);
    c.beginPath(); c.moveTo(3, -w); c.lineTo(l, 0); c.lineTo(3, w); c.closePath(); c.fill();
    c.restore();
  }
  haze(c, 0, 0, reach * 0.36, core, 1);
};
/** A spark: a bright head at (0, 0) and a tail behind it, along -x. */
const streak = (col, core) => (c) => {
  const g = c.createLinearGradient(-13, 0, 2, 0);
  g.addColorStop(0, rgba(col, 0)); g.addColorStop(0.7, rgba(col, 0.8)); g.addColorStop(1, core);
  c.fillStyle = g;
  c.beginPath(); c.moveTo(-13, 0); c.quadraticCurveTo(-3, -1.5, 1.4, -1.1); c.quadraticCurveTo(2.6, 0, 1.4, 1.1); c.quadraticCurveTo(-3, 1.5, -13, 0); c.fill();
  haze(c, 0.4, 0, 4, col, 0.5);
};
const ember = (col, core) => (c) => { haze(c, 0, 0, 6, col, 0.7); haze(c, 0, 0, 2.2, core, 1); };
const cloud = (col, alpha, raw) => (c, K, v) => billow(c, K, col, v + 1, alpha, raw);

// r: half the box it is painted in. n: how many different ones there are. rot: how many headings it is baked at.
// turn: it points the way it flies. light: it is added to the picture. sway: it drifts from side to side as it falls.
// soft: it has no edges, so it is baked at one pixel a unit however dense the screen. stages: sprites it passes through
// as it dies, oldest last.
const SPRITES = {
  hit: { r: 22, n: 3, draw: flash('#ffe3a6', '#fffbe8', 7, 21) },
  crit: { r: 34, n: 3, draw: flash('#ffc04a', '#fff3cc', 11, 33) },
  hurt: { r: 26, n: 2, draw: flash('#ff5a34', '#ffd9b8', 8, 25) },
  glint: { r: 22, n: 2, draw: flash('#bcd8ff', '#ffffff', 5, 21) },
  dust: { r: 16, n: 3, soft: true, draw: cloud('#cdbf9c', 0.62) }, // the dry dust of graves and old bones
  earth: { r: 16, n: 3, soft: true, draw: cloud('#957a58', 0.66) },
  steam: { r: 16, n: 3, soft: true, draw: cloud('#efe8de', 0.6, true) },
  smoke: { r: 16, n: 3, soft: true, draw: cloud(SMOKE.fire, 0.62) },
  gas: { r: 16, n: 3, soft: true, draw: cloud('#a3bd4c', 0.6, true) }, // what a burster was holding in
  spark: { r: 14, rot: 24, turn: true, light: true, draw: streak('#ff9a2e', '#fff1c0') },
  sparkWhite: { r: 14, rot: 24, turn: true, light: true, draw: streak('#a9c8f0', '#ffffff') },
  mote: { r: 7, light: true, draw: ember('#ffc552', '#fff6d0') },
  heal: { r: 11, draw: (c) => { haze(c, 0, 0, 11, HEAL, 0.65); plus(c, 0, 0, 5.4, 3); c.fillStyle = '#f0ffdc'; c.fill(); } },
  wisp: { r: 9, light: true, draw: ember('#7fd07a', '#e6ffd0') },
};
for (const name in PIECES) {
  const [r, draw, n] = PIECES[name];
  SPRITES[name] = { r, rot: 8, n: n || (name === 'chip' || name === 'clod' || name === 'board' ? 2 : 1), draw, sway: name === 'feather' || name === 'rag' || name === 'scrap' || name.startsWith('paper') };
}
for (const el in BURN) {
  const cols = BURN[el];
  const at = (cool) => (c, K, v) => fireball(c, v * 5 + 2, cols, cool);
  [0, 0.24, 0.48].forEach((cool, i) => { SPRITES[`ball${i}|${el}`] = { r: 32, n: 2, soft: true, draw: at(cool) }; });
  SPRITES[`fume|${el}`] = { r: 16, n: 2, soft: true, draw: cloud(SMOKE[el], 0.66, el !== 'fire' && el !== 'storm') };
  SPRITES[`ball3|${el}`] = { r: 32, n: 2, soft: true, draw: (c, K, v) => { c.scale(2, 2); billow(c, K, SMOKE[el], v + 4, 0.66, el !== 'fire' && el !== 'storm'); } };
  SPRITES[`ball|${el}`] = { stages: [`ball0|${el}`, `ball1|${el}`, `ball2|${el}`, `ball3|${el}`] };
  [[cols[3], cols[5]], [cols[2], cols[4]], [cols[1], cols[2]]].forEach(([col, core], i) => { SPRITES[`ember${i}|${el}`] = { r: 7, light: true, draw: ember(col, core) }; });
  SPRITES[`ember|${el}`] = { light: true, stages: [`ember0|${el}`, `ember1|${el}`, `ember2|${el}`] };
  SPRITES[`core|${el}`] = { r: 40, soft: true, draw: (c) => { haze(c, 0, 0, 40, cols[3], 0.8); haze(c, 0, 0, 22, cols[5], 1); } };
  SPRITES[`lit|${el}`] = { r: 40, soft: true, draw: (c) => haze(c, 0, 0, 40, cols[2], 0.9) };
}

/** Bake (or find) one: variant `v` of `name`, at heading `i`. */
function bakeOne(g, name, v, i) {
  if (name === 'twinkle') return twinkle(g);
  if (name === 'zap') return zap(g, v % 3);
  if (name === 'shard') return shard(g);
  const def = SPRITES[name];
  const paint = (c) => {
    c.lineJoin = 'round';
    if (i) c.rotate((i / def.rot) * TAU);
    def.draw(c, g.kit.K, v);
  };
  const key = `fx|${name}|${v}|${i}`;
  return def.soft ? softSprite(g, key, -def.r, -def.r, def.r, def.r, paint) : g.sprite(key, -def.r, -def.r, def.r, def.r, paint);
}

/** The gust of a shove or a horn: a crescent of air about (0, 0), its front at radius 100, `half` radians to each side. */
const gust = (g, half) => g.sprite(`fx|gust${half.toFixed(2)}`, 20, -100 * Math.sin(Math.min(half, 1.5)) - 4, 104, 100 * Math.sin(Math.min(half, 1.5)) + 4, (c) => {
  const front = c.createRadialGradient(0, 0, 30, 0, 0, 102);
  for (const [t, a] of [[0, 0], [0.5, 0.05], [0.8, 0.28], [0.93, 0.6], [0.97, 0.95], [1, 0]]) front.addColorStop(t, `rgba(255,251,238,${a})`);
  c.fillStyle = front;
  c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 103, -half, half); c.closePath(); c.fill();
  c.globalCompositeOperation = 'destination-in'; // it dies away to each side
  const ends = c.createRadialGradient(96, 0, 0, 96, 0, 100 * half * 0.98);
  ends.addColorStop(0, '#000'); ends.addColorStop(0.45, 'rgba(0,0,0,0.85)'); ends.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = ends; c.fillRect(-10, -110, 130, 220);
});

/** @param rng a seeded generator (shared/rng.js): the same events always give the same picture */
export function createParticles(rng) {
  const parts = [];
  const pool = [];
  const numbers = [];
  const rings = [];
  const blasts = [];
  const lines = [];
  const arcs = [];
  const bolts = [];
  const cones = [];
  const slashes = [];
  const waves = [];
  let spriteCache = null;
  const sprites = new Map();
  let stamps = []; // keys of the number sprites in the cache, oldest first

  function spriteFor(g, p, u) {
    if (spriteCache !== g.cache) { spriteCache = g.cache; sprites.clear(); stamps = []; }
    let def = SPRITES[p.name];
    let name = p.name;
    if (def && def.stages) { name = def.stages[Math.min(def.stages.length - 1, Math.floor(u * def.stages.length))]; def = SPRITES[name]; }
    const n = (def && def.rot) || 0;
    const heading = def && def.turn ? Math.atan2(p.vy, p.vx) : p.rot;
    const i = n ? (((Math.round((heading / TAU) * n) % n) + n) % n) : 0;
    const v = def ? (def.n > 1 ? p.kind % def.n : 0) : p.kind;
    const key = `${name}${v * 32 + i}`;
    let s = sprites.get(key);
    if (!s) { s = bakeOne(g, name, v, i); sprites.set(key, s); }
    return s;
  }
  const place = (g, s, x, y, k) => g.blitK(s, x, y, s.up ? k * s.up : k);

  function stampOf(g, n) {
    const key = `@fx|${n.style.tone}${n.style.px}|${n.rot}|${n.text}`; // "@": baked again when the web fonts arrive
    let s = g.cache.get(key);
    if (s) return s;
    const { px, tone } = n.style;
    const w = n.text.length * px * 0.36 + px * 0.5;
    const h = px * 0.75 + w * Math.abs(n.rot);
    s = g.sprite(key, -w, -h, w, h, (c) => damage(c, g.kit.K, n.text, 0, 0, n.rot, px, tone));
    stamps.push(key);
    if (stamps.length > NUMBERS_KEPT) for (const old of stamps.splice(0, NUMBERS_KEPT / 4)) g.cache.delete(old);
    return s;
  }

  const busy = () => parts.length > BUSY;

  /** One particle. `c` is how it lives (POP, DEBRIS, PUFF), `ay` gravity, `spin` radians per second. */
  function emit(name, x, y, vx, vy, life, size, c = DEBRIS, ay = 0, spin = 0) {
    if (parts.length >= MAX_PARTICLES) return;
    const p = pool.pop() || {};
    p.name = name; p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.life = life; p.age = 0; p.size = size; p.curve = c; p.ay = ay;
    p.rot = spin ? rng.next() * TAU : 0; p.vr = spin; p.drag = c === PUFF ? 3 : 0; p.kind = parts.length % 6;
    const def = SPRITES[name];
    p.light = !!(def && def.light); p.sway = !!(def && def.sway);
    parts.push(p);
  }

  return {
    emit,
    busy,
    /** How many of `n` particles to really make: bursts thin out when the screen is already full of them. */
    some: (n) => (busy() ? Math.ceil(n / 2) : n),

    /** A scatter of one kind of particle flying out from a point; `up` biases it upward. */
    spray(name, x, y, n, speed, life, size, c, ay = 0, up = 0.3, spin = 0) {
      for (let i = 0; i < n; i++) {
        const a = rng.next() * TAU;
        const v = speed * (0.45 + 0.55 * rng.next());
        const lasts = life * (0.7 + 0.5 * rng.next());
        const big = size * (0.75 + 0.5 * rng.next());
        emit(name, x, y, Math.cos(a) * v, Math.sin(a) * v - speed * up, lasts, big, c, ay, spin ? (rng.next() - 0.5) * spin : 0);
      }
    },

    /** A damage number (or any short text) that pops in, drifts up and dies away. */
    number(style, text, x, y) {
      if (numbers.length >= MAX_NUMBERS) numbers.shift();
      const crowded = numbers.length > 20 && style === NUMBER.HIT; // a wall of ordinary hits: keep each one brief
      numbers.push({
        style, text, x: x + (rng.next() - 0.5) * 16, y: y - 6 - rng.next() * 8, age: 0, life: crowded ? 0.45 : 0.75,
        rot: TILTS[Math.floor(rng.next() * TILTS.length)],
      });
    },

    /** A ring of light growing from r0 to r1 and thinning to nothing. */
    ring(x, y, r0, r1, life, color, w) {
      if (rings.length >= MAX_RINGS) rings.shift();
      rings.push({ x, y, r0, r1, life, color, w, age: 0 });
    },

    /** The heart of an explosion of radius r: a lit core, balls of fire that cool to smoke, and its light on the ground. */
    blast(x, y, r, element) {
      if (blasts.length >= MAX_BLASTS) blasts.shift();
      const balls = [];
      const n = Math.round(clamp(4 + r / 24, 5, 10));
      const a0 = rng.next() * TAU;
      for (let i = 0; i < n; i++) balls.push({ a: a0 + (i / n) * TAU + rng.next() * 0.5, d: i % 3 ? 0.42 + 0.26 * rng.next() : 0.12, k: 0.8 + rng.next() * 0.5, name: `ball|${element}`, kind: i % 2, rot: 0, late: rng.next() * 0.18 });
      blasts.push({ x, y, r, age: 0, life: 0.52, thick: element === 'frost' ? 0.7 : 1, balls, core: { name: `core|${element}`, kind: 0, rot: 0 }, lit: { name: `lit|${element}`, kind: 0, rot: 0 } });
    },

    /** A streak of air, from (x, y) along (dx, dy); its tail catches up with its head. */
    line(x, y, dx, dy, life) {
      if (lines.length < MAX_LINES) lines.push({ x, y, dx, dy, age: 0, life });
    },

    /** A gust sweeping out to one side: the shove. dir is 1 or -1. */
    arc(x, y, dir) {
      if (arcs.length < 8) arcs.push({ x, y, dir, age: 0, life: 0.2 });
    },

    /** A streak from (x, y) along (dx, dy) whose tail catches up with its head: a ballista bolt, gone in a blink. */
    bolt(x, y, dx, dy, color = '#fff3d6') {
      if (bolts.length < 6) bolts.push({ x, y, dx, dy, color, age: 0, life: 0.24 });
    },

    /** The air a blade has been through: from its first edge to its last, `arc` degrees about the angle `a`, out to r, going along with whoever swung it. */
    slash(x, y, vx, vy, a, arc, r, color) {
      if (slashes.length >= 8) slashes.shift();
      slashes.push({ x, y, vx, vy, a, half: (arc * Math.PI) / 360, r, color: color ? color[1] : '#fff8e6', age: 0, life: arc < 40 ? 0.15 : 0.2 });
    },

    /** Three gusts blown out from (x, y) around the angle `a`, `half` radians to each side, as far as r: a horn's blast. */
    cone(x, y, a, half, r) {
      if (cones.length < 6) cones.push({ x, y, a, half, r, age: 0, life: 0.34 });
    },

    /** Three sound waves rolling out from (x, y) and across the view, however far away that is: the Toll. */
    wave(x, y) {
      if (waves.length < 3) waves.push({ x, y, age: 0, life: 1.1 });
    },

    /** Advance everything by dt seconds. Falling debris lands on `floor` (the mission's ground line). */
    update(dt, floor = Infinity) {
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.age += dt;
        if (p.age >= p.life) { pool.push(p); parts[i] = parts[parts.length - 1]; parts.pop(); continue; }
        p.vy += p.ay * dt;
        if (p.drag) { const k = Math.max(0, 1 - p.drag * dt); p.vx *= k; p.vy *= k; }
        if (p.sway) { p.vx *= Math.max(0, 1 - 2 * dt); p.vy = Math.min(p.vy, 150); } // the air holds it up
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vr * dt;
        if (p.ay > 0 && p.y > floor) { // hit the ground: one small bounce, then lie still
          p.y = floor;
          if (p.vy > 90 && !p.sway) { p.vy *= -0.35; p.vx *= 0.6; p.vr *= 0.5; } else { p.vy = 0; p.vx = 0; p.vr = 0; p.ay = 0; p.sway = false; }
        }
      }
      for (const arr of [numbers, rings, blasts, lines, arcs, bolts, cones, waves, slashes]) {
        for (let i = arr.length - 1; i >= 0; i--) { arr[i].age += dt; if (arr[i].age >= arr[i].life) arr.splice(i, 1); }
      }
    },

    /** Draw everything between world x `left` and `right`. `viewY` is the world y of the middle of the view. */
    draw(g, left, right, viewY, floor = Infinity) {
      const ctx = g.ctx;
      if (waves.length) drawWaves(g, waves, (left + right) / 2, viewY);

      // --- solid things and smoke ---
      let glowing = 0;
      let alpha = 1;
      const fade = (a) => { if (a !== alpha) { alpha = a; ctx.globalAlpha = a; } };
      const pass = (light) => {
        for (const p of parts) {
          if (p.light) glowing++;
          if (p.light !== light || p.x < left || p.x > right) continue;
          const u = p.age / p.life;
          const a = strengthAt(p.curve, u);
          if (a < 0.03) continue;
          fade(Math.min(1, a));
          const x = p.sway ? p.x + Math.sin(p.age * 5 + p.kind) * 7 * Math.min(1, p.age * 3) : p.x;
          place(g, spriteFor(g, p, u), x, p.y, p.size * sizeAt(p.curve, u));
        }
      };
      for (const b of blasts) {
        if (b.x + b.r < left || b.x - b.r > right) continue;
        for (const q of b.balls) { // rolling outward, cooling to smoke, and never into the ground
          const u = clamp01((b.age / b.life) * 1.18 - q.late);
          if (u <= 0 || u >= 1) continue;
          const d = b.r * q.d * easeOutCubic(Math.min(1, u * 1.6));
          fade(b.thick * (u < 0.25 ? 1 : (1 - (u - 0.25) / 0.75) ** 1.6)); // it thins fast: nobody is hidden for long
          const k = (b.r / 58) * q.k * (0.55 + 0.5 * easeOut(u));
          place(g, spriteFor(g, q, u), b.x + Math.cos(q.a) * d, Math.min(b.y + Math.sin(q.a) * d - 14 * u, Math.max(b.y, floor - 12 * k)), k);
        }
      }
      pass(false);
      fade(1);

      // --- light ---
      if (glowing || blasts.length || rings.length || bolts.length || arcs.length || cones.length || lines.length || slashes.length) {
        ctx.globalCompositeOperation = 'lighter';
        for (const b of blasts) {
          const u = b.age / b.life;
          if (u < 0.36) { fade(1 - u / 0.36); place(g, spriteFor(g, b.core, 0), b.x, b.y, (b.r / 34) * (0.8 + u)); }
          const high = floor - b.y; // the flash lights the ground under it
          if (u < 0.6 && high < b.r * 2.2) {
            fade(0.6 * (1 - u / 0.6) * clamp01(1.2 - high / (b.r * 2.2)));
            const s = spriteFor(g, b.lit, 0);
            g.blitXY(s, b.x, floor + 5, (b.r / 20) * s.up, (b.r / 95) * s.up);
          }
        }
        pass(true);
        fade(1);
        ctx.globalCompositeOperation = 'source-over';
        drawAirs(g, floor);
      }

      for (const n of numbers) {
        if (n.x < left || n.x > right) continue;
        const u = n.age / n.life;
        const k = u < 0.16 ? 0.5 + 0.7 * easeOutBack(u / 0.16) // pops in a little too big,
          : u > 0.72 ? 1 - ((u - 0.72) / 0.28) * 0.3 // dies away at the end,
            : 1.2 - 0.2 * clamp01((u - 0.16) / 0.2); // and settles at its own size in between
        const s = stampOf(g, n);
        if (u > 0.72) ctx.globalAlpha = 1 - (u - 0.72) / 0.28;
        if (k === 1) g.blit(s, n.x, n.y - 34 * easeOut(u));
        else g.blitK(s, n.x, n.y - 34 * easeOut(u), k);
        if (u > 0.72) ctx.globalAlpha = 1;
      }
    },

    /** Small jobs that bake what a fight will throw, for the renderer's prepare(). `element`: the hero's, if any; fire is always about. */
    warm: (g, element) => Object.keys(SPRITES).filter((name) => SPRITES[name].draw && (!/frost|storm|blight|radiant/.test(name) || name.endsWith(`|${element}`))).map((name) => () => {
      const def = SPRITES[name];
      for (let v = 0; v < (def.n || 1); v++) for (let i = 0; i < (def.rot || 1); i++) bakeOne(g, name, v, i);
    }),

    /** Live counts, for tests and the gallery. */
    counts: () => ({ particles: parts.length, numbers: numbers.length }),
  };

  /** Rings of light, gusts and streaks: air that has been moved. */
  function drawAirs(g, floor) {
    const ctx = g.ctx;
    g.world();
    ctx.lineCap = 'round';
    for (const r of rings) { // a few strokes, each narrower and brighter: soft without a gradient
      const u = r.age / r.life;
      const w = r.w * (1 - 0.6 * u);
      circ(ctx, r.x, r.y, r.r0 + (r.r1 - r.r0) * easeOutCubic(u));
      ctx.strokeStyle = r.color;
      for (const [wide, a] of RING) { ctx.globalAlpha = a * (1 - u); ctx.lineWidth = w * wide; ctx.stroke(); }
    }
    for (const s of slashes) {
      const u = s.age / s.life;
      const x = s.x + s.vx * s.age;
      const y = s.y + s.vy * s.age;
      ctx.fillStyle = s.color;
      if (s.half < 0.35) { // a jab: a long thin wedge, its tail catching up with its point
        const tip = s.r * (0.55 + 0.45 * easeOut(clamp01(u * 2)));
        const tail = s.r * (0.2 + 0.6 * u);
        for (const [w, k] of [[7, 0.2], [3.6, 0.35], [1.4, 0.8]]) {
          const [cx, cy] = [Math.cos(s.a), Math.sin(s.a)];
          const m = tail + (tip - tail) * 0.7;
          ctx.globalAlpha = k * (1 - u);
          ctx.beginPath(); ctx.moveTo(x + cx * tail, y + cy * tail); ctx.lineTo(x + cx * m - cy * w, y + cy * m + cx * w); ctx.lineTo(x + cx * tip, y + cy * tip); ctx.lineTo(x + cx * m + cy * w, y + cy * m - cx * w); ctx.closePath(); ctx.fill();
        }
        continue;
      }
      // a crescent, thickest behind the blade and gone to nothing where it began: downwards, whichever way he faces
      const down = Math.cos(s.a) < 0 ? -1 : 1;
      const from = s.a - down * s.half;
      const head = 2 * s.half * easeOutCubic(clamp01(u * 1.9));
      const tail = 2 * s.half * easeOut(clamp01((u - 0.3) / 0.7)) * 0.9;
      if (head - tail < 0.02) continue;
      const n = Math.max(8, Math.ceil((head - tail) * 10));
      const point = (b, q) => ctx.lineTo(x + Math.cos(b) * q, Math.min(y + Math.sin(b) * q, floor)); // it does not go into the ground
      const at = (i) => from + down * (tail + ((head - tail) * i) / n);
      for (const [thick, k] of [[0.62, 0.2], [0.36, 0.3], [0.12, 0.8]]) {
        ctx.globalAlpha = k * (1 - u * u);
        ctx.beginPath();
        for (let i = 0; i <= n; i++) point(at(i), s.r);
        for (let i = n; i >= 0; i--) { const f = i / n; point(at(i), s.r * (1 - thick * 0.75 * f * Math.sqrt(1 - f ** 5))); }
        ctx.closePath(); ctx.fill();
      }
    }
    for (const b of bolts) {
      const u = b.age / b.life;
      const head = easeOut(clamp01(u / 0.3));
      const tail = clamp01((u - 0.18) / 0.82);
      const x0 = b.x + b.dx * tail;
      const y0 = b.y + b.dy * tail;
      const x1 = b.x + b.dx * head;
      const y1 = b.y + b.dy * head;
      const grad = ctx.createLinearGradient(x0, y0, x1, y1);
      grad.addColorStop(0, 'rgba(255,250,235,0)'); grad.addColorStop(1, b.color);
      ctx.strokeStyle = grad;
      ctx.beginPath(); seg(ctx, x0, y0, x1, y1);
      for (const [wide, a] of STREAK) { ctx.globalAlpha = a * (1 - u * u); ctx.lineWidth = wide * (1 - 0.6 * u); ctx.stroke(); }
    }
    if (lines.length) {
      ctx.strokeStyle = '#fff4dc'; ctx.lineWidth = 2;
      for (const l of lines) {
        const u = l.age / l.life;
        ctx.globalAlpha = 0.5 * (1 - u);
        ctx.beginPath(); seg(ctx, l.x + l.dx * u, l.y + l.dy * u, l.x + l.dx, l.y + l.dy); ctx.stroke();
      }
    }
    for (const a of arcs) {
      const u = a.age / a.life;
      ctx.globalAlpha = 0.85 * (1 - u) ** 0.8;
      const k = (26 + 52 * easeOut(u)) / 100;
      if (a.dir > 0) g.blitK(gust(g, 0.95), a.x, a.y, k); else g.blitFlip(gust(g, 0.95), a.x, a.y, k);
    }
    for (const c of cones) {
      const u = c.age / c.life;
      for (let i = 0; i < 3; i++) {
        const v = clamp01(u * 1.25 - i * 0.13);
        if (v <= 0 || v >= 1) continue;
        ctx.globalAlpha = (0.95 - i * 0.2) * (1 - v) ** 0.7;
        g.blitRot(gust(g, c.half), c.x, c.y, c.a, (c.r / 100) * (0.16 + 0.84 * easeOut(v)));
      }
    }
    ctx.globalAlpha = 1;
  }
}

const RING = [[3.4, 0.05], [2.5, 0.07], [1.7, 0.11], [1, 0.17], [0.45, 0.34]]; // [times the width, strength]
const STREAK = [[22, 0.14], [11, 0.3], [3.4, 0.95]];

/**
 * The Toll, as disturbed air: three broad ripples, each a swell of light with a shade behind it, that keep their weight
 * and fade as they grow. (Truly bending the picture inside them was tried, and looked lovely, but it means copying the
 * canvas onto itself, which stalls a browser that draws without a graphics card.)
 */
function drawWaves(g, waves, midX, viewY) {
  const ctx = g.ctx;
  g.world();
  for (const w of waves) {
    const u = w.age / w.life;
    const mid = Math.hypot(w.x - midX, w.y - viewY); // from the source to the middle of the view
    const from = Math.max(0, mid - 800);
    const to = mid + 900;
    for (let i = 0; i < 3; i++) {
      const v = clamp01(u * 1.15 - i * 0.09);
      const r = from + (to - from) * easeOut(v);
      const width = (62 - i * 12) * (1 - 0.3 * v);
      const alpha = clamp01((1 - v) / 0.55);
      if (alpha < 0.03 || r < width) continue;
      const swell = ctx.createRadialGradient(w.x, w.y, r - width, w.x, w.y, r + width);
      for (const [at, tone, strength] of RIPPLE) swell.addColorStop(at, `rgba(${tone},${(alpha * strength).toFixed(3)})`);
      ctx.fillStyle = swell;
      ctx.beginPath(); ctx.arc(w.x, w.y, r + width, 0, TAU); ctx.arc(w.x, w.y, r - width, 0, TAU, true); ctx.fill();
    }
  }
}
// [where across the ripple, tone, strength]: nothing here has an edge, or it would look like glass
const RIPPLE = [[0, '28,24,48', 0], [0.26, '28,24,48', 0.13], [0.46, '28,24,48', 0], [0.5, '255,247,226', 0], [0.74, '255,247,226', 0.24], [1, '255,247,226', 0]];
