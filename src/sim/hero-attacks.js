// The primary weapon, driven entirely by its WeaponSpec, and the shove.

import { ELEMENT, ENEMY, FX } from '../shared/contracts.js';
import { TUNING } from '../data/tuning.js';
import { emit } from './fx.js';
import { clamp, weaponReach } from '../shared/math.js';
import { segmentBoxEntry } from './level.js';
import { bounce } from './hero-body.js';
import { blastAt, blowOf, dealDamage, eachTargetInCircle, eachTargetInCone } from './hero-damage.js';
import { addPool } from './pools.js';
import { addProjectile, pushOf, setOff, splitOff } from './projectiles.js';

const T = TUNING;
const DEG = Math.PI / 180;
const EPS = 1e-9;
const MUZZLE = 18; // px from the chest to the muzzle flash
const SCATTER = 0.04; // random scatter of a fanned shot, as a share of its spread
const PIERCE_ALL = 999;
const SPLINTER = { speed: 1000, size: 4 }; // what the splitOnHit perk throws off the first thing a swing strikes
const LEFT_SPINNING = 20; // px: the size of what the lingers power leaves in the air after a swing

/** Fresh weapon state for a hero. */
export function createWeapon() {
  return { cd: 0, charge: 0, charging: false, burstLeft: 0, burstT: 0, shots: 0, firing: false, back: null };
}

/**
 * Launch velocity for something thrown from (x0, y0) to land at (tx, ty): the low arc if the point is in
 * reach, otherwise 45 degrees toward it.
 */
export function lobVelocity(x0, y0, tx, ty, speed, gravity) {
  const dx = tx - x0;
  const up = y0 - ty;
  const adx = Math.abs(dx);
  const v2 = speed * speed;
  const disc = v2 * v2 - gravity * (gravity * adx * adx + 2 * up * v2);
  let angle;
  if (adx < 1) angle = Math.PI / 2;
  else if (disc < 0) angle = Math.PI / 4;
  else angle = Math.atan2(v2 - Math.sqrt(disc), gravity * adx);
  const dir = dx >= 0 ? 1 : -1;
  return { vx: Math.cos(angle) * speed * dir, vy: -Math.sin(angle) * speed };
}

/** Where the muzzle flash shows, along the aim. */
export function muzzle(hero) {
  return { x: hero.x + Math.cos(hero.aim) * MUZZLE, y: hero.y - T.hero.muzzleY + Math.sin(hero.aim) * MUZZLE };
}

/**
 * Where projectiles start: the middle of the chest, not the muzzle, so that an enemy standing right on top
 * of the hero is still hit.
 */
export function chest(hero) {
  return { x: hero.x, y: hero.y - T.hero.muzzleY };
}

/** What one shot or swing of the primary is worth: the roll for a critical hit, and everything that hangs on it. */
function roll(ctx, { charge = 0, blast = null, mult = 1 }) {
  const { stats } = ctx;
  const { primary: spec, perks } = stats;
  const crit = ctx.rng.next() < stats.critChance;
  const plain = spec.damage * (1 + (spec.chargeMult - 1) * charge) * (blast ? blast.mult : 1) * mult;
  const weight = clamp(plain / blowOf(stats), ...T.chillWeight);
  return {
    crit,
    damage: plain * (crit ? stats.critMult : 1),
    pierce: crit && perks.critPierce ? PIERCE_ALL : spec.pierce + (charge >= 1 ? 3 : 0),
    chill: spec.chill * weight,
    power: spec.elementPower * (spec.element === ELEMENT.FROST ? weight : 1),
  };
}

/**
 * One primary projectile along `angle` (radians). `charge` is 0..1 for charge weapons; `blast` is the
 * nthShotBlast perk when this shot is the nth, `calls` the callDown power likewise; `mult` a multiplier on its damage.
 * @returns {Object} the projectile
 */
