// The far background: a dusk sky, a pale moon, banks of cloud and four layers of hills with air between them.
// Nothing here has a contour, and everything is a little hazed: that is what separates backdrop from gameplay at a
// glance. Each layer scrolls slower than the world (parallax); what stands on the hills is placed from the
// mission's seed.

import { VIEW_W } from '../shared/contracts.js';
import { GROUND_SCREEN_Y } from './camera.js';
import { TAU } from './shapes.js';
import { hash2, num, rand2 } from './util.js';
import { rng } from './art/rand.js';
import { mix, rgba } from './art/color.js';
import { kitFor } from './art/style.js';

// The afternoon only, for now: this module is about to learn the other hours.
const { K } = kitFor();
const { sky: SKY, air, hills, tree } = K.level;
const AIR = {
  skyTop: SKY.top, skyHigh: SKY.high, skyMid: SKY.mid, skyLow: SKY.low, cloudLit: SKY.cloudLit, cloudMid: SKY.cloudMid, cloudDark: SKY.cloudDark,
  moon: SKY.moon.col, haze: air.haze, far: air.far, hills, tree,
};

const MOON_X = 1150;
const MOON_Y = 152;
const MOON_PARALLAX = 0.02;
const CLOUD_PARALLAX = 0.06;
const CLOUD_DRIFT = 3; // px/s
const CLOUD_CELL = 300;
const STEP = 20; // px between hill outline points

/** The moon by day: pale, its seas barely darker than the sky. `awake`: the seas pull themselves into a face. */
function drawMoon(ctx, awake) {
  const R = 46;
  ctx.save();
  ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.clip();
  const g = ctx.createRadialGradient(-10, -12, 4, 0, 0, R);
  g.addColorStop(0, rgba(AIR.moon, 0.86)); g.addColorStop(0.8, rgba(AIR.moon, 0.74)); g.addColorStop(1, rgba(AIR.moon, 0.6));
  ctx.fillStyle = g; ctx.fillRect(-R, -R, R * 2, R * 2);
  const sea = (x, y, rx, ry, a, rot = 0) => {
    const s = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    s.addColorStop(0, rgba('#8f96a8', a)); s.addColorStop(0.7, rgba('#8f96a8', a * 0.7)); s.addColorStop(1, rgba('#8f96a8', 0));
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(rx, ry); ctx.fillStyle = s; ctx.fillRect(-1, -1, 2, 2); ctx.restore();
  };
  if (awake) { // startled by the bell: two round seas and a small one below them. Nobody will believe you.
    sea(-15, -8, 9, 10, 0.5); sea(14, -9, 9, 10, 0.5); sea(-1, 17, 6.5, 8, 0.5);
    sea(-15, -8, 3, 3.4, 0.5); sea(14, -9, 3, 3.4, 0.5);
  } else {
    sea(-14, -12, 17, 12, 0.3, 0.4); sea(12, -4, 13, 16, 0.26, -0.3); sea(-6, 18, 16, 9, 0.24, 0.2); sea(22, 20, 8, 7, 0.2);
  }
  // the far limb thins into the sky
  const t = ctx.createLinearGradient(-R, 0, R, 0);
  t.addColorStop(0.55, rgba(AIR.skyHigh, 0)); t.addColorStop(1, rgba(AIR.skyHigh, 0.5));
  ctx.fillStyle = t; ctx.fillRect(-R, -R, R * 2, R * 2);
  ctx.restore();
}

