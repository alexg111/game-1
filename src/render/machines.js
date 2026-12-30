// What the ground of each realm does, per frame: hands in the fresh earth, carts on their line and the signals that go with them, belts,
// presses, and the slings of the siege. And the dark: in some of Deepwarren there is no light but what people carry, so what is drawn before
// drawDark is seen by lamps, candles and fires, and everything after it (whoever it is all aimed at, and every warning) as it always is.

import { ENEMIES } from '../data/enemies.js';
import { TUNING } from '../data/tuning.js';
import { ENEMY, FX } from '../shared/contracts.js';
import { floorUnder, isTower } from '../shared/view.js';
import { darken, lighten } from './art/color.js';
import { HEAD, PIVOT, PLATE, ROD, anvil, beltBed, beltPlate, grasp, plot, portal, press, signal, slingArm, slingFrame } from './art/machines.js';
import { aura } from './art/marks.js';
import { haze, softSprite } from './bits.js';
import { makeCanvas } from './sprites.js';
import { clamp01, frac, hash2, idNum, list, num, rand2 } from './util.js';
import { mineCart } from './weapon-art.js';

const { cart: CART, press: PRESS } = TUNING;
const LIFT = 205; // px a press goes up
const SIGNAL_EVERY = 520; // px of line to a signal
const DARK = 0.86; // how much of what is in the dark cannot be seen
const COARSE = 10; // the dark is worked out this many device pixels at a time: it has no edges
const THROW = 0.9; // seconds a sling's arm takes to go up and come down again

const plotOf = (g, w, seed) => g.sprite(`@plot|${w}|${seed % 4}`, -46, -60, w + 12, 18, (c) => plot(c, g.kit.K, w, seed % 4));
const graspOf = (g, shut) => g.sprite(`grasp|${shut}`, -16, -44, 16, 4, (c) => grasp(c, g.kit.KF, shut));
const portalOf = (g) => g.sprite('@portal', -72, -112, 72, 8, (c) => portal(c, g.kit.KF));
const signalOf = (g, lit) => g.sprite(`signal|${lit}`, -46, -114, 46, 6, (c) => signal(c, g.kit.KF, lit));
const cartOf = (g, dir) => g.sprite(`cart|${dir}`, -46, -76, 46, 4, (c) => { c.scale(-dir * 1.18, 1.18); c.translate(0, -22); mineCart(c, g.kit.KF); });
const bedOf = (g, w) => g.sprite(`belt|${w}`, -4, -4, w + 4, 22, (c) => beltBed(c, g.kit.KF, w));
const plateOf = (g, dir) => g.sprite(`belt|plate${dir}`, -1, -5, PLATE + 1, 5, (c) => { if (dir < 0) { c.translate(PLATE, 0); c.scale(-1, 1); } beltPlate(c, g.kit.K); });
const anvilOf = (g) => g.sprite('anvil', -PRESS.w / 2 - 10, -5, PRESS.w / 2 + 10, 12, (c) => anvil(c, g.kit.K, PRESS.w));
const pressOf = (g) => g.sprite('@press', -PRESS.w / 2 - 8, -HEAD - ROD, PRESS.w / 2 + 8, 3, (c) => press(c, g.kit.KF, PRESS.w));
const frameOf = (g, dir) => g.sprite(`@sling|${dir}`, -118, -72, 118, 6, (c) => { c.scale(dir, 1); slingFrame(c, g.kit.KF, dir); });
const armOf = (g, dir) => g.sprite(`sling|arm${dir}`, -118, -62, 118, 46, (c) => { c.scale(dir, 1); slingArm(c, g.kit.KF); });

const HIS = ENEMIES[ENEMY.SEXTON].earth.w;
/** The Sexton, when it is his own earth that has him. */
const caught = (view) => list(view.enemies).filter((e) => e && e.caught === 'earth');

/** The signals along a line: well inside both ends of it. */
const signalsOn = (rail) => { const n = Math.max(2, Math.round((rail.x1 - rail.x0) / SIGNAL_EVERY)); return Array.from({ length: n }, (_, i) => Math.round(rail.x0 + ((i + 0.5) * (rail.x1 - rail.x0)) / n)); };
const comingOn = (view, i) => list(view.carts).some((c) => c && c.id === i);

