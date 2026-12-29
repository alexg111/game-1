// The roof over the last floor of Deepwarren. It stands on props (MissionDef.props), each of which holds a stretch of it, until the Pit Boss
// takes one out to fight with (pitboss.js). What has come down stays down: a heap on the floor, and a hole over it with nothing to hang
// from. Each side has a room of its own, which this keeps as the horde says it is.

import { circleHitsFeetBox } from '../shared/math.js';
import { roofOver } from '../shared/view.js';
import { TUNING } from '../data/tuning.js';
import { isBoss } from '../data/enemies.js';
import { isSafe } from './boss.js';
import { setState } from './enemy-ai.js';
import { createLevel } from './level.js';
import { mark } from './marks.js';

const T = TUNING.roof;
const NOBODY = { id: 0 }; // whose mark it is: it comes down whether or not he is still about

/** The mission as one side has it: itself, or where there is a roof to come down, or bronze to come up (bronze.js), a copy that can be changed. */
export const ownRoom = (mission) => (mission.props ? { ...mission, ramps: mission.ramps || [], holes: [] } : mission.bronze ? { ...mission } : mission);

const floorOf = (mission) => mission.zones.at(-1).floor ?? mission.groundY;

/** A heap is two banks: up to the middle of it, and down again. */
function heapAt(mission, x) {
  const base = floorOf(mission);
  const bank = (from, y0, y1) => ({ x: from, w: T.run, y0, y1, oneWay: false, base });
  return [bank(x - T.run, base, base - T.high), bank(x, base - T.high, base)];
}

/** Make the room of `side`, either side, what it is with these props gone. True if that is news to it. */
export function fitRoom(side, props) {
  const { mission } = side;
  const down = (mission.props || []).filter((p, i) => props[i].left === 0);
  if (down.length === (mission.holes || []).length) return false;
  mission.ramps = [...mission.ramps.filter((r) => r.base === undefined), ...down.flatMap((p) => heapAt(mission, p.heap))];
  mission.holes = down.map(({ hole: [x0, x1] }) => ({ x0, x1, y: roofOver(mission, floorOf(mission)) }));
  side.level = createLevel(mission);
  return true;
}

/** Whatever has nothing under it any more, comes down. */
export function stepRoof(H) {
  H.props.forEach((prop, i) => {
    if (!prop.left) return;
    const was = prop.left;
    const { x0, x1 } = H.mission.props[i];
    const at = { x: (x0 + x1) / 2, y: floorOf(H.mission) - T.over };
    prop.left = Math.max(0, was - H.dt);
    if (was > T.falls && prop.left <= T.falls) mark(H, NOBODY, { ...at, r: T.blastRadius, after: T.falls, what: 'roof' });
    if (prop.left > 0) return;
    fitRoom(H, H.props);
    const under = H.enemies.filter((e) => isBoss(e) && !e.dead && !isSafe(H, e) && circleHitsFeetBox(at.x, at.y, T.blastRadius, e.x, e.y, e.w, e.h));
    H.blast(at.x, at.y, T, null, 'roof');
    for (const e of under) if (!e.dead) { // (at the end of a phase he is not in it for long, but it is told)
      setState(e, 'stun');
      Object.assign(e, { stunT: T.daze, caught: 'roof' });
    }
  });
}
