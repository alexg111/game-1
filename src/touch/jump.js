// When the left thumb means "jump". No DOM.
import { heightOn } from '../sim/level.js';

const TAP_HOLD = 22; // ticks a tap holds the jump: about the time to the top, so that a tap is a full jump

/** Is the stick far enough up? It takes less to stay up than to get there, so a trembling thumb does not spend the air jump. */
export function stickUp(was, dx, dy, reach) {
  return -dy > reach * (was ? 0.4 : 0.75) && -dy > Math.abs(dx) * 0.6;
}

/** The jump button that taps and flicks press. A new one in the middle of a tap lets go for a tick first, so that it counts. */
export function createJump() {
  let left = 0;
  let gap = false;
  return {
    tap() { gap = left > 0; left = TAP_HOLD; },
    flick() { gap = left > 0; left = 0; },
    /** Once a tick. @param {boolean} up is the stick up? */
    read(up) {
      if (gap) { gap = false; return false; }
      if (left > 0) { left--; return true; }
      return up;
    },
  };
}

/** Is the hero standing on something that down + jump drops through? */
export function onLedge(view) {
  const me = view.heroes.find((h) => h.id === view.me);
  const { platforms, ramps = [] } = view.mission;
  return platforms.some((p) => p.oneWay && Math.abs(p.y - me.y) < 1.5 && me.x > p.x - 14 && me.x < p.x + p.w + 14)
    || ramps.some((r) => r.oneWay && me.x >= r.x && me.x <= r.x + r.w && Math.abs(heightOn(r, me.x) - me.y) < 1.5);
}
