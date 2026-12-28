// A mission at a harder tier: the same place with tougher enemies and better loot (data/tiers.js says how much of each).
// What opens a tier is in game/unlocks.js, beside what opens everything else.

import { MAX_LEVEL, rewardScale } from '../shared/scaling.js';
import { tierOf } from '../data/tiers.js';
import { EQUIP_LEVELS_ABOVE } from './saveformat.js';

/** Where a save keeps the stars and the best score of a mission at a tier. The first tier's is the mission's own id, as it always was. */
export const recordId = (id, tier = 1) => (tier > 1 ? `${id}@${tier}` : id);

/**
 * Mission `mission` as a hero of level `heroLevel` finds it at tier `tier`: its enemies are so far above the hero, or
 * above where the mission is if the hero is not there yet, and its stars cost as much more as the gold is worth.
 * @param {import('../shared/contracts.js').MissionDef} mission
 * @returns {import('../shared/contracts.js').MissionDef}  the first tier is the mission itself
 */
export function atTier(mission, tier, heroLevel) {
  const { tier: which, above, inTower } = tierOf(tier);
  if (which === 1) return mission;
  const level = Math.round(Math.max(mission.level, heroLevel) * (1 + (mission.type === 'belfry' ? inTower : above)));
  const more = rewardScale(Math.min(MAX_LEVEL, level)) / rewardScale(mission.level); // no enemy pays more than one at the cap
  return { ...mission, tier: which, level, stars: mission.stars.map((need) => Math.round((need * more) / 100) * 100) };
}

/** The level of what drops there: the enemies', but at a harder tier never more than whoever finds it can wear. */
export const itemLevelAt = (mission, heroLevel) => (mission.tier > 1 ? Math.min(mission.level, heroLevel + EQUIP_LEVELS_ABOVE, MAX_LEVEL) : mission.level);
