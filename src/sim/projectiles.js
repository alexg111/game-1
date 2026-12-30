// The hero's own projectiles: arrows, axes, lobbed pots, kegs, volley arrows. Simulated hero-side against the
// enemies this hero currently sees (shooter-side hits).

import { ELEMENT, ENEMY, FX } from '../shared/contracts.js';
import { approach, circleHitsFeetBox, clamp, weaponReach } from '../shared/math.js';
import { TUNING } from '../data/tuning.js';
import { solidAt, oneWayLanding, segmentBoxEntry, surfaceBelow } from './level.js';
import { blastAt, blowOf, dealDamage, eachTargetInCircle, shieldBlocks } from './hero-damage.js';
import { addPool, lengthenPool, patchesOf } from './pools.js';
import { emit } from './fx.js';
import { PIERCE_ALL, reaching, roll, walled } from './blows.js';

const T = TUNING;
const SPLIT_FAN = (40 * Math.PI) / 180; // split projectiles spread over this angle
const SPLIT_LIFE = 0.35;
const RETURN_LIFE = 3;
const CATCH = 30; // a returning projectile this close to the hero's chest is back in hand
const SKIP = { vx: 260, vy: 430 }; // px/s: how a hammer that skips leaves the ground again
const HANG_REACH = 14; // px past its own edge that something hanging in the air still touches
const ORBIT = { speed: 5, flat: 0.75, size: 9, every: 0.5 }; // radians a second round the hero, a little flattened; one enemy is hit at most this often by each coin
const POST_SHOT = { speed: 640, size: 7 }; // what a planted thing shoots
const ROLL = { step: 16, pull: 1500, settle: 400, least: 0.5, most: 2 }; // px it gets over; px/s2 down a slope, and back to its own speed on the level; how slow and how fast it can get, as a share of that
const HANDLE = 110; // px: how high the handle of a rake comes up, for whoever flies over it
const BOUND = { off: 0.7, hop: 620, up: 0.82, least: 450 }; // how a ball comes off a wall or a body (a share of its speed, and px/s up), and off the ground
const LINE_STEP = 1.6; // from one patch of a line on the ground to the next, in radii: near enough to leave no gap
const NOBODY = [];
let hitT = 0; // where along its step the last firstHit() struck

/**
 * Add a projectile to the hero side. Missing fields take the defaults below.
 * @param {Object} ctx
 * @param {Object} p  at least { kind, x, y, vx, vy, damage }
 */
export function addProjectile(ctx, p) {
  const full = {
    id: ctx.nextId++, kind: 'arrow', x: 0, y: 0, vx: 0, vy: 0,
    gravity: 0, life: 1, size: 4, grow: 0,
    damage: 0, crit: false, pierce: 0, own: PIERCE_ALL, ricochet: 0, knockback: 0, // own: how many of those it goes through get all of it (WeaponSpec.beyond)
    blastRadius: 0, element: null, power: 0, stun: 0, pull: 0, pin: 0, chill: 0, barbs: 0, pool: null, trail: null, cause: 'hit',
    worsens: 0, // perk: this share more damage for each enemy it has gone through
    lands: false, // lobbed: comes down on one-way platforms too
    fuse: -1, // >= 0: a placed charge that sits and waits
    snare: 0, // > 0: and not for its fuse, but for somebody to tread on it, whom it holds for this long
    snaps: 0, // how often it has
    hits: null,
    split: 0, // perk: extra projectiles on the first hit
    returns: false, // perk: flies back to the hero instead of vanishing, once
    returning: false,
    // legendary powers (HeroPerks), each null when there is none
    calls: null, critBlast: null, // on its first hit or landing
    skips: null, hearsay: null, // after a burst
    darts: null, felled: null, called: false, // when it hits, when it kills, and one that came by itself
    lingers: null, hangT: 0, tickT: 0, // at the end of its flight (tickT: and the rest a trap takes before it snaps again)
    orbit: null, // the angle of something going round the hero
    // what sets one weapon's apart from another's (WeaponSpec)
    seek: 0, again: 0, againT: 0, hops: 0, swats: false,
    rolled: null, // again: what its roll for a critical hit went by, for the next one
    counts: false, // one of those there may only be so many of
    better: 1, // what it is worth on the way back, against the way out
    held: false, slot: 0, // on a string, and which of several
    whirls: false, // a flail being wound up
    sentry: null, posted: false, // something to be planted, and whether it has been
    strewn: false, // planted, and it waits for a foot (snaps: how often it has had one)
    rolls: 0, rolling: false, // it rolls, this way (-1, 1), and whether it is down on the ground
    bounds: false, kicks: 0, // a ball, and how often it has been booted on
    feeds: 0, // what its trail gives a hero who stands in it
    line: null, // of a trail that is a line: the pool, for as long as it is being drawn
    snowballs: null, grown: 0, // the snowballs power, and how often it has been at work
    ...p,
  };
  full.pierceMax = full.pierce;
  full.againT = full.again;
  full.speed = Math.hypot(full.vx, full.vy);
  full.lifeMax = full.life;
  full.net = { id: full.id, kind: full.kind, x: full.x, y: full.y, vx: full.vx, vy: full.vy, size: full.size, element: full.element };
  ctx.projectiles.push(full);
  return full;
}

