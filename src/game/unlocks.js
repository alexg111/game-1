// Which missions a save may play. Missions open in order, each when the one before it has been finished, and a mission
// with `needsStars` (a realm's Belfry) also wants that many stars from the other missions of its realm. The first mission
// of a realm wants the clapper of the bell of the realm before it. A realm's harder tiers open one after the other, each when
// its bell has been broken at the tier before: all of it at once, except for the Belfry, which wants its stars earned at that tier.
// Nothing here is stored: it all follows from the missions a save has finished, so an old save needs no new fields.

import { MISSIONS, MISSION_ORDER } from '../data/missions/index.js';
import { TIERS } from '../data/tiers.js';
import { recordId } from './tiers.js';

/** What a save has to say about mission `id` at a tier: its stars and best score, or null if it has not been finished there. */
export const recordOf = (save, id, tier = 1) => { const key = recordId(id, tier); return Object.hasOwn(save.missions, key) ? save.missions[key] : null; };

/** Stars earned at a tier in the realm of mission `id`, that mission itself left out, and how many there are to earn. */
export function realmStars(save, id, missions = MISSIONS, tier = 1) {
  const others = Object.values(missions).filter((m) => m.realm === missions[id].realm && m.id !== id);
  return { have: others.reduce((sum, m) => sum + (recordOf(save, m.id, tier)?.stars || 0), 0), of: 3 * others.length };
}

/** Is finishing this mission the first time its realm's bell is broken at this tier? That is what pays for a boss, and yields the clapper. */
export const firstBell = (save, id, missions = MISSIONS, tier = 1) => missions[id]?.type === 'belfry' && !recordOf(save, id, tier);

/** The realms whose clapper this save holds: those whose Belfry it has finished. Each opens the next realm, and at any tier the next tier of its own. */
export const clappers = (save, missions = MISSIONS, tier = 1) => Object.values(missions).filter((m) => m.type === 'belfry' && recordOf(save, m.id, tier)).map((m) => m.realm);

/** The highest tier a realm can be played at: one more than the last at which its bell has been broken. */
export function topTier(save, realm, missions = MISSIONS) {
  let tier = 1;
  while (tier < TIERS.length && clappers(save, missions, tier).includes(realm)) tier += 1;
  return tier;
}

/**
 * What keeps mission `id` shut at a tier, or null when it can be played.
 * @returns {null | {reason:'unknown'} | {reason:'tier', realm:string, tier:number} | {reason:'finish', mission:string} | {reason:'clapper', realm:string} | {reason:'stars', have:number, need:number, of:number}}
 */
export function missionBlocker(save, id, missions = MISSIONS, order = MISSION_ORDER, tier = 1) {
  const at = order.indexOf(id);
  if (at < 0) return { reason: 'unknown' };
  const { realm } = missions[id];
  if (tier > topTier(save, realm, missions)) return { reason: 'tier', realm, tier: tier - 1 };
  const before = tier > 1 ? null : missions[order[at - 1]];
  if (before && before.realm !== realm) {
    if (!clappers(save, missions).includes(before.realm)) return { reason: 'clapper', realm: before.realm };
  } else if (before && !recordOf(save, before.id)) return { reason: 'finish', mission: before.id };
  const need = missions[id].needsStars || 0;
  const { have, of } = realmStars(save, id, missions, tier);
  return have < need ? { reason: 'stars', have, need, of } : null;
}
