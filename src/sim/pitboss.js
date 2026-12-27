// The Pit Boss, who runs Deepwarren and rings its bell for the next shift. A champion with a state of his own for everything
// he does, each one a tell before it is anything else:
//   windup, attack         brings a pit prop down in front of him, as high as anybody jumps: step back, or get behind him
//   cart                   a cart along the floor, to the wall and back once: jump it, or send it back
//   leap, cling, hang, drop  from the second phase: up to the roof, along it to whoever is nearest, and down on the spot he has marked
//   whistle                from the third: the next shift, along the roof. He also whistles at the start of every phase, which
//                          is when more tunnels open (`phases` in the mission's data)
// Like every enemy he knows heroes only as the link reports them.

import { ENEMY } from '../shared/contracts.js';
import { roofOver } from '../shared/view.js';
import { ENEMIES } from '../data/enemies.js';
import { onScreen, setState, walk } from './enemy-ai.js';
import { crowdCap } from './director.js';

const REPERTOIRE = [['cart'], ['cart', 'leap'], ['cart', 'leap', 'whistle']]; // by phase; the prop is always to hand

function sendCart(H, e) {
  const { cartSpeed, cartDamage, cartLife, cartSize } = e.def;
  H.shots.push({
    id: H.nextId++, kind: 'cart', x: e.x + e.facing * 40, y: e.y - cartSize, vx: e.facing * cartSpeed, vy: 0,
    damage: cartDamage * H.damageScale, life: cartLife, size: cartSize, turns: 1, ownerId: e.id,
  }, H.t);
}

/** The next shift: as many of them as there is room for, along the roof, round about whoever he is after. */
function callShift(H, e, target) {
  const y = roofOver(H.mission, e.y) + ENEMIES[ENEMY.RUSHER].h;
  const room = crowdCap(H) - H.enemies.length;
  for (let i = 0; i < Math.min(e.def.whistled, room); i++) {
    const side = i % 2 ? -1 : 1;
    const x = target.x + side * (e.def.whistleSpread + i * 60);
    H.spawn(ENEMY.RUSHER, Math.min(H.level.width - 20, Math.max(20, x)), y, { state: 'cling', from: 'whistle', zone: e.zone });
  }
}

/** Advance the Pit Boss's behaviour one tick against `target`, the nearest hero still up. True while he is off the floor, where he moves himself. */
export function pitboss(H, e, target) {
  const { def } = e;
  const zone = H.zones[e.zone];
  const phase = Math.min(zone ? zone.phase : 0, REPERTOIRE.length - 1);
  if (e.last === undefined) { e.phase = 0; e.last = null; e.done = false; e.floor = e.y; }
  const begin = (state) => { setState(e, state); e.last = state; e.done = false; };
  const rest = () => { setState(e, 'move'); e.cd = def.rest[phase]; };
  const seen = onScreen(H, e, target); // out of sight he only comes closer, over the floor or over their heads
  /** Once, `at` seconds into the state. */
  const once = (at, act) => { if (!e.done && e.stateT >= at) { e.done = true; if (seen) act(H, e, target); } };
  const aloft = e.state === 'leap' || e.state === 'cling' || e.state === 'hang' || e.state === 'drop';
  if (phase > e.phase && seen && !aloft) {
    e.phase = phase;
    begin('whistle');
  }
  const dx = target.x - e.x;
  const high = roofOver(H.mission, e.floor) + e.h;

  switch (e.state) {
    case 'windup':
      walk(H, e, 0, 0);
      if (e.stateT >= def.windup) { e.atk += 1; setState(e, 'attack'); }
      return false;
    case 'attack':
      walk(H, e, 0, 0);
      if (e.stateT >= def.attackTime) rest();
      return false;
    case 'cart':
      walk(H, e, 0, 0);
      once(def.cartAt, sendCart);
      if (e.stateT >= def.cartTime) rest();
      return false;
    case 'whistle':
      walk(H, e, 0, 0);
      once(def.whistleAt, callShift);
      if (e.stateT >= def.whistleTime) rest();
      return false;
    case 'leap': {
      if (e.stateT < def.crouch) { walk(H, e, 0, 0); e.floor = e.y; return false; }
      const u = Math.min(1, (e.stateT - def.crouch) / def.leapTime);
      e.vx = 0;
      e.y = e.floor + (high - e.floor) * (1 - (1 - u) * (1 - u));
      if (u >= 1) setState(e, 'cling');
      return true;
    }
    case 'cling':
      e.facing = dx >= 0 ? 1 : -1;
      e.vx = Math.abs(dx) < 16 || e.stateT >= def.roofTime ? 0 : e.facing * def.roofSpeed * e.slow;
      e.x += e.vx * H.dt;
      if (e.vx === 0) setState(e, 'hang');
      return true;
    case 'hang':
      e.vx = 0;
      if (e.stateT >= def.hang) setState(e, 'drop');
      return true;
    case 'drop': {
      const u = Math.min(1, e.stateT / def.dropTime);
      e.y = high + (e.floor - high) * u * u;
      if (u < 1) return true;
      e.vy = 0;
      H.explosions.push({ x: e.x, y: e.y - e.h / 2, r: def.blastRadius, damage: def.blastHero * H.damageScale, kind: ENEMY.PITBOSS, element: null }, H.t);
      e.stunT = def.recover;
      setState(e, 'stun');
      e.cd = def.rest[phase];
      return true;
    }
    default: {
      e.facing = dx >= 0 ? 1 : -1;
      walk(H, e, Math.abs(dx) > def.reach * 0.6 ? e.facing : 0, def.speedMin + (def.speedMax - def.speedMin) * (phase / 2));
      if (e.cd > 0) return false;
      if (e.last !== 'windup' && Math.abs(dx) <= def.reach * 0.85 && Math.abs(target.y - e.y) <= def.reachUp) { begin('windup'); return false; }
      const choice = REPERTOIRE[phase].filter((s) => (s !== e.last || REPERTOIRE[phase].length === 1) && (seen || s === 'leap'));
      if (choice.length > 0) begin(H.rng.pick(choice));
      return false;
    }
  }
}