export function spawnPrimary(ctx, x, y, angle, { charge = 0, blast = null, calls = null, mult = 1 } = {}) {
  const { primary: spec, perks } = ctx.stats;
  const { crit, damage, pierce, chill, power } = roll(ctx, { charge, blast, mult });
  const wide = 1 + T.chargeWiden * charge;
  return addProjectile(ctx, {
    kind: spec.id,
    x, y,
    vx: Math.cos(angle) * spec.speed,
    vy: Math.sin(angle) * spec.speed,
    gravity: spec.path === 'straight' ? 0 : spec.gravity,
    life: spec.life,
    size: spec.size,
    grow: (spec.grow || 0) * wide,
    damage,
    crit,
    pierce,
    ricochet: spec.ricochet,
    knockback: perks.drawsIn ? -2 * spec.knockback : spec.knockback,
    blastRadius: Math.max(blast ? blast.radius : 0, spec.blastRadius * wide) * (perks.drawsIn ? perks.drawsIn.reach : 1),
    pull: spec.pull,
    pin: spec.pin,
    chill,
    barbs: spec.barbs || 0,
    trail: spec.trail || null,
    worsens: perks.pierceGrowth,
    element: spec.element,
    power,
    lands: spec.path === 'lob',
    cause: 'hit',
    split: perks.splitOnHit,
    returns: perks.returning,
    calls,
    critBlast: crit ? perks.critBlast : null,
    skips: perks.skips,
    hearsay: perks.hearsay,
    lingers: perks.lingers,
  });
}

/** Whoever is in front with no wall between, as [distance, target], the nearest first; bones on the ground come after anybody still up. */
function inFront(ctx, reach, arc) {
  const from = chest(ctx.hero);
  const found = [];
  eachTargetInCone(ctx, from.x, from.y, ctx.hero.aim, (arc / 2) * DEG, reach, T.swing.near, (e, d) => {
    if (ctx.level.solids.some((s) => segmentBoxEntry(from.x, from.y, e.x, e.y - e.h / 2, s.x0, s.y0, s.x1, s.y1) >= 0)) return;
    found.push([e.type === ENEMY.PILE ? d + reach : d, e]);
  });
  return found.sort((a, b) => a[0] - b[0]);
}

/**
 * A blow at whoever is in front: what a weapon of path 'swing' does instead of shooting, and one that chops when somebody is
 * close. It lands at once. Everything that can be said of a projectile holds for it as near as makes sense.
 * @param {number} arc  degrees
 * @param {{charge?:number, blast?:Object, mult?:number, back?:boolean, all?:boolean}} [o]  back: this is one coming back; all: it strikes everybody, however many
 */
function swing(ctx, reach, arc, { charge = 0, blast = null, mult = 1, back = false, all = false } = {}) {
  const h = ctx.hero;
  const { primary: spec, perks } = ctx.stats;
  const hit = roll(ctx, { charge, blast, mult: mult * (1 + (Math.max(1, spec.count) - 1) * T.swing.extra) });
  const shared = { kind: spec.id, element: spec.element, power: hit.power, chill: hit.chill, crit: hit.crit, cause: 'hit', knockback: spec.knockback };
  const struck = inFront(ctx, reach, arc).slice(0, all ? undefined : 1 + hit.pierce).map(([, e]) => e);
  let { damage } = hit;
  for (const e of struck) {
    dealDamage(ctx, e, damage, {
      ...shared, pin: spec.pin, barbs: spec.barbs, fromX: h.x, knockX: pushOf(ctx, { vx: e.x - h.x, pull: spec.pull, knockback: spec.knockback }, e),
    });
    damage *= 1 + perks.pierceGrowth;
  }
  for (const s of ctx.shots) { // arrows are knocked out of the air, though not back where they came from
    const dx = s.x - h.x;
    const dy = s.y - (h.y - T.hero.muzzleY);
    if (s.deflected || Math.hypot(dx, dy) > reach + s.size || Math.cos(Math.atan2(dy, dx) - h.aim) < Math.cos((arc / 2) * DEG)) continue;
    s.life = 0;
    emit(ctx, FX.DEFLECT, s.x, s.y, { kind: s.kind, hero: ctx.heroId });
  }
  const [first] = struck;
  if (first) {
    const x = first.x;
    const y = clamp(h.y - T.hero.muzzleY, first.y - first.h, first.y);
    const wide = Math.max(blast ? blast.radius : 0, spec.blastRadius * (1 + T.chargeWiden * charge));
    if (wide > 0) blastAt(ctx, x, y, wide, hit.damage, { ...shared, pin: spec.pin, spared: struck.map((e) => e.id) });
    setOff(ctx, { ...shared, damage: hit.damage, calls: null, critBlast: hit.crit ? perks.critBlast : null }, x, y, first);
    if (perks.splitOnHit > 0) splitOff(ctx, { ...shared, damage: hit.damage, split: perks.splitOnHit, vx: Math.cos(h.aim), vy: Math.sin(h.aim), speed: SPLINTER.speed, size: SPLINTER.size, gravity: 0 }, first, x, y);
  }
  if (!back) {
    if (perks.returning) ctx.weapon.back = { t: T.swing.backAfter, reach, arc, charge };
    if (perks.lingers) {
      const from = chest(h);
      addProjectile(ctx, {
        ...shared, x: from.x + Math.cos(h.aim) * reach, y: from.y + Math.sin(h.aim) * reach, damage: hit.damage, size: LEFT_SPINNING,
        lingers: perks.lingers, hangT: perks.lingers.time, tickT: perks.lingers.every,
      });
    }
  }
  const flash = muzzle(h);
  emit(ctx, FX.SHOT, flash.x, flash.y, { kind: spec.id, element: spec.element, r: reach, arc, hero: ctx.heroId });
}

