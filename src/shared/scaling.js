// Level scaling shared by the simulation (enemies) and the game logic (items, rewards).
// One source of truth, so that a weapon of an enemy's level takes as many hits to kill it at every level.

export const MAX_LEVEL = 30;

/** Base stats of an item at item level `ilvl` relative to level 1 (about 8% a level). */
export const itemScale = (ilvl) => Math.pow(1.08, ilvl - 1);

/**
 * Enemy health at `level` relative to level 1. Items give 8% a level, and the weakest damage attribute growth
 * (the Fletcher's 3 Might a level, 1% weapon damage a point) adds 3% of base a level on top. Enemy health grows
 * just under both, so a common weapon of the enemy's level never needs more hits for it than it did at level 1.
 */
export const enemyHealthScale = (level) => Math.pow(1.08, level - 1) * (1 + 0.028 * (level - 1));

/**
 * Enemy damage at `level` relative to level 1: 9% a level, one more than items, since a hero with better gear is also done with them sooner.
 * Enemies of a harder tier hit harder by their levels and nothing else (data/tiers.js), so this is what makes it dangerous.
 */
export const enemyDamageScale = (level) => Math.pow(1.09, level - 1);

/** Gold and XP value of an enemy at `level` relative to level 1. */
export const rewardScale = (level) => 1 + 0.15 * (level - 1);
