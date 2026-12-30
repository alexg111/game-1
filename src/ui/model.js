// What the camp shows, worked out from a save with the game's own functions. No DOM in this file, and no rule
// of its own: whether something can be worn, bought, sold or learned is always asked of src/game by trying
// the action on the save (the actions are pure, so a refused or unwanted try costs nothing).

import { SLOT } from '../shared/contracts.js';
import { weaponReach } from '../shared/math.js';
import { ATTRIBUTES, ATTRIBUTE_EFFECTS, CLASSES, attributesAt } from '../data/classes.js';
import { BASE_BY_ID } from '../data/items.js';
import { TALENT_TREES } from '../data/talents.js';
import { itemPower, sellValue } from '../game/items.js';
import { priceOf } from '../game/merchant.js';
import { describeMod, plainNumber, shotDamage, shotRate, weaponDps } from '../game/modifiers.js';
import { LEVEL_CAP, describeTalent, rankUpBlocker, respecCost, talentPoints, xpToNext } from '../game/progression.js';
import { EQUIP_LEVELS_ABOVE, STASH_CAP, activeCharacter, buy, equip, respecTalents, sell, unequip } from '../game/save.js';
import { findItem, outclassed, unequippedCount } from '../game/stash.js';
import { computeHeroStats } from '../game/stats.js';
import { titleCase, whole } from './format.js';

// --------------------------------------------------------------------------------------------- hero numbers

const TRINKET_SLOTS = [SLOT.TRINKET1, SLOT.TRINKET2];
const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const className = (classId) => (CLASSES[classId] ? CLASSES[classId].name : titleCase(classId));


const MOVE_WORDS = { dash: 'Dash', slide: 'Slide', slam: 'Slam', none: 'None', glide: 'Glide', airDash: 'Air dash', sprint: 'Sprint', blink: 'Blink', stomp: 'Stomp', hover: 'Hover', updraft: 'Updraft', dive: 'Dive', dig: 'Dig in' };
const PATH_WORDS = { straight: 'Straight', arc: 'Thrown in an arc', lob: 'Lobbed', swing: 'Swung', held: 'On a string', flail: 'Whirled and thrown', ring: 'All round you', beam: 'A beam', shaft: 'Down from above', plant: 'Put down', lance: 'Held out in front', strew: 'Left lying about', roll: 'Rolled along the ground', ball: 'Booted, and bounces' };
const moveWord = (value) => MOVE_WORDS[value] || titleCase(value);
const HOW = {
  held: 'Hold to keep it out, release to have it back', flail: 'Hold to whirl it, release to throw it', ring: 'Hold to keep striking', beam: 'Hold to keep it on', shaft: 'Hold to keep it coming', plant: 'Hold to put them all down, press again to move one', lance: 'Hold it out and run',
  strew: 'Hold to put them all down, press again to move one', ball: 'Hold, and get to it to boot it on',
};
const fireWord = (w) => {
  if (HOW[w.path]) return HOW[w.path];
  if (w.mode === 'charge') return `Hold to charge, release to ${w.path === 'swing' ? 'strike' : 'loose'}`;
  if (w.mode === 'burst') return `Bursts of ${w.burstCount}`;
  return `Hold to keep ${w.path === 'swing' ? 'swinging' : 'firing'}`;
};
const GOES = { swing: 'swing', held: 'hit', flail: 'throw', ring: 'blow', beam: 'hit', lance: 'hit', strew: 'rake', roll: 'throw', ball: 'boot' };
/** What one go with a weapon is called. */
const goOf = (s) => `${s.primary.mode === 'charge' ? 'charged ' : ''}${GOES[s.primary.path] || 'shot'}`;
const baseName = (id) => (id && BASE_BY_ID[id] ? BASE_BY_ID[id].name : null);

/**
 * Every line the sheet and the comparison can show, in the order they are shown.
 *   get     reads the value from HeroStats; null means "does not apply" (no heavy carried)
 *   kind    how the value is written: whole, dec1, dec2, pct (0.1 is 10%), bonus (1.1 is +10%), mult (x2), degrees, secs, text
 *   better  1: more is better, -1: less is better, 0: neither
 *   rest    the value not worth a line among the extras on the sheet
 *   lead    one of the handful of numbers shown first
 */
const row = (key, label, get, kind, better = 1, more = {}) => ({ key, label, get, kind, better, ...more });
const heavy = (get) => (s) => (s.heavy ? get(s.heavy) : null);

