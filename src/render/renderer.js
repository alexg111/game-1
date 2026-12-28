// The renderer: draws one frame of the game from a ViewState (src/shared/contracts.js) onto a canvas.
//
//   const r = createRenderer(canvas);
//   r.resize();                       // after the canvas element changes size (the canvas must be sized by CSS)
//   await r.prepare(mission, onProgress, hero); // optional: bakes what the mission will draw, a slice at a time
//   r.draw(view, dtSeconds);          // one frame; also advances the renderer's own effects
//   r.camera                          // { x, y, scale }: world position of the view's top-left corner, CSS px per world px
//   r.screenToWorld(clientX, clientY) // -> { x, y } in world pixels, for mouse aiming
//
// The logical view is VIEW_W x VIEW_H view pixels, scaled to fit the canvas and letterboxed. The backdrop and the HUD
// are drawn in view pixels; the world is drawn ZOOM times larger (camera.js), so less of it shows. The renderer reads
// the ViewState and never writes to it; everything it remembers between frames (camera, particles, banners) is
// its own. Missing optional fields and unknown event types are tolerated.
//
// Layers, back to front: backdrop (sky, moon, clouds, hills) / world (tower, decor, gates, platforms, ground) /
// scene (spawners, areas, enemies, pickups, shots, projectiles, heroes) / effects / the air (light and dark over the
// whole picture) / HUD.
//
// Everything in the world is painted once, under the light the mission asks for (mission.decor.light), into sprites
// kept in g.cache. A layer may offer warm(g, mission, hero): a list of small functions that each bake a sprite or two.

import { FX, LIGHT, VIEW_H, VIEW_W } from '../shared/contracts.js';
import { drawAir } from './art/air.js';
import { warmTextures } from './art/tex.js';
import { createBackdrop } from './backdrop.js';
import { createCavern } from './cavern.js';
import { createCamera, floorUnder, SEEN_W, ZOOM } from './camera.js';
import { createFx } from './fx.js';
import { createGfx } from './gfx.js';
import { createHud } from './hud.js';
import { INK } from './palette.js';
import { createScene } from './scene.js';
import { clamp, list, num, table } from './util.js';
import { createTower } from './tower.js';
import { createWorkshop } from './workshop.js';
import { createWorld } from './world.js';

