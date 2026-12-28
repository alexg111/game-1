// The four classes: attribute growth, traits, the class ability and the starter gear.

import { CLASS } from '../shared/contracts.js';

const deepFreeze = (value) => {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(deepFreeze);
  }
  return value;
};

/** The four attributes, in the order the camp shows them. */
export const ATTRIBUTES = Object.freeze(['might', 'guard', 'haste', 'arcana']);

/** What one point of each attribute does. Percentages are fractions: 0.01 is 1%. */
export const ATTRIBUTE_EFFECTS = deepFreeze({
  might: { weaponDamage: 0.01 }, // primary and heavy damage
  guard: { maxHealth: 4, damageReduction: 0.001 },
  haste: { attackSpeed: 0.004, moveSpeed: 0.0015 },
  arcana: { abilityPower: 0.01, elementPower: 0.01 },
});

/** A hero's numbers before class, level, talents and gear. Starting values from docs/ARCHITECTURE.md. */
export const HERO_BASE = deepFreeze({
  maxHealth: 100,
  damageReduction: 0,
  moveSpeed: 330,
  jumpSpeed: 880,
  airJumps: 0,
  groundMove: 'dash', // what the dodge is without boots
  airMove: 'none',
  dodgeCooldown: 0.9,
  critChance: 0.05,
  critMult: 2,
  shoveDamage: 4, // at level 1; it grows with level like a weapon does
  shoveKnockback: 420,
  slamPower: 1, // multiplier on slam and shockwave damage
  fervorGain: 1,
  abilityGain: 1,
  pickupRadius: 110,
  goldFind: 1,
  xpGain: 1,
  foodFind: 1,
  healOnKill: 0,
  thorns: 0,
  dmgVsSpawner: 1,
  dmgVsElite: 1,
  dmgAirborne: 1,
  dmgFullHealth: 1,
  dmgHighFervor: 1,
  dmgLowHealth: 1,
  dmgVsAiling: 1,
  dmgFar: 1,
});

/**
 * @typedef {Object} ClassDef
 * @property {string} id
 * @property {string} name
 * @property {string} archetype
 * @property {string} blurb        one or two short sentences, narrator's voice
 * @property {{might:number, guard:number, haste:number, arcana:number}} growth  attribute points gained per level
 * @property {{attackWhileDodging:boolean, airJumps:number, closeRangeBonus:number, elementLast:number, shield:null|{arc:number}, text:string}} traits
 * @property {{id:string, name:string, text:string, power:number, duration:number, chargeNeeded:number}} ability
 * @property {number} blow       HeroStats.blow at level 1: what abilities, moves and most perks go by
 * @property {string} starterPrimary  base id of the class's plain weapon: what a hero with no primary equipped throws
 * @property {string[]} starterGear  base ids of the common items a new character starts with, one a slot
 * @property {string[]} families   primary weapon families, for the loadout screen
 */

/**
 * Every class by id. The table has no prototype, so only real class ids find anything in it.
 * @type {Object<string, ClassDef>}
 */
export const CLASSES = deepFreeze(Object.assign(Object.create(null), {
  [CLASS.FLETCHER]: {
    id: CLASS.FLETCHER,
    name: 'Fletcher',
    archetype: 'Archer',
    blurb: 'Technically an archer. In practice, a moving target that shoots back.',
    growth: { might: 3, guard: 2, haste: 5, arcana: 2 },
    traits: { attackWhileDodging: true, airJumps: 1, closeRangeBonus: 1, elementLast: 1, shield: null, text: 'Can attack while dodging. One extra air jump.' },
    ability: { id: 'volley', name: 'Volley', text: 'Arrows rain on everything ahead for 2 seconds.', power: 2, duration: 2, chargeNeeded: 100 },
    blow: 10,
    starterPrimary: 'shortbow',
    starterGear: ['shortbow', 'firepot'],
    families: ['shortbow', 'longbow', 'crossbow', 'knife', 'string', 'bird'],
  },
  [CLASS.REAVER]: {
    id: CLASS.REAVER,
    name: 'Reaver',
    archetype: 'Warrior',
    blurb: 'Takes an axe to problems. Most problems do not come back.',
    growth: { might: 5, guard: 3, haste: 2, arcana: 2 },
    traits: { attackWhileDodging: false, airJumps: 0, closeRangeBonus: 1.3, elementLast: 1, shield: null, text: '30% more damage to enemies within arm\'s reach.' },
    ability: { id: 'whirl', name: 'Whirl', text: 'Spin for 3 seconds, hitting everything close and knocking shots away.', power: 1.2, duration: 3, chargeNeeded: 100 },
    blow: 10,
    starterPrimary: 'handaxe',
    starterGear: ['handaxe', 'powderkeg'],
    families: ['handaxe', 'greataxe', 'hammer', 'peal', 'spray'],
  },
  [CLASS.HEXER]: {
    id: CLASS.HEXER,
    name: 'Hexer',
    archetype: 'Wizard',
    blurb: 'Reads a great deal. Sets fire to most of it.',
    growth: { might: 2, guard: 2, haste: 3, arcana: 5 },
    traits: { attackWhileDodging: false, airJumps: 0, closeRangeBonus: 1, elementLast: 1.5, shield: null, text: 'Elemental effects last 50% longer.' },
    ability: { id: 'cataclysm', name: 'Cataclysm', text: 'For 3 seconds your weapon\'s element comes down all over the screen, or lightning if it has none.', power: 1, duration: 3, chargeNeeded: 100 },
    blow: 12,
    starterPrimary: 'hazelwand',
    starterGear: ['hazelwand', 'thunderhorn'],
    families: ['wand', 'staff', 'censer', 'tome', 'glass', 'jar'],
  },
  [CLASS.WARDEN]: {
    id: CLASS.WARDEN,
    name: 'Warden',
    archetype: 'Shield-bearer',
    blurb: 'Stands in the way, professionally.',
    growth: { might: 3, guard: 5, haste: 2, arcana: 2 },
    traits: { attackWhileDodging: false, airJumps: 0, closeRangeBonus: 1, elementLast: 1, shield: { arc: 55 }, text: 'A shield stops shots from the front, except while you attack or hold an attack.' },
    ability: { id: 'bulwark', name: 'Bulwark', text: 'Plant a banner with a thump that flattens whatever is close. For 8 seconds you and your allies take half damage near it, and the dead go for it instead of you.', power: 6, duration: 8, chargeNeeded: 100 },
    blow: 13,
    starterPrimary: 'javelin',
    starterGear: ['javelin', 'ballistabolt'],
    families: ['javelin', 'dart', 'harpoon', 'door', 'charge'],
  },
}));

/** Class ids in camp order. */
export const CLASS_IDS = Object.freeze([CLASS.FLETCHER, CLASS.REAVER, CLASS.HEXER, CLASS.WARDEN]);

/**
 * Attribute points of a class at a level: growth x (level - 1), so level 1 has none.
 * @param {string} classId
 * @param {number} level
 * @returns {{might:number, guard:number, haste:number, arcana:number}}
 */
export function attributesAt(classId, level) {
  const growth = (CLASSES[classId] || CLASSES[CLASS.FLETCHER]).growth;
  const levels = Math.max(0, Math.floor(level) - 1);
  return { might: growth.might * levels, guard: growth.guard * levels, haste: growth.haste * levels, arcana: growth.arcana * levels };
}
