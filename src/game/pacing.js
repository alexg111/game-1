// Pacing: the two numbers the levelling curve and every price are built on.
//
// Both describe one thing: what a first, level-1 mission pays through game/drops.js. They were measured on
// `barrowfields-1` with a bot playing a new Fletcher (32 runs): about 115 kills at an average Fervor step of
// 4.2, which the drop roller turns into roughly 2,100 XP and 2,000 gold (about 1,800 of it picked up).
// If missions come to pay more or less (read MissionResult.xp and MissionResult.gold off a few runs), change
// these two numbers: the XP curve, sale values, the merchant's prices, the talent reset and the starting
// purse all follow. test/game-pacing.test.js says what should then still hold.

/** XP a first level-1 mission is expected to pay. Two levels cost 135% of it. */
export const FIRST_MISSION_XP = 2000;

/** Gold a first level-1 mission is expected to pay. */
export const FIRST_MISSION_GOLD = 1850;

/** Gold the camp pays for a common level-1 item: 10. */
export const SELL_BASE = Math.max(1, Math.round(FIRST_MISSION_GOLD / 187.5));

/** The merchant charges this many times the sale value: 300 for a fine level-1 item, about a sixth of a mission. */
export const PRICE_MULT = 10;

/** Gold per talent point reset at level 1: 49, under 3% of a mission a point. It grows with level like rewards. */
export const RESPEC_GOLD_PER_POINT = Math.max(1, Math.round(FIRST_MISSION_GOLD / 37.5));

/** Gold in a new save: 300 (a sixth of a mission, to the nearest 50), enough for one fine item from the merchant. */
export const STARTING_GOLD = Math.round(FIRST_MISSION_GOLD / 6 / 50) * 50;
