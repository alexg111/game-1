// One hero's body: running, jumping, the ground and air moves, health, going down and second winds.
// Everything works on the hero-side context `ctx` (see hero-side.js). What a move does to enemies is in hero-attacks.js.

import { BLESSING, FX } from '../shared/contracts.js';
import { approach, clamp } from '../shared/math.js';
import { TUNING } from '../data/tuning.js';
import { moveBody, standY } from './level.js';
import { emit } from './fx.js';
import { blastAt, blowOf, dealDamage, withinReach } from './hero-damage.js';
import { fervorHit } from './fervor.js';
import { inCompany, raised } from './company.js';

const T = TUNING;

/** As far as healing goes: full health, but for the powers that put it higher or lower. */
export function mostHealth({ maxHealth, perks }) {
  return maxHealth * (perks.onTheEdge ? perks.onTheEdge.cap : 1) * (1 + perks.overfill);
}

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
    hp: Math.min(stats.maxHealth, mostHealth(stats)), maxHp: stats.maxHealth,
    coyoteT: 0, jumpBufT: 0, airJumpsLeft: stats.airJumps, cutOk: false, airT: 0,
    move: null, // a dash, slide, air dash, dive, barge or rush in progress: { kind, t, time, dir, speed }, and for the last two { struck, damage, knockback }: hero-attacks.js
    dodgeCd: 0, airDashUsed: false, slamming: false, gliding: false,
    sprintT: 0, digT: 0, hoverT: 0, updraftAt: 0, fromY: 0, stomps: 0, stillT: 0, runT: 0, runDir: 0,
    debts: [], // the owes power: what is left of each blow, and how fast it is paid
    gripT: 0, rootTill: 0, slowTill: 0, rootAt: 0, // for how long the fresh earth has had time to get hold of them; until when it holds them, and slows them; and from when on it may hold them again
    flung: false, // out of a sling, and not down yet
    washed: false, // down, and on the way to a ledge (bronze.js)
    invulnT: 0, down: false, downT: 0, raiseT: 0, out: false, secondWinds: T.secondWind.count,
    anim: 'idle', animT: 0,
  };
}

/** 0..1 for the view: 1 while the hands of the fresh earth hold the hero, less while they are slowed or about to be held. */
export const heldBy = (ctx) => (ctx.t < ctx.hero.rootTill ? 1 : Math.max(ctx.t < ctx.hero.slowTill ? 0.6 : 0, (0.5 * ctx.hero.gripT) / T.grip.takes));

/** Height of the box hostile shots are tested against: low while sliding. */
export function hitHeight(hero) {
  return hero.move && hero.move.kind === 'slide' ? T.hero.lowH : hero.h;
}

/** True while a dash, slide, air dash, dive, barge or rush is under way. */
export function isDodging(hero) {
  return hero.move !== null;
}

/** Blink: the furthest place in reach where there is room to stand. Blocks do not stop it; a closed gate and the edge of the world do. */
function blink(ctx, dir) {
  const h = ctx.hero;
  const half = h.w / 2;
  const { solids, width } = ctx.level;
  const inBody = (r, x0, x1) => x1 + half > r.x0 && x0 - half < r.x1 && h.y > r.y0 && h.y - h.h < r.y1;
  for (let d = T.blink.distance; d > 0; d -= T.blink.step) {
    const x = h.x + dir * d;
    if (x < half || x > width - half || solids.some((s) => inBody(s, x, x))) continue;
    if (ctx.walls.some((w) => inBody(w, Math.min(h.x, x), Math.max(h.x, x)))) continue;
    h.x = x;
    return;
  }
}

/** Power leavesCard: something to go for where the hero was. hero-attacks.js sees to the end of it, and the horde side to who goes. */
function leaveCard(ctx, x, y) {
  const { leavesCard } = ctx.stats.perks;
  if (!leavesCard || ctx.t < ctx.cardAt) return;
  ctx.cardAt = ctx.t + leavesCard.every;
  ctx.card = { id: ctx.nextId++, x, y, ttl: leavesCard.time };
}

