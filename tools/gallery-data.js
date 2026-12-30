// Hand-made ViewStates for the render gallery (tools/gallery.html). No simulation runs here: every scene is a
// pure function of the frame number, so the same URL always draws the same picture.
//
//   crowd     the stress scene: 150 enemies on one screen (a champion, split copies and elites among them), about
//             200 projectiles and shots, spawners at every stage, an open and a closed gate, every pickup, four
//             heroes, every kind of area, a Toll
//   burrow    the same crowd under a roof: Warren-folk, and the caves behind them
//   works     and the same again in the Foundry: the Clockwork Host, wound to every degree, and the hall behind them
//   camp      and once more outside the castle: the Standing Army, one in five of the pikemen with a door
//   mockup    the tone mockup's own composition, for a side-by-side check of the look
//   closeups  every entity, state and pose, large, in labelled grids (several pages)
//   fx        one of each effect, labelled, retriggered every 1.5 seconds (several pages; the last three are the Warren-folk's, the Clockwork Host's and the Standing Army's)
//   hud       HUD states, 2.5 seconds each: one per lock type, low health, gate open, mission complete and failed
//   sparse    deliberately broken and half-empty views: the renderer must shrug them off
//   belfry    the inside of the bell tower: the ringing chamber, the Sexton, and his bell half broken; then the same three in the
//             shaft of Deepwarren, with the Pit Boss, in the Foundry's clock tower, with the Great Escapement, and in
//             the castle's keep, with the Bellfounder
//   portraits the camp's hero portraits (src/render/portrait.js); drawn by the gallery page itself, not from a view

import { CLASS, ELEMENT, ELITE_MOD, ENEMY, FX, MISSION_STATE, PICKUP, SPAWN_TIME } from '../src/shared/contracts.js';
import { createRng } from '../src/shared/rng.js';
import BELFRY from '../src/data/missions/barrowfields-5.js';
import SHAFT from '../src/data/missions/deepwarren-5.js';
import CLOCK from '../src/data/missions/foundry-5.js';
import KEEP from '../src/data/missions/siege-5.js';
import { ENEMIES } from '../src/data/enemies.js';
import { TUNING } from '../src/data/tuning.js';

export const DT = 1 / 60;
const TAU = Math.PI * 2;
const GROUND = 600;
const frac = (v) => v - Math.floor(v);
const hashf = (a, b = 0) => { // a small stable hash to a float in [0, 1)
  let h = (a | 0) ^ Math.imul((b | 0) + 0x9e3779b9, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
};
/** True on the frame where time crosses a multiple of `every` seconds (offset by `at`). */
const tick = (frame, every, at = 0) => Math.floor((frame * DT - at) / every) !== Math.floor(((frame - 1) * DT - at) / every);
const deepFreeze = (o) => {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); for (const k of Object.keys(o)) deepFreeze(o[k]); }
  return o;
};

// ---- builders ---------------------------------------------------------------------------------------------------

const LOOKS = {
  [CLASS.FLETCHER]: { primary: 'shortbow', heavy: 'firepot', helm: 'poachershood', armor: 'quiltedcoat', boots: 'courierboots', cloak: 'grasshoppercape' },
  [CLASS.REAVER]: { primary: 'handaxe', heavy: 'powderkeg', helm: 'kettlehelm', armor: 'ringmail', boots: 'hobnailboots', cloak: 'sweepscloak' },
  [CLASS.HEXER]: { primary: 'hazelwand', heavy: 'thunderhorn', helm: null, armor: null, boots: null, cloak: null },
  [CLASS.WARDEN]: { primary: 'javelin', heavy: 'ballistabolt', helm: 'kettlehelm', armor: 'dentedplate', boots: 'millstoneboots', cloak: 'goosedownmantle' },
};

export function hero(id, classId, x, y, more) {
  return {
    id, classId, x, y, vx: 0, vy: 0, facing: 1, aim: 0, anim: 'idle', animT: 0, hp: 100, maxHp: 100,
    down: false, invuln: false, firing: false, charge: 0, ability: null, look: LOOKS[classId] || LOOKS[CLASS.FLETCHER], ...more,
  };
}

export function enemy(id, type, x, y, more) {
  return {
    id, type, x, y, vx: 0, facing: -1, hp: 1, state: 'move', stateT: 0, elite: null, burn: 0, frost: 0, shock: 0, blight: 0, flash: 99,
    scale: 1, shield: false, champion: false, ...more,
  };
}

const objectiveOf = (more) => ({
  zone: 0, zones: 1, lock: 'graves', spawnersLeft: 3, spawnersTotal: 3, timeLeft: null, target: null, targetHp: null, gateOpen: false, ...more,
});

export function hudOf(more, objective) {
  return {
    level: 6, hp: 100, maxHp: 100, fervorStep: 0, fervorFill: 0, ability: 0, abilityReady: false, gold: 0, nextStar: { star: 1, gold: 1500 }, xp: 0, kills: 0, heavyCharges: 2, heavyMax: 2,
    secondWinds: 2, keys: 0, blessing: null, use: null, objective: objectiveOf(objective), beat: 'build', tollIn: 20, state: MISSION_STATE.PLAYING, time: 0, ...more,
    get heavyLeft() { return this.heavyCharges; },
  };
}

function viewOf(frame, mission, parts) {
  return {
    t: frame * DT, me: 'h1', mission, heroes: [], enemies: [], spawners: [], gates: [], shots: [], projectiles: [], pickups: [],
    areas: [], traps: [], chests: [], shrines: [], events: [], hud: hudOf(), ...parts,
  };
}

const spawnerOf = (id, x, hp, stage, more) => ({ id, x, y: GROUND, zone: 0, hp, stage, dead: false, flash: 99, ...more });
const pickupOf = (id, kind, x, more) => ({ id, kind, x, y: GROUND - 6, amount: 1, rarity: 0, ttl: 30, ...more });

/**
 * Projectiles of one weapon in flight at time t: `count` per shot in a fan of `spread` radians, one shot every
 * `interval` seconds, each living `life` seconds.
 */
function stream(out, idBase, owner, kind, element, ox, oy, angle, speed, life, interval, t, count = 1, spread = 0, gravity = 0, size = 5) {
  const first = Math.ceil((t - life) / interval + 1e-9);
  const last = Math.floor(t / interval);
  for (let k = Math.max(first, 0); k <= last; k++) {
    const age = t - k * interval;
    for (let j = 0; j < count; j++) {
      const a = angle + (count > 1 ? spread * (j / (count - 1) - 0.5) : 0);
      const vx = Math.cos(a) * speed;
      const vy0 = Math.sin(a) * speed;
      out.push({
        id: idBase + ((k * count + j) % 500), owner, kind, element,
        x: ox + vx * age, y: oy + vy0 * age + 0.5 * gravity * age * age, vx, vy: vy0 + gravity * age, size,
      });
    }
  }
}

// ---- the arena: the mockup's own stage, one screen wide -------------------------------------------------------

export const ARENA = deepFreeze({
  id: 'gallery-arena', name: 'The Long Lie-In', intro: 'Somebody rang a bell. Everybody got up.',
  type: 'vigil', realm: 'barrowfields', faction: 'risen', level: 3, width: 1280, groundY: GROUND,
  platforms: [{ x: 166, y: 430, w: 308, h: 22, oneWay: true }, { x: 718, y: 366, w: 334, h: 22, oneWay: true }],
  zones: [{
    x0: 0, x1: 1234, spawners: [{ x: 880, y: GROUND }, { x: 628, y: GROUND }, { x: 1105, y: GROUND }, { x: 118, y: GROUND }],
    mix: { rusher: 60, shooter: 15, flyer: 10, burster: 7, brute: 3 }, tollSize: 14, lock: { type: 'graves' },
  }],
  start: { x: 331 }, end: { x: 1030 }, stars: [300, 600, 900], decor: { theme: 'barrowfields', seed: 5 },
});

// ---- crowd ------------------------------------------------------------------------------------------------------

const SPAWN = SPAWN_TIME;
const HERO_X = 331;
const WARDEN_X = 432;
const REAVER_X = 212;
const HEXER = { x: 300, y: 430 };
const FIRE_POOL = { x: 705, r: 80 };
const FROST_POOL = { x: 548, r: 52 };
const VOLLEY = { x: 770, r: 300 };
const FUSER = { x: 575, period: 2.4, fuse: 0.5, off: 0.9 };

const CROWD = (() => {
  const rng = createRng(77);
  let id = 100;
  const walkers = [];
  const starts = [880, 880, 880, 628, 1105, 1105, 1300, 1300, 1300, 1300];
  for (let i = 0; i < 75; i++) { // from the graves and the right edge, toward the heroes
    const burster = i % 13 === 5;
    const start = burster ? 1300 : rng.pick(starts);
    walkers.push({
      id: id++, type: burster ? ENEMY.BURSTER : ENEMY.RUSHER, start, dir: -1, kill: 452 + rng.next() * 76,
      v: burster ? 95 + rng.next() * 20 : 42 + rng.next() * 30, off: rng.next() * 40, rise: start < 1280,
    });
  }
  for (let i = 0; i < 16; i++) { // through the open gate on the left, into the Reaver
    walkers.push({ id: id++, type: ENEMY.RUSHER, start: -24, dir: 1, kill: 112 + rng.next() * 40, v: 40 + rng.next() * 26, off: rng.next() * 40, rise: false });
  }
  const elites = [ELITE_MOD.SHIELDED, ELITE_MOD.HASTED, ELITE_MOD.SPLITTING, ELITE_MOD.LEECHING];
  [7, 23, 41, 66].forEach((w, i) => { walkers[w].elite = elites[i]; walkers[w].v *= 0.6; });
  [30, 32, 52].forEach((w) => { walkers[w].scale = 0.7; }); // what a splitting elite leaves behind

  const still = []; // { id, type, x, y, kind }
  const P2 = 366;
  for (let i = 0; i < 16; i++) { // the upper platform: archers at the ends and in the gaps, rabble between
    const shooter = i % 3 === 0;
    still.push({ id: id++, type: shooter ? ENEMY.SHOOTER : ENEMY.RUSHER, x: 740 + i * 19.5, y: P2, phase: rng.next() * 2.2 });
  }
  still.push({ id: id++, type: ENEMY.RUSHER, x: 452, y: 430, phase: 0.4 });
  still.push({ id: id++, type: ENEMY.SHOOTER, x: 196, y: 430, phase: 1.3, facing: 1 });
  for (let i = 0; i < 10; i++) still.push({ id: id++, type: ENEMY.SHOOTER, x: 905 + i * 37, y: GROUND, phase: rng.next() * 2.2, elite: i === 4 ? ELITE_MOD.LEECHING : null });
  const piles = [];
  for (let i = 0; i < 9; i++) piles.push({ id: id++, x: 372 + i * 21 + rng.next() * 8, phase: rng.next() * 2.5 });
  const flyers = [];
  for (let i = 0; i < 16; i++) {
    const left = i % 4 === 3;
    flyers.push({ id: id++, bx: left ? 70 + (i >> 2) * 62 : 400 + i * 54, by: 226 + ((i * 53) % 96), ph: rng.next() * TAU, w: 0.8 + rng.next() * 0.5 });
  }
  const brutes = [
    { id: id++, home: 1206, dir: -1, off: 0.2 }, { id: id++, home: 1010, dir: -1, off: 0.75, elite: ELITE_MOD.MOLTEN },
    { id: id++, home: 868, dir: -1, off: 2.0 }, { id: id++, home: 30, dir: 1, off: 6.6 },
    { id: id++, home: 700, dir: -1, off: 5.6, champion: true, scale: 1.4, reach: 0.35 }, // paces the gap between the ledges
  ];
  return { walkers, still, piles, flyers, brutes };
})();

/** A brute's nine-second round: walk in, wind up, charge, slam, see stars, walk back. `reach` shortens the trip. */
function bruteAt(b, t) {
  const c = (t + b.off) % 9.1;
  const d = b.dir;
  const k = b.reach || 1;
  let x = b.home;
  let state = 'move';
  let stateT = c;
  let vx = 70 * k * d;
  let facing = d;
  if (c < 1.4) x += d * 70 * k * c;
  else if (c < 2.2) { x += d * 98 * k; state = 'windup'; stateT = c - 1.4; vx = 0; }
  else if (c < 2.7) { x += d * k * (98 + 520 * (c - 2.2)); state = 'charge'; stateT = c - 2.2; vx = 520 * k * d; }
  else if (c < 3.0) { x += d * 358 * k; state = 'attack'; stateT = c - 2.7; vx = 0; }
  else if (c < 4.0) { x += d * 358 * k; state = 'stun'; stateT = c - 3.0; vx = 0; }
  else { x += d * k * (358 - 70 * (c - 4.0)); stateT = c - 4.0; vx = -70 * k * d; facing = -d; }
  return { x, state, stateT, vx, facing };
}

