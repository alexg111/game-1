// HeroStats from class, level, talents and gear: the one object the simulation reads about a hero.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ELEMENT, ENEMY, SLOT } from '../src/shared/contracts.js';
import { createRng } from '../src/shared/rng.js';
import { weaponReach } from '../src/shared/math.js';
import { bigHealthScale, enemyDamageScale, enemyHealthScale, itemScale } from '../src/shared/scaling.js';
import { CLASSES, CLASS_IDS } from '../src/data/classes.js';
import { ENEMIES } from '../src/data/enemies.js';
import { BASES, BASE_BY_ID } from '../src/data/items.js';
import { AFFIX_BY_ID } from '../src/data/affixes.js';
import { LEGENDARIES } from '../src/data/legendaries.js';
import { TALENT_BY_ID, TALENT_TREES } from '../src/data/talents.js';
import { TUNING } from '../src/data/tuning.js';
import { ONE_BLOW, affixRange, shotRate } from '../src/game/modifiers.js';
import { generateItem } from '../src/game/items.js';
import { STAT_LIMITS, computeHeroStats, defaultHeroStats } from '../src/game/stats.js';

// ------------------------------------------------------------------------------------------------ helpers

const contractSrc = readFileSync(new URL('../src/shared/contracts.js', import.meta.url), 'utf8');

/** Property names of one JSDoc typedef in the contract, so "complete" means what the contract says. */
function contractFields(typedef) {
  const start = contractSrc.indexOf(`@typedef {Object} ${typedef}\n`);
  assert.ok(start >= 0, `typedef ${typedef} is in the contract`);
  const names = [];
  for (const line of contractSrc.slice(start, contractSrc.indexOf('*/', start)).split('\n')) {
    const m = line.match(/@property\s+\{.*\}\s+\[?(\w+)\]?/);
    if (m) names.push(m[1]);
  }
  return names.sort();
}
const HERO_FIELDS = contractFields('HeroStats');
const WEAPON_FIELDS = contractFields('WeaponSpec');
const HEAVY_FIELDS = contractFields('HeavySpec');
const ABILITY_FIELDS = contractFields('AbilitySpec');
const PERK_FIELDS = contractFields('HeroPerks');

const SLOTS = Object.values(SLOT);
const EMPTY = Object.fromEntries(SLOTS.map((slot) => [slot, null]));
const PLAYABLE = ['fletcher', 'reaver', 'hexer', 'warden'];

let made = 0;
/** A hand-made item: `affixes` is a list of [id, value] pairs. */
function item(base, ilvl = 1, affixes = []) {
  const def = BASE_BY_ID[base];
  made += 1;
  return {
    uid: `t${made}`, base, slot: def.slot, classId: def.classId, rarity: affixes.length, ilvl,
    affixes: affixes.map(([id, value]) => ({ id, value })), legendary: null, name: def.name,
  };
}

/** Stats of a character wearing `items` (each goes in its own slot; a second trinket goes in the second slot). */
function statsWith(classId, level, items = [], talents = {}) {
  const equipped = { ...EMPTY };
  for (const it of items) {
    const slot = it.slot === 'trinket' ? (equipped.trinket1 ? 'trinket2' : 'trinket1') : it.slot;
    equipped[slot] = it.uid;
  }
  const character = { classId, level, xp: 0, talents, equipped };
  return computeHeroStats(character, { stash: items });
}

/** A hero with nothing equipped at all: the class at that level, throwing its fallback weapon. */
const bare = (classId, level) => computeHeroStats({ classId, level, xp: 0, talents: {}, equipped: { ...EMPTY } }, { stash: [] });

const close = (a, b, eps = 1e-3) => Math.abs(a - b) <= eps * Math.max(1, Math.abs(b));
const assertClose = (actual, expected, message) => assert.ok(close(actual, expected), `${message}: ${actual} against ${expected}`);

function deepFreeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(deepFreeze);
  }
  return value;
}

// Sane bounds, written here independently of the code's own caps. [min, max], both inclusive.
const HERO_BOUNDS = {
  level: [1, 30], blow: [10, 1e5], maxHealth: [80, 5000], damageReduction: [0, 0.6], moveSpeed: [250, 600], jumpSpeed: [800, 1200],
  airJumps: [0, 3], dodgeCooldown: [0.45, 0.9], critChance: [0.05, 0.8], critMult: [1.5, 6],
  slamPower: [1, 3], fervorGain: [1, 3], abilityGain: [1, 3], pickupRadius: [60, 500],
  goldFind: [1, 5], xpGain: [1, 3], foodFind: [1, 5], healOnKill: [0, 100], thorns: [0, 1e4],
  dmgVsSpawner: [1, 3], dmgVsElite: [1, 3], dmgAirborne: [1, 3], dmgFullHealth: [1, 3], dmgHighFervor: [1, 3], dmgLowHealth: [1, 3], dmgVsAiling: [1, 3], dmgFar: [1, 3], closeRangeBonus: [1, 2],
  elementLast: [1, 3], taunt: [0, 1000],
};
const WEAPON_BOUNDS = {
  damage: [3, 1e5], interval: [0.05, 2], count: [1, 12], spread: [0, 200], speed: [300, 3000], gravity: [0, 12000], life: [0.15, 9],
  pierce: [0, 12], beyond: [0, 12], ricochet: [0, 5], size: [2, 60], knockback: [0, 2000], burstCount: [1, 6], burstGap: [0, 0.5],
  chargeTime: [0, 2], chargeMult: [1, 10], blastRadius: [0, 400], grow: [0, 400], pull: [0, 2000], pin: [0, 3], chill: [0, 1], chop: [0, 300], barbs: [0, 3], elementPower: [0, 5],
  seek: [0, 720], again: [0, 3], out: [0, 8], hops: [0, 8], orbit: [0, 250], ramp: [0, 3], braces: [0, 0.9], feeds: [0, 0.05],
};
const HEAVY_BOUNDS = {
  damage: [0, 1e6], blastRadius: [0, 600], charges: [1, 6], uses: [1, 20], cooldown: [0.1, 10], fuse: [0, 5], stun: [0, 6], snare: [0, 6], knockback: [0, 3000], elementPower: [0, 5],
};
const DRINK_BOUNDS = { healPct: [0, 1], over: [0.5, 10], haste: [0, 1], time: [1, 20] };
const POOL_BOUNDS = { duration: [0.5, 15], dps: [1, 1e5], radius: [10, 400] };
const ABILITY_BOUNDS = { power: [0.5, 20], duration: [1, 10], chargeNeeded: [20, 500] };
const BLAST_BOUNDS = { n: [2, 12], radius: [20, 300], mult: [0.5, 5] };
const FRENZY_BOUNDS = { below: [0.05, 0.9], haste: [0, 2], healPct: [0, 0.2] };
const OBJECT_PERKS = {
  killBlast: { radius: [20, 300], mult: [0.1, 5] },
  rally: { every: [0.2, 10], mult: [0.1, 5], healPct: [0.001, 0.2] },
  thunderclap: { radius: [20, 400], mult: [0.1, 5], stun: [0.1, 4], every: [1, 60] },
};
const WHOLE = new Set(['level', 'maxHealth', 'airJumps', 'count', 'pierce', 'beyond', 'ricochet', 'burstCount', 'charges', 'splitOnHit', 'dodgeBurst', 'n']);

function assertNumbers(object, bounds, where, skip = []) {
  for (const [key, value] of Object.entries(object)) {
    if (skip.includes(key)) continue;
    assert.equal(typeof value, 'number', `${where}.${key} is a number`);
    assert.ok(Number.isFinite(value), `${where}.${key} is finite`);
    const range = bounds[key];
    assert.ok(range, `${where}.${key} has a sane range to be checked against`);
    assert.ok(value >= range[0] && value <= range[1], `${where}.${key} = ${value} is within ${range[0]} to ${range[1]}`);
    if (WHOLE.has(key)) assert.ok(Number.isInteger(value), `${where}.${key} = ${value} is a whole number`);
  }
}

