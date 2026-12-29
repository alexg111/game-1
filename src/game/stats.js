// HeroStats: everything the simulation knows about a hero, worked out from class, level, talents and gear.
// The simulation never sees items, talents or saves, so every field of the contract is filled here.
//
// Order of work:
//   1. the class at this level: base numbers plus what Guard and Haste give the hero directly
//   2. gear: the equipped primary and heavy become the weapon specs; what each base does when worn, and a legendary's power
//   3. rolled bonuses of everything worn, as one layer
//   4. talents, as one layer (so gear and talents multiply with each other)
//   5. Might, Haste and Arcana on the weapons, ability and shove
//   6. caps (STAT_LIMITS) and rounding

import { CLASS, NO_PERKS, SLOT } from '../shared/contracts.js';
import { itemScale } from '../shared/scaling.js';
import { ATTRIBUTE_EFFECTS, CLASSES, HERO_BASE, attributesAt } from '../data/classes.js';
import { BASE_BY_ID } from '../data/items.js';
import { AFFIX_BY_ID } from '../data/affixes.js';
import { TALENT_BY_ID } from '../data/talents.js';
import { TUNING } from '../data/tuning.js';
import { legendaryOf } from './items.js';
import { ONE_BLOW, affixMods, applyMods, baseMods, clampLevel, heavyAt, weaponAt } from './modifiers.js';

const deepFreeze = (value) => {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(deepFreeze);
  }
  return value;
};

/**
 * The lowest and highest value of every number in HeroStats, applied last. Most are far from anything real
 * gear reaches; the ones that bite are damage reduction (0.6), critical chance, move speed, the dodge
 * cooldown (a shorter one would mean being immune most of the time) and projectiles per shot.
 */
export const STAT_LIMITS = deepFreeze({
  maxHealth: [1, 5000],
  damageReduction: [0, 0.6],
  moveSpeed: [200, 560],
  jumpSpeed: [700, 1150],
  airJumps: [0, 3],
  dodgeCooldown: [0.5, 2],
  critChance: [0, 0.75],
  critMult: [1, 5],
  blow: [1, 100000],
  shoveDamage: [0, 100000],
  shoveKnockback: [0, 1500],
  slamPower: [0.5, 3],
  fervorGain: [0.5, 3],
  abilityGain: [0.5, 3],
  pickupRadius: [40, 400],
  goldFind: [0.5, 4],
  xpGain: [0.5, 3],
  foodFind: [0.5, 4],
  healOnKill: [0, 100],
  thorns: [0, 10000],
  dmgVsSpawner: [0.5, 3],
  dmgVsElite: [0.5, 3],
  dmgAirborne: [0.5, 3],
  dmgFullHealth: [0.5, 3],
  dmgHighFervor: [0.5, 3],
  dmgLowHealth: [0.5, 3],
  dmgVsAiling: [0.5, 3],
  dmgFar: [0.5, 3],
  closeRangeBonus: [1, 2],
  elementLast: [0.5, 3],
  shield: { arc: [0, 90] },
  taunt: [0, 1000],
  aura: { damage: [0, 1], haste: [0, 1], guard: [0, 0.5] },
  primary: {
    damage: [1, 100000], interval: [0.06, 5], count: [1, 12], spread: [0, 200], speed: [200, 3000], gravity: [0, 4000],
    life: [0.1, 10], pierce: [0, 12], ricochet: [0, 5], size: [1, 60], knockback: [0, 2000], burstCount: [1, 6],
    burstGap: [0, 0.5], chargeTime: [0, 2], chargeMult: [1, 10], blastRadius: [0, 400],
    grow: [0, 400], pull: [0, 2000], pin: [0, 3], chill: [0, 1], chop: [0, 300], barbs: [0, 3], elementPower: [0, 5],
    seek: [0, 720], again: [0, 3], out: [0, 8], hops: [0, 8], orbit: [0, 250], ramp: [0, 3], braces: [0, 0.9], feeds: [0, 0.05],
    trail: { duration: [0.5, 10], radius: [10, 300], share: [0, 3] },
    sentry: { life: [1, 60], every: [0.1, 5], range: [10, 800] },
    boot: { more: [0, 2], most: [1, 20] },
  },
  heavy: {
    damage: [0, 1000000], blastRadius: [0, 600], charges: [1, 6], uses: [1, 20], cooldown: [0.1, 10], fuse: [0, 5], stun: [0, 6], snare: [0, 6],
    knockback: [0, 3000], elementPower: [0, 5],
    pool: { duration: [0.5, 15], dps: [0, 100000], radius: [10, 400] },
    drink: { healPct: [0, 1], over: [0.5, 10], haste: [0, 1], time: [1, 20] },
  },
  ability: { power: [0.1, 20], duration: [0.5, 10], chargeNeeded: [20, 500] },
  perks: {
    splitOnHit: [0, 4],
    dodgeBurst: [0, 16],
    nthShotBlast: { n: [2, 12], radius: [20, 300], mult: [0.5, 5] },
    lowHealthFrenzy: { below: [0.05, 0.9], haste: [0, 2], healPct: [0, 0.2] },
    killBlast: { radius: [20, 300], mult: [0, 5] },
    pierceGrowth: [0, 2],
    rally: { every: [0.2, 10], mult: [0, 5], healPct: [0, 0.2] },
    thunderclap: { radius: [20, 400], mult: [0, 5], stun: [0, 4], every: [1, 60] },
    floatHaste: [0, 2],
    leavesMud: [0, 10],
    backCover: [0, 0.9],
  },
});

