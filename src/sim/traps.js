// Barrels, hanging loads, what falls off a balloon, the Sexton's ropes and the Bellfounder's small bells, on the horde side: what stands or hangs about in a mission until somebody sets it off. A few hits light a
// barrel and a shove sends it rolling; a hit brings a load down. Either way it bursts among the horde and leaves the heroes alone.

import { ENEMY } from '../shared/contracts.js';
import { approach, feetBoxOverlap } from '../shared/math.js';
import { TUNING } from '../data/tuning.js';
import { SPAWNER, isBoss } from '../data/enemies.js';
import { isSafe } from './boss.js';
import { arrivalX, arrivalY, crowdCap } from './director.js';
import { setState } from './enemy-ai.js';
import { heightOn, moveBody } from './level.js';

const T = TUNING.traps;

function make(H, kind, state, x, y, owner = null) {
  const def = T[kind];
  const hp = def.health * H.bigScale;
  return {
    id: H.nextId++, kind, def, x, y, vx: 0, vy: 0, w: def.w, h: def.h, onGround: false, onOneWay: false, hitWall: 0, dropT: 0, hp, maxHp: hp, state, t: 0, by: null, gone: false, owner,
    net: { id: 0, kind, x, y, vx: 0, hp: 1, state },
  };
}

/** The traps of a mission as it starts. */
export const createTraps = (H) => [...(H.mission.barrels || []).map(({ x, y }) => make(H, 'barrel', 'still', x, y)), ...(H.mission.loads || []).map(({ x, y }) => make(H, 'load', 'hang', x, y)), ...(H.mission.ropes || []).map(({ x, y }) => make(H, 'rope', 'hang', x, y))];

/** Hang something up in the middle of a fight. It comes down with whoever hung it. */
export function hang(H, kind, x, y, owner) {
  H.traps.push(make(H, kind, 'hang', x, y, owner));
}

/** What hung under a balloon comes down after it. */
export function dropBasket(H, x, y, by) {
  const p = make(H, 'basket', 'fall', x, y);
  p.by = by || null;
  H.traps.push(p);
}

/** A small bell rings, and somebody comes, by whichever wall is nearer. */
function ring(H, p) {
  if (H.enemies.length >= crowdCap(H)) return;
  const zone = H.mission.zones[p.owner.zone] || { x0: 0, x1: H.level.width };
  const x = p.x < (zone.x0 + zone.x1) / 2 ? zone.x0 + 30 : zone.x1 - 30;
  H.spawn(ENEMY.RUSHER, arrivalX(H, x), arrivalY(H, zone, x), { state: 'spawn', from: 'muster', zone: p.owner.zone });
}

/** What every hero side is told of them. */
export const trapsSeen = (H) => H.traps.map((p) => Object.assign(p.net, { id: p.id, x: p.x, y: p.y, vx: p.vx, hp: Math.max(0, p.hp / p.maxHp), state: p.state }));

/** Nothing can stop it now. */
export function setOffTrap(p, by) {
  if (p.gone || p.state === 'fuse' || p.state === 'fall') return;
  p.hp = 0;
  p.t = 0;
  p.by = by || p.by;
  p.state = p.kind === 'barrel' ? 'fuse' : 'fall';
}

/** A hero has hit one. */
export function hitTrap(p, report, heroId) {
  if (p.gone || p.state === 'fuse' || p.state === 'fall') return;
  p.by = heroId;
  if (report.cause === 'shove' && p.kind === 'barrel') {
    p.vx = Math.sign(report.knockX || p.x - report.fromX) * T.barrel.push;
    p.state = 'roll';
    return;
  }
  p.hp -= report.damage + (report.barbs || 0);
  if (p.hp <= 0) setOffTrap(p, heroId);
}

function bang(H, p) {
  p.gone = true;
  H.blast(p.x, p.y - p.h / 2, p.def, p.by, p.kind);
}

/** Rolling, it speeds up down a slope, and anybody in its way is somebody to burst on. */
function meets(H, p) {
  if (p.hitWall !== 0) return true;
  for (const e of H.enemies) if (!e.dead && e.type !== ENEMY.PILE && feetBoxOverlap(p.x, p.y, p.w, p.h, e.x, e.y, e.w, e.h)) return true;
  return H.spawners.some((s) => !s.dead && !s.bell && feetBoxOverlap(p.x, p.y, p.w, p.h, s.x, s.y, SPAWNER.w, SPAWNER.h));
}

/** What was at the top of a rope comes down by itself. */
function dropBell(H, p) {
  p.gone = true;
  const bell = make(H, 'bell', 'fall', p.x, p.y - p.h + T.bell.h);
  bell.by = p.by;
  H.traps.push(bell);
}

/** Whoever is ringing at a rope pulls it tight. */
const isRung = (H, p) => H.enemies.some((e) => !e.dead && e.state === 'pull' && feetBoxOverlap(p.x, p.y, p.w, p.h, e.x, e.y, e.w, e.h * 2));

/** A bell lands on the ringer, unless he has gone meanwhile. */
function ringerUnder(H, p) {
  const e = H.enemies.find((o) => !o.dead && isBoss(o) && feetBoxOverlap(p.x, p.y, p.w, p.h, o.x, o.y, o.w, o.h));
  if (e) Object.assign(e, { stunT: p.def.daze, caught: 'bell' });
  return Boolean(e);
}

/** One of the small ones comes down on whoever hung it. Between two phases he does not notice. */
function founderUnder(H, p) {
  const e = p.owner;
  if (e.dead || isSafe(H, e) || !feetBoxOverlap(p.x, p.y, p.w, p.h, e.x, e.y, e.def.hitW, e.def.hitH)) return false;
  setState(e, 'stun');
  Object.assign(e, { stunT: p.def.daze, caught: 'muster' });
  return true;
}

export function stepTraps(H) {
  if (H.traps.length === 0) return;
  const { dt } = H;
  for (const p of H.traps) {
    if (p.kind === 'muster' && p.state === 'hang') {
      p.t += dt;
      if (p.owner.dead) setOffTrap(p, null);
      else if (p.t >= p.def.every) { p.t = 0; ring(H, p); }
    }
    if (p.kind === 'rope') {
      if (p.state === 'fall') dropBell(H, p); else p.state = isRung(H, p) ? 'taut' : 'hang';
      continue;
    }
    if (p.state === 'still' || p.state === 'hang') continue;
    p.t += dt;
    const slope = H.level.ramps.find((r) => p.x >= r.x && p.x <= r.x + r.w && Math.abs(heightOn(r, p.x) - p.y) < 2);
    if (slope) p.vx += (T.barrel.downhill * dt * (slope.y1 - slope.y0)) / slope.w;
    else p.vx = approach(p.vx, 0, T.barrel.friction * dt);
    p.vy = Math.min(p.vy + TUNING.gravity * dt, TUNING.hero.maxFall);
    moveBody(H.level, p, dt);
    if (p.state === 'fuse' ? p.t >= p.def.fuse : p.state === 'fall' ? p.onGround || (p.kind === 'bell' && ringerUnder(H, p)) || (p.kind === 'muster' && founderUnder(H, p)) : meets(H, p)) bang(H, p);
    else if (p.state === 'roll' && !slope && Math.abs(p.vx) < 1) p.state = 'still';
  }
  if (H.traps.some((p) => p.gone)) H.traps = H.traps.filter((p) => !p.gone);
}
