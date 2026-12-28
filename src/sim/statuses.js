// Elements and statuses, decided on the horde side from damage reports.
//   fire:    burns over time; a burning enemy that dies ignites its neighbours, more weakly
//   frost:   chills (slows), then freezes; a frozen enemy cannot act and takes a shatter bonus
//   storm:   arcs to the nearest few enemies
//   blight:  a stacking damage over time that also strips toughness
//   radiant: bonus damage (its healing motes are the hero side's business)
// Mud is no element either: it slows whoever has walked into it, for as long as it sticks.
// Barbs are no element: what a thrown weapon leaves in its target, a stacking damage over time.
// A faction weakness adds 50% and a resistance removes 50% (data/enemies.js).

import { ELEMENT } from '../shared/contracts.js';
import { TUNING } from '../data/tuning.js';
import { factionMultiplier, isHidden } from '../data/enemies.js';

const E = TUNING.elements;

/** The status fields every enemy starts with. */
export function freshStatuses() {
  return { burnT: 0, burnDps: 0, burnBy: null, burnFor: 0, chill: 0, chillLast: 1, frozenT: 0, shockT: 0, blightStacks: 0, blightDps: 0, blightT: 0, blightBy: null, barbStacks: 0, barbDps: 0, barbT: 0, barbBy: null, mudT: 0 };
}

/** The share of every hit an enemy shrugs off: its toughness, unless blight has stripped it. */
export function toughnessOf(e) {
  return e.def.toughness && e.blightStacks === 0 ? e.def.toughness : 0;
}

/**
 * Damage of a hit after the faction's weakness or resistance, the radiant bonus and the shatter bonus,
 * before toughness.
 */
export function elementalDamage(H, e, damage, element, power) {
  let dealt = damage * factionMultiplier(H.mission.faction, element, E);
  if (element === ELEMENT.RADIANT && power > 0) dealt *= 1 + (E.radiantBonus - 1) * power;
  if (e.frozenT > 0) dealt *= E.shatterBonus;
  return dealt;
}

/** Blight lands before toughness is counted, so the blighting hit already bites in full. */
export function addBlightStack(e, by, last = 1) {
  e.blightStacks = Math.min(E.blightMaxStacks, e.blightStacks + 1);
  e.blightT = E.blightTime * last;
  e.blightBy = by;
}

/** Something stays in an enemy and hurts it, `dps` a second each: the worst one counts for all of them. */
export function addBarb(e, dps, by) {
  e.barbStacks = Math.min(TUNING.barbs.max, e.barbStacks + 1);
  e.barbDps = Math.max(e.barbDps, dps);
  e.barbT = TUNING.barbs.time;
  e.barbBy = by;
}

/** Slow an enemy; enough of it freezes one solid. `last` stretches both. */
export function addChill(e, amount, last = 1) {
  if (e.frozenT > 0) return;
  e.chill += amount;
  e.chillLast = last;
  if (e.chill >= 1) {
    e.chill = 1;
    if (!e.def.noFreeze) e.frozenT = E.freezeTime * last;
  }
}

/**
 * The lasting effect of an elemental hit that dealt `dealt` damage.
 * @param {Object} H horde-side context
 * @param {Object} e the enemy hit
 * @param {string} element
 * @param {number} power  elementPower of the hit; 1 is the baseline
 * @param {number} dealt  damage the hit did, after every multiplier
 * @param {string|null} by  hero id credited with what the status goes on to do
 * @param {number} [last]   how much longer than usual it lasts
 */
export function applyStatus(H, e, element, power, dealt, by, last = 1) {
  if (element === ELEMENT.FIRE) {
    const dps = dealt * E.burnShare * power;
    if (dps >= e.burnDps) {
      e.burnDps = dps;
      e.burnBy = by;
    }
    e.burnFor = E.burnTime * last;
    e.burnT = e.burnFor;
  } else if (element === ELEMENT.FROST) {
    addChill(e, E.chillPerHit * power, last);
  } else if (element === ELEMENT.STORM) {
    e.shockT = E.shockTime * last;
    const near = [];
    const enemies = H.enemies;
    for (let i = 0; i < enemies.length; i++) {
      const o = enemies[i];
      if (o === e || o.dead || isHidden(o.type, o.state)) continue;
      const d = Math.hypot(o.x - e.x, o.y - o.h / 2 - (e.y - e.h / 2));
      if (d > E.arcRadius) continue;
      let at = near.length;
      while (at > 0 && near[at - 1].d > d) at--;
      if (at < E.arcTargets) {
        near.splice(at, 0, { o, d });
        if (near.length > E.arcTargets) near.pop();
      }
    }
    for (const { o } of near) {
      o.shockT = E.shockTime;
      H.hurt(o, dealt * E.arcShare * power, by, 'status', false, element, 0);
    }
  } else if (element === ELEMENT.BLIGHT) {
    const dps = dealt * E.blightShare * power;
    if (dps > e.blightDps) e.blightDps = dps;
  }
}

/** A burning enemy has died: the fire jumps to its neighbours, weaker than it was. */
export function spreadFire(H, e) {
  const dps = e.burnDps * E.igniteShare;
  if (dps < 0.02 * H.healthScale) return;
  const enemies = H.enemies;
  for (let i = 0; i < enemies.length; i++) {
    const o = enemies[i];
    if (o === e || o.dead || Math.abs(o.x - e.x) > E.igniteRadius || Math.abs(o.y - e.y) > E.igniteRadius) continue;
    if (dps > o.burnDps) {
      o.burnDps = dps;
      o.burnBy = e.burnBy;
    }
    o.burnFor = e.burnFor;
    o.burnT = e.burnFor;
  }
}

/** Per-tick upkeep of one enemy's statuses: damage over time, thawing, and how slow the chill and the mud make it. */
export function tickStatuses(H, e) {
  const dt = H.dt;
  if (e.burnT > 0) {
    e.burnT -= dt;
    H.hurt(e, e.burnDps * dt, e.burnBy, 'fire', true, ELEMENT.FIRE, 0);
    if (e.dead) return;
    if (e.burnT <= 0) {
      e.burnT = 0;
      e.burnDps = 0;
    }
  }
  if (e.blightT > 0) {
    e.blightT -= dt;
    H.hurt(e, e.blightStacks * e.blightDps * dt, e.blightBy, 'status', true, ELEMENT.BLIGHT, 0);
    if (e.dead) return;
    if (e.blightT <= 0) {
      e.blightT = 0;
      e.blightStacks = 0;
      e.blightDps = 0;
    }
  }
  if (e.barbT > 0) {
    e.barbT -= dt;
    H.hurt(e, e.barbStacks * e.barbDps * dt, e.barbBy, 'status', true);
    if (e.dead) return;
    if (e.barbT <= 0) {
      e.barbT = 0;
      e.barbStacks = 0;
      e.barbDps = 0;
    }
  }
  if (e.frozenT > 0) {
    e.frozenT -= dt;
    if (e.frozenT <= 0) {
      e.frozenT = 0;
      e.chill = 0;
    }
  } else if (e.chill > 0) {
    e.chill = Math.max(0, e.chill - (E.chillDecay * dt) / e.chillLast);
  }
  if (e.shockT > 0) e.shockT -= dt;
  if (e.mudT > 0) e.mudT -= dt;
  e.slow = e.frozenT > 0 ? 0 : (1 - E.chillSlow * e.chill) * (e.mudT > 0 ? TUNING.mud.slow : 1);
}
