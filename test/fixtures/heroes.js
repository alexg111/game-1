// Heroes for tests that play whole missions late in the game.
import { SLOT } from '../../src/shared/contracts.js';
import { createRng } from '../../src/shared/rng.js';
import { generateItem } from '../../src/game/items.js';
import { computeHeroStats } from '../../src/game/stats.js';

/** In rare gear of their own level: nobody gets that far in a starter weapon and nothing else. */
export function dressed(classId, level) {
  const rng = createRng(level);
  const stash = Object.values(SLOT).map((slot) => ({ ...generateItem({ ilvl: level, classId, rng, slot, rarity: 2 }), uid: slot }));
  return computeHeroStats({ classId, level, xp: 0, talents: {}, equipped: Object.fromEntries(stash.map((i) => [i.uid, i.uid])) }, { stash });
}