export function createMachines() {
  const thrown = new Map(); // sling -> renderer time somebody last went off it
  let seen = null;
  let dark = 0; // how dark it is on this floor of a tower, 0..1
  let last = 0;
  let coarse = null;
  const his = new Map(); // earth the Sexton has left, by id -> { p, up: how much of it there is to see, 0..1 }
  let lately = 0;

  /** Arms out of a plot: they come and go, and all of them reach for whoever is near. */
  function hands(g, p, heroes) {
    const n = Math.max(3, Math.round(p.w / 40));
    for (let i = 0; i < n; i++) {
      const seed = hash2(i, Math.round(p.x));
      const x = p.x + 16 + ((i + 0.2 + 0.6 * rand2(i, seed)) * (p.w - 32)) / n;
      let near = 0;
      let side = seed & 1 ? 1 : -1;
      for (const h of heroes) {
        if (!h || h.down || Math.abs(num(h.y) - p.y) > 110) continue;
        const k = clamp01(1.3 - Math.abs(num(h.x) - x) / 130);
        if (k > near) { near = k; side = h.x > x ? 1 : -1; }
      }
      const idle = 0.34 + 0.42 * Math.sin(g.t * (0.7 + 0.5 * rand2(i, 9)) + i * 2.1);
      const up = clamp01(Math.max(idle, near) + (near > 0.3 ? 0.08 * Math.sin(g.t * 9 + i * 1.7) : 0));
      if (up > 0.08) g.blitRise(graspOf(g, near > 0.5 ? Math.floor(g.t * 4 + i * 1.3) & 1 : 0), x, p.y + 4 + (seed % 5), up, 0.86 + 0.22 * rand2(i, 3), side > 0);
    }
  }

  function belt(g, b) {
    const { ctx } = g;
    const s = plateOf(g, Math.sign(b.v));
    const off = frac((g.t * b.v) / PLATE) * PLATE;
    g.blit(bedOf(g, b.w), b.x, b.y);
    g.world();
    ctx.save();
    ctx.beginPath(); ctx.rect(b.x + 2, b.y - 6, b.w - 4, 14); ctx.clip();
    for (let x = off - PLATE; x < b.w; x += PLATE) g.blit(s, b.x + x, b.y + 1);
    ctx.restore();
    g.dirty();
  }

  return {
    /** Small jobs that bake all of it for the renderer's prepare(). */
    warm(g, mission) {
      const m = mission || {};
      const jobs = [];
      for (const [i, p] of list(m.plots).entries()) jobs.push(() => plotOf(g, p.w, i));
      if (list(m.ropes).length) for (const i of [0, 1, 2, 3]) jobs.push(() => plotOf(g, HIS, i)); // the Sexton's, who comes with them
      if (list(m.plots).length || list(m.ropes).length) jobs.push(() => { for (const shut of [0, 1, 2]) graspOf(g, shut); });
      if (list(m.rails).length) jobs.push(() => { portalOf(g); }, () => { signalOf(g, false); signalOf(g, true); }, () => { cartOf(g, 1); cartOf(g, -1); });
      for (const b of list(m.belts)) jobs.push(() => { bedOf(g, b.w); plateOf(g, Math.sign(b.v)); });
      if (list(m.presses).length) jobs.push(() => { anvilOf(g); }, () => { pressOf(g); });
      for (const dir of [1, -1]) if (list(m.slings).some((s) => s.dir === dir)) jobs.push(() => { frameOf(g, dir); }, () => { armOf(g, dir); });
      if (list(m.zones).some((z) => z && z.dark)) jobs.push(() => { pool(g); eyes(g); });
      return jobs;
    },

    /** What lies on the ground, behind everybody. */
    under(g, view, left, right) {
      const { ctx } = g;
      const mission = view.mission || {};
      const at = (x0, x1) => x1 > left && x0 < right;
      if (view !== seen) {
        seen = view;
        for (const e of list(view.events)) if (e && e.type === FX.JUMP && e.kind === 'sling') for (const s of list(mission.slings)) if (Math.abs(s.x - e.x) < 90 && Math.abs(s.y - e.y) < 60) thrown.set(s, g.t);
      }
      list(mission.plots).forEach((p, i) => { if (at(p.x - 50, p.x + p.w + 20)) { g.blit(plotOf(g, p.w, i), p.x, p.y + 1); hands(g, p, list(view.heroes)); } });
      for (const p of list(view.plots)) if (p && !his.has(p.id)) his.set(p.id, { p, up: 0 });
      for (const [id, o] of his) { // it comes up in a moment, and settles in another
        const there = list(view.plots).some((p) => p && p.id === id);
        o.up = clamp01(o.up + (there ? 1 : -1) * 3 * Math.min(0.1, Math.max(0, g.t - lately)));
        if (!there && o.up <= 0) { his.delete(id); continue; }
        if (!at(o.p.x - 50, o.p.x + o.p.w + 20)) continue;
        g.blitXY(plotOf(g, o.p.w, idNum(id)), o.p.x, o.p.y + 1, 1, o.up);
        if (o.up >= 1) hands(g, o.p, [...list(view.heroes), ...caught(view)]);
      }
      lately = g.t;
      list(mission.rails).forEach((rail, i) => {
        for (const x of [rail.x0, rail.x1]) if (at(x - 80, x + 80)) g.blit(portalOf(g), x, rail.y + 2);
        const lit = comingOn(view, i);
        if (isTower(mission)) { // elsewhere they are in the ground already (world.js)
          g.world();
          ctx.fillStyle = darken(g.kit.K.pal.iron, 0.35); ctx.fillRect(rail.x0, rail.y - 3, rail.x1 - rail.x0, 4);
          ctx.fillStyle = lighten(g.kit.K.pal.iron, 0.35); ctx.fillRect(rail.x0, rail.y - 3, rail.x1 - rail.x0, 1.2);
        }
        for (const x of signalsOn(rail)) if (at(x - 50, x + 50)) g.blit(signalOf(g, lit && frac(g.t * 2.4) < 0.62), x, rail.y + 1);
      });
      for (const b of list(mission.belts)) if (at(b.x, b.x + b.w)) belt(g, b);
      for (const p of list(view.presses)) if (p && at(p.x - 80, p.x + 80)) g.blit(anvilOf(g), p.x, p.y);
      for (const s of list(mission.slings)) {
        if (!at(s.x - 130, s.x + 130)) continue;
        const u = (g.t - (thrown.get(s) ?? -9)) / THROW;
        const up = u < 0.14 ? (u / 0.14) ** 0.6 : u < 1 ? 1 - ((u - 0.14) / 0.86) ** 2 : 0;
        g.shadow(frameOf(g, s.dir), s.x, s.y + 1, 30, true);
        g.blitRot(armOf(g, s.dir), s.x + s.dir * PIVOT[0], s.y + 1 + PIVOT[1], s.dir * 1.25 * up);
        g.blit(frameOf(g, s.dir), s.x, s.y + 1);
      }
    },

    /** Carts and presses: in front of the horde, whom they do not mind either. */
    over(g, view, left, right) {
      const { ctx } = g;
      const rails = list(view.mission && view.mission.rails);
      for (const c of list(view.carts)) {
        if (!c || !c.running || !(c.x > left - 60 && c.x < right + 60)) continue;
        const rail = rails[c.id];
        const from = rail ? Math.min(Math.abs(c.x - rail.x0), Math.abs(rail.x1 - c.x)) : 99;
        const s = cartOf(g, c.dir);
        ctx.globalAlpha = clamp01(from / 40);
        g.shadow(s, c.x, c.y + 1, 34, true);
        const tilt = 0.035 * Math.sin(g.t * 31 + c.id);
        g.blitRot(s, c.x, c.y + 2 - Math.abs(Math.sin(g.t * 27)) * 2, tilt);
        ctx.globalCompositeOperation = 'lighter'; // a lamp on the front of it, for what good that is
        g.blitK(aura(g, '#ffc46a', 'headlamp'), c.x + c.dir * 44, c.y - 34, 1.1);
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;
      }
      for (const p of list(view.presses)) {
        if (!p || !(p.x > left - 90 && p.x < right + 90)) continue;
        const warn = clamp01(num(p.warn));
        const y = p.y - (1 - clamp01(num(p.drop))) * LIFT;
        if (warn > 0) { // where it is about to be
          g.world();
          const f = ctx.createLinearGradient(0, y, 0, p.y);
          const a = (0.16 + 0.34 * warn) * (0.8 + 0.2 * Math.sin(g.t * (14 + 26 * warn)));
          f.addColorStop(0, `rgba(255, 74, 42, ${a * 0.25})`); f.addColorStop(1, `rgba(255, 74, 42, ${a})`);
          ctx.fillStyle = f; ctx.fillRect(p.x - PRESS.w / 2, y, PRESS.w, p.y - y);
        }
        g.blit(pressOf(g), p.x + (warn > 0.3 ? Math.sin(g.t * 70) * 1.6 * warn : 0), y);
      }
    },

    /** The hands that have got hold of somebody, in front of whoever it is. */
    grips(g, view) {
      for (const h of list(view.heroes)) {
        const held = clamp01(num(h && h.held));
        if (held < 0.05) continue;
        const s = graspOf(g, held > 0.85 ? 2 : held > 0.35 ? 1 : 0);
        for (const [d, k] of [[-1, 0.92], [1, 0.8]]) g.blitRise(s, num(h.x) + d * (15 - 4 * held), num(h.y) + 5 + d * 2, Math.min(1, 0.35 + held), k * (1 + 0.04 * Math.sin(g.t * 23 + d)), d < 0);
      }
      for (const e of caught(view)) for (const [d, k] of [[-37, 1.15], [-13, 1.45], [14, 1.35], [36, 1.1]]) g.blitRise(graspOf(g, 2), num(e.x) + d, num(e.y) + 7 + (d & 3), 1, k * (1 + 0.05 * Math.sin(g.t * 19 + d)), d < 0); // he is known to them
    },

    /** The dark over everything so far, with holes in it wherever there is a light: `lamps`: those that stand about, [x, y, r]. */
    drawDark(g, view, lamps) {
      const mission = view.mission || {};
      const zones = list(mission.zones).filter((z) => z && z.dark);
      const since = Math.min(0.1, Math.max(0, g.t - last));
      last = g.t;
      if (!zones.length) { dark = 0; return; }
      const { ctx } = g;
      const me = list(view.heroes).find((h) => h && h.id === view.me);
      if (isTower(mission)) {
        const floor = floorUnder(mission, num(me && me.y));
        dark = clamp01(dark + since * (zones.some((z) => z.floor === floor) ? 1.6 : -1.6));
        if (!dark) return;
      }
      const w = Math.ceil(ctx.canvas.width / COARSE);
      const h = Math.ceil(ctx.canvas.height / COARSE);
      if (!coarse || coarse.width !== w || coarse.height !== h) coarse = makeCanvas(w, h);
      const c = coarse.getContext('2d');
      const k = g.S / COARSE;
      const [ox, oy] = [g.ox / COARSE, g.oy / COARSE];
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.globalCompositeOperation = 'source-over';
      c.clearRect(0, 0, w, h);
      if (isTower(mission)) { c.fillStyle = `rgba(8, 5, 13, ${DARK * dark})`; c.fillRect(0, 0, w, h); } else {
        for (const z of zones) { // it comes on over the first few steps, and stops at the gate
          const [x0, x1] = [z.x0 * k + ox, z.x1 * k + ox];
          if (x1 < 0 || x0 > w) continue;
          const f = c.createLinearGradient(x0, 0, x1, 0);
          const soft = Math.min(0.4, 220 / (z.x1 - z.x0));
          f.addColorStop(0, 'rgba(8, 5, 13, 0)'); f.addColorStop(soft, `rgba(8, 5, 13, ${DARK})`); f.addColorStop(1 - soft * 0.4, `rgba(8, 5, 13, ${DARK})`); f.addColorStop(1, 'rgba(8, 5, 13, 0)');
          c.fillStyle = f; c.fillRect(x0, 0, x1 - x0, h);
        }
      }
      c.globalCompositeOperation = 'destination-out';
      const p = pool(g);
      const light = (x, y, r) => { const at = [x * k + ox, y * k + oy]; const R = r * k; if (at[0] > -R && at[0] < w + R) c.drawImage(p.img, at[0] - R, at[1] - R, R * 2, R * 2); };
      const flicker = 1 + 0.02 * Math.sin(g.t * 11) + 0.015 * Math.sin(g.t * 23);
      for (const [x, y, r] of lamps) light(x, y, r * flicker);
      for (const o of list(view.heroes)) if (o) light(num(o.x), num(o.y) - 34, (o.id === view.me ? 270 : 200) * flicker);
      for (const e of list(view.enemies)) if (e && LIT.has(e.state)) light(num(e.x), num(e.y) - 24, 90); // nobody is hit by what could not be seen coming
      for (const o of list(view.carts)) if (o && o.running) light(num(o.x) + o.dir * 40, num(o.y) - 34, 210);
      for (const [i, rail] of list(mission.rails).entries()) if (comingOn(view, i)) for (const x of signalsOn(rail)) light(x, rail.y - 66, 110);
      for (const s of list(view.spawners)) if (s && !s.dead) light(num(s.x), num(s.y) - 40, 150);
      for (const s of [...list(view.shrines), ...list(view.chests)]) if (s) light(num(s.x), num(s.y) - 40, 100);
      for (const a of list(view.areas)) if (a) { light(num(a.x), num(a.y), num(a.r, 60) * 1.5); if (a.high > 0) light(num(a.x), num(a.y) - num(a.high) * 0.4, num(a.high) * 0.6); }
      for (const o of list(view.shots)) if (o) light(num(o.x), num(o.y), 70);
      for (const o of list(view.projectiles)) if (o) light(num(o.x), num(o.y), o.element ? 100 : 46);
      g.dev();
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(coarse, 0, 0, w * COARSE, h * COARSE);
      const s = eyes(g);
      for (const e of list(view.enemies)) { // which leaves the eyes
        const def = e && ENEMIES[e.type];
        if (!def || e.state === 'stun' || e.state === 'spawn' || (def.hides && def.hides.includes(e.state))) continue;
        if (!isTower(mission) && !zones.some((z) => e.x > z.x0 + 60 && e.x < z.x1)) continue;
        if (frac(g.t * 0.27 + idNum(e.id) * 0.37) < 0.035) continue; // they blink
        g.blitK(s, num(e.x) + (e.facing < 0 ? -1 : 1) * def.w * 0.22, num(e.y) - def.h * (e.state === 'cling' ? 0.4 : 0.84) * num(e.scale, 1), num(e.scale, 1) * s.up);
      }
    },
  };
}

/** Whoever is doing one of these is lit by it. */
const LIT = new Set(['windup', 'attack', 'fuse', 'charge', 'hang', 'dive']);
/** A pool of light, 64 to each side: as much of the dark as it takes away. */
const pool = (g) => softSprite(g, 'dark|pool', -64, -64, 64, 64, (c) => {
  const f = c.createRadialGradient(0, 0, 0, 0, 0, 64);
  for (const [t, a] of [[0, 1], [0.42, 0.97], [0.62, 0.72], [0.82, 0.26], [1, 0]]) f.addColorStop(t, `rgba(0, 0, 0, ${a})`);
  c.fillStyle = f; c.fillRect(-64, -64, 128, 128);
});
const eyes = (g) => softSprite(g, 'dark|eyes', -12, -8, 12, 8, (c) => {
  haze(c, 0, 0, 11, '#ffb43a', 0.5);
  for (const x of [-3.6, 3.2]) { c.fillStyle = '#ffd66a'; c.beginPath(); c.ellipse(x, 0, 2, 1.5, 0, 0, 7); c.fill(); c.fillStyle = '#fff6cf'; c.beginPath(); c.arc(x, -0.2, 0.8, 0, 7); c.fill(); }
});
