// The primary weapon, driven entirely by its WeaponSpec, and the shove.

import { ELEMENT, ENEMY, FX } from '../shared/contracts.js';
import { TUNING } from '../data/tuning.js';
import { emit } from './fx.js';
import { circleHitsFeetBox, clamp, feetBoxOverlap, weaponReach } from '../shared/math.js';
import { bounce, isGhost } from './hero-body.js';
import { WORD_BACK, blastAt, blowOf, dealDamage, eachTargetInCircle, isLow, plainReport } from './hero-damage.js';
import { beam, letFly, outThere, plantRoom, ring, stepLance, tip, whirl } from './arsenal.js';
import { DEG, PIERCE_ALL, chest, harder, inFront, lobVelocity, muzzle, reaching, roll } from './blows.js';
import { addPool } from './pools.js';
import { addProjectile, grow, pushOf, setOff, splitOff } from './projectiles.js';

const T = TUNING;
const EPS = 1e-9;
const SCATTER = 0.04; // random scatter of a fanned shot, as a share of its spread
const FALLS = new Set(['arc', 'lob', 'plant', 'strew', 'roll', 'ball']);
const COMES_DOWN = new Set(['lob', 'plant', 'strew', 'ball']); // on planks and ledges too
const BY_THE_DOZEN = new Set(['straight', 'arc', 'lob']); // what a dodge burst can throw a ring of
const SPLINTER = { speed: 1000, size: 4 }; // what the splitOnHit perk throws off the first thing a swing strikes
const COLD = 0.8; // a boss is never frozen: chilled this far, it counts as frozen for the finishesFrozen power
const LEFT_SPINNING = 20; // px: the size of what the lingers power leaves in the air after a swing

/** Fresh weapon state for a hero. */
export function createWeapon() {
  return { cd: 0, charge: 0, charging: false, burstLeft: 0, burstT: 0, shots: 0, firing: false, holding: false, fresh: false, pace: 1, back: null, struck: new Map(), focus: { id: 0, t: 0 }, drawn: 0, load: 0, grown: 0 };
}

/**
 * One primary projectile along `angle` (radians). `charge` is 0..1 for charge weapons; `blast` is the
 * nthShotBlast perk when this shot is the nth, `calls` the callDown power likewise; `mult` a multiplier on its damage; `more`
 * whatever else the projectile is to have.
 * @returns {Object} the projectile
 */
export function spawnPrimary(ctx, x, y, angle, { charge = 0, blast = null, calls = null, mult = 1 } = {}, more = null) {
  const { primary: spec, perks } = ctx.stats;
  const { crit, damage, pierce, own, chill, power } = roll(ctx, { charge, blast, mult });
  const wide = 1 + T.chargeWiden * charge;
  const p = addProjectile(ctx, {
    kind: spec.id,
    x, y,
    vx: Math.cos(angle) * spec.speed,
    vy: Math.sin(angle) * spec.speed,
    gravity: FALLS.has(spec.path) ? spec.gravity : 0,
    life: spec.life,
    size: spec.size,
    grow: (spec.grow || 0) * wide,
    damage,
    crit,
    rolled: { charge, blast, mult },
    pierce,
    own,
    ricochet: spec.ricochet,
    knockback: perks.drawsIn ? -2 * spec.knockback : spec.knockback,
    blastRadius: Math.max(blast ? blast.radius : 0, spec.blastRadius * wide) * (perks.drawsIn ? perks.drawsIn.reach : 1),
    pull: spec.pull,
    pin: spec.pin,
    chill,
    barbs: spec.barbs || 0,
    trail: spec.trail || null,
    feeds: spec.feeds || 0,
    rolls: spec.path === 'roll' ? ctx.hero.facing : 0,
    bounds: spec.path === 'ball',
    snowballs: perks.snowballs,
    worsens: perks.pierceGrowth,
    element: spec.element,
    power,
    lands: COMES_DOWN.has(spec.path),
    seek: spec.seek || 0,
    again: spec.again || 0,
    hops: spec.hops || 0,
    swats: spec.swats === true,
    counts: spec.out > 0,
    cause: 'hit',
    split: perks.splitOnHit,
    returns: perks.returning || spec.homeward === true,
    better: perks.returning && spec.homeward ? 1 + T.swing.back : 1,
    calls,
    critBlast: crit ? perks.critBlast : null,
    skips: perks.skips,
    hearsay: perks.hearsay,
    lingers: perks.lingers,
    darts: perks.dartBurst,
    felled: (perks.drawnAgain && charge >= 1 && (() => drawAgain(ctx))) || (perks.callsMore && ((death) => callMore(ctx, death))) || null,
    ...more,
  });
  for (let i = 0; i < ctx.weapon.grown; i++) grow(p);
  return p;
}

