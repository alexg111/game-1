// Aiming for a thumb: picks the aim point from what the hero sees. No DOM.
// No drag: the nearest enemy. Dragging: the enemy nearest the drag's
// direction, or the bare direction when nobody is there. Off Shoot, a hero
// with a shield turns it to the next arrow instead. A boss with parts is
// shot at the part nearest to the hero's own height, one who is ringing at a
// rope by way of the rope, and one under a bell of his own by way of the bell.
import { ENEMIES, SPAWNER, bodyHeight, isHidden, partAt } from '../data/enemies.js';
import { TUNING } from '../data/tuning.js';
import { ENEMY } from '../shared/contracts.js';
import { upClose, weaponReach } from '../shared/math.js';
import { bankEntry, segmentBoxEntry } from '../sim/level.js';

const STICKY = 0.75; // the current target counts as this much nearer, so that two alike do not swap
const CONE = 20 * (Math.PI / 180); // a drag takes the enemy this close to its direction
const MAX_RANGE = 760;
const TURN_TO = 340; // it turns to whoever is this close, before a short weapon can reach them

const WARNING = 0.9; // seconds before it arrives that a shot is worth turning a shield to
const UNDER = 50; // px to either side of a hanging bell that it would still come down on him
const BODY = 60; // px above or below the hero's eyes that a shot still counts as coming at them

/** Which way the hostile shot is that will reach the hero first, as a point to aim at; null when none is on its way. */
function incoming(shots, x, y) {
  let best = null;
  let soonest = WARNING;
  for (const s of shots) {
    const t = (x - s.x) / s.vx;
    if (s.deflected || !(t > 0 && t < soonest) || Math.abs(s.y + s.vy * t - y) > BODY) continue;
    soonest = t;
    best = { aimX: s.x, aimY: s.y };
  }
  return best;
}

const blocked = (mission, x0, y0, x1, y1) => bankEntry(mission.ramps || [], x0, y0, x1, y1) >= 0 || mission.platforms.some((p) => !p.oneWay
  && segmentBoxEntry(x0, y0, x1, y1, p.x, p.y, p.x + p.w, p.y + p.h) >= 0);

export function createThumbAim() {
  let current = null;
  /**
   * @param {number|null} drag direction in radians, or null @param {number} moveX -1..1
   * @param {boolean} [resting] nothing is being shot or drawn back: a shield is up, and turns to whatever is coming
   */
  return (view, stats, drag, moveX, resting = false) => {
    const me = view.heroes.find((h) => h.id === view.me);
    const weapon = stats.primary;
    const eyeY = me.y - TUNING.hero.muzzleY;
    const turn = resting && stats.shield ? incoming(view.shots, me.x, eyeY) : null;
    if (turn) return turn;
    const drop = weapon.path === 'arc' || weapon.path === 'ball' ? weapon.gravity : 0; // (something lobbed is aimed at where it is to land, and the simulation does the rest)
    const thrown = weaponReach(weapon) * (drop > 0 ? 0.75 : 0.92) + (weapon.path === 'plant' ? weapon.sentry.range * 0.6 : 0); // what stands about reaches further by itself
    const range = upClose(weapon) ? TURN_TO : Math.min(MAX_RANGE, Math.max(TURN_TO, thrown));
    const ahead = weapon.path === 'lance' && drag === null ? Math.sign(moveX) : 0; // nobody turns their back on where they are running with one of those

    let best = null;
    const consider = (id, x, y, vx, first = false) => {
      const d = Math.hypot(x - me.x, y - eyeY);
      if (d > range || (x - me.x) * ahead < 0 || blocked(view.mission, me.x, eyeY, x, y)) return;
      let cost = first ? 0 : id === current ? d * STICKY : d;
      if (drag !== null) {
        const off = Math.atan2(y - eyeY, x - me.x) - drag;
        cost = Math.abs(Math.atan2(Math.sin(off), Math.cos(off)));
        if (cost > CONE) return;
      }
      if (!best || cost < best.cost) best = { id, x: upClose(weapon) ? x : x + vx * Math.min(0.5, d / weapon.speed), y, cost };
    };
    for (const e of view.enemies) {
      if (e.type === ENEMY.PILE || isHidden(e.type, e.state)) continue;
      const part = partAt(ENEMIES[e.type], e.broken, e.y, me.y); // of a boss with parts: where the hero stands is the choice
      consider(e.id, e.x, e.y - (part ? part.high : (bodyHeight(e.type, e.state) * e.scale) / 2), e.vx);
    }
    for (const p of view.traps) {
      const ripe = p.state === 'taut' || (p.kind === 'muster' && p.state === 'hang' && view.enemies.some((e) => e.type === ENEMY.BELLFOUNDER && Math.abs(e.x - p.x) < UNDER && e.y > p.y));
      const first = ripe && (!upClose(weapon) || Math.hypot(p.x - me.x, Math.max(0, eyeY - p.y)) < weaponReach(weapon)); // the end of it, which hangs over a hero's head
      if (drag !== null || p.kind === 'muster' || first) consider(`trap${p.id}`, p.x, p.y - TUNING.traps[p.kind].h / 2, 0, first); // barrels and loads only for whoever means it
    }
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
