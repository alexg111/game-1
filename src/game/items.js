// The item generator, and what the camp screens need to show, sort and sell an item.
// An item is a base (data/items.js), a rarity and rolled bonuses (data/affixes.js), and a legendary is one of the forty-two
// in data/legendaries.js besides. All rolls come from the seeded generator passed in, so every drop can be reproduced.

import { itemScale, rewardScale } from '../shared/scaling.js';
import { BASES, BASE_BY_ID, ITEM_SLOTS, SLOT_NAMES } from '../data/items.js';
import { AFFIXES, AFFIX_BY_ID } from '../data/affixes.js';
import { LEGENDARIES, LEGENDARY_BY_ID } from '../data/legendaries.js';
import { TUNING } from '../data/tuning.js';
import { weaponReach } from '../shared/math.js';
import { affixMods, affixRange, baseMods, clampLevel, describeMod, heavyAt, percent, plainNumber, rollAffixValue, weaponAt } from './modifiers.js';
import { SELL_BASE } from './pacing.js';

/** Baseline share of gear drops by rarity index (the plan's table): common, fine, rare, epic, legendary. */
export const RARITY_ODDS = Object.freeze([0.55, 0.28, 0.12, 0.045, 0.005]);
/** Rolled bonuses by rarity index. */
export const AFFIX_COUNT = Object.freeze([0, 1, 2, 3, 3]);
/** Display names by rarity index. */
export const RARITY_NAMES = Object.freeze(['Common', 'Fine', 'Rare', 'Epic', 'Legendary']);
const EPIC = 3;
const LEGENDARY = 4;
/** How often each slot comes up among mixed drops. */
export const SLOT_WEIGHTS = Object.freeze({ primary: 24, heavy: 10, helm: 13, armor: 13, boots: 11, cloak: 11, trinket: 18 });
/** Of eight primaries that drop, so many are for the class being played, for anybody, and for another class. */
export const PRIMARY_SHARES = Object.freeze({ own: 5, anybody: 1, others: 2 });

/** How much more each rarity is worth than a common item. */
export const RARITY_VALUE = Object.freeze([1, 3, 8, 20, 50]);

const BASES_BY_SLOT = Object.freeze(Object.fromEntries(ITEM_SLOTS.map((slot) => [slot, BASES.filter((base) => base.slot === slot)])));

const clampRarity = (rarity) => {
  const n = Math.round(Number(rarity));
  return Number.isFinite(n) ? Math.min(LEGENDARY, Math.max(0, n)) : 0;
};

/**
 * Roll a rarity from the baseline odds, or a harder tier's.
 * @param {{next:function():number}} rng
 * @param {number} [floor]  lowest rarity allowed; anything rolled below it is lifted to it (elites, chests)
 * @param {ReadonlyArray<number>} [odds]  a share for each rarity (data/tiers.js)
 * @returns {number} index into RARITY
 */
export function rollRarity(rng, floor = 0, odds = RARITY_ODDS) {
  let roll = rng.next();
  let rarity = odds.length - 1;
  for (let i = 0; i < odds.length; i++) {
    roll -= odds[i];
    if (roll < 0) {
      rarity = i;
      break;
    }
  }
  return Math.max(rarity, clampRarity(floor));
}

function pickBase(rng, slot, classId) {
  const pool = BASES_BY_SLOT[slot];
  if (slot !== 'primary') return rng.pick(pool);
  const whose = { own: [], anybody: [], others: [] };
  for (const base of pool) whose[base.classId === null ? 'anybody' : base.classId === classId ? 'own' : 'others'].push(base);
  return rng.pick(whose.own.length > 0 ? whose[rng.weighted(PRIMARY_SHARES)] : whose.others); // (nobody has heard of that class)
}

/** The bonuses an item of this rarity has, all different: never two of the element group, and one unique one at most, on an epic or better. */
function pickAffixes(rng, base, rarity) {
  const count = AFFIX_COUNT[rarity];
  let pool = AFFIXES.filter((affix) => affix.slots.includes(base.slot) && !(affix.unique && rarity < EPIC) && !(affix.fits && !affix.fits(base.weapon || base.heavy)));
  const picked = [];
  while (picked.length < count && pool.length > 0) {
    const weights = {};
    for (const affix of pool) weights[affix.id] = affix.weight;
    const chosen = AFFIX_BY_ID[rng.weighted(weights)];
    picked.push(chosen);
    pool = pool.filter((affix) => affix.id !== chosen.id && !(chosen.group === 'element' && affix.group === 'element') && !(chosen.unique && affix.unique));
  }
  return picked;
}

