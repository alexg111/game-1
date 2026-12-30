// Enemy behaviours: rusher, shooter, flyer, burster, brute, the Risen bone pile, the way the Warren-folk get about, and the way the
// Clockwork Host winds itself up. The bosses, the support, the thief and what each faction has to itself have files of their own.
// Everything works on the horde-side context `H` (see horde-side.js). Enemies never read hero objects:
// their targets are the hero states the link has delivered.

import { ELITE_MOD, ENEMY } from '../shared/contracts.js';
import { approach, clamp } from '../shared/math.js';
import { TUNING } from '../data/tuning.js';
import { SPAWNER, isBoss } from '../data/enemies.js';
import { ceilingOver, holeOver, surelySeen } from '../shared/view.js';
import { heightOn, moveBody, surfaceBelow } from './level.js';
import { tickStatuses } from './statuses.js';
import { hasMod, stepElite } from './elites.js';
import { isDue } from './boss.js';
import { sexton } from './sexton.js';
import { pitboss } from './pitboss.js';
import { escapement } from './escapement.js';
import { bellfounder } from './bellfounder.js';
import { support } from './support.js';
import { thief } from './thief.js';
import { hound } from './hound.js';
import { ghost } from './ghost.js';
import { mole } from './mole.js';
import { trolley } from './trolley.js';
import { musicbox } from './musicbox.js';
import { balloon } from './balloon.js';
import { ballista } from './ballista.js';

const T = TUNING;
const KNOCK_FRICTION = 600; // px/s^2 while an enemy is reeling from a knockback
const IDLE_FRICTION = 1800;
const ROCK_FACE = 700; // px/s that somebody on the roof gets up and down the sides of the rock

/** Put an enemy into a state and restart its state clock. */
export function setState(e, state) {
  e.state = state;
  e.stateT = 0;
}

/** Who, or what, an enemy goes for: a banner planted near it, or a card left there, before anybody, else the hero who is nearest or has asked for it. */
function targetOf(H, e) {
  let best = null;
  let bestD = Infinity;
  const consider = (it, draw) => {
    if (!it) return;
    const d = Math.hypot(it.x - e.x, it.y - e.y);
    if (d < draw && d < bestD) { bestD = d; best = it; }
  };
  for (const s of H.heroes) { // the banner of a hero who is down still stands
    consider(s.banner, T.bulwark.draw);
    consider(s.decoy, T.decoy.draw);
  }
  if (best) return best;
  const living = H.living;
  bestD = Infinity;
  for (let i = 0; i < living.length; i++) {
    const s = living[i];
    const d = Math.hypot(s.x - e.x, s.y - e.y) - s.taunt;
    if (d < bestD) { bestD = d; best = s; }
  }
  return best;
}

/** How much faster than usual an enemy goes, and gets round to the next thing: hasted, cheered, wound up. A tell is never shortened. */
export const paceOf = (e) => e.haste * e.wind;

/** One of a faction that is wound goes slowly at first, and faster the longer it is about. Champions go at their own pace, and so does whoever was hasted to begin with. */
function windUp(H, e) {
  const { from, to, after, over } = H.faction.winds;
  if (e.champion || hasMod(e, ELITE_MOD.HASTED)) return;
  if (!e.guard && e.state !== 'spawn') e.about += H.dt; // (a forge's guard has not been let go yet)
  e.wound = clamp((e.about - after) / over, 0, 1);
  e.wind = from + (to - from) * e.wound;
}

/** Walk toward `dir` (-1, 0, 1) at `speed`, unless reeling from a knockback. */
export function walk(H, e, dir, speed) {
  if (e.knockT > 0) e.vx = approach(e.vx, 0, KNOCK_FRICTION * H.dt);
  else e.vx = approach(e.vx, dir * speed * e.slow * paceOf(e), e.def.accel * H.dt);
}

/** `up`: how far over its feet the ledge is that it wants to be on. */
function hop(H, e, up = 0) {
  e.vy = -Math.max(e.def.jumpSpeed, up > 0 && up <= T.leap.most ? Math.sqrt(2 * T.gravity * (up + T.leap.clear)) : 0);
  e.jumpCd = H.rng.range(0.5, 1.1);
}

