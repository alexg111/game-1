// A hold-out goes by rounds, each with a wave of its own (sim/director.js). Where it has got to follows from its clock alone, so
// both sides, the HUD and whoever takes the horde over work it out from that, and nothing else about it is published.

import { TUNING } from '../data/tuning.js';

const EXACT = 1e-6; // a clock that is added up a tick at a time

/** Has a holdout's clock got to `from` seconds into it? */
export const isPast = (lock, timeLeft, from) => lock.seconds - timeLeft >= from - EXACT;

/**
 * @param {{lock:{seconds:number}, round?:number, phases?:{from:number, round?:number}[]}} zone  one with a holdout lock
 * @param {number} timeLeft  what its clock says
 * @returns {{wave:number, waves:number, since:number, left:number}}  the wave it is at (1-based), of how many; seconds since that one was due, and until the next is, or the end
 */
export function roundAt(zone, timeLeft) {
  const { seconds } = zone.lock;
  const gone = seconds - timeLeft;
  const now = { wave: 1, waves: 0, since: 0, left: 0 };
  for (let at = 0; at < seconds - EXACT; now.waves++) {
    const phase = (zone.phases || []).findLast((p) => p.from <= at + EXACT);
    const next = at + ((phase && phase.round) || zone.round || TUNING.holdout.round);
    if (isPast(zone.lock, timeLeft, at)) Object.assign(now, { wave: now.waves + 1, since: gone - at, left: Math.min(next, seconds) - gone });
    at = next;
  }
  return now;
}
