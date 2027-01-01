// What lies behind a mission of the Foundry: a hall so long that the far end has weather. Tall windows with the dirt of years on them,
// wheels going round in front of those, and gantries, ladles and rows of unsold bells in front of the wheels. It does the job
// backdrop.js does above ground and cavern.js does below it, in the same way: baked in tiles, each layer scrolling slower than the
// world. Only the wheels move. The colours come from the light's `works` (art/style.js).

import { VIEW_W } from '../shared/contracts.js';
import { FLOOR, MIST_W, MIST_Y, bakeMist } from './backdrop.js';
import { isTower, ZOOM } from './camera.js';
import { finish, makeCanvas } from './sprites.js';
import { TAU } from './shapes.js';
import { clamp, num } from './util.js';
import { mix, rgba } from './art/color.js';
import { glow } from './art/paint.js';
import { hash, rng } from './art/rand.js';
import { pattern } from './art/tex.js';

export const TILE = 400; // view pixels to a tile
const MIST_DRIFT = 6; // px/s
/** From the farthest to the nearest: how fast it goes by, where it starts and where its floor is, in view pixels. A tile is only as tall as what is in it. */
export const LAYERS = [
  { par: 0.08, top: 0, floor: 486 },
  { par: 0.22, top: 40, floor: 528 },
  { par: 0.42, top: 150, floor: 570 },
];
const HALL = 200; // px from one window to the next; two to a tile

const cellsOf = (li, seed, x0, x1) => (size, salt, fn, reach = 260) => {
  for (let k = Math.floor((x0 - reach) / size); k * size < x1 + reach; k++) { const r = rng(Math.floor(hash(k, li * 31 + salt, seed) * 4294967296)); fn(k * size + r() * size * 0.5, r, k); }
};

/** The wall at the far end of everything: windows, buttresses, and the roof they hold up. */
function paintHall(c, K, seed, x0, x1) {
  const { works, air } = K.level;
  const wall = mix(works.wall[0], air.far, 0.3);
  const lit = mix(wall, K.light.keyCol, 0.22);
  const dark = mix(wall, works.back, 0.55);
  c.fillStyle = wall; c.fillRect(x0 - 8, 0, TILE + 16, FLOOR);
  c.save(); c.globalCompositeOperation = 'overlay'; c.globalAlpha = 0.35; c.fillStyle = pattern(c, 'stone', 2.5, 7, 3); c.fillRect(x0 - 8, 0, TILE + 16, FLOOR); c.restore();
  for (let k = Math.floor((x0 - HALL) / HALL); k * HALL < x1 + HALL; k++) {
    const x = k * HALL + HALL / 2;
    const w = 52; const sill = 372; const top = 96;
    const P = new Path2D(); P.moveTo(x - w, sill); P.lineTo(x - w, top + w); P.quadraticCurveTo(x - w, top, x, top); P.quadraticCurveTo(x + w, top, x + w, top + w); P.lineTo(x + w, sill); P.closePath();
    c.strokeStyle = lit; c.lineWidth = 9; c.stroke(P);
    c.save(); c.fillStyle = works.pane; c.fill(P); c.clip(P);
    const g = c.createLinearGradient(0, top, 0, sill); g.addColorStop(0, rgba(works.wall[0], 0.75)); g.addColorStop(0.5, rgba(works.wall[0], 0.3)); g.addColorStop(1, rgba(mix(works.pane, works.fire, 0.35), 0.55)); c.fillStyle = g; c.fillRect(x - w, top, w * 2, sill - top);
    for (let i = 0; i < 5; i++) for (let j = 0; j < 9; j++) { const q = hash(k * 5 + i, j, seed + 3); if (q < 0.3) { c.fillStyle = rgba(q < 0.08 ? works.back : works.wall[0], q < 0.08 ? 0.7 : 0.4); c.fillRect(x - w + i * 21, top + j * 31, 20, 30); } } // some of it has been mended with tin
    c.strokeStyle = rgba(dark, 0.95); c.lineWidth = 2.4; c.beginPath(); for (let i = 1; i < 5; i++) { c.moveTo(x - w + i * 21, top); c.lineTo(x - w + i * 21, sill); } for (let y = top + 31; y < sill; y += 31) { c.moveTo(x - w, y); c.lineTo(x + w, y); } c.stroke();
    c.restore();
    // the light it lets in, slanting
    const s = c.createLinearGradient(x, top, x + 90, FLOOR); s.addColorStop(0, rgba(works.pane, 0.2)); s.addColorStop(1, rgba(works.pane, 0)); c.fillStyle = s; c.beginPath(); c.moveTo(x - w, top + 40); c.lineTo(x + w, top + 20); c.lineTo(x + w + 130, FLOOR); c.lineTo(x - w + 90, FLOOR); c.closePath(); c.fill();
    const bx = k * HALL; const b = c.createLinearGradient(bx - 13, 0, bx + 13, 0); b.addColorStop(0, lit); b.addColorStop(0.5, wall); b.addColorStop(1, dark); c.fillStyle = b; c.fillRect(bx - 13, 60, 26, FLOOR); c.fillStyle = dark; c.fillRect(bx - 18, 84, 36, 9);
  }
  // the roof: iron, and a long way up
  const shade = c.createLinearGradient(0, 0, 0, 150); shade.addColorStop(0, rgba(works.back, 0.98)); shade.addColorStop(1, rgba(works.back, 0)); c.fillStyle = shade; c.fillRect(x0 - 8, 0, TILE + 16, 150);
  c.strokeStyle = rgba(mix(works.back, wall, 0.25), 0.95); c.lineWidth = 5; c.beginPath(); c.moveTo(x0 - 8, 62); c.lineTo(x1 + 8, 62); c.stroke(); c.lineWidth = 2.6; c.beginPath(); for (let k = Math.floor((x0 - 60) / 50); k * 50 < x1 + 60; k++) { c.moveTo(k * 50, 62); c.lineTo(k * 50 + 25, 20); c.lineTo(k * 50 + 50, 62); } c.stroke();
}

