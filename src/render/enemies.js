// Enemies, per frame: picks a pre-baked pose for each EnemyView (state, movement, id), blits it, then adds the
// things that sit on top: status effects, elite badges, health bars, tells and stun stars.
//
// The body pass is one drawImage per enemy with no other canvas state touched (a brute facing right also sets a
// mirror transform), which is what lets 150 of them fit in the frame budget. Poses are baked on first use, then
// tinted, rimmed and mirrored as variants. A shooter's aim and an elite's shield are part of the pose.
//
// An enemy's `scale` (a champion is bigger, a split elite's copies are smaller) gets poses of its own, baked at
// that size so they stay crisp. They are kept apart from the ordinary ones and dropped once that size has not
// been on screen for a while. A champion also gets a sunburst behind it and a crown over its head.

import { ENEMIES } from '../data/enemies.js';
import { ENEMY, SPAWN_TIME } from '../shared/contracts.js';
import { ART, BRUTE, BRUTE_STRIDE, BURSTER, ENEMY_ART, FLYER, PILE, RUSHER, RUSHER_ARTS, SHOOTER, drawShield } from './enemy-art.js';
import { bang, bubble, dirt, flame, smallStar, snow, zap } from './bits.js';
import { INK, BONE, RED, GOLD, WHITE, STEEL, ELITE_COLOR } from './palette.js';
import { P, burst, circ, fillInk, fillInkP, inkLine, poly, rr, seg } from './shapes.js';
import { bake, mirror, rim, silhouetteHalf, tint } from './sprites.js';
import { clamp, clamp01, easeOut, easeOutBack, frac, hash2, idNum, list, num, table } from './util.js';

const FLASH_TIME = 0.09;
const FUSE_TIME = ENEMIES[ENEMY.BURSTER].fuse;
const DIVE_TIME = ENEMIES[ENEMY.FLYER].diveTime;

// tint slots (3 bits in the sprite key)
const TINT = { NONE: 0, FLASH: 1, FROST: 2, BLIGHT: 3, HOT: 4, WHITE_HOT: 5, TELL: 6 };
const TINTS = [null, ['#ffffff', 1], ['#8fd0f5', 0.5], ['#8cc63f', 0.4], ['#ff8a2a', 0.55], ['#fff3d6', 0.66], [RED, 0.4]];
// elite slots (3 bits in the sprite key)
const ELITE_SLOT = table({ shielded: 1, molten: 2, splitting: 3, hasted: 4, leeching: 5 });
const ELITE_NAME = [null, 'shielded', 'molten', 'splitting', 'hasted', 'leeching'];

// A shooter's bow is baked at nine elevations, 15 degrees apart, from 60 down to 60 up (4 bits in the sprite key).
const AIM_STEP = Math.PI / 12;
const AIM_LEVEL = 4;

// Sizes are baked in steps of 5%. A pose is never baked larger than MAX_SPRITE_PX device pixels; past that (a
// giant on a dense screen) it is baked as large as allowed and stretched the rest of the way.
const SIZE_STEP = 0.05;
const SIZE_ONE = 20;
const SIZE_MIN = 8; // 0.4
const SIZE_MAX = 50; // 2.5
const MAX_SPRITE_PX = 300000;
const SIZE_KEEP = 20; // seconds the poses of an unusual size outlive the last enemy drawn at it

// The brute is by far the largest pose: eleven skeletons' worth of pixels. Sprites that large are not copied for
// the other facing (they are mirrored as they are drawn), and their white hit flash is baked at half size.
const LARGE = ENEMY_ART.map((art) => (art.box[2] - art.box[0]) * (art.box[3] - art.box[1]) > 30000);

const sizeStep = (e) => {
  const sc = e.scale;
  return typeof sc === 'number' && sc > 0 && sc !== 1 ? clamp(Math.round(sc / SIZE_STEP), SIZE_MIN, SIZE_MAX) : SIZE_ONE;
};

/**
 * One pose as a sprite, at the size `z`: art `k`, frame `f`, aim step `a`, with or without a shield, facing right
 * or left, tint slot `t`, elite slot `e`. Variants are made from the plain left-facing pose: tinted, then rimmed
 * for an elite, then mirrored. Each sprite carries `dens`, the device pixels per world pixel it was baked at, and
 * `up`, how far it must be stretched to reach its drawn size (1 for almost everything).
 */
