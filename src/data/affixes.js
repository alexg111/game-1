// The 40 rolled bonuses, eight in each of the plan's groups. A fine item rolls one, a rare two, an epic three.
//
// min and max are the roll range at item level 1. `scale` says how the range grows with item level:
//   'item'  like weapon damage, by itemScale(ilvl): flat health, thorns and healing
//   'pct'   gently, 2% of itself a level: percentages, which would be absurd if they compounded
//   'fixed' not at all: an extra projectile is always exactly one
// The roll is rounded to `step`. `weight` is how often the bonus comes up against the others for its slot.
//
// mods say what the bonus does, as modifiers on HeroStats or WeaponSpec fields (see game/modifiers.js). A
// modifier without a value takes the rolled value. On a heavy item, a weapon bonus changes that heavy
// instead of the primary: heavyMods. Damage is the exception: wherever it is, it counts for both.
// `prefix` and `suffix` are the fragments item names are built from.
//
// What makes a weapon strike more of them at once is `unique`: only on an epic or better, never two of them on one weapon, and
// each has its price in attack speed. What a weapon is by itself (data/items.js) is meant to stay what it is.

import { ELEMENT } from '../shared/contracts.js';

const deepFreeze = (value) => {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(deepFreeze);
  }
  return value;
};

/** The plan's five groups of rolled bonuses. */
export const AFFIX_GROUPS = Object.freeze(['offense', 'element', 'defense', 'utility', 'conditional']);

const pct = (id, group, slots, min, max, prefix, suffix, mods, more) => (
  { id, group, slots, min, max, scale: 'pct', step: 0.001, weight: 1, prefix, suffix, mods, ...more });
/** Less of an element than a weapon that has one of its own: enough for a weakness to count, and no more besides than any other bonus is worth. */
const element = (id, prefix, suffix) => ({
  id, group: 'element', slots: ['primary'], min: 0.3, max: 0.5, scale: 'pct', step: 0.01, weight: 0.5, prefix, suffix,
  mods: [{ stat: 'primary.element', op: 'set', value: id }, { stat: 'primary.elementPower', op: 'set' }],
});
/** A unique one: `mods` say what it does, `price` what share of the attack speed it costs. */
const unique = (id, value, price, prefix, suffix, mods, fits) => ({
  id, group: 'offense', slots: ['primary'], min: value, max: value, scale: 'fixed', step: 1, weight: 0.3, unique: true, fits, prefix, suffix,
  mods: [...mods, { stat: 'attackSpeed', op: 'pct', value: -price }],
});

/**
 * @typedef {Object} Affix
 * @property {string} id
 * @property {string} group       one of AFFIX_GROUPS
 * @property {string[]} slots     item slots it may roll on
 * @property {number} min         roll range at item level 1
 * @property {number} max
 * @property {'item'|'pct'|'fixed'} scale
 * @property {number} step        the rolled value is rounded to a multiple of this
 * @property {number} weight
 * @property {boolean} [unique]   only on an epic or a legendary, and one at most on an item
 * @property {string} prefix      "Spiteful ..."
 * @property {string} suffix      "... of Mild Peril"
 * @property {{stat:string, op:string, value?:*}[]} mods
 * @property {{stat:string, op:string, value?:*}[]} [heavyMods]  used instead of mods when the item is a heavy
 * @property {(weapon:import('../shared/contracts.js').WeaponSpec|import('../shared/contracts.js').HeavySpec|undefined) => boolean} [fits]  whether it is any use on a weapon, or a heavy; without one it always is
 */