function startDodge(ctx, input) {
  const h = ctx.hero;
  const stats = ctx.stats;
  const dir = input.moveX > 0.2 ? 1 : input.moveX < -0.2 ? -1 : h.facing;
  let rest = stats.dodgeCooldown;
  let kind = stats.groundMove;
  const from = h.x;
  if (h.onGround) {
    if (kind === 'slide') {
      h.move = { kind, t: 0, time: T.slide.time, dir, speed: T.slide.distance / T.slide.time };
    } else if (kind === 'sprint') {
      h.sprintT = T.sprint.time;
      h.invulnT = Math.max(h.invulnT, T.dodge.immune);
      rest += T.sprint.time;
      if (h.debts.length > 0) {
        h.debts = [];
        rest += stats.perks.owes.rest;
      }
    } else if (kind === 'blink') {
      blink(ctx, dir);
      h.invulnT = Math.max(h.invulnT, T.dodge.immune);
      leaveCard(ctx, from, h.y);
    } else if (kind === 'dig') {
      h.digT = T.dig.time;
      rest += T.dig.time;
    } else if (kind === 'barge') {
      h.move = { kind, t: 0, time: T.barge.time, dir, speed: T.barge.distance / T.barge.time, struck: [], damage: blowOf(stats) * T.barge.damageMult, knockback: T.barge.knockback };
      h.invulnT = Math.max(h.invulnT, T.barge.time);
    } else {
      kind = 'dash';
      h.move = { kind: 'dash', t: 0, time: T.dodge.time, dir, speed: T.dodge.distance / T.dodge.time };
      h.invulnT = Math.max(h.invulnT, T.dodge.immune);
    }
  } else if ((stats.airMove === 'airDash' || stats.airMove === 'dive') && !h.airDashUsed) {
    kind = stats.airMove;
    h.move = kind === 'dive' ? { kind, t: 0, time: T.dive.time, dir, speed: T.dive.speedX }
      : { kind, t: 0, time: T.dodge.time, dir, speed: T.dodge.distance / T.dodge.time };
    h.airDashUsed = true;
    h.invulnT = Math.max(h.invulnT, T.dodge.immune);
  } else if (stats.airMove === 'slates') {
    kind = 'slates';
    ctx.slates = true;
  } else {
    return;
  }
  h.slamming = false;
  h.rootTill = h.slowTill = 0; // it tears them off
  h.dodgeCd = rest;
  ctx.dodged = true; // read by the weapons step (dodge burst), cleared there
  emit(ctx, FX.DODGE, from, h.y, { kind, hero: ctx.heroId });
}

/** @param {string} [kind] for the event: 'updraft', 'bed', 'sling', or nothing for an ordinary jump */
function jump(ctx, speed, kind) {
  const h = ctx.hero;
  h.vy = -speed;
  h.jumpBufT = 0;
  h.cutOk = true;
  h.onGround = false;
  if (h.move) {
    h.vx = clamp(h.vx, -ctx.stats.moveSpeed * 1.25, ctx.stats.moveSpeed * 1.25);
    h.move = null;
  }
  emit(ctx, FX.JUMP, h.x, h.y, { kind, hero: ctx.heroId });
}

/** Back in the air off something other than the ground: every air move is to be had again. */
export function bounce(ctx, speed) {
  const h = ctx.hero;
  h.vy = -speed;
  h.cutOk = false;
  h.airJumpsLeft = ctx.stats.airJumps;
  h.airDashUsed = false;
  h.hoverT = 0;
}

/** What the moves that are not just a dash look like. */
const MOVE_ANIMS = { slide: 'slide', dive: 'slam', barge: 'barge', rush: 'rush' };

