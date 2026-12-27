// What is different for a hero who has company, in a party on a line (ctx.party): another hero gets them up when they are down,
// which is what second winds are for when there is nobody else; and the others see and hear what this one does.
// Nothing here has to arrive. The one who helps says whom in their own state, for as long as they do, and the one who is down
// counts the time for themselves.

import { TUNING } from '../data/tuning.js';
import { SHARED, emit } from './fx.js';
import { createRollingReader } from './rolling.js';

const { raise: R, use: U } = TUNING;

/** Is there another hero in this mission just now? */
export const inCompany = (ctx) => ctx.party && ctx.seen.otherList.length > 0;

/** Count a tick for a hero who is down: forward while somebody has hold of them, back while nobody has. @returns {boolean} up again */
export function raised(ctx) {
  const h = ctx.hero;
  const helped = ctx.seen.otherList.some(({ state }) => !state.down && state.raises === ctx.heroId);
  h.raiseT = Math.max(0, h.raiseT + (helped ? ctx.dt : -ctx.dt));
  return h.raiseT >= R.time;
}

/** Another hero, down, within reach of this one: what there is to be used, before anything else. */
export function fallen(ctx) {
  if (!ctx.party) return null;
  const h = ctx.hero;
  const other = ctx.seen.otherList.find(({ x, y, state }) => state.down && Math.abs(x - h.x) <= U.x && Math.abs(y - h.y) <= U.y);
  return other ? { kind: 'ally', id: other.id, x: other.x, y: other.y, ready: true, gives: null } : null;
}

/** What the others have just done, for this hero's screen. */
export function stepCompany(ctx) {
  if (!ctx.party) return;
  for (const { id, state } of ctx.seen.otherList) {
    if (!ctx.deedReaders.has(id)) ctx.deedReaders.set(id, createRollingReader());
    ctx.deedReaders.get(id).read(state.deeds, (deed) => { if (SHARED.has(deed.type)) emit(ctx, deed.type, deed.x, deed.y, { ...deed, hero: id }); });
  }
}