/** @type {Affix[]} */
export const AFFIXES = deepFreeze([
  // ---------------------------------------------------------------- offense
  pct('damage', 'offense', ['primary', 'heavy', 'helm', 'trinket'], 0.13, 0.22, 'Spiteful', 'of Mild Peril',
    [{ stat: 'damage', op: 'pct' }], { fits: (w) => !w || w.damage > 0 }),
  pct('attackSpeed', 'offense', ['primary', 'heavy', 'trinket'], 0.05, 0.1, 'Impatient', 'of Unseemly Haste',
    [{ stat: 'attackSpeed', op: 'pct' }],
    { heavyMods: [{ stat: 'heavy.cooldown', op: 'rate' }] }),
  pct('critChance', 'offense', ['primary', 'helm', 'trinket'], 0.03, 0.06, 'Pointed', 'of Lucky Guesses',
    [{ stat: 'critChance', op: 'add' }]),
  unique('extraProjectile', 1, 0.12, 'Generous', 'of One More', [{ stat: 'primary.count', op: 'add' }, { stat: 'primary.spread', op: 'add', value: 8 }]),
  // no use to what does not stop at the first as it is, or bursts there
  unique('pierce', 2, 0.1, 'Thorough', 'of Following Through', [{ stat: 'primary.pierce', op: 'add' }],
    (w) => w.pierce < 9 && !['ring', 'held'].includes(w.path) && !(w.seek > 0 && w.again > 0) && (w.blastRadius === 0 || w.path === 'swing')),
  pct('critMult', 'offense', ['primary', 'helm', 'trinket'], 0.12, 0.24, 'Cutting', 'of Old Grudges',
    [{ stat: 'critMult', op: 'add' }]),
  unique('ricochet', 2, 0.06, 'Bouncing', 'of Second Chances', [{ stat: 'primary.ricochet', op: 'add' }],
    (w) => w.blastRadius === 0 && (w.path === 'straight' || w.path === 'arc') && !w.homeward && w.again === 0),
  pct('projectileSpeed', 'offense', ['primary'], 0.08, 0.16, 'Punctual', 'of Prompt Delivery',
    [{ stat: 'primary.speed', op: 'pct' }], { fits: (w) => !['swing', 'ring', 'lance'].includes(w.path) }),

  // ---------------------------------------------------------------- element: one at most on an item. The first five are the elements
  // themselves, for a weapon; the rest strengthen whatever element there is, from somewhere else
  element(ELEMENT.FIRE, 'Smouldering', 'of Singed Eyebrows'),
  element(ELEMENT.FROST, 'Frostbitten', 'of Cold Mornings'),
  element(ELEMENT.STORM, 'Crackling', 'of Bad Weather'),
  element(ELEMENT.BLIGHT, 'Mouldy', 'of Creeping Damp'),
  element(ELEMENT.RADIANT, 'Gleaming', 'of Polite Radiance'),
  pct('elementPower', 'element', ['helm', 'cloak', 'trinket'], 0.12, 0.24, 'Potent', 'of Strong Opinions',
    [{ stat: 'primary.elementPower', op: 'pct' }, { stat: 'heavy.elementPower', op: 'pct' }]),
  pct('elementLast', 'element', ['armor', 'cloak', 'trinket'], 0.1, 0.2, 'Lingering', 'of Long Goodbyes',
    [{ stat: 'elementLast', op: 'add' }]),
  pct('chill', 'element', ['boots', 'cloak', 'trinket'], 0.06, 0.12, 'Draughty', 'of Open Windows',
    [{ stat: 'primary.chill', op: 'add' }]),

  // ---------------------------------------------------------------- defense
  { id: 'maxHealth', group: 'defense', slots: ['helm', 'armor', 'boots', 'cloak', 'trinket'], min: 6, max: 12, scale: 'item', step: 1, weight: 1,
    prefix: 'Sturdy', suffix: 'of Sound Sleep',
    mods: [{ stat: 'maxHealth', op: 'add' }] },
  pct('damageReduction', 'defense', ['helm', 'armor', 'trinket'], 0.02, 0.04, 'Padded', 'of Reasonable Caution',
    [{ stat: 'damageReduction', op: 'add' }]),
  { id: 'healOnKill', group: 'defense', slots: ['primary', 'armor', 'trinket'], min: 0.35, max: 0.7, scale: 'item', step: 0.01, weight: 1,
    prefix: 'Nourishing', suffix: 'of Small Mercies',
    mods: [{ stat: 'healOnKill', op: 'add' }] },
  { id: 'thorns', group: 'defense', slots: ['helm', 'armor', 'trinket'], min: 2, max: 4, scale: 'item', step: 0.1, weight: 1,
    prefix: 'Prickly', suffix: 'of Mutual Regret',
    mods: [{ stat: 'thorns', op: 'add' }] },
  pct('dodgeCooldown', 'defense', ['boots', 'cloak', 'trinket'], 0.06, 0.12, 'Slippery', 'of Not Being There',
    [{ stat: 'dodgeCooldown', op: 'rate' }]),
  pct('foodFind', 'defense', ['helm', 'armor', 'trinket'], 0.12, 0.24, 'Peckish', 'of Packed Lunches',
    [{ stat: 'foodFind', op: 'add' }]),
  pct('shove', 'defense', ['armor', 'boots'], 0.12, 0.24, 'Burly', 'of Elbow Room', // (the id is what saved items know it by)
    [{ stat: 'primary.knockback', op: 'pct' }]),
  pct('maxHealthShare', 'defense', ['armor', 'trinket'], 0.04, 0.08, 'Hearty', 'of Early Nights',
    [{ stat: 'maxHealth', op: 'pct' }]),

  // ---------------------------------------------------------------- utility
  pct('moveSpeed', 'utility', ['armor', 'boots', 'cloak'], 0.03, 0.06, 'Brisk', 'of Urgent Errands',
    [{ stat: 'moveSpeed', op: 'pct' }]),
  pct('pickupRadius', 'utility', ['helm', 'boots', 'cloak', 'trinket'], 0.15, 0.3, 'Grasping', 'of Long Arms',
    [{ stat: 'pickupRadius', op: 'pct' }]),
  pct('goldFind', 'utility', ['helm', 'armor', 'trinket'], 0.08, 0.15, 'Thrifty', 'of Loose Change',
    [{ stat: 'goldFind', op: 'add' }]),
  pct('xpGain', 'utility', ['helm', 'cloak', 'trinket'], 0.05, 0.1, 'Studious', 'of Lessons Learned',
    [{ stat: 'xpGain', op: 'add' }]),
  { id: 'heavyCharge', group: 'utility', slots: ['heavy', 'armor'], min: 1, max: 1, scale: 'fixed', step: 1, weight: 1,
    prefix: 'Well-Stocked', suffix: 'of Spares',
    mods: [{ stat: 'heavy.charges', op: 'add' }] },
  pct('jumpHeight', 'utility', ['boots', 'cloak'], 0.03, 0.06, 'Springy', 'of High Shelves',
    [{ stat: 'jumpSpeed', op: 'pct' }]),
  pct('abilityGain', 'utility', ['helm', 'cloak', 'trinket'], 0.06, 0.12, 'Eager', 'of Short Waits',
    [{ stat: 'abilityGain', op: 'add' }]),
  pct('fervorGain', 'utility', ['helm', 'boots', 'trinket'], 0.08, 0.15, 'Excitable', 'of High Spirits',
    [{ stat: 'fervorGain', op: 'add' }]),

  // ---------------------------------------------------------------- conditional
  pct('dmgVsSpawner', 'conditional', ['primary', 'heavy', 'trinket'], 0.1, 0.2, 'Wrecking', 'of Property Damage',
    [{ stat: 'dmgVsSpawner', op: 'add' }]),
  pct('dmgVsElite', 'conditional', ['primary', 'heavy', 'helm', 'trinket'], 0.1, 0.2, 'Impertinent', 'of Bothered Betters',
    [{ stat: 'dmgVsElite', op: 'add' }]),
  pct('dmgAirborne', 'conditional', ['primary', 'boots', 'cloak', 'trinket'], 0.08, 0.16, 'Lofty', 'of Looking Down',
    [{ stat: 'dmgAirborne', op: 'add' }]),
  pct('dmgFullHealth', 'conditional', ['primary', 'armor', 'trinket'], 0.08, 0.16, 'Pristine', 'of Clean Living',
    [{ stat: 'dmgFullHealth', op: 'add' }]),
  pct('dmgHighFervor', 'conditional', ['primary', 'helm', 'trinket'], 0.08, 0.16, 'Rowdy', 'of Getting Carried Away',
    [{ stat: 'dmgHighFervor', op: 'add' }]),
  pct('dmgVsAiling', 'conditional', ['primary', 'helm', 'trinket'], 0.08, 0.16, 'Unkind', 'of Bad Bedside Manner',
    [{ stat: 'dmgVsAiling', op: 'add' }]),
  pct('closeRange', 'conditional', ['primary', 'armor', 'trinket'], 0.08, 0.16, 'Clingy', 'of Personal Space',
    [{ stat: 'closeRangeBonus', op: 'add' }]),
  pct('dmgLowHealth', 'conditional', ['primary', 'armor', 'trinket'], 0.12, 0.24, 'Desperate', 'of Nothing to Lose',
    [{ stat: 'dmgLowHealth', op: 'add' }]),
]);

/**
 * Every bonus by id. The table has no prototype, so only real bonus ids find anything in it.
 * @type {Object<string, Affix>}
 */
export const AFFIX_BY_ID = Object.freeze(Object.assign(Object.create(null), Object.fromEntries(AFFIXES.map((affix) => [affix.id, affix]))));
