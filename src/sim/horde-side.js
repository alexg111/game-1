// The horde side: one copy only, on the host. It owns enemies, spawners, the director, gates, zone locks and
// mission progress. It learns about heroes only from the hero states the link delivers, applies each damage
// report exactly once, decides deaths, and publishes its own state for every hero side to draw and react to.

import { BEAT, BLESSING, ELEMENT, ELITE_MOD, ENEMY, HORDE_PEER, MISSION_STATE } from '../shared/contracts.js';
import { circleHitsFeetBox } from '../shared/math.js';
import { createRng, hash32 } from '../shared/rng.js';
import { bigHealthScale, enemyDamageScale, enemyHealthScale, oldHandShare } from '../shared/scaling.js';
import { floorsOf, isTower } from '../shared/view.js';
import { TUNING } from '../data/tuning.js';
import { FACTIONS, SPAWNER, isBoss, isHidden, kindsOf } from '../data/enemies.js';
import { tierOf } from '../data/tiers.js';
import { createLevel } from './level.js';
import { createRollingList, createRollingReader } from './rolling.js';
import { setState, stepEnemy } from './enemy-ai.js';
import { dazeFor, healthAfter, isSafe, wearParts } from './boss.js';
import { createDirector, guardOf, stepDirector } from './director.js';
import { createZoneStates, stepLocks, writeObjective } from './locks.js';
import { addBarb, addBlightStack, addChill, applyStatus, elementalDamage, freshStatuses, spreadFire, toughnessOf } from './statuses.js';
import { stepMarks } from './marks.js';
import { lob } from './lob.js';
import { stepBarrage } from './barrage.js';
import { runMachines } from './machines.js';
import { ownRoom, stepRoof } from './roof.js';
import { runBronze } from './bronze.js';
import { createTraps, dropBasket, hitTrap, setOffTrap, stepTraps, trapsSeen } from './traps.js';
import { hasMod, leech, makeElite, onEliteDeath, rollElite, rollSecond, stepHazards } from './elites.js';
import { takeOver } from './handover.js';

const T = TUNING;
const E = TUNING.elements;
const GIFTS = Object.values(BLESSING);
const DEAD_EPS = 1e-9;
const ROLLS_ELITE = new Set(['spawner', 'garrison', 'trickle', 'toll', 'escort']); // where an elite can turn up by chance

/**
 * @typedef {Object} HordeState  what the horde side publishes on the link
 * @property {number} t
 * @property {string} state      MISSION_STATE value
 * @property {number} time       mission clock; frozen when the mission ends
 * @property {string} beat       BEAT value
 * @property {number|null} tollIn
 * @property {number} waveLeft   how many of the last wave are still on their way
 * @property {number} zone       index of the active zone; zones.length once every gate is open
 * @property {{lock:string, timeLeft:number|null, target:string|null, targetHp:number|null}} objective  the active zone's lock; targetHp stays null until the champion has appeared
 * @property {{id:number, x:number, zone:number, open:boolean}[]} gates
 * @property {Object[]} spawners {id, x, y, zone, hp, max, stage, dead}
 * @property {Object[]} enemies  {id, type, x, y, vx, facing, hp, max, state, stateT, elite, elite2, old, atk, burn, frost, shock, blight, barbs, shield, scale, champion, aim, cheered, bag, wound, spent, safe, broken, caught}; spent: it has been paid for once, and will not be again. safe: a boss between two phases (boss.js). broken: which of its parts are, as bits. caught: what has a boss dazed, if it is the room
 * @property {import('../shared/contracts.js').DeathInfo[]} deaths  rolling list
 * @property {Object[]} shots       rolling list: {seq, id, kind, x, y, vx, vy, damage, life, size, ownerId, turns}; turns: how often it comes back from the wall, never when left out
 * @property {Object[]} explosions  rolling list: {seq, x, y, r, damage, kind, element}
 * @property {Object[]} marks       rolling list: {seq, id, ownerId, x, y, r, after, what}: something will come down here `after` seconds after it was said (marks.js)
 * @property {Object[]} boons       rolling list: {seq, kind, x, y}: things every hero gets a pickup of
 * @property {Object[]} hazards     lingering hostile areas: {id, x, y, r, ttl, damage, element}
 * @property {Object[]} plots       {id, x, w, y}: the fresh earth a boss has left, the oldest first
 * @property {{left:number|null}[]} props  one for each of MissionDef.props. left: null while it stands, then the seconds until what it held up comes down, and 0 once that has
 * @property {{at:number, down:number|null}|null} bronze  when the last floor of the siege began to be cast, and when that was over; null until then (bronze.js)
 * @property {Object[]} cheers      rolling list: {seq, x, y, r}: a support has seen to whoever was near
 * @property {Object[]} escapes     rolling list: {seq, enemyId, x, y}: a thief that is gone, and not dead
 * @property {Object[]} traps       {id, kind, x, y, vx, hp (0..1), state}: barrels and loads not yet set off
 * @property {{id:number, x:number, y:number, gives:string, left:number|null}[]} shrines  left: null until it is used, then the seconds left of its blessing
 * @property {string} by          which horde side this is: another one that takes over (handover.js) has another name
 * @property {Object<string, number>} applied  hero id -> the last of that hero's damage reports that is in here
 */

