// Carrying on with a horde that another device has run so far, when that one has left or its phone has gone to sleep. All there is to
// go by is the last state it published. Whatever is not in there starts afresh: what was burning goes out, and whoever was in the
// middle of something thinks again.

import { ENEMY } from '../shared/contracts.js';
import { SPAWNER } from '../data/enemies.js';
import { resumeDirector } from './director.js';
import { createRollingReader } from './rolling.js';
import { isPast } from './rounds.js';
import { fitRoom } from './roof.js';

/** What an enemy goes on doing. Anything else it was in the middle of is over: half of it would be missing here. */
const GOES_ON = new Set(['spawn', 'fuse', 'cling']);

const ROUNDED = 0.1; // health loses the digits after that on the link (link/pack.js), and a boss stops at the very point where its next phase begins

/** The grave an enemy stands guard at, as far as anybody can tell: the one it is standing about beside. */
const graveOf = (H, { x, y }) => H.spawners.find((s) => !s.dead && !s.bell && Math.abs(s.x - x) <= SPAWNER.garrisonSpread && Math.abs(s.y - y) < 60);

function bringBack(H, wire, zone) {
  const { type, scale } = wire;
  const def = H.kinds[type];
  const goesOn = !wire.champion && (GOES_ON.has(wire.state) || type === ENEMY.TROLLEY); // (and which way a trolley is going is all there is to one)
  H.nextId = wire.id; // the same one, as far as any hero is concerned
  const e = H.spawn(type, wire.x, wire.y, { from: 'handover', count: false, rewarded: !wire.spent, pile: !wire.spent, zone, hp: wire.hp, healthMult: 1, elite: wire.elite, elite2: wire.elite2, old: wire.old, small: wire.scale < 1, state: goesOn ? wire.state : wire.state === 'hang' && !wire.champion ? 'cling' : 'move' });
  Object.assign(e, { hp: wire.hp, maxHp: wire.max, vx: wire.vx, facing: wire.facing, atk: wire.atk, shield: wire.shield, broken: wire.broken, scale, w: def.w * scale, h: def.h * scale });
  if (goesOn || type === ENEMY.PILE) e.stateT = wire.stateT;
  if (type === ENEMY.BURSTER && wire.hp <= 0) e.dying = true;
  if (type === ENEMY.THIEF) e.bag = Math.round(wire.bag * def.bag);
  if (type === ENEMY.PILE) e.speed = H.kinds[ENEMY.RUSHER].speedMin; // once it is up again
  if (wire.cheered) {
    e.cheerBy = H.kinds[ENEMY.SUPPORT].haste;
    e.cheerT = 1;
    e.haste *= e.cheerBy;
  }
  const { winds } = H.faction;
  if (winds && wire.wound > 0) e.about = winds.after + wire.wound * winds.over; // as far wound as it was
  if (wire.champion) {
    e.champion = true;
    H.zones[zone].champion = e;
    return;
  }
  const grave = graveOf(H, wire);
  if (!grave) return;
  e.spawnerId = grave.id;
  grave.alive += 1;
  e.guard = grave; // it wakes at once if there is a hero near
}

/** How far into its phases an encounter had got: by its clock or its champion's health, and by which of its graves are open. */
function phaseOf(z, zone, state) {
  const { lock, phases, champion } = z;
  const reached = ({ from, below }) => (lock.type === 'holdout' ? isPast(lock, z.timeLeft, from) : champion !== null && champion.hp <= champion.maxHp * below + ROUNDED);
  const isOpen = (at) => state.spawners.some((s) => s.x === at.x && s.y === at.y);
  let n = 0;
  while (phases[n + 1] && reached(phases[n + 1]) && zone.spawners.filter((at) => at.phase === n + 1).every(isOpen)) n += 1;
  return n;
}

/**
 * Make a horde side that has just been created into the one that published `state`.
 * @param {Object} H horde-side context, not yet published
 * @param {import('./horde-side.js').HordeState} state
 * @param {(H: Object, zone: number, at: Object) => Object} addSpawner
 */
export function takeOver(H, state, addSpawner) {
  H.t = state.t;
  H.state = state.state;
  H.endTime = state.time;
  H.zone = state.zone;
  H.gates.forEach((gate, i) => { gate.open = state.gates[i].open; });

  H.spawners = [];
  H.spawnerById.clear();
  for (const { id, zone, x, y, bell, hp, stage, dead } of state.spawners) {
    H.nextId = id;
    Object.assign(addSpawner(H, zone, { x, y, bell }), { hp, stage, dead, timer: SPAWNER.intervals[stage] });
  }
  for (const shrine of H.shrines) shrine.left = state.shrines.find((s) => s.id === shrine.id).left;
  H.traps = H.traps.filter((p) => { // those that are not in the state have gone off
    const wire = state.traps.find((t) => t.id === p.id);
    if (wire) Object.assign(p, { x: wire.x, y: wire.y, vx: wire.vx, hp: wire.hp * p.maxHp, state: wire.state });
    return wire !== undefined;
  });
  H.hazards = state.hazards.map((z) => ({ ...z }));
  H.plots = state.plots.map((p) => ({ ...p }));
  H.props = state.props.map((p) => ({ ...p }));
  fitRoom(H, H.props);
  H.bronze = state.bronze && { ...state.bronze };

  const active = Math.min(state.zone, H.zones.length - 1);
  for (const wire of state.enemies) bringBack(H, wire, active);
  H.zones.forEach((z, i) => { z.met = H.gates[i].open; });
  const z = H.zones[active];
  const { timeLeft, targetHp } = state.objective;
  if (z.lock.type === 'holdout') {
    z.timeLeft = timeLeft;
    z.started = timeLeft < z.lock.seconds;
  } else if (z.lock.type === 'slay') {
    z.started = targetHp !== null;
    z.slain = targetHp === 0;
  } else if (z.lock.type === 'bell') z.started = state.spawners.some((s) => s.bell);
  z.phase = phaseOf(z, H.mission.zones[active], state);
  resumeDirector(H, state);

  for (const [id, last] of Object.entries(state.applied)) H.readers.set(id, createRollingReader(last));
  Object.assign(H.applied, state.applied);
  const used = [...state.enemies, ...state.spawners, ...state.shrines, ...state.traps, ...state.hazards, ...state.plots, ...state.shots].map(({ id }) => id);
  H.nextId = 1 + Math.max(0, ...used);
}
