// The horde director: decides when and where enemies appear, so pressure rises and falls.
// Each zone cycles Build (spawners run, a trickle arrives from off-screen), Toll (a wave from both sides)
// and Breather (calm, with food). Each Build is shorter than the last. A holdout zone has a fixed number of waves instead.
// Enemies only ever spawn in the active zone: the first one whose gate is still closed.

import { BEAT, ENEMY, PICKUP, VIEW_W } from '../shared/contracts.js';
import { clamp } from '../shared/math.js';
import { TUNING } from '../data/tuning.js';
import { SPAWNER } from '../data/enemies.js';
import { ceilingOver, holeOver } from '../shared/view.js';
import { standY, surfaceBelow } from './level.js';
import { dryAt } from './bronze.js';
import { roundAt } from './rounds.js';

const D = TUNING.director;
const P = TUNING.holdout;
const PACK_GAP = 46; // px from one of a swarm to the next
const PLOT_EDGE = 18; // and from the edge of a plot to whoever climbs out of it
const RANK_GAP = 30; // and from one place in a rank to the next

/** Is the mission so young that nobody turns up beside a hero (TUNING.director.opening)? */
const isOpening = (H) => H.t < D.opening.lasts;

/** Length of the Build beat on a zone's nth cycle (0-based): 15% shorter each time, down to a floor. */
export function buildLength(cycle) {
  return Math.max(D.buildFloor, D.build * Math.pow(D.buildShrink, cycle));
}

/** A director that has not been given a zone yet. */
export function createDirector() {
  return {
    zone: -1, beat: BEAT.BUILD, beatT: 0, cycle: 0, buildLen: buildLength(0), trickleT: D.trickleEvery, side: 1,
    waveLeft: 0, waveSize: 0, waveT: 0, waveEvery: 0, waveAlive: 0, arrived: 0, round: 0, tollIn: null,
  };
}

/** Point the director at a zone (or at none, with an index past the last zone) and start a fresh Build. */
export function resetDirector(H, zone) {
  const d = H.director;
  d.zone = zone;
  d.beat = BEAT.BUILD;
  d.beatT = 0;
  d.cycle = 0;
  d.buildLen = buildLength(0);
  d.trickleT = D.trickleEvery;
  d.side = H.rng.next() < 0.5 ? 1 : -1;
  d.waveLeft = 0;
  d.waveSize = 0;
  d.waveAlive = 0;
  d.round = 0;
  d.tollIn = null;
  for (const e of H.enemies) e.wave = false;
  // each grave of the zone that wakes already has a crowd of its own to bring up (see stepSpawners)
  for (const s of H.spawners) {
    if (s.zone !== zone || s.dead) continue;
    s.timer = SPAWNER.intervals[0];
    s.garrison = guardOf(H);
  }
}

/** Where something that arrives at `x` stands: on its encounter's own floor in a tower, elsewhere on the ground. */
export const arrivalY = (H, zone, x) => (zone.floor === undefined ? standY(H.level, x) : H.level.flood ? dryAt(H.level, x).y : surfaceBelow(H.level, x, zone.floor));
/** `x`, or with bronze on the floor the nearest to it that there is anything to stand on at. */
export const arrivalX = (H, x) => (H.level.flood ? dryAt(H.level, x).x : x);

/** How many enemies may be alive at once: TUNING.crowd.base for one hero, perExtraHero more for each extra hero still in the fight; and more in a hold-out, where waves pile up. */
export function crowdCap(H) {
  let heroes = 0;
  for (const s of H.heroes) if (!s.out) heroes++;
  return Math.round((TUNING.crowd.base + TUNING.crowd.perExtraHero * (Math.max(1, heroes) - 1)) * crowdOf(H) * (holdoutNow(H) ? P.crowd : 1));
}

/** How crowded the mission is, of all that it asks for: how many at once, how many to a Toll, a guard or an escort, and how often the rest come. */
export const crowdOf = (H) => (H.mission.crowd || 1) * TUNING.crowd.share;

/** How much of a crowd there is now: one of a swarm is less of one than anybody else. */
export const crowdNow = (H) => H.enemies.reduce((sum, e) => sum + e.counts, 0);

/** Is there room for one more? */
export const hasRoom = (H) => crowdNow(H) < crowdCap(H) - 1e-6;

/** `bring` one of `type`, and if they come as a swarm the rest of it, as far as there is room: it is told how many there are before each. */
export function bringAll(H, type, bring) {
  const all = H.kinds[type].swarm ? TUNING.swarm.pack : 1;
  for (let i = 0; i < all && (i === 0 || hasRoom(H)); i++) bring(i);
}

/** How many stand guard at a grave that has just opened. */
export const guardOf = (H) => Math.round(SPAWNER.garrison * crowdOf(H));