/** Every contract field present, nothing extra, every number finite and sane. */
function assertComplete(stats, where) {
  assert.deepEqual(Object.keys(stats).sort(), HERO_FIELDS, `${where}: exactly the HeroStats fields`);
  assert.ok(Object.keys(CLASSES).includes(stats.classId));
  assertNumbers(stats, HERO_BOUNDS, where, ['classId', 'groundMove', 'airMove', 'primary', 'heavy', 'ability', 'perks', 'look', 'attackWhileDodging', 'shield', 'aura']);
  assertNumbers(stats.aura, { damage: [0, 1], haste: [0, 1], guard: [0, 0.5] }, `${where}.aura`);
  assert.equal(stats.shield !== null, stats.classId === 'warden', `${where}: only a Warden has a shield`);
  if (stats.shield) assertNumbers(stats.shield, { arc: [30, 90] }, `${where}.shield`);
  assert.ok(['dash', 'slide', 'slam', 'sprint', 'blink', 'stomp', 'barge', 'dig'].includes(stats.groundMove), `${where}: groundMove ${stats.groundMove}`);
  assert.ok(['none', 'glide', 'airDash', 'hover', 'updraft', 'dive', 'slates'].includes(stats.airMove), `${where}: airMove ${stats.airMove}`);
  assert.equal(typeof stats.attackWhileDodging, 'boolean');

  const p = stats.primary;
  assert.deepEqual(Object.keys(p).sort(), WEAPON_FIELDS, `${where}: exactly the WeaponSpec fields`);
  assertNumbers(p, WEAPON_BOUNDS, `${where}.primary`, ['id', 'mode', 'path', 'element', 'trail', 'homeward', 'carry', 'swats', 'sentry', 'boot']);
  for (const flag of ['homeward', 'carry', 'swats']) assert.equal(typeof p[flag], 'boolean', `${where}.primary.${flag}`);
  if (p.sentry !== null) assertNumbers(p.sentry, { life: [1, 60], every: [0.1, 5], range: [10, 800] }, `${where}.primary.sentry`);
  if (p.boot !== null) assertNumbers(p.boot, { more: [0.01, 2], most: [1, 20] }, `${where}.primary.boot`);
  if (p.trail !== null) assertNumbers(p.trail, { duration: [0.5, 10], radius: [20, 300], share: [0.1, 3] }, `${where}.primary.trail`, ['line']);
  assert.equal(typeof p.id, 'string');
  assert.ok(['auto', 'charge', 'burst'].includes(p.mode));
  assert.ok(['straight', 'arc', 'lob', 'swing', 'held', 'flail', 'ring', 'beam', 'shaft', 'plant', 'lance', 'strew', 'roll', 'ball'].includes(p.path));
  assert.ok(p.element === null || Object.values(ELEMENT).includes(p.element), `${where}: element ${p.element}`);
  assert.equal(p.element === null, p.elementPower === 0, `${where}: element power goes with an element`);

  const h = stats.heavy;
  if (h !== null) {
    assert.deepEqual(Object.keys(h).sort(), HEAVY_FIELDS, `${where}: exactly the HeavySpec fields`);
    assertNumbers(h, HEAVY_BOUNDS, `${where}.heavy`, ['id', 'kind', 'pool', 'element', 'drink']);
    assert.ok(['lob', 'bolt', 'cone', 'placed', 'drink', 'rush'].includes(h.kind));
    assert.equal(h.damage >= 10, h.kind !== 'drink');
    if (h.drink !== null) assertNumbers(h.drink, DRINK_BOUNDS, `${where}.heavy.drink`);
    assert.ok(h.element === null || Object.values(ELEMENT).includes(h.element));
    assert.equal(h.element === null, h.elementPower === 0);
    if (h.pool !== null) {
      assert.deepEqual(Object.keys(h.pool).sort(), ['dps', 'duration', 'radius']);
      assertNumbers(h.pool, POOL_BOUNDS, `${where}.heavy.pool`);
    }
  }

  assert.deepEqual(Object.keys(stats.ability).sort(), ABILITY_FIELDS, `${where}: exactly the AbilitySpec fields`);
  assert.ok(['volley', 'whirl', 'cataclysm', 'bulwark'].includes(stats.ability.id));
  assertNumbers(stats.ability, ABILITY_BOUNDS, `${where}.ability`, ['id']);

  const perks = stats.perks;
  assert.deepEqual(Object.keys(perks).sort(), PERK_FIELDS, `${where}: exactly the HeroPerks fields`);
  for (const flag of ['returning', 'critPierce', 'shockwave', 'seeking', 'shieldWall']) assert.equal(typeof perks[flag], 'boolean', `${where}.perks.${flag}`);
  assertNumbers({ splitOnHit: perks.splitOnHit, dodgeBurst: perks.dodgeBurst, pierceGrowth: perks.pierceGrowth }, { splitOnHit: [0, 4], dodgeBurst: [0, 16], pierceGrowth: [0, 2] }, `${where}.perks`);
  if (perks.nthShotBlast !== null) {
    assert.deepEqual(Object.keys(perks.nthShotBlast).sort(), ['mult', 'n', 'radius']);
    assertNumbers(perks.nthShotBlast, BLAST_BOUNDS, `${where}.perks.nthShotBlast`);
  }
  if (perks.lowHealthFrenzy !== null) {
    assert.deepEqual(Object.keys(perks.lowHealthFrenzy).sort(), ['below', 'haste', 'healPct']);
    assertNumbers(perks.lowHealthFrenzy, FRENZY_BOUNDS, `${where}.perks.lowHealthFrenzy`);
  }
  for (const [key, bounds] of Object.entries(OBJECT_PERKS)) {
    if (perks[key] === null) continue;
    assert.deepEqual(Object.keys(perks[key]).sort(), Object.keys(bounds).sort());
    assertNumbers(perks[key], bounds, `${where}.perks.${key}`);
  }

  assert.deepEqual(Object.keys(stats.look).sort(), ['armor', 'boots', 'cloak', 'heavy', 'helm', 'primary']);
  assert.equal(typeof stats.look.primary, 'string');
  assert.equal(stats.look.primary, p.id, `${where}: the look shows the weapon in hand`);
  assert.equal(stats.look.heavy, h ? h.id : null);
  for (const slot of ['helm', 'armor', 'boots', 'cloak']) {
    assert.ok(stats.look[slot] === null || BASE_BY_ID[stats.look[slot]]?.slot === slot, `${where}: look.${slot}`);
  }
  assert.deepEqual(JSON.parse(JSON.stringify(stats)), stats, `${where}: plain data, safe to send over the link`);
}

/** A random legal talent set: never a rank without one in the talent before it, never more points than levels allow. */
function randomTalents(classId, level, rng) {
  const talents = {};
  let points = level - 1;
  const branches = [...TALENT_TREES[classId]].sort(() => rng.next() - 0.5);
  for (const branch of branches) {
    for (const talent of branch.talents) {
      const rank = Math.min(points, rng.int(0, talent.maxRank));
      if (rank === 0) break;
      talents[talent.id] = rank;
      points -= rank;
    }
  }
  return talents;
}

function allTalents(classId) {
  return Object.fromEntries(TALENT_TREES[classId].flatMap((branch) => branch.talents.map((talent) => [talent.id, talent.maxRank])));
}

// ------------------------------------------------------------------------------------------- base numbers