/** Most device pixels drawn per view pixel: the backing store never exceeds 2560 x 1440. */
const MAX_PIXEL_SCALE = 2;
const CULL = 180; // world px beyond the view edges that are still drawn
const SLICE_MS = 24; // how long prepare() bakes before it lets the page breathe
const lightOf = (mission) => mission.decor && mission.decor.light;
/** How much of a holdout's night is over, 0..1: it stays dark for a while, and then it does not. Everywhere else it is day. */
function dayOf(mission, hud) {
  const zone = [LIGHT.DAWN, LIGHT.SKYLIGHT, LIGHT.EMBERS, LIGHT.REVEILLE].includes(lightOf(mission)) && list(mission.zones)[0];
  const o = hud && hud.objective;
  if (!zone || !zone.lock || !(zone.lock.seconds > 0) || !o || o.gateOpen || typeof o.timeLeft !== 'number') return 1;
  return clamp((1 - o.timeLeft / zone.lock.seconds - 0.3) / 0.7, 0, 1) ** 1.5;
}
const NO_VIEW = Object.freeze({});
const NO_MISSION = Object.freeze({ width: VIEW_W, groundY: 600 });

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const g = createGfx(ctx);
  const camera = createCamera();
  const sky = createBackdrop();
  const indoors = table({ warren: createCavern(), clockwork: createWorkshop() }); // a faction with no sky over it
  const behind = (mission) => (mission && indoors[mission.faction]) || sky;
  const road = createWorld();
  const tower = createTower();
  const worldOf = (mission) => (mission && mission.decor && ['belfry', 'shaft', 'works', 'keep'].includes(mission.decor.theme) ? tower : road);
  const scene = createScene({ prewarm: true });
  const fx = createFx();
  const hud = createHud();
  const hooks = { bell: null, camX: 0, camY: 0 };
  let S = 0; // device pixels per view pixel
  let lbx = 0; // device position of the view's top-left corner (the letterbox offset)
  let lby = 0;
  let lastView = null;
  let lastEvents = null;

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const cssW = rect.width || canvas.width || VIEW_W;
    const cssH = rect.height || canvas.height || VIEW_H;
    const cssScale = Math.min(cssW / VIEW_W, cssH / VIEW_H) || 1;
    const dpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
    const ratio = Math.min(dpr, MAX_PIXEL_SCALE / cssScale);
    const w = Math.max(1, Math.round(cssW * ratio));
    const h = Math.max(1, Math.round(cssH * ratio));
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    const was = S;
    S = Math.min(w / VIEW_W, h / VIEW_H);
    g.scale(S, S !== was); // the world's sprites are kept under a scale of their own
    g.dirty();
    lbx = Math.round((w - VIEW_W * S) / 2);
    lby = Math.round((h - VIEW_H * S) / 2);
    camera.scale = cssScale * ZOOM;
  }

  function screenToWorld(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const sc = Math.min(rect.width / VIEW_W, rect.height / VIEW_H) || 1;
    return {
      x: camera.x + (clientX - rect.left - (rect.width - VIEW_W * sc) / 2) / (sc * ZOOM),
      y: camera.y + (clientY - rect.top - (rect.height - VIEW_H * sc) / 2) / (sc * ZOOM),
    };
  }

  /**
   * Bake what a mission will draw before it starts, so that nothing stalls once it has. Safe to skip: whatever has not
   * been baked is baked when it is first drawn.
   * @param {(share:number) => void} [onProgress] told how far along it is, 0..1
   * @param {{classId:string, look:object, element:string|null}} [hero] who is going: the class, HeroStats.look and the primary's element
   */
  async function prepare(mission, onProgress, hero) {
    g.light(lightOf(mission));
    const kit = g.kit;
    const jobs = [...warmTextures()];
    for (const [layer, zoom] of [[behind(mission), 1], [worldOf(mission), ZOOM], [scene, ZOOM], [fx, ZOOM], [hud, 1]]) {
      g.scale(S * zoom);
      for (const job of layer.warm(g, mission, hero)) jobs.push(() => { g.scale(S * zoom); job(); });
    }
    for (let i = 0; i < jobs.length && g.kit === kit;) {
      const until = performance.now() + SLICE_MS;
      do jobs[i++](); while (i < jobs.length && performance.now() < until);
      if (onProgress) onProgress(i / jobs.length);
      await new Promise((next) => setTimeout(next));
    }
  }

  function draw(view, dtSeconds) {
    const v = view && typeof view === 'object' ? view : NO_VIEW;
    const dt = clamp(num(dtSeconds, 1 / 60), 0, 0.1);
    const mission = v.mission && typeof v.mission === 'object' ? v.mission : NO_MISSION;
    g.t += dt;
    g.dirty();
    g.scale(S);
    g.light(lightOf(mission));

    let me = null;
    for (const h of list(v.heroes)) if (h && h.id === v.me) me = h;
    camera.follow(me, mission, dt);
    const world = worldOf(mission);
    const floor = world === tower && me ? floorUnder(mission, num(me.y)) : num(mission.groundY, 600);

    // Events first, so a shake or a banner they start is already in this frame. A view drawn again (the game is
    // paused and redraws the frame it has) must not replay its events.
    if (v !== lastView || v.events !== lastEvents) {
      lastView = v;
      lastEvents = v.events;
      hooks.bell = world.bellPosition(mission);
      hooks.camX = camera.x;
      hooks.camY = camera.y;
      for (const ev of list(v.events)) {
        if (!ev || typeof ev !== 'object') continue;
        if (ev.type === FX.TOLL) { world.toll(); behind(mission).startle(); }
        fx.on(ev, v, hooks);
        hud.on(ev, v);
      }
    }
    fx.update(dt, floor - 4);

    const shx = Math.round(fx.shakeX(g.t) * S);
    const shy = Math.round(fx.shakeY(g.t) * S);
    const left = camera.x - CULL;
    const right = camera.x + SEEN_W + CULL;

    const day = dayOf(mission, v.hud);

    behind(mission).draw(g, camera, mission, dt, lbx, lby, shx, shy, day);
    g.scale(S * ZOOM);
    g.origin(lbx - Math.round(camera.x * g.S) + shx, lby - Math.round(camera.y * g.S) + shy);
    world.draw(g, v, camera, dt, day);
    scene.draw(g, v, left, right, fx, floor, world.lamps(mission, left, right));
    fx.draw(g, left, right, camera.y + VIEW_H / ZOOM / 2);

    g.scale(S);
    g.origin(lbx, lby);
    drawAir(g, day);
    const hp = v.hud && num(v.hud.maxHp) > 0 ? num(v.hud.hp) / v.hud.maxHp : 1;
    fx.drawScreen(g, hp > 0 && hp <= 0.25);
    hud.draw(g, v, dt, camera.x, camera.y);

    if (lbx > 0 || lby > 0) { // letterbox bars, over anything that spilled past the view
      g.dev();
      ctx.fillStyle = INK;
      const cw = canvas.width;
      const ch = canvas.height;
      if (lbx > 0) { ctx.fillRect(0, 0, lbx, ch); ctx.fillRect(cw - lbx, 0, lbx, ch); }
      if (lby > 0) { ctx.fillRect(0, 0, cw, lby); ctx.fillRect(0, ch - lby, cw, lby); }
    }
  }

  // text is baked into sprites: bake it again once the web fonts arrive
  if (typeof document !== 'undefined' && document.fonts && document.fonts.addEventListener) {
    document.fonts.addEventListener('loadingdone', () => g.flushText());
  }

  resize();
  return { resize, prepare, draw, camera, screenToWorld };
}