function stageOf(spawner) {
  const share = spawner.hp / spawner.maxHp;
  return share > 2 / 3 ? 0 : share > 1 / 3 ? 1 : 2;
}

/** Larger or smaller than its kind. */
function resize(e, scale) {
  e.scale = scale;
  e.w = e.def.w * scale;
  e.h = e.def.h * scale;
}

/** One that has been at it for longer than the rest (TUNING.oldHand). `fresh`: its health is not what somebody else had left of it. */
function makeOld(e, fresh) {
  const { healthMult, scale, haste } = T.oldHand;
  e.old = true;
  resize(e, scale);
  e.haste *= haste;
  if (fresh) e.hp = e.maxHp *= healthMult;
}

/** Bring an enemy into the world. Returns it. `small`: one of the small ones of its kind, if there are any (data/enemies.js), who only come as a swarm. */
function spawn(H, type, x, y, opts = {}) {
  const def = H.kinds[type];
  const rng = H.rng;
  const little = opts.small === true && def.small;
  const maxHp = opts.hp !== undefined ? opts.hp : little ? H.healthOf(little) : H.healthOf(def, opts.healthMult);
  const state = opts.state || 'move';
  const e = {
    id: H.nextId++, type, def, x, y, vx: 0, vy: 0, w: def.w, h: def.h,
    onGround: false, onOneWay: false, hitWall: 0, dropT: 0,
    facing: -1, hp: maxHp, maxHp, state, stateT: 0, atk: 0, elite: null, elite2: null, old: false,
    speed: def.speedMin !== undefined ? rng.range(def.speedMin, def.speedMax) : 0,
    offset: type === ENEMY.RUSHER ? rng.range(-24, 24) : def.flies ? rng.range(-110, 110) : 0,
    hover: def.flies ? rng.range(def.hoverMin, def.hoverMax) : 0,
    phase: rng.range(0, 6.28),
    cd: rng.range(0.2, 0.6), jumpCd: 0,
    timer: type === ENEMY.SHOOTER ? rng.range(0.5, 1.4) : def.flies ? rng.range(1, 2.2) : 0,
    slow: 1, haste: 1, wind: 1, wound: 0, about: 0, cheerT: 0, cheerBy: 1, bag: 0, stunT: 0, pinAt: 0, dazeAt: 0, pressAt: 0, opened: 0, safeTill: 0, caught: null, broken: def.notYet || 0, worn: [0, 0, 0], knockT: 0, shield: false, stopped: 0, scale: 1, counts: def.swarm || opts.small ? T.swarm.counts : 1, trailT: 0,
    ...freshStatuses(),
    sx: 0, sy: 0, ex: 0, ty: 0, aim: null,
    spawnerId: opts.spawnerId || 0, zone: opts.zone === undefined ? -1 : opts.zone, wave: false, champion: false, guard: null,
    from: opts.from || 'debug', bornX: x, bornState: state,
    rewarded: opts.rewarded !== false,
    canPile: type === ENEMY.RUSHER && opts.pile !== false && H.faction.piles > 0,
    inert: opts.inert === true,
    dead: false, exploded: false, dying: false, killer: null,
    net: null,
  };
  if (little) resize(e, little.scale);
  const byChance = ROLLS_ELITE.has(e.from) && !def.swarm; // (nobody in a swarm is anybody in particular)
  const mod = opts.elite || (byChance ? rollElite(H, e.zone) : null);
  if (mod) {
    makeElite(e, mod, opts.elite2 || rollSecond(H, mod, opts.from === 'champion'), opts.healthMult ? 1 : undefined); // a champion's health comes from its lock, not from the usual five times
    H.counters.elites += 1;
  }
  if (opts.old || (!mod && H.oldHands > 0 && byChance && !def.toughness && rng.next() < H.oldHands)) makeOld(e, opts.hp === undefined);
  if (!mod && type === ENEMY.RUSHER && H.faction.shields && ROLLS_ELITE.has(e.from)) e.shield = rng.next() < H.faction.shields;
  e.net = {
    id: e.id, type, x, y, vx: 0, facing: -1, hp: e.hp, max: e.maxHp, state, stateT: 0, elite: e.elite, elite2: e.elite2, old: e.old, atk: 0,
    burn: 0, frost: 0, shock: 0, blight: 0, barbs: 0, shield: e.shield, scale: e.scale, champion: false, aim: null, cheered: false, bag: 0, wound: 0, spent: false, safe: false, broken: e.broken, caught: null,
  };
  H.enemies.push(e);
  H.byId.set(e.id, e);
  if (opts.count !== false) H.counters.spawned += 1;
  return e;
}

