// Enemies, per frame: picks a pre-baked pose for each EnemyView (state, movement, id), blits it, then adds the
// things that sit on top: status effects, elite badges, health bars, tells and stun stars.
//
// The body pass is one drawImage per enemy with no other canvas state touched, which is what lets 150 of them
// fit in the frame budget. Poses are baked on first use, then tinted, rimmed and mirrored as variants.

import { ENEMY } from '../shared/contracts.js';
import { ART, BRUTE, BURSTER, ENEMY_ART, FLYER, PILE, RUSHER, SHOOTER } from './enemy-art.js';
import { bang, bubble, dirt, flame, smallStar, snow, zap } from './bits.js';
import { INK, BONE, RED, WHITE, ELITE_COLOR } from './palette.js';
import { P, circ, fillInk, fillInkP, inkLine, rr, seg } from './shapes.js';
import { bake, mirror, rim, tint } from './sprites.js';
import { clamp01, easeOut, easeOutBack, frac, hash2, idNum, list, num } from './util.js';

const SPAWN_TIME = 0.6; // seconds an enemy takes to climb out; the contract does not say (see requests)
const FLASH_TIME = 0.09;
const FUSE_TIME = 0.5;

// tint slots (3 bits in the sprite key)
const TINT = { NONE: 0, FLASH: 1, FROST: 2, BLIGHT: 3, HOT: 4, WHITE_HOT: 5, TELL: 6 };
const TINTS = [null, ['#ffffff', 1], ['#8fd0f5', 0.5], ['#8cc63f', 0.4], ['#ff8a2a', 0.55], ['#fff3d6', 0.66], [RED, 0.4]];
// elite slots (3 bits in the sprite key)
const ELITE_SLOT = { shielded: 1, molten: 2, splitting: 3, hasted: 4, leeching: 5 };
const ELITE_NAME = [null, 'shielded', 'molten', 'splitting', 'hasted', 'leeching'];

/**
 * One pose as a sprite: art `k`, frame `f`, facing right or left, tint slot `t`, elite slot `e`.
 * Variants are made from the plain left-facing pose: tinted, then rimmed for an elite, then mirrored.
 */
function sprite(g, k, f, right, t, e) {
  const key = (((k * 32 + f) * 2 + right) * 8 + t) * 8 + e;
  let s = g.cache.get(key);
  if (s) return s;
  if (right) s = mirror(sprite(g, k, f, 0, t, e));
  else if (e) s = rim(sprite(g, k, f, 0, t, 0), ELITE_COLOR[ELITE_NAME[e]], 3 * g.S);
  else if (t) s = tint(sprite(g, k, f, 0, 0, 0), TINTS[t][0], TINTS[t][1]);
  else {
    const art = ENEMY_ART[k];
    s = bake(g.S, art.box[0], art.box[1], art.box[2], art.box[3], (c) => {
      c.lineJoin = 'round';
      art.draw(c, f);
    });
  }
  g.cache.set(key, s);
  return s;
}

// ---- small overlay sprites --------------------------------------------------------------------------------------

