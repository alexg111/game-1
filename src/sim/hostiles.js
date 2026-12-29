// Victim-side damage: the hero side decides whether an enemy swing, shot or explosion hurt its own hero,
// from what it sees. The horde side only decides that an enemy swings (its attack counter goes up), fires
// (a shot entry) or explodes (an explosion entry).

import { FX } from '../shared/contracts.js';
import { circleHitsFeetBox, feetBoxOverlap } from '../shared/math.js';
import { TUNING } from '../data/tuning.js';
import { solidAt } from './level.js';
import { emit } from './fx.js';
import { hitHeight, hurtHero, windUp } from './hero-body.js';
import { answerShot, deflectShot, shieldStops } from './hero-attacks.js';
import { dealDamage, reportStruck } from './hero-damage.js';

const T = TUNING;

/** A hostile shot has been fired: start simulating this hero's own copy of it. */
export function addShot(ctx, entry) {
  ctx.shots.push({
    id: entry.id, kind: entry.kind, x: entry.x, y: entry.y, vx: entry.vx, vy: entry.vy,
    life: entry.life, damage: entry.damage, size: entry.size, ownerId: entry.ownerId, turns: entry.turns || 0, deflected: false,
    g: entry.g || 0, blast: entry.blast || 0, // something thrown: how it falls, and how near is too near when it lands
  });
  emit(ctx, FX.SHOT, entry.x, entry.y, { kind: entry.kind });
}

function firstTargetTouching(ctx, shot) {
  const enemies = ctx.seen.enemies;
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (circleHitsFeetBox(shot.x, shot.y, shot.size, e.x, e.y, e.w, e.h)) return e;
  }
  const { standing } = ctx.seen;
  for (let i = 0; i < standing.length; i++) {
    const s = standing[i];
    if (!s.dead && circleHitsFeetBox(shot.x, shot.y, shot.size, s.x, s.y, s.w, s.h)) return s;
  }
  return null;
}

/** Something thrown has come down. */
function land(ctx, s) {
  const h = ctx.hero;
  emit(ctx, FX.EXPLODE, s.x, s.y, { r: s.blast, kind: s.kind, element: null });
  if (!h.down && circleHitsFeetBox(s.x, s.y, s.blast, h.x, h.y, h.w, hitHeight(h)) && hurtHero(ctx, s.damage, s.x - s.vx)) {
    ctx.totals.hurtBy.shot += 1;
    if (s.ownerId) reportStruck(ctx, s.ownerId);
  }
}

/** Move hostile shots; they hurt this hero, or, once batted away, the enemies they run into. */
export function stepShots(ctx) {
  const shots = ctx.shots;
  const h = ctx.hero;
  const dt = ctx.dt;
  const level = ctx.level;
  const holes = ctx.stats.perks.fullOfHoles && !h.onGround && h.vy < 0; // on the way up they go through
  let kept = 0;
  for (let i = 0; i < shots.length; i++) {
    const s = shots[i];
    s.x += s.vx * dt;
    s.y += (s.vy + (s.g * dt) / 2) * dt;
    s.vy += s.g * dt;
    s.life -= dt;
    if (s.turns > 0 && (s.x < s.size || s.x > level.width - s.size)) { // it has met the wall, and comes back
      s.x = s.x < s.size ? s.size : level.width - s.size;
      s.vx = -s.vx;
      s.turns -= 1;
    }
    if (s.life <= 1e-9 || s.x < -60 || s.x > level.width + 60 || solidAt(level, s.x, s.y)) {
      if (s.blast > 0 && !s.deflected) land(ctx, s);
      continue;
    }
    if (!s.deflected && ctx.projectiles.some((p) => p.swats && Math.hypot(p.x - s.x, p.y - s.y) <= p.size + s.size + 4)) deflectShot(ctx, s);
    if (s.deflected) {
      const target = firstTargetTouching(ctx, s);
      if (target) {
        dealDamage(ctx, target, T.deflect.damage * ctx.enemyHealth, { knockX: (s.vx >= 0 ? 1 : -1) * 200, cause: s.kind === 'cart' ? 'cart' : 'hit', fromX: s.x - s.vx * dt, x: s.x, y: s.y });
        continue;
      }
    } else if (!h.down && !holes && circleHitsFeetBox(s.x, s.y, s.size, h.x, h.y, h.w, hitHeight(h))) {
      if (s.kind === 'cart' && ctx.t - ctx.dodgedAt <= T.dodge.immune) { // whoever dodges into it sends it back
        deflectShot(ctx, s);
        shots[kept++] = s;
        continue;
      }
      if (shieldStops(ctx, s)) {
        if (ctx.bracing) windUp(ctx);
        answerShot(ctx, s);
        if (!ctx.stats.perks.shieldWall) {
          emit(ctx, FX.DEFLECT, s.x, s.y, { kind: s.kind, hero: ctx.heroId });
          continue;
        }
        deflectShot(ctx, s);
        shots[kept++] = s;
        continue;
      }
      if (hurtHero(ctx, s.damage, s.x - s.vx)) { // an immune hero lets it pass
        ctx.totals.hurtBy.shot += 1;
        if (s.ownerId) reportStruck(ctx, s.ownerId);
        continue;
      }
    }
    shots[kept++] = s;
  }
  shots.length = kept;
}