/** A burster's blast, or a trap's: an explosion entry for the hero sides, damage to the enemies around it, and whatever traps are near go too. */
function burst(H, x, y, def, killerId, kind = ENEMY.BURSTER) {
  H.explosions.push({ x, y, r: def.blastRadius, damage: def.blastHero * H.damageScale, kind, element: null }, H.t);
  for (const p of H.traps) if (circleHitsFeetBox(x, y, def.blastRadius, p.x, p.y, p.w, p.h)) setOffTrap(p, killerId);
  if (def.blastGrave) for (const s of H.spawners) if (!s.bell && circleHitsFeetBox(x, y, def.blastRadius, s.x, s.y, SPAWNER.w, SPAWNER.h)) hurtSpawner(H, s, def.blastGrave * H.bigScale, killerId);
  const damage = def.blastEnemy * H.healthScale;
  const enemies = H.enemies;
  for (let i = 0; i < enemies.length; i++) {
    const o = enemies[i];
    if (o.dead || isHidden(o.type, o.state) || !circleHitsFeetBox(x, y, def.blastRadius, o.x, o.y, o.w, o.h)) continue;
    if (!toughnessOf(o)) {
      o.vx = (o.x >= x ? 1 : -1) * 300;
      o.knockT = 0.25;
    }
    hurtEnemy(H, o, o.type === ENEMY.BURSTER && !o.elite ? Math.max(damage, o.hp) : damage, killerId, 'blast'); // one always sets off the next
  }
}

function leavePile(H, e) {
  const pile = spawn(H, ENEMY.PILE, e.x, e.y, { state: 'move', from: 'pile', inert: e.inert, rewarded: false, pile: false, hp: H.kinds[ENEMY.PILE].health, count: false, zone: e.zone });
  const rusher = H.kinds[ENEMY.RUSHER];
  pile.speed = H.rng.range(rusher.speedMin, rusher.speedMax);
  pile.offset = H.rng.range(-24, 24);
}

/** Not a gentleman at all, then: as many small gobs as there was room for in the coat. */
function comeApart(H, e) {
  for (let i = 0; i < e.def.parts; i++) {
    const side = i - (e.def.parts - 1) / 2;
    const gob = spawn(H, ENEMY.RUSHER, e.x + side * 20, e.y, { from: 'coat', small: true, inert: e.inert, pile: false, count: false, zone: e.zone });
    Object.assign(gob, { vx: side * 170, vy: -300 - 90 * i, knockT: 0.25 });
  }
}

/** One fewer of its grave's own, and of the wave it came with. */
function leaveCount(H, e) {
  const s = H.spawnerById.get(e.spawnerId);
  if (s) s.alive -= 1;
  if (e.wave) H.director.waveAlive -= 1;
}

