// Chests and shrines, per frame: the sprite, its shadow, the light it gives off while there is something to be had from it,
// and what is said over it when the hero is near enough to use it (the words are in hud.js).

import { BLESSING_COLOR, chest, shrine } from './art/shrine.js';
import { aura, mote } from './art/marks.js';
import { twinkle } from './bits.js';
import { frac, idNum, list, num } from './util.js';

const shrineOf = (g, gives, lit) => g.sprite(`fix|shrine|${gives}|${lit}`, -34, -102, 34, 8, (c) => shrine(c, g.kit.K, gives, lit));
const chestOf = (g, open) => g.sprite(`fix|chest|${open}`, -34, -56, 34, 6, (c) => chest(c, g.kit.K, open));
const seen = (o, left, right) => o && o.x > left - 40 && o.x < right + 40;

/** Draw what is there to be used, behind everybody. `use`: HudView.use, `keys`: how many the hero has. */
export function drawFixtures(g, view, left, right) {
  const { ctx } = g;
  const hud = view.hud || {};
  for (const s of list(view.shrines)) {
    if (!seen(s, left, right)) continue;
    const [x, y] = [num(s.x), num(s.y)];
    const lit = s.used !== true;
    const body = shrineOf(g, s.gives, lit);
    g.shadow(body, x, y + 1, 26, true);
    g.blit(body, x, y);
    if (!lit) continue;
    const col = BLESSING_COLOR[s.gives] || '#ffffff';
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.34 + 0.12 * Math.sin(g.t * 2.2 + idNum(s.id));
    g.blitK(aura(g, col, `bless${s.gives}`), x, y - 56, 1.5);
    const dust = mote(g, col, `bless${s.gives}`);
    for (let i = 0; i < 6; i++) { // something goes up from it, all the time
      const p = frac(g.t * 0.22 + i / 6);
      ctx.globalAlpha = Math.sin(p * Math.PI) * 0.9;
      g.blitK(dust, x + Math.sin(i * 2.3 + g.t * 0.9) * (10 + 8 * p), y - 62 - 62 * p, 0.9 - 0.4 * p);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
  for (const c of list(view.chests)) {
    if (!seen(c, left, right)) continue;
    const [x, y] = [num(c.x), num(c.y)];
    const body = chestOf(g, c.open === true);
    g.shadow(body, x, y + 1, 26, true);
    g.blit(body, x, y);
    if (c.open || !(num(hud.keys) > 0)) continue;
    ctx.globalCompositeOperation = 'lighter'; // there is a key to it: it cannot be missed
    ctx.globalAlpha = 0.4 + 0.18 * Math.sin(g.t * 4);
    g.blitK(aura(g, '#ffd45a', 'chest'), x, y - 20, 1.25);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 3; i++) g.blitK(twinkle(g), x + [-20, 4, 22][i], y - [40, 48, 30][i], 0.25 + 0.6 * Math.abs(Math.sin(g.t * 2.3 + i * 1.7)));
  }
}

/** The light a blessed hero goes about in, behind them; it gutters before it goes out. */
export function drawBlessing(g, view) {
  const { blessing } = view.hud || {};
  if (!blessing) return;
  const { ctx } = g;
  const col = BLESSING_COLOR[blessing.kind] || '#ffffff';
  const left = num(blessing.left);
  const k = left < 3 ? 0.45 + 0.4 * Math.sin(g.t * 16) : 0.72 + 0.12 * Math.sin(g.t * 3);
  ctx.globalCompositeOperation = 'lighter';
  for (const h of list(view.heroes)) {
    if (!h || h.down) continue;
    ctx.globalAlpha = Math.max(0, k);
    g.blitXY(aura(g, col, `bless${blessing.kind}`), num(h.x), num(h.y) - 32, 1.05, 1.25);
    const dust = mote(g, col, `bless${blessing.kind}`);
    for (let i = 0; i < 5; i++) {
      const p = frac(g.t * 0.6 + i / 5);
      ctx.globalAlpha = Math.max(0, k * Math.sin(p * Math.PI) * 1.2);
      g.blitK(dust, num(h.x) + Math.sin(i * 2.6 + g.t * 2) * 24, num(h.y) - 4 - 74 * p, 1);
    }
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

/** Small jobs that bake what a mission has standing about, for the renderer's prepare(). Which gift a shrine gives is known only once it has begun. */
export function warmFixtures(g, mission) {
  const jobs = [];
  if (mission && list(mission.chests).length) for (const open of [false, true]) jobs.push(() => chestOf(g, open));
  const gives = new Set(list(mission && mission.shrines).flatMap((s) => (s.gives ? [s.gives] : Object.keys(BLESSING_COLOR))));
  for (const gift of gives) for (const lit of [true, false]) jobs.push(() => g.shadow(shrineOf(g, gift, lit), -1e7, 0, 26, true));
  return jobs;
}