const ROWS = [
  row('maxHealth', 'Health', (s) => s.maxHealth, 'whole', 1, { lead: true }),
  row('shot', (s) => `Damage per ${goOf(s)}`, (s) => shotDamage(s.primary), 'dec1', 1, { lead: true }),
  row('rate', (s) => titleCase(`${goOf(s)}s per second`), (s) => shotRate(s.primary), 'dec2', 1, { lead: true }),
  row('dps', 'Damage per second', (s) => weaponDps(s.primary), 'dec1', 1, { lead: true }),
  row('critChance', 'Critical chance', (s) => s.critChance, 'pct', 1, { lead: true }),
  row('critMult', 'Critical damage', (s) => s.critMult, 'mult', 1),
  row('moveSpeed', 'Move speed', (s) => s.moveSpeed, 'whole', 1, { lead: true }),
  row('damageReduction', 'Damage reduction', (s) => s.damageReduction, 'pct', 1, { lead: true }),

  row('primary.mode', 'How it fires', (s) => fireWord(s.primary), 'text', 0),
  row('primary.path', 'Delivery', (s) => PATH_WORDS[s.primary.path] || titleCase(s.primary.path), 'text', 0),
  row('primary.count', 'Projectiles per shot', (s) => s.primary.count, 'whole', 1, { rest: 1 }),
  row('primary.pierce', 'Enemies pierced', (s) => s.primary.pierce, 'whole', 1, { rest: 0 }),
  row('primary.ricochet', 'Bounces', (s) => s.primary.ricochet, 'whole', 1, { rest: 0 }),
  row('reach', 'Reach', (s) => weaponReach(s.primary), 'whole', 1),
  row('primary.speed', 'Projectile speed', (s) => s.primary.speed, 'whole', 1),
  row('primary.size', 'Projectile size', (s) => s.primary.size, 'dec1', 1),
  row('primary.knockback', 'Knockback', (s) => s.primary.knockback, 'whole', 1),
  row('primary.spread', 'Spread', (s) => s.primary.spread, 'dec1', 0),
  row('primary.blastRadius', 'Blast radius', (s) => s.primary.blastRadius, 'whole', 1, { rest: 0 }),
  row('primary.pull', 'Pull', (s) => s.primary.pull, 'whole', 1, { rest: 0 }),
  row('primary.chop', 'Swung within', (s) => s.primary.chop, 'whole', 1, { rest: 0 }),
  row('primary.barbs', 'Damage again each second', (s) => s.primary.barbs, 'pct', 1, { rest: 0 }),
  row('primary.trail', 'Ground left burning', (s) => (s.primary.trail ? s.primary.trail.duration : 0), 'secs', 1, { rest: 0 }),
  row('primary.trail.radius', 'Burning ground reaches', (s) => (s.primary.trail ? s.primary.trail.radius : null), 'whole', 1),
  row('primary.pin', 'Hits hold for', (s) => s.primary.pin, 'secs', 1, { rest: 0 }),
  row('primary.chill', 'Chill per hit', (s) => s.primary.chill, 'pct', 1, { rest: 0 }),
  row('primary.chargeTime', 'Time to full charge', (s) => (s.primary.mode === 'charge' ? s.primary.chargeTime : null), 'secs', -1),
  row('primary.element', 'Element', (s) => (s.primary.element ? titleCase(s.primary.element) : 'None'), 'text', 0, { rest: 'None' }),
  row('primary.elementPower', 'Element power', (s) => (s.primary.element ? s.primary.elementPower : null), 'dec2', 1),

  row('heavy.id', 'Heavy weapon', (s) => (s.heavy ? baseName(s.heavy.id) || titleCase(s.heavy.id) : 'None'), 'text', 0),
  row('heavy.damage', 'Heavy damage', heavy((x) => x.damage || null), 'dec1', 1, { part: 'heavy', head: true }),
  row('heavy.charges', 'Heavy charges', heavy((x) => x.charges), 'whole', 1, { part: 'heavy', head: true }),
  row('heavy.uses', 'Uses to a charge', heavy((x) => (x.uses > 1 ? x.uses : null)), 'whole', 1, { part: 'heavy' }),
  row('heavy.cooldown', 'Time between heavy attacks', heavy((x) => x.cooldown), 'secs', -1, { part: 'heavy' }),
  row('heavy.blastRadius', 'Heavy blast radius', heavy((x) => x.blastRadius), 'whole', 1, { part: 'heavy' }),
  row('heavy.stun', 'Heavy stun', heavy((x) => x.stun), 'secs', 1, { part: 'heavy' }),
  row('heavy.snare', 'Heavy holds for', heavy((x) => x.snare || null), 'secs', 1, { part: 'heavy' }),
  row('heavy.knockback', 'Heavy knockback', heavy((x) => x.knockback), 'whole', 1, { part: 'heavy' }),
  row('heavy.fuse', 'Heavy fuse', heavy((x) => x.fuse), 'secs', 0, { part: 'heavy' }),
  row('heavy.pool.dps', 'Pool damage per second', heavy((x) => (x.pool ? x.pool.dps : null)), 'dec1', 1, { part: 'heavy' }),
  row('heavy.pool.duration', 'Pool lasts', heavy((x) => (x.pool ? x.pool.duration : null)), 'secs', 1, { part: 'heavy' }),
  row('heavy.pool.radius', 'Pool size', heavy((x) => (x.pool ? x.pool.radius : null)), 'whole', 1, { part: 'heavy' }),
  row('heavy.drink.healPct', 'A drink mends', heavy((x) => (x.drink ? x.drink.healPct : null)), 'pct', 1, { part: 'heavy' }),
  row('heavy.drink.haste', 'Faster after a drink', heavy((x) => (x.drink ? x.drink.haste : null)), 'pct', 1, { part: 'heavy' }),
  row('heavy.drink.time', 'And for how long', heavy((x) => (x.drink ? x.drink.time : null)), 'secs', 1, { part: 'heavy' }),
  row('heavy.elementPower', 'Heavy element power', heavy((x) => (x.element ? x.elementPower : null)), 'dec2', 1, { part: 'heavy' }),

  row('blow', 'An ordinary hit, which abilities and moves go by', (s) => s.blow, 'dec1', 1),
  row('ability.power', 'Ability power', (s) => s.ability.power, 'mult', 1),
  row('ability.duration', 'Ability lasts', (s) => s.ability.duration, 'secs', 1),
  row('ability.chargeNeeded', 'Kill points to charge the ability', (s) => s.ability.chargeNeeded, 'whole', -1),
  row('abilityGain', 'Ability charge', (s) => s.abilityGain, 'bonus', 1, { rest: 1 }),

  row('jumpSpeed', 'Jump', (s) => s.jumpSpeed, 'whole', 1),
  row('airJumps', 'Air jumps', (s) => s.airJumps, 'whole', 1, { rest: 0 }),
  row('groundMove', 'Ground move', (s) => moveWord(s.groundMove), 'text', 0),
  row('airMove', 'Air move', (s) => moveWord(s.airMove), 'text', 0, { rest: 'None' }),
  row('dodgeCooldown', 'Dodge recovery', (s) => s.dodgeCooldown, 'secs', -1),
  row('slamPower', 'Slam power', (s) => (Number.isFinite(s.slamPower) ? s.slamPower : null), 'bonus', 1, { rest: 1 }),
  row('fervorGain', 'Fervor gain', (s) => s.fervorGain, 'bonus', 1, { rest: 1 }),
  row('pickupRadius', 'Pickup range', (s) => s.pickupRadius, 'whole', 1),
  row('goldFind', 'Gold found', (s) => s.goldFind, 'bonus', 1, { rest: 1 }),
  row('xpGain', 'XP earned', (s) => s.xpGain, 'bonus', 1, { rest: 1 }),
  row('foodFind', 'Food drops', (s) => s.foodFind, 'bonus', 1, { rest: 1 }),
  row('healOnKill', 'Health per kill', (s) => s.healOnKill, 'dec2', 1, { rest: 0 }),
  row('thorns', 'Damage to enemies that hit you', (s) => s.thorns, 'dec1', 1, { rest: 0 }),
  row('dmgVsSpawner', 'Damage to spawners', (s) => s.dmgVsSpawner, 'bonus', 1, { rest: 1 }),
  row('dmgVsElite', 'Damage to elites', (s) => s.dmgVsElite, 'bonus', 1, { rest: 1 }),
  row('dmgAirborne', 'Damage while airborne', (s) => s.dmgAirborne, 'bonus', 1, { rest: 1 }),
  row('dmgFullHealth', 'Damage at full health', (s) => s.dmgFullHealth, 'bonus', 1, { rest: 1 }),
  row('dmgHighFervor', 'Damage at high Fervor', (s) => s.dmgHighFervor, 'bonus', 1, { rest: 1 }),
  row('dmgLowHealth', 'Damage at low health', (s) => s.dmgLowHealth, 'bonus', 1, { rest: 1 }),
  row('dmgVsAiling', 'Damage to the burning, chilled, shocked or blighted', (s) => s.dmgVsAiling, 'bonus', 1, { rest: 1 }),
  row('shield', 'Shield covers, above and below', (s) => (s.shield ? s.shield.arc : null), 'degrees', 1),
  row('taunt', 'Taunt', (s) => s.taunt, 'whole', 1, { rest: 0 }),
  row('aura.damage', 'Damage, for all near you', (s) => 1 + s.aura.damage, 'bonus', 1, { rest: 1 }),
  row('aura.haste', 'Attack speed, for all near you', (s) => 1 + s.aura.haste, 'bonus', 1, { rest: 1 }),
  row('aura.guard', 'Damage kept off all near you', (s) => s.aura.guard, 'pct', 1, { rest: 0 }),
  row('elementLast', 'Elemental effects last', (s) => s.elementLast, 'bonus', 1, { rest: 1 }),
  row('dmgFar', 'Damage a long way off', (s) => s.dmgFar, 'bonus', 1, { rest: 1 }),
  row('closeRangeBonus', 'Damage within arm\'s reach', (s) => s.closeRangeBonus, 'bonus', 1, { rest: 1 }),
  row('attackWhileDodging', 'Attack while dodging', (s) => (s.attackWhileDodging ? 'Yes' : 'No'), 'text', 0, { rest: 'No' }),
];

