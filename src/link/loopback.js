// The link, as an in-memory loopback. Each endpoint publishes one plain state object; every other endpoint
// sees the newest copy that has been delivered. States may be rate limited, late, reordered or lost, exactly
// as a network would treat them, but everything is driven by hub.step(dt) and a seeded generator.

import { createRng, hash32 } from '../shared/rng.js';

const EPS = 1e-9;

/** Deep copy of a JSON-able value (plain objects, arrays, numbers, strings, booleans, null). */
export function cloneState(value) {
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    const out = new Array(value.length);
    for (let i = 0; i < value.length; i++) {
      const item = value[i];
      out[i] = item !== null && typeof item === 'object' ? cloneState(item) : item;
    }
    return out;
  }
  const out = { ...value }; // a flat copy first: by far the quickest way to copy the many small records in a state
  for (const key in out) {
    const item = out[key];
    if (item !== null && typeof item === 'object') out[key] = cloneState(item);
  }
  return out;
}

/**
 * @typedef {Object} LinkEndpoint
 * @property {string} id
 * @property {(state: Object) => void} publish  may be called every tick; at most rateHz states a second are sent, always the newest
 * @property {() => Map<string, {state: Object, seq: number, age: number}>} peers  newest delivered state of every other peer; `age` is seconds since it was delivered
 * @property {() => void} leave
 */

/**
 * Create a loopback hub.
 * @param {Object} [options]
 * @param {number} [options.rateHz=60]   states sent per second, per endpoint
 * @param {number} [options.delayMs=0]   added to every delivery
 * @param {number} [options.jitterMs=0]  up to this much more, per delivery (can reorder states in flight)
 * @param {number} [options.loss=0]      chance 0..1 that one delivery is dropped
 * @param {number} [options.seed=1]
 * @returns {{join: (id: string) => LinkEndpoint, step: (dt: number) => void, readonly now: number}}
 */
export function createLoopbackHub({ rateHz = 60, delayMs = 0, jitterMs = 0, loss = 0, seed = 1 } = {}) {
  const rng = createRng(hash32(seed, 'link'));
  const endpoints = new Map(); // id -> record, in join order
  let inFlight = []; // { at, from, to, seq, state }
  let now = 0;

  function join(id) {
    if (endpoints.has(id)) throw new Error(`link: peer "${id}" has already joined`);
    const record = { id, pending: null, hasPending: false, credit: 1, seq: 0, inbox: new Map() };
    endpoints.set(id, record);
    return {
      id,
      publish(state) {
        record.pending = state;
        record.hasPending = true;
      },
      peers: () => record.inbox,
      leave() {
        if (endpoints.get(id) !== record) return;
        endpoints.delete(id);
        for (const other of endpoints.values()) other.inbox.delete(id);
        inFlight = inFlight.filter((m) => m.from !== id && m.to !== id);
      },
    };
  }

  function send(record) {
    record.seq += 1;
    for (const other of endpoints.values()) {
      if (other === record) continue;
      if (loss > 0 && rng.next() < loss) continue;
      const late = delayMs + (jitterMs > 0 ? rng.next() * jitterMs : 0);
      inFlight.push({ at: now + late / 1000, from: record.id, to: other.id, seq: record.seq, state: cloneState(record.pending) });
    }
    record.hasPending = false;
    record.pending = null;
  }

  function step(dt) {
    now += dt;
    for (const record of endpoints.values()) {
      for (const entry of record.inbox.values()) entry.age += dt;
      record.credit = Math.min(1, record.credit + dt * rateHz);
      if (record.hasPending && record.credit >= 1 - EPS) {
        record.credit -= 1;
        send(record);
      }
    }
    if (inFlight.length === 0) return;
    let kept = 0;
    for (let i = 0; i < inFlight.length; i++) {
      const message = inFlight[i];
      if (message.at > now + EPS) {
        inFlight[kept++] = message;
        continue;
      }
      const target = endpoints.get(message.to);
      if (!target) continue;
      const have = target.inbox.get(message.from);
      if (have && have.seq >= message.seq) continue; // overtaken in flight: latest state wins
      target.inbox.set(message.from, { state: message.state, seq: message.seq, age: 0 });
    }
    inFlight.length = kept;
  }

  return { join, step, get now() { return now; } };
}