test('stats: a level-1 Fletcher with starter gear is the hero the architecture describes', () => {
  const s = defaultHeroStats('fletcher', 1);
  assertComplete(s, 'fletcher 1');
  assert.equal(s.classId, 'fletcher');
  assert.equal(s.level, 1);
  assert.equal(s.maxHealth, 112);
  assert.equal(s.damageReduction, 0.05);
  assertClose(s.moveSpeed, 330 * 1.08, 'a shortbow is for running about with');
  assert.equal(s.blow, 17);
  assert.equal(s.jumpSpeed, 880);
  assert.equal(s.airJumps, 1, 'the Fletcher\'s extra air jump');
  assert.equal(s.groundMove, 'dash');
  assert.equal(s.airMove, 'none');
  assert.equal(s.dodgeCooldown, 0.9);
  assert.equal(s.slamPower, 1);
  assert.equal(s.attackWhileDodging, true);
  assert.equal(s.closeRangeBonus, 1);
  assert.equal(s.critChance, 0.1, 'one hit in twenty for anyone, and as many again for holding a bow');
  assert.equal(s.critMult, 2);
  assert.equal(s.pickupRadius, 110);
  assert.deepEqual(s.heavy, { ...BASE_BY_ID.firepot.heavy, pool: { ...BASE_BY_ID.firepot.heavy.pool } }, 'a common Firepot of level 1');
  assert.deepEqual([s.heavy.kind, s.heavy.charges, s.heavy.element], ['lob', 3, 'fire']);
  assert.deepEqual(s.ability, { id: 'volley', power: CLASSES.fletcher.ability.power, duration: 2, chargeNeeded: 100 });
  assert.deepEqual(s.primary, { ...BASE_BY_ID.shortbow.weapon });
  assert.deepEqual(
    { mode: s.primary.mode, path: s.primary.path, damage: s.primary.damage, interval: s.primary.interval, speed: s.primary.speed, life: s.primary.life },
    { mode: 'auto', path: 'straight', damage: 40, interval: 0.33, speed: 1100, life: 0.7 },
  );
  for (const [perk, value] of Object.entries(s.perks)) assert.ok(value === null || value === false || value === 0, `${perk} is off`);
  assert.deepEqual(s.look, { primary: 'shortbow', heavy: 'firepot', helm: null, armor: null, boots: null, cloak: null });
  for (const one of ['fervorGain', 'abilityGain', 'goldFind', 'xpGain', 'foodFind', 'dmgVsSpawner', 'dmgVsElite', 'dmgAirborne', 'dmgFullHealth', 'dmgHighFervor']) {
    assert.equal(s[one], 1, `${one} starts at 1`);
  }
  assert.equal(s.healOnKill, 0);
  assert.equal(s.thorns, 0);
});

test('stats: a level-1 Reaver swings a hand axe and hits harder up close', () => {
  const s = defaultHeroStats('reaver', 1);
  assertComplete(s, 'reaver 1');
  assert.equal(s.closeRangeBonus, 1.3);
  assert.equal(s.attackWhileDodging, false);
  assert.equal(s.airJumps, 0);
  assert.equal(s.ability.id, 'whirl');
  assert.equal(s.ability.duration, 3);
  assert.equal(s.primary.id, CLASSES.reaver.starterPrimary);
  assert.deepEqual([s.heavy.id, s.heavy.kind, s.look.heavy], ['powderkeg', 'placed', 'powderkeg']);
  assert.equal(s.slamPower, 1);
  assert.deepEqual([s.primary.mode, s.primary.path, s.primary.pierce, s.primary.damage], ['auto', 'swing', 2, 38]);
  assert.deepEqual([s.maxHealth, s.damageReduction, s.healOnKill], [118, 0.12, 2.3], 'and it looks after its owner, who has to stand close');
  assert.equal(s.critChance, 0.05, 'axes have no edge in critical hits');
});

test('stats: attributes grow the hero as the architecture says', () => {
  // Fletcher at level 11 has 30 Might, 20 Guard, 50 Haste, 20 Arcana.
  const s = defaultHeroStats('fletcher', 11);
  assertClose(s.primary.damage, 40 * itemScale(11) * 1.30, 'Might: +1% weapon damage a point');
  assert.equal(s.maxHealth, Math.round((100 + 20 * 4) * 1.12), 'Guard: +4 max health a point');
  assertClose(s.damageReduction, 0.02 + 0.05, 'Guard: +0.1% damage reduction a point');
  assertClose(s.blow, 17 * itemScale(11) * 1.30, 'and on what abilities go by');
  assertClose(s.primary.interval, 0.33 / 1.2, 'Haste: +0.4% attack speed a point');
  assertClose(s.moveSpeed, 330 * 1.075 * 1.08, 'Haste: +0.15% move speed a point');
  assertClose(s.ability.power, CLASSES.fletcher.ability.power * 1.2, 'Arcana: +1% ability power a point');
  // Reaver at level 30 has 145 Might, 87 Guard, 58 Haste.
  const r = defaultHeroStats('reaver', 30);
  assertClose(r.primary.damage, 38 * itemScale(30) * 2.45, 'Reaver Might');
  assert.equal(r.maxHealth, Math.round((100 + 87 * 4) * 1.18));
  assertClose(r.damageReduction, 0.087 + 0.12, 'Reaver Guard');
  assertClose(r.primary.interval, 0.36 / (1 + 58 * 0.004), 'Reaver Haste');
  assert.equal(r.level, 30);
});

test('stats: defaultHeroStats is the class\'s starter gear at the hero\'s level and nothing else', () => {
  for (const classId of PLAYABLE) {
    for (const level of [1, 7, 30]) {
      const gear = CLASSES[classId].starterGear.map((baseId) => item(baseId, level));
      assert.equal(gear.length, 2, 'a primary and a heavy');
      assert.deepEqual(defaultHeroStats(classId, level), statsWith(classId, level, gear));
    }
  }
});

test('stats: with nothing equipped a hero still throws a plain weapon of their own level, and has no heavy', () => {
  for (const classId of PLAYABLE) {
    for (const level of [1, 7, 30]) {
      const hero = bare(classId, level);
      assertComplete(hero, `bare ${classId} ${level}`);
      assert.equal(hero.heavy, null);
      assert.deepEqual(hero, statsWith(classId, level, [item(CLASSES[classId].starterPrimary, level)]));
      assert.deepEqual({ ...hero, heavy: null, look: null }, { ...defaultHeroStats(classId, level), heavy: null, look: null });
    }
  }
});

// ------------------------------------------------------------------------------------------------- gear

test('stats: equipping an item changes combat numbers', () => {
  const plain = statsWith('fletcher', 5, [item('shortbow', 5)]);
  const keen = statsWith('fletcher', 5, [item('shortbow', 5, [['damage', 0.1]])]);
  assertClose(keen.primary.damage, plain.primary.damage * 1.1, 'a damage bonus raises primary.damage');
  assert.ok(keen.primary.damage > plain.primary.damage);

  const quick = statsWith('fletcher', 5, [item('shortbow', 5, [['attackSpeed', 0.1]])]);
  assertClose(quick.primary.interval, plain.primary.interval / 1.1, 'an attack speed bonus shortens the interval');

  const better = statsWith('fletcher', 5, [item('shortbow', 7)]);
  assertClose(better.primary.damage, plain.primary.damage * 1.08 * 1.08, 'two item levels are worth 8% each');

  const longbow = statsWith('fletcher', 5, [item('longbow', 5)]);
  assert.equal(longbow.primary.mode, 'charge');
  assert.equal(longbow.primary.id, 'longbow');
  assert.equal(longbow.look.primary, 'longbow');

  const armored = statsWith('fletcher', 5, [item('shortbow', 5), item('ringmail', 5)]);
  assert.ok(armored.maxHealth > plain.maxHealth, 'armor adds health');
  assert.ok(Math.abs(armored.maxHealth - plain.maxHealth - 20 * itemScale(5) * 1.12) <= 1, `${armored.maxHealth}: the bow makes a little more of it`);
  assert.ok(armored.damageReduction > plain.damageReduction);
  assert.equal(armored.look.armor, 'ringmail');
});

test('stats: every base does something when worn', () => {
  for (const base of BASES) {
    const classId = base.classId || 'fletcher';
    const bare = statsWith(classId, 10, [item(CLASSES[classId].starterPrimary, 10)]);
    const worn = base.slot === 'primary'
      ? statsWith(classId, 10, [item(base.id, 10)])
      : statsWith(classId, 10, [item(CLASSES[classId].starterPrimary, 10), item(base.id, 10)]);
    assertComplete(worn, base.id);
    if (base.id === CLASSES[classId].starterPrimary) continue;
    // Courier's Boots carry the dash a hero already has; their move speed is what shows.
    assert.notDeepEqual({ ...worn, look: null }, { ...bare, look: null }, `${base.id} changes the hero's numbers`);
    if (base.slot !== 'trinket') assert.equal(worn.look[base.slot], base.id, `${base.id} shows in the look`);
  }
});

