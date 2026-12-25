// The heavy weapon (four HeavySpec kinds, limited charges) and the class abilities (volley, whirl).

import { FX } from '../shared/contracts.js';
import { clamp } from '../shared/math.js';
import { TUNING } from '../data/tuning.js';
import { segmentBoxEntry } from './level.js';
import { emit } from './fx.js';
import { dealDamage, eachTargetInCircle } from './hero-damage.js';
import { addProjectile } from './projectiles.js';
import { chest, deflectShot, lobVelocity, muzzle } from './hero-attacks.js';

const T = TUNING;
const GOLDEN = 0.6180339887498949;

// ---------------------------------------------------------------- heavy weapon

/** Fresh heavy-weapon state: a full set of charges. */
export function createHeavy(stats) {
  return { charges: stats.heavy ? stats.heavy.charges : 0, cd: 0 };
}

function eachTarget(ctx, fn) {
  const enemies = ctx.seen.enemies;
  for (let i = 0; i < enemies.length; i++) fn(enemies[i]);
  const spawners = ctx.seen.spawners;
  for (let i = 0; i < spawners.length; i++) if (!spawners[i].dead) fn(spawners[i]);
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
  const x0 = h.x;
  const y0 = h.y - T.hero.muzzleY;
  const ax = Math.cos(h.aim);
  const ay = Math.sin(h.aim);
  const minDot = Math.cos((T.heavy.coneHalfAngle * Math.PI) / 180);
  eachTarget(ctx, (e) => {
    const nx = clamp(x0, e.x - e.w / 2, e.x + e.w / 2) - x0;
    const ny = clamp(y0, e.y - e.h, e.y) - y0;
    const near = Math.hypot(nx, ny);
    if (near > spec.blastRadius) return;
    const cx = e.x - x0;
    const cy = e.y - e.h / 2 - y0;
    const d = Math.hypot(cx, cy);
    if (near > 1 && (cx * ax + cy * ay) / (d || 1) < minDot) return;
    dealDamage(ctx, e, spec.damage, heavyOptions(spec, { knockX: (cx >= 0 ? 1 : -1) * spec.knockback, cause: 'blast', fromX: x0 }));
  });
}

/** Use the heavy weapon on a fresh press, if a charge and the cooldown allow. */
export function stepHeavy(ctx, input) {
  const spec = ctx.stats.heavy;
  const heavy = ctx.heavy;
  const h = ctx.hero;
  heavy.cd = Math.max(0, heavy.cd - ctx.dt);
  if (!spec || !input.heavy || ctx.prevInput.heavy || heavy.cd > 0 || heavy.charges <= 0 || h.down || ctx.over) return;
  heavy.charges -= 1;
  heavy.cd = spec.cooldown;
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
  } else {
    addProjectile(ctx, { ...common, x: h.x, y: h.y, vx: 0, vy: 0, gravity: T.gravity, fuse: spec.fuse, life: spec.fuse + 1 });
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
  if (ability.activeT > 0) return;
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
      damage: ctx.stats.primary.damage * spec.power * (crit ? ctx.stats.critMult : 1),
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
    dealDamage(ctx, e, primary.damage * spec.power, {
      element: primary.element, power: primary.elementPower, cause: 'hit', fromX: cx,
      knockX: (e.x >= cx ? 1 : -1) * W.knockback,
    });
  });
}

/** Run the class ability: start it on a press when the meter is full, and drive it while it lasts. */
export function stepAbility(ctx, input) {
  const spec = ctx.stats.ability;
  const a = ctx.ability;
  const h = ctx.hero;
  if (a.activeT > 0) {
    if (!h.down && !ctx.over) {
      if (spec.id === 'volley') stepVolley(ctx, spec);
      else if (spec.id === 'whirl') stepWhirl(ctx, spec);
    }
    a.activeT -= ctx.dt;
    if (a.activeT <= 1e-9) a.activeT = 0;
    return;
  }
  if (!input.ability || ctx.prevInput.ability || a.points < spec.chargeNeeded || h.down || ctx.over) return;
  a.points = 0;
  a.activeT = spec.duration;
  a.x0 = h.x;
  a.y0 = h.y;
  a.dir = h.facing;
  a.count = 0;
  a.debt = 0;
  a.tickT = 0;
  a.areaId = ctx.nextId++;
  emit(ctx, FX.ABILITY, h.x, h.y - h.h / 2, { kind: spec.id, hero: ctx.heroId });
}

/** The ability's area for the view, or null. */
export function abilityArea(ctx) {
  const a = ctx.ability;
  if (a.activeT <= 0) return null;
  const spec = ctx.stats.ability;
  if (spec.id === 'volley') {
    return { id: a.areaId, kind: 'volley', x: a.x0 + (a.dir * T.volley.reach) / 2, y: a.y0, r: T.volley.reach / 2, ttl: a.activeT, element: ctx.stats.primary.element };
  }
  const h = ctx.hero;
  return { id: a.areaId, kind: 'whirl', x: h.x, y: h.y - h.h / 2, r: T.whirl.radius, ttl: a.activeT, element: ctx.stats.primary.element };
}