/** Enemy swings, dives and charges against this hero. */
export function stepSwings(ctx) {
  const h = ctx.hero;
  const dt = ctx.dt;
  const enemies = ctx.seen.enemies;
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (e.atk !== e.atkSeen) {
      e.atkSeen = e.atk;
      e.swingT = (e.state === 'swing' ? e.def.swingTime : e.def.swingWindow) || 0;
    }
    if (e.swingT <= 0) continue;
    e.swingT -= dt;
    const def = e.def;
    let hit;
    if (def.reach && e.state !== 'swing') {
      const far = Math.max(1, e.scale); // a champion's arms are longer; a split copy keeps the usual reach
      hit = Math.abs(h.x - e.x) <= def.reach * far && (!def.front || (h.x - e.x) * e.facing > -20) && h.y - e.y <= def.reachDown && e.y - h.y <= def.reachUp * far;
    } else {
      if (e.state !== 'attack' && e.state !== 'charge' && e.state !== 'swing') continue; // a dive or a charge only hurts while it is under way
      hit = feetBoxOverlap(h.x, h.y, h.w, h.h, e.x, e.y, (def.w + 2 * def.pad) * e.scale, (def.swingH || def.h + def.pad) * e.scale); // its body, not its taller target box, and of a pendulum the end
    }
    if (hit && hurtHero(ctx, def.damage * ctx.enemyDamage, e.x, def.heroKnock)) {
      e.swingT = 0;
      ctx.totals.hurtBy[e.type] = (ctx.totals.hurtBy[e.type] || 0) + 1;
      reportStruck(ctx, e.id);
    }
  }
}

/** Something exploded on the horde side. */
export function onExplosion(ctx, entry) {
  emit(ctx, FX.EXPLODE, entry.x, entry.y, { r: entry.r, kind: entry.kind, element: entry.element || null });
  const h = ctx.hero;
  if (entry.damage > 0 && circleHitsFeetBox(entry.x, entry.y, entry.r, h.x, h.y, h.w, h.h) && hurtHero(ctx, entry.damage, entry.x, 420)) {
    ctx.totals.hurtBy.blast += 1;
  }
}

/** Marks run out, whether or not anything came down on them; those of somebody who has fallen are called off. */
export function stepMarked(ctx) {
  if (ctx.marks.length === 0) return;
  for (const m of ctx.marks) m.ttl -= ctx.dt;
  ctx.marks = ctx.marks.filter((m) => m.ttl > 0 && (m.ownerId === 0 || ctx.seen.enemyById.has(m.ownerId))); // nobody's: it has left the hand
}

/** Lingering hostile fire (a molten elite's trail): standing in it burns. */
export function stepHazards(ctx) {
  const horde = ctx.seen.horde;
  if (!horde || horde.hazards.length === 0) return;
  const h = ctx.hero;
  for (const z of horde.hazards) {
    if (Math.abs(h.x - z.x) <= z.r + h.w / 2 && Math.abs(h.y - z.y) <= 40 && hurtHero(ctx, z.damage, z.x, 0)) {
      ctx.totals.hurtBy.fire = (ctx.totals.hurtBy.fire || 0) + 1;
      return;
    }
  }
}
