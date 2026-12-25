// Lingering areas: 'pool' (the heroes' own burning, frozen or blighted ground), 'hazard' (hostile fire left by a
// molten elite), 'telegraph' (a blast about to happen), 'volley' (the stretch of ground the Fletcher's arrows are
// landing on; the arrows themselves are projectiles) and 'whirl' (the Reaver's spin). Ground marks are drawn
// under the characters; warning rings, hostile flames and the whirl are drawn over them, so a crowd can never
// hide a warning.
//
// Three things can look like fire on the ground, and each has its own language: a friendly pool is a bright
// puddle with an ink outline and orange flames; a telegraph is a dashed red ring with a "!"; a hazard is scorched
// black ground with a solid red edge and red, dark-hearted flames tall enough to stand in.

import { badFlame, bang, bubble, flame, shard, twinkle, zap } from './bits.js';
import { DARK, GOLD, INK, RED, WHITE, elementColor } from './palette.js';
import { projectileSprite } from './projectiles.js';
import { TAU, circ, ell } from './shapes.js';
import { clamp, clamp01, frac, hash2, idNum, list, num, rand2 } from './util.js';

const FADE = 0.45; // seconds over which a pool shrinks away
const MAX_R = 1500; // no area is this big; guards the loops below against a wild radius
const radius = (a, d) => clamp(num(a.r, d), 0, MAX_R);

function pool(g, a, id) {
  const ctx = g.ctx;
  const el = elementColor(a.element) ? a.element : 'fire';
  const col = elementColor(el);
  const k = clamp01(num(a.ttl, 9) / FADE);
  const r = radius(a, 60) * (0.4 + 0.6 * k);
  const x = num(a.x);
  const y = num(a.y);
  const ry = clamp(r * 0.13, 5, 13);
  g.world();
  ell(ctx, x, y + 3, r, ry);
  ctx.fillStyle = col[0]; ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = col[1];
  ell(ctx, x - r * 0.12, y + 2, r * 0.55, ry * 0.45); ctx.fill();
  const n = Math.max(2, Math.floor(r / 15));
  const tick = Math.floor(g.t * 10);
  for (let i = 0; i < n; i++) {
    const fx = x - r * 0.84 + ((i + 0.5) * r * 1.68) / n;
    const size = (0.7 + 0.5 * rand2(i, id)) * (0.5 + 0.5 * k);
    if (el === 'fire') g.blitK(flame(g, (tick + i * 2 + id) % 3), fx, y + 3, size);
    else if (el === 'frost') g.blitK(shard(g), fx, y + 3, size);
    else if (el === 'storm') {
      if (hash2(i + id, tick) % 3) g.blit(zap(g, (tick + i) % 3), fx, y - 4 - (hash2(i, tick) % 12));
    } else if (el === 'blight') {
      const p = frac(g.t * 0.8 + rand2(i, id));
      g.blitK(bubble(g), fx, y - p * 20, (1.2 - p * 0.7) * size);
    } else g.blitK(twinkle(g), fx, y - 6 - rand2(i, id + 7) * 12, 0.3 + 0.6 * Math.abs(Math.sin(g.t * 4 + i * 1.9)));
  }
}

/** The scorched patch under a hazard. (x, y) is where the molten elite stood: the fire spreads r to each side. */
function scorch(g, a) {
  const ctx = g.ctx;
  const k = clamp01(num(a.ttl, 9) / FADE);
  const r = radius(a, 34) * (0.4 + 0.6 * k);
  const x = num(a.x);
  const y = num(a.y);
  const ry = clamp(r * 0.2, 5, 11);
  g.world();
  ell(ctx, x, y + 3, r + 4, ry + 3);
  ctx.fillStyle = RED; ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
  ell(ctx, x, y + 3, r, ry);
  ctx.fillStyle = DARK; ctx.fill();
}

/** A hazard's flames, drawn over whoever is standing in them. They flicker, and die down as the fire burns out. */
function hazardFlames(g, a, id) {
  const k = clamp01(num(a.ttl, 9) / FADE);
  const r = radius(a, 34) * (0.4 + 0.6 * k);
  const x = num(a.x);
  const y = num(a.y);
  const n = clamp(Math.round(r / 11), 2, 24);
  const tick = Math.floor(g.t * 11);
  for (let i = 0; i < n; i++) {
    const u = n > 1 ? i / (n - 1) : 0.5;
    const mid = 1 - Math.abs(u - 0.5) * 0.9; // tallest in the middle
    const size = (0.95 + 0.6 * mid + 0.22 * rand2(i + tick, id)) * (0.45 + 0.55 * k);
    g.blitK(badFlame(g, (tick + i * 2 + id) % 3), x - r * 0.82 + u * r * 1.64, y + 4, size);
  }
}

