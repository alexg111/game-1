// The hero side: one per player. It owns one hero (movement, attacks, health), that hero's projectiles and
// hit checks, pickups, drops, XP and gold, and it builds the ViewState. Everything it knows about the horde
// and the other heroes comes from the link, and everything it tells them goes out through the link.

import { ELEMENT, ENEMY, FX, MISSION_STATE, PICKUP } from '../shared/contracts.js';
import { createRng, hash32 } from '../shared/rng.js';
import { enemyDamageScale, enemyHealthScale } from '../shared/scaling.js';
import { TUNING } from '../data/tuning.js';
import { ENEMIES, SPAWNER, kindsOf } from '../data/enemies.js';
import { tierOf } from '../data/tiers.js';
import { HOLE, roofOver } from '../shared/view.js';
import { createLevel } from './level.js';
import { createRollingList, createRollingReader } from './rolling.js';
import { emit } from './fx.js';
import { createHero, healHero, heldBy, mostHealth, stepBody, stepDebts, stepMends } from './hero-body.js';
import { createFervor, fervorKill, stepFervor } from './fervor.js';
import { bannerOf, createHelp, potsOf, stepAllies } from './allies.js';
import { stepCompany } from './company.js';
import { clap, createWeapon, diveAgain, fireRing, sendWave, slamPower, stepMoves, stepPrimary, stepShield } from './hero-attacks.js';
import { chargeAbility, countKill, createAbility, createHeavy, stepAbility, stepHeavy } from './hero-specials.js';
import { stepProjectiles } from './projectiles.js';
import { stepPools } from './pools.js';
import { addShot, onExplosion, stepHazards, stepMarked, stepShots, stepSwings } from './hostiles.js';
import { litterOf, payBack, rollDrops, spawnPickup, stepPickups, stepThieves } from './pickups.js';
import { createChests, stepBlessing, stepUse } from './use.js';
import { stepMachines } from './machines.js';
import { stepBronze } from './bronze.js';
import { fitRoom, ownRoom } from './roof.js';
import { blendSeen, createSeen, receiveHeroes, receiveHorde } from './seen.js';
import { blastAt, blowOf, dealDamage, isLow } from './hero-damage.js';
import { buildView, ownAreas } from './hero-view.js';

const T = TUNING;
const GATE_HALF = 30; // half the thickness of a closed gate: as wide as the gate is drawn
/** What the closed gate of a zone puts in a hero's way: a wall with no top or, in a tower, a ceiling. Null for nothing. */
function barrier(zone) {
  if (zone.floor === undefined) return { x0: zone.x1 - GATE_HALF, x1: zone.x1 + GATE_HALF, y0: -100000, y1: 100000 };
  return zone.hatch === undefined ? null : { x0: -100000, x1: 100000, y0: zone.hatch, y1: zone.hatch + T.tower.hatch };
}
/** What stops a hero in a mission with these gates shut: them, and the rock overhead. */
function wallsOf(mission, shut) {
  const walls = shut.map((zone) => barrier(mission.zones[zone])).filter(Boolean);
  if (mission.roof) { // (between the floors of a tower the hatches see to it)
    const y1 = roofOver(mission, mission.zones.at(-1).floor);
    const rock = (x0, x1, up) => walls.push({ x0, x1, y0: y1 - 100000, y1: y1 - up });
    let from = -100000;
    for (const hole of mission.holes || []) { // up to the edge of each, and over all of them
      if (from < 0) rock(-100000, 100000, HOLE);
      rock(from, hole.x0, 0);
      from = hole.x1;
    }
    rock(from, 100000, 0);
  }
  return walls;
}
/** What the horde says is wrong with an enemy -> the element that would have done it. */
const AILS = { burn: ELEMENT.FIRE, frost: ELEMENT.FROST, shock: ELEMENT.STORM, blight: ELEMENT.BLIGHT };
const SHARED_PROJECTILES = T.link.maxSharedProjectiles;
const IDLE = Object.freeze({ moveX: 0, down: false, jump: false, aimX: 0, aimY: 0, fire: false, heavy: false, dodge: false, ability: false, interact: false });

