// Things to pick up: coins, food, item gems (coloured by rarity, under a beam of light so they can be found in a
// crowd; a legendary is a gilt casket that has come open), heavy-weapon charges and healing motes. Each lies in a
// little pool of its own shadow and catches the light now and then. They are painted a shade brighter than the world
// round them, so they are easy to spot on turf at any hour.
//
// The contract does not say whether a pickup's (x, y) is its centre or the spot it rests on. The simulation
// reports the centre of a 12 px box, so the art stands HALF below it (see docs/requests-render.md).

import { PICKUP } from '../shared/contracts.js';
import { darken, lighten, mix, rgba } from './art/color.js';
import { ellipse, glow, paint, poly, rrect, spline } from './art/paint.js';
import { beam, coin, gem } from './art/props.js';
import { key } from './art/shrine.js';
import { MAT, pattern } from './art/tex.js';
import { haze, softSprite, twinkle } from './bits.js';
import { HEAL, RARITY_COLOR } from './palette.js';
import { plus } from './shapes.js';
import { frac, idNum, list, num } from './util.js';

const HALF = 6; // half the height of the simulation's pickup box

const bright = new WeakMap();
/** The kit of the hour with half of its gloom taken out. */
function brighter(K) {
  let B = bright.get(K);
  if (!B) { B = { ...K, light: { ...K.light, amb: K.light.amb && mix(K.light.amb, '#ffffff', 0.6), shadowAmt: K.light.shadowAmt * 0.8 } }; bright.set(K, B); }
  return B;
}
const lying = (g, name, w, h, draw) => g.sprite(`pk|${name}`, -w, -h, w, 5, (c) => draw(c, brighter(g.kit.K)));

/** The shadow under a thing `r` wide to each side. */
const shade = (g, r) => softSprite(g, `pk|shade${r}`, -r * 1.5, -r * 0.4, r * 1.5, r * 0.4, (c) => haze(c, 0, 0, r * 1.5, g.kit.K.light.ground.col, 0.85, 0.2));

const COINS = [[[0, -7]], [[-6, -7], [6.5, -7.6]], [[-9, -7], [9.5, -7.4], [0.4, -9.5]]];
const coins = (g, n) => lying(g, `coin${n}`, 20, 20, (c, K) => {
  COINS[n - 1].forEach(([x, y], i) => { c.save(); c.translate(x, y); c.rotate((i - 1) * 0.35); coin(c, K, i + n); c.restore(); });
});

/** A roast on the bone, still warm. */
const food = (g) => lying(g, 'food', 21, 27, (c, K) => {
  const C = K.pal;
  c.save();
  c.translate(1, -10.5);
  c.rotate(-0.32);
  const shank = spline([[-6, -1.6], [-13, -1.5], [-14.6, -3.8], [-17.2, -3.4], [-17, -0.7], [-18, 1.4], [-15.8, 3.2], [-13.4, 1.6], [-6, 1.9]], true, 0.6);
  paint(c, K, shank, { col: C.bone, box: [-18, -4, -5, 3.4], kind: 'cyl', axis: 'x', tex: MAT.bone, ao: 0.4 });
  const roast = spline([[-9.6, 0.4], [-7, -4.4], [-1, -8.4], [6.4, -8.6], [12.6, -4.6], [14, 1.4], [10, 7], [2.6, 8.8], [-4.6, 5.4]], true, 0.75);
  paint(c, K, roast, {
    col: '#b5692f', box: [-9.6, -8.8, 14, 9], kind: 'ball', tex: [['mottle', 0.16, 'overlay', 0.6], ['blotch', 0.09, 'multiply', 0.45], ['grain', 0.08, 'overlay', 0.3]], ao: 0.5, gloss: 1, light: 1.3,
    detail: (d) => {
      const g2 = d.createRadialGradient(2, 7, 1, 2, 7, 13); // browner where it sat in the pan
      g2.addColorStop(0, 'rgba(66, 26, 10, 0.8)'); g2.addColorStop(1, 'rgba(66, 26, 10, 0)');
      d.fillStyle = g2; d.fillRect(-10, -9, 25, 19);
      d.strokeStyle = 'rgba(70, 28, 12, 0.6)'; d.lineWidth = 0.9; d.lineCap = 'round'; d.beginPath(); // scored before roasting
      for (let i = 0; i < 4; i++) { d.moveTo(-3 + i * 4.2, -8.4); d.quadraticCurveTo(-1 + i * 4.2, -3, 1.4 + i * 3.6, 1.4); }
      d.stroke();
    },
    over: (d) => {
      d.fillStyle = 'rgba(255, 226, 170, 0.6)'; d.beginPath(); d.ellipse(1.2, -5.4, 3.6, 1.1, -0.2, 0, Math.PI * 2); d.fill();
      d.beginPath(); d.ellipse(7.6, -4.8, 1.3, 0.7, 0.4, 0, Math.PI * 2); d.fill();
    },
  });
  c.restore();
});

