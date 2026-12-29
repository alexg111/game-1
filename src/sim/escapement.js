// The Great Escapement, which is the clock the whole Foundry goes by, and keeps its bell. A champion with a state of its own for
// everything it does, each one a tell before it is anything else:
//   windup, attack   brings its pendulum round, low, on both sides: step back, or jump. There is no getting behind it
//   strike           strikes the hour: a weight on the spot where the nearest hero is, and another to the next beat. Keep moving
//   reach, swing     from the second phase: takes hold of the beam overhead and goes across the floor on the end of it. It marks
//                    where it will be lowest; be somewhere else, or over it
//   chime            from the third: tick, every other stretch of the floor, and tock, the rest. Then it has run down, and somebody
//                    has to wind it. It also does this at the start of every phase, which is when more forges open (`phases` in the
//                    mission's data)
// Three of its parts can be broken off it, and what it does with one goes with it: the pendulum it sweeps and swings with, the weights it
// strikes with, the key it is wound with for the last phase. Each makes it do the rest sooner. The one that is left cannot be broken: with
// that it does more than it used to.
// Like every enemy it knows heroes only as the link reports them.

import { clamp } from '../shared/math.js';
import { partsLeft } from '../data/enemies.js';
import { isDue, openPhase } from './boss.js';
import { onScreen, setState, walk } from './enemy-ai.js';
import { mark } from './marks.js';

const LEARNS = ['strike', 'swing', 'chime']; // one more each phase; sweeping is always to hand
const WITH = { strike: 'weights', swing: 'pendulum', windup: 'pendulum', chime: 'key' }; // and what it does each of them with
const EDGE = 60; // how far from the walls it keeps
const FALL = 0.3; // seconds after it lets go for which ledges are nothing to it: past them, and not yet at the floor

const weight = (H, e, x, floor) => mark(H, e, { x, y: floor - 60, r: e.def.weightRadius, after: e.def.fuse, what: 'weight', damage: e.def.weightHero * H.damageScale });

/** Advance the Great Escapement's behaviour one tick against `target`, the nearest hero still up. True while it is on the beam, where it moves itself. */
export function escapement(H, e, target) {
  const { def } = e;
  const zone = H.zones[e.zone];
  const { x0: left, x1: right, floor = H.level.groundY } = H.mission.zones[e.zone] || { x0: 0, x1: H.level.width };
  const phase = Math.min(zone ? zone.phase : 0, LEARNS.length - 1);
  const parts = partsLeft(def, e.broken);
  const can = (state) => parts.some((p) => p.id === WITH[state]);
  const repertoire = LEARNS.filter(can).slice(0, phase + 1); // where a broken part leaves a gap, the next thing comes early
  const last = parts.length === 1 ? parts[0].id : null;
  const pause = def.rest[phase] * def.sooner ** (def.breakable.length - parts.length) * (last === 'pendulum' ? def.swingRest : 1);
  if (e.last === undefined) { e.last = null; e.done = 0; }
  const begin = (state, opening = false) => { setState(e, state); e.last = state === 'reach' ? 'swing' : state; e.done = 0; e.opening = opening; };
  const rest = () => { setState(e, 'move'); e.cd = pause; };
  const rundown = (time) => { e.stunT = time; setState(e, 'stun'); e.cd = pause; };
  const seen = onScreen(H, e, target); // out of sight it only comes closer
  if (isDue(H, e) && seen && e.onGround && e.y >= floor - 1 && e.state !== 'reach' && e.state !== 'swing') {
    openPhase(H, e);
    begin('chime', true);
  }
  const dx = target.x - e.x;

  switch (e.state) {
    case 'windup':
      walk(H, e, 0, 0);
      if (e.stateT >= def.windup) { e.atk += 1; setState(e, 'attack'); }
      return false;
    case 'attack':
      walk(H, e, 0, 0);
      if (e.stateT >= def.attackTime) rest();
      return false;
    case 'strike': {
      walk(H, e, 0, 0);
      const n = last ? def.strikesLeft : def.strikes[phase];
      if (e.done < n && e.stateT >= def.strikeAt + e.done * def.beat) {
        e.done += 1;
        if (seen) {
          const x = clamp(target.x, left + EDGE, right - EDGE);
          weight(H, e, x, floor);
          const beside = x + (e.done % 2 ? def.besides : -def.besides);
          if (last) weight(H, e, beside > left + EDGE && beside < right - EDGE ? beside : 2 * x - beside, floor); // and one to a side of it
        }
      }
      if (e.stateT >= def.strikeAt + (n - 1) * def.beat + def.fuse) rest();
      return false;
    }
    case 'chime':
      walk(H, e, 0, 0);
      if (e.done < 2 && e.stateT >= def.chimeAt + e.done * def.tock) {
        const cells = Math.round((right - left) / def.stripe);
        const wide = (right - left) / cells;
        for (let i = e.done; i < cells; i += 2) weight(H, e, left + (i + 0.5) * wide, floor);
        e.done += 1;
      }
      if (e.stateT >= def.chimeAt + def.tock + def.fuse) rundown(last && !e.opening ? def.runDownLeft : def.runDown);
      return false;
    case 'reach': {
      if (e.done === 0) { // up on its toes, and it says where it is going to be
        e.done = 1;
        e.from = e.x;
        e.facing = dx >= 0 ? 1 : -1;
        const far = clamp(Math.abs(dx), def.swingNear, def.swingFar);
        e.low = clamp(e.x + e.facing * far, (left + EDGE + e.x) / 2, (right - EDGE + e.x) / 2); // the other end of it has to be in the room as well
        mark(H, e, { x: e.low, y: floor - 50, r: def.swingMark, after: def.grip + def.swingTime / 2, what: 'pendulum' });
      }
      e.vx = 0;
      e.onGround = false; // or, cut short low in its swing, it would take the floor for a ledge to get down from
      const u = Math.min(1, e.stateT / def.grip);
      e.y = floor - def.swingHigh * u * u;
      if (u >= 1) { e.atk += 1; setState(e, 'swing'); }
      return true;
    }
    case 'swing': {
      const c = Math.cos(Math.PI * Math.min(1, e.stateT / def.swingTime)); // 1 where it began, 0 where it is lowest, -1 at the other end
      e.x = e.low + (e.from - e.low) * c;
      e.vx = 0;
      e.y = floor - def.swingLow - (def.swingHigh - def.swingLow) * Math.abs(c) ** 1.4;
      if (c > -1) return true;
      e.vy = 0;
      e.dropT = FALL;
      rundown(def.settle);
      return false;
    }
    default: {
      e.facing = dx >= 0 ? 1 : -1;
      walk(H, e, Math.abs(dx) > def.reach * 0.6 ? e.facing : 0, def.speedMin + (def.speedMax - def.speedMin) * (phase / 2));
      if (e.onGround && e.y < floor - 1) e.dropT = FALL; // it was stunned off the beam, and came down on a ledge
      if (e.cd > 0 || !e.onGround || e.y < floor - 1 || !seen) return false;
      if (can('windup') && e.last !== 'windup' && Math.abs(dx) <= def.reach * 0.85 && Math.abs(target.y - e.y) <= def.reachUp) { begin('windup'); return false; }
      const choice = repertoire.filter((s) => s !== e.last || repertoire.length === 1);
      const next = H.rng.pick(choice);
      begin(next === 'swing' ? 'reach' : next);
      return false;
    }
  }
}