function sprite(z, k, f, a, sh, right, t, e) {
  const key = (((((k * 32 + f) * 16 + a) * 2 + sh) * 2 + right) * 8 + t) * 8 + e;
  let s = z.map.get(key);
  if (s) return s;
  let from = null;
  const art = ENEMY_ART[k];
  if (e) { from = sprite(z, k, f, a, sh, right, t, 0); s = rim(from, ELITE_COLOR[ELITE_NAME[e]], 3 * from.dens); }
  else if (t === TINT.FLASH && LARGE[k]) {
    from = sprite(z, k, f, a, sh, right, 0, 0);
    s = silhouetteHalf(from, TINTS[t][0]);
    s.dens = from.dens / 2;
    s.up = from.up * 2;
    from = null;
  } else if (t) { from = sprite(z, k, f, a, sh, right, 0, 0); s = tint(from, TINTS[t][0], TINTS[t][1]); }
  else if (right && !art.lit) { from = sprite(z, k, f, a, sh, 0, 0, 0); s = mirror(from); } // flat art: the same picture turned round
  else {
    // painted art is painted again for the other facing, so the light stays where it is in the picture
    const x0 = right ? -art.box[2] : art.box[0];
    const x1 = right ? -art.box[0] : art.box[2];
    s = bake(z.dens[k], x0, art.box[1], x1, art.box[3], (c) => {
      c.lineJoin = 'round';
      if (right) c.scale(-1, 1);
      c.save();
      art.draw(c, f, (a - AIM_LEVEL) * AIM_STEP, z.kit);
      c.restore();
      if (sh && art.shield) drawShield(c, art.shield[0], art.shield[1], art.shield[2]);
    });
    s.dens = z.dens[k];
    s.up = z.up[k];
  }
  if (from) { s.dens = from.dens; s.up = from.up; }
  z.map.set(key, s);
  return s;
}

/** Which baked elevation fits a shooter's line of fire (world radians), given the way it faces. */
function aimStep(aim, right) {
  if (!(aim > -1e6 && aim < 1e6)) return AIM_LEVEL; // not a usable number: bow level
  let rot = right ? -aim : aim - Math.PI; // how far the bow is raised above straight ahead
  rot = Math.atan2(Math.sin(rot), Math.cos(rot));
  if (rot > Math.PI / 2) rot = Math.PI - rot; // a line of fire behind its back: keep the elevation
  else if (rot < -Math.PI / 2) rot = -Math.PI - rot;
  return clamp(Math.round(rot / AIM_STEP), -AIM_LEVEL, AIM_LEVEL) + AIM_LEVEL;
}

// ---- small overlay sprites --------------------------------------------------------------------------------------

