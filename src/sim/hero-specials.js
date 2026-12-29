// The heavy weapon (six HeavySpec kinds, limited charges) and the class abilities (volley, whirl, cataclysm, bulwark).

import { ELEMENT, FX, PICKUP } from '../shared/contracts.js';
import { TUNING } from '../data/tuning.js';
import { segmentBoxEntry, surfaceBelow } from './level.js';
import { emit } from './fx.js';
import { blastAt, blowOf, dealDamage, eachTargetInCircle, eachTargetInCone } from './hero-damage.js';
import { healHero, isGhost } from './hero-body.js';
import { addProjectile } from './projectiles.js';
import { chest, lobVelocity, muzzle } from './blows.js';
import { deflectShot } from './hero-attacks.js';

const T = TUNING;
const GOLDEN = 0.6180339887498949;

// ---------------------------------------------------------------- heavy weapon

/** Fresh heavy-weapon state: a full set of charges. */
export function createHeavy(stats) {
  return { charges: stats.heavy ? stats.heavy.charges : 0, cd: 0, regrowT: 0, echoT: 0, kills: 0, mendT: 0 };
}

function eachTarget(ctx, fn) {
  const enemies = ctx.seen.enemies;
  for (let i = 0; i < enemies.length; i++) fn(enemies[i]);
  for (const s of ctx.seen.standing) if (!s.dead) fn(s);
}

function heavyOptions(spec, extra) {
  return { element: spec.element, power: spec.elementPower, stun: spec.stun, ...extra };
}

/** bolt: an instant line through everything along the aim. */
function fireBolt(ctx, spec) {
  const h = ctx.hero;
  const x0 = h.x;
  const y0 = h.y - T.hero.muzzleY;
  const x1 = x0 + Math.cos(h.aim) * T.heavy.boltRange;
  const y1 = y0 + Math.sin(h.aim) * T.heavy.boltRange;
  const pad = T.heavy.boltHalfWidth;
  const dir = x1 >= x0 ? 1 : -1;
  eachTarget(ctx, (e) => {
    const half = e.w / 2 + pad;
    if (segmentBoxEntry(x0, y0, x1, y1, e.x - half, e.y - e.h - pad, e.x + half, e.y + pad) < 0) return;
    dealDamage(ctx, e, spec.damage, heavyOptions(spec, { knockX: dir * spec.knockback, cause: 'hit', fromX: x0 }));
  });
}

/** cone: a short blast in front, as far as blastRadius. */
function fireCone(ctx, spec) {
  const h = ctx.hero;
  eachTargetInCone(ctx, h.x, h.y - T.hero.muzzleY, h.aim, (T.heavy.coneHalfAngle * Math.PI) / 180, spec.blastRadius, 1, (e) => {
    dealDamage(ctx, e, spec.damage, heavyOptions(spec, { knockX: (e.x >= h.x ? 1 : -1) * spec.knockback, cause: 'blast', fromX: h.x }));
  });
}

/** How often one charge can be used. */
const usesOf = (spec) => spec.uses || 1;
/** How often the heavy can still be used. */
export const usesLeft = ({ heavy, stats }) => (stats.heavy ? Math.round(heavy.charges * usesOf(stats.heavy)) : 0);
/** Is there room for another whole charge? */
export const roomForCharge = ({ heavy, stats }) => stats.heavy !== null && heavy.charges < stats.heavy.charges - 1 + 1e-6;

/** A charge comes back by itself. */
function giveCharge(ctx) {
  const { heavy, hero: h } = ctx;
  heavy.charges = Math.min(ctx.stats.heavy.charges, heavy.charges + 1);
  emit(ctx, FX.PICKUP, h.x, h.y, { kind: PICKUP.CHARGE, hero: ctx.heroId });
}

/** Perk killCharge: one more kill of the hero's own, and every nth is worth a charge, as soon as there is room for it. */
export function countKill(ctx, worth = 1) {
  const { heavy, stats } = ctx;
  const { killCharge } = stats.perks;
  if (!killCharge || !stats.heavy) return;
  heavy.kills += worth;
  if (heavy.kills < killCharge.n || !roomForCharge(ctx)) return;
  heavy.kills = 0;
  giveCharge(ctx);
}

