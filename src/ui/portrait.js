// A standing hero for the class switcher and the loadout. The picture is the renderer's
// (src/render/portrait.js, drawPortrait): the camp only supplies a canvas sized by CSS. If that module is
// missing, or throws for a look it does not know, a round class emblem stands in.

import { h } from './dom.js';
import { classEmblem } from './icons.js';

let drawPortrait; // undefined: not asked yet; null: not there; a function: the renderer's
let asking = null;

function ask() {
  if (!asking) {
    asking = import(new URL('../render/portrait.js', import.meta.url).href)
      .then((module) => { drawPortrait = module && typeof module.drawPortrait === 'function' ? module.drawPortrait : null; })
      .catch(() => { drawPortrait = null; });
  }
  return asking;
}

const painters = new WeakMap();

/**
 * @param {string} classId
 * @param {import('../shared/contracts.js').HeroStats['look']} look
 * @param {{pose?:string, close?:boolean, ready?:Promise<void>}} [options]  `close`: head and shoulders, for a thumbnail; `ready`: resolves once the stylesheet has given the canvas its size
 * @returns {HTMLElement} a .bb-portrait box; its size comes from CSS
 */
export function portrait(classId, look, { pose = 'idle', close = false, ready } = {}) {
  const wrap = h('span', { class: 'bb-portrait', 'aria-hidden': 'true' });
  const emblem = () => { wrap.replaceChildren(classEmblem(classId)); };
  const paint = () => {
    if (!wrap.isConnected) return;
    if (!drawPortrait) { if (!wrap.querySelector('.bb-emblem')) emblem(); return; }
    let canvas = wrap.querySelector('canvas');
    if (!canvas) {
      canvas = document.createElement('canvas');
      wrap.replaceChildren(canvas);
    }
    try {
      drawPortrait(canvas, { classId, look, pose, close });
    } catch {
      emblem();
    }
  };
  painters.set(wrap, paint);
  if (drawPortrait === null) emblem();
  else if (drawPortrait === undefined) { emblem(); Promise.all([ask(), ready]).then(paint); } else Promise.resolve(ready).then(paint);
  return wrap;
}

/** Draw every portrait under `root` again: their boxes change size with the window. */
export function repaintPortraits(root) {
  for (const wrap of root.querySelectorAll('.bb-portrait')) {
    const paint = painters.get(wrap);
    if (paint) paint();
  }
}