/**
 * @typedef {Object} HeroState  what a hero side publishes on the link
 * @property {string} id
 * @property {string} classId
 * @property {number} t          this side's clock
 * @property {number} x
 * @property {number} y
 * @property {number} vx
 * @property {number} vy
 * @property {number} facing
 * @property {number} aim
 * @property {string} anim
 * @property {number} animT
 * @property {number} hp
 * @property {number} maxHp
 * @property {number} hpMost     as far as healing goes
 * @property {boolean} down
 * @property {number} held       0..1 how far the ground has got hold of the hero (MissionDef.plots)
 * @property {boolean} out       down with no second winds left
 * @property {boolean} invuln
 * @property {boolean} firing
 * @property {number} charge
 * @property {string|null} ability
 * @property {boolean} shield    up
 * @property {{id:number, x:number, y:number, ttl:number, mend:number}|null} banner  the Bulwark this hero has standing; mend is the share of max health it gives back a second
 * @property {{x:number, y:number, r:number, mend:number}[]} pots  what this hero has ladled out for whoever stands in it; mend as a banner's
 * @property {{id:number, x:number, y:number}|null} decoy  the card this hero has left for the enemies near it to go for (leavesCard)
 * @property {{damage:number, haste:number, guard:number}} aura  HeroStats.aura
 * @property {number} taunt      HeroStats.taunt
 * @property {Object} look
 * @property {import('./hero-damage.js').DamageReport[]} reports  rolling list
 * @property {{seq:number, share:number}[]} gifts  rolling list: food for every other hero, as a share of their max health
 * @property {number[]} litter   where gold of this hero's lies, as [x, y, x, y, ...], while there is a thief to be seen
 * @property {Object[]} projs    this hero's projectiles, for the other players' screens
 *
 * And only in a party (company.js):
 * @property {string|null} [raises]  the hero this one is getting up
 * @property {number} [raise]    0..1, how far somebody has got this one up
 * @property {Object[]} [deeds]  rolling list, and a short one: FX events of this hero's, for the others' screens
 * @property {Object[]} [areas]  what this hero has left on the ground, as in ViewState
 */

/** Readers of everything in the horde's state that has to be taken in once. */
const createReaders = () => Object.fromEntries(['deaths', 'shots', 'explosions', 'boons', 'marks', 'cheers', 'escapes'].map((name) => [name, createRollingReader()]));

/** Perk passesOn: what ailed a kill of this hero's, or the element that did it, goes to the nearest enemy. `was`: how it was last seen, if it was. */
function passOn(ctx, death, was) {
  const { radius, mult } = ctx.stats.perks.passesOn;
  const ails = new Set(was ? Object.keys(AILS).filter((field) => was[field] > 0).map((field) => AILS[field]) : []);
  if (death.power > 0 && Object.values(AILS).includes(death.element)) ails.add(death.element);
  if (ails.size === 0) return;
  let next = null;
  let best = radius;
  for (const e of ctx.seen.enemies) {
    const d = Math.hypot(e.x - death.x, e.y - e.h / 2 - death.y);
    if (d < best && e.type !== ENEMY.PILE && e.id !== death.enemyId) { best = d; next = e; }
  }
  if (next) for (const element of ails) dealDamage(ctx, next, blowOf(ctx.stats) * mult, { element, power: 1, cause: 'status' });
}

