// A controller to HeroInput, and to the menus. Browser only; what its buttons mean is in read.js, where a push goes in steer.js.
// Left stick runs, right stick aims. Off the right stick it aims at the nearest enemy, as a thumb on a phone does (touch/aim.js).
import { createThumbAim } from '../touch/aim.js';
import { setMode as setTouchMode } from '../touch/touch.js';
import { createMenu } from './menu.js';
import { PAD, createRepeat, inUse, menuPush, readPads, toPlay } from './read.js';

const SCROLL = 900; // px a second

/** Is the player using a controller? Like touchMode, it follows what was used last. A change is told to the window as 'bb-pad'. */
export const padMode = { on: false };
function setMode(on) {
  if (on === padMode.on) return;
  padMode.on = on;
  if (on) setTouchMode(false);
  document.documentElement.classList.toggle('bb-pad', on);
  window.dispatchEvent(new Event('bb-pad'));
}

/** @param {HTMLElement} root the #ui element @param {() => void} tap called on every press */
export function createPad(root, tap) {
  const menu = createMenu(root);
  const pick = createThumbAim();
  const repeat = createRepeat();
  let state = readPads([]);
  let stale = new Set(); // still held from the menu: A on "Carry on" is not a jump
  let inMenu = true;

  window.addEventListener('keydown', (e) => { if (e.isTrusted) setMode(false); }, true); // (the ones menu.js makes up are not)
  window.addEventListener('pointerdown', () => setMode(false), true);
  window.addEventListener('pointermove', (e) => { if (e.movementX || e.movementY) setMode(false); }, true);
  window.addEventListener('gamepaddisconnected', () => { if (padMode.on && !inMenu) menu.back(); }); // a flat battery is no reason to die

  return {
    /** Once a frame, before the fight. @param {number} now in ms @param {number} dt in seconds @param {boolean} screen is one up? */
    poll(now, dt, screen) {
      const before = state.down;
      let pads = [];
      try { pads = navigator.getGamepads(); } catch { /* a page inside another page may not be allowed to look */ }
      state = readPads(pads);
      const { down } = state;
      inMenu = screen;
      stale = screen ? down : new Set([...stale].filter((b) => down.has(b)));
      const pressed = (name) => down.has(PAD[name]) && !before.has(PAD[name]);
      if ([...down].some((b) => !before.has(b))) tap();

      const waking = !padMode.on && inUse(state);
      if (waking) setMode(true);
      const push = repeat(menuPush(state), now, screen && !waking);
      if (!screen) { if (pressed('START')) menu.back(); return; }
      if (waking) { menu.wake(); return; } // the first press only shows what the next one would do
      if (push) menu.move(push);
      if (pressed('A')) menu.press();
      else if (pressed('B') || pressed('START')) menu.back();
      else if (pressed('LB')) menu.tab(-1);
      else if (pressed('RB')) menu.tab(1);
      if (Math.abs(state.right.y) > 0.2) menu.scroll(state.right.y * SCROLL * dt);
    },
    /** @returns {import('../shared/contracts.js').HeroInput} */
    read(view, stats) {
      const { drag, ...input } = toPlay({ ...state, down: new Set([...state.down].filter((b) => !stale.has(b))) });
      const me = view.heroes.find((h) => h.id === view.me);
      return { ...input, ...pick(view, stats, drag, input.moveX, !input.fire && me.charge === 0) };
    },
  };
}