/** What it meets first on its way. A rake goes over everybody's head, and strikes only what will never tread on it: a bell, a grave, somebody on a hoist. */
function firstHit(ctx, p, x0, y0) {
  const x1 = p.x;
  const y1 = p.y;
  const r = p.size;
  const lo = Math.min(x0, x1) - r;
  const hi = Math.max(x0, x1) + r;
  let best = null;
  let bestT = 2;
  const enemies = !p.sentry ? ctx.seen.enemies : ctx.seen.horde && ctx.seen.horde.bronze ? ctx.seen.enemies.filter((e) => e.type === ENEMY.BELLFOUNDER) : NOBODY;
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    const half = e.w / 2;
    if (e.x + half < lo || e.x - half > hi) continue;
    if (p.hits !== null && p.hits.includes(e.id)) continue;
    const t = segmentBoxEntry(x0, y0, x1, y1, e.x - half - r, e.y - e.h - r, e.x + half + r, e.y + r);
    if (t >= 0 && t < bestT) { bestT = t; best = e; }
  }
  const { standing } = ctx.seen;
  for (let i = 0; i < standing.length; i++) {
    const s = standing[i];
    const half = s.w / 2;
    if (s.dead || s.x + half < lo || s.x - half > hi) continue;
    if (p.hits !== null && p.hits.includes(s.id)) continue;
    const t = segmentBoxEntry(x0, y0, x1, y1, s.x - half - r, s.y - s.h - r, s.x + half + r, s.y + r);
    if (t >= 0 && t < bestT) { bestT = t; best = s; }
  }
  hitT = bestT;
  return best;
}

/** Perk: on its first hit a projectile throws off extra ones, fanned around its line of flight. */
export function splitOff(ctx, p, target, x, y) {
  const n = p.split;
  p.split = 0;
  const base = Math.atan2(p.vy, p.vx);
  for (let i = 0; i < n; i++) {
    const angle = base + (n > 1 ? (i / (n - 1) - 0.5) * SPLIT_FAN : 0);
    addProjectile(ctx, {
      kind: p.kind, x, y, vx: Math.cos(angle) * p.speed, vy: Math.sin(angle) * p.speed, gravity: p.gravity,
      life: SPLIT_LIFE, size: p.size, damage: p.damage * T.splinter, crit: p.crit, knockback: p.knockback,
      element: p.element, power: p.power, chill: p.chill, barbs: p.barbs, cause: p.cause, hits: [target.id],
    });
  }
}

/** Off the ground, a shot makes for the nearest enemy, if there is one in reach. Otherwise it goes the way it bounced. */
function seekFrom(ctx, p) {
  let best = T.ricochet;
  for (const e of ctx.seen.enemies) {
    const dx = e.x - p.x;
    const dy = e.y - e.h / 2 - p.y;
    const d = Math.hypot(dx, dy);
    if (d >= best || d < 1 || (p.hits !== null && p.hits.includes(e.id))) continue;
    best = d;
    p.vx = (dx / d) * p.speed;
    p.vy = (dy / d) * p.speed;
  }
}

/** Powers callDown, critBlast and dartBurst: what a projectile's first hit, or its landing, sets off besides. */
export function setOff(ctx, p, x, y, target) {
  const { calls, critBlast } = p;
  if (calls) {
    p.calls = null;
    blastAt(ctx, x, y, calls.radius, p.damage * calls.mult, { element: ELEMENT.STORM, power: 1, knockback: 0, kind: 'lightning' });
  }
  if (critBlast && target && ctx.t >= ctx.remarkAt) { // by the clock, or the quickest weapon would have the most of it
    p.critBlast = null;
    ctx.remarkAt = ctx.t + critBlast.every;
    blastAt(ctx, x, y, critBlast.radius, p.damage * critBlast.mult, { element: p.element, power: p.power, knockback: p.knockback, kind: 'remark' });
  }
  if (p.darts && target) dartIn(ctx, p, x, y, target);
}