/** What is on the floor of it, in the middle distance: engines, chimneys, and the fires they are for. */
function paintEngines(c, K, seed, x0, x1) {
  const { works, air } = K.level;
  const { floor } = LAYERS[1];
  const iron = mix(works.wall[1], air.far, 0.2);
  const lit = mix(iron, K.light.keyCol, 0.2);
  const dark = mix(iron, works.back, 0.6);
  const cells = cellsOf(1, seed, x0, x1);
  c.fillStyle = iron; c.fillRect(x0 - 8, floor, TILE + 16, FLOOR - floor);
  cells(330, 3, (x, r) => { // a boiler on legs, or a stack
    if (r() < 0.45) {
      const w = 26 + r() * 14; const h = 330 + r() * 90; const g = c.createLinearGradient(x - w, 0, x + w, 0); g.addColorStop(0, lit); g.addColorStop(0.5, iron); g.addColorStop(1, dark);
      c.fillStyle = g; c.beginPath(); c.moveTo(x - w, floor + 6); c.lineTo(x - w * 0.62, floor - h); c.lineTo(x + w * 0.62, floor - h); c.lineTo(x + w, floor + 6); c.closePath(); c.fill();
      c.fillStyle = dark; for (let y = floor - h + 24; y < floor; y += 66) c.fillRect(x - w, y, w * 2, 5);
      c.fillStyle = '#ffd9a0'; c.fillRect(x - 9, floor - 42, 18, 26); glow(c, x, floor - 28, 70, works.fire, 0.65);
    } else {
      const w = 74 + r() * 40; const y = floor - 116 - r() * 60; const g = c.createLinearGradient(0, y, 0, y + 84); g.addColorStop(0, lit); g.addColorStop(0.45, iron); g.addColorStop(1, dark);
      c.fillStyle = dark; for (const d of [-0.7, 0.7]) c.fillRect(x + w * d - 5, y + 60, 10, floor - y - 50);
      c.fillStyle = g; c.beginPath(); c.roundRect(x - w, y, w * 2, 84, 40); c.fill();
      c.fillStyle = dark; for (const d of [-0.55, 0, 0.55]) c.fillRect(x + w * d - 3, y, 6, 84);
      c.fillStyle = mix('#efe6cf', iron, 0.35); c.beginPath(); c.arc(x - w * 0.27, y + 40, 12, 0, TAU); c.fill(); c.strokeStyle = dark; c.lineWidth = 2; c.beginPath(); c.moveTo(x - w * 0.27, y + 40); c.lineTo(x - w * 0.27 + 7, y + 34); c.stroke();
      c.fillStyle = dark; c.fillRect(x + w * 0.3, y - 60, 15, 64); glow(c, x + w * 0.3 + 8, y - 72, 26, '#e9eee8', 0.35, 'source-over');
      c.fillStyle = '#ffc27a'; c.fillRect(x + w - 26, y + 34, 16, 18); glow(c, x + w - 18, y + 42, 46, works.fire, 0.7);
    }
  });
  cells(520, 5, (x, r) => { // a belt, from one end of something to the other
    if (r() < 0.6) { const y = 150 + r() * 80; c.strokeStyle = rgba(dark, 0.9); c.lineWidth = 3; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 260, y + 60); c.moveTo(x, y + 26); c.lineTo(x + 260, y + 82); c.stroke(); }
  });
}