test('stats: boots set the ground move, cloaks the air move, trinkets their passive', () => {
  const bow = () => item('shortbow', 1);
  assert.equal(statsWith('fletcher', 1, [bow(), item('courierboots')]).groundMove, 'dash');
  assert.equal(statsWith('fletcher', 1, [bow(), item('greasedclogs')]).groundMove, 'slide');
  assert.equal(statsWith('fletcher', 1, [bow(), item('millstoneboots')]).groundMove, 'slam');
  assert.equal(statsWith('fletcher', 1, [bow(), item('bedsheetcloak')]).airMove, 'glide');
  assert.equal(statsWith('fletcher', 1, [bow(), item('swallowtailcloak')]).airMove, 'airDash');
  assert.equal(statsWith('fletcher', 1, [bow(), item('grasshoppercape')]).airJumps, 2, 'a Fletcher in the cape has a triple jump');
  assert.equal(statsWith('reaver', 1, [item('handaxe'), item('grasshoppercape')]).airJumps, 1);

  assert.deepEqual(statsWith('fletcher', 1, [bow(), item('sixthbutton')]).perks.nthShotBlast, { n: 6, radius: 60, mult: 1 });
  assertClose(statsWith('fletcher', 1, [bow(), item('marrowcharm')]).healOnKill, 0.9, 'marrow charm');
  assertClose(statsWith('fletcher', 1, [bow(), item('bramblebrooch')]).thorns, 6, 'bramble brooch');
  assertClose(statsWith('fletcher', 1, [bow(), item('magpiering')]).goldFind, 1.2, 'magpie ring');
  assertClose(statsWith('fletcher', 1, [bow(), item('drummersthimble')]).fervorGain, 1.2, 'thimble');
  assertClose(statsWith('fletcher', 1, [bow(), item('larderkey')]).foodFind, 1.5, 'larder key');
  for (const [id, move] of [['debtorsshoes', 'sprint'], ['absentslippers', 'blink'], ['hobnailboots', 'stomp'], ['cattlemarketboots', 'barge'], ['allotmentboots', 'dig'], ['downhillshoes', 'dash'], ['unwipedboots', 'slide']]) assert.equal(statsWith('fletcher', 1, [bow(), item(id)]).groundMove, move);
  for (const [id, move] of [['goosedownmantle', 'hover'], ['sweepscloak', 'updraft'], ['gannetcape', 'dive'], ['rooferscloak', 'slates'], ['tarpaulin', 'none']]) assert.equal(statsWith('fletcher', 1, [bow(), item(id)]).airMove, move);
  assertClose(statsWith('fletcher', 1, [bow(), item('jewellersloupe')]).critMult, 2.4, 'loupe');
  assert.equal(statsWith('reaver', 1, [item('handaxe'), item('bagofnails')]).perks.dodgeBurst, 5);
  assert.equal(statsWith('reaver', 1, [item('handaxe'), item('froginabox'), item('grasshoppercape')]).airJumps, 2);
  assertClose(statsWith('fletcher', 1, [bow(), item('eggtimer')]).abilityGain, 1.25, 'egg timer');
  assert.equal(statsWith('fletcher', 1, [bow(), item('laststraw')]).perks.lowHealthFrenzy.below, 0.35);
  assertClose(statsWith('fletcher', 1, [bow(), item('shortruler')]).closeRangeBonus, 1.15, 'ruler');
});

test('stats: a legendary is its base with a power, and an epic with its id is not', () => {
  for (const entry of LEGENDARIES) {
    const base = BASE_BY_ID[entry.base];
    const classId = base.classId || 'warden';
    const worn = (over) => {
      const list = [{ ...item(base.id, 9), ...over }];
      if (base.slot !== 'primary') list.unshift(item(CLASSES[classId].starterPrimary, 9));
      return statsWith(classId, 9, list);
    };
    const [plain, legend] = [worn({ rarity: 3 }), worn({ rarity: 4, legendary: entry.id })];
    assertComplete(legend, entry.id);
    const perk = entry.mods[0].stat.slice('perks.'.length);
    assert.deepEqual(legend.perks[perk], entry.mods[0].value, `${entry.id} switches on ${perk}`);
    assert.deepEqual({ ...legend, perks: null }, { ...plain, perks: null }, `${entry.id}: otherwise it is a ${base.name}`);
    assert.deepEqual(worn({ rarity: 3, legendary: entry.id }), plain);
    assert.deepEqual(worn({ rarity: 4, legendary: 'kettlehelm' }), plain);
  }
});

test('stats: two trinkets both count, and the same passive twice merges sensibly', () => {
  const bow = () => item('shortbow', 1);
  const both = statsWith('fletcher', 1, [bow(), item('magpiering'), item('larderkey')]);
  assertClose(both.goldFind, 1.2, 'first trinket');
  assertClose(both.foodFind, 1.5, 'second trinket');
  const rings = statsWith('fletcher', 1, [bow(), item('magpiering'), item('magpiering')]);
  assertClose(rings.goldFind, 1.4, 'two rings add up');
  const buttons = statsWith('fletcher', 1, [bow(), item('sixthbutton'), item('sixthbutton')]);
  assert.deepEqual(buttons.perks.nthShotBlast, { n: 6, radius: 60, mult: 1 }, 'two buttons are no better than one');
  // The same item in both trinket slots is one item.
  const ring = item('magpiering');
  const twice = computeHeroStats(
    { classId: 'fletcher', level: 1, xp: 0, talents: {}, equipped: { ...EMPTY, trinket1: ring.uid, trinket2: ring.uid } }, { stash: [ring] });
  assertClose(twice.goldFind, 1.2, 'one ring cannot be worn twice');
});

test('stats: a heavy weapon is carried into the stats and scales with level and Might', () => {
  const none = statsWith('reaver', 10, [item('handaxe', 10)]);
  assert.equal(none.heavy, null);
  for (const base of BASES.filter((b) => b.slot === 'heavy')) {
    const s = statsWith('reaver', 10, [item('handaxe', 10), item(base.id, 10)]);
    assert.equal(s.heavy.id, base.id);
    assert.equal(s.heavy.kind, base.heavy.kind);
    assert.equal(s.look.heavy, base.id);
    assertClose(s.heavy.damage, base.heavy.damage * itemScale(10) * 1.45, `${base.id}: 8% a level and the Reaver's 45 Might`);
    assert.equal(s.heavy.charges, base.heavy.charges);
    if (base.heavy.pool) assertClose(s.heavy.pool.dps, base.heavy.pool.dps * itemScale(10) * 1.45, 'the pool scales too');
  }
  const stocked = statsWith('reaver', 10, [item('handaxe', 10), item('powderkeg', 10, [['heavyCharge', 1]]), item('ringmail', 10, [['heavyCharge', 1]])]);
  assert.equal(stocked.heavy.charges, 3, 'an extra charge from the keg and one from the armor');
  const spares = statsWith('reaver', 10, [item('handaxe', 10), item('ringmail', 10, [['heavyCharge', 1]])]);
  assert.equal(spares.heavy, null, 'a spare charge with no heavy is just a spare');
});

test('stats: a bonus for attack speed on a heavy changes the heavy, not the primary; one for damage counts for both, wherever it is', () => {
  const plain = statsWith('fletcher', 4, [item('shortbow', 4), item('firepot', 4)]);
  const strong = statsWith('fletcher', 4, [item('shortbow', 4), item('firepot', 4, [['damage', 0.1], ['attackSpeed', 0.1]])]);
  assertClose(strong.heavy.damage, plain.heavy.damage * 1.1, 'heavy damage');
  assertClose(strong.heavy.pool.dps, plain.heavy.pool.dps * 1.1, 'pool damage');
  assertClose(strong.heavy.cooldown, plain.heavy.cooldown / 1.1, 'heavy cooldown');
  assertClose(strong.primary.damage, plain.primary.damage * 1.1, 'primary damage');
  assertClose(strong.blow, plain.blow * 1.1, 'and what abilities and moves go by');
  assert.equal(strong.primary.interval, plain.primary.interval);
  const helmed = statsWith('fletcher', 4, [item('shortbow', 4, [['damage', 0.1]]), item('firepot', 4), item('kettlehelm', 4, [['damage', 0.1]])]);
  assertClose(helmed.heavy.damage, plain.heavy.damage * 1.2, 'from the bow and the helm');
});

