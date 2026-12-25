// The far background: sky, the sleepy moon, clouds and two layers of hills. Nothing here has an outline, which
// is what separates backdrop from gameplay at a glance. Each layer scrolls slower than the world (parallax).

import { VIEW_W } from '../shared/contracts.js';
import { INK, BLUSH, themeOf } from './palette.js';
import { GROUND_SCREEN_Y } from './camera.js';
import { TAU, circ, ell, inkLine, rr } from './shapes.js';
import { hash2, num, rand2 } from './util.js';

const MOON_X = 1150;
const MOON_Y = 152;
const MOON_PARALLAX = 0.02;
const CLOUD_PARALLAX = 0.1;
const CLOUD_DRIFT = 4; // px/s
const CLOUD_CELL = 400;
const FAR_PARALLAX = 0.18;
const NEAR_PARALLAX = 0.38;
const FAR_CELL = 330;
const NEAR_CELL = 290;
const STEP = 20; // px between hill outline points

function drawMoon(ctx, col, awake) {
  circ(ctx, 0, 0, 62);
  ctx.fillStyle = col.moon;
  ctx.fill();
  inkLine(ctx, 3);
  ctx.fillStyle = BLUSH;
  circ(ctx, -28, 10, 6); ctx.fill();
  circ(ctx, 26, 10, 6); ctx.fill();
  ctx.beginPath();
  if (awake) {
    // startled awake by the bell: round eyes and a small "oh"
    ctx.fillStyle = INK;
    circ(ctx, -16, -5, 4.5); ctx.fill();
    circ(ctx, 14, -5, 4.5); ctx.fill();
    ell(ctx, -1, 17, 5, 6.5); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-23, -17); ctx.quadraticCurveTo(-16, -22, -9, -18);
    ctx.moveTo(7, -18); ctx.quadraticCurveTo(14, -22, 21, -17);
  } else {
    ctx.moveTo(-22, -6); ctx.quadraticCurveTo(-16, 1, -10, -6);
    ctx.moveTo(8, -6); ctx.quadraticCurveTo(14, 1, 20, -6);
    ctx.moveTo(-12, 14); ctx.quadraticCurveTo(-1, 25, 10, 14);
  }
  inkLine(ctx, 2.5);
}

// Three cloud shapes; the first two are the mockup's. Each is a flat base with round puffs on top.
const CLOUDS = [
  { w: 76, base: [0, 6, 72, 20], puffs: [-32, -4, 24, 12, -16, 30, 48, -2, 22] },
  { w: 60, base: [0, 6, 56, 16], puffs: [-20, -4, 19, 16, -10, 23] },
  { w: 44, base: [0, 5, 40, 12], puffs: [-12, -3, 14, 10, -7, 17, 28, 0, 10] },
];
function drawCloud(ctx, shape, color) {
  ctx.fillStyle = color;
  ell(ctx, shape.base[0], shape.base[1], shape.base[2], shape.base[3]);
  ctx.fill();
  for (let i = 0; i < shape.puffs.length; i += 3) {
    circ(ctx, shape.puffs[i], shape.puffs[i + 1], shape.puffs[i + 2]);
    ctx.fill();
  }
}

// Barrow furniture on the hill crests: tiny, flat, a shade off the hill colour.
function drawFarDetail(ctx, kind, color) {
  ctx.fillStyle = color;
  if (kind === 0) { // dolmen
    ctx.fillRect(-13, -15, 6, 17); ctx.fillRect(7, -14, 6, 16);
    rr(ctx, -18, -21, 36, 8, 3); ctx.fill();
  } else if (kind === 1) { // standing stones
    rr(ctx, -16, -20, 8, 24, 3); ctx.fill();
    rr(ctx, -3, -27, 9, 31, 4); ctx.fill();
    rr(ctx, 11, -16, 7, 20, 3); ctx.fill();
  } else { // a lone crooked tree
    ctx.beginPath();
    ctx.moveTo(-3, 2); ctx.lineTo(-1, -22); ctx.lineTo(-12, -32); ctx.lineTo(-9, -34); ctx.lineTo(0, -27);
    ctx.lineTo(3, -40); ctx.lineTo(6, -39); ctx.lineTo(4, -24); ctx.lineTo(13, -29); ctx.lineTo(14, -26);
    ctx.lineTo(4, -18); ctx.lineTo(4, 2);
    ctx.closePath(); ctx.fill();
  }
}
function drawNearDetail(ctx, kind, color) {
  ctx.fillStyle = color;
  if (kind === 0) { // a row of small headstones
    for (let i = 0; i < 4; i++) {
      const x = -30 + i * 19;
      const h = 13 + ((i * 7) % 5);
      rr(ctx, x, -h, 11, h + 4, 5); ctx.fill();
    }
  } else if (kind === 1) { // bushes
    circ(ctx, -12, -4, 11); ctx.fill();
    circ(ctx, 3, -9, 14); ctx.fill();
    circ(ctx, 18, -3, 9); ctx.fill();
  } else { // a leaning cross and a stone
    ctx.save();
    ctx.rotate(-0.12);
    ctx.fillRect(-3, -26, 6, 30); ctx.fillRect(-10, -19, 20, 6);
    ctx.restore();
    rr(ctx, 12, -11, 12, 15, 5); ctx.fill();
  }
}