// Cloud banks: a row of soft heads standing on a flat base, lit from the upper left like everything else.
const CLOUDS = [{ w: 170, h: 78 }, { w: 120, h: 60 }, { w: 84, h: 40 }];
function drawCloud(ctx, kind) {
  const { w, h } = CLOUDS[kind];
  const r = rng(700 + kind * 13);
  const puffs = [];
  const n = 9 + (2 - kind) * 3;
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n * 2 - 1 + (r() - 0.5) * 0.12;
    const rad = h * (0.26 + 0.5 * (1 - u * u) * (0.55 + 0.6 * r()));
    puffs.push([u * w * 0.86, -rad * 0.62 - 2, rad, r()]);
  }
  puffs.sort((a, b) => b[2] - a[2]);
  // shadowed bodies first, then the lit heads on top of them
  for (let pass = 0; pass < 2; pass++) {
    for (const [x, y, rad] of puffs) {
      const cx = x - (pass ? rad * 0.2 : 0);
      const cy = y - (pass ? rad * 0.24 : 0);
      const rr = pass ? rad * 0.82 : rad;
      const g = ctx.createRadialGradient(cx, cy, rr * 0.1, cx, cy, rr);
      if (pass) { g.addColorStop(0, rgba(AIR.cloudLit, 0.95)); g.addColorStop(0.6, rgba(AIR.cloudLit, 0.6)); g.addColorStop(1, rgba(AIR.cloudLit, 0)); }
      else { g.addColorStop(0, rgba(AIR.cloudMid, 0.96)); g.addColorStop(0.62, rgba(mix(AIR.cloudMid, AIR.cloudDark, 0.45), 0.9)); g.addColorStop(1, rgba(AIR.cloudDark, 0)); }
      ctx.fillStyle = g;
      ctx.fillRect(cx - rr, cy - rr, rr * 2, rr * 2);
    }
  }
  // the flat base: cut it level, softly, and warm the underside where the low sky shines up into it
  ctx.globalCompositeOperation = 'destination-out';
  const cut = ctx.createLinearGradient(0, -9, 0, 3);
  cut.addColorStop(0, 'rgba(0,0,0,0)'); cut.addColorStop(1, 'rgba(0,0,0,1)');
  ctx.fillStyle = cut; ctx.fillRect(-w - 10, -9, w * 2 + 20, 60);
  ctx.globalCompositeOperation = 'source-atop';
  const under = ctx.createLinearGradient(0, -h * 0.5, 0, 0);
  under.addColorStop(0, rgba(AIR.skyLow, 0)); under.addColorStop(1, rgba(AIR.skyLow, 0.42));
  ctx.fillStyle = under; ctx.fillRect(-w - 10, -h, w * 2 + 20, h + 4);
  ctx.globalCompositeOperation = 'source-over';
}

