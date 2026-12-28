// The Standing Army's ballista: a very large crossbow, and the two who are answerable for it. They keep their distance and take aim for a
// good long time, and the line they are aiming along is there to be seen (EnemyView.aim). For the last part of it they have stopped
// following and are arguing about the catch: that is the moment to be somewhere else.

import { hopOver, onScreen, setState, walk } from './enemy-ai.js';

const line = (e, target) => Math.atan2(target.y - 30 - (e.y - e.def.muzzle), target.x - e.x);

function loose(H, e) {
  const { def } = e;
  H.shots.push({
    id: H.nextId++, kind: 'bolt', x: e.x, y: e.y - def.muzzle, vx: Math.cos(e.aim) * def.boltSpeed, vy: Math.sin(e.aim) * def.boltSpeed,
    damage: def.boltDamage * H.damageScale, life: def.boltLife, size: def.boltSize, ownerId: e.id,
  }, H.t);
}

export function ballista(H, e, target) {
  const { def } = e;
  const dx = target.x - e.x;
  const d = Math.abs(dx);
  if (e.state === 'windup') {
    walk(H, e, 0, 0);
    if (e.stateT < def.tell - def.sets) {
      if (!onScreen(H, e, target)) { setState(e, 'move'); return; }
      e.facing = dx >= 0 ? 1 : -1;
      e.aim = line(e, target);
    } else if (e.stateT >= def.tell) {
      loose(H, e);
      e.atk += 1;
      setState(e, 'attack');
    }
    return;
  }
  if (e.state === 'attack') {
    walk(H, e, 0, 0);
    if (e.stateT >= def.attackTime) setState(e, 'move');
    return;
  }
  e.aim = null;
  e.timer -= H.dt;
  e.facing = dx >= 0 ? 1 : -1;
  const seen = onScreen(H, e, target);
  const dir = d < def.holdMin ? -e.facing : d > def.holdMax || !seen ? e.facing : 0;
  walk(H, e, dir, e.speed);
  hopOver(H, e, dir);
  if (e.timer > 0 || !seen || e.knockT > 0 || !e.onGround || Math.abs(target.y - e.y) > def.sightY || H.t < (H.nextShot.get(target.id) || 0)) return;
  H.nextShot.set(target.id, H.t + def.shotGap);
  e.timer = def.shotEvery * H.rng.range(0.92, 1.12);
  setState(e, 'windup');
  e.aim = line(e, target);
}
