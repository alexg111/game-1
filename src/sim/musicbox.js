// The Clockwork Host's musical box. It finds its distance, opens its lid, and plays: a few bars, and each bar is a row of slow notes that
// spreads as it comes. The rows are set off against each other, so that there is always somewhere to stand. It takes its turn with the
// archers: nobody is shot at by both.

import { hopOver, onScreen, setState, walk } from './enemy-ai.js';

const TOWARDS = 30; // px over the feet that it plays at

/** Bar number `n` of the piece. */
function play(H, e, target, n) {
  const { def } = e;
  const x = e.x;
  const y = e.y - e.h * 0.9;
  const at = Math.atan2(target.y - TOWARDS - y, target.x - x);
  const gap = def.fan / (def.notes - 1);
  for (let i = 0; i < def.notes; i++) {
    const a = at + (i - (def.notes - 1) / 2 + (n % 2 ? 0.5 : 0)) * gap;
    H.shots.push({ id: H.nextId++, kind: 'note', x, y, vx: Math.cos(a) * def.noteSpeed, vy: Math.sin(a) * def.noteSpeed, damage: def.noteDamage * H.damageScale, life: def.noteLife, size: def.noteSize, ownerId: e.id }, H.t);
  }
}

export function musicbox(H, e, target) {
  const { def } = e;
  const dx = target.x - e.x;
  const d = Math.abs(dx);
  if (e.state === 'windup') {
    walk(H, e, 0, 0);
    if (e.stateT >= def.tell) { setState(e, 'play'); e.played = 0; }
    return;
  }
  if (e.state === 'play') {
    walk(H, e, 0, 0);
    if (e.played < def.bars && e.stateT >= e.played * def.bar) play(H, e, target, e.played++);
    if (e.stateT >= def.bars * def.bar) setState(e, 'move');
    return;
  }
  e.timer -= H.dt;
  e.facing = dx >= 0 ? 1 : -1;
  const seen = onScreen(H, e, target);
  const dir = d < def.holdMin ? -e.facing : d > def.holdMax || !seen ? e.facing : 0;
  walk(H, e, dir, e.speed);
  hopOver(H, e, dir);
  if (e.timer > 0 || dir !== 0 || e.knockT > 0 || !e.onGround || Math.abs(target.y - e.y) > def.sightY || H.t < (H.nextShot.get(target.id) || 0)) return;
  H.nextShot.set(target.id, H.t + def.tell + def.bars * def.bar);
  e.timer = def.rest;
  setState(e, 'windup');
}