function ice(g, k) {
  const art = ENEMY_ART[k];
  const w = art.w + 8;
  const h = art.h + 8;
  return g.sprite(`ov|ice${k}`, -w - 4, -h - 6, w + 4, 8, (c) => {
    rr(c, -w, -h, w * 2, h + 3, 9);
    c.fillStyle = 'rgba(170, 222, 250, 0.5)'; c.fill();
    inkLine(c, 3);
    c.beginPath(); seg(c, -w + 7, -h + 8, -w + 7, -h + 22); seg(c, -w + 13, -h + 7, -w + 13, -h + 12); seg(c, w - 8, -14, w - 8, -6);
    inkLine(c, 3, WHITE);
  });
}
function badge(g, e) {
  const name = ELITE_NAME[e];
  return g.sprite(`ov|badge${e}`, -13, -13, 13, 13, (c) => {
    circ(c, 0, 0, 10); fillInk(c, ELITE_COLOR[name], 2.5);
    c.lineJoin = 'round';
    if (name === 'shielded') {
      fillInkP(c, P('M-5 -5L5 -5L5 0Q5 5 0 7Q-5 5 -5 0Z'), BONE, 1.8);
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
function healthBar(g, cx, top, w, h, hp) {
  const ctx = g.ctx;
  g.world();
  rr(ctx, cx - w / 2, top, w, h, h / 2);
  ctx.fillStyle = BONE; ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
  const inner = h - 6;
  const iw = (w - 6) * clamp01(hp);
  if (iw > 0.5) { rr(ctx, cx - w / 2 + 3, top + 3, Math.max(iw, inner), inner, inner / 2); ctx.fillStyle = RED; ctx.fill(); }
}

// ---- per-enemy logic ---------------------------------------------------------------------------------------------

function artOf(e, id) {
  switch (e.type) {
    case ENEMY.SHOOTER: return ART.SHOOTER;
    case ENEMY.FLYER: return ART.FLYER;
    case ENEMY.BURSTER: return ART.BURSTER;
    case ENEMY.BRUTE: return ART.BRUTE;
    case ENEMY.PILE: return ART.PILE;
    default: return ((id % 3) + 3) % 3 === 0 ? ART.RUSHER_POT : ART.RUSHER; // rushers, and anything not drawn yet
  }
}

/** Walk cycle driven by distance, so feet do not slide; `id` de-synchronises the crowd. */
const stride = (e, id, len, n) => Math.floor(frac((num(e.facing, -1) * num(e.x)) / len + id * 0.37) * n) % n;

function frameOf(g, k, e, id) {
  const st = e.state;
  const stT = num(e.stateT);
  const still = Math.abs(num(e.vx)) < 6;
  switch (k) {
    case ART.SHOOTER:
      if (st === 'windup') return stT < 0.14 ? SHOOTER.DRAW1 : SHOOTER.DRAW2;
      if (st === 'attack') return SHOOTER.LOOSE;
      if (st === 'stun') return SHOOTER.STUN;
      if (still || st === 'frozen' || st === 'spawn') return SHOOTER.IDLE;
      return SHOOTER.WALK + stride(e, id, 40, SHOOTER.WALK_N);
    case ART.FLYER:
      if (st === 'stun') return FLYER.STUN;
      if (st === 'frozen') return FLYER.FLAP + 1;
      if (st === 'attack' || st === 'charge' || st === 'windup') return FLYER.DIVE;
      return FLYER.FLAP + (Math.floor((g.t * 3.4 + id * 0.37) * FLYER.FLAP_N) % FLYER.FLAP_N);
    case ART.BURSTER:
      if (st === 'stun') return BURSTER.STUN;
      if (st === 'fuse') return BURSTER.RUN + (Math.floor(g.t * 16 + id) % BURSTER.RUN_N);
      if (still || st === 'frozen' || st === 'spawn') return BURSTER.IDLE;
      return BURSTER.RUN + stride(e, id, 44, BURSTER.RUN_N);
    case ART.BRUTE:
      if (st === 'windup') return BRUTE.WIND + Math.min(BRUTE.WIND_N - 1, Math.floor(stT * 9));
      if (st === 'charge') return BRUTE.CHARGE + stride(e, id, 120, BRUTE.CHARGE_N);
      if (st === 'attack') return BRUTE.SLAM + (stT < 0.1 ? 0 : 1);
      if (st === 'stun') return BRUTE.STUN;
      if (still || st === 'frozen' || st === 'spawn') return BRUTE.WALK;
      return BRUTE.WALK + stride(e, id, 100, BRUTE.WALK_N);
    case ART.PILE:
      return stT > 1.4 && Math.floor(g.t * 11 + id) % 2 ? PILE.RATTLE : PILE.REST; // rattles before it gets back up
    default:
      if (st === 'windup') return RUSHER.WINDUP;
      if (st === 'attack') return stT < 0.08 ? RUSHER.SWING : RUSHER.HIT;
      if (st === 'stun') return RUSHER.STUN;
      if (still || st === 'frozen' || st === 'spawn') return RUSHER.IDLE;
      return RUSHER.RUN + stride(e, id, 46, RUSHER.RUN_N);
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

/** @param {{prewarm?: boolean}} [options] prewarm: bake the plain poses a few a frame from the start (the game does; the gallery's close-ups do not) */
export function createEnemies(options = {}) {
  const rows = [[], [], [], [], []]; // back to front: brutes, three depth rows of walkers, flyers
  const over = []; // enemies that need the overlay pass, and the depth offset each was drawn with
  const overDy = [];
  let warmCache = null;
  let warmAt = 0;

  /** Poses are baked on first use; this bakes them ahead, a few a frame, so the first big wave does not have to. */
  function prewarm(g) {
    if (warmCache !== g.cache) { warmCache = g.cache; warmAt = 0; } // a new pixel scale: start over
    for (let n = 0; n < PREWARM_PER_FRAME && warmAt < POSES.length * 2; n++, warmAt++) {
      const pose = POSES[warmAt >> 1];
      sprite(g, pose >> 5, pose & 31, warmAt & 1, 0, 0);
    }
  }

  function body(g, e, dy) {
    const id = idNum(e.id);
    const k = artOf(e, id);
    const elite = ELITE_SLOT[e.elite] || 0;
    const right = num(e.facing, num(e.vx) > 0 ? 1 : -1) > 0 ? 1 : 0;
    const st = e.state;
    const stT = num(e.stateT);
    const s = sprite(g, k, frameOf(g, k, e, id), right, tintOf(g, k, e), elite);
    const x = num(e.x);
    const y = num(e.y) + dy;
    if (st === 'spawn' && stT < SPAWN_TIME) {
      const p = clamp01(stT / SPAWN_TIME);
      if (k === ART.FLYER) g.blitK(s, x, y, Math.max(0.05, easeOutBack(p)));
      else {
        g.blitRise(s, x + (p < 0.8 ? Math.sin(stT * 46) * 1.5 : 0), y, easeOut(p));
        g.blitK(dirt(g), x, y + 1, (0.7 + 0.5 * Math.sin(p * Math.PI)) * (k === ART.BRUTE ? 2.2 : 1));
      }
    } else if (k === ART.BURSTER && st === 'fuse') {
      g.blitK(s, x, y, 1 + 0.26 * clamp01(stT / FUSE_TIME) + 0.03 * Math.sin(stT * 60));
    } else if (k === ART.FLYER || st !== 'move' || Math.abs(num(e.vx)) >= 6) {
      g.blit(s, x, y);
    } else {
      g.blit(s, x, y + (Math.sin(g.t * 5 + id) > 0.6 ? -1 : 0)); // standing about: a small bob now and then
    }
    if (elite || k === ART.BRUTE || st === 'stun' || st === 'frozen' || (st === 'windup' && k !== ART.RUSHER && k !== ART.RUSHER_POT) ||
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
    const x = num(e.x);
    const y = num(e.y) + dy;
    const h = art.h;
    const w = art.w;
    const st = e.state;
    const t = g.t;
    if (st === 'spawn' && num(e.stateT) < SPAWN_TIME * 0.7) return;

    if (st === 'frozen') g.blit(ice(g, k), x, y);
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
    if (k === ART.BRUTE || elite) {
      const bw = k === ART.BRUTE ? 76 : 46;
      const bh = k === ART.BRUTE ? 13 : 10;
      top -= bh + (k === ART.BRUTE ? 0 : 4);
      healthBar(g, x, top, bw, bh, num(e.hp, 1));
      if (elite) g.blit(badge(g, elite), x - bw / 2 - 9, top + bh / 2 + Math.sin(t * 4 + id) * 1.2);
    }
    if (st === 'windup' && (k === ART.SHOOTER || k === ART.BRUTE || k === ART.FLYER)) {
      const big = k === ART.BRUTE ? 1.5 : 1;
      g.blitK(bang(g), x, top - 16 * big, big * (1 + 0.14 * Math.sin(t * 26)));
    }
  }

  return {
    /**
     * Draw every enemy between world x `left` and `right`.
     * @param {object[]} enemies EnemyView list
     * @param {number} groundY mission ground line: walkers on it are spread over three shallow depth rows
     */
    draw(g, enemies, groundY, left, right) {
      if (options.prewarm) prewarm(g);
      for (const r of rows) r.length = 0;
      over.length = 0;
      overDy.length = 0;
      for (const e of list(enemies)) {
        if (!e || typeof e !== 'object') continue;
        const x = num(e.x, NaN);
        if (!(x > left && x < right)) continue;
        if (e.type === ENEMY.FLYER) rows[4].push(e);
        else if (e.type === ENEMY.BRUTE) rows[0].push(e);
        else rows[1 + (e.type === ENEMY.BURSTER ? 2 : (((idNum(e.id) * 7) % 3) + 3) % 3)].push(e);
      }
      // walkers get a little depth, so a crowd reads as rows instead of one flat line
      for (let r = 0; r < rows.length; r++) {
        for (const e of rows[r]) {
          const d = r === 4 ? 0 : r === 0 ? 2 : Math.abs(num(e.y) - groundY) < 2 ? (r - 1) * 3 : r - 1;
          body(g, e, d);
        }
      }
      for (let i = 0; i < over.length; i++) overlay(g, over[i], overDy[i]);
    },
  };
}
