// One player's end of a mission that several play, each on a device of their own: their hero side, and the horde side as well on
// whichever device runs it just now. Driven like a session (session.js). Which device that is, is not decided here.

import { DT, HORDE_PEER } from '../shared/contracts.js';
import { isTower } from '../shared/view.js';
import { createHeroSide } from './hero-side.js';
import { createHordeSide } from './horde-side.js';
import { defaultDropRoller } from './drops.js';

const GRACE = 0.5;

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
  let runs = false;
  /** Take the horde over, or give it up. It carries on from the newest the hero side has read of it. @returns {boolean} whether it has only just come here */
  function settle() {
    if (runs === (horde !== null)) return false;
    if (runs) {
      hordeEnd = hub.join(HORDE_PEER);
      horde = createHordeSide({ mission, endpoint: hordeEnd, seed, from: side.horde(), by: `${hero.id}/${++takes}`, grace: GRACE });
    } else {
      hordeEnd.leave();
      horde = null;
    }
    return runs;
  }
  return {
    /** Run the horde on this device from here on, or leave it to another. */
    runHorde(on) {
      runs = on;
      if (!on || side.horde() === null) settle(); // otherwise in the next tick, once whatever has arrived has been read
    },
    /** Advance this device one tick. */
    step(inputsById, dt = DT) {
      side.step(inputsById ? inputsById[hero.id] : undefined, dt);
      const fresh = settle(); // it has not heard of this device's own hero yet, and if the others are down it would take the mission for lost
      if (horde && !fresh) horde.step(dt);
      hub.step(dt);
    },
    hero: (id) => (id === hero.id ? side : undefined),
    get horde() { return horde; },
    heroIds: [hero.id],
  };
}