/** Power dartBurst: one more is in that one, and the nth goes off. */
function dartIn(ctx, p, x, y, target) {
  const { n, radius, mult } = p.darts;
  const had = ctx.darts.get(target.id);
  const now = had && ctx.t < had.till ? had.n + 1 : 1;
  ctx.darts.set(target.id, { n: now % n, till: ctx.t + T.barbs.time });
  if (now === n) blastAt(ctx, x, y, radius, blowOf(ctx.stats) * mult, { element: p.element, power: p.power, knockback: p.knockback, kind: 'remark' });
}

/** Another of the same after a burst, worth `mult` of it. */
const again = (ctx, p, x, y, vx, vy, mult, more) => addProjectile(ctx, {
  kind: p.kind, x, y, vx, vy, gravity: p.gravity, life: p.lifeMax, size: p.size, damage: p.damage * mult, crit: p.crit, knockback: p.knockback,
  blastRadius: p.blastRadius, element: p.element, power: p.power, chill: p.chill, barbs: p.barbs, cause: p.cause, lands: p.lands, ...more,
});

/** A primary has burst at (x, y), on `target` or on the ground: powers skips and hearsay carry it on from there. */
function burst(ctx, p, x, y, target) {
  explode(ctx, p, x, y);
  setOff(ctx, p, x, y, target);
  const { skips, hearsay } = p;
  if (skips && skips.n > 0) {
    again(ctx, p, x, y - 4, (p.vx < 0 ? -1 : 1) * SKIP.vx, -SKIP.vy, skips.mult, { skips: { ...skips, n: skips.n - 1 }, hits: target ? [target.id] : null });
  }
  if (hearsay && hearsay.n > 0 && target) {
    const told = [...(p.hits || []), target.id];
    let next = null;
    let best = hearsay.radius;
    for (const e of ctx.seen.enemies) {
      const d = Math.hypot(e.x - x, e.y - e.h / 2 - y);
      if (d < best && !told.includes(e.id)) { best = d; next = e; }
    }
    if (next) {
      const dx = (next.x - x) / best;
      const dy = (next.y - next.h / 2 - y) / best;
      again(ctx, p, x, y, dx * p.speed, dy * p.speed, hearsay.mult, { hearsay: { ...hearsay, n: hearsay.n - 1 }, hits: told });
    }
  }
}

/** What its trail leaves on the ground at, or under, where it is now. */
const leaveTrail = (ctx, p) => addPool(ctx, p.x, p.y, { duration: p.trail.duration, radius: p.trail.radius, dps: p.damage * p.trail.share, feeds: p.feeds }, p.element, p.power, p.kind);

/** A trail that is a line: it follows the projectile along the ground from just in front of the hero, the next patch as soon as there is room for one. All of it is one pool. */
function drawLine(ctx, p) {
  if (!p.line) {
    if (Math.abs(p.x - ctx.hero.x) >= p.trail.radius) p.line = leaveTrail(ctx, p);
    return;
  }
  const { x } = patchesOf(p.line).at(-1);
  const step = p.trail.radius * LINE_STEP;
  if (Math.abs(p.x - x) >= step) lengthenPool(ctx, p.line, x + Math.sign(p.x - x) * step, p.y);
}

/** The end of a projectile's flight: it leaves its trail, if it has one; and it hangs there (power lingers), turns back (perk returning), or is done. Returns whether there is more of it. */
function flightOver(ctx, p, afterHit) {
  if (p.trail) {
    if (!p.line) leaveTrail(ctx, p);
    p.trail = null;
  }
  if (p.lingers && !p.returning && p.hangT === 0) {
    p.hangT = p.lingers.time;
    p.tickT = p.lingers.every;
    p.vx = 0;
    p.vy = 0;
    return true;
  }
  if (!p.returns || p.returning) return false;
  turnBack(p, afterHit);
  return true;
}

/** Power lingers: spinning where its flight ended, it hits whatever touches it at every tick. */
function stepHanging(ctx, p) {
  p.hangT -= ctx.dt;
  p.tickT -= ctx.dt;
  if (p.tickT <= 1e-9) {
    p.tickT += p.lingers.every;
    eachTargetInCircle(ctx, p.x, p.y, p.size + HANG_REACH, (e) => {
      dealDamage(ctx, e, p.damage * p.lingers.mult, { element: p.element, power: p.power, chill: p.chill, barbs: p.barbs, crit: p.crit, cause: 'blast', fromX: p.x });
    });
  }
  if (p.hangT > 1e-9) return true;
  p.lingers = null;
  return flightOver(ctx, p, false);
}