function killEnemy(H, e, killerId, cause, element = null, power = 0) {
  if (e.dead) return;
  e.dead = true;
  H.anyDead = true;
  H.counters.deaths += 1;
  H.deaths.push({
    enemyId: e.id, type: e.type, elite: e.elite, x: e.x, y: e.y - e.h / 2,
    killerId: killerId || null, cause, level: H.mission.level, rewarded: e.rewarded,
    element, power, // of the killing blow: a radiant kill can leave a mote
    champion: e.champion, worth: e.counts * (e.old ? T.oldHand.worth : 1),
  }, H.t);
  const burning = e.burnT > 0;
  if (burning) spreadFire(H, e);
  if (e.elite) onEliteDeath(H, e);
  leaveCount(H, e);
  if (e.champion && H.zones[e.zone]) H.zones[e.zone].slain = true;
  if (e.type === ENEMY.COAT) comeApart(H, e);
  if (e.type === ENEMY.BALLOON) dropBasket(H, e.x, e.y, killerId);
  if (e.type === ENEMY.SEXTON) H.plots.length = 0; // it settles
  if (e.type === ENEMY.BELLFOUNDER && H.bronze) H.bronze = { ...H.bronze, down: H.t };
  // the Risen twist: some rushers leave a pile that gets back up, unless they were burned, blasted or shattered
  if (e.type === ENEMY.RUSHER && e.canPile && cause !== 'fire' && cause !== 'blast' && !burning && e.frozenT <= 0 && H.rng.next() < H.faction.piles) {
    leavePile(H, e);
  }
}

/**
 * Take health off an enemy (after its toughness) and kill it at zero. A burster does not die on the spot:
 * its fuse is lit, and it goes off a moment later to the credit of whoever dealt the blow.
 */
function hurtEnemy(H, e, damage, by, cause, raw = false, element = null, power = 0) {
  if (e.dead || e.dying) return;
  const dealt = raw ? damage : damage * (1 - toughnessOf(e));
  e.hp = isBoss(e) ? healthAfter(H, e, dealt) : e.hp - dealt;
  if (e.hp > DEAD_EPS) return;
  if (e.type === ENEMY.BURSTER && !e.exploded) {
    e.hp = 0;
    e.dying = true;
    e.killer = by || null;
    const left = e.state === 'fuse' ? e.def.fuse - e.stateT : Infinity;
    if (left > e.def.deathFuse) {
      setState(e, 'fuse');
      e.stateT = e.def.fuse - e.def.deathFuse;
    }
    return;
  }
  killEnemy(H, e, by, cause, element, power);
}

function hurtSpawner(H, s, damage, by) {
  if (s.dead) return;
  s.hp -= damage;
  if (s.hp > DEAD_EPS) {
    s.stage = stageOf(s);
    return;
  }
  closeSpawner(H, s, by, true);
}

function closeSpawner(H, s, by, rewarded) {
  s.hp = 0;
  s.stage = 2;
  s.dead = true;
  H.counters.deaths += 1;
  H.deaths.push({
    enemyId: s.id, type: 'spawner', elite: null, x: s.x, y: s.y - SPAWNER.h / 2,
    killerId: by || null, cause: 'hit', level: H.mission.level, rewarded, element: null, power: 0, champion: false,
  }, H.t);
}

const DEATH_CAUSE = { hit: 'hit', cart: 'hit', blast: 'blast', fire: 'fire', status: 'status', through: 'hit', struck: 'other' };

/** A hero asks a shrine: the first to do so has it, for everybody. A blessing still running gives way to the new one. */
function bless(H, id) {
  const shrine = H.shrines.find((s) => s.id === id);
  if (!shrine || shrine.left !== null) return;
  for (const s of H.shrines) if (s.left > 0) s.left = 0;
  shrine.left = T.shrine.time;
}