function setAnim(h, dt) {
  let anim;
  if (h.down) anim = 'down';
  else if (h.slamming) anim = 'slam';
  else if (h.move) anim = MOVE_ANIMS[h.move.kind] || 'dodge';
  else if (h.digT > 0) anim = 'dig';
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
  if (!h.washed) h.vx = approach(h.vx, 0, T.hero.accelGround * dt);
  h.vy = Math.min(h.vy + T.gravity * dt, T.hero.maxFall);
  moveBody(ctx.level, h, dt, ctx.walls);
  if (h.onGround) h.washed = false;
  const company = inCompany(ctx); // then it is for the others to do
  if (ctx.party) h.out = company || h.secondWinds <= 0; // company comes and goes
  if (company ? !raised(ctx) : h.out || h.downT < T.secondWind.delay) return;
  if (!company) h.secondWinds -= 1;
  h.down = false;
  h.out = false;
  h.hp = Math.min(h.maxHp * T.secondWind.healthPct, mostHealth(ctx.stats));
  h.invulnT = T.secondWind.immune;
  emit(ctx, FX.REVIVE, h.x, h.y, { hero: ctx.heroId, value: h.hp });
}

/** How much faster than usual the hero goes right now: everything that is move speed for as long as something lasts. */
function pace(ctx) {
  const { fervorPace, gathersPace } = ctx.stats.perks;
  let faster = 1;
  if (fervorPace) faster *= 1 + fervorPace.speed * ctx.fervor.step;
  if (gathersPace) faster *= 1 + Math.min(gathersPace.most, gathersPace.each * ctx.hero.runT);
  if (ctx.t < ctx.drunkTill) faster *= 1 + ctx.stats.heavy.drink.haste;
  return faster;
}

