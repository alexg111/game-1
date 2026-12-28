// FX events: the discrete things the renderer and audio react to. Collected hero-side, handed out by view().

import { FX } from '../shared/contracts.js';
import { TUNING } from '../data/tuning.js';

/** What the others in a party see and hear of a hero. What it does to enemies they see on the enemies. */
export const SHARED = new Set([FX.SHOT, FX.HEAVY, FX.ABILITY, FX.SHOVE, FX.EXPLODE, FX.DEFLECT, FX.DODGE, FX.JUMP, FX.LAND, FX.HERO_HURT, FX.HERO_DOWN, FX.REVIVE]);

/**
 * Add one event to the hero side's pending list.
 * @param {Object} ctx    hero-side context
 * @param {string} type   FX value
 * @param {number} x
 * @param {number} y
 * @param {Object} [more] optional FxEvent fields: value, kind, element, r, arc, hero, zone, dazed
 */
export function emit(ctx, type, x, y, more) {
  const events = ctx.events;
  if (events.length >= TUNING.link.maxEvents) events.shift(); // nobody is calling view(): keep only the newest
  const event = { type, x, y };
  if (more) {
    if (more.value !== undefined) event.value = more.value;
    if (more.kind !== undefined) event.kind = more.kind;
    if (more.element !== undefined) event.element = more.element;
    if (more.r !== undefined) event.r = more.r;
    if (more.arc !== undefined) event.arc = more.arc;
    if (more.hero !== undefined) event.hero = more.hero;
    if (more.zone !== undefined) event.zone = more.zone;
    if (more.dazed) event.dazed = true;
  }
  events.push(event);
  if (ctx.deeds && event.hero === ctx.heroId && SHARED.has(type)) ctx.deeds.push({ ...event }, ctx.t);
}
