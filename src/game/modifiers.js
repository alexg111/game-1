// Item and talent numbers: how a base or a bonus scales with item level, how modifiers change a hero, and
// how a modifier reads in plain words. Bases, bonuses and talents all describe their effects with the same
// small record, so one function applies them and one function words them:
//
//   { stat, op, value }
//   stat   a HeroStats field ('maxHealth'), or a field of its weapon, heavy, ability or perks
//          ('primary.damage', 'heavy.charges', 'ability.duration', 'perks.returning').
//          'attackSpeed' is shorthand for every time the primary goes by: see ATTACK_SPEED_FIELDS. 'damage' is
//          shorthand for the primary's, the heavy's and what the heavy leaves behind: see DAMAGE_FIELDS.
//   op     'add'  value is added
//          'pct'  the field is multiplied by 1 + the sum of the values (0.1 is +10%)
//          'rate' the field is divided by 1 + the sum of the values (a time made 10% faster)
//          'set'  the field becomes the value
//          'perk' a HeroPerks behaviour is switched on, or merged with the one already there

import { MAX_LEVEL, itemScale } from '../shared/scaling.js';
import { TUNING } from '../data/tuning.js';
import { weaponReach } from '../shared/math.js';

/** Percentages on gear grow by this share of their level-1 size per item level: x1.58 at level 30. */
export const PCT_GROWTH = 0.02;
/** Whole-number bonuses ('step') are worth one more from this item level. */
export const STEP_LEVEL = 16;

/** A level or item level as a whole number from 1 to MAX_LEVEL; anything unreadable is 1. */
export function clampLevel(level) {
  const n = Math.round(Number(level));
  return Number.isFinite(n) ? Math.min(MAX_LEVEL, Math.max(1, n)) : 1;
}

/** How much a percentage on an item of `ilvl` has grown since level 1. */
export const pctScale = (ilvl) => 1 + PCT_GROWTH * (ilvl - 1);

const decimalsOf = (step) => (step >= 1 ? 0 : Math.round(-Math.log10(step)));
const roundTo = (value, decimals) => Number(value.toFixed(decimals));

/** A raw level-1 bonus value carried to `ilvl` by the bonus's scaling rule and rounded to its step. */
function scaleAffixValue(affix, raw, ilvl) {
  const level = clampLevel(ilvl);
  let value = raw;
  if (affix.scale === 'item') value = raw * itemScale(level);
  else if (affix.scale === 'pct') value = raw * pctScale(level);
  else if (affix.scale === 'step') value = raw + (level >= STEP_LEVEL ? 1 : 0);
  return roundTo(value, decimalsOf(affix.step));
}

/**
 * The values a bonus can roll at an item level.
 * @param {import('../data/affixes.js').Affix} affix
 * @param {number} ilvl
 * @returns {{min:number, max:number}}
 */
export function affixRange(affix, ilvl) {
  return { min: scaleAffixValue(affix, affix.min, ilvl), max: scaleAffixValue(affix, affix.max, ilvl) };
}

/**
 * One roll of a bonus: `t` in 0..1 picks a point in its range.
 * @param {import('../data/affixes.js').Affix} affix
 * @param {number} ilvl
 * @param {number} t
 */
export function rollAffixValue(affix, ilvl, t) {
  return scaleAffixValue(affix, affix.min + (affix.max - affix.min) * t, ilvl);
}

/**
 * A primary base's weapon at an item level: damage grows by itemScale, everything else stays.
 * @param {import('../data/items.js').ItemBase} base
 * @param {number} ilvl
 * @returns {import('../shared/contracts.js').WeaponSpec}
 */
export function weaponAt(base, ilvl) {
  const { weapon } = base;
  return { ...weapon, damage: weapon.damage * itemScale(clampLevel(ilvl)), trail: weapon.trail && { ...weapon.trail }, sentry: weapon.sentry && { ...weapon.sentry }, boot: weapon.boot && { ...weapon.boot } };
}

/**
 * A heavy base's weapon at an item level: damage and pool damage grow by itemScale.
 * @param {import('../data/items.js').ItemBase} base
 * @param {number} ilvl
 * @returns {import('../shared/contracts.js').HeavySpec}
 */