/** Up a wall that is in the way, hand over hand, for a faction that climbs: true while it does. Nobody climbs the edge of the world. */
function scale(H, e, dir) {
  const { climbs } = H.faction;
  if (!climbs || dir === 0 || e.hitWall !== dir || e.knockT > 0 || e.x - e.w / 2 < 1 || e.x + e.w / 2 > H.level.width - 1) return false;
  e.vy = -climbs.speed * e.slow;
  e.climbedAt = H.t;
  if (e.state === 'move') setState(e, 'climb');
  return true;
}

/** Over a wall in the way, for whoever only walks. */
export function hopOver(H, e, dir) {
  if (scale(H, e, dir)) return;
  if (e.onGround && e.hitWall !== 0 && e.hitWall === dir && e.jumpCd <= 0) hop(H, e);
}

/** Jump at what it is after above, hop over a wall in the way, drop through a platform to what is below. */
export function climb(H, e, dir, dx, dy) {
  if (scale(H, e, dir)) return;
  if (!e.onGround || e.knockT > 0) return;
  if (e.hitWall !== 0 && e.hitWall === dir) hop(H, e);
  else if (dy < -40 && Math.abs(dx) < 260 && e.jumpCd <= 0) hop(H, e, e.y - surfaceBelow(H.level, e.x + dx, e.y + dy));
  else if (dy > 40 && e.onOneWay && Math.abs(dx) < 220) e.dropT = 0.25;
}

/** Whoever goes up and down after a hero. */
const CLIMBS = new Set([ENEMY.RUSHER, ENEMY.BURSTER, ENEMY.BRUTE, ENEMY.HOUND, ENEMY.MOLE, ENEMY.COAT]);

/** What one of those makes for: `target`, or if that is up on something too high to jump to, the nearest ledge on the way there that is not. */
function wayTo(H, e, target) {
  if (!e.onGround || e.y - target.y <= T.leap.most || !CLIMBS.has(e.type)) return target;
  const top = surfaceBelow(H.level, target.x, target.y);
  if (e.y - top <= T.leap.most) return target;
  let step = target;
  let least = Infinity;
  for (const s of H.level.oneWays) {
    if (s.y0 > e.y - 40 || s.y0 < top || e.y - s.y0 > T.leap.most) continue;
    const x = clamp(e.x, s.x0 + e.w, s.x1 - e.w);
    if (Math.abs(x - e.x) >= least) continue;
    least = Math.abs(x - e.x);
    step = { ...target, x, y: s.y0 };
  }
  return step;
}

/** A rusher on the roof: along it until it is over whoever it is after, a moment hanging by its hands, and down. It moves itself. */
function overhead(H, e, target) {
  const { above, tell, lands } = H.faction.climbs;
  if (e.knockT > 0 || (e.state === 'hang' && e.stateT >= tell) || holeOver(H.mission, e.x, e.y)) { // knocked off, or lets go, or there is no more of it
    e.vx = e.knockT > 0 ? e.vx : 0;
    e.vy = 0;
    e.cd = Math.max(e.cd, lands);
    setState(e, 'move');
    return false;
  }
  const dx = target.x + e.offset - e.x;
  if (e.state === 'cling' && Math.abs(dx) <= above) setState(e, 'hang');
  if (e.state === 'cling') {
    e.facing = dx >= 0 ? 1 : -1;
    walk(H, e, e.facing, e.speed);
  } else e.vx = 0;
  e.x += e.vx * H.dt;
  e.y = approach(e.y, ceilingOver(H.mission, e.x, e.y) + e.h, ROCK_FACE * H.dt); // and down or up the side of whatever hangs from it
  return true;
}

function rusher(H, e, target) {
  if ((e.state === 'cling' || e.state === 'hang') && overhead(H, e, target)) return true;
  const def = e.def;
  const dx = target.x - e.x;
  const dy = target.y - e.y;
  if (e.state === 'windup') {
    walk(H, e, 0, 0);
    if (e.stateT >= def.windup) { // a tell is never shortened, not even for a hasted elite
      e.atk += 1;
      setState(e, 'attack');
      if (e.knockT <= 0) e.vx = e.facing * 140;
    }
    return;
  }
  if (e.state === 'attack') {
    walk(H, e, 0, 0);
    if (e.stateT >= def.attackTime) {
      setState(e, 'move');
      e.cd = def.cooldown / paceOf(e);
    }
    return;
  }
  e.facing = dx >= 0 ? 1 : -1;
  const want = dx + e.offset;
  const dir = want > 8 ? 1 : want < -8 ? -1 : 0;
  walk(H, e, dir, e.speed);
  climb(H, e, dir, dx, dy);
  const far = Math.max(1, e.scale); // as in hostiles.js
  if (e.cd <= 0 && e.knockT <= 0 && Math.abs(dx) <= def.reach * far * 0.8 && dy <= def.reachDown && -dy <= def.reachUp * far * 0.7) setState(e, 'windup');
}