test('stats: an element bonus sets the primary\'s element, and Arcana strengthens it', () => {
  for (const element of Object.values(ELEMENT)) {
    const s = statsWith('fletcher', 1, [item('shortbow', 1, [[element, 1.1]])]);
    assert.equal(s.primary.element, element);
    assertClose(s.primary.elementPower, 1.1, `${element} power at level 1`);
  }
  const high = statsWith('fletcher', 21, [item('shortbow', 21, [['storm', 1.5]])]);
  assertClose(high.primary.elementPower, 1.5 * 1.4, '40 Arcana adds 40%');
  const pot = statsWith('fletcher', 21, [item('shortbow', 21), item('firepot', 21)]);
  assert.equal(pot.heavy.element, 'fire');
  assertClose(pot.heavy.elementPower, 1.4, 'the firepot burns hotter too');
  assert.equal(pot.primary.element, null);
  assert.equal(pot.primary.elementPower, 0);
});

test('stats: a Hexer\'s weapon has an element of its own, which a bonus for an element replaces', () => {
  const plain = statsWith('hexer', 1, [item('hazelwand')]);
  assert.deepEqual([plain.primary.element, plain.primary.elementPower], ['fire', 0.6]);
  const cold = statsWith('hexer', 1, [item('hazelwand', 1, [['frost', 1.1]])]);
  assert.deepEqual([cold.primary.element, cold.primary.elementPower], ['frost', 1.1]);
  assert.equal(plain.elementLast, 1.5);
  assert.equal(statsWith('hexer', 30, [item('hazelwand')], { nastyDraught: 1, longWinter: 3 }).elementLast, 1.8);
});

test('stats: every rolled bonus changes something on every slot it can appear on', () => {
  for (const affix of Object.values(AFFIX_BY_ID)) {
    for (const slot of affix.slots) {
      const base = BASES.find((b) => b.slot === slot && (b.classId === null || b.classId === 'fletcher'));
      const value = affixRange(affix, 12).max;
      const carry = [];
      if (slot !== 'primary') carry.push(item('shortbow', 12));
      if (slot !== 'heavy') carry.push(item('firepot', 12)); // so a spare heavy charge has something to add to
      const without = statsWith('fletcher', 12, [...carry, item(base.id, 12)]);
      const withIt = statsWith('fletcher', 12, [...carry, item(base.id, 12, [[affix.id, value]])]);
      assert.notDeepEqual(withIt, without, `${affix.id} on a ${slot} changes the hero`);
      assertComplete(withIt, `${affix.id} on ${slot}`);
    }
  }
});

test('stats: bonuses of one kind add up, and gear and talents multiply', () => {
  const base = statsWith('reaver', 6, [item('handaxe', 6)]);
  const geared = statsWith('reaver', 6, [item('handaxe', 6, [['damage', 0.1]]), item('kettlehelm', 6, [['damage', 0.08]]), item('magpiering', 6, [['damage', 0.07]])]);
  assertClose(geared.primary.damage, base.primary.damage * 1.25, 'three damage bonuses add to +25%');
  const talented = statsWith('reaver', 6, [item('handaxe', 6)], { backIntoIt: 3 });
  assertClose(talented.primary.damage, base.primary.damage * 1.24, 'three ranks of +8%');
  const both = statsWith('reaver', 6, [item('handaxe', 6, [['damage', 0.1]]), item('kettlehelm', 6, [['damage', 0.08]]), item('magpiering', 6, [['damage', 0.07]])], { backIntoIt: 3 });
  assertClose(both.primary.damage, base.primary.damage * 1.25 * 1.24, 'gear and talents multiply');
});

// ---------------------------------------------------------------------------------------------- talents

test('stats: every talent rank changes the hero', () => {
  for (const classId of PLAYABLE) {
    // A charge bow (or the starter), a heavy and slam boots, so that every talent has something to act on.
    const gear = () => [item(classId === 'fletcher' ? 'longbow' : CLASSES[classId].starterPrimary, 15), item('firepot', 15), item('millstoneboots', 15)];
    for (const branch of TALENT_TREES[classId]) {
      const talents = {};
      let before = statsWith(classId, 30, gear(), talents);
      for (const talent of branch.talents) {
        for (let rank = 1; rank <= talent.maxRank; rank++) {
          talents[talent.id] = rank;
          const after = statsWith(classId, 30, gear(), { ...talents });
          assert.notDeepEqual(after, before, `${talent.id} rank ${rank} changes something`);
          assertComplete(after, `${talent.id} rank ${rank}`);
          before = after;
        }
      }
    }
  }
});

test('stats: talents do what they say', () => {
  const bow = () => [item('shortbow', 20)];
  const plain = statsWith('fletcher', 20, bow());
  assertClose(statsWith('fletcher', 20, bow(), { restlessFingers: 3 }).primary.interval, plain.primary.interval / 1.15, 'Restless Fingers');
  assertClose(statsWith('fletcher', 20, bow(), { restlessFingers: 1, oneForLuck: 2 }).critChance, plain.critChance + 0.06, 'One for Luck');
  assertClose(statsWith('fletcher', 20, bow(), { squint: 3 }).critChance, plain.critChance + 0.12, 'Squint');
  assertClose(statsWith('fletcher', 20, bow(), { neverStill: 2 }).moveSpeed, plain.moveSpeed * 1.06, 'Never Still');
  assertClose(statsWith('fletcher', 20, bow(), { neverStill: 1, hardToHitTwice: 3 }).dodgeCooldown, 0.9 / 1.24, 'Hard to Hit Twice');
  const quivers = statsWith('fletcher', 20, bow(), { restlessFingers: 1, oneForLuck: 1, borrowedQuivers: 2 });
  assertClose(quivers.ability.duration, 2.5, 'Borrowed Quivers lengthens the Volley');
  assertClose(quivers.abilityGain, 1.16, 'and charges it faster');
  const draw = statsWith('fletcher', 20, [item('longbow', 20)], { squint: 1, holdYourBreath: 3 });
  const drawPlain = statsWith('fletcher', 20, [item('longbow', 20)]);
  assertClose(draw.primary.chargeTime, drawPlain.primary.chargeTime / 1.3, 'Hold Your Breath charges faster');
  assertClose(draw.primary.damage, drawPlain.primary.damage * 1.24, 'and hits harder');

  const axe = () => [item('handaxe', 20)];
  const reaver = statsWith('reaver', 20, axe());
  assertClose(statsWith('reaver', 20, axe(), { backIntoIt: 1, widerIsBetter: 1, andTheNextOne: 3 }).primary.interval, reaver.primary.interval / 1.12, 'And the Next One');
  const point = (talents) => statsWith('warden', 20, [item('javelin', 20)], talents).primary;
  const lancer = { fromTheShoulder: 1, stayThere: 1, twoBirds: 1, followThePoint: 1, strictlyInOrder: 1 };
  assert.deepEqual([point(lancer).pierce - point({}).pierce, point(lancer).beyond, point({}).beyond], [2, 2, 0], 'Strictly in Order: two more, neither of which is the javelin\'s own');
  const [mallet, wider] = [{}, { widerIsBetter: 3 }].map((talents) => statsWith('reaver', 20, [item('tentmallet', 20)], talents).primary);
  assertClose(wider.size / mallet.size, 1.36, 'Wider Is Better');
  assert.equal(wider.blastRadius, mallet.blastRadius, 'but it bursts no wider than it did');
  assertClose(statsWith('reaver', 20, axe(), { elbowsOut: 3 }).closeRangeBonus, 1.3 + 0.18, 'Elbows Out: on top of what every Reaver has');
  const perRank = TALENT_BY_ID.elbowsOut.talent.mods.find((m) => m.stat === 'slamPower').value;
  assert.equal(reaver.slamPower, 1, 'no talent, no stronger slam');
  assertClose(statsWith('reaver', 20, axe(), { elbowsOut: 1 }).slamPower, 1 + perRank, 'Elbows Out: one rank of slam power');
  assertClose(statsWith('reaver', 20, axe(), { elbowsOut: 3 }).slamPower, 1 + 3 * perRank, 'Elbows Out: three ranks of slam power');
  assert.equal(statsWith('reaver', 30, axe(), allTalents('reaver')).slamPower, statsWith('reaver', 30, axe(), { elbowsOut: 3 }).slamPower,
    'nothing but Elbows Out moves it');
  assert.equal(statsWith('fletcher', 30, bow(), allTalents('fletcher')).slamPower, 1);
  assert.deepEqual([...STAT_LIMITS.slamPower], [0.5, 3], 'and it is capped like every other number');
  assert.ok(Math.abs(statsWith('reaver', 20, axe(), { elbowsOut: 1, builtLikeAGatehouse: 3 }).maxHealth - reaver.maxHealth * 1.18) <= 1, 'Built Like a Gatehouse');
});