/** How much faster the hero attacks right now: whoever is near to help, the lowHealthFrenzy perk under its health threshold, and the floatHaste power. */
export function attackHaste(ctx) {
  const frenzy = ctx.stats.perks.lowHealthFrenzy;
  const h = ctx.hero;
  return ctx.help.haste * (frenzy && h.hp < h.maxHp * frenzy.below ? 1 + frenzy.haste : 1) * (h.gliding ? 1 + ctx.stats.perks.floatHaste : 1);
}

/** Perk dodgeBurst: a ring of primary projectiles around the hero, or one swing all the way round. */
export function fireRing(ctx, count) {
  if (ctx.stats.primary.path === 'swing') {
    swing(ctx, weaponReach(ctx.stats.primary), 360, { back: true, all: true });
    return;
  }
  const from = chest(ctx.hero);
  for (let i = 0; i < count; i++) spawnPrimary(ctx, from.x, from.y, (i / count) * Math.PI * 2);
  emit(ctx, FX.SHOT, from.x, from.y, { kind: ctx.stats.primary.id, element: ctx.stats.primary.element, hero: ctx.heroId });
}

/** HeroStats.slamPower: the multiplier on slam and shockwave damage. Older fixtures leave it out: that means 1. */
export function slamPower(stats) {
  return stats.slamPower === undefined ? 1 : stats.slamPower;
}

/** Perks shockwave and slamWave: a wave that runs along the ground from the hero's feet and hits everything it passes. */
export function sendWave(ctx, dir, mult = T.shockwave.damageMult) {
  const h = ctx.hero;
  const W = T.shockwave;
  addProjectile(ctx, {
    kind: 'wave', x: h.x, y: h.y - W.height / 2, vx: dir * W.speed, vy: 0, life: W.life, size: W.height / 2,
    damage: blowOf(ctx.stats) * mult * slamPower(ctx.stats), pierce: PIERCE_ALL, knockback: W.knockback, cause: 'hit',
  });
}

/** What the hero's moves did to anybody this tick: a dive that landed, an updraft's gust, fire under an air jump, heads come down on. */
export function stepMoves(ctx) {
  const h = ctx.hero;
  const { stats } = ctx;
  if (ctx.dived) {
    blastAt(ctx, h.x, h.y - 10, T.dive.radius, blowOf(stats) * T.dive.damageMult * slamPower(stats), { knockback: T.dive.knockback, kind: 'dive' });
  }
  if (ctx.updraft) {
    eachTargetInCircle(ctx, h.x, h.y, T.updraft.radius, (e) => {
      dealDamage(ctx, e, stats.shoveDamage, { knockX: (e.x >= h.x ? 1 : -1) * T.updraft.knockback, cause: 'shove', fromX: h.x });
    });
  }
  const fire = stats.perks.jumpFire;
  if (fire && ctx.airJumped) addPool(ctx, h.x, h.y, { radius: fire.radius, duration: fire.duration, dps: blowOf(stats) * fire.mult }, ELEMENT.FIRE, 1);
  if (h.onGround) h.stomps = 0;
  if (stats.groundMove === 'stomp' && h.vy > 0 && !h.onGround && !h.down && !ctx.over) stomp(ctx);
}