function crowd(frame) {
  const t = frame * DT;
  const tPrev = (frame - 1) * DT;
  const enemies = [];
  const events = [];
  const areas = [];
  const shots = [];
  const projectiles = [];

  // walkers: rise or walk in, shamble to the front, die there, start again
  for (const w of CROWD.walkers) {
    const dist = Math.abs(w.kill - w.start);
    const life = (w.rise ? SPAWN : 0) + dist / w.v;
    const c = (t + w.off) % life;
    const died = frame > 0 && Math.floor((t + w.off) / life) !== Math.floor((tPrev + w.off) / life);
    if (died) {
      const crit = w.id % 5 === 0;
      events.push({ type: crit ? FX.CRIT : FX.HIT, x: w.kill, y: GROUND - 24, value: crit ? 31 : 10 + (w.id % 3), hero: 'h1' });
      events.push({ type: FX.KILL, x: w.kill, y: GROUND, kind: w.type, hero: 'h1' });
      if (w.type === ENEMY.BURSTER) events.push({ type: FX.EXPLODE, x: w.kill, y: GROUND - 20, r: 120, kind: ENEMY.BURSTER, element: null });
      if (w.rise) events.push({ type: FX.SPAWN, x: w.start, y: GROUND, kind: w.type });
    }
    const rising = w.rise && c < SPAWN;
    const x = rising ? w.start : w.start + w.dir * (c - (w.rise ? SPAWN : 0)) * w.v;
    const inFire = Math.abs(x - FIRE_POOL.x) < FIRE_POOL.r;
    enemies.push(enemy(w.id, w.type, x, GROUND, {
      vx: rising ? 0 : w.dir * w.v, facing: w.dir, state: rising ? 'spawn' : 'move', stateT: rising ? c : c - SPAWN,
      elite: w.elite || null, hp: w.elite ? 0.3 + 0.6 * hashf(w.id, 3) : 1, scale: w.scale || 1,
      shield: w.elite === ELITE_MOD.SHIELDED && c < life * 0.6, // holds its shield for most of the walk, then loses it
      burn: inFire ? 1 : 0, frost: Math.abs(x - FROST_POOL.x) < FROST_POOL.r ? 0.7 : 0,
      shock: w.id % 17 === 0 ? 1 : 0, blight: w.id % 19 === 0 ? 0.8 : 0,
    }));
  }

  // archers and rabble that stay put; each archer's arrow is a pure function of the clock
  for (const s of CROWD.still) {
    const facing = s.facing || -1;
    if (s.type !== ENEMY.SHOOTER) {
      const sway = Math.sin(t * 1.3 + s.phase * 3) * 7;
      enemies.push(enemy(s.id, s.type, s.x + sway, s.y, { vx: Math.cos(t * 1.3 + s.phase * 3) * 9, facing }));
      continue;
    }
    const c = (t + s.phase) % 2.2;
    const state = c < 1.55 ? 'move' : c < 1.95 ? 'windup' : 'attack';
    const target = s.id % 3 === 0 ? { x: WARDEN_X, y: GROUND - 30 } : s.id % 3 === 1 ? { x: HERO_X, y: GROUND - 30 } : { x: HEXER.x, y: HEXER.y - 30 };
    const ox = s.x + facing * 14; // where the simulation looses a shot from: 14 px ahead, 0.7 of the body up
    const oy = s.y - 35;
    const dx = target.x - ox;
    const dy = target.y - oy;
    const dist = Math.hypot(dx, dy);
    const seen = enemy(s.id, ENEMY.SHOOTER, s.x, s.y, {
      facing, state, stateT: c < 1.55 ? c : c < 1.95 ? c - 1.55 : c - 1.95, elite: s.elite || null, hp: s.id % 4 === 0 ? 0.5 : 1,
      flash: s.id % 4 === 0 ? frac(t * 0.7 + s.phase) * 1.4 : 99,
    });
    if (state !== 'move') seen.aim = Math.atan2(dy, dx); // the line of fire, as the simulation sends it
    enemies.push(seen);
    const since = (c - 1.95 + 2.2) % 2.2;
    const flight = dist / 380;
    const bats = s.id % 3 === 0; // the Warden bats these back
    if (frame > 0 && tick(frame, 2.2, 1.95 - s.phase)) events.push({ type: FX.SHOT, x: ox, y: oy, kind: 'bonearrow' });
    if (since < flight) {
      shots.push({ id: 5000 + s.id, kind: 'bonearrow', x: ox + (dx / dist) * 380 * since, y: oy + (dy / dist) * 380 * since, vx: (dx / dist) * 380, vy: (dy / dist) * 380, deflected: false });
    } else if (bats && since < flight + 0.5) {
      const back = (since - flight) * 532;
      shots.push({ id: 5000 + s.id, kind: 'bonearrow', x: target.x - (dx / dist) * back, y: target.y - (dy / dist) * back, vx: -(dx / dist) * 532, vy: -(dy / dist) * 532, deflected: true });
      if (since - DT < flight) events.push({ type: FX.DEFLECT, x: target.x, y: target.y, kind: 'bonearrow', hero: 'h4' });
    }
  }

  for (const p of CROWD.piles) enemies.push(enemy(p.id, ENEMY.PILE, p.x, GROUND, { stateT: (t + p.phase) % 2.5 }));

  for (const f of CROWD.flyers) {
    const a = t * f.w + f.ph;
    const diving = Math.cos(a * 2) > 0.75;
    enemies.push(enemy(f.id, ENEMY.FLYER, f.bx + Math.sin(a) * 64, f.by + 12 + Math.sin(a * 2) * 20, {
      vx: Math.cos(a) * 64 * f.w, facing: Math.cos(a) < 0 ? -1 : 1, state: diving ? 'attack' : 'move', stateT: 0.2,
      shock: f.id % 7 === 0 ? 1 : 0,
    }));
  }

  for (const b of CROWD.brutes) {
    const at = bruteAt(b, t);
    const hitEvery = 0.55;
    const sinceHit = frac((t + b.off) / hitEvery) * hitEvery;
    if (frame > 0 && tick(frame, hitEvery, -b.off)) events.push({ type: FX.HIT, x: at.x, y: GROUND - 60, value: 8, hero: 'h1' });
    enemies.push(enemy(b.id, ENEMY.BRUTE, at.x, GROUND, {
      vx: at.vx, facing: at.facing, state: at.state, stateT: at.stateT, hp: 0.25 + 0.6 * hashf(b.id, 1), flash: sinceHit, elite: b.elite || null,
      burn: Math.abs(at.x - FIRE_POOL.x) < FIRE_POOL.r ? 0.7 : 0, champion: !!b.champion, scale: b.scale || 1,
    }));
    if (b.elite === ELITE_MOD.MOLTEN) { // a molten elite leaves fire where it walked: a patch every 0.6 s, burning for 2.5 s
      for (let j = 0; j < 5; j++) {
        const n = Math.floor(t / 0.6) - j;
        const born = n * 0.6;
        if (n < 0 || t - born >= 2.5) continue;
        areas.push({ id: 9100 + (n % 50), kind: 'hazard', x: bruteAt(b, born).x, y: GROUND, r: 34, ttl: 2.5 - (t - born), element: ELEMENT.FIRE });
      }
    }
  }

  // one burster that never learns: stands, fizzes, goes off, repeats
  {
    const c = (t + FUSER.off) % FUSER.period;
    const fusing = c >= FUSER.period - FUSER.fuse;
    enemies.push(enemy(9000, ENEMY.BURSTER, FUSER.x, GROUND, { state: fusing ? 'fuse' : 'move', stateT: fusing ? c - (FUSER.period - FUSER.fuse) : c }));
    if (fusing) areas.push({ id: 9000, kind: 'telegraph', x: FUSER.x, y: GROUND - 20, r: 120, ttl: FUSER.period - c, element: null });
    if (frame > 0 && tick(frame, FUSER.period, -FUSER.off)) {
      events.push({ type: FX.EXPLODE, x: FUSER.x, y: GROUND - 20, r: 120, kind: ENEMY.BURSTER, element: null });
      events.push({ type: FX.KILL, x: FUSER.x, y: GROUND, kind: ENEMY.BURSTER });
    }
  }

  // the party
  const heroes = [
    hero('h1', CLASS.FLETCHER, HERO_X, GROUND, { aim: -0.42, firing: true, hp: 62, ability: 'volley' }),
    hero('h2', CLASS.REAVER, REAVER_X, GROUND, { facing: -1, aim: Math.PI, ability: 'whirl', hp: 80 }),
    hero('h3', CLASS.HEXER, HEXER.x, HEXER.y, { aim: 0.5, firing: true, hp: 55, maxHp: 70 }),
    hero('h4', CLASS.WARDEN, WARDEN_X, GROUND, { aim: -0.08, firing: true, hp: 140, maxHp: 150 }),
  ];
  areas.push({ id: 1, kind: 'pool', x: FIRE_POOL.x, y: GROUND, r: FIRE_POOL.r, ttl: 3, element: ELEMENT.FIRE });
  areas.push({ id: 2, kind: 'pool', x: FROST_POOL.x, y: GROUND, r: FROST_POOL.r, ttl: 3, element: ELEMENT.FROST });
  areas.push({ id: 3, kind: 'volley', x: VOLLEY.x, y: GROUND, r: VOLLEY.r, ttl: 1.2, element: null });
  areas.push({ id: 4, kind: 'whirl', x: REAVER_X, y: GROUND - 28, r: 95, ttl: 2, element: null });

  // about 185 friendly projectiles: a fan of arrows, a Volley, darts, frost bolts, hatchets and one of everything else
  stream(projectiles, 1000, 'h1', 'shortbow', null, HERO_X + 62, GROUND - 56, -0.42, 1100, 0.55, 0.11, t, 5, 0.3);
  for (let j = 0; j < 90; j++) { // the Volley: arrows falling across everything ahead
    const cyc = t / 0.44 + j * 0.618;
    const k = Math.floor(cyc);
    const p = cyc - k;
    const x0 = VOLLEY.x - VOLLEY.r + hashf(j, k) * VOLLEY.r * 2;
    projectiles.push({ id: 2000 + j, owner: 'h1', kind: 'volley', element: j % 9 === 0 ? ELEMENT.STORM : null, x: x0 + (p - 1) * 80, y: GROUND - 660 + p * 660, vx: 180, vy: 1500, size: 5 });
  }
  stream(projectiles, 3000, 'h4', 'javelin', ELEMENT.STORM, WARDEN_X + 40, GROUND - 38, -0.08, 900, 0.6, 0.12, t, 3, 0.22);
  stream(projectiles, 3500, 'h3', 'wand', ELEMENT.FROST, HEXER.x + 46, HEXER.y - 16, 0.5, 620, 0.46, 0.092, t, 4, 0.5, 0, 8);
  stream(projectiles, 4000, 'h2', 'hatchets', null, REAVER_X - 24, GROUND - 40, Math.PI + 0.5, 520, 0.5, 0.125, t, 2, 0.3, 900, 9);
  stream(projectiles, 4200, 'h2', 'greataxe', null, REAVER_X - 20, GROUND - 60, Math.PI + 0.9, 520, 0.75, 0.125, t, 1, 0, 900, 16);
  stream(projectiles, 4400, 'h1', 'clatterbow', ELEMENT.BLIGHT, HERO_X + 30, GROUND - 36, -0.05, 1300, 0.5, 0.042, t);
  stream(projectiles, 4600, 'h3', 'hammer', null, HEXER.x + 30, HEXER.y - 40, -0.9, 620, 1.2, 0.15, t, 1, 0, 1400, 10);
  stream(projectiles, 4800, 'h1', 'firepot', ELEMENT.FIRE, HERO_X + 20, GROUND - 40, -0.95, 620, 1.05, 0.52, t, 1, 0, 960, 9);
  stream(projectiles, 4900, 'h4', 'ballistabolt', ELEMENT.RADIANT, WARDEN_X + 30, GROUND - 44, -0.3, 1500, 0.4, 0.2, t);
  projectiles.push({ id: 4990, owner: 'h2', kind: 'powderkeg', element: null, x: 258, y: GROUND - 12, vx: 0, vy: 0, size: 10 });

  // a steady drumbeat of things happening
  if (tick(frame, 0.11)) events.push({ type: FX.SHOT, x: HERO_X + 50, y: GROUND - 50, kind: 'shortbow', hero: 'h1' });
  if (tick(frame, 0.12)) events.push({ type: FX.SHOT, x: WARDEN_X + 30, y: GROUND - 38, kind: 'javelin', hero: 'h4' });
  if (tick(frame, 0.16)) events.push({ type: FX.HIT, x: VOLLEY.x - VOLLEY.r + hashf(frame, 5) * VOLLEY.r * 2, y: GROUND - 18 - hashf(frame, 6) * 26, value: 20, hero: 'h1' });
  if (tick(frame, 0.52, 0.1)) events.push({ type: FX.EXPLODE, x: FIRE_POOL.x + (hashf(frame, 9) - 0.5) * 50, y: GROUND - 6, r: 90, kind: 'firepot', element: ELEMENT.FIRE, hero: 'h1' });
  if (tick(frame, 0.5)) events.push({ type: FX.HIT, x: 930, y: GROUND - 46, value: 11, hero: 'h1' }); // chipping at the grave
  if (tick(frame, 0.7, 0.2)) events.push({ type: FX.PICKUP, x: HERO_X, y: GROUND, kind: PICKUP.GOLD, value: 4, hero: 'h1' });
  if (tick(frame, 5, 2.4)) events.push({ type: FX.HEAL, x: HERO_X, y: GROUND - 56, value: 25, hero: 'h1' });
  if (tick(frame, 6, 1.6)) events.push({ type: FX.FERVOR_UP, x: HERO_X, y: GROUND - 56, value: 4, hero: 'h1' });
  if (tick(frame, 7, 4.2)) events.push({ type: FX.HERO_HURT, x: HERO_X, y: GROUND - 28, value: 8, hero: 'h1' });
  if (tick(frame, 8, 5)) events.push({ type: FX.SPAWNER_STAGE, x: 628, y: GROUND, value: 2 });
  if (tick(frame, 15, 0.2)) { events.push({ type: FX.BEAT, x: HERO_X, y: GROUND, kind: 'toll' }); events.push({ type: FX.TOLL, x: HERO_X, y: GROUND }); }

  const sinceToll = (t - 0.2 + 15) % 15;
  const graveHit = frac(t / 0.5) * 0.5;
  return viewOf(frame, ARENA, {
    heroes, enemies, shots, projectiles, areas, events,
    spawners: [
      spawnerOf(1, 880, 0.9, 0, { flash: graveHit }), spawnerOf(2, 628, 0.5, 1), spawnerOf(3, 1105, 0.2, 2),
      spawnerOf(4, 118, 0, 2, { dead: true }),
    ],
    gates: [{ id: 1, x: 46, zone: 0, open: true }, { id: 2, x: 1234, zone: 0, open: false }],
    pickups: [
      pickupOf(1, PICKUP.GOLD, 392), pickupOf(2, PICKUP.GOLD, 410, { amount: 8 }), pickupOf(3, PICKUP.GOLD, 446, { amount: 30 }),
      pickupOf(4, PICKUP.GOLD, 520), pickupOf(5, PICKUP.GOLD, 668), pickupOf(6, PICKUP.GOLD, 300, { y: 430 - 6, amount: 6 }),
      pickupOf(7, PICKUP.FOOD, 252), pickupOf(8, PICKUP.CHARGE, 362), pickupOf(9, PICKUP.MOTE, 492),
      pickupOf(10, PICKUP.ITEM, 180, { rarity: 0 }), pickupOf(11, PICKUP.ITEM, 232, { rarity: 1, y: 430 - 6 }), pickupOf(12, PICKUP.ITEM, 280, { rarity: 2 }),
      pickupOf(13, PICKUP.ITEM, 404, { rarity: 3, y: 430 - 6 }), pickupOf(14, PICKUP.ITEM, 606, { rarity: 4 }),
    ],
    hud: hudOf({
      hp: 62, fervorStep: 3, fervorFill: frac(t * 0.21), ability: 0.35, gold: 1284 + Math.floor(t * 9), nextStar: { star: 3, gold: 2716 - Math.floor(t * 9) }, xp: 640 + Math.floor(t * 14),
      kills: 212 + Math.floor(t * 11), beat: sinceToll < 4 ? 'toll' : 'build', tollIn: sinceToll < 4 ? null : 15 - sinceToll, time: 221 + t,
    }, { spawnersLeft: 3, spawnersTotal: 4 }),
  });
}

// ---- mockup: the approved composition, thing for thing --------------------------------------------------------

function mockup(frame) {
  const t = frame * DT;
  const row = [486, 524, 566, 606, 648, 692, 778, 992, 1032, 1070, 1108, 1142];
  const pots = new Set([524, 648, 992, 1108, 852, 588, 1024]);
  let plain = 1; // ids not divisible by 3 are plain skeletons; multiples of 3 wear a pot
  let potted = 3;
  const sk = (x, y, more) => {
    let id;
    if (pots.has(x)) { id = potted; potted += 3; } else { id = plain; plain += plain % 3 === 2 ? 2 : 1; }
    return enemy(id, ENEMY.RUSHER, x, y, { vx: -150, ...more });
  };
  const enemies = [
    ...[505, 588, 670, 735, 1024, 1110].map((x) => sk(x, GROUND)), // the mockup's faded back row
    ...row.map((x) => sk(x, GROUND)),
    sk(636, 562, { state: 'stun', stateT: 0.1, vx: 0, flash: 0.2 }),
    sk(452, 430), sk(804, 366), sk(852, 366), sk(900, 366), sk(944, 366),
    enemy(200, ENEMY.SHOOTER, 764, 366), enemy(201, ENEMY.SHOOTER, 988, 366),
    enemy(210, ENEMY.FLYER, 250, 312, { vx: -90 }), enemy(211, ENEMY.FLYER, 560, 342, { vx: -90 }),
    enemy(212, ENEMY.FLYER, 704, 308, { vx: -90 }), enemy(213, ENEMY.FLYER, 1180, 342, { vx: -90 }),
    enemy(220, ENEMY.BRUTE, 1200, GROUND, { hp: 0.63, vx: -70 }),
    enemy(230, ENEMY.RUSHER, 878, GROUND, { state: 'spawn', stateT: 0.3 }),
  ];
  const arrowAt = (id, x, y, deg) => {
    const a = (deg * Math.PI) / 180;
    return { id, owner: 'h1', kind: 'shortbow', x, y, vx: Math.cos(a) * 1100, vy: Math.sin(a) * 1100, size: 5, element: null };
  };
  const events = [];
  if (frame === 2) { events.push({ type: FX.BEAT, x: 331, y: GROUND, kind: 'toll' }); events.push({ type: FX.TOLL, x: 331, y: GROUND }); }
  if (frame > 2 && frame % 40 === 30) {
    events.push({ type: FX.HIT, x: 476, y: 556, value: 24, hero: 'h1' });
    events.push({ type: FX.CRIT, x: 630, y: 536, value: 71, hero: 'h1' });
    events.push({ type: FX.HIT, x: 748, y: 326, value: 24, hero: 'h1' });
  }
  if (tick(frame, 0.22)) events.push({ type: FX.SHOT, x: 380, y: 560, kind: 'shortbow', hero: 'h1' });
  return viewOf(frame, ARENA, {
    heroes: [hero('h1', CLASS.FLETCHER, 331, GROUND, { aim: -0.419, firing: true, hp: 62 })],
    enemies,
    spawners: [spawnerOf(1, 880, 0.66, 0)],
    projectiles: [arrowAt(1, 470, 506, -24), arrowAt(2, 570, 462, -24), arrowAt(3, 660, 422, -24), arrowAt(4, 478, 569, -2), arrowAt(5, 608, 566, -2)],
    pickups: [pickupOf(1, PICKUP.ITEM, 280, { rarity: 2 }), pickupOf(2, PICKUP.GOLD, 392), pickupOf(3, PICKUP.GOLD, 410), pickupOf(4, PICKUP.GOLD, 446)],
    events,
    hud: hudOf({ hp: 62, fervorStep: 3, fervorFill: 0.4, ability: 0.8, gold: 1284, nextStar: { star: 2, gold: 316 }, xp: 640, kills: 212, beat: 'toll', tollIn: null, time: 221 + t }, { spawnersLeft: 2 }),
  });
}

// ---- the long road: a march for the scenes where the camera travels ---------------------------------------------

export const ROAD = deepFreeze({
  id: 'gallery-road', name: 'Barrow Road', intro: 'A quiet road. It will not stay that way.',
  type: 'march', realm: 'barrowfields', faction: 'risen', level: 4, width: 6400, groundY: GROUND,
  platforms: [
    { x: 520, y: 440, w: 300, h: 22, oneWay: true }, { x: 1180, y: 380, w: 260, h: 22, oneWay: true }, { x: 1560, y: 470, w: 180, h: 130, oneWay: false },
    { x: 2300, y: 430, w: 320, h: 22, oneWay: true }, { x: 3050, y: 400, w: 260, h: 22, oneWay: true }, { x: 3700, y: 452, w: 80, h: 22, oneWay: true },
    { x: 4300, y: 420, w: 340, h: 22, oneWay: true }, { x: 5100, y: 380, w: 300, h: 22, oneWay: true },
  ],
  zones: [
    { x0: 0, x1: 2100, spawners: [{ x: 900, y: GROUND }, { x: 1700, y: GROUND }], mix: { rusher: 70, shooter: 20, flyer: 10 }, tollSize: 8, lock: { type: 'graves' } },
    { x0: 2100, x1: 4100, spawners: [{ x: 2900, y: GROUND }], mix: { rusher: 60, shooter: 15, flyer: 15, burster: 10 }, tollSize: 10, lock: { type: 'holdout', seconds: 60 } },
    { x0: 4100, x1: 5900, spawners: [{ x: 4800, y: GROUND }], mix: { rusher: 60, shooter: 15, flyer: 10, burster: 10, brute: 5 }, tollSize: 12, lock: { type: 'slay', enemy: ENEMY.BRUTE, elite: null, healthMult: 3, name: 'the Barrow Giant' } },
  ],
  start: { x: 160 }, end: { x: 6180 }, stars: [400, 800, 1200], decor: { theme: 'barrowfields', seed: 23 },
});

// ---- hud --------------------------------------------------------------------------------------------------------

export const HUD_STATE_FRAMES = 150;
/** Where on the road each state's hero starts: inside the zone its objective names. */
const HUD_SPOTS = [420, 1060, 2700, 3300, 4400, 4560, 5050, 0, 0, 3600];
/** One entry per HUD state: its name, and the frame at which the gallery test takes its picture. */
export const HUD_STATES = ['fresh', 'graves', 'holdout', 'holdout-urgent', 'slay-waiting', 'slay-coming', 'slay', 'gate-open', 'complete', 'failed'];

function hudScene(frame) {
  const n = Math.floor(frame / HUD_STATE_FRAMES) % HUD_STATES.length;
  const f = frame % HUD_STATE_FRAMES; // frames into this state
  const s = f * DT;
  const name = HUD_STATES[n];
  const hx = HUD_SPOTS[n] + s * 40;
  const classes = [CLASS.FLETCHER, CLASS.FLETCHER, CLASS.REAVER, CLASS.FLETCHER, CLASS.HEXER, CLASS.REAVER, CLASS.WARDEN, CLASS.REAVER, CLASS.FLETCHER, CLASS.FLETCHER];
  const me = hero('h1', classes[n], hx, GROUND, { vx: 40, anim: 'run', animT: s, aim: -0.2 });
  const events = [];
  const enemies = [];
  for (let i = 0; i < 5; i++) enemies.push(enemy(n * 10 + i + 1, i === 3 ? ENEMY.SHOOTER : ENEMY.RUSHER, hx + 300 + i * 46 - s * 30, GROUND, { vx: -150 }));
  enemies.push(enemy(n * 10 + 7, ENEMY.FLYER, hx + 240 + Math.sin(s * 2) * 30, 330, { vx: -80 }));
  let hud;
  const chests = [];
  const shrines = [];
  const gates = ROAD.zones.map((z, i) => ({ id: i + 1, x: z.x1, zone: i, open: false }));
  const spawners = [spawnerOf(1, 900, 1, 0), spawnerOf(2, 1700, 0.6, 1), spawnerOf(3, 2900, 0.8, 0, { zone: 1 }), spawnerOf(4, 4800, 0.3, 2, { zone: 2 })];
  const base = { time: 40 + n * 55 + s, xp: 120 * n, kills: 31 * n, gold: 214 * n };
  const one = { spawnersLeft: 1, spawnersTotal: 1 };
  const toll = () => { events.push({ type: FX.BEAT, x: hx, y: GROUND, kind: 'toll' }); events.push({ type: FX.TOLL, x: hx, y: GROUND }); };
  switch (name) {
    case 'fresh': // beside a shrine nobody has asked yet
      shrines.push({ id: 5, x: hx + 30, y: GROUND, gives: 'gale', used: false });
      hud = hudOf({ ...base, tollIn: 24 - s, gold: 0, kills: 0, xp: 0, use: { kind: 'shrine', id: 5, x: hx + 30, y: GROUND, ready: true, gives: 'gale' } }, { spawnersLeft: 2, spawnersTotal: 2 });
      break;
    case 'graves': // the mockup's HUD, Toll and all
      if (f === 2) toll();
      hud = hudOf(
        { ...base, hp: 62, fervorStep: 3, fervorFill: 0.4, ability: 0.8, gold: 1284, nextStar: { star: 2, gold: 316 }, kills: 212, xp: 640, beat: 'toll', tollIn: null },
        { spawnersLeft: 2, spawnersTotal: 3 },
      );
      break;
    case 'holdout': // under a blessing, with a key in hand, at a chest
      if (f === 2) events.push({ type: FX.SHRINE, x: hx - 200, y: GROUND, kind: 'splitshot' });
      shrines.push({ id: 5, x: HUD_SPOTS[n] - 200, y: GROUND, gives: 'splitshot', used: f >= 2 });
      chests.push({ id: 1, x: hx + 30, y: GROUND, open: false });
      hud = hudOf(
        { ...base, keys: 2, blessing: { kind: 'splitshot', left: 13.4 - s }, use: { kind: 'chest', id: 1, x: hx + 30, y: GROUND, ready: true, gives: null }, hp: 81, fervorStep: 2, fervorFill: 0.7, ability: 0.45, heavyCharges: 1, tollIn: 12 - s },
        { ...one, zone: 1, lock: 'holdout', timeLeft: 42 - s },
      );
      break;
    case 'holdout-urgent': // nearly out of time, health and luck
      if (f === 1) events.push({ type: FX.FERVOR_DOWN, x: hx, y: GROUND - 56, value: 3, hero: 'h1' });
      if (f === 60) events.push({ type: FX.HERO_HURT, x: hx, y: GROUND - 28, value: 9, hero: 'h1' });
      hud = hudOf(
        {
          ...base, hp: f < 60 ? 27 : 18, fervorStep: f < 1 ? 4 : 3, fervorFill: 0.15, ability: 0.97, heavyCharges: 0,
          secondWinds: f < 30 ? 1 : 0, tollIn: Math.max(0, 4.4 - s),
        },
        { ...one, zone: 1, lock: 'holdout', timeLeft: Math.max(0, 8.4 - s) },
      );
      break;
    case 'slay-waiting': // the target is known from the start; its health is null until it appears
      hud = hudOf(
        { ...base, level: 1, hp: 44, maxHp: 70, fervorStep: 1, fervorFill: 0.2, ability: 0.6, heavyCharges: 3, heavyMax: 3, tollIn: 18 - s },
        { ...one, zone: 2, lock: 'slay', target: ENEMY.BRUTE, targetHp: null },
      );
      break;
    case 'slay-coming': { // it has appeared, a screen and more ahead: the banner announces it, the edge of the view points at it
      const here = f >= 2;
      if (here) enemies.push(enemy(n * 10 + 9, ENEMY.BRUTE, hx + 980 - s * 70, GROUND, { vx: -70, champion: true, scale: 1.4 }));
      hud = hudOf(
        { ...base, level: 12, hp: 96, maxHp: 120, fervorStep: 2, fervorFill: 0.5, ability: 0.75, heavyCharges: 1, tollIn: 15 - s },
        { ...one, zone: 2, lock: 'slay', target: ENEMY.BRUTE, targetHp: here ? 1 : null },
      );
      break;
    }
    case 'slay': { // the champion is up; a Toll lands on top of it to prove the banner and the bar share the space
      if (f === 2) toll();
      const hp = 0.64 - s * 0.05;
      enemies.push(enemy(n * 10 + 9, ENEMY.BRUTE, hx + 470 - s * 20, GROUND, { vx: -70, hp, flash: frac(s * 1.5) * 0.66, champion: true, scale: 1.4 }));
      hud = hudOf(
        { ...base, hp: 132, maxHp: 150, fervorStep: 5, fervorFill: 0, ability: 0.3, heavyCharges: 2, beat: 'toll', tollIn: null },
        { ...one, zone: 2, lock: 'slay', target: ENEMY.BRUTE, targetHp: hp },
      );
      break;
    }
    case 'gate-open': { // and a chest that will have to wait for its key
      const open = f >= 2;
      chests.push({ id: 1, x: ROAD.zones[1].x1 - 200, y: GROUND, open: false });
      gates[1].open = open;
      me.x = ROAD.zones[1].x1 - 250 + s * 30;
      if (f === 2) events.push({ type: FX.GATE_OPEN, x: ROAD.zones[1].x1, y: GROUND });
      hud = hudOf(
        { ...base, hp: 90, fervorStep: 4, fervorFill: 0.5, ability: 1, abilityReady: true, heavyCharges: 1, heavyMax: 1, tollIn: 9 - s, use: { kind: 'chest', id: 1, x: ROAD.zones[1].x1 - 200, y: GROUND, ready: false, gives: null } },
        { ...one, zone: 1, lock: 'holdout', timeLeft: 0, gateOpen: open },
      );
      break;
    }
    case 'complete': {
      me.x = ROAD.end.x - 130;
      me.anim = 'idle';
      me.vx = 0;
      if (f === 2) events.push({ type: FX.MISSION_END, x: me.x, y: GROUND, kind: MISSION_STATE.COMPLETE });
      gates.forEach((g) => { g.open = true; });
      const state = f >= 2 ? MISSION_STATE.COMPLETE : MISSION_STATE.PLAYING;
      hud = hudOf(
        { ...base, hp: 71, fervorStep: 5, ability: 0.5, gold: 2310, nextStar: null, kills: 487, xp: 1960, tollIn: null, state, time: 548 },
        { zone: 2, lock: 'slay', target: ENEMY.BRUTE, targetHp: 0, gateOpen: true },
      );
      break;
    }
    default: { // failed
      me.anim = 'down';
      me.down = true;
      me.vx = 0;
      me.animT = s;
      me.hp = 0;
      if (f === 1) events.push({ type: FX.HERO_DOWN, x: hx, y: GROUND, hero: 'h1' });
      if (f === 2) events.push({ type: FX.MISSION_END, x: hx, y: GROUND, kind: MISSION_STATE.FAILED });
      const state = f >= 2 ? MISSION_STATE.FAILED : MISSION_STATE.PLAYING;
      hud = hudOf(
        { ...base, hp: 0, fervorStep: 0, ability: 0.2, secondWinds: 0, heavyCharges: 0, tollIn: null, state },
        { zone: 1, lock: 'graves', spawnersLeft: 1, spawnersTotal: 2 },
      );
    }
  }
  me.hp = hud.hp;
  me.maxHp = hud.maxHp;
  if (name !== 'gate-open' && name !== 'complete') me.x = hx;
  hud.objective.zones = ROAD.zones.length;
  gates.forEach((gate, i) => { if (i < hud.objective.zone) gate.open = true; }); // the gates already behind the hero
  return viewOf(frame, ROAD, { heroes: [me], enemies, spawners, gates, chests, shrines, events, hud });
}

