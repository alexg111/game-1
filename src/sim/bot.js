// A simple, competent bot: a pure function from one hero's ViewState to that hero's input. It pushes right
// when the way is clear, aims at the most pressing threat, keeps firing, keeps moving, backs away from
// crowds (or leaps over them when cornered), runs from charges and fuses, bats shots away, and uses the
// heavy weapon and the class ability. In a quiet moment it goes to a shrine, or to a chest it has a key for. It reads each zone's lock from the HUD: it goes for the graves when
// they are the goal, holds its ground in a holdout, and hunts the champion in a slay zone.
// Tests drive whole missions with it; so can browser smoke tests.

import { ENEMY, MISSION_STATE, PICKUP } from '../shared/contracts.js';
import { upClose, weaponReach } from '../shared/math.js';
import { hash32 } from '../shared/rng.js';
import { SPAWNER, bodyHeight, isBoss, isHidden, kindsOf, partAt } from '../data/enemies.js';
import { TUNING } from '../data/tuning.js';
import { bankEntry, heightOn, segmentBoxEntry } from './level.js';

const RANGE = 760; // how far away the bot will shoot at something
const MUZZLE_Y = TUNING.hero.muzzleY;
const SHOT_SPEED = 1100; // assumed projectile speed, for leading targets
const AIM_ERROR = 2.5; // degrees either way: the bot's hand is about as steady as a decent player's
const AIM_HOLD = 0.2; // seconds each wobble lasts
const STAND_OFF = 330; // preferred distance from a spawner
const CHAMPION_NEAR = 410; // stay at least this far from a champion: in bowshot, out of its charge
const TOO_CLOSE = 120; // melee enemies inside this distance make the bot back away
const HOLD = 260; // a crowd inside this distance, in the way, makes it hold and shoot instead of walking in
const HOLD_COUNT = 4;
const CORNERED = 230; // this close to a wall, backing away stops being an option
const TOO_HIGH = 260; // a grave further up than this is climbed to before it is shot at (a heavy axe is not thrown even that high)
const HARMLESS_NEAR = new Set([ENEMY.SHOOTER, ENEMY.FLYER, ENEMY.SUPPORT, ENEMY.THIEF, ENEMY.TROLLEY, ENEMY.MUSICBOX, ENEMY.BALLOON, ENEMY.BALLISTA]); // there is no need to back away from these
const COMES_DOWN = new Set(['weight', 'pendulum', 'bell', 'lob', 'boulder', 'roof']); // marks to be out from under
const ERRAND = 900; // how far it goes out of its way for a shrine or a chest
const STEP_UP = 150; // the most one plain jump climbs, with a little to spare
const STEP_ACROSS = 150;
const JUMP_REACH = 195; // how high above the feet's ground a hero's chest gets in a plain jump
const OVER = 420; // a wall this near, on the way to where it is going, is one to look for a way over
const RUN = 330; // px/s a hero without anything on their feet goes
const CHASE = 460; // with something to swing in its hand, it goes after anybody this near

/** True if a straight shot from (x0, y0) to (x1, y1) would hit solid ground or a solid platform. */
function shotBlocked(mission, x0, y0, x1, y1) {
  if (y1 >= mission.groundY || bankEntry(mission.ramps || [], x0, y0, x1, y1) >= 0) return true;
  for (const p of mission.platforms) {
    if (p.oneWay) continue;
    if (segmentBoxEntry(x0, y0, x1, y1, p.x, p.y, p.x + p.w, p.y + p.h) >= 0) return true;
  }
  return false;
}

/** Can something thrown at `speed` get to what is (dx, dy) away? */
const inThrow = (dx, dy, speed, gravity) => speed ** 4 >= gravity * (gravity * dx * dx - 2 * dy * speed * speed);

/** Is somebody where nothing that rolls from here will get to: up on a ledge, or in the air? */
function outOfWay(mission, me, at, flies) {
  if (at.y > me.y - (flies ? 90 : 40)) return false;
  return flies || !((mission.ramps || []).some((r) => at.x >= r.x && at.x <= r.x + r.w && Math.abs(heightOn(r, at.x) - at.y) < 3)
    || mission.platforms.some((p) => !p.oneWay && Math.abs(p.y - at.y) < 3 && at.x >= p.x && at.x <= p.x + p.w));
}

/** Where to stand, `off` px from whichever of `things` is nearest to a boss at `x`, for him to have to come under it; null when there are none. `wide` px to either side of it he is there. */
function beyond(things, me, x, off, wide) {
  const [it] = things.sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x));
  if (!it) return null;
  return it.x + (Math.sign(Math.abs(x - it.x) < wide ? me.x - it.x : it.x - x) || 1) * off; // (then whichever side the hero is on will do)
}

/** The middle of the earth the Sexton can be brought up in soonest, with the hero on it before him; null when there is none. The hole he has just gone down by will not do. */
function baitFor(view, me, digger, def) {
  const left = Math.max(0, def.sink - digger.stateT);
  const middles = view.plots.slice(0, left > 0 ? undefined : -1).map((p) => p.x + p.w / 2).filter((x) => left > 0 ? Math.abs(x - digger.x) > 60 : true);
  const his = (x) => left + Math.abs(x - digger.x) / def.digSpeed;
  const can = middles.filter((x) => Math.abs(x - me.x) / RUN < his(x) && his(x) < def.digTime - digger.stateT);
  return can.length ? can.reduce((a, b) => (his(b) < his(a) ? b : a)) : null;
}

/** The rope the Sexton is ringing at, or the one he is off to: he never hurries for anything else. */
function ropeFor(view, kinds) {
  const he = view.enemies.find((e) => e.type === ENEMY.SEXTON && (e.state === 'pull' || (e.state === 'move' && Math.abs(e.vx) > kinds[e.type].speedMax + 10)));
  return he && view.traps.filter((p) => p.kind === 'rope').sort((a, b) => Math.abs(a.x - he.x) - Math.abs(b.x - he.x))[0];
}

/** The prop that the Pit Boss is off to with nothing in his hands, or has his arms round. */
function propFor(view) {
  const he = view.enemies.find((e) => e.type === ENEMY.PITBOSS);
  const props = he ? view.props.filter((p) => (he.state === 'wrench' ? p.left > TUNING.roof.falls : he.broken & 1 && p.left === null)) : [];
  return props.length > (he && he.state === 'wrench' ? 0 : 1) ? props.sort((a, b) => Math.abs(a.x - he.x) - Math.abs(b.x - he.x))[0] : undefined;
}

/** The ramp the hero is standing on, or null. */
const rampUnder = (mission, me) => (mission.ramps || []).find((r) => me.x >= r.x && me.x <= r.x + r.w && Math.abs(heightOn(r, me.x) - me.y) < 2) || null;