/**
 * An item's display name: the base alone, or with fragments from its first one or two bonuses.
 * @param {import('../data/items.js').ItemBase} base
 * @param {import('../data/affixes.js').Affix[]} affixes
 * @param {boolean} [prefixFirst]  for a single bonus: use its prefix (true) or its suffix (false)
 */
export function itemName(base, affixes, prefixFirst = true) {
  if (affixes.length === 0) return base.name;
  if (affixes.length === 1) return prefixFirst ? `${affixes[0].prefix} ${base.name}` : `${base.name} ${affixes[0].suffix}`;
  return `${affixes[0].prefix} ${base.name} ${affixes[1].suffix}`;
}

/**
 * Generate one item.
 * @param {Object} options
 * @param {number} options.ilvl          item level, 1 to 30
 * @param {string} options.classId       class the drop is for: five in eight primaries are this class's
 * @param {ReturnType<import('../shared/rng.js').createRng>} options.rng  seeded generator; advanced by the rolls
 * @param {string} [options.slot]        force a slot: one of ITEM_SLOTS ('trinket1' and 'trinket2' count as 'trinket')
 * @param {number} [options.rarity]      force a rarity index
 * @param {string} [options.base]        force a base id; asked for a legendary of a base that has none, it is an epic
 * @param {string} [options.uid]         id to give the item; otherwise a temporary one, replaced when a save takes it in
 * @returns {import('../shared/contracts.js').Item}
 */
export function generateItem({ ilvl, classId, rng, slot, rarity, base, uid }) {
  let chosen;
  if (base !== undefined) {
    chosen = BASE_BY_ID[base];
    if (!chosen) throw new RangeError(`generateItem: unknown base "${base}"`);
  } else {
    let kind = slot;
    if (kind === 'trinket1' || kind === 'trinket2') kind = 'trinket';
    if (kind !== undefined && !ITEM_SLOTS.includes(kind)) throw new RangeError(`generateItem: unknown slot "${slot}"`);
    if (kind === undefined) kind = rng.weighted(SLOT_WEIGHTS);
    chosen = pickBase(rng, kind, classId);
  }
  const level = clampLevel(ilvl);
  let rolledRarity = rarity === undefined ? rollRarity(rng) : clampRarity(rarity);
  let legendary = null;
  if (rolledRarity === LEGENDARY) { // one of its kind, and for a primary of its class: that has been decided above
    const pool = LEGENDARIES.filter((entry) => (base === undefined ? BASE_BY_ID[entry.base].slot === chosen.slot && BASE_BY_ID[entry.base].classId === chosen.classId : entry.base === base));
    if (pool.length > 0) {
      legendary = rng.pick(pool);
      chosen = BASE_BY_ID[legendary.base];
    } else rolledRarity = EPIC;
  }
  const affixes = pickAffixes(rng, chosen, rolledRarity);
  const rolled = affixes.map((affix) => ({ id: affix.id, value: rollAffixValue(affix, level, rng.next()) }));
  const name = legendary ? legendary.name : itemName(chosen, affixes, affixes.length === 1 ? rng.chance(0.5) : true);
  return {
    uid: uid !== undefined ? String(uid) : `g${rng.int(0, 0xffffffff).toString(36)}`,
    base: chosen.id,
    slot: chosen.slot,
    classId: chosen.classId,
    rarity: rolledRarity,
    ilvl: level,
    affixes: rolled,
    legendary: legendary && legendary.id,
    name,
  };
}

/** The legendary an item is, or null: its id has to be a real one, and to belong on the item's base. */
export function legendaryOf(item) {
  const entry = item && item.legendary ? LEGENDARY_BY_ID[item.legendary] : undefined;
  return entry && entry.base === item.base && item.rarity === LEGENDARY ? entry : null;
}

/** The rolled bonuses of an item that this build knows, as [affix, value] pairs. Junk entries are skipped. */
function knownAffixes(item, base) {
  const out = [];
  if (!Array.isArray(item.affixes)) return out;
  for (const entry of item.affixes) {
    const affix = entry && AFFIX_BY_ID[entry.id];
    if (affix && affix.slots.includes(base.slot) && Number.isFinite(entry.value)) out.push([affix, entry.value]);
  }
  return out;
}

