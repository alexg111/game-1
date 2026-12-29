// The Bellfounder, who hung every one of them, and keeps the last. A champion with a state of its own for everything he does, each one a
// tell before it is anything else:
//   windup, attack   brings the ladle round in front of him: step back, or get behind him
//   pour             tips it out: bronze runs along the floor the way he is facing (from one third, both ways), where it was marked, and
//                    burns until it has set. Get off the floor. Then he has to see to the ladle, and that is the time to hit him
//   peal             a row of bells comes down from one wall to the other, one after another. One of them was cracked, and is not in it
//   muster           in the second phase, and to begin it: hangs small bells that ring for more of the army (sim/traps.js) until somebody
//                    hits them. One that comes down on him dazes him. More tents open with each phase (`phases` in the mission's data)
//   tip              to begin the third: tips the furnace. The bronze comes up over the floor (bronze.js), and he goes up ahead of it on a
//                    hoist between two chains. The ladle hangs on one of them and his row of bells on the other. One can be broken, and
//                    what he does with that is over; the other stays, and comes sooner
// Where there is nothing to tip, the third phase is as the second.
// He has a bell on his head, and hears nothing. Like every enemy he knows heroes only as the link reports them.

import { approach } from '../shared/math.js';
import { partsLeft } from '../data/enemies.js';
import { isDue, openPhase } from './boss.js';
import { onScreen, setState, walk } from './enemy-ai.js';
import { surfaceBelow } from './level.js';
import { mark } from './marks.js';
import { hang } from './traps.js';

const REPERTOIRE = [['pour', 'peal'], ['pour', 'peal', 'muster'], ['pour', 'peal', 'muster']]; // by phase; the ladle is always to hand
const ON = { pour: 'ladle', windup: 'ladle', peal: 'bells' }; // what he does up there, and which chain that hangs on
const EDGE = 80; // px from the walls

const musterBells = (H) => H.traps.some((p) => p.kind === 'muster' && p.state === 'hang');

/** On the hoist he is wherever that is, whatever becomes of him: in the middle of the room, a little under the ledge that is next to stand on. */
export function hoist(H, e, up) {
  const { floor, x } = H.mission.bronze;
  const { hoistSpeed, hoistHigh } = e.def;
  e.x = approach(e.x, x, hoistSpeed * H.dt);
  e.y = approach(e.y, floor - up - hoistHigh, hoistSpeed * H.dt);
  e.vx = 0;
  e.vy = 0;
}

/** Where the bronze will run, and when each stretch of it gets there. */
function runOf(e, dirs, left, right) {
  const { pourLong, pourStep, pourAt, pourEvery } = e.def;
  const run = [];
  for (const dir of dirs) {
    for (let i = 0; i * pourStep < pourLong; i++) {
      const x = e.x + dir * (56 + i * pourStep);
      if (x > left + 20 && x < right - 20) run.push({ x, at: pourAt + i * pourEvery });
    }
  }
  return run.sort((a, b) => a.at - b.at);
}