/** Power orbitGold: one more coin goes round the hero; with as many as there may be, the oldest starts its time again. */
export function orbitCoin(ctx, power) {
  const coins = ctx.projectiles.filter((p) => p.orbit !== null);
  if (coins.length >= power.max) {
    coins.reduce((a, b) => (b.life < a.life ? b : a)).life = power.time;
    return;
  }
  const angle = coins.length > 0 ? coins[coins.length - 1].orbit + (Math.PI * 2) / power.max : 0;
  addProjectile(ctx, { kind: 'orbitgold', x: ctx.hero.x, y: ctx.hero.y, orbit: angle, reach: power.radius, life: power.time, size: ORBIT.size, damage: blowOf(ctx.stats) * power.mult, tickT: ORBIT.every });
}

/** again: the next time round. Whoever it has struck can be struck once more, and it is rolled anew whether that is a critical hit. */
function nextRound(ctx, p) {
  p.hits = null;
  if (!p.rolled) return;
  const { crit, damage } = roll(ctx, p.rolled);
  p.crit = crit;
  p.damage = damage * (p.returning ? p.better : 1);
  p.critBlast = crit ? ctx.stats.perks.critBlast : null;
}

function stepOrbit(ctx, p) {
  const h = ctx.hero;
  p.orbit += (p.turn || ORBIT.speed) * ctx.dt;
  p.x = h.x + Math.cos(p.orbit) * p.reach;
  p.y = h.y - h.h / 2 + Math.sin(p.orbit) * p.reach * (p.flat || ORBIT.flat);
  p.life -= ctx.dt;
  p.tickT -= ctx.dt;
  if (p.tickT <= 0) {
    p.tickT += p.every || ORBIT.every;
    nextRound(ctx, p);
  }
  eachTargetInCircle(ctx, p.x, p.y, p.size, (e) => {
    if (p.hits && p.hits.includes(e.id)) return;
    (p.hits ||= []).push(e.id);
    dealDamage(ctx, e, p.damage, { element: p.element, power: p.power, barbs: p.barbs, crit: p.crit, cause: 'hit', fromX: h.x, x: p.x, y: p.y });
  });
  if (p.whirls) { // nothing gets past it
    for (const s of ctx.shots) {
      if (s.deflected || Math.hypot(s.x - h.x, s.y - (h.y - h.h / 2)) > p.reach + s.size) continue;
      s.life = 0;
      emit(ctx, FX.DEFLECT, s.x, s.y, { kind: s.kind, hero: ctx.heroId });
    }
  }
  return p.life > 0 && !h.down;
}

/** Perk: turn a spent projectile round. After a hit it will not strike that target again; after its full range it strikes everything again. */
function turnBack(p, afterHit) {
  p.returning = true;
  p.damage *= p.better;
  p.life = RETURN_LIFE;
  p.gravity = 0;
  p.pierce = p.pierceMax;
  p.blastRadius = 0; // it bursts once
  if (!afterHit) p.hits = null;
}

/** The push a projectile gives what it hits: away, or, with a rope on it, in to about arm's length. */
export function pushOf(ctx, p, target) {
  if (!p.pull) return (p.vx >= 0 ? 1 : -1) * p.knockback;
  const gap = target.x - ctx.hero.x;
  return -Math.sign(gap) * Math.min(p.pull, Math.max(0, Math.abs(gap) - T.pull.stop) * T.pull.perPx);
}

function explode(ctx, p, x, y) {
  blastAt(ctx, x, y, p.blastRadius, p.damage, { element: p.element, power: p.power, knockback: p.knockback, stun: p.stun, pin: p.pin, chill: p.chill, barbs: p.barbs, crit: p.crit, kind: p.kind });
  if (p.pool) addPool(ctx, x, y, p.pool, p.element, p.power);
}

/** A trap goes off under whoever trod on it. With the trapDraws power everybody near comes along, and has the same. */
function snap(ctx, p, trod) {
  const { trapDraws } = ctx.stats.perks;
  const caught = [trod];
  if (trapDraws) eachTargetInCircle(ctx, p.x, p.y, trapDraws.radius, (e) => { if (e !== trod) caught.push(e); });
  for (const e of caught) {
    const off = p.x - e.x;
    dealDamage(ctx, e, p.damage, {
      cause: e === trod ? 'through' : 'blast', // nobody holds a shield under their feet
      pin: p.snare * (e.elite ? T.heavy.trapElite : 1), fromX: p.x, knockX: e === trod ? 0 : off * T.pull.perPx,
    });
  }
  emit(ctx, FX.EXPLODE, p.x, p.y - p.size, { r: trapDraws ? trapDraws.radius : 40, element: null, kind: p.kind, hero: ctx.heroId });
}

