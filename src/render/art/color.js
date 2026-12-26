// Colour helpers: hex in, css out.

export const rgb = (hex) => {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
};
export const hex = (c) => `#${c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;
export const mix = (a, b, t) => { const p = rgb(a); const q = rgb(b); return hex(p.map((v, i) => v + (q[i] - v) * t)); };
export const mul = (a, b) => { const p = rgb(a); const q = rgb(b); return hex(p.map((v, i) => (v * q[i]) / 255)); };
export const rgba = (h, a) => { const [r, g, b] = rgb(h); return `rgba(${r},${g},${b},${Math.round(a * 1000) / 1000})`; };
export const lighten = (h, t) => mix(h, '#ffffff', t);
export const darken = (h, t) => mix(h, '#000000', t);
