// What the Fletcher and the Hexer hit people with, as it lies in the stash: cutlery and books. Everything else that is swung
// is an axe (items-weapons.js) or a boat hook (items-warden.js).

import { rgba, mix, darken, lighten } from './color.js';
import { MAT } from './tex.js';
import { paint, poly, ellipse, rrect, spline, strand, glow } from './paint.js';
import { FONT, grime, paperTag, rivet, rust, stave, strap, tube, wound } from './items-parts.js';

const TAU = Math.PI * 2;

/** One bread knife, point up, its grip at the foot. */
function breadKnife(c, K, seed) {
  const C = K.pal;
  const teeth = [];
  for (let y = -33; y < 8; y += 3) teeth.push([-5.6, y, 0.1], [-3.9, y + 1.5, 0.1]);
  const blade = spline([[4.4, 10, 0.1], [4.6, -30], [2.6, -37.4], [-2, -37.6], [-5.4, -34.6, 0.2], ...teeth, [-4.4, 10, 0.1]], true, 0.3);
  paint(c, K, blade, {
    col: C.iron, box: [-5.7, -37.8, 4.7, 10], kind: 'cyl', axis: 'y', tex: MAT.iron, gloss: 1, ao: 0.5, light: 1.3,
    detail: (g) => { rust(g, [-6, -38, 5, 10], 0.4, 0.15, seed); g.strokeStyle = rgba(K.light.shadowCol, 0.4); g.lineWidth = 0.6; g.beginPath(); g.moveTo(1.6, 8); g.lineTo(1.8, -28); g.stroke(); },
    over: (g) => { g.strokeStyle = 'rgba(248,250,250,0.85)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(-3.2, 9); g.lineTo(-3.5, -34); g.stroke(); },
  });
  stave(c, K, 10, 31, 9, seed === 2 ? C.woodDark : C.wood, { foot: 1.15, seed, detail: (g) => grime(g, [-6, 10, 6, 32], 0.5, 0.2, seed) });
  strap(c, K, rrect(-5, 8.6, 10, 3.6, 0.8), [-5, 8.6, 5, 12.2], { col: C.brass, rust: 0.2, gloss: 0.9 });
  for (const y of [16.6, 25]) rivet(c, K, 0, y, 1.2, C.brass);
}

/** A pair of them, and what they were working on when they were called away. */
export function breadknives(c, K) {
  const C = K.pal;
  // the heel of a loaf, behind
  c.save(); c.translate(1, 15);
  const crust = spline([[-17, 11, 0.4], [-18.6, 1], [-14, -8], [-5, -11.6], [6, -11.4], [15, -7.4], [18.8, 1.6], [17, 11, 0.4]], true, 0.6);
  paint(c, K, crust, { col: '#a9682c', box: [-18.8, -11.8, 19, 11], kind: 'ball', tex: MAT.leather, ao: 0.7, light: 1.2, detail: (g) => grime(g, [-19, -12, 19, 12], 0.4, 0.22, 3) });
  const crumb = spline([[-13.6, 9.4, 0.4], [-15, 1.4], [-11, -5.4], [-4, -8.2], [5, -8], [11.8, -4.8], [14.8, 1.8], [13.4, 9.4, 0.4]], true, 0.6);
  paint(c, K, crumb, { col: '#ecd5a2', box: [-15, -8.4, 15, 9.4], kind: 'flat', face: [-0.2, -0.4], tex: MAT.linen, ao: 0.4, cast: false, detail: (g) => { g.fillStyle = 'rgba(150,108,54,0.45)'; for (let i = 0; i < 24; i++) { g.beginPath(); g.ellipse(-12 + ((i * 7.7) % 25), -6 + ((i * 4.3) % 14), 0.6 + (i % 3) * 0.4, 0.5 + (i % 2) * 0.3, i, 0, TAU); g.fill(); } } });
  c.restore();
  c.save(); c.rotate(0.62); breadKnife(c, K, 2); c.restore();
  c.save(); c.rotate(-0.62); c.scale(-1, 1); breadKnife(c, K, 5); c.restore();
  c.fillStyle = '#c98f49';
  for (const [x, y, r] of [[-25, 29, 1.5], [-20, 31.4, 1], [24, 30.6, 1.4], [28.4, 28, 0.9], [2, 31.6, 1.2]]) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
}

/** A toasting fork as long as an arm, with the toast still on. */
export function toastingfork(c, K) {
  const C = K.pal;
  c.rotate(0.66);
  // twisted iron all the way up
  const shaft = tube(c, K, [[0, 17], [0, 0], [0, -15]], () => 3.4, C.iron, { tex: MAT.iron, gloss: 0.8, detail: (g) => { rust(g, [-3, -16, 3, 18], 0.7, 0.15, 4); g.strokeStyle = rgba(K.light.shadowCol, 0.7); g.lineWidth = 0.8; g.beginPath(); for (let y = -14; y < 17; y += 2.8) { g.moveTo(-2, y + 1.4); g.lineTo(2, y - 0.6); } g.stroke(); } });
  wound(c, K, shaft, 0.86, 0.99, 4.4, C.leather, 4);
  const prong = (pts) => tube(c, K, pts, (t) => (t > 0.86 ? 2.8 * (1 - (t - 0.86) * 5) : 2.8), C.iron, { tex: MAT.iron, gloss: 0.9, detail: (g) => rust(g, [-12, -42, 12, -12], 0.5, 0.15, 7) });
  for (const s of [-1, 1]) prong([[0, -14], [s * 7.4, -17], [s * 8.8, -24], [s * 8.4, -40]]);
  // one slice, done on this side, with a bite out of it
  c.save(); c.translate(0.4, -26); c.rotate(-0.1);
  const slice = spline([[-10.4, 9.4, 0.4], [-11, -1.4], [-13.2, -6.4], [-9.4, -10.8], [0, -11.8], [4.6, -11.2, 0.1], [5.8, -7.8], [8.6, -7.2], [9.4, -4, 0.1], [11.6, -3.4, 0.2], [10.8, 9.4, 0.4]], true, 0.6);
  paint(c, K, slice, {
    col: '#c98b41', box: [-13.3, -12, 11.8, 9.6], kind: 'soft', tex: MAT.linen, ao: 0.8, light: 1.2,
    detail: (g) => {
      g.lineWidth = 3; g.strokeStyle = 'rgba(92,48,18,0.9)'; g.stroke(slice);
      const burnt = g.createRadialGradient(-3, 1, 1, -2, 0, 12); burnt.addColorStop(0, 'rgba(62,30,12,0.75)'); burnt.addColorStop(0.6, 'rgba(110,62,24,0.4)'); burnt.addColorStop(1, 'rgba(110,62,24,0)'); g.fillStyle = burnt; g.fillRect(-14, -13, 28, 24);
      g.fillStyle = 'rgba(70,36,14,0.6)'; for (let i = 0; i < 18; i++) { g.beginPath(); g.ellipse(-10 + ((i * 6.7) % 20), -9 + ((i * 5.1) % 17), 0.7, 0.5, i, 0, TAU); g.fill(); }
    },
  });
  c.restore();
  prong([[0, -14], [0, -24], [0, -42]]);
  // the handle, scorched at the end nearest the breakfast, and its loop
  tube(c, K, [[0, 34], [-3.4, 37], [0, 40.4], [3.4, 37], [0, 34]], () => 1.5, C.brass, { tex: MAT.tin, gloss: 0.9 });
  stave(c, K, 17, 35, 7.4, C.wood, { foot: 0.86, seed: 4, detail: (g) => { const s = g.createLinearGradient(0, 17, 0, 25); s.addColorStop(0, 'rgba(26,16,10,0.85)'); s.addColorStop(1, 'rgba(26,16,10,0)'); g.fillStyle = s; g.fillRect(-5, 16, 10, 10); } });
  strap(c, K, rrect(-4.4, 15.4, 8.8, 3.4, 0.8), [-4.4, 15.4, 4.4, 18.8], { col: C.brass, rust: 0.2, gloss: 0.9 });
}

/** A book lying a little open to us: `cover` its colour, its spine to the left, `deep` its thickness. `front(g)` paints on the board, middle at (0, 0). */
function volume(c, K, { w, h, deep, cover, tex, gloss, front, back }) {
  const C = K.pal;
  const [x0, x1, y0, y1] = [-w / 2, w / 2, -h / 2, h / 2];
  const under = poly([[x0 + 2, y1 - 2], [x1, y1 - 2], [x1 + deep * 0.62, y1 + deep], [x0 + deep * 0.62 + 2, y1 + deep]]);
  // the back board, the pages and the board on top
  paint(c, K, poly([[x0 + deep * 0.6, y0 + deep], [x1 + deep * 0.72, y0 + deep], [x1 + deep * 0.72, y1 + deep * 1.12], [x0 + deep * 0.6, y1 + deep * 1.12]]), { col: darken(cover, 0.35), box: [x0, y0, x1 + deep, y1 + deep * 1.2], kind: 'flat', face: [0.3, 0.6], tex, ao: 0.4 });
  const lines = (g, across) => { g.strokeStyle = 'rgba(112,88,52,0.5)'; g.lineWidth = 0.4; g.beginPath(); for (let k = 0.06; k < 1; k += 0.09) { const dx = deep * 0.62 * k; const dy = deep * k; if (across) { g.moveTo(x0 + dx, y1 + dy - 0.6); g.lineTo(x1 + dx, y1 + dy - 0.6); } else { g.moveTo(x1 + dx, y0 + dy); g.lineTo(x1 + dx, y1 + dy); } } g.stroke(); };
  paint(c, K, poly([[x1 - 2, y0 + 2], [x1 + deep * 0.62, y0 + deep], [x1 + deep * 0.62, y1 + deep], [x1 - 2, y1]]), { col: C.paper, box: [x1 - 2, y0, x1 + deep, y1 + deep], kind: 'flat', face: [1, 0], tex: MAT.linen, ao: 0.6, detail: (g) => { lines(g, false); grime(g, [x1 - 3, y0, x1 + deep, y1 + deep], 0.35, 0.2, 2); } });
  paint(c, K, under, { col: darken(C.paper, 0.12), box: [x0, y1 - 2, x1 + deep, y1 + deep], kind: 'flat', face: [0, 1], tex: MAT.linen, ao: 0.6, detail: (g) => lines(g, true) });
  if (back) back();
  paint(c, K, rrect(x0, y0, w, h, 2), { col: cover, box: [x0, y0, x1, y1], kind: 'soft', tex, ao: 0.7, gloss, light: 1.25, detail: (g) => { const s = g.createLinearGradient(x0, 0, x0 + 8, 0); s.addColorStop(0, 'rgba(0,0,0,0.35)'); s.addColorStop(0.7, 'rgba(0,0,0,0.05)'); s.addColorStop(0.8, 'rgba(0,0,0,0.4)'); s.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = s; g.fillRect(x0, y0, 9, h); front(g); } });
}

/** Volume one of one. It has a strap so that it can be carried, and corners so that it can be put down. */
export function unabridged(c, K) {
  const C = K.pal;
  c.rotate(-0.16);
  tube(c, K, [[-22, -17], [-29, -25], [-20, -33], [-2, -34], [9, -28]], () => 3.8, C.leather, { tex: MAT.leather, detail: (g) => grime(g, [-32, -37, 12, -14], 0.5, 0.2, 4) });
  const cover = mix(C.woolRed, C.leatherDark, 0.42);
  volume(c, K, {
    w: 42, h: 50, deep: 13, cover, tex: MAT.leather, gloss: 0.5,
    back: () => { for (const [x, col] of [[2, C.woolRed], [9, C.feather]]) { const M = new Path2D(); M.moveTo(x + 6, 30); M.quadraticCurveTo(x + 9, 38, x + 5, 43); strand(c, K, M, col, 2.4, { dark: darken(col, 0.4) }); } }, // two places somebody got to
    front: (g) => {
      grime(g, [-22, -26, 22, 26], 0.55, 0.2, 7);
      g.strokeStyle = rgba(C.brass, 0.9); g.lineWidth = 0.9; g.strokeRect(-9.4, -21, 26.6, 42); g.lineWidth = 0.45; g.strokeRect(-7.8, -19.4, 23.4, 38.8);
      g.fillStyle = mix(C.brass, '#fff0c0', 0.25); g.textAlign = 'center'; g.font = `800 6.2px ${FONT}`; g.fillText('SPELLS', 4, -11); g.font = `700 4px ${FONT}`; g.fillText('A TO B', 4, -5.4);
      g.lineWidth = 0.9; g.beginPath(); g.arc(4, 7, 6.4, 0, TAU); g.stroke();
      g.fillStyle = '#ffe89a'; g.beginPath(); g.moveTo(5.8, 1.6); g.lineTo(0.8, 8); g.lineTo(3.6, 8); g.lineTo(2, 12.8); g.lineTo(7.4, 5.8); g.lineTo(4.6, 5.8); g.closePath(); g.fill();
    },
  });
  for (const [x, y, fx, fy] of [[21, -25, -1, 1], [21, 25, -1, -1], [-21, -25, 1, 1], [-21, 25, 1, -1]]) {
    const P = poly([[x + fx * -1, y + fy * -1], [x + fx * 9.6, y + fy * -1], [x + fx * -1, y + fy * 9.6]]);
    paint(c, K, P, { col: C.brass, box: [Math.min(x - fx, x + fx * 9.6), Math.min(y - fy, y + fy * 9.6), Math.max(x - fx, x + fx * 9.6), Math.max(y - fy, y + fy * 9.6)], kind: 'soft', tex: MAT.tin, gloss: 1, ao: 0.5, light: 1.3 });
    rivet(c, K, x + fx * 2.2, y + fy * 2.2, 0.9, C.brass);
  }
  // the clasp has given up
  strap(c, K, rrect(17.4, -4, 8, 8, 1.4), [17.4, -4, 25.4, 4], { col: C.brass, rust: 0.3, gloss: 0.9 });
  glow(c, 4, 7, 13, '#ffe06a', 0.5);
  c.lineCap = 'round'; // and it is not altogether quiet in there
  for (const [x, y, s] of [[31, -14, 1], [33, 12, -1], [-24, 27, 1]]) { c.strokeStyle = '#ffe88a'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 3 * s, y + 3); c.lineTo(x + 0.6 * s, y + 4.6); c.lineTo(x + 4.4 * s, y + 9); c.stroke(); c.strokeStyle = '#ffffff'; c.lineWidth = 0.6; c.stroke(); glow(c, x + 2 * s, y + 4, 6, '#ffe06a', 0.5); }
}