// ---- fx ---------------------------------------------------------------------------------------------------------

export const FX_PERIOD = 90; // frames between two rounds of effects
/** Where each demonstration stands, for the gallery's labels: [label, world x]. */
export const FX_SPOTS = [
  ['hit', 90], ['crit', 170], ['kill', 250], ['kill: crow', 330], ['kill: brute', 430], ['explode 60', 540], ['explode 120', 690],
  ['deflect', 820], ['hero hurt', 985], ['heal', 1060], ['pickups', 1140], ['fervor', 1220],
];
export const FX_SPOTS_2 = [
  ['dodge', 1420], ['land, jump', 1520], ['grave stage', 1680], ['grave closed', 1900], ['gate opens', 2090], ['ability', 2230], ['heavy: firepot', 2350], ['spawn', 2440],
];
export const FX_SPOTS_3 = [
  ['shield breaks', 2680], ['heavy: thunder horn', 2860], ['shockwave (perk)', 3120], ['heavy: ballista bolt', 3420], ['toll (rings from the bell)', 3690],
];
export const FX_SPOTS_4 = [
  ['Bulwark lands', 4080], ['the banner strikes (perk)', 4380], ['thunderclap (perk)', 4680], ['a kill goes up (perk)', 4900],
];
export const FX_SPOTS_5 = [
  ['a mallet lands', 5190], ['an anvil lands', 5320], ['dive', 5470], ['a hive is opened', 5630], ['blink', 5770], ['updraft', 5920], ['stomp', 6020], ['heavy: bellows', 6110],
];
export const FX_SPOTS_6 = [
  ['a legendary lands', 6570], ['picked up', 6700], ['lightning (legendary)', 6830], ['a remark', 6960], ['the ward', 7080], ['gold in orbit', 7280], ['a barrow, tipped', 7480],
];
export const FX_SPOTS_7 = [
  ['a coin taken', 8120], ['got away', 8240], ['caught', 8370], ['names read out', 8560], ['a clerk goes', 8750], ['a chest', 8860], ['a shrine', 9000], ['a key', 9110],
];
export const FX_SPOTS_8 = [
  ['hit', 9560], ['kill', 9650], ['crit', 9740], ['kill: slinger', 9830], ['kill: bat', 9920], ['kill: mover', 10040], ['kill: tea gob', 10170], ['tea', 10280], ['tunnel stage', 10400], ['closed', 10540], ['caught', 10640],
];
export const FX_SPOTS_9 = [
  ['hit', 11260], ['kill', 11350], ['crit', 11440], ['kill: thrower', 11530], ['kill: whirligig', 11620], ['kill: waiter', 11740], ['kill: tinker', 11870], ['mended', 11980], ['forge stage', 12100], ['closed', 12240], ['goes off', 12360],
];
export const FX_SPOTS_10 = [
  ['hit', 12960], ['kill', 13050], ['crit', 13140], ['kill: orderly', 13230], ['kill: pigeon', 13320], ['kill: cavalry', 13440], ['kill: drummer', 13570], ['drummed up', 13680], ['tent stage', 13800], ['closed', 13940], ['a loaf, a bell', 14060],
];
/** What the newest of them leave behind and what their ground does, a page to each faction: [label, world x, event, kind, r]. */
const OWN_FX = [
  ['risen', [['kill: hound', 200, FX.KILL, ENEMY.HOUND], ['kill: ghost', 400, FX.KILL, ENEMY.GHOST]]],
  ['warren', [['kill: mole', 200, FX.KILL, ENEMY.MOLE], ['kill: coat', 380, FX.KILL, ENEMY.COAT], ['a mole comes up', 580, FX.EXPLODE, ENEMY.MOLE, 66], ['a cart sets off', 780, FX.MACHINE, 'cart']]],
  ['clockwork', [['kill: trolley', 200, FX.KILL, ENEMY.TROLLEY], ['kill: musical box', 420, FX.KILL, ENEMY.MUSICBOX], ['a press', 640, FX.MACHINE, 'press']]],
  ['army', [['kill: balloon', 160, FX.KILL, ENEMY.BALLOON], ['kill: ballista', 340, FX.KILL, ENEMY.BALLISTA], ['a boulder', 540, FX.EXPLODE, 'boulder', 64], ['a sandbag', 690, FX.EXPLODE, 'sandbag', 40], ['the basket', 830, FX.EXPLODE, 'basket', 90], ['a sling', 990, FX.JUMP, 'sling']]],
];
/** The labels of each page of the fx scene; the camera shows one screen of the stage per page. */
export const FX_PAGES = [FX_SPOTS, FX_SPOTS_2, FX_SPOTS_3, FX_SPOTS_4, FX_SPOTS_5, FX_SPOTS_6, FX_SPOTS_7, FX_SPOTS_8, FX_SPOTS_9, FX_SPOTS_10, ...OWN_FX.map(([, does]) => does)];
const FX_HERO_X = [300, 1800, 3500, 4450, 5720, 6900, 8500, 10060, 11760, 13460]; // where the view's own hero hovers on each page: the camera follows it

const FX_STAGE = deepFreeze({
  id: 'gallery-fx', name: 'Effects', intro: '', type: 'march', realm: 'barrowfields', faction: 'risen', level: 1, width: 9400, groundY: GROUND,
  platforms: [], zones: [{ x0: 0, x1: 2090, spawners: [{ x: 1680, y: GROUND }, { x: 1900, y: GROUND }], mix: {}, tollSize: 0 }],
  start: { x: 60 }, end: { x: 3690 }, stars: [1, 2, 3], decor: { theme: 'barrowfields', seed: 2 },
});

/** The last three pages are underground, in the works, and outside the castle. */
const UNDER = { roof: 470, faction: 'warren', realm: 'deepwarren' };
const FX_DEN = deepFreeze({ ...FX_STAGE, ...UNDER, id: 'gallery-fx-den', width: 10900, zones: [{ x0: 9400, x1: 10900, spawners: [{ x: 10400, y: GROUND }, { x: 10540, y: GROUND }], mix: {}, tollSize: 0 }], end: undefined, decor: { theme: 'warren', seed: 2, light: 'lamplight' } });
const FX_HALL = deepFreeze({ ...FX_STAGE, faction: 'clockwork', realm: 'foundry', id: 'gallery-fx-hall', width: 12600, zones: [{ x0: 11100, x1: 12600, spawners: [{ x: 12100, y: GROUND }, { x: 12240, y: GROUND }], mix: {}, tollSize: 0 }], end: undefined, decor: { theme: 'foundry', seed: 2, light: 'furnace' } });

const FX_FIELD = deepFreeze({ ...FX_STAGE, faction: 'army', realm: 'siege', id: 'gallery-fx-field', width: 14300, zones: [{ x0: 12800, x1: 14300, spawners: [{ x: 13800, y: GROUND }, { x: 13940, y: GROUND }], mix: {}, tollSize: 0 }], end: undefined, decor: { theme: 'siege', seed: 2, light: 'noon' } });

/** Each page shows one screen of the stage: page 0 the first, page 1 the second, and so on. */
function fxScene(frame, page = 0) {
  const f = frame % FX_PERIOD;
  const own = OWN_FX[page - (FX_PAGES.length - OWN_FX.length)];
  if (own) {
    const [faction, does] = own;
    return viewOf(frame, { ...[FX_STAGE, FX_DEN, FX_HALL, FX_FIELD][OWN_FX.indexOf(own)], id: `gallery-fx-own-${faction}`, width: 1400, zones: [{ x0: 0, x1: 1400, spawners: [], mix: {}, tollSize: 0 }] }, {
      heroes: [hero('h1', CLASS.FLETCHER, 60, 400, { anim: 'glide', aim: 0 })],
      events: f === 1 ? does.map(([, x, type, kind, r]) => ({ type, x, y: type === FX.EXPLODE ? GROUND - 10 : kind === ENEMY.BALLOON ? GROUND - 120 : GROUND, kind, r, element: null })) : [],
    });
  }
  const round = Math.floor(frame / FX_PERIOD);
  const s = f * DT;
  const events = [];
  const y = GROUND;
  const shown = Math.max(0, Math.min(FX_PAGES.length - 1, page | 0));
  // the view's own hero hovers out of the way; the camera follows it to that page's screen of the stage
  const heroes = [hero('h1', CLASS.FLETCHER, FX_HERO_X[shown], 400, { anim: 'glide', aim: 0, hp: 62 })];
  heroes.push(hero('h2', CLASS.WARDEN, 880, y, { aim: 0 }));
  heroes.push(hero('h3', CLASS.FLETCHER, 985, y, { aim: -0.3 }));
  heroes.push(hero('h4', CLASS.REAVER, 1060, y, { aim: -0.2, hp: 60 }));
  heroes.push(hero('h5', CLASS.FLETCHER, 1220, y, { aim: -0.3 }));
  heroes.push(hero('h6', CLASS.FLETCHER, 1380 + Math.min(s, 0.18) * 1200, y, { anim: s < 0.18 ? 'dodge' : 'idle', vx: s < 0.18 ? 1200 : 0, aim: 0, invuln: s < 0.25 }));
  const hop = s < 0.5 ? -Math.sin((s / 0.5) * Math.PI) * 110 : 0;
  heroes.push(hero('h7', CLASS.REAVER, 1520, y + hop, { anim: s < 0.25 ? 'jump' : s < 0.5 ? 'fall' : 'idle', aim: -0.2 }));
  heroes.push(hero('h8', CLASS.FLETCHER, 2230, y, { aim: -0.5, ability: s < 1 ? 'volley' : null }));
  heroes.push(hero('h9', CLASS.REAVER, 2350, y, { aim: -0.4 }));
  heroes.push(hero('h10', CLASS.REAVER, 2860, y, { aim: -0.15, look: { ...LOOKS[CLASS.REAVER], heavy: 'thunderhorn' } }));
  heroes.push(hero('h11', CLASS.REAVER, 3060, y, { aim: 0 }));
  heroes.push(hero('h12', CLASS.FLETCHER, 3420, y, { aim: Math.PI + 0.22, facing: -1, look: { ...LOOKS[CLASS.FLETCHER], heavy: 'ballistabolt' } }));
  heroes.push(hero('h13', CLASS.HEXER, 5840, y, { aim: 0 }));
  heroes.push(hero('h14', CLASS.REAVER, 5920, y - Math.max(0, 1100 * s - 1200 * s * s), { anim: s < 0.46 ? 'jump' : s < 0.92 ? 'fall' : 'idle', aim: 0 }));
  heroes.push(hero('h15', CLASS.REAVER, 6100, y, { aim: 0, look: { ...LOOKS[CLASS.REAVER], heavy: 'smithsbellows' } }));
  const spawners = [
    spawnerOf(1, 1680, 0.6, round % 2 ? 2 : 1, { flash: s }),
    spawnerOf(2, 1900, 0, 2, { dead: f >= 1, flash: 99 }),
    spawnerOf(3, 10400, 0.6, round % 2 ? 2 : 1, { flash: s }),
    spawnerOf(4, 10540, 0, 2, { dead: f >= 1, flash: 99 }),
    spawnerOf(5, 12100, 0.6, round % 2 ? 2 : 1, { flash: s }),
    spawnerOf(6, 12240, 0, 2, { dead: f >= 1, flash: 99 }),
    spawnerOf(7, 13800, 0.6, round % 2 ? 2 : 1, { flash: s }),
    spawnerOf(8, 13940, 0, 2, { dead: f >= 1, flash: 99 }),
  ];
  const gates = [{ id: 1, x: 2090, zone: 0, open: f >= 1 }];
  if (f === 1) {
    events.push({ type: FX.HIT, x: 90, y: y - 40, value: 24, hero: 'h1' });
    events.push({ type: FX.CRIT, x: 170, y: y - 40, value: 71, hero: 'h1' });
    events.push({ type: FX.KILL, x: 250, y, kind: ENEMY.RUSHER });
    events.push({ type: FX.KILL, x: 330, y: y - 60, kind: ENEMY.FLYER });
    events.push({ type: FX.KILL, x: 430, y, kind: ENEMY.BRUTE });
    events.push({ type: FX.EXPLODE, x: 540, y: y - 40, r: 60, element: ELEMENT.FIRE });
    events.push({ type: FX.EXPLODE, x: 690, y: y - 80, r: 120, element: round % 2 ? ELEMENT.FROST : null });
    events.push({ type: FX.DEFLECT, x: 820, y: y - 40, kind: 'bonearrow', hero: 'h2' });
    events.push({ type: FX.HERO_HURT, x: 985, y: y - 28, value: 12, hero: 'h3' });
    events.push({ type: FX.HEAL, x: 1060, y: y - 56, value: 25, hero: 'h4' });
    events.push({ type: FX.PICKUP, x: 1120, y, kind: PICKUP.GOLD, value: 5, hero: 'h1' });
    events.push({ type: FX.PICKUP, x: 1160, y, kind: PICKUP.ITEM, value: 3, hero: 'h1' });
    events.push({ type: round % 2 ? FX.FERVOR_DOWN : FX.FERVOR_UP, x: 1220, y: y - 56, value: 3, hero: 'h5' });
    events.push({ type: FX.DODGE, x: 1380, y, kind: 'dash', hero: 'h6' });
    events.push({ type: FX.JUMP, x: 1520, y, hero: 'h7' });
    events.push({ type: FX.SPAWNER_STAGE, x: 1680, y, value: 2 });
    events.push({ type: FX.KILL, x: 1900, y, kind: 'spawner' });
    events.push({ type: FX.SPAWNER_DEAD, x: 1900, y });
    events.push({ type: FX.GATE_OPEN, x: 2090, y });
    events.push({ type: FX.ABILITY, x: 2230, y: y - 28, kind: 'volley', hero: 'h8' });
    events.push({ type: FX.HEAVY, x: 2350 + 30, y: y - 40, kind: 'firepot', element: ELEMENT.FIRE, hero: 'h9' });
    events.push({ type: FX.SPAWN, x: 2440, y, kind: ENEMY.RUSHER });
    events.push({ type: FX.HEAVY, x: 2860 + 30, y: y - 40, kind: 'thunderhorn', element: null, r: 260, hero: 'h10' });
    events.push({ type: FX.LAND, x: 3060, y, hero: 'h11' });
    events.push({ type: FX.HEAVY, x: 3420 - 30, y: y - 40, kind: 'ballistabolt', element: null, r: 800, hero: 'h12' }); // (1400 in the game; shortened to stay on this page)
    for (const [x, kind, r, element] of [[4080, 'bulwark', 220, null], [4380, 'rally', 200, null], [4680, 'thunderclap', 190, ELEMENT.STORM], [4900, 'pyre', 90, ELEMENT.FIRE]]) events.push({ type: FX.EXPLODE, x, y: y - 30, r, kind, element, hero: 'h1' });
    for (const [x, kind, r] of [[5190, 'tentmallet', 70], [5320, 'anvilonastick', 115], [5470, 'dive', 95], [5630, 'beehive', 120]]) events.push({ type: FX.EXPLODE, x, y: y - 8, r, kind, element: null, hero: 'h1' });
    events.push({ type: FX.DODGE, x: 5700, y, kind: 'blink', hero: 'h13' });
    events.push({ type: FX.JUMP, x: 5920, y, kind: 'updraft', hero: 'h14' });
    events.push({ type: FX.JUMP, x: 6020, y: y - 50, kind: 'stomp', hero: 'h1' });
    events.push({ type: FX.HEAVY, x: 6100 + 30, y: y - 40, kind: 'smithsbellows', element: ELEMENT.FIRE, r: 230, hero: 'h15' });
    events.push({ type: FX.TREASURE, x: 6570, y, value: 4, hero: 'h1' });
    events.push({ type: FX.PICKUP, x: 6700, y, kind: PICKUP.ITEM, value: 4, hero: 'h1' });
    for (const [x, kind, r, element] of [[6830, 'lightning', 80, ELEMENT.STORM], [6960, 'remark', 75, null], [7080, 'ward', 150, null], [7480, 'wheelbarrow', 130, null]]) events.push({ type: FX.EXPLODE, x, y: y - 26, r, kind, element, hero: 'h1' });
    events.push({ type: FX.SNATCH, x: 8120, y, value: 12, hero: 'h1' }, { type: FX.ESCAPE, x: 8240, y, value: 36, hero: 'h1' }, { type: FX.KILL, x: 8370, y, kind: ENEMY.THIEF }, { type: FX.CHEER, x: 8560, y: y - 25, r: 260 }, { type: FX.KILL, x: 8750, y, kind: ENEMY.SUPPORT }, { type: FX.CHEST, x: 8860, y, hero: 'h1' }, { type: FX.PICKUP, x: 9110, y, kind: PICKUP.KEY, value: 0, hero: 'h1' });
    if (shown === 7) { // its own and nobody else's: there is only so much that may be in the air at once
      events.length = 0;
      events.push({ type: FX.HIT, x: 9560, y: y - 40, value: 24, hero: 'h1' }, { type: FX.CRIT, x: 9740, y: y - 40, value: 71, hero: 'h1' }, { type: FX.CHEER, x: 10280, y: y - 25, r: 260 }, { type: FX.SPAWNER_STAGE, x: 10400, y, value: 2 }, { type: FX.KILL, x: 10540, y, kind: 'spawner' }, { type: FX.SPAWNER_DEAD, x: 10540, y });
      for (const [x, kind] of [[9650, ENEMY.RUSHER], [9830, ENEMY.SHOOTER], [9920, ENEMY.FLYER], [10040, ENEMY.BRUTE], [10170, ENEMY.SUPPORT], [10640, ENEMY.THIEF]]) events.push({ type: FX.KILL, x, y: kind === ENEMY.FLYER ? y - 120 : y, kind });
    }
    if (shown === 8) {
      events.length = 0;
      events.push({ type: FX.HIT, x: 11260, y: y - 40, value: 24, hero: 'h1' }, { type: FX.CRIT, x: 11440, y: y - 40, value: 71, hero: 'h1' }, { type: FX.CHEER, x: 11980, y: y - 25, r: 200 }, { type: FX.SPAWNER_STAGE, x: 12100, y, value: 2 }, { type: FX.KILL, x: 12240, y, kind: 'spawner' }, { type: FX.SPAWNER_DEAD, x: 12240, y }, { type: FX.EXPLODE, x: 12360, y: y - 30, r: 120, kind: ENEMY.BURSTER, element: null });
      for (const [x, kind] of [[11350, ENEMY.RUSHER], [11530, ENEMY.SHOOTER], [11620, ENEMY.FLYER], [11740, ENEMY.BRUTE], [11870, ENEMY.SUPPORT]]) events.push({ type: FX.KILL, x, y: kind === ENEMY.FLYER ? y - 120 : y, kind });
    }
    if (shown === 9) {
      events.length = 0;
      events.push({ type: FX.HIT, x: 12960, y: y - 40, value: 24, hero: 'h1' }, { type: FX.CRIT, x: 13140, y: y - 40, value: 71, hero: 'h1' }, { type: FX.CHEER, x: 13680, y: y - 25, r: 200 }, { type: FX.SPAWNER_STAGE, x: 13800, y, value: 2 }, { type: FX.KILL, x: 13940, y, kind: 'spawner' }, { type: FX.SPAWNER_DEAD, x: 13940, y }, { type: FX.EXPLODE, x: 14020, y: y - 10, r: 54, kind: 'loaf', element: null }, { type: FX.EXPLODE, x: 14120, y: y - 34, r: 74, kind: ENEMY.BELLFOUNDER, element: null });
      for (const [x, kind] of [[13050, ENEMY.RUSHER], [13230, ENEMY.SHOOTER], [13320, ENEMY.FLYER], [13440, ENEMY.BRUTE], [13570, ENEMY.SUPPORT]]) events.push({ type: FX.KILL, x, y: kind === ENEMY.FLYER ? y - 120 : y, kind });
    }
    if (shown === 6) events.push({ type: FX.SHRINE, x: 9000, y, kind: 'gale' });
    if (shown === 2) { events.push({ type: FX.BEAT, x: 3500, y, kind: 'toll' }); events.push({ type: FX.TOLL, x: 3500, y }); }
  }
  if (f === 30) events.push({ type: FX.LAND, x: 1520, y, hero: 'h7' });
  const enemies = [
    enemy(1, ENEMY.RUSHER, 2440, y, { state: s < SPAWN ? 'spawn' : 'move', stateT: s }),
    // a shielded elite, hit from behind at the start of every round: the shield is up for one frame, then gone
    enemy(2, ENEMY.RUSHER, 2680, y, { elite: ELITE_MOD.SHIELDED, shield: f < 1, hp: 0.8 }),
  ];
  // the shockwave perk: a landing sends a wave along the ground (700 px/s for half a second)
  const projectiles = s < 0.5 ? [{ id: 1, owner: 'h11', kind: 'wave', x: 3060 + 700 * s, y: y - 22, vx: 700, vy: 0, size: 22, element: null }] : [];
  heroes.push(hero('h16', CLASS.REAVER, 7280, y, { aim: 0 }));
  for (let i = 0; i < 5; i++) { const a = 5 * s + (i * Math.PI) / 4; projectiles.push({ id: 60 + i, owner: 'h16', kind: 'orbitgold', x: 7280 + Math.cos(a) * 72, y: y - 28 + Math.sin(a) * 54, vx: 0, vy: 0, size: 9, element: null }); }
  enemies.push(enemy(3, ENEMY.SUPPORT, 8560, y, { state: s < 0.4 ? 'attack' : 'move', stateT: s }), enemy(4, ENEMY.THIEF, 8130, y, { bag: 0.4, facing: 1 }), enemy(5, ENEMY.RUSHER, 8620, y, { cheered: true }));
  const pickups = [{ id: 9, kind: PICKUP.ITEM, x: 6570, y: y - 6, amount: 0, rarity: 4, ttl: 90 }];
  const areas = [{ id: 5, kind: 'pool', x: 5630, y, r: 130, ttl: Math.max(0.01, 5 - s), element: null }];
  return viewOf(frame, [FX_DEN, FX_HALL, FX_FIELD][shown - 7] || FX_STAGE, {
    areas, pickups, heroes, enemies, spawners, gates, events, projectiles, chests: [{ id: 1, x: 8860, y, open: true }], shrines: [{ id: 5, x: 9000, y, gives: 'gale', used: true }],
    hud: hudOf({ hp: 62, fervorStep: round % 2 ? 2 : 3, tollIn: null, gold: 5 * round, kills: round * 3, time: frame * DT }, { spawnersLeft: 1, spawnersTotal: 2, gateOpen: f >= 1 }),
  });
}

