// What goes by itself: the carts on the rails of Deepwarren and the presses of the Foundry. Where one is depends on the horde's clock and on
// nothing else (cartOn, pressOn), so that every side works it out for itself and all of them agree. Each hero side sees to its own hero,
// the horde side to the horde: neither a cart nor a press minds who is in the way.

import { FX } from '../shared/contracts.js';
import { feetBoxOverlap } from '../shared/math.js';
import { TUNING } from '../data/tuning.js';
import { isHidden } from '../data/enemies.js';
import { pressBoss } from './boss.js';
import { crushHero, hurtHero } from './hero-body.js';
import { emit } from './fx.js';
import { toughnessOf } from './statuses.js';

const { cart: CART, press: PRESS } = TUNING;

/**
 * The cart on a rail at `t` seconds, or null between two of them. They run by turns there and back.
 * @param {{x0:number, x1:number, y:number, every:number, at:number}} rail  as in MissionDef.rails
 * @returns {{n:number, x:number, y:number, dir:number, running:boolean}|null}  n: which one it is; running false: it is about to come out
 */
export function cartOn(rail, t) {
  const age = t - rail.at;
  if (age < 0) return null;
  const n = Math.floor(age / rail.every);
  const gone = (age - n * rail.every - CART.warn) * CART.speed;
  if (gone > rail.x1 - rail.x0) return null;
  const dir = n % 2 ? -1 : 1;
  return { n, x: (dir > 0 ? rail.x0 : rail.x1) + dir * Math.max(0, gone), y: rail.y, dir, running: gone >= 0 };
}

/**
 * A press at `t` seconds. It lands `at`, and `every` so many seconds after that.
 * @param {{x:number, y:number, every:number, at:number}} press  as in MissionDef.presses: the middle of what it comes down on
 * @returns {{drop:number, warn:number}}  drop: 0 up, 1 down; warn: 0..1, how near it is to letting go
 */
export function pressOn(press, t) {
  const { warn, fall, rest, rise } = PRESS;
  const age = t - press.at + warn;
  if (age < 0) return { drop: 0, warn: 0 };
  const u = age % press.every;
  if (u < warn - fall) return { drop: 0, warn: u / (warn - fall) };
  if (u < warn) return { drop: ((u - warn + fall) / fall) ** 2, warn: 1 };
  if (u < warn + rest) return { drop: 1, warn: 0 };
  return { drop: Math.max(0, 1 - (u - warn - rest) / rise), warn: 0 };
}
/** Has it landed between the one moment and the other? */
const landed = (press, t0, t1) => t1 >= press.at && Math.floor((t1 - press.at) / press.every) > Math.floor((t0 - press.at) / press.every);
const underPress = (p, o, w) => Math.abs(o.x - p.x) < (PRESS.w + w) / 2 && o.y <= p.y + 2 && o.y > p.y - PRESS.flat;
const inTheWay = (c, o, h) => c.running && feetBoxOverlap(c.x, c.y, CART.w, CART.h, o.x, o.y, o.w, h);

const canHear = (h, o) => Math.abs(o.x - h.x) < 900 && Math.abs(o.y - h.y) < 450; // not through a floor of a tower

/** One hero side: the horde's clock as it is by now, and whatever has run into this hero. */
export function stepMachines(ctx) {
  const { mission: { rails = [], presses = [] }, hero: h, seen } = ctx;
  if (!seen.horde) return;
  const was = ctx.clock;
  ctx.clock = Math.max(was, seen.horde.t + ctx.t - seen.hordeAt); // (it never goes back, however the news comes in)
  if (ctx.over) return;
  for (const rail of rails) {
    const c = cartOn(rail, ctx.clock);
    if (!c) continue;
    const before = cartOn(rail, was);
    if (c.running && !(before && before.running) && canHear(h, c)) emit(ctx, FX.MACHINE, c.x, c.y, { kind: 'cart' });
    if (inTheWay(c, h, h.h) && hurtHero(ctx, CART.hero * ctx.enemyDamage, h.x - c.dir, CART.knock)) ctx.totals.hurtBy.cart = (ctx.totals.hurtBy.cart || 0) + 1;
  }
  for (const p of presses) {
    if (!landed(p, was, ctx.clock)) continue;
    if (canHear(h, p)) emit(ctx, FX.MACHINE, p.x, p.y, { kind: 'press' });
    if (underPress(p, h, 0) && crushHero(ctx)) ctx.totals.hurtBy.press = (ctx.totals.hurtBy.press || 0) + 1; // (it is the middle of a hero that counts: whoever has got off the red is out of it)
  }
}

/** Whoever had them stand there: the hero nearest to where it happened. */
function nearestHero(H, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const s of H.living) { const d = Math.hypot(s.x - x, s.y - y); if (d < bestD) { bestD = d; best = s; } }
  return best && best.id;
}

/** The horde side: whoever is in the way of them. */
export function runMachines(H) {
  const { rails = [], presses = [] } = H.mission;
  rails.forEach((rail, i) => {
    const c = cartOn(rail, H.t);
    if (!c || !c.running) return;
    const run = `${i}:${c.n}`;
    for (const e of H.enemies) {
      if (e.dead || e.runOver === run || isHidden(e.type, e.state) || !inTheWay(c, e, e.h)) continue;
      e.runOver = run;
      if (!toughnessOf(e)) Object.assign(e, { vx: c.dir * CART.knock, vy: e.def.flies ? 0 : -CART.toss, knockT: 0.35 });
      H.hurt(e, CART.enemy * H.healthScale, nearestHero(H, e.x, e.y), 'blast', true);
    }
  });
  for (const p of presses) {
    if (!landed(p, H.t - H.dt, H.t)) continue;
    for (const e of H.enemies) {
      if (e.dead || isHidden(e.type, e.state) || !underPress(p, e, e.w)) continue;
      H.hurt(e, PRESS.enemy * H.healthScale, nearestHero(H, e.x, e.y), 'blast', true);
      pressBoss(H, e);
    }
  }
}

/** For the view: the carts that are about, and every press. */
export const cartsSeen = (ctx) => (ctx.mission.rails || []).flatMap((rail, i) => { const c = cartOn(rail, ctx.clock); return c ? [{ id: i, ...c }] : []; });
export const pressesSeen = (ctx) => (ctx.mission.presses || []).map((p, i) => ({ id: i, x: p.x, y: p.y, ...pressOn(p, ctx.clock) }));
