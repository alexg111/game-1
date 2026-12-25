// The moving parts of the effects layer: particles, damage numbers, rings, comic-book blasts, motion lines,
// shove arcs, a heavy bolt's streak, a horn's blast and the Toll's sound waves. fx.js decides what to throw; this
// module keeps it moving, retires it and draws it.
//
// In keeping with the flat comic look, things shrink away rather than fade, which also keeps drawing cheap:
// a particle is one sprite blit. The Toll's rings are the exception: they cross the whole view, so they keep
// their weight and fade instead of thinning to a hair. Everything is capped.

import { twinkle as twinkleSprite } from './bits.js';
import { textStyle } from './gfx.js';
import { INK, BONE, RED, GOLD, WHITE, WOOD, STEEL, STONE, MOUND, HEAL, CROW_WING, BLOAT, ELITE_COLOR, display } from './palette.js';
import { P, TAU, burst, circ, ell, fillInk, fillInkP, hitStar, ink2, inkLine, plus, poly, rr, seg } from './shapes.js';
import { clamp, clamp01, easeOut, easeOutBack, easeOutCubic } from './util.js';

const MAX_PARTICLES = 420;
const BUSY = 260; // above this many live particles, new bursts are thinned out
const MAX_NUMBERS = 48;
const MAX_RINGS = 24;
const MAX_BLASTS = 12;
const MAX_LINES = 24;
const TILTS = [-0.14, -0.1, -0.05, 0.06, 0.1]; // damage numbers lean a little, as in the mockup

// How a particle's size runs over its life (u in 0..1).
export const POP = 0; // jumps in, then shrinks away: stars
export const DEBRIS = 1; // full size, shrinking over the last third: bones, chips
export const PUFF = 2; // swells a little, then shrinks: dust and smoke
const curve = (c, u) => (c === POP ? (u < 0.25 ? easeOutBack(u / 0.25) : 1 - (u - 0.25) / 0.75)
  : c === DEBRIS ? (u < 0.66 ? 1 : 1 - (u - 0.66) / 0.34)
    : (u < 0.2 ? 0.65 + 1.75 * u : 1 - (u - 0.2) / 0.8));

// The mockup's chunky outlined numbers.
export const NUMBER = {
  HIT: textStyle(display(900, 22), BONE, INK, 5),
  CRIT: textStyle(display(900, 30), GOLD, INK, 6),
  HURT: textStyle(display(900, 24), RED, INK, 5),
  HEAL: textStyle(display(900, 22), HEAL, INK, 5),
  GOLD: textStyle(display(900, 17), GOLD, INK, 4.5),
};

