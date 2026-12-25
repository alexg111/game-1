// A session: one horde side, one hero side per player, and the link between them. This is what main.js and
// the tests drive. Solo play is a session with one hero and the default link.

import { DT, HORDE_PEER } from '../shared/contracts.js';
import { hash32 } from '../shared/rng.js';
import { createLoopbackHub } from '../link/loopback.js';
import { createHeroSide } from './hero-side.js';
import { createHordeSide } from './horde-side.js';
import { defaultDropRoller } from './drops.js';
import { testHeroStats } from './test-stats.js';

export { defaultDropRoller, testHeroStats };

/**
 * Create a session.
 * @param {Object} options
 * @param {import('../shared/contracts.js').MissionDef} options.mission
 * @param {{id:string, stats:import('../shared/contracts.js').HeroStats}[]} options.heroes
 * @param {{rateHz?:number, delayMs?:number, jitterMs?:number, loss?:number}} [options.link]  default: 60 Hz, no delay, no loss
 * @param {import('../shared/contracts.js').DropRoller} [options.dropRoller]  default: gold, XP and food only
 * @param {number} [options.seed]
 * @returns {{step: (inputsById: Object<string, import('../shared/contracts.js').HeroInput>, dt?: number) => void,
 *   hero: (id: string) => ReturnType<typeof createHeroSide>|undefined,
 *   horde: ReturnType<typeof createHordeSide>, hub: ReturnType<typeof createLoopbackHub>, heroIds: string[]}}
 */
export function createSession({ mission, heroes, link = {}, dropRoller = defaultDropRoller, seed = 1 }) {
  const hub = createLoopbackHub({ ...link, seed: hash32(seed, 'hub') });
  const horde = createHordeSide({ mission, endpoint: hub.join(HORDE_PEER), seed });
  const sides = new Map();
  for (const h of heroes) {
    sides.set(h.id, createHeroSide({ heroId: h.id, stats: h.stats, mission, endpoint: hub.join(h.id), dropRoller, seed }));
  }
  return {
    /** Advance everything one tick. A hero with no input in the map presses nothing. */
    step(inputsById, dt = DT) {
      for (const [id, side] of sides) side.step(inputsById ? inputsById[id] : undefined, dt);
      horde.step(dt);
      hub.step(dt);
    },
    hero: (id) => sides.get(id),
    horde,
    hub,
    heroIds: heroes.map((h) => h.id),
  };
}