export function heavyAt(base, ilvl) {
  const scale = itemScale(clampLevel(ilvl));
  const spec = base.heavy;
  return { ...spec, damage: spec.damage * scale, pool: spec.pool ? { ...spec.pool, dps: spec.pool.dps * scale } : null, drink: spec.drink && { ...spec.drink } };
}

/**
 * What wearing a base changes, at an item level. Values marked 'item' grow like weapon damage, 'pct' gently.
 * @param {import('../data/items.js').ItemBase} base
 * @param {number} ilvl
 * @returns {{stat:string, op:string, value:*}[]}
 */
export function baseMods(base, ilvl) {
  const level = clampLevel(ilvl);
  return base.mods.map((mod) => {
    if (!mod.scale) return { stat: mod.stat, op: mod.op, value: mod.value };
    const scaled = mod.value * (mod.scale === 'item' ? itemScale(level) : pctScale(level));
    return { stat: mod.stat, op: mod.op, value: roundTo(scaled, Number.isInteger(mod.value) ? 0 : 3) };
  });
}

/**
 * What one rolled bonus changes. On a heavy item a weapon bonus changes that heavy, not the primary.
 * @param {import('../data/affixes.js').Affix} affix
 * @param {number} value   the rolled value
 * @param {string} slot    the slot of the item it is on
 * @returns {{stat:string, op:string, value:*}[]}
 */
export function affixMods(affix, value, slot) {
  const mods = slot === 'heavy' && affix.heavyMods ? affix.heavyMods : affix.mods;
  return mods.map((mod) => ({ stat: mod.stat, op: mod.op, value: mod.value === undefined ? value : mod.value }));
}

const ATTACK_SPEED_FIELDS = ['primary.interval', 'primary.burstGap', 'primary.chargeTime', 'primary.again', 'primary.sentry.every'];
const DAMAGE_FIELDS = ['primary.damage', 'heavy.damage', 'heavy.pool.dps'];

/** The object and key a dotted stat path points at, or null when the path leads nowhere (no heavy equipped). */
function locate(stats, path) {
  const parts = path.split('.');
  let owner = stats;
  for (let i = 0; i < parts.length - 1; i++) {
    owner = owner[parts[i]];
    if (owner === null || typeof owner !== 'object') return null;
  }
  const key = parts[parts.length - 1];
  return key in owner ? [owner, key] : null;
}

/** Switch a perk on, or keep the better of two: more projectiles, the more frequent blast, the stronger frenzy. */
function mergePerk(perks, key, value) {
  if (!(key in perks)) return;
  const current = perks[key];
  if (typeof value === 'boolean') perks[key] = current || value;
  else if (typeof value === 'number') perks[key] = current + value;
  else if (key === 'nthShotBlast') {
    perks[key] = current
      ? { n: Math.min(current.n, value.n), radius: Math.max(current.radius, value.radius), mult: Math.max(current.mult, value.mult) }
      : { n: value.n, radius: value.radius, mult: value.mult };
  } else if (key === 'lowHealthFrenzy') {
    perks[key] = current
      ? { below: Math.max(current.below, value.below), haste: Math.max(current.haste, value.haste), healPct: Math.max(current.healPct, value.healPct) }
      : { below: value.below, haste: value.haste, healPct: value.healPct };
  } else perks[key] = { ...value }; // the rest come from one capstone each
}

/**
 * Apply one layer of modifiers to a hero's numbers, in place. Within a layer the order of the modifiers does
 * not matter: sets first, then everything added, then one multiplication and one division per field.
 * Layers (gear, bonuses, talents) multiply with each other.
 * @param {Object} stats  a HeroStats being built
 * @param {{stat:string, op:string, value:*}[]} mods
 */
export function applyMods(stats, mods) {
  const groups = new Map();
  const group = (stat) => {
    let g = groups.get(stat);
    if (!g) groups.set(stat, g = { set: undefined, add: 0, pct: 0, rate: 0 });
    return g;
  };
  for (const mod of mods) {
    if (mod.op === 'perk') mergePerk(stats.perks, mod.stat.slice('perks.'.length), mod.value);
    else if (mod.stat === 'attackSpeed') for (const field of ATTACK_SPEED_FIELDS) group(field).rate += mod.value;
    else if (mod.stat === 'damage') for (const field of DAMAGE_FIELDS) group(field).pct += mod.value;
    else if (mod.op === 'set') group(mod.stat).set = mod.value;
    else if (mod.op === 'add' || mod.op === 'pct' || mod.op === 'rate') group(mod.stat)[mod.op] += mod.value;
  }
  for (const [stat, g] of groups) {
    const at = locate(stats, stat);
    if (!at) continue;
    const [owner, key] = at;
    let value = g.set !== undefined ? g.set : owner[key];
    if (typeof value === 'number') value = ((value + g.add) * Math.max(0.1, 1 + g.pct)) / Math.max(0.2, 1 + g.rate);
    owner[key] = value;
  }
  return stats;
}

