// One hero's body: running, jumping, the ground and air moves, health, going down and second winds.
// Everything works on the hero-side context `ctx` (see hero-side.js).

import { FX } from '../shared/contracts.js';
import { approach, clamp } from '../shared/math.js';
import { TUNING } from '../data/tuning.js';
import { moveBody, standY } from './level.js';
import { emit } from './fx.js';
import { fervorHit } from './fervor.js';

const T = TUNING;

/**
 * A hero standing at the mission start.
 * @param {import('../shared/contracts.js').HeroStats} stats
 * @param {import('../shared/contracts.js').MissionDef} mission
 * @param {import('./level.js').Level} level
 */
export function createHero(stats, mission, level) {
  return {
    x: mission.start.x, y: standY(level, mission.start.x), vx: 0, vy: 0, w: T.hero.w, h: T.hero.h,
    onGround: true, onOneWay: false, hitWall: 0, dropT: 0,
    facing: 1, aim: 0,
    hp: stats.maxHealth, maxHp: stats.maxHealth,
    coyoteT: 0, jumpBufT: 0, airJumpsLeft: stats.airJumps, cutOk: false, airT: 0,
    move: null, // a dash, slide or air dash in progress: { kind, t, time, dir, speed }
    dodgeCd: 0, airDashUsed: false, slamming: false, gliding: false,
    invulnT: 0, down: false, downT: 0, out: false, secondWinds: T.secondWind.count,
    anim: 'idle', animT: 0,
  };
}

/** Height of the box hostile shots are tested against: low while sliding. */
export function hitHeight(hero) {
  return hero.move && hero.move.kind === 'slide' ? T.hero.lowH : hero.h;
}

/** True while a dash, slide or air dash is under way. */
export function isDodging(hero) {
  return hero.move !== null;
}

function startDodge(ctx, input) {
  const h = ctx.hero;
  const stats = ctx.stats;
  const dir = input.moveX > 0.2 ? 1 : input.moveX < -0.2 ? -1 : h.facing;
  if (h.onGround) {
    if (stats.groundMove === 'slide') {
      h.move = { kind: 'slide', t: 0, time: T.slide.time, dir, speed: T.slide.distance / T.slide.time };
    } else {
      h.move = { kind: 'dash', t: 0, time: T.dodge.time, dir, speed: T.dodge.distance / T.dodge.time };
      h.invulnT = Math.max(h.invulnT, T.dodge.immune);
    }
  } else if (stats.airMove === 'airDash' && !h.airDashUsed) {
    h.move = { kind: 'airDash', t: 0, time: T.dodge.time, dir, speed: T.dodge.distance / T.dodge.time };
    h.airDashUsed = true;
    h.invulnT = Math.max(h.invulnT, T.dodge.immune);
  } else {
    return;
  }
  h.slamming = false;
  h.dodgeCd = stats.dodgeCooldown;
  ctx.dodged = true; // read by the weapons step (dodge burst), cleared there
  emit(ctx, FX.DODGE, h.x, h.y, { kind: h.move.kind, hero: ctx.heroId });
}

function jump(ctx, speed) {
  const h = ctx.hero;
  h.vy = -speed;
  h.jumpBufT = 0;
  h.cutOk = true;
  h.onGround = false;
  if (h.move) {
    h.vx = clamp(h.vx, -ctx.stats.moveSpeed * 1.25, ctx.stats.moveSpeed * 1.25);
    h.move = null;
  }
  emit(ctx, FX.JUMP, h.x, h.y, { hero: ctx.heroId });
}

function setAnim(h, dt) {
  let anim;
  if (h.down) anim = 'down';
  else if (h.slamming) anim = 'slam';
  else if (h.move) anim = h.move.kind === 'slide' ? 'slide' : 'dodge';
  else if (h.gliding) anim = 'glide';
  else if (!h.onGround) anim = h.vy < 0 ? 'jump' : 'fall';
  else if (Math.abs(h.vx) > 20) anim = 'run';
  else anim = 'idle';
  if (anim === h.anim) h.animT += dt;
  else { h.anim = anim; h.animT = 0; }
}

function stepDown(ctx) {
  const h = ctx.hero;
  const dt = ctx.dt;
  h.downT += dt;
  h.vx = approach(h.vx, 0, T.hero.accelGround * dt);
  h.vy = Math.min(h.vy + T.gravity * dt, T.hero.maxFall);
  moveBody(ctx.level, h, dt, ctx.walls);
  if (!h.out && h.downT >= T.secondWind.delay) {
    h.secondWinds -= 1;
    h.down = false;
    h.hp = h.maxHp * T.secondWind.healthPct;
    h.invulnT = T.secondWind.immune;
    emit(ctx, FX.REVIVE, h.x, h.y, { hero: ctx.heroId, value: h.hp });
  }
}

/**
 * Advance the hero's body one tick from its input. Sets ctx.landed and ctx.slamLanded for the attack step.
 * @param {Object} ctx hero-side context
 * @param {import('../shared/contracts.js').HeroInput} input
 */