/** And nearest: a gallery with the stock hanging under it, and somebody's ladle. */
function paintStock(c, K, seed, x0, x1) {
  const { works } = K.level;
  const { floor } = LAYERS[2];
  const iron = works.wall[2];
  const lit = mix(iron, K.light.keyCol, 0.16);
  const dark = mix(iron, works.back, 0.6);
  const cells = cellsOf(2, seed, x0, x1);
  c.fillStyle = iron; c.beginPath(); c.moveTo(x0 - 8, FLOOR); for (let x = x0 - 8; x <= x1 + 8; x += 8) { const k = Math.floor(x / 88); c.lineTo(x, floor - 26 * hash(k, 9, seed) * (Math.abs((x / 88) % 1 - 0.5) < 0.42 ? 1 : 0)); } c.lineTo(x1 + 8, FLOOR); c.closePath(); c.fill(); // crates, mostly
  cells(610, 3, (x, r) => {
    const w = 300 + r() * 120; const y = 300 + r() * 50;
    c.fillStyle = iron; c.fillRect(x - 10, y, w + 20, 10); c.fillStyle = lit; c.fillRect(x - 10, y, w + 20, 2.4);
    c.fillStyle = dark; for (const px of [x + 8, x + w - 16]) c.fillRect(px, y + 8, 9, floor - y);
    c.strokeStyle = dark; c.lineWidth = 2; c.beginPath(); c.moveTo(x - 10, y - 24); c.lineTo(x + w + 10, y - 24); for (let q = x - 6; q < x + w + 10; q += 26) { c.moveTo(q, y - 24); c.lineTo(q, y); } c.stroke();
    for (let q = x + 44; q < x + w - 40; q += 46 + r() * 14) { // bells, none of them with a buyer
      const s = 0.7 + r() * 0.7; const by = y + 18 + r() * 18; c.strokeStyle = dark; c.lineWidth = 2; c.beginPath(); c.moveTo(q, y + 8); c.lineTo(q, by); c.stroke();
      const g = c.createLinearGradient(q - 18 * s, 0, q + 18 * s, 0); const brass = mix('#9c7c3c', iron, 0.42); g.addColorStop(0, mix(brass, K.light.keyCol, 0.35)); g.addColorStop(0.5, brass); g.addColorStop(1, mix(brass, works.back, 0.6));
      c.fillStyle = g; c.beginPath(); c.moveTo(q - 5 * s, by); c.quadraticCurveTo(q - 14 * s, by + 4 * s, q - 14 * s, by + 22 * s); c.quadraticCurveTo(q - 15 * s, by + 32 * s, q - 21 * s, by + 37 * s); c.lineTo(q + 21 * s, by + 37 * s); c.quadraticCurveTo(q + 15 * s, by + 32 * s, q + 14 * s, by + 22 * s); c.quadraticCurveTo(q + 14 * s, by + 4 * s, q + 5 * s, by); c.closePath(); c.fill();
    }
  });
  cells(760, 7, (x, r) => { // a ladle, pouring for nobody
    if (r() < 0.35) return;
    const y = 250 + r() * 40; c.strokeStyle = dark; c.lineWidth = 3; c.beginPath(); c.moveTo(x, 150); c.lineTo(x, y); c.stroke();
    c.fillStyle = dark; c.beginPath(); c.moveTo(x - 34, y); c.lineTo(x + 34, y); c.lineTo(x + 25, y + 52); c.lineTo(x - 25, y + 52); c.closePath(); c.fill();
    c.fillStyle = works.hot; c.beginPath(); c.ellipse(x, y, 33, 5, 0, 0, TAU); c.fill();
    const g = c.createLinearGradient(0, y, 0, floor); g.addColorStop(0, works.hot); g.addColorStop(1, works.fire); c.fillStyle = g; c.beginPath(); c.moveTo(x + 30, y + 1); c.quadraticCurveTo(x + 46, y + 8, x + 47, y + 40); c.lineTo(x + 46, floor - 18); c.lineTo(x + 41, floor - 18); c.lineTo(x + 41, y + 40); c.quadraticCurveTo(x + 40, y + 14, x + 28, y + 6); c.closePath(); c.fill();
    glow(c, x, y - 4, 90, works.fire, 0.55); glow(c, x + 44, floor - 22, 80, works.hot, 0.6);
  });
}
const PAINTERS = [paintHall, paintEngines, paintStock];