/** Shots, swings or blows a second. Charge weapons are measured at full charge, bursts over the whole burst-and-rest cycle. */
export function shotRate(weapon) {
  if (weapon.mode === 'burst') return weapon.burstCount / ((weapon.burstCount - 1) * weapon.burstGap + weapon.interval);
  if (weapon.path === 'plant') return 1 / weapon.sentry.every;
  if (weapon.again > 0 && weapon.path !== 'flail') return 1 / weapon.again; // it stays on them
  if (weapon.path === 'ball') return 1 / Math.max(weapon.interval, weaponReach(weapon) / weapon.speed); // off somebody half way there, and booted again
  const flight = weapon.out > 0 && weapon.path !== 'strew' ? (weapon.homeward ? 2 : 1) * weapon.life : 0; // there and back
  return 1 / (Math.max(weapon.interval, flight) + (weapon.mode === 'charge' ? weapon.chargeTime : 0));
}

/** The paths that are one blow, whatever the count: each projectile more makes it harder (TUNING.swing.extra). */
export const ONE_BLOW = new Set(['swing', 'ring', 'lance', 'flail']);

/** Damage of one shot or swing: every projectile, at full charge if it charges. What it leaves behind is not in it. */
export function shotDamage(weapon) {
  const count = ONE_BLOW.has(weapon.path) ? 1 + (weapon.count - 1) * TUNING.swing.extra : weapon.count;
  return weapon.damage * count * (weapon.mode === 'charge' ? weapon.chargeMult : 1);
}

/**
 * Damage per second of a primary against one target that stays put, every projectile hitting, with the barbs left in it and
 * whatever burns on the ground under it. Things that stay out are taken as all out, a beam as half way to its hottest, a lance
 * as at a run.
 * @param {import('../shared/contracts.js').WeaponSpec} weapon
 */
export function weaponDps(weapon) {
  const rate = shotRate(weapon);
  const barbs = Math.min(TUNING.barbs.max, rate * weapon.count * TUNING.barbs.time) * weapon.damage * weapon.barbs;
  const trail = weapon.trail ? shotDamage(weapon) * weapon.trail.share * weapon.trail.duration * rate : 0;
  const out = weapon.path === 'plant' || (weapon.seek > 0 && weapon.again > 0) ? weapon.out : 1;
  const back = weapon.homeward && weapon.hops === 0 && weapon.blastRadius === 0 ? 2 : 1; // it hits again on the way home
  const round = weapon.path === 'flail' ? (weapon.damage * TUNING.flail.turn * weapon.chargeTime * rate) / (2 * Math.PI) : 0; // while it is wound up
  return shotDamage(weapon) * rate * out * back * (1 + weapon.ramp * (TUNING.beam.hold / 2)) + barbs + trail + round;
}

// ------------------------------------------------------------------------------------------------ wording

/** A number as a player reads it: whole from 100 up, otherwise at most `decimals` places, no trailing zeros. */
export function plainNumber(value, decimals = 1) {
  return String(roundTo(value, Math.abs(value) >= 100 ? 0 : decimals));
}
export const percent = (value) => `${plainNumber(Math.abs(value) * 100)}%`;
const signedPercent = (value) => `${value < 0 ? '-' : '+'}${percent(value)}`;
const plural = (n, one, many) => (n === 1 ? one : many);
const ORDINALS = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth'];

