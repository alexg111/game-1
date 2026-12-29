// What one hero side knows about everything it does not own: the horde (enemies, spawners, gates, beats)
// and the other heroes. All of it comes from the link. Positions are blended from where a thing is drawn now
// to where its newest state puts it, over the time between the two newest states, so at the solo link
// settings (a state every tick) the newest state is shown as it is, and over a slower link things glide.

import { HORDE_PEER } from '../shared/contracts.js';
import { TUNING } from '../data/tuning.js';
import { BELL, ENEMIES, SPAWNER, bodyHeight, isHidden } from '../data/enemies.js';

const MAX_GAP = 0.25; // never stretch a blend longer than this

/** An empty picture of the world. `kinds`: what each kind of enemy is like there (kindsOf in data/enemies.js). */
export function createSeen(kinds = ENEMIES) {
  return {
    kinds,
    horde: null, // newest horde state
    hordeSeq: 0,
    hordeAt: 0, // hero clock when it arrived
    hordeGap: 0, // time between the two newest arrivals
    enemies: [], // records in horde order: everybody who can be hit
    hidden: [], // and who cannot just now (ENEMIES.hides): shown, and nothing else
    enemyById: new Map(),
    spawners: [],
    spawnerById: new Map(),
    traps: [],
    standing: [], // spawners and traps: what there is to hit besides enemies
    others: new Map(), // hero id -> record
    otherList: [],
  };
}

/** The box a hero's projectiles are tested against: the art's size where the data gives one, else the body. */
const targetW = (def) => def.hitW || def.w;
const targetH = (def) => def.hitH || def.h;

function enemyRecord(wire, kinds) {
  const def = kinds[wire.type];
  return {
    id: wire.id, type: wire.type, def, w: targetW(def), h: targetH(def), spawner: false,
    x: wire.x, y: wire.y, px: wire.x, py: wire.y, cx: wire.x, cy: wire.y,
    vx: wire.vx, facing: wire.facing, hp: wire.hp, max: wire.max, state: wire.state, stateT: wire.stateT,
    elite: wire.elite, elite2: wire.elite2 || null, atk: wire.atk, atkSeen: wire.atk, swingT: 0,
    burn: 0, frost: 0, shock: 0, blight: 0, barbs: 0, shield: false, scale: 1, old: false, champion: false, aim: null, cheered: false, bag: 0, wound: 0, safe: false, broken: 0, caught: null, graspT: 0,
    hurtAt: -99, bornAt: 0,
  };
}

/**
 * Take in a newer horde state, if the link has one. Returns the fresh state, or null if nothing new arrived.
 * `onNewEnemy(record)` is called for each enemy seen for the first time.
 */
