// Level geometry and movement against it. Used by both sides (each builds its own copy from the mission).
// Platforms are rectangles with (x, y) at the top-left corner. Bodies are anchored at the centre of the feet.
// Solid ground lies everywhere below mission.groundY. One-way platforms only ever hold feet coming from above:
// they do not block sideways movement, heads, shots or projectiles. A ramp is a surface that slopes: under a bank everything is
// solid, while a plank (oneWay) holds feet and nothing else. On either, it is the centre of the feet that rests on the slope.

const EPS = 0.01;
const NO_WALLS = Object.freeze([]);

/**
 * @typedef {{x0:number, x1:number, y0:number, y1:number}} Rect
 * @typedef {{x:number, w:number, y0:number, y1:number, oneWay:boolean, base?:number}} Ramp  as in MissionDef.ramps; with a `base` it is
 *   part of a heap on the floor of a tower at that height (roof.js), and nothing to whoever is below
 * @typedef {{x:number, w:number, y:number, v:number}} Belt  as in MissionDef.belts
 * @typedef {{groundY:number, width:number, solids:Rect[], oneWays:Rect[], ramps:Ramp[], belts:Belt[], ground:Rect, flood:Rect|null}} Level  flood: the bronze over a floor, while there is any (bronze.js). Things come to rest on it; moveBody knows nothing of it
 * @typedef {Object} Body
 * @property {number} x  centre of the feet
 * @property {number} y
 * @property {number} vx
 * @property {number} vy
 * @property {number} w
 * @property {number} h
 * @property {boolean} onGround  set by moveBody
 * @property {boolean} onOneWay  set by moveBody: standing on a one-way platform or a plank
 * @property {boolean} [onRamp]  set by moveBody: standing on a slope
 * @property {number} hitWall    set by moveBody: -1 or 1 when a wall stopped it this step, else 0
 * @property {number} dropT      while above zero, one-way platforms are ignored
 */

/**
 * Build the collision view of a mission.
 * @param {import('../shared/contracts.js').MissionDef} mission
 * @returns {Level}
 */
export function createLevel(mission) {
  const solids = [];
  const oneWays = [];
  for (const p of mission.platforms) {
    (p.oneWay ? oneWays : solids).push({ x0: p.x, x1: p.x + p.w, y0: p.y, y1: p.y + p.h });
  }
  return {
    groundY: mission.groundY,
    width: mission.width,
    solids,
    oneWays,
    ramps: mission.ramps || [],
    belts: mission.belts || [],
    ground: { x0: -Infinity, x1: Infinity, y0: mission.groundY, y1: Infinity },
    flood: null,
  };
}

/** The y of a ramp's surface at `x`; past either end, that of the end. */
export const heightOn = (r, x) => r.y0 + (r.y1 - r.y0) * Math.min(1, Math.max(0, (x - r.x) / r.w));
const steepness = (r) => Math.abs(r.y1 - r.y0) / r.w;
const steepest = (ramps) => ramps.reduce((s, r) => Math.max(s, steepness(r)), 0);

/** How fast whatever a body stands on is taking it along, px/s. */
function carriedAt(level, body) {
  if (!body.onGround) return 0;
  for (const b of level.belts) if (body.x >= b.x && body.x <= b.x + b.w && Math.abs(body.y - b.y) < 1) return b.v;
  return 0;
}

/** The ramp a body moving to (x, y) comes to stand on, or null: the highest there. `follow`: it is walking, and goes down with a slope. */
function rampUnder(level, body, x, y, follow) {
  let best = null;
  for (const r of level.ramps) {
    if (x < r.x || x > r.x + r.w || r.base < body.y - 1) continue;
    const at = heightOn(r, x);
    if (r.oneWay && (body.dropT > 0 || body.vy < 0 || body.y > heightOn(r, body.x) + EPS)) continue;
    const reach = follow ? (body.w / 2 + Math.abs(x - body.x)) * steepness(r) + 1 : 0;
    if (y + reach >= at && !(best && heightOn(best, x) <= at)) best = r;
  }
  return best;
}

/** `lip`: a body this far below the top of something steps onto it, as at the end of a slope. */
function blockX(body, x, rect, lip) {
  const half = body.w / 2;
  if (x + half <= rect.x0 || x - half >= rect.x1 || body.y - lip <= rect.y0 || body.y - body.h >= rect.y1) return x;
  if (body.x + half <= rect.x0 + EPS) {
    if (body.vx > 0) body.vx = 0;
    body.hitWall = 1;
    return rect.x0 - half;
  }
  if (body.x - half >= rect.x1 - EPS) {
    if (body.vx < 0) body.vx = 0;
    body.hitWall = -1;
    return rect.x1 + half;
  }
  return x; // already inside sideways: the vertical pass sorts it out
}

