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
/** Scale saturation: 1 leaves it, 0 makes it grey. */
export const sat = (h, k) => { const p = rgb(h); const g = 0.3 * p[0] + 0.59 * p[1] + 0.11 * p[2]; return hex(p.map((v) => g + (v - g) * k)); };
export const lum = (c) => {
  const [r, g, b] = rgb(c).map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a, b) => { const la = lum(a); const lb = lum(b); return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05); };