/**
 * Advance the hero's body one tick from its input. Sets ctx.landed, ctx.slamLanded, ctx.dived, ctx.updraft, ctx.slates and ctx.airJumped for the attack step.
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
  ctx.dived = false;
  ctx.updraft = false;
  ctx.slates = false;
  ctx.airJumped = false;

  h.invulnT = Math.max(0, h.invulnT - dt);
  h.dodgeCd = Math.max(0, h.dodgeCd - dt);
  h.dropT = Math.max(0, h.dropT - dt);
  h.sprintT = Math.max(0, h.sprintT - dt);
  h.digT = Math.max(0, h.digT - dt);
  const { x: x0, y: y0 } = h;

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

  const under = (p) => h.x >= p.x && h.x <= p.x + p.w && Math.abs(p.y - h.y) < 3;
  const onPlot = h.onGround && ((ctx.mission.plots || []).some(under) || (ctx.seen.horde !== null && ctx.seen.horde.plots.some(under)));
  h.gripT = onPlot && !h.move && h.digT <= 0 && h.sprintT <= 0 ? Math.min(T.grip.takes, h.gripT + dt) : 0;
  if (h.gripT >= T.grip.takes) {
    if (ctx.t >= h.rootAt) {
      h.rootTill = ctx.t + T.grip.root;
      h.rootAt = h.rootTill + T.grip.again;
    }
    h.slowTill = ctx.t + T.grip.lasts;
  }
  const rooted = ctx.t < h.rootTill;

  // horizontal speed
  if (h.move) {
    const m = h.move;
    m.t += dt;
    h.vx = m.dir * m.speed;
    if (m.kind === 'dive') h.vy = T.dive.speedY;
    else if (m.kind !== 'slide') h.vy = 0; // a dash travels level
    if (m.t >= m.time) {
      h.move = null;
      h.vx = m.dir * Math.min(m.speed, stats.moveSpeed);
    }
  } else if (h.slamming) {
    h.vx = approach(h.vx, 0, T.hero.accelAir * dt);
  } else if (h.digT > 0) {
    h.vx = 0;
  } else {
    const want = clamp(input.moveX, -1, 1) * stats.moveSpeed * (h.sprintT > 0 ? T.sprint.speed : 1) * (ctx.bracing ? T.brace.pace : 1) * (rooted ? 0 : ctx.t < h.slowTill ? T.grip.pace : 1) * pace(ctx);
    h.vx = approach(h.vx, want, (h.onGround ? T.hero.accelGround : T.hero.accelAir * (h.flung ? T.sling.steer : 1)) * dt);
  }

  // jumping: a buffered press is spent on dropping through, a ground jump, or an air jump
  if (h.jumpBufT > 0 && !rooted && !h.slamming && h.digT <= 0 && !(h.move && h.move.kind === 'rush')) {
    if (input.down && h.onGround && h.onOneWay) {
      h.dropT = T.hero.dropThrough;
      h.jumpBufT = 0;
      h.coyoteT = 0;
      h.onGround = false;
    } else if (h.coyoteT > 0) {
      h.coyoteT = 0;
      const bed = (ctx.mission.beds || []).some((b) => Math.abs(b.x - h.x) <= T.bed.half && Math.abs(b.y - h.y) < 3);
      const sling = (ctx.mission.slings || []).find((s) => Math.abs(s.x - h.x) <= T.sling.half && Math.abs(s.y - h.y) < 3);
      jump(ctx, stats.jumpSpeed * (bed ? T.bed.speedMult : sling ? T.sling.speedMult : 1), bed ? 'bed' : sling ? 'sling' : undefined);
      if (bed || sling) h.cutOk = false; // a tap goes all the way up
      if (sling) {
        h.vx = sling.dir * T.sling.throw;
        h.flung = true;
      }
    } else if (h.airJumpsLeft > 0 && !h.onGround) {
      h.airJumpsLeft -= 1;
      jump(ctx, stats.jumpSpeed * T.hero.airJumpMult);
      ctx.airJumped = true;
    } else if (stats.airMove === 'updraft' && !h.onGround && ctx.t >= h.updraftAt) {
      h.updraftAt = ctx.t + T.updraft.rest;
      jump(ctx, stats.jumpSpeed * T.updraft.speedMult, 'updraft');
      h.cutOk = false; // a tap goes all the way up
      ctx.updraft = true;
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
    } else if (stats.airMove === 'hover' && input.jump && !h.onGround && h.vy >= 0 && h.hoverT < T.hover.time) {
      h.vy = 0;
      h.hoverT += dt;
      h.gliding = true;
    }
    if (h.vy > T.hero.maxFall) h.vy = T.hero.maxFall;
  }

  const wasOnGround = h.onGround;
  const wasSlamming = h.slamming;
  h.fromY = h.y; // for the stomp: which heads it has come down past
  moveBody(ctx.level, h, dt, ctx.walls);
  if (h.onGround || h.hitWall !== 0 || h.move) h.flung = false;
  if (h.onGround) {
    if (!wasOnGround && h.airT > 0.05) {
      ctx.landed = true;
      emit(ctx, FX.LAND, h.x, h.y, { hero: ctx.heroId });
    }
    if (wasSlamming) ctx.slamLanded = true;
    h.slamming = false;
    if (h.move && h.move.kind === 'dive') {
      ctx.dived = true;
      h.move = null;
    }
    h.airJumpsLeft = stats.airJumps;
    h.airDashUsed = false;
    h.hoverT = 0;
    h.airT = 0;
  } else {
    h.airT += dt;
  }
  h.stillT = h.onGround && h.x === x0 && h.y === y0 ? h.stillT + dt : 0;
  const way = input.moveX > 0.2 ? 1 : input.moveX < -0.2 ? -1 : 0;
  h.runT = way === h.runDir && (h.x - x0) * way > 0 ? h.runT + dt : 0;
  h.runDir = way;
  setAnim(h, dt);
}

/** Give health back, as far as it goes. Returns the amount actually healed. */
export function healHero(ctx, amount) {
  const h = ctx.hero;
  if (h.down || amount <= 0) return 0;
  const healed = Math.min(amount, mostHealth(ctx.stats) - h.hp);
  if (healed <= 0) return 0;
  h.hp += healed;
  emit(ctx, FX.HEAL, h.x, h.y - h.h, { value: healed, hero: ctx.heroId });
  return healed;
}