export function createBackdrop() {
  let seed = 0;
  let ph = [0, 0, 0, 0, 0];
  let wake = 0; // seconds the moon stays awake after a toll

  const far = (x) => 492 + 34 * Math.sin(x * 0.0061 + ph[0]) + 15 * Math.sin(x * 0.0143 + ph[1]) + 6 * Math.sin(x * 0.031 + ph[2]);
  const near = (x) => 553 + 19 * Math.sin(x * 0.0052 + ph[3]) + 9 * Math.sin(x * 0.0127 + ph[4]);

  function hills(g, fn, off, color) {
    const ctx = g.ctx;
    const yShift = GROUND_SCREEN_Y - 600;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-STEP, GROUND_SCREEN_Y + 4);
    const start = -STEP - (((off % STEP) + STEP) % STEP);
    for (let x = start; x <= VIEW_W + STEP * 2; x += STEP) ctx.lineTo(x, fn(x + off) + yShift);
    ctx.lineTo(VIEW_W + STEP * 2, GROUND_SCREEN_Y + 4);
    ctx.closePath();
    ctx.fill();
  }

  return {
    /** The bell rang: the moon opens its eyes for a moment. */
    startle() { wake = 1.7; },

    /**
     * @param g Gfx
     * @param camX camera x in world pixels
     * @param mission MissionDef (for the theme and the seed)
     * @param lbx,lby device position of the view's top-left corner
     * @param shx,shy screen shake in device pixels (far layers take less of it)
     */
    draw(g, camX, mission, dt, lbx, lby, shx, shy) {
      const decor = (mission && mission.decor) || {};
      const col = themeOf(decor.theme);
      const key = col.name;
      const s = num(decor.seed, 1) | 0;
      if (s !== seed) {
        seed = s;
        ph = [rand2(s, 1) * TAU, rand2(s, 2) * TAU, rand2(s, 3) * TAU, rand2(s, 4) * TAU, rand2(s, 5) * TAU];
      }
      wake = Math.max(0, wake - dt);
      const ctx = g.ctx;

      // sky: the whole canvas, so the shake never shows an edge
      g.dev();
      ctx.fillStyle = col.sky;
      ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);

      // moon
      g.origin(lbx, lby);
      const awake = wake > 0 ? 1 : 0;
      const moon = g.sprite(`bd|${key}|moon${awake}`, -66, -66, 66, 66, (c) => drawMoon(c, col, awake));
      g.blit(moon, MOON_X - camX * MOON_PARALLAX, MOON_Y + (awake ? -3 * Math.sin(Math.min(1, (1.7 - wake) * 6) * Math.PI) : 0));

      // clouds
      const cOff = camX * CLOUD_PARALLAX + g.t * CLOUD_DRIFT;
      for (let i = Math.floor((cOff - 160) / CLOUD_CELL); i * CLOUD_CELL < cOff + VIEW_W + 160; i++) {
        const r = hash2(i, seed + 101);
        if (r % 100 >= 72) continue;
        const kind = (r >>> 8) % 3;
        const shape = CLOUDS[kind];
        const cs = g.sprite(`bd|${key}|cloud${kind}`, -shape.w - 6, -50, shape.w + 6, 30, (c) => drawCloud(c, shape, col.cloud));
        g.blit(cs, i * CLOUD_CELL + ((r >>> 12) % 220) - cOff, 168 + ((r >>> 20) % 120));
      }

      // far hills and their barrow furniture
      g.origin(lbx + shx * 0.25, lby + shy * 0.25);
      g.world();
      const fOff = camX * FAR_PARALLAX;
      hills(g, far, fOff, col.hillFar);
      for (let i = Math.floor((fOff - 60) / FAR_CELL); i * FAR_CELL < fOff + VIEW_W + 60; i++) {
        const r = hash2(i, seed + 211);
        const kind = r % 5;
        if (kind > 2) continue;
        const x = i * FAR_CELL + ((r >>> 8) % 230);
        const ds = g.sprite(`bd|${key}|far${kind}`, -22, -44, 22, 8, (c) => drawFarDetail(c, kind, col.hillDetail));
        g.blit(ds, x - fOff, far(x) + 2 + GROUND_SCREEN_Y - 600);
      }

      // near hills
      g.origin(lbx + shx * 0.5, lby + shy * 0.5);
      g.world();
      const nOff = camX * NEAR_PARALLAX;
      hills(g, near, nOff, col.hillNear);
      for (let i = Math.floor((nOff - 60) / NEAR_CELL); i * NEAR_CELL < nOff + VIEW_W + 60; i++) {
        const r = hash2(i, seed + 307);
        const kind = r % 5;
        if (kind > 2) continue;
        const x = i * NEAR_CELL + ((r >>> 8) % 200);
        const ds = g.sprite(`bd|${key}|near${kind}`, -36, -34, 36, 8, (c) => drawNearDetail(c, kind, col.hillNearDetail));
        g.blit(ds, x - nOff, near(x) + 3 + GROUND_SCREEN_Y - 600);
      }
    },
  };
}
