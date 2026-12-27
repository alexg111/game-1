// What is used rather than fought, hero-side: chests, shrines and the blessing a shrine gives.
// A chest is each hero's own, like everything that drops: it takes that hero's key and rolls that hero's loot. A shrine is
// everybody's: the hero side asks (a report, 'pray'), the horde side decides, once, and publishes how long is left of it, so
// that every hero side finds the same blessing in the state it has.

import { BLESSING, FX } from '../shared/contracts.js';
import { TUNING } from '../data/tuning.js';
import { emit } from './fx.js';
import { plainReport } from './hero-damage.js';
import { rollDrops } from './pickups.js';
import { fallen } from './company.js';

const { shrine: S, use: U } = TUNING;

/** What a blessing makes of a hero's stats. Frenzy is counted with the auras (allies.js), and stoneskin where it hurts (hero-body.js). */
const BLESSED = {
  [BLESSING.SPLITSHOT]: (stats) => ({ ...stats, primary: { ...stats.primary, count: Math.max(1, stats.primary.count) + S.split, spread: Math.max(stats.primary.spread, S.fan) } }),
  [BLESSING.GALE]: (stats) => ({ ...stats, moveSpeed: stats.moveSpeed * S.speed, jumpSpeed: stats.jumpSpeed * S.jump }),
  [BLESSING.MIDAS]: (stats) => ({ ...stats, goldFind: stats.goldFind * S.gold }),
};

/** This hero's own view of the mission's chests. */
export const createChests = (mission) => (mission.chests || []).map(({ x, y }, i) => ({ id: i + 1, x, y, open: false }));

/** The blessing the newest horde state speaks of: ctx.blessing, and ctx.stats with whatever it does to them. Once a tick, before anything reads either. */
export function stepBlessing(ctx) {
  const { horde, hordeAt } = ctx.seen;
  const on = horde && horde.shrines.find((s) => s.left > 0);
  const kind = on ? on.gives : null;
  const was = ctx.blessing ? ctx.blessing.kind : null;
  if (kind !== was) ctx.stats = BLESSED[kind] ? BLESSED[kind](ctx.ownStats) : ctx.ownStats;
  ctx.blessing = on ? { kind, left: Math.max(0, on.left - (ctx.t - hordeAt)) } : null;
}

/** The nearest thing in reach that has not been used. */
function inReach(ctx) {
  const h = ctx.hero;
  if (h.down || ctx.over) return null;
  const friend = fallen(ctx);
  if (friend) return friend;
  let best = null;
  let bestD = U.x;
  const consider = (kind, s, gives) => {
    const d = Math.abs(s.x - h.x);
    if (d > bestD || Math.abs(s.y - h.y) > U.y) return;
    bestD = d;
    best = { kind, id: s.id, x: s.x, y: s.y, ready: kind === 'shrine' || ctx.keys > 0, gives };
  };
  for (const c of ctx.chests) if (!c.open) consider('chest', c, null);
  if (ctx.seen.horde) for (const s of ctx.seen.horde.shrines) if (s.left === null) consider('shrine', s, s.gives);
  return best;
}

/** See what is in reach (ctx.use, for the view as well), and use it on a fresh press. */
export function stepUse(ctx, input) {
  ctx.use = inReach(ctx);
  const { use } = ctx;
  const helps = use !== null && use.kind === 'ally';
  ctx.raises = helps && input.interact ? use.id : null; // for as long as it is held
  if (!use || helps || !use.ready || !input.interact || ctx.prevInput.interact) return;
  if (use.kind === 'shrine') {
    ctx.reports.push({ ...plainReport(ctx, use.id), cause: 'pray' }, ctx.t);
    return;
  }
  const chest = ctx.chests.find((c) => c.id === use.id);
  chest.open = true;
  ctx.keys -= 1;
  ctx.use = null;
  emit(ctx, FX.CHEST, chest.x, chest.y, { hero: ctx.heroId });
  rollDrops(ctx, { type: 'chest', seq: 0, enemyId: chest.id, elite: null, x: chest.x, y: chest.y - 20, killerId: ctx.heroId, cause: 'other', level: ctx.mission.level, rewarded: true, element: null, power: 0, champion: false });
}
