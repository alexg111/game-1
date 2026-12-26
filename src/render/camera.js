// The camera: follows one hero with a little look-ahead toward the aim, eases instead of snapping, and never
// shows anything beyond the mission's ends. The ground sits on the same screen line, as in the mockup, which leaves
// the soil strip free for the bottom of the HUD; only a hero far above it takes the view up with them. In a tower the
// floor the hero is on sits there instead, and the view goes up with them as they climb.

import { VIEW_W } from '../shared/contracts.js';
import { clamp, list, num } from './util.js';

/** Screen y of the ground surface, in logical view pixels. */
export const GROUND_SCREEN_Y = 600;
/** View pixels per world pixel: how close the camera sits. The backdrop and the HUD are not magnified. */
export const ZOOM = 7 / 6;
/** World pixels from one side of the view to the other. */
export const SEEN_W = VIEW_W / ZOOM;

const LOOK_AHEAD = 120; // px the view leads toward the aim direction
const LOOK_RATE = 3.2; // how fast the lead swings over, 1/s
const FOLLOW_RATE = 9; // how fast the view catches up with the hero, 1/s
const CLIMB_LINE = 330; // screen y a climbing hero is not let above
const CLIMB_RATE = 5; // how fast the view follows them up, 1/s
const SNAP_DISTANCE = 900; // farther than this is a teleport: cut instead of gliding
const RISE_FROM = 340; // feet this far above the ground start to lift the view, just under the highest ledge
const RISE_EASE = 80; // px over which it comes to climb as fast as the hero does

/** Whether a mission goes up instead of along. */
export const isTower = (mission) => !!mission && !!mission.zones && !!mission.zones[0] && mission.zones[0].floor !== undefined;
/** The floors of a tower, lowest first. */
export const floorsOf = (mission) => [...new Set(list(mission && mission.zones).map((z) => z.floor))].sort((a, b) => b - a);
/** The floor of a tower that somebody at height `y` is over: what the view, the shadows and falling debris go by. */
export const floorUnder = (mission, y) => { const all = floorsOf(mission); return all.filter((f) => f >= y - 1).at(-1) ?? all[0]; };

export function createCamera() {
  const cam = {
    /** world x of the left edge of the view */
    x: 0,
    /** world y of the top edge of the view */
    y: 0,
    /** how far the view has gone up from where the ground sits on its line, in world px */
    rise: 0,
    /** CSS pixels per world pixel; set by the renderer on resize */
    scale: 1,
  };
  let look = 0;
  let ready = false;
  let lastMission = null;

  /** Move toward the hero. `me` may be missing; the camera then holds still. */
  cam.follow = (me, mission, dt) => {
    const width = num(mission && mission.width, SEEN_W);
    const groundY = num(mission && mission.groundY, GROUND_SCREEN_Y);
    const foot = groundY - GROUND_SCREEN_Y / ZOOM;
    if (mission !== lastMission) { lastMission = mission; ready = false; }
    if (me && isTower(mission)) {
      const want = foot - Math.min(floorUnder(mission, num(me.y)) - GROUND_SCREEN_Y / ZOOM, num(me.y) - CLIMB_LINE / ZOOM);
      cam.rise = ready ? cam.rise + (want - cam.rise) * (1 - Math.exp(-dt * CLIMB_RATE)) : want;
    } else {
      const over = me ? Math.max(0, groundY - num(me.y, groundY) - RISE_FROM) : 0;
      cam.rise = over < RISE_EASE ? (over * over) / (2 * RISE_EASE) : over - RISE_EASE / 2;
    }
    cam.y = foot - cam.rise;
    const maxX = width - SEEN_W;
    if (maxX <= 0) { cam.x = maxX / 2; ready = true; return; } // a mission narrower than the view is centred
    if (!me) {
      if (!ready) { cam.x = clamp(num(mission && mission.start && mission.start.x) - SEEN_W / 2, 0, maxX); ready = true; }
      return;
    }
    const wantLook = Math.cos(num(me.aim, me.facing < 0 ? Math.PI : 0)) * LOOK_AHEAD;
    const hx = num(me.x);
    if (!ready || Math.abs(hx - (cam.x + SEEN_W / 2)) > SNAP_DISTANCE) {
      look = wantLook;
      cam.x = clamp(hx + look - SEEN_W / 2, 0, maxX);
      ready = true;
      return;
    }
    look += (wantLook - look) * (1 - Math.exp(-dt * LOOK_RATE));
    const target = clamp(hx + look - SEEN_W / 2, 0, maxX);
    cam.x += (target - cam.x) * (1 - Math.exp(-dt * FOLLOW_RATE));
  };

  return cam;
}