/**
 * Move a body one step with its current velocity, stopping at the ground, solid platforms, level edges, ramps,
 * one-way platforms (from above only) and any extra `walls` (closed gates and hatches, for heroes).
 * Gravity is the caller's business.
 * @param {Level} level
 * @param {Body} body
 * @param {number} dt
 * @param {Rect[]} [walls]
 */
export function moveBody(level, body, dt, walls = NO_WALLS) {
  const half = body.w / 2;
  body.hitWall = 0;

  let x = body.x + (body.vx + (level.belts.length > 0 ? carriedAt(level, body) : 0)) * dt;
  if (x < half) {
    x = half;
    if (body.vx < 0) { body.vx = 0; body.hitWall = -1; }
  } else if (x > level.width - half) {
    x = level.width - half;
    if (body.vx > 0) { body.vx = 0; body.hitWall = 1; }
  }
  const solids = level.solids;
  const walking = body.onGround && body.vy >= 0;
  const slope = body.onRamp ? steepest(level.ramps) : 0;
  const lip = half * slope + (slope && Math.abs(x - body.x) + 1); // how far under the top of a slope the feet can be with the body against what it leads to
  for (let i = 0; i < solids.length; i++) x = blockX(body, x, solids[i], lip);
  for (let i = 0; i < walls.length; i++) x = blockX(body, x, walls[i], 0);

  const prevY = body.y;
  let y = prevY + body.vy * dt;
  const ramp = level.ramps.length > 0 ? rampUnder(level, body, x, y, walking) : null;
  const rampY = ramp ? heightOn(ramp, x) : Infinity;
  const step = walking ? lip : 0; // off the foot of a slope, or its top, without leaving the ground
  /** Does the top of `s` hold the feet? Next to a slope that they are on, only once the middle of the body is over it. */
  const holds = (s) => x + half > s.x0 && x - half < s.x1 && y + step >= s.y0
    && (prevY <= s.y0 + EPS ? !(ramp && (x <= s.x0 || x >= s.x1) && s.y0 > rampY - half * steepness(ramp) - 1) : x > s.x0 && x < s.x1 && prevY <= s.y0 + step);
  body.x = x;
  body.onGround = false;
  body.onOneWay = false;
  body.onRamp = false;
  if (body.vy >= 0) {
    let floor = ramp ? rampY : level.groundY;
    let oneWay = ramp !== null && ramp.oneWay;
    for (let i = 0; i < solids.length; i++) {
      const s = solids[i];
      if (s.y0 < floor && holds(s)) { floor = s.y0; oneWay = false; }
    }
    if (!(body.dropT > 0)) {
      const oneWays = level.oneWays;
      for (let i = 0; i < oneWays.length; i++) {
        const s = oneWays[i];
        if (s.y0 < floor && holds(s)) {
          floor = s.y0;
          oneWay = true;
        }
      }
    }
    if (y + step >= floor || floor === rampY) {
      y = floor;
      body.vy = 0;
      body.onGround = true;
      body.onOneWay = oneWay;
      body.onRamp = floor === rampY;
    }
  } else {
    y = Math.min(y, rampY); // jumping uphill
    const prevTop = prevY - body.h;
    for (let i = 0; i < solids.length; i++) {
      const s = solids[i];
      if (x + half > s.x0 && x - half < s.x1 && prevTop >= s.y1 - EPS && y - body.h < s.y1) {
        y = s.y1 + body.h;
        body.vy = 0;
      }
    }
    for (let i = 0; i < walls.length; i++) { // a shut hatch overhead, or rock; the walls of a gate have no underside to meet
      const s = walls[i];
      if (x + half > s.x0 && x - half < s.x1 && prevTop >= s.y1 - EPS && y - body.h < s.y1) {
        y = s.y1 + body.h;
        body.vy = 0;
      }
    }
  }
  body.y = y;
}

/**
 * Where something standing at `x` rests: the top of solid terrain that reaches the ground there, a bank included, else the ground.
 * @param {Level} level
 * @param {number} x
 */
export function standY(level, x) {
  let y = level.groundY;
  for (const s of level.solids) {
    if (x >= s.x0 && x <= s.x1 && s.y1 >= level.groundY - 1 && s.y0 < y) y = s.y0;
  }
  for (const r of level.ramps) if (!r.oneWay && x >= r.x && x <= r.x + r.w) y = Math.min(y, heightOn(r, x));
  return y;
}