/** Apply one damage report from a hero side. Each report gets here exactly once. */
function applyReport(H, report, heroId) {
  H.counters.reports += 1;
  if (H.state !== MISSION_STATE.PLAYING) return;
  if (report.cause === 'pray') {
    bless(H, report.enemyId);
    return;
  }
  const spawner = H.spawnerById.get(report.enemyId);
  if (spawner) {
    hurtSpawner(H, spawner, report.damage + (report.barbs || 0), heroId); // a second's worth of whatever stays in a grave, at once
    return;
  }
  const trap = H.traps.find((p) => p.id === report.enemyId);
  if (trap) {
    hitTrap(trap, report, heroId);
    return;
  }
  const e = H.byId.get(report.enemyId);
  if (!e || e.dead || e.dying) return;
  if (isHidden(e.type, e.state) && report.cause !== 'struck') return; // (it was still there on that hero's screen)
  const cause = report.cause;
  const element = report.element || null;
  const power = report.elementPower || 0;

  if (cause === 'struck') { // a hero says this enemy landed a hit on them
    if (hasMod(e, ELITE_MOD.LEECHING)) leech(H, e);
    if (report.damage > 0) hurtEnemy(H, e, report.damage, heroId, 'other', true); // thorns
    return;
  }
  if (cause === 'robbed') { // a hero says this thief has just had a coin of theirs
    e.bag += 1;
    return;
  }
  // a shield stops what comes from the front, until that has come to so much of its bearer's health, or a hit from behind breaks it;
  // fire and other lingering damage get past it without breaking it
  if (e.shield && cause !== 'fire' && cause !== 'status') {
    const front = (report.fromX - e.x) * e.facing > 0;
    const elite = hasMod(e, ELITE_MOD.SHIELDED);
    if (cause !== 'through' && front && !(cause === 'blast' && !elite)) { // (a door is not as good as whatever an elite has)
      H.counters.blocked += 1;
      e.stopped += report.damage;
      e.shield = e.stopped < e.maxHp * (elite ? T.elite.shieldHolds : H.faction.shieldHolds);
      return;
    }
    e.shield = false;
  }

  const boss = isBoss(e);
  if (boss && isSafe(H, e)) return;
  const daze = (time) => { e.stunT = Math.max(e.stunT, boss ? dazeFor(H, e, time) : time); };

  let dealt = elementalDamage(H, e, report.damage, element, power);
  if (element === ELEMENT.BLIGHT && power > 0) addBlightStack(e, heroId, report.last);
  const tough = toughnessOf(e);
  if (tough) dealt *= 1 - tough;
  if (report.knockX && !tough) {
    e.vx = report.knockX;
    e.knockT = 0.25;
    if (Math.abs(report.knockX) >= 200 && (e.state === 'windup' || e.state === 'dig')) setState(e, 'move'); // a hard knock breaks a wind-up, and spoils a hole
  }
  if (report.stun > 0) daze(report.stun);
  if (report.pin > 0 && !tough && H.t >= e.pinAt) {
    e.pinAt = H.t + report.pin + T.pin.rest;
    daze(report.pin);
  }
  if (cause === 'cart' && e.def.carted) Object.assign(e, { stunT: Math.max(e.stunT, e.def.carted), caught: 'cart' });
  if (report.chill > 0) addChill(e, report.chill, report.last);
  if (report.barbs > 0) addBarb(e, report.barbs, heroId);
  if (report.mud > 0) e.mudT = Math.max(e.mudT, report.mud);
  if (element && power > 0) applyStatus(H, e, element, power, dealt, heroId, report.last);
  const before = e.hp;
  hurtEnemy(H, e, dealt, heroId, DEATH_CAUSE[cause] || 'other', true, element, power);
  if (report.parts) wearParts(H, e, report.parts, before - e.hp);
}

function readHeroes(H) {
  const heroes = H.heroes;
  const living = H.living;
  heroes.length = 0;
  living.length = 0;
  for (const [id, entry] of H.endpoint.peers()) {
    const s = entry.state;
    if (!s || s.reports === undefined) continue; // not a hero
    heroes.push(s);
    if (!s.down) living.push(s);
    let reader = H.readers.get(id);
    if (!reader) {
      reader = createRollingReader();
      H.readers.set(id, reader);
    }
    reader.read(s.reports, (r) => applyReport(H, r, id));
    H.applied[id] = reader.last;
  }
}

/** Everything still up lies down where it stands, and nobody is paid for it. */
function layToRest(H) {
  for (const e of H.enemies) {
    e.rewarded = false;
    e.canPile = false;
    e.elite = null; // no parting fire
    killEnemy(H, e, null, 'other');
  }
  sweep(H);
}

/** In a tower: whoever is a storey below every hero has lost them for good, and stops taking up room in the crowd. */
function forgetBelow(H) {
  if (H.living.length === 0) return;
  let lowest = -Infinity;
  for (const s of H.living) lowest = Math.max(lowest, s.y);
  for (const e of H.enemies) {
    if (e.dead || e.champion || e.y < lowest + H.storey - T.tower.forget || (H.mission.bronze && e.y <= H.mission.bronze.floor)) continue; // (over that floor a hero can get a storey up, and is still there)
    e.dead = true;
    H.anyDead = true;
    leaveCount(H, e);
  }
}

function stepMission(H) {
  if (H.zone >= H.mission.zones.length) {
    if (!H.mission.end) { // nowhere to walk to: a Vigil is over when its night is
      layToRest(H);
      H.state = MISSION_STATE.COMPLETE;
      H.endTime = H.t;
      return;
    }
    for (const s of H.living) {
      if (s.x >= H.mission.end.x) {
        H.state = MISSION_STATE.COMPLETE;
        H.endTime = H.t;
        return;
      }
    }
  }
  if (H.heroes.length > 0) {
    let out = 0;
    for (const s of H.heroes) if (s.out) out++;
    H.outT = out === H.heroes.length ? H.outT + H.dt : 0;
    if (H.outT > H.grace) {
      H.state = MISSION_STATE.FAILED;
      H.endTime = H.t;
    }
  }
}