function ice(g, k, z) {
  const art = ENEMY_ART[k];
  const w = art.w * z.sc + 8;
  const h = art.h * z.sc + 8;
  return g.sprite(`ov|ice${k}|${z.q}`, -w - 4, -h - 6, w + 4, 8, (c) => {
    rr(c, -w, -h, w * 2, h + 3, 9);
    c.fillStyle = 'rgba(170, 222, 250, 0.5)'; c.fill();
    inkLine(c, 3);
    c.beginPath(); seg(c, -w + 7, -h + 8, -w + 7, -h + 22); seg(c, -w + 13, -h + 7, -w + 13, -h + 12); seg(c, w - 8, -14, w - 8, -6);
    inkLine(c, 3, WHITE);
  });
}
/** The round badge beside an elite's health bar. `broken`: a shielded elite whose shield is gone. */
function badge(g, e, broken) {
  const name = ELITE_NAME[e];
  return g.sprite(`ov|badge${e}${broken ? 'x' : ''}`, -13, -13, 13, 13, (c) => {
    circ(c, 0, 0, 10); fillInk(c, broken ? STEEL : ELITE_COLOR[name], 2.5);
    c.lineJoin = 'round';
    if (name === 'shielded') {
      fillInkP(c, P('M-5 -5L5 -5L5 0Q5 5 0 7Q-5 5 -5 0Z'), BONE, 1.8);
      if (broken) { c.beginPath(); c.moveTo(1.5, -6.5); c.lineTo(-1.5, -1.5); c.lineTo(1.5, 1); c.lineTo(-1, 7.5); inkLine(c, 1.8); } // cracked through
    } else if (name === 'molten') {
      fillInkP(c, P('M0 -7Q6 -1 4.5 3Q3 7 0 7Q-3 7 -4.5 3Q-5 -1 -2 -3Q-1 -1 0 -7Z'), BONE, 1.8);
    } else if (name === 'splitting') {
      circ(c, -3.6, 0, 3.3); fillInk(c, BONE, 1.8);
      circ(c, 3.6, 0, 3.3); fillInk(c, BONE, 1.8);
    } else if (name === 'hasted') {
      c.beginPath(); c.moveTo(-5.5, -4.5); c.lineTo(-1.5, 0); c.lineTo(-5.5, 4.5); c.moveTo(0.5, -4.5); c.lineTo(4.5, 0); c.lineTo(0.5, 4.5);
      inkLine(c, 2.6);
    } else {
      fillInkP(c, P('M0 -7Q5.5 0 4 3.5Q2.5 7 0 7Q-2.5 7 -4 3.5Q-5.5 0 0 -7Z'), BONE, 1.8);
    }
  });
}
/** What floats over a champion's head: a crown, and an arrow pointing down at it. */
const crown = (g) => g.sprite('ov|crown', -18, -25, 18, 16, (c) => {
  c.lineJoin = 'round';
  poly(c, [-8, 3, 8, 3, 0, 13]); fillInk(c, RED, 2.5);
  fillInkP(c, P('M-12 0L-14 -17L-6 -8L0 -20L6 -8L14 -17L12 0Z'), GOLD, 2.5);
});
function healthBar(g, cx, top, w, h, hp, framed) {
  const ctx = g.ctx;
  g.world();
  if (framed) { // a champion's bar sits in a gold frame
    rr(ctx, cx - w / 2 - 3.5, top - 3.5, w + 7, h + 7, (h + 7) / 2);
    ctx.fillStyle = GOLD; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
  }
  rr(ctx, cx - w / 2, top, w, h, h / 2);
  ctx.fillStyle = BONE; ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
  const inner = h - 6;
  const iw = (w - 6) * clamp01(hp);
  if (iw > 0.5) { rr(ctx, cx - w / 2 + 3, top + 3, Math.max(iw, inner), inner, inner / 2); ctx.fillStyle = RED; ctx.fill(); }
}

// ---- per-enemy logic ---------------------------------------------------------------------------------------------

/** Which of the four looks a rusher has (and the pile it leaves, and what gets up out of that): two in five are the plain one. */
const lookOf = (id) => ((id % 5) + 5) % 5 % 4;

function artOf(e, id) {
  switch (e.type) {
    case ENEMY.SHOOTER: return ART.SHOOTER;
    case ENEMY.FLYER: return (id & 3) === 1 ? ART.FLYER_HELM : ART.FLYER; // one in four came prepared
    case ENEMY.BURSTER: return ART.BURSTER;
    case ENEMY.BRUTE: return ART.BRUTE;
    case ENEMY.PILE: return ART.PILE;
    default: return RUSHER_ARTS[lookOf(id)]; // rushers, and anything not drawn yet
  }
}

/** Walk cycle driven by distance, so feet do not slide; `id` de-synchronises the crowd. A bigger body takes longer strides. */
const stride = (e, id, len, n) => Math.floor(frac((num(e.facing, -1) * num(e.x)) / len + id * 0.37) * n) % n;