/** Numbers that are counts: rounded to whole numbers. Everything else is rounded to four decimals. */
const WHOLE = new Set(['maxHealth', 'airJumps', 'count', 'pierce', 'ricochet', 'burstCount', 'charges', 'splitOnHit', 'dodgeBurst', 'n', 'out', 'hops']);

const SLOT_ORDER = [SLOT.PRIMARY, SLOT.HEAVY, SLOT.HELM, SLOT.ARMOR, SLOT.BOOTS, SLOT.CLOAK, SLOT.TRINKET1, SLOT.TRINKET2];
const kindOf = (slot) => (slot === SLOT.TRINKET1 || slot === SLOT.TRINKET2 ? 'trinket' : slot);

/**
 * The items a character really wears: in the stash, of a known base, in a slot that fits, and for a primary,
 * of the character's class. Anything else is left out, so a broken reference can never break a hero.
 */
function wornItems(character, save, classId) {
  const stash = save && Array.isArray(save.stash) ? save.stash : [];
  const equipped = character.equipped && typeof character.equipped === 'object' ? character.equipped : {};
  const worn = [];
  const seen = new Set();
  for (const slot of SLOT_ORDER) {
    const uid = equipped[slot];
    if (uid === null || uid === undefined || seen.has(uid)) continue;
    const item = stash.find((entry) => entry && entry.uid === uid);
    const base = item ? BASE_BY_ID[item.base] : undefined;
    if (!base || base.slot !== kindOf(slot) || (base.classId && base.classId !== classId)) continue;
    seen.add(uid);
    worn.push({ slot, item, base, ilvl: clampLevel(item.ilvl) });
  }
  return worn;
}

/** The rolled bonuses of one worn item as modifiers. Unknown, misplaced and unreadable bonuses are skipped. */
function rolledMods(item, base) {
  const mods = [];
  if (!Array.isArray(item.affixes)) return mods;
  for (const entry of item.affixes) {
    const affix = entry ? AFFIX_BY_ID[entry.id] : undefined;
    if (affix && affix.slots.includes(base.slot) && Number.isFinite(entry.value)) mods.push(...affixMods(affix, entry.value, base.slot));
  }
  return mods;
}

/** A character's talent ranks as modifiers: each talent's per-rank values times its rank. */
function talentMods(classId, talents) {
  const mods = [];
  if (!talents || typeof talents !== 'object') return mods;
  for (const [id, rawRank] of Object.entries(talents)) {
    const entry = TALENT_BY_ID[id];
    if (!entry || entry.classId !== classId) continue;
    const rank = Math.min(entry.talent.maxRank, Math.floor(Number(rawRank)));
    if (!(rank >= 1)) continue;
    for (const mod of entry.talent.mods) {
      mods.push({ stat: mod.stat, op: mod.op, value: typeof mod.value === 'number' && mod.op !== 'perk' ? mod.value * rank : mod.value });
    }
  }
  return mods;
}

