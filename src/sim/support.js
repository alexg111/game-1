// The Support: hangs back like an archer and never touches a hero. When somebody near it could do with it, it says so (a tell
// that a hard knock or a stun breaks), and then heals the wounded, hurries everybody along for a while and has the fallen up at
// once. Champions do not listen. Nothing in here knows whose dead, or whose machines, it looks after: the numbers are in
// data/enemies.js and the looks in the faction's skins.

import { ENEMY } from '../shared/contracts.js';
import { hopOver, onScreen, paceOf, reassemble, setState, walk } from './enemy-ai.js';

const EDGE = 60; // px

/** Whoever in earshot could do with a word from it. */
const needy = (H, e) => H.enemies.filter((o) => o !== e && !o.dead && !o.dying && !o.champion && o.type !== ENEMY.SUPPORT
  && Math.hypot(o.x - e.x, o.y - e.y) <= e.def.hears && (o.type === ENEMY.PILE || o.hp < o.maxHp || o.cheerT <= 0));

function cheer(H, e) {
  const { heal, haste, cheer: time } = e.def;
  for (const o of needy(H, e)) {
    if (o.type === ENEMY.PILE) { reassemble(H, o); continue; }
    o.hp = Math.min(o.maxHp, o.hp + heal * (H.faction.repairs || 1) * H.healthScale);
    if (o.cheerT <= 0) o.haste *= haste;
    o.cheerT = time;
    o.cheerBy = haste;
  }
  H.cheers.push({ x: e.x, y: e.y - e.h / 2, r: e.def.hears }, H.t);
}

/** Is this the way out of its own encounter? One who is the goal of it does not get to leave. */
function leaving(H, e, dir) {
  const { x0, x1 } = H.mission.zones[e.zone];
  return dir < 0 ? e.x < x0 + EDGE : dir > 0 && e.x > x1 - EDGE;
}

/** Advance a support one tick against `target`, the nearest hero still up. */
export function support(H, e, target) {
  const { def } = e;
  const dx = target.x - e.x;
  const seen = onScreen(H, e, target);
  if (e.state === 'windup') {
    walk(H, e, 0, 0);
    if (e.stateT < def.tell) return;
    if (seen) cheer(H, e);
    setState(e, seen ? 'attack' : 'move');
    return;
  }
  if (e.state === 'attack') {
    walk(H, e, 0, 0);
    if (e.stateT >= def.attackTime) setState(e, 'move');
    return;
  }
  e.facing = dx >= 0 ? 1 : -1;
  const d = Math.abs(dx);
  let dir = d < def.holdMin ? -e.facing : d > def.holdMax || !seen ? e.facing : 0;
  if (e.champion && leaving(H, e, dir)) dir = 0;
  walk(H, e, dir, e.speed);
  hopOver(H, e, dir);
  if (e.cd <= 0 && e.knockT <= 0 && seen && needy(H, e).length > 0) {
    setState(e, 'windup');
    e.cd = def.every / paceOf(e); // from here on, so that one that is interrupted has to wait as well
  }
}