/** Perk mends: once nobody has hit the hero for a while they get better by themselves, once a second, so that it can be seen to happen. */
export function stepMends(ctx) {
  const { mends } = ctx.stats.perks;
  if (!mends) return;
  ctx.mendT = ctx.t - ctx.hurtAt >= mends.after ? ctx.mendT + ctx.dt : 0;
  if (ctx.mendT < 1 - 1e-9) return;
  ctx.mendT -= 1;
  healHero(ctx, ctx.hero.maxHp * mends.healPct);
}

/** Power ward: a hit that comes to nothing, and goes off in the face of whoever is near. Returns whether there was one to spend. */
function warded(ctx) {
  const { ward } = ctx.stats.perks;
  if (!ward || ctx.t < ctx.wardAt) return false;
  const h = ctx.hero;
  ctx.wardAt = ctx.t + ward.every;
  h.invulnT = T.hero.hurtImmune;
  blastAt(ctx, h.x, h.y - h.h / 2, ward.radius, blowOf(ctx.stats) * ward.mult, { knockback: T.ward.knockback, kind: 'ward' });
  return true;
}

/** Power lastStand: once a mission, not down after all. Returns whether it was still to be had. */
function stands(ctx) {
  const { lastStand } = ctx.stats.perks;
  if (!lastStand || ctx.stood) return false;
  const h = ctx.hero;
  ctx.stood = true;
  h.hp = Math.min(h.maxHp * lastStand.healPct, mostHealth(ctx.stats));
  h.invulnT = T.secondWind.immune;
  ctx.ability.points = ctx.stats.ability.chargeNeeded;
  emit(ctx, FX.REVIVE, h.x, h.y, { hero: ctx.heroId, value: h.hp });
  return true;
}

/** Something has run into what the hero is holding back: that much more behind it when it is let go. */
export function windUp(ctx) {
  ctx.weapon.charge = Math.min(1, ctx.weapon.charge + T.brace.wind);
}

/**
 * What is left of a blow for the hero, once it is known how hard it is, after the perks that take something off it: crowdGuard for
 * whoever is near, onTheEdge for next to no health, backCover for what comes from behind, and sharesBlow, which has the nearest enemy
 * take a share of it. So does having dug in.
 */
function spared(ctx, damage, fromX) {
  const h = ctx.hero;
  const { crowdGuard, onTheEdge, sharesBlow, backCover } = ctx.stats.perks;
  if (h.digT > 0) damage *= 1 - T.dig.guard;
  if ((fromX - h.x) * h.facing < 0) damage *= 1 - backCover;
  if (onTheEdge) damage *= 1 - onTheEdge.guard;
  if (crowdGuard) damage *= 1 - Math.min(crowdGuard.most, crowdGuard.each * withinReach(ctx).length);
  const [nearest] = sharesBlow ? withinReach(ctx) : [];
  if (!nearest) return damage;
  dealDamage(ctx, nearest, damage * sharesBlow.share, { cause: 'other' });
  return damage * (1 - sharesBlow.share);
}

/** Down, unless the lastStand power has something to say about it. Whatever was still owed is forgotten either way. */
function goDown(ctx) {
  const h = ctx.hero;
  h.debts = [];
  if (stands(ctx)) return;
  h.hp = 0;
  h.down = true;
  h.downT = 0;
  h.raiseT = 0;
  h.out = h.secondWinds <= 0;
  ctx.totals.downs += 1;
  emit(ctx, FX.HERO_DOWN, h.x, h.y, { hero: ctx.heroId });
}

/** Power owes: a little of every blow of the last few seconds. */
export function stepDebts(ctx) {
  const h = ctx.hero;
  if (h.debts.length === 0 || ctx.over) return;
  for (const debt of h.debts) {
    const due = Math.min(debt.left, debt.rate * ctx.dt);
    debt.left -= due;
    h.hp -= due;
  }
  h.debts = h.debts.filter((debt) => debt.left > 1e-9);
  if (h.hp <= 0) goDown(ctx);
}

