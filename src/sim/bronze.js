// The last floor of the siege is cast while everybody is on it. In his last third the Bellfounder tips the furnace (bellfounder.js), and the
// bronze comes up over the floor in steps, each of them marked before it moves. When he is beaten it runs off again, and sets. How high it
// stands depends on the horde's clock, on when it began and on when he fell, and on nothing else (bronzeOn), so that every side works it out
// for itself and all of them agree, whoever runs the horde.
//
// Nobody stands on it. It throws a living hero back up, for a share of their health but never the last of it, and one who is down onto the
// nearest ledge that is clear of it. His people sink, tents and all. What has been dropped floats.

import { ENEMY, FX } from '../shared/contracts.js';
import { TUNING } from '../data/tuning.js';
import { hoist } from './bellfounder.js';
import { emit } from './fx.js';
import { bounce, scald } from './hero-body.js';

const T = TUNING.bronze;

const between = (u) => Math.min(1, Math.max(0, u));

/**
 * The bronze at `t` seconds of the horde's clock.
 * @param {{at:number, down:number|null}} bronze  when it began, and when he was beaten
 * @returns {{up:number, next:number, warn:number}}  px over the floor; how high the step goes that is marked or under way, 0 once there is none to come; and 0..1, how near that is to moving
 */
export function bronzeOn({ at, down }, t) {
  const age = Math.max(0, (down === null ? t : Math.min(t, down)) - at);
  const n = Math.min(T.steps.length - 1, Math.floor(age / T.every));
  const from = n > 0 ? T.steps[n - 1] : 0;
  const u = age - n * T.every;
  const up = from + (T.steps[n] - from) * between((u - T.warn) / T.rise);
  if (down !== null && t > down) return { up: Math.max(0, up - T.sinks * (t - down)), next: 0, warn: 0 };
  return { up, next: up < T.steps[n] ? T.steps[n] : 0, warn: up > from ? 0 : between(u / T.warn) };
}

/** Is somebody, or something, in it? */
export const inBronze = (level, { y }) => level.flood !== null && y > level.flood.y0 && y <= level.flood.y1 + 1;

/** Make the room of `side`, either side, what it is with the bronze as it is by now. */
function flood(side, bronze, t) {
  const { floor } = side.mission.bronze;
  const { up } = bronzeOn(bronze, t);
  side.level.flood = up > 0 ? { x0: -Infinity, x1: Infinity, y0: floor - up, y1: floor } : null;
  side.mission.flooded = up > 0 ? floor - up : undefined;
}

/** The place to stand that is nearest to `x`, on a ledge well clear of the bronze: whatever turns up in the room does it there. */
export function dryAt(level, x) {
  let best = null;
  let bestD = Infinity;
  for (const s of level.oneWays) {
    const up = level.flood.y0 - s.y0;
    if (up < T.dry) continue;
    const at = Math.min(s.x1 - T.edge, Math.max(s.x0 + T.edge, x));
    const d = Math.abs(at - x) + up;
    if (d < bestD) { bestD = d; best = { x: at, y: s.y0 }; }
  }
  return best;
}

/** The horde side: the hoist goes up ahead of it, and whoever and whatever it reaches has gone under. */
export function runBronze(H) {
  if (!H.bronze) return;
  flood(H, H.bronze, H.t);
  const him = H.enemies.find((e) => e.type === ENEMY.BELLFOUNDER && !e.dead);
  if (him) hoist(H, him, bronzeOn(H.bronze, H.t).up);
  if (!H.level.flood) return;
  for (const e of H.enemies) if (!e.dead && !e.champion && !e.def.flies && inBronze(H.level, e)) H.sink(e);
  for (const s of H.spawners) if (!s.dead && !s.bell && inBronze(H.level, s)) H.close(s);
  H.traps = H.traps.filter((p) => !inBronze(H.level, p));
}

/** Who is down cannot jump: they are thrown as far as a ledge. */
function washUp(ctx) {
  const h = ctx.hero;
  const to = dryAt(ctx.level, h.x);
  const { gravity } = TUNING;
  h.vy = -Math.sqrt(2 * gravity * (h.y - to.y + T.over));
  h.vx = (to.x - h.x) / ((Math.sqrt(2 * gravity * T.over) - h.vy) / gravity);
  h.washed = true;
}

/** One hero side, once the horde's clock is known: the room as it is by now, and this hero if they are in it. */
export function stepBronze(ctx) {
  const bronze = ctx.seen.horde && ctx.seen.horde.bronze;
  if (!bronze) return;
  flood(ctx, bronze, ctx.clock);
  const h = ctx.hero;
  const { next } = bronzeOn(bronze, ctx.clock);
  if (next !== ctx.marked && next > 0) emit(ctx, FX.MACHINE, h.x, ctx.mission.bronze.floor, { kind: 'bronze' });
  ctx.marked = next;
  if (!inBronze(ctx.level, h)) return;
  h.onGround = false;
  if (h.down) { washUp(ctx); return; }
  scald(ctx, T.share, 'bronze');
  h.move = null;
  h.slamming = false;
  h.digT = 0;
  bounce(ctx, Math.sqrt(2 * TUNING.gravity * (h.y - ctx.level.flood.y0 + T.throws)));
}

/** For the view: where it stands, or null for as long as there is none. */
export function bronzeSeen(ctx) {
  const bronze = ctx.seen.horde && ctx.seen.horde.bronze;
  if (!bronze) return null;
  const { floor } = ctx.mission.bronze;
  const { up, next, warn } = bronzeOn(bronze, ctx.clock);
  return { y: floor - up, floor, next: next > 0 ? floor - next : null, warn, sets: bronze.down !== null };
}
