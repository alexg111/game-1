// Builds the ViewState the renderer draws: exactly the shapes in shared/contracts.js, nothing more.

import { BEAT, MISSION_STATE } from '../shared/contracts.js';
import { TUNING } from '../data/tuning.js';
import { floorBelow } from '../shared/view.js';
import { banners } from './allies.js';
import { inCompany } from './company.js';
import { fervorFill } from './fervor.js';
import { heldBy, mostHealth } from './hero-body.js';
import { abilityArea, abilityReady, usesLeft } from './hero-specials.js';
import { cartsSeen, pressesSeen } from './machines.js';
import { bronzeSeen } from './bronze.js';
import { patchesOf } from './pools.js';

const NEVER = 99; // "flash" for something that has never been hurt

function ownHeroView(ctx) {
  const h = ctx.hero;
  return {
    id: ctx.heroId, classId: ctx.stats.classId, x: h.x, y: h.y, vx: h.vx, vy: h.vy, facing: h.facing, aim: h.aim,
    anim: h.anim, animT: h.animT, hp: h.hp, maxHp: h.maxHp, down: h.down, invuln: h.invulnT > 0,
    firing: ctx.weapon.firing, charge: ctx.weapon.charge, ability: ctx.ability.activeT > 0 ? ctx.stats.ability.id : null, shield: ctx.shieldUp,
    raise: h.down ? Math.min(1, h.raiseT / TUNING.raise.time) : 0, held: heldBy(ctx), look: ctx.stats.look,
  };
}

/** The ground this hero has left burning, what their ability covers, and a card they have left: as areas for the view, this one's and the others'. */
export function ownAreas(ctx) {
  const areas = ctx.pools.flatMap((pool) => patchesOf(pool).map(({ id, x, y }) => ({ id, kind: 'pool', x, y, r: pool.r, ttl: pool.ttl, element: pool.element, by: pool.by, high: pool.high })));
  const special = abilityArea(ctx);
  if (special) areas.push({ ...special, by: null });
  const { card } = ctx;
  if (card) areas.push({ id: card.id, kind: 'card', x: card.x, y: card.y, r: ctx.stats.perks.leavesCard.radius, ttl: card.ttl, element: null, by: null });
  return areas;
}

function otherHeroView(rec) {
  const s = rec.state;
  return {
    id: s.id, classId: s.classId, x: rec.x, y: rec.y, vx: s.vx, vy: s.vy, facing: s.facing, aim: s.aim,
    anim: s.anim, animT: s.animT, hp: s.hp, maxHp: s.maxHp, down: s.down, invuln: s.invuln,
    firing: s.firing, charge: s.charge, ability: s.ability, shield: s.shield, raise: s.raise || 0, held: s.held || 0, look: s.look,
  };
}

/** What a mission is worth so far: the gold collected, less a penalty for each time down. */
export const scoreOf = (totals) => totals.gold - TUNING.score.downPenalty * totals.downs;

/** The next star and the gold it still takes, or null when there are no more. */
function nextStar(ctx) {
  const score = scoreOf(ctx.totals);
  const i = ctx.mission.stars.findIndex((need) => score < need);
  return i < 0 ? null : { star: i + 1, gold: ctx.mission.stars[i] - score };
}