function telegraphFill(g, a, progress) {
  const ctx = g.ctx;
  const x = num(a.x);
  const y = num(a.y);
  const r = radius(a, 60);
  g.world();
  ctx.fillStyle = RED;
  ctx.globalAlpha = 0.14 + 0.06 * Math.sin(g.t * 14);
  circ(ctx, x, y, r); ctx.fill();
  if (progress > 0) { ctx.globalAlpha = 0.2; circ(ctx, x, y, r * progress); ctx.fill(); } // closes in as time runs out
  ctx.globalAlpha = 1;
}

function telegraphRing(g, a) {
  const ctx = g.ctx;
  const x = num(a.x);
  const y = num(a.y);
  const r = radius(a, 60);
  g.world();
  ctx.lineCap = 'butt';
  ctx.setLineDash([14, 9]);
  ctx.lineDashOffset = -g.t * 46;
  ctx.strokeStyle = INK; ctx.lineWidth = 6.5; circ(ctx, x, y, r); ctx.stroke();
  ctx.strokeStyle = RED; ctx.lineWidth = 3.5; ctx.stroke();
  ctx.setLineDash([]);
  if (r >= 40) g.blitK(bang(g), x, y - r, 1 + 0.12 * Math.sin(g.t * 20));
}

function volleyMark(g, a) {
  const ctx = g.ctx;
  const x = num(a.x);
  const y = num(a.y);
  const r = radius(a, 300);
  g.world();
  ctx.lineCap = 'round';
  ctx.setLineDash([16, 12]);
  ctx.lineDashOffset = -g.t * 30;
  ctx.beginPath(); ctx.moveTo(x - r, y + 7); ctx.lineTo(x + r, y + 7);
  ctx.strokeStyle = INK; ctx.lineWidth = 7; ctx.stroke();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 3.5; ctx.stroke();
  ctx.setLineDash([]);
}

function whirl(g, a, id) {
  const ctx = g.ctx;
  const x = num(a.x);
  const y = num(a.y);
  const r = radius(a, 90);
  const spin = g.t * 15 + id;
  g.world();
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const a0 = spin + (i * TAU) / 3;
    ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.52, 0, a0, a0 + 1.25);
    ctx.strokeStyle = INK; ctx.lineWidth = 9; ctx.stroke();
    ctx.strokeStyle = i ? WHITE : GOLD; ctx.lineWidth = 5; ctx.stroke();
  }
  const s = projectileSprite(g, 'axe', a.element);
  for (let i = 0; i < 2; i++) {
    const b = spin * 0.8 + i * Math.PI;
    g.blitRot(s, x + Math.cos(b) * r * 0.8, y + Math.sin(b) * r * 0.42, b * 2.5);
  }
}

function unknown(g, a) {
  const ctx = g.ctx;
  g.world();
  ctx.globalAlpha = 0.4;
  ctx.setLineDash([8, 8]);
  ctx.strokeStyle = INK; ctx.lineWidth = 3; circ(ctx, num(a.x), num(a.y), radius(a, 40)); ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
}

export function createAreas() {
  const firstTtl = new Map(); // area id -> the longest ttl seen, to know how far along a telegraph is

  function progressOf(a) {
    const ttl = num(a.ttl, -1);
    if (ttl < 0) return 0;
    const first = Math.max(firstTtl.get(a.id) || 0, ttl);
    firstTtl.set(a.id, first);
    return first > 0 ? clamp01(1 - ttl / first) : 0;
  }

  return {
    /** Ground marks, drawn before the characters. */
    under(g, areas, left, right) {
      const all = list(areas);
      if (firstTtl.size > 64) firstTtl.clear();
      for (const a of all) {
        if (!a) continue;
        const r = num(a.r, 60);
        if (!(a.x + r > left && a.x - r < right)) continue;
        const id = idNum(a.id);
        if (a.kind === 'pool') pool(g, a, id);
        else if (a.kind === 'hazard') scorch(g, a);
        else if (a.kind === 'telegraph') telegraphFill(g, a, progressOf(a));
        else if (a.kind === 'volley') volleyMark(g, a);
        else if (a.kind !== 'whirl') unknown(g, a);
      }
    },
    /** Warnings, hostile flames and the whirl, drawn after the characters. */
    over(g, areas, left, right) {
      for (const a of list(areas)) {
        if (!a) continue;
        const r = num(a.r, 60);
        if (!(a.x + r > left && a.x - r < right)) continue;
        if (a.kind === 'telegraph') telegraphRing(g, a);
        else if (a.kind === 'hazard') hazardFlames(g, a, idNum(a.id));
        else if (a.kind === 'whirl') whirl(g, a, idNum(a.id));
      }
    },
  };
}