const GEM = [...RARITY_COLOR.slice(0, 4), '#ffb42a']; // the best of them is gold, not orange
const LEGENDARY = 4;

/** What a legendary comes in: a gilt casket on lion's feet, the lid up, and whatever is in it shining out. */
function casket(c, K) {
  const gilt = '#e9b53c';
  const metal = (P, box, o) => paint(c, K, P, { col: gilt, box, kind: 'cyl', axis: 'x', tex: MAT.tin, gloss: 1, ao: 0.4, light: 1.4, ...o });
  metal(poly([[-17, -19], [-14, -33], [14, -33], [17, -19]]), [-17, -33, 17, -19], { kind: 'soft', detail: (d) => { d.fillStyle = '#8c2a34'; d.fill(poly([[-13.6, -20], [-11.4, -30.4], [11.4, -30.4], [13.6, -20]])); } }); // the lid, thrown back
  glow(c, 0, -21, 27, '#ffe08a', 0.95, 'source-over');
  c.fillStyle = 'rgba(255,250,224,0.9)'; // the light, in blades
  for (const [a, w, l] of [[-0.62, 3.4, 23], [-0.2, 4.4, 29], [0.24, 3.8, 26], [0.66, 3, 21]]) { c.save(); c.translate(0, -18); c.rotate(a); c.globalAlpha = 0.36; c.beginPath(); c.moveTo(-w * 0.3, 0); c.lineTo(-w, -l); c.lineTo(w, -l); c.lineTo(w * 0.3, 0); c.fill(); c.restore(); }
  metal(rrect(-17.4, -19, 34.8, 15.6, 2), [-17.4, -19, 17.4, -3.4], {
    axis: 'y', detail: (d) => { d.fillStyle = '#8c2a34'; for (const x of [-10.4, 10.4]) { d.beginPath(); d.ellipse(x, -10.6, 3.8, 4.6, 0, 0, Math.PI * 2); d.fill(); } d.strokeStyle = 'rgba(96,56,12,0.7)'; d.lineWidth = 1; d.strokeRect(-15.4, -17, 30.8, 11.6); },
  });
  metal(rrect(-18.6, -21, 37.2, 3.4, 1.4), [-18.6, -21, 18.6, -17.6]);
  for (const x of [-14.4, 14.4]) metal(ellipse(x, -2, 3.4, 2.8), [x - 3.4, -4.8, x + 3.4, 0.8], { kind: 'ball' });
  paint(c, K, ellipse(0, -11.4, 4, 4.4), { col: '#58b6c8', box: [-4, -15.8, 4, -7], kind: 'ball', gloss: 1, ao: 0.5, light: 1.6 });
}
const gemOf = (g, rarity) => g.sprite(`pk|gem${rarity}`, -31, -50, 31, 17, (c) => { if (rarity === LEGENDARY) casket(c, brighter(g.kit.K)); else { c.translate(0, -14); gem(c, brighter(g.kit.K), GEM[rarity]); } });
/** The rays that turn behind it. */
const raysOf = (g) => softSprite(g, 'pk|rays', -74, -74, 74, 74, (c) => {
  for (let i = 0; i < 9; i++) {
    c.save(); c.rotate((i / 9) * Math.PI * 2);
    const l = i % 2 ? 72 : 56;
    const r = c.createLinearGradient(0, 0, l, 0); r.addColorStop(0, 'rgba(255,226,140,0.75)'); r.addColorStop(1, 'rgba(255,214,110,0)');
    c.fillStyle = r; c.beginPath(); c.moveTo(0, -1.5); c.lineTo(l, -l * 0.11); c.lineTo(l, l * 0.11); c.lineTo(0, 1.5); c.fill();
    c.restore();
  }
});

const BEAM_H = [104, 116, 126, 150, 260];
const beamOf = (g, rarity) => softSprite(g, `pk|beam${rarity}`, -44, -BEAM_H[rarity], 44, 16, (c) => {
  const col = GEM[rarity];
  beam(c, g.kit.K, 0, 0, BEAM_H[rarity], rarity === LEGENDARY ? 46 : 25, col);
  if (rarity >= 3) beam(c, g.kit.K, 0, 0, BEAM_H[rarity] * 0.9, 9, lighten(col, 0.4)); // a brighter core for the good stuff
});