/** HeroStats fields the lines above already speak for, or that are not worth a line (ids, raw timings). */
const SPOKEN_FOR = new Set([
  'classId', 'level', 'blow', 'maxHealth', 'damageReduction', 'moveSpeed', 'jumpSpeed', 'airJumps', 'groundMove', 'airMove', 'dodgeCooldown',
  'critChance', 'critMult', 'slamPower', 'fervorGain', 'abilityGain', 'pickupRadius', 'goldFind',
  'xpGain', 'foodFind', 'healOnKill', 'thorns', 'dmgVsSpawner', 'dmgVsElite', 'dmgAirborne', 'dmgFullHealth', 'dmgHighFervor', 'dmgLowHealth',
  'dmgFar', 'closeRangeBonus', 'attackWhileDodging', 'dmgVsAiling', 'elementLast', 'shield', 'shield.arc', 'taunt', 'aura', 'aura.damage', 'aura.haste', 'aura.guard',
  'primary.id', 'primary.mode', 'primary.path', 'primary.damage', 'primary.interval', 'primary.count', 'primary.spread',
  'primary.speed', 'primary.gravity', 'primary.life', 'primary.pierce', 'primary.ricochet', 'primary.size', 'primary.knockback',
  'primary.burstCount', 'primary.burstGap', 'primary.chargeTime', 'primary.chargeMult', 'primary.blastRadius', 'primary.element',
  'primary.elementPower', 'primary.grow', 'primary.pull', 'primary.pin', 'primary.chill',
  'primary.chop', 'primary.barbs', 'primary.trail', 'primary.trail.duration', 'primary.trail.radius', 'primary.trail.share',
  'heavy.id', 'heavy.kind', 'heavy.damage', 'heavy.blastRadius', 'heavy.charges', 'heavy.uses', 'heavy.cooldown', 'heavy.fuse', 'heavy.stun',
  'heavy.knockback', 'heavy.element', 'heavy.elementPower', 'heavy.pool.duration', 'heavy.pool.dps', 'heavy.pool.radius',
  'heavy.snare', 'heavy.drink', 'heavy.drink.healPct', 'heavy.drink.over', 'heavy.drink.haste', 'heavy.drink.time',
  'ability.id', 'ability.power', 'ability.duration', 'ability.chargeNeeded',
  'primary', 'heavy', 'heavy.pool', 'ability', 'perks', 'look',
]);

