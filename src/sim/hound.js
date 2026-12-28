// The Risen's dog. It runs at a hero faster than anything else on foot, crouches, and springs: over whatever is in the way, and past
// whoever is not there any more. Then it has to pick itself up. They come in from the sides three at a time (director.js).

import { clamp } from '../shared/math.js';
import { TUNING } from '../data/tuning.js';
import { climb, paceOf, setState, walk } from './enemy-ai.js';

const OVERSHOOT = 1.3; // it jumps this much further than it has to

export function hound(H, e, target) {
  const { def } = e;
  const dx = target.x - e.x;
  const dy = target.y - e.y;
  if (e.state === 'windup') {
    walk(H, e, 0, 0);
    if (e.stateT < def.windup) return;
    e.atk += 1;
    setState(e, 'attack');
    const air = (2 * def.springY) / TUNING.gravity;
    e.spring = e.facing * clamp((Math.abs(dx) * OVERSHOOT) / air, def.springX / 2, def.springX);
    e.vx = e.spring;
    e.vy = -def.springY;
    e.onGround = false;
    return;
  }
  if (e.state === 'attack') {
    if (e.knockT <= 0) e.vx = e.spring;
    if (!e.onGround) return;
    e.stunT = def.recover;
    e.cd = def.cooldown / paceOf(e);
    setState(e, 'stun');
    return;
  }
  e.facing = dx >= 0 ? 1 : -1;
  walk(H, e, e.facing, e.speed);
  climb(H, e, e.facing, dx, dy);
  if (e.cd <= 0 && e.onGround && e.knockT <= 0 && Math.abs(dx) <= def.springFar && Math.abs(dy) <= def.springLevel) setState(e, 'windup');
}
