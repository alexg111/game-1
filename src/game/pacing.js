// Pacing: the two numbers the levelling curve and every price are built on.
//
// Both describe one thing: what a first, level-1 mission pays through game/drops.js. The brief's mission is
// ten minutes and about 300 kills with a little Fervor, which comes to roughly 1,700 XP and 1,500 gold.
// If real missions pay more or less (read MissionResult.xp and MissionResult.gold off a few runs), change
// these two numbers: the XP curve, sale values, the merchant's prices, the talent reset and the starting
// purse all follow. test/game-pacing.test.js says what should then still hold.

/** XP a first level-1 mission is expected to pay. Two levels cost 95% of it. */
export const FIRST_MISSION_XP = 1700;

/** Gold a first level-1 mission is expected to pay. */
export const FIRST_MISSION_GOLD = 1500;

/** Gold the camp pays for a common level-1 item: 8. A mission's unwanted drops sell for about a sixth of its gold. */
export const SELL_BASE = Math.max(1, Math.round(FIRST_MISSION_GOLD / 187.5));

/** The merchant charges this many times the sale value: 240 for a fine level-1 item, a sixth of a mission. */
export const PRICE_MULT = 10;

/** Gold per talent point reset at level 1: 40, under 3% of a mission a point. It grows with level like rewards. */
export const RESPEC_GOLD_PER_POINT = Math.max(1, Math.round(FIRST_MISSION_GOLD / 37.5));

/** Gold in a new save: 250, enough for one fine item from the merchant. */
export const STARTING_GOLD = Math.round(FIRST_MISSION_GOLD / 6);