/** Power heavyRegrow: a charge every so many seconds. */
function regrow(ctx) {
  const { heavy } = ctx;
  const { heavyRegrow } = ctx.stats.perks;
  if (!heavyRegrow || !roomForCharge(ctx)) return;
  heavy.regrowT += ctx.dt;
  if (heavy.regrowT < heavyRegrow.every) return;
  heavy.regrowT = 0;
  giveCharge(ctx);
}

/** What has been drunk does its work, once a second, so that it can be seen to. */
function mend(ctx, drink) {
  const { heavy } = ctx;
  if (heavy.mendT <= 0) return;
  const whole = (t) => Math.ceil(t - 1e-9);
  const before = whole(heavy.mendT);
  heavy.mendT -= ctx.dt;
  if (whole(heavy.mendT) < before) healHero(ctx, (ctx.hero.maxHp * drink.healPct) / drink.over);
}

/** Use the heavy weapon on a fresh press, or for as long as it is held if a charge is good for several uses, if there is any of one left and the cooldown allows; and, with the heavyEcho power, once more by itself. */
export function stepHeavy(ctx, input) {
  const spec = ctx.stats.heavy;
  const heavy = ctx.heavy;
  const h = ctx.hero;
  heavy.cd = Math.max(0, heavy.cd - ctx.dt);
  if (h.down) heavy.mendT = 0;
  if (!spec || h.down || ctx.over) return;
  regrow(ctx);
  mend(ctx, spec.drink);
  const echoes = heavy.echoT > 0;
  heavy.echoT = Math.max(0, heavy.echoT - ctx.dt);
  if (echoes && heavy.echoT < 1e-9) {
    heavy.echoT = 0;
    letGo(ctx, spec);
  }
  const uses = usesOf(spec);
  if (!input.heavy || (ctx.prevInput.heavy && uses === 1) || heavy.cd > 1e-9 || heavy.charges <= 0 || isGhost(ctx)) return;
  heavy.charges = Math.round(heavy.charges * uses - 1) / uses;
  heavy.cd = spec.cooldown;
  const { heavyEcho } = ctx.stats.perks;
  if (heavyEcho) heavy.echoT = heavyEcho.delay;
  letGo(ctx, spec);
}

/** The heavy attack itself, along the hero's aim as it is now. */
function letGo(ctx, spec) {
  const h = ctx.hero;
  const from = chest(h);
  const flash = muzzle(h);
  const common = {
    kind: spec.id, damage: spec.damage, blastRadius: spec.blastRadius, knockback: spec.knockback, stun: spec.stun,
    pool: spec.pool, element: spec.element, power: spec.elementPower, cause: 'blast', size: 9,
  };
  let reach = spec.blastRadius;
  if (spec.kind === 'lob') {
    const v = lobVelocity(from.x, from.y, ctx.aimX, ctx.aimY, T.heavy.lobSpeed, T.heavy.lobGravity);
    addProjectile(ctx, { ...common, x: from.x, y: from.y, vx: v.vx, vy: v.vy, gravity: T.heavy.lobGravity, life: T.heavy.lobLife, lands: true });
  } else if (spec.kind === 'bolt') {
    fireBolt(ctx, spec);
    reach = T.heavy.boltRange;
  } else if (spec.kind === 'cone') {
    fireCone(ctx, spec);
  } else if (spec.kind === 'drink') {
    ctx.heavy.mendT += spec.drink.over;
    ctx.drunkTill = ctx.t + spec.drink.time;
  } else if (spec.kind === 'rush') {
    reach = T.rush.distance;
    h.move = { kind: 'rush', t: 0, time: T.rush.time, dir: h.facing, speed: T.rush.distance / T.rush.time, struck: [], damage: spec.damage, knockback: spec.knockback };
    h.slamming = false;
    h.digT = 0;
    h.invulnT = Math.max(h.invulnT, T.rush.time);
  } else {
    const fuse = spec.snare > 0 ? T.heavy.trapLies : spec.fuse;
    addProjectile(ctx, { ...common, x: h.x, y: h.y, vx: 0, vy: 0, gravity: T.gravity, fuse, snare: spec.snare, life: fuse + 1 });
  }
  emit(ctx, FX.HEAVY, flash.x, flash.y, { kind: spec.id, element: spec.element, r: reach, hero: ctx.heroId });
}

// ---------------------------------------------------------------- class abilities

/** Fresh ability state: an empty meter. */
export function createAbility() {
  return { points: 0, activeT: 0, x0: 0, y0: 0, dir: 1, count: 0, debt: 0, tickT: 0, areaId: 0 };
}