/** The active zone as it is in its present phase, or undefined past the last one. */
function zoneNow(H) {
  const z = H.zones[H.director.zone];
  return z && z.phases[z.phase];
}

/** Pick the beat up where another horde side has left it. Outside a hold-out, the wave of a Toll under way is taken to have all arrived. */
export function resumeDirector(H, { zone, beat, tollIn, waveLeft }) {
  const d = H.director;
  d.zone = zone;
  d.beat = beat;
  const holdout = holdoutNow(H);
  if (holdout) { // who came with the wave is not published, so it is taken to be everybody: at worst that round lasts as long as it may
    d.round = roundAt(H.mission.zones[zone], holdout.timeLeft).wave;
    sizeWave(H, P.whole);
    d.waveLeft = waveLeft;
    d.arrived = Math.max(0, d.waveSize - waveLeft);
    for (const e of H.enemies) if (e.type !== ENEMY.PILE) joinWave(d, e);
  } else if (zoneNow(H) && tollIn !== null) d.beatT = Math.max(0, d.buildLen - tollIn);
}

/** The state of the active zone if it is a holdout whose timer is running, or null. */
function holdoutNow(H) {
  const z = H.zones[H.director.zone];
  return z && z.lock.type === 'holdout' && z.started && !z.met ? z : null;
}

/** How many there are to a wave, `share` times a Toll's worth, how long after one another they come, and how soon the first does: at once, but for the calm a mission begins with. */
function sizeWave(H, share) {
  const d = H.director;
  let heroes = 0;
  for (const s of H.heroes) if (!s.out) heroes++;
  d.waveSize = Math.round(share * zoneNow(H).tollSize * crowdOf(H) * (1 + D.tollPerExtraHero * (Math.max(1, heroes) - 1)));
  d.waveEvery = (share * D.tollSpawnTime) / Math.max(1, d.waveSize);
  d.waveT = Math.max(0, D.opening.calm - H.t);
}

function joinWave(d, e) {
  e.wave = true;
  d.waveAlive += 1;
}

/** Has all of the wave come, and most of it gone again? */
const isBeaten = (d) => d.waveLeft === 0 && d.waveAlive <= d.waveSize * D.tollClearShare;

/** Some fresh earth of this encounter's, near enough to a hero, and in the opening not too near, or null. */
function plotNear(H, zone, near) {
  const plots = (H.mission.plots || []).filter((p) => (zone.floor === undefined ? p.x >= zone.x0 && p.x + p.w <= zone.x1 : p.y <= zone.floor && p.y > zone.floor - H.storey)
    && H.living.some((s) => Math.abs(s.x - p.x - p.w / 2) <= near)
    && !(isOpening(H) && H.living.some((s) => s.x > p.x - D.opening.clear && s.x < p.x + p.w + D.opening.clear)));
  return plots.length > 0 ? plots[Math.floor(H.rng.next() * plots.length)] : null;
}

/** The rest of a swarm, at the heels of the first of them. */
function bringRest(H, first, side, state, from) {
  bringAll(H, first.type, (i) => i > 0 && H.spawn(first.type, clamp(first.x + side * i * PACK_GAP, 20, H.level.width - 20), first.y, { state, from, zone: H.director.zone }));
}

/**
 * Bring one enemy from the zone's mix in from just outside the heroes' view, on the given side (-1 left, 1 right),
 * clamped to the zone. If that lands on screen it climbs out of the ground instead of running in. Of a faction that
 * climbs, some of the rushers come in along the roof; of the Risen, some of a Toll come up out of fresh earth nearby. A swarm comes together.
 * In the opening, whoever would have to climb out right beside a hero at the end of the zone comes from the other side.
 * `rank`: { type, back }, for one who keeps a place in a rank: what stands there, and how many px behind the first
 */
