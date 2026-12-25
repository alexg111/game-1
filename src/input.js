// Keyboard and mouse to HeroInput. Browser only.

const GAME_KEYS = new Set([
  'KeyA', 'KeyD', 'KeyW', 'KeyS', 'KeyE', 'KeyQ', 'KeyF', 'KeyR', 'Space',
  'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'ShiftLeft', 'ShiftRight',
]);

/**
 * @param {HTMLCanvasElement} canvas
 * @param {(clientX:number, clientY:number) => {x:number, y:number}} toWorld
 */
export function createInput(canvas, toWorld) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, seen: false, left: false, right: false };
  let onPause = () => {};

  const clear = () => { keys.clear(); mouse.left = false; mouse.right = false; };

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Escape') { onPause(); return; }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (GAME_KEYS.has(e.code)) { e.preventDefault(); keys.add(e.code); }
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', clear);
  window.addEventListener('mousemove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.seen = true; });
  canvas.addEventListener('mousedown', (e) => {
    canvas.focus();
    if (e.button === 0) mouse.left = true;
    if (e.button === 2) mouse.right = true;
    e.preventDefault();
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) mouse.left = false;
    if (e.button === 2) mouse.right = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  const held = (...codes) => codes.some((c) => keys.has(c));

  return {
    clear,
    /** @param {() => void} fn called when Escape is pressed */
    setPauseHandler(fn) { onPause = fn; },
    /**
     * @param {{x:number, y:number, facing:number}|null} hero the player's hero, used to aim before the mouse has moved
     * @returns {import('./shared/contracts.js').HeroInput}
     */
    read(hero) {
      const aim = mouse.seen ? toWorld(mouse.x, mouse.y)
        : { x: (hero ? hero.x + hero.facing * 240 : 0), y: (hero ? hero.y - 40 : 0) };
      return {
        moveX: (held('KeyD', 'ArrowRight') ? 1 : 0) - (held('KeyA', 'ArrowLeft') ? 1 : 0),
        down: held('KeyS', 'ArrowDown'),
        jump: held('Space', 'KeyW', 'ArrowUp'),
        aimX: aim.x,
        aimY: aim.y,
        fire: mouse.left,
        heavy: mouse.right || held('KeyR'),
        dodge: held('ShiftLeft', 'ShiftRight'),
        shove: held('KeyE'),
        ability: held('KeyQ'),
        interact: held('KeyF'),
      };
    },
  };
}
