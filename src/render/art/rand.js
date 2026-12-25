// Seeded randomness and noise. The same seed always gives the same picture.

/** A small seeded generator (mulberry32). */
export function rng(seed) {
  let a = seed >>> 0;
  const f = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.range = (lo, hi) => lo + (hi - lo) * f();
  f.pick = (list) => list[Math.floor(f() * list.length)];
  f.sign = () => (f() < 0.5 ? -1 : 1);
  return f;
}

/** A hash of two integers and a seed, 0..1. */
export function hash(ix, iy, seed = 0) {
  let n = (Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

const mod = (a, n) => ((a % n) + n) % n;

/**
 * Smooth value noise, 0..1. `wx`, `wy`: the period in lattice cells along each axis, for textures that must
 * tile (0: none).
 */
export function vnoise(x, y, seed = 0, wx = 0, wy = wx) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const X0 = wx ? mod(xi, wx) : xi;
  const X1 = wx ? mod(xi + 1, wx) : xi + 1;
  const Y0 = wy ? mod(yi, wy) : yi;
  const Y1 = wy ? mod(yi + 1, wy) : yi + 1;
  const a = hash(X0, Y0, seed);
  const b = hash(X1, Y0, seed);
  const c = hash(X0, Y1, seed);
  const d = hash(X1, Y1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** Fractal noise: octaves of value noise, 0..1. */
export function fbm(x, y, seed = 0, octaves = 4, wx = 0, wy = wx, gain = 0.5) {
  let sum = 0;
  let amp = 1;
  let norm = 0;
  let f = 1;
  for (let o = 0; o < octaves; o++) {
    sum += amp * vnoise(x * f, y * f, seed + o * 17, wx * f, wy * f);
    norm += amp;
    amp *= gain;
    f *= 2;
  }
  return sum / norm;
}

export const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