// ---- sparse: views the renderer has to survive --------------------------------------------------------------------

/** One view with something wrong in every list: wrong types, impossible numbers, things nobody has drawn yet. */
function nonsense(frame) {
  const mission = {
    width: 1280, groundY: 600, end: {}, decor: null,
    platforms: [null, {}, { x: 100, y: 400 }, { x: 300, y: 300, w: -5, h: NaN, oneWay: 'maybe' }],
    zones: [null, {}, { spawners: [null, {}] }],
  };
  return viewOf(frame, mission, {
    heroes: [
      hero('h1', 'bard', 400, 600, { anim: 'moonwalk', aim: NaN, facing: 0, look: null, hp: NaN, maxHp: 0, charge: 7, ability: 'kazoo' }),
      hero('h2', undefined, NaN, Infinity, { anim: null }),
    ],
    enemies: [
      enemy('seven', 'wobbler', 500, 600, { state: 'pondering', elite: 'sparkly', facing: 0, hp: -3, flash: 'never', stateT: null, scale: 'big', shield: 'up', champion: 1 }),
      enemy(NaN, ENEMY.BRUTE, 600, 600, { stateT: 'soon', burn: 9, frost: -2, shock: NaN, blight: '1', scale: 1e9, champion: true, aim: 'up' }),
      enemy(3, ENEMY.FLYER, Infinity, NaN, {}),
      enemy(4, ENEMY.SHOOTER, 700, 600, { state: 'windup', aim: NaN, scale: -2, shield: true, elite: ELITE_MOD.SHIELDED }),
      enemy(5, ENEMY.SHOOTER, 740, 600, { state: 'attack', aim: Infinity, scale: 0, champion: true }),
      enemy(6, ENEMY.PILE, 780, 600, { scale: NaN, shield: true, champion: true, elite: ELITE_MOD.SHIELDED }),
      enemy({}, ENEMY.RUSHER, 820, 600, { scale: 0.0001, aim: 99999 }),
    ],
    spawners: [{ id: 'grave', x: 800, y: 600, stage: 9, hp: 12, flash: -1 }, { id: 2, x: 950, y: 600, stage: -1, hp: NaN, dead: 'yes' }],
    gates: [{ id: 'g', x: 1100, open: 1 }, { x: NaN, open: false }],
    shots: [{ id: 1, kind: 99, x: 300, y: 300, vx: 0, vy: 0 }, { id: 2, kind: null, x: 320, y: 300, vx: NaN, vy: NaN, deflected: 'no' }],
    projectiles: [
      { id: 1, kind: 'trebuchet', x: 340, y: 300, vx: 10, vy: 0, size: -4, element: 'cheese' }, { id: 2, x: 360, y: 300 },
      { id: 3, kind: 'constructor', x: 380, y: 300, vx: 0, vy: 0 }, { id: 4, kind: 'wave', x: 400, y: 300, vx: NaN, size: 1e9 },
      { id: 5, kind: 'toString', x: 420, y: 300, vx: -5, vy: 0, size: NaN },
    ],
    pickups: [
      { id: 1, kind: 'crown', x: 420, y: 594, amount: 'many', rarity: 17, ttl: -1 },
      { id: 2, kind: PICKUP.ITEM, x: 460, y: 594, rarity: -3, ttl: NaN },
    ],
    areas: [
      { id: 1, kind: 'vortex', x: 700, y: 560, r: 60, ttl: 1 },
      { id: 2, kind: 'pool', x: 760, y: 600, r: -20, ttl: NaN, element: 'jam' },
      { id: 3, kind: 'telegraph', x: 820, y: 560, r: NaN, ttl: 'soon' },
      { id: 4, kind: 'whirl', x: 900, y: 570 },
      { id: 5, kind: 'volley', x: 1000, y: 600, r: 1e9 },
      { id: 6, kind: 'hazard', x: 1100, y: 600, r: NaN, ttl: 'soon', element: 'jam' },
      { id: 7, kind: 'hazard', x: 1150, y: NaN, r: 1e9 },
    ],
    events: [
      { type: 'confetti' }, { type: FX.HIT }, { type: FX.CRIT, x: 'left', y: null, value: 'lots' },
      { type: FX.KILL, x: 500, y: 600, kind: 'wobbler' }, { type: FX.EXPLODE, x: 500, y: 500, r: -50, element: 'jam' },
      { type: FX.EXPLODE, x: 600, y: 500, r: 1e9 }, { type: FX.DODGE, hero: 'ghost' },
      { type: FX.FERVOR_UP }, { type: FX.FERVOR_DOWN, hero: 12 }, { type: FX.TOLL }, { type: FX.GATE_OPEN },
      { type: FX.MISSION_END, kind: 'draw' }, { type: FX.PICKUP, kind: 'crown', value: {} }, { type: FX.HEAL, value: -5 },
      { type: FX.HERO_HURT, value: NaN }, { type: FX.BEAT, kind: 'interval' }, { type: FX.SPAWNER_DEAD }, { type: FX.ABILITY, kind: 'kazoo' },
      { type: FX.HEAVY, kind: 'ballistabolt', hero: 'h1', r: 'far' }, { type: FX.HEAVY, kind: 'thunderhorn', hero: 'h1', r: -1e9 },
      { type: FX.HEAVY, kind: 'constructor', hero: 'h2', r: NaN }, { type: FX.HEAVY, kind: 7, hero: 'nobody' },
    ],
    hud: {
      level: 'six', hp: 'plenty', maxHp: null, fervorStep: 12, fervorFill: -1, ability: 4, gold: -50, xp: 'some', kills: NaN, heavyCharges: 99,
      heavyMax: 99, heavyLeft: 'lots', secondWinds: -2, beat: 'jazz', tollIn: 'later', state: 'paused', time: -4,
      objective: { zone: 'last', zones: 1e9, lock: 'riddle', spawnersLeft: 9, spawnersTotal: 2, timeLeft: 'soon', target: 'wobbler', targetHp: 7 },
    },
  });
}

const SPARSE = [
  () => null,
  () => undefined,
  () => ({}),
  () => ({
    t: 0, me: 'nobody', heroes: null, enemies: 'lots', spawners: 3, gates: {}, shots: null, projectiles: undefined, pickups: false,
    areas: 0, events: 'none', hud: null, mission: null,
  }),
  () => ({
    mission: {}, heroes: [{}], enemies: [{}], spawners: [{}], gates: [{}], shots: [{}], projectiles: [{}], pickups: [{}], areas: [{}],
    events: [{}], hud: {},
  }),
  () => ({
    mission: { width: 400 }, me: 1, heroes: [null, 7, 'x', { id: 1 }], enemies: [null, undefined, 5, []], spawners: [null], gates: [null],
    shots: [null], projectiles: [null], pickups: [null], areas: [null], events: [null, 3, 'boom'], hud: { objective: null },
  }),
  nonsense,
  (f) => viewOf(f, ARENA, {
    heroes: [hero('h1', CLASS.FLETCHER, 331, 600)],
    hud: hudOf({ tollIn: 0, hp: 0 }, { lock: 'slay', target: 'pile', targetHp: null }),
  }),
  (f) => viewOf(f, ARENA, {
    me: 'h9', heroes: [hero('h1', CLASS.REAVER, 331, 600, { down: true, anim: 'down' })],
    hud: hudOf({ state: MISSION_STATE.FAILED }, { lock: 'holdout', timeLeft: null }),
  }),
  (f) => viewOf(f, { ...ARENA, faction: 'constructor', zones: [{ lock: { type: 'slay', name: 42 } }, null] }, { // a slay target nobody has a name for
    heroes: [hero('h1', 'toString', 331, 600, { look: { primary: 'hasOwnProperty', heavy: '__proto__' } })],
    enemies: [enemy(1, ENEMY.FLYER, 5000, 300, { champion: true, scale: 1.4 }), enemy(2, ENEMY.RUSHER, -4000, 600, { champion: true })],
    hud: hudOf({ level: -3 }, { zone: -7, zones: 2.5, lock: 'slay', target: 'valueOf', targetHp: 0.5 }),
  }),
  (f) => viewOf(f, { ...ARENA, zones: 'many' }, {
    heroes: [hero('h1', CLASS.WARDEN, 331, 600, { look: { primary: 99, heavy: {} } })],
    hud: hudOf({ level: Infinity }, { zone: 5, zones: 40, lock: 'slay', target: ENEMY.SHOOTER, targetHp: null }),
  }),
  (f) => deepFreeze(crowd(f + 40)), // a frozen view: the renderer may not write to what it is given
];
function sparse(frame) { return SPARSE[frame % SPARSE.length](frame); }

// ---- close-ups ----------------------------------------------------------------------------------------------------

const E = (type, more, id = 1) => enemy(id, type, 0, 0, more);
const one = (e) => ({ enemies: [e], cx: e.x }); // cx: the gallery keeps this world x in the middle of the cell
const H = (classId, more) => ({ heroes: [hero('h1', classId, 0, 0, more)], me: 'h1' });
const others = (classId, more) => ({ heroes: [hero('h2', classId, 0, 0, more)], me: 'h1' });
const proj = (kind, element, more) => ({ projectiles: [{ id: 1, owner: 'h1', kind, x: 0, y: -24, vx: 600, vy: 0, size: 8, element: element || null, ...more }] });
const pick = (kind, more) => ({ pickups: [{ id: 3, kind, x: 0, y: -6, amount: 1, rarity: 0, ttl: 30, ...more }] });
const walk = (t, v) => ({ x: ((t * v) % 46) - 23, vx: -v }); // paces on the spot so the run cycle plays
const PAIRS = Object.values(ELITE_MOD).flatMap((one, i, all) => all.slice(i + 1).map((two) => [one, two]));

const shrineCell = (gives, used = false) => ({ label: `shrine: ${gives}${used ? ', used' : ''}`, zoom: 1.7, make: () => ({ shrines: [{ id: 5, x: 0, y: 0, gives, used }] }) });

/** A mission of the Warren-folk's, as far as a cell needs one, and one of them in it. */
const BURROW = Object.freeze({ groundY: 0, faction: 'warren', decor: Object.freeze({ theme: 'warren' }) });
const folk = (type, more, id = 1) => ({ ...one(E(type, more, id)), mission: BURROW });
/** The same for the Clockwork Host. */
const WORKS = Object.freeze({ groundY: 0, faction: 'clockwork', decor: Object.freeze({ theme: 'foundry' }) });
const host = (type, more, id = 1) => ({ ...one(E(type, more, id)), mission: WORKS });
/** And the Standing Army, outside. */
const FIELD = Object.freeze({ groundY: 0, faction: 'army', decor: Object.freeze({ theme: 'siege' }) });
const man = (type, more, id = 1) => ({ ...one(E(type, more, id)), mission: FIELD });

const ANIMS = ['idle', 'run', 'jump', 'fall', 'dodge', 'slide', 'slam', 'glide', 'down'];
const heroRow = (classId, zoom) => ANIMS.map((anim) => ({
  label: `${classId}: ${anim}`, zoom, dx: anim === 'down' ? 16 : -20,
  make: (t) => H(classId, {
    anim, animT: t, down: anim === 'down', firing: anim === 'run',
    vx: anim === 'run' || anim === 'dodge' || anim === 'slide' ? 330 : 0,
    aim: anim === 'slam' ? 0.9 : anim === 'jump' ? -0.5 : -0.2,
  }),
}));

/**
 * Pages of labelled cells. A cell's `make(t)` returns a partial ViewState placed around (0, 0), which the gallery
 * draws at `zoom` with (0, 0) on the cell's ground line. `w` is the cell's width in units (default 1), `lift` raises
 * its ground line, and `gate` (0..1) asks the gallery to draw a gate that far open.
 */