function frameOf(g, k, e, id, sc) {
  const st = e.state;
  const stT = num(e.stateT);
  const still = Math.abs(num(e.vx)) < 6;
  switch (k) {
    case ART.SHOOTER:
      if (st === 'windup') return stT < 0.14 ? SHOOTER.DRAW1 : SHOOTER.DRAW2;
      if (st === 'attack') return SHOOTER.LOOSE;
      if (st === 'stun') return SHOOTER.STUN;
      if (still || st === 'frozen' || st === 'spawn') return SHOOTER.IDLE;
      return SHOOTER.WALK + stride(e, id, 40 * sc, SHOOTER.WALK_N);
    case ART.FLYER:
    case ART.FLYER_HELM:
      if (st === 'stun') return FLYER.STUN + (Math.floor(g.t * 9 + id) % FLYER.STUN_N);
      if (st === 'frozen') return FLYER.FLAP + 1;
      if (st === 'windup') return FLYER.REAR;
      if (st === 'attack' || st === 'charge') return FLYER.DIVE + Math.min(FLYER.DIVE_N - 1, Math.floor((stT / DIVE_TIME) * FLYER.DIVE_N)); // the swoop is an arc: down, through, up
      return FLYER.FLAP + (Math.floor((g.t * 3.4 + id * 0.37) * FLYER.FLAP_N) % FLYER.FLAP_N);
    case ART.BURSTER:
      if (st === 'stun') return BURSTER.STUN;
      if (st === 'fuse') return BURSTER.FUSE + Math.min(BURSTER.FUSE_N - 1, Math.floor((stT / FUSE_TIME) * BURSTER.FUSE_N));
      if (still || st === 'frozen' || st === 'spawn') return BURSTER.IDLE;
      return BURSTER.RUN + stride(e, id, 40 * sc, BURSTER.RUN_N);
    case ART.BRUTE:
      if (st === 'windup') return BRUTE.WIND + Math.min(BRUTE.WIND_N - 1, Math.floor(stT * 9));
      if (st === 'charge') return BRUTE.CHARGE + stride(e, id, 110 * sc, BRUTE.CHARGE_N);
      if (st === 'attack') return BRUTE.SLAM + (stT < 0.1 ? 0 : 1);
      if (st === 'stun') return BRUTE.STUN;
      if (still || st === 'frozen' || st === 'spawn') return BRUTE.IDLE;
      return BRUTE.WALK + stride(e, id, BRUTE_STRIDE * sc, BRUTE.WALK_N);
    case ART.PILE:
      return lookOf(id) * PILE.FRAMES + (stT > 1.4 ? PILE.RATTLE + (Math.floor(g.t * 11 + id) % 2) : (g.t * 0.9 + id * 0.37) % 1 < 0.4 ? 1 : 0); // breathes; rattles before it gets back up
    default:
      if (st === 'windup') return RUSHER.WINDUP;
      if (st === 'attack') return stT < 0.08 ? RUSHER.SWING : RUSHER.HIT;
      if (st === 'stun') return RUSHER.STUN;
      if (still || st === 'frozen' || st === 'spawn') return RUSHER.IDLE;
      return RUSHER.RUN + stride(e, id, 46 * sc, RUSHER.RUN_N);
  }
}

function tintOf(g, k, e) {
  if (num(e.flash, 99) < FLASH_TIME) return TINT.FLASH;
  const st = e.state;
  if (st === 'frozen' || num(e.frost) > 0.05) return TINT.FROST;
  if (k === ART.BURSTER && st === 'fuse') {
    const t = num(e.stateT);
    const beat = frac(7 * t + 16 * t * t); // the flashing speeds up as the fuse runs down
    return beat < 0.5 ? (t > FUSE_TIME * 0.55 ? TINT.WHITE_HOT : TINT.HOT) : TINT.NONE;
  }
  if (k === ART.BRUTE && st === 'windup') return Math.floor(num(e.stateT) * 12) % 2 ? TINT.NONE : TINT.TELL;
  if (k === ART.BRUTE && st === 'charge') return Math.floor(g.t * 16) % 2 ? TINT.TELL : TINT.NONE;
  if (num(e.blight) > 0.05) return TINT.BLIGHT;
  return TINT.NONE;
}

// Every plain pose of every enemy, as k * 32 + f: what `prewarm` works through.
const POSES = [];
ENEMY_ART.forEach((art, k) => { for (let f = 0; f < art.frames; f++) POSES.push(k * 32 + f); });
const PREWARM_PER_FRAME = 4;
const PREWARM_MS = 2.5; // and never more than this much of one frame
const clock = () => (typeof performance !== 'undefined' ? performance.now() : 0);

