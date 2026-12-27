// Which missions a save may play. Missions open in order, each when the one before it has been finished, and a mission
// with `needsStars` (a realm's Belfry) also wants that many stars from the other missions of its realm. The first mission of a
// realm wants the clapper of the bell of the realm before it. Nothing here is
// stored: it all follows from the missions a save has finished, so an old save needs no new fields.

import { MISSIONS, MISSION_ORDER } from '../data/missions/index.js';

const recordOf = (save, id) => (Object.hasOwn(save.missions, id) ? save.missions[id] : null);

/** Stars earned in the realm of mission `id`, that mission itself left out, and how many there are to earn. */
export function realmStars(save, id, missions = MISSIONS) {
  const others = Object.values(missions).filter((m) => m.realm === missions[id].realm && m.id !== id);
  return { have: others.reduce((sum, m) => sum + (recordOf(save, m.id)?.stars || 0), 0), of: 3 * others.length };
}

/** Is finishing this mission the first time its realm's bell is broken? That is what pays for a boss, and yields the clapper. */
export const firstBell = (save, id, missions = MISSIONS) => missions[id]?.type === 'belfry' && !recordOf(save, id);

/** The realms whose clapper this save holds: those whose Belfry it has finished. Each opens the next realm. */
export const clappers = (save, missions = MISSIONS) => Object.values(missions).filter((m) => m.type === 'belfry' && recordOf(save, m.id)).map((m) => m.realm);

/**
 * What keeps mission `id` shut, or null when it can be played.
 * @returns {null | {reason:'unknown'} | {reason:'finish', mission:string} | {reason:'clapper', realm:string} | {reason:'stars', have:number, need:number, of:number}}
 */
export function missionBlocker(save, id, missions = MISSIONS, order = MISSION_ORDER) {
  const at = order.indexOf(id);
  if (at < 0) return { reason: 'unknown' };
  const before = missions[order[at - 1]];
  if (before && before.realm !== missions[id].realm) {
    if (!clappers(save, missions).includes(before.realm)) return { reason: 'clapper', realm: before.realm };
  } else if (before && !recordOf(save, before.id)) return { reason: 'finish', mission: before.id };
  const need = missions[id].needsStars || 0;
  const { have, of } = realmStars(save, id, missions);
  return have < need ? { reason: 'stars', have, need, of } : null;
}