/** @param {Object} [was]  the horde's state before this one */
function onDeath(ctx, death, was) {
  const totals = ctx.totals;
  totals.deathsSeen += 1;
  const body = death.type === 'spawner' ? SPAWNER : ENEMIES[death.type];
  const feet = death.y + (body ? body.h / 2 : 0); // a death is recorded at the middle of the body; the event goes at its feet
  emit(ctx, FX.KILL, death.x, feet, { kind: death.type, hero: death.killerId || undefined });
  if (death.type === 'spawner') emit(ctx, FX.SPAWNER_DEAD, death.x, feet, {});
  if (!death.rewarded) return;
  rollDrops(ctx, death);
  payBack(ctx, death);
  if (death.killerId !== ctx.heroId) return;
  totals.kills += 1;
  const worth = death.worth ?? 1;
  fervorKill(ctx, worth);
  const stats = ctx.stats;
  const points = (body ? body.killPoints : 1) * worth * (1 + T.fervor.abilityPerStep * ctx.fervor.step) * stats.abilityGain;
  chargeAbility(ctx, points);
  countKill(ctx, worth);
  // kills that heal: the healOnKill stat, and the lowHealthFrenzy perk while under its threshold
  const h = ctx.hero;
  const frenzy = stats.perks.lowHealthFrenzy;
  let heal = stats.healOnKill;
  if (frenzy && isLow(ctx, frenzy.below)) heal += h.maxHp * frenzy.healPct;
  if (heal > 0) healHero(ctx, heal * worth);
  const pyre = stats.perks.killBlast;
  if (pyre) blastAt(ctx, death.x, death.y, pyre.radius, blowOf(stats) * pyre.mult, { element: ELEMENT.FIRE, power: 1, knockback: 0, kind: 'pyre' });
  if (stats.perks.airKillJump && !h.onGround) h.airJumpsLeft = Math.min(h.airJumpsLeft + 1, Math.max(1, stats.airJumps));
  diveAgain(ctx, death);
  const felled = ctx.felled.get(death.enemyId);
  ctx.felled.delete(death.enemyId);
  if (felled && ctx.t < felled.till && death.cause === 'hit') felled.then(death);
  if (stats.perks.passesOn) passOn(ctx, death, was && was.enemies.find((e) => e.id === death.enemyId));
  // a radiant kill can leave a small healing mote; the roll is seeded per death and hero
  if (death.element === ELEMENT.RADIANT && death.power > 0) {
    const roll = hash32(ctx.seed, 'mote', death.seq, ctx.heroId) / 4294967296;
    if (roll < T.elements.moteChance * death.power) spawnPickup(ctx, PICKUP.MOTE, death.x, death.y, 0, { vx: 0, vy: -160 });
  }
}

/** React to a newly arrived horde state: must-arrive lists, then the things that show up as differences. */
function onHordeState(ctx, state, was) {
  if (was && was.by !== state.by) { // another horde side, which numbers its entries from one; or one from before, back again
    if (!ctx.readersOf.has(state.by)) ctx.readersOf.set(state.by, createReaders());
    ctx.readers = ctx.readersOf.get(state.by);
  } else if (!was) ctx.readersOf.set(state.by, ctx.readers);
  ctx.readers.deaths.read(state.deaths, (d) => onDeath(ctx, d, was));
  ctx.readers.shots.read(state.shots, (s) => addShot(ctx, s));
  ctx.readers.explosions.read(state.explosions, (e) => onExplosion(ctx, e));
  ctx.readers.marks.read(state.marks, (m) => ctx.marks.push({ ...m, ttl: m.after }));
  ctx.readers.boons.read(state.boons, (b) => spawnPickup(ctx, b.kind, b.x, b.y, 0));
  ctx.readers.cheers.read(state.cheers, (c) => emit(ctx, FX.CHEER, c.x, c.y, { r: c.r }));
  ctx.readers.escapes.read(state.escapes, (e) => {
    const took = ctx.stolen.get(e.enemyId);
    if (took) emit(ctx, FX.ESCAPE, e.x, e.y, { value: took, hero: ctx.heroId });
    ctx.stolen.delete(e.enemyId);
  });

  if (fitRoom(ctx, state.props)) for (const p of ctx.pickups) p.onGround = false; // what lay there comes to lie on top
  // closed gates stop heroes
  ctx.walls = wallsOf(ctx.mission, state.gates.filter((g) => !g.open).map((g) => g.zone));
  if (!was) return;
  const h = ctx.hero;
  for (let i = 0; i < state.gates.length; i++) {
    const g = state.gates[i];
    if (!g.open || !was.gates[i] || was.gates[i].open) continue;
    const { floor, hatch } = ctx.mission.zones[g.zone];
    if (floor === undefined) emit(ctx, FX.GATE_OPEN, g.x, ctx.mission.groundY, { zone: g.zone });
    else emit(ctx, FX.GATE_OPEN, h.x, hatch === undefined ? floor : hatch, { zone: g.zone });
  }
  for (let i = 0; i < state.spawners.length; i++) {
    const s = state.spawners[i];
    const before = was.spawners[i];
    if (!before) emit(ctx, FX.SPAWN, s.x, s.y, { kind: 'spawner' }); // a grave that opens part way through
    else if (s.stage !== before.stage && !s.dead) emit(ctx, FX.SPAWNER_STAGE, s.x, s.y, { value: s.stage });
  }
  for (const e of state.enemies) { // a part that has gone since, or something that has got hold of a boss
    const before = (e.broken || e.caught) && was.enemies.find((o) => o.id === e.id);
    if (before && e.caught && e.caught !== before.caught) emit(ctx, FX.CAUGHT, e.x, e.y, { kind: e.caught });
    if (before && e.broken) for (const p of ctx.seen.kinds[e.type].breakable) if (e.broken & ~before.broken & p.bit) emit(ctx, FX.PART, e.x, e.y - p.high, { kind: p.id });
  }
  state.shrines.forEach((s, i) => { if (s.left !== null && was.shrines[i].left === null) emit(ctx, FX.SHRINE, s.x, s.y, { kind: s.gives }); });
  if (state.beat !== was.beat) {
    emit(ctx, FX.BEAT, h.x, h.y, { kind: state.beat });
    if (state.beat === 'toll') emit(ctx, FX.TOLL, h.x, h.y, {});
  }
  if (state.state !== MISSION_STATE.PLAYING) endMission(ctx, state.state);
}