/** Power drawnAgain: the shot after one that killed is ready. */
function drawAgain(ctx) {
  ctx.weapon.drawn = ctx.stats.perks.drawnAgain.n;
  ctx.weapon.cd = 0;
}

/** Power callsMore: another one, where somebody has just gone. It does not count as one of those the hero has out. */
function callMore(ctx, { x, y }) {
  const { time, most } = ctx.stats.perks.callsMore;
  if (ctx.projectiles.filter((p) => p.called).length >= most) return;
  spawnPrimary(ctx, x, y, -Math.PI / 2, {}, { life: time, counts: false, called: true });
  emit(ctx, FX.SHOT, x, y, { kind: ctx.stats.primary.id, element: ctx.stats.primary.element, hero: ctx.heroId });
}

/** Power fallsOn: whoever has just gone falls on the nearest one behind them, and so on, `left` times. */
function fallOn(ctx, death, dir, damage, how, left) {
  let next = null;
  let best = ctx.stats.perks.fallsOn.reach;
  for (const e of ctx.seen.enemies) {
    const d = Math.hypot(e.x - death.x, e.y - e.h / 2 - death.y);
    if (d < best && (e.x - death.x) * dir > 0 && e.type !== ENEMY.PILE) { best = d; next = e; }
  }
  if (next) dealDamage(ctx, next, damage, { ...how, cause: 'shove', fromX: death.x, felled: left > 1 ? (d) => fallOn(ctx, d, dir, damage, how, left - 1) : null });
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
  const hit = roll(ctx, { charge, blast, mult: mult * harder(spec) });
  const shared = { kind: spec.id, element: spec.element, power: hit.power, chill: hit.chill, barbs: spec.barbs, crit: hit.crit, cause: 'hit', knockback: spec.knockback };
  const struck = inFront(ctx, reach, arc).slice(0, all ? undefined : 1 + hit.pierce).map(([, e]) => e);
  let { damage } = hit;
  const { fallsOn, finishesFrozen } = perks;
  for (const [n, e] of struck.entries()) {
    const worth = damage * (all ? 1 : reaching(n, hit.own));
    const boss = Boolean(e.def && e.def.noFreeze); // (a grave has no def, and no frost)
    const frozen = finishesFrozen && e.frost >= (boss ? COLD : 1);
    const finish = frozen && !e.elite && !e.champion && !boss;
    dealDamage(ctx, e, frozen ? worth * finishesFrozen.mult : worth, {
      ...shared, pin: spec.pin, fromX: h.x, knockX: pushOf(ctx, { vx: e.x - h.x, pull: spec.pull, knockback: spec.knockback }, e),
      ...(finish && { finish, cause: 'shove' }), // no shield stops that
      felled: fallsOn && ((death) => fallOn(ctx, death, e.x < h.x ? -1 : 1, worth, shared, fallsOn.n)),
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
    if (perks.returning) ctx.weapon.back = { t: T.swing.backAfter, strike: () => swing(ctx, reach, arc, { charge, mult: T.swing.back, back: true }) };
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

/** How much faster the hero attacks right now: whoever is near to help, and every perk that is attack speed for as long as something lasts. */
export function attackHaste(ctx) {
  const { lowHealthFrenzy: frenzy, floatHaste, fervorPace, hurtHaste, coinHaste } = ctx.stats.perks;
  let haste = ctx.help.haste;
  if (frenzy && isLow(ctx, frenzy.below)) haste *= 1 + frenzy.haste;
  if (ctx.hero.gliding) haste *= 1 + floatHaste;
  if (fervorPace) haste *= 1 + fervorPace.haste * ctx.fervor.step;
  if (hurtHaste && ctx.t - ctx.hurtAt < hurtHaste.time) haste *= 1 + hurtHaste.more;
  if (coinHaste && ctx.t < ctx.coins.till) haste *= 1 + coinHaste.each * ctx.coins.n;
  if (ctx.t < ctx.drunkTill) haste *= 1 + ctx.stats.heavy.drink.haste;
  return haste;
}

/** Perk dodgeBurst: a ring of primary projectiles around the hero, or one swing all the way round. */
export function fireRing(ctx, count) {
  const spec = ctx.stats.primary;
  if (!BY_THE_DOZEN.has(spec.path) || spec.again > 0 || spec.homeward) {
    swing(ctx, spec.path === 'swing' ? weaponReach(spec) : T.round, 360, { back: true, all: true });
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

/** Straight through them: whoever is in the way of a barge or a rush has it once, shield or no shield, and is thrown. */
function ram(ctx, m) {
  const h = ctx.hero;
  for (const e of [...ctx.seen.enemies, ...ctx.seen.standing]) {
    if (e.dead || m.struck.includes(e.id) || !feetBoxOverlap(h.x, h.y, h.w, h.h, e.x, e.y, e.w, e.h)) continue;
    m.struck.push(e.id);
    dealDamage(ctx, e, m.damage, { cause: 'shove', knockX: m.dir * m.knockback, fromX: h.x });
  }
}

/** Perk leavesMud: a patch every so often along a slide. */
function layMud(ctx, m) {
  const h = ctx.hero;
  if (m.mudAt !== undefined && Math.abs(h.x - m.mudAt) < T.mud.every) return;
  m.mudAt = h.x;
  addPool(ctx, h.x, h.y, { duration: T.mud.lies, radius: T.mud.radius, dps: 0, mud: ctx.stats.perks.leavesMud }, null, 0, 'unwipedboots');
}

/** Power leavesCard: it stands there for its time, and goes off. */
function stepCard(ctx) {
  const { card } = ctx;
  const { radius, mult } = ctx.stats.perks.leavesCard;
  card.ttl -= ctx.dt;
  if (card.ttl > EPS) return;
  ctx.card = null;
  blastAt(ctx, card.x, card.y - 20, radius, blowOf(ctx.stats) * mult, { knockback: T.shockwave.knockback, kind: 'card' });
}

/** Power ghostly: whoever is near where the hero has come down does not know where to look. */
function haunt(ctx, { radius, time }) {
  const h = ctx.hero;
  for (const e of ctx.seen.enemies) {
    if (circleHitsFeetBox(h.x, h.y, radius, e.x, e.y, e.w, e.h)) ctx.reports.push({ ...plainReport(ctx, e.id), cause: 'status', pin: time }, ctx.t);
  }
  emit(ctx, FX.EXPLODE, h.x, h.y - h.h / 2, { r: radius, element: null, kind: 'ghost', hero: ctx.heroId });
}

/** Power diveAgain: a kill, and if it was the dive's the hero is off again. */
export function diveAgain(ctx, death) {
  if (!ctx.stats.perks.diveAgain || death.cause !== 'blast' || ctx.t >= ctx.diveTill || ctx.hero.down) return;
  const h = ctx.hero;
  ctx.diveTill = 0;
  bounce(ctx, ctx.stats.jumpSpeed);
  h.onGround = false;
  h.coyoteT = 0;
  h.dodgeCd = 0;
  emit(ctx, FX.JUMP, h.x, h.y, { kind: 'dive', hero: ctx.heroId });
}

/** What the hero's moves did to anybody this tick: a dive that landed, an updraft's gust, fire under an air jump, heads come down on, and so on. */
export function stepMoves(ctx) {
  const h = ctx.hero;
  const { stats } = ctx;
  if (ctx.dived) {
    const { diveAgain: harder } = stats.perks;
    blastAt(ctx, h.x, h.y - 10, T.dive.radius, blowOf(stats) * T.dive.damageMult * slamPower(stats) * (harder ? harder.mult : 1), { knockback: T.dive.knockback, kind: 'dive' });
    ctx.diveTill = ctx.t + WORD_BACK;
  }
  if (h.move && h.move.struck) ram(ctx, h.move);
  if (h.move && h.move.kind === 'slide' && stats.perks.leavesMud > 0) layMud(ctx, h.move);
  if (ctx.slates) {
    addProjectile(ctx, {
      kind: 'slate', x: h.x, y: h.y - T.slates.size, vx: 0, vy: T.slates.speed, life: 3, size: T.slates.size, blastRadius: T.slates.radius,
      damage: blowOf(stats) * T.slates.damageMult, knockback: T.slates.knockback, lands: true, cause: 'blast',
    });
  }
  if (ctx.card) stepCard(ctx);
  if (stats.perks.ghostly && ctx.landed && h.gliding) haunt(ctx, stats.perks.ghostly);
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

/** ball: with the attack held, whatever is in reach of a boot is taken, and goes off again. Returns what was. */
function meetBall(ctx) {
  const from = chest(ctx.hero);
  const met = outThere(ctx).filter((p) => Math.hypot(p.x - from.x, p.y - from.y) <= T.ball.reach);
  for (const p of met) ctx.projectiles.splice(ctx.projectiles.indexOf(p), 1);
  return met;
}

/** @param {Object[]} [met]  a ball: those that are being booted on, and there are no others */
function shoot(ctx, charge, met = []) {
  const h = ctx.hero;
  const spec = ctx.stats.primary;
  const w = ctx.weapon;
  w.shots += 1;
  w.fresh = false;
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
  if (spec.path === 'ring') {
    ring(ctx, { charge, blast });
    return;
  }
  if (spec.path === 'beam') {
    beam(ctx, blast);
    return;
  }
  if (spec.path === 'flail' || spec.path === 'held' || spec.path === 'plant' || spec.path === 'strew') {
    letFly(ctx, spawnPrimary, { charge, blast, calls });
    return;
  }
  const from = chest(h);
  let aim = h.aim;
  if (spec.path === 'lob') {
    const v = lobVelocity(from.x, from.y, ctx.aimX, ctx.aimY, spec.speed, spec.gravity);
    aim = Math.atan2(v.vy, v.vx);
  }
  const kicks = met.length > 0 ? Math.min(spec.boot.most, 1 + Math.max(...met.map((p) => p.kicks))) : 0;
  const mult = kicks > 0 ? 1 + spec.boot.more * kicks : 1;
  const count = met.length || Math.max(1, spec.count) + (fan ? fan.more : 0);
  const spread = fan ? Math.max(spec.spread, fan.spread) : spec.spread;
  for (let i = 0; i < count; i++) {
    const offset = count > 1
      ? (i / (count - 1) - 0.5) * spread + ctx.rng.range(-1, 1) * spread * SCATTER
      : ctx.rng.range(-0.5, 0.5) * spread;
    spawnPrimary(ctx, from.x, from.y, aim + offset * DEG, { charge, blast, calls: i === 0 ? calls : null, mult }, { kicks });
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
  w.pace = attackHaste(ctx); // read by whatever is out there as well
  const step = ctx.dt * w.pace;
  const can = !h.down && !ctx.over && !isGhost(ctx) && (ctx.stats.attackWhileDodging || h.move === null || spec.path === 'lance');
  const fire = input.fire && can;
  if (w.cd > 0) w.cd -= step;
  w.firing = false;
  w.fresh = fire && (w.fresh || !w.holding); // pressed anew, and nothing has come of it yet
  w.holding = fire; // read by whatever is out on a string
  if (w.back) { // perk returning: the last blow on its way back
    w.back.t -= step;
    if (w.back.t <= EPS) {
      const { strike } = w.back;
      w.back = null;
      if (can) strike();
    }
  }
  if (spec.path === 'lance') {
    w.firing = fire;
    if (fire) stepLance(ctx);
    if (ctx.stats.perks.tipsOut) tip(ctx, fire);
    return;
  }
  const met = spec.path === 'ball' && fire && w.cd <= EPS ? meetBall(ctx) : [];
  const free = !(spec.out > 0) || met.length > 0 || (spec.path === 'plant' || spec.path === 'strew' ? w.fresh || outThere(ctx).length < plantRoom(ctx.stats) : outThere(ctx).length <= (spec.out - 1) * Math.max(1, spec.count)); // is one to be had, or are they all out? One more of what stands about takes the place of the oldest, but only when it is asked for
  if (!free) {
    w.firing = fire && spec.path === 'held';
    if (w.cd < 0) w.cd = 0;
    return;
  }

  if (spec.mode === 'charge') {
    if (fire && w.cd <= EPS) {
      w.charging = true;
      w.firing = true;
      w.charge = w.drawn > 0 ? 1 : Math.min(1, w.charge + step / spec.chargeTime);
      if (spec.path === 'flail') whirl(ctx);
    } else if (w.charging) {
      if (can) shoot(ctx, w.charge);
      w.charging = false;
      w.drawn = Math.max(0, w.drawn - 1);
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
      shoot(ctx, 0, met);
      w.cd += spec.interval;
    }
  }
  if (!fire && w.cd < 0) w.cd = 0; // no banked shots
}

/** Raise or lower the shield: it is up while the hero is not attacking, or is holding back something that braces (or, with the shieldWall perk, whatever they do). */
export function stepShield(ctx) {
  const { stats, hero: h } = ctx;
  if (ctx.weapon.firing) ctx.attackedAt = ctx.t;
  ctx.bracing = ctx.weapon.charging && stats.primary.braces > 0;
  ctx.shieldUp = stats.shield !== null && !h.down && h.move === null
    && (ctx.bracing || stats.perks.shieldWall || ctx.t - ctx.attackedAt >= T.shield.raise);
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
  if (!input.shove || ctx.prevInput.shove || ctx.shoveCd > 0 || h.down || ctx.over || isGhost(ctx)) return;
  ctx.shoveCd = T.shove.cooldown;
  const dir = h.facing;
  const x0 = dir > 0 ? h.x - T.shove.back : h.x - T.shove.reach;
  const x1 = dir > 0 ? h.x + T.shove.reach : h.x + T.shove.back;
  const top = h.y - h.h - 20;
  const bottom = h.y + 12;
  const stats = ctx.stats;
  for (const e of [...ctx.seen.enemies, ...ctx.seen.traps]) {
    if (e.dead || e.x + e.w / 2 < x0 || e.x - e.w / 2 > x1 || e.y - e.h > bottom || e.y < top) continue;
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
