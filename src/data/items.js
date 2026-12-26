// The 42 item bases. Every item is one of these plus a rarity plus rolled bonuses (data/affixes.js).
// Numbers are for item level 1. game/modifiers.js scales them: weapon damage, heavy damage and pool damage by
// itemScale(ilvl); a modifier marked scale 'item' the same way; scale 'pct' gently (2% of itself a level); the rest not at all.
// Names and flavour lines are in the narrator's voice: dry, understated, one or two short sentences.

import { CLASS, ELEMENT } from '../shared/contracts.js';

const deepFreeze = (value) => {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(deepFreeze);
  }
  return value;
};

/** The kinds of item. The two trinket slots (SLOT.TRINKET1, SLOT.TRINKET2) both hold 'trinket' items. */
export const ITEM_SLOTS = Object.freeze(['primary', 'heavy', 'helm', 'armor', 'boots', 'cloak', 'trinket']);

/** Display names of the item kinds. */
export const SLOT_NAMES = Object.freeze({
  primary: 'Primary', heavy: 'Heavy', helm: 'Helm', armor: 'Armor', boots: 'Boots', cloak: 'Cloak', trinket: 'Trinket',
});

/** A WeaponSpec with every field filled; `fields` overrides the plain single-arrow defaults. */
const weapon = (id, fields) => ({
  id, mode: 'auto', path: 'straight', damage: 10, interval: 0.22, count: 1, spread: 0, speed: 1100, gravity: 0, life: 0.8,
  pierce: 0, ricochet: 0, size: 4, knockback: 60, burstCount: 1, burstGap: 0, chargeTime: 0, chargeMult: 1,
  blastRadius: 0, grow: 0, pull: 0, pin: 0, chill: 0, element: null, elementPower: 0, ...fields,
});

/** A HeavySpec with every field filled. */
const heavy = (id, fields) => ({
  id, kind: 'lob', damage: 40, blastRadius: 0, charges: 2, cooldown: 1, fuse: 0, stun: 0, knockback: 200,
  pool: null, element: null, elementPower: 0, ...fields,
});

const primary = (id, classId, family, name, flavor, fields, mods = []) => (
  { id, slot: 'primary', classId, family, name, flavor, weapon: weapon(id, fields), mods });
/** Bows and crossbows are the weapons of critical hits: holding one adds 5% to the chance. */
const BOW_EDGE = [{ stat: 'critChance', op: 'add', value: 0.05 }];
const siege = (id, name, flavor, fields) => (
  { id, slot: 'heavy', classId: null, family: fields.kind, name, flavor, heavy: heavy(id, fields), mods: [] });
const worn = (id, slot, name, flavor, mods) => ({ id, slot, classId: null, family: slot, name, flavor, mods });

/**
 * @typedef {Object} ItemBase
 * @property {string} id
 * @property {string} slot        one of ITEM_SLOTS
 * @property {string|null} classId  set for primaries, null otherwise
 * @property {string} family      weapon family for primaries, the kind for heavies, the slot otherwise
 * @property {string} name
 * @property {string} flavor
 * @property {import('../shared/contracts.js').WeaponSpec} [weapon]  level-1 template, primaries only
 * @property {import('../shared/contracts.js').HeavySpec} [heavy]    level-1 template, heavies only
 * @property {{stat:string, op:string, value:*, scale?:'item'|'pct'}[]} mods  what wearing it changes, at level 1
 */