/**
 * Is an enemy on the screen of the hero it is about to shoot at? Nobody shoots at a hero from out of sight. (A banner has
 * no screen: anybody's will do.)
 */
export function onScreen(H, e, target) {
  const eyes = 'reports' in target ? [target] : H.heroes;
  return eyes.some((s) => surelySeen(H.mission, s.x, s.y, e.x, e.y - e.h / 2, e.def.inView));
}

/** The angle a shooter's shot would leave at, from its bow to its target's chest: what the renderer points the bow along. */
function lineOfFire(e, dx, dy) {
  return Math.atan2(dy - 30 + e.h * 0.7, dx - e.facing * 14);
}

function shooter(H, e, target) {
  const def = e.def;
  const dx = target.x - e.x;
  const dy = target.y - e.y;
  const d = Math.abs(dx);
  e.timer -= H.dt * paceOf(e);
  if (e.state === 'windup') {
    walk(H, e, 0, 0);
    e.facing = dx >= 0 ? 1 : -1;
    e.aim = lineOfFire(e, dx, dy);
    if (e.stateT >= def.tell) {
      if (!onScreen(H, e, target)) { setState(e, 'move'); return; } // the hero has gone: it lowers its bow
      H.fireShot(e, target);
      e.atk += 1;
      setState(e, 'attack');
    }
    return;
  }
  if (e.state === 'attack') {
    walk(H, e, 0, 0);
    if (e.stateT >= def.attackTime) setState(e, 'move');
    return;
  }
  e.aim = null;
  e.facing = dx >= 0 ? 1 : -1;
  const seen = onScreen(H, e, target);
  let dir = 0;
  if (d < def.holdMin) dir = -e.facing;
  else if (d > def.holdMax || !seen) dir = e.facing;
  walk(H, e, dir, e.speed);
  hopOver(H, e, dir);
  if (e.timer <= 0 && e.knockT <= 0 && seen && Math.abs(dy) <= def.sightY) {
    if (H.t < (H.nextShot.get(target.id) || 0)) { // another archer has just had this turn: try again in a moment, not all at once
      e.timer = H.rng.range(0, def.shotGap);
      return;
    }
    H.nextShot.set(target.id, H.t + def.shotGap);
    setState(e, 'windup');
    e.aim = lineOfFire(e, dx, dy);
    e.timer = def.shotEvery * H.rng.range(0.92, 1.12);
  }
}

function burster(H, e, target) {
  const def = e.def;
  const dx = target.x - e.x;
  const dy = target.y - e.y;
  if (e.state === 'fuse') {
    walk(H, e, 0, 0);
    if (e.stateT >= def.fuse) H.detonate(e);
    return;
  }
  e.facing = dx >= 0 ? 1 : -1;
  const dir = Math.abs(dx) > 20 ? e.facing : 0;
  walk(H, e, dir, e.speed);
  climb(H, e, dir, dx, dy);
  if (Math.abs(dx) <= def.triggerRange && Math.abs(dy) <= 70) setState(e, 'fuse');
}

/** What something on wheels makes of the slope it is on: more than 1 going down it, less going up. */
function downhill(H, e) {
  const { rides } = H.faction;
  const r = rides && e.onRamp && H.level.ramps.find((s) => e.x >= s.x && e.x <= s.x + s.w && Math.abs(heightOn(s, e.x) - e.y) < 2);
  return r ? 1 + (rides * e.facing * (r.y1 - r.y0)) / r.w : 1;
}

function brute(H, e, target) {
  const def = e.def;
  const dx = target.x - e.x;
  const dy = target.y - e.y;
  if (e.state === 'windup') {
    walk(H, e, 0, 0);
    if (e.stateT >= def.windup) {
      e.atk += 1;
      setState(e, 'charge');
      e.vx = e.facing * def.chargeSpeed;
    }
    return;
  }
  if (e.state === 'charge') {
    const blocked = e.hitWall === e.facing && e.stateT > H.dt * 1.5;
    if (e.stateT >= def.chargeTime || blocked) {
      e.stunT = def.recover; // winded after the charge
      e.cd = def.cooldown / paceOf(e);
      setState(e, 'stun');
    } else {
      e.vx = e.facing * def.chargeSpeed * downhill(H, e);
    }
    return;
  }
  e.facing = dx >= 0 ? 1 : -1;
  const dir = Math.abs(dx) > 30 ? e.facing : 0;
  walk(H, e, dir, e.speed);
  climb(H, e, dir, dx, dy); // heaves itself over low walls, and up and down after a hero
  if (e.cd <= 0 && e.onGround && Math.abs(dx) <= def.chargeRange && Math.abs(dy) <= def.chargeLevel) setState(e, 'windup');
}

