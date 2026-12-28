// The Risen's great-aunt. Faded, she drifts straight at a hero, through whatever is in between, and nothing touches her
// (ENEMIES.hides). To say what she thinks she has to be there: she gathers herself, which is a tell, and says it, all round her.
// Afterwards she is upset, and stays where she can be hit until it has passed.

import { approach, clamp } from '../shared/math.js';
import { roofOver } from '../shared/view.js';
import { paceOf, setState } from './enemy-ai.js';

const BOB = 14; // px she goes up and down by

export function ghost(H, e, target) {
  const { def, state } = e;
  const { dt } = H;
  let vx = 0;
  let vy = Math.cos(H.t * 2.4 + e.phase) * BOB;
  if (!target) {
    if (state !== 'move') setState(e, 'move');
  } else if (state === 'fade') {
    const dx = target.x - e.x;
    const dy = target.y - 4 - e.y;
    const d = Math.hypot(dx, dy) || 1;
    vx = (dx / d) * e.speed * paceOf(e);
    vy += (dy / d) * e.speed * paceOf(e);
    e.facing = dx >= 0 ? 1 : -1;
    if (d <= def.near && e.stateT >= def.least) setState(e, 'windup');
  } else if (state === 'windup') {
    if (e.stateT >= def.windup) {
      e.atk += 1;
      setState(e, 'attack');
    }
  } else if (state === 'attack') {
    if (e.stateT >= def.attackTime) {
      setState(e, 'move');
      e.timer = def.sulk;
    }
  } else {
    e.timer -= dt;
    vx = Math.sign(e.x - target.x) * def.sulkSpeed * e.slow;
    if (e.timer <= 0 && e.knockT <= 0) setState(e, 'fade');
  }
  e.vx = approach(e.vx, vx, def.accel * dt);
  e.vy = approach(e.vy, vy, def.accel * dt);
  e.x = clamp(e.x + e.vx * dt, e.w / 2, H.level.width - e.w / 2);
  e.y = Math.max(roofOver(H.mission, e.y) + e.h, Math.min(H.level.groundY, e.y + e.vy * dt));
}