/** A placed charge: falls to rest, waits out its fuse, explodes; or, if it is a trap, waits for a foot. Returns false when it is done. */
function stepPlaced(ctx, p) {
  const dt = ctx.dt;
  if (p.gravity > 0) {
    const y0 = p.y;
    p.vy = Math.min(p.vy + p.gravity * dt, T.hero.maxFall);
    p.y += p.vy * dt;
    const rest = solidAt(ctx.level, p.x, p.y) || oneWayLanding(ctx.level, p.x, y0, p.x, p.y);
    if (rest) {
      p.y = rest.y0;
      p.vy = 0;
      p.gravity = 0;
    }
  }
  const { trapDraws } = ctx.stats.perks;
  if (p.tickT > 0) p.tickT -= dt;
  else if (p.snare > 0 && p.gravity <= 0) {
    const trod = ctx.seen.enemies.find((e) => e.type !== ENEMY.PILE && circleHitsFeetBox(p.x, p.y, T.heavy.trapReach, e.x, e.y, e.w, e.h));
    if (trod) {
      snap(ctx, p, trod);
      p.snaps += 1;
      if (!trapDraws || p.snaps >= trapDraws.times) return false;
      p.tickT = trapDraws.rest;
    }
  }
  p.fuse -= dt;
  if (p.fuse > 0) return true;
  if (p.snare > 0) return false; // nobody came
  explode(ctx, p, p.x, p.y - p.size);
  return false;
}

/** seek and again: out there on its own account until its time is up, whatever it runs into. */
const fends = (p) => p.seek > 0 && p.again > 0;

/** seek: turned a little towards whoever is nearest, or, if it fends for itself and there is nobody, back to the hero. */
function steer(ctx, p, dt) {
  let best = T.seek.range;
  let to = null;
  for (const e of ctx.seen.enemies) {
    if (e.type === ENEMY.PILE) continue;
    const d = Math.hypot(e.x - p.x, e.y - e.h / 2 - p.y) + (p.hits !== null && p.hits.includes(e.id) ? 200 : 0); // somebody else for a change, if there is anybody
    if (d < best) { best = d; to = e; }
  }
  if (!to && fends(p)) to = ctx.hero;
  if (!to) return;
  const now = Math.atan2(p.vy, p.vx);
  const off = Math.atan2(to.y - to.h / 2 - p.y, to.x - p.x) - now;
  const most = ((p.seek * Math.PI) / 180) * dt;
  const a = now + clamp(Math.atan2(Math.sin(off), Math.cos(off)), -most, most);
  p.vx = Math.cos(a) * p.speed;
  p.vy = Math.sin(a) * p.speed;
}

/** held: where the hand wants it, or as near as the string lets it get, at its own speed. */
function follow(ctx, p) {
  const h = ctx.hero;
  const cx = h.x;
  const cy = h.y - T.hero.muzzleY;
  const dx = ctx.aimX - cx;
  const dy = ctx.aimY - cy;
  const d = Math.hypot(dx, dy) || 1;
  const k = Math.min(1, weaponReach(ctx.stats.primary) / d);
  const gx = cx + dx * k - (dy / d) * p.slot * 34 - p.x;
  const gy = cy + dy * k + (dx / d) * p.slot * 34 - p.y;
  const far = Math.hypot(gx, gy);
  const v = Math.min(p.speed, far / ctx.dt);
  p.vx = far > 0.5 ? (gx / far) * v : 0;
  p.vy = far > 0.5 ? (gy / far) * v : 0;
}

/** hops: off to the nearest who has not had it yet. Returns whether there is anybody. */
function hopOn(ctx, p, x, y) {
  let best = T.hops.reach;
  let to = null;
  for (const e of ctx.seen.enemies) {
    const d = Math.hypot(e.x - x, e.y - e.h / 2 - y);
    if (d < best && e.type !== ENEMY.PILE && !p.hits.includes(e.id) && !walled(ctx, x, y, e.x, e.y - e.h / 2)) { best = d; to = e; }
  }
  if (!to) return false;
  p.hops -= 1;
  p.damage *= 1 + p.worsens;
  p.x = x;
  p.y = y;
  p.vx = ((to.x - x) / (best || 1)) * p.speed;
  p.vy = ((to.y - to.h / 2 - y) / (best || 1)) * p.speed;
  p.life = p.lifeMax;
  return true;
}

