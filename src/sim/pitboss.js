// The Pit Boss, who runs Deepwarren and rings its bell for the next shift. A champion with a state of his own for everything
// he does, each one a tell before it is anything else:
//   windup, attack         brings a pit prop down in front of him, as high as anybody jumps: step back, or get behind him. It can be broken
//   wrench                 the next prop, for that: the roof was using it (roof.js). He sends a cart first, to have his hands free
//   cart                   a cart along the floor, to the wall and back once: jump it, or send it back by dodging into it
//   leap, cling, hang, drop  from the second phase: up to the roof, along it to whoever is nearest, and down on the spot he has marked
//   whistle                from the third: the next shift, along the roof. He also whistles at the start of every phase, which
//                          is when more tunnels open (`phases` in the mission's data)
// Like every enemy he knows heroes only as the link reports them.

import { ENEMY } from '../shared/contracts.js';
import { ceilingOver, floorBelow, holeOver, roofOver } from '../shared/view.js';
import { TUNING } from '../data/tuning.js';
import { isDue, openPhase } from './boss.js';
import { onScreen, setState, walk } from './enemy-ai.js';
import { crowdCap } from './director.js';

const PROP = 1; // its bit in `broken`
const AT_IT = 6; // px from a prop that he can take hold of it, once he has pulled up
const { blastRadius: WIDE } = TUNING.roof;
const REPERTOIRE = [['cart'], ['cart', 'leap'], ['cart', 'leap', 'whistle']]; // by phase; the prop is always to hand

function sendCart(H, e) {
  const { cartSpeed, cartDamage, cartLife, cartSize } = e.def;
  H.shots.push({
    id: H.nextId++, kind: 'cart', x: e.x + e.facing * 40, y: e.y - cartSize, vx: e.facing * cartSpeed, vy: 0,
    damage: cartDamage * H.damageScale, life: cartLife, size: cartSize, turns: 1, ownerId: e.id,
  }, H.t);
}

/** Which prop he goes for with nothing in his hands: the nearest that stands. The last of them he leaves alone. -1: none. */
function nextProp(H, e) {
  const standing = H.props.flatMap((p, i) => (p.left === null ? [i] : []));
  if (!(e.broken & PROP) || standing.length < 2) return -1;
  const off = (i) => Math.abs(H.mission.props[i].x - e.x);
  return standing.reduce((a, b) => (off(b) < off(a) ? b : a));
}

/** Is he out of the way of what is about to come down, were he at `x`? */
const isClear = (H, e, x) => H.props.every((p, i) => { const { x0, x1 } = H.mission.props[i]; return !p.left || Math.abs(x - (x0 + x1) / 2) > WIDE + e.w / 2; });

/** Is there a heap between him and `x`, or one that he is on? A cart would get no further. */
const heapBetween = (H, e, x) => H.level.ramps.some((r) => r.base !== undefined && r.x < Math.max(e.x, x) && r.x + r.w > Math.min(e.x, x));

/** Has a piece of the roof between him and `x` come down? He looks before he goes up, and not after. */
const brokenRoof = (H, e, x) => (H.mission.holes || []).some((o) => o.x0 < Math.max(e.x, x) && o.x1 > Math.min(e.x, x));

/** The next shift: as many of them as there is room for, along the roof, round about whoever he is after; up through the floor where there is none. */
function callShift(H, e, target) {
  const room = crowdCap(H) - H.enemies.length;
  for (let i = 0; i < Math.min(e.def.whistled, room); i++) {
    const side = i % 2 ? -1 : 1;
    const x = target.x + side * (e.def.whistleSpread + i * 60);
    const at = Math.min(H.level.width - 20, Math.max(20, x));
    const hole = holeOver(H.mission, at, e.y);
    H.spawn(ENEMY.RUSHER, at, hole ? floorBelow(H.mission, e.y) : roofOver(H.mission, e.y) + H.kinds[ENEMY.RUSHER].h, { state: hole ? 'spawn' : 'cling', from: 'whistle', zone: e.zone });
  }
}

