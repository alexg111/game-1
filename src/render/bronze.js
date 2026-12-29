// The last floor of the siege, per frame: the bronze as it comes up, what it is marked with before it does, and what is left when it has run
// off; and the hoist, behind the Bellfounder, with whichever of its two chains there still are. The pictures are in art/bronze.js, and how
// high it stands is in ViewState.bronze.

import { ENEMIES } from '../data/enemies.js';
import { TUNING } from '../data/tuning.js';
import { ENEMY } from '../shared/contracts.js';
import { DEEP, LINKS, SKIN, STAGE, cast, chain, pot, rowOfBells, skin, stage } from './art/bronze.js';
import { haze, softSprite } from './bits.js';
import { clamp01, frac, list, num, rand2 } from './util.js';

const FOUND = ENEMIES[ENEMY.BELLFOUNDER];
const [LADLE, BELLS] = FOUND.breakable;
const TOP = TUNING.bronze.steps.at(-1);
const UP = 900; // px of chain over the board: out of sight
const LEAN = 0.13; // how far the board tips with only one of them left
const GLOW = 150; // px over it that it lights up
const WIDE = 26; // px across what runs in, at either wall

const stageOf = (g) => g.sprite('hoist|stage', -STAGE - 18, -20, STAGE + 18, 36, (c) => stage(c, g.kit.KF));
const chainOf = (g) => g.sprite('hoist|chain', -6, -LINKS - 6, 6, 4, (c) => chain(c, g.kit.K));
const potOf = (g) => g.sprite('hoist|pot', -58, -10, 58, 92, (c) => pot(c, g.kit.KF));
const rowOf = (g) => g.sprite('hoist|bells', -58, -8, 58, 48, (c) => rowOfBells(c, g.kit.KF));
const skinOf = (g, v) => g.sprite(`bronze|skin|${v}`, 0, 0, SKIN + 2, DEEP, (c) => skin(c, v));
const castOf = (g, v) => g.sprite(`bronze|cast|${v}`, 0, -24, SKIN, 10, (c) => cast(c, g.kit.KF, SKIN, v));
const splash = (g) => softSprite(g, 'bronze|splash', -60, -40, 60, 40, (c) => haze(c, 0, 0, 58, '#ffdc8a', 1, 0.6));

export const warmBronze = (g, mission) => (mission && mission.bronze ? [() => { stageOf(g); chainOf(g); }, () => { potOf(g); }, () => { rowOf(g); }, ...[0, 1].flatMap((v) => [() => { skinOf(g, v); }, () => { castOf(g, v); }]), () => { splash(g); }] : []);

/** The hoist: down from the roof while he tips the furnace, and under him from then on. */
export function drawHoist(g, view) {
  const him = list(view.enemies).find((e) => e && e.type === ENEMY.BELLFOUNDER);
  if (!him || !view.mission || !view.mission.bronze || !(view.bronze || him.state === 'tip')) return;
  const away = view.bronze ? 0 : (1 - clamp01(num(him.stateT) / FOUND.tipAt)) ** 2 * 700;
  const [x, y] = [num(him.x), num(him.y) - away];
  const gone = view.bronze ? num(him.broken) : 0;
  const sway = 0.014 * Math.sin(g.t * 1.7);
  const lean = sway + (gone & LADLE.bit ? -LEAN : gone & BELLS.bit ? LEAN : 0);
  for (const [side, part, what, hook, out] of [[-1, LADLE, potOf, 64, 0], [1, BELLS, rowOf, 28, 12]]) {
    const cx = x + side * STAGE * Math.cos(lean);
    const cy = y + side * STAGE * Math.sin(lean) - 14;
    if (gone & part.bit) { // what is left of it, up there
      const swing = 0.16 * Math.sin(g.t * 2.3);
      for (let i = 0; i * LINKS < UP; i++) g.blitRot(chainOf(g), x + side * STAGE - Math.sin(swing) * 14, y - 230 - i * LINKS, i ? 0 : swing);
      continue;
    }
    for (let i = 0; i * LINKS < UP; i++) g.blit(chainOf(g), cx, cy - i * LINKS);
    g.blitRot(what(g), cx + side * out, y - part.high - hook, 0.05 * Math.sin(g.t * 1.9 + side));
  }
  g.blitRot(stageOf(g), x, y + 2, lean);
}