/** What each kind does with a target. One that has seen to its own movement this tick, off the ground, says so by returning true. */
const GROUND_AI = { [ENEMY.RUSHER]: rusher, [ENEMY.SHOOTER]: shooter, [ENEMY.BURSTER]: burster, [ENEMY.BRUTE]: brute, [ENEMY.SEXTON]: sexton, [ENEMY.PITBOSS]: pitboss, [ENEMY.ESCAPEMENT]: escapement, [ENEMY.BELLFOUNDER]: bellfounder, [ENEMY.SUPPORT]: support, [ENEMY.THIEF]: thief,
  // (a gentleman goes about it as anybody would, with a longer arm)
  [ENEMY.HOUND]: hound, [ENEMY.MOLE]: (H, e, target) => mole(H, e, target, rusher), [ENEMY.COAT]: rusher, [ENEMY.TROLLEY]: trolley, [ENEMY.MUSICBOX]: musicbox, [ENEMY.BALLISTA]: ballista,
};

/** Flyers ignore the level entirely, but for the roof: they cruise above their target and swoop through it in an arc. */
function stepFlyer(H, e, target) {
  const def = e.def;
  const dt = H.dt;
  const level = H.level;
  if (target && e.state === 'attack') {
    const u = Math.min(1, e.stateT / def.diveTime);
    const nx = e.sx + (e.ex - e.sx) * u;
    const ny = Math.min(level.groundY, e.sy + (e.ty - e.sy) * 4 * u * (1 - u));
    e.vx = (nx - e.x) / dt;
    e.vy = (ny - e.y) / dt;
    e.x = nx;
    e.y = ny;
    if (u >= 1) {
      setState(e, 'move');
      e.timer = H.rng.range(def.diveEveryMin, def.diveEveryMax) / paceOf(e);
      e.vx = clamp(e.vx, -e.speed, e.speed);
      e.vy = 0;
    }
    return;
  }
  if (!target) {
    if (e.state === 'windup' || e.state === 'attack') setState(e, 'move');
    e.vx = approach(e.vx, 0, def.accel * dt);
    e.vy = approach(e.vy, 0, def.accel * dt);
  } else if (e.state === 'windup') {
    e.vx = approach(e.vx, 0, def.accel * 2 * dt);
    e.vy = approach(e.vy, -70, def.accel * 2 * dt); // rears up before the dive
    if (e.stateT >= def.tell) {
      e.atk += 1;
      setState(e, 'attack');
      e.sx = e.x;
      e.sy = e.y;
      e.ty = Math.min(level.groundY, target.y - 20);
      e.ex = clamp(e.x + 2 * (target.x - e.x), e.w, level.width - e.w);
      e.facing = e.ex >= e.sx ? 1 : -1;
    }
  } else {
    const dx = target.x + e.offset - e.x;
    const wantY = target.y - e.hover + Math.sin(H.t * 3 + e.phase) * 26;
    const speed = e.speed * e.slow * paceOf(e);
    if (e.knockT > 0) e.vx = approach(e.vx, 0, KNOCK_FRICTION * dt);
    else e.vx = approach(e.vx, clamp(dx * 2, -speed, speed), def.accel * dt);
    e.vy = approach(e.vy, clamp((wantY - e.y) * 3, -speed, speed), def.accel * dt);
    e.facing = target.x >= e.x ? 1 : -1;
    e.timer -= dt;
    if (e.timer <= 0 && Math.abs(target.x - e.x) <= def.diveRange) setState(e, 'windup');
  }
  e.x = clamp(e.x + e.vx * dt, e.w / 2, level.width - e.w / 2);
  e.y = Math.max(ceilingOver(H.mission, e.x, target ? target.y : e.y) + e.h, Math.min(level.groundY, e.y + e.vy * dt));
}

/** The same for those who are not on the ground at all: they see to their own movement, and are called with no target as well. */
const AIR_AI = { [ENEMY.GHOST]: ghost, [ENEMY.BALLOON]: balloon };

