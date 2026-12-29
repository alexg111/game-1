// The Clockwork Host's sweet trolley. It goes one way until there is a wall, the end of the encounter, or nobody left on that side to be
// served; waits, turns, and comes back. It is not after anybody, and it does not stop for anybody either. A hard knock turns it round early.

import { setState, walk } from './enemy-ai.js';

const setOff = (e, way) => { e.facing = way; e.atk += 1; setState(e, 'charge'); };

export function trolley(H, e, target) {
  const { def } = e;
  if (e.state === 'turn') {
    walk(H, e, 0, 0);
    if (e.stateT >= def.turn) setOff(e, -e.facing);
    return;
  }
  if (e.state !== 'charge') {
    setOff(e, target.x >= e.x ? 1 : -1);
    return;
  }
  if (e.knockT > 0 && e.vx * e.facing < 0) e.facing = -e.facing;
  walk(H, e, e.facing, e.speed);
  const zone = H.mission.zones[e.zone] || { x0: 0, x1: H.level.width };
  const end = e.facing > 0 ? zone.x1 - e.w : zone.x0 + e.w;
  if (e.hitWall === e.facing || (e.x - end) * e.facing >= 0 || (e.x - target.x) * e.facing >= def.past) setState(e, 'turn');
}