/** Each move, and how it is done: the button is the same on a keyboard and on a phone. */
const MOVES = {
  dash: ['dash', 'Dodge to dash, untouched'],
  slide: ['slide', 'Dodge to slide under shots'],
  slam: ['slam', 'Down in the air to hit the ground hard'],
  sprint: ['sprint', `Dodge to run ${percent(TUNING.sprint.speed - 1)} faster for ${TUNING.sprint.time} s`],
  blink: ['blink', `Dodge to be ${TUNING.blink.distance} px further on at once`],
  stomp: ['stomp', 'Land on a head to hurt it and bounce back up'],
  barge: ['barge', 'Dodge to go straight through them and throw them aside'],
  dig: ['dig in', `Dodge to stand fast for ${TUNING.dig.time} s and take ${percent(TUNING.dig.guard)} less damage`],
  glide: ['glide', 'Hold jump to fall slowly'],
  airDash: ['air dash', 'Dodge in the air to dash'],
  hover: ['hover', `Hold jump to stay up for ${TUNING.hover.time} s`],
  updraft: ['updraft', `Jump in the air to go up higher still, every ${TUNING.updraft.rest} s`],
  dive: ['dive', 'Dodge in the air to dive at the ground and burst there'],
  slates: ['slates', 'Dodge in the air to drop one on whoever is underneath'],
};
const move = (label) => (v) => (MOVES[v] ? `${label}: ${MOVES[v][0]}. ${MOVES[v][1]}` : `${label}: ${v}`);

const times = (n) => ['', 'once', 'twice'][n] || `${['', '', '', 'three', 'four', 'five'][n] || n} times`;
const share = (label) => (v) => `${signedPercent(v)} ${label}`;

