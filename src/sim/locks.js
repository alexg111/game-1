// Zone locks: what opens a zone's gate (see ZoneLock in shared/contracts.js).
//   graves  (the default): every spawner in the zone is destroyed
//   holdout: the heroes last `seconds` once one of them is well inside the zone
//   slay:    the heroes kill the champion that appears when one of them passes the middle of the zone
//   bell:    the bell, which appears when its zone's turn comes, is broken
// In a tower a holdout and a champion wait for a hero to set foot on their floor instead.
// An encounter can change as it goes on: see `phases` on a zone in shared/contracts.js.
// With holdout and slay the zone's spawners are optional: closing them only slows the flood, and any still
// standing when the lock is met go dormant at once, for no reward.

import { BEAT } from '../shared/contracts.js';
import { TUNING } from '../data/tuning.js';
import { arrivalY, bringAll, crowdCap, crowdNow, crowdOf, resetDirector, startToll } from './director.js';

const T = TUNING;

/** The running state of every zone's lock. */
export function createZoneStates(mission) {
  return mission.zones.map((z) => {
    const lock = z.lock || { type: 'graves' };
    const phases = [z, ...(z.phases || []).map((p) => ({ ...z, ...p }))]; // the zone as it is in each phase
    return { lock, phases, phase: 0, started: false, met: false, timeLeft: lock.type === 'holdout' ? lock.seconds : 0, champion: null, slain: false };
  });
}

/** Has hero `s` got to where a zone's encounter starts: past `x`, or in a tower onto its floor? */
const arrived = (zone, s, x) => (zone.floor === undefined ? s.x >= x : s.y <= zone.floor + 1);

/** Move an encounter on to its next phase if that one's time has come. */
function stepPhase(H, index) {
  const z = H.zones[index];
  const next = z.phases[z.phase + 1];
  if (!next) return;
  if (z.champion ? z.champion.hp > z.champion.maxHp * next.below : z.lock.seconds - z.timeLeft < next.from) return;
  z.phase += 1;
  H.openGraves(index, z.phase);
}

/** The lock of a zone is met: open its gate. Spawners that were optional go dormant, unrewarded. */
function meetLock(H, index) {
  const z = H.zones[index];
  z.met = true;
  H.gates[index].open = true;
  if (z.lock.type === 'graves') return;
  for (const s of H.spawners) {
    if (s.zone === index && !s.dead) {
      s.dead = true;
      s.dormant = true;
    }
  }
}

function spawnChampion(H, index) {
  const zone = H.mission.zones[index];
  const z = H.zones[index];
  const lock = z.lock;
  const x = Math.max(zone.x0 + 60, zone.x1 - T.slay.fromEnd);
  const def = H.kinds[lock.enemy];
  const ground = arrivalY(H, zone, x);
  const champion = H.spawn(lock.enemy, x, def.flies ? ground - def.hoverMin : ground, {
    state: 'spawn', from: 'champion', zone: index, healthMult: lock.healthMult, elite: lock.elite || null, pile: false,
  });
  champion.champion = true;
  champion.counts = 1;
  champion.scale = lock.scale || T.slay.scale; // bigger than its kind: body and target box both
  champion.w = def.w * champion.scale;
  champion.h = def.h * champion.scale;
  z.champion = champion;
  if (!H.spawning) return; // the director is stopped (tests): the champion comes alone
  const cap = crowdCap(H);
  for (let i = 0; i < Math.round(T.slay.escort * crowdOf(H)) && crowdNow(H) < cap + 1; i++) {
    const type = H.rng.weighted(zone.mix);
    bringAll(H, type, () => {
      const ex = Math.min(zone.x1 - 20, Math.max(zone.x0 + 20, x + H.rng.range(-T.slay.escortSpread, T.slay.escortSpread)));
      const eg = arrivalY(H, zone, ex);
      H.spawn(type, ex, H.kinds[type].flies ? eg - H.kinds[type].hoverMin : eg, { state: 'spawn', from: 'escort', zone: index });
    });
  }
}

/** Check every zone's lock, open gates, and keep the director on the first zone whose gate is closed. */
export function stepLocks(H) {
  const zones = H.mission.zones;
  let active = zones.length;
  for (let i = zones.length - 1; i >= 0; i--) if (!H.gates[i].open) active = i;
  for (let i = 0; i < zones.length; i++) {
    const z = H.zones[i];
    if (z.met) continue;
    const type = z.lock.type;
    if (type === 'bell' && !z.started) {
      if (i !== active) continue;
      z.started = true;
      H.openGraves(i, 1);
    }
    if (type === 'graves' || type === 'bell') {
      let standing = 0;
      for (const s of H.spawners) if (s.zone === i && !s.dead) standing++;
      if (standing === 0) meetLock(H, i);
    } else if (i === active) {
      if (type === 'holdout') {
        if (!z.started) {
          const line = zones[i].x0 + T.holdout.enter;
          for (const s of H.living) if (arrived(zones[i], s, line)) z.started = true;
          if (z.started && H.spawning && H.director.zone === i && H.director.beat !== BEAT.TOLL) startToll(H);
        } else {
          z.timeLeft -= H.dt;
          stepPhase(H, i);
          if (z.timeLeft <= 1e-9) {
            z.timeLeft = 0;
            meetLock(H, i);
          }
        }
      } else if (type === 'slay') {
        if (!z.started) {
          const middle = (zones[i].x0 + zones[i].x1) / 2;
          for (const s of H.living) if (arrived(zones[i], s, middle)) z.started = true;
          if (z.started) spawnChampion(H, i);
        } else if (z.slain) {
          meetLock(H, i);
        } else {
          stepPhase(H, i);
        }
      }
    }
  }
  active = zones.length;
  for (let i = zones.length - 1; i >= 0; i--) if (!H.gates[i].open) active = i;
  H.zone = active;
  if (H.director.zone !== active) resetDirector(H, active);
}

/** Fill in the part of the published state that describes the active zone's lock, for the HUD. */
export function writeObjective(H, o) {
  const zones = H.mission.zones;
  const index = Math.min(H.zone, zones.length - 1);
  const z = H.zones[index];
  const lock = z.lock;
  o.lock = lock.type;
  o.timeLeft = lock.type === 'holdout' ? Math.max(0, z.timeLeft) : null;
  if (lock.type === 'slay') {
    o.target = lock.enemy;
    o.targetHp = z.slain ? 0 : z.champion ? Math.max(0, z.champion.hp / z.champion.maxHp) : null; // null: it is not here yet
  } else {
    o.target = null;
    o.targetHp = null;
  }
}
