// The part of the HUD that is about the others in a party: how each of them is, which way they are when they are out of sight, and
// what is said when somebody goes down. hud.js calls it; for whoever is alone there is nothing to draw.

import { VIEW_W } from '../shared/contracts.js';
import { heart, liveBar, put, sign, stud, BLOOD, CREAM, GILT, GREEN, INK } from './art/ui.js';
import { rgba } from './art/color.js';
import { ZOOM } from './camera.js';
import { className } from './names.js';
import { TAU } from './shapes.js';
import { clamp, clamp01, list, num } from './util.js';

const ROW = 21; // px from one of them to the next
const BAR = 74; // px from their name to their health
const SHORT = 92; // px of health
const EDGE = 20; // px inside the view that still counts as out of sight

/** Said once a mission each, the first time. */
export const DOWN_LINES = Object.freeze(['Down you go.', 'Lie still and look pitiable. One of the others can get you up.']);
export const FRIEND_LINES = Object.freeze(['One of yours is down.', 'Stand beside them and hold on for three seconds.']);
/** What is over somebody who can be got up. */
export const RAISE = Object.freeze({ name: 'Get them up', does: 'Hold it for three seconds' });

export const othersIn = (view) => list(view.heroes).filter((h) => h && h.id !== view.me);

/** -1 when they are out of sight to the left, 1 to the right, 0 when they can be seen. */
function wayTo(h, camX) {
  const x = (num(h.x) - num(camX)) * ZOOM;
  return x < EDGE ? -1 : x > VIEW_W - EDGE ? 1 : 0;
}

const arrowOf = (g, side, col) => g.sprite(`hud|way${side}|${col}`, -9, -9, 9, 9, (c) => {
  c.fillStyle = col; c.strokeStyle = rgba(INK, 0.94); c.lineWidth = 2.4; c.lineJoin = 'round';
  c.beginPath(); c.moveTo(-side * 4, -5.5); c.lineTo(side * 5.5, 0); c.lineTo(-side * 4, 5.5); c.closePath(); c.stroke(); c.fill();
});

/** The same sort of thing as points at a champion, with a heart on it; for somebody who can be seen (side 0) it points nowhere. */
const fallenOf = (g, side) => g.sprite(`hud|fallen${side}`, -32, -24, 32, 26, (c) => {
  c.fillStyle = BLOOD; c.strokeStyle = INK; c.lineWidth = 1.6; c.lineJoin = 'round';
  if (side) { c.beginPath(); c.moveTo(side * 15, -10); c.lineTo(side * 28, 0); c.lineTo(side * 15, 10); c.closePath(); c.fill(); c.stroke(); }
  stud(c, g.kit.K, 0, 0, 18, false);
  c.strokeStyle = rgba(CREAM, 0.95); c.lineWidth = 1.8; c.beginPath(); c.arc(0, 0, 18, 0, TAU); c.stroke();
  heart(c, g.kit.K, 0, 0.6, 9.4);
});

/**
 * A line for each of the others: their name, their health and, out of sight, which way they are; or that they are down, and how far
 * they have been got up.
 * @returns {number} px that what comes below has to make room, against one line
 */
export function drawCompany(g, others, x, y, camX) {
  others.forEach((h, i) => {
    const at = y + i * ROW;
    put(g, sign(g, className(h.classId), 14), x, at);
    liveBar(g, x + BAR, at - 9.5, SHORT, 10, h.down ? num(h.raise) : clamp01(num(h.hp) / Math.max(1, num(h.maxHp, 1))), 0, h.down ? GREEN : BLOOD);
    let next = x + BAR + SHORT + 9;
    if (h.down) next += put(g, sign(g, 'Down', 14, Math.sin(g.t * 8) > 0 ? GILT : CREAM), next, at) + 10;
    const way = camX == null ? 0 : wayTo(h, camX);
    if (way) g.blit(arrowOf(g, way, h.down ? GILT : CREAM), next + 4, at - 4.5);
  });
  return Math.max(0, others.length - 1) * ROW;
}

/** Somebody is down: here, or that way. Nothing over one who is near enough to be got up: hud.js says there what to press. */
export function markFallen(g, others, use, camX, camY) {
  for (const h of others) {
    if (!h.down || (use && use.id === h.id)) continue;
    const way = wayTo(h, camX);
    const beat = Math.sin(g.t * 7);
    if (way) g.blit(fallenOf(g, way), (way < 0 ? 38 : VIEW_W - 38) + way * (2 + 3 * beat), clamp((num(h.y) - camY) * ZOOM - 30, 230, 580));
    else g.blitK(fallenOf(g, 0), (num(h.x) - camX) * ZOOM, (num(h.y) - camY - 70) * ZOOM + 2 * beat, 0.8);
  }
}

/** Small jobs for the renderer's prepare(). */
export const warmCompany = (g) => [() => { fallenOf(g, 0); for (const side of [-1, 1]) { fallenOf(g, side); arrowOf(g, side, CREAM); arrowOf(g, side, GILT); } }];