const px = (n) => `${Math.round(n)} px`;
const aSecond = (every) => `${plainNumber(1 / every)} times a second`;
/** What is said first of a weapon that is neither shot nor swung: what it does, how often, and how it is done. */
const ODD = {
  held: (w, damage) => [
    `${w.count > 1 ? `${w.count} x ` : ''}${damage} damage ${aSecond(w.again)} to whoever it is on`,
    `Goes where you aim for as long as you hold, ${px(weaponReach(w))} from you at most`,
  ],
  flail: (w, damage) => [
    `${damage} damage as it goes round, and stops arrows`,
    `Let go to throw it ${px(weaponReach(w))}: x${plainNumber(w.chargeMult)} damage after ${plainNumber(w.chargeTime, 2)} s`,
  ],
  ring: (w, damage) => [`${damage} damage to everybody within ${px(w.blastRadius)}, whichever way you face`, aSecond(w.interval)],
  beam: (w, damage) => [
    `${w.count > 1 ? `${w.count} x ` : ''}${damage} damage ${aSecond(w.interval)}`,
    `There at once, ${px(weaponReach(w))} away or up to a wall`,
    w.ramp > 0 && `Grows on whoever it stays on, to ${percent(w.ramp * TUNING.beam.hold)} more after ${TUNING.beam.hold} s`,
  ],
  shaft: (w, damage) => [
    `${w.count > 1 ? `${w.count} x ` : ''}${damage} damage to everybody in it, ${aSecond(w.interval)}`,
    `Comes down where you aim, ${px(weaponReach(w))} away at most, past walls and shields`,
    `${px(2 * w.blastRadius)} wide, and tall enough for whoever is flying over`,
    w.trail && `Stays for ${plainNumber(w.trail.duration)} s: ${percent(w.trail.share)} of the damage a second`,
  ],
  plant: (w, damage) => [
    `${damage} damage ${aSecond(w.sentry.every)} from each`,
    `Stands ${plainNumber(w.sentry.life)} s where it lands, and shoots whoever comes within ${px(w.sentry.range)}`,
    `Up to ${w.out + w.count - 1} at once`,
  ],
  strew: (w, damage) => [
    `${damage} damage to whoever treads on it, shield or no shield`,
    `Lies ${plainNumber(w.sentry.life)} s where it lands. ${plainNumber(1 / w.interval)} throws a second`,
    `Up to ${w.out * w.count} at once`,
  ],
  roll: (w, damage) => [
    `${w.count > 1 ? `${w.count} x ` : ''}${damage} damage to everybody it rolls through`,
    `Rolls ${px(weaponReach(w))} on level ground, further downhill. Stops at a wall`,
    `${plainNumber(1 / w.interval)} throws a second`,
  ],
  ball: (w, damage) => [
    `${w.count > 1 ? `${w.count} x ` : ''}${damage} damage, and bounces off whoever it hits`,
    'Hold, and get to it, to boot it on again',
    `${percent(w.boot.more)} harder each time, up to ${percent(w.boot.more * w.boot.most)}`,
  ],
  lance: (w, damage) => [
    `${damage} damage at a run, ${plainNumber(w.damage * TUNING.lance.least)} at a stand, up to ${plainNumber(w.damage * TUNING.lance.most)} in a dodge`,
    `Hold it out and go: reaches ${px(weaponReach(w))}`,
    w.carry && 'Takes whoever it catches along with you',
  ],
};

