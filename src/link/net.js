// The link over a network: a hub like the loopback's (loopback.js), whose endpoints the two sides use without knowing the
// difference, except that some of the peers are on other people's devices. Those on this device hear each other through a
// loopback, every tick. What they publish goes out fifteen times a second, all of it in one message, because a relay counts
// messages. What carries the messages is not this file's business: it hands texts to `send`, and is given them in `receive`.

import { HORDE_PEER } from '../shared/contracts.js';
import { createLoopbackHub } from './loopback.js';
import { pack, unpack } from './pack.js';

const EPS = 1e-9;
const MOST_KEPT = 2000;

/** Put into a new state what was in the lists of the one before it, which nobody has read, and is not in them any more. */
function keep(names, unread, state) {
  if (unread.by !== state.by) return; // another horde side, which numbers its own from one
  for (const name of names) {
    const [old, now] = [unread[name], state[name]];
    if (!Array.isArray(old) || !Array.isArray(now)) continue;
    const from = now.length > 0 ? now[0].seq : Infinity;
    state[name] = [...old.filter((entry) => entry.seq < from), ...now].slice(-MOST_KEPT);
  }
}

/**
 * @param {Object} options
 * @param {(text: string) => void} options.send     to every other device
 * @param {number} [options.rateHz]                 messages a second
 * @param {number} [options.quietAfter]             seconds without news after which a peer is taken to have gone
 * @param {string[]} [options.mustArrive]           names of rolling lists (sim/rolling.js) of which nothing may be lost, not even when this device stalls for longer than they repeat themselves
 * @param {(from: string) => boolean} [options.runsHorde]  whether the horde is to be believed when it comes from this device: only one runs it
 */
export function createNetHub({ send, rateHz = 15, quietAfter = 3, mustArrive = [], runsHorde = () => true }) {
  const near = createLoopbackHub();
  const here = new Map(); // peer id -> { inbox, state }, on this device
  const far = new Map(); // peer id -> { from, at, state, seq, read }, on others
  let now = 0;
  let seq = 0;
  let credit = 1;

  function forget(id) {
    far.delete(id);
    for (const { inbox } of here.values()) inbox.delete(id);
  }

  return {
    /** @returns {import('./loopback.js').LinkEndpoint} */
    join(id) {
      const endpoint = near.join(id);
      forget(id); // whoever had this part before, it is played here now
      const peer = { inbox: endpoint.peers(), state: null };
      here.set(id, peer);
      for (const [other, { state, seq: n, at }] of far) peer.inbox.set(other, { state, seq: n, age: now - at });
      return {
        id,
        publish(state) { peer.state = state; endpoint.publish(state); },
        peers: endpoint.peers,
        leave() { here.delete(id); endpoint.leave(); },
      };
    },

    /** A message from another device. What makes no sense is dropped: the next one is a moment away. */
    receive(from, text) {
      let states;
      try { states = unpack(text); } catch { return; }
      if (states === null || typeof states !== 'object') return;
      for (const [id, state] of Object.entries(states)) {
        if (here.has(id) || state === null || typeof state !== 'object' || (id === HORDE_PEER && !runsHorde(from))) continue;
        const before = far.get(id);
        if (before && !before.read) keep(mustArrive, before.state, state);
        far.set(id, { from, at: now, state, seq: ++seq, read: false });
        for (const { inbox } of here.values()) inbox.set(id, { state, seq, age: 0 });
      }
    },

    /** Has anything come from that device lately? */
    hears: (from) => [...far.values()].some((peer) => peer.from === from),

    /** That device has left, and everybody on it. */
    drop(from) {
      for (const [id, peer] of far) if (peer.from === from) forget(id);
    },

    step(dt) {
      now += dt;
      near.step(dt);
      for (const [id, peer] of far) {
        peer.read = true; // both sides look once a tick, before this
        if (now - peer.at > quietAfter) forget(id);
      }
      credit = Math.min(1, credit + dt * rateHz);
      const news = [...here].filter(([, peer]) => peer.state !== null);
      if (credit < 1 - EPS || news.length === 0) return;
      credit -= 1;
      send(pack(Object.fromEntries(news.map(([id, peer]) => [id, peer.state]))));
      for (const [, peer] of news) peer.state = null;
    },
  };
}