export const CLOSEUPS = [
  {
    title: 'Enemies: every type, every state',
    rows: [
      [
        { label: 'rusher', zoom: 2, make: (t) => one(E(ENEMY.RUSHER, walk(t, 150))) },
        { label: 'rusher, second variant', zoom: 2, make: (t) => one(E(ENEMY.RUSHER, walk(t, 150), 3)) },
        { label: 'shooter', zoom: 2, make: (t) => one(E(ENEMY.SHOOTER, walk(t, 100))) },
        { label: 'flyer', zoom: 2, lift: 46, make: () => one(E(ENEMY.FLYER, { vx: -90 })) },
        { label: 'burster', zoom: 2, make: (t) => one(E(ENEMY.BURSTER, walk(t, 210))) },
        { label: 'pile (rattles before it rises)', zoom: 2, make: (t) => one(E(ENEMY.PILE, { stateT: t % 2.5 })) },
        { label: 'brute', zoom: 0.92, w: 2, dx: 44, make: (t) => one(E(ENEMY.BRUTE, { x: ((t * 70) % 100) - 50, vx: -70, hp: 0.63 })) },
      ],
      [
        { label: 'spawn: rising', zoom: 2, make: (t) => one(E(ENEMY.RUSHER, { state: 'spawn', stateT: (t * 0.5) % 0.75 })) },
        { label: 'rusher: windup', zoom: 2, make: () => one(E(ENEMY.RUSHER, { state: 'windup', stateT: 0.1 })) },
        { label: 'rusher: attack', zoom: 2, make: (t) => one(E(ENEMY.RUSHER, { state: 'attack', stateT: (t % 0.4) * 0.5 })) },
        { label: 'rusher: stun', zoom: 2, make: () => one(E(ENEMY.RUSHER, { state: 'stun', stateT: 0.3 })) },
        { label: 'shooter: windup (tell)', zoom: 2, make: (t) => one(E(ENEMY.SHOOTER, { state: 'windup', stateT: 0.05 + (t % 0.4) })) },
        { label: 'shooter: attack', zoom: 2, make: () => one(E(ENEMY.SHOOTER, { state: 'attack', stateT: 0.05 })) },
        { label: 'flyer: attack (dive)', zoom: 2, lift: 46, make: () => one(E(ENEMY.FLYER, { state: 'attack', stateT: 0.2 })) },
        { label: 'burster: fuse', zoom: 2, make: (t) => ({ enemies: [E(ENEMY.BURSTER, { state: 'fuse', stateT: t % 0.5 })] }) },
      ],
      [
        { label: 'brute: windup (tell)', zoom: 0.9, w: 2, dx: 10, make: (t) => one(E(ENEMY.BRUTE, { state: 'windup', stateT: t % 0.8, hp: 0.63 })) },
        { label: 'brute: charge', zoom: 0.9, w: 2, dx: 60, make: (t) => one(E(ENEMY.BRUTE, { x: -((t * 240) % 120), vx: -520, state: 'charge', stateT: t % 0.9, hp: 0.63 })) },
        { label: 'brute: attack', zoom: 0.9, w: 2, dx: 56, make: (t) => one(E(ENEMY.BRUTE, { state: 'attack', stateT: t % 0.5, hp: 0.63 })) },
        { label: 'brute: stun', zoom: 0.9, w: 2, dx: 56, make: () => one(E(ENEMY.BRUTE, { state: 'stun', stateT: 0.3, hp: 0.4 })) },
      ],
    ],
  },
  {
    title: 'Elites and status effects',
    rows: [
      [
        ...[ELITE_MOD.SHIELDED, ELITE_MOD.MOLTEN, ELITE_MOD.SPLITTING, ELITE_MOD.HASTED, ELITE_MOD.LEECHING].map((mod, i) => (
          { label: `elite: ${mod}`, zoom: 1.8, dx: 8, make: (t) => one(E(ENEMY.RUSHER, { ...walk(t, 150), elite: mod, shield: mod === ELITE_MOD.SHIELDED, hp: 0.9 - i * 0.15 }, i === 2 ? 3 : 1)) })),
        { label: 'elite shooter', zoom: 1.8, dx: 8, make: () => one(E(ENEMY.SHOOTER, { elite: ELITE_MOD.LEECHING, hp: 0.5 })) },
        { label: 'elite flyer', zoom: 1.8, dx: 8, lift: 46, make: () => one(E(ENEMY.FLYER, { elite: ELITE_MOD.HASTED, hp: 0.8, vx: -90 })) },
        { label: 'elite burster', zoom: 1.8, dx: 8, make: (t) => one(E(ENEMY.BURSTER, { ...walk(t, 210), elite: ELITE_MOD.MOLTEN, hp: 0.7 })) },
      ],
      [
        { label: 'burn', zoom: 2, make: (t) => one(E(ENEMY.RUSHER, { ...walk(t, 150), burn: 1 })) },
        { label: 'frost (chilled)', zoom: 2, make: (t) => one(E(ENEMY.RUSHER, { ...walk(t, 80), frost: 0.7 })) },
        { label: 'frozen', zoom: 2, make: () => one(E(ENEMY.RUSHER, { state: 'frozen', frost: 1 }, 3)) },
        { label: 'shock', zoom: 2, make: (t) => one(E(ENEMY.RUSHER, { ...walk(t, 150), shock: 1 })) },
        { label: 'blight', zoom: 2, make: (t) => one(E(ENEMY.RUSHER, { ...walk(t, 150), blight: 1 })) },
        { label: 'full of darts', zoom: 2, make: (t) => one(E(ENEMY.RUSHER, { ...walk(t, 150), barbs: 0.67 })) },
        { label: 'hit flash', zoom: 2, make: (t) => one(E(ENEMY.RUSHER, { ...walk(t, 150), flash: (t % 0.3) < 0.15 ? 0.02 : 0.5 })) },
        { label: 'burning shooter', zoom: 2, make: () => one(E(ENEMY.SHOOTER, { burn: 0.5 })) },
        { label: 'shocked flyer', zoom: 2, lift: 46, make: () => one(E(ENEMY.FLYER, { shock: 1, vx: -90 })) },
      ],
      [
        { label: 'elite brute: shielded', zoom: 0.86, w: 2, dx: 40, make: (t) => one(E(ENEMY.BRUTE, { x: ((t * 70) % 100) - 50, vx: -70, elite: ELITE_MOD.SHIELDED, shield: true, hp: 0.8 })) },
        { label: 'brute: frozen', zoom: 0.9, w: 2, dx: 40, make: () => one(E(ENEMY.BRUTE, { state: 'frozen', frost: 1, hp: 0.5 })) },
        { label: 'brute: burning and blighted', zoom: 0.9, w: 2, dx: 40, make: () => one(E(ENEMY.BRUTE, { burn: 1, blight: 1, hp: 0.3 })) },
        { label: 'brute: spawn', zoom: 0.95, w: 2, dx: 40, make: (t) => one(E(ENEMY.BRUTE, { state: 'spawn', stateT: (t * 0.5) % 0.75, hp: 1 })) },
      ],
    ],
  },
  {
    title: 'Heroes: every pose',
    rows: [
      heroRow(CLASS.FLETCHER, 1.05),
      heroRow(CLASS.REAVER, 1.05),
      [
        { label: 'hexer: idle', zoom: 1.1, dx: -20, make: () => H(CLASS.HEXER, { aim: -0.3 }) },
        { label: 'hexer: run, firing', zoom: 1.1, dx: -20, make: (t) => H(CLASS.HEXER, { anim: 'run', animT: t, vx: 330, aim: 0.2, firing: true }) },
        { label: 'warden: idle', zoom: 1.1, dx: -20, make: () => H(CLASS.WARDEN, { aim: -0.2 }) },
        { label: 'warden: run, firing', zoom: 1.1, dx: -20, make: (t) => H(CLASS.WARDEN, { anim: 'run', animT: t, vx: 330, aim: 0, firing: true }) },
        { label: 'immune', zoom: 1.1, dx: -20, make: () => H(CLASS.FLETCHER, { invuln: true, aim: -0.4 }) },
        { label: 'charging a shot', zoom: 1.1, dx: -20, make: (t) => H(CLASS.FLETCHER, { charge: Math.min(1, (t % 1.6) / 1.2), aim: -0.5 }) },
        { label: 'ability: whirl', zoom: 1.1, dx: 0, make: () => ({ ...H(CLASS.REAVER, { ability: 'whirl' }), areas: [{ id: 1, kind: 'whirl', x: 0, y: -28, r: 60, ttl: 2, element: null }] }) },
        { label: 'ally: aiming left, hurt', zoom: 1.1, dx: 20, make: () => others(CLASS.FLETCHER, { aim: Math.PI + 0.5, facing: -1, hp: 35 }) },
        { label: 'ally: down (hold F)', zoom: 1.1, dx: 16, make: (t) => others(CLASS.WARDEN, { anim: 'down', down: true, animT: 1 + t, hp: 0 }) },
      ],
      [
        { label: 'longbow, half drawn', zoom: 1.1, dx: -20, make: () => H(CLASS.FLETCHER, { look: { ...LOOKS[CLASS.FLETCHER], primary: 'longbow' }, charge: 0.55, aim: -0.3 }) },
        { label: 'clatterbow', zoom: 1.1, dx: -20, make: () => H(CLASS.FLETCHER, { look: { ...LOOKS[CLASS.FLETCHER], primary: 'clatterbow' }, aim: -0.1 }) },
        { label: 'greataxe', zoom: 1.1, dx: -20, make: () => H(CLASS.REAVER, { look: { ...LOOKS[CLASS.REAVER], primary: 'greataxe' }, aim: -0.2 }) },
        { label: 'reaver: chopping', zoom: 1.1, dx: -20, make: () => H(CLASS.REAVER, { firing: true, aim: -0.3 }) },
        { label: 'reaver: with a hammer', zoom: 1.1, dx: -20, make: () => H(CLASS.REAVER, { look: { ...LOOKS[CLASS.REAVER], primary: 'tentmallet' }, aim: -0.3 }) },
        { label: 'aim: straight up', zoom: 1.1, dx: -10, make: () => H(CLASS.FLETCHER, { aim: -Math.PI / 2 + 0.2 }) },
        { label: 'aim: down, falling', zoom: 1.1, dx: -16, lift: 30, make: (t) => H(CLASS.FLETCHER, { anim: 'fall', animT: t, aim: 1.1 }) },
        { label: 'running backwards', zoom: 1.1, dx: -20, make: (t) => H(CLASS.FLETCHER, { anim: 'run', animT: t, vx: -330, facing: -1, aim: -0.2, firing: true }) },
        { label: 'hexer: glide', zoom: 1.1, dx: -10, lift: 20, make: (t) => H(CLASS.HEXER, { anim: 'glide', animT: t, aim: 0.5 }) },
        { label: 'warden: slam', zoom: 1.1, dx: -16, lift: 26, make: (t) => H(CLASS.WARDEN, { anim: 'slam', animT: t, aim: 0.8 }) },
      ],
      [[CLASS.REAVER, 'greataxe'], [CLASS.FLETCHER, 'breadknives'], [CLASS.FLETCHER, 'toastingfork'], [CLASS.HEXER, 'unabridged'], [CLASS.HEXER, 'overduebook'], [CLASS.WARDEN, 'boathook']].map(([classId, primary]) => (
        { label: `${primary}, swung`, zoom: 1.1, dx: -20, make: () => H(classId, { look: { ...LOOKS[classId], primary }, firing: true, aim: -0.1 }) })),
    ],
  },
  {
    title: 'Pickups, projectiles and shots',
    rows: [
      [
        { label: 'gold', zoom: 2.4, make: () => pick(PICKUP.GOLD) },
        { label: 'gold: more', zoom: 2.4, make: () => pick(PICKUP.GOLD, { amount: 8 }) },
        { label: 'gold: lots', zoom: 2.4, make: () => pick(PICKUP.GOLD, { amount: 40 }) },
        { label: 'food', zoom: 2.4, make: () => pick(PICKUP.FOOD) },
        { label: 'heavy charge', zoom: 2.4, make: () => pick(PICKUP.CHARGE) },
        { label: 'healing mote', zoom: 2.4, make: () => pick(PICKUP.MOTE) },
        { label: 'about to vanish', zoom: 2.4, make: () => pick(PICKUP.GOLD, { ttl: 1.5, amount: 8 }) },
      ],
      ['common', 'fine', 'rare', 'epic', 'legendary'].map((name, r) => ({ label: `item: ${name}`, zoom: 1.5, make: () => pick(PICKUP.ITEM, { rarity: r }) })),
      [
        { label: 'shortbow', zoom: 2, dx: 24, make: () => proj('shortbow') },
        { label: 'fire', zoom: 2, dx: 24, make: () => proj('shortbow', ELEMENT.FIRE) },
        { label: 'frost', zoom: 2, dx: 24, make: () => proj('shortbow', ELEMENT.FROST) },
        { label: 'storm', zoom: 2, dx: 24, make: () => proj('shortbow', ELEMENT.STORM) },
        { label: 'blight', zoom: 2, dx: 24, make: () => proj('shortbow', ELEMENT.BLIGHT) },
        { label: 'radiant', zoom: 2, dx: 24, make: () => proj('shortbow', ELEMENT.RADIANT) },
        { label: 'clatterbow', zoom: 2, dx: 24, make: () => proj('clatterbow') },
        { label: 'javelin', zoom: 2, dx: 24, make: () => proj('javelin') },
        { label: 'ballistabolt', zoom: 2, dx: 24, make: () => proj('ballistabolt') },
      ],
      [
        { label: 'handaxe (spins)', zoom: 2, dx: 24, make: () => proj('handaxe', null, { size: 9 }) },
        { label: 'greataxe', zoom: 2, dx: 24, make: () => proj('greataxe', null, { size: 16 }) },
        { label: 'firepot', zoom: 2, dx: 24, make: () => proj('firepot', ELEMENT.FIRE, { size: 9 }) },
        { label: 'powderkeg', zoom: 2, dx: 24, make: () => proj('powderkeg', null, { vx: 0 }) },
      ],
      [
        { label: 'tentmallet', zoom: 2, dx: 24, make: () => proj('tentmallet', null, { size: 10 }) },
        { label: 'anvilonastick', zoom: 2, dx: 24, make: () => proj('anvilonastick', null, { size: 15 }) },
        { label: 'jarofjanuary', zoom: 2, dx: 24, make: () => proj('jarofjanuary', ELEMENT.FROST, { size: 9 }) },
        { label: 'beehive', zoom: 2, dx: 24, make: () => proj('beehive', null, { vx: 0 }) },
        { label: 'wand', zoom: 2, dx: 24, make: () => proj('wand', ELEMENT.FROST) },
        { label: 'hostile: bone arrow', zoom: 2, dx: 24, make: () => ({ shots: [{ id: 1, kind: 'bonearrow', x: 0, y: -24, vx: -380, vy: 0, deflected: false }] }) },
        { label: 'hostile, deflected', zoom: 2, dx: 24, make: () => ({ shots: [{ id: 1, kind: 'bonearrow', x: 0, y: -24, vx: 532, vy: 0, deflected: true }] }) },
        { label: 'falling (volley)', zoom: 2, dx: 24, make: () => proj('volley', null, { vx: 180, vy: 1500, y: -30 }) },
        { label: 'shockwave (perk)', zoom: 2, dx: 4, make: () => proj('wave', null, { y: -22, vx: 700, size: 22 }) },
      ],
    ],
  },
  {
    title: 'Spawners, gates and areas',
    rows: [
      [
        { label: 'grave: stage 0', zoom: 1.25, make: (t) => ({ spawners: [spawnerOf(1, 0, 0.9, 0, { y: 0, flash: (t % 1) })] }) },
        { label: 'grave: stage 1', zoom: 1.25, make: () => ({ spawners: [spawnerOf(2, 0, 0.5, 1, { y: 0 })] }) },
        { label: 'grave: stage 2', zoom: 1.25, make: () => ({ spawners: [spawnerOf(3, 0, 0.2, 2, { y: 0 })] }) },
        { label: 'grave: closed', zoom: 1.25, make: () => ({ spawners: [spawnerOf(4, 0, 0, 2, { y: 0, dead: true })] }) },
        { label: 'grave on a ledge', zoom: 1.25, lift: 30, ledge: 150, make: () => ({ mission: { groundY: 999, decor: { theme: 'barrowfields' } }, spawners: [spawnerOf(6, 0, 0.7, 0, { y: 0 })] }) },
      ],
      [
        { label: 'gate: shut, with its ward', zoom: 0.5, gate: 0, make: () => ({}) },
        { label: 'gate: opening', zoom: 0.5, gate: 0.5, make: () => ({}) },
        { label: 'gate: open', zoom: 0.5, gate: 1, make: () => ({}) },
        { label: 'pool: fire (the heroes\' own)', zoom: 1.2, w: 1.5, make: () => ({ areas: [{ id: 1, kind: 'pool', x: 0, y: 0, r: 80, ttl: 3, element: ELEMENT.FIRE }] }) },
        { label: 'hazard: a molten elite\'s fire', zoom: 1.2, w: 1.5, make: (t) => ({ areas: [-1, 0, 1].map((i) => ({ id: 10 + i, kind: 'hazard', x: i * 74, y: 0, r: 34, ttl: i < 0 ? 0.45 * (1 - (t % 1)) : 2, element: ELEMENT.FIRE })) }) },
        { label: 'telegraph: a blast is coming', zoom: 1, w: 1.5, make: (t) => ({ areas: [{ id: 4, kind: 'telegraph', x: 0, y: -60, r: 64, ttl: 1 - (t % 1), element: null }] }) },
      ],
      [
        { label: 'standing in a hazard', zoom: 1.2, w: 1.3, dx: -10, make: () => ({ ...H(CLASS.FLETCHER, { aim: -0.2 }), areas: [{ id: 21, kind: 'hazard', x: 4, y: 0, r: 34, ttl: 2, element: ELEMENT.FIRE }] }) },
        { label: 'volley: target zone', zoom: 0.5, w: 1.6, make: () => ({ areas: [{ id: 5, kind: 'volley', x: 0, y: 0, r: 300, ttl: 1, element: null }] }) },
        { label: 'whirl', zoom: 1, w: 1.5, make: () => ({ ...H(CLASS.REAVER, { ability: 'whirl' }), areas: [{ id: 6, kind: 'whirl', x: 0, y: -28, r: 95, ttl: 2, element: null }] }) },
        { label: 'pool: a line of fire', zoom: 0.8, w: 1.8, make: () => ({ areas: [-144, -72, 0, 72, 144].map((x, i) => ({ id: 20 + i, kind: 'pool', x, y: 0, r: 45, ttl: 3, element: ELEMENT.FIRE, by: 'kippersmoker' })) }) },
        { label: 'pool: frost', zoom: 1.2, w: 1.3, make: () => ({ areas: [{ id: 2, kind: 'pool', x: 0, y: 0, r: 80, ttl: 3, element: ELEMENT.FROST }] }) },
        { label: 'pool: blight', zoom: 1.2, w: 1.3, make: () => ({ areas: [{ id: 3, kind: 'pool', x: 0, y: 0, r: 80, ttl: 3, element: ELEMENT.BLIGHT }] }) },
        { label: 'pool: storm', zoom: 1.2, w: 1.3, make: () => ({ areas: [{ id: 7, kind: 'pool', x: 0, y: 0, r: 80, ttl: 3, element: ELEMENT.STORM }] }) },
        { label: 'pool: bees', zoom: 1.2, w: 1.3, make: () => ({ areas: [{ id: 9, kind: 'pool', x: 0, y: 0, r: 100, ttl: 3, element: null }] }) },
        { label: 'pool: radiant', zoom: 1.2, w: 1.3, make: () => ({ areas: [{ id: 8, kind: 'pool', x: 0, y: 0, r: 80, ttl: 3, element: ELEMENT.RADIANT }] }) },
      ],
    ],
  },
  {
    title: 'The Hexer at work',
    rows: [
      ['hazelwand', 'weathervane', 'chapelcenser'].flatMap((primary) => [
        { label: `${primary}: at rest`, zoom: 1.1, dx: -20, make: () => H(CLASS.HEXER, { look: { ...LOOKS[CLASS.HEXER], primary }, aim: 0 }) },
        { label: 'casting', zoom: 1.1, dx: -20, make: (t) => H(CLASS.HEXER, { look: { ...LOOKS[CLASS.HEXER], primary }, aim: -0.3, firing: true }) },
      ]),
      [ELEMENT.FIRE, ELEMENT.FROST, ELEMENT.STORM, ELEMENT.BLIGHT, ELEMENT.RADIANT].map((el) => ({ label: `bolts: ${el}`, zoom: 1.8, dx: 10, make: () => ({ projectiles: [...proj('hazelwand', el, { size: 7, y: -44 }).projectiles, ...proj('weathervane', el, { id: 2, size: 12, y: -14 }).projectiles] }) })),
      [ELEMENT.FIRE, ELEMENT.FROST, ELEMENT.RADIANT].flatMap((el) => [{ label: `smoke: ${el}`, zoom: 1.1, w: 1.5, make: (t) => ({ projectiles: [0, 1, 2].flatMap((i) => proj('kippersmoker', el, { id: i + 1, x: -80 + i * 70, y: -40, size: 16 + i * 24 }).projectiles) }) }]),
      [ELEMENT.RADIANT, ELEMENT.FIRE, ELEMENT.FROST, ELEMENT.STORM, ELEMENT.BLIGHT].map((el, i) => ({ label: `a shaft of light: ${el}`, zoom: 0.55, make: () => ({ areas: [{ id: 30 + i, kind: 'pool', x: 0, y: 0, r: 50, ttl: 2, element: el, by: 'chapelcenser', high: 280 }] }) })),
      [ELEMENT.FIRE, ELEMENT.FROST, ELEMENT.STORM, ELEMENT.BLIGHT, ELEMENT.RADIANT].map((el) => ({ label: `Cataclysm: ${el}`, zoom: 0.9, make: () => proj('cataclysm', el, { vx: 200, vy: 1300, y: -14 }) })),
    ],
  },
  {
    title: 'The Warden at work',
    rows: [
      ['javelin', 'wardarts', 'harpoon'].flatMap((primary) => [
        { label: `${primary}: shield up`, zoom: 1.1, dx: -20, make: () => H(CLASS.WARDEN, { look: { ...LOOKS[CLASS.WARDEN], primary }, aim: 0, shield: true }) },
        { label: 'throwing', zoom: 1.1, dx: -20, make: (t) => H(CLASS.WARDEN, { look: { ...LOOKS[CLASS.WARDEN], primary }, aim: -0.3, firing: true }) },
      ]),
      [['shield: 50 up', -50], ['level', 0], ['50 down', 50]].map(([label, deg]) => ({ label, zoom: 1.3, dx: -14, make: () => H(CLASS.WARDEN, { aim: (deg * Math.PI) / 180, shield: true }) })),
      ['javelin', 'churchrailing', 'wardarts', 'taverndarts', 'harpoon', 'boathook'].map((kind) => ({ label: kind, zoom: 2, dx: 24, make: () => proj(kind) })),
      [
        // one banner in both: the renderer knows its age by how much longer it had when first seen
        ...[['Bulwark: on its way down', 8], ['Bulwark: standing', 5]].map(([label, ttl]) => ({ label, zoom: 0.8, w: 1.6, make: () => ({ ...H(CLASS.WARDEN, { ability: 'bulwark', shield: true }), areas: [{ id: 1, kind: 'banner', x: 70, y: 0, r: 200, ttl, element: null }] }) })),
      ],
    ],
  },
  {
    title: 'Things that are not quite weapons',
    rows: [
      ...[[CLASS.FLETCHER, ['champconker', 'coathanger', 'homingpigeons', 'loosegoose']], [CLASS.REAVER, ['bellclapper', 'dinnergong', 'fireeatersflask', 'gravypump']],
        [CLASS.HEXER, ['burningglass', 'stainedglass', 'glowwormjar', 'bottleddraught']], [CLASS.WARDEN, ['dustbinlid', 'barndoor', 'curtainpole', 'wheelbarrow']]].map(([classId, ids]) => ids.flatMap((primary) => [
        { label: primary, zoom: 1.1, dx: -20, make: () => H(classId, { look: { ...LOOKS[classId], primary }, aim: 0 }) },
        { label: 'in use', zoom: 1.1, dx: -20, make: () => H(classId, { look: { ...LOOKS[classId], primary }, aim: -0.2, firing: true }) },
      ])),
      [['champconker', 15], ['coathanger', 14], ['homingpigeons', 9], ['loosegoose', 16], ['bellclapper', 20], ['dustbinlid', 13]].map(([kind, size]) => ({ label: kind, zoom: 1.6, make: () => proj(kind, null, { size }) })),
      [['fireeatersflask', ELEMENT.FIRE, { size: 24 }], ['gravypump', null, { size: 9 }], ['bottleddraught', ELEMENT.FROST, { size: 44 }], ['glowwormjar', ELEMENT.STORM, { size: 11, vx: 0, y: 0 }], ['glowworm', ELEMENT.STORM, { size: 7 }]].map(([kind, el, more]) => ({ label: kind, zoom: 1.4, make: () => proj(kind, el, more) }))
        .concat([{ label: 'pool: gravy', zoom: 1.2, w: 1.3, make: () => ({ areas: [{ id: 2, kind: 'pool', x: 0, y: 0, r: 48, ttl: 3, element: null, by: 'gravypump' }] }) }]),
    ],
  },
  {
    title: 'The Sexton',
    rows: [
      [['walking', 1.2, 0, (t) => ({ ...walk(t, 95), hp: 0.8 })], ['leaning on the spade', 0, 0, () => ({})], ['winding up', 0, 0, (t) => ({ state: 'windup', stateT: t % 0.7 })], ['the sweep', 0, 46, () => ({ state: 'attack', stateT: 0.05 })], ['following through', 0, 46, () => ({ state: 'attack', stateT: 0.3 })], ['facing right', 0, -20, () => ({ facing: 1, state: 'windup', stateT: 0.6 })]],
      [['throw: dig', 0, 20, () => ({ state: 'throw', stateT: 0.1 })], ['throw: lift', 0, 30, () => ({ state: 'throw', stateT: 0.4 })], ['throw: away it goes', 0, 30, () => ({ state: 'throw', stateT: 0.6 })], ['ringing', 0, 0, (t) => ({ state: 'ring', stateT: t % 1.2 })], ['digging himself in', 0, 0, () => ({ state: 'under', stateT: 0.35 })], ['under the floor', 0, 0, () => ({ state: 'under', stateT: 1 })], ['about to come up', 0, 0, () => ({ state: 'fuse', stateT: 0.4 })], ['winded', 0, 10, () => ({ state: 'stun', stateT: 0.4 })]],
    ].map((row) => row.map(([label, , dx, make]) => ({ label, zoom: 1.35, dx, make: (t) => one(E(ENEMY.SEXTON, { champion: true, hp: 0.6, ...make(t) })) }))),
  },
  {
    title: 'Champions, sizes, shields and a shooter\'s aim',
    rows: [
      [
        { label: 'champion: the slay target, 1.4 times the size', zoom: 0.6, w: 2.3, dx: 30, make: (t) => one(E(ENEMY.BRUTE, { x: ((t * 70) % 100) - 50, vx: -70, hp: 0.63, champion: true, scale: 1.4 })) },
        { label: 'an ordinary brute, for scale', zoom: 0.6, w: 1.5, dx: 26, make: (t) => one(E(ENEMY.BRUTE, { x: ((t * 70) % 100) - 50, vx: -70, hp: 0.63 })) },
        { label: 'champion: rusher', zoom: 1.35, make: (t) => one(E(ENEMY.RUSHER, { ...walk(t, 150), hp: 0.8, champion: true, scale: 1.4 })) },
        { label: 'champion and elite', zoom: 1.35, dx: 8, make: () => one(E(ENEMY.SHOOTER, { hp: 0.5, champion: true, scale: 1.4, elite: ELITE_MOD.LEECHING })) },
        { label: 'champion: flyer', zoom: 1.35, lift: 40, make: () => one(E(ENEMY.FLYER, { vx: -90, hp: 0.9, champion: true, scale: 1.4 })) },
        { label: 'sizes 0.7 (a split copy), 1 and 1.4', zoom: 1.3, w: 1.5, make: () => ({ enemies: [E(ENEMY.RUSHER, { x: -52, scale: 0.7 }, 1), E(ENEMY.RUSHER, { x: -6 }, 2), E(ENEMY.RUSHER, { x: 52, scale: 1.4 }, 4)], cx: 0 }) },
        { label: 'split copies of a brute', zoom: 0.6, w: 1.6, dx: 20, make: (t) => ({ enemies: [E(ENEMY.BRUTE, { x: -70, vx: -70, hp: 1, scale: 0.7, flash: (t % 0.4) < 0.2 ? 0.02 : 0.5 }, 1), E(ENEMY.BRUTE, { x: 70, facing: 1, vx: 70, hp: 0.4, scale: 0.7, burn: 1 }, 2)], cx: 0 }) },
      ],
      [
        { label: 'shield up', zoom: 1.8, dx: 8, make: (t) => one(E(ENEMY.RUSHER, { ...walk(t, 150), elite: ELITE_MOD.SHIELDED, shield: true, hp: 0.9 })) },
        { label: 'shield broken', zoom: 1.8, dx: 8, make: (t) => one(E(ENEMY.RUSHER, { ...walk(t, 150), elite: ELITE_MOD.SHIELDED, shield: false, hp: 0.6 })) },
        { label: 'shield up, facing right', zoom: 1.8, dx: -8, make: () => one(E(ENEMY.RUSHER, { facing: 1, state: 'windup', stateT: 0.1, elite: ELITE_MOD.SHIELDED, shield: true, hp: 0.9 }, 3)) },
        { label: 'shielded shooter', zoom: 1.8, dx: 8, make: () => one(E(ENEMY.SHOOTER, { state: 'windup', stateT: 0.3, aim: Math.PI + 0.3, elite: ELITE_MOD.SHIELDED, shield: true, hp: 0.9 })) },
        { label: 'shielded burster', zoom: 1.8, dx: 8, make: (t) => one(E(ENEMY.BURSTER, { ...walk(t, 210), elite: ELITE_MOD.SHIELDED, shield: true, hp: 0.9 })) },
        { label: 'shielded flyer', zoom: 1.8, dx: 8, lift: 46, make: () => one(E(ENEMY.FLYER, { vx: -90, elite: ELITE_MOD.SHIELDED, shield: true, hp: 0.9 })) },
        { label: 'shielded brute: shield up', zoom: 0.72, w: 1.7, dx: 34, make: (t) => one(E(ENEMY.BRUTE, { x: ((t * 70) % 100) - 50, vx: -70, elite: ELITE_MOD.SHIELDED, shield: true, hp: 0.8 })) },
        { label: 'shielded brute: broken', zoom: 0.72, w: 1.7, dx: 34, make: (t) => one(E(ENEMY.BRUTE, { x: ((t * 70) % 100) - 50, vx: -70, elite: ELITE_MOD.SHIELDED, shield: false, hp: 0.4 })) },
      ],
      [
        ...[['60 up', 60], ['30 up', 30], ['level', 0], ['30 down', -30], ['60 down', -60]].map(([name, deg]) => (
          { label: `drawing, aim ${name}`, zoom: 1.9, lift: deg < 0 ? 26 : 0, make: () => one(E(ENEMY.SHOOTER, { state: 'windup', stateT: 0.3, aim: Math.PI + (deg * Math.PI) / 180 })) })),
        { label: 'facing right, 45 up', zoom: 1.9, make: () => one(E(ENEMY.SHOOTER, { facing: 1, state: 'windup', stateT: 0.3, aim: -Math.PI / 4 })) },
        ...[['loosing, 40 up', -1, 40], ['loosing right, 20 down', 1, -20]].map(([name, facing, deg]) => ({
          label: name, zoom: 1.5, w: 1.4, dx: -facing * 34, lift: deg < 0 ? 30 : 0,
          make: (t) => { // the arrow leaves from where the simulation looses it, along the line of fire the view reports
            const aim = facing > 0 ? (-deg * Math.PI) / 180 : Math.PI + (deg * Math.PI) / 180;
            const far = 26 + ((t * 380) % 70);
            return {
              ...one(E(ENEMY.SHOOTER, { facing, state: 'attack', stateT: 0.05, aim })),
              shots: [{ id: 1, kind: 'bonearrow', x: facing * 14 + Math.cos(aim) * far, y: -35 + Math.sin(aim) * far, vx: Math.cos(aim) * 380, vy: Math.sin(aim) * 380, deflected: false }],
            };
          },
        })),
      ],
    ],
  },
  {
    title: 'The parish clerk, the grave robber, and what is there to be used',
    rows: [
      [
        { label: 'clerk', zoom: 2.4, make: (t) => one(E(ENEMY.SUPPORT, walk(t, 100))) },
        { label: 'clerk: standing', zoom: 2.4, make: (t) => one(E(ENEMY.SUPPORT, {}, 1 + (Math.floor(t) % 2) * 2)) },
        { label: 'clerk: windup (tell)', zoom: 2.4, make: () => one(E(ENEMY.SUPPORT, { state: 'windup', stateT: 0.6 })) },
        { label: 'clerk: calls', zoom: 2.4, make: () => one(E(ENEMY.SUPPORT, { state: 'attack', stateT: 0.1 })) },
        { label: 'clerk: stun', zoom: 2.4, make: () => one(E(ENEMY.SUPPORT, { state: 'stun', stateT: 0.3 })) },
        { label: 'called: rusher', zoom: 2.4, make: (t) => one(E(ENEMY.RUSHER, { ...walk(t, 150), cheered: true })) },
        { label: 'clerk, leeching', zoom: 2.4, make: (t) => one(E(ENEMY.SUPPORT, { ...walk(t, 100), elite: ELITE_MOD.LEECHING, hp: 0.7 })) },
      ],
      [
        { label: 'robber', zoom: 2.4, make: (t) => one(E(ENEMY.THIEF, walk(t, 240))) },
        { label: 'robber: standing', zoom: 2.4, make: (t) => one(E(ENEMY.THIEF, {}, 1 + (Math.floor(t) % 2) * 2)) },
        { label: 'robber: something in the bag', zoom: 2.4, make: (t) => one(E(ENEMY.THIEF, { ...walk(t, 180), facing: 1, bag: 0.6 })) },
        { label: 'robber: digs', zoom: 2.4, make: () => one(E(ENEMY.THIEF, { state: 'dig', stateT: 0.4, bag: 0.6 })) },
        { label: 'robber: nearly gone', zoom: 2.4, make: () => one(E(ENEMY.THIEF, { state: 'dig', stateT: 1.35, bag: 0.6 })) },
        { label: 'robber: stun', zoom: 2.4, make: () => one(E(ENEMY.THIEF, { state: 'stun', stateT: 0.3, bag: 0.6 })) },
        { label: 'robber, hasted', zoom: 2.4, make: (t) => one(E(ENEMY.THIEF, { ...walk(t, 240), elite: ELITE_MOD.HASTED, hp: 0.7 })) },
      ],
      [
        ...['splitshot', 'frenzy', 'stoneskin', 'gale', 'midas'].map((gives) => shrineCell(gives)), shrineCell('gale', true),
        { label: 'chest', zoom: 2, make: () => ({ chests: [{ id: 1, x: 0, y: 0, open: false }] }) },
        { label: 'chest, with a key to it', zoom: 2, make: () => ({ chests: [{ id: 1, x: 0, y: 0, open: false }], hud: { keys: 1 } }) },
        { label: 'chest, open', zoom: 2, make: () => ({ chests: [{ id: 1, x: 0, y: 0, open: true }] }) },
        { label: 'key', zoom: 2, make: () => pick('key') },
      ],
    ],
  },
  {
    title: 'The Warren-folk: every trade',
    light: 'lamplight',
    rows: [
      [
        ...[0, 1, 2, 3].map((look) => ({ label: `mob, look ${look + 1}`, zoom: 2.3, make: (t) => folk(ENEMY.RUSHER, walk(t, 150), look + 5) })),
        { label: 'mob: windup', zoom: 2.3, make: () => folk(ENEMY.RUSHER, { state: 'windup', stateT: 0.1 }, 5) },
        { label: 'mob: attack', zoom: 2.3, dx: 20, make: () => folk(ENEMY.RUSHER, { state: 'attack', stateT: 0.12 }, 6) },
        { label: 'mob: up a wall', zoom: 2.3, make: () => folk(ENEMY.RUSHER, { state: 'climb' }, 7) },
        { label: 'mob: along the roof', zoom: 2.3, lift: 34, make: (t) => folk(ENEMY.RUSHER, { state: 'cling', x: ((t * 150) % 60) - 30, vx: -150 }, 5) },
        { label: 'mob: lets go (tell)', zoom: 2.3, lift: 34, make: () => folk(ENEMY.RUSHER, { state: 'hang', stateT: 0.35 }, 6) },
      ],
      [
        { label: 'slinger', zoom: 2.3, make: (t) => folk(ENEMY.SHOOTER, walk(t, 100)) },
        { label: 'slinger: windup', zoom: 2.3, make: () => folk(ENEMY.SHOOTER, { state: 'windup', stateT: 0.3 }) },
        { label: 'slinger: looses', zoom: 2.3, make: () => ({ ...folk(ENEMY.SHOOTER, { state: 'attack', stateT: 0.05 }), shots: [{ id: 1, kind: 'doorknob', x: -38, y: -35, vx: -380, vy: 0, deflected: false }] }) },
        { label: 'tea gob', zoom: 2.3, make: (t) => folk(ENEMY.SUPPORT, walk(t, 100)) },
        { label: 'tea gob: windup', zoom: 2.3, make: () => folk(ENEMY.SUPPORT, { state: 'windup', stateT: 0.6 }) },
        { label: 'tea gob: tea', zoom: 2.3, make: () => folk(ENEMY.SUPPORT, { state: 'attack', stateT: 0.1 }) },
        { label: 'tallyman', zoom: 2.3, make: (t) => folk(ENEMY.THIEF, walk(t, 240)) },
        { label: 'tallyman, laden', zoom: 2.3, make: (t) => folk(ENEMY.THIEF, { ...walk(t, 180), facing: 1, bag: 0.6 }) },
        { label: 'tallyman: digs', zoom: 2.3, make: () => folk(ENEMY.THIEF, { state: 'dig', stateT: 0.4, bag: 0.6 }) },
      ],
      [
        { label: 'bat rider', zoom: 2.2, w: 1.1, lift: 40, make: (t) => folk(ENEMY.FLYER, { ...walk(t, 90) }) },
        { label: 'bat rider: dives', zoom: 2.2, w: 1.1, lift: 40, make: () => folk(ENEMY.FLYER, { state: 'attack', stateT: 0.1 }) },
        { label: 'boiler gob', zoom: 2, make: (t) => folk(ENEMY.BURSTER, walk(t, 210)) },
        { label: 'boiler gob: fuse', zoom: 2, make: (t) => folk(ENEMY.BURSTER, { state: 'fuse', stateT: (t * 0.5) % 0.5 }) },
        { label: 'mover', zoom: 0.92, w: 1.3, dx: 8, make: (t) => folk(ENEMY.BRUTE, { ...walk(t, 70), hp: 0.8 }) },
        { label: 'mover: windup', zoom: 0.92, w: 1.3, dx: 8, make: (t) => folk(ENEMY.BRUTE, { state: 'windup', stateT: 0.12 + (t % 0.4), hp: 0.8 }) },
        { label: 'mover: charge', zoom: 0.92, w: 1.5, dx: 30, make: (t) => folk(ENEMY.BRUTE, { ...walk(t, 520), state: 'charge', stateT: 0.2, hp: 0.8 }) },
        { label: 'mover: stun', zoom: 0.92, w: 1.3, dx: 16, make: () => folk(ENEMY.BRUTE, { state: 'stun', stateT: 0.3, hp: 0.8 }) },
      ],
    ],
  },
  {
    title: 'The Pit Boss, tunnel mouths, and what they send',
    light: 'lamplight',
    rows: [
      [['strolling', 1, 0, 0, (t) => walk(t, 95)], ['looking at his watch', 1, 0, 0, () => ({}), 11], ['windup', 1, 0, 0, (t) => ({ state: 'windup', stateT: t % 0.8 })], ['attack', 1.3, 40, 0, () => ({ state: 'attack', stateT: 0.2 })], ['a cart', 1.2, 10, 0, () => ({ state: 'cart', stateT: 0.7 })], ['whistle', 1, 0, 0, (t) => ({ state: 'whistle', stateT: 0.3 + (t % 0.6) })], ['stun', 1.1, 0, 0, () => ({ state: 'stun', stateT: 0.4 })]]
        .map(([label, w, dx, lift, make, id]) => ({ label, w, dx, lift, zoom: 0.95, make: (t) => folk(ENEMY.PITBOSS, { champion: true, hp: 0.6, ...make(t) }, id) })),
      [['leap: crouch', 0, () => ({ state: 'leap', stateT: 0.1 })], ['leap', 0, () => ({ state: 'leap', stateT: 0.5 })], ['along the roof', 60, (t) => ({ ...walk(t, 200), state: 'cling' })], ['picks his spot', 60, () => ({ state: 'hang', stateT: 0.7 })], ['drop', 20, () => ({ state: 'drop', stateT: 0.1 })]]
        .map(([label, lift, make]) => ({ label, lift, zoom: 0.9, make: (t) => folk(ENEMY.PITBOSS, { champion: true, hp: 0.6, ...make(t) }) }))
        .concat([{ label: 'cart', zoom: 1.7, make: () => ({ mission: BURROW, shots: [{ id: 1, kind: 'cart', x: 0, y: -22, vx: -430, vy: 0, deflected: false }] }) }, { label: 'cart, sent back', zoom: 1.7, make: () => ({ mission: BURROW, shots: [{ id: 1, kind: 'cart', x: 0, y: -22, vx: 600, vy: 0, deflected: true }] }) }]),
      [0, 1, 2, 'closed'].map((stage) => ({ label: `tunnel mouth: ${stage === 'closed' ? stage : `stage ${stage}`}`, zoom: 1.2, w: 1.2, make: () => ({ mission: BURROW, spawners: [spawnerOf(3, 0, stage === 'closed' ? 0 : 1 - stage / 3, stage === 'closed' ? 2 : stage, { y: 0, dead: stage === 'closed' })] }) }))
        .concat([0, 2].map((stage) => ({ label: `on a ledge: stage ${stage}`, zoom: 1.2, w: 1.2, make: () => ({ mission: { ...BURROW, groundY: 240 }, spawners: [spawnerOf(4, 0, 1 - stage / 3, stage, { y: 0 })] }) }))),
    ],
  },
  {
    title: 'The Clockwork Host',
    light: 'furnace',
    rows: [
      [
        ...['candles', 'fork', 'salver', 'warming pan'].map((what, id) => ({ label: `footman: ${what}`, zoom: 2.3, make: (t) => host(ENEMY.RUSHER, walk(t, 170), id) })),
        { label: 'footman: idle', zoom: 2.3, make: () => host(ENEMY.RUSHER, {}) },
        { label: 'footman: windup', zoom: 2.3, make: () => host(ENEMY.RUSHER, { state: 'windup', stateT: 0.15 }) },
        { label: 'footman: attack', zoom: 2.3, make: (t) => host(ENEMY.RUSHER, { state: 'attack', stateT: (t * 0.5) % 0.2 }, 2) },
        { label: 'footman: stun', zoom: 2.3, make: () => host(ENEMY.RUSHER, { state: 'stun', stateT: 0.2 }, 3) },
        { label: 'half wound', zoom: 2.3, make: (t) => host(ENEMY.RUSHER, { ...walk(t, 210), wound: 0.7 }, 1) },
        { label: 'wound right up', zoom: 2.3, make: (t) => host(ENEMY.RUSHER, { ...walk(t, 240), wound: 1 }, 2) },
      ],
      [
        { label: 'bolt thrower', zoom: 2.3, make: (t) => host(ENEMY.SHOOTER, walk(t, 100)) },
        { label: 'thrower: tell', zoom: 2.3, make: () => host(ENEMY.SHOOTER, { state: 'windup', stateT: 0.3, aim: Math.PI }) },
        { label: 'thrower: up at a ledge', zoom: 2.3, make: () => host(ENEMY.SHOOTER, { state: 'windup', stateT: 0.3, aim: Math.PI + 0.7 }) },
        { label: 'thrower: looses', zoom: 2.3, make: () => ({ ...host(ENEMY.SHOOTER, { state: 'attack', stateT: 0.1, aim: Math.PI }), shots: [{ id: 1, kind: 'hexbolt', x: -46, y: -35, vx: -380, vy: 0, deflected: false }] }) },
        { label: 'tinker', zoom: 2.3, make: (t) => host(ENEMY.SUPPORT, walk(t, 100)) },
        { label: 'tinker: tell', zoom: 2.3, make: (t) => host(ENEMY.SUPPORT, { state: 'windup', stateT: t % 0.9 }) },
        { label: 'tinker: there', zoom: 2.3, make: () => host(ENEMY.SUPPORT, { state: 'attack', stateT: 0.2 }) },
        { label: 'cloakroom attendant', zoom: 2.3, make: (t) => host(ENEMY.THIEF, { ...walk(t, 240), bag: 0 }) },
        { label: 'laden', zoom: 2.3, make: (t) => host(ENEMY.THIEF, { ...walk(t, 180), facing: 1, bag: 0.6 }) },
        { label: 'digs', zoom: 2.3, make: () => host(ENEMY.THIEF, { state: 'dig', stateT: 0.4, bag: 0.6 }) },
      ],
      [
        { label: 'whirligig', zoom: 2.2, w: 1.1, lift: 40, make: (t) => host(ENEMY.FLYER, { ...walk(t, 90) }) },
        { label: 'whirligig: dives', zoom: 2.2, w: 1.1, lift: 40, make: () => host(ENEMY.FLYER, { state: 'attack', stateT: 0.1 }) },
        { label: 'wake-up call', zoom: 2, make: (t) => host(ENEMY.BURSTER, walk(t, 210)) },
        { label: 'wake-up call: fuse', zoom: 2, make: (t) => host(ENEMY.BURSTER, { state: 'fuse', stateT: (t * 0.5) % 0.5 }) },
        { label: 'dumb waiter', zoom: 0.96, w: 1.3, dx: 14, make: (t) => host(ENEMY.BRUTE, { ...walk(t, 70), hp: 0.8 }) },
        { label: 'waiter: windup', zoom: 0.96, w: 1.3, dx: 14, make: (t) => host(ENEMY.BRUTE, { state: 'windup', stateT: 0.12 + (t % 0.4), hp: 0.8 }) },
        { label: 'waiter: charge', zoom: 0.96, w: 1.5, dx: 30, make: (t) => host(ENEMY.BRUTE, { ...walk(t, 520), state: 'charge', stateT: 0.2, hp: 0.8 }) },
        { label: 'waiter: stun', zoom: 0.96, w: 1.3, dx: 16, make: () => host(ENEMY.BRUTE, { state: 'stun', stateT: 0.3, hp: 0.8 }) },
      ],
    ],
  },
  {
    title: 'The Great Escapement, assembly forges, and what comes down',
    light: 'furnace',
    rows: [
      [['on its rounds', 1, 0, (t) => walk(t, 95)], ['consulting itself', 1, 0, () => ({}), 11], ['windup', 1.2, -30, (t) => ({ state: 'windup', stateT: t % 0.9 })], ['attack', 1.3, 40, () => ({ state: 'attack', stateT: 0.05 })], ['and back', 1.3, -40, () => ({ state: 'attack', stateT: 0.3 })], ['strikes', 1, 0, () => ({ state: 'strike', stateT: 0.2 })], ['run down', 1, 0, () => ({ state: 'stun', stateT: 0.4 })]]
        .map(([label, w, dx, make, id]) => ({ label, w, dx, zoom: 0.92, make: (t) => host(ENEMY.ESCAPEMENT, { champion: true, hp: 0.6, ...make(t) }, id) })),
      [['reaches up', 0, () => ({ state: 'reach', stateT: 0.2 })], ['swings', 0, () => ({ state: 'swing', stateT: 0.6, y: -12 })], ['tick', 0, () => ({ state: 'chime', stateT: 1 })], ['tock', 0, () => ({ state: 'chime', stateT: 2.1 })]]
        .map(([label, lift, make]) => ({ label, lift, zoom: 0.72, make: (t) => host(ENEMY.ESCAPEMENT, { champion: true, hp: 0.6, ...make(t) }) }))
        .concat([['marked', 0.6], ['here it comes', 0.08]].map(([label, ttl], i) => ({ label, zoom: 0.8, w: 1.2, make: () => ({ mission: WORKS, areas: [{ id: 40 + i, kind: 'telegraph', x: 0, y: -60, r: 100, ttl, element: null, by: 'weight' }] }) }))),
      [0, 1, 2, 'closed'].map((stage) => ({ label: `forge: ${stage === 'closed' ? stage : `stage ${stage}`}`, zoom: 1.2, w: 1.2, make: () => ({ mission: WORKS, spawners: [spawnerOf(3, 0, stage === 'closed' ? 0 : 1 - stage / 3, stage === 'closed' ? 2 : stage, { y: 0, dead: stage === 'closed' })] }) }))
        .concat([0, 2].map((stage) => ({ label: `on a gantry: stage ${stage}`, zoom: 1.2, w: 1.2, make: () => ({ mission: { ...WORKS, groundY: 240 }, spawners: [spawnerOf(4, 0, 1 - stage / 3, stage, { y: 0 })] }) }))),
    ],
  },
  {
    title: 'The Standing Army',
    light: 'noon',
    rows: [
      [
        ...['pike', 'washing day', 'the colours', 'mop'].map((what, id) => ({ label: `pikeman: ${what}`, zoom: 2.3, make: (t) => man(ENEMY.RUSHER, walk(t, 170), id) })),
        { label: 'pikeman: idle', zoom: 2.3, make: () => man(ENEMY.RUSHER, {}) },
        { label: 'pikeman: windup', zoom: 2.3, make: () => man(ENEMY.RUSHER, { state: 'windup', stateT: 0.15 }) },
        { label: 'pikeman: attack', zoom: 2.3, make: (t) => man(ENEMY.RUSHER, { state: 'attack', stateT: (t * 0.5) % 0.2 }, 2) },
        { label: 'pikeman: stun', zoom: 2.3, make: () => man(ENEMY.RUSHER, { state: 'stun', stateT: 0.2 }, 3) },
        { label: 'with a door', zoom: 2.3, make: (t) => man(ENEMY.RUSHER, { ...walk(t, 170), shield: true }) },
        { label: 'with a door: windup', zoom: 2.3, make: () => man(ENEMY.RUSHER, { state: 'windup', stateT: 0.15, shield: true, facing: 1 }, 1) },
      ],
      [
        { label: 'mess orderly', zoom: 2.3, make: (t) => man(ENEMY.SHOOTER, walk(t, 100)) },
        { label: 'orderly: tell', zoom: 2.3, make: () => man(ENEMY.SHOOTER, { state: 'windup', stateT: 0.3, aim: Math.PI }) },
        { label: 'orderly: looses', zoom: 2.3, make: () => ({ ...man(ENEMY.SHOOTER, { state: 'attack', stateT: 0.1, aim: Math.PI }), shots: [{ id: 1, kind: 'loaf', x: -46, y: -52, vx: -300, vy: -300, deflected: false }] }) },
        { label: 'drummer', zoom: 2.3, make: (t) => man(ENEMY.SUPPORT, walk(t, 100)) },
        { label: 'drummer: tell', zoom: 2.3, make: (t) => man(ENEMY.SUPPORT, { state: 'windup', stateT: t % 0.9 }) },
        { label: 'drummer: there', zoom: 2.3, make: () => man(ENEMY.SUPPORT, { state: 'attack', stateT: 0.2 }) },
        { label: 'quartermaster', zoom: 2.3, make: (t) => man(ENEMY.THIEF, { ...walk(t, 240), bag: 0 }) },
        { label: 'laden', zoom: 2.3, make: (t) => man(ENEMY.THIEF, { ...walk(t, 180), facing: 1, bag: 0.6 }) },
        { label: 'digs', zoom: 2.3, make: () => man(ENEMY.THIEF, { state: 'dig', stateT: 0.4, bag: 0.6 }) },
      ],
      [
        { label: 'pigeon', zoom: 2.2, w: 1.1, lift: 40, make: (t) => man(ENEMY.FLYER, { ...walk(t, 90) }) },
        { label: 'pigeon: dives', zoom: 2.2, w: 1.1, lift: 40, make: () => man(ENEMY.FLYER, { state: 'attack', stateT: 0.1 }) },
        { label: 'sapper', zoom: 2, make: (t) => man(ENEMY.BURSTER, walk(t, 210)) },
        { label: 'sapper: fuse', zoom: 2, make: (t) => man(ENEMY.BURSTER, { state: 'fuse', stateT: (t * 0.5) % 0.5 }) },
        { label: 'the cavalry', zoom: 0.92, w: 1.3, dx: 14, make: (t) => man(ENEMY.BRUTE, { ...walk(t, 70), hp: 0.8 }) },
        { label: 'cavalry: windup', zoom: 0.92, w: 1.3, dx: 14, make: (t) => man(ENEMY.BRUTE, { state: 'windup', stateT: 0.12 + (t % 0.4), hp: 0.8 }) },
        { label: 'cavalry: charge', zoom: 0.92, w: 1.5, dx: 30, make: (t) => man(ENEMY.BRUTE, { ...walk(t, 520), state: 'charge', stateT: 0.2, hp: 0.8 }) },
        { label: 'cavalry: stun', zoom: 0.92, w: 1.3, dx: 16, make: () => man(ENEMY.BRUTE, { state: 'stun', stateT: 0.3, hp: 0.8 }) },
      ],
    ],
  },
  {
    title: 'The Bellfounder, tents, and what he sends down',
    light: 'noon',
    rows: [
      [['on his rounds', 1, 0, (t) => walk(t, 95)], ['what?', 1, 0, () => ({}), 11], ['windup', 1.2, -30, (t) => ({ state: 'windup', stateT: t % 0.8 })], ['attack', 1.3, 40, () => ({ state: 'attack', stateT: 0.05 })], ['pours', 1.3, 40, (t) => ({ state: 'pour', stateT: 0.5 + (t % 1.2) })]]
        .map(([label, w, dx, make, id]) => ({ label, w, dx, zoom: 0.84, make: (t) => man(ENEMY.BELLFOUNDER, { champion: true, hp: 0.6, ...make(t) }, id) })),
      [['here they come', () => ({ state: 'peal', stateT: 0.2 })], ['ding', () => ({ state: 'peal', stateT: 0.85 })], ['dong', () => ({ state: 'peal', stateT: 1.05 })], ['hangs one', () => ({ state: 'muster', stateT: 0.9 })], ['hears it', (t) => ({ state: 'stun', stateT: t })]]
        .map(([label, make]) => ({ label, zoom: 0.76, make: (t) => man(ENEMY.BELLFOUNDER, { champion: true, hp: 0.6, ...make(t) }) }))
        .concat([['marked', 0.6]].map(([label, ttl], i) => ({ label, zoom: 0.8, make: () => ({ mission: FIELD, areas: [{ id: 60 + i, kind: 'telegraph', x: 0, y: -34, r: 74, ttl, element: null, by: 'bell' }] }) }))),
      [0, 1, 2, 'closed'].map((stage) => ({ label: `tent: ${stage === 'closed' ? stage : `stage ${stage}`}`, zoom: 1.2, w: 1.2, make: () => ({ mission: FIELD, spawners: [spawnerOf(3, 0, stage === 'closed' ? 0 : 1 - stage / 3, stage === 'closed' ? 2 : stage, { y: 0, dead: stage === 'closed' })] }) }))
        .concat([0, 2].map((stage) => ({ label: `on a rampart: stage ${stage}`, zoom: 1.2, w: 1.2, make: () => ({ mission: { ...FIELD, groundY: 240 }, spawners: [spawnerOf(4, 0, 1 - stage / 3, stage, { y: 0 })] }) }))),
    ],
  },
  {
    title: 'Two modifiers at once, as at the harder tiers',
    rows: [
      ...[0, 5].map((from) => PAIRS.slice(from, from + 5).map(([first, second], i) => (
        { label: `${first}, ${second}`, zoom: 1.9, dx: 6, make: (t) => one(E([ENEMY.RUSHER, ENEMY.SHOOTER][i % 2], { ...walk(t, 150), elite: first, elite2: second, shield: true, hp: 0.9 - i * 0.12 }, i)) }))),
      [
        { label: 'barrow knight: molten, shielded', zoom: 0.8, w: 1.4, dx: 30, make: (t) => one(E(ENEMY.BRUTE, { ...walk(t, 70), elite: ELITE_MOD.MOLTEN, elite2: ELITE_MOD.SHIELDED, shield: true, hp: 0.8 })) },
        { label: 'the same, shield broken', zoom: 0.8, w: 1.4, dx: 30, make: (t) => one(E(ENEMY.BRUTE, { ...walk(t, 70), elite: ELITE_MOD.MOLTEN, elite2: ELITE_MOD.SHIELDED, shield: false, hp: 0.5 })) },
        { label: 'crow: hasted, leeching', zoom: 1.8, lift: 46, make: () => one(E(ENEMY.FLYER, { vx: -90, elite: ELITE_MOD.HASTED, elite2: ELITE_MOD.LEECHING, hp: 0.8 })) },
        { label: 'burster: splitting, molten', zoom: 1.8, make: (t) => one(E(ENEMY.BURSTER, { ...walk(t, 210), elite: ELITE_MOD.SPLITTING, elite2: ELITE_MOD.MOLTEN, hp: 0.7 })) },
        { label: 'a champion: splitting, leeching', zoom: 0.58, w: 1.8, dx: 30, make: (t) => one(E(ENEMY.BRUTE, { ...walk(t, 70), champion: true, scale: 1.4, elite: ELITE_MOD.SPLITTING, elite2: ELITE_MOD.LEECHING, hp: 0.7 })) },
      ],
    ],
  },
  {
    title: 'How you move, and what you carry',
    rows: [
      ...[[['cattlemarketboots', 'barge'], ['allotmentboots', 'dig'], ['downhillshoes', 'dodge'], ['unwipedboots', 'slide']], [['rooferscloak', 'idle'], ['dandelioncape', 'fall'], ['motheatencloak', 'jump'], ['tarpaulin', 'run']]].map((row, slot) => (
        Object.values(CLASS).flatMap((classId, i) => [0, 1].map((n) => {
          const [id, anim] = row[(i + n * 2) % 4];
          return { label: `${classId}: ${id}`, zoom: 1.05, dx: -16, make: (t) => H(classId, { look: { ...LOOKS[classId], [slot ? 'cloak' : 'boots']: id }, anim: n || slot ? anim : 'idle', animT: 0.1 + t, vx: n && !slot && anim !== 'dig' ? 330 : 0, aim: -0.2 }) };
        })))),
      ['barge', 'dig', 'rush'].flatMap((anim) => [CLASS.FLETCHER, CLASS.WARDEN, CLASS.HEXER].slice(0, anim === 'rush' ? 3 : 2).map((classId) => ({ label: `${classId}: ${anim}`, zoom: 1, w: anim === 'rush' ? 1.5 : 1, dx: anim === 'rush' ? -44 : -16, make: (t) => H(classId, { anim, animT: t, vx: anim === 'dig' ? 0 : 900, aim: -0.1 }) }))),
      [['chamberpot', { size: 9 }], ['largemousetrap', { vx: 0, y: 0 }], ['slate', { vx: 0, vy: 700, size: 10 }]].map(([kind, more]) => ({ label: kind, zoom: 1.8, dx: 10, make: () => proj(kind, null, more) }))
        .concat([['mud', 60, { kind: 'pool', by: 'unwipedboots' }], ['a card', 110, { kind: 'card' }], ['a card, nearly', 110, { kind: 'card', ttl: 0.5 }]].map(([label, r, more]) => ({ label, zoom: 1.1, w: 1.4, make: () => ({ areas: [{ id: 2, x: 0, y: 0, r, ttl: 3, element: null, by: null, ...more }] }) }))),
    ],
  },
  {
    title: 'Two of each faction\'s own: the Barrowfields, Deepwarren, the Foundry, the siege',
    rows: [
      [
        { label: 'hound', zoom: 1.6, make: (t) => one(E(ENEMY.HOUND, walk(t, 260))) },
        { label: 'hound: crouch (tell)', zoom: 1.6, make: () => one(E(ENEMY.HOUND, { state: 'windup', stateT: 0.2 })) },
        { label: 'hound: jump', zoom: 1.6, lift: 24, make: () => one(E(ENEMY.HOUND, { state: 'attack', stateT: 0.1, vx: -480 })) },
        { label: 'hound: stun', zoom: 1.6, make: () => one(E(ENEMY.HOUND, { state: 'stun', stateT: 0.3 })) },
        { label: 'ghost: not here to be hit', zoom: 1.15, lift: 24, make: () => one(E(ENEMY.GHOST, { state: 'fade', vx: -100 })) },
        { label: 'ghost: tell', zoom: 1.15, lift: 24, make: (t) => one(E(ENEMY.GHOST, { state: 'windup', stateT: t % 0.75 })) },
        { label: 'ghost: has her say', zoom: 1.15, lift: 24, make: (t) => one(E(ENEMY.GHOST, { state: 'attack', stateT: t % 0.4 })) },
        { label: 'ghost: sulks', zoom: 1.15, lift: 24, make: () => one(E(ENEMY.GHOST, { state: 'move', vx: 45, facing: 1, hp: 0.6 })) },
      ],
      [
        { label: 'mole: underneath', zoom: 1.6, make: (t) => folk(ENEMY.MOLE, { ...walk(t, 270), state: 'under' }) },
        { label: 'mole: coming up (tell)', zoom: 1.0, make: (t) => { const at = t % 0.75; return { ...folk(ENEMY.MOLE, { state: 'fuse', stateT: at }), areas: [{ id: 9, kind: 'telegraph', x: 0, y: -21, r: 66, ttl: 0.75 - at, element: null, by: null }] }; } },
        { label: 'mole: about', zoom: 1.9, make: (t) => folk(ENEMY.MOLE, walk(t, 140)) },
        { label: 'mole: swings', zoom: 1.9, make: () => folk(ENEMY.MOLE, { state: 'attack', stateT: 0.05 }) },
        { label: 'mole: down again', zoom: 1.9, make: () => folk(ENEMY.MOLE, { state: 'dig', stateT: 0.4 }) },
        { label: 'mole: up a wall', zoom: 1.9, make: () => folk(ENEMY.MOLE, { state: 'climb', stateT: 0.4 }) },
        { label: 'coat', zoom: 1.3, make: (t) => folk(ENEMY.COAT, walk(t, 100)) },
        { label: 'coat: tell', zoom: 1.3, make: () => folk(ENEMY.COAT, { state: 'windup', stateT: 0.4 }) },
        { label: 'coat: umbrella', zoom: 1.3, dx: 20, make: () => folk(ENEMY.COAT, { state: 'attack', stateT: 0.15 }) },
      ],
      [
        { label: 'sweet trolley', zoom: 1.4, w: 1.2, make: (t) => host(ENEMY.TROLLEY, walk(t, 240)) },
        { label: 'trolley: turns', zoom: 1.4, w: 1.2, make: (t) => host(ENEMY.TROLLEY, { state: 'turn', stateT: t % 0.6 }) },
        { label: 'musical box', zoom: 1.5, make: (t) => host(ENEMY.MUSICBOX, walk(t, 90)) },
        { label: 'box: opens (tell)', zoom: 1.5, make: (t) => host(ENEMY.MUSICBOX, { state: 'windup', stateT: t % 0.8 }) },
        { label: 'box: plays', zoom: 1.5, w: 1.3, dx: 20, make: (t) => ({ ...host(ENEMY.MUSICBOX, { state: 'play', stateT: t }), shots: [-0.5, 0, 0.5].map((a, i) => ({ id: i + 1, kind: 'note', x: -60 * Math.cos(a), y: -36 + 60 * Math.sin(a), vx: -185 * Math.cos(a), vy: 185 * Math.sin(a), deflected: false })) }) },
        { label: 'box: stun', zoom: 1.5, make: () => host(ENEMY.MUSICBOX, { state: 'stun', stateT: 0.3 }) },
      ],
      [
        { label: 'observation balloon', zoom: 0.72, lift: 50, make: () => man(ENEMY.BALLOON, { vx: -100 }) },
        { label: 'balloon: tell', zoom: 0.72, lift: 50, make: () => man(ENEMY.BALLOON, { state: 'windup', stateT: 0.2 }) },
        { label: 'balloon: lets go', zoom: 0.72, lift: 50, make: () => ({ ...man(ENEMY.BALLOON, { state: 'attack', stateT: 0.1 }), shots: [{ id: 1, kind: 'sandbag', x: 0, y: 24, vx: 0, vy: 300, deflected: false }] }) },
        { label: 'what is left of it', zoom: 1.2, make: () => ({ mission: FIELD, traps: [{ id: 7, kind: 'basket', x: 0, y: 0, vx: 0, hp: 1, state: 'hang', flash: 99 }] }) },
        { label: 'ballista', zoom: 1.05, w: 1.2, make: (t) => man(ENEMY.BALLISTA, walk(t, 62)) },
        { label: 'ballista: aims', zoom: 1.05, w: 1.4, dx: 20, make: (t) => man(ENEMY.BALLISTA, { state: 'windup', stateT: t % 0.9, aim: Math.PI + 0.2 }) },
        { label: 'ballista: means it', zoom: 1.05, w: 1.4, dx: 20, make: () => man(ENEMY.BALLISTA, { state: 'windup', stateT: 1.2, aim: Math.PI + 0.2 }) },
        { label: 'ballista: looses', zoom: 1.05, w: 1.4, dx: 20, make: () => ({ ...man(ENEMY.BALLISTA, { state: 'attack', stateT: 0.1, aim: Math.PI }), shots: [{ id: 1, kind: 'bolt', x: -90, y: -34, vx: -1250, vy: 0, deflected: false }] }) },
      ],
    ],
  },
  {
    title: 'What anybody can hold',
    rows: [
      ...[CLASS.FLETCHER, CLASS.REAVER, CLASS.HEXER, CLASS.WARDEN].map((classId) => ['wheelofcheese', 'rakeinthegrass', 'stockpot', 'pigsbladder'].flatMap((primary) => [
        { label: primary, zoom: 1.1, dx: -20, make: () => H(classId, { look: { ...LOOKS[classId], primary }, aim: 0 }) },
        { label: 'in use', zoom: 1.1, dx: -20, make: () => H(classId, { look: { ...LOOKS[classId], primary }, aim: -0.2, firing: true }) },
      ])),
      [
        ...[['wheelofcheese', { size: 20 }], ['wheelofcheese', { size: 39 }], ['rakeinthegrass', { size: 10 }], ['rakeinthegrass', { size: 10, vx: 0, vy: 0, y: 0 }], ['stockpot', { size: 12 }], ['pigsbladder', { size: 14 }]].map(([kind, more], i) => ({ label: `${kind}${['', ': promoted', '', ': waiting', ': a helping', ''][i]}`, zoom: 1.4, make: () => proj(kind, null, more) })),
        { label: 'pool: stew', zoom: 1.2, w: 1.3, make: () => ({ areas: [{ id: 2, kind: 'pool', x: 0, y: 0, r: 85, ttl: 2, element: null, by: 'stockpot' }] }) },
      ],
    ],
  },
  {
    title: 'The Great Escapement, and what is left of it',
    light: 'furnace',
    rows: [
      [['no pendulum', 1], ['no weights', 2], ['no key', 4], ['only the key', 3], ['only the weights', 5], ['only the pendulum', 6]],
      [['run down, no pendulum', 1], ['run down, no weights', 2], ['run down, no key', 4], ['tick, tock', 3], ['strikes', 5], ['sweeps', 6]],
    ].map((row, lower) => row.map(([label, broken]) => ({ label, zoom: 1.3, dx: broken === 6 ? -40 * lower : 0, make: (t) => host(ENEMY.ESCAPEMENT, { champion: true, hp: 0.6, broken, ...(lower ? { 3: { state: 'chime', stateT: 1 }, 5: { state: 'strike', stateT: 0.2 }, 6: { state: 'attack', stateT: 0.3 } }[broken] || { state: 'stun', stateT: 0.4 } : walk(t, 95)) }) }))),
  },
];