const round = (value, decimals) => Number(Number(value).toFixed(decimals));
const DECIMALS = { whole: 0, degrees: 0, dec1: 1, dec2: 2, pct: 1, bonus: 1, mult: 2, secs: 2 };
/** The number a line shows, on the scale it is shown on (percentages as percentages), rounded as shown. */
function shown(kind, value) {
  if (kind === 'pct') return round(value * 100, 1);
  if (kind === 'bonus') return round((value - 1) * 100, 1);
  return round(value, DECIMALS[kind] || 0);
}
const signed = (n, text) => `${n < 0 ? '-' : '+'}${text}`;
function write(kind, n) {
  const size = Math.abs(n);
  const digits = kind === 'whole' ? whole(size) : plainNumber(size, DECIMALS[kind] || 0);
  const sign = n < 0 ? '-' : '';
  if (kind === 'pct') return `${sign}${digits}%`;
  if (kind === 'bonus') return signed(n, `${digits}%`);
  if (kind === 'mult') return `${sign}x${digits}`;
  if (kind === 'degrees') return `${sign}${digits}°`;
  if (kind === 'secs') return `${sign}${digits} s`;
  return `${sign}${digits}`;
}
function writeChange(kind, n) {
  const size = Math.abs(n);
  const digits = kind === 'whole' ? whole(size) : plainNumber(size, DECIMALS[kind] || 0);
  if (kind === 'pct' || kind === 'bonus') return signed(n, `${digits}%`);
  if (kind === 'secs') return signed(n, `${digits} s`);
  return signed(n, digits);
}
const labelOf = (line, stats) => (typeof line.label === 'function' ? line.label(stats) : line.label);
/** A line's value as text, or null when it does not apply. */
function valueText(line, stats) {
  const value = line.get(stats);
  if (value === null || value === undefined) return null;
  return line.kind === 'text' ? String(value) : write(line.kind, shown(line.kind, value));
}

