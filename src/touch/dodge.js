// When the left thumb means "dodge", so that the right one can go on shooting. No DOM.
const SWIPE_MS = 200; // down, across and up again within this: a thumb that runs stays down for longer

/**
 * Which way a thumb that has just been lifted swiped: -1, 1, or 0 when that was no swipe.
 * It has to go past the edge of the stick, further than a nudge, and flatter than a jump (see stickUp in jump.js).
 */
export function swipe(dx, dy, ms, reach) {
  return ms < SWIPE_MS && Math.abs(dx) > reach && Math.abs(dy) <= Math.abs(dx) * 0.6 ? Math.sign(dx) : 0;
}