/** `replaced`: a rolled bonus puts another element on it, and says so itself. */
function weaponLines(w, replaced) {
  const damage = plainNumber(w.damage);
  const swings = w.path === 'swing';
  const odd = ODD[w.path];
  const alone = w.seek > 0 && w.again > 0; // it looks after itself
  const lines = [];
  if (odd) lines.push(...odd(w, damage).filter(Boolean));
  else {
    lines.push(w.count > 1 ? `${w.count} x ${damage} damage` : `${damage} damage`);
    if (w.mode === 'burst') {
      lines.push(`Bursts of ${w.burstCount}, ${plainNumber(1 / ((w.burstCount - 1) * w.burstGap + w.interval))} bursts a second`);
    } else if (w.mode === 'charge') {
      lines.push(`Hold to charge: x${plainNumber(w.chargeMult)} damage after ${plainNumber(w.chargeTime, 2)} s, ${swings ? 'striking' : 'piercing'} 3 more`);
    } else if (alone) {
      lines.push(`Goes for one after another by itself for ${plainNumber(w.life)} s, striking ${aSecond(w.again)}`, `Up to ${w.out * w.count} at once`);
    } else if (w.homeward) {
      lines.push(w.hops > 0 ? `Goes on to ${w.hops} more, one after the other, and comes home` : 'Comes back, and hits again on the way',
        w.interval > 0.3 ? `Throw it again once it is back, ${plainNumber(1 / w.interval)} times a second at most` : 'Throw it again as soon as it is back');
    } else {
      lines.push(`${plainNumber(1 / w.interval)} ${swings ? 'swings' : 'shots'} a second`);
    }
  }
  if (w.braces > 0) lines.push(`Held back, it stops arrows and ${percent(w.braces)} of any blow from in front`, 'Everything it stops winds it up further');
  if (w.seek > 0 && !alone) lines.push('Finds its own way to the nearest enemy');
  if (swings) lines.push(`Reaches ${px(weaponReach(w))}, ${Math.round(w.spread)} degrees wide`, 'Knocks arrows out of the air');
  else if (w.path === 'lob') lines.push('Lobbed, and bursts where it lands');
  else if (w.path === 'arc') lines.push('Thrown in an arc');
  if (w.swats) lines.push('Turns arrows round');
  if (w.element && !replaced) lines.push(`Deals ${w.element} damage`);
  if (w.chop > 0) lines.push(`Swung at whoever is within ${w.chop} px`);
  if (w.blastRadius > 0 && w.path !== 'ring' && w.path !== 'shaft') lines.push(`Splashes ${w.blastRadius} px around`);
  if (w.barbs > 0) lines.push(`Stays in: ${percent(w.barbs)} of the damage again every second for ${TUNING.barbs.time} s, up to ${TUNING.barbs.max} at once`);
  if (w.trail && w.path !== 'shaft') lines.push(`Leaves ${w.trail.line ? 'a line of' : 'the'} ground ${w.element === 'fire' ? 'burning' : w.element ? 'alight' : 'covered'} for ${plainNumber(w.trail.duration)} s: ${percent(w.trail.share)} of the damage a second`);
  if (w.feeds > 0) lines.push(`Any hero standing in it gets ${percent(w.feeds)} of max health back a second`);
  if (w.chill > 0) lines.push('Slows whoever it hits, and stops them in the end');
  if (w.pin > 0) lines.push(`Holds what it hits for ${plainNumber(w.pin)} s, once every ${TUNING.pin.rest} s`);
  if (w.pull > 0) lines.push('Pulls in what it does not kill');
  if (w.grow > 0) lines.push(`Hits everything in front, as far as ${px((w.speed + w.grow) * w.life + w.size)}`);
  else if (swings || w.path === 'lance') lines.push(w.pierce >= 12 ? 'Strikes everybody in reach' : w.pierce > 0 ? `Strikes up to ${w.pierce + 1} at once` : 'Strikes one at a time');
  else if (w.pierce > 0 && w.path !== 'roll') lines.push(`Pierces ${w.pierce} ${w.pierce === 1 ? 'enemy' : 'enemies'}`);
  return lines;
}

function heavyLines(h) {
  const damage = plainNumber(h.damage);
  const lines = [];
  if (h.kind === 'drink') lines.push(`Mends ${percent(h.drink.healPct)} of max health over ${plainNumber(h.drink.over)} s`, `${percent(h.drink.haste)} more attack speed and move speed for ${plainNumber(h.drink.time)} s`);
  else if (h.kind === 'rush') lines.push(`Goes ${TUNING.rush.distance} px forward, and nothing can touch you`, `${damage} damage to everybody in the way`);
  else if (h.snare > 0) lines.push(`${damage} damage to the first to tread on it`, `Holds them for ${plainNumber(h.snare)} s. Elites get out sooner`, `Waits there for ${TUNING.heavy.trapLies} s`);
  else if (h.kind === 'bolt') lines.push(`${damage} damage to everything in a line`);
  else if (h.kind === 'cone') lines.push(`${damage} damage in a cone ${h.blastRadius} px deep`);
  else if (h.kind === 'placed') lines.push(`${damage} damage in a ${h.blastRadius} px blast, ${plainNumber(h.fuse)} s after it is set down`);
  else lines.push(`${damage} damage in a ${h.blastRadius} px blast`);
  if (h.element) lines.push(`Deals ${h.element} damage`);
  if (h.stun > 0) lines.push(`Stuns for ${plainNumber(h.stun)} s`);
  if (h.pool) lines.push(`Leaves a pool for ${plainNumber(h.pool.duration)} s: ${plainNumber(h.pool.dps)} damage a second`);
  lines.push(`Carries ${h.charges} ${h.charges === 1 ? 'charge' : 'charges'}${h.uses > 1 ? `, each good for ${h.uses} uses` : ''}`);
  return lines;
}