/** A small crate with a couple of stoppered pots in it, for whatever is thrown with the right hand. */
const charge = (g) => lying(g, 'charge', 17, 27, (c, K) => {
  const C = K.pal;
  for (const [x, y, s, col] of [[4.6, -18, 5.2, '#7d4a35'], [-4.4, -18.6, 5.6, '#a4583a']]) {
    paint(c, K, rrect(x - 1.7, y - s - 2.8, 3.4, 3.6, 1), { col: C.linen, box: [x - 1.7, y - s - 2.8, x + 1.7, y - s + 0.8], kind: 'cyl', axis: 'y', tex: MAT.linen });
    paint(c, K, ellipse(x, y, s, s), { col, box: [x - s, y - s, x + s, y + s], kind: 'ball', gloss: 0.9, ao: 0.4, tex: [['mottle', 0.2, 'overlay', 0.4]], light: 1.3 });
  }
  paint(c, K, rrect(-12, -17, 24, 17, 1.2), {
    col: C.wood, box: [-12, -17, 12, 0], kind: 'flat', face: [-0.4, -0.7], tex: MAT.woodAcross, texUnit: 1.3, ao: 0.4,
    detail: (d) => {
      d.fillStyle = rgba(darken(C.woodDark, 0.6), 0.85);
      for (const y of [-11.6, -5.8]) d.fillRect(-12, y, 24, 0.9);
      d.globalAlpha = 0.6; d.fillStyle = pattern(d, 'grime', 0.14, 3, 8); d.fillRect(-12, -17, 24, 17); d.globalAlpha = 1;
      d.fillStyle = rgba(C.woolRed, 0.92); // a flame stencilled on the side
      d.fill(spline([[0, -14.4], [2.4, -10.4], [4.6, -7.2], [3.4, -3.4], [0, -2.2], [-3.4, -3.4], [-4.2, -7], [-2, -8.6], [-1.6, -11.4]], true, 0.6));
      d.fillStyle = rgba(C.wood, 0.95); d.fill(spline([[0.2, -8.2], [1.8, -5.2], [0, -3.2], [-1.8, -5]], true, 0.6));
    },
  });
  for (const x of [-12.4, 9]) {
    paint(c, K, rrect(x, -17.6, 3.6, 18, 0.6), {
      col: C.iron, box: [x, -17.6, x + 3.6, 0.4], kind: 'cyl', axis: 'y', tex: MAT.iron, gloss: 0.5,
      detail: (d) => { d.fillStyle = pattern(d, 'rust', 0.1, x, 2); d.fillRect(x, -18, 4, 19); d.fillStyle = C.ironDark; for (const y of [-14.6, -8.8, -2.6]) { d.beginPath(); d.arc(x + 1.8, y, 0.8, 0, Math.PI * 2); d.fill(); } },
    });
  }
});

/** The key to a chest, bigger than keys are, so that it is found. */
const keyOf = (g) => lying(g, 'key', 24, 48, (c, K) => { c.scale(1.45, 1.45); key(c, K); });
const keyBeam = (g) => softSprite(g, 'pk|keybeam', -36, -120, 36, 14, (c) => beam(c, g.kit.K, 0, 0, 120, 22, '#ffcf5a'));

/** A mote of somebody else's good health. */
const mote = (g) => g.sprite('pk|mote', -20, -20, 20, 20, (c) => {
  haze(c, 0, 0, 20, HEAL, 0.75);
  haze(c, 0, 0, 10.5, '#f2ffdc', 1);
  haze(c, 0, 0, 10.5, '#f2ffdc', 0.8);
  plus(c, 0, 0, 4.4, 2.6);
  c.fillStyle = '#3f9a55'; c.fill();
});

/** Now and then a thing catches the light: 0 most of the time, up to 1 for a moment, by id so they take turns. */
const gleam = (t, id) => { const p = frac(t * 0.45 + id * 0.379) * 6; return p < 1 ? Math.sin(p * Math.PI) : 0; };