/** What a perk does in the game's own words, or null while it is off. */
function perkText(key, value) {
  if (value === null || value === undefined || value === false || value === 0) return null;
  return describeMod({ stat: `perks.${key}`, op: 'perk', value }) || titleCase(key);
}

/** Every plain value in an object, by dotted path. */
function flatten(object, prefix, out) {
  for (const [key, value] of Object.entries(object || {})) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (isRecord(value)) flatten(value, path, out);
    else out.set(path, value);
  }
  return out;
}

/**
 * What changes for a hero between two sets of numbers, in the order the camp shows it.
 * @param {import('../shared/contracts.js').HeroStats} before
 * @param {import('../shared/contracts.js').HeroStats} after
 * @returns {{key:string, label:string, from:string|null, to:string|null, change:string, tone:'better'|'worse'|'neutral', lead:boolean}[]}
 *   from or to is null when the line did not exist on that side (a heavy weapon gained or lost)
 */
export function compareStats(before, after) {
  const out = [];
  const heavyChanged = Boolean(before.heavy) !== Boolean(after.heavy);
  for (const line of ROWS) {
    if (line.part === 'heavy' && heavyChanged && !line.head) continue; // a heavy gained or lost: its name and main numbers say enough
    const a = line.get(before);
    const b = line.get(after);
    const from = valueText(line, before);
    const to = valueText(line, after);
    if (from === to) continue;
    let tone = 'neutral';
    let change = '';
    if (line.kind !== 'text') {
      if (a === null || a === undefined) tone = line.better === 1 ? 'better' : 'neutral'; // something gained
      else if (b === null || b === undefined) tone = line.better === 1 ? 'worse' : 'neutral'; // something lost
      else {
        const diff = round(shown(line.kind, b) - shown(line.kind, a), 2);
        change = writeChange(line.kind, diff);
        if (line.better && diff !== 0) tone = diff * line.better > 0 ? 'better' : 'worse';
      }
    }
    out.push({ key: line.key, label: labelOf(line, after), from, to, change, tone, lead: Boolean(line.lead) });
  }
  const perksBefore = before.perks || {};
  const perksAfter = after.perks || {};
  for (const key of new Set([...Object.keys(perksBefore), ...Object.keys(perksAfter)])) {
    const from = perkText(key, perksBefore[key]);
    const to = perkText(key, perksAfter[key]);
    if (from === to) continue;
    out.push({ key: `perks.${key}`, label: 'Special', from, to, change: '', tone: from === null ? 'better' : to === null ? 'worse' : 'neutral', lead: false });
  }
  // Anything this file has not heard of yet still gets a line, so a new stat never changes silently.
  const flatBefore = flatten({ ...before, perks: null, look: null }, '', new Map());
  const flatAfter = flatten({ ...after, perks: null, look: null }, '', new Map());
  for (const path of new Set([...flatBefore.keys(), ...flatAfter.keys()])) {
    if (SPOKEN_FOR.has(path)) continue;
    const a = flatBefore.get(path);
    const b = flatAfter.get(path);
    if (a === b || (a === undefined && before.heavy === null && path.startsWith('heavy.')) || (b === undefined && after.heavy === null && path.startsWith('heavy.'))) continue;
    const text = (v) => (v === undefined || v === null ? null : typeof v === 'number' ? plainNumber(v, 2) : String(v));
    out.push({ key: path, label: titleCase(path.replace(/\./g, ' ')), from: text(a), to: text(b), change: '', tone: 'neutral', lead: false });
  }
  return out;
}

/**
 * The character sheet: the numbers that matter, then whatever gear and talents have added on top.
 * @param {import('../shared/contracts.js').HeroStats} stats
 * @returns {{title:string, note?:string, rows:{key:string, label:string, value:string}[]}[]}
 */
