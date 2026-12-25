// Things to pick up: coins, food, item gems (coloured by rarity, under a beam of light so they can be found in a
// crowd), heavy-weapon charges and healing motes.
//
// The contract does not say whether a pickup's (x, y) is its centre or the spot it rests on. The simulation
// reports the centre of a 12 px box, so the art stands HALF below it (see docs/requests-render.md).

import { PICKUP } from '../shared/contracts.js';
import { twinkle } from './bits.js';
import { BONE, GOLD, HEAL, PLANK, RED, RARITY_BEAM, RARITY_COLOR } from './palette.js';
import { burst, circ, ell, fillInk, ink2, inkLine, plus, poly, rr, seg } from './shapes.js';
import { idNum, list, num } from './util.js';

const HALF = 6; // half the height of the simulation's pickup box
const COINS = [[[0, -7]], [[-6, -7], [6, -8]], [[-9, -7], [9, -7], [0, -16]]];
const coins = (g, n) => g.sprite(`pk|coin${n}`, -19, -26, 19, 3, (c) => {
  for (const [x, y] of COINS[n - 1]) { circ(c, x, y, 7); fillInk(c, GOLD, 2.5); }
});

const food = (g) => g.sprite('pk|food', -18, -24, 18, 3, (c) => {
  // a roast drumstick
  c.beginPath(); seg(c, -4, -8, -12, -4); ink2(c, BONE, 3.2, 7.2);
  circ(c, -13.5, -6.5, 3); fillInk(c, BONE, 2);
  circ(c, -12, -2, 3); fillInk(c, BONE, 2);
  ell(c, 5, -11, 10.5, 8.5, -0.35); fillInk(c, '#c8763a', 2.5);
  c.beginPath(); c.moveTo(1, -15); c.quadraticCurveTo(6, -18, 11, -14); inkLine(c, 1.8, '#f0b27a');
});

function gem(g, rarity) {
  return g.sprite(`pk|gem${rarity}`, -16, -32, 16, 4, (c) => {
    poly(c, [0, -28, 13, -14, 0, 0, -13, -14]); fillInk(c, RARITY_COLOR[rarity], 3);
    c.fillStyle = 'rgba(255, 255, 255, 0.5)';
    poly(c, [0, -24, -9, -14, 0, -14]); c.fill();
  });
}

function beam(g, rarity) {
  const h = [104, 116, 126, 150, 190][rarity];
  const w = rarity >= 4 ? 16 : 12;
  return g.sprite(`pk|beam${rarity}`, -w - 1, -h - 12, w + 1, 0, (c) => {
    const grad = c.createLinearGradient(0, -h - 10, 0, -10);
    const col = RARITY_BEAM[rarity];
    grad.addColorStop(0, `${col}00`);
    grad.addColorStop(1, `${col}cc`);
    c.fillStyle = grad;
    c.fillRect(-w, -h - 10, w * 2, h);
    if (rarity >= 3) { c.fillStyle = grad; c.fillRect(-w / 3, -h - 10, (w * 2) / 3, h); } // a brighter core for the good stuff
  });
}

const charge = (g) => g.sprite('pk|charge', -14, -24, 14, 3, (c) => {
  rr(c, -11, -19, 22, 19, 3.5); fillInk(c, PLANK, 2.5);
  c.beginPath(); seg(c, -11, -13, 11, -13); seg(c, -11, -6, 11, -6); inkLine(c, 1.8);
  burst(c, 0, -9.5, 7.5, 3.6, 6, 0.3); fillInk(c, RED, 1.8);
});

const mote = (g) => g.sprite('pk|mote', -16, -16, 16, 16, (c) => {
  c.fillStyle = 'rgba(126, 214, 138, 0.35)'; circ(c, 0, 0, 13); c.fill();
  circ(c, 0, 0, 7.5); fillInk(c, '#eaffd6', 2.2);
  plus(c, 0, 0, 4.2, 2.6); c.fillStyle = HEAL; c.fill();
});

/** Draw one pickup: { id, kind, x, y, amount, rarity, ttl }. Unknown kinds are drawn as a coin. */
export function drawPickup(g, p) {
  const ttl = num(p.ttl, 99);
  if (ttl < 2.5 && Math.floor(g.t * (ttl < 1 ? 16 : 8)) % 2 === 0) return; // about to vanish: blink
  const id = idNum(p.id);
  const x = num(p.x);
  const y = num(p.y) + HALF; // where it rests
  const t = g.t;
  switch (p.kind) {
    case PICKUP.FOOD:
      g.blit(food(g), x, y - 2 - Math.abs(Math.sin(t * 2.6 + id)) * 4);
      break;
    case PICKUP.ITEM: {
      const r = Math.max(0, Math.min(4, num(p.rarity) | 0));
      g.blit(beam(g, r), x, y + 2);
      g.blit(gem(g, r), x, y + 3 - (Math.sin(t * 3 + id) + 1) * 3);
      const tw = twinkle(g);
      g.blitK(tw, x + 22, y - 44, 0.35 + 0.65 * Math.abs(Math.sin(t * 2.4 + id)));
      g.blitK(tw, x - 22, y - 68, 0.25 + 0.5 * Math.abs(Math.sin(t * 2.4 + id + 1.3)));
      if (r >= 4) g.blitK(tw, x + 12, y - 104, 0.3 + 0.6 * Math.abs(Math.sin(t * 3.1 + id + 2.2)));
      break;
    }
    case PICKUP.CHARGE:
      g.blit(charge(g), x, y - 1 - Math.abs(Math.sin(t * 2.2 + id)) * 3);
      break;
    case PICKUP.MOTE: {
      const my = y - 20 + Math.sin(t * 2.8 + id) * 4;
      g.blitK(mote(g), x, my, 0.9 + 0.12 * Math.sin(t * 6 + id));
      g.blitK(twinkle(g), x + 12, my - 11, 0.3 + 0.3 * Math.abs(Math.sin(t * 4 + id)));
      break;
    }
    default: {
      const amount = num(p.amount, 1);
      const hop = Math.max(0, Math.sin(t * 4.5 + id * 1.3)) * 3;
      g.blit(coins(g, amount >= 20 ? 3 : amount >= 5 ? 2 : 1), x, y - hop);
    }
  }
}

export function drawPickups(g, pickups, left, right) {
  for (const p of list(pickups)) if (p && p.x > left && p.x < right) drawPickup(g, p);
}