/** True if a solid block stands in the way of walking in `dir` from the hero's feet. (What a ramp leads up to does not.) */
function wallAhead(mission, me, dir) {
  const low = rampUnder(mission, me) ? 30 : 2;
  for (const p of mission.platforms) {
    if (p.oneWay || p.y >= me.y - low || p.y + p.h < me.y - 50) continue;
    const gap = dir > 0 ? p.x - (me.x + 14) : me.x - 14 - (p.x + p.w);
    if (gap > -20 && gap < 46) return true;
  }
  return false;
}

/** The nearest wall in `dir`, within `far` px, that is too high to jump from where the hero stands; null when there is none. */
function tallWall(mission, me, dir, far) {
  let best = null;
  let near = far;
  for (const p of mission.platforms) {
    if (p.oneWay || p.y >= me.y - STEP_UP || p.y + p.h < me.y - 50) continue;
    const gap = dir > 0 ? p.x - me.x : me.x - (p.x + p.w);
    if (gap > -20 && gap < near) { near = gap; best = p; }
  }
  return best;
}

/**
 * Would any hostile shot hit the hero in the next 0.7 s if they moved at `vx` and, when `jump` is set, jumped
 * now (from the ground) or air-jumped now (in the air)? Shots fly straight, or fall as anything thrown does, so this is plain arithmetic.
 */
function shotWouldHit(view, me, onGround, vx, jump) {
  const g = TUNING.gravity;
  const floor = view.mission.groundY;
  for (const s of view.shots) {
    if (s.deflected) continue;
    const dx0 = s.x - me.x;
    if (Math.abs(dx0) > 420 || Math.abs(s.y - me.y) > 420) continue;
    for (let t = 0.03; t <= 0.7; t += 0.035) {
      const hx = me.x + vx * t;
      let hy;
      if (jump) hy = Math.min(onGround ? me.y : floor, me.y - (onGround ? 880 : 810) * t + 0.5 * g * t * t);
      else if (onGround) hy = me.y;
      else hy = Math.min(floor, me.y + me.vy * t + 0.5 * g * t * t);
      const sx = s.x + s.vx * t;
      const sy = s.y + s.vy * t + 0.5 * s.g * t * t;
      if (Math.abs(sx - hx) < 24 && sy > hy - 66 && sy < hy + 10) return true;
    }
  }
  return false;
}

/** The platform the hero is standing on, or null when on the ground or in the air. */
function standingOn(mission, me) {
  for (const p of mission.platforms) {
    if (Math.abs(p.y - me.y) < 1.5 && me.x > p.x - 14 && me.x < p.x + p.w + 14) return p;
  }
  return null;
}

/**
 * The way up to a surface at height `y` that reaches x = `x`: which way to go now, and whether to jump. Null when there
 * is no way, or it is already there.
 */
function climbTo(mission, me, onGround, x, y) {
  const surfaces = [{ x: 0, y: mission.groundY, w: mission.width, oneWay: false }, ...mission.platforms.filter((p) => !p.hangs)];
  const gapTo = (s, from, to) => Math.max(0, s.x - to, from - (s.x + s.w));
  const goal = surfaces.find((s) => s.y === y && gapTo(s, x, x) < 14);
  if (!goal) return null;
  // how many jumps each surface is from the goal, worked out from the goal down
  const jumps = new Map([[goal, 0]]);
  for (const [to, n] of jumps) {
    for (const from of surfaces) if (!jumps.has(from) && from.y >= to.y && from.y - to.y <= STEP_UP && gapTo(to, from.x, from.x + from.w) <= STEP_ACROSS) jumps.set(from, n + 1);
  }
  const nearer = (a, b) => !b || jumps.get(a) < jumps.get(b) || (jumps.get(a) === jumps.get(b) && gapTo(a, me.x, me.x) < gapTo(b, me.x, me.x)) ? a : b;
  const inside = (s, at) => Math.min(s.x + s.w - 24, Math.max(s.x + 24, at));
  const steer = (at) => (Math.abs(at - me.x) < 10 ? 0 : Math.sign(at - me.x));

  if (!onGround) { // in the air: make for the best thing there is still a chance of landing on
    const apex = me.y - (me.vy < 0 ? (me.vy * me.vy) / (2 * TUNING.gravity) : 0);
    let best = null;
    for (const s of jumps.keys()) if (s.y >= apex && gapTo(s, me.x, me.x) < STEP_ACROSS) best = nearer(s, best);
    return best && { dir: steer(inside(best, me.x)), jump: false };
  }
  let here = null;
  for (const s of surfaces) if (gapTo(s, me.x, me.x) < 14 && Math.abs(s.y - me.y) < 3) here = s;
  const ramp = here ? null : rampUnder(mission, me);
  if (ramp) { // on a slope: along it, to whichever end is nearer to where it is going
    const ends = [[ramp.x, ramp.y0], [ramp.x + ramp.w, ramp.y1]].map(([ex, ey]) => Math.min(...[...jumps].filter(([s]) => Math.abs(s.y - ey) < 3 && gapTo(s, ex, ex) < 14).map(([, n]) => n)));
    const [low, high] = ramp.y0 > ramp.y1 ? ends : [ends[1], ends[0]];
    if (!ramp.oneWay && low <= high && low < Infinity) return { dir: steer(x), jump: false }; // the ground goes on behind a hill: over it, if that is where it wants to be
    return ends[0] === ends[1] ? null : { dir: ends[0] < ends[1] ? -1 : 1, jump: false };
  }
  if (!jumps.has(here) || here === goal) return null;
  let next = null;
  for (const s of jumps.keys()) if (jumps.get(s) === jumps.get(here) - 1 && here.y >= s.y && here.y - s.y <= STEP_UP && gapTo(s, here.x, here.x + here.w) <= STEP_ACROSS) next = nearer(s, next);
  const over = inside(next, me.x);
  // straight up through a ledge; from the edge onto a block, or across a gap
  const from = next.oneWay && gapTo(next, here.x, here.x + here.w) === 0 ? over : inside(here, over);
  const ready = Math.abs(from - me.x) < 30;
  return { dir: steer(ready ? over : from), jump: ready };
}

const FALLS = 0.32; // seconds from a small bell being hit to its being down on whoever is under it
const PULL_UP = 0.2; // seconds ahead that it looks for the end of a ledge with bronze under it
const HOP = { from: 60, over: 200 }; // px from the end of a ledge that it jumps to the next, and how far off that can be
const RUN_UP = { from: 30, over: 300 }; // the same over the gap in the middle, for whoever has something to run at him with
const WETTISH = 20; // px over the bronze that there have to be left of a ledge for it to be one