/** Does this bonus put an element on the weapon? (The others of the element group strengthen whatever is there.) */
const setsElement = (affix) => affix.mods[0].stat === 'primary.element';
/** One line per rolled bonus; an element and its power share a line. */
function affixLines(affix, value, base) {
  if (setsElement(affix)) return [`Primary deals ${affix.id} damage, power ${plainNumber(value, 2)}`];
  return affixMods(affix, value, base.slot).map((mod) => describeMod(mod, base.weapon)).filter(Boolean);
}

/**
 * Everything a card for an item shows, numbers written plainly. Never throws: something that is not an
 * item this build knows comes back with a name and no lines.
 * @param {import('../shared/contracts.js').Item} item
 * @returns {{name:string, rarityName:string, slotName:string, style:string|null, lines:string[], power:string|null, flavor:string}}
 *   style: how a primary plays
 *   power: what a legendary does that nothing else does, and what a unique bonus does
 */
export function describeItem(item) {
  const base = item && typeof item === 'object' ? BASE_BY_ID[item.base] : undefined;
  if (!base) {
    const name = item && typeof item.name === 'string' && item.name ? item.name : 'Unknown item';
    return { name, rarityName: RARITY_NAMES[0], slotName: '', style: null, lines: [], power: null, flavor: '' };
  }
  const ilvl = clampLevel(item.ilvl);
  const lines = [];
  const known = knownAffixes(item, base);
  if (base.weapon) lines.push(...weaponLines(weaponAt(base, ilvl), known.some(([affix]) => setsElement(affix))));
  if (base.heavy) lines.push(...heavyLines(heavyAt(base, ilvl)));
  for (const mod of baseMods(base, ilvl)) {
    const line = describeMod(mod);
    if (line) lines.push(line);
  }
  const legendary = legendaryOf(item);
  const powers = legendary ? legendary.mods.map((mod) => describeMod(mod)) : [];
  for (const [affix, value] of known) (affix.unique ? powers : lines).push(...affixLines(affix, value, base));
  return {
    name: typeof item.name === 'string' && item.name ? item.name : base.name,
    rarityName: RARITY_NAMES[clampRarity(item.rarity)],
    slotName: SLOT_NAMES[base.slot],
    style: base.style || null,
    lines,
    power: powers.length > 0 ? powers.join('. ') : null,
    flavor: (legendary || base).flavor,
  };
}

/**
 * One number for sorting and comparing items: 100 for a common item of level 1, 8% more per item level,
 * 9% to 15% more per bonus depending on how well it rolled, and 15% more for a legendary power. 0 for something that is not an item.
 * @param {import('../shared/contracts.js').Item} item
 */
export function itemPower(item) {
  const base = item && typeof item === 'object' ? BASE_BY_ID[item.base] : undefined;
  if (!base) return 0;
  const ilvl = clampLevel(item.ilvl);
  let quality = 0;
  for (const [affix, value] of knownAffixes(item, base)) {
    const { min, max } = affixRange(affix, ilvl);
    const roll = max > min ? Math.min(1, Math.max(0, (value - min) / (max - min))) : 1;
    quality += 0.6 + 0.4 * roll;
  }
  if (legendaryOf(item)) quality += 1;
  return Math.round(100 * itemScale(ilvl) * (1 + 0.15 * quality));
}

/**
 * Gold the camp pays for an item: SELL_BASE (8) for a common item of level 1, growing with level like enemy
 * rewards and steeply with rarity. The merchant charges ten times this (game/merchant.js).
 * @param {import('../shared/contracts.js').Item} item
 */
export function sellValue(item) {
  if (!item || typeof item !== 'object' || !BASE_BY_ID[item.base]) return 0;
  return Math.max(1, Math.round(SELL_BASE * rewardScale(clampLevel(item.ilvl)) * RARITY_VALUE[clampRarity(item.rarity)]));
}
