// Rolling lists: how things that must arrive ride on a latest-state-wins link.
// The sender numbers each entry and repeats recent entries in every state it publishes.
// The receiver applies every sequence number once, however many states it gets or misses.

/** Those of which nothing may be lost: what is paid for, what does damage to the horde, what is given. The rest is old news soon. */
export const MUST_ARRIVE = Object.freeze(['deaths', 'boons', 'escapes', 'reports', 'gifts']);

/**
 * Sender half. `list` is the array to put in the published state.
 * @param {number} span seconds an entry stays in the list
 */
export function createRollingList(span) {
  const list = [];
  const times = [];
  let seq = 0;
  return {
    list,
    /** Number `entry`, add it, and return it. */
    push(entry, now) {
      entry.seq = ++seq;
      list.push(entry);
      times.push(now);
      return entry;
    },
    /** Drop entries older than the span. Call once per step. */
    prune(now) {
      let n = 0;
      while (n < times.length && now - times[n] > span) n++;
      if (n > 0) {
        list.splice(0, n);
        times.splice(0, n);
      }
    },
    /** Sequence number of the newest entry ever pushed. */
    get seq() { return seq; },
  };
}

/** Receiver half: `read(list, fn)` calls fn once for every entry not seen before, in order. `last`: what somebody else has read already. */
export function createRollingReader(last = 0) {
  return {
    read(list, fn) {
      if (!list) return;
      for (let i = 0; i < list.length; i++) {
        const entry = list[i];
        if (entry.seq > last) {
          last = entry.seq;
          fn(entry);
        }
      }
    },
    /** Highest sequence number applied so far. */
    get last() { return last; },
  };
}
