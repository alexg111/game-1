// Seeded random numbers. The headless core never uses Math.random.

/** 32-bit string or number hash (FNV-1a over the decimal/string form). */
export function hash32(...parts) {
  let h = 0x811c9dc5;
  for (const part of parts) {
    const s = String(part);
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    h ^= 0x2c; // separator between parts
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * mulberry32 generator with a few helpers.
 * @param {number} seed
 */
export function createRng(seed) {
  let a = (seed >>> 0) || 0x9e3779b9;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    /** float in [0, 1) */
    next,
    /** float in [min, max) */
    range: (min, max) => min + (max - min) * next(),
    /** integer in [min, max] */
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    /** true with probability p */
    chance: (p) => next() < p,
    /** one element of a non-empty array */
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    /** key of a {key: weight} table */
    weighted: (table) => {
      let total = 0;
      for (const k in table) total += table[k];
      let roll = next() * total;
      let last = null;
      for (const k in table) {
        last = k;
        roll -= table[k];
        if (roll < 0) return k;
      }
      return last;
    },
    /** state, for saving and restoring */
    get state() { return a; },
    set state(v) { a = v >>> 0; },
  };
}
