// Shooter-side hits: every bit of damage a hero deals becomes a damage report for the horde side.
// The hero side shows the hit at once; the horde side applies it and decides deaths.

import { ELEMENT, ELITE_MOD, ENEMY, FX } from '../shared/contracts.js';
import { circleHitsFeetBox, clamp } from '../shared/math.js';
import { isBoss } from '../data/enemies.js';
import { TUNING } from '../data/tuning.js';
import { hasMod } from './elites.js';
import { emit } from './fx.js';

const CLOSE2 = TUNING.closeRange * TUNING.closeRange;
const FAR2 = TUNING.farRange * TUNING.farRange;
const HIGH_FERVOR = TUNING.fervor.highStep;
/** s: how long the word of a kill may take to come back, for whoever waits for it. */
export const WORD_BACK = 0.35;

/** HeroStats.blow: what abilities, moves and most perks go by. Older fixtures leave it out: that means the primary's damage. */
export const blowOf = (stats) => (stats.blow === undefined ? stats.primary.damage : stats.blow);

/**
 * @typedef {Object} DamageReport  one entry of HeroState.reports
 * @property {number} seq
 * @property {number} enemyId        an enemy, a spawner or a trap
 * @property {number} damage
 * @property {string|null} element
 * @property {number} elementPower
 * @property {number} knockX         px/s pushed into the target, signed
 * @property {string} cause          'hit' | 'blast' | 'fire' | 'status' | 'through' (no shield stops it) | 'cart' (one that was sent back); and what is no damage: 'struck' (the enemy hit this hero), 'robbed' (the thief has a coin of theirs), 'pray' (enemyId is a shrine)
 * @property {boolean} crit
 * @property {number} fromX          where the damage came from, to tell front from behind
 * @property {number} stun           seconds
 * @property {number} last           multiplier on how long the element's effect lasts
 * @property {number} pin            seconds the hit holds its target still, if it has not been held lately
 * @property {number} chill          how far towards frozen the hit takes its target, whatever its element
 * @property {number} barbs          damage a second from what the hit leaves in its target
 * @property {number} mud            seconds its target is slowed for by what it has walked into
 * @property {number} parts          of a boss: which of its parts the hit landed on, as bits (ENEMIES.breakable)
 */

/**
 * The hero's conditional damage multipliers against one target, multiplied together: whoever is near to help,
 * against spawners or elites, against whoever is burning, chilled, shocked or blighted, while airborne, at full health or
 * at low health, at high Fervor, at close range and from a long way off, and for not having been hit lately.
 */
export function damageMultiplier(ctx, target) {
  const stats = ctx.stats;
  const h = ctx.hero;
  let m = ctx.help.damage;
  if (target.spawner) m *= stats.dmgVsSpawner;
  else if (target.elite) m *= stats.dmgVsElite;
  if (target.burn > 0 || target.frost > 0 || target.shock > 0 || target.blight > 0) m *= stats.dmgVsAiling;
  if (!h.onGround) m *= stats.dmgAirborne;
  if (h.hp >= h.maxHp) m *= stats.dmgFullHealth;
  if (isLow(ctx, TUNING.lowHealth)) m *= stats.dmgLowHealth;
  if (ctx.fervor.step >= HIGH_FERVOR) m *= stats.dmgHighFervor;
  const { onTheEdge, spotless, rainyDay } = stats.perks;
  if (onTheEdge) m *= 1 + onTheEdge.more;
  if (spotless) m *= 1 + Math.min(spotless.most, spotless.each * (ctx.t - ctx.hurtAt));
  if (rainyDay) m *= 1 + rainyDay.more * ctx.heavy.charges;
  const d2 = apart2(h, target);
  if (d2 <= CLOSE2) m *= stats.closeRangeBonus;
  else if (d2 > FAR2) m *= stats.dmgFar;
  return m;
}

/** Is the hero's health below this share of full? With the onTheEdge power it always counts as low. */
export const isLow = (ctx, below) => Boolean(ctx.stats.perks.onTheEdge) || ctx.hero.hp < ctx.hero.maxHp * below;

/** How far the middle of the hero is from the middle of a target, squared. */
function apart2(h, target) {
  const dx = target.x - h.x;
  const dy = target.y - target.h / 2 - (h.y - h.h / 2);
  return dx * dx + dy * dy;
}

/** The enemies within arm's reach of the hero, the nearest first. Bones on the ground are not among them. */
export const withinReach = (ctx) => ctx.seen.enemies.filter((e) => e.type !== ENEMY.PILE && apart2(ctx.hero, e) <= CLOSE2)
  .sort((a, b) => apart2(ctx.hero, a) - apart2(ctx.hero, b));

/**
 * True if this hero can see that a hit from `fromX` will glance off the target's shield (a shielded elite
 * blocks what comes from the front). The horde side has the last word; this is only for showing it at once.
 */