/** Clamp every number to its limits and round it; a number that went wrong becomes its floor. */
function tidy(object, limits) {
  for (const [key, range] of Object.entries(limits)) {
    const value = object[key];
    if (Array.isArray(range)) {
      const safe = Math.min(range[1], Math.max(range[0], Number.isFinite(value) ? value : range[0]));
      object[key] = WHOLE.has(key) ? Math.round(safe) : Number(safe.toFixed(4));
    } else if (value && typeof value === 'object') {
      tidy(value, range);
    }
  }
}

/**
 * Work out a character's HeroStats.
 * @param {import('../shared/contracts.js').Character} character
 * @param {import('../shared/contracts.js').Save} save  only `stash` is read, to find the equipped items
 * @returns {import('../shared/contracts.js').HeroStats}  fresh plain data: every contract field, finite and capped
 */
export function computeHeroStats(character, save) {
  const who = character && typeof character === 'object' ? character : {};
  const cls = CLASSES[who.classId] || CLASSES[CLASS.FLETCHER];
  const level = clampLevel(who.level);
  const attrs = attributesAt(cls.id, level);
  const worn = wornItems(who, save, cls.id);
  const wornIn = (slot) => worn.find((entry) => entry.slot === slot);
  const lookOf = (slot) => (wornIn(slot) ? wornIn(slot).base.id : null);

  // A hero always has a weapon: without one equipped, a plain one of the class's starter kind at the hero's level.
  if (!wornIn(SLOT.PRIMARY)) worn.unshift({ slot: SLOT.PRIMARY, item: { affixes: [] }, base: BASE_BY_ID[cls.starterPrimary], ilvl: level });
  const held = wornIn(SLOT.PRIMARY);
  const primary = weaponAt(held.base, held.ilvl);
  const carried = wornIn(SLOT.HEAVY);
  const heavy = carried ? heavyAt(carried.base, carried.ilvl) : null;
  const { ability } = cls;
  const drawn = { ...primary }; // before anything raises it

  const stats = {
    classId: cls.id,
    level,
    maxHealth: HERO_BASE.maxHealth + attrs.guard * ATTRIBUTE_EFFECTS.guard.maxHealth,
    damageReduction: HERO_BASE.damageReduction + attrs.guard * ATTRIBUTE_EFFECTS.guard.damageReduction,
    moveSpeed: HERO_BASE.moveSpeed * (1 + attrs.haste * ATTRIBUTE_EFFECTS.haste.moveSpeed),
    jumpSpeed: HERO_BASE.jumpSpeed,
    airJumps: HERO_BASE.airJumps + cls.traits.airJumps,
    groundMove: HERO_BASE.groundMove,
    airMove: HERO_BASE.airMove,
    dodgeCooldown: HERO_BASE.dodgeCooldown,
    critChance: HERO_BASE.critChance,
    critMult: HERO_BASE.critMult,
    blow: 0, // worked out below, once it is known how much everything has raised the weapon
    primary,
    heavy,
    ability: { id: ability.id, power: ability.power, duration: ability.duration, chargeNeeded: ability.chargeNeeded },
    shoveDamage: HERO_BASE.shoveDamage * itemScale(level),
    shoveKnockback: HERO_BASE.shoveKnockback,
    slamPower: HERO_BASE.slamPower,
    fervorGain: HERO_BASE.fervorGain,
    abilityGain: HERO_BASE.abilityGain,
    pickupRadius: HERO_BASE.pickupRadius,
    goldFind: HERO_BASE.goldFind,
    xpGain: HERO_BASE.xpGain,
    foodFind: HERO_BASE.foodFind,
    healOnKill: HERO_BASE.healOnKill,
    thorns: HERO_BASE.thorns,
    dmgVsSpawner: HERO_BASE.dmgVsSpawner,
    dmgVsElite: HERO_BASE.dmgVsElite,
    dmgAirborne: HERO_BASE.dmgAirborne,
    dmgFullHealth: HERO_BASE.dmgFullHealth,
    dmgHighFervor: HERO_BASE.dmgHighFervor,
    dmgLowHealth: HERO_BASE.dmgLowHealth,
    dmgVsAiling: HERO_BASE.dmgVsAiling,
    dmgFar: HERO_BASE.dmgFar,
    closeRangeBonus: cls.traits.closeRangeBonus,
    attackWhileDodging: cls.traits.attackWhileDodging,
    elementLast: cls.traits.elementLast,
    shield: cls.traits.shield && { ...cls.traits.shield },
    taunt: 0,
    aura: { damage: 0, haste: 0, guard: 0 },
    thornsShare: 0, // of the hero's blow: folded into thorns below
    perks: { ...NO_PERKS },
    look: {
      primary: primary.id, heavy: heavy ? heavy.id : null,
      helm: lookOf(SLOT.HELM), armor: lookOf(SLOT.ARMOR), boots: lookOf(SLOT.BOOTS), cloak: lookOf(SLOT.CLOAK),
    },
  };

  applyMods(stats, worn.flatMap((entry) => baseMods(entry.base, entry.ilvl)));
  applyMods(stats, worn.flatMap((entry) => legendaryOf(entry.item)?.mods || []));
  applyMods(stats, worn.flatMap((entry) => rolledMods(entry.item, entry.base)));
  applyMods(stats, talentMods(cls.id, who.talents));

  // Might on weapon damage, Haste on attack speed, Arcana on the ability and on whatever element is in play.
  const damage = 1 + attrs.might * ATTRIBUTE_EFFECTS.might.weaponDamage;
  const speed = 1 + attrs.haste * ATTRIBUTE_EFFECTS.haste.attackSpeed;
  const abilityPower = 1 + attrs.arcana * ATTRIBUTE_EFFECTS.arcana.abilityPower;
  const elementPower = 1 + attrs.arcana * ATTRIBUTE_EFFECTS.arcana.elementPower;
  primary.damage *= damage;
  primary.interval /= speed;
  primary.burstGap /= speed;
  primary.chargeTime /= speed;
  primary.again /= speed;
  if (primary.sentry) primary.sentry.every /= speed;
  // The next one waits for what has to come home, and what fends for itself strikes as often as it gets round: they fly by attack speed too.
  const quicker = drawn.interval / primary.interval;
  if (primary.homeward || primary.boot) {
    primary.speed *= quicker;
    primary.life /= quicker;
    primary.gravity *= quicker * quicker; // and what falls lands where it did
  } else if (primary.seek > 0 && primary.again > 0) {
    primary.speed *= quicker;
    primary.seek *= quicker;
  }
  primary.elementPower = primary.element ? primary.elementPower * elementPower : 0;
  if (heavy) {
    heavy.damage *= damage;
    if (heavy.pool) heavy.pool.dps *= damage;
    heavy.elementPower = heavy.element ? heavy.elementPower * elementPower : 0;
  }
  stats.ability.power *= abilityPower;
  stats.shoveDamage *= damage;
  stats.blow = cls.blow * itemScale(held.ilvl) * (primary.damage / drawn.damage);
  // A projectile more than the weapon comes with is worth as much on a shot as on a swing: a share more damage in all, divided among
  // however many there are. (The sim sees to what strikes one blow, and one more jar is one more jar.)
  if (primary.count > drawn.count && !ONE_BLOW.has(primary.path) && primary.path !== 'plant') {
    primary.damage *= ((1 + (primary.count - drawn.count) * TUNING.swing.extra) * drawn.count) / primary.count;
  }
  stats.thorns += stats.thornsShare * stats.blow;
  delete stats.thornsShare;

  tidy(stats, STAT_LIMITS);
  primary.beyond = primary.pierce - drawn.pierce;
  return stats;
}

/**
 * The bases a new character of a class starts with (the class's starterGear). None for a class nobody has heard of.
 * @param {string} classId
 * @returns {import('../data/items.js').ItemBase[]}
 */
export function starterGear(classId) {
  const cls = CLASSES[classId];
  return cls ? cls.starterGear.map((baseId) => BASE_BY_ID[baseId]).filter(Boolean) : [];
}

/**
 * HeroStats of a class at a level with its starter gear: each starter item as a common one of that item
 * level, nothing else worn, no talents. At level 1 this is exactly the hero of a new save.
 * @param {string} classId
 * @param {number} level
 * @returns {import('../shared/contracts.js').HeroStats}
 */
export function defaultHeroStats(classId, level) {
  const cls = CLASSES[classId] || CLASSES[CLASS.FLETCHER];
  const stash = starterGear(cls.id).map((base) => ({ uid: base.slot, base: base.id, ilvl: level, affixes: [] }));
  const equipped = Object.fromEntries(stash.map((item) => [item.uid, item.uid]));
  return computeHeroStats({ classId: cls.id, level, xp: 0, talents: {}, equipped }, { stash });
}