// ---- the top of the tower ------------------------------------------------------------------------------------------

/**
 * The real Belfry with nobody playing it: pages 0 to 2 are the ringing chamber, the Sexton at work, and his bell with a piece out
 * of it. Pages 3 to 5 are the same places in Deepwarren's, 6 to 8 in the Foundry's, and 9 to 11 in the castle's keep. On 12 to 14 the
 * Sexton is at one of his ropes, under what was at the top of it, and in the hands of his own earth. On 15 to 19 the Pit Boss has a prop of
 * the roof in his arms; the quarter it held is on its way down, and then on him; his cart is back; and he leaves the last prop alone.
 * On 20 to 26 the Bellfounder has a small bell of his own on him; tips the furnace; is on his hoist, with the first step marked, then without his
 * ladle, then without his bells and as high as he goes; and then he is gone, the bronze on its way down, and set.
 */
function belfry(frame, pages) {
  if (pages > 19) return foundersOwn(frame, pages - 20);
  if (pages > 14) return pitBossOwn(frame, pages - 15);
  if (pages > 11) return sextonsOwn(frame, pages - 12);
  const t = frame * DT;
  const where = Math.floor(pages / 3) % 4;
  const down = where === 1;
  const page = pages % 3;
  const mission = [BELFRY, SHAFT, CLOCK, KEEP][where];
  const top = mission.zones.at(-1).floor;
  const gates = mission.zones.map((z, i) => ({ id: i, x: z.x1, zone: i, open: page > 0 }));
  const at = [[760, mission.zones[1].floor], [560, top], [560, top]][page];
  const spawners = [
    [spawnerOf(1, 300, 0.9, 0, { y: at[1], zone: 1 })],
    [spawnerOf(2, 240, 1, 0, { y: top, zone: 4 }), spawnerOf(3, 1380, 0.3, 2, { y: top, zone: 4 })],
    [{ ...spawnerOf(4, 800, 0.2, 2, { y: top - 200, zone: 5 }), bell: true }],
  ][page];
  const boss = where === 3 ? E(ENEMY.BELLFOUNDER, { x: 940, y: top, champion: true, hp: 0.5, state: 'pour', stateT: 1.1 }, 9) : where === 2 ? E(ENEMY.ESCAPEMENT, { x: 900, y: top - 40, champion: true, hp: 0.5, state: 'swing', stateT: 0.42 }, 9) : down ? E(ENEMY.PITBOSS, { x: 940, y: top, champion: true, hp: 0.5, state: 'cart', stateT: 0.75 }, 9) : E(ENEMY.SEXTON, { x: 940, y: top, champion: true, hp: 0.5, state: 'throw', stateT: 0.6 }, 9);
  return {
    t, me: 'h1', mission, gates, spawners, pickups: [], events: [], projectiles: [],
    heroes: [hero('h1', CLASS.FLETCHER, at[0], at[1], { aim: -0.2, firing: true })],
    areas: page === 1 && where === 2 ? [{ id: 50, kind: 'telegraph', x: 760, y: top - 50, r: 150, ttl: 0.2, element: null, by: 'pendulum' }, { id: 51, kind: 'telegraph', x: 330, y: top - 60, r: 100, ttl: 0.06, element: null, by: 'weight' }] : page === 1 && where === 3 ? [{ id: 50, kind: 'telegraph', x: 330, y: top - 34, r: 74, ttl: 0.4, element: null, by: 'bell' }, { id: 51, kind: 'telegraph', x: 502, y: top - 34, r: 74, ttl: 0.02, element: null, by: 'bell' }, ...[0, 1, 2].map((i) => ({ id: 52 + i, kind: i ? 'telegraph' : 'hazard', x: 884 - i * 56, y: i ? top - 8 : top, r: 32, ttl: 1, element: i ? null : 'fire', by: i ? 'pour' : undefined }))] : [],
    traps: page === 1 && where === 3 ? [{ id: 60, kind: 'muster', x: 640, y: top - 215, vx: 0, hp: 1, state: 'hang', flash: 99 }] : [],
    enemies: page === 1 ? [boss, E(ENEMY.RUSHER, { x: 420, y: top, facing: 1 }, 2)] : [],
    shots: page === 1 && down ? [{ id: 20, kind: 'cart', x: 700, y: top - 22, vx: -430, vy: 0, deflected: false }] : page === 1 && where === 0 ? [0, 1, 2].map((i) => ({ id: 20 + i, kind: 'clod', x: 860 - i * 12, y: top - 160 + i * 42, vx: -390, vy: -60 + i * 60, deflected: false })).concat([-1, 1].map((d) => ({ id: 30 + d, kind: 'ripple', x: 940 + d * 230, y: top - 18, vx: d * 400, vy: 0, deflected: false }))) : [],
    hud: hudOf({ level: 8 }, { zone: [1, 4, 5][page], zones: 6, lock: ['holdout', 'slay', 'bell'][page], timeLeft: page ? null : 48, target: page === 1 ? boss.type : null, targetHp: page === 1 ? 0.5 : null, spawnersLeft: 1, spawnersTotal: 1 }),
  };
}

