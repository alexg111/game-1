// Aiming for a thumb: picks the aim point from what the hero sees. No DOM.
// No drag: the nearest enemy. Dragging: the enemy nearest the drag's
// direction, or the bare direction when nobody is there.
import { SPAWNER, bodyHeight } from '../data/enemies.js';
import { TUNING } from '../data/tuning.js';
import { ENEMY } from '../shared/contracts.js';
import { segmentBoxEntry } from '../sim/level.js';

const STICKY = 0.75; // the current target counts as this much nearer, so that two alike do not swap
const CONE = 20 * (Math.PI / 180); // a drag takes the enemy this close to its direction
const MAX_RANGE = 760;

const blocked = (mission, x0, y0, x1, y1) => mission.platforms.some((p) => !p.oneWay
  && segmentBoxEntry(x0, y0, x1, y1, p.x, p.y, p.x + p.w, p.y + p.h) >= 0);

export function createThumbAim() {
  let current = null;
  /** @param {number|null} drag direction in radians, or null @param {number} moveX -1..1 */
  return (view, stats, drag, moveX) => {
    const me = view.heroes.find((h) => h.id === view.me);
    const weapon = stats.primary;
    const eyeY = me.y - TUNING.hero.muzzleY;
    const drop = weapon.path === 'arc' ? weapon.gravity : 0;
    const range = Math.min(MAX_RANGE, weapon.speed * weapon.life * (drop > 0 ? 0.75 : 0.92));

    let best = null;
    const consider = (id, x, y, vx) => {
      const d = Math.hypot(x - me.x, y - eyeY);
      if (d > range || blocked(view.mission, me.x, eyeY, x, y)) return;
      let cost = id === current ? d * STICKY : d;
      if (drag !== null) {
        const off = Math.atan2(y - eyeY, x - me.x) - drag;
        cost = Math.abs(Math.atan2(Math.sin(off), Math.cos(off)));
        if (cost > CONE) return;
      }
      if (!best || cost < best.cost) best = { id, x: x + vx * Math.min(0.5, d / weapon.speed), y, cost };
    };
    for (const e of view.enemies) if (e.type !== ENEMY.PILE) consider(e.id, e.x, e.y - (bodyHeight(e.type, e.state) * e.scale) / 2, e.vx);
    for (const s of view.spawners) if (!s.dead) consider(`grave${s.id}`, s.x, s.y - SPAWNER.h / 2, 0);

    current = best ? best.id : null;
    const at = (dx, dy) => ({ aimX: me.x + dx, aimY: eyeY + dy });

    if (best) {
      const dx = best.x - me.x;
      let dy = best.y - eyeY;
      if (drop > 0 && Math.abs(dx) > 1) { // a thrown weapon falls on the way: aim up by the low arc that lands on the target
        const v2 = weapon.speed * weapon.speed;
        const disc = v2 * v2 - drop * (drop * dx * dx - 2 * dy * v2);
        dy = -Math.abs(dx) * (disc > 0 ? (v2 - Math.sqrt(disc)) / (drop * Math.abs(dx)) : 1);
      }
      return at(dx, dy);
    }
    if (drag !== null) return at(Math.cos(drag) * 300, Math.sin(drag) * 300);
    return at((Math.sign(moveX) || me.facing) * 300, 0);
  };
}