/** Tile `i` of layer `li`, in view pixels. (0, 0) is the layer's origin. */
export function paintWorks(c, kit, li, seed, i) {
  const { K } = kit;
  const x0 = i * TILE;
  PAINTERS[li](c, K, seed, x0, x0 + TILE);
  const { floor } = LAYERS[li]; // the air at the foot of it, lit from underneath
  const hz = c.createLinearGradient(0, floor - 210, 0, FLOOR);
  hz.addColorStop(0, rgba(K.level.air.haze, 0)); hz.addColorStop(1, rgba(K.level.air.haze, [0.5, 0.36, 0.2][li]));
  c.save(); if (li) c.globalCompositeOperation = 'source-atop'; c.fillStyle = hz; c.fillRect(x0 - 8, floor - 210, TILE + 16, FLOOR); c.restore();
}

/** A great wheel in silhouette, R view pixels to the ends of its `n` teeth, its middle at (0, 0). */
export function paintWheel(c, kit, R, n) {
  const { works, air } = kit.K.level;
  const col = mix(works.wall[1], air.far, 0.22);
  const P = new Path2D();
  for (let k = 0; k < n * 4; k++) { const a = (k / (n * 4)) * TAU; const d = k % 4 < 2 ? R : R * (1 - 2.6 / n); if (k) P.lineTo(Math.cos(a) * d, Math.sin(a) * d); else P.moveTo(Math.cos(a) * d, Math.sin(a) * d); }
  P.closePath();
  for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; const b = a + TAU / 6; P.moveTo(Math.cos(a + 0.12) * R * 0.78, Math.sin(a + 0.12) * R * 0.78); P.arc(0, 0, R * 0.78, a + 0.12, b - 0.12); P.arc(0, 0, R * 0.24, b - 0.3, a + 0.3, true); P.closePath(); }
  c.fillStyle = col; c.fill(P, 'evenodd');
  c.strokeStyle = rgba(mix(col, kit.K.light.keyCol, 0.4), 0.5); c.lineWidth = 1.6; c.stroke(P);
  c.fillStyle = mix(col, works.back, 0.5); c.beginPath(); c.arc(0, 0, R * 0.1, 0, TAU); c.fill();
}
/** The wheels: where along their layer they are, how large, and which way they go. Two of them mesh. */
const WHEELS = [{ x: 210, y: 236, R: 96, n: 26, w: 0.11 }, { x: 352, y: 322, R: 66, n: 18, w: -0.159 }, { x: 760, y: 200, R: 78, n: 21, w: -0.13 }];
const WHEEL_EVERY = 980; // px of their layer from one set of them to the next
const WHEEL_PAR = 0.16;