function slamLanding(ctx) {
  const h = ctx.hero;
  const damage = blowOf(ctx.stats) * T.slam.damageMult * slamPower(ctx.stats);
  blastAt(ctx, h.x, h.y - 10, T.slam.radius, damage, { knockback: T.slam.knockback, kind: 'slam' });
  const { slamWave } = ctx.stats.perks;
  if (slamWave) for (const dir of [-1, 1]) sendWave(ctx, dir, slamWave.mult);
}

function publish(ctx) {
  const h = ctx.hero;
  const pub = ctx.pub;
  pub.t = ctx.t;
  pub.x = h.x;
  pub.y = h.y;
  pub.vx = h.vx;
  pub.vy = h.vy;
  pub.facing = h.facing;
  pub.aim = h.aim;
  pub.anim = h.anim;
  pub.animT = h.animT;
  pub.hp = h.hp;
  pub.maxHp = h.maxHp;
  pub.hpMost = mostHealth(ctx.stats);
  pub.down = h.down;
  pub.held = heldBy(ctx);
  pub.out = h.out || ctx.left; // a hero who has left counts as out of the fight
  pub.invuln = h.invulnT > 0;
  pub.firing = ctx.weapon.firing;
  pub.charge = ctx.weapon.charge;
  pub.ability = ctx.ability.activeT > 0 ? ctx.stats.ability.id : null;
  pub.shield = ctx.shieldUp;
  pub.banner = bannerOf(ctx);
  pub.pots = potsOf(ctx);
  pub.decoy = ctx.card && { id: ctx.card.id, x: ctx.card.x, y: ctx.card.y };
  pub.litter = litterOf(ctx);
  const projs = pub.projs;
  projs.length = 0;
  const mine = ctx.projectiles;
  const n = Math.min(mine.length, SHARED_PROJECTILES);
  for (let i = 0; i < n; i++) projs.push(mine[i].net);
  if (ctx.party) {
    pub.raises = ctx.raises;
    pub.raise = h.down ? Math.min(1, h.raiseT / T.raise.time) : 0;
    pub.areas = ownAreas(ctx);
  }
  ctx.endpoint.publish(pub);
}

/** The mission ends for this hero, once: stop the clock, fix the result, tell the renderer. */
function endMission(ctx, state) {
  if (ctx.over) return;
  const h = ctx.hero;
  ctx.over = state;
  ctx.endTime = ctx.t;
  ctx.result = makeResult(ctx);
  emit(ctx, FX.MISSION_END, h.x, h.y, { kind: state });
}

/** The result of a mission that is over for this hero. Score is gold collected minus a penalty for each down. */
function makeResult(ctx) {
  const totals = ctx.totals;
  const score = Math.max(0, totals.gold - T.score.downPenalty * totals.downs);
  let stars = 0;
  if (ctx.over === MISSION_STATE.COMPLETE) for (const need of ctx.mission.stars) if (score >= need) stars++;
  return {
    missionId: ctx.mission.id, tier: ctx.mission.tier || 1, state: ctx.over, time: ctx.endTime, kills: totals.kills, gold: totals.gold, xp: totals.xp,
    downs: totals.downs, score, stars, items: totals.items.slice(), fervorPeak: ctx.fervor.peak,
  };
}