/** sentry: it stands there and shoots at whoever is nearest, every so often, until it goes out. */
function stepPost(ctx, p) {
  p.life -= ctx.dt;
  p.tickT -= ctx.dt * ctx.weapon.pace;
  if (p.life <= 0) return false;
  if (p.tickT > 0) return true;
  const spec = ctx.stats.primary;
  const y = p.y - p.size;
  let best = p.sentry.range;
  let to = null;
  for (const e of [...ctx.seen.enemies, ...ctx.seen.spawners]) {
    const d = Math.hypot(e.x - p.x, e.y - e.h / 2 - y);
    if (d < best && !e.dead && e.type !== ENEMY.PILE && !walled(ctx, p.x, y, e.x, e.y - e.h / 2)) { best = d; to = e; }
  }
  if (!to) return true;
  p.tickT = p.sentry.every;
  const { damage, crit, chill, power } = roll(ctx, {});
  const lead = best / POST_SHOT.speed;
  const a = Math.atan2(to.y - to.h / 2 - y, to.x + (to.vx || 0) * lead - p.x);
  addProjectile(ctx, {
    kind: 'glowworm', x: p.x, y, vx: Math.cos(a) * POST_SHOT.speed, vy: Math.sin(a) * POST_SHOT.speed, life: p.sentry.range / POST_SHOT.speed + 0.2, size: POST_SHOT.size,
    damage, crit, chill, barbs: spec.barbs, pierce: spec.pierce, knockback: spec.knockback, blastRadius: spec.blastRadius, element: p.element, power,
  });
  return true;
}

/** strew: it lies there until somebody treads on it, and whoever is on it has the handle in the face, shield or no shield. Then it is used up; with the staysPut power it is not. */
function stepStrewn(ctx, p) {
  p.life -= ctx.dt;
  p.tickT -= ctx.dt * ctx.weapon.pace;
  if (p.life <= 0) return false;
  if (p.tickT > 0) return true;
  const on = [];
  eachTargetInCircle(ctx, p.x, p.y, p.sentry.range, (e) => { if (e.type !== ENEMY.PILE) on.push(e); });
  for (const e of ctx.seen.enemies) if (e.def.flies && !on.includes(e) && e.y > p.y - HANDLE && e.y <= p.y && Math.abs(e.x - p.x) <= e.w / 2 + p.sentry.range) on.push(e);
  if (on.length === 0) return true;
  const { staysPut } = ctx.stats.perks;
  const dir = p.x < ctx.hero.x ? -1 : 1;
  const y = p.y - p.size;
  let damage = p.damage * (staysPut ? 1 + staysPut.more * Math.min(p.snaps, staysPut.most) : 1);
  p.hits = [];
  for (const [n, e] of on.slice(0, 1 + p.pierce).entries()) {
    p.hits.push(e.id);
    dealDamage(ctx, e, damage * reaching(n, p.own), {
      element: p.element, power: p.power, pin: p.pin, chill: p.chill, barbs: p.barbs, crit: p.crit, cause: 'through', knockX: pushOf(ctx, { ...p, vx: dir }, e), fromX: p.x,
    });
    damage *= 1 + p.worsens;
  }
  emit(ctx, FX.EXPLODE, p.x, y, { r: p.sentry.range, element: p.element, kind: p.kind, hero: ctx.heroId });
  if (p.blastRadius > 0) explode(ctx, p, p.x, y);
  setOff(ctx, p, p.x, y, on[0]);
  if (p.split > 0) splitOff(ctx, { ...p, vx: dir, vy: 0, gravity: 0 }, on[0], p.x, on[0].y - on[0].h / 2);
  if (!staysPut) {
    p.posted = false;
    p.sentry = null;
    return flightOver(ctx, p, true);
  }
  p.split = 0;
  p.snaps += 1;
  p.tickT = p.sentry.every;
  nextRound(ctx, p);
  return true;
}

/** roll: along the ground, quicker down a slope than up one, off whatever it is on and on below. Returns false when there is a wall in the way. */
function trundle(ctx, p, dt) {
  const { level } = ctx;
  const foot = p.y + p.size;
  const x = p.x + p.vx * dt;
  const wall = solidAt(level, x + (p.vx < 0 ? -0.7 : 0.7) * p.size, foot - ROLL.step - 1);
  if (wall && wall.slope === undefined) return false;
  p.x = x;
  if (!p.rolling) {
    p.vy += p.gravity * dt;
    const floor = surfaceBelow(level, x, foot);
    p.y = Math.min(p.y + p.vy * dt, floor - p.size);
    if (p.vy < 0 || p.y < floor - p.size) return true;
    p.rolling = true;
    p.vx = p.rolls * Math.max(Math.abs(p.vx), p.speed);
    p.vy = 0;
    return true;
  }
  const floor = surfaceBelow(level, x, foot - ROLL.step);
  if (floor < foot - ROLL.step - 2) return false; // the steep side of a bank
  if (floor > foot + ROLL.step) { // over the edge
    p.rolling = false;
    p.vy = 0;
    return true;
  }
  const v = Math.abs(p.vx);
  const falls = (floor - foot) / (v * dt);
  p.vx = p.rolls * clamp(Math.abs(falls) < 0.02 ? approach(v, p.speed, ROLL.settle * dt) : v + falls * ROLL.pull * dt, ROLL.least * p.speed, ROLL.most * p.speed);
  p.y = floor - p.size;
  return true;
}