/**
 * A grave's guard stands by it until a hero comes near the grave or the guard, the grave is damaged or gone,
 * or the guard itself is hurt. In the calm a mission begins with, coming near is not enough.
 * Once woken it hunts like any other enemy. Returns true when it wakes.
 */
function guardWakes(H, e) {
  const grave = e.guard;
  let wake = grave.dead || grave.hp < grave.maxHp || e.hp < e.maxHp;
  if (!wake && H.t >= T.director.opening.calm) {
    const living = H.living;
    for (let i = 0; i < living.length; i++) {
      const x = living[i].x;
      if (Math.abs(x - grave.x) < SPAWNER.guardWake || Math.abs(x - e.x) < SPAWNER.guardWake) wake = true;
    }
  }
  if (wake) e.guard = null;
  return wake;
}

/** A bone pile that has lain long enough gets back up as a rusher. Its second death gives no reward. */
export function reassemble(H, e) {
  const def = H.kinds[ENEMY.RUSHER];
  e.type = ENEMY.RUSHER;
  e.def = def;
  e.w = def.w;
  e.h = def.h;
  e.maxHp = H.healthOf(def);
  e.hp = e.maxHp;
  e.rewarded = false;
  e.canPile = false;
  e.cd = 0.3;
  setState(e, 'spawn');
}

/**
 * Advance one enemy one tick: state timers, behaviour, then movement against the level.
 * @param {Object} H horde-side context
 * @param {Object} e enemy
 */
export function stepEnemy(H, e) {
  const dt = H.dt;
  tickStatuses(H, e);
  if (e.dead) return; // burned or blighted away
  if (e.elite) stepElite(H, e);
  e.stateT += dt;
  if (e.knockT > 0) e.knockT -= dt;
  if (e.cd > 0) e.cd -= dt;
  if (e.jumpCd > 0) e.jumpCd -= dt;
  if (e.cheerT > 0 && (e.cheerT -= dt) <= 0) e.haste /= e.cheerBy; // the good word has worn off
  if (H.faction.winds) windUp(H, e);

  let acting = !e.inert;
  if (e.dying) { // a burster that was killed: nothing stops its last fuse
    if (e.stateT >= e.def.fuse) {
      H.detonate(e);
      return;
    }
    acting = false;
    e.stunT = 0;
  } else if (e.type === ENEMY.PILE) {
    if (e.stateT >= e.def.reassemble) reassemble(H, e);
    acting = false;
  } else if (e.state === 'spawn') {
    if (e.stateT >= T.director.spawnTime) setState(e, 'move');
    acting = false;
  }
  if (e.stunT > 0 && isBoss(e) && isDue(H, e)) { // it has something to say first
    e.stunT = 0;
    setState(e, 'move');
  }
  if (e.stunT > 0) {
    e.stunT -= dt;
    if (e.state !== 'stun') setState(e, 'stun');
    if (e.stunT <= 0) setState(e, 'move');
    acting = false;
  }
  if (e.frozenT > 0 && !e.dying) { // frozen solid
    if (e.state !== 'frozen') setState(e, 'frozen');
    e.vx = 0;
    if (e.def.flies) e.vy = 0;
    acting = false;
  } else if (e.state === 'frozen') {
    setState(e, 'move');
  }
  if (acting && e.guard !== null && !guardWakes(H, e)) acting = false; // a grave's guard stands by until woken
  const target = acting ? targetOf(H, e) : null;

  if (e.def.flies) {
    (AIR_AI[e.type] || stepFlyer)(H, e, target);
    return;
  }
  if (target) {
    if (GROUND_AI[e.type](H, e, wayTo(H, e, target))) return;
    if (e.state === 'climb' && e.climbedAt !== H.t) setState(e, 'move'); // over the top of it, or thought better of it
  } else if ((e.state === 'cling' || e.state === 'hang') && e.knockT <= 0) {
    return; // nobody to come down on: it holds on
  } else {
    if (e.aim !== null && e.state !== 'windup' && e.state !== 'attack') e.aim = null;
    if (acting && e.state !== 'move') setState(e, 'move');
    e.vx = approach(e.vx, 0, (e.knockT > 0 ? KNOCK_FRICTION : IDLE_FRICTION) * dt);
  }
  if (e.dead) return; // blew itself up, or made off
  if (e.dropT > 0) e.dropT -= dt;
  e.vy = Math.min(e.vy + T.gravity * dt, T.hero.maxFall);
  moveBody(H.level, e, dt);
}
