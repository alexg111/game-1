// Helpers for co-op tests and tools: a party, each on a device of their own, on a line between them. Nothing here is used by the
// game itself, whose line is in src/party.

import { DT, TICK_HZ } from '../shared/contracts.js';
import { createNetHub } from '../link/net.js';
import { createWire } from '../link/wire.js';
import { createPartySession } from './party.js';
import { flatMission, makeInput } from './testkit.js';

/**
 * @param {Object} options
 * @param {{id:string, stats:Object}[]} options.heroes  the first one's device runs the horde to begin with
 * @param {import('../shared/contracts.js').MissionDef} [options.mission]
 * @param {Object} [options.wire]    delay, jitter and loss: see link/wire.js
 * @param {number} [options.seed]
 * @param {boolean} [options.quiet]  stops the director and the graves, so that only what a test puts there is there
 */
export function createCrew({ heroes, mission = flatMission(), wire: line = {}, seed = 7, quiet = false, dropRoller }) {
  const wire = createWire({ seed, ...line });
  const crew = {
    wire,
    mission,
    clients: [],
    host: heroes[0].id,
    ticks: 0,
    client: (id) => crew.clients.find((c) => c.id === id),
    /** The horde side, wherever it is run just now. */
    get horde() { return crew.client(crew.host).session.horde; },
    /** Somebody sets off, or turns up in the middle of it. */
    join({ id, stats }) {
      const hub = createNetHub({ send: (text) => wire.send(id, text), runsHorde: (from) => from === crew.host });
      wire.connect(id, (from, text) => hub.receive(from, text));
      const client = { id, stats, hub, events: [], view: null, session: null, side: null, ctx: null };
      crew.clients.push(client);
      return client;
    },
    /** Their device is painted and ready: the hero stands there. */
    start(client) {
      client.session = createPartySession({ mission, seed, hero: { id: client.id, stats: client.stats }, hub: client.hub, dropRoller });
      client.side = client.session.hero(client.id);
      client.ctx = client.side.debug;
      client.view = client.side.view();
      client.session.runHorde(client.id === crew.host);
      return client;
    },
    /** Gone, without a word. Whoever is left hears of it, and if they ran the horde, `to` does now. */
    leave(id, to) {
      crew.clients = crew.clients.filter((c) => c.id !== id);
      wire.disconnect(id);
      for (const c of crew.clients) c.hub.drop(id);
      if (crew.host === id) crew.host = to || crew.clients[0].id;
    },
    /** One tick for everybody. `inputs`: by hero id, or a function of a client that returns one. */
    step(inputs, n = 1) {
      for (let i = 0; i < n; i++) {
        for (const c of crew.clients) {
          if (!c.session) { c.hub.step(DT); continue; }
          c.session.runHorde(c.id === crew.host);
          if (quiet && c.session.horde) c.session.horde.setSpawning(false);
          const h = c.ctx.hero;
          const input = (typeof inputs === 'function' ? inputs(c) : inputs && inputs[c.id]) || makeInput({ aimX: h.x + 100 * h.facing, aimY: h.y - 34 });
          c.session.step({ [c.id]: input }, DT);
          c.view = c.side.view();
          c.events.push(...c.view.events);
        }
        wire.step(DT);
        crew.ticks += 1;
      }
      return crew;
    },
    run: (seconds, inputs) => crew.step(inputs, Math.round(seconds * TICK_HZ)),
  };
  for (const hero of heroes) crew.start(crew.join(hero));
  return crew;
}
