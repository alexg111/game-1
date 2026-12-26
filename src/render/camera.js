// The camera: follows one hero with a little look-ahead toward the aim, eases instead of snapping, and never
// shows anything beyond the mission's ends. On a road it does not scroll vertically: the ground always sits on the same
// screen line, as in the mockup, which leaves the soil strip free for the bottom of the HUD. In a tower the floor the
// hero is on sits there instead, and the view goes up with him as he climbs.

import { VIEW_W } from '../shared/contracts.js';
import { clamp, list, num } from './util.js';

/** Screen y of the ground surface, in logical view pixels. */
export const GROUND_SCREEN_Y = 600;

const LOOK_AHEAD = 120; // px the view leads toward the aim direction
const LOOK_RATE = 3.2; // how fast the lead swings over, 1/s
const FOLLOW_RATE = 9; // how fast the view catches up with the hero, 1/s
const CLIMB_LINE = 330; // screen y a climbing hero is not let above
const CLIMB_RATE = 5; // how fast the view follows him up, 1/s
const SNAP_DISTANCE = 900; // farther than this is a teleport: cut instead of gliding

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
    /** CSS pixels per world pixel; set by the renderer on resize */
    scale: 1,
  };
  let look = 0;
  let ready = false;
  let lastMission = null;

  /** Move toward the hero. `me` may be missing; the camera then holds still. */
  cam.follow = (me, mission, dt) => {
    const width = num(mission && mission.width, VIEW_W);
    if (mission !== lastMission) { lastMission = mission; ready = false; }
    const tower = me && mission && mission.zones && mission.zones[0] && mission.zones[0].floor !== undefined;
    if (!tower) cam.y = num(mission && mission.groundY, GROUND_SCREEN_Y) - GROUND_SCREEN_Y;
    else {
      const want = Math.min(floorUnder(mission, num(me.y)) - GROUND_SCREEN_Y, num(me.y) - CLIMB_LINE);
      cam.y = ready ? cam.y + (want - cam.y) * (1 - Math.exp(-dt * CLIMB_RATE)) : want;
    }
    const maxX = width - VIEW_W;
    if (maxX <= 0) { cam.x = maxX / 2; ready = true; return; } // a mission narrower than the view is centred
    if (!me) {
      if (!ready) { cam.x = clamp(num(mission && mission.start && mission.start.x) - VIEW_W / 2, 0, maxX); ready = true; }
      return;
    }
    const wantLook = Math.cos(num(me.aim, me.facing < 0 ? Math.PI : 0)) * LOOK_AHEAD;
    const hx = num(me.x);
    if (!ready || Math.abs(hx - (cam.x + VIEW_W / 2)) > SNAP_DISTANCE) {
      look = wantLook;
      cam.x = clamp(hx + look - VIEW_W / 2, 0, maxX);
      ready = true;
      return;
    }
    look += (wantLook - look) * (1 - Math.exp(-dt * LOOK_RATE));
    const target = clamp(hx + look - VIEW_W / 2, 0, maxX);
    cam.x += (target - cam.x) * (1 - Math.exp(-dt * FOLLOW_RATE));
  };

  return cam;
}