export function createWorkshop() {
  const seedOf = (mission) => num(mission && mission.decor && mission.decor.seed, 1) | 0;
  const cached = (g, key, make) => { let v = g.cache.get(key); if (!v) { v = make(); g.cache.set(key, v); } return v; };
  const tile = (g, li, seed, i) => cached(g, `~${seed}|works${li}|${i}`, () => {
    const D = Math.min(g.S, 1.5);
    const w = Math.round(TILE * D);
    const { top } = LAYERS[li];
    const img = makeCanvas(w + 2, (FLOOR - top) * D);
    const c = img.getContext('2d', { alpha: li > 0 });
    c.setTransform(w / TILE, 0, 0, D, 1 - i * w, -top * D);
    paintWorks(c, g.kit, li, seed, i);
    return finish(img);
  });
  const wheel = (g, k) => cached(g, `ws|wheel|${k}`, () => {
    const { R, n } = WHEELS[k];
    const D = Math.min(g.S, 1);
    const img = makeCanvas((R + 3) * 2 * D, (R + 3) * 2 * D);
    const c = img.getContext('2d'); c.setTransform(D, 0, 0, D, (R + 3) * D, (R + 3) * D);
    paintWheel(c, g.kit, R, n);
    return img;
  });
  const mist = (g) => cached(g, 'bd|mist', () => bakeMist(g.kit));

  return {
    startle() {}, // nothing here is startled by a bell. It is all they make

    warm(g, mission) {
      const jobs = [() => { mist(g); }, ...WHEELS.map((_, k) => () => { wheel(g, k); })];
      const seed = seedOf(mission);
      g.scenery(seed);
      const span = Math.max(0, num(mission && mission.width, VIEW_W) - VIEW_W);
      LAYERS.forEach((L, li) => { for (let i = 0; i * TILE < span * L.par + VIEW_W; i++) jobs.push(() => { tile(g, li, seed, i); }); });
      return jobs;
    },

    /** The same arguments as the backdrop's (backdrop.js). */
    draw(g, camera, mission, dt, lbx, lby, shx, shy, day = 1) {
      const { ctx, S } = g;
      const { works } = g.kit.K.level;
      const seed = seedOf(mission);
      const tower = isTower(mission);
      const sink = (li) => camera.rise * ZOOM * (tower ? 0.02 + 0.02 * li : 0.42 + 0.2 * li);
      g.dev();
      ctx.fillStyle = works.back;
      ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      LAYERS.forEach((L, li) => {
        const k = 0.15 + li * 0.14;
        g.origin(lbx + shx * k, lby + shy * k + sink(li) * S);
        const off = camera.x * L.par;
        if (li === 1) { // the wheels, between the wall and whatever they are turning
          const along = camera.x * WHEEL_PAR;
          for (let s = Math.floor((along - 200) / WHEEL_EVERY); s * WHEEL_EVERY < along + VIEW_W + 200; s++) WHEELS.forEach(({ x, y, R, w }, n) => {
            const at = s * WHEEL_EVERY + x - along;
            if (at < -R || at > VIEW_W + R) return;
            const img = wheel(g, n);
            const a = g.t * w; const z = (S * (R + 3) * 2) / img.width;
            ctx.setTransform(Math.cos(a) * z, Math.sin(a) * z, -Math.sin(a) * z, Math.cos(a) * z, g.ox + at * S, g.oy + y * S);
            ctx.drawImage(img, -img.width / 2, -img.height / 2);
          });
          g.dirty(); g.dev();
        }
        for (let i = Math.floor((off - 20) / TILE); i * TILE < off + VIEW_W + 20; i++) {
          const img = tile(g, li, seed, i);
          const x = Math.round((i * TILE - off) * S);
          const w = Math.round(((i + 1) * TILE - off) * S) - x;
          ctx.drawImage(img, 1, 0, img.width - 2, img.height, g.ox + x, g.oy + Math.round(L.top * S), w, (FLOOR - L.top) * S);
        }
      });
      if (day < 1) { // the windows go dark with everything else (art/air.js), and a little more so
        ctx.globalAlpha = 0.34 * (1 - clamp(day, 0, 1)); ctx.fillStyle = works.back; ctx.fillRect(lbx, lby, Math.round(VIEW_W * S), Math.round(FLOOR * S)); ctx.globalAlpha = 1;
      }
      const off = camera.x * 0.6 + g.t * MIST_DRIFT;
      const img = mist(g);
      for (let x = -(((off % MIST_W) + MIST_W) % MIST_W); x < VIEW_W; x += MIST_W) ctx.drawImage(img, lbx + Math.round(x * S), lby + Math.round(MIST_Y * S), Math.round(MIST_W * S), Math.round((FLOOR - MIST_Y) * S));
    },
  };
}
