// What heroes do for each other: the auras a hero carries, the banner a Warden has planted and what is ladled out of a pot, for whoever is near; and
// the food of the sharedFood power, for everybody. A hero is one of those near themselves, so all of it works alone.
// Whatever comes from another hero is read off their published state, and each hero side works out what it means for its
// own hero.

import { BLESSING } from '../shared/contracts.js';
import { circleHitsFeetBox } from '../shared/math.js';
import { TUNING } from '../data/tuning.js';
import { healHero } from './hero-body.js';
import { createRollingReader } from './rolling.js';

const T = TUNING;

/** Nobody near: what ctx.help starts as. */
export const createHelp = () => ({ damage: 1, haste: 1, taken: 1, mendT: 0 });

/** This hero's banner while it stands, as it is published, or null. */
export function bannerOf(ctx) {
  const a = ctx.ability;
  if (a.activeT <= 0 || ctx.stats.ability.id !== 'bulwark') return null;
  const { rally } = ctx.stats.perks;
  return { id: a.areaId, x: a.x0, y: a.y0, ttl: a.activeT, mend: rally ? rally.healPct / rally.every : 0 };
}

/** Every banner standing, this hero's own included: [banner, ...]. */
export function banners(ctx) {
  const mine = bannerOf(ctx);
  const theirs = ctx.seen.otherList.map((rec) => rec.state.banner).filter(Boolean);
  return mine ? [mine, ...theirs] : theirs;
}

/** What this hero has ladled out that is still warm, as it is published; mend is as a banner's. */
export const potsOf = (ctx) => ctx.pools.filter((pool) => pool.feeds > 0).map(({ x, y, r, feeds }) => ({ x, y, r, mend: feeds }));

/** Is there another hero up who could do with something to eat? */
export const othersHurt = (ctx) => ctx.seen.otherList.some(({ state }) => !state.down && state.hp < state.hpMost);

/** Work out, once a tick, what stands near this hero: ctx.help is read wherever damage is dealt or taken and by the weapon. */
export function stepAllies(ctx) {
  const h = ctx.hero;
  const help = ctx.help;
  const best = { damage: 0, haste: 0, guard: 0 };
  const take = (aura) => { for (const k in best) best[k] = Math.max(best[k], aura[k]); };
  if (!h.down) take(ctx.stats.aura);
  for (const rec of ctx.seen.otherList) {
    if (!rec.state.down && Math.hypot(rec.x - h.x, rec.y - h.y) <= T.aura.radius) take(rec.state.aura);
  }
  for (const { id, state } of ctx.seen.otherList) {
    if (!ctx.giftReaders.has(id)) ctx.giftReaders.set(id, createRollingReader());
    ctx.giftReaders.get(id).read(state.gifts, (gift) => healHero(ctx, h.maxHp * gift.share));
  }
  let covered = false;
  let mend = 0;
  for (const b of banners(ctx)) {
    if (Math.hypot(b.x - h.x, b.y - h.y) > T.bulwark.radius) continue;
    covered = true;
    mend = Math.max(mend, b.mend);
  }
  for (const p of [...potsOf(ctx), ...ctx.seen.otherList.flatMap((rec) => rec.state.pots)]) {
    if (circleHitsFeetBox(p.x, p.y, p.r, h.x, h.y, h.w, h.h)) mend = Math.max(mend, p.mend);
  }
  help.damage = 1 + best.damage;
  const frenzied = (ctx.blessing && ctx.blessing.kind === BLESSING.FRENZY) || ctx.t < ctx.frenzyTill; // a shrine's, or the fervorFrenzy power's
  help.haste = (1 + best.haste) * (frenzied ? T.shrine.frenzy : 1);
  help.taken = (1 - best.guard) * (covered ? T.bulwark.cover : 1);
  help.mendT = mend > 0 ? help.mendT + ctx.dt : 0;
  if (help.mendT >= 1 - 1e-9) { // once a second, so that it can be seen to happen
    help.mendT -= 1;
    healHero(ctx, h.maxHp * mend);
  }
}
