// Level geometry and movement against it. Used by both sides (each builds its own copy from the mission).
// Platforms are rectangles with (x, y) at the top-left corner. Bodies are anchored at the centre of the feet.
// Solid ground lies everywhere below mission.groundY. One-way platforms only ever hold feet coming from above:
// they do not block sideways movement, heads, shots or projectiles.

const EPS = 0.01;
const NO_WALLS = Object.freeze([]);

/**
 * @typedef {{x0:number, x1:number, y0:number, y1:number}} Rect
 * @typedef {{groundY:number, width:number, solids:Rect[], oneWays:Rect[], ground:Rect}} Level
 * @typedef {Object} Body
 * @property {number} x  centre of the feet
 * @property {number} y
 * @property {number} vx
 * @property {number} vy
 * @property {number} w
 * @property {number} h
 * @property {boolean} onGround  set by moveBody
 * @property {boolean} onOneWay  set by moveBody: standing on a one-way platform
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
    ground: { x0: -Infinity, x1: Infinity, y0: mission.groundY, y1: Infinity },
  };
}

function blockX(body, x, rect) {
  const half = body.w / 2;
  if (x + half <= rect.x0 || x - half >= rect.x1 || body.y <= rect.y0 || body.y - body.h >= rect.y1) return x;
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
 * Move a body one step with its current velocity, stopping at the ground, solid platforms, level edges,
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

  let x = body.x + body.vx * dt;
  if (x < half) {
    x = half;
    if (body.vx < 0) { body.vx = 0; body.hitWall = -1; }
  } else if (x > level.width - half) {
    x = level.width - half;
    if (body.vx > 0) { body.vx = 0; body.hitWall = 1; }
  }
  const solids = level.solids;
  for (let i = 0; i < solids.length; i++) x = blockX(body, x, solids[i]);
  for (let i = 0; i < walls.length; i++) x = blockX(body, x, walls[i]);
  body.x = x;

  const prevY = body.y;
  let y = prevY + body.vy * dt;
  body.onGround = false;
  body.onOneWay = false;
  if (body.vy >= 0) {
    let floor = level.groundY;
    let oneWay = false;
    for (let i = 0; i < solids.length; i++) {
      const s = solids[i];
      if (s.y0 < floor && x + half > s.x0 && x - half < s.x1 && prevY <= s.y0 + EPS && y >= s.y0) floor = s.y0;
    }
    if (!(body.dropT > 0)) {
      const oneWays = level.oneWays;
      for (let i = 0; i < oneWays.length; i++) {
        const s = oneWays[i];
        if (s.y0 < floor && x + half > s.x0 && x - half < s.x1 && prevY <= s.y0 + EPS && y >= s.y0) {
          floor = s.y0;
          oneWay = true;
        }
      }
    }
    if (y >= floor) {
      y = floor;
      body.vy = 0;
      body.onGround = true;
      body.onOneWay = oneWay;
    }
  } else {
    const prevTop = prevY - body.h;
    for (let i = 0; i < solids.length; i++) {
      const s = solids[i];
      if (x + half > s.x0 && x - half < s.x1 && prevTop >= s.y1 - EPS && y - body.h < s.y1) {
        y = s.y1 + body.h;
        body.vy = 0;
      }
    }
    for (let i = 0; i < walls.length; i++) { // a shut hatch overhead; the walls of a gate have no underside to meet
      const s = walls[i];
      if (prevTop >= s.y1 - EPS && y - body.h < s.y1) {
        y = s.y1 + body.h;
        body.vy = 0;
      }
    }
  }
  body.y = y;
}

/**
 * Where something standing at `x` rests: the top of solid terrain that reaches the ground there, else the ground.
 * @param {Level} level
 * @param {number} x
 */
export function standY(level, x) {
  let y = level.groundY;
  for (const s of level.solids) {
    if (x >= s.x0 && x <= s.x1 && s.y1 >= level.groundY - 1 && s.y0 < y) y = s.y0;
  }
  return y;
}

/**
 * The first surface at or below a point: a platform top (solid or one-way) under it, else the ground.
 * Things that settle, like a burning pool, come to rest here.
 * @param {Level} level
 */
export function surfaceBelow(level, x, y) {
  let floor = level.groundY;
  for (const s of level.solids) if (x >= s.x0 && x <= s.x1 && s.y0 >= y - 2 && s.y0 < floor) floor = s.y0;
  for (const s of level.oneWays) if (x >= s.x0 && x <= s.x1 && s.y0 >= y - 2 && s.y0 < floor) floor = s.y0;
  return floor;
}

/**
 * The solid thing at a point: the ground, a solid platform, or null. One-way platforms never count.
 * @param {Level} level
 * @returns {Rect|null}
 */
export function solidAt(level, x, y) {
  if (y >= level.groundY) return level.ground;
  const solids = level.solids;
  for (let i = 0; i < solids.length; i++) {
    const s = solids[i];
    if (x > s.x0 && x < s.x1 && y > s.y0 && y < s.y1) return s;
  }
  return null;
}

/**
 * A one-way platform that something falling from (x0, y0) to (x1, y1) lands on, or null.
 * @param {Level} level
 * @returns {Rect|null}
 */
export function oneWayLanding(level, x0, y0, x1, y1) {
  if (y1 <= y0) return null;
  const oneWays = level.oneWays;
  for (let i = 0; i < oneWays.length; i++) {
    const s = oneWays[i];
    if (x1 > s.x0 && x1 < s.x1 && y0 <= s.y0 && y1 >= s.y0) return s;
  }
  return null;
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