export function sheetSections(stats) {
  const cls = CLASSES[stats.classId];
  const pick = (keys) => keys.map((key) => ROWS.find((line) => line.key === key)).filter(Boolean)
    .map((line) => ({ key: line.key, label: labelOf(line, stats), value: valueText(line, stats) }))
    .filter((entry) => entry.value !== null);
  const sections = [
    { title: 'Staying alive', rows: pick(['maxHealth', 'damageReduction', 'shield', 'moveSpeed', 'dodgeCooldown']) },
    {
      title: baseName(stats.primary.id) || 'Primary',
      note: fireWord(stats.primary),
      rows: pick(['shot', 'rate', 'dps', 'critChance', 'critMult']),
    },
  ];
  sections.push(stats.heavy
    ? { title: baseName(stats.heavy.id) || 'Heavy', note: 'Heavy weapon', rows: pick(['heavy.damage', 'heavy.charges', 'heavy.uses', 'heavy.cooldown']) }
    : { title: 'Heavy weapon', note: 'None carried. The heavy button does nothing until one turns up.', rows: [] });
  sections.push({
    title: cls && cls.ability ? cls.ability.name : 'Ability',
    note: cls && cls.ability ? cls.ability.text : 'Class ability',
    rows: pick(['ability.power', 'ability.duration', 'ability.chargeNeeded']),
  });

  const extras = [];
  for (const line of ROWS) {
    if (!('rest' in line)) continue;
    const value = line.get(stats);
    if (value === null || value === undefined || value === line.rest) continue;
    extras.push({ key: line.key, label: labelOf(line, stats), value: valueText(line, stats) });
  }
  if (stats.groundMove !== 'dash') extras.push({ key: 'groundMove', label: 'Ground move', value: moveWord(stats.groundMove) });
  for (const [key, value] of Object.entries(stats.perks || {})) {
    const text = perkText(key, value);
    if (text) extras.push({ key: `perks.${key}`, label: 'Special', value: text });
  }
  if (extras.length > 0) sections.push({ title: 'On top of that', rows: extras });
  return sections;
}

const EFFECT_WORDS = {
  weaponDamage: 'weapon damage', maxHealth: 'health', damageReduction: 'damage reduction', attackSpeed: 'attack speed',
  moveSpeed: 'move speed', abilityPower: 'ability power', elementPower: 'element power',
};
/** Attribute effects that are plain amounts; the rest are shares (0.01 is 1%). */
const FLAT_EFFECTS = new Set(['maxHealth']);

/**
 * The four attributes of a character: points now, points gained a level, and what the points are doing.
 * @param {import('../shared/contracts.js').Character} character
 * @returns {{id:string, name:string, points:number, perLevel:number, effects:string[]}[]}
 */
export function attributeLines(character) {
  const cls = CLASSES[character.classId];
  const points = attributesAt(character.classId, character.level);
  return ATTRIBUTES.map((id) => {
    const effects = Object.entries(ATTRIBUTE_EFFECTS[id] || {}).map(([effect, each]) => {
      const total = (points[id] || 0) * each;
      const words = EFFECT_WORDS[effect] || titleCase(effect).toLowerCase();
      return FLAT_EFFECTS.has(effect) ? `+${plainNumber(total)} ${words}` : `+${plainNumber(total * 100)}% ${words}`;
    });
    return { id, name: titleCase(id), points: points[id] || 0, perLevel: cls ? cls.growth[id] : 0, effects };
  });
}

/** Level, XP and how far along the bar is. At the cap there is nothing left to fill. */
export function levelProgress(character) {
  const next = xpToNext(character.level);
  const capped = character.level >= LEVEL_CAP || !Number.isFinite(next);
  return { level: character.level, xp: character.xp, next: capped ? 0 : next, capped, share: capped ? 1 : Math.min(1, Math.max(0, character.xp / next)) };
}

// ------------------------------------------------------------------------------------------- wearing things

/** Who wears what: item id -> { classId, slot }. */
export function wearers(save) {
  const worn = new Map();
  for (const [classId, character] of Object.entries(save.characters || {})) {
    for (const [slot, uid] of Object.entries((character && character.equipped) || {})) {
      if (uid !== null && uid !== undefined) worn.set(uid, { classId, slot });
    }
  }
  return worn;
}

/** The save with `item` in the stash, for trying on something that is still on the merchant's shelf. */
const holding = (save, item) => (findItem(save, item.uid) ? save : { ...save, stash: [...save.stash, item] });

/**
 * Try an item on: what the game says, and what it would change.
 * @returns {{kind:'equip', classId:string, slot:string|null, ok:boolean, error:string|null, replaced:Object|null,
 *   rows:Array|null, needsLevel?:number, level?:number}}
 */
function equipPlan(save, item, classId, slot) {
  const character = save.characters[classId];
  const plan = { kind: 'equip', classId, slot: slot || null, ok: false, error: 'no-class', replaced: null, rows: null };
  if (!character) return plan;
  const result = equip(holding(save, item), item.uid, slot ? { classId, slot } : { classId });
  plan.ok = result.ok;
  plan.error = result.error;
  if (!result.ok) {
    if (result.error === 'level-too-low') {
      plan.needsLevel = item.ilvl - EQUIP_LEVELS_ABOVE;
      plan.level = character.level;
    }
    return plan;
  }
  plan.slot = result.slot;
  const there = character.equipped[result.slot];
  plan.replaced = there && there !== item.uid ? findItem(save, there) || null : null;
  plan.rows = compareStats(computeHeroStats(character, save), computeHeroStats(result.save.characters[classId], result.save));
  return plan;
}