function sextonsOwn(frame, n) {
  const view = belfry(frame, 1);
  const [t, top] = [frame * DT, view.enemies[0].y];
  const [left, right] = view.mission.ropes;
  const him = [{ x: left.x, state: 'pull', stateT: t % 1.9 }, { x: left.x, state: 'stun', stateT: 0.3, caught: 'bell' }, { x: 690, state: 'stun', stateT: 0.3, caught: 'earth' }][n];
  const rope = (o, i, state) => ({ id: 60 + i, kind: 'rope', x: o.x, y: o.y, vx: 0, hp: 1, state, flash: 99 });
  return {
    ...view, shots: [],
    heroes: [hero('h1', CLASS.FLETCHER, n === 2 ? 520 : 600, top, { aim: Math.PI + 0.5, facing: -1, firing: true })],
    enemies: [{ ...view.enemies[0], facing: 1, ...him }],
    traps: [...(n === 1 ? [] : [rope(left, 0, n ? 'hang' : 'taut')]), rope(right, 1, 'hang')],
    plots: [{ id: 70, x: 640, w: 120, y: top }, { id: 71, x: 930, w: 120, y: top }],
  };
}

function foundersOwn(frame, n) {
  const view = belfry(frame, n > 4 ? 11 : 10);
  const t = frame * DT;
  const top = view.mission.zones.at(-1).floor;
  const { hoistHigh } = ENEMIES[ENEMY.BELLFOUNDER];
  const up = [0, 0, 0, 190, 370, 120, 0][n]; // px of bronze
  const next = [null, null, 130, 250, null, null, null][n];
  const him = [{ state: 'stun', stateT: 0.3, caught: 'muster', y: top }, { state: 'tip', stateT: 0.5, y: top }, { broken: 0, state: 'move' }, { broken: 1, state: 'peal', stateT: 0.9 }, { broken: 2, state: 'pour', stateT: 1.1 }][n];
  const [x, y] = [[560, 0], [560, 0], [600, 120], [560, 240], [600, 480], [600, 240], [640, 0]][n];
  const bell = (at, i) => ({ id: 60 + i, kind: 'muster', x: at, y: top - ENEMIES[ENEMY.BELLFOUNDER].musterHigh, vx: 0, hp: 1, state: 'hang', flash: 99 });
  return {
    ...view, shots: [], areas: [], spawners: n > 4 ? view.spawners : [],
    mission: { ...view.mission, flooded: up ? top - up : undefined },
    heroes: [hero('h1', CLASS.FLETCHER, x, top - y, { aim: -0.2, firing: true })],
    enemies: him ? [E(ENEMY.BELLFOUNDER, { x: 800, y: top - up - hoistHigh, champion: true, hp: 0.3, facing: -1, broken: 3, ...him }, 9)] : [],
    traps: n === 0 ? [bell(360, 0), bell(1240, 1)] : [],
    bronze: n > 1 ? { y: top - up, floor: top, next: next === null ? null : top - next, warn: n === 2 ? 0.3 + ((t * 0.2) % 0.7) : 0, sets: n > 4 } : null,
  };
}

