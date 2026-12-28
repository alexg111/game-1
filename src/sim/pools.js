// Lingering areas a hero leaves behind (a firepot's flames, say): they hurt every enemy inside, in ticks, or, if they are mud, slow them.

import { TUNING } from '../data/tuning.js';
import { surfaceBelow } from './level.js';
import { circleHitsFeetBox } from '../shared/math.js';
import { dealDamage, eachTargetInCircle, plainReport } from './hero-damage.js';

const TICK = TUNING.heavy.poolTick;

/**
 * Leave a pool on the ground at, or under, a spot.
 * @param {Object} ctx
 * @param {number} x
 * @param {number} y
 * @param {{duration:number, dps:number, radius:number, mud?:number, feeds?:number}} pool  mud: seconds whoever walks into it is slowed for, and there is nothing else to it; feeds: the share of max health it gives a hero in it, a second (allies.js)
 * @param {string|null} element
 * @param {number} power
 * @param {string|null} by  base id of the weapon that left it, if it was one
 */
export function addPool(ctx, x, y, pool, element, power, by = null) {
  const ground = surfaceBelow(ctx.level, x, y); // a pool lies on the ground under where the pot burst
  ctx.pools.push({ id: ctx.nextId++, x, y: ground, r: pool.radius, ttl: pool.duration, dps: pool.dps, mud: pool.mud || 0, feeds: pool.feeds || 0, element: element || null, power: power || 0, tickT: TICK, by });
}

/** Advance this hero's pools one tick. */
export function stepPools(ctx) {
  const pools = ctx.pools;
  let kept = 0;
  for (let i = 0; i < pools.length; i++) {
    const pool = pools[i];
    pool.ttl -= ctx.dt;
    pool.tickT -= ctx.dt;
    if (pool.tickT <= 1e-9) {
      pool.tickT += TICK;
      const cause = pool.element === 'fire' ? 'fire' : 'status';
      if (pool.mud > 0) {
        for (const e of ctx.seen.enemies) if (circleHitsFeetBox(pool.x, pool.y, pool.r, e.x, e.y, e.w, e.h)) ctx.reports.push({ ...plainReport(ctx, e.id), cause, mud: pool.mud }, ctx.t);
      } else eachTargetInCircle(ctx, pool.x, pool.y, pool.r, (target) => {
        dealDamage(ctx, target, pool.dps * TICK, { element: pool.element, power: pool.power, cause, fromX: pool.x });
      });
    }
    if (pool.ttl > 1e-9) pools[kept++] = pool;
  }
  pools.length = kept;
}
