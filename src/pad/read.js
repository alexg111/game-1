// What the sticks and buttons of a controller mean, in the fight and in the menus. No DOM.
import { clamp } from '../shared/math.js';

/** Button numbers of the browsers' "standard" layout, by their names on an Xbox controller. */
export const PAD = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, START: 9, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };
const FULL = 0.7; // of the way out: full speed from here, so that a stick pushed at a slant still runs
const REST = 0.2; // a worn stick does not come to rest quite in the middle
const AIM = 0.4; // more than that for aiming: a stick that springs back goes a little past the middle
const PUSH = 0.5; // a push through a menu
const FIRST = 400; // ms before a push that is held counts again,
const AGAIN = 110; // and between the times after that

/** Every controller there is, as one: which buttons are down, and each stick from whichever pushes it furthest. */
export function readPads(pads) {
  const state = { down: new Set(), left: { x: 0, y: 0 }, right: { x: 0, y: 0 } };
  for (const pad of pads) {
    if (!pad || !pad.connected || pad.mapping !== 'standard') continue; // (any other layout has its buttons who knows where)
    pad.buttons.forEach((button, i) => { if (button.pressed) state.down.add(i); });
    ['left', 'right'].forEach((side, i) => {
      const [x, y] = [pad.axes[i * 2], pad.axes[i * 2 + 1]];
      if (Math.hypot(x, y) > Math.hypot(state[side].x, state[side].y)) state[side] = { x, y };
    });
  }
  return state;
}

/** Has anybody touched it? */
export const inUse = ({ down, left, right }) => down.size > 0 || Math.hypot(left.x, left.y) > PUSH || Math.hypot(right.x, right.y) > PUSH;

/** The fight's half of it: HeroInput but for the aim point, which `drag` (a direction in radians, or null) is for. */
export function toPlay({ down, left, right }) {
  return {
    moveX: Math.abs(left.x) < REST ? 0 : clamp(left.x / FULL, -1, 1),
    down: left.y > 0.6 && left.y > Math.abs(left.x),
    drag: Math.hypot(right.x, right.y) > AIM ? Math.atan2(right.y, right.x) : null,
    jump: down.has(PAD.A) || down.has(PAD.LB), // (LB, so that the right thumb can stay on its stick)
    fire: down.has(PAD.RT),
    heavy: down.has(PAD.LT),
    dodge: down.has(PAD.RB),
    shove: down.has(PAD.X),
    ability: down.has(PAD.Y),
    interact: down.has(PAD.B),
  };
}

/** Which way a menu is being pushed: 'up', 'down', 'left', 'right' or null. */
export function menuPush({ down, left: { x, y } }) {
  for (const way of ['up', 'down', 'left', 'right']) if (down.has(PAD[way.toUpperCase()])) return way;
  if (Math.hypot(x, y) < PUSH) return null;
  if (Math.abs(x) > Math.abs(y)) return x > 0 ? 'right' : 'left';
  return y > 0 ? 'down' : 'up';
}

/** A push counts once, and over and over if it is held. One that was there before the menu was does not count. */
export function createRepeat() {
  let held = null;
  let next = 0;
  /** Once a frame. @param {string|null} push @param {number} now in ms @param {boolean} menu is there one to move through? */
  return (push, now, menu) => {
    if (push !== held) {
      held = push;
      next = menu ? now + FIRST : Infinity;
      return menu ? push : null;
    }
    if (!push || now < next) return null;
    next = now + AGAIN;
    return push;
  };
}
