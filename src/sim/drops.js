// The default DropRoller: gold, XP and food only, so the simulation runs without src/game.
// The game task supplies the real one (gear, charges, rarity) with the same signature.

import { createRng } from '../shared/rng.js';
import { rewardScale } from '../shared/scaling.js';
import { TUNING } from '../data/tuning.js';
import { ENEMIES, SPAWNER } from '../data/enemies.js';

const ELITE_REWARD = 3; // an elite is worth three times the gold and XP

/**
 * What one hero gets from one death.
 * @type {import('../shared/contracts.js').DropRoller}
 */
export function defaultDropRoller(death, ctx) {
  const drops = { gold: 0, xp: 0, food: false, charge: false, items: [] };
  if (!death.rewarded) return drops;
  const def = death.type === 'spawner' ? SPAWNER : ENEMIES[death.type];
  if (!def) return drops;
  const rng = createRng(ctx.seed);
  const worth = rewardScale(death.level) * (1 + TUNING.fervor.goldXpPerStep * ctx.fervorStep) * (death.elite ? ELITE_REWARD : 1) * (death.worth ?? 1);
  drops.gold = Math.round(def.gold * worth * ctx.goldFind * rng.range(0.8, 1.2));
  drops.xp = Math.round(def.xp * worth * ctx.xpGain);
  drops.food = rng.next() < TUNING.food.dropChance * ctx.foodFind * (death.worth ?? 1);
  return drops;
}
