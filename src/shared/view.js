// What a hero's screen shows: how close the camera sits and where it settles. The camera (render/camera.js) follows these
// rules, and the horde goes by them too, so that nobody shoots at a hero from somewhere that hero cannot see.

import { VIEW_H, VIEW_W } from './contracts.js';
import { clamp } from './math.js';

/** Screen y of the ground surface, in logical view pixels. */
export const GROUND_SCREEN_Y = 600;
/** View pixels per world pixel: how close the camera sits. The backdrop and the HUD are not magnified. */
export const ZOOM = 7 / 6;
/** World pixels from one side of the view to the other, and from top to bottom. */
export const SEEN_W = VIEW_W / ZOOM;
export const SEEN_H = VIEW_H / ZOOM;
/** px the view leads toward the aim direction */
export const LOOK_AHEAD = 120;

const CLIMB_LINE = 330; // screen y a climbing hero is not let above
const RISE_FROM = 340; // feet this far above the ground start to lift the view, just under the highest ledge
const RISE_EASE = 80; // px over which it comes to climb as fast as the hero does

/** Whether a mission goes up instead of along. */
export const isTower = (mission) => !!mission && !!mission.zones && !!mission.zones[0] && mission.zones[0].floor !== undefined;
/** The floors of a tower, lowest first. */
export const floorsOf = (mission) => [...new Set((mission.zones || []).map((z) => z.floor))].sort((a, b) => b - a);
/** The floor of a tower that somebody at height `y` is over, or the bronze that is over that one by now (MissionDef.flooded): what the view, the shadows and falling debris go by. */
export const floorUnder = (mission, y) => {
  if (y - 1 <= mission.flooded) return mission.flooded;
  const all = floorsOf(mission);
  return all.filter((f) => f >= y - 1).at(-1) ?? all[0];
};

/** The ground, or in a tower the floor, under somebody at height `y`. */
export const floorBelow = (mission, y) => (isTower(mission) ? floorUnder(mission, y) : mission.groundY);
/** The rock over somebody at height `y`: the y of its underside, or -Infinity where there is only sky. */
export const roofOver = (mission, y) => (mission.roof ? floorBelow(mission, y) - mission.roof : -Infinity);

/** px further up that there is rock again over a hole in the roof (MissionDef.holes) */
export const HOLE = 90;
/** Is there a hole at `x` in the rock over somebody at height `y`? */
export const holeOver = (mission, x, y) => Boolean(mission.holes) && mission.holes.some((h) => x > h.x0 && x < h.x1 && h.y === roofOver(mission, y));

const EDGE = 12; // px past the end of a rock at which it is still in the way of somebody
/** The rock at `x`, where it may hang lower (a platform with `hangs`), or have come down. */
export function ceilingOver(mission, x, y) {
  let at = roofOver(mission, y) - (holeOver(mission, x, y) ? HOLE : 0);
  for (const p of mission.platforms) if (p.hangs && x > p.x - EDGE && x < p.x + p.w + EDGE) at = Math.max(at, p.y + p.h);
  return at;
}

/** World y of the top of the view, once it has settled on a hero whose feet are at `y`. */
export function viewTop(mission, groundY, y) {
  if (isTower(mission)) return Math.min(floorUnder(mission, y) - GROUND_SCREEN_Y / ZOOM, y - CLIMB_LINE / ZOOM);
  const over = Math.max(0, groundY - y - RISE_FROM);
  const rise = over < RISE_EASE ? (over * over) / (2 * RISE_EASE) : over - RISE_EASE / 2;
  return groundY - GROUND_SCREEN_Y / ZOOM - rise;
}

/** Is (x, y) on the screen of a hero at (hx, hy), and `margin` px clear of its edges, whichever way that hero looks? */
export function surelySeen(mission, hx, hy, x, y, margin) {
  const last = Math.max(0, mission.width - SEEN_W);
  const left = clamp(hx + LOOK_AHEAD - SEEN_W / 2, 0, last);
  const right = clamp(hx - LOOK_AHEAD - SEEN_W / 2, 0, last) + SEEN_W;
  const top = viewTop(mission, mission.groundY, hy);
  return x >= left + margin && x <= right - margin && y >= top + margin && y <= top + SEEN_H - margin;
}

/** Is x off the screen of a hero at hx by at least `margin` px, whichever way that hero looks? */
export function surelyUnseen(mission, hx, x, margin) {
  const last = Math.max(0, mission.width - SEEN_W);
  return x < clamp(hx - LOOK_AHEAD - SEEN_W / 2, 0, last) - margin || x > clamp(hx + LOOK_AHEAD - SEEN_W / 2, 0, last) + SEEN_W + margin;
}
