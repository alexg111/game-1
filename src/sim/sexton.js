// The Sexton, who digs the Barrowfields' graves and rings its bell. A champion with a state of his own for everything
// he does, each one a tell before it is anything else:
//   windup, attack  sweeps the spade low in front of him: stand back, get behind him, or jump it
//   throw           a spadeful of earth in a fan, slow enough to bat back
//   under, fuse     from the second phase: digs himself in, comes up under the nearest hero, and marks the spot first
//   ring            from the third: pulls the rope, and the sound runs along the floor both ways. He also rings at the
//                   start of every phase, which is when more graves open (`phases` in the mission's data)
// Like every enemy he knows heroes only as the link reports them.

import { ENEMY } from '../shared/contracts.js';
import { isDue, openPhase } from './boss.js';
import { onScreen, setState, walk } from './enemy-ai.js';

const REPERTOIRE = [['throw'], ['throw', 'under'], ['throw', 'under', 'ring']]; // by phase; the spade is always to hand

function throwEarth(H, e, target) {
  const { clods, clodFan, clodSpeed, clodDamage, clodLife, clodSize } = e.def;
  const x = e.x + e.facing * 34;
  const y = e.y - 96;
  const aim = Math.atan2(target.y - 30 - y, target.x - x);
  for (let i = 0; i < clods; i++) {
    const a = aim + (i / (clods - 1) - 0.5) * clodFan;
    H.shots.push({
      id: H.nextId++, kind: 'clod', x, y, vx: Math.cos(a) * clodSpeed, vy: Math.sin(a) * clodSpeed,
      damage: clodDamage * H.damageScale, life: clodLife, size: clodSize, ownerId: e.id,
    }, H.t);
  }
}

function sendRipples(H, e) {
  const { rippleSpeed, rippleDamage, rippleLife, rippleSize } = e.def;
  for (const dir of [-1, 1]) {
    H.shots.push({
      id: H.nextId++, kind: 'ripple', x: e.x + dir * 30, y: e.y - rippleSize, vx: dir * rippleSpeed, vy: 0,
      damage: rippleDamage * H.damageScale, life: rippleLife, size: rippleSize, ownerId: e.id,
    }, H.t);
  }
}

/** Advance the Sexton's behaviour one tick against `target`, the nearest hero still up. */
export function sexton(H, e, target) {
  const { def } = e;
  const zone = H.zones[e.zone];
  const phase = Math.min(zone ? zone.phase : 0, REPERTOIRE.length - 1);
  if (e.last === undefined) { e.last = null; e.done = false; }
  const begin = (state) => { setState(e, state); e.last = state; e.done = false; };
  const rest = () => { setState(e, 'move'); e.cd = def.rest[phase]; };
  /** Once, `at` seconds into the state. */
  const once = (at, act) => { if (!e.done && e.stateT >= at) { e.done = true; if (onScreen(H, e, target)) act(H, e, target); } };
  const seen = onScreen(H, e, target); // out of sight he only comes closer, over the boards or under them
  if (isDue(H, e) && seen && e.state !== 'under' && e.state !== 'fuse') {
    openPhase(H, e);
    begin('ring');
  }
  const dx = target.x - e.x;

  switch (e.state) {
    case 'windup':
      walk(H, e, 0, 0);
      if (e.stateT >= def.windup) { e.atk += 1; setState(e, 'attack'); }
      break;
    case 'attack':
      walk(H, e, 0, 0);
      if (e.stateT >= def.attackTime) rest();
      break;
    case 'throw':
      walk(H, e, 0, 0);
      once(def.throwAt, throwEarth);
      if (e.stateT >= def.throwTime) rest();
      break;
    case 'ring':
      walk(H, e, 0, 0);
      once(def.ringAt, sendRipples);
      if (e.stateT >= def.ringTime) rest();
      break;
    case 'under':
      if (e.stateT < def.sink) e.vx = 0;
      else if (Math.abs(dx) < 16 || e.stateT >= def.digTime) { e.vx = 0; setState(e, 'fuse'); } else e.vx = Math.sign(dx) * def.digSpeed * e.slow;
      break;
    case 'fuse':
      e.vx = 0;
      if (e.stateT < def.fuse) break;
      H.explosions.push({ x: e.x, y: e.y - e.h / 2, r: def.blastRadius, damage: def.blastHero * H.damageScale, kind: ENEMY.SEXTON, element: null }, H.t);
      e.stunT = def.recover;
      setState(e, 'stun');
      e.cd = def.rest[phase];
      break;
    default: {
      e.facing = dx >= 0 ? 1 : -1;
      walk(H, e, Math.abs(dx) > def.reach * 0.6 ? e.facing : 0, def.speedMin + (def.speedMax - def.speedMin) * (phase / 2));
      if (e.cd > 0) break;
      if (e.last !== 'windup' && Math.abs(dx) <= def.reach * 0.85 && Math.abs(target.y - e.y) <= def.reachUp) { begin('windup'); break; }
      const choice = REPERTOIRE[phase].filter((s) => (s !== e.last || REPERTOIRE[phase].length === 1) && (seen || s === 'under'));
      if (choice.length > 0) begin(H.rng.pick(choice));
    }
  }
}
