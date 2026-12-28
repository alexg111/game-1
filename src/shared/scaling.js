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
 * Enemy damage at `level`, as times the numbers in data/enemies.js. This is how dangerous the whole game is: the 1.6 sets the first missions,
 * the 0.03 everything after them. It climbs steeply at first and levels off, as heroes do: by the end of the first realm they have something in
 * every slot and are hit little more than half as often. At so many per cent a level the first realm was the hardest of all.
 * Enemies of a harder tier hit harder by their levels and nothing else (data/tiers.js).
 */
export const enemyDamageScale = (level) => 1.6 + 0.03 * (level - 1) ** 2;

/** Gold and XP value of an enemy at `level` relative to level 1. */
export const rewardScale = (level) => 1 + 0.15 * (level - 1);
