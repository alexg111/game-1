// FX events: the discrete things the renderer and audio react to. Collected hero-side, handed out by view().

import { TUNING } from '../data/tuning.js';

/**
 * Add one event to the hero side's pending list.
 * @param {Object} ctx    hero-side context
 * @param {string} type   FX value
 * @param {number} x
 * @param {number} y
 * @param {Object} [more] optional FxEvent fields: value, kind, element, r, arc, hero, zone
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
  }
  events.push(event);
}
