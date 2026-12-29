// The gob who knows a short cut. He digs himself in, which takes a moment that a hard knock spoils, goes along underneath, where nothing
// touches him (ENEMIES.hides), and comes up under whoever he is after. The ground says where a moment before. Then he is out of breath,
// and about for a while with his pick, like anybody else.

import { floorUnder, isTower } from '../shared/view.js';
import { standY } from './level.js';
import { setState, walk } from './enemy-ai.js';

/** Up through the floor, and whoever is on that bit of it. */
function surface(H, e) {
  const { def } = e;
  H.explosions.push({ x: e.x, y: e.y - def.lowH / 2, r: def.blastRadius, damage: def.blastHero * H.damageScale, kind: e.type, element: null }, H.t);
  e.stunT = def.dazed;
  e.timer = def.about;
  e.vy = 0;
  setState(e, 'stun');
}

/** @param {Function} fights  what he does up here (enemy-ai.js). Returns true while he sees to his own movement. */
export function mole(H, e, target, fights) {
  const { def } = e;
  if (e.state === 'under') {
    const dx = target.x - e.x;
    const step = def.digSpeed * H.dt;
    e.facing = dx >= 0 ? 1 : -1;
    e.vx = Math.abs(dx) > step ? e.facing * def.digSpeed : 0;
    e.x += e.vx * H.dt;
    e.y = isTower(H.mission) ? floorUnder(H.mission, e.y) : standY(H.level, e.x);
    if ((Math.abs(dx) <= def.near && e.stateT >= def.least) || e.stateT >= def.most) setState(e, 'fuse');
    return true;
  }
  if (e.state === 'fuse') {
    e.vx = 0;
    if (e.stateT >= def.fuse) surface(H, e);
    return true;
  }
  if (e.state === 'dig') {
    walk(H, e, 0, 0);
    if (e.stateT >= def.dig && e.onGround) setState(e, 'under');
    return false;
  }
  e.timer -= H.dt;
  if (e.state === 'move' && e.timer <= 0 && e.onGround && e.knockT <= 0) {
    setState(e, 'dig');
    return false;
  }
  return fights(H, e, target);
}