/** Advance the Pit Boss's behaviour one tick against `target`, the nearest hero still up. True while he is off the floor, where he moves himself. */
export function pitboss(H, e, target) {
  const { def } = e;
  const zone = H.zones[e.zone];
  const phase = Math.min(zone ? zone.phase : 0, REPERTOIRE.length - 1);
  if (e.last === undefined) { e.last = null; e.done = false; }
  e.caught = null;
  const begin = (state) => { setState(e, state); e.last = state; e.done = false; };
  const rest = () => { setState(e, 'move'); e.cd = def.rest[phase] * (e.broken & PROP ? def.sooner : 1); };
  const seen = onScreen(H, e, target); // out of sight he only comes closer, over the floor or over their heads
  /** Once, `at` seconds into the state. */
  const once = (at, act) => { if (!e.done && e.stateT >= at) { e.done = true; if (seen) act(H, e, target); } };
  const aloft = e.state === 'leap' || e.state === 'cling' || e.state === 'hang' || e.state === 'drop';
  const clear = isClear(H, e, e.x);
  if (isDue(H, e) && seen && !aloft && e.state !== 'wrench' && clear) {
    openPhase(H, e);
    begin('whistle');
  }
  const dx = target.x - e.x;
  const next = nextProp(H, e);
  const atIt = next >= 0 && Math.abs(H.mission.props[next].x - e.x) <= AT_IT + (e.vx * e.vx) / (2 * def.accel);
  /** The next prop is as good as his, and what it held up as good as down. */
  const take = () => {
    begin('wrench');
    H.props[next].left = def.wrenchTime + TUNING.roof.falls;
    e.broken &= ~PROP;
    e.worn[0] = 0;
    e.sent = false;
  };
  const floor = floorBelow(H.mission, e.y);
  const high = ceilingOver(H.mission, e.x, floor) + e.h;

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
      if (e.sent && e.done) take(); // that should keep whoever it is busy
      else if (e.stateT >= def.cartTime) rest();
      return false;
    case 'wrench':
      walk(H, e, 0, 0);
      if (e.stateT >= def.wrenchTime) rest();
      return false;
    case 'whistle':
      walk(H, e, 0, 0);
      once(def.whistleAt, callShift);
      if (e.stateT >= def.whistleTime) rest();
      return false;
    case 'leap': {
      if (e.stateT < def.crouch) { walk(H, e, 0, 0); return false; }
      const u = Math.min(1, (e.stateT - def.crouch) / def.leapTime);
      e.vx = 0;
      e.y = floor + (high - floor) * (1 - (1 - u) * (1 - u));
      if (u >= 1) setState(e, 'cling');
      return true;
    }
    case 'cling':
      e.facing = dx >= 0 ? 1 : -1;
      e.vx = Math.abs(dx) < 16 || e.stateT >= def.roofTime ? 0 : e.facing * def.roofSpeed * e.slow;
      e.x += e.vx * H.dt;
      if (holeOver(H.mission, e.x, floor)) setState(e, 'drop'); // so much for that
      else if (e.vx === 0) setState(e, 'hang');
      return true;
    case 'hang':
      e.vx = 0;
      if (e.stateT >= def.hang || holeOver(H.mission, e.x, floor)) setState(e, 'drop');
      return true;
    case 'drop': {
      const u = Math.min(1, e.stateT / def.dropTime);
      e.y = high + (floor - high) * u * u;
      if (u < 1) return true;
      e.vy = 0;
      if (holeOver(H.mission, e.x, floor)) Object.assign(e, { caught: 'hole', stunT: def.slipped });
      else {
        H.explosions.push({ x: e.x, y: e.y - e.h / 2, r: def.blastRadius, damage: def.blastHero * H.damageScale, kind: ENEMY.PITBOSS, element: null }, H.t);
        e.stunT = def.recover;
      }
      setState(e, 'stun');
      e.cd = def.rest[phase];
      return true;
    }
    default: {
      if (!clear) { // out from under it by the shorter way, and never mind what slows him
        const side = isClear(H, e, e.x - 200) && !isClear(H, e, e.x + 200) ? -1 : 1;
        e.facing = side;
        walk(H, e, side, def.clear / e.slow);
        return false;
      }
      if (next >= 0 && !atIt) { // for another one
        e.facing = Math.sign(H.mission.props[next].x - e.x);
        walk(H, e, e.facing, def.hurry);
        return false;
      }
      e.facing = dx >= 0 ? 1 : -1;
      if (atIt) {
        walk(H, e, 0, 0);
        if (e.sent) take(); else { e.sent = true; begin('cart'); }
        return false;
      }
      walk(H, e, Math.abs(dx) > def.reach * 0.6 && isClear(H, e, e.x + e.facing * 40) ? e.facing : 0, def.speedMin + (def.speedMax - def.speedMin) * (phase / 2));
      if (e.cd > 0) return false;
      if (!(e.broken & PROP) && e.last !== 'windup' && Math.abs(dx) <= def.reach * 0.85 && Math.abs(target.y - e.y) <= def.reachUp) { begin('windup'); return false; }
      const choice = REPERTOIRE[phase].filter((s) => (s !== e.last || REPERTOIRE[phase].length === 1) && (seen || s === 'leap')
        && !(s === 'leap' && brokenRoof(H, e, target.x)) && !(s === 'cart' && heapBetween(H, e, target.x)));
      if (choice.length > 0) begin(H.rng.pick(choice));
      return false;
    }
  }
}
