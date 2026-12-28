// The things in arsenal.js as they lie in the stash: larger, and with whatever came along with them.

import { darken, lighten, mix, rgba } from './color.js';
import { MAT } from './tex.js';
import { ellipse, glow, paint, poly, rrect, spline, strand } from './paint.js';
import { grime, paperTag, thread, tube } from './items-parts.js';
import * as A from './arsenal.js';

const TAU = Math.PI * 2;
/** Another thing, moved, turned and made larger. */
const put = (c, K, thing, x, y, k, turn = 0) => { c.save(); c.translate(x, y); c.rotate(turn); c.scale(k, k); thing(c, K); c.restore(); };
/** Links of iron along a curve. */
function links(c, K, pts, r = 2.2) {
  for (let i = 0; i < pts.length; i++) {
    const [x, y, a] = pts[i];
    c.save(); c.translate(x, y); c.rotate(a);
    for (const [w, col] of [[1.9, K.pal.ironDark], [1, K.pal.tin]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.ellipse(0, 0, r * 1.5, i % 2 ? r * 0.35 : r, 0, 0, TAU); c.stroke(); }
    c.restore();
  }
}

export function champconker(c, K) {
  const C = K.pal;
  // the shell it came in, behind: green, spiky, and lined with something like velvet
  const spiky = [];
  for (let i = 0; i < 26; i++) { const a = 2.2 + (i / 25) * 3.5; const r = i % 2 ? 21 : 16.4; spiky.push([-13 + Math.cos(a) * r, 10 + Math.sin(a) * r * 0.95, 0.15]); }
  paint(c, K, spline([...spiky, [-2, 24, 0.3], [-10, 27, 0.3]], true, 0.3), { col: '#8a9c3c', box: [-34, -11, 6, 30], kind: 'ball', tex: MAT.leather, ao: 0.6, light: 1.2 });
  paint(c, K, ellipse(-8, 12, 12, 14, 0.3), { col: '#eadfb8', box: [-20, -2, 4, 26], kind: 'soft', tex: MAT.linen, ao: 0.9, shade: 1.4 });
  thread(c, K, [[8, -4], [10, -16], [2, -26], [-12, -28], [-20, -20], [-10, -16], [4, -22], [20, -30]], C.linen, 1.7, true); // the string, second replacement
  put(c, K, A.conker, 8, 10, 2.5, 0.14);
}

export function coathanger(c, K) {
  put(c, K, A.hanger, 0, 6, 1.5, -0.3);
  c.save(); c.translate(-8, 22); c.rotate(-0.42); paperTag(c, K, 0, 0, 0, 24, 11, 'NOT YOURS', 3.6); c.restore();
}

export function homingpigeons(c, K) {
  const C = K.pal;
  put(c, K, A.pigeon(4), 9, -10, 1.5);
  put(c, K, A.pigeon(4), -8, -4, 1.7);
  // a wicker basket with a good deal of give in it
  const B = spline([[-25, 4, 0.2], [25, 4, 0.2], [21, 22], [15, 27, 0.3], [-15, 27, 0.3], [-21, 22]], true, 0.5);
  paint(c, K, B, { col: C.yew, box: [-25, 4, 25, 27], kind: 'cyl', axis: 'y', tex: MAT.woodAcross, ao: 0.8, light: 1.2,
    detail: (g) => { for (let r = 0; r < 6; r++) for (let i = 0; i < 13; i++) { const x = -26 + i * 4.2 + (r % 2) * 2.1; g.strokeStyle = rgba(darken(C.yew, 0.5), 0.75); g.lineWidth = 0.8; g.beginPath(); g.ellipse(x, 6.4 + r * 3.8, 2.3, 1.7, 0, Math.PI, TAU); g.stroke(); g.strokeStyle = rgba(lighten(C.yew, 0.35), 0.5); g.beginPath(); g.ellipse(x, 7.2 + r * 3.8, 1.8, 1.2, 0, Math.PI * 1.1, Math.PI * 1.8); g.stroke(); } grime(g, [-26, 3, 26, 28], 0.4, 0.2, 3); } });
  tube(c, K, [[-26, 4.4], [0, 5.6], [26, 4.4]], () => 3.6, C.yew, { tex: MAT.woodAcross });
  c.save(); c.translate(6, 17); c.rotate(-0.06); paperTag(c, K, 0, 0, 0, 25, 9, 'RETURN', 4); c.restore();
}

export function loosegoose(c, K) {
  put(c, K, A.goose(4), 1, 6, 1.55);
  // what it was tied up with
  thread(c, K, [[-16, -4], [-20, -1], [-23, 8], [-28, 12]], K.pal.linen, 1.7, true);
  thread(c, K, [[-23.6, -5.4], [-19, -3], [-13, -5.4]], K.pal.linen, 2, true);
}

export function bellclapper(c, K) {
  put(c, K, A.flailHandle, -14, 12, 1.45, -0.5);
  links(c, K, [[-25, -13, 1.9], [-23, -19, 1.1], [-17, -23, 0.35], [-10, -24, 0], [-3, -22.6, 0.4], [3, -19, 0.8], [7, -14, 1.2]]);
  put(c, K, A.clapper, 11, 11, 1.65, -0.12);
}

export function dinnergong(c, K) {
  put(c, K, A.gong, -3, -31, 1.5);
  put(c, K, A.gongStick, 17, 13, 1.5, 0.66);
}

export function fireeatersflask(c, K) {
  put(c, K, A.torch, 17, 25, 1.7, 1.06);
  put(c, K, A.flask, -6, 6, 2.35, Math.PI / 2 - 0.16);
  c.save(); c.translate(-9, 25); c.rotate(-0.12); paperTag(c, K, 0, 0, 0, 27, 11, 'DO NOT SIP', 3.6); c.restore();
}

export function gravypump(c, K) {
  put(c, K, A.pump, 20, 10, 1.2, 0.5);
  put(c, K, A.gravyPool, 2, 27, 0.42);
}

export function burningglass(c, K) {
  // the small print
  const sheet = spline([[-25, 4, 0.1], [4, 0, 0.1], [8, 27, 0.1], [-20, 30, 0.1]], true, 0.2);
  paint(c, K, sheet, { col: K.pal.paper, box: [-25, 0, 8, 30], kind: 'flat', face: [-0.2, -0.5], tex: MAT.linen, ao: 0.4,
    detail: (g) => {
      g.strokeStyle = rgba('#4a3a2a', 0.65); g.lineWidth = 0.7; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(-21 + i * 0.4, 7.4 + i * 2.5); g.lineTo(2 + i * 0.4 - (i % 3) * 3, 4.2 + i * 2.5); g.stroke(); }
      const b = g.createRadialGradient(-11, 13, 2, -11, 13, 10); b.addColorStop(0, '#160d08'); b.addColorStop(0.45, '#160d08'); b.addColorStop(0.7, 'rgba(110,58,20,0.85)'); b.addColorStop(1, 'rgba(170,110,50,0)'); g.fillStyle = b; g.fillRect(-26, 0, 36, 32);
    } });
  glow(c, -11, 13, 8, '#ff8a2a', 0.9);
  put(c, K, A.lens, 23, 18, 1.75, 0.72);
}