/** With bronze coming up: the ledge to be on once the step that is marked or under way is over, the lowest of them, and of those the nearest to `x`. */
function refuge(view, x) {
  const { platforms } = view.mission;
  const over = Math.min(view.bronze.y, view.bronze.next ?? Infinity) - WETTISH;
  const y = Math.max(...platforms.filter((p) => p.y < over).map((p) => p.y));
  const off = (p) => Math.max(0, p.x - x, x - p.x - p.w);
  return platforms.filter((p) => p.y === y).reduce((a, b) => (off(b) < off(a) ? b : a));
}

const inside = (p, x, by) => x > p.x + by && x < p.x + p.w - by;

/** Which way to go instead of `move`, so as to stay out of the bronze: to the end of the ledge and no further, unless there is another to jump to; and in the air for whichever there is to come down on, that way if it can. */
function keepDry(dry, me, onGround, move, hop) {
  const off = (p) => Math.max(0, p.x + 20 - me.x, me.x - p.x - p.w + 20);
  const onward = (p) => (p.x + p.w / 2 - me.x) * move > 0;
  if (onGround) {
    const on = standingOn(dry, me);
    if (!on || inside(on, me.x + move * 8 + me.vx * PULL_UP, 0)) return { move, leap: false };
    if (move !== 0 && dry.platforms.some((p) => p !== on && onward(p) && Math.abs(p.y - me.y) < 60 && off(p) < hop.over)) return { move, leap: inside(on, me.x, 0) && !inside(on, me.x + move * hop.from, 0) };
    return { move: Math.abs(me.vx) > 120 ? -Math.sign(me.vx) : 0, leap: false };
  }
  const { gravity } = TUNING;
  const reach = (p) => (Math.max(330, Math.abs(me.vx)) * (Math.sqrt(Math.max(0, me.vy * me.vy + 2 * gravity * (p.y - me.y))) - me.vy)) / gravity; // how far it gets on the way down to that
  const apex = me.y - (me.vy < 0 ? (me.vy * me.vy) / (2 * gravity) : 0);
  const below = dry.platforms.filter((p) => p.y >= apex).sort((a, b) => off(a) - off(b) || a.y - b.y);
  const under = below.find((p) => onward(p) && off(p) > 0 && off(p) < reach(p) && Math.abs(p.y - me.y) < 170) || below[0];
  if (!under || (off(under) === 0 && inside(under, me.x + move * 60, 0))) return { move, leap: false };
  return { move: off(under) === 0 ? 0 : Math.sign(under.x + under.w / 2 - me.x), leap: false };
}

const RED = 16; // px from the edge of a red floor that it keeps, if it can
const AHEAD = 0.14; // seconds ahead that it looks for one, twice that from up on a ledge
const LEAPS = 340; // px: as far as any dodge goes

/**
 * A floor that has gone red is about to have a press on it, and that is the end of whoever is there: which way to go instead of `move`, whether that is to get out from under one
 * (by the nearer edge, or the one it is going for anyway) or only to stay out of it, and whether a dodge that way would end up on another.
 */
function keepOut(view, me, onGround, move) {
  const { w, flat } = TUNING.press;
  const ledge = onGround ? standingOn(view.mission, me) : null;
  const red = view.presses.filter((p) => p.warn > 0 && me.y < p.y + 3 && me.y > p.y - JUMP_REACH - STEP_UP)
    .map((p) => ({ x0: p.x - w / 2 - RED, x1: p.x + w / 2 + RED, below: Boolean(ledge) && me.y < p.y - flat })); // below: it is over it, and only has to stay up there
  const over = (x, below) => red.find((r) => r.below === below && x > r.x0 && x < r.x1);
  const at = me.x + me.vx * AHEAD;
  const under = over(at, false) || over(me.x, false);
  if (under) move = at - under.x0 < under.x1 - at ? -1 : 1;
  else if (move !== 0) {
    const next = at + move * RUN * AHEAD;
    if (over(next, false) || (over(next, true) && !(next > ledge.x && next < ledge.x + ledge.w))) move = 0;
  }
  const way = move || me.facing;
  return { move, out: Boolean(under), blind: red.some((r) => r !== under && (way > 0 ? r.x1 > me.x && r.x0 < me.x + LEAPS : r.x0 < me.x && r.x1 > me.x - LEAPS)) };
}

/**
 * Decide one tick of input for the hero that `view` belongs to.
 * @param {import('../shared/contracts.js').ViewState} view
 * @param {import('../shared/contracts.js').HeroStats} [stats]  the hero's stats, if known: the bot then allows
 *   for its weapon's speed, range and drop. Without them it assumes a fast, straight-shooting bow.
 * @param {{leave?:string, spend?:'now'|'dazed', lead?:boolean, earth?:boolean, bells?:boolean, passes?:boolean, roof?:boolean, under?:boolean}} [plan]  what it has in mind for a boss. leave: the part that is to be left at the end.
 *   spend: it uses its heavy weapon and its ability on him as well, as soon as it has them, or only while he is dazed. lead: it goes where he has to come
 *   under a press to get to it. earth: it waits for the Sexton on earth he has left, for him to come up there. bells: it hits the rope he is ringing at.
 *   passes: it lets the Pit Boss's carts go by, and sends none back.
 *   roof: it waits on the floor for the cart he sends from the next prop, as far off as it takes for that to be back while he is at it.
 *   under: it leaves the Bellfounder's small bells alone until one of them would come down on him, and leads him there.
 *   Left out, it breaks whatever is nearest to its own height, and keeps the other two for crowds.
 * @returns {import('../shared/contracts.js').HeroInput}
 */
