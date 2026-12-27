// A line between devices, for tests and tools: what is sent arrives late, or not at all, but never out of order, as on a
// WebSocket. Driven by step(dt) and a seed, like everything headless. Nothing here is used by the game itself.

import { createRng, hash32 } from '../shared/rng.js';

/**
 * @param {Object} [options]
 * @param {number} [options.delayMs]   added to every message
 * @param {number} [options.jitterMs]  up to this much more; whatever comes after a late one waits behind it
 * @param {number} [options.loss]      chance 0..1 that a message is lost
 * @param {number} [options.seed]
 */
export function createWire({ delayMs = 0, jitterMs = 0, loss = 0, seed = 1 } = {}) {
  const rng = createRng(hash32(seed, 'wire'));
  const stations = new Map(); // name -> what to do with a message: (from, text) => void
  const lastAt = new Map(); // from and to -> when the newest message between them arrives
  let queue = [];
  let now = 0;
  const wire = {
    /** Messages sent so far. */
    sent: 0,
    connect(name, onText) { stations.set(name, onText); },
    /** Off the line: nothing more reaches it, or comes from it. */
    disconnect(name) {
      stations.delete(name);
      queue = queue.filter((m) => m.from !== name && m.to !== name);
    },
    /** To one station, or to every other one. */
    send(from, text, to = null) {
      if (!stations.has(from)) return;
      wire.sent += 1;
      for (const name of to === null ? stations.keys() : [to]) {
        if (name === from || (loss > 0 && rng.next() < loss)) continue;
        const lane = `${from}>${name}`;
        const at = Math.max(lastAt.get(lane) || 0, now + (delayMs + (jitterMs > 0 ? rng.next() * jitterMs : 0)) / 1000);
        lastAt.set(lane, at);
        queue.push({ at, from, to: name, text });
      }
    },
    step(dt) {
      now += dt;
      for (;;) { // whoever is told something may answer at once
        const i = queue.findIndex((m) => m.at <= now + 1e-9);
        if (i < 0) return;
        const [{ from, to, text }] = queue.splice(i, 1);
        const onText = stations.get(to);
        if (onText) onText(from, text);
      }
    },
  };
  return wire;
}