// What stands on the hills. Each is a dark mass with the lit side picked out; `c` is [dark, lit] for its layer.
function drawTrees(ctx, v, c, size) {
  const r = rng(900 + v * 31);
  const blobs = [];
  for (let i = 0; i < 9; i++) {
    const a = r() * TAU;
    const d = Math.sqrt(r());
    blobs.push([Math.cos(a) * d * size * 0.78, -size * 0.62 + Math.sin(a) * d * size * 0.34, size * (0.2 + r() * 0.2)]);
  }
  ctx.fillStyle = c[0];
  ctx.beginPath();
  for (const [x, y, br] of blobs) { ctx.moveTo(x + br, y); ctx.arc(x, y, br, 0, TAU); }
  ctx.rect(-size * 0.05, -size * 0.5, size * 0.1, size * 0.56);
  ctx.fill();
  ctx.fillStyle = c[1];
  ctx.beginPath();
  for (const [x, y, br] of blobs) {
    for (let k = 0; k < 3; k++) {
      const lx = x + K.light.dir[0] * br * 0.5 + (r() - 0.5) * br * 0.9;
      const ly = y + K.light.dir[1] * br * 0.55 + (r() - 0.5) * br * 0.5;
      const rr = br * (0.16 + r() * 0.16);
      ctx.moveTo(lx + rr, ly); ctx.ellipse(lx, ly, rr * 1.3, rr * 0.8, 0, 0, TAU);
    }
  }
  ctx.fill();
}
function drawHedge(ctx, v, c, size) {
  const r = rng(950 + v * 17);
  for (let x = -34; x <= 34; x += size * (0.9 + r() * 0.5)) {
    if (r() < 0.12) { x += size * 2; continue; } // a gap, where a gate was
    const y = -2 + 3 * Math.sin(x / 14 + v);
    const rr = size * (0.45 + r() * 0.3);
    ctx.fillStyle = c[0]; ctx.beginPath(); ctx.ellipse(x, y, rr * 1.2, rr, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = c[1]; ctx.beginPath(); ctx.ellipse(x - rr * 0.35, y - rr * 0.4, rr * 0.5, rr * 0.3, 0, 0, TAU); ctx.fill();
  }
}
function drawSpire(ctx, v, c) {
  const hgt = 12 + (v % 4) * 3;
  ctx.fillStyle = c[0];
  ctx.beginPath();
  ctx.moveTo(0, -hgt); ctx.bezierCurveTo(hgt * 0.16, -hgt * 0.6, hgt * 0.14, -hgt * 0.15, hgt * 0.03, 0);
  ctx.lineTo(-hgt * 0.03, 0); ctx.bezierCurveTo(-hgt * 0.14, -hgt * 0.15, -hgt * 0.16, -hgt * 0.6, 0, -hgt);
  ctx.fill();
}
function drawMarkers(ctx, v, c, s) {
  const r = rng(990 + v * 7);
  ctx.fillStyle = c[0];
  for (let i = 0; i < 3; i++) {
    const x = -16 + i * 15 + (r() - 0.5) * 8;
    const y = (r() - 0.5) * 6;
    ctx.save(); ctx.translate(x, y); ctx.rotate((r() - 0.5) * 0.34);
    ctx.beginPath();
    if (r() < 0.45) { ctx.rect(-s * 0.13, -s, s * 0.26, s); ctx.rect(-s * 0.36, -s * 0.74, s * 0.72, s * 0.22); } else ctx.roundRect(-s * 0.3, -s * 0.8, s * 0.6, s * 0.85, [s * 0.3, s * 0.3, 0, 0]);
    ctx.fill(); ctx.restore();
  }
}

export function createBackdrop() {
  let seed = 0;
  let ph = [0, 0, 0, 0, 0, 0, 0, 0];
  let wake = 0; // seconds the moon stays awake after a toll

  // the four ridges, farthest first: [ridge(x), parallax, colour, what stands on it]
  const ridges = [
    (x) => 474 + 38 * Math.sin(x * 0.0037 + ph[5]) + 13 * Math.sin(x * 0.0113 + ph[6]),
    (x) => 498 + 32 * Math.sin(x * 0.0061 + ph[0]) + 14 * Math.sin(x * 0.0143 + ph[1]) + 6 * Math.sin(x * 0.031 + ph[2]),
    (x) => 528 + 22 * Math.sin(x * 0.0057 + ph[7]) + 10 * Math.sin(x * 0.0139 + ph[2]),
    (x) => 560 + 19 * Math.sin(x * 0.0052 + ph[3]) + 9 * Math.sin(x * 0.0127 + ph[4]),
  ];
  const L = K.light;
  const LAYERS = [
    { par: 0.08, col: mix(AIR.hills[0], AIR.far, 0.55), top: 0.28, cell: 150 },
    { par: 0.18, col: AIR.hills[0], top: 0.2, cell: 250 },
    { par: 0.28, col: AIR.hills[1], top: 0.14, cell: 270 },
    { par: 0.38, col: AIR.hills[2], top: 0.1, cell: 290 },
  ].map((o, li) => {
    const dark = mix(mix(o.col, L.shadowCol, 0.5 + li * 0.08), AIR.far, 0.24 - li * 0.07);
    const leaf = mix(mix(o.col, AIR.tree, 0.6 + li * 0.05), AIR.far, 0.3 - li * 0.09);
    return {
      ...o, li, fn: ridges[li],
      c0: mix(o.col, L.keyCol, o.top), c1: o.col, c2: mix(o.col, AIR.haze, 0.1 + 0.07 * (3 - li)),
      mark: [dark, dark], leaf: [leaf, mix(leaf, mix(o.col, L.keyCol, 0.4), 0.5)],
      haze: rgba(AIR.haze, 0.5 * (0.3 - li * 0.06)),
    };
  });

  function hills(g, lay, off) {
    const ctx = g.ctx;
    const yShift = GROUND_SCREEN_Y - 600;
    const grad = ctx.createLinearGradient(0, 440 + lay.li * 26 + yShift, 0, GROUND_SCREEN_Y);
    grad.addColorStop(0, lay.c0); grad.addColorStop(0.3, lay.c1); grad.addColorStop(1, lay.c2);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-STEP, GROUND_SCREEN_Y + 4);
    const start = -STEP - (((off % STEP) + STEP) % STEP);
    for (let x = start; x <= VIEW_W + STEP * 2; x += STEP) ctx.lineTo(x, lay.fn(x + off) + yShift);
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
     * @param mission MissionDef (for the seed)
     * @param lbx,lby device position of the view's top-left corner
     * @param shx,shy screen shake in device pixels (far layers take less of it)
     */
    draw(g, camX, mission, dt, lbx, lby, shx, shy) {
      const decor = (mission && mission.decor) || {};
      const s = num(decor.seed, 1) | 0;
      if (s !== seed) {
        seed = s;
        ph = [1, 2, 3, 4, 5, 6, 7, 8].map((i) => rand2(s, i) * TAU);
      }
      wake = Math.max(0, wake - dt);
      const ctx = g.ctx;
      const S = g.S;

      // sky: the whole canvas, so the shake never shows an edge. Blue overhead, warm toward the horizon, and
      // brighter on the side the light comes from.
      g.dev();
      const sky = ctx.createLinearGradient(0, lby, 0, lby + GROUND_SCREEN_Y * S);
      sky.addColorStop(0, AIR.skyTop); sky.addColorStop(0.35, AIR.skyHigh); sky.addColorStop(0.72, AIR.skyMid); sky.addColorStop(1, AIR.skyLow);
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      const sun = ctx.createRadialGradient(lbx - 200 * S, lby + 200 * S, 0, lbx - 200 * S, lby + 200 * S, 1000 * S);
      sun.addColorStop(0, rgba('#ffe9b0', 0.34)); sun.addColorStop(1, rgba('#ffe9b0', 0));
      ctx.fillStyle = sun;
      ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);

      // moon
      g.origin(lbx, lby);
      const awake = wake > 0 ? 1 : 0;
      const moon = g.sprite(`bd|moon${awake}`, -48, -48, 48, 48, (c) => drawMoon(c, awake));
      g.blit(moon, MOON_X - camX * MOON_PARALLAX, MOON_Y);

      // cloud banks at two heights
      const cOff = camX * CLOUD_PARALLAX + g.t * CLOUD_DRIFT;
      for (let i = Math.floor((cOff - 260) / CLOUD_CELL); i * CLOUD_CELL < cOff + VIEW_W + 260; i++) {
        const r = hash2(i, seed + 101);
        if (r % 100 >= 78) continue;
        const kind = (r >>> 8) % 3;
        const shape = CLOUDS[kind];
        const cs = g.sprite(`bd|cloud${kind}`, -shape.w - 12, -shape.h * 1.5 - 8, shape.w + 12, 8, (c) => drawCloud(c, kind));
        g.blit(cs, i * CLOUD_CELL + ((r >>> 12) % 200) - cOff, (r >>> 20) % 3 === 0 ? 136 + ((r >>> 24) % 22) : 272 + ((r >>> 24) % 26));
      }

      // the hills, farthest first, each with what stands on it and the air that lies at its foot
      const yShift = GROUND_SCREEN_Y - 600;
      for (const lay of LAYERS) {
        const k = 0.15 + lay.li * 0.12;
        g.origin(lbx + shx * k, lby + shy * k);
        g.world();
        const off = camX * lay.par;
        // what stands on the skyline goes in first, so the hill covers its feet
        for (let i = Math.floor((off - 80) / lay.cell); i * lay.cell < off + VIEW_W + 80; i++) {
          const r = hash2(i, seed + 211 + lay.li * 97);
          const x = i * lay.cell + ((r >>> 8) % (lay.cell - 40));
          const v = (r >>> 4) % 4;
          const y = lay.fn(x) + yShift;
          if (lay.li === 0) {
            g.blit(g.sprite(`bd|spire${v}`, -4, -22, 4, 2, (c) => drawSpire(c, v, lay.mark)), x - off, y + 3);
            if (r & 1) g.blit(g.sprite(`bd|spire${(v + 1) % 4}`, -4, -22, 4, 2, (c) => drawSpire(c, (v + 1) % 4, lay.mark)), x - off + 13, y + 3);
          } else if (r % 5 < 3 && lay.li < 3) {
            const size = 11 + lay.li * 4 + (v % 3) * 3;
            g.blit(g.sprite(`bd|tree${lay.li}|${v}`, -30, -34, 30, 4, (c) => drawTrees(c, v, lay.leaf, size)), x - off, y + 3);
          }
        }
        g.world();
        hills(g, lay, off);
        // and what lies on the slope: hedges, and the stones of the far graveyard
        for (let i = Math.floor((off - 80) / lay.cell); i * lay.cell < off + VIEW_W + 80; i++) {
          const r = hash2(i, seed + 419 + lay.li * 53);
          const x = i * lay.cell + ((r >>> 8) % (lay.cell - 40));
          const v = (r >>> 4) % 4;
          const y = lay.fn(x) + yShift;
          if (lay.li === 0) continue;
          if (r % 3 === 0) g.blit(g.sprite(`bd|hedge${lay.li}|${v}`, -44, -12, 44, 8, (c) => drawHedge(c, v, lay.leaf, 4 + lay.li)), x - off, y + 16 + ((r >>> 16) % 14));
          else if (r % 3 === 1 && lay.li < 3) g.blit(g.sprite(`bd|mark${lay.li}|${v}`, -26, -14, 26, 6, (c) => drawMarkers(c, v, lay.mark, 5 + lay.li * 2)), x - off, y + 10 + ((r >>> 16) % 16));
        }
        g.world();
        const hz = ctx.createLinearGradient(0, 470 + lay.li * 24 + yShift, 0, GROUND_SCREEN_Y + 4);
        hz.addColorStop(0, rgba(AIR.haze, 0)); hz.addColorStop(1, lay.haze);
        ctx.fillStyle = hz;
        ctx.fillRect(-STEP, 430 + yShift, VIEW_W + STEP * 3, GROUND_SCREEN_Y + 4 - 430 - yShift);
      }
    },
  };
}
