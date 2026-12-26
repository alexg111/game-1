// Which missions a save may play. Missions open in order, each when the one before it has been finished, and a mission
// with `needsStars` (a realm's Belfry) also wants that many stars from the other missions of its realm.

import { MISSIONS, MISSION_ORDER } from '../data/missions/index.js';

const recordOf = (save, id) => (Object.hasOwn(save.missions, id) ? save.missions[id] : null);

/** Stars earned in the realm of mission `id`, that mission itself left out, and how many there are to earn. */
export function realmStars(save, id, missions = MISSIONS) {
  const others = Object.values(missions).filter((m) => m.realm === missions[id].realm && m.id !== id);
  return { have: others.reduce((sum, m) => sum + (recordOf(save, m.id)?.stars || 0), 0), of: 3 * others.length };
}

/**
 * What keeps mission `id` shut, or null when it can be played.
 * @returns {null | {reason:'unknown'} | {reason:'finish', mission:string} | {reason:'stars', have:number, need:number, of:number}}
 */
export function missionBlocker(save, id, missions = MISSIONS, order = MISSION_ORDER) {
  const at = order.indexOf(id);
  if (at < 0) return { reason: 'unknown' };
  if (at > 0 && !recordOf(save, order[at - 1])) return { reason: 'finish', mission: order[at - 1] };
  const need = missions[id].needsStars || 0;
  const { have, of } = realmStars(save, id, missions);
  return have < need ? { reason: 'stars', have, need, of } : null;
}