/** Power snowballs: larger and harder, by a share of what it was at first, and still on the ground. The next one sets out as large (hero-attacks.js), until one has met nobody. */
export function grow(p) {
  const { more, wider } = p.snowballs;
  const was = p.size;
  p.damage *= (1 + more * (p.grown + 1)) / (1 + more * p.grown);
  p.size *= (1 + wider * (p.grown + 1)) / (1 + wider * p.grown);
  p.y -= p.size - was;
  p.grown += 1;
}

/** Off something solid, met from (x0, y0): the way it faces. Returns false if it was inside it all along. */
function glance(p, solid, x0, y0) {
  if (solid.slope !== undefined) { // off a slope: the way it faces
    const into = (2 * (p.vx * solid.slope - p.vy)) / (1 + solid.slope * solid.slope);
    p.vx -= into * solid.slope;
    p.vy += into;
  } else if (y0 <= solid.y0) p.vy = -Math.abs(p.vy);
  else if (y0 >= solid.y1) p.vy = Math.abs(p.vy);
  else if (x0 <= solid.x0) p.vx = -Math.abs(p.vx);
  else if (x0 >= solid.x1) p.vx = Math.abs(p.vx);
  else return false;
  return true;
}

/** ball: off whoever it has just hit at (x, y), with a hop, to come down by whoever booted it if they are near enough. */
function bounceOff(ctx, p, target, x, y) {
  const most = Math.abs(p.vx) * BOUND.off;
  p.x = x;
  p.y = y;
  p.vx = clamp(((ctx.hero.x - x) * p.gravity) / (2 * BOUND.hop), -most, most);
  p.vy = -BOUND.hop;
  p.hits = [target.id]; // not again, before it has been somewhere else
  p.pierce = p.pierceMax;
  p.blastRadius = 0;
  return p.life > 0;
}