/** Add kill points to the meter (already multiplied by Fervor and abilityGain). */
export function chargeAbility(ctx, points) {
  const ability = ctx.ability;
  if (ability.activeT > 0 && !ctx.stats.perks.seeking) return;
  ability.points = Math.min(ctx.stats.ability.chargeNeeded, ability.points + points);
}

/** volley: arrows rain over the ground ahead. Arrow positions follow a low-discrepancy sequence, so the rain is even. */
function stepVolley(ctx, spec) {
  const a = ctx.ability;
  const V = T.volley;
  a.debt += V.arrowsPerSecond * ctx.dt;
  while (a.debt >= 1) {
    a.debt -= 1;
    a.count += 1;
    const u = (a.count * GOLDEN) % 1;
    const landX = a.x0 + a.dir * u * V.reach;
    const lean = a.dir * V.slant;
    const norm = Math.hypot(lean, 1);
    const crit = ctx.rng.next() < ctx.stats.critChance;
    addProjectile(ctx, {
      kind: 'volley',
      x: landX - lean * V.height,
      y: a.y0 - V.height,
      vx: (lean / norm) * V.fallSpeed,
      vy: (1 / norm) * V.fallSpeed,
      life: 2,
      size: V.size,
      damage: blowOf(ctx.stats) * spec.power * (crit ? ctx.stats.critMult : 1),
      crit,
      element: ctx.stats.primary.element,
      power: ctx.stats.primary.elementPower,
    });
  }
}

/** whirl: everything close is hit every tick of the spin, and hostile shots are knocked away. */
function stepWhirl(ctx, spec) {
  const a = ctx.ability;
  const h = ctx.hero;
  const W = T.whirl;
  const cx = h.x;
  const cy = h.y - h.h / 2;
  for (const shot of ctx.shots) {
    if (!shot.deflected && Math.hypot(shot.x - cx, shot.y - cy) <= W.radius + 20) deflectShot(ctx, shot);
  }
  a.tickT -= ctx.dt;
  if (a.tickT > 1e-9) return;
  a.tickT += W.tick;
  const primary = ctx.stats.primary;
  eachTargetInCircle(ctx, cx, cy, W.radius, (e) => {
    dealDamage(ctx, e, blowOf(ctx.stats) * spec.power, {
      element: primary.element, power: primary.elementPower, cause: 'hit', fromX: cx,
      knockX: (e.x >= cx ? 1 : -1) * W.knockback,
    });
  });
}

/** Somebody under the storm for the seeking perk's next strike: each in turn. Null when there is nobody. */
function nextSought(ctx) {
  const h = ctx.hero;
  const near = (e) => !e.dead && Math.abs(e.x - h.x) <= T.cataclysm.reach && Math.abs(e.y - h.y) <= T.cataclysm.reach;
  const all = ctx.seen.enemies.filter(near).concat(ctx.seen.spawners.filter(near));
  return all.length > 0 ? all[ctx.ability.count % all.length] : null;
}

/** cataclysm: the primary's element comes down all round the hero, and splashes where it lands. It keeps up with the hero. */
function stepCataclysm(ctx, spec) {
  const a = ctx.ability;
  const C = T.cataclysm;
  const { stats, hero } = ctx;
  const { element, elementPower: power } = stats.primary.element ? stats.primary : { element: ELEMENT.STORM, elementPower: 1 }; // of what the weapon is, or else simply bad weather
  a.debt += C.strikesPerSecond * ctx.dt;
  while (a.debt >= 1) {
    a.debt -= 1;
    a.count += 1;
    const sought = stats.perks.seeking ? nextSought(ctx) : null;
    const landX = sought ? sought.x + (sought.vx || 0) * (C.height / C.fallSpeed) : hero.x + (((a.count * GOLDEN) % 1) * 2 - 1) * C.reach;
    const landY = sought ? sought.y - sought.h / 2 : hero.y;
    const lean = a.dir * C.slant;
    const norm = Math.hypot(lean, 1);
    const crit = ctx.rng.next() < stats.critChance;
    addProjectile(ctx, {
      kind: 'cataclysm',
      x: landX - lean * C.height,
      y: landY - C.height,
      vx: (lean / norm) * C.fallSpeed,
      vy: (1 / norm) * C.fallSpeed,
      life: 2,
      size: C.size,
      damage: blowOf(stats) * spec.power * (crit ? stats.critMult : 1),
      crit,
      blastRadius: C.splash,
      element,
      power,
      cause: 'blast',
    });
  }
}