/** Come down on a head: whoever it belongs to is hurt and dazed, shield or no shield, and the hero goes back up. */
function stomp(ctx) {
  const h = ctx.hero;
  const { stats } = ctx;
  const under = ctx.seen.enemies.find((e) => e.type !== ENEMY.PILE && h.fromY <= e.y - e.h && h.y >= e.y - e.h && Math.abs(e.x - h.x) <= (e.w + h.w) / 2);
  if (!under) return;
  h.y = under.y - under.h;
  h.invulnT = Math.max(h.invulnT, T.stomp.immune);
  bounce(ctx, stats.jumpSpeed * T.stomp.bounce);
  emit(ctx, FX.JUMP, h.x, h.y, { kind: 'stomp', hero: ctx.heroId });
  const chain = stats.perks.stompChain;
  const more = chain ? 1 + chain.more * Math.min(chain.max, h.stomps) : 1;
  h.stomps += 1;
  dealDamage(ctx, under, blowOf(stats) * T.stomp.damageMult * slamPower(stats) * more, { cause: 'shove', pin: T.stomp.pin, fromX: h.x });
}

function shoot(ctx, charge) {
  const h = ctx.hero;
  const spec = ctx.stats.primary;
  const w = ctx.weapon;
  w.shots += 1;
  const { nthShotBlast, callDown, nthShotFan } = ctx.stats.perks;
  const due = (perk) => (perk && w.shots % perk.n === 0 ? perk : null); // the perks that wait for every nth shot
  const blast = due(nthShotBlast);
  const calls = due(callDown);
  const fan = due(nthShotFan);
  if (spec.path === 'swing') {
    swing(ctx, weaponReach(spec), spec.spread, { charge, blast });
    return;
  }
  if (spec.chop > 0 && inFront(ctx, spec.chop, T.swing.chopArc).length > 0) {
    swing(ctx, spec.chop, T.swing.chopArc, { charge, blast });
    return;
  }
  const from = chest(h);
  let aim = h.aim;
  if (spec.path === 'lob') {
    const v = lobVelocity(from.x, from.y, ctx.aimX, ctx.aimY, spec.speed, spec.gravity);
    aim = Math.atan2(v.vy, v.vx);
  }
  const count = Math.max(1, spec.count) + (fan ? fan.more : 0);
  const spread = fan ? Math.max(spec.spread, fan.spread) : spec.spread;
  for (let i = 0; i < count; i++) {
    const offset = count > 1
      ? (i / (count - 1) - 0.5) * spread + ctx.rng.range(-1, 1) * spread * SCATTER
      : ctx.rng.range(-0.5, 0.5) * spread;
    spawnPrimary(ctx, from.x, from.y, aim + offset * DEG, { charge, blast, calls: i === 0 ? calls : null });
  }
  const flash = muzzle(h);
  emit(ctx, FX.SHOT, flash.x, flash.y, { kind: spec.id, element: spec.element, hero: ctx.heroId });
}

/**
 * Advance the primary weapon one tick.
 * auto: fires every `interval` while held. charge: hold up to chargeTime, release to fire.
 * burst: burstCount shots burstGap apart, then `interval`.
 */
export function stepPrimary(ctx, input) {
  const w = ctx.weapon;
  const spec = ctx.stats.primary;
  const h = ctx.hero;
  const step = ctx.dt * attackHaste(ctx);
  const can = !h.down && !ctx.over && (ctx.stats.attackWhileDodging || h.move === null);
  const fire = input.fire && can;
  if (w.cd > 0) w.cd -= step;
  w.firing = false;
  if (w.back) { // perk returning: the last swing on its way back
    w.back.t -= step;
    if (w.back.t <= EPS) {
      const { reach, arc, charge } = w.back;
      w.back = null;
      if (can) swing(ctx, reach, arc, { charge, mult: T.swing.back, back: true });
    }
  }

  if (spec.mode === 'charge') {
    if (fire && w.cd <= EPS) {
      w.charging = true;
      w.firing = true;
      w.charge = Math.min(1, w.charge + step / spec.chargeTime);
    } else if (w.charging) {
      if (can) shoot(ctx, w.charge);
      w.charging = false;
      w.charge = 0;
      w.cd = spec.interval;
    }
  } else if (spec.mode === 'burst') {
    if (w.burstLeft > 0) {
      w.firing = true;
      w.burstT -= step;
      if (w.burstT <= EPS) {
        if (can) shoot(ctx, 0);
        w.burstLeft -= 1;
        if (w.burstLeft > 0) w.burstT += spec.burstGap;
        else w.cd = spec.interval;
      }
    } else if (fire && w.cd <= EPS) {
      shoot(ctx, 0);
      w.firing = true;
      w.burstLeft = spec.burstCount - 1;
      w.burstT = spec.burstGap;
      if (w.burstLeft <= 0) w.cd = spec.interval;
    }
  } else if (fire) {
    w.firing = true;
    if (w.cd <= EPS) {
      shoot(ctx, 0);
      w.cd += spec.interval;
    }
  }
  if (!fire && w.cd < 0) w.cd = 0; // no banked shots
}

