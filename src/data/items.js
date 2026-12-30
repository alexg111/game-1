// The 124 item bases. Every item is one of these plus a rarity plus rolled bonuses (data/affixes.js).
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
  pierce: 0, beyond: 0, ricochet: 0, size: 4, knockback: 60, burstCount: 1, burstGap: 0, chargeTime: 0, chargeMult: 1,
  blastRadius: 0, grow: 0, pull: 0, pin: 0, chill: 0, chop: 0, barbs: 0, trail: null,
  seek: 0, again: 0, out: 0, homeward: false, hops: 0, orbit: 0, ramp: 0, braces: 0, carry: false, swats: false, sentry: null, boot: null, feeds: 0,
  element: null, elementPower: 0, ...fields,
});

/** A HeavySpec with every field filled. */
const heavy = (id, fields) => ({
  id, kind: 'lob', damage: 40, blastRadius: 0, charges: 2, uses: 1, cooldown: 1, fuse: 0, stun: 0, snare: 0, knockback: 200,
  pool: null, drink: null, element: null, elementPower: 0, ...fields,
});

const primary = (id, classId, family, name, style, flavor, fields, mods) => (
  { id, slot: 'primary', classId, family, name, style, flavor, weapon: weapon(id, fields), mods });
/** The fields of a weapon that is swung: how far it reaches, how thick the head of it is, how many degrees wide it goes. */
const swung = (reach, size, arc) => ({ path: 'swing', life: 0.2, speed: (reach - size) / 0.2, size, spread: arc });
/** The fields of something that goes `reach` px at `speed`. */
const sent = (reach, speed) => ({ speed, life: reach / speed });
/** What carrying a weapon does to whoever carries it, as shares: health, damage reduction, move speed. */
const body = ({ health, guard, speed }) => [
  health && { stat: 'maxHealth', op: 'pct', value: health },
  guard && { stat: 'damageReduction', op: 'add', value: guard },
  speed && { stat: 'moveSpeed', op: 'pct', value: speed },
].filter(Boolean);
/** Bows and crossbows are the weapons of critical hits: holding one adds 5% to the chance. */
const BOW_EDGE = [{ stat: 'critChance', op: 'add', value: 0.05 }];
const siege = (id, name, flavor, fields) => (
  { id, slot: 'heavy', classId: null, family: fields.kind, name, flavor, heavy: heavy(id, fields), mods: [] });
const worn = (id, slot, name, flavor, mods) => ({ id, slot, classId: null, family: slot, name, flavor, mods });

/**
 * @typedef {Object} ItemBase
 * @property {string} id
 * @property {string} slot        one of ITEM_SLOTS
 * @property {string|null} classId  for a primary, the class it is for, or null if anybody can hold it; null for everything else
 * @property {string} family      weapon family for primaries, the kind for heavies, the slot otherwise
 * @property {string} name
 * @property {string} flavor
 * @property {string} [style]     how a primary plays, in plain words
 * @property {import('../shared/contracts.js').WeaponSpec} [weapon]  level-1 template, primaries only
 * @property {import('../shared/contracts.js').HeavySpec} [heavy]    level-1 template, heavies only
 * @property {{stat:string, op:string, value:*, scale?:'item'|'pct'}[]} mods  what wearing it changes, at level 1
 */