/** @type {ItemBase[]} */
export const BASES = deepFreeze([
  // ------------------------------------------------------------------ Fletcher primaries
  // Every primary deals at least 10 a projectile, so one hit kills a common enemy of its level, and about
  // 45 damage a second against one target. They differ in reach, rhythm and how many things a shot goes through.
  // The starter families (shortbows, hand axes) deal exactly 10: with the class's Might that keeps a brute at
  // 15 to 20 hits from level 1 to 30.
  primary('shortbow', CLASS.FLETCHER, 'shortbow', 'Shortbow',
    'The first bow anyone is handed. Hard to get wrong, though people manage.',
    { damage: 10, interval: 0.22, speed: 1100, life: 0.8 }, BOW_EDGE),
  primary('hedgebow', CLASS.FLETCHER, 'shortbow', 'Hedge Bow',
    'Cut from a hedge that was not consulted. Quick, and not fussy about where.',
    { damage: 10, interval: 0.19, spread: 5, speed: 950, life: 0.6, knockback: 50 }, BOW_EDGE),
  primary('longbow', CLASS.FLETCHER, 'longbow', 'Longbow',
    'Takes a moment to draw. Whatever it hits takes longer to get over it.',
    { mode: 'charge', damage: 14, interval: 0.35, speed: 1500, life: 0.9, size: 5, knockback: 120, chargeTime: 0.65, chargeMult: 3.2 }, BOW_EDGE),
  primary('clatterbow', CLASS.FLETCHER, 'crossbow', 'Clatterbow',
    'Three bolts in a hurry, then a short sit-down.',
    { mode: 'burst', damage: 11, interval: 0.58, speed: 1300, life: 0.7, knockback: 90, burstCount: 3, burstGap: 0.07 }, BOW_EDGE),

  // ------------------------------------------------------------------ Reaver primaries
  // Thrown in an arc, shorter reach, and they go through things. A little less damage a second than a bow at
  // range; the Reaver's close-range trait more than makes it up.
  primary('handaxe', CLASS.REAVER, 'handaxe', 'Hand Axe',
    'For chopping wood, and anything that behaves like wood.',
    { path: 'arc', damage: 10, interval: 0.26, speed: 820, gravity: 900, life: 0.9, pierce: 1, size: 9, knockback: 140 }),
  primary('hatchets', CLASS.REAVER, 'handaxe', 'Twin Hatchets',
    'Two hatchets, thrown together. Nobody could decide which was the spare.',
    { path: 'arc', damage: 10, interval: 0.5, count: 2, spread: 12, speed: 800, gravity: 900, life: 0.8, pierce: 1, size: 8, knockback: 120 }),
  primary('greataxe', CLASS.REAVER, 'greataxe', 'Great Axe',
    'Great is a measurement, not a review.',
    { path: 'arc', damage: 24, interval: 0.62, speed: 700, gravity: 1000, life: 0.85, pierce: 3, size: 16, knockback: 280 }),
  primary('orchardfeller', CLASS.REAVER, 'greataxe', 'Orchard Feller',
    'Retired from forestry after an incident with an orchard.',
    { path: 'arc', damage: 31, interval: 0.8, speed: 660, gravity: 1000, life: 0.9, pierce: 3, size: 20, knockback: 360 }),

  // ------------------------------------------------------------------ Hexer primaries
  // Each comes with an element of its own; a bonus for an element replaces it at full strength. Fire and radiance, which the
  // Risen are weak to, come at a little over half strength, and storm and frost nearly whole. Bolts splash, and a censer's smoke fills a cone in front. The Hexer gains the least Might, so nothing here
  // deals less than 12: one hit still kills a common enemy at level 30.
  primary('hazelwand', CLASS.HEXER, 'wand', 'Hazel Wand',
    'The first spell anybody learns is fire. So is the second.',
    { damage: 12, interval: 0.27, speed: 800, life: 0.75, size: 7, knockback: 40, blastRadius: 40, element: ELEMENT.FIRE, elementPower: 0.6 }),
  primary('tuningfork', CLASS.HEXER, 'wand', 'Tuning Fork',
    'Made for bells. Hums before a thunderstorm, and throughout.',
    { damage: 13, interval: 0.24, speed: 1100, life: 0.75, size: 7, knockback: 40, blastRadius: 36, element: ELEMENT.STORM, elementPower: 1 }),
  primary('lamplighterpole', CLASS.HEXER, 'staff', 'Lamplighter\'s Pole',
    'Brings light to dark streets. The streets were given notice.',
    { damage: 32, interval: 0.85, speed: 560, life: 1.2, size: 12, knockback: 160, blastRadius: 110, element: ELEMENT.RADIANT, elementPower: 0.6 }),
  primary('weathervane', CLASS.HEXER, 'staff', 'Weathervane',
    'Always points north. Lately it has been bringing some of it back.',
    { damage: 32, interval: 0.62, speed: 700, life: 1, size: 11, knockback: 120, blastRadius: 100, element: ELEMENT.FROST, elementPower: 0.9 }),
  primary('chapelcenser', CLASS.HEXER, 'censer', 'Chapel Censer',
    'On loan from a chapel. The chapel has been asking.',
    { damage: 16, interval: 0.3, speed: 920, life: 0.32, pierce: 12, size: 12, grow: 200, knockback: 150, element: ELEMENT.RADIANT, elementPower: 0.6 }),
  primary('kippersmoker', CLASS.HEXER, 'censer', 'Kipper Smoker',
    'Swing it at somebody and they are cured by Thursday.',
    { damage: 26, interval: 0.5, speed: 820, life: 0.4, pierce: 12, size: 14, grow: 170, knockback: 90, element: ELEMENT.FIRE, elementPower: 0.6 }),

  // ------------------------------------------------------------------ Warden primaries
  // Straight, long, and through things. Darts trade the reach for three at once; a harpoon pulls in what it does not kill.
  primary('javelin', CLASS.WARDEN, 'javelin', 'Javelin',
    'Throw the end with the point. There is a diagram.',
    { damage: 13, interval: 0.3, speed: 1000, life: 0.9, pierce: 2, size: 6, knockback: 120 }),
  primary('churchrailing', CLASS.WARDEN, 'javelin', 'Churchyard Railing',
    'One of forty. The other thirty-nine are still on duty.',
    { damage: 13, interval: 0.29, speed: 860, life: 0.85, pierce: 5, size: 9, knockback: 200 }),
  primary('wardarts', CLASS.WARDEN, 'dart', 'War Darts',
    'Three at a time. Nobody has the patience for one.',
    { damage: 10, interval: 0.55, count: 3, spread: 9, speed: 1000, life: 0.7, pierce: 2, size: 6, knockback: 90 }),
  primary('taverndarts', CLASS.WARDEN, 'dart', 'Tavern Darts',
    'Taken in the middle of a game. Somebody still needs a double.',
    { damage: 11, interval: 0.61, count: 3, spread: 20, speed: 900, life: 0.55, pierce: 1, size: 7, knockback: 120 }),
  primary('harpoon', CLASS.WARDEN, 'harpoon', 'Harpoon',
    'Made for whales. It is adapting.',
    { damage: 18, interval: 0.35, speed: 980, life: 0.75, pierce: 2, size: 7, pull: 900 }),
  primary('boathook', CLASS.WARDEN, 'harpoon', 'Boat Hook',
    'Nobody has mentioned a boat.',
    { damage: 28, interval: 0.6, speed: 820, life: 0.8, pierce: 3, size: 10, pull: 1100 }),

  // ------------------------------------------------------------------ heavies: siege gear anyone can carry
  siege('firepot', 'Firepot',
    'A clay pot of bad intentions. Leaves a puddle.',
    { kind: 'lob', damage: 60, blastRadius: 110, charges: 3, cooldown: 1.5, knockback: 260,
      pool: { duration: 3, dps: 15, radius: 90 }, element: ELEMENT.FIRE, elementPower: 1 }),
  siege('ballistabolt', 'Ballista Bolt',
    'Meant to be fired from a ballista. You make do.',
    { kind: 'bolt', damage: 100, charges: 2, cooldown: 1.2, knockback: 520 }),
  siege('thunderhorn', 'Thunder Horn',
    'It plays one note. One is enough.',
    { kind: 'cone', damage: 25, blastRadius: 260, charges: 3, cooldown: 1.5, stun: 2, knockback: 640 }),
  siege('powderkeg', 'Powder Keg',
    'Put it down, then walk away. Briskly.',
    { kind: 'placed', damage: 160, blastRadius: 210, charges: 1, cooldown: 1, fuse: 1.2, stun: 0.6, knockback: 760 }),

  // ------------------------------------------------------------------ helms: offense and utility
  worn('kettlehelm', 'helm', 'Kettle Helm',
    'Was a kettle. Still whistles in a high wind.',
    [{ stat: 'maxHealth', op: 'add', value: 10, scale: 'item' }]),
  worn('poachershood', 'helm', 'Poacher\'s Hood',
    'Hides the face and most of the conscience.',
    [{ stat: 'critChance', op: 'add', value: 0.04, scale: 'pct' }]),
  worn('tincirclet', 'helm', 'Tin Circlet',
    'Looks like gold from a distance. Keep people at a distance.',
    [{ stat: 'goldFind', op: 'add', value: 0.1, scale: 'pct' }]),

  // ------------------------------------------------------------------ armor: health and damage reduction
  worn('quiltedcoat', 'armor', 'Quilted Coat',
    'Three blankets and some optimism.',
    [{ stat: 'maxHealth', op: 'add', value: 12, scale: 'item' }, { stat: 'moveSpeed', op: 'pct', value: 0.04, scale: 'pct' }]),
  worn('ringmail', 'armor', 'Ring Mail',
    'Four thousand rings. Somebody counted.',
    [{ stat: 'maxHealth', op: 'add', value: 20, scale: 'item' }, { stat: 'damageReduction', op: 'add', value: 0.02, scale: 'pct' }]),
  worn('dentedplate', 'armor', 'Dented Plate',
    'Every dent is a story. Most of them are short.',
    [{ stat: 'maxHealth', op: 'add', value: 26, scale: 'item' }, { stat: 'damageReduction', op: 'add', value: 0.05, scale: 'pct' },
      { stat: 'moveSpeed', op: 'pct', value: -0.05 }]),

  // ------------------------------------------------------------------ boots: each pair carries a ground move
  worn('courierboots', 'boots', 'Courier\'s Boots',
    'Very fast in one direction. Steering is extra.',
    [{ stat: 'groundMove', op: 'set', value: 'dash' }, { stat: 'moveSpeed', op: 'pct', value: 0.03, scale: 'pct' }]),
  worn('greasedclogs', 'boots', 'Greased Clogs',
    'Somebody greased the soles. Nobody has owned up.',
    [{ stat: 'groundMove', op: 'set', value: 'slide' }, { stat: 'dodgeCooldown', op: 'rate', value: 0.08, scale: 'pct' }]),
  worn('millstoneboots', 'boots', 'Millstone Boots',
    'Heavy enough to settle an argument from above.',
    [{ stat: 'groundMove', op: 'set', value: 'slam' }, { stat: 'maxHealth', op: 'add', value: 8, scale: 'item' }]),

  // ------------------------------------------------------------------ cloaks: each carries an air move
  worn('grasshoppercape', 'cloak', 'Grasshopper Cape',
    'One more jump than gravity had planned for.',
    [{ stat: 'airJumps', op: 'add', value: 1 }]),
  worn('bedsheetcloak', 'cloak', 'Bedsheet Cloak',
    'Borrowed from a washing line. Catches the wind nicely.',
    [{ stat: 'airMove', op: 'set', value: 'glide' }]),
  worn('swallowtailcloak', 'cloak', 'Swallowtail Cloak',
    'Changes direction in mid-air. The stomach follows later.',
    [{ stat: 'airMove', op: 'set', value: 'airDash' }]),

  // ------------------------------------------------------------------ trinkets: one passive each
  worn('sixthbutton', 'trinket', 'Sixth Button',
    'Every sixth shot goes off with a bang. The other five are only shots.',
    [{ stat: 'perks.nthShotBlast', op: 'perk', value: { n: 6, radius: 90, mult: 1.5 } }]),
  worn('marrowcharm', 'trinket', 'Marrow Charm',
    'A small reward for a job well done. Best not to ask what is in it.',
    [{ stat: 'healOnKill', op: 'add', value: 0.4, scale: 'item' }]),
  worn('bramblebrooch', 'trinket', 'Bramble Brooch',
    'Pinned on with care. Taken off with regret.',
    [{ stat: 'thorns', op: 'add', value: 6, scale: 'item' }]),
  worn('magpiering', 'trinket', 'Magpie\'s Ring',
    'Finds coins you did not know anyone had dropped.',
    [{ stat: 'goldFind', op: 'add', value: 0.2, scale: 'pct' }]),
  worn('drummersthimble', 'trinket', 'Drummer\'s Thimble',
    'Taps out a beat. The crowd tends to join in, briefly.',
    [{ stat: 'fervorGain', op: 'add', value: 0.2, scale: 'pct' }]),
  worn('larderkey', 'trinket', 'Larder Key',
    'Opens no larder you know of. Food turns up all the same.',
    [{ stat: 'foodFind', op: 'add', value: 0.5, scale: 'pct' }]),
]);

/**
 * Every base by id. The table has no prototype, so only real base ids find anything in it.
 * @type {Object<string, ItemBase>}
 */
export const BASE_BY_ID = Object.freeze(Object.assign(Object.create(null), Object.fromEntries(BASES.map((base) => [base.id, base]))));
