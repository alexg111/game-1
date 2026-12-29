// The gameplay layer, back to front: what the ground does (machines.js), spawners, chests and shrines, traps and beds, ground marks, enemies, carts and presses, the dark, pickups, shots, projectiles, heroes, then
// the warnings that must never be hidden. The renderer draws it over the world; the gallery's close-ups draw it
// on its own, one entity at a time, so both always show the same thing.

import { createAreas } from './areas.js';
import { drawBronze, drawHoist, warmBronze } from './bronze.js';
import { createEnemies } from './enemies.js';
import { drawHero, warmHero } from './heroes.js';
import { drawBlessing, drawFixtures, warmFixtures } from './fixtures.js';
import { createMachines } from './machines.js';
import { drawPickups } from './pickups.js';
import { drawProjectiles, drawShots, warmProjectiles } from './projectiles.js';
import { drawSpawner } from './spawners.js';
import { drawRung, drawTraps, warmTraps } from './traps.js';
import { list, num } from './util.js';

/** @param {{prewarm?: boolean}} [options] passed on to the enemy layer */
export function createScene(options) {
  const enemies = createEnemies(options);
  const areas = createAreas();
  const machines = createMachines();
  const info = { sinceShot: 99, sinceLand: 99, sinceHurt: 99 };
  /** What the effects remember of a hero, and whether something of theirs is out: thrown, and not back yet. */
  const about = (h, view, fx) => {
    if (!fx) return calm;
    fx.heroInfo(h.id, info);
    info.out = !!h.look && list(view.projectiles).some((p) => p && p.owner === h.id && p.kind === h.look.primary);
    return info;
  };
  const calm = Object.freeze({ sinceShot: 99, sinceLand: 99, sinceHurt: 99 });

  return {
    /** Small jobs that bake what these layers will draw, for the renderer's prepare(). */
    warm: (g, mission, hero) => [
      ...enemies.warm(g, mission),
      ...warmFixtures(g, mission),
      ...warmTraps(g, mission),
      ...warmBronze(g, mission),
      ...machines.warm(g, mission),
      ...(hero ? [...warmHero(g, hero), ...warmProjectiles(g, hero.look && hero.look.primary, hero.element, mission ? mission.faction : undefined)] : []),
    ],

    /**
     * @param g Gfx, with the world origin set
     * @param view ViewState (any part may be missing)
     * @param {number} left,right world x range to draw
     * @param {number} [gy] the ground, or in a tower the floor the player's hero is on
     * @param [fx] the effects layer: it remembers each hero's last shot, landing and hurt, and is told when a shield breaks
     * @param {number[][]} [lamps] the lights that stand about, [x, y, r], for where it is dark
     */
    draw(g, view, left, right, fx, gy = num(view.mission && view.mission.groundY, 600), lamps = []) {
      const mission = view.mission || null;
      machines.under(g, view, left, right);
      for (const sp of list(view.spawners)) if (sp && !sp.bell && sp.x > left && sp.x < right && !(sp.y > gy + 4)) // (not the graves under the floor: only their tops would show)
        drawSpawner(g, sp, mission);
      drawFixtures(g, view, left, right);
      drawTraps(g, view, left, right);
      areas.under(g, view.areas, left, right, gy);
      drawHoist(g, view);
      enemies.draw(g, view.enemies, gy, left, right, fx, mission);
      drawRung(g, view);
      machines.over(g, view, left, right);
      machines.drawDark(g, view, lamps);
      drawPickups(g, view.pickups, left, right);
      drawShots(g, view.shots, left, right);
      drawProjectiles(g, view.projectiles, left, right);
      if (fx) fx.drawBeams(g, list(view.heroes));
      drawBlessing(g, view);
      let me = null;
      for (const h of list(view.heroes)) {
        if (!h || typeof h !== 'object') continue;
        if (h.id === view.me) { me = h; continue; }
        if (h.x > left && h.x < right) drawHero(g, h, about(h, view, fx), false, mission);
      }
      if (me) drawHero(g, me, about(me, view, fx), true, mission); // the player's own hero goes on top
      machines.grips(g, view);
      drawBronze(g, view, left, right);
      areas.over(g, view.areas, left, right, gy);
    },
  };
}