test('stats: Haste and attack speed quicken bursts and charges as well as the interval', () => {
  // Fletcher at level 11 has 50 Haste: +20% attack speed.
  const crossbow = statsWith('fletcher', 11, [item('clatterbow', 11)]);
  assertClose(crossbow.primary.interval, 0.62 / 1.2, 'the rest between bursts');
  assertClose(crossbow.primary.burstGap, 0.09 / 1.2, 'the gap inside a burst');
  const longbow = statsWith('fletcher', 11, [item('longbow', 11)]);
  assertClose(longbow.primary.interval, 0.25 / 1.2, 'the rest between shots');
  assertClose(longbow.primary.chargeTime, 0.75 / 1.2, 'the time to full charge');
  const quickCrossbow = statsWith('fletcher', 11, [item('clatterbow', 11, [['attackSpeed', 0.1]])]);
  assertClose(quickCrossbow.primary.burstGap, 0.09 / 1.2 / 1.1, 'an attack speed bonus on the gap');
  assertClose(quickCrossbow.primary.interval, 0.62 / 1.2 / 1.1, 'and on the rest');
  const quickLongbow = statsWith('fletcher', 11, [item('longbow', 11, [['attackSpeed', 0.1]])]);
  assertClose(quickLongbow.primary.chargeTime, 0.75 / 1.2 / 1.1, 'an attack speed bonus on the charge');
  const talented = statsWith('fletcher', 11, [item('clatterbow', 11)], { restlessFingers: 2 });
  assertClose(talented.primary.burstGap, 0.09 / 1.2 / 1.1, 'a talent likewise');
});

test('stats: attack speed quickens the flight of what has to be back first, and takes nothing off how far it goes', () => {
  for (const [classId, id] of [['fletcher', 'coathanger'], ['reaver', 'bellclapper'], ['warden', 'dustbinlid'], ['hexer', 'pigsbladder']]) {
    const plain = statsWith(classId, 20, [item(id, 20)]).primary;
    const quick = statsWith(classId, 20, [item(id, 20, [['attackSpeed', 0.1]])]).primary;
    assertClose(plain.life / quick.life, 1.1, `${id}: a tenth sooner at the end of its flight`);
    assertClose(weaponReach(quick), weaponReach(plain), `${id}: which is where it was`);
    assert.ok(shotRate(quick) > 1.08 * shotRate(plain), `${id}: and so it goes out more often`);
  }
  const [loose, looser] = [[], [['attackSpeed', 0.1]]].map((affixes) => statsWith('fletcher', 20, [item('loosegoose', 20, affixes)]).primary);
  assertClose(looser.speed / loose.speed, 1.1, 'a goose flies faster');
  assertClose(looser.seek / loose.seek, 1.1, 'and turns as tightly as before');
  assert.equal(looser.life, loose.life, 'for as long');
  const [arrow, quickArrow] = [[], [['attackSpeed', 0.1]]].map((affixes) => statsWith('fletcher', 20, [item('shortbow', 20, affixes)]).primary);
  assert.deepEqual([quickArrow.speed, quickArrow.life], [arrow.speed, arrow.life], 'and an arrow, which nobody waits for, is as it was');
});

test('stats: a projectile more is worth the same on every weapon, however many it shoots: a share more in all, divided among them', () => {
  const inAll = (w) => w.damage * w.count;
  const more = [['extraProjectile', 1]];
  for (const base of BASES.filter((b) => b.weapon && !ONE_BLOW.has(b.weapon.path) && b.weapon.path !== 'plant')) {
    const [plain, generous] = [[], more].map((affixes) => statsWith(base.classId || 'warden', 20, [item(base.id, 20, affixes)]));
    assert.equal(generous.primary.count, plain.primary.count + 1, base.id);
    assertClose(inAll(generous.primary) / inAll(plain.primary), 1 + TUNING.swing.extra, `${base.id}: one more of them`);
    assertClose(generous.blow, plain.blow, `${base.id}: and what abilities go by is as it was`);
  }
  const plain = statsWith('fletcher', 30, [item('longbow', 30)]).primary;
  const [three] = [[['extraProjectile', 3]]].map((affixes) => statsWith('fletcher', 30, [item('longbow', 30, affixes)]).primary);
  assert.equal(three.count, 4);
  assertClose(inAll(three) / inAll(plain), 1 + 3 * TUNING.swing.extra, 'three more, three shares');
  for (const [classId, id] of [['reaver', 'greataxe'], ['hexer', 'glowwormjar']]) { // the one hits harder by itself, the other stands about in greater numbers
    const [one, two] = [[], more].map((affixes) => statsWith(classId, 20, [item(id, 20, affixes)]).primary);
    assert.equal(two.damage, one.damage, id);
  }
});

test('stats: enemies hit harder as gear gets better, so that nobody in rare gear of their level stands more of their blows later on than early on', () => {
  const stands = (level) => CLASS_IDS.reduce((sum, classId) => {
    let all = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const rng = createRng(seed * 31 + level);
      const stash = ['primary', 'heavy', 'helm', 'armor', 'boots', 'cloak', 'trinket1', 'trinket2'].map((slot) => ({ ...generateItem({ ilvl: level, classId, rng, slot, rarity: 2 }), uid: slot }));
      const stats = computeHeroStats({ classId, level, xp: 0, talents: {}, equipped: Object.fromEntries(stash.map((i) => [i.uid, i.uid])) }, { stash });
      all += stats.maxHealth / (1 - stats.damageReduction) / enemyDamageScale(level);
    }
    return sum + all;
  }, 0);
  for (const level of [10, 15, 20, 25, 30]) {
    const share = stands(level) / stands(5);
    assert.ok(share > 0.25 && share < 1.05, `level ${level}: ${share.toFixed(2)} times as many as at level 5`); // before any talents
  }
});

test('stats: a rank beyond a talent\'s maximum counts as the maximum', () => {
  const bow = () => [item('shortbow', 30)];
  assert.deepEqual(statsWith('fletcher', 30, bow(), { squint: 99 }), statsWith('fletcher', 30, bow(), { squint: 3 }));
  assert.deepEqual(statsWith('fletcher', 30, bow(), { squint: 3, holdYourBreath: 1, whereItHurts: 1, bigGame: 1, straightThrough: 7 }),
    statsWith('fletcher', 30, bow(), { squint: 3, holdYourBreath: 1, whereItHurts: 1, bigGame: 1, straightThrough: 1 }));
  assert.deepEqual(statsWith('fletcher', 30, bow(), { squint: 2.9 }), statsWith('fletcher', 30, bow(), { squint: 2 }), 'part of a rank is no rank');
  assert.deepEqual(statsWith('fletcher', 30, bow(), { squint: -4 }), statsWith('fletcher', 30, bow()));
});