export function receiveHorde(seen, peers, t, dt, onNewEnemy) {
  const entry = peers.get(HORDE_PEER);
  if (!entry || entry.seq === seen.hordeSeq) return null;
  const state = entry.state;
  const first = seen.horde === null;
  seen.hordeGap = first ? dt : Math.min(MAX_GAP, Math.max(dt, t - seen.hordeAt));
  seen.hordeAt = t;
  seen.hordeSeq = entry.seq;
  seen.horde = state;

  const old = seen.enemyById;
  const byId = new Map();
  const list = [];
  const hidden = [];
  const wires = state.enemies;
  for (let i = 0; i < wires.length; i++) {
    const wire = wires[i];
    let rec = old.get(wire.id);
    if (!rec) {
      rec = enemyRecord(wire, seen.kinds);
      rec.bornAt = t;
      if (onNewEnemy) onNewEnemy(rec);
    } else {
      if (rec.type !== wire.type) { // a bone pile got back up
        rec.type = wire.type;
        rec.def = seen.kinds[wire.type];
        rec.w = targetW(rec.def);
        rec.h = targetH(rec.def);
        rec.atkSeen = wire.atk;
      }
      if (wire.hp < rec.hp) rec.hurtAt = t;
      rec.px = rec.x;
      rec.py = rec.y;
      rec.cx = wire.x;
      rec.cy = wire.y;
      rec.vx = wire.vx;
      rec.facing = wire.facing;
      rec.hp = wire.hp;
      rec.max = wire.max;
      rec.state = wire.state;
      rec.stateT = wire.stateT;
      rec.elite = wire.elite;
      rec.atk = wire.atk;
    }
    rec.burn = wire.burn || 0;
    rec.frost = wire.frost || 0;
    rec.shock = wire.shock || 0;
    rec.blight = wire.blight || 0;
    rec.barbs = wire.barbs || 0;
    rec.shield = wire.shield === true;
    rec.champion = wire.champion === true;
    rec.cheered = wire.cheered === true;
    rec.bag = wire.bag || 0;
    rec.wound = wire.wound || 0;
    rec.safe = wire.safe === true;
    rec.broken = wire.broken || 0;
    rec.caught = wire.caught || null;
    rec.aim = typeof wire.aim === 'number' ? wire.aim : null;
    rec.scale = wire.scale || 1;
    rec.old = wire.old === true;
    if (rec.scale !== 1 || rec.def.lowH) {
      const low = bodyHeight(rec.type, rec.state) !== rec.def.h; // dug in: only the hat shows
      rec.w = targetW(rec.def) * rec.scale;
      rec.h = (low ? rec.def.lowH : targetH(rec.def)) * rec.scale;
    }
    byId.set(wire.id, rec);
    (isHidden(rec.type, rec.state) ? hidden : list).push(rec);
  }
  seen.enemies = list;
  seen.hidden = hidden;
  seen.enemyById = byId;

  const spawners = [];
  for (let i = 0; i < state.spawners.length; i++) {
    const wire = state.spawners[i];
    let rec = seen.spawnerById.get(wire.id);
    if (!rec) {
      rec = {
        id: wire.id, type: 'spawner', spawner: true, elite: null, bell: wire.bell === true, w: wire.bell ? BELL.w : SPAWNER.w, h: wire.bell ? BELL.h : SPAWNER.h,
        x: wire.x, y: wire.y, zone: wire.zone, hp: wire.hp, max: wire.max, stage: wire.stage, dead: wire.dead, hurtAt: -99,
      };
      seen.spawnerById.set(wire.id, rec);
    } else {
      if (wire.hp < rec.hp) rec.hurtAt = t;
      rec.hp = wire.hp;
      rec.stage = wire.stage;
      rec.dead = wire.dead;
    }
    spawners.push(rec);
  }
  seen.spawners = spawners;
  seen.traps = state.traps.map((wire) => {
    const { w, h } = TUNING.traps[wire.kind];
    const was = seen.traps.find((r) => r.id === wire.id);
    const { x, y } = was || wire;
    return {
      ...wire, type: wire.kind, trap: true, w, h, x, y, px: x, py: y, cx: wire.x, cy: wire.y, hurtAt: was ? (wire.hp < was.hp ? t : was.hurtAt) : -99,
      spawner: false, dead: wire.kind === 'rope' && wire.state === 'hang', // it only swings out of the way
      elite: null, facing: 1, burn: 0, frost: 0, shock: 0, blight: 0, shield: false,
    };
  });
  seen.standing = [...spawners, ...seen.traps];
  return state;
}

/** Take in newer states of the other heroes. */
export function receiveHeroes(seen, peers, me, t, dt) {
  let changed = false;
  for (const [id, entry] of peers) {
    if (id === HORDE_PEER || id === me) continue;
    let rec = seen.others.get(id);
    const s = entry.state;
    if (!rec) {
      rec = { id, seq: 0, at: t, gap: dt, state: s, x: s.x, y: s.y, px: s.x, py: s.y };
      seen.others.set(id, rec);
      changed = true;
    }
    if (entry.seq === rec.seq) continue;
    rec.gap = rec.seq === 0 ? dt : Math.min(MAX_GAP, Math.max(dt, t - rec.at));
    rec.at = t;
    rec.seq = entry.seq;
    rec.state = s;
    rec.px = rec.x;
    rec.py = rec.y;
  }
  if (seen.others.size !== peers.size - (peers.has(HORDE_PEER) ? 1 : 0)) {
    for (const id of seen.others.keys()) if (!peers.has(id)) { seen.others.delete(id); changed = true; }
  }
  if (changed) seen.otherList = [...seen.others.values()];
}

/** Move every seen thing one tick along its blend. Call once per hero step, after receiving. */
export function blendSeen(seen, t, dt) {
  const a = seen.hordeGap > 0 ? Math.min(1, (t - seen.hordeAt + dt) / seen.hordeGap) : 1;
  for (const enemies of [seen.enemies, seen.hidden]) {
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      e.x = e.px + (e.cx - e.px) * a;
      e.y = e.py + (e.cy - e.py) * a;
    }
  }
  for (const p of seen.traps) {
    p.x = p.px + (p.cx - p.px) * a;
    p.y = p.py + (p.cy - p.py) * a;
  }
  const others = seen.otherList;
  for (let i = 0; i < others.length; i++) {
    const o = others[i];
    const b = Math.min(1, (t - o.at + dt) / o.gap);
    o.x = o.px + (o.state.x - o.px) * b;
    o.y = o.py + (o.state.y - o.py) * b;
  }
}