export function stainedglass(c, K) {
  for (const [x, col] of [[-15, '#4a86b8'], [0, '#e3b64a'], [15, '#b03a35']]) { // what it does with an afternoon
    const g = c.createLinearGradient(0, 16, 0, 32); g.addColorStop(0, rgba(col, 0.75)); g.addColorStop(1, rgba(col, 0)); c.fillStyle = g; c.fill(poly([[x * 0.8 - 6, 14], [x * 0.8 + 6, 14], [x * 1.4 + 9, 32], [x * 1.4 - 9, 32]]));
  }
  put(c, K, A.pane, 15, 5, 1.65);
}

export function glowwormjar(c, K) { put(c, K, (g, k) => A.wormJar(g, k, 12.4), 0, 23, 2.5); }

export function bottleddraught(c, K) {
  const C = K.pal;
  put(c, K, A.draught, 6, 9, 1.75, 1.1);
  strand(c, K, spline([[-1, -11], [10, -14], [17, -8], [20, 0]], false, 0.6), C.linen, 1.3); // the stopper, for all the good it did
  paint(c, K, rrect(16.4, 0, 7.4, 8, 1.4), { col: C.yew, box: [16.4, 0, 23.8, 8], kind: 'cyl', axis: 'y', tex: MAT.wood, ao: 0.5, light: 1.2 });
}

export function dustbinlid(c, K) {
  put(c, K, A.lid, 0, -1, 2.15, 0.1);
  // somebody's supper, some time ago
  const bone = K.pal.bone;
  strand(c, K, spline([[-24, 24], [-12, 26], [2, 24.6]], false, 0.5), bone, 1.6);
  for (let i = 0; i < 5; i++) strand(c, K, spline([[-18 + i * 4, 21.4], [-17 + i * 4, 25.4], [-18.4 + i * 4, 29]], false, 0.5), bone, 1.1);
  paint(c, K, spline([[2, 21.6], [9, 21], [13, 24.8, 0.2], [9, 28.4], [2, 27.6]], true, 0.5), { col: bone, box: [2, 21, 13, 28.4], kind: 'ball', tex: MAT.bone, ao: 0.5 });
  c.fillStyle = '#2a201a'; c.beginPath(); c.arc(8, 24, 1.1, 0, TAU); c.fill();
  paint(c, K, poly([[-23, 24], [-30, 19.6], [-28.6, 24.4], [-30.6, 28.6]]), { col: bone, box: [-30.6, 19.6, -23, 28.6], kind: 'flat', face: [0, -1], tex: MAT.bone, ao: 0.4 });
}

export function barndoor(c, K) { put(c, K, A.barnDoor, -2, 4, 1.05, 0.1); }

export function curtainpole(c, K) { put(c, K, A.curtainPole, 25, -19, 0.82, -0.62); }