export function stepBody(ctx, input) {
  const h = ctx.hero;
  const dt = ctx.dt;
  const stats = ctx.stats;
  const prev = ctx.prevInput;
  ctx.landed = false;
  ctx.slamLanded = false;

  h.invulnT = Math.max(0, h.invulnT - dt);
  h.dodgeCd = Math.max(0, h.dodgeCd - dt);
  h.dropT = Math.max(0, h.dropT - dt);

  if (h.down) {
    stepDown(ctx);
    setAnim(h, dt);
    return;
  }

  // aim and facing follow the pointer, not the feet
  const ax = input.aimX - h.x;
  const ay = input.aimY - (h.y - T.hero.muzzleY);
  if (ax !== 0 || ay !== 0) h.aim = Math.atan2(ay, ax);
  if (ax > 1) h.facing = 1;
  else if (ax < -1) h.facing = -1;

  const jumpPressed = input.jump && !prev.jump;
  h.coyoteT = h.onGround ? T.hero.coyote : Math.max(0, h.coyoteT - dt);
  h.jumpBufT = jumpPressed ? T.hero.jumpBuffer : Math.max(0, h.jumpBufT - dt);

  if (input.dodge && !prev.dodge && h.dodgeCd <= 0 && !h.move) startDodge(ctx, input);
  if (stats.groundMove === 'slam' && input.down && !prev.down && !h.onGround && !h.slamming && !h.move && h.airT >= 0.1) {
    h.slamming = true;
    emit(ctx, FX.DODGE, h.x, h.y, { kind: 'slam', hero: ctx.heroId });
  }

  // horizontal speed
  if (h.move) {
    const m = h.move;
    m.t += dt;
    h.vx = m.dir * m.speed;
    if (m.kind !== 'slide') h.vy = 0; // a dash travels level
    if (m.t >= m.time) {
      h.move = null;
      h.vx = m.dir * Math.min(m.speed, stats.moveSpeed);
    }
  } else if (h.slamming) {
    h.vx = approach(h.vx, 0, T.hero.accelAir * dt);
  } else {
    const want = clamp(input.moveX, -1, 1) * stats.moveSpeed;
    h.vx = approach(h.vx, want, (h.onGround ? T.hero.accelGround : T.hero.accelAir) * dt);
  }

  // jumping: a buffered press is spent on dropping through, a ground jump, or an air jump
  if (h.jumpBufT > 0 && !h.slamming) {
    if (input.down && h.onGround && h.onOneWay) {
      h.dropT = T.hero.dropThrough;
      h.jumpBufT = 0;
      h.coyoteT = 0;
      h.onGround = false;
    } else if (h.coyoteT > 0) {
      h.coyoteT = 0;
      jump(ctx, stats.jumpSpeed);
    } else if (h.airJumpsLeft > 0 && !h.onGround) {
      h.airJumpsLeft -= 1;
      jump(ctx, stats.jumpSpeed * T.hero.airJumpMult);
    }
  }
  if (h.cutOk && !input.jump && h.vy < 0) {
    h.vy *= T.hero.jumpCut; // variable jump height: letting go early cuts the rise
    h.cutOk = false;
  }
  if (h.vy >= 0) h.cutOk = false;

  // vertical speed
  h.gliding = false;
  if (h.slamming) {
    h.vy = T.slam.speed;
  } else if (!h.move || h.move.kind === 'slide') {
    h.vy += T.gravity * dt;
    if (stats.airMove === 'glide' && input.jump && !h.onGround && h.vy > T.glide.fallSpeed) {
      h.vy = T.glide.fallSpeed;
      h.gliding = true;
    }
    if (h.vy > T.hero.maxFall) h.vy = T.hero.maxFall;
  }

  const wasOnGround = h.onGround;
  const wasSlamming = h.slamming;
  moveBody(ctx.level, h, dt, ctx.walls);
  if (h.onGround) {
    if (!wasOnGround && h.airT > 0.05) {
      ctx.landed = true;
      emit(ctx, FX.LAND, h.x, h.y, { hero: ctx.heroId });
    }
    if (wasSlamming) ctx.slamLanded = true;
    h.slamming = false;
    h.airJumpsLeft = stats.airJumps;
    h.airDashUsed = false;
    h.airT = 0;
  } else {
    h.airT += dt;
  }
  setAnim(h, dt);
}

/** Give health back, up to the maximum. Returns the amount actually healed. */
export function healHero(ctx, amount) {
  const h = ctx.hero;
  if (h.down || amount <= 0) return 0;
  const healed = Math.min(amount, h.maxHp - h.hp);
  if (healed <= 0) return 0;
  h.hp += healed;
  emit(ctx, FX.HEAL, h.x, h.y - h.h, { value: healed, hero: ctx.heroId });
  return healed;
}

/**
 * Try to hurt the hero. Nothing happens while down, immune (dodging or just hit) or after the mission ended.
 * @param {Object} ctx
 * @param {number} amount   damage before the hero's damage reduction
 * @param {number} fromX    where it came from, for the knockback direction
 * @param {number} [knock]  knockback speed
 * @returns {boolean} true if the hero took the hit
 */
export function hurtHero(ctx, amount, fromX, knock = T.hero.hurtKnockX) {
  const h = ctx.hero;
  if (h.down || h.invulnT > 0 || ctx.over) return false;
  const damage = amount * (1 - ctx.stats.damageReduction) * ctx.help.taken;
  h.hp -= damage;
  h.invulnT = T.hero.hurtImmune;
  h.vx = (h.x >= fromX ? 1 : -1) * knock;
  h.vy = Math.min(h.vy, -T.hero.hurtKnockY);
  h.onGround = false;
  h.move = null;
  h.slamming = false;
  emit(ctx, FX.HERO_HURT, h.x, h.y - h.h / 2, { value: damage, hero: ctx.heroId });
  fervorHit(ctx);
  if (h.hp <= 0) {
    h.hp = 0;
    h.down = true;
    h.downT = 0;
    h.out = h.secondWinds <= 0;
    ctx.totals.downs += 1;
    emit(ctx, FX.HERO_DOWN, h.x, h.y, { hero: ctx.heroId });
  }
  return true;
}