/**
 * Everything that can be done about wearing an item, each with what it would change for the hero.
 * A loose item: put it on (a trinket: once per slot, unless both are empty). A weapon of another class:
 * the refusal for the hero being played, then the plan for the class it belongs to. Something the hero
 * being played has on: take it off.
 * @param {import('../shared/contracts.js').Save} save
 * @param {import('../shared/contracts.js').Item} item  in the stash or on the merchant's shelf
 */
export function wearPlans(save, item) {
  const base = item ? BASE_BY_ID[item.base] : undefined;
  if (!base) return [];
  const active = save.activeClass;
  const wearer = wearers(save).get(item.uid);
  if (wearer && wearer.classId === active) {
    const hero = save.characters[active];
    const result = unequip(save, wearer.slot);
    return [{
      kind: 'unequip', classId: active, slot: wearer.slot, ok: result.ok, error: result.error, replaced: null,
      rows: result.ok ? compareStats(computeHeroStats(hero, save), computeHeroStats(result.save.characters[active], result.save)) : null,
    }];
  }
  const plans = [];
  const hero = save.characters[active];
  if (base.slot === 'trinket' && hero && TRINKET_SLOTS.some((slot) => hero.equipped[slot])) {
    for (const slot of TRINKET_SLOTS) plans.push(equipPlan(save, item, active, slot));
  } else {
    plans.push(equipPlan(save, item, active));
  }
  if (plans[0].error === 'wrong-class' && base.classId && base.classId !== active && save.characters[base.classId]) {
    plans.push({ ...equipPlan(save, item, base.classId), other: true });
  }
  return plans;
}

/** Whether the hero being played could put this on right now. */
export function wearable(save, item) {
  return equip(holding(save, item), item.uid).ok;
}

/** What selling would do: the game's answer and the gold. */
export function sellPlan(save, item) {
  const result = sell(save, item.uid);
  return { ok: result.ok, error: result.error, gold: sellValue(item) };
}

/** What buying would do: the game's answer, the price and the purse. */
export function buyPlan(save, item) {
  const result = buy(save, item.uid);
  return { ok: result.ok, error: result.error, price: priceOf(item), gold: save.gold };
}

// ----------------------------------------------------------------------------------------------- the stash

export const SORTS = Object.freeze([
  { id: 'power', name: 'Power' },
  { id: 'rarity', name: 'Rarity' },
  { id: 'level', name: 'Level' },
  { id: 'newest', name: 'Newest' },
]);

const ORDER = {
  power: (a, b) => itemPower(b.item) - itemPower(a.item) || b.item.rarity - a.item.rarity || b.index - a.index,
  rarity: (a, b) => b.item.rarity - a.item.rarity || itemPower(b.item) - itemPower(a.item) || b.index - a.index,
  level: (a, b) => b.item.ilvl - a.item.ilvl || itemPower(b.item) - itemPower(a.item) || b.index - a.index,
  newest: (a, b) => b.index - a.index,
};

/**
 * The stash as the loadout shows it: loose items, then items other characters have on. What the hero being
 * played wears is on the hero, not in this list.
 * @param {import('../shared/contracts.js').Save} save
 * @param {{filter?:string, sort?:string, usable?:boolean}} [view]  filter is an item kind ('helm') or 'all'; usable leaves out what the hero being played cannot put on
 * @returns {{loose:Object[], elsewhere:{item:Object, classId:string}[], count:number, cap:number}}
 *   count and cap are the game's: loose items held, and how many fit
 */
export function stashView(save, { filter = 'all', sort = 'power', usable = false } = {}) {
  const worn = wearers(save);
  const entries = save.stash.map((item, index) => ({ item, index, wearer: worn.get(item.uid) || null }))
    .filter((entry) => entry.item && (filter === 'all' || entry.item.slot === filter) && (!usable || wearable(save, entry.item)));
  entries.sort(ORDER[sort] || ORDER.power);
  return {
    loose: entries.filter((entry) => !entry.wearer).map((entry) => entry.item),
    elsewhere: entries.filter((entry) => entry.wearer && entry.wearer.classId !== save.activeClass)
      .map((entry) => ({ item: entry.item, classId: entry.wearer.classId })),
    count: unequippedCount(save),
    cap: STASH_CAP,
  };
}

/** Loose items that are weaker than what is worn in their place (the game's rule), and what they would fetch together. */
export function looseWeaker(save) {
  const items = outclassed(save);
  return { items, gold: items.reduce((sum, item) => sum + sellValue(item), 0) };
}

/**
 * Sell several items, one sale after another.
 * @returns {{ok:boolean, save:Object, sold:number, gold:number}}
 */
export function sellMany(save, uids) {
  let next = save;
  let sold = 0;
  let gold = 0;
  for (const uid of uids) {
    const result = sell(next, uid);
    if (!result.ok) continue;
    next = result.save;
    sold += 1;
    gold += result.gold;
  }
  return { ok: sold > 0, save: next, sold, gold };
}