function spawnArrival(H, zone, side, from, rank = null) {
  const living = H.living;
  if (living.length === 0) return null;
  let lo = Infinity;
  let hi = -Infinity;
  for (const s of living) {
    if (s.x < lo) lo = s.x;
    if (s.x > hi) hi = s.x;
  }
  if (isOpening(H) && (side < 0 ? lo - zone.x0 : zone.x1 - hi) < D.opening.clear + 50) side = -side; // 50: they climb out up to that far from the end
  const edge = VIEW_W / 2 + D.viewMargin;
  const toll = from === 'toll' ? H.faction.toll || {} : {};
  const spread = rank ? rank.back : toll.way === 'column' ? 0 : H.rng.range(0, from === 'toll' ? 100 : 40);
  let x = side < 0 ? lo - edge - spread : hi + edge + spread;
  const min = zone.x0 + 20;
  const max = zone.x1 - 20;
  if (x < min || x > max) x = clamp(clamp(x, min, max) + H.rng.range(-30, 30), min, max);
  x = arrivalX(H, x);
  let onScreen = false;
  for (const s of living) if (Math.abs(s.x - x) < VIEW_W / 2 + 10) onScreen = true;
  const type = (rank && rank.type) || H.rng.weighted(zone.mix);
  const plot = toll.way === 'plots' && !H.kinds[type].flies ? plotNear(H, zone, toll.near) : null;
  if (plot && H.rng.next() < toll.share) {
    const up = H.spawn(type, H.rng.range(plot.x + PLOT_EDGE, plot.x + plot.w - PLOT_EDGE), plot.y, { state: 'spawn', from, zone: H.director.zone });
    bringRest(H, up, 1, 'spawn', from);
    return up;
  }
  const ground = arrivalY(H, zone, x);
  const { climbs } = H.faction;
  if (climbs && H.mission.roof && type === ENEMY.RUSHER && !onScreen && !holeOver(H.mission, x, ground) && H.rng.next() < (toll.way === 'roof' ? toll.share : climbs.overhead)) {
    return H.spawn(type, x, ceilingOver(H.mission, x, ground) + H.kinds[type].h, { state: 'cling', from, zone: H.director.zone });
  }
  const flying = H.kinds[type].flies && !onScreen;
  const state = onScreen ? 'spawn' : 'move';
  const e = H.spawn(type, x, flying ? ground - H.rng.range(180, 260) : ground, { state, from, zone: H.director.zone });
  bringRest(H, e, side, state, from);
  return e;
}

/** In a hold-out, whoever comes out of a grave is one of the wave, so it sends nobody out between two of them. */
function stepSpawners(H, zone) {
  const spawners = H.spawners;
  const d = H.director;
  const holdout = holdoutNow(H);
  for (let i = 0; i < spawners.length; i++) {
    const s = spawners[i];
    if (s.dead || s.bell || s.zone !== H.director.zone) continue;
    if (s.garrison > 0 && s.alive < SPAWNER.maxAlive && hasRoom(H)) {
      // its guard climbs out of the ground around it, one a tick, as far as the crowd cap allows
      s.garrison -= 1;
      const kind = H.rng.weighted(zone.mix);
      bringAll(H, kind, () => {
        let gx = s.x + H.rng.range(-SPAWNER.garrisonSpread, SPAWNER.garrisonSpread);
        const { x } = H.mission.start;
        if (isOpening(H) && Math.abs(gx - x) < D.opening.clear) gx = x + Math.sign(s.x - x) * (D.opening.clear + H.rng.range(0, SPAWNER.garrisonSpread)); // on the far side of it
        gx = clamp(gx, zone.x0 + 20, zone.x1 - 20);
        const ground = arrivalY(H, zone, gx);
        const guard = H.spawn(kind, gx, H.kinds[kind].flies ? ground - H.kinds[kind].hoverMin : ground, { state: 'spawn', from: 'garrison', spawnerId: s.id, zone: s.zone });
        guard.guard = s; // it stands by its grave until woken (see enemy-ai.js)
        s.alive += 1;
      });
    }
    if (holdout && d.waveLeft === 0) continue;
    s.timer -= H.dt;
    if (s.timer > 0) continue;
    if (s.alive >= SPAWNER.maxAlive || !hasRoom(H)) {
      s.timer = 0; // full: let one out as soon as there is room
      continue;
    }
    s.timer += SPAWNER.intervals[s.stage] / crowdOf(H);
    const type = H.rng.weighted(zone.mix);
    let first = null;
    bringAll(H, type, () => {
      const e = H.spawn(type, s.x + H.rng.range(-24, 24), s.y, { state: 'spawn', from: 'spawner', spawnerId: s.id, zone: s.zone });
      first = first || e;
      s.alive += 1;
      H.counters.fromSpawners += 1;
    });
    if (holdout) {
      joinWave(d, first);
      d.waveLeft -= 1;
    }
  }
}

/**
 * One more of the wave turns up, in the way its faction has of doing it (FACTIONS.toll), and the clock is set for the next. Most come from
 * both sides by turns; a procession from one; an army in ranks, each from the other side than the last, with the doors in front.
 */
function nextOfWave(H, zone) {
  const d = H.director;
  const { way, every, ranks, pause, doors } = H.faction.toll || {};
  if (way === 'column') {
    d.waveT += every;
    return spawnArrival(H, zone, d.side, 'toll');
  }
  if (way !== 'ranks') {
    d.waveT += d.waveEvery;
    d.side = -d.side;
    return spawnArrival(H, zone, d.side, 'toll');
  }
  const size = Math.ceil(d.waveSize / ranks);
  const place = d.arrived % size;
  const front = place < size * doors;
  const e = spawnArrival(H, zone, d.side, 'toll', { type: front ? ENEMY.RUSHER : null, back: place * RANK_GAP });
  if (e && front && !e.elite) e.shield = true;
  if (place === size - 1) {
    d.waveT += pause;
    d.side = -d.side;
  }
  return e;
}

