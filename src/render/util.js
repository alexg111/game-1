// Tiny helpers for the renderer: tolerant field reads, easing, and an integer hash for stable per-id variety.

export { clamp } from '../shared/math.js';

/** `v` if it is a finite number, else the fallback. The renderer never trusts optional fields. */
export const num = (v, d = 0) => (typeof v === 'number' && v === v && v !== Infinity && v !== -Infinity ? v : d);
/**
 * A lookup table for keys that come from a ViewState. It has no prototype, so only its own keys find anything:
 * an id such as 'constructor' or 'toString' gets undefined, not a method of Object.
 */
export const table = (entries) => Object.freeze(Object.assign(Object.create(null), entries));
/** `v` if it is an array, else a shared empty list. */
const EMPTY = Object.freeze([]);
export const list = (v) => (Array.isArray(v) ? v : EMPTY);

export const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const frac = (v) => v - Math.floor(v);
export const easeOut = (t) => 1 - (1 - t) * (1 - t);
export const easeOutCubic = (t) => 1 - (1 - t) * (1 - t) * (1 - t);
/** Overshoots a little past 1 before settling: pops and bounces. */
export const easeOutBack = (t) => {
  const c = 1.70158;
  const u = t - 1;
  return 1 + (c + 1) * u * u * u + c * u * u;
};

/** 32-bit mix of two integers: stable pseudo-random variety from ids, cells and seeds. */
export function hash2(a, b = 0) {
  let h = (a | 0) ^ Math.imul((b | 0) + 0x9e3779b9, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return (h ^ (h >>> 15)) >>> 0;
}
/** hash2 as a float in [0, 1). */
export const rand2 = (a, b = 0) => hash2(a, b) / 4294967296;

/** A stable small integer from any id (number or string). */
export function idNum(id) {
  if (typeof id === 'number') return id | 0;
  const s = String(id);
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0;
  return h;
}

/** "1,284" */
export function commas(n) {
  const s = String(Math.round(num(n)));
  return s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** "Firepot" from "firepot", "Ballista bolt" from "ballista_bolt" or "ballistaBolt". */
export function titleFromId(id) {
  if (!id) return '';
  const words = String(id).replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').trim().toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}
