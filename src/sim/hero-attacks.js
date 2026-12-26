// The primary weapon, driven entirely by its WeaponSpec, and the shove.

import { ELEMENT, ENEMY, FX } from '../shared/contracts.js';
import { TUNING } from '../data/tuning.js';
import { emit } from './fx.js';
import { bounce } from './hero-body.js';
import { blastAt, dealDamage, eachTargetInCircle } from './hero-damage.js';
import { addPool } from './pools.js';
import { addProjectile } from './projectiles.js';

const T = TUNING;
const DEG = Math.PI / 180;
const EPS = 1e-9;
const MUZZLE = 18; // px from the chest to the muzzle flash
const SCATTER = 0.04; // random scatter of a fanned shot, as a share of its spread
const PIERCE_ALL = 999;

/** Fresh weapon state for a hero. */
export function createWeapon() {
  return { cd: 0, charge: 0, charging: false, burstLeft: 0, burstT: 0, shots: 0, firing: false };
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

/**
 * One primary projectile along `angle` (radians). `charge` is 0..1 for charge weapons; `blast` is the
 * nthShotBlast perk when this shot is the nth, `calls` the callDown power likewise; `mult` a multiplier on its damage.
 * @returns {Object} the projectile
 */
export function spawnPrimary(ctx, x, y, angle, { charge = 0, blast = null, calls = null, mult = 1 } = {}) {
  const stats = ctx.stats;
  const spec = stats.primary;
  const perks = stats.perks;
  const crit = ctx.rng.next() < stats.critChance;
  const damage = spec.damage * (1 + (spec.chargeMult - 1) * charge) * (crit ? stats.critMult : 1) * (blast ? blast.mult : 1) * mult;
  let pierce = spec.pierce + (charge >= 1 ? 3 : 0);
  if (crit && perks.critPierce) pierce = PIERCE_ALL;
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
    chill: spec.chill,
    worsens: perks.pierceGrowth,
    element: spec.element,
    power: spec.elementPower,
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

/** How much faster the hero attacks right now: whoever is near to help, the lowHealthFrenzy perk under its health threshold, and the floatHaste power. */
export function attackHaste(ctx) {
  const frenzy = ctx.stats.perks.lowHealthFrenzy;
  const h = ctx.hero;
  return ctx.help.haste * (frenzy && h.hp < h.maxHp * frenzy.below ? 1 + frenzy.haste : 1) * (h.gliding ? 1 + ctx.stats.perks.floatHaste : 1);
}

/** Perk dodgeBurst: a ring of primary projectiles around the hero. */
export function fireRing(ctx, count) {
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
    damage: ctx.stats.primary.damage * mult * slamPower(ctx.stats), pierce: PIERCE_ALL, knockback: W.knockback, cause: 'hit',
  });
}

/** What the hero's moves did to anybody this tick: a dive that landed, an updraft's gust, fire under an air jump, heads come down on. */
export function stepMoves(ctx) {
  const h = ctx.hero;
  const { stats } = ctx;
  if (ctx.dived) {
    blastAt(ctx, h.x, h.y - 10, T.dive.radius, stats.primary.damage * T.dive.damageMult * slamPower(stats), { knockback: T.dive.knockback, kind: 'dive' });
  }
  if (ctx.updraft) {
    eachTargetInCircle(ctx, h.x, h.y, T.updraft.radius, (e) => {
      dealDamage(ctx, e, stats.shoveDamage, { knockX: (e.x >= h.x ? 1 : -1) * T.updraft.knockback, cause: 'shove', fromX: h.x });
    });
  }
  const fire = stats.perks.jumpFire;
  if (fire && ctx.airJumped) addPool(ctx, h.x, h.y, { radius: fire.radius, duration: fire.duration, dps: stats.primary.damage * fire.mult }, ELEMENT.FIRE, 1);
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
  dealDamage(ctx, under, stats.primary.damage * T.stomp.damageMult * slamPower(stats) * more, { cause: 'shove', pin: T.stomp.pin, fromX: h.x });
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
    blastAt(ctx, h.x, h.y - h.h / 2, clap.radius, stats.primary.damage * clap.mult, {
      element: ELEMENT.STORM, power: 1, stun: clap.stun, knockback: T.shockwave.knockback, kind: 'thunderclap',
    });
  }
}