export function shieldBlocks(target, fromX, cause) {
  return target.shield === true && !(cause === 'blast' && !hasMod(target, ELITE_MOD.SHIELDED)) && cause !== 'through' && cause !== 'fire' && cause !== 'status' && (fromX - target.x) * target.facing > 0;
}

/**
 * Which of a boss's parts a hit lands on, as bits. A blast (`o.blast`) has every part in its circle. Anything else has the one nearest to the
 * height it strikes at, which is where its line of flight, or of the hero's aim, meets the middle of the boss; and what only lingers has none.
 */
function partsHit(ctx, target, o) {
  const parts = target.def && target.def.breakable;
  if (!parts || o.cause === 'fire' || o.cause === 'status') return 0;
  if (o.blast) {
    const { x, y, r } = o.blast;
    const beside = Math.max(0, Math.abs(x - target.x) - target.w / 2);
    return parts.reduce((bits, p) => (Math.hypot(beside, target.y - p.high - y) <= r ? bits | p.bit : bits), 0);
  }
  const h = ctx.hero;
  const from = o.y === undefined ? { x: h.x, y: h.y - TUNING.hero.muzzleY, angle: h.aim } : { angle: 0, ...o };
  const dx = target.x - from.x;
  const drop = Math.cos(from.angle) * dx > 0 ? Math.tan(from.angle) * dx : 0;
  const high = clamp(target.y - from.y - drop, 0, target.h);
  return parts.reduce((a, b) => (Math.abs(b.high - high) < Math.abs(a.high - high) ? b : a)).bit;
}

/**
 * Report damage to one target this hero can see.
 * @param {Object} ctx     hero-side context
 * @param {Object} target  a seen enemy or spawner record
 * @param {number} amount  damage before the hero's conditional multipliers and the horde side's own (toughness, weakness, statuses)
 * @param {Object} o       { element, power, knockX, cause, crit, fromX, stun, pin, chill, barbs (a share of the damage), x, y,
 *                          angle (which way it was going there), blast ({ x, y, r } if it is one),
 *                          felled (a function: what becomes of it if this kills, given the DeathInfo) }
 * @returns {number} the damage reported
 */
export function dealDamage(ctx, target, amount, o) {
  const { critDaze, fromBehind } = ctx.stats.perks;
  const cause = o.cause || 'hit';
  const fromX = o.fromX === undefined ? ctx.hero.x : o.fromX;
  const behind = fromBehind && target.facing !== undefined && cause !== 'fire' && cause !== 'status' && (fromX - target.x) * target.facing < 0; // its back, that is
  const crit = Boolean(behind) || o.crit === true;
  const damage = amount * damageMultiplier(ctx, target) * (behind ? fromBehind.mult * (o.crit ? 1 : ctx.stats.critMult) : 1);
  ctx.reports.push({
    enemyId: target.id,
    damage,
    element: o.element || null,
    elementPower: o.power || 0,
    knockX: o.knockX || 0,
    cause,
    crit,
    fromX,
    stun: o.stun || 0,
    last: ctx.stats.elementLast,
    chill: o.chill || 0,
    pin: Math.max(o.pin || 0, crit && critDaze ? critDaze[target.elite ? 'elite' : 'time'] : 0),
    barbs: damage * (o.barbs || 0),
    mud: 0,
    parts: partsHit(ctx, target, o),
  }, ctx.t);
  if (o.felled) ctx.felled.set(target.id, { till: ctx.t + WORD_BACK, then: o.felled });
  const x = o.x === undefined ? target.x : o.x;
  const y = o.y === undefined ? target.y - target.h / 2 : o.y;
  if (shieldBlocks(target, fromX, cause) || target.safe) {
    emit(ctx, FX.DEFLECT, x, y, { kind: target.type, hero: ctx.heroId });
    return damage;
  }
  target.hurtAt = ctx.t;
  const dazed = isBoss(target) && target.state === 'stun';
  emit(ctx, crit ? FX.CRIT : FX.HIT, x, y, { value: dazed ? damage * TUNING.boss.dazed : damage, kind: target.type, element: o.element || null, hero: ctx.heroId, dazed });
  return damage;
}

/** A report of something that is not a hit: a cause, and whom it is about. */
export const plainReport = (ctx, enemyId) => ({ enemyId, damage: 0, element: null, elementPower: 0, knockX: 0, cause: 'other', crit: false, fromX: ctx.hero.x, stun: 0, last: 1, chill: 0, pin: 0, barbs: 0, mud: 0, parts: 0 });

/**
 * Tell the horde side that an enemy landed a hit on this hero: thorns damage goes back to it, with the thornsAll power to
 * everybody near as well, with the rainyDay power there is lightning, and a leeching elite heals its neighbours.
 */
