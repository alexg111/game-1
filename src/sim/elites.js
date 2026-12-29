// Elites: any behaviour with four times the health and one modifier, or two at a harder tier (data/tiers.js).
//   shielded:  blocks hits from the front until it has stopped so many of them, or is hit from behind
//   molten:    leaves fire where it walks, and bursts when it dies
//   splitting: two smaller copies on death
//   hasted:    half as fast again: it moves and comes back to attack 50% faster (its tells and a charge stay as they are)
//   leeching:  heals the enemies around it whenever it lands a hit

import { ELITE_MOD } from '../shared/contracts.js';
import { TUNING } from '../data/tuning.js';

const L = TUNING.elite;
const MODS = Object.values(ELITE_MOD);
const MAX_HAZARDS = 40;

/** Does an enemy have this modifier, as its first or its second? For either side: it asks what both have of an enemy. */
export const hasMod = (e, mod) => e.elite === mod || e.elite2 === mod;

/** The modifier a director spawn in `zone` (0-based) gets: usually none. */
export function rollElite(H, zone) {
  if (zone < L.fromZone || H.rng.next() >= L.chance * H.tier.elites) return null;
  return MODS[Math.floor(H.rng.next() * MODS.length)];
}

/** The second modifier of an elite that has `mod`: another one, at a tier where they have two. Never leeching for a champion, who would get a quarter of all that health back with every blow. */
export function rollSecond(H, mod, champion) {
  if (H.tier.mods < 2) return null;
  const others = MODS.filter((other) => other !== mod && !(champion && other === ELITE_MOD.LEECHING));
  return others[Math.floor(H.rng.next() * others.length)];
}

/** Turn a freshly spawned enemy into an elite. `healthMult` is 5 unless a zone lock says otherwise. */
export function makeElite(e, mod, second, healthMult = L.healthMult) {
  e.elite = mod;
  e.elite2 = second;
  e.maxHp *= healthMult;
  e.hp = e.maxHp;
  e.canPile = false;
  if (hasMod(e, ELITE_MOD.HASTED)) e.haste = L.hasteMult;
  if (hasMod(e, ELITE_MOD.SHIELDED)) e.shield = true;
  if (hasMod(e, ELITE_MOD.MOLTEN)) e.trailT = L.moltenTrailEvery;
}

function addHazard(H, x, y) {
  if (H.hazards.length >= MAX_HAZARDS) H.hazards.shift();
  H.hazards.push({ id: H.nextId++, x, y, r: L.moltenFireRadius, ttl: L.moltenFireTime, damage: L.moltenFireDamage * H.damageScale, element: 'fire' });
}

/** Per-tick elite upkeep: a molten elite leaves a patch of fire behind as it walks. */
export function stepElite(H, e) {
  if (!hasMod(e, ELITE_MOD.MOLTEN)) return;
  e.trailT -= H.dt;
  if (e.trailT > 0 || !e.onGround) return;
  e.trailT = L.moltenTrailEvery;
  addHazard(H, e.x, e.y);
}

/** Fire patches burn out. */
export function stepHazards(H) {
  const hazards = H.hazards;
  let kept = 0;
  for (let i = 0; i < hazards.length; i++) {
    hazards[i].ttl -= H.dt;
    if (hazards[i].ttl > 0) hazards[kept++] = hazards[i];
  }
  hazards.length = kept;
}

/** What an elite does as it dies. */
export function onEliteDeath(H, e) {
  if (hasMod(e, ELITE_MOD.MOLTEN)) {
    const burst = L.moltenBurst;
    H.explosions.push({ x: e.x, y: e.y - e.h / 2, r: burst.radius, damage: burst.heroDamage * H.damageScale, kind: 'molten', element: 'fire' }, H.t);
    addHazard(H, e.x, e.y);
  }
  if (hasMod(e, ELITE_MOD.SPLITTING)) {
    for (let i = 0; i < L.splitCopies; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const copy = H.spawn(e.type, e.x + side * 16, e.y, {
        state: 'move', from: 'split', inert: e.inert, pile: false, count: false, zone: e.zone,
        hp: H.healthOf(e.def) * L.splitHealth,
      });
      copy.scale = L.splitScale;
      copy.w = e.def.w * L.splitScale;
      copy.h = e.def.h * L.splitScale;
      copy.vx = side * 120;
      copy.vy = -260;
      copy.knockT = 0.25;
    }
  }
}

/** A leeching elite has landed a hit: everything near it, itself included, gets health back. A champion has far too much of it to be given a quarter by somebody else. */
export function leech(H, e) {
  const enemies = H.enemies;
  for (let i = 0; i < enemies.length; i++) {
    const o = enemies[i];
    if (o.dead || o.dying || (o.champion && o !== e) || Math.abs(o.x - e.x) > L.leechRadius || Math.abs(o.y - e.y) > L.leechRadius) continue;
    o.hp = Math.min(o.maxHp, o.hp + o.maxHp * L.leechHealShare);
  }
}
