// Something thrown high, over whatever is in the way (FACTIONS.lobs). It is a hostile shot like any other, so that it can be shoved back
// or stopped by a shield, except that it falls; and where it will come down is marked from the moment it leaves the hand.

import { clamp } from '../shared/math.js';
import { surfaceBelow } from './level.js';

const HAND = 0.9; // of the thrower's height
const OFF = 10; // px off the floor that it is when it lands: about the middle of it

export function lob(H, e, target) {
  const { time, gravity, radius, spread } = H.faction.lobs;
  const { def } = e;
  const x = e.x + e.facing * 14;
  const y = e.y - e.h * HAND;
  const to = clamp(target.x + H.rng.range(-spread, spread), 20, H.level.width - 20);
  const floor = surfaceBelow(H.level, to, target.y - 4);
  const vx = (to - x) / time;
  const vy = (floor - OFF - y) / time - (gravity * time) / 2;
  e.aim = Math.atan2(vy, vx);
  H.shots.push({ id: H.nextId++, kind: H.faction.shot, x, y, vx, vy, damage: def.shotDamage * H.damageScale, life: time, size: def.shotSize, ownerId: e.id, g: gravity, blast: radius }, H.t);
  H.marks.push({ id: H.nextId++, ownerId: 0, x: to, y: floor - OFF, r: radius, after: time, what: 'lob' }, H.t);
}