function stepOne(ctx, p) {
  if (p.fuse >= 0) return stepPlaced(ctx, p);
  if (p.orbit !== null) return stepOrbit(ctx, p);
  if (p.hangT > 0) return stepHanging(ctx, p);
  if (p.posted) return p.strewn ? stepStrewn(ctx, p) : stepPost(ctx, p);
  if (p.again > 0) {
    p.againT -= ctx.dt * ctx.weapon.pace;
    if (p.againT <= 0) {
      p.againT += p.again;
      nextRound(ctx, p);
    }
  }
  if (p.held && !p.returning && !ctx.weapon.holding) turnBack(p, true);
  if (p.trail && p.trail.line) drawLine(ctx, p);
  const dt = ctx.dt * (p.counts && !p.held ? ctx.weapon.pace : 1); // the next has to wait for it, so it flies as fast as its owner attacks
  const x0 = p.x;
  const y0 = p.y;
  let stopped = false;
  if (p.returning) { // home on the hero's chest
    const h = ctx.hero;
    const dx = h.x - p.x;
    const dy = h.y - T.hero.muzzleY - p.y;
    const d = Math.hypot(dx, dy);
    if (d <= CATCH) return false;
    p.vx = (dx / d) * p.speed;
    p.vy = (dy / d) * p.speed;
  } else if (p.held) {
    follow(ctx, p);
  } else if (p.rolls) {
    stopped = !trundle(ctx, p, dt);
  } else {
    if (p.seek > 0) steer(ctx, p, dt);
    p.vy += p.gravity * dt;
  }
  if (!p.rolls || p.returning) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  p.life -= dt;
  p.size += p.grow * dt;

  // enemies, spawners and traps, nearest first
  for (let guard = 0; guard < 16 && (!p.sentry || p.strewn); guard++) {
    const target = firstHit(ctx, p, x0, y0);
    if (!target) break;
    const hx = x0 + (p.x - x0) * hitT;
    const hy = y0 + (p.y - y0) * hitT;
    p.sentry = null;
    if (p.blastRadius > 0) {
      burst(ctx, p, hx, hy, target);
      p.hits = [target.id];
      return p.bounds ? bounceOff(ctx, p, target, hx, hy) : flightOver(ctx, p, true);
    }
    const blocked = shieldBlocks(target, x0, p.cause);
    dealDamage(ctx, target, p.damage * reaching(p.pierceMax - p.pierce, p.own), {
      element: p.element, power: p.power, stun: p.stun, pin: p.pin, chill: p.chill, barbs: p.barbs, crit: p.crit, cause: p.cause,
      knockX: pushOf(ctx, p, target), fromX: x0, x: hx, y: hy, angle: Math.atan2(p.vy, p.vx), felled: p.felled,
    });
    if (p.hits === null) p.hits = [];
    p.hits.push(target.id);
    setOff(ctx, p, hx, hy, target);
    if (p.split > 0 && !blocked) splitOff(ctx, p, target, hx, hy);
    if (p.hops > 0 && !p.returning && hopOn(ctx, p, hx, hy)) return true;
    if (p.again > 0) continue;
    if (p.pierce <= 0 || blocked) return p.bounds && !p.returning ? bounceOff(ctx, p, target, hx, hy) : flightOver(ctx, p, true);
    p.pierce -= 1;
    p.damage *= 1 + p.worsens;
    if (p.snowballs && p.grown < p.snowballs.most) { grow(p); ctx.weapon.grown = Math.max(ctx.weapon.grown, p.grown); }
  }

  // the level: solid ground and platforms; lobbed things also come down on one-way platforms
  const level = ctx.level;
  if (stopped) return flightOver(ctx, p, false);
  if (!p.returning && !p.rolls) {
    let solid = solidAt(level, p.x, p.y);
    if (!solid && Math.abs(p.x - x0) + Math.abs(p.y - y0) > 14) solid = solidAt(level, (x0 + p.x) / 2, (y0 + p.y) / 2);
    if (!solid && p.lands) solid = oneWayLanding(level, x0, y0, p.x, p.y);
    if (solid) {
      const fromAbove = y0 <= solid.y0 || solid.slope !== undefined;
      if (p.held) { // on a string: it stops there
        p.x = x0;
        p.y = y0;
        return true;
      }
      if (p.sentry) {
        if (!fromAbove) { // down the side of whatever it was
          p.x = x0;
          p.y = y0;
          p.vx = 0;
          p.vy = Math.max(0, p.vy);
          return true;
        }
        p.y = solid.y0;
        p.vx = 0;
        p.vy = 0;
        p.posted = true;
        p.life = p.sentry.life;
        p.tickT = 0.25;
        return true;
      }
      if (p.blastRadius > 0) {
        if (fromAbove) burst(ctx, p, p.x, solid.y0, null);
        else burst(ctx, p, x0, y0, null);
      }
      setOff(ctx, p, x0, y0, null);
      if (p.bounds) p.blastRadius = 0; // it bursts once, and goes on
      else if (p.trail && p.trail.line && (fromAbove || (p.vy >= 0 && y0 - solid.y0 <= ROLL.step)) && p.ricochet <= 0) { // down on the ground, and on along it, for the rest of the line
        p.y = solid.y0 - 1;
        p.vx = Math.sign(p.vx || ctx.hero.facing) * p.speed;
        p.vy = 0;
        return p.life > 0 || flightOver(ctx, p, false);
      } else if (p.blastRadius > 0 || (p.ricochet <= 0 && !fends(p))) {
        p.x = x0;
        p.y = y0;
        return flightOver(ctx, p, false);
      }
      if (!glance(p, solid, x0, y0)) return false;
      p.x = x0;
      p.y = y0;
      if (p.bounds) {
        if (fromAbove) p.vy = Math.min(p.vy * BOUND.up, -BOUND.least);
        else p.vx *= BOUND.off;
        p.hits = null;
      } else {
        if (!fends(p)) p.ricochet -= 1;
        seekFrom(ctx, p);
      }
    }
  }

  if (p.life <= 0 && !flightOver(ctx, p, false)) return false;
  return p.x > -80 && p.x < level.width + 80 && p.y > -3000;
}

/** Advance every projectile of this hero one tick. */
export function stepProjectiles(ctx) {
  const list = ctx.projectiles;
  let kept = 0;
  for (let i = 0; i < list.length; i++) {
    const p = list[i];
    if (stepOne(ctx, p)) {
      const n = p.net;
      n.x = p.x;
      n.y = p.y;
      n.vx = p.vx;
      n.vy = p.vy;
      n.size = p.size;
      list[kept++] = p;
    } else if (p.snowballs && p.hits === null) ctx.weapon.grown = 0; // it met nobody at all
  }
  list.length = kept;
}
