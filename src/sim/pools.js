// Lingering areas a hero leaves behind (a firepot's flames, say): they hurt every enemy inside, in ticks, or, if they are mud, slow them.

import { TUNING } from '../data/tuning.js';
import { surfaceBelow } from './level.js';
import { circleHitsFeetBox } from '../shared/math.js';
import { dealDamage, eachTargetInCircle, eachTargetInShaft, plainReport } from './hero-damage.js';

const TICK = TUNING.heavy.poolTick;

/**
 * Leave a pool on the ground at, or under, a spot.
 * @param {Object} ctx
 * @param {number} x
 * @param {number} y
 * @param {{duration:number, dps:number, radius:number, mud?:number, feeds?:number, high?:number}} pool  high: it is a shaft of light, and goes this far up; mud: seconds whoever walks into it is slowed for, and there is nothing else to it; feeds: the share of max health it gives a hero in it, a second (allies.js)
 * @param {string|null} element
 * @param {number} power
 * @param {string|null} by  base id of the weapon that left it, if it was one
 * @returns {Object} the pool
 */
export function addPool(ctx, x, y, pool, element, power, by = null) {
  const ground = surfaceBelow(ctx.level, x, y); // a pool lies on the ground under where the pot burst
  const left = { id: ctx.nextId++, x, y: ground, r: pool.radius, ttl: pool.duration, dps: pool.dps, mud: pool.mud || 0, feeds: pool.feeds || 0, high: pool.high || 0, element: element || null, power: power || 0, tickT: TICK, by, more: [] };
  ctx.pools.push(left);
  return left;
}

/** A pool that is a line goes on: another patch of it, on the ground at, or under, a spot. */
export function lengthenPool(ctx, pool, x, y) {
  pool.more.push({ id: ctx.nextId++, x, y: surfaceBelow(ctx.level, x, y) });
}

/** Every patch of a pool, {id, x, y}: itself, and, if it is a line, the rest of it. */
export const patchesOf = (pool) => [pool, ...pool.more];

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
      } else {
        const had = new Set(); // where two patches of a line meet is no worse than the rest of it
        for (const { x, y } of patchesOf(pool)) {
          const burn = (target) => {
            if (had.has(target)) return;
            had.add(target);
            dealDamage(ctx, target, pool.dps * TICK, { element: pool.element, power: pool.power, cause, fromX: x });
          };
          if (pool.high > 0) eachTargetInShaft(ctx, x, y, pool.r, pool.high, burn);
          else eachTargetInCircle(ctx, x, y, pool.r, burn);
        }
      }
    }
    if (pool.ttl > 1e-9) pools[kept++] = pool;
  }
  pools.length = kept;
}