// Particle sprites. `rot` is the number of pre-rotated copies (spinning things), 0 for round ones.
// (Drawing the round ones as vector circles instead was tried and measured slower than blitting them.)
const disc = (r, fill, lw = 2.5) => (c) => { circ(c, 0, 0, r); fillInk(c, fill, lw); };
const confetti = (fill) => (c) => { rr(c, -5, -2.5, 10, 5, 1.5); fillInk(c, fill, 1.8); };
const SPRITES = {
  star: { r: 18, draw: (c) => { hitStar(c, 0, 0, 1); fillInk(c, GOLD, 2.5); } },
  starWhite: { r: 18, draw: (c) => { hitStar(c, 0, 0, 1); fillInk(c, WHITE, 2.5); } },
  starRed: { r: 18, draw: (c) => { hitStar(c, 0, 0, 1); fillInk(c, RED, 2.5); } },
  puff: { r: 12, draw: disc(9, BONE) },
  dust: { r: 12, draw: disc(9, '#b3906a') },
  smoke: { r: 13, draw: disc(10, '#75657f') },
  goo: { r: 11, draw: disc(8, BLOAT) },
  clod: { r: 8, draw: disc(4.5, MOUND, 2) },
  ember: { r: 6, draw: disc(3, '#ff8a2a', 1.6) },
  spark: { r: 8, draw: (c) => { poly(c, [0, -6, 4, 0, 0, 6, -4, 0]); fillInk(c, GOLD, 1.8); } },
  sparkWhite: { r: 8, draw: (c) => { poly(c, [0, -6, 4, 0, 0, 6, -4, 0]); fillInk(c, WHITE, 1.8); } },
  plus: { r: 10, draw: (c) => { plus(c, 0, 0, 7, 4.5); fillInk(c, HEAL, 2); } },
  bone: { r: 12, rot: 8, draw: (c) => {
    c.beginPath(); seg(c, -6, 0, 6, 0); ink2(c, BONE, 3, 7);
    for (const [x, y] of [[-7.5, -2.4], [-7.5, 2.4], [7.5, -2.4], [7.5, 2.4]]) { circ(c, x, y, 2.5); fillInk(c, BONE, 1.8); }
  } },
  skull: { r: 12, rot: 8, draw: (c) => {
    circ(c, 0, 0, 8); fillInk(c, BONE, 2.5);
    c.fillStyle = INK; ell(c, -3.2, -1, 2, 2.8); c.fill(); ell(c, 2.6, -0.6, 1.7, 2.3); c.fill();
  } },
  pot: { r: 14, rot: 8, draw: (c) => {
    poly(c, [-10, 6, -8, -6, 8, -6, 10, 6]); fillInk(c, STEEL, 2.5);
    c.beginPath(); seg(c, 8, -2, 13, -2); inkLine(c, 2.5);
  } },
  club: { r: 14, rot: 8, draw: (c) => { c.beginPath(); seg(c, -8, 0, 8, 0); ink2(c, WOOD, 5, 9); } },
  feather: { r: 12, rot: 8, draw: (c) => {
    ell(c, 0, 0, 9, 3.6); fillInk(c, CROW_WING, 2.2);
    c.beginPath(); seg(c, -8, 0, 8, 0); inkLine(c, 1.4);
  } },
  chip: { r: 10, rot: 4, draw: (c) => { poly(c, [-6, 3, -3, -5, 5, -4, 7, 4, 0, 6]); fillInk(c, STONE, 2.2); } },
  shieldChip: { r: 10, rot: 4, draw: (c) => { poly(c, [-6, 3, -3, -5, 5, -4, 7, 4, 0, 6]); fillInk(c, ELITE_COLOR.shielded, 2.2); } },
  crown: { r: 16, rot: 8, draw: (c) => { fillInkP(c, P('M-12 6L-10 -6L-5 2L0 -8L5 2L10 -6L12 6Z'), GOLD, 2.5); } },
  lock: { r: 16, rot: 4, draw: (c) => {
    c.beginPath(); c.arc(0, -4, 6, Math.PI, 0); ink2(c, STEEL, 2.8, 6.5);
    rr(c, -9, -4, 18, 15, 3.5); fillInk(c, GOLD, 2.5);
  } },
  confettiGold: { r: 8, rot: 8, draw: confetti(GOLD) },
  confettiRed: { r: 8, rot: 8, draw: confetti(RED) },
  confettiBone: { r: 8, rot: 8, draw: confetti(BONE) },
};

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
  const waves = [];
  let spriteCache = null;
  const sprites = new Map();

  function spriteFor(g, name, rot) {
    if (spriteCache !== g.cache) { spriteCache = g.cache; sprites.clear(); }
    if (name === 'twinkle') return twinkleSprite(g);
    const def = SPRITES[name] || SPRITES.star;
    const n = def.rot || 0;
    const i = n ? (((Math.round((rot / TAU) * n) % n) + n) % n) : 0;
    const key = n ? name + i : name;
    let s = sprites.get(key);
    if (!s) {
      s = g.sprite(`fx|${key}`, -def.r, -def.r, def.r, def.r, (c) => {
        c.lineJoin = 'round';
        if (n) c.rotate((i / n) * TAU);
        def.draw(c);
      });
      sprites.set(key, s);
    }
    return s;
  }

  const busy = () => parts.length > BUSY;

  /** One particle. `c` is its size curve, `ay` gravity, `spin` radians per second. */
  function emit(name, x, y, vx, vy, life, size, c = DEBRIS, ay = 0, spin = 0) {
    if (parts.length >= MAX_PARTICLES) return;
    const p = pool.pop() || {};
    p.name = name; p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.life = life; p.age = 0; p.size = size; p.curve = c; p.ay = ay;
    p.rot = spin ? rng.next() * TAU : 0; p.vr = spin; p.drag = c === PUFF ? 3 : 0;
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

    /** A damage number (or any short text) that pops in, drifts up and shrinks out. */
    number(style, text, x, y) {
      if (numbers.length >= MAX_NUMBERS) numbers.shift();
      const crowded = numbers.length > 20 && style === NUMBER.HIT; // a wall of ordinary hits: keep each one brief
      numbers.push({
        style, text, x: x + (rng.next() - 0.5) * 16, y: y - 6 - rng.next() * 8, age: 0, life: crowded ? 0.45 : 0.75,
        rot: TILTS[Math.floor(rng.next() * TILTS.length)],
      });
    },

    /** An outlined ring growing from r0 to r1 and thinning to nothing. */
    ring(x, y, r0, r1, life, color, w) {
      if (rings.length >= MAX_RINGS) rings.shift();
      rings.push({ x, y, r0, r1, life, color, w, age: 0 });
    },

    /** A spiky comic burst of radius r in two colours: explosions. */
    blast(x, y, r, c0, c1) {
      if (blasts.length >= MAX_BLASTS) blasts.shift();
      blasts.push({ x, y, r, age: 0, life: 0.34, c0, c1, rot: rng.next() * TAU });
    },

    /** One of the mockup's motion lines, from (x, y) along (dx, dy); its tail catches up with its head. */
    line(x, y, dx, dy, life) {
      if (lines.length < MAX_LINES) lines.push({ x, y, dx, dy, age: 0, life });
    },

    /** A crescent sweeping out to one side: the shove. dir is 1 or -1. */
    arc(x, y, dir) {
      if (arcs.length < 8) arcs.push({ x, y, dir, age: 0, life: 0.2 });
    },

    /** A thick streak from (x, y) along (dx, dy) whose tail catches up with its head: a ballista bolt, gone in a blink. */
    bolt(x, y, dx, dy, color = BONE) {
      if (bolts.length < 6) bolts.push({ x, y, dx, dy, color, age: 0, life: 0.24 });
    },

    /** Three arcs blown out from (x, y) around the angle `a`, `half` radians to each side, as far as r: a horn's blast. */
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
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vr * dt;
        if (p.ay > 0 && p.y > floor) { // hit the ground: one small bounce, then lie still
          p.y = floor;
          if (p.vy > 90) { p.vy *= -0.35; p.vx *= 0.6; p.vr *= 0.5; } else { p.vy = 0; p.vx = 0; p.vr = 0; p.ay = 0; }
        }
      }
      for (const arr of [numbers, rings, blasts, lines, arcs, bolts, cones, waves]) {
        for (let i = arr.length - 1; i >= 0; i--) { arr[i].age += dt; if (arr[i].age >= arr[i].life) arr.splice(i, 1); }
      }
    },

    /** Draw everything between world x `left` and `right`. `viewY` is the world y of the middle of the view. */
    draw(g, left, right, viewY) {
      const ctx = g.ctx;
      if (blasts.length || rings.length || lines.length || arcs.length || bolts.length || cones.length || waves.length) g.world();
      for (const b of blasts) { // pops to its radius, then collapses
        const u = b.age / b.life;
        const r = b.r * (u < 0.3 ? easeOutBack(u / 0.3) : 1 - easeOut((u - 0.3) / 0.7) * 0.85);
        if (r < 2) continue;
        const n = Math.round(clamp(9 + b.r / 24, 9, 16));
        burst(ctx, b.x, b.y, r, r * 0.68, n, b.rot + u); fillInk(ctx, b.c0, 3);
        burst(ctx, b.x, b.y, r * 0.66, r * 0.44, n, b.rot - u * 0.6); ctx.fillStyle = b.c1; ctx.fill();
        if (u < 0.45) { circ(ctx, b.x, b.y, r * 0.3); ctx.fillStyle = WHITE; ctx.fill(); }
      }
      for (const r of rings) {
        const u = r.age / r.life;
        const w = r.w * (1 - u);
        if (w < 0.6) continue;
        circ(ctx, r.x, r.y, r.r0 + (r.r1 - r.r0) * easeOutCubic(u));
        ctx.strokeStyle = INK; ctx.lineWidth = w + 4; ctx.stroke();
        ctx.strokeStyle = r.color; ctx.lineWidth = w; ctx.stroke();
      }
      for (const w of waves) { // three broad rings that keep their weight and fade as they grow
        const u = w.age / w.life;
        const mid = Math.hypot(w.x - (left + right) / 2, w.y - viewY); // from the source to the middle of the view
        const from = Math.max(0, mid - 800);
        const to = mid + 900;
        for (let i = 0; i < 3; i++) {
          const v = clamp01(u * 1.15 - i * 0.09);
          const r = from + (to - from) * easeOut(v);
          const alpha = clamp01((1 - v) / 0.55);
          const width = (20 - i * 5) * (1 - 0.3 * v);
          if (alpha < 0.03 || r < width) continue;
          ctx.globalAlpha = alpha;
          ctx.beginPath(); ctx.arc(w.x, w.y, r, 0, TAU);
          ctx.strokeStyle = i === 1 ? GOLD : BONE; ctx.lineWidth = width; ctx.stroke();
          ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.arc(w.x, w.y, r + width / 2, 0, TAU); ctx.stroke();
          ctx.beginPath(); ctx.arc(w.x, w.y, r - width / 2, 0, TAU); ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
      for (const b of bolts) {
        const u = b.age / b.life;
        const head = easeOut(clamp01(u / 0.3));
        const tail = clamp01((u - 0.18) / 0.82);
        const width = 13 * (1 - 0.6 * u);
        ctx.lineCap = 'round';
        ctx.beginPath(); seg(ctx, b.x + b.dx * tail, b.y + b.dy * tail, b.x + b.dx * head, b.y + b.dy * head);
        ctx.strokeStyle = INK; ctx.lineWidth = width + 4; ctx.stroke();
        ctx.strokeStyle = b.color; ctx.lineWidth = width; ctx.stroke();
      }
      for (const c of cones) {
        const u = c.age / c.life;
        ctx.lineCap = 'round';
        for (let i = 0; i < 3; i++) {
          const v = clamp01(u * 1.25 - i * 0.13);
          const width = (10 - i * 2.5) * (1 - v);
          if (v <= 0 || width < 0.8) continue;
          ctx.beginPath(); ctx.arc(c.x, c.y, c.r * (0.16 + 0.84 * easeOut(v)), c.a - c.half, c.a + c.half);
          ctx.strokeStyle = INK; ctx.lineWidth = width + 4; ctx.stroke();
          ctx.strokeStyle = i === 1 ? GOLD : WHITE; ctx.lineWidth = width; ctx.stroke();
        }
      }
      for (const a of arcs) {
        const u = a.age / a.life;
        const mid = a.dir > 0 ? 0 : Math.PI;
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(a.x, a.y, 26 + 52 * easeOut(u), mid - 0.95, mid + 0.95);
        ctx.strokeStyle = INK; ctx.lineWidth = 12 * (1 - u) + 4; ctx.stroke();
        ctx.strokeStyle = WHITE; ctx.lineWidth = 12 * (1 - u); ctx.stroke();
      }
      if (lines.length) {
        ctx.globalAlpha = 0.55; ctx.lineCap = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
        ctx.beginPath();
        for (const l of lines) { const u = l.age / l.life; seg(ctx, l.x + l.dx * u, l.y + l.dy * u, l.x + l.dx, l.y + l.dy); }
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      for (const p of parts) { // one blit each
        if (p.x < left || p.x > right) continue;
        const k = p.size * curve(p.curve, p.age / p.life);
        if (k > 0.03) g.blitK(spriteFor(g, p.name, p.rot), p.x, p.y, k);
      }
      for (const n of numbers) {
        if (n.x < left || n.x > right) continue;
        const u = n.age / n.life;
        const k = u < 0.16 ? 0.5 + 0.7 * easeOutBack(u / 0.16) // pops in a little too big,
          : u > 0.72 ? 1 - ((u - 0.72) / 0.28) * 0.7 // shrinks away at the end,
            : 1.2 - 0.2 * clamp01((u - 0.16) / 0.2); // and settles at its own size in between
        const s = g.stamp(n.style, n.text, n.rot);
        if (k === 1) g.blit(s, n.x, n.y - 34 * easeOut(u));
        else g.blitK(s, n.x, n.y - 34 * easeOut(u), k);
      }
    },

    /** Live counts, for tests and the gallery. */
    counts: () => ({ particles: parts.length, numbers: numbers.length }),
  };
}