// ----------------------------------------------------------------------------------------------- talents

/** A character's rank in a talent, as the save holds it. */
const rankIn = (character, talent) => {
  const rank = Math.floor(Number(character.talents ? character.talents[talent.id] : 0));
  return rank >= 1 ? Math.min(talent.maxRank, rank) : 0;
};

/**
 * The talent screen of the hero being played.
 * @param {import('../shared/contracts.js').Save} save
 */
export function talentView(save) {
  const hero = activeCharacter(save);
  const reset = respecTalents(save);
  return {
    classId: hero.classId,
    points: talentPoints(hero),
    reset: { ok: reset.ok, error: reset.error, cost: respecCost(hero), gold: save.gold },
    branches: (TALENT_TREES[hero.classId] || []).map((branch) => {
      const spent = branch.talents.reduce((sum, talent) => sum + rankIn(hero, talent), 0);
      const most = branch.talents.reduce((sum, talent) => sum + talent.maxRank, 0);
      return {
        id: branch.id,
        name: branch.name,
        theme: branch.theme,
        spent,
        most,
        talents: branch.talents.map((talent, index) => {
          const rank = rankIn(hero, talent);
          const now = rank > 0 ? describeTalent(talent.id, rank) : null;
          const next = rank < talent.maxRank ? describeTalent(talent.id, rank + 1) : null;
          return {
            id: talent.id,
            name: talent.name,
            flavor: talent.flavor,
            rank,
            maxRank: talent.maxRank,
            capstone: index === branch.talents.length - 1 && talent.maxRank === 1,
            blocker: rankUpBlocker(hero, talent.id),
            before: index > 0 ? branch.talents[index - 1].name : null,
            now: now ? now.lines : [],
            next: next ? next.lines : [],
          };
        }),
      };
    }),
  };
}

// ----------------------------------------------------------------------------------------------- missions

/** What opens each gate of a mission, in order: [{type:'graves'}, {type:'holdout', seconds:75}, ...]. */
export function missionLocks(mission) {
  return (Array.isArray(mission.zones) ? mission.zones : []).map((zone) => (zone && isRecord(zone.lock) ? zone.lock : { type: 'graves' }));
}

// ------------------------------------------------------------------------------------------------ results

/**
 * A finished mission laid out for the results screen.
 * @param {{mission:Object, result:Object, chest:Object[], banked:Object}} summary
 */
export function resultsView(summary) {
  const result = (summary && summary.result) || {};
  const banked = (summary && summary.banked) || {};
  const autoSold = Array.isArray(banked.autoSold) ? banked.autoSold : [];
  const won = result.state === 'complete';
  // Which of the items shown were sold on the way in: matched by the id each carried out of the mission.
  const soldLeft = new Map();
  for (const entry of autoSold) {
    const uid = entry && entry.item ? entry.item.uid : undefined;
    soldLeft.set(uid, (soldLeft.get(uid) || 0) + 1);
  }
  const tag = (item) => {
    const left = soldLeft.get(item.uid) || 0;
    if (left > 0) soldLeft.set(item.uid, left - 1);
    return { item, sold: left > 0 };
  };
  const items = (list) => (Array.isArray(list) ? list.filter((item) => item && BASE_BY_ID[item.base]) : []);
  const found = items(result.items).map(tag);
  const chest = won ? items(summary.chest).map(tag) : [];
  const levelUps = (Array.isArray(banked.levelUps) ? banked.levelUps : []).map((up) => ({
    classId: up.classId,
    name: className(up.classId),
    from: up.from,
    to: up.to,
    points: talentPoints({ classId: up.classId, level: up.to, talents: {} }).total - talentPoints({ classId: up.classId, level: up.from, talents: {} }).total,
  }));
  return {
    won,
    missionId: result.missionId,
    stars: won ? Math.min(3, Math.max(0, Math.floor(Number(result.stars)) || 0)) : 0,
    newStars: Number(banked.newStars) || 0,
    score: result.score,
    time: result.time,
    kills: result.kills,
    gold: banked.gained ? banked.gained.gold : result.gold,
    xp: banked.gained ? banked.gained.xp : result.xp,
    fervorPeak: Math.min(5, Math.max(0, Math.floor(Number(result.fervorPeak)) || 0)),
    downs: result.downs,
    levelUps,
    chest,
    found,
    kept: Array.isArray(banked.added) ? banked.added : [],
    autoSold: {
      count: autoSold.length,
      old: autoSold.length - [...found, ...chest].filter((entry) => entry.sold).length, // had been in the stash already
      gold: autoSold.reduce((sum, entry) => sum + (Number(entry && entry.gold) || 0), 0),
    },
  };
}
