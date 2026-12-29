// What every way of using the primary weapon has in common: where it starts from, what one go of it is worth, and who is in front.

import { ELEMENT, ENEMY } from '../shared/contracts.js';
import { clamp } from '../shared/math.js';
import { TUNING } from '../data/tuning.js';
import { blowOf, eachTargetInCone } from './hero-damage.js';
import { bankEntry, segmentBoxEntry } from './level.js';

const T = TUNING;
export const DEG = Math.PI / 180;
export const PIERCE_ALL = 999;
const MUZZLE = 18; // px from the chest to the muzzle flash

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
export function roll(ctx, { charge = 0, blast = null, mult = 1 }) {
  const { stats } = ctx;
  const { primary: spec, perks } = stats;
  const crit = ctx.rng.next() < stats.critChance;
  const plain = spec.damage * (1 + (spec.chargeMult - 1) * charge) * (blast ? blast.mult : 1) * mult;
  const { standFast } = perks;
  const steady = standFast && ctx.hero.stillT >= standFast.after ? 1 + standFast.more : 1;
  const weight = clamp(plain / blowOf(stats), ...T.chillWeight);
  return {
    crit,
    damage: plain * steady * (crit ? stats.critMult : 1),
    pierce: crit && perks.critPierce ? PIERCE_ALL : spec.pierce + (charge >= 1 ? 3 : 0),
    own: spec.pierce - (spec.beyond || 0) + (charge >= 1 ? 3 : 0),
    chill: spec.chill * weight,
    power: spec.elementPower * (spec.element === ELEMENT.FROST ? weight : 1),
  };
}

/** The share of a blow for whoever is struck after `n` others: all of it as far as the weapon goes through by itself, and less past that. */
export const reaching = (n, own) => (n > own ? T.beyond : 1);

/** What a blow is multiplied by for the projectiles it would have been: each more than one makes it harder. */
export const harder = (spec) => 1 + (Math.max(1, spec.count) - 1) * T.swing.extra;

/** Is there a wall or a block between two points? */
export const walled = (ctx, x0, y0, x1, y1) => bankEntry(ctx.level.ramps, x0, y0, x1, y1) >= 0 || ctx.level.solids.some((s) => segmentBoxEntry(x0, y0, x1, y1, s.x0, s.y0, s.x1, s.y1) >= 0);

/** Whoever is in front with no wall between, as [distance, target], the nearest first; bones on the ground come after anybody still up. */
export function inFront(ctx, reach, arc) {
  const from = chest(ctx.hero);
  const found = [];
  eachTargetInCone(ctx, from.x, from.y, ctx.hero.aim, (arc / 2) * DEG, reach, T.swing.near, (e, d) => {
    if (walled(ctx, from.x, from.y, e.x, e.y - e.h / 2)) return;
    found.push([e.type === ENEMY.PILE ? d + reach : d, e]);
  });
  return found.sort((a, b) => a[0] - b[0]);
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
