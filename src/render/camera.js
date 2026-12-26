// The camera: follows one hero with a little look-ahead toward the aim, eases instead of snapping, and never
// shows anything beyond the mission's ends. The ground sits on the same screen line, as in the mockup, which leaves
// the soil strip free for the bottom of the HUD; only a hero far above it takes the view up with them. In a tower the
// floor the hero is on sits there instead, and the view goes up with them as they climb.

import { GROUND_SCREEN_Y, LOOK_AHEAD, SEEN_W, ZOOM, isTower, viewTop } from '../shared/view.js';
import { clamp, num } from './util.js';

export { GROUND_SCREEN_Y, SEEN_W, ZOOM, floorUnder, floorsOf, isTower } from '../shared/view.js'; // its distance and where it settles: the horde goes by them too

const LOOK_RATE = 3.2; // how fast the lead swings over, 1/s
const FOLLOW_RATE = 9; // how fast the view catches up with the hero, 1/s
const CLIMB_RATE = 5; // how fast the view follows them up, 1/s
const SNAP_DISTANCE = 900; // farther than this is a teleport: cut instead of gliding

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
    const want = me ? foot - viewTop(mission, groundY, num(me.y, groundY)) : 0;
    if (me && isTower(mission) && ready) cam.rise += (want - cam.rise) * (1 - Math.exp(-dt * CLIMB_RATE));
    else cam.rise = want;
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