function hudView(ctx) {
  const h = ctx.hero;
  const horde = ctx.seen.horde;
  const zones = ctx.mission.zones;
  const zone = horde ? Math.min(horde.zone, zones.length - 1) : 0;
  let total = 0;
  let left = 0;
  let objective;
  if (horde) {
    for (const s of horde.spawners) {
      if (s.zone !== zone) continue;
      total++;
      if (!s.dead) left++;
    }
    const o = horde.objective;
    objective = {
      zone, zones: zones.length, lock: o.lock, spawnersLeft: left, spawnersTotal: total,
      timeLeft: o.timeLeft, target: o.target, targetHp: o.targetHp, gateOpen: horde.gates[zone] ? horde.gates[zone].open : true,
    };
  } else {
    const lock = zones[0].lock || { type: 'graves' };
    total = zones[0].spawners.length;
    objective = {
      zone: 0, zones: zones.length, lock: lock.type, spawnersLeft: total, spawnersTotal: total,
      timeLeft: lock.type === 'holdout' ? lock.seconds : null,
      target: lock.type === 'slay' ? lock.enemy : null,
      targetHp: null,
      gateOpen: false,
    };
  }
  const heavy = ctx.stats.heavy;
  const need = ctx.stats.ability.chargeNeeded;
  return {
    level: ctx.stats.level,
    hp: h.hp,
    maxHp: h.maxHp,
    hpMost: mostHealth(ctx.stats),
    owed: h.debts.reduce((sum, debt) => sum + debt.left, 0),
    fervorStep: ctx.fervor.step,
    fervorFill: fervorFill(ctx.fervor),
    ability: need > 0 ? Math.min(1, ctx.ability.points / need) : 1,
    abilityReady: abilityReady(ctx),
    gold: ctx.totals.gold,
    nextStar: nextStar(ctx),
    xp: ctx.totals.xp,
    kills: ctx.totals.kills,
    heavyCharges: ctx.heavy.charges,
    heavyMax: heavy ? heavy.charges : 0,
    heavyLeft: usesLeft(ctx),
    secondWinds: inCompany(ctx) ? 0 : h.secondWinds,
    keys: ctx.keys,
    blessing: ctx.blessing,
    use: ctx.use,
    objective,
    beat: horde ? horde.beat : BEAT.BUILD,
    tollIn: horde ? horde.tollIn : null,
    state: ctx.over || MISSION_STATE.PLAYING,
    time: ctx.over ? ctx.endTime : ctx.t,
  };
}

/**
 * Everything the renderer needs for this hero's screen. Hands out, and clears, the FX events collected
 * since the previous call.
 * @param {Object} ctx hero-side context
 * @returns {import('../shared/contracts.js').ViewState}
 */