export function botInput(view, stats, plan = {}) {
  const me = view.heroes[0];
  const hud = view.hud;
  const input = {
    moveX: 0, down: false, jump: false, aimX: me.x + me.facing * 200, aimY: me.y - MUZZLE_Y,
    fire: false, heavy: false, dodge: false, ability: false, interact: false,
  };
  if (me.down || hud.state !== MISSION_STATE.PLAYING) return input;

  const mission = view.mission;
  const weapon = stats ? stats.primary : null;
  const shotSpeed = weapon ? weapon.speed : SHOT_SPEED;
  const shotDrop = weapon && (weapon.path === 'arc' || weapon.path === 'ball') ? weapon.gravity : 0; // a lobbed weapon is aimed by the simulation itself
  const brawler = Boolean(weapon) && upClose(weapon); // it has to be close to do anything, so it goes and gets close
  const tilts = Boolean(weapon) && weapon.path === 'lance';
  const laid = Boolean(weapon) && (weapon.path === 'plant' || weapon.path === 'strew');
  const rolls = Boolean(weapon) && weapon.path === 'roll';
  const standing = laid ? view.projectiles.filter((p) => p.kind === weapon.id && Math.abs(p.x - me.x) < 450).length : 0; // of what it has put down, near enough to matter
  const range = brawler ? weaponReach(weapon) + 20 : weapon ? Math.min(RANGE, weaponReach(weapon) * (shotDrop > 0 ? 0.75 : 0.92)) : RANGE;
  const standOff = Math.min(STAND_OFF, range * 0.6);
  const falls = weapon && weapon.path !== 'straight' ? weapon.gravity : 0;
  const airJump = !stats || stats.airJumps > 0 || stats.airMove === 'updraft'; // without one, a tap in the air would only spoil the next jump
  const tick = Math.round(view.t * 60);
  const press = tick % 4 < 2; // a held button only counts once, so buttons are tapped on this rhythm
  const eyeY = me.y - MUZZLE_Y;
  const objective = hud.objective;
  const zone = mission.zones[objective.zone];
  const health = me.hp / Math.min(me.maxHp, hud.hpMost);
  const floor = zone.floor === undefined ? mission.groundY : zone.floor;
  const tooHigh = brawler ? (zone.floor === undefined ? JUMP_REACH + range * 0.5 - 12 : 40) // struck from below in open country; in a tower there is always a way up
    : rolls ? (objective.lock === 'bell' ? 100 : 40) // it has to be sent off along the same ledge; a bell it is thrown at, from the one beside it
    : falls > 0 ? Math.min(TOO_HIGH, 0.35 * shotSpeed * shotSpeed / falls) : Math.min(TOO_HIGH, range * 0.7);
  const onGround = me.anim !== 'jump' && me.anim !== 'fall' && me.anim !== 'glide' && me.anim !== 'slam';
  const gate = view.gates.find((g) => !g.open) || null;
  const wallRight = gate && zone.floor === undefined ? gate.x - 30 : mission.width - 20;
  const wallLeft = 20;
  const standLine = gate ? zone.x0 - 400 : 0; // it does not back off further than this: the fight is in the zone

  // ---- look around
  let best = null;
  let bestScore = -Infinity;
  let closeLeft = 0; // melee enemies within TOO_CLOSE on each side
  let closeRight = 0;
  let midLeft = 0; // and within HOLD
  let midRight = 0;
  let hugging = 0; // enemies within 62 px
  let crowdLeft = 0; // head count within 600 px on each side, for the ability
  let crowdRight = 0;
  let nearest = Infinity;
  let flee = 0; // run this way from something about to hurt: -1, 0, 1
  let fleeRank = 0; // how pressing that is: a charging brute outranks a fuse, which outranks a swoop or a fire
  const runFrom = (dx, rank) => {
    if (rank < fleeRank) return;
    fleeRank = rank;
    flee = dx > 0 ? -1 : 1;
  };
  let leap = false;
  let chargeLeft = Infinity; // distance to the nearest brute winding up or charging at the hero, on each side
  let chargeRight = Infinity;
  let chargingLeft = false;
  let chargingRight = false;
  let holdForCharge = false;
  let leapHigh = false;
  let champion = null; // the slay zone's target, once it has appeared
  let prey = null; // a brawler: whoever is nearest, with nothing solid between, { x, y, d, flies }
  let through = 0; // a brawler: dodge this way, through a knight that is about to charge

  const kinds = kindsOf(mission.faction);
  for (const e of view.enemies) {
    const def = kinds[e.type];
    const dx = e.x - me.x;
    if (isHidden(e.type, e.state)) { // nothing to be done about those, but for getting off the spot where one is about to come up
      if (e.type === ENEMY.MOLE && e.state === 'fuse' && Math.abs(dx) < def.blastRadius + 40 && Math.abs(e.y - me.y) < 90) runFrom(dx || 1, 2);
      continue;
    }
    const part = partAt(def, e.broken, e.y, me.y, plan.leave);
    const cy = part ? e.y - part.high : e.y - (bodyHeight(e.type, e.state) * e.scale) / 2;
    const d = Math.hypot(dx, cy - eyeY);
    const adx = Math.abs(dx);
    const level = Math.abs(e.y - me.y) < 100;
    const pile = e.type === ENEMY.PILE;
    if (d < nearest && !pile) nearest = d;
    if (adx < 600 && !pile) { if (dx < 0) crowdLeft++; else crowdRight++; }
    if (!pile && !HARMLESS_NEAR.has(e.type) && adx < HOLD && Math.abs(e.y - me.y) < 150) {
      if (dx < 0) midLeft++; else midRight++;
      if (adx < TOO_CLOSE) { if (dx < 0) closeLeft++; else closeRight++; }
    }
    if (adx < 62 && level && !pile) {
      hugging++;
    }
    if (e.type === ENEMY.BURSTER && d < 200 && (e.state === 'fuse' || (d < 125 && !brawler))) runFrom(dx, 2);
    if (brawler && !pile && d < (prey ? prey.d : CHASE) && !(e.type === ENEMY.BURSTER && e.state === 'fuse') && Math.abs(e.y - me.y) < (e.type === ENEMY.FLYER ? 260 : 130) && !shotBlocked(mission, me.x, eyeY, e.x, cy)) prey = { x: e.x, y: cy, d, flies: e.type === ENEMY.FLYER, part };
    const inItsPath = onGround ? level : e.y > me.y - 20 && e.y < me.y + 280; // a hero in the air comes down in front of it
    if (e.type === ENEMY.BRUTE && inItsPath && (e.state === 'windup' || e.state === 'charge') && dx * e.facing < 0 && adx < 560) {
      if (brawler && adx < 200 && (e.state === 'charge' || e.stateT > 0.3)) through = Math.sign(dx) || 1;
      if (dx < 0) { if (adx < chargeLeft) { chargeLeft = adx; chargingLeft = e.state === 'charge'; } }
      else if (adx < chargeRight) { chargeRight = adx; chargingRight = e.state === 'charge'; }
    }
    if (e.type === ENEMY.FLYER && e.state === 'attack' && d < 170) runFrom(dx, 1);
    if (e.type === ENEMY.HOUND && e.state === 'windup' && d < def.springFar) runFrom(dx, 1);
    if (e.type === ENEMY.GHOST && e.state === 'windup' && d < def.reach + 60) runFrom(dx, 2);
    if (e.type === ENEMY.TROLLEY && level && e.state === 'charge' && dx * e.facing < 0 && adx < 120) leap = true;
    if (e.type === ENEMY.BALLISTA && e.state === 'windup' && e.stateT > def.tell - 0.15 && d < 700) leap = true;
    if (e.champion) champion = e;
    if (e.type === ENEMY.BELLFOUNDER && level && (e.state === 'windup' || e.state === 'attack') && adx < def.reach + 60) runFrom(dx, 3);
    if (e.type === ENEMY.SEXTON && level && (e.state === 'fuse' ? adx < def.blastRadius + 50 : (e.state === 'windup' || e.state === 'attack') && adx < def.reach + 60)) runFrom(dx, 3);

    if (e.type === ENEMY.PITBOSS) { // out from under him, and out of reach of the prop
      if ((e.state === 'hang' || e.state === 'drop') && adx < def.blastRadius + 60) runFrom(dx || 1, 3);
      if (level && (e.state === 'windup' || e.state === 'attack') && adx < def.reach + 60) runFrom(dx, 3);
    }
    if (e.type === ENEMY.RUSHER && e.state === 'hang' && adx < 60) runFrom(dx || 1, 1); // about to come down on its head
    if (e.type === ENEMY.ESCAPEMENT && level && (e.state === 'windup' || e.state === 'attack') && adx < def.reach + 60) runFrom(dx, 3); // round both sides of it

    let score = 1000 - d;
    if (d < 170) score += 2000;
    if (e.type === ENEMY.SHOOTER) score += 500;
    else if (e.type === ENEMY.SUPPORT || e.type === ENEMY.MUSICBOX || e.type === ENEMY.BALLISTA || (e.type === ENEMY.THIEF && e.bag > 0)) score += 600;
    else if (e.type === ENEMY.GHOST || e.type === ENEMY.BALLOON || e.type === ENEMY.MOLE) score += 500;
    else if (e.type === ENEMY.BURSTER) score += e.state === 'fuse' || (d < 140 && !brawler) ? -6000 : d < 480 ? 700 : 100; // never pop one close by
    else if (e.type === ENEMY.FLYER) score += e.state === 'move' ? 400 : 700;
    else if (e.type === ENEMY.BRUTE) score += d < 460 ? 650 : 150; // do not let brutes pile up
    else if (pile) score -= 700;
    if (e.champion) score += (plan.spend === 'dazed' || e.caught) && isBoss({ def }) && e.state === 'stun' ? 2500 : 500; // (whoever has seen to that makes use of it)
    const over = rolls && outOfWay(mission, me, e, def.flies); // it has to be thrown at those, and does not go far
    if (over ? !inThrow(dx, cy - eyeY, shotSpeed, weapon.gravity) : d > range) score -= 3000;
    else if (shotBlocked(mission, me.x, eyeY, e.x, cy)) score -= 5000;
    if (score > bestScore) {
      bestScore = score;
      const lead = Math.min(0.5, d / shotSpeed);
      best = { x: e.x + e.vx * lead, y: cy, d, feet: e.y, spawner: false, type: e.type, over };
    }
  }

  let goalSpawner = null; // the nearest live grave of the active zone
  for (const s of view.spawners) {
    if (s.dead) continue;
    const cy = s.y - SPAWNER.h / 2;
    const d = Math.hypot(s.x - me.x, cy - eyeY);
    const way = (g) => Math.abs(g.x - me.x) + (brawler ? 2 * Math.abs(g.y - me.y) : 0); // a brawler has to climb to each of them
    if (s.zone === objective.zone && (!goalSpawner || way(s) < way(goalSpawner))) goalSpawner = s;
    let score = 900 - d * 0.5; // closing a grave slows the flood, whether or not it is the goal
    const over = rolls && outOfWay(mission, me, s, false);
    if (over ? !inThrow(s.x - me.x, cy - eyeY, shotSpeed, weapon.gravity) : d > range) score -= 3000;
    else if (shotBlocked(mission, me.x, eyeY, s.x, cy)) score -= 5000;
    if (score > bestScore) {
      bestScore = score;
      best = { x: s.x, y: cy, d, feet: s.y, spawner: true, type: 'spawner', over };
    }
  }
  for (const p of view.traps) { // something to set off, with a crowd about it
    const { h, blastRadius } = TUNING.traps[p.kind];
    const land = p.kind === 'load' ? floor : p.y;
    const caught = view.enemies.filter((e) => e.type !== ENEMY.PILE && Math.hypot(e.x - p.x, e.y - land) < blastRadius).length;
    const cy = p.y - h / 2;
    const d = Math.hypot(p.x - me.x, cy - eyeY);
    if ((caught < 3 && p.kind !== 'muster') || p.kind === 'rope' || p.state === 'fuse' || p.state === 'fall' || d > range || shotBlocked(mission, me.x, eyeY, p.x, cy)) continue;
    const lands = champion && !champion.safe && Math.abs(champion.x + champion.vx * (FALLS + d / shotSpeed) - p.x) < 40; // on him, that is
    if (p.kind === 'muster' && plan.under && !lands) continue;
    const score = (p.kind === 'muster' ? (plan.under ? 9000 : 2600) : 1100 + 300 * caught) - d * 0.5; // (a bell that calls for more of them comes first)
    if (score > bestScore) {
      bestScore = score;
      best = { x: p.x, y: cy, d, feet: p.y, spawner: false, type: p.kind };
    }
  }
  const rope = plan.bells ? ropeFor(view, kinds) : undefined;
  if (rope && rope.state === 'taut') {
    const cy = rope.y - TUNING.traps.rope.h / 2;
    const d = Math.hypot(rope.x - me.x, Math.max(0, eyeY - rope.y)); // the end of it is what a swing reaches
    if (brawler) prey = { x: rope.x, y: cy, d, flies: false, part: true };
    if (d < range && !shotBlocked(mission, me.x, eyeY, rope.x, cy)) {
      bestScore = 9000;
      best = { x: rope.x, y: cy, d, feet: rope.y, spawner: false, type: rope.kind };
    }
  }
  const target = bestScore > -1500 ? best : null;

  // ---- brutes about to charge: out-run one if there is room and nobody charging from the other side;
  // otherwise stand and jump it as it arrives
  if (chargeLeft < Infinity || chargeRight < Infinity) {
    const both = chargeLeft < Infinity && chargeRight < Infinity;
    const from = chargeLeft < chargeRight ? -1 : 1; // the side the nearer one is on
    const room = from < 0 ? wallRight - me.x : me.x - wallLeft;
    if (!both && room > 420 && !brawler) runFrom(from, 3);
    else holdForCharge = true;
    if ((chargingLeft && chargeLeft < 215) || (chargingRight && chargeRight < 215)) {
      leap = true;
      leapHigh = true; // a charge is wide and a champion is tall: take the air jump early and stay up
    }
  }

  // ---- a cart of the Pit Boss's that is close enough to dodge into, which sends it back
  const cart = plan.passes ? undefined : view.shots.find((s) => s.kind === 'cart' && !s.deflected && (s.x - me.x) * s.vx < 0 && Math.abs(s.x - me.x) < 240 && Math.abs(s.y - (me.y - 28)) < 80);

  // ---- fire left on the ground by a molten elite: get out of it
  let alight = 0; // how much of the floor just here is, or is about to be
  for (const a of view.areas) {
    if ((a.kind !== 'hazard' && (a.by !== 'pour' || a.ttl > 0.4)) || Math.abs(a.y - me.y) > 60) continue;
    const dx = a.x - me.x;
    if (Math.abs(dx) < a.r + 60) alight += 1;
    if (a.kind === 'hazard' && Math.abs(dx) < a.r + 34) runFrom(dx || 1, 1);
  }
  if (alight > 1) leap = true; // a whole run of it: there is no walking out of that

  // ---- somewhere something is about to come down: out from under it, to whichever side has less of it
  for (const a of view.areas) {
    if (a.kind !== 'telegraph' || !COMES_DOWN.has(a.by) || Math.abs(a.x - me.x) > a.r + 40) continue;
    const shut = a.by !== 'roof' ? 0 : a.x - a.r < 30 ? -1 : a.x + a.r > mission.width - 30 ? 1 : 0; // (of those quarters that have only one way out)
    runFrom(shut || (Math.abs(a.x - me.x) < 20 ? -Math.sign(me.vx) || 1 : a.x - me.x), 4);
  }

  // ---- what the place itself has going: a cart to be jumped, a press to be out from under, earth that has hold of its feet
  for (const c of view.carts) if (c.running && Math.abs(c.y - me.y) < 70 && (me.x - c.x) * c.dir > 0 && Math.abs(me.x - c.x) < 230) leap = true;
  const digger = plan.earth ? view.enemies.find((e) => e.type === ENEMY.SEXTON && e.state === 'under') : undefined;
  const bait = digger ? baitFor(view, me, digger, kinds[digger.type]) : null;
  const stuck = me.held === 1 && (bait === null || Math.abs(bait - me.x) > 60);

  // ---- aim and fire
  if (target) {
    // aim with a small, slowly changing error, so that some shots miss as a person's would
    const wobble = (hash32('aim', Math.floor(view.t / AIM_HOLD), view.me) / 4294967296 - 0.5) * 2 * AIM_ERROR * (Math.PI / 180);
    let dx = target.x - me.x;
    let dy = target.y - eyeY;
    const falling = target.over ? weapon.gravity : shotDrop;
    if (falling > 0 && Math.abs(dx) > 1) {
      // a thrown weapon drops on the way: aim up by the low arc that lands on the target
      const v2 = shotSpeed * shotSpeed;
      const disc = v2 * v2 - falling * (falling * dx * dx - 2 * dy * v2);
      const rise = disc > 0 ? Math.atan2(v2 - Math.sqrt(disc), falling * Math.abs(dx)) : Math.PI / 4;
      dy = -Math.tan(rise) * Math.abs(dx);
    }
    const cos = Math.cos(wobble);
    const sin = Math.sin(wobble);
    input.aimX = me.x + dx * cos - dy * sin;
    input.aimY = eyeY + dx * sin + dy * cos;
    if (weapon && weapon.path === 'strew' && target.type === ENEMY.FLYER) { // it has to come down here for that
      input.aimX = me.x + me.facing * 40;
      input.aimY = me.y;
    }
    input.fire = laid ? press && (weapon.path === 'strew' || standing < weapon.out) : me.charge < 1; // charge weapons: let go at full charge
  } else if (prey) { // on the way there, winding up already if the weapon wants it
    input.aimX = prey.x;
    input.aimY = prey.y;
    input.fire = weapon.mode === 'charge' || tilts;
  }

  // ---- where to stand
  const roomLeft = me.x - wallLeft;
  const roomRight = wallRight - me.x;
  const food = health < 0.6 ? view.pickups.find((p) => p.kind === PICKUP.FOOD && Math.abs(p.x - me.x) < 900 && (zone.floor === undefined || Math.abs(p.y - me.y) < 300)) : null;
  const runAt = (x) => Math.sign(Math.abs(x - me.x) < 170 && Math.abs(me.vx) > 60 ? me.vx : x - me.x) || 1; // with something to run at people with, it runs on past them
  const band = (x, lo, hi) => { // keep between lo and hi px away from x
    const d = Math.abs(x - me.x);
    if (d > hi) return x > me.x ? 1 : -1;
    if (d < lo) return x > me.x ? -1 : 1;
    return 0;
  };
  const sway = Math.floor(view.t) % 2 === 0 ? 1 : -1; // a standing target gets shot: keep shifting about

  // what the bot would like to do if nobody were in the way
  let wish = 0;
  let climb = null;
  const dry = view.bronze && !view.bronze.sets ? { ...mission, platforms: mission.platforms.filter((p) => p.y < view.bronze.y - WETTISH || view.bronze.y >= floor) } : null; // what there is of the room as long as bronze comes up in it
  const ledge = dry && me.y <= floor + 1 ? refuge(view, me.x) : null;
  if (ledge && ledge.y < me.y - 1) climb = climbTo(dry, me, onGround, Math.min(ledge.x + ledge.w, Math.max(ledge.x, me.x)), ledge.y);
  else if (floor < me.y - 1 && zone.floor !== undefined) climb = climbTo(mission, me, onGround, me.x, floor); // the fight is upstairs
  else if (objective.lock === 'graves' && goalSpawner && me.y - goalSpawner.y > tooHigh) climb = climbTo(mission, me, onGround, goalSpawner.x, goalSpawner.y);
  else if (objective.lock === 'bell' && goalSpawner && me.y - goalSpawner.y > tooHigh) { // the ledge beside it will do
    const perch = mission.platforms.find((p) => p.y < floor && p.y > goalSpawner.y - 40 && Math.abs(p.x + p.w / 2 - goalSpawner.x) < 400);
    if (perch) climb = climbTo(mission, me, onGround, perch.x + perch.w / 2, perch.y);
  }
  let errand = null; // nobody about: the nearest shrine, or chest there is a key for, on this encounter's ground
  if (!climb && !food && flee === 0 && (nearest > 260 || (hud.keys > 0 && nearest > 130))) {
    const here = (o) => Math.abs(o.x - me.x) < ERRAND && (zone.floor === undefined ? o.x > zone.x0 && o.x < zone.x1 : o.y <= zone.floor && o.y > zone.floor - 600);
    const wanted = [...(objective.gateOpen || nearest <= 260 ? [] : view.shrines.filter((o) => !o.used)), ...(hud.keys > 0 ? view.chests.filter((o) => !o.open) : [])].filter(here);
    for (const o of wanted) if (!errand || Math.abs(o.x - me.x) < Math.abs(errand.x - me.x)) errand = o;
    if (errand && Math.abs(errand.y - me.y) > 3) {
      climb = climbTo(mission, me, onGround, errand.x, errand.y);
      if (!climb && onGround && zone.floor === undefined && climbTo(mission, { ...me, y: mission.groundY }, true, errand.x, errand.y)) climb = { dir: Math.sign(errand.x - me.x), jump: false }; // no way up from here, but one from the floor: down, on that side
      if (!climb) errand = null;
      else if (!onGround && climb.dir === 0) climb.dir = Math.sign(errand.x - me.x); // on over whatever it is jumping
    }
  }
  if (climb && prey && prey.d < 150) climb = null; // whoever is in the way first
  const fetched = plan.roof && !climb && !(prey && prey.d < 150 && !prey.part) ? propFor(view) : undefined;
  const lure = plan.lead && !climb && champion && kinds[champion.type].pressed && champion.state !== 'stun' && !(prey && prey.d < 150) ? beyond(view.presses.filter((p) => Math.abs(p.y - floor) < 3), me, champion.x, brawler ? 110 : 230, TUNING.press.w * 0.7)
    : plan.under && !climb && !ledge && champion && champion.state !== 'stun' && !(prey && prey.d < 150 && prey.y > me.y - 80) ? beyond(view.traps.filter((p) => p.kind === 'muster' && p.state === 'hang'), me, champion.x, brawler ? 60 : 200, 45) : null;
  if (climb) {
    wish = climb.dir;
  } else if (bait !== null) {
    wish = Math.abs(bait - me.x) < 20 ? 0 : Math.sign(bait - me.x);
  } else if (fetched) {
    wish = brawler ? band(fetched.x, 90, 200) : band(fetched.x, 230, 420);
  } else if (rope && !brawler) {
    wish = band(rope.x, 0, range * 0.7);
  } else if (food) {
    wish = Math.abs(food.x - me.x) < 12 ? 0 : food.x > me.x ? 1 : -1;
  } else if (errand) {
    wish = Math.abs(errand.x - me.x) < 20 ? 0 : Math.sign(errand.x - me.x);
  } else if (lure !== null) {
    wish = Math.abs(lure - me.x) < 20 ? 0 : Math.sign(lure - me.x);
  } else if (ledge && champion && !(prey && prey.d < 150)) { // up on his hoist he comes to nobody
    wish = tilts ? runAt(champion.x) : band(champion.x, brawler ? 0 : 160, range * 0.6);
  } else if (prey) {
    wish = tilts ? runAt(prey.x) : band(prey.x, 0, range * 0.6);
    if (prey.flies && Math.abs(prey.x - me.x) < 60 && prey.d > range) leap = true;
    if (prey.part && Math.abs(prey.x - me.x) < range * 0.7 && prey.d > range * 0.9) leap = true; // up to it
  } else if ((objective.lock === 'graves' || objective.lock === 'bell') && goalSpawner) {
    wish = brawler ? band(goalSpawner.x, 0, range * (goalSpawner.y < me.y - 40 ? 0.3 : 0.7)) : rolls && objective.lock === 'bell' ? band(goalSpawner.x, 0, (0.7 * shotSpeed * shotSpeed) / weapon.gravity)
      : band(goalSpawner.x, standOff - 90, standOff + 90);
    if (brawler && wish === 0 && goalSpawner.y < me.y - 40) leap = true; // up on a ledge: jump, and strike it from below
  } else if (objective.lock === 'holdout' && !objective.gateOpen) {
    const post = zone.x0 + Math.min(1100, (zone.x1 - zone.x0) / 2); // hold a spot well inside the zone
    wish = Math.abs(post - me.x) > 260 ? (post > me.x ? 1 : -1) : 0;
  } else if (objective.lock === 'slay' && !objective.gateOpen) {
    // press on to the middle, where the champion appears; then let it come, and keep out of its charge
    if (!champion) wish = 1;
    else if (brawler || champion.type === ENEMY.SUPPORT) wish = band(champion.x, 0, range * 0.7); // (he hits nobody, and does not come)
    else if (view.props.some((p) => p.left === 0) && shotBlocked(mission, me.x, eyeY, champion.x, champion.y - 60)) wish = Math.sign(champion.x - me.x); // a heap is in the way: over it
    else if (Math.abs(champion.x - me.x) < Math.min(CHAMPION_NEAR, range * 0.8)) wish = champion.x > me.x ? -1 : 1;
  } else if (target && !target.spawner && target.d < 300) {
    wish = 0; // finish what is in front first
  } else {
    wish = 1; // nothing to do here: push right
  }

  if (!climb && wish !== 0 && onGround) { // a wall between here and there that is not to be jumped: up the ledges beside it
    const over = tallWall(mission, me, wish, OVER);
    if (over && !(prey && prey.d < 150)) climb = climbTo(mission, me, onGround, over.x + over.w / 2, over.y);
  }

  let move = 0;
  let away = 0;
  if (holdForCharge && flee === 0) wish = 0;
  if (flee !== 0) away = flee;
  else if (brawler ? health < 0.3 && closeLeft + closeRight >= 3 : closeLeft + closeRight >= (health < 0.4 ? 1 : 2) || hugging > 0) away = closeRight + midRight * 0.3 >= closeLeft + midLeft * 0.3 ? -1 : 1;
  if (away !== 0) {
    move = away; // back off from the heavier side
    const back = tallWall(mission, me, away, CORNERED);
    if ((away < 0 ? roomLeft : roomRight) < CORNERED || back) { // cornered: go over the top of them instead
      move = -away;
      leap = true;
    } else if (away < 0 && flee === 0 && me.x < standLine) {
      move = sway; // far enough: stand and fight here
      if (hugging >= 3) leap = true;
    }
  } else if (climb) {
    move = wish;
    leap = leap || climb.jump;
  } else if (wish !== 0) {
    const inTheWay = wish > 0 ? midRight : midLeft;
    move = inTheWay >= HOLD_COUNT && !brawler ? sway : wish; // hold and shoot until the way thins out
  } else {
    move = bait === null ? sway : 0;
  }
  const onEarth = (x) => view.plots.find((p) => Math.abs(p.y - me.y) < 3 && x > p.x - 20 && x < p.x + p.w + 20);
  if (away === 0 && !climb && bait === null && (wish === 0 ? onEarth(me.x + move * 40) : view.enemies.some((e) => e.state === 'under') && onEarth(me.x))) { // nowhere to shift about on, or to be caught on
    const p = onEarth(me.x);
    move = !p ? -move : me.x < p.x + p.w / 2 ? -1 : 1;
  }

  // a ball is only any use to whoever gets to it
  const ball = weapon && weapon.path === 'ball' && away === 0 && !climb ? view.projectiles.find((p) => p.kind === weapon.id && Math.abs(p.x - me.x) < 600) : null;
  if (ball) {
    const to = ball.x + ball.vx * 0.25 - me.x;
    move = Math.abs(to) < 30 ? 0 : Math.sign(to);
  }

  // gold is the score: pick it up when nothing is pressing
  let seek = food;
  if (away === 0 && !food && !climb && !errand && !ball && nearest > 220) {
    for (const p of view.pickups) {
      if (p.kind === PICKUP.FOOD || p.kind === PICKUP.MOTE || (p.kind === PICKUP.CHARGE && hud.heavyCharges > hud.heavyMax - 1)) continue;
      const d = Math.abs(p.x - me.x);
      if (d < 380 && p.x < wallRight + 100 && p.y > floor - 140 && p.y < floor + 20 && (!seek || d < Math.abs(seek.x - me.x))) seek = p; // only what lies on the ground or a low block, on this side of the gate
    }
    if (seek && Math.abs(seek.x - me.x) > 10) move = seek.x > me.x ? 1 : -1;
  }
  // standing right above what it wants: get down off the platform
  let drop = false;
  if (seek && away === 0 && onGround && Math.abs(seek.x - me.x) <= 40 && seek.y > me.y + 30) {
    const under = standingOn(mission, me);
    if (under && under.oneWay) drop = true;
    else if (under) move = me.x - under.x < under.x + under.w - me.x ? -1 : 1;
  }

  if (fetched && away === 0 && onGround && me.y < floor - 60) drop = true;
  if (ledge && away === 0 && onGround && me.y < ledge.y - 60 && inside(ledge, me.x, 0)) drop = true; // no higher than it has to be: that is where he is
  if ((brawler || rolls) && !prey && onGround && goalSpawner && goalSpawner.y > me.y + 30 && Math.abs(goalSpawner.x - me.x) <= (rolls ? standOff + 90 : 60) && (objective.lock === 'graves' || objective.lock === 'bell')) {
    const under = standingOn(mission, me);
    const between = rolls && tallWall(mission, { x: me.x, y: goalSpawner.y }, Math.sign(goalSpawner.x - me.x), Math.abs(goalSpawner.x - me.x)); // from down there it would only meet that
    if (under && under.oneWay && !between) drop = true;
  }

  // walls: the edges of the level, a closed gate, and blocks to hop over
  if (move < 0 && roomLeft < 30) move = 1;
  if (move > 0 && roomRight < 30) move = away !== 0 ? 0 : -1;
  if (move !== 0 && wallAhead(mission, me, move)) leap = true;
  if (move !== 0 && bait === null && !onEarth(me.x) && onEarth(me.x + move * 40)) leap = true; // over it, not across it

  // ---- dodge shots: if the plan walks into one, look for a small change that does not
  let hop = false;
  if (view.shots.length > 0 && !(fetched && view.shots.some((s) => s.kind === 'cart')) && shotWouldHit(view, me, onGround, move * 330, leap)) {
    const options = [[move, true], [-move || 1, false], [-move || 1, true], [0, false], [0, true], [move || -1, false]];
    for (const [m, j] of options) {
      if ((m < 0 && roomLeft < 40) || (m > 0 && roomRight < 40)) continue;
      if (shotWouldHit(view, me, onGround, m * 330, j)) continue;
      move = m;
      hop = j;
      break;
    }
  }
  const wet = dry && dry.platforms.length < mission.platforms.length && me.y <= floor;
  if (wet) {
    const way = keepDry(dry, me, onGround, move, tilts ? RUN_UP : HOP);
    move = way.move;
    leap = leap || way.leap;
    if (view.areas.some((a) => a.by === 'bell' && a.ttl < 0.5 && Math.abs(a.x - me.x) < a.r + 14 && Math.abs(a.y - me.y) < 60)) leap = true; // there is nowhere to run to: over it
  }
  const red = keepOut(view, me, onGround, move);
  move = red.move;
  if (red.out) leap = hop = false; // there is no getting out of it upwards
  input.moveX = move;
  if (tilts && move !== 0 && !(target && (target.x - me.x) * move > 0)) { // facing the way it runs
    input.aimX = me.x + move * 200;
    input.aimY = eyeY;
  }

  // ---- jumping: tap on the ground, hold while rising for full height, tap again in the air if still in trouble
  if (drop) {
    input.down = true; // down + jump drops through a one-way platform
    input.jump = press;
  } else if (me.vy < -40 && me.anim === 'jump') input.jump = true;
  else if (hop) input.jump = onGround ? press : airJump && tick % 6 < 3; // over (or, with an air jump, out of the way of) a shot
  else if (leap) input.jump = onGround ? press : airJump && tick % 6 < 3 && me.vy > (leapHigh ? -60 : 100);

  // ---- dodge, ability, heavy
  if (onGround && ((hugging >= 4 && !brawler) || flee !== 0 || red.out || (stuck && hugging > 0))) input.dodge = press;
  if (tilts && onGround && prey && prey.d < 230 && prey.d > 90 && (prey.x - me.x) * move > 0) input.dodge = press;
  if (onGround && through !== 0) {
    input.moveX = through;
    input.dodge = press;
  }
  if (onGround && cart) {
    input.moveX = Math.sign(cart.x - me.x);
    input.dodge = press;
  }
  if (red.blind || (red.out && stats && stats.groundMove === 'dig')) input.dodge = false; // that would be on to another, or to stay where it is
  if (wet && onGround && !inside(standingOn(dry, me) || { x: 0, w: 0 }, me.x + (input.moveX || me.facing) * TUNING.slide.distance, 0)) input.dodge = false; // that would be over the end
  if (hud.use && hud.use.ready && (hud.use.kind === 'chest' || champion || crowdLeft + crowdRight >= 3)) input.interact = press; // a blessing is not for an empty field
  const boss = plan.spend && champion && isBoss({ def: kinds[champion.type] }) ? champion : null;
  const open = boss && !boss.safe && (plan.spend === 'now' || boss.state === 'stun') && !shotBlocked(mission, me.x, eyeY, boss.x, boss.y - 60) ? Math.abs(boss.x - me.x) : Infinity; // how far off he is, if this is the time for it
  if (hud.abilityReady && boss && (plan.spend === 'dazed' || open < Infinity)) {
    if (open < (stats && stats.ability.id === 'whirl' ? 130 : 420)) {
      input.ability = press;
      input.aimX = boss.x;
      input.aimY = eyeY;
    }
  } else if (hud.abilityReady) {
    const side = crowdRight >= crowdLeft ? 1 : -1;
    const crowd = Math.max(crowdLeft, crowdRight);
    const planted = stats && stats.ability.id === 'bulwark' && champion && Math.abs(champion.x - me.x) < 450; // a banner is as good against one large thing
    if (crowd >= 8 || (crowd >= 4 && health < 0.5) || planted) {
      input.ability = press;
      input.aimX = me.x + side * 300;
      input.aimY = eyeY;
    }
  }
  if (hud.heavyCharges > 0 && boss && (plan.spend === 'dazed' || open < Infinity)) {
    if (open > 60 && open < 300) {
      input.heavy = press;
      input.aimX = boss.x;
      input.aimY = boss.y - 60;
    }
  } else if (hud.heavyCharges > 0 && target && target.d > 130 && target.d < 520) {
    const worth = target.spawner ? objective.lock === 'graves' : target.type === ENEMY.BRUTE || crowdLeft + crowdRight >= 14;
    if (worth) {
      input.heavy = press;
      input.aimY = target.feet - 4;
    }
  }
  return input;
}
