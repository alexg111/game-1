// Baseline HeroStats for each class, so the simulation, its tests and smoke tools run without
// src/game. The game task computes real stats of the same shape from class, level, talents and gear.

import { NO_PERKS } from '../shared/contracts.js';

const BASE = () => ({
  classId: '', level: 1, maxHealth: 100, damageReduction: 0, moveSpeed: 330, jumpSpeed: 880, airJumps: 0,
  groundMove: 'dash', airMove: 'none', dodgeCooldown: 0.9, critChance: 0.05, critMult: 2,
  blow: undefined, // whatever the primary deals, so that a test need only say what its weapon does
  primary: null, heavy: null, ability: null,
  shoveDamage: 4, shoveKnockback: 420, slamPower: 1, fervorGain: 1, abilityGain: 1, pickupRadius: 110,
  goldFind: 1, xpGain: 1, foodFind: 1, healOnKill: 0, thorns: 0,
  dmgVsSpawner: 1, dmgVsElite: 1, dmgAirborne: 1, dmgFullHealth: 1, dmgHighFervor: 1, dmgLowHealth: 1, dmgFar: 1, closeRangeBonus: 1,
  attackWhileDodging: false, elementLast: 1, dmgVsAiling: 1, shield: null, taunt: 0, aura: { damage: 0, haste: 0, guard: 0 },
  perks: { ...NO_PERKS },
  look: null,
});

const WEAPON = (over) => ({
  id: 'weapon', mode: 'auto', path: 'straight', damage: 10, interval: 0.22, count: 1, spread: 0, speed: 1100, gravity: 0,
  life: 0.8, pierce: 0, beyond: 0, ricochet: 0, size: 4, knockback: 60, burstCount: 1, burstGap: 0, chargeTime: 0, chargeMult: 1,
  blastRadius: 0, grow: 0, pull: 0, pin: 0, chill: 0, chop: 0, barbs: 0, trail: null, seek: 0, again: 0, out: 0, homeward: false, hops: 0, orbit: 0, ramp: 0, braces: 0, carry: false, swats: false, sentry: null, boot: null, feeds: 0, element: null, elementPower: 0, ...over,
});

const CLASSES = {
  // Fast, long-range, critical hits. Trait: can attack while dodging; one extra air jump.
  fletcher: () => ({
    ...BASE(),
    classId: 'fletcher',
    airJumps: 1,
    critChance: 0.1,
    attackWhileDodging: true,
    primary: WEAPON({ id: 'shortbow' }),
    heavy: {
      id: 'firepot', kind: 'lob', damage: 60, blastRadius: 110, charges: 3, uses: 1, cooldown: 1.5, fuse: 0, stun: 0, snare: 0, knockback: 260,
      pool: { duration: 3, dps: 15, radius: 90 }, drink: null, element: 'fire', elementPower: 1,
    },
    ability: { id: 'volley', power: 3.5, duration: 2, chargeNeeded: 100 },
    look: { primary: 'shortbow', heavy: 'firepot', helm: null, armor: null, boots: null, cloak: null },
  }),
  // Slow, heavy, piercing. Trait: 30% more damage to enemies within arm's reach.
  reaver: () => ({
    ...BASE(),
    classId: 'reaver',
    maxHealth: 130,
    moveSpeed: 310,
    closeRangeBonus: 1.3,
    primary: WEAPON({ id: 'handaxe', path: 'arc', damage: 16, interval: 0.36, speed: 820, gravity: 900, life: 0.9, pierce: 1, size: 9, knockback: 140 }),
    heavy: {
      id: 'powderkeg', kind: 'placed', damage: 90, blastRadius: 150, charges: 2, uses: 1, cooldown: 2, fuse: 1.2, stun: 0.5, snare: 0, knockback: 420,
      pool: null, drink: null, element: null, elementPower: 0,
    },
    ability: { id: 'whirl', power: 1.6, duration: 3, chargeNeeded: 100 },
    look: { primary: 'handaxe', heavy: 'powderkeg', helm: null, armor: null, boots: null, cloak: null },
  }),
  // Elemental bolts that splash. Trait: elemental effects last 50% longer.
  hexer: () => ({
    ...BASE(),
    classId: 'hexer',
    elementLast: 1.5,
    primary: WEAPON({ id: 'hazelwand', damage: 12, interval: 0.27, speed: 800, life: 0.75, size: 7, knockback: 40, blastRadius: 40, element: 'fire', elementPower: 0.6 }),
    heavy: {
      id: 'thunderhorn', kind: 'cone', damage: 25, blastRadius: 260, charges: 3, uses: 1, cooldown: 1.5, fuse: 0, stun: 2, snare: 0, knockback: 640,
      pool: null, drink: null, element: null, elementPower: 0,
    },
    ability: { id: 'cataclysm', power: 1, duration: 3, chargeNeeded: 100 },
    look: { primary: 'hazelwand', heavy: 'thunderhorn', helm: null, armor: null, boots: null, cloak: null },
  }),
  // Straight, long, piercing. Trait: a shield stops shots from the front while she is not attacking.
  warden: () => ({
    ...BASE(),
    classId: 'warden',
    shield: { arc: 55 },
    primary: WEAPON({ id: 'javelin', damage: 13, interval: 0.3, speed: 1000, life: 0.9, pierce: 2, size: 6, knockback: 120 }),
    heavy: {
      id: 'ballistabolt', kind: 'bolt', damage: 100, blastRadius: 0, charges: 2, uses: 1, cooldown: 1.2, fuse: 0, stun: 0, snare: 0, knockback: 520,
      pool: null, drink: null, element: null, elementPower: 0,
    },
    ability: { id: 'bulwark', power: 6, duration: 8, chargeNeeded: 100 },
    look: { primary: 'javelin', heavy: 'ballistabolt', helm: null, armor: null, boots: null, cloak: null },
  }),
};

/**
 * Baseline level-1 stats with every HeroStats field filled. A fresh object on every call.
 * @param {'fletcher'|'reaver'|'hexer'|'warden'} [classId]
 * @returns {import('../shared/contracts.js').HeroStats}
 */
export function testHeroStats(classId = 'fletcher') {
  const make = CLASSES[classId];
  if (!make) throw new Error(`testHeroStats: no baseline for "${classId}" (only ${Object.keys(CLASSES).join(', ')})`);
  return make();
}
