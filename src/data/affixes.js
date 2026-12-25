// The 25 rolled bonuses, five in each of the plan's groups. A fine item rolls one, a rare two, an epic three.
//
// min and max are the roll range at item level 1. `scale` says how the range grows with item level:
//   'item'  like weapon damage, by itemScale(ilvl): flat health, thorns and healing
//   'pct'   gently, 2% of itself a level: percentages, which would be absurd if they compounded
//   'step'  +1 at item level 16: whole numbers
//   'fixed' not at all: an extra projectile is always exactly one
// The roll is rounded to `step`. `weight` is how often the bonus comes up against the others for its slot.
//
// mods say what the bonus does, as modifiers on HeroStats or WeaponSpec fields (see game/modifiers.js). A
// modifier without a value takes the rolled value. On a heavy item, a weapon bonus changes that heavy
// instead of the primary: heavyMods. `prefix` and `suffix` are the fragments item names are built from.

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
const element = (id, prefix, suffix) => ({
  id, group: 'element', slots: ['primary'], min: 0.8, max: 1.2, scale: 'pct', step: 0.01, weight: 0.5, prefix, suffix,
  mods: [{ stat: 'primary.element', op: 'set', value: id }, { stat: 'primary.elementPower', op: 'set' }],
});

/**
 * @typedef {Object} Affix
 * @property {string} id
 * @property {string} group       one of AFFIX_GROUPS
 * @property {string[]} slots     item slots it may roll on
 * @property {number} min         roll range at item level 1
 * @property {number} max
 * @property {'item'|'pct'|'step'|'fixed'} scale
 * @property {number} step        the rolled value is rounded to a multiple of this
 * @property {number} weight
 * @property {string} prefix      "Spiteful ..."
 * @property {string} suffix      "... of Mild Peril"
 * @property {{stat:string, op:string, value?:*}[]} mods
 * @property {{stat:string, op:string, value?:*}[]} [heavyMods]  used instead of mods when the item is a heavy
 */

/** @type {Affix[]} */
export const AFFIXES = deepFreeze([
  // ---------------------------------------------------------------- offense
  pct('damage', 'offense', ['primary', 'heavy', 'helm', 'trinket'], 0.06, 0.12, 'Spiteful', 'of Mild Peril',
    [{ stat: 'primary.damage', op: 'pct' }],
    { heavyMods: [{ stat: 'heavy.damage', op: 'pct' }, { stat: 'heavy.pool.dps', op: 'pct' }] }),
  pct('attackSpeed', 'offense', ['primary', 'heavy', 'trinket'], 0.05, 0.1, 'Impatient', 'of Unseemly Haste',
    [{ stat: 'attackSpeed', op: 'pct' }],
    { heavyMods: [{ stat: 'heavy.cooldown', op: 'rate' }] }),
  pct('critChance', 'offense', ['primary', 'helm', 'trinket'], 0.03, 0.06, 'Pointed', 'of Lucky Guesses',
    [{ stat: 'critChance', op: 'add' }]),
  { id: 'extraProjectile', group: 'offense', slots: ['primary'], min: 1, max: 1, scale: 'fixed', step: 1, weight: 0.5,
    prefix: 'Generous', suffix: 'of One More',
    mods: [{ stat: 'primary.count', op: 'add' }, { stat: 'primary.spread', op: 'add', value: 8 }] },
  { id: 'pierce', group: 'offense', slots: ['primary'], min: 1, max: 1, scale: 'step', step: 1, weight: 1,
    prefix: 'Thorough', suffix: 'of Following Through',
    mods: [{ stat: 'primary.pierce', op: 'add' }] },

  // ---------------------------------------------------------------- element: one at most on an item
  element(ELEMENT.FIRE, 'Smouldering', 'of Singed Eyebrows'),
  element(ELEMENT.FROST, 'Frostbitten', 'of Cold Mornings'),
  element(ELEMENT.STORM, 'Crackling', 'of Bad Weather'),
  element(ELEMENT.BLIGHT, 'Mouldy', 'of Creeping Damp'),
  element(ELEMENT.RADIANT, 'Gleaming', 'of Polite Radiance'),

  // ---------------------------------------------------------------- defense
  { id: 'maxHealth', group: 'defense', slots: ['helm', 'armor', 'boots', 'cloak', 'trinket'], min: 6, max: 12, scale: 'item', step: 1, weight: 1,
    prefix: 'Sturdy', suffix: 'of Sound Sleep',
    mods: [{ stat: 'maxHealth', op: 'add' }] },
  pct('damageReduction', 'defense', ['helm', 'armor', 'trinket'], 0.02, 0.04, 'Padded', 'of Reasonable Caution',
    [{ stat: 'damageReduction', op: 'add' }]),
  { id: 'healOnKill', group: 'defense', slots: ['primary', 'armor', 'trinket'], min: 0.15, max: 0.3, scale: 'item', step: 0.01, weight: 1,
    prefix: 'Nourishing', suffix: 'of Small Mercies',
    mods: [{ stat: 'healOnKill', op: 'add' }] },
  { id: 'thorns', group: 'defense', slots: ['helm', 'armor', 'trinket'], min: 2, max: 4, scale: 'item', step: 0.1, weight: 1,
    prefix: 'Prickly', suffix: 'of Mutual Regret',
    mods: [{ stat: 'thorns', op: 'add' }] },
  pct('dodgeCooldown', 'defense', ['boots', 'cloak', 'trinket'], 0.06, 0.12, 'Slippery', 'of Not Being There',
    [{ stat: 'dodgeCooldown', op: 'rate' }]),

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
]);

/**
 * Every bonus by id. The table has no prototype, so only real bonus ids find anything in it.
 * @type {Object<string, Affix>}
 */
export const AFFIX_BY_ID = Object.freeze(Object.assign(Object.create(null), Object.fromEntries(AFFIXES.map((affix) => [affix.id, affix]))));
