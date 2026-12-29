// The Thief: goes for gold that is lying about, fills its bag and runs. Once no hero can see it, it is gone; where it cannot
// get out of sight it digs, which takes a moment that a hard knock spoils. It never touches a hero.
// Gold belongs to each hero's own side (sim/pickups.js), so the heroes tell the horde where theirs lies (HeroState.litter),
// each finds out for itself that a coin has gone, and says so in a report ('robbed'): here only the pieces are counted.

import { surelyUnseen } from '../shared/view.js';
import { climb, hopOver, setState, walk } from './enemy-ai.js';

const GONE = 40; // px out of everybody's sight before it counts as gone

/** The nearest gold a thief can smell: { x, y }, or null. Up and down counts double, since it has to climb. */
function nearestGold(H, e) {
  let best = null;
  let bestD = e.def.nose;
  for (const { litter } of H.living) {
    for (let i = 0; i + 1 < litter.length; i += 2) {
      const d = Math.abs(litter[i] - e.x) + 2 * Math.abs(litter[i + 1] - e.y);
      if (d < bestD) { bestD = d; best = { x: litter[i], y: litter[i + 1] }; }
    }
  }
  return best;
}

/** Off, away from the nearest hero. */
function run(H, e) {
  const { def } = e;
  const zone = H.mission.zones[e.zone];
  const [lo, hi] = zone ? [zone.x0, zone.x1] : [0, H.level.width];
  e.facing = e.flees;
  walk(H, e, e.flees, def.laden);
  hopOver(H, e, e.flees);
  e.ran += H.dt;
  if (H.heroes.every((s) => surelyUnseen(H.mission, s.x, e.x, GONE))) H.leave(e);
  else if ((e.ran >= def.run || e.x < lo + 30 || e.x > hi - 30) && e.onGround && e.knockT <= 0) setState(e, 'dig');
}

/** Advance a thief one tick; `target` is the nearest hero still up, whom it keeps away from. */
export function thief(H, e, target) {
  const { def } = e;
  if (e.waited === undefined) { e.waited = 0; e.since = 0; e.ran = 0; e.flees = 0; }
  if (e.state === 'dig') {
    walk(H, e, 0, 0);
    if (e.stateT >= def.dig) H.leave(e);
    return;
  }
  if (e.flees !== 0) {
    run(H, e);
    return;
  }
  const gold = nearestGold(H, e);
  if (e.bag > 0) e.since += H.dt;
  else if (!gold) e.waited += H.dt;
  if (e.bag >= def.bag || e.since >= def.greed || (e.bag > 0 && !gold) || e.waited >= def.patience) {
    e.flees = target.x > e.x ? -1 : 1;
    return;
  }
  const dx = (gold || target).x - e.x;
  const d = Math.abs(dx);
  e.facing = dx >= 0 ? 1 : -1;
  if (gold) {
    const dir = d > 8 ? e.facing : 0;
    walk(H, e, dir, e.speed);
    climb(H, e, dir, dx, gold.y - e.y);
    return;
  }
  const dir = d < def.lurkMin ? -e.facing : d > def.lurkMax ? e.facing : 0; // nothing yet: it hangs about
  walk(H, e, dir, e.speed);
  hopOver(H, e, dir);
}
