// Barrels, hanging loads, beds and baskets, per frame: standing, rolling, fizzing, coming down, and giving under somebody's boots.

import { FX } from '../shared/contracts.js';
import { isTower, roofOver } from '../shared/view.js';
import { APEX, BARREL_R, barrel, barrelEnd, bed, crane, line, load } from './art/traps.js';
import { bellShape } from './art/bellfounder.js';
import { basket } from './art/engines.js';
import { aura } from './art/marks.js';
import { idNum, list, num } from './util.js';

const REACH = 118; // from the crane's foot to the rope
const barrelOf = (g) => g.sprite('trap|barrel', -26, -54, 26, 6, (c) => barrel(c, g.kit.KF));
const rollerOf = (g) => g.sprite('trap|roller', -BARREL_R - 3, -BARREL_R - 3, BARREL_R + 3, BARREL_R + 3, (c) => barrelEnd(c, g.kit.K));
const loadOf = (g) => g.sprite('trap|load', -54, -APEX - 10, 54, 10, (c) => load(c, g.kit.KF));
const bedOf = (g) => g.sprite('trap|bed', -58, -70, 58, 6, (c) => bed(c, g.kit.KF));
/** One of the Bellfounder's small ones, its lip on y = 0, on a hook. */
const musterOf = (g) => g.sprite('trap|muster', -24, -52, 24, 6, (c) => { c.fillStyle = g.kit.K.pal.ironDark; c.beginPath(); c.ellipse(3, 0, 5, 5, 0, 0, 7); c.fill(); bellShape(c, g.kit.KF, 40); });
/** What was under a balloon, once there is no balloon. */
const basketOf = (g) => g.sprite('trap|basket', -28, -40, 28, 5, (c) => { c.scale(1.15, 1.15); basket(c, g.kit.KF, false); });
const lineOf = (g, len) => g.sprite(`trap|line|${len}`, -5, -2, 5, len + 2, (c) => line(c, g.kit.K, len));
const craneOf = (g, h) => g.sprite(`trap|crane|${h}`, -44, -h - 8, REACH + 14, 8, (c) => crane(c, g.kit.KF, h, REACH));

/** What a load at (x, y) hangs from: the foot of its crane and how high that is or, under a roof or in a tower, the y its rope goes up to. */
function hangsFrom(mission, y) {
  if (mission.roof) return { up: roofOver(mission, y) - 30 };
  if (isTower(mission)) return { up: y - 460 };
  if (mission.faction === 'clockwork') return { up: y - 700 }; // a ceiling nobody can see
  return { crane: Math.round(num(mission.groundY, 600) - y + APEX + 44) };
}

const bounced = new Map(); // x of a bed -> renderer time somebody last jumped off it
let last = null;