/** Wording for each stat and operation the data tables use. null: a detail of the line next to it. */
const WORDING = {
  'damage|pct': share('damage'),
  'primary.count|add': (v, w) => {
    const worth = percent(v * TUNING.swing.extra);
    const [more, harder] = [`+${v} ${plural(v, 'projectile', 'projectiles')} and ${worth} more damage per shot`, `${worth} harder`];
    if (!w) return `${more}, or swings ${harder}`;
    if (w.path === 'plant') return `${v} more may stand at once`;
    return w.path === 'swing' ? `Swings ${harder}` : ONE_BLOW.has(w.path) ? `Strikes ${harder}` : more;
  },
  'primary.spread|add': null,
  'primary.pierce|add': (v) => `Pierces ${v} more ${plural(v, 'enemy', 'enemies')}, for ${percent(TUNING.beyond)} of the damage`,
  'primary.ricochet|add': (v) => `Bounces ${v === 1 ? 'once' : `${v} times`} off the ground, towards the nearest enemy`,
  'primary.size|pct': share('projectile and blade size'),
  'primary.knockback|pct': share('knockback'),
  'primary.life|pct': share('range'),
  'primary.speed|pct': share('projectile speed and reach'),
  'primary.chargeTime|rate': share('charge speed'),
  'primary.element|set': (v) => `Primary deals ${v} damage`,
  'primary.elementPower|set': (v) => `Element power ${plainNumber(v, 2)}`,
  'primary.elementPower|pct': share('element power'),
  'heavy.elementPower|pct': null,
  'primary.blastRadius|pct': share('splash and cloud size'),
  'primary.grow|pct': null,
  'primary.trail.radius|pct': null,
  'primary.pin|add': (v) => `Hits hold their target still for ${plainNumber(v, 2)} s, once every 2 s`,
  'primary.barbs|add': (v) => `Every hit stays in: ${percent(v)} of it again each second for ${TUNING.barbs.time} s, up to ${TUNING.barbs.max} at once`,
  'primary.chill|add': (v) => `Every hit chills: ${Math.ceil(1 / v)} quick ones freeze`,
  'attackSpeed|pct': share('attack speed'),
  'heavy.cooldown|rate': share('heavy attack speed'),
  'heavy.charges|add': (v) => `+${v} heavy ${plural(v, 'charge', 'charges')}`,
  'ability.power|pct': share('ability damage'),
  'ability.duration|add': (v) => `+${plainNumber(v, 2)} s ability duration`,
  'maxHealth|add': (v) => `+${plainNumber(v)} max health`,
  'maxHealth|pct': share('max health'),
  'damageReduction|add': share('damage reduction'),
  'moveSpeed|pct': share('move speed'),
  'jumpSpeed|pct': share('jump speed'),
  'airJumps|add': (v) => `+${v} air ${plural(v, 'jump', 'jumps')}`,
  'groundMove|set': move('Ground move'),
  'airMove|set': move('Air move'),
  'dodgeCooldown|rate': share('dodge recovery speed'),
  'critChance|add': share('critical chance'),
  'critMult|add': share('critical damage'),
  'slamPower|add': share('slam and shockwave damage'),
  'shield.arc|add': (v) => `Shield covers ${plainNumber(v)} degrees more, above and below`,
  'thornsShare|add': (v) => `Enemies that hit you take ${percent(v)} of an ordinary hit`,
  'taunt|add': (v) => `Enemies go for you as if you were ${plainNumber(v)} px nearer`,
  'aura.damage|add': share('damage, for you and every ally near you'),
  'aura.haste|add': share('attack speed, for you and every ally near you'),
  'aura.guard|add': (v) => `${percent(v)} less damage taken, by you and every ally near you`,
  'fervorGain|add': share('Fervor gain'),
  'abilityGain|add': share('ability charge'),
  'pickupRadius|pct': share('pickup range'),
  'goldFind|add': share('gold'),
  'xpGain|add': share('XP'),
  'foodFind|add': share('food drops'),
  'healOnKill|add': (v) => `+${plainNumber(v, 2)} health per kill`,
  'thorns|add': (v) => `${plainNumber(v)} damage to enemies that hit you`,
  'dmgVsSpawner|add': share('damage to spawners'),
  'dmgVsElite|add': share('damage to elites'),
  'dmgAirborne|add': share('damage while airborne'),
  'dmgFullHealth|add': share('damage at full health'),
  'dmgHighFervor|add': share('damage at high Fervor'),
  'dmgLowHealth|add': share(`damage below ${percent(TUNING.lowHealth)} health`),
  'dmgFar|add': share(`damage to anything further off than ${TUNING.farRange} px`),
  'closeRangeBonus|add': share('damage within arm\'s reach'),
  'dmgVsAiling|add': share('damage to anything burning, chilled, shocked or blighted'),
  'elementLast|add': (v) => `Elemental effects last ${percent(v)} longer`,
  'perks.nthShotBlast|perk': (v) => `Every ${ORDINALS[v.n] || `${v.n}th`} shot explodes for ${percent(v.mult)} damage`,
  'perks.returning|perk': () => 'What you throw or shoot flies back and hits again, and a swing comes back for half as much',
  'perks.splitOnHit|perk': (v) => `Projectiles split into ${v} more on their first hit, for ${percent(TUNING.splinter)} of the damage`,
  'perks.critPierce|perk': () => `Critical hits pierce every enemy, for ${percent(TUNING.beyond)} of the damage`,
  'perks.dodgeBurst|perk': (v) => `Dodging fires ${v} projectiles in a ring`,
  'perks.lowHealthFrenzy|perk': (v) => `Below ${percent(v.below)} health: ${percent(v.haste)} faster attacks, kills heal ${percent(v.healPct)} of max health`,
  'perks.shockwave|perk': () => `Landing sends a wave along the ground in both directions, for ${percent(TUNING.shockwave.damageMult)} damage: after any slam, and after a jump every ${plainNumber(TUNING.shockwave.rest)} s`,
  'perks.killBlast|perk': (v) => `Whatever you kill explodes in fire for ${percent(v.mult)} damage`,
  'perks.thunderclap|perk': (v) => `Every ${v.every} s a dodge also shocks everything around you and stuns it for ${plainNumber(v.stun)} s`,
  'perks.shieldWall|perk': () => 'The shield stays up while you attack, and sends shots back',
  'perks.pierceGrowth|perk': (v) => `A throw deals ${percent(v)} more with each enemy it goes through`,
  'perks.rally|perk': (v) => `Every ${v.every === 1 ? 'second' : `${v.every} s`} the banner strikes what is near it for ${percent(v.mult)} of an ordinary hit, and heals heroes near it by ${percent(v.healPct)}`,
  'perks.callDown|perk': (v) => `Every ${ORDINALS[v.n]} shot calls down lightning where it lands, for ${percent(v.mult)} damage`,
  'perks.skips|perk': (v) => `Bounces on and bursts ${times(v.n)} more, for ${percent(v.mult)} of the damage each time`,
  'perks.lingers|perk': (v) => `Every swing leaves another axe spinning at the end of its reach for ${plainNumber(v.time)} s, dealing ${percent(v.mult)} damage ${plainNumber(1 / v.every)} times a second`,
  'perks.hearsay|perk': (v) => `A bolt that bursts goes on to the nearest enemy, ${times(v.n)}, for ${percent(v.mult)} each time`,
  'perks.drawsIn|perk': (v) => `Bursts reach ${percent(v.reach - 1)} further, and pull enemies in instead of pushing them away`,
  'perks.riposte|perk': (v) => `Every shot your shield stops is answered with a throw, for ${percent(v.mult)} damage`,
  'perks.nthShotFan|perk': (v) => `Every ${ORDINALS[v.n]} throw is ${v.more} more at once, in a wide fan`,
  'perks.heavyRegrow|perk': (v) => `A heavy charge comes back by itself every ${plainNumber(v.every)} s`,
  'perks.heavyEcho|perk': (v) => `Goes off again by itself ${plainNumber(v.delay)} s later`,
  'perks.steadyFervor|perk': () => 'Being hit does not cost you any Fervor',
  'perks.critBlast|perk': (v) => `The first critical hit of every shot bursts for ${percent(v.mult)} of its damage`,
  'perks.ward|perk': (v) => `Every ${plainNumber(v.every)} s one hit does nothing to you, and throws back whoever is near for ${percent(v.mult)} damage`,
  'perks.lastStand|perk': (v) => `Once a mission, instead of going down you stay up on ${percent(v.healPct)} health with your ability ready`,
  'perks.slamWave|perk': (v) => `Your slam sends a wave along the ground in both directions, for ${percent(v.mult)} damage`,
  'perks.stompChain|perk': (v) => `Every stomp in a row without touching the ground hits ${percent(v.more)} harder, up to ${times(v.max)}`,
  'perks.jumpFire|perk': (v) => `An air jump sets the ground beneath you on fire for ${plainNumber(v.duration)} s, dealing ${percent(v.mult)} damage a second`,
  'perks.floatHaste|perk': (v) => `${signedPercent(v)} attack speed while you hover or glide`,
  'perks.sharedFood|perk': (v) => `Food you eat heals the whole party, and you by ${percent(v.more)} more`,
  'perks.orbitGold|perk': (v) => `Gold you collect circles you for ${plainNumber(v.time)} s and hits what it touches for ${percent(v.mult)} damage`,
  'perks.seeking|perk': () => 'Every strike of Cataclysm falls on an enemy, and its kills charge the next one',
  'perks.standFast|perk': (v) => `${v.after === 1 ? 'A second' : `${plainNumber(v.after)} s`} of standing still: ${signedPercent(v.more)} primary damage until you move`,
  'perks.fervorPace|perk': (v) => `Each step of Fervor: ${signedPercent(v.haste)} attack speed and ${signedPercent(v.speed)} move speed`,
  'perks.killCharge|perk': (v) => `Every ${ORDINALS[v.n] || `${v.n}th`} kill gives back a heavy charge`,
  'perks.mends|perk': (v) => `${plainNumber(v.after)} s without being hit, and you mend ${percent(v.healPct)} of max health a second`,
  'perks.overfill|perk': (v) => `Healing goes on past full health, up to ${percent(v)} more`,
  'perks.crowdGuard|perk': (v) => `${percent(v.each)} less damage taken for every enemy within arm's reach, up to ${percent(v.most)}`,
  'perks.hurtHaste|perk': (v) => `Being hit gives ${signedPercent(v.more)} attack speed for ${plainNumber(v.time)} s`,
  'perks.critDaze|perk': (v) => `Critical hits daze for ${plainNumber(v.time, 2)} s, once every ${TUNING.pin.rest} s. Elites shrug most of it off`,
  'perks.coinHaste|perk': (v) => `Every coin: ${signedPercent(v.each)} attack speed for ${plainNumber(v.time)} s, up to ${percent(v.each * v.max)}`,
  'perks.abilityReload|perk': () => 'Using your ability gives back every heavy charge',
  'perks.passesOn|perk': () => `Fire, chill, shock or blight on whoever you kill goes to the nearest enemy`,
  'perks.spotless|perk': (v) => `${signedPercent(v.each)} damage for every second since you were last hit, up to ${percent(v.most)}`,
  'perks.fromBehind|perk': (v) => `A hit from behind is always a critical hit, and does ${times(v.mult)} the damage`,
  'perks.halfCharge|perk': (v) => `Your ability can be used at half charge, and then lasts ${percent(v.lasts)} as long`,
  'perks.sharesBlow|perk': (v) => `The nearest enemy within arm's reach takes ${percent(v.share)} of every blow meant for you`,
  'perks.thornsAll|perk': (v) => `Being hit strikes everybody near you, for ${times(v.mult)} what your thorns do`,
  'perks.onTheEdge|perk': (v) => `Your health never rises above ${percent(v.cap)}, and counts as low. You take ${percent(v.guard)} less and deal ${percent(v.more)} more`,
  'perks.gathersPace|perk': (v) => `${percent(v.each)} more move speed for every second you keep running one way, up to ${percent(v.most)}`,
  'perks.leavesMud|perk': (v) => `A slide leaves mud: whoever walks into it is ${percent(1 - TUNING.mud.slow)} slower for ${plainNumber(v)} s`,
  'perks.airKillJump|perk': () => 'Every kill while you are off the ground gives you an air jump back',
  'perks.fullOfHoles|perk': () => 'Shots go straight through you while you are going up in a jump',
  'perks.backCover|perk': (v) => `${percent(v)} less damage taken from behind`,
  'perks.owes|perk': (v) => `Every blow is paid over ${plainNumber(v.time)} s. A sprint leaves what is still owed, and your dodge then rests ${plainNumber(v.rest)} s longer`,
  'perks.leavesCard|perk': (v) => `Every ${plainNumber(v.every)} s a blink leaves a card. Enemies near it go for that for ${plainNumber(v.time)} s, then it goes off for ${percent(v.mult)} damage`,
  'perks.ghostly|perk': (v) => `Nothing touches you while you glide, nor you anybody. Whoever is near where you land is dazed for ${plainNumber(v.time)} s`,
  'perks.diveAgain|perk': (p) => `Dives hit ${times(p.mult)} as hard. One that kills sends you straight back up, with the next ready`,
  'perks.rainyDay|perk': (v) => `For each heavy charge you hold: ${percent(v.more)} more damage, and lightning for ${percent(v.mult)} on whoever hits you`,
  'perks.trapDraws|perk': (v) => `Before it snaps it draws in everybody near, and hurts and holds the lot. Snaps ${times(v.times)}`,
  'perks.drawnAgain|perk': (v) => `When a full draw kills, the next ${v.n === 2 ? 'two' : v.n} are ready at once`,
  'perks.callsMore|perk': (v) => `Every kill by a goose calls another for ${plainNumber(v.time)} s, up to ${v.most} at once`,
  'perks.fallsOn|perk': (v) => `Whoever a swing fells falls on the one behind for the same again, and so on, up to ${times(v.n)}`,
  'perks.whirlsHard|perk': (v) => `Every pass of the whirl hits ${v.share === 1 ? 'as hard as a throw' : `for ${percent(v.share)} of a throw`}`,
  'perks.finishesFrozen|perk': (v) => `A swing finishes whoever is frozen. Elites, champions and cold bosses take ${times(v.mult)} the damage`,
  'perks.keepsHeat|perk': () => 'The beam keeps its heat when it moves to a new target',
  'perks.tipsOut|perk': (v) => `What it does on the way is tipped out in front when you let go, or at ${percent(v.most)} damage`,
  'perks.dartBurst|perk': (v) => `Every ${ORDINALS[v.n]} dart in the same enemy bursts for ${percent(v.mult)} damage`,
  'perks.snowballs|perk': (v) => `Each enemy it meets makes it and the next one ${percent(v.more)} harder and ${percent(v.wider)} larger, up to ${times(v.most)}. A miss starts afresh`,
  'perks.staysPut|perk': (v) => `Stays where it is when trodden on, and hits ${percent(v.more)} harder each time, up to ${times(v.most)}; ${v.room} more may lie about`,
  'perks.fervorFrenzy|perk': (v) => `Every new step of Fervor doubles your attack speed for ${plainNumber(v.time)} s`,
};

/**
 * One modifier in plain words, numbers written plainly: "+10% damage".
 * @param {{stat:string, op:string, value:*}} mod
 * @param {import('../shared/contracts.js').WeaponSpec} [weapon]  the weapon it is on, if it is known: some read differently on one that swings
 * @returns {string|null}  null for a modifier that has no line of its own
 */
export function describeMod(mod, weapon) {
  const word = WORDING[`${mod.stat}|${mod.op}`];
  return word ? word(mod.value, weapon) : null;
}