/** Ring the bell: a wave, `share` times a Toll's worth, is due from now on. */
function ringBell(H, share) {
  const d = H.director;
  d.beat = BEAT.TOLL;
  d.beatT = 0;
  sizeWave(H, share);
  d.arrived = 0;
  d.side = (H.faction.toll || {}).way === 'column' ? (d.cycle % 2 ? -1 : 1) : -d.side; // one procession from here, the next from there, whoever else has come since
}

/** A Toll: its wave arrives over the next few seconds, and it is over once most of them are beaten, whoever is left of the last. */
function startToll(H) {
  const d = H.director;
  ringBell(H, 1);
  d.waveLeft = d.waveSize;
  d.waveAlive = 0;
  for (const e of H.enemies) e.wave = false;
}

/** Bring in those of the wave who are due, as far as the crowd cap allows. */
function stepWave(H, zone) {
  const d = H.director;
  d.waveT -= H.dt;
  while (d.waveLeft > 0 && d.waveT <= 0 && hasRoom(H)) {
    const e = nextOfWave(H, zone);
    if (!e) break;
    joinWave(d, e);
    d.arrived += 1;
    d.waveLeft -= 1;
  }
  if (d.waveT < 0 && d.waveLeft > 0) d.waveT = 0; // held up by the crowd cap: no burst when room appears
}

function startBreather(H, zone) {
  const d = H.director;
  d.beat = BEAT.BREATHER;
  d.beatT = 0;
  d.waveLeft = 0;
  dropFood(H, zone);
}

function dropFood(H, zone) {
  const living = H.living;
  if (living.length === 0) return;
  let mid = 0;
  for (const s of living) mid += s.x;
  mid /= living.length;
  const x = arrivalX(H, clamp(mid + H.rng.range(-D.foodSpread, D.foodSpread), zone.x0 + 40, zone.x1 - 40));
  H.boons.push({ kind: PICKUP.FOOD, x, y: arrivalY(H, zone, x) - 24 }, H.t);
}

/**
 * A hold-out goes by its clock (rounds.js): so many waves, and everybody who comes is one of them. The next is due when its round is, or as soon
 * as the last has been beaten: then the clock goes forward by what that saves. So the last wave opens the gate, and the clock does if nobody beats it.
 * Waves pile up: whoever is left of one counts with the next, and whoever there was no room for still comes.
 */
function stepRound(H, zone, z) {
  const d = H.director;
  const { wave, waves, since, left } = roundAt(H.mission.zones[d.zone], z.timeLeft);
  if (wave !== d.round) {
    if (d.round > 0) dropFood(H, zone);
    d.round = wave;
    ringBell(H, P.whole);
    d.waveLeft += d.waveSize;
  }
  stepSpawners(H, zone);
  stepWave(H, zone);
  if (left > P.rest && isBeaten(d)) z.timeLeft -= left - P.rest;
  d.beat = since < P.toll ? BEAT.TOLL : BEAT.BUILD;
  d.tollIn = d.beat === BEAT.BUILD && wave < waves ? left : null;
}

/** Advance the beats of the active zone one tick. */
export function stepDirector(H) {
  const d = H.director;
  const zone = zoneNow(H);
  if (!zone) {
    d.beat = BEAT.BREATHER; // every gate is open: nothing more comes
    d.tollIn = null;
    return;
  }
  if (!H.spawning) {
    d.tollIn = null;
    return;
  }
  const holdout = holdoutNow(H);
  if (holdout) {
    stepRound(H, zone, holdout);
    return;
  }
  const dt = H.dt;
  d.beatT += dt;

  if (d.beat === BEAT.BUILD) {
    stepSpawners(H, zone);
    d.trickleT -= dt;
    if (d.trickleT <= 0) {
      d.trickleT += D.trickleEvery / crowdOf(H);
      if (hasRoom(H)) {
        d.side = -d.side;
        spawnArrival(H, zone, d.side, 'trickle');
      }
    }
    if (d.beatT >= d.buildLen) startToll(H);
    else d.tollIn = d.buildLen - d.beatT;
  } else if (d.beat === BEAT.TOLL) {
    stepSpawners(H, zone);
    stepWave(H, zone);
    if ((isBeaten(d) && d.beatT >= D.tollMin) || d.beatT >= D.tollMax) startBreather(H, zone);
  } else if (d.beatT >= D.breather) {
    d.cycle += 1;
    d.buildLen = buildLength(d.cycle);
    d.beat = BEAT.BUILD;
    d.beatT = 0;
    d.trickleT = D.trickleEvery;
  }
  if (d.beat !== BEAT.BUILD) d.tollIn = null;
}