/** Behind everybody: the beds, then what is still to be set off. */
export function drawTraps(g, view, left, right) {
  const mission = view.mission || {};
  const { ctx } = g;
  const near = (o) => o && o.x > left - 140 && o.x < right + 140;
  if (view !== last) {
    last = view;
    for (const e of list(view.events)) if (e && e.type === FX.JUMP && e.kind === 'bed') for (const b of list(mission.beds)) if (Math.abs(b.x - e.x) < 60 && Math.abs(b.y - e.y) < 40) bounced.set(b, g.t);
  }
  for (const b of list(mission.beds)) {
    if (!near(b)) continue;
    const s = bedOf(g);
    g.shadow(s, b.x, b.y + 1, 44, true);
    const u = g.t - (bounced.get(b) ?? -9);
    const give = u < 0.9 ? 0.24 * Math.exp(-u * 5) * Math.cos(u * 26) : 0; // it goes on for a while
    if (give) g.blitXY(s, b.x, b.y, 1 + give * 0.2, 1 - give); else g.blit(s, b.x, b.y);
  }
  for (const p of list(mission.loads)) { // the crane stays when what hung from it has come down
    if (!near(p)) continue;
    const { crane: h, up } = hangsFrom(mission, p.y);
    if (h) { const s = craneOf(g, h); g.shadow(s, p.x - REACH, mission.groundY + 1, 10, true); g.blit(s, p.x - REACH, mission.groundY + 2); }
    const top = h ? mission.groundY - h + 22 : up;
    const held = list(view.traps).some((q) => q.kind === 'load' && q.state === 'hang' && Math.abs(q.x - p.x) < 1);
    g.blit(lineOf(g, Math.max(8, Math.round((held ? p.y - APEX : p.y - APEX - 40) - top))), p.x, top);
  }
  for (const p of list(view.traps)) {
    if (!near(p)) continue;
    const [x, y] = [num(p.x), num(p.y)];
    if (p.kind === 'muster') { // on a rope from somewhere up in the roof, going, until somebody stops it
      const s = musterOf(g);
      const ring = 0.2 * Math.sin(g.t * 7 + idNum(p.id)) + (num(p.flash, 99) < 0.4 ? 0.3 * Math.sin(p.flash * 40) : 0);
      if (p.state === 'hang') { g.blit(lineOf(g, 260), x, y - 306); g.blitRot(s, x, y - 46 * (1 - Math.cos(ring)), ring); } else g.blit(s, x, y);
      continue;
    }
    if (p.kind === 'basket') { g.blitRot(basketOf(g), x, y, 0.22 * Math.sin(g.t * 9 + idNum(p.id))); continue; }
    if (p.kind === 'load') {
      const s = loadOf(g);
      if (p.state === 'hang') g.blitRot(s, x, y - APEX * (1 - Math.cos(0.02)), 0.018 * Math.sin(g.t * 1.3 + idNum(p.id)) + (num(p.flash, 99) < 0.4 ? 0.05 * Math.sin(p.flash * 40) : 0));
      else g.blit(s, x, y);
      continue;
    }
    const fuse = p.state === 'fuse';
    const s = barrelOf(g);
    g.shadow(s, x, y + 1, 18, true);
    if (p.state === 'roll' || (fuse && Math.abs(num(p.vx)) > 20)) g.blitRot(rollerOf(g), x, y - BARREL_R, x / BARREL_R);
    else if (fuse) g.blitXY(s, x, y, 1.08 + 0.05 * Math.sin(g.t * 60), 1.06 - 0.04 * Math.sin(g.t * 60)); // it has had enough
    else g.blitRot(s, x, y, num(p.flash, 99) < 0.25 ? 0.06 * Math.sin(p.flash * 50) : 0);
    if (!fuse) continue;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.6 + 0.35 * Math.sin(g.t * 44);
    g.blitK(aura(g, '#ff7a22', 'hot'), x, y - 24, 1.3);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
}

export function warmTraps(g, mission) {
  if (!mission) return [];
  const jobs = [];
  if (list(mission.barrels).length) jobs.push(() => g.shadow(barrelOf(g), -1e7, 0, 18, true), () => rollerOf(g));
  if (list(mission.beds).length) jobs.push(() => g.shadow(bedOf(g), -1e7, 0, 44, true));
  if (list(mission.loads).length) jobs.push(() => loadOf(g));
  if (mission.faction === 'army') jobs.push(() => basketOf(g));
  if (mission.decor && mission.decor.theme === 'keep') jobs.push(() => musterOf(g), () => lineOf(g, 260));
  for (const p of list(mission.loads)) {
    const { crane: h, up } = hangsFrom(mission, p.y);
    const top = h ? mission.groundY - h + 22 : up;
    jobs.push(() => { if (h) g.shadow(craneOf(g, h), -1e7, 0, 10, true); lineOf(g, Math.max(8, Math.round(p.y - APEX - top))); lineOf(g, Math.max(8, Math.round(p.y - APEX - 40 - top))); });
  }
  return jobs;
}