/** @param {{prewarm?: boolean}} [options] prewarm: bake the plain poses a few a frame from the start (the game does; the gallery's close-ups do not) */
export function createEnemies(options = {}) {
  const rows = [[], [], [], [], []]; // back to front: brutes, three depth rows of walkers, flyers
  const over = []; // enemies that need the overlay pass, and the depth offset each was drawn with
  const overDy = [];
  const champions = [];
  const sizes = new Map(); // size step -> { q, sc, kit, map, dens[], up[], seen }: the poses baked at that size
  const shields = new Map(); // id -> true for every shielded elite seen with its shield up: a break shows once
  let owner = null; // the sprite cache `sizes` belongs to: a new pixel scale or light starts over
  let one = null; // the ordinary size
  let warmAt = 0;

  function sizeFor(g, q) {
    let z = sizes.get(q);
    if (!z) {
      const sc = q * SIZE_STEP;
      z = { q, sc, kit: g.kit, map: q === SIZE_ONE ? g.cache : new Map(), dens: [], up: [], seen: 0 };
      for (const art of ENEMY_ART) {
        const want = g.S * sc;
        const dens = Math.min(want, Math.sqrt(MAX_SPRITE_PX / ((art.box[2] - art.box[0]) * (art.box[3] - art.box[1]))));
        z.dens.push(dens);
        z.up.push(want / dens);
      }
      sizes.set(q, z);
    }
    z.seen = g.t;
    return z;
  }

  /** Poses are baked on first use; this bakes them ahead, a few a frame, so the first big wave does not have to. */
  function prewarm() {
    const t0 = clock();
    for (let n = 0; n < PREWARM_PER_FRAME && warmAt < POSES.length * 2 && (n === 0 || clock() - t0 < PREWARM_MS); n++, warmAt++) {
      const pose = POSES[warmAt >> 1];
      if (warmAt & 1 && LARGE[pose >> 5] && !ENEMY_ART[pose >> 5].lit) continue; // a large pose has no copy facing right
      sprite(one, pose >> 5, pose & 31, AIM_LEVEL, 0, warmAt & 1, 0, 0);
    }
  }

  /** A champion is the encounter's goal: a gold sunburst rises behind it, under every body. */
  function sunburst(g, e) {
    const ctx = g.ctx;
    const art = ENEMY_ART[artOf(e, idNum(e.id))];
    const sc = sizeStep(e) * SIZE_STEP;
    const x = num(e.x);
    const y = num(e.y);
    const up = e.state === 'spawn' ? easeOut(clamp01(num(e.stateT) / SPAWN_TIME)) : 1; // grows as the champion climbs out
    const r = (Math.max(art.h * 0.66, art.w * 1.6) * sc + 26) * (0.35 + 0.65 * up) * (1 + 0.035 * Math.sin(g.t * 5));
    const cy = y - art.h * sc * 0.5 * up;
    g.world();
    ctx.save();
    ctx.beginPath(); ctx.rect(x - r - 4, cy - r - 4, r * 2 + 8, y - cy + r + 4); ctx.clip(); // never below its feet
    ctx.lineJoin = 'round';
    ctx.globalAlpha = 0.9;
    burst(ctx, x, cy, r, r * 0.76, 14, g.t * 0.45); ctx.fillStyle = GOLD; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    ctx.globalAlpha = 0.75;
    burst(ctx, x, cy, r * 0.74, r * 0.6, 14, -g.t * 0.3); ctx.fillStyle = BONE; ctx.fill();
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function body(g, e, dy, fx) {
    const id = idNum(e.id);
    const k = artOf(e, id);
    const art = ENEMY_ART[k];
    const elite = ELITE_SLOT[e.elite] || 0;
    const right = num(e.facing, num(e.vx) > 0 ? 1 : -1) > 0 ? 1 : 0;
    const st = e.state;
    const stT = num(e.stateT);
    const q = sizeStep(e);
    const z = q === SIZE_ONE ? one : sizeFor(g, q);
    const sc = z.sc;
    const shield = e.shield === true && art.shield ? 1 : 0;
    const a = k === ART.SHOOTER && (st === 'windup' || st === 'attack') ? aimStep(e.aim, right) : AIM_LEVEL;
    const flip = right === 1 && LARGE[k] && !art.lit; // mirrored as it is drawn, from the pose that faces left
    const s = sprite(z, k, frameOf(g, k, e, id, sc), a, shield, flip ? 0 : right, tintOf(g, k, e), elite);
    const up = s.up; // 1 unless this pose was baked smaller than it is drawn
    const x = num(e.x);
    const y = num(e.y) + dy;
    if (st === 'spawn' && stT < SPAWN_TIME) {
      const p = clamp01(stT / SPAWN_TIME);
      if ((k === ART.FLYER || k === ART.FLYER_HELM)) g.blitK(s, x, y, Math.max(0.05, easeOutBack(p)) * up);
      else {
        g.blitRise(s, x + (p < 0.8 ? Math.sin(stT * 46) * 1.5 : 0), y, easeOut(p), up, flip);
        g.blitK(dirt(g), x, y + 1, (0.7 + 0.5 * Math.sin(p * Math.PI)) * (k === ART.BRUTE ? 2.2 : 1) * sc);
      }
    } else if (k === ART.BURSTER && st === 'fuse') {
      g.blitK(s, x, y, (1 + 0.26 * clamp01(stT / FUSE_TIME) + 0.03 * Math.sin(stT * 60)) * up);
    } else {
      // standing about: a small bob now and then
      const bob = k !== ART.FLYER && k !== ART.FLYER_HELM && st === 'move' && Math.abs(num(e.vx)) < 6 && Math.sin(g.t * 5 + id) > 0.6 ? -1 : 0;
      if (flip) g.blitFlip(s, x, y + bob, up);
      else if (up === 1) g.blit(s, x, y + bob);
      else g.blitK(s, x, y + bob, up);
    }
    if (elite === ELITE_SLOT.shielded) { // the moment a shield goes, it goes in pieces
      if (e.shield === true) shields.set(e.id, true);
      else if (shields.delete(e.id) && fx && art.shield) fx.shieldBreak(x + (right ? -1 : 1) * art.shield[0] * sc, y + art.shield[1] * sc);
    }
    if (elite || k === ART.BRUTE || e.champion === true || st === 'stun' || st === 'frozen' ||
      (st === 'windup' && !RUSHER_ARTS.includes(k)) ||
      num(e.burn) > 0.05 || num(e.frost) > 0.05 || num(e.shock) > 0.05 || num(e.blight) > 0.05) {
      over.push(e);
      overDy.push(dy);
    }
  }

  function overlay(g, e, dy) {
    const id = idNum(e.id);
    const k = artOf(e, id);
    const art = ENEMY_ART[k];
    const elite = ELITE_SLOT[e.elite] || 0;
    const champion = e.champion === true;
    const z = sizeFor(g, sizeStep(e));
    const x = num(e.x);
    const y = num(e.y) + dy;
    const h = art.h * z.sc;
    const w = art.w * z.sc;
    const st = e.state;
    const t = g.t;
    if (st === 'spawn' && num(e.stateT) < SPAWN_TIME * 0.7) return;

    if (st === 'frozen') g.blit(ice(g, k, z), x, y);
    const burn = num(e.burn);
    if (burn > 0.05) {
      const f = Math.floor(t * 11) + id;
      g.blit(flame(g, f % 3), x, y - h + 5);
      if (burn > 0.5) g.blit(flame(g, (f + 1) % 3), x + (f % 2 ? w : -w) * 0.75, y - h * 0.46);
      if (k === ART.BRUTE) g.blit(flame(g, (f + 2) % 3), x + (f % 2 ? -w : w) * 0.6, y - h * 0.7);
    }
    if (num(e.frost) > 0.05 && st !== 'frozen') {
      for (let i = 0; i < 2; i++) {
        const p = frac(t * 0.7 + id * 0.19 + i * 0.5);
        g.blit(snow(g), x + Math.sin(t * 2.2 + id + i * 3) * w, y - h * (1.05 - p));
      }
    }
    if (num(e.shock) > 0.05) {
      const tick = Math.floor(t * 15);
      for (let i = 0; i < 2; i++) {
        const r = hash2(id * 3 + i, tick);
        if (r % 3 === 0) continue;
        g.blit(zap(g, (r >>> 4) % 3), x + (((r >>> 8) % 100) / 50 - 1) * w, y - (((r >>> 16) % 100) / 100) * h);
      }
    }
    if (num(e.blight) > 0.05) {
      for (let i = 0; i < 2; i++) {
        const p = frac(t * 0.9 + id * 0.13 + i * 0.5);
        g.blitK(bubble(g), x + (i ? w * 0.6 : -w * 0.6) + Math.sin(t * 3 + i) * 2, y - h * (0.35 + 0.8 * p), 1.15 - p * 0.6);
      }
    }
    if (st === 'stun') {
      for (let i = 0; i < 3; i++) {
        const a = t * 6 + id + (i * Math.PI * 2) / 3;
        g.blit(smallStar(g), x + Math.cos(a) * (w * 0.7 + 4), y - h - 6 + Math.sin(a) * 3.5);
      }
    }

    let top = y - h - 10; // where the next thing above the head goes
    if (k === ART.BRUTE || elite || champion) {
      const big = k === ART.BRUTE;
      const bw = (big ? 76 : 46) * (champion ? 1.38 : clamp(z.sc, 0.75, 1.25)); // a champion's bar is wider, whatever its size
      const bh = champion ? (big ? 15 : 12) : big ? 13 : 10;
      top -= bh + (big ? 0 : 4) + (champion ? 4 : 0);
      healthBar(g, x, top, bw, bh, num(e.hp, 1), champion);
      if (elite) {
        const broken = elite === ELITE_SLOT.shielded && e.shield !== true;
        g.blit(badge(g, elite, broken), x - bw / 2 - (champion ? 13 : 9), top + bh / 2 + Math.sin(t * 4 + id) * 1.2);
      }
    }
    if (champion) { // the crown bobs over the one that has to fall
      top -= 15;
      g.blit(crown(g), x, top - 2 + Math.sin(t * 5) * 2.5);
      top -= 24;
    }
    if (st === 'windup' && (k === ART.SHOOTER || k === ART.BRUTE || (k === ART.FLYER || k === ART.FLYER_HELM))) {
      const big = k === ART.BRUTE ? 1.5 : 1;
      g.blitK(bang(g), x, top - 16 * big, big * (1 + 0.14 * Math.sin(t * 26)));
    }
  }

  return {
    /**
     * Draw every enemy between world x `left` and `right`.
     * @param {object[]} enemies EnemyView list
     * @param {number} groundY mission ground line: walkers on it are spread over three shallow depth rows
     * @param [fx] the effects layer, told when an elite's shield breaks
     */
    draw(g, enemies, groundY, left, right, fx) {
      if (owner !== g.cache) { owner = g.cache; sizes.clear(); warmAt = 0; } // a new pixel scale or light: start over
      one = sizeFor(g, SIZE_ONE);
      if (options.prewarm) prewarm();
      for (const r of rows) r.length = 0;
      over.length = 0;
      overDy.length = 0;
      champions.length = 0;
      for (const e of list(enemies)) {
        if (!e || typeof e !== 'object') continue;
        const x = num(e.x, NaN);
        if (!(x > left && x < right)) continue;
        if (e.champion === true) champions.push(e);
        if (e.type === ENEMY.FLYER) rows[4].push(e);
        else if (e.type === ENEMY.BRUTE) rows[0].push(e);
        else rows[1 + (e.type === ENEMY.BURSTER ? 2 : (((idNum(e.id) * 7) % 3) + 3) % 3)].push(e);
      }
      for (const e of champions) sunburst(g, e);
      // walkers get a little depth, so a crowd reads as rows instead of one flat line
      for (let r = 0; r < rows.length; r++) {
        for (const e of rows[r]) {
          const d = r === 4 ? 0 : r === 0 ? 2 : Math.abs(num(e.y) - groundY) < 2 ? (r - 1) * 3 : r - 1;
          body(g, e, d, fx);
        }
      }
      for (let i = 0; i < over.length; i++) overlay(g, over[i], overDy[i]);
      if (sizes.size > 1) { // forget sizes nobody has been drawn at for a while (a champion that fell, split copies long gone)
        for (const [q, z] of sizes) if (q !== SIZE_ONE && (g.t - z.seen > SIZE_KEEP || g.t < z.seen)) sizes.delete(q);
      }
      if (shields.size > 64) shields.clear();
    },
  };
}