export function buildView(ctx) {
  const seen = ctx.seen;
  const t = ctx.t;
  const horde = seen.horde;

  const heroes = [ownHeroView(ctx)];
  const projectiles = [];
  const areas = [];
  for (const p of ctx.projectiles) {
    projectiles.push({ id: p.id, owner: ctx.heroId, kind: p.kind, x: p.x, y: p.y, vx: p.vx, vy: p.vy, size: p.size, element: p.element });
    if (p.fuse >= 0 && !(p.snare > 0)) areas.push({ id: p.id, kind: 'telegraph', x: p.x, y: p.y, r: p.blastRadius, ttl: p.fuse, element: p.element, by: null });
  }
  for (const rec of seen.otherList) {
    heroes.push(otherHeroView(rec));
    const theirs = rec.state.projs;
    const age = t - rec.at;
    if (theirs) {
      for (const p of theirs) {
        projectiles.push({ id: p.id, owner: rec.id, kind: p.kind, x: p.x + p.vx * age, y: p.y + p.vy * age, vx: p.vx, vy: p.vy, size: p.size, element: p.element });
      }
    }
    for (const a of rec.state.areas || []) areas.push({ ...a, ttl: Math.max(0, a.ttl - age) });
  }

  const enemies = [];
  const since = t - seen.hordeAt;
  for (const e of [...seen.enemies, ...seen.hidden]) {
    const seenEnemy = {
      id: e.id, type: e.type, x: e.x, y: e.y, vx: e.vx, facing: e.facing,
      hp: e.max > 0 ? Math.max(0, Math.min(1, e.hp / e.max)) : 0,
      state: e.state, stateT: e.stateT + since, elite: e.elite, elite2: e.elite2,
      burn: e.burn, frost: e.frost, shock: e.shock, blight: e.blight, barbs: e.barbs,
      flash: e.hurtAt < 0 ? NEVER : t - e.hurtAt,
      scale: e.scale, old: e.old, shield: e.shield, champion: e.champion, cheered: e.cheered, bag: e.bag, wound: e.wound, safe: e.safe, broken: e.broken, caught: e.caught,
    };
    if (e.aim !== null && (e.state === 'windup' || e.state === 'attack')) seenEnemy.aim = e.aim; // a shooter's line of fire
    enemies.push(seenEnemy);
    if (e.state === 'hang' && e.def.blastRadius) { // over the spot it is about to come down on
      areas.push({ id: e.id, kind: 'telegraph', x: e.x, y: floorBelow(ctx.mission, e.y) - e.h / 2, r: e.def.blastRadius, ttl: Math.max(0, e.def.hang - e.stateT - since), element: null, by: null });
    }
    if (e.state === 'fuse' && e.def.blastRadius) {
      areas.push({ id: e.id, kind: 'telegraph', x: e.x, y: e.y - e.h / 2, r: e.def.blastRadius, ttl: Math.max(0, e.def.fuse - e.stateT - since), element: null, by: null });
    }
  }

  for (const m of ctx.marks) areas.push({ id: m.id, kind: 'telegraph', x: m.x, y: m.y, r: m.r, ttl: m.ttl, element: null, by: m.what });

  const spawners = [];
  for (const s of seen.spawners) {
    spawners.push({
      id: s.id, x: s.x, y: s.y, zone: s.zone, hp: s.max > 0 ? Math.max(0, s.hp / s.max) : 0,
      stage: s.stage, dead: s.dead, bell: s.bell, flash: s.hurtAt < 0 ? NEVER : t - s.hurtAt,
    });
  }

  const traps = seen.traps.map((p) => ({ id: p.id, kind: p.kind, x: p.x, y: p.y, vx: p.vx, hp: p.hp, state: p.state, flash: p.hurtAt < 0 ? NEVER : t - p.hurtAt }));

  const gates = [];
  if (horde) for (const g of horde.gates) gates.push({ id: g.id, x: g.x, zone: g.zone, open: g.open });
  else ctx.mission.zones.forEach((z, i) => gates.push({ id: i, x: z.x1, zone: i, open: false }));

  const shots = [];
  for (const s of ctx.shots) shots.push({ id: s.id, kind: s.kind, x: s.x, y: s.y, vx: s.vx, vy: s.vy, g: s.g, deflected: s.deflected });

  const pickups = [];
  for (const p of ctx.pickups) pickups.push({ id: p.id, kind: p.kind, x: p.x, y: p.y - p.h / 2, amount: p.amount, rarity: p.rarity, ttl: p.ttl });

  areas.push(...ownAreas(ctx));
  for (const b of banners(ctx)) areas.push({ id: b.id, kind: 'banner', x: b.x, y: b.y, r: TUNING.bulwark.radius, ttl: b.ttl, element: null, by: null });
  if (horde && horde.hazards) {
    for (const z of horde.hazards) areas.push({ id: z.id, kind: 'hazard', x: z.x, y: z.y, r: z.r, ttl: z.ttl, element: z.element || null, by: null });
  }

  const chests = ctx.chests.map((c) => ({ ...c }));
  const shrines = horde ? horde.shrines.map((s) => ({ id: s.id, x: s.x, y: s.y, gives: s.gives, used: s.left !== null })) : [];

  const plots = horde ? horde.plots : [];
  const props = (ctx.mission.props || []).map((p, i) => ({ x: p.x, left: horde ? horde.props[i].left : null }));

  const events = ctx.events;
  ctx.events = [];
  return { t, me: ctx.heroId, mission: ctx.mission, heroes, enemies, spawners, traps, gates, shots, projectiles, pickups, areas, chests, shrines, plots, props, carts: cartsSeen(ctx), presses: pressesSeen(ctx), bronze: bronzeSeen(ctx), events, hud: hudView(ctx) };
}
