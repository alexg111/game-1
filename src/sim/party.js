// One player's end of a mission that several play, each on a device of their own: their hero side, and the horde side as well on
// whichever device runs it just now. Driven like a session (session.js). Which device that is, is not decided here.

import { DT, HORDE_PEER } from '../shared/contracts.js';
import { isTower } from '../shared/view.js';
import { createHeroSide } from './hero-side.js';
import { createHordeSide } from './horde-side.js';
import { defaultDropRoller } from './drops.js';

/** Where a newcomer turns up: with whoever has got furthest, one who is still up if there is one. Null for the start, with nobody there. */
function besideOthers(mission, peers) {
  const further = isTower(mission) ? (a, b) => a.y - b.y : (a, b) => b.x - a.x;
  const [first] = [...peers].filter(([id]) => id !== HORDE_PEER).map(([, { state }]) => state).sort((a, b) => a.down - b.down || further(a, b));
  return first ? { x: first.x, y: first.y } : null;
}

/**
 * @param {Object} options
 * @param {import('../shared/contracts.js').MissionDef} options.mission
 * @param {{id:string, stats:import('../shared/contracts.js').HeroStats}} options.hero  the id has to be new every time somebody joins, the same player included: reports are numbered from one
 * @param {ReturnType<import('../link/net.js').createNetHub>} options.hub
 * @param {import('../shared/contracts.js').DropRoller} [options.dropRoller]
 * @param {number} [options.seed]  the same for everybody
 */
export function createPartySession({ mission, hero, hub, dropRoller = defaultDropRoller, seed = 1 }) {
  const endpoint = hub.join(hero.id);
  const side = createHeroSide({ heroId: hero.id, stats: hero.stats, mission, endpoint, dropRoller, seed, party: true, at: besideOthers(mission, endpoint.peers()) });
  let horde = null;
  let hordeEnd = null;
  let takes = 0;
  return {
    /** Run the horde on this device, or leave it to another. It carries on from the newest this device has heard of it. */
    runHorde(on) {
      if (on === (horde !== null)) return;
      if (!on) {
        hordeEnd.leave();
        horde = null;
        return;
      }
      hordeEnd = hub.join(HORDE_PEER);
      horde = createHordeSide({ mission, endpoint: hordeEnd, seed, from: side.horde(), by: `${hero.id}/${++takes}` });
    },
    /** Advance this device one tick. */
    step(inputsById, dt = DT) {
      side.step(inputsById ? inputsById[hero.id] : undefined, dt);
      if (horde) horde.step(dt);
      hub.step(dt);
    },
    hero: (id) => (id === hero.id ? side : undefined),
    get horde() { return horde; },
    heroIds: [hero.id],
  };
}
