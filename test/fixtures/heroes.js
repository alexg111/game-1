// Heroes for tests that play whole missions late in the game.
import { SLOT } from '../../src/shared/contracts.js';
import { TALENT_TREES } from '../../src/data/talents.js';
import { createRng } from '../../src/shared/rng.js';
import { generateItem } from '../../src/game/items.js';
import { computeHeroStats } from '../../src/game/stats.js';

/** In rare gear of their own level: nobody gets that far in a starter weapon and nothing else. */
export function dressed(classId, level, { rarity = 2, talents = {} } = {}) {
  const rng = createRng(level);
  const stash = Object.values(SLOT).map((slot) => ({ ...generateItem({ ilvl: level, classId, rng, slot, rarity }), uid: slot }));
  return computeHeroStats({ classId, level, xp: 0, talents, equipped: Object.fromEntries(stash.map((i) => [i.uid, i.uid])) }, { stash });
}

/** In epics (or the rarity given), with every talent point spent, one branch after the other: whoever goes to a harder tier late in the game has both. */
export function finished(classId, level, rarity = 3) {
  const talents = {};
  let points = level - 1;
  for (const talent of TALENT_TREES[classId].flatMap((branch) => branch.talents)) {
    talents[talent.id] = Math.min(points, talent.maxRank);
    points -= talents[talent.id];
  }
  return dressed(classId, level, { rarity, talents });
}