export function wheelbarrow(c, K) {
  // somebody who has already been
  c.save(); c.translate(-2, -4);
  for (const [x, a] of [[-6, -0.3], [3, 0.12]]) {
    c.save(); c.translate(x, 0); c.rotate(a);
    strand(c, K, spline([[0, 4], [0.4, -6], [-0.2, -15]], false, 0.5), K.pal.bone, 3, { dark: K.pal.boneDark });
    paint(c, K, spline([[-3, -14], [-3.4, -19], [-9.6, -21.6, 0.3], [-9, -24.6, 0.3], [1.6, -24.4], [3.2, -20], [2.8, -14]], true, 0.5), { col: K.pal.leather, box: [-9.6, -24.6, 3.2, -14], kind: 'ball', tex: MAT.leather, ao: 0.6 });
    c.restore();
  }
  c.restore();
  put(c, K, A.barrow(1), 32, 23, 1.15);
}

export function wheelofcheese(c, K) {
  const C = K.pal;
  put(c, K, A.cheese, -3, -2, 1.35, -0.3);
  // what came off it, and what took it off
  paint(c, K, poly([[8, 27], [27, 21], [29, 14], [10, 19]]), { col: '#d79a3a', box: [8, 14, 29, 27], kind: 'soft', tex: MAT.leather, ao: 0.5 });
  paint(c, K, poly([[10, 19], [29, 14], [20, 10.4]]), { col: '#f3dc96', box: [10, 10.4, 29, 19], kind: 'flat', face: [-0.2, -0.8], ao: 0.3, light: 1.2, detail: (g) => { g.fillStyle = 'rgba(176,122,46,0.55)'; for (const [x, y, r] of [[18, 15, 1.3], [23, 13.6, 0.9], [15, 17, 0.8]]) { g.beginPath(); g.ellipse(x, y, r, r * 0.7, 0, 0, TAU); g.fill(); } } });
  for (const [x, y, k] of [[-24, 25, 1], [-14, 27, 0.7]]) { c.save(); c.translate(x, y); c.scale(k, k); c.fillStyle = '#6f625c'; c.beginPath(); c.ellipse(0, 0, 4.4, 2.7, 0, 0, TAU); c.fill(); c.beginPath(); c.arc(4, -1, 2, 0, TAU); c.fill(); c.fillStyle = C.flesh; c.beginPath(); c.arc(3.4, -3, 1.2, 0, TAU); c.fill(); c.strokeStyle = C.flesh; c.lineWidth = 0.8; c.lineCap = 'round'; c.beginPath(); c.moveTo(-4, 0.6); c.quadraticCurveTo(-8, 2.2, -9.4, -1); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.arc(4.7, -1.4, 0.4, 0, TAU); c.fill(); c.restore(); } // interested parties
}

export function rakeinthegrass(c, K) {
  const C = K.pal;
  const tuft = (x, y, n, h) => { c.lineCap = 'round'; for (let i = 0; i < n; i++) { const a = (i / (n - 1) - 0.5) * 1.5; c.strokeStyle = mix(C.grassDark, C.grass, (i % 3) / 2); c.lineWidth = 1.5; c.beginPath(); c.moveTo(x + i * 1.6 - n * 0.8, y); c.quadraticCurveTo(x + i * 1.6 - n * 0.8 + a * 3, y - h * 0.6, x + i * 1.6 - n * 0.8 + a * h * 0.7, y - h * (0.8 + 0.2 * (i % 2))); c.stroke(); } };
  tuft(-16, 12, 9, 16); tuft(8, 17, 9, 15);
  put(c, K, A.rake, 27, 21, 1.22, 0.46);
  tuft(-22, 24, 9, 17); tuft(-4, 25, 10, 12); tuft(18, 27, 11, 13);
  for (const [x, y] of [[-26, 6], [13, 8]]) { c.fillStyle = '#fbf6e4'; for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; c.beginPath(); c.ellipse(x + Math.cos(a) * 2, y + Math.sin(a) * 2, 1.4, 0.8, a, 0, TAU); c.fill(); } c.fillStyle = C.gold; c.beginPath(); c.arc(x, y, 1.2, 0, TAU); c.fill(); } // nothing to see here
}

export function stockpot(c, K) {
  put(c, K, A.pot, 0, -24, 1.75);
  paint(c, K, spline([[14, 26], [16, 20], [22, 18], [29, 20], [30, 26, 0.3], [22, 28]], true, 0.6), { col: '#c98a45', box: [14, 18, 30, 28], kind: 'ball', tex: [['pits', 0.12, 'multiply', 0.5]], ao: 0.5, light: 1.2 }); // and there is bread
}

export function pigsbladder(c, K) {
  const C = K.pal;
  put(c, K, A.bladder, 0, -3, 1.95, 0.1);
  for (const [x, y, r] of [[-24, 24, 2], [-17, 27, 1.3], [22, 25, 1.7]]) paint(c, K, ellipse(x, y, r * 1.5, r), { col: C.soil, box: [x - r * 1.5, y - r, x + r * 1.5, y + r], kind: 'ball', tex: MAT.earth, ao: 0.4 });
}