/**
 * Create one player's side of the simulation.
 * @param {Object} options
 * @param {string} options.heroId
 * @param {import('../shared/contracts.js').HeroStats} options.stats
 * @param {import('../shared/contracts.js').MissionDef} options.mission
 * @param {import('../link/loopback.js').LinkEndpoint} options.endpoint
 * @param {import('../shared/contracts.js').DropRoller} options.dropRoller
 * @param {number} options.seed
 * @param {boolean} [options.party]  a hero with company goes by the rules in company.js
 * @param {{x:number, y:number}|null} [options.at]  where a hero who comes in the middle of a mission turns up
 * @returns {{step: (input: import('../shared/contracts.js').HeroInput, dt: number) => void,
 *   view: () => import('../shared/contracts.js').ViewState,
 *   result: () => import('../shared/contracts.js').MissionResult|null,
 *   abandon: () => import('../shared/contracts.js').MissionResult,
 *   debug: Object}}
 *   `result` is null until the mission is over for this hero. `abandon` leaves the mission early: it ends as a
 *   failure for this hero, keeping what was collected. `debug` is the side's internal state, for tests and tools only
 */
export function createHeroSide({ heroId, stats, mission: built, endpoint, dropRoller, seed, party = false, at = null }) {
  const mission = ownRoom(built);
  const level = createLevel(mission);
  const ctx = {
    heroId, mission, level, endpoint, dropRoller, seed, party,
    rng: createRng(hash32(seed, 'hero', heroId)),
    ownStats: stats, // and ctx.stats, the same under whatever blessing there is
    stats,
    t: 0,
    clock: 0, // the horde's, as far as this side can tell
    dt: 0,
    hero: createHero(stats, mission, level),
    prevInput: { ...IDLE }, // a copy of last tick's input: press edges are found against it
    aimX: 0,
    aimY: 0,
    walls: wallsOf(mission, mission.zones.map((z, i) => i)),
    seen: createSeen(kindsOf(mission.faction)),
    readers: createReaders(),
    readersOf: new Map(), // which horde side (HordeState.by) -> its readers
    reports: createRollingList(T.link.rollWindow),
    events: [],
    nextId: 1,
    chests: createChests(mission),
    keys: 0,
    use: null, // what is in reach to be used
    blessing: null,
    stolen: new Map(), // thief id -> how much of this hero's gold it has
    projectiles: [],
    shots: [],
    marks: [], // where something is about to come down
    pickups: [],
    pools: [],
    weapon: createWeapon(),
    heavy: createHeavy(stats),
    ability: createAbility(),
    help: createHelp(),
    attackedAt: -99,
    hurtAt: -99, // the last blow that was one
    mendT: 0, // perk mends: since it last did
    frenzyTill: 0, // the fervorFrenzy power
    coins: { n: 0, till: 0 }, // the coinHaste perk: how many count, and until when
    shieldUp: false,
    bracing: false, // behind a weapon held back that is a shield as well
    fervor: createFervor(),
    waveAt: 0, // when the shockwave perk is next ready
    clapAt: 0, // the thunderclap perk
    dodgedAt: -Infinity, // when the hero last dodged
    wardAt: 0, // and the ward power
    remarkAt: 0, // and critBlast
    card: null, // the leavesCard power: { id, x, y, ttl } while there is one out
    cardAt: 0, // and when there may be another
    diveTill: 0, // the diveAgain power: until when a kill is the last dive's
    drunkTill: 0, // and until when what was drunk has the hero hurrying
    felled: new Map(), // enemy id -> what becomes of it if the last blow of the primary's kills, and until when that may be heard of (powers drawnAgain, callsMore, fallsOn)
    darts: new Map(), // enemy id -> how many are in it, and until when (the dartBurst power)
    stood: false, // the lastStand power has been used
    gifts: createRollingList(T.link.rollWindow), // food shared with the other heroes (sharedFood)
    giftReaders: new Map(), // hero id -> reader of what that hero shares
    raises: null, // the hero this one is getting up
    deeds: party ? createRollingList(T.link.deedWindow) : null, // what this hero does, for the others' screens
    deedReaders: new Map(), // hero id -> reader of what that hero does
    totals: { gold: 0, xp: 0, kills: 0, downs: 0, items: [], deathsSeen: 0, hurtBy: { shot: 0, blast: 0 } }, // hurtBy counts hits taken, by source, for tuning
    enemyDamage: enemyDamageScale(mission.level) * tierOf(mission.tier).hits,
    enemyHealth: enemyHealthScale(mission.level),
    left: false, // this hero abandoned the mission
    over: null, // MISSION_STATE.COMPLETE or FAILED once this side has seen the mission end
    endTime: 0,
    result: null,
    landed: false,
    slamLanded: false,
    dived: false,
    updraft: false,
    slates: false,
    airJumped: false,
    dodged: false,
    pub: null,
  };
  ctx.pub = { id: heroId, classId: stats.classId, look: stats.look, aura: stats.aura, taunt: stats.taunt, reports: ctx.reports.list, gifts: ctx.gifts.list, projs: [] };
  if (party) ctx.pub.deeds = ctx.deeds.list;
  if (at) Object.assign(ctx.hero, { x: at.x, y: at.y, onGround: false, invulnT: T.secondWind.immune });

  function step(input, dt) {
    const inp = input || IDLE;
    ctx.dt = dt;
    ctx.t += dt;
    ctx.aimX = inp.aimX;
    ctx.aimY = inp.aimY;

    const peers = endpoint.peers();
    const was = ctx.seen.horde;
    const fresh = receiveHorde(ctx.seen, peers, ctx.t, dt, (rec) => {
      if (rec.state === 'spawn') emit(ctx, FX.SPAWN, rec.x, rec.y, { kind: rec.type });
    });
    receiveHeroes(ctx.seen, peers, heroId, ctx.t, dt);
    blendSeen(ctx.seen, ctx.t, dt);
    if (fresh) onHordeState(ctx, fresh, was);

    stepBlessing(ctx);
    stepAllies(ctx);
    stepCompany(ctx);
    stepBody(ctx, inp);
    stepDebts(ctx);
    stepUse(ctx, inp);
    stepMends(ctx);
    if (ctx.slamLanded) slamLanding(ctx);
    if (ctx.landed && stats.perks.shockwave && (ctx.slamLanded || ctx.t >= ctx.waveAt) && !ctx.hero.down && !ctx.over) {
      ctx.waveAt = ctx.t + T.shockwave.rest;
      for (const dir of [-1, 1]) sendWave(ctx, dir);
    }
    stepMoves(ctx);
    if (ctx.dodged) {
      ctx.dodged = false;
      ctx.dodgedAt = ctx.t;
      if (stats.perks.dodgeBurst > 0 && !ctx.over) fireRing(ctx, stats.perks.dodgeBurst);
      if (stats.perks.thunderclap && !ctx.over) clap(ctx, stats.perks.thunderclap);
    }
    stepPrimary(ctx, inp);
    stepShield(ctx);
    stepHeavy(ctx, inp);
    stepAbility(ctx, inp);
    stepProjectiles(ctx);
    stepPools(ctx);
    stepShots(ctx);
    stepSwings(ctx);
    stepHazards(ctx);
    stepMarked(ctx);
    stepMachines(ctx);
    stepBronze(ctx);
    stepPickups(ctx);
    stepThieves(ctx);
    if (!ctx.over) stepFervor(ctx);

    ctx.reports.prune(ctx.t);
    ctx.gifts.prune(ctx.t);
    if (party) ctx.deeds.prune(ctx.t);
    const prev = ctx.prevInput; // copied, in case the caller reuses its input object
    prev.jump = inp.jump;
    prev.down = inp.down;
    prev.dodge = inp.dodge;
    prev.heavy = inp.heavy;
    prev.ability = inp.ability;
    prev.fire = inp.fire;
    prev.interact = inp.interact;
    publish(ctx);
  }

  return {
    step,
    view: () => buildView(ctx),
    result: () => ctx.result,
    /** The newest state of the horde this side has heard of, for a horde side that carries on from it; null before the first. */
    horde: () => ctx.seen.horde,
    /**
     * Leave the mission early. If it is not over yet it ends now, for this hero, as a failure: gold, XP, kills
     * and items collected so far are kept, and there are no stars. Returns the result (the same object
     * `result()` returns from then on). After the mission has ended this just returns the existing result.
     */
    abandon() {
      if (!ctx.over) {
        ctx.left = true;
        endMission(ctx, MISSION_STATE.FAILED);
      }
      return ctx.result;
    },
    debug: ctx,
  };
}