/** Draw one pickup: { id, kind, x, y, amount, rarity, ttl }. Unknown kinds are drawn as a coin. */
export function drawPickup(g, p) {
  const ttl = num(p.ttl, 99);
  if (ttl < 2.5 && Math.floor(g.t * (ttl < 1 ? 16 : 8)) % 2 === 0) return; // about to vanish: blink
  const id = idNum(p.id);
  const x = num(p.x);
  const y = num(p.y) + HALF; // where it rests
  const t = g.t;
  const tw = twinkle(g);
  const shadow = (r, k = 1) => { const s = shade(g, r); g.blitK(s, x + 2, y + 1, s.up * k); };
  const glint = (dx, dy, k = 1) => { const s = gleam(t, id); if (s > 0.05) g.blitK(tw, x + dx, y + dy, s * k); };
  switch (p.kind) {
    case PICKUP.FOOD: {
      const hop = Math.abs(Math.sin(t * 2.6 + id)) * 4;
      shadow(17, 1 - hop * 0.05);
      g.blit(food(g), x, y - hop);
      glint(4, -19 - hop);
      break;
    }
    case PICKUP.ITEM: {
      const r = Math.max(0, Math.min(4, num(p.rarity) | 0));
      const b = beamOf(g, r);
      const lift = (Math.sin(t * 3 + id) + 1) * 3;
      g.blitK(b, x, y + 2, b.up);
      if (r === LEGENDARY) { const s = raysOf(g); g.blitRot(s, x, y - 22 - lift, t * 0.4, s.up); }
      shadow(12, 1 - lift * 0.04);
      g.blit(gemOf(g, r), x, y + 1 - lift);
      g.blitK(tw, x + 15, y - 40, 0.2 + 0.6 * Math.abs(Math.sin(t * 2.4 + id)));
      g.blitK(tw, x - 13, y - 62, 0.15 + 0.45 * Math.abs(Math.sin(t * 2.4 + id + 1.3)));
      if (r === LEGENDARY) for (const k of [0, 1, 2]) g.blitK(tw, x + 14 * Math.sin(t * 1.4 + k * 2.1), y - 90 - k * 46, 0.3 + 0.6 * Math.abs(Math.sin(t * 2.2 + id + k)));
      if (r === LEGENDARY) g.blitK(tw, x + 9, y - 100, 0.2 + 0.5 * Math.abs(Math.sin(t * 3.1 + id + 2.2)));
      break;
    }
    case PICKUP.CHARGE: {
      const hop = Math.abs(Math.sin(t * 2.2 + id)) * 3;
      shadow(17, 1 - hop * 0.05);
      g.blit(charge(g), x, y - hop);
      glint(-7, -22 - hop);
      break;
    }
    case PICKUP.KEY: {
      const lift = (Math.sin(t * 3 + id) + 1) * 3;
      const b = keyBeam(g);
      g.blitK(b, x, y + 2, b.up);
      shadow(12, 1 - lift * 0.04);
      g.blitRot(keyOf(g), x, y - 3 - lift, 0.14 * Math.sin(t * 2.1 + id));
      g.blitK(tw, x + 9, y - 40 - lift, 0.3 + 0.6 * Math.abs(Math.sin(t * 2.6 + id)));
      break;
    }
    case PICKUP.MOTE: {
      const my = y - 20 + Math.sin(t * 2.8 + id) * 4;
      g.blitK(mote(g), x, my, 0.9 + 0.12 * Math.sin(t * 6 + id));
      g.blitK(tw, x + 11, my - 10, 0.25 + 0.3 * Math.abs(Math.sin(t * 4 + id)));
      break;
    }
    default: {
      const amount = num(p.amount, 1);
      const n = amount >= 20 ? 3 : amount >= 5 ? 2 : 1;
      const hop = Math.max(0, Math.sin(t * 4.5 + id * 1.3)) * 3;
      shadow(6 + n * 4, 1 - hop * 0.05);
      g.blit(coins(g, n), x, y - hop);
      glint(-3, -11 - hop, 0.8);
    }
  }
}

export function drawPickups(g, pickups, left, right) {
  for (const p of list(pickups)) if (p && p.x > left && p.x < right) drawPickup(g, p);
}

/** Small jobs that bake everything that can be dropped, for the renderer's prepare(). */
export const warmPickups = (g) => [
  () => { for (const n of [1, 2, 3]) coins(g, n); }, () => food(g), () => charge(g), () => { keyOf(g); keyBeam(g); }, () => { mote(g); twinkle(g); for (const r of [10, 12, 14, 17, 18]) shade(g, r); },
  ...[0, 1, 2, 3, 4].map((r) => () => { gemOf(g, r); beamOf(g, r); }), () => raysOf(g),
];
