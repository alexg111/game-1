// What the four bosses have in common, whatever each of them does (sexton.js, pitboss.js, escapement.js, bellfounder.js):
//   dazed, whoever brought it about, a boss takes TUNING.boss.dazed times the damage; and heroes can only daze one every so often
//   every phase is seen: a blow that would take a boss past the health its next phase begins at stops there, and nothing hurts or holds
//   it until the new phase has said what it is, which takes the boss `opens` seconds (data/enemies.js) from when it can begin
//   what it is made of can be broken, if `breakable` says so (data/enemies.js): each part goes with what it is used for, for good
// An ordinary enemy made larger, which is what every other champion is, has none of this.

import { TUNING } from '../data/tuning.js';
import { partsLeft } from '../data/enemies.js';

const T = TUNING.boss;

/** The encounter it is the champion of. */
const zoneOf = (H, e) => { const z = H.zones[e.zone]; return z && z.champion === e ? z : null; };

/** Has its encounter reached a phase that it has not opened yet? */
export const isDue = (H, e) => { const z = zoneOf(H, e); return z !== null && z.phase > e.opened; };

/** It opens the phase its encounter has reached. */
export function openPhase(H, e) {
  e.opened = zoneOf(H, e).phase;
  e.safeTill = H.t + e.def.opens;
}

/** Is it between two phases, where nothing hurts it? */
export const isSafe = (H, e) => H.t < e.safeTill || isDue(H, e);

/** What is left of a boss's health after a hit of `damage`. */
export function healthAfter(H, e, damage) {
  if (isSafe(H, e)) return e.hp;
  const z = zoneOf(H, e);
  const next = z && z.phases[z.phase + 1];
  const left = e.hp - damage * (e.stunT > 0 ? T.dazed : 1);
  return next ? Math.max(left, Math.min(e.hp, e.maxHp * next.below)) : left;
}

/** How long a boss is dazed by a hero who would daze anybody else for `time`: not at all if it is not long since the last one. */
export function dazeFor(H, e, time) {
  if (H.t < e.dazeAt) return 0;
  e.dazeAt = H.t + time * T.again;
  return time;
}

/** A hit that has just taken `lost` off a boss landed on these of its parts (bits). Each of them has had as much; the last one left does not break. */
export function wearParts(H, e, bits, lost) {
  const { breakable, partHealth, partDaze } = e.def;
  breakable.forEach(({ bit, stays }, i) => {
    if (stays || !(bits & bit) || e.broken & bit || partsLeft(e.def, e.broken).length < 2) return;
    e.worn[i] += lost;
    if (e.worn[i] < partHealth * e.maxHp) return;
    e.broken |= bit;
    e.stunT = Math.max(e.stunT, partDaze);
  });
}

/** A press has come down on it. */
export function pressBoss(H, e) {
  const { pressed } = e.def;
  if (!pressed || H.t < e.pressAt || isSafe(H, e)) return;
  e.pressAt = H.t + pressed.again;
  e.stunT = Math.max(e.stunT, pressed.daze);
}