/**
 * The first surface at or below a point: a platform top (solid or one-way) or a ramp under it, else the ground.
 * Things that settle, like a burning pool, come to rest here.
 * @param {Level} level
 */
export function surfaceBelow(level, x, y) {
  let floor = level.groundY;
  for (const s of level.solids) if (x >= s.x0 && x <= s.x1 && s.y0 >= y - 2 && s.y0 < floor) floor = s.y0;
  for (const s of level.oneWays) if (x >= s.x0 && x <= s.x1 && s.y0 >= y - 2 && s.y0 < floor) floor = s.y0;
  for (const r of level.ramps) {
    if (x < r.x || x > r.x + r.w || r.base < y - 1) continue;
    const at = heightOn(r, x);
    if (at < floor && (at >= y - 2 || !r.oneWay)) floor = at;
  }
  if (level.flood && y <= level.flood.y1) floor = Math.min(floor, level.flood.y0);
  return floor;
}

/**
 * The solid thing at a point: the ground, a solid platform, a bank, the bronze over a floor, or null. One-way platforms and planks never count.
 * @param {Level} level
 * @returns {(Rect & {slope?: number})|null}  of a ramp: y0 is its surface at `x`, and slope how far that falls for each px to the right
 */
export function solidAt(level, x, y) {
  if (y >= level.groundY) return level.ground;
  if (level.flood && y > level.flood.y0 && y < level.flood.y1) return level.flood;
  const solids = level.solids;
  for (let i = 0; i < solids.length; i++) {
    const s = solids[i];
    if (x > s.x0 && x < s.x1 && y > s.y0 && y < s.y1) return s;
  }
  for (const r of level.ramps) if (!r.oneWay && x > r.x && x < r.x + r.w && y > heightOn(r, x) && !(r.base < y)) return surfaceOf(r, x);
  return null;
}

const surfaceOf = (r, x) => ({ x0: r.x, x1: r.x + r.w, y0: heightOn(r, x), y1: Infinity, slope: (r.y1 - r.y0) / r.w });

/**
 * A one-way platform or a plank that something falling from (x0, y0) to (x1, y1) lands on, or null.
 * @param {Level} level
 * @returns {(Rect & {slope?: number})|null}
 */
export function oneWayLanding(level, x0, y0, x1, y1) {
  if (y1 <= y0) return null;
  const oneWays = level.oneWays;
  for (let i = 0; i < oneWays.length; i++) {
    const s = oneWays[i];
    if (x1 > s.x0 && x1 < s.x1 && y0 <= s.y0 && y1 >= s.y0) return s;
  }
  for (const r of level.ramps) if (r.oneWay && x1 > r.x && x1 < r.x + r.w && y0 <= heightOn(r, x0) && y1 >= heightOn(r, x1)) return surfaceOf(r, x1);
  return null;
}

/** Where the segment (x0,y0)-(x1,y1) goes into a bank, as a fraction 0..1 along it, or -1 if none is in its way. */
export function bankEntry(ramps, x0, y0, x1, y1) {
  let first = -1;
  for (const r of ramps) {
    if (r.oneWay) continue;
    const over = (x, y) => y - (r.y0 + ((r.y1 - r.y0) * (x - r.x)) / r.w); // below zero: in the air over the line of its surface
    const from = over(x0, y0);
    const to = over(x1, y1);
    if (from >= 0 || to <= 0) continue;
    const t = from / (from - to);
    const x = x0 + (x1 - x0) * t;
    if (x >= r.x && x <= r.x + r.w && (first < 0 || t < first)) first = t;
  }
  return first;
}

/**
 * Where the segment (x0,y0)-(x1,y1) enters a box, as a fraction 0..1 along it, or -1 if it misses.
 * The box is given by its edges.
 */
export function segmentBoxEntry(x0, y0, x1, y1, left, top, right, bottom) {
  let tMin = 0;
  let tMax = 1;
  const dx = x1 - x0;
  if (dx === 0) {
    if (x0 < left || x0 > right) return -1;
  } else {
    let a = (left - x0) / dx;
    let b = (right - x0) / dx;
    if (a > b) { const s = a; a = b; b = s; }
    if (a > tMin) tMin = a;
    if (b < tMax) tMax = b;
    if (tMin > tMax) return -1;
  }
  const dy = y1 - y0;
  if (dy === 0) {
    if (y0 < top || y0 > bottom) return -1;
  } else {
    let a = (top - y0) / dy;
    let b = (bottom - y0) / dy;
    if (a > b) { const s = a; a = b; b = s; }
    if (a > tMin) tMin = a;
    if (b < tMax) tMax = b;
    if (tMin > tMax) return -1;
  }
  return tMin;
}