test('stats: capstones switch on the perks the simulation implements', () => {
  const fletcher = statsWith('fletcher', 30, [item('shortbow', 30)], allTalents('fletcher'));
  assert.equal(fletcher.perks.splitOnHit, 2);
  assert.equal(fletcher.perks.critPierce, true);
  assert.equal(fletcher.perks.dodgeBurst, 8);
  assert.equal(fletcher.perks.returning, false);
  assert.equal(fletcher.perks.lowHealthFrenzy, null);
  assertClose(fletcher.critMult, defaultHeroStats('fletcher', 30).critMult + 3 * 0.15 + 0.5, 'Deadeye raises critical damage');

  const reaver = statsWith('reaver', 30, [item('handaxe', 30)], allTalents('reaver'));
  assert.equal(reaver.perks.returning, true);
  assert.deepEqual(reaver.perks.lowHealthFrenzy, { below: 0.35, haste: 0.6, healPct: 0.07 });
  assert.equal(reaver.perks.shockwave, true);
  assert.equal(reaver.perks.splitOnHit, 0);
  assert.equal(reaver.perks.critPierce, false);
  assert.equal(reaver.perks.dodgeBurst, 0);

  const hexer = statsWith('hexer', 30, [item('hazelwand', 30)], allTalents('hexer'));
  assert.deepEqual(hexer.perks.killBlast, { radius: 90, mult: 1.5 });
  assert.deepEqual(hexer.perks.thunderclap, { radius: 190, mult: 0.5, stun: 1.5, every: 5 });
  assert.equal(hexer.perks.seeking, true);
  const warden = statsWith('warden', 30, [item('javelin', 30)], allTalents('warden'));
  assert.equal(warden.perks.shieldWall, true);
  assert.equal(warden.perks.pierceGrowth, 0.3);
  assert.deepEqual(warden.perks.rally, { every: 1, mult: 1, healPct: 0.02 });

  // A rank a character could not have (another class's talent, or junk) is ignored.
  const odd = statsWith('fletcher', 30, [item('shortbow', 30)], { manyHappyReturns: 1, nonsense: 3, squint: 'lots' });
  assert.deepEqual(odd, bare('fletcher', 30));
});

// ------------------------------------------------------------------------------------------ completeness

test('stats: complete and sane for every class at levels 1, 10 and 30 over 500 random loadouts each', () => {
  for (const classId of PLAYABLE) {
    for (const level of [1, 10, 30]) {
      const rng = createRng(1000 + level + (classId === 'reaver' ? 500 : 0));
      for (let n = 0; n < 500; n++) {
        const wild = n % 10 === 9; // every tenth loadout is the worst case: all epics of level 30, every talent maxed
        const stash = [];
        const equipped = { ...EMPTY };
        for (const slot of SLOTS) {
          if (!wild && rng.chance(0.2)) continue;
          const it = generateItem({ ilvl: wild ? 30 : rng.int(1, 30), classId, rng, slot, rarity: wild ? 3 : rng.int(0, 3), uid: `${slot}-${n}` });
          stash.push(it);
          equipped[slot] = it.uid;
        }
        const talents = wild ? allTalents(classId) : randomTalents(classId, level, rng);
        const stats = computeHeroStats({ classId, level, xp: 0, talents, equipped }, { stash });
        assertComplete(stats, `${classId} level ${level} loadout ${n}`);
        assert.equal(stats.classId, classId);
        assert.equal(stats.level, level);
      }
    }
  }
});

test('stats: the caps hold against gear no generator would make', () => {
  const absurd = [
    item('shortbow', 30, [['damage', 50], ['attackSpeed', 50], ['critChance', 5], ['extraProjectile', 40], ['pierce', 99], ['fire', 80]]),
    item('thunderhorn', 30, [['damage', 1e9], ['attackSpeed', 1e6], ['heavyCharge', 500]]),
    item('poachershood', 30, [['damageReduction', 3], ['maxHealth', 1e9], ['thorns', 1e12], ['goldFind', 400], ['xpGain', 400], ['pickupRadius', 900]]),
    item('dentedplate', 30, [['damageReduction', 3], ['healOnKill', 1e6], ['moveSpeed', 70], ['dmgFullHealth', 60]]),
    item('greasedclogs', 30, [['dodgeCooldown', 1e4], ['moveSpeed', 70], ['dmgAirborne', 60]]),
    item('grasshoppercape', 30, [['dodgeCooldown', 1e4], ['moveSpeed', 70]]),
    item('grasshoppercape', 30),
    item('sixthbutton', 30, [['dmgVsSpawner', 60], ['dmgVsElite', 60], ['dmgHighFervor', 60]]),
    item('larderkey', 30, [['critChance', 5]]),
  ];
  const equipped = {
    ...EMPTY, primary: absurd[0].uid, heavy: absurd[1].uid, helm: absurd[2].uid, armor: absurd[3].uid,
    boots: absurd[4].uid, cloak: absurd[5].uid, trinket1: absurd[7].uid, trinket2: absurd[8].uid,
  };
  const stats = computeHeroStats({ classId: 'fletcher', level: 30, xp: 0, talents: allTalents('fletcher'), equipped }, { stash: absurd });
  assertComplete(stats, 'absurd gear');
  assert.equal(stats.damageReduction, 0.6, 'total damage reduction is capped at 0.6');
  assert.equal(stats.damageReduction, STAT_LIMITS.damageReduction[1]);
  assert.equal(stats.critChance, STAT_LIMITS.critChance[1]);
  assert.equal(stats.moveSpeed, STAT_LIMITS.moveSpeed[1]);
  assert.equal(stats.dodgeCooldown, STAT_LIMITS.dodgeCooldown[0]);
  assert.equal(stats.primary.interval, STAT_LIMITS.primary.interval[0]);
  assert.equal(stats.primary.count, STAT_LIMITS.primary.count[1]);
  assert.equal(stats.heavy.charges, STAT_LIMITS.heavy.charges[1]);
  // A weak number is lifted to its floor as well: nothing can make a hero unable to act.
  const feeble = statsWith('fletcher', 1, [item('shortbow', 1, [['damage', -5], ['attackSpeed', -0.99]]), item('dentedplate', 1, [['moveSpeed', -9], ['maxHealth', -1e6]])]);
  const lifted = {
    ...feeble, blow: Math.max(10, feeble.blow), maxHealth: Math.max(100, feeble.maxHealth), moveSpeed: Math.max(250, feeble.moveSpeed),
    primary: { ...feeble.primary, damage: Math.max(10, feeble.primary.damage) },
  };
  assertComplete(lifted, 'feeble gear');
  assert.ok(feeble.maxHealth >= 1 && feeble.moveSpeed > 0 && feeble.primary.damage > 0 && feeble.primary.interval <= STAT_LIMITS.primary.interval[1]);
});

// ---------------------------------------------------------------------------------------- feel invariant

const hitsFor = (health, damage) => Math.ceil(health / damage - 1e-9);

// Damage has to be worth building: a foot soldier used to fall to one plain blow at every level, then to two, and then to three to five. The more it takes,
// the less of a bonus to damage is lost on the last one.
test('stats: a foot soldier stands about ten plain blows of its own level to begin with, and more later, when a hero has something to add to them', () => {
  const { health } = ENEMIES[ENEMY.RUSHER];
  for (const { id, classId } of CLASS_IDS.map((c) => ({ id: CLASSES[c].starterPrimary, classId: c }))) {
    for (let level = 1; level <= 30; level++) {
      const { blow } = statsWith(classId, level, [item(id, level)]); // no crits, no talents, no bonuses
      const hits = hitsFor(health * enemyHealthScale(level), blow);
      assert.ok(hits >= 9 && hits <= (level < 4 ? 13 : 41), `a plain ${classId} at level ${level}: ${hits} blows`);
    }
  }
});

test('scaling: ordinary enemies outgrow a plain weapon until level 25, and the big ones do so slowly', () => {
  assert.equal(enemyHealthScale(1), 1);
  assert.equal(bigHealthScale(1), 1);
  const plain = (level) => itemScale(level) * (1 + 0.028 * (level - 1)); // what a plain weapon in the weakest hands keeps up with
  const over = (scale, level) => scale(level) / plain(level);
  for (let level = 2; level <= 36; level++) {
    assert.ok(over(enemyHealthScale, level) >= over(enemyHealthScale, level - 1) - 1e-9, `level ${level}`);
    assert.ok(over(bigHealthScale, level) > over(bigHealthScale, level - 1), `level ${level}, the big ones`);
  }
  assertClose(over(enemyHealthScale, 25), over(enemyHealthScale, 38), 'and there it stays');
});