/** Power ghostly: nobody can touch this hero just now, nor the hero anybody. */
export const isGhost = (ctx) => Boolean(ctx.stats.perks.ghostly) && ctx.hero.gliding;

const isUntouchable = (ctx) => ctx.hero.down || ctx.hero.invulnT > 0 || ctx.over || isGhost(ctx) || (ctx.blessing && ctx.blessing.kind === BLESSING.STONESKIN);

/** Something underfoot that nobody ought to have stepped in: it costs a `share` of a full bar whatever they are wearing, and never the last of it. */
export function scald(ctx, share, kind) {
  if (isUntouchable(ctx)) return;
  const h = ctx.hero;
  const damage = Math.min(h.maxHp * share, Math.max(0, h.hp - 1));
  h.hp -= damage;
  h.invulnT = T.hero.hurtImmune;
  ctx.hurtAt = ctx.t;
  ctx.totals.hurtBy[kind] = (ctx.totals.hurtBy[kind] || 0) + 1;
  emit(ctx, FX.HERO_HURT, h.x, h.y - h.h / 2, { value: damage, kind, hero: ctx.heroId });
  fervorHit(ctx);
}

/**
 * Try to hurt the hero. Nothing happens while down, immune (dodging, just hit, or blessed with stoneskin) or after the mission ended.
 * @param {Object} ctx
 * @param {number} amount   damage before the hero's damage reduction
 * @param {number} fromX    where it came from, for the knockback direction
 * @param {number} [knock]  knockback speed
 * @returns {boolean} true if the hero took the hit
 */
export function hurtHero(ctx, amount, fromX, knock = T.hero.hurtKnockX) {
  const h = ctx.hero;
  if (isUntouchable(ctx) || warded(ctx)) return false;
  const braced = ctx.bracing && (fromX - h.x) * h.facing > 0;
  const { owes } = ctx.stats.perks;
  const damage = spared(ctx, Math.min(amount * (1 - ctx.stats.damageReduction), h.maxHp * T.hero.hurtMost) * ctx.help.taken * (braced ? 1 - ctx.stats.primary.braces : 1), fromX);
  if (owes) h.debts.push({ left: damage, rate: damage / owes.time });
  else h.hp -= damage;
  ctx.hurtAt = ctx.t;
  h.invulnT = T.hero.hurtImmune;
  if (h.digT <= 0) h.vx = (h.x >= fromX ? 1 : -1) * knock * (braced ? T.brace.knock : 1);
  if (braced) {
    windUp(ctx);
    emit(ctx, FX.DEFLECT, h.x + h.facing * 20, h.y - h.h / 2, { hero: ctx.heroId });
  } else if (h.digT <= 0) {
    h.vy = Math.min(h.vy, -T.hero.hurtKnockY);
    h.onGround = false;
  }
  h.move = null;
  h.slamming = false;
  emit(ctx, FX.HERO_HURT, h.x, h.y - h.h / 2, { value: damage, hero: ctx.heroId });
  fervorHit(ctx);
  if (h.hp <= 0) goDown(ctx);
  return true;
}

/**
 * Something that nobody gets up from by being well dressed has come down on the hero: all the health there is, whatever they wear, hold up or stand
 * behind. Whoever cannot be touched just then gets away with it, as from any blow.
 * @returns {boolean} true if it had them
 */
export function crushHero(ctx) {
  const h = ctx.hero;
  if (isUntouchable(ctx) || warded(ctx)) return false;
  ctx.hurtAt = ctx.t;
  h.move = null;
  h.slamming = false;
  emit(ctx, FX.HERO_HURT, h.x, h.y - h.h / 2, { value: h.hp, hero: ctx.heroId });
  fervorHit(ctx);
  goDown(ctx);
  return true;
}