function sweep(H) {
  if (!H.anyDead) return;
  H.anyDead = false;
  const enemies = H.enemies;
  let kept = 0;
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (e.dead) H.byId.delete(e.id);
    else enemies[kept++] = e;
  }
  enemies.length = kept;
}

function publish(H) {
  const pub = H.pub;
  const d = H.director;
  pub.t = H.t;
  pub.state = H.state;
  pub.time = H.state === MISSION_STATE.PLAYING ? H.t : H.endTime;
  pub.beat = d.beat;
  pub.tollIn = d.tollIn;
  pub.waveLeft = d.waveLeft;
  pub.zone = H.zone;
  pub.traps = trapsSeen(H);
  pub.bronze = H.bronze;
  writeObjective(H, pub.objective);
  for (const s of H.spawners) {
    const n = s.net;
    n.hp = s.hp;
    n.stage = s.stage;
    n.dead = s.dead;
  }
  const list = pub.enemies;
  list.length = 0;
  const enemies = H.enemies;
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    const n = e.net;
    n.type = e.type;
    n.x = e.x;
    n.y = e.y;
    n.vx = e.vx;
    n.facing = e.facing;
    n.hp = e.hp;
    n.max = e.maxHp;
    n.state = e.state;
    n.stateT = e.stateT;
    n.elite = e.elite;
    n.atk = e.atk;
    n.burn = e.burnT > 0 ? Math.min(1, e.burnT / E.burnTime) : 0;
    n.frost = e.frozenT > 0 ? 1 : e.chill;
    n.shock = e.shockT > 0 ? Math.min(1, e.shockT / E.shockTime) : 0;
    n.blight = e.blightStacks / E.blightMaxStacks;
    n.barbs = e.barbStacks / T.barbs.max;
    n.shield = e.shield;
    n.scale = e.scale;
    n.champion = e.champion;
    n.cheered = e.cheerT > 0;
    n.bag = Math.min(1, e.bag / (e.def.bag || 1));
    n.wound = e.wound;
    n.spent = !e.rewarded;
    n.safe = isBoss(e) && isSafe(H, e);
    n.broken = e.broken;
    n.caught = e.state === 'stun' ? e.caught : null;
    n.aim = e.aim; // a shooter's line of fire while it winds up and shoots, else null
    list.push(n);
  }
  H.endpoint.publish(pub);
}

function addSpawner(H, zone, at) {
  const maxHp = SPAWNER.health * H.bigScale;
  const s = { id: H.nextId++, x: at.x, y: at.y, zone, hp: maxHp, maxHp, stage: 0, dead: false, dormant: false, timer: SPAWNER.intervals[0], alive: 0, garrison: 0, bell: at.bell === true, net: null };
  s.net = { id: s.id, x: s.x, y: s.y, zone, hp: maxHp, max: maxHp, stage: 0, dead: false, bell: s.bell };
  H.spawners.push(s);
  H.spawnerById.set(s.id, s);
  return s;
}

/**
 * Create the horde side for a mission.
 * @param {Object} options
 * @param {import('../shared/contracts.js').MissionDef} options.mission
 * @param {import('../link/loopback.js').LinkEndpoint} options.endpoint  joined as HORDE_PEER
 * @param {number} options.seed
 * @param {HordeState|null} [options.from]  carry on from what another horde side published last, instead of from the start
 * @param {string} [options.by]  what this one is called, to tell it from that one
 * @param {number} [options.grace]  seconds for which every hero has to be out before the mission is lost: news of one who is up again may be on its way
 * @returns {{step: (dt: number) => void, spawnEnemy: Function, spawnShot: Function, hurt: Function,
 *   setSpawning: (on: boolean) => void, debug: Object}}
 *   `step` is the simulation. The rest are hooks for tests and tools: place an enemy or a hostile shot,
 *   damage something directly, stop the director and spawners; `debug` is the side's internal state.
 */
