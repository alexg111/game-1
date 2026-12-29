// Drops: what one hero gets from one death, and the chest at the end of a mission.
// The roller keeps no state. Everything comes from the seed in the context, which is unique per death and
// hero, so every hero has their own drops and any drop can be rolled again and come out the same.
// What a kind of enemy is worth is not written here: it is read from data/enemies.js, the one place it lives.

import { ENEMY } from '../shared/contracts.js';
import { createRng, hash32 } from '../shared/rng.js';
import { rewardScale } from '../shared/scaling.js';
import { ENEMIES, SPAWNER } from '../data/enemies.js';
import { tierOf } from '../data/tiers.js';
import { TUNING } from '../data/tuning.js';
import { clampLevel } from './modifiers.js';
import { generateItem, rollRarity } from './items.js';

/** An elite is worth three times the gold and XP. */
export const ELITE_REWARD_MULT = 3;
/** A champion, the target of a 'slay' encounter, is worth five times. One that is also an elite is worth both: 15 times. */
export const CHAMPION_REWARD_MULT = 5;
/** Each Fervor step adds this share of gold and XP (0.25). Fervor and food are tuned in data/tuning.js. */
export const FERVOR_REWARD_STEP = TUNING.fervor.goldXpPerStep;
/** Fervor has five steps above none. */
export const FERVOR_MAX_STEP = TUNING.fervor.steps.length - 1;
/** Chance of food from any rewarded death, before the hero's food find (0.085). */
export const FOOD_CHANCE = TUNING.food.dropChance;
/** Chance of one heavy-weapon charge: about 12 a mission of 150 kills, 3 elites and 3 spawners. */
export const CHARGE_CHANCE = Object.freeze({ common: 0.058, spawner: 0.5, elite: 1 });
/**
 * Chance of a piece of gear; a champion always has one. Whatever comes up below the tier's `least` (data/tiers.js) is not left:
 * nothing common at the first tier, nothing below rare at the others. About 7 pieces a mission, before the chest.
 */
export const GEAR_CHANCE = Object.freeze({ common: 1 / 21, spawner: 1 / 3, elite: 1 });
/** An elite's item is at least this rarity (fine). */
export const ELITE_RARITY_FLOOR = 1;
/** Chance that an elite had a key to a chest on it. */
export const KEY_CHANCE = 1 / 4;
/** A locked chest holds two items or three, and one of them is at least this rarity (rare). */
export const LOCKED_RARITY_FLOOR = 2;
/** A champion's item is at least this rarity (rare). */
export const CHAMPION_RARITY_FLOOR = 2;
/** What a boss leaves in the chest the first time it is beaten is at least this rarity (epic). */
export const BOSS_RARITY_FLOOR = 3;
/** The mission chest holds one item per star; the item for star n is at least rarity n - 1, and at least the tier's `least`. */
export const CHEST_MAX_ITEMS = 3;

const multiplier = (value) => (Number.isFinite(value) && value > 0 ? value : 1);
const amount = (value) => (Number.isFinite(value) && value > 0 ? value : 0);

/** The enemy data for a kind of death. A kind the data has not heard of yet is worth what a rusher is. */
function worthOf(type) {
  if (type === 'spawner') return SPAWNER;
  return typeof type === 'string' && Object.hasOwn(ENEMIES, type) ? ENEMIES[type] : ENEMIES[ENEMY.RUSHER];
}

/** A fraction of a coin becomes a whole coin that often, so averages stay exact. Always takes one roll. */
function roundByChance(rng, value) {
  const exact = Math.round(value * 1e6) / 1e6;
  const whole = Math.floor(exact);
  return whole + (rng.next() < exact - whole ? 1 : 0);
}

/**
 * Make the DropRoller for one hero in one mission.
 *
 * Gold and XP: the kind's worth in data/enemies.js, x3 for an elite, x5 for a champion, x rewardScale(level),
 * x (1 + 0.25 x Fervor step), x the hero's gold find or XP gain. Food 8.5% x food find. A heavy charge from 5.8%
 * of deaths, half of spawners and every elite. What one death counts for (DeathInfo.worth: more for an old hand, less for one of a swarm) goes for all of that. Gear from 1 death in 21, 1 spawner in 3, every elite (fine or
 * better) and every champion (rare or better), at the death's level, unless it is below what the tier bothers with; a key
 * from 1 elite in 4. A death that is not rewarded, and a bone pile, give nothing. A locked chest (type 'chest') gives two
 * or three items, one of them rare or better.
 * @param {Object} [options]
 * @param {number} [options.missionLevel]  used when a death carries no level of its own
 * @param {string} [options.classId]       used when the context names no class
 * @param {number} [options.tier]          the mission's: a harder one has better rarity odds (data/tiers.js)
 * @param {number} [options.itemLevel]     no item is above this level, however far above it the enemy was
 * @returns {import('../shared/contracts.js').DropRoller}
 */
