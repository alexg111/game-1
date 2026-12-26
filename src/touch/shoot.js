// The phone's Shoot button: tap for a shot, hold for a bigger one. No DOM.
import { BASE_BY_ID } from '../data/items.js';

const OWED = 21; // ticks a tap waits for a weapon that is still recovering

/** On a phone, a weapon that would keep firing while held charges instead, by the longbow's numbers. */
export function withCharge(stats) {
  if (stats.primary.mode !== 'auto') return stats;
  const { chargeTime, chargeMult } = BASE_BY_ID.longbow.weapon;
  return { ...stats, primary: { ...stats.primary, mode: 'charge', chargeTime, chargeMult } };
}

export function createTrigger() {
  let down = false;
  let owed = 0;
  return {
    press() { down = true; owed = OWED; },
    release() { down = false; },
    /** Once a tick. @param {number} charge what the hero's weapon shows: above 0, it has taken the press */
    read(charge) {
      if (charge > 0) owed = 0;
      const fire = down || owed > 0;
      if (owed > 0) owed--;
      return fire;
    },
  };
}