export function createHordeSide({ mission: built, endpoint, seed, from = null, by = '', grace = 0 }) {
  const mission = ownRoom(built);
  const level = createLevel(mission);
  const floors = floorsOf(mission);
  const H = {
    mission, level, endpoint,
    storey: isTower(mission) ? floors[0] - floors[1] : 0, // how high the floors of a tower are, from one to the next
    tier: tierOf(mission.tier), // how often elites come, and how many modifiers they have
    kinds: kindsOf(mission.faction), // what each kind of enemy is like in this faction
    faction: FACTIONS[mission.faction] || {}, // who they are: what they are weak to, what they throw, and their twist
    rng: createRng(hash32(seed, HORDE_PEER, ...(from ? [by] : []))),
    t: 0,
    dt: 0,
    nextId: 1,
    healthScale: enemyHealthScale(mission.level), // of ordinary enemies, and of what is measured against them: blasts and mending
    bigScale: bigHealthScale(mission.level), // of brutes, champions, graves and traps
    oldHands: oldHandShare(mission.level), // how many of those it sends have been at it for longer
    damageScale: enemyDamageScale(mission.level) * tierOf(mission.tier).hits,
    enemies: [],
    byId: new Map(),
    spawners: [],
    spawnerById: new Map(),
    gates: mission.zones.map((z, i) => ({ id: i, x: z.x1, zone: i, open: false })),
    zones: createZoneStates(mission),
    zone: 0,
    heroes: [], // hero states delivered by the link
    living: [], // those not down
    nextShot: new Map(), // hero id -> when a shooter may next draw on that hero
    readers: new Map(), // hero id -> reader of that hero's damage reports
    applied: {}, // and how far it has got
    grace,
    outT: 0, // for how long every hero has been out
    deaths: createRollingList(T.link.rollWindow),
    shots: createRollingList(T.link.rollWindow),
    explosions: createRollingList(T.link.rollWindow),
    boons: createRollingList(T.link.rollWindow),
    marks: createRollingList(T.link.rollWindow),
    due: [], // what has been marked and has not landed yet
    shelled: { zone: -1, at: 0 }, // which encounter stones are coming down on, and when the next do (barrage.js)
    cheers: createRollingList(T.link.rollWindow),
    escapes: createRollingList(T.link.rollWindow),
    shrines: [],
    traps: [],
    hazards: [],
    plots: [], // the fresh earth the Sexton has left (sexton.js), the oldest first
    props: (mission.props || []).map(() => ({ left: null })), // what holds up the roof (roof.js)
    bronze: null, // when it began to come up over the floor (bronze.js)
    director: createDirector(),
    spawning: true,
    state: MISSION_STATE.PLAYING,
    endTime: 0,
    anyDead: false,
    counters: { deaths: 0, reports: 0, spawned: 0, fromSpawners: 0, elites: 0, blocked: 0 },
    pub: null,
    /** The health of one of this kind at the mission's level; `mult` is a champion's, from its lock. */
    healthOf: (def, mult) => def.health * (mult || def.toughness ? H.bigScale : H.healthScale) * (mult || 1),
    spawn: (type, x, y, opts) => spawn(H, type, x, y, opts),
    hurt: (e, damage, by, cause, raw, element, power) => hurtEnemy(H, e, damage, by, cause, raw, element, power),
    /** An encounter reaches phase `n`: the graves that were waiting for it open, each with its guard. */
    openGraves(zone, n) {
      for (const at of mission.zones[zone].spawners) {
        if (at.phase !== n) continue;
        const s = addSpawner(H, zone, at);
        if (!s.bell) s.garrison = guardOf(H);
        H.pub.spawners.push(s.net);
      }
    },
    /** Test hook: apply a damage report as if hero `heroId` had sent it. */
    reportFrom(heroId, report) {
      applyReport(H, { damage: 0, element: null, elementPower: 0, knockX: 0, cause: 'hit', crit: false, fromX: -Infinity, stun: 0, ...report }, heroId);
      sweep(H);
    },
    fireShot(e, target) {
      if (H.faction.lobs) { lob(H, e, target); return; }
      const def = e.def;
      const x = e.x + e.facing * 14;
      const y = e.y - e.h * 0.7;
      const dx = target.x - x;
      const dy = target.y - 30 - y;
      const d = Math.hypot(dx, dy) || 1;
      e.aim = Math.atan2(dy, dx);
      H.shots.push({
        id: H.nextId++, kind: H.faction.shot, x, y, vx: (dx / d) * def.shotSpeed, vy: (dy / d) * def.shotSpeed,
        damage: def.shotDamage * H.damageScale, life: def.shotLife, size: def.shotSize, ownerId: e.id,
      }, H.t);
    },
    /** Off with the takings: gone, and nobody's kill. */
    leave(e) {
      e.dead = true;
      H.anyDead = true;
      leaveCount(H, e);
      H.escapes.push({ enemyId: e.id, x: e.x, y: e.y }, H.t);
    },
    blast: (x, y, def, killerId, kind) => burst(H, x, y, def, killerId, kind),
    /** Under it goes, and nobody is paid for it: an enemy, or a tent. */
    sink(e) {
      Object.assign(e, { rewarded: false, canPile: false, elite: null });
      killEnemy(H, e, null, 'other');
    },
    close: (s) => closeSpawner(H, s, null, false),
    detonate(e) {
      e.exploded = true;
      killEnemy(H, e, e.killer, 'blast');
      burst(H, e.x, e.y - e.h / 2, e.def, e.killer);
    },
  };
  mission.zones.forEach((z, zone) => { for (const at of z.spawners) if (!at.phase) addSpawner(H, zone, at); });
  H.shrines = (mission.shrines || []).map(({ x, y, gives }, i) => ({ id: H.nextId++, x, y, gives: gives || GIFTS[hash32(seed, 'shrine', i) % GIFTS.length], left: null }));
  H.traps = createTraps(H);
  if (from) takeOver(H, from, addSpawner);
  H.pub = {
    t: 0, state: H.state, time: 0, beat: BEAT.BUILD, tollIn: null, waveLeft: 0, zone: 0,
    objective: { lock: 'graves', timeLeft: null, target: null, targetHp: null },
    gates: H.gates,
    spawners: H.spawners.map((s) => s.net),
    enemies: [],
    deaths: H.deaths.list,
    shots: H.shots.list,
    explosions: H.explosions.list,
    boons: H.boons.list,
    marks: H.marks.list,
    hazards: H.hazards,
    plots: H.plots,
    props: H.props,
    bronze: H.bronze,
    cheers: H.cheers.list,
    escapes: H.escapes.list,
    shrines: H.shrines,
    traps: [],
    by,
    applied: H.applied,
  };

  function step(dt) {
    H.dt = dt;
    H.t += dt;
    readHeroes(H);
    if (H.state === MISSION_STATE.PLAYING) {
      stepLocks(H);
      stepDirector(H);
      const enemies = H.enemies;
      for (let i = 0; i < enemies.length; i++) if (!enemies[i].dead) stepEnemy(H, enemies[i]);
      stepTraps(H);
      stepRoof(H);
      if (H.hazards.length > 0) stepHazards(H);
      stepBarrage(H);
      stepMarks(H);
      runMachines(H);
      runBronze(H);
      for (const s of H.shrines) if (s.left > 0) s.left = Math.max(0, s.left - dt);
      if (H.storey) forgetBelow(H);
      sweep(H);
      stepMission(H);
    }
    H.deaths.prune(H.t);
    H.shots.prune(H.t);
    H.explosions.prune(H.t);
    H.boons.prune(H.t);
    H.marks.prune(H.t);
    H.cheers.prune(H.t);
    H.escapes.prune(H.t);
    publish(H);
  }

  return {
    step,
    /** Test hook: place an enemy. opts: { inert, state, hp, pile, elite, elite2 }. Returns its id. */
    spawnEnemy(type, x, y, opts = {}) {
      return spawn(H, type, x, y, { pile: false, ...opts }).id;
    },
    /** Test hook: fire a hostile shot. */
    spawnShot({ x, y, vx, vy, damage, life = 3, size = 7, kind = 'bonearrow', ownerId = 0, turns = 0 }) {
      H.shots.push({ id: H.nextId++, kind, x, y, vx, vy, damage, life, size, turns, ownerId }, H.t);
    },
    /** Test hook: damage an enemy or a spawner directly. opts: { by, cause }. */
    hurt(id, damage, opts = {}) {
      const s = H.spawnerById.get(id);
      if (s) return hurtSpawner(H, s, damage, opts.by);
      const e = H.byId.get(id);
      if (e) hurtEnemy(H, e, damage, opts.by, opts.cause || 'other', true);
      sweep(H);
      return undefined;
    },
    /** Test hook: freeze an enemy solid, as enough frost would. */
    freeze(id) {
      const e = H.byId.get(id);
      if (e) {
        e.chill = 1;
        e.frozenT = E.freezeTime;
      }
    },
    /** Test hook: stop (or restart) the director and the spawners. */
    setSpawning(on) {
      H.spawning = on;
    },
    debug: H,
  };
}