test('stats: what abilities and moves go by keeps pace with a brute, whatever is in the hand', () => {
  const hands = BASES.filter((b) => b.slot === 'primary').flatMap((base) => (base.classId ? [base.classId] : CLASS_IDS).map((classId) => [base, classId]));
  for (const [base, classId] of hands) {
    for (let level = 1; level <= 30; level++) {
      const { blow } = statsWith(classId, level, [item(base.id, level)]);
      assertClose(blow, statsWith(classId, level, [item(CLASSES[classId].starterPrimary, level)]).blow, `${base.id}: no different from the first weapon`);
      const hits = hitsFor(ENEMIES[ENEMY.BRUTE].health * bigHealthScale(level), blow);
      assert.ok(hits >= 25 && hits <= 58, `${base.id} at level ${level}: ${hits} ordinary hits for a brute`);
    }
  }
  const plain = statsWith('reaver', 10, [item('greataxe', 10)]);
  assertClose(statsWith('reaver', 10, [item('greataxe', 10, [['damage', 0.2]])]).blow, plain.blow * 1.2, 'a damage bonus counts');
});

// ------------------------------------------------------------------------------------------- robustness

test('stats: broken references and junk never break the hero', () => {
  const bow = item('shortbow', 3);
  const axe = item('handaxe', 3);
  const helm = item('kettlehelm', 3);
  const fallback = bare('fletcher', 3);
  const cases = {
    'nothing equipped': [{ ...EMPTY }, [bow]],
    'no equipped table at all': [undefined, [bow]],
    'an item that is not in the stash': [{ ...EMPTY, primary: 'gone' }, [bow]],
    'another class\'s weapon': [{ ...EMPTY, primary: axe.uid }, [axe]],
    'a helm in the weapon slot': [{ ...EMPTY, primary: helm.uid }, [helm]],
    'a weapon in the helm slot': [{ ...EMPTY, helm: bow.uid }, [bow]],
    'an item of an unknown base': [{ ...EMPTY, primary: 'x' }, [{ ...bow, uid: 'x', base: 'excalibur' }]],
    'junk in the stash': [{ ...EMPTY, primary: 'y' }, [null, 7, 'str', { uid: 'y' }]],
  };
  for (const [name, [equipped, stash]] of Object.entries(cases)) {
    const stats = computeHeroStats({ classId: 'fletcher', level: 3, xp: 0, talents: {}, equipped }, { stash });
    assertComplete(stats, name);
    assert.deepEqual(stats, fallback, `${name}: the hero falls back to a plain weapon of their level`);
  }
  assertComplete(computeHeroStats({ classId: 'fletcher', level: 3, xp: 0, talents: null, equipped: EMPTY }, {}), 'no stash');
  assertComplete(computeHeroStats({ classId: 'fletcher', level: 3 }, null), 'no save');
  assertComplete(computeHeroStats({ classId: 'fletcher', level: 'eleven' }, { stash: [] }), 'unreadable level');
  assert.equal(computeHeroStats({ classId: 'fletcher', level: 99 }, { stash: [] }).level, 30);
  assert.equal(computeHeroStats({ classId: 'fletcher', level: -3 }, { stash: [] }).level, 1);
  const junkBonus = statsWith('fletcher', 3, [{ ...bow, affixes: [{ id: 'nope', value: 1 }, { id: 'damage', value: NaN }, null, { id: 'maxHealth', value: 50 }] }]);
  assert.deepEqual(junkBonus, fallback, 'unknown, unreadable and misplaced bonuses are ignored');
});

test('stats: a Warden has the most health, a shield, and thorns and auras from talents', () => {
  assert.equal(defaultHeroStats('warden', 30).maxHealth, 100 + 5 * 29 * 4);
  const plain = statsWith('warden', 20, [item('javelin', 20)]);
  assert.deepEqual([plain.shield, plain.taunt, plain.thorns, plain.aura], [{ arc: 55 }, 0, 0, { damage: 0, haste: 0, guard: 0 }]);
  const phalanx = statsWith('warden', 20, [item('javelin', 20), item('bramblebrooch', 20)], { biggerDoor: 3, splinters: 2, comeOnThen: 1 });
  assert.equal(phalanx.shield.arc, 85);
  assert.equal(phalanx.taunt, 120);
  const brooch = statsWith('warden', 20, [item('javelin', 20), item('bramblebrooch', 20)]).thorns;
  assertClose(phalanx.thorns, brooch + 0.8 * phalanx.blow, 'a share of an ordinary hit, on top of the brooch');
  const banneret = statsWith('warden', 20, [item('javelin', 20)], { holdItHigher: 3, keepInStep: 2, strengthInNumbers: 1 });
  assert.deepEqual(banneret.aura, { damage: 0.18, haste: 0.08, guard: 0.03 });
  assert.equal(banneret.primary.damage, plain.primary.damage, 'the simulation adds an aura, to everybody near: it is not in her own numbers');
  assert.notEqual(statsWith('warden', 20, []).shield, statsWith('warden', 20, []).shield, 'a fresh object every time');
  assertComplete(defaultHeroStats('nobody', 5), 'an unknown class');
});

test('stats: pure and deterministic', () => {
  const rng = createRng(77);
  const stash = SLOTS.map((slot) => generateItem({ ilvl: 12, classId: 'reaver', rng, slot, rarity: 3, uid: slot, base: slot === 'primary' ? 'greataxe' : undefined }));
  const character = { classId: 'reaver', level: 12, xp: 5, talents: { backIntoIt: 3, widerIsBetter: 2 }, equipped: Object.fromEntries(SLOTS.map((slot) => [slot, slot])) };
  const save = { stash };
  const snapshot = JSON.stringify({ character, save });
  deepFreeze(character);
  deepFreeze(save);
  const first = computeHeroStats(character, save);
  const second = computeHeroStats(character, save);
  assert.deepEqual(first, second);
  assert.notEqual(first.primary, second.primary, 'each call returns fresh objects');
  assert.equal(JSON.stringify({ character, save }), snapshot, 'inputs are untouched');
  // The result belongs to the caller: nothing in it is a frozen data table.
  for (const part of [first, first.primary, first.heavy, first.ability, first.perks, first.look]) assert.equal(Object.isFrozen(part), false);
  first.primary.damage = 1;
  first.perks.splitOnHit = 9;
  assert.deepEqual(computeHeroStats(character, save), second, 'changing a result changes nothing else');
  assert.equal(BASE_BY_ID.greataxe.weapon.damage, 80);
  assert.equal(TALENT_BY_ID.backIntoIt.talent.mods[0].value, 0.08);
});

test('stats: names that happen to be object built-ins are not classes, bases, bonuses or talents', () => {
  for (const name of ['constructor', 'toString', '__proto__', 'hasOwnProperty', 'valueOf']) {
    const plain = bare('fletcher', 5);
    assertComplete(defaultHeroStats(name, 5), name);
    assert.deepEqual(defaultHeroStats(name, 5), defaultHeroStats('fletcher', 5), `${name} is not a class`);
    const odd = { uid: 'o', base: name, slot: 'primary', classId: 'fletcher', rarity: 1, ilvl: 5, affixes: [], legendary: null, name: 'Odd' };
    const wearingOdd = computeHeroStats({ classId: 'fletcher', level: 5, talents: { [name]: 2 }, equipped: { ...EMPTY, primary: 'o' } }, { stash: [odd] });
    assert.deepEqual(wearingOdd, plain, `${name} is not a base or a talent`);
    const bow = { ...item('shortbow', 5), affixes: [{ id: name, value: 1 }] };
    assert.deepEqual(statsWith('fletcher', 5, [bow], { [name]: 1 }), plain, `${name} is not a bonus`);
  }
});