/** @type {ItemBase[]} */
export const BASES = deepFreeze([
  // What sets the primaries apart, more than their damage: how close they work, how fast, how many they reach at once, what
  // they do besides hurting, and what carrying one does to its owner (body).
  // Speed, damage and number are one bargain (test/game-tradeoffs.test.js): a plain weapon is good at two of them at the most. A foot soldier of level 1 has 185 health.
  // What is quick makes three attacks a second or so, never more than four, and takes five of them to fell one; if it strikes several, it is softer on each. What is heavy takes
  // a third or more of one's health at a blow, and is slow about it. Only a stream, a spray or a beam or the like, never stops, very softly. Nothing plain fells anybody at once
  // (test/game-blows.test.js). Twice as quick as that is what a hero comes to by the end of the game, with everything put into it; and a stronger mix than these is what rare
  // bonuses and legendaries are for (data/affixes.js, data/legendaries.js).
  // The first of a family is the plain case of its style and the second crosses it with another.
  // `style` says it in plain words.
  // Abilities and moves do not care which is in the hand: they go by the hero's blow (data/classes.js).
  // ------------------------------------------------------------------ Fletcher primaries
  primary('shortbow', CLASS.FLETCHER, 'shortbow', 'Shortbow', 'Rapid arrows on the run',
    'The first bow anyone is handed. Hard to get wrong, though people manage.',
    { damage: 40, spread: 3, interval: 0.33, speed: 1100, life: 0.7, knockback: 45 }, [...BOW_EDGE, ...body({ health: 0.12, guard: 0.05, speed: 0.08 })]),
  primary('hedgebow', CLASS.FLETCHER, 'shortbow', 'Hedge Bow', 'Rapid pairs at short range, for the very quick',
    'Cut from a hedge that was not consulted. Quick, and not fussy about where.',
    { damage: 26, interval: 0.42, count: 2, spread: 14, speed: 950, life: 0.52, knockback: 60 }, [...BOW_EDGE, ...body({ health: 0.18, guard: 0.05, speed: 0.12 })]),
  primary('longbow', CLASS.FLETCHER, 'longbow', 'Longbow', 'One huge shot from far away',
    'Takes a moment to draw. Whatever it hits takes longer to get over it.',
    { mode: 'charge', damage: 17.5, interval: 0.25, speed: 1700, life: 0.9, size: 5, knockback: 160, chargeTime: 0.75, chargeMult: 6 },
    [...BOW_EDGE, { stat: 'critMult', op: 'add', value: 0.4 }, ...body({ health: 0.14, guard: 0.05, speed: -0.06 })]),
  primary('tollgatebow', CLASS.FLETCHER, 'longbow', 'Tollgate Bow', 'One big shot that stops a whole line',
    'The bar off a toll gate, with a string on it. Nobody gets past for free.',
    { mode: 'charge', damage: 19, interval: 0.3, speed: 1400, life: 1, pierce: 3, size: 8, knockback: 420, pin: 0.8, chargeTime: 1, chargeMult: 4.5 },
    [...BOW_EDGE, ...body({ health: 0.16, guard: 0.08, speed: -0.08 })]),
  primary('clatterbow', CLASS.FLETCHER, 'crossbow', 'Clatterbow', 'Hard bursts at middle range',
    'Three bolts in a hurry, then a short sit-down.',
    { mode: 'burst', damage: 30, interval: 0.62, speed: 1300, life: 0.65, knockback: 180, burstCount: 3, burstGap: 0.09 }, [...BOW_EDGE, ...body({ health: 0.2, guard: 0.06 })]),
  primary('peppermill', CLASS.FLETCHER, 'crossbow', 'Pepper Mill', 'A wide blast up close that throws them back',
    'A good coarse grind, all at once. Nobody has ever asked for less.',
    { damage: 10.5, pierce: 1, interval: 0.9, count: 7, spread: 32, speed: 1050, life: 0.34, knockback: 300 }, [...BOW_EDGE, ...body({ health: 0.28, guard: 0.1 })]),
  primary('breadknives', CLASS.FLETCHER, 'knife', 'Bread Knives', 'Very fast melee and critical hits',
    'Long teeth and no conversation. The bread never stood a chance.',
    { ...swung(95, 12, 90), damage: 38, interval: 0.3, pierce: 1, knockback: 55 },
    [{ stat: 'critChance', op: 'add', value: 0.12 }, { stat: 'dodgeCooldown', op: 'rate', value: 0.15 }, { stat: 'healOnKill', op: 'add', value: 2.8, scale: 'item' }, ...body({ health: 0.36, guard: 0.22, speed: 0.05 })]),
  primary('toastingfork', CLASS.FLETCHER, 'knife', 'Toasting Fork', 'Long, narrow jabs that keep them off you',
    'Three points. All of them are about personal space.',
    { ...swung(175, 10, 24), damage: 50, interval: 0.5, pierce: 2, knockback: 220 }, [{ stat: 'critChance', op: 'add', value: 0.1 }, ...body({ health: 0.46, guard: 0.28, speed: 0.04 })]),
  // On a string: one goes wherever it is wanted, the other goes and comes back.
  primary('champconker', CLASS.FLETCHER, 'string', 'Champion Conker', 'Goes where you aim, and stays on them',
    'Unbeaten since October. The string has been changed twice.',
    { path: 'held', ...sent(290, 1050), damage: 44, interval: 0.12, again: 0.4, out: 1, size: 15, knockback: 25 }, [...BOW_EDGE, ...body({ health: 0.42, guard: 0.28, speed: 0.04 })]),
  primary('coathanger', CLASS.FLETCHER, 'string', 'Coat Hanger', 'Out through all of them, and back again',
    'You can throw it away as often as you like.',
    { ...sent(400, 1250), damage: 21, interval: 0.1, homeward: true, out: 1, pierce: 9, size: 14, knockback: 90 }, [...BOW_EDGE, ...body({ health: 0.12, guard: 0.05, speed: 0.1 })]),
  // Birds find their own way.
  primary('homingpigeons', CLASS.FLETCHER, 'bird', 'Homing Pigeons', 'Finds its own target from a long way off',
    'They always find their way home. They are not particular about whose.',
    { ...sent(820, 600), damage: 48, interval: 0.42, spread: 50, seek: 330, size: 9, knockback: 30 }, [...BOW_EDGE, ...body({ health: 0.14, guard: 0.05, speed: 0.04 })]),
  primary('loosegoose', CLASS.FLETCHER, 'bird', 'Loose Goose', 'Two of them fight for you while you keep away',
    'Nobody let it out. It has simply stopped being in.',
    { ...sent(3500, 500), damage: 16, interval: 0.6, spread: 70, seek: 420, again: 0.5, out: 2, size: 16, knockback: 110 }, [...BOW_EDGE, ...body({ health: 0.04, guard: 0.02, speed: 0.1 })]),

  // ------------------------------------------------------------------ Reaver primaries
  // The axes are swung, so the Reaver's close-range trait counts for nearly all of it.
  primary('handaxe', CLASS.REAVER, 'handaxe', 'Hand Axe', 'Fast melee that heals with every kill',
    'For chopping wood, and anything that behaves like wood.',
    { ...swung(105, 16, 110), damage: 38, interval: 0.36, pierce: 2, knockback: 140 },
    [{ stat: 'healOnKill', op: 'add', value: 2.3, scale: 'item' }, ...body({ health: 0.18, guard: 0.12, speed: 0.06 })]),
  primary('hatchets', CLASS.REAVER, 'handaxe', 'Twin Hatchets', 'Chops up close, throws at whoever is not',
    'Two hatchets. One for company, one to send on ahead.',
    { path: 'arc', damage: 24, interval: 0.42, count: 2, spread: 9, speed: 820, gravity: 900, life: 0.7, pierce: 1, size: 8, knockback: 110, chop: 105 }, body({ health: 0.28, guard: 0.12, speed: 0.04 })),
  primary('greataxe', CLASS.REAVER, 'greataxe', 'Great Axe', 'Slow sweeps that hit everybody in front',
    'Great is a measurement, not a review.',
    { ...swung(155, 28, 160), damage: 80, interval: 0.95, pierce: 12, knockback: 340 }, body({ health: 0.42, guard: 0.2, speed: -0.08 })),
  primary('orchardfeller', CLASS.REAVER, 'greataxe', 'Orchard Feller', 'One enormous blow, wound up first',
    'Retired from forestry after an incident with an orchard.',
    { ...swung(170, 32, 120), mode: 'charge', damage: 25, interval: 0.4, pierce: 4, knockback: 480, chargeTime: 0.8, chargeMult: 4.4 }, body({ health: 0.32, guard: 0.2, speed: -0.12 })),
  // Hammers are lobbed at the spot aimed at, over whoever is in between, and burst where they come down.
  primary('tentmallet', CLASS.REAVER, 'hammer', 'Tent Mallet', 'Comes down on one of them, over the rest, and dazes them',
    'For tent pegs. The pegs have stopped complaining.',
    { path: 'lob', damage: 56, interval: 0.5, speed: 880, gravity: 1600, life: 2, size: 10, knockback: 140, blastRadius: 52, pin: 1.1 }, body({ health: 0.24, guard: 0.1, speed: -0.03 })),
  primary('anvilonastick', CLASS.REAVER, 'hammer', 'Anvil on a Stick', 'Slow, very wide bursts that daze everybody in them',
    'Somebody was asked to bring a hammer, and did their best.',
    { path: 'lob', damage: 74, interval: 1.3, speed: 800, gravity: 1600, life: 2, size: 15, knockback: 380, blastRadius: 140, pin: 1.3 }, body({ health: 0.24, guard: 0.08, speed: -0.1 })),
  // Two that belong in a belfry and a dining room.
  primary('bellclapper', CLASS.REAVER, 'peal', 'Bell Clapper', 'Whirls round you, then flies when you let go',
    'It has not hit a bell for weeks. It is making do.',
    { path: 'flail', mode: 'charge', ...sent(390, 1050), damage: 20, interval: 0.25, again: 0.25, orbit: 92, out: 1, homeward: true, size: 20, knockback: 360, blastRadius: 85, chargeTime: 0.8, chargeMult: 4.2 },
    body({ health: 0.25, guard: 0.12, speed: -0.06 })),
  primary('dinnergong', CLASS.REAVER, 'peal', 'Dinner Gong', 'Everybody comes, and everybody gets it',
    'One bang and they all come running. It has never once been about dinner.',
    { path: 'ring', damage: 48, interval: 1.2, blastRadius: 220, pull: 950, knockback: 0 }, body({ health: 0.38, guard: 0.18, speed: -0.04 })),
  // Sprays: a great many small hits, on everybody in the way of them.
  primary('fireeatersflask', CLASS.REAVER, 'spray', 'Fire-Eater\'s Flask', 'Breathes fire on everybody close by',
    'For external use only. The label is quite firm about it.',
    { ...sent(240, 640), damage: 4.4, interval: 0.07, spread: 14, pierce: 5, size: 9, grow: 75, knockback: 12, element: ELEMENT.FIRE, elementPower: 0.45 }, body({ health: 0.32, guard: 0.16, speed: 0.03 })),
  primary('gravypump', CLASS.REAVER, 'spray', 'Gravy Pump', 'Hoses them down, slows them and leaves a mess',
    'Thick enough to stand a spoon in. Several people are still in it.',
    { path: 'arc', speed: 820, gravity: 1500, life: 0.7, damage: 7, interval: 0.12, spread: 9, pierce: 1, size: 9, knockback: 30, chill: 0.16, trail: { duration: 1.6, radius: 48, share: 0.35 } }, body({ health: 0.28, guard: 0.09, speed: -0.05 })),

  // ------------------------------------------------------------------ Hexer primaries
  // Each comes with an element of its own; a bonus for an element replaces it at full strength.
  primary('hazelwand', CLASS.HEXER, 'wand', 'Hazel Wand', 'Steady bolts that go on to the next one',
    'The first spell anybody learns is fire. So is the second.',
    { damage: 36, interval: 0.42, speed: 900, life: 0.7, size: 6, knockback: 30, blastRadius: 30, element: ELEMENT.FIRE, elementPower: 0.6 },
    [{ stat: 'perks.hearsay', op: 'perk', value: { n: 1, radius: 200, mult: 0.6 } }, ...body({ health: 0.16, guard: 0.07, speed: 0.06 })]),
  primary('tuningfork', CLASS.HEXER, 'wand', 'Tuning Fork', 'A rapid crackle through a crowd, for the very quick',
    'Made for bells. Hums before a thunderstorm, and throughout.',
    { damage: 30, spread: 5, interval: 0.3, speed: 1150, life: 0.62, size: 6, knockback: 40, blastRadius: 26, element: ELEMENT.STORM, elementPower: 1.5 }, body({ health: 0.14, guard: 0.05, speed: 0.1 })),
  primary('lamplighterpole', CLASS.HEXER, 'staff', 'Lamplighter\'s Pole', 'One enormous blast, held back first',
    'Brings light to dark streets. The streets were given notice.',
    { mode: 'charge', damage: 19, interval: 0.4, speed: 620, life: 1.2, size: 13, knockback: 200, blastRadius: 110, chargeTime: 0.8, chargeMult: 4, element: ELEMENT.RADIANT, elementPower: 0.6 },
    body({ health: 0.14, guard: 0.05, speed: -0.08 })),
  primary('weathervane', CLASS.HEXER, 'staff', 'Weathervane', 'Wide bursts that freeze a group',
    'Always points north. Lately it has been bringing some of it back.',
    { damage: 50, interval: 0.9, speed: 700, life: 1, size: 11, knockback: 60, blastRadius: 115, element: ELEMENT.FROST, elementPower: 1.7 }, body({ health: 0.18, guard: 0.06, speed: -0.04 })),
  primary('chapelcenser', CLASS.HEXER, 'censer', 'Chapel Censer', 'Close clouds that push, and leave light on the ground',
    'On loan from a chapel. The chapel has been asking.',
    { damage: 24, interval: 0.65, speed: 920, life: 0.3, pierce: 12, size: 12, grow: 200, knockback: 160, trail: { duration: 1.8, radius: 75, share: 0.5 }, element: ELEMENT.RADIANT, elementPower: 0.6 },
    body({ health: 0.34, guard: 0.1 })),
  primary('kippersmoker', CLASS.HEXER, 'censer', 'Kipper Smoker', 'Draws a line of fire and waits behind it',
    'Swing it at somebody and they are cured by Thursday.',
    { damage: 19, interval: 0.75, speed: 820, life: 0.38, pierce: 12, size: 14, grow: 170, knockback: 40, trail: { duration: 3, radius: 45, share: 0.45, line: true }, element: ELEMENT.FIRE, elementPower: 1 },
    body({ health: 0.34, guard: 0.14, speed: -0.04 })),
  primary('unabridged', CLASS.HEXER, 'tome', 'Unabridged Edition', 'Heavy melee that bursts with lightning',
    'Nobody has ever finished it. Plenty have been finished by it.',
    { ...swung(125, 22, 120), damage: 62, interval: 0.75, pierce: 2, knockback: 260, blastRadius: 90, element: ELEMENT.STORM, elementPower: 0.8 }, body({ health: 0.6, guard: 0.28, speed: -0.06 })),
  primary('overduebook', CLASS.HEXER, 'tome', 'Overdue Book', 'Quick melee that freezes whoever comes close',
    'Due back in the autumn. The library sends its coldest regards.',
    { ...swung(110, 16, 130), damage: 42, interval: 0.42, pierce: 2, knockback: 70, element: ELEMENT.FROST, elementPower: 1.1 },
    [{ stat: 'healOnKill', op: 'add', value: 2, scale: 'item' }, ...body({ health: 0.55, guard: 0.28 })]),
  // Light through glass gets there at once.
  primary('burningglass', CLASS.HEXER, 'glass', 'Burning Glass', 'A long beam that burns hotter the longer it stays',
    'Meant for reading small print. The small print has gone.',
    { path: 'beam', ...sent(600, 2800), damage: 11, interval: 0.1, ramp: 0.75, size: 9, knockback: 0, element: ELEMENT.FIRE, elementPower: 0.3 }, body({ health: 0.54, guard: 0.24, speed: -0.05 })),
  primary('stainedglass', CLASS.HEXER, 'glass', 'Stained Glass', 'Three beams at once, through everybody',
    'There was a saint in it. He would rather not be involved.',
    { path: 'beam', ...sent(430, 2800), damage: 5.5, interval: 0.135, count: 3, spread: 34, pierce: 3, size: 6, knockback: 10, element: ELEMENT.RADIANT, elementPower: 0.35 }, body({ health: 0.24, guard: 0.06 })),
  // Jars: one is put down and left to it, the other is opened.
  primary('glowwormjar', CLASS.HEXER, 'jar', 'Jar of Glow-worms', 'Put down up to three, and let them do the shooting',
    'They do not like the dark, or what comes out of it.',
    { path: 'plant', speed: 760, gravity: 1500, life: 3, damage: 20, interval: 0.55, out: 3, size: 11, knockback: 30, sentry: { life: 14, every: 0.55, range: 400 }, element: ELEMENT.STORM, elementPower: 0.4 }, body({ health: 0.12, guard: 0.05, speed: 0.07 })),
  primary('bottleddraught', CLASS.HEXER, 'jar', 'Bottled Draught', 'A gale that pushes, chills and turns arrows round',
    'From under the door of a very old house. Keep it stoppered.',
    { ...sent(330, 720), damage: 6.8, interval: 0.1, spread: 12, pierce: 8, size: 13, grow: 110, knockback: 190, swats: true, element: ELEMENT.FROST, elementPower: 0.3 }, body({ health: 0.22, guard: 0.08 })),

  // ------------------------------------------------------------------ Warden primaries
  primary('javelin', CLASS.WARDEN, 'javelin', 'Javelin', 'One heavy throw through a whole line',
    'Throw the end with the point. There is a diagram.',
    { damage: 72, interval: 0.95, speed: 1150, life: 0.85, pierce: 4, size: 7, knockback: 180 }, body({ guard: 0.04 })),
  primary('churchrailing', CLASS.WARDEN, 'javelin', 'Churchyard Railing', 'Drawn back first, then through everybody',
    'One of forty. The other thirty-nine are still on duty.',
    { mode: 'charge', damage: 22, interval: 0.4, speed: 1000, life: 0.9, pierce: 5, size: 10, knockback: 360, chargeTime: 0.75, chargeMult: 4.4 }, body({ health: 0.2, guard: 0.14, speed: -0.04 })),
  primary('wardarts', CLASS.WARDEN, 'dart', 'War Darts', 'Quick darts that stay in and go on hurting',
    'Three at a time. Nobody has the patience for one.',
    { damage: 11.5, interval: 0.42, count: 3, spread: 10, speed: 1050, life: 0.6, size: 6, knockback: 30, barbs: 0.8 }, body({ speed: 0.08 })),
  primary('taverndarts', CLASS.WARDEN, 'dart', 'Tavern Darts', 'A wide handful that stays in a whole crowd',
    'Taken in the middle of a game. Somebody still needs a double.',
    { damage: 6.5, interval: 0.65, count: 6, spread: 44, speed: 900, life: 0.45, size: 7, knockback: 60, barbs: 1 }, body({ health: 0.05, speed: 0.05 })),
  primary('harpoon', CLASS.WARDEN, 'harpoon', 'Harpoon', 'Drags them in and holds them there',
    'Made for whales. It is adapting.',
    { damage: 46, interval: 0.55, speed: 1000, life: 0.75, pierce: 2, size: 7, pull: 1000, pin: 0.9 }, body({ health: 0.12, guard: 0.1 })),
  primary('boathook', CLASS.WARDEN, 'harpoon', 'Boat Hook', 'Long melee that hauls a group in',
    'Nobody has mentioned a boat.',
    { ...swung(195, 14, 50), damage: 52, interval: 0.65, pierce: 3, pull: 900 }, body({ health: 0.34, guard: 0.24 })),
  // Two more things to stand behind.
  primary('dustbinlid', CLASS.WARDEN, 'door', 'Dustbin Lid', 'Bounces from one to the next, and comes home',
    'It always comes back. So does the smell.',
    { ...sent(520, 950), damage: 52, interval: 0.8, hops: 3, homeward: true, out: 1, size: 13, knockback: 160 }, body({ guard: 0.07, speed: 0.04 })),
  primary('barndoor', CLASS.WARDEN, 'door', 'Barn Door', 'Hide behind it, let them hit it, then let go',
    'People say you could not hit one. People have been hitting this one all week.',
    { ...swung(180, 26, 140), mode: 'charge', damage: 22, interval: 0.35, pierce: 9, knockback: 640, pin: 0.6, chargeTime: 0.75, chargeMult: 4, braces: 0.75 }, body({ health: 0.28, guard: 0.12, speed: -0.1 })),
  // And two to run at people with: how hard they hit is a matter of how fast she is going.
  primary('curtainpole', CLASS.WARDEN, 'charge', 'Curtain Pole', 'Run at them with it: the faster, the harder',
    'It was always going to be curtains for somebody.',
    { path: 'lance', ...sent(160, 800), size: 12, damage: 48, interval: 0.4, spread: 56, again: 0.65, pierce: 7, knockback: 300 }, body({ health: 0.12, guard: 0.08, speed: 0.14 })),
  primary('wheelbarrow', CLASS.WARDEN, 'charge', 'Wheelbarrow', 'Scoops them up and takes them with you',
    'One wheel, two handles, and no plan for the far end.',
    { path: 'lance', ...sent(120, 400), size: 16, damage: 11, interval: 0.15, spread: 110, again: 0.1, pierce: 12, carry: true, knockback: 0 }, body({ health: 0.36, guard: 0.2, speed: 0.04 })),

  // ------------------------------------------------------------------ primaries anybody can hold
  // Four that no class has a claim to, each a way of fighting that none of them has. They have to be fair in all four pairs of hands.
  primary('wheelofcheese', null, 'anybody', 'Wheel of Cheese', 'Rolls through everybody, and faster downhill',
    'Rolled downhill once a year for sport. This is not sport.',
    { path: 'roll', ...sent(1000, 560), gravity: 1150, damage: 56, interval: 1.15, pierce: 12, size: 26, knockback: 340 }, body({ health: 0.28, guard: 0.15, speed: -0.02 })),
  primary('rakeinthegrass', null, 'anybody', 'Rake in the Grass', 'Lies there until somebody treads on it',
    'Teeth up, handle down. Somebody always finds it.',
    { path: 'strew', speed: 760, gravity: 1700, life: 3, damage: 66, interval: 0.34, spread: 10, out: 5, size: 10, knockback: 120, pin: 0.8, sentry: { life: 40, every: 0.8, range: 34 } }, body({ health: 0.24, guard: 0.14, speed: 0.04 })),
  primary('stockpot', null, 'anybody', 'Stockpot', 'Scalds them where it lands, and feeds you there',
    'On the boil since the spring. Everybody gets some, wanted or not.',
    { path: 'lob', speed: 760, gravity: 1700, life: 2, damage: 25, interval: 0.85, size: 12, knockback: 40, blastRadius: 95, trail: { duration: 3, radius: 85, share: 0.95 }, feeds: 0.015 }, body({ health: 0.28, guard: 0.12, speed: -0.03 })),
  primary('pigsbladder', null, 'anybody', 'Pig\'s Bladder', 'One ball: get to it, and boot it on harder',
    'The whole village against the next one, once a year. This is the ball.',
    { path: 'ball', speed: 900, gravity: 2400, life: 2.2, damage: 36, interval: 0.3, out: 1, size: 14, knockback: 220, boot: { more: 0.5, most: 6 } },
    [{ stat: 'abilityGain', op: 'add', value: 0.6 }, ...body({ health: 0.34, guard: 0.2, speed: 0.05 })]), // for the times it does not come back

  // ------------------------------------------------------------------ heavies: siege gear anyone can carry
  siege('firepot', 'Firepot',
    'A clay pot of bad intentions. Leaves a puddle.',
    { kind: 'lob', damage: 130, blastRadius: 110, charges: 3, cooldown: 1.5, knockback: 260,
      pool: { duration: 3, dps: 36, radius: 90 }, element: ELEMENT.FIRE, elementPower: 1 }),
  siege('jarofjanuary', 'Jar of January',
    'Kept from last winter. Nobody remembers putting the lid on.',
    { kind: 'lob', damage: 98, blastRadius: 140, charges: 3, cooldown: 1.5, knockback: 120,
      pool: { duration: 4, dps: 20, radius: 120 }, element: ELEMENT.FROST, elementPower: 1.2 }),
  siege('ballistabolt', 'Ballista Bolt',
    'Meant to be fired from a ballista. You make do.',
    { kind: 'bolt', damage: 295, charges: 2, cooldown: 1.2, knockback: 520 }),
  siege('lightningrod', 'Lightning Rod',
    'Kept the lightning off a church for years. It has been saving it up.',
    { kind: 'bolt', damage: 47, charges: 3, uses: 4, cooldown: 0.3, knockback: 140, element: ELEMENT.STORM, elementPower: 0.5 }),
  siege('thunderhorn', 'Thunder Horn',
    'It plays one note. One is enough.',
    { kind: 'cone', damage: 118, blastRadius: 260, charges: 3, cooldown: 1.5, stun: 2, knockback: 640 }),
  siege('smithsbellows', 'Smith\'s Bellows',
    'Borrowed from a forge. A certain amount of the forge came too.',
    { kind: 'cone', damage: 32, blastRadius: 230, charges: 3, uses: 8, cooldown: 0.15, knockback: 60, element: ELEMENT.FIRE, elementPower: 1 }),
  siege('powderkeg', 'Powder Keg',
    'Put it down, then walk away. Briskly.',
    { kind: 'placed', damage: 590, blastRadius: 230, charges: 1, cooldown: 1, fuse: 1.2, stun: 0.6, knockback: 760 }),
  siege('beehive', 'Beehive',
    'Put it down gently. Do not hum.',
    { kind: 'placed', damage: 117, blastRadius: 120, charges: 2, cooldown: 1, fuse: 0.7, knockback: 160,
      pool: { duration: 5, dps: 71, radius: 130 } }),
  siege('chamberpot', 'Chamber Pot',
    'Emptied from an upstairs window, as is traditional.',
    { kind: 'lob', damage: 86, blastRadius: 110, charges: 3, cooldown: 1.5, knockback: 160,
      pool: { duration: 4, dps: 39, radius: 110 }, element: ELEMENT.BLIGHT, elementPower: 1.2 }),
  siege('largemousetrap', 'Mousetrap, Large',
    'For a mouse of about your height.',
    { kind: 'placed', damage: 105, charges: 2, uses: 5, cooldown: 0.25, snare: 4, knockback: 0 }),
  // and two that are not for throwing
  siege('medicinalbrandy', 'Medicinal Brandy',
    'For medicinal purposes. The purposes vary.',
    { kind: 'drink', damage: 0, charges: 2, cooldown: 3, knockback: 0, drink: { healPct: 0.3, over: 3, haste: 0.25, time: 5 } }),
  siege('churchpew', 'Church Pew',
    'Takes six to carry. You have momentum.',
    { kind: 'rush', damage: 395, charges: 1, cooldown: 1, knockback: 620 }),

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
  worn('duellistshat', 'helm', 'Duellist\'s Hat',
    'The previous owner never lost a duel, up to a point.',
    [{ stat: 'critMult', op: 'add', value: 0.2, scale: 'pct' }]),
  worn('papercrown', 'helm', 'Paper Crown',
    'Left over from a party. So was whoever it came off.',
    [{ stat: 'fervorGain', op: 'add', value: 0.1, scale: 'pct' }]),
  worn('beekeepersveil', 'helm', 'Beekeeper\'s Veil',
    'Keeps bees out. Also keeps them in.',
    [{ stat: 'abilityGain', op: 'add', value: 0.1, scale: 'pct' }]),
  // and those that ask for a way of fighting
  worn('nightwatchmanscap', 'helm', 'Nightwatchman\'s Cap',
    'Issued for standing in one place all night. It disapproves of walking.',
    [{ stat: 'perks.standFast', op: 'perk', value: { after: 1, more: 0.25 } }]),
  worn('fairgroundmask', 'helm', 'Fairground Mask',
    'Nobody knows who is under it. Whoever it is has started to enjoy this.',
    [{ stat: 'perks.fervorPace', op: 'perk', value: { haste: 0.03, speed: 0.02 } }]),
  worn('candlesnuffer', 'helm', 'Candle Snuffer',
    'Pointed, and proud of it. Has never once ducked.',
    [{ stat: 'damage', op: 'pct', value: 0.15 }, { stat: 'maxHealth', op: 'pct', value: -0.2 }]),
  worn('tallymanscap', 'helm', 'Tallyman\'s Cap',
    'It counts them as they fall. Every score, it hands you something to throw.',
    [{ stat: 'perks.killCharge', op: 'perk', value: { n: 9 } }]),
  worn('bandmastershat', 'helm', 'Bandmaster\'s Hat',
    'Everybody near it keeps time. Nobody remembers agreeing to.',
    [{ stat: 'aura.haste', op: 'add', value: 0.06, scale: 'pct' }]),
  worn('steeplejackscap', 'helm', 'Steeplejack\'s Cap',
    'No fear of heights. It is the ground it does not trust.',
    [{ stat: 'dmgAirborne', op: 'add', value: 0.2, scale: 'pct' }]),

  // ------------------------------------------------------------------ armor: health, damage reduction, and what a hit or a kill does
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
  worn('pincushionvest', 'armor', 'Pincushion Vest',
    'Worn with the points outward. There was a meeting about it.',
    [{ stat: 'maxHealth', op: 'add', value: 20, scale: 'item' }, { stat: 'thorns', op: 'add', value: 4, scale: 'item' }]),
  worn('undertakerscoat', 'armor', 'Undertaker\'s Coat',
    'Cut for sad occasions. It cheers up as the day goes on.',
    [{ stat: 'maxHealth', op: 'add', value: 18, scale: 'item' }, { stat: 'healOnKill', op: 'add', value: 0.7, scale: 'item' }]),
  worn('herringbarrel', 'armor', 'Herring Barrel',
    'Comes with braces. The herring have moved out, mostly.',
    [{ stat: 'maxHealth', op: 'add', value: 22, scale: 'item' }, { stat: 'damageReduction', op: 'add', value: 0.04, scale: 'pct' },
      { stat: 'primary.knockback', op: 'pct', value: 0.2, scale: 'pct' }]),
  // and those that decide how a hero takes a hit, each with less health than a plain coat for it
  worn('dressinggown', 'armor', 'Dressing Gown',
    'For convalescing in. It insists.',
    [{ stat: 'maxHealth', op: 'add', value: 12, scale: 'item' }, { stat: 'perks.mends', op: 'perk', value: { after: 5, healPct: 0.02 } }]),
  worn('feastdaydoublet', 'armor', 'Feast-Day Doublet',
    'Let out twice at the seams. There is room for more.',
    [{ stat: 'maxHealth', op: 'add', value: 14, scale: 'item' }, { stat: 'perks.overfill', op: 'perk', value: 0.25 }]),
  worn('marketdaycoat', 'armor', 'Market-Day Coat',
    'Made for crowds. The more they press, the less it minds.',
    [{ stat: 'maxHealth', op: 'add', value: 14, scale: 'item' }, { stat: 'perks.crowdGuard', op: 'perk', value: { each: 0.04, most: 0.3 } }]),
  worn('freetraderscoat', 'armor', 'Free Trader\'s Coat',
    'More pockets than the tailor was told about.',
    [{ stat: 'maxHealth', op: 'add', value: 14, scale: 'item' }, { stat: 'heavy.charges', op: 'add', value: 1 }]),
  worn('nightshirt', 'armor', 'Nightshirt',
    'Not what anybody planned to be wearing.',
    [{ stat: 'maxHealth', op: 'add', value: 4, scale: 'item' }, { stat: 'moveSpeed', op: 'pct', value: 0.1 }, { stat: 'dodgeCooldown', op: 'rate', value: 0.25 }]),
  worn('horsehairvest', 'armor', 'Horsehair Vest',
    'It itches. You take it out on other people.',
    [{ stat: 'maxHealth', op: 'add', value: 14, scale: 'item' }, { stat: 'perks.hurtHaste', op: 'perk', value: { more: 0.2, time: 4 } }]),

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
  worn('debtorsshoes', 'boots', 'Debtor\'s Shoes',
    'Always one street ahead of somebody.',
    [{ stat: 'groundMove', op: 'set', value: 'sprint' }, { stat: 'goldFind', op: 'add', value: 0.08, scale: 'pct' }]),
  worn('absentslippers', 'boots', 'Absent Slippers',
    'Here one moment. Over there the next, wondering why.',
    [{ stat: 'groundMove', op: 'set', value: 'blink' }, { stat: 'maxHealth', op: 'add', value: 8, scale: 'item' }]),
  worn('hobnailboots', 'boots', 'Hobnail Boots',
    'Forty nails to a sole, and every one gets a turn.',
    [{ stat: 'groundMove', op: 'set', value: 'stomp' }, { stat: 'jumpSpeed', op: 'pct', value: 0.03, scale: 'pct' }]),
  worn('cattlemarketboots', 'boots', 'Cattle Market Boots',
    'Made for getting cattle to move. People are easier.',
    [{ stat: 'groundMove', op: 'set', value: 'barge' }]),
  worn('allotmentboots', 'boots', 'Allotment Boots',
    'Once they are in, they are in. Ask the dahlias.',
    [{ stat: 'groundMove', op: 'set', value: 'dig' }]),
  worn('downhillshoes', 'boots', 'Downhill Shoes',
    'Fine once they get going. The trouble is stopping.',
    [{ stat: 'groundMove', op: 'set', value: 'dash' }, { stat: 'perks.gathersPace', op: 'perk', value: { each: 0.04, most: 0.4 } }]),
  worn('unwipedboots', 'boots', 'Unwiped Boots',
    'Whatever you walked through, you are sharing it.',
    [{ stat: 'groundMove', op: 'set', value: 'slide' }, { stat: 'perks.leavesMud', op: 'perk', value: 3 }]),

  // ------------------------------------------------------------------ cloaks: each carries an air move, or something else in its place
  worn('grasshoppercape', 'cloak', 'Grasshopper Cape',
    'One more jump than gravity had planned for.',
    [{ stat: 'airJumps', op: 'add', value: 1 }]),
  worn('bedsheetcloak', 'cloak', 'Bedsheet Cloak',
    'Borrowed from a washing line. Catches the wind nicely.',
    [{ stat: 'airMove', op: 'set', value: 'glide' }]),
  worn('swallowtailcloak', 'cloak', 'Swallowtail Cloak',
    'Changes direction in mid-air. The stomach follows later.',
    [{ stat: 'airMove', op: 'set', value: 'airDash' }]),
  worn('goosedownmantle', 'cloak', 'Goosedown Mantle',
    'Sixteen geese went into it. None of them has come down yet.',
    [{ stat: 'airMove', op: 'set', value: 'hover' }]),
  worn('sweepscloak', 'cloak', 'Sweep\'s Cloak',
    'Goes up like smoke. Comes down like a sweep.',
    [{ stat: 'airMove', op: 'set', value: 'updraft' }]),
  worn('gannetcape', 'cloak', 'Gannet Cape',
    'After a bird that goes in head first and works out the rest later.',
    [{ stat: 'airMove', op: 'set', value: 'dive' }]),
  worn('rooferscloak', 'cloak', 'Roofer\'s Cloak',
    'Carries a few slates up with it. They come down separately.',
    [{ stat: 'airMove', op: 'set', value: 'slates' }]),
  worn('dandelioncape', 'cloak', 'Dandelion Cape',
    'One puff and it is off again.',
    [{ stat: 'perks.airKillJump', op: 'perk', value: true }]),
  worn('motheatencloak', 'cloak', 'Moth-Eaten Cloak',
    'Mostly holes. The arrows keep finding them.',
    [{ stat: 'perks.fullOfHoles', op: 'perk', value: true }]),
  worn('tarpaulin', 'cloak', 'Tarpaulin',
    'Keeps the weather off your back. Lately the weather has had axes.',
    [{ stat: 'perks.backCover', op: 'perk', value: 0.4 }]),

  // ------------------------------------------------------------------ trinkets: one passive each
  worn('sixthbutton', 'trinket', 'Sixth Button',
    'Every sixth shot goes off with a bang. The other five are only shots.',
    [{ stat: 'perks.nthShotBlast', op: 'perk', value: { n: 6, radius: 60, mult: 1 } }]),
  worn('marrowcharm', 'trinket', 'Marrow Charm',
    'A small reward for a job well done. Best not to ask what is in it.',
    [{ stat: 'healOnKill', op: 'add', value: 0.9, scale: 'item' }]),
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
  worn('jewellersloupe', 'trinket', 'Jeweller\'s Loupe',
    'Shows up every flaw. The dead have several.',
    [{ stat: 'critMult', op: 'add', value: 0.4, scale: 'pct' }]),
  worn('bagofnails', 'trinket', 'Bag of Nails',
    'There is a hole in it. It is worst when you turn quickly.',
    [{ stat: 'perks.dodgeBurst', op: 'perk', value: 5 }]),
  worn('froginabox', 'trinket', 'Frog in a Box',
    'It wants to be higher up. For now you are going the same way.',
    [{ stat: 'airJumps', op: 'add', value: 1 }]),
  worn('eggtimer', 'trinket', 'Egg Timer',
    'Everything takes three minutes. With this, slightly less.',
    [{ stat: 'abilityGain', op: 'add', value: 0.25, scale: 'pct' }]),
  worn('laststraw', 'trinket', 'Last Straw',
    'Somebody kept it. They said it would come in useful.',
    [{ stat: 'perks.lowHealthFrenzy', op: 'perk', value: { below: 0.35, haste: 0.35, healPct: 0.035 } }]),
  worn('shortruler', 'trinket', 'Short Ruler',
    'Measures an arm\'s length. Anything inside it is your business.',
    [{ stat: 'closeRangeBonus', op: 'add', value: 0.15, scale: 'pct' }]),
  worn('boxofsplinters', 'trinket', 'Box of Splinters',
    'Easy to put in. The other direction is the difficulty.',
    [{ stat: 'primary.barbs', op: 'add', value: 0.07 }]),
  worn('brassknocker', 'trinket', 'Brass Knocker',
    'For getting attention. It gets it.',
    [{ stat: 'perks.critDaze', op: 'perk', value: { time: 0.5, elite: 0.15 } }]),
  worn('collectionplate', 'trinket', 'Collection Plate',
    'Goes round empty. Comes back full, and in more of a hurry.',
    [{ stat: 'perks.coinHaste', op: 'perk', value: { each: 0.04, time: 3, max: 5 } }]),
  worn('sparefuse', 'trinket', 'Spare Fuse',
    'For when the first one has gone. It usually has.',
    [{ stat: 'perks.abilityReload', op: 'perk', value: true }]),
  worn('borrowedhandkerchief', 'trinket', 'Borrowed Handkerchief',
    'Used once. It has been passed round ever since.',
    [{ stat: 'perks.passesOn', op: 'perk', value: { radius: 260, mult: 0.5 } }]),
  worn('sundaygloves', 'trinket', 'Sunday Gloves',
    'Spotless. The longer they stay that way, the harder they hit.',
    [{ stat: 'perks.spotless', op: 'perk', value: { each: 0.02, most: 0.2 } }]),
  worn('longspoon', 'trinket', 'Long Spoon',
    'For supping with whoever you would rather not sit next to.',
    [{ stat: 'dmgFar', op: 'add', value: 0.15, scale: 'pct' }]),
  worn('cobblestoneinasock', 'trinket', 'Cobblestone in a Sock',
    'Not a weapon, as its owner has explained to several magistrates.',
    [{ stat: 'dmgVsElite', op: 'add', value: 0.2, scale: 'pct' }]),
]);

/**
 * Every base by id. The table has no prototype, so only real base ids find anything in it.
 * @type {Object<string, ItemBase>}
 */
export const BASE_BY_ID = Object.freeze(Object.assign(Object.create(null), Object.fromEntries(BASES.map((base) => [base.id, base]))));
