// Level scaling shared by the simulation (enemies) and the game logic (items, rewards).
// One source of truth, so that how many hits an enemy takes is decided here and in data/enemies.js, and nowhere else.

export const MAX_LEVEL = 30;

/** Base stats of an item at item level `ilvl` relative to level 1 (about 8% a level). */
export const itemScale = (ilvl) => Math.pow(1.08, ilvl - 1);

/**
 * What a common weapon of the enemy's level keeps up with and no more. Items give 8% a level, and the damage attribute adds about
 * 3% of base a level on top (the Fletcher's 3 Might a level, 1% weapon damage a point).
 */
const plainPace = (level) => itemScale(level) * (1 + 0.028 * (level - 1));

/**
 * Health of ordinary enemies at `level` relative to level 1, elites among them. By level 25 it is nearly four times what a plain
 * weapon keeps up with, and it stays there: what a hero adds in bonuses, talents and better weapons has to have something to go into.
 * The rest of that is the old hands among them (below).
 */
export const enemyHealthScale = (level) => {
  const l = Math.min(24, level - 1);
  return plainPace(level) * (1 + 0.07 * l + 0.002 * l * l);
};

/** How many of the ordinary enemies the horde sends at `level` are old hands (TUNING.oldHand): none at the first level, nearly half from 24 on. */
export const oldHandShare = (level) => Math.min(0.45, 0.02 * (level - 1));

/** The same for whatever takes long enough as it is: brutes, champions, bosses, graves and barrels. */
export const bigHealthScale = (level) => plainPace(level) * (1 + 0.03 * (level - 1));

/**
 * Enemy damage at `level`, as times the numbers in data/enemies.js. This is how dangerous the whole game is: the 1.5 sets the first missions,
 * the 0.26 the rest of the first realm and the second, and the 0.048 everything after them. It is set by the owner's own measure: a hero with everything on has it
 * about as hard as one with only a primary and no talents used to (docs/decisions-tradeoffs.md, 1). It climbs steeply at first and levels off, as heroes do:
 * by the end of the first realm they have something in every slot and are hit little more than half as often.
 * Enemies of a harder tier hit harder by their levels, and by `hits` on top (data/tiers.js).
 */
export const enemyDamageScale = (level) => 1.5 + 0.26 * (level - 1) + 0.048 * (level - 1) ** 2;

/** Gold and XP value of an enemy at `level` relative to level 1. */
export const rewardScale = (level) => 1 + 0.15 * (level - 1);