/** Raise or lower the shield: it is up while the hero is not attacking (or, with the shieldWall perk, whatever they do). */
export function stepShield(ctx) {
  const { stats, hero: h } = ctx;
  if (ctx.weapon.firing) ctx.attackedAt = ctx.t;
  ctx.shieldUp = stats.shield !== null && !h.down && h.move === null
    && (stats.perks.shieldWall || ctx.t - ctx.attackedAt >= T.shield.raise);
}

/** Is a hostile shot at the hero stopped by the shield? It is when it comes at the front, not too steeply. */
export function shieldStops(ctx, shot) {
  return ctx.shieldUp && shot.vx * ctx.hero.facing < 0
    && Math.atan2(Math.abs(shot.vy), Math.abs(shot.vx)) <= ctx.stats.shield.arc * DEG;
}

/** Power riposte: what the shield has just stopped is answered, the way it came. */
export function answerShot(ctx, shot) {
  const { riposte } = ctx.stats.perks;
  if (!riposte) return;
  spawnPrimary(ctx, shot.x, shot.y, Math.atan2(-shot.vy, -shot.vx), { mult: riposte.mult });
  emit(ctx, FX.SHOT, shot.x, shot.y, { kind: ctx.stats.primary.id, element: ctx.stats.primary.element, hero: ctx.heroId });
}

/** Turn a hostile shot around: from now on it hurts enemies, not the hero. */
export function deflectShot(ctx, shot) {
  shot.deflected = true;
  shot.vx *= -T.shove.deflectSpeed;
  shot.vy *= -T.shove.deflectSpeed;
  shot.life = Math.max(shot.life, 1.5);
  emit(ctx, FX.DEFLECT, shot.x, shot.y, { kind: shot.kind, hero: ctx.heroId });
}

/** The shove: knocks back and lightly damages what is in reach, and bats hostile shots away. */
export function stepShove(ctx, input) {
  const h = ctx.hero;
  ctx.shoveCd = Math.max(0, ctx.shoveCd - ctx.dt);
  if (!input.shove || ctx.prevInput.shove || ctx.shoveCd > 0 || h.down || ctx.over) return;
  ctx.shoveCd = T.shove.cooldown;
  const dir = h.facing;
  const x0 = dir > 0 ? h.x - T.shove.back : h.x - T.shove.reach;
  const x1 = dir > 0 ? h.x + T.shove.reach : h.x + T.shove.back;
  const top = h.y - h.h - 20;
  const bottom = h.y + 12;
  const stats = ctx.stats;
  const enemies = ctx.seen.enemies;
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (e.x + e.w / 2 < x0 || e.x - e.w / 2 > x1 || e.y - e.h > bottom || e.y < top) continue;
    dealDamage(ctx, e, stats.shoveDamage, { knockX: dir * stats.shoveKnockback, cause: 'shove', fromX: h.x });
  }
  for (const shot of ctx.shots) {
    if (shot.deflected) continue;
    const pad = shot.size + 10;
    if (shot.x < x0 - pad || shot.x > x1 + pad || shot.y < top - pad || shot.y > bottom + pad) continue;
    deflectShot(ctx, shot);
  }
  emit(ctx, FX.SHOVE, h.x + dir * 30, h.y - h.h / 2, { hero: ctx.heroId });
  if (stats.perks.shockwave) sendWave(ctx, dir);
  const clap = stats.perks.thunderclap;
  if (clap && ctx.t >= ctx.clapAt) {
    ctx.clapAt = ctx.t + clap.every;
    blastAt(ctx, h.x, h.y - h.h / 2, clap.radius, blowOf(stats) * clap.mult, {
      element: ELEMENT.STORM, power: 1, stun: clap.stun, knockback: T.shockwave.knockback, kind: 'thunderclap',
    });
  }
}