function pitBossOwn(frame, n) {
  const view = belfry(frame, 4);
  const [t, top] = [frame * DT, view.enemies[0].y];
  const him = [{ x: 712, state: 'wrench', stateT: t % 1 }, { x: 960, facing: -1, vx: 95 }, { x: 640, state: 'stun', stateT: 0.4, caught: 'roof' }, { x: 960, broken: 1, state: 'stun', stateT: 0.3, caught: 'cart' }, { x: 1120, broken: 1, facing: -1, vx: 95 }][n];
  const left = [[null, 2, null, null], [null, 0.5 - (t % 0.5), null, null], [null, 0, null, null], [null, 0, null, null], [0, 0, 0, null]][n];
  return {
    ...view, shots: [],
    heroes: [hero('h1', CLASS.FLETCHER, [440, 420, 380, 640, 780][n], top - (n === 3 ? 36 : 0), { aim: -0.2, firing: true })],
    enemies: [{ ...view.enemies[0], ...him }, view.enemies[1]],
    props: view.mission.props.map(({ x }, i) => ({ x, left: left[i] })),
    areas: n === 1 ? [{ id: 80, kind: 'telegraph', x: 600, y: top - TUNING.roof.over, r: TUNING.roof.blastRadius, ttl: left[1], element: null, by: 'roof' }] : [],
  };
}

// ---- what there is to do with a place --------------------------------------------------------------------------------

/** Hills, gangplanks, barrels, hanging loads and a bed, with somebody on each: a page for each realm. */
const ground = [['risen', { theme: 'barrowfields', seed: 11 }], ['warren', { theme: 'warren', seed: 5, light: 'lamplight' }, { roof: 470 }], ['clockwork', { theme: 'foundry', seed: 104, light: 'furnace' }], ['army', { theme: 'siege', seed: 140, light: 'noon' }]].map(([faction, decor, more]) => deepFreeze({
  id: `gallery-ground-${faction}`, name: 'Ground', type: 'march', realm: 'barrowfields', faction, level: 1, width: 3000, groundY: GROUND, ...more,
  platforms: [{ x: 280, y: GROUND - 96, w: 170, h: 96, oneWay: false, earth: true }, { x: 850, y: GROUND - 120, w: 230, h: 16, oneWay: true }],
  ramps: [
    { x: 80, w: 200, y0: GROUND, y1: GROUND - 96, oneWay: false }, { x: 450, w: 190, y0: GROUND - 96, y1: GROUND, oneWay: false },
    { x: 620, w: 230, y0: GROUND, y1: GROUND - 120, oneWay: true },
  ],
  barrels: [], beds: [{ x: 790, y: GROUND }], loads: [{ x: 1020, y: GROUND - 250 }],
  zones: [{ x0: 0, x1: 2900, spawners: [], mix: { rusher: 1 }, tollSize: 0 }], start: { x: 100 }, end: { x: 2950 }, stars: [1, 2, 3],
  decor,
}));
/** And what each realm's ground does by itself: the fresh earth, the carts (and the dark), the belts and presses, and the slings under a barrage. */
const LEDGE = { x: 820, y: GROUND - 130, w: 300, h: 16, oneWay: true };
const moving = [
  { ...ground[0], id: 'gallery-moves-risen', ramps: [], platforms: [LEDGE], beds: [], loads: [], plots: [{ x: 330, w: 220, y: GROUND }, { x: 860, w: 190, y: GROUND - 130 }] },
  { ...ground[1], id: 'gallery-moves-warren', ramps: [], platforms: [LEDGE, { x: 160, y: GROUND - 470, w: 420, h: 220, oneWay: false, hangs: true }], beds: [], loads: [], rails: [{ x0: 90, x1: 1500, y: GROUND, every: 9, at: 0 }] },
  { ...ground[2], id: 'gallery-moves-clockwork', ramps: [], platforms: [{ ...LEDGE, x: 640 }], beds: [], loads: [], belts: [{ x: 120, w: 420, y: GROUND, v: 90 }, { x: 640, w: 300, y: GROUND - 130, v: -90 }], presses: [{ x: 620, y: GROUND, every: 5, at: 1 }, { x: 850, y: GROUND, every: 5, at: 2 }, { x: 1010, y: GROUND, every: 5, at: 3 }] },
  { ...ground[3], id: 'gallery-moves-army', ramps: [], platforms: [LEDGE], beds: [], loads: [], slings: [{ x: 330, y: GROUND, dir: 1 }, { x: 1000, y: GROUND - 130, dir: -1 }] },
].map((m) => ({ ...m, end: { x: 2950 } }));
const benighted = { ...moving[1], id: 'gallery-dark', zones: [{ ...moving[1].zones[0], dark: true }] };
function movingScene(frame, n) {
  const mission = n > 3 ? benighted : moving[n];
  const t = frame * DT;
  const down = (t * 0.5) % 1.35;
  return viewOf(frame, mission, {
    heroes: [hero('h1', CLASS.FLETCHER, 430, GROUND, { aim: -0.1, held: n === 0 ? Math.min(1, t) : 0 })],
    enemies: n > 3 ? [ENEMY.RUSHER, ENEMY.SHOOTER, ENEMY.RUSHER, ENEMY.MOLE, ENEMY.COAT, ENEMY.SUPPORT].map((type, i) => E(type, { x: 640 + i * 70, y: GROUND, vx: -100, state: i === 1 ? 'windup' : 'move', stateT: 0.2 }, i + 2)) : [E(ENEMY.RUSHER, { x: 700, y: GROUND, vx: -150 }, 2)],
    carts: n === 1 || n > 3 ? [{ id: 0, n: 0, x: 230 + ((t * 560) % 900), y: GROUND, dir: 1, running: true }] : [],
    presses: n === 2 ? [{ id: 0, x: 620, y: GROUND, drop: 0, warn: 0.2 }, { id: 1, x: 850, y: GROUND, drop: 1, warn: 0 }, { id: 2, x: 1010, y: GROUND, drop: 0.1, warn: 1 }] : [],
    areas: n === 3 ? [0, 0.3, 0.7].map((late, i) => ({ id: 40 + i, kind: 'telegraph', x: 560 + i * 170, y: GROUND - 10, r: 64, ttl: Math.max(0, 1.35 - down + late), element: null, by: 'boulder' })) : [],
    events: n === 3 && frame % 60 === 5 ? [{ type: FX.JUMP, x: 330, y: GROUND, kind: 'sling', hero: 'h1' }] : [],
  });
}
function groundScene(frame, page) {
  if (page >= ground.length) return movingScene(frame, Math.min(4, page - ground.length));
  const mission = ground[page];
  const t = frame * DT;
  const trap = (id, kind, x, y, state, more) => ({ id, kind, x, y, vx: 0, hp: 1, state, flash: 99, ...more });
  return viewOf(frame, mission, {
    heroes: [hero('h1', CLASS.FLETCHER, 370, GROUND - 96, { aim: -0.1 })],
    enemies: [E(ENEMY.RUSHER, { x: 180, y: GROUND - 48, vx: 160, facing: 1 }, 2), E(ENEMY.BRUTE, { x: 560, y: GROUND - 38, vx: -60 }, 3), E(ENEMY.RUSHER, { x: 735, y: GROUND - 60, vx: -160 }, 4), E(ENEMY.SHOOTER, { x: 1000, y: GROUND }, 5)],
    traps: [trap(11, 'barrel', 330, GROUND - 96, 'still'), trap(12, 'barrel', 470 + ((t * 60) % 90), GROUND - 90 + ((t * 60) % 90) / 2, 'roll', { vx: 260 }), trap(13, 'barrel', 920, GROUND, 'fuse', { hp: 0 }), trap(14, 'load', 1020, GROUND - 250, 'hang')],
  });
}

// ---- the list -----------------------------------------------------------------------------------------------------

/** The stress scene with the other faction in it, in the other realm. */
let burrowed = null;
function burrow(frame) {
  const v = crowd(frame);
  if (!burrowed) burrowed = deepFreeze({ ...v.mission, ...UNDER, id: 'gallery-burrow', decor: { theme: 'warren', seed: 5, light: 'lamplight' } });
  return { ...v, mission: burrowed, shots: v.shots.map((s) => (s.kind === 'bonearrow' ? { ...s, kind: 'doorknob' } : s)) };
}

/** And with the Clockwork Host, in the Foundry. */
let staffed = null;
function works(frame) {
  const v = crowd(frame);
  if (!staffed) staffed = deepFreeze({ ...v.mission, faction: 'clockwork', realm: 'foundry', id: 'gallery-works', decor: { theme: 'foundry', seed: 5, light: 'furnace' } });
  return { ...v, mission: staffed, enemies: v.enemies.map((e, i) => ({ ...e, wound: (i % 5) / 4 })), shots: v.shots.map((s) => (s.kind === 'bonearrow' ? { ...s, kind: 'hexbolt' } : s)) };
}

/** And with the Standing Army, outside the castle. */
let mustered = null;
function camp(frame) {
  const v = crowd(frame);
  if (!mustered) mustered = deepFreeze({ ...v.mission, faction: 'army', realm: 'siege', id: 'gallery-camp', decor: { theme: 'siege', seed: 5, light: 'noon' } });
  return { ...v, mission: mustered, enemies: v.enemies.map((e, i) => ({ ...e, shield: e.shield || (e.type === ENEMY.RUSHER && i % 5 === 0) })), shots: v.shots.map((s) => (s.kind === 'bonearrow' ? { ...s, kind: 'loaf' } : s)) };
}

/** Scenes drawn through createRenderer: name -> (frame, page) => ViewState. `closeups` and `portraits` are drawn by the gallery itself. */
export const SCENES = { crowd, burrow, works, camp, mockup, hud: hudScene, fx: fxScene, sparse, belfry, ground: groundScene };
export const SCENE_NAMES = ['crowd', 'burrow', 'works', 'camp', 'mockup', 'closeups', 'fx', 'hud', 'sparse', 'portraits', 'belfry', 'ground'];