/** Advance the Bellfounder's behaviour one tick against `target`, the nearest hero still up. */
export function bellfounder(H, e, target) {
  const { def } = e;
  const zone = H.zones[e.zone];
  const { x0: left, x1: right, floor = H.level.groundY } = H.mission.zones[e.zone] || { x0: 0, x1: H.level.width };
  const phase = Math.min(zone ? zone.phase : 0, REPERTOIRE.length - 1);
  if (e.last === undefined) { e.last = null; e.done = 0; e.run = []; }
  const begin = (state) => { setState(e, state); e.last = state; e.done = 0; };
  const rest = () => { setState(e, 'move'); e.cd = pause; };
  const seen = onScreen(H, e, target); // out of sight he only comes closer
  const aloft = H.bronze !== null;
  const pause = def.rest[phase] * (aloft && e.broken ? def.sooner : 1);
  /** What he sends down lands on the floor, and from the hoist on whatever there is at the height of whoever he is after. */
  const landing = (x) => (aloft ? surfaceBelow(H.level, x, target.y - 2) : floor);
  if (isDue(H, e) && seen && (e.onGround || aloft)) {
    openPhase(H, e);
    begin(phase === 2 && H.mission.bronze ? 'tip' : 'muster');
  }
  const dx = target.x - e.x;

  switch (e.state) {
    case 'windup':
      walk(H, e, 0, 0);
      if (e.stateT >= def.windup) { e.atk += 1; setState(e, 'attack'); }
      return;
    case 'attack':
      walk(H, e, 0, 0);
      if (e.stateT >= def.attackTime) rest();
      return;
    case 'pour':
      walk(H, e, 0, 0);
      if (e.done === 0) {
        e.done = 1;
        e.facing = dx >= 0 ? 1 : -1;
        e.run = runOf(e, phase === 2 ? [e.facing, -e.facing] : [e.facing], left, right);
        for (const p of e.run) mark(H, e, { x: p.x, y: (p.y = landing(p.x)) - 8, r: def.moltenRadius, after: p.at, what: 'pour' });
      }
      while (e.run.length > 0 && e.stateT >= e.run[0].at) {
        const { x, y } = e.run.shift();
        H.hazards.push({ id: H.nextId++, x, y, r: def.moltenRadius, ttl: def.moltenTime, damage: def.moltenDamage * H.damageScale, element: 'fire' });
      }
      if (e.run.length === 0 && e.stateT >= def.pourTime) {
        e.stunT = def.empty;
        setState(e, 'stun');
        e.cd = pause;
      }
      return;
    case 'peal': {
      walk(H, e, 0, 0);
      const n = Math.floor((right - left - 2 * EDGE) / def.pealWide) + 1;
      if (e.stateT < H.dt * 1.5) {
        e.dir = H.rng.next() < 0.5 ? 1 : -1;
        e.cracked = 2 + Math.floor(H.rng.next() * (n - 4)); // never one by a wall
      }
      while (e.done < n && e.stateT >= def.pealAt + e.done * def.peal) {
        const x = (e.dir > 0 ? left + EDGE : right - EDGE) + e.dir * e.done * def.pealWide;
        if (e.done !== e.cracked) mark(H, e, { x, y: landing(x) - 34, r: def.bellRadius, after: def.fuse, what: 'bell', damage: def.bellHero * H.damageScale });
        e.done += 1;
      }
      if (e.stateT >= def.pealAt + n * def.peal + def.fuse * 0.6) rest();
      return;
    }
    case 'muster':
      walk(H, e, 0, 0);
      if (e.done === 0 && e.stateT >= def.musterAt) {
        e.done = 1;
        const n = def.musters[phase];
        if (!musterBells(H)) for (let i = 0; i < n; i++) hang(H, 'muster', (left + right) / 2 + (i - (n - 1) / 2) * def.musterApart, floor - def.musterHigh, e);
      }
      if (e.stateT >= def.musterTime) rest();
      return;
    case 'tip':
      walk(H, e, 0, 0);
      if (!H.bronze && e.stateT >= def.tipAt) {
        H.bronze = { at: H.t, down: null };
        e.broken = 0; // (until now there was nothing on those chains to break)
      }
      if (e.stateT >= def.tipTime) rest();
      return;
    default: {
      e.caught = null;
      e.facing = dx >= 0 ? 1 : -1;
      walk(H, e, Math.abs(dx) > def.reach * 0.6 ? e.facing : 0, def.speedMin + (def.speedMax - def.speedMin) * (phase / 2));
      if (e.cd > 0 || !(e.onGround || aloft) || !seen) return;
      const has = (s) => !aloft || partsLeft(def, e.broken).some((p) => p.id === ON[s]);
      if (has('windup') && e.last !== 'windup' && Math.abs(dx) <= def.reach * (aloft ? 1 : 0.85) && Math.abs(target.y - e.y) <= def.reachUp) { begin('windup'); return; }
      const can = REPERTOIRE[phase].filter((s) => has(s) && !(s === 'muster' && musterBells(H)));
      begin(H.rng.pick(can.length > 1 ? can.filter((s) => s !== e.last) : can));
    }
  }
}
