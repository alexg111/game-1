// The link over a network: a hub like the loopback's (loopback.js), whose endpoints the two sides use without knowing the
// difference, except that some of the peers are on other people's devices. Those on this device hear each other through a
// loopback, every tick. What they publish goes out fifteen times a second, all of it in one message, because a relay counts
// messages. What carries the messages is not this file's business: it hands texts to `send`, and is given them in `receive`.
// A line brings them unevenly, and things would move in fits and starts. So each says when it was sent, by its sender's clock,
// and they are let out as far apart as they were sent: behind by as much as the latest of late.

import { HORDE_PEER } from '../shared/contracts.js';
import { createLoopbackHub } from './loopback.js';
import { pack, unpack } from './pack.js';

const EPS = 1e-9;
const MOST_KEPT = 2000;
const CLOCK = '@'; // in a message, beside the peers: when it was sent, in whole ms, which pack leaves as they are
const HAIR = 0.002; // seconds: what is lost in the rounding is not to cost a tick
const MEMORY = 2; // seconds for which a late message is remembered
const PATIENCE = 0.15; // seconds: nobody waits longer than this for the sake of evenness
const MOST_WAITING = 8; // messages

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
  const far = new Map(); // peer id -> { from, at, state, seq, read, gone }, on others
  const lines = new Map(); // device -> { waiting: [{ sent, states }], took: [{ at, by }] }: what has come from it and is not out yet, and how long the last ones took
  let now = 0;
  let seq = 0;
  let credit = 1;

  function forget(id) {
    far.delete(id);
    for (const { inbox } of here.values()) inbox.delete(id);
  }

  /** A message is out: its states are what there is to see of its peers. */
  function show(from, states) {
    for (const [id, state] of Object.entries(states)) {
      if (here.has(id)) continue;
      const before = far.get(id);
      if (before && !before.read) keep(mustArrive, before.state, state);
      far.set(id, { from, at: now, state, seq: ++seq, read: false });
      for (const { inbox } of here.values()) inbox.set(id, { state, seq, age: 0 });
    }
  }

  /** How long after it was sent a message from this line is let out (the difference between the two clocks is in there as well). */
  function pace({ took }) {
    const by = took.map((t) => t.by);
    return Math.min(Math.max(...by), Math.min(...by) + PATIENCE);
  }

  function letOut(from, all = false) {
    const line = lines.get(from);
    const wait = all ? -Infinity : pace(line);
    while (line.waiting.length > 0 && line.waiting[0].sent + wait <= now + HAIR) show(from, line.waiting.shift().states);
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
      const sent = (Number(states[CLOCK]) || 0) / 1000;
      for (const [id, state] of Object.entries(states)) if (state === null || typeof state !== 'object' || (id === HORDE_PEER && !runsHorde(from))) delete states[id];
      if (!lines.has(from)) lines.set(from, { waiting: [], took: [] });
      const { waiting, took } = lines.get(from);
      took.push({ at: now, by: now - sent });
      while (now - took[0].at > MEMORY) took.shift();
      waiting.push({ sent, states });
      if (waiting.length > MOST_WAITING) { // this device is doing nothing just now: the oldest goes into the next
        const { states: old } = waiting.shift();
        for (const id in old) if (waiting[0].states[id]) keep(mustArrive, old[id], waiting[0].states[id]); else waiting[0].states[id] = old[id];
      }
      letOut(from);
    },

    /** Let out whatever is waiting: from here on it is not to be measured by the same clock, or not to be believed. */
    flush() { for (const from of lines.keys()) letOut(from, true); },

    /** Has anything come from that device lately? */
    hears: (from) => lines.has(from) && [...far.values()].some((peer) => peer.from === from),

    /** That device has left, and everybody on it: once the last they said has been read. */
    drop(from) {
      if (!lines.has(from)) return;
      letOut(from, true);
      lines.delete(from);
      for (const peer of far.values()) if (peer.from === from) peer.gone = true;
    },

    step(dt) {
      now += dt;
      near.step(dt);
      for (const [id, peer] of far) {
        peer.read = true; // both sides look once a tick, before this
        if (peer.gone || now - peer.at > quietAfter) forget(id);
      }
      for (const from of lines.keys()) letOut(from);
      credit = Math.min(1, credit + dt * rateHz);
      const news = [...here].filter(([, peer]) => peer.state !== null);
      if (credit < 1 - EPS || news.length === 0) return;
      credit -= 1;
      send(pack({ [CLOCK]: Math.round(now * 1000), ...Object.fromEntries(news.map(([id, peer]) => [id, peer.state])) }));
      for (const [, peer] of news) peer.state = null;
    },
  };
}