export function reportStruck(ctx, enemyId) {
  const { thornsAll, rainyDay } = ctx.stats.perks;
  const thorns = ctx.stats.thorns * (thornsAll ? thornsAll.mult : 1);
  const enemy = ctx.seen.enemyById.get(enemyId);
  if (enemy && rainyDay) {
    const { charges } = ctx.heavy;
    for (let i = 0; i < Math.ceil(charges); i++) blastAt(ctx, enemy.x + (i - (charges - 1) / 2) * 24, enemy.y - enemy.h / 2, rainyDay.radius, blowOf(ctx.stats) * rainyDay.mult, { element: ELEMENT.STORM, power: 1, kind: 'lightning' });
  }
  if (!enemy || (thorns <= 0 && !hasMod(enemy, 'leeching'))) return;
  const prick = (e, cause) => {
    ctx.reports.push({ ...plainReport(ctx, e.id), damage: thorns, cause }, ctx.t);
    if (thorns <= 0) return;
    e.hurtAt = ctx.t;
    emit(ctx, FX.HIT, e.x, e.y - e.h / 2, { value: thorns, kind: e.type, element: null, hero: ctx.heroId });
  };
  prick(enemy, 'struck');
  if (thornsAll && thorns > 0) {
    const h = ctx.hero;
    for (const e of ctx.seen.enemies) if (e !== enemy && circleHitsFeetBox(h.x, h.y - h.h / 2, thornsAll.radius, e.x, e.y, e.w, e.h)) prick(e, 'other');
  }
}

/**
 * Call fn(target) for every enemy, live spawner and trap this hero sees inside a circle.
 */
export function eachTargetInCircle(ctx, x, y, r, fn) {
  const enemies = ctx.seen.enemies;
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (circleHitsFeetBox(x, y, r, e.x, e.y, e.w, e.h)) fn(e);
  }
  const { standing } = ctx.seen;
  for (let i = 0; i < standing.length; i++) {
    const s = standing[i];
    if (!s.dead && circleHitsFeetBox(x, y, r, s.x, s.y, s.w, s.h)) fn(s);
  }
}

/** Call fn(target) for everything this hero can hurt that has any of itself within `r` to either side of `x`, and between `y` and `high` px over it. */
export function eachTargetInShaft(ctx, x, y, r, high, fn) {
  const inIt = (e) => Math.abs(e.x - x) <= r + e.w / 2 && e.y >= y - high && e.y - e.h <= y;
  for (const e of ctx.seen.enemies) if (inIt(e)) fn(e);
  for (const s of ctx.seen.standing) if (!s.dead && inIt(s)) fn(s);
}

/**
 * Call fn(target, distance) for every enemy, live spawner and trap this hero sees within `reach` of (x, y) and `half` radians of
 * `aim` to either side. Whoever is within `near` px counts whichever side they are on.
 */
export function eachTargetInCone(ctx, x, y, aim, half, reach, near, fn) {
  const minDot = Math.cos(Math.min(half, Math.PI));
  const visit = (e) => {
    const d = Math.hypot(clamp(x, e.x - e.w / 2, e.x + e.w / 2) - x, clamp(y, e.y - e.h, e.y) - y);
    if (d > reach) return;
    const cx = e.x - x;
    const cy = e.y - e.h / 2 - y;
    if (d > near && (cx * Math.cos(aim) + cy * Math.sin(aim)) / (Math.hypot(cx, cy) || 1) < minDot) return;
    fn(e, d);
  };
  for (const e of ctx.seen.enemies) visit(e);
  for (const s of ctx.seen.standing) if (!s.dead) visit(s);
}

/**
 * An explosion of the hero's own: full damage to everything in the radius.
 * @param {Object} ctx
 * @param {number} x
 * @param {number} y
 * @param {number} r
 * @param {number} amount
 * @param {Object} o  { element, power, knockback (below zero it pulls), stun, pin, chill, barbs, crit, kind, spared (ids of those it leaves alone) }
 */
export function blastAt(ctx, x, y, r, amount, o) {
  const knock = o.knockback || 0;
  eachTargetInCircle(ctx, x, y, r, (target) => {
    if (o.spared && o.spared.includes(target.id)) return;
    const push = knock < 0 ? Math.max(knock, -Math.abs(target.x - x) * TUNING.pull.perPx) : knock; // a pull never drags anybody past the middle
    dealDamage(ctx, target, amount, {
      element: o.element, power: o.power, stun: o.stun, pin: o.pin, chill: o.chill, barbs: o.barbs, crit: o.crit,
      knockX: (target.x >= x ? 1 : -1) * push,
      cause: 'blast', fromX: x, blast: { x, y, r },
    });
  });
  emit(ctx, FX.EXPLODE, x, y, { r, element: o.element || null, kind: o.kind, hero: ctx.heroId });
}