export function createDropRoller({ missionLevel = 1, classId, tier = 1, itemLevel = Infinity } = {}) {
  const fallbackLevel = clampLevel(missionLevel);
  const { odds, least } = tierOf(tier);
  return function rollDrops(death, ctx) {
    const drops = { gold: 0, xp: 0, food: false, charge: false, key: false, items: [] };
    if (!death || death.rewarded === false || death.type === ENEMY.PILE) return drops;
    const hero = ctx || {};
    const seed = Number.isFinite(hero.seed) ? hero.seed >>> 0 : hash32('death', death.seq, hero.heroId);
    const rng = createRng(hash32('drops', seed));

    if (death.type === 'chest') {
      const count = 2 + (rng.chance(0.5) ? 1 : 0);
      for (let i = 0; i < count; i++) {
        drops.items.push(generateItem({
          ilvl: Math.min(clampLevel(death.level || fallbackLevel), itemLevel), classId: hero.classId || classId, rng,
          rarity: rollRarity(rng, i === 0 ? LOCKED_RARITY_FLOOR : least, odds), uid: `k${seed.toString(36)}-${i}`,
        }));
      }
      return drops;
    }

    const spawner = death.type === 'spawner';
    const elite = Boolean(death.elite) && !spawner;
    const champion = death.champion === true && !spawner;
    const level = clampLevel(death.level === undefined || death.level === null ? fallbackLevel : death.level);
    const fervor = Math.min(FERVOR_MAX_STEP, Math.max(0, Math.floor(Number(hero.fervorStep)) || 0));
    const more = multiplier(death.worth);
    const scale = rewardScale(level) * (1 + FERVOR_REWARD_STEP * fervor) * more
      * (elite ? ELITE_REWARD_MULT : 1) * (champion ? CHAMPION_REWARD_MULT : 1);

    const kindWorth = worthOf(death.type);
    const worth = champion && kindWorth.gold < ENEMIES[ENEMY.BRUTE].gold ? ENEMIES[ENEMY.BRUTE] : kindWorth; // a champion is never worth less than a brute
    drops.gold = roundByChance(rng, amount(worth.gold) * scale * multiplier(hero.goldFind));
    drops.xp = roundByChance(rng, amount(worth.xp) * scale * multiplier(hero.xpGain));
    drops.food = rng.chance(FOOD_CHANCE * multiplier(hero.foodFind) * more);

    const kind = elite ? 'elite' : spawner ? 'spawner' : 'common';
    drops.charge = rng.chance(CHARGE_CHANCE[kind] * more);
    const floor = champion ? CHAMPION_RARITY_FLOOR : elite ? ELITE_RARITY_FLOOR : 0;
    const rarity = rng.chance(champion ? 1 : GEAR_CHANCE[kind] * more) ? rollRarity(rng, floor, odds) : -1;
    if (rarity >= least) {
      drops.items.push(generateItem({ ilvl: Math.min(level, itemLevel), classId: hero.classId || classId, rng, rarity, uid: `d${seed.toString(36)}` }));
    }
    drops.key = elite && rng.chance(KEY_CHANCE); // rolled last, so that it changes nothing about the rest
    return drops;
  };
}

/**
 * The chest at the end of a completed mission: one item per star. Each star's item has a higher rarity
 * floor than the last (the tier's own, fine, rare), and a better run only adds to what a worse one would have held.
 * @param {Object} options
 * @param {number} options.stars    0 to 3
 * @param {number} options.ilvl     the level of what drops in the mission (game/tiers.js itemLevelAt)
 * @param {string} options.classId
 * @param {number} options.seed
 * @param {boolean} [options.firstBoss]  a boss has been beaten for the first time: one more item, epic or better, on top
 * @param {number} [options.tier]  the mission's: a harder one has better rarity odds
 * @returns {import('../shared/contracts.js').Item[]}
 */
export function rollMissionChest({ stars, ilvl, classId, seed, firstBoss = false, tier = 1 }) {
  const { odds, least } = tierOf(tier);
  const count = Math.min(CHEST_MAX_ITEMS, Math.max(0, Math.floor(Number(stars)) || 0));
  const chestSeed = Number.isFinite(seed) ? seed >>> 0 : 0;
  const rng = createRng(hash32('chest', chestSeed));
  const items = [];
  for (let star = 0; star < count; star++) {
    items.push(generateItem({ ilvl, classId, rng, rarity: rollRarity(rng, Math.max(star, least), odds), uid: `c${chestSeed.toString(36)}-${star + 1}` }));
  }
  if (firstBoss) {
    const own = createRng(hash32('boss', chestSeed)); // so that it does not change what the stars would have brought
    items.unshift(generateItem({ ilvl, classId, rng: own, rarity: rollRarity(own, BOSS_RARITY_FLOOR, odds), uid: `c${chestSeed.toString(36)}-0` }));
  }
  return items;
}