/** bulwark: the banner goes into the ground under the hero with a thump. allies.js and the horde side read it from there. */
function plantBanner(ctx, spec) {
  const { hero: h, stats } = ctx;
  const B = T.bulwark;
  ctx.ability.y0 = surfaceBelow(ctx.level, h.x, h.y);
  ctx.ability.tickT = stats.perks.rally ? stats.perks.rally.every : 0;
  blastAt(ctx, h.x, ctx.ability.y0 - 20, B.plant, blowOf(stats) * spec.power, { element: stats.primary.element, power: stats.primary.elementPower, knockback: B.knockback, kind: 'bulwark' });
}

/** Perk rally: while the banner stands it strikes whoever is near it. (The mending is in allies.js: it is for every hero.) */
function stepBanner(ctx) {
  const a = ctx.ability;
  const { rally } = ctx.stats.perks;
  if (!rally) return;
  a.tickT -= ctx.dt;
  if (a.tickT > 1e-9) return;
  a.tickT += rally.every;
  const { primary } = ctx.stats;
  blastAt(ctx, a.x0, a.y0 - 30, T.bulwark.radius, blowOf(ctx.stats) * rally.mult, { element: primary.element, power: primary.elementPower, knockback: 0, kind: 'rally' });
}

/** Is there enough in the meter? With the halfCharge power half of it will do. */
export const abilityReady = ({ ability, stats }) => ability.points >= stats.ability.chargeNeeded * (stats.perks.halfCharge ? 0.5 : 1);

/** Run the class ability: start it on a press when the meter is full, and drive it while it lasts. */
export function stepAbility(ctx, input) {
  const spec = ctx.stats.ability;
  const a = ctx.ability;
  const h = ctx.hero;
  if (a.activeT > 0) {
    if (spec.id === 'bulwark') stepBanner(ctx); // it stands whether or not the hero does
    else if (!h.down && !ctx.over) {
      if (spec.id === 'volley') stepVolley(ctx, spec);
      else if (spec.id === 'whirl') stepWhirl(ctx, spec);
      else if (spec.id === 'cataclysm') stepCataclysm(ctx, spec);
    }
    a.activeT -= ctx.dt;
    if (a.activeT <= 1e-9) a.activeT = 0;
    return;
  }
  if (!input.ability || ctx.prevInput.ability || !abilityReady(ctx) || h.down || ctx.over || isGhost(ctx)) return;
  a.activeT = spec.duration * (a.points < spec.chargeNeeded ? ctx.stats.perks.halfCharge.lasts : 1);
  a.points = 0;
  a.x0 = h.x;
  a.y0 = h.y;
  a.dir = h.facing;
  a.count = 0;
  a.debt = 0;
  a.tickT = 0;
  a.areaId = ctx.nextId++;
  if (spec.id === 'bulwark') plantBanner(ctx, spec);
  if (ctx.stats.perks.abilityReload && ctx.stats.heavy) while (ctx.heavy.charges < ctx.stats.heavy.charges) giveCharge(ctx);
  emit(ctx, FX.ABILITY, h.x, h.y - h.h / 2, { kind: spec.id, hero: ctx.heroId });
}

/** The ability's area for the view, or null. (Banners are everybody's: hero-view.js adds them.) */
export function abilityArea(ctx) {
  const a = ctx.ability;
  const spec = ctx.stats.ability;
  if (a.activeT <= 0 || spec.id === 'bulwark') return null;
  if (spec.id === 'volley') {
    return { id: a.areaId, kind: 'volley', x: a.x0 + (a.dir * T.volley.reach) / 2, y: a.y0, r: T.volley.reach / 2, ttl: a.activeT, element: ctx.stats.primary.element };
  }
  const h = ctx.hero;
  if (spec.id === 'cataclysm') return { id: a.areaId, kind: 'cataclysm', x: h.x, y: h.y, r: T.cataclysm.reach, ttl: a.activeT, element: ctx.stats.primary.element };
  return { id: a.areaId, kind: 'whirl', x: h.x, y: h.y - h.h / 2, r: T.whirl.radius, ttl: a.activeT, element: ctx.stats.primary.element };
}
