// The Standing Army's balloon: a bed sheet, a laundry basket and somebody with a good head for heights. It keeps over a hero and lets
// things fall, straight down, on a spot that is marked from the moment they are let go. A roof or a ledge is as good as an umbrella.
// When it is popped the basket comes down by itself, on whoever is below (traps.js).

import { approach, clamp } from '../shared/math.js';
import { onScreen, paceOf, setState } from './enemy-ai.js';
import { surfaceBelow } from './level.js';

const OFF = 10; // px off the floor that something is when it lands: about the middle of it
const EASE = 1.6; // how readily it comes round to where it wants to be

function letGo(H, e) {
  const { def } = e;
  const y = e.y + 6;
  const floor = surfaceBelow(H.level, e.x, y) - OFF;
  const time = Math.sqrt((2 * Math.max(1, floor - y)) / def.dropG);
  H.shots.push({ id: H.nextId++, kind: 'sandbag', x: e.x, y, vx: 0, vy: 0, damage: def.dropDamage * H.damageScale, life: time, size: def.dropSize, ownerId: e.id, g: def.dropG, blast: def.dropRadius }, H.t);
  H.marks.push({ id: H.nextId++, ownerId: 0, x: e.x, y: floor, r: def.dropRadius, after: time, what: 'lob' }, H.t);
}

export function balloon(H, e, target) {
  const { def } = e;
  const { dt } = H;
  let vx = 0;
  let vy = Math.cos(H.t * 1.7 + e.phase) * 10;
  if (!target) {
    if (e.state !== 'move') setState(e, 'move');
  } else if (e.state === 'windup') {
    if (e.stateT >= def.tell) {
      letGo(H, e);
      setState(e, 'attack');
    }
  } else if (e.state === 'attack') {
    if (e.stateT >= def.attackTime) setState(e, 'move');
  } else {
    const speed = e.speed * e.slow * paceOf(e);
    const dx = target.x + e.offset * 0.3 - e.x;
    vx = clamp(dx * EASE, -speed, speed);
    vy += clamp((target.y - e.hover - e.y) * EASE, -speed, speed);
    e.facing = target.x >= e.x ? 1 : -1;
    e.timer -= dt;
    if (e.timer <= 0 && e.knockT <= 0 && Math.abs(target.x - e.x) <= def.above && target.y - e.y > 80 && onScreen(H, e, target)) {
      e.timer = def.dropEvery * H.rng.range(0.9, 1.2);
      setState(e, 'windup');
    }
  }
  e.vx = approach(e.vx, vx, def.accel * dt);
  e.vy = approach(e.vy, vy, def.accel * dt);
  e.x = clamp(e.x + e.vx * dt, e.w / 2, H.level.width - e.w / 2);
  e.y = Math.min(H.level.groundY, e.y + e.vy * dt);
}