/** What runs in over the walls while it comes up. */
function pour(g, x, y0, y1) {
  const { ctx } = g;
  g.world();
  const l = ctx.createLinearGradient(x - WIDE / 2, 0, x + WIDE / 2, 0); l.addColorStop(0, '#ff8a2a'); l.addColorStop(0.4, '#fff0b0'); l.addColorStop(1, '#ff7a1e');
  ctx.fillStyle = l;
  ctx.beginPath(); ctx.moveTo(x - WIDE / 2, y0);
  for (let i = 0; i <= 12; i++) ctx.lineTo(x - WIDE / 2 - 2 * Math.sin(i * 1.3 - g.t * 16), y0 + ((y1 - y0) * i) / 12);
  for (let i = 12; i >= 0; i--) ctx.lineTo(x + WIDE / 2 + 2 * Math.sin(i * 1.7 - g.t * 14), y0 + ((y1 - y0) * i) / 12);
  ctx.closePath(); ctx.fill();
  g.dirty();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.75 + 0.2 * Math.sin(g.t * 21);
  g.blitK(splash(g), x, y1, splash(g).up * 1.4);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

/** Where it will come up to next: everything between here and there, and a line along the top of it. */
function marked(g, x0, x1, y, next, warn) {
  const { ctx } = g;
  const beat = 0.5 + 0.5 * Math.sin(g.t * (6 + 10 * warn));
  g.world();
  ctx.fillStyle = `rgba(255, 60, 24, ${0.1 + 0.1 * beat * (0.4 + warn)})`;
  ctx.fillRect(x0, next, x1 - x0, y - next);
  ctx.fillStyle = `rgba(255, 74, 30, ${0.22 + 0.16 * beat})`;
  ctx.fillRect(x0, y - (y - next) * warn, x1 - x0, (y - next) * warn); // it fills up as the time runs out
  ctx.fillStyle = `rgba(255, 226, 150, ${0.65 + 0.35 * beat})`;
  for (let x = Math.floor(x0 / 44) * 44 + frac(g.t * 0.6) * 44; x < x1; x += 44) ctx.fillRect(x, next - 2, 27, 4);
  g.dirty();
}

/** In front of everybody: the bronze, and the mark for the next of it. */
export function drawBronze(g, view, left, right) {
  const { bronze } = view;
  if (!bronze) return;
  const { ctx } = g;
  const { floor, next, sets } = bronze;
  const y = num(bronze.y, floor);
  const x0 = Math.max(0, left);
  const x1 = Math.min(num(view.mission && view.mission.width, right), right);
  const up = floor - y;
  const set = sets ? clamp01(1 - up / TOP) : 0; // how far it has cooled by now
  if (up > 0) {
    g.world();
    const l = ctx.createLinearGradient(0, y - GLOW, 0, y + 2); l.addColorStop(0, 'rgba(255,140,50,0)'); l.addColorStop(0.6, 'rgba(255,140,50,0.13)'); l.addColorStop(1, 'rgba(255,176,80,0.42)');
    ctx.fillStyle = l;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = (0.85 + 0.1 * Math.sin(g.t * 5.3)) * (1 - 0.8 * set) * clamp01(up / 60);
    ctx.fillRect(x0, y - GLOW, x1 - x0, GLOW + 2);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#cf4d16';
    if (up > DEEP - 8) ctx.fillRect(x0, y + DEEP - 8, x1 - x0, up - DEEP + 16);
    ctx.save();
    ctx.beginPath(); ctx.moveTo(x0, floor + 8);
    for (let x = x0; x < x1 + 24; x += 24) ctx.lineTo(x, y + 2.2 * Math.sin(x * 0.021 + g.t * 1.9) + 1.4 * Math.sin(x * 0.047 - g.t * 2.7)); // it is thick
    ctx.lineTo(x1, floor + 8); ctx.closePath(); ctx.clip();
    const drift = g.t * 9;
    for (let i = Math.floor((x0 - drift) / SKIN); i * SKIN + drift < x1; i++) g.blit(skinOf(g, ((i % 2) + 2) % 2), i * SKIN + drift, y - 4);
    ctx.restore();
    g.dirty();
    for (let i = 0; i < 9; i++) { // it has not finished
      const p = frac(g.t * 0.7 + i * 0.37);
      const x = x0 + (x1 - x0) * rand2(i, Math.floor(g.t * 0.7 + i * 0.37));
      ctx.globalAlpha = (1 - p) * (1 - set);
      g.blitK(splash(g), x, y + 4 - 26 * Math.sin(p * Math.PI) * rand2(i, 5), splash(g).up * (0.1 + 0.12 * p));
    }
    ctx.globalAlpha = 1;
  }
  if (sets) { // and there is a floor again
    ctx.globalAlpha = set;
    if (up > 0) { g.world(); ctx.fillStyle = '#6e4a1e'; ctx.fillRect(x0, y - 1, x1 - x0, up + 8); g.dirty(); }
    for (let i = Math.floor(x0 / SKIN); i * SKIN < x1; i++) g.blit(castOf(g, i === 3 ? 1 : (i % 2) * 2), i * SKIN, y + 1);
    ctx.globalAlpha = 1;
    return;
  }
  if (next === null) return;
  const warn = num(bronze.warn);
  if (warn > 0) marked(g, x0, x1, y, next, warn);
  if (warn === 0 || warn > 0.75) for (const x of [WIDE * 0.6, num(view.mission && view.mission.width) - WIDE * 0.6]) if (x > left && x < right) pour(g, x, floor - 760, y + 4);
}
