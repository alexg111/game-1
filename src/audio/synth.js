// Turns a recipe from sounds.js into samples, by arithmetic alone: no files, no browser, and the same on every device.
import { createRng } from '../shared/rng.js';

export const RATE = 44100; // samples a second

/**
 * One ingredient of a sound. A tone is a pure note dying away; with `q` it is hiss instead, narrowed to a band round
 * `hz` (0.5 is a wide breath, 10 is nearly a note).
 * @typedef {Object} Layer
 * @property {number|[number, number]} hz  pitch, or where it slides from and to
 * @property {number} decay      seconds until it has died away
 * @property {number} [level]    against the other layers, 1 unless given
 * @property {number} [q]
 * @property {number} [at]       seconds after the start
 * @property {number} [attack]   seconds to swell to full, 0.002 unless given
 * @property {number} [hold]     seconds it goes on at full before it starts to die away: something blown, not struck
 * @property {number} [strikes]  this many of it, scattered over `over` seconds, each off by up to `stray` in pitch
 * @property {number} [over]
 * @property {number} [stray]
 */

/** @param {{level:number, layers:Layer[]}} sound @returns {Float32Array} peaking at exactly `level` */
export function render({ level, layers }) {
  const end = Math.max(...layers.map((l) => (l.at || 0) + (l.over || 0) + (l.hold || 0) + l.decay));
  const out = new Float32Array(Math.ceil(end * RATE));
  const rng = createRng(1);
  for (const layer of layers) {
    const { strikes = 1, over = 0, stray = 0, at = 0 } = layer;
    for (let i = 0; i < strikes; i++) {
      const wait = strikes > 1 ? (over * (i + rng.next())) / strikes : 0;
      const pitch = 1 + stray * rng.range(-1, 1);
      strike(out, layer, at + wait, pitch, strikes > 1 ? rng.range(0.4, 1) : 1, rng);
    }
  }
  const peak = out.reduce((most, x) => Math.max(most, Math.abs(x)), 0);
  return out.map((x) => (x * level) / peak);
}

function strike(out, { hz, decay, level = 1, q = 0, attack = 0.002, hold = 0 }, at, pitch, force, rng) {
  const [from, to] = Array.isArray(hz) ? hz : [hz, hz];
  const start = Math.round(at * RATE);
  const held = Math.round(hold * RATE);
  const length = Math.floor(decay * RATE);
  const fall = Math.exp(-6.9 / length); // to a thousandth by the end
  let f = from * pitch;
  const slide = (to / from) ** (1 / length);
  let fade = level * force;
  let phase = 0;
  let band = 0; // the filter's two memories
  let low = 0;
  for (let i = 0; i < held + length && start + i < out.length; i++) {
    let s;
    if (q) { // a state-variable filter: hiss in, only what is near f out
      const g = Math.tan((Math.PI * f) / RATE);
      const high = (rng.range(-1, 1) - (1 / q + g) * band - low) / (1 + g / q + g * g);
      s = g * high + band;
      band = s + g * high;
      low += 2 * g * s;
      s *= 1.2 / Math.sqrt(g * q); // as strong as a tone of the same level, however narrow the band
    } else {
      phase += (2 * Math.PI * f) / RATE;
      s = Math.sin(phase);
    }
    out[start + i] += s * fade * Math.min(1, i / (attack * RATE)) * (1 - Math.max(0, i - held) / length);
    f *= slide;
    if (i >= held) fade *= fall;
  }
}
