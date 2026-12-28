// The Bellfounder, who hung every one of them, and keeps the last. A champion with a state of its own for everything he does, each one a
// tell before it is anything else:
//   windup, attack   brings the ladle round in front of him: step back, or get behind him
//   pour             tips it out: bronze runs along the floor the way he is facing (from one third, both ways), where it was marked, and
//                    burns until it has set. Get off the floor. Then he has to see to the ladle, and that is the time to hit him
//   peal             a row of bells comes down from one wall to the other, one after another. One of them was cracked, and is not in it
//   muster           from the second phase: hangs small bells that ring for more of the army (sim/traps.js) until somebody hits them. He
//                    also does this at the start of each phase, which is when more tents open (`phases` in the mission's data)
// He has a bell on his head, and hears nothing. Like every enemy he knows heroes only as the link reports them.

import { isDue, openPhase } from './boss.js';
import { onScreen, setState, walk } from './enemy-ai.js';
import { mark } from './marks.js';
import { hang } from './traps.js';

const REPERTOIRE = [['pour', 'peal'], ['pour', 'peal', 'muster'], ['pour', 'peal', 'muster']]; // by phase; the ladle is always to hand
const EDGE = 80; // px from the walls

const musterBells = (H) => H.traps.some((p) => p.kind === 'muster' && p.state === 'hang');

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
  const rest = () => { setState(e, 'move'); e.cd = def.rest[phase]; };
  const seen = onScreen(H, e, target); // out of sight he only comes closer
  if (isDue(H, e) && seen && e.onGround) {
    openPhase(H, e);
    begin('muster');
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
        for (const { x, at } of e.run) mark(H, e, { x, y: floor - 8, r: def.moltenRadius, after: at, what: 'pour' });
      }
      while (e.run.length > 0 && e.stateT >= e.run[0].at) {
        H.hazards.push({ id: H.nextId++, x: e.run.shift().x, y: floor, r: def.moltenRadius, ttl: def.moltenTime, damage: def.moltenDamage * H.damageScale, element: 'fire' });
      }
      if (e.run.length === 0 && e.stateT >= def.pourTime) {
        e.stunT = def.empty;
        setState(e, 'stun');
        e.cd = def.rest[phase];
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
        if (e.done !== e.cracked) mark(H, e, { x, y: floor - 34, r: def.bellRadius, after: def.fuse, what: 'bell', damage: def.bellHero * H.damageScale });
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
        if (!musterBells(H)) for (let i = 0; i < n; i++) hang(H, 'muster', left + ((i + 1) * (right - left)) / (n + 1), floor - def.musterHigh, e);
      }
      if (e.stateT >= def.musterTime) rest();
      return;
    default: {
      e.facing = dx >= 0 ? 1 : -1;
      walk(H, e, Math.abs(dx) > def.reach * 0.6 ? e.facing : 0, def.speedMin + (def.speedMax - def.speedMin) * (phase / 2));
      if (e.cd > 0 || !e.onGround || !seen) return;
      if (e.last !== 'windup' && Math.abs(dx) <= def.reach * 0.85 && Math.abs(target.y - e.y) <= def.reachUp) { begin('windup'); return; }
      const choice = REPERTOIRE[phase].filter((s) => s !== e.last && !(s === 'muster' && musterBells(H)));
      begin(H.rng.pick(choice));
    }
  }
}