/** Borrowed in good faith, some winters ago. The winters are still in it. */
export function overduebook(c, K) {
  const C = K.pal;
  c.rotate(0.14);
  const cover = mix('#3f6c96', C.plum, 0.12);
  volume(c, K, {
    w: 38, h: 47, deep: 9, cover, tex: MAT.linen, gloss: 0.25,
    back: () => { for (const [x, l] of [[-9, 8], [-3.4, 13], [2.6, 7], [8.6, 15], [15, 9.6], [20, 6]]) paint(c, K, poly([[x, 29.4], [x + 4.6, 29.4], [x + 2.6, 29.4 + l]]), { col: '#d6ecf8', box: [x, 29.4, x + 4.6, 29.4 + l], kind: 'cyl', axis: 'y', gloss: 1, ao: 0.3, light: 1.3 }); }, // what it does to a shelf
    front: (g) => {
      g.strokeStyle = rgba(C.linen, 0.8); g.lineWidth = 0.7; g.strokeRect(-9, -20.4, 24.6, 40.6);
      g.fillStyle = C.linen; g.textAlign = 'center'; g.font = `800 5px ${FONT}`; g.fillText('MILD', 3.4, -11.4); g.fillText('WINTERS', 3.4, -5.6);
      // rime, from the corners inwards
      for (const [x, y, r] of [[-19, 24, 22], [19, 24, 17], [19, -24, 14]]) { const f = g.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, 'rgba(246,252,255,0.95)'); f.addColorStop(0.5, 'rgba(214,236,248,0.6)'); f.addColorStop(1, 'rgba(214,236,248,0)'); g.fillStyle = f; g.fillRect(-20, -24, 40, 48); }
      g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 0.5; g.beginPath(); for (let i = 0; i < 9; i++) { const a = -1.45 + i * 0.17; const l = 11 + ((i * 5) % 8); g.moveTo(-19, 23); g.lineTo(-19 + Math.cos(a) * l, 23 + Math.sin(a) * l); } g.stroke();
      grime(g, [-19, -24, 19, 24], 0.3, 0.2, 5);
    },
  });
  // the slip in the front, with a good many dates on it and one word
  c.save(); c.translate(15, 13); c.rotate(-0.2); paperTag(c, K, 0, 0, 0, 27, 13, 'OVERDUE', 4.4); c.restore();
  for (const [x, y, r] of [[-25, -19, 1.5], [28, -26, 1.8], [-27, 8, 1.2], [31, 2, 1.3]]) { c.fillStyle = '#eef8ff'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); glow(c, x, y, r * 3.4, '#cfeaff', 0.5); }
  c.fillStyle = lighten('#d6ecf8', 0.3); c.fill(ellipse(-16.4, -23.2, 5, 1.6)); c.fill(ellipse(8, -23.6, 8, 1.8)); // snow, on the top edge
}
