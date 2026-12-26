// The data tables the loot and character logic is built on: classes, item bases, rolled bonuses, talents.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CLASS, ELEMENT } from '../src/shared/contracts.js';
import { ATTRIBUTE_EFFECTS, CLASSES, CLASS_IDS, HERO_BASE, attributesAt } from '../src/data/classes.js';
import { BASES, BASE_BY_ID, ITEM_SLOTS } from '../src/data/items.js';
import { AFFIXES, AFFIX_BY_ID, AFFIX_GROUPS } from '../src/data/affixes.js';
import { TALENT_BY_ID, TALENT_TREES } from '../src/data/talents.js';
import { weaponReach } from '../src/shared/math.js';
import { weaponDps } from '../src/game/modifiers.js';

const contractSrc = readFileSync(new URL('../src/shared/contracts.js', import.meta.url), 'utf8');

/** Property names of one JSDoc typedef in the contract, so these tests follow the contract by construction. */
function contractFields(typedef) {
  const start = contractSrc.indexOf(`@typedef {Object} ${typedef}\n`);
  assert.ok(start >= 0, `typedef ${typedef} is in the contract`);
  const names = [];
  for (const line of contractSrc.slice(start, contractSrc.indexOf('*/', start)).split('\n')) {
    const m = line.match(/@property\s+\{.*\}\s+\[?(\w+)\]?/);
    if (m) names.push(m[1]);
  }
  assert.ok(names.length > 0, `typedef ${typedef} has properties`);
  return names;
}

const WEAPON_FIELDS = contractFields('WeaponSpec');
const HEAVY_FIELDS = contractFields('HeavySpec');
const ABILITY_FIELDS = contractFields('AbilitySpec');
const PERK_FIELDS = contractFields('HeroPerks');
const NESTED = ['classId', 'level', 'primary', 'heavy', 'ability', 'perks', 'look'];
/** Every place a modifier may point: a HeroStats number, a field of its weapon, heavy, ability or perks. */
const VALID_STATS = new Set([
  ...contractFields('HeroStats').filter((f) => !NESTED.includes(f)),
  ...WEAPON_FIELDS.map((f) => `primary.${f}`),
  ...HEAVY_FIELDS.map((f) => `heavy.${f}`),
  'heavy.pool.duration', 'heavy.pool.dps', 'heavy.pool.radius',
  ...ABILITY_FIELDS.map((f) => `ability.${f}`),
  ...PERK_FIELDS.map((f) => `perks.${f}`),
  'shield.arc', 'aura.damage', 'aura.haste', 'aura.guard',
  'thornsShare', // a share of primary damage, folded into thorns
  'attackSpeed', // shorthand for the primary's interval, burstGap and chargeTime together
]);
const VALID_OPS = new Set(['add', 'pct', 'rate', 'set', 'perk']);

function assertMods(mods, where) {
  assert.ok(Array.isArray(mods), `${where}: mods is a list`);
  for (const mod of mods) {
    assert.ok(VALID_STATS.has(mod.stat), `${where}: "${mod.stat}" is a HeroStats or WeaponSpec field`);
    assert.ok(VALID_OPS.has(mod.op), `${where}: "${mod.op}" is a known operation`);
    assert.equal(mod.stat.startsWith('perks.'), mod.op === 'perk', `${where}: perks use the perk operation and nothing else does`);
  }
}

const sentences = (text) => (text.match(/[.!?](\s|$)/g) || []).length;
const count = (list, fn) => list.filter(fn).length;

// ---------------------------------------------------------------------------------------------- classes

test('classes: the four classes of the plan', () => {
  assert.deepEqual([...CLASS_IDS].sort(), Object.values(CLASS).sort());
  assert.deepEqual(Object.keys(CLASSES).sort(), Object.values(CLASS).sort());
  for (const id of CLASS_IDS) {
    const cls = CLASSES[id];
    assert.equal(cls.id, id);
    assert.ok(cls.name && cls.blurb, `${id} has a name and a line of description`);
    assert.ok(sentences(cls.blurb) <= 2, `${id}: descriptions run to one or two sentences`);
  }
});

test('classes: attribute growth is the plan\'s table and every class totals 12', () => {
  assert.deepEqual(CLASSES.reaver.growth, { might: 5, guard: 3, haste: 2, arcana: 2 });
  assert.deepEqual(CLASSES.warden.growth, { might: 3, guard: 5, haste: 2, arcana: 2 });
  assert.deepEqual(CLASSES.hexer.growth, { might: 2, guard: 2, haste: 3, arcana: 5 });
  assert.deepEqual(CLASSES.fletcher.growth, { might: 3, guard: 2, haste: 5, arcana: 2 });
  for (const id of CLASS_IDS) {
    const g = CLASSES[id].growth;
    assert.equal(g.might + g.guard + g.haste + g.arcana, 12, `${id} totals 12`);
  }
});

test('classes: an attribute is growth x (level - 1), so level 1 has none', () => {
  for (const id of CLASS_IDS) {
    assert.deepEqual(attributesAt(id, 1), { might: 0, guard: 0, haste: 0, arcana: 0 });
    const g = CLASSES[id].growth;
    assert.deepEqual(attributesAt(id, 30), { might: g.might * 29, guard: g.guard * 29, haste: g.haste * 29, arcana: g.arcana * 29 });
  }
  assert.deepEqual(attributesAt('fletcher', 11), { might: 30, guard: 20, haste: 50, arcana: 20 });
});

test('classes: attribute effects and base hero numbers follow the architecture notes', () => {
  assert.deepEqual(ATTRIBUTE_EFFECTS, {
    might: { weaponDamage: 0.01 },
    guard: { maxHealth: 4, damageReduction: 0.001 },
    haste: { attackSpeed: 0.004, moveSpeed: 0.0015 },
    arcana: { abilityPower: 0.01, elementPower: 0.01 },
  });
  assert.equal(HERO_BASE.maxHealth, 100);
  assert.equal(HERO_BASE.moveSpeed, 330);
  assert.equal(HERO_BASE.jumpSpeed, 880);
  assert.equal(HERO_BASE.dodgeCooldown, 0.9);
  assert.equal(HERO_BASE.shoveDamage, 4);
  assert.equal(HERO_BASE.shoveKnockback, 420);
  assert.equal(HERO_BASE.slamPower, 1);
  assert.equal(HERO_BASE.critChance, 0.05);
  assert.equal(HERO_BASE.critMult, 2);
  assert.equal(HERO_BASE.pickupRadius, 110);
  assert.equal(HERO_BASE.groundMove, 'dash');
  assert.equal(HERO_BASE.airMove, 'none');
});

test('classes: traits and abilities', () => {
  assert.equal(CLASSES.fletcher.traits.attackWhileDodging, true);
  assert.equal(CLASSES.fletcher.traits.airJumps, 1);
  assert.equal(CLASSES.fletcher.traits.closeRangeBonus, 1);
  assert.equal(CLASSES.reaver.traits.attackWhileDodging, false);
  assert.equal(CLASSES.reaver.traits.airJumps, 0);
  assert.equal(CLASSES.reaver.traits.closeRangeBonus, 1.3);
  assert.equal(CLASSES.fletcher.ability.id, 'volley');
  assert.equal(CLASSES.reaver.ability.id, 'whirl');
  assert.equal(CLASSES.fletcher.ability.duration, 2, 'volley: 2 s of falling arrows');
  assert.equal(CLASSES.reaver.ability.duration, 3, 'whirl: spin for 3 seconds');
  assert.equal(CLASSES.hexer.ability.id, 'cataclysm');
  assert.deepEqual([CLASSES.warden.ability.id, CLASSES.warden.ability.duration], ['bulwark', 8]);
  assert.deepEqual(CLASS_IDS.filter((id) => CLASSES[id].traits.shield), ['warden'], 'only the Warden carries a shield');
  assert.deepEqual(CLASS_IDS.map((id) => CLASSES[id].traits.elementLast), CLASS_IDS.map((id) => (id === 'hexer' ? 1.5 : 1)), 'the Hexer\'s effects last 50% longer');
  for (const id of CLASS_IDS) {
    const ability = CLASSES[id].ability;
    assert.deepEqual(Object.keys(ability).sort(), [...ABILITY_FIELDS, 'name', 'text'].sort());
    assert.equal(ability.chargeNeeded, 100);
    assert.ok(ability.power > 0);
  }
});

test('classes: each playable class starts with a primary of its own', () => {
  for (const id of CLASS_IDS) {
    const base = BASE_BY_ID[CLASSES[id].starterPrimary];
    assert.ok(base, `${id} has a starter primary`);
    assert.equal(base.slot, 'primary');
    assert.equal(base.classId, id);
  }
  assert.equal(CLASSES.fletcher.starterPrimary, 'shortbow');
  assert.equal(BASE_BY_ID[CLASSES.reaver.starterPrimary].family, 'handaxe');
});

test('classes: a new character starts with a primary and a heavy, so every button does something', () => {
  assert.deepEqual(CLASSES.fletcher.starterGear, ['shortbow', 'firepot']);
  assert.deepEqual(CLASSES.reaver.starterGear, ['handaxe', 'powderkeg']);
  assert.deepEqual(CLASSES.hexer.starterGear, ['hazelwand', 'thunderhorn']);
  assert.deepEqual(CLASSES.warden.starterGear, ['javelin', 'ballistabolt']);
  for (const id of CLASS_IDS) {
    assert.equal(CLASSES[id].starterGear[0], CLASSES[id].starterPrimary);
    const slots = CLASSES[id].starterGear.map((baseId) => BASE_BY_ID[baseId].slot);
    assert.deepEqual(slots, ['primary', 'heavy'], `${id}: one starter item a slot`);
  }
});

// ------------------------------------------------------------------------------------------------ bases

test('bases: 68 of them, split as the plan says', () => {
  assert.equal(BASES.length, 68);
  assert.equal(new Set(BASES.map((b) => b.id)).size, 68, 'ids are unique');
  assert.equal(new Set(BASES.map((b) => b.name)).size, 68, 'names are unique');
  assert.deepEqual([...ITEM_SLOTS], ['primary', 'heavy', 'helm', 'armor', 'boots', 'cloak', 'trinket']);
  const per = Object.fromEntries(ITEM_SLOTS.map((slot) => [slot, count(BASES, (b) => b.slot === slot)]));
  assert.deepEqual(per, { primary: 24, heavy: 8, helm: 6, armor: 6, boots: 6, cloak: 6, trinket: 12 });
  for (const base of BASES) {
    assert.equal(BASE_BY_ID[base.id], base);
    assert.ok(/^[a-z]+$/.test(base.id), `${base.id}: ids are plain lower-case words`);
    assert.ok(base.name.length > 2 && base.flavor.length > 10, `${base.id} has a name and a flavour line`);
    assert.ok(sentences(base.flavor) >= 1 && sentences(base.flavor) <= 2, `${base.id}: one or two short sentences`);
    assert.ok(base.flavor.length <= 90, `${base.id}: the flavour line is short`);
    assert.equal(base.classId !== null, base.slot === 'primary', `${base.id}: only primaries are locked to a class`);
    assertMods(base.mods, base.id);
    for (const mod of base.mods) {
      assert.ok(mod.value !== undefined, `${base.id}: a base modifier carries its level-1 value`);
      assert.ok([undefined, 'item', 'pct'].includes(mod.scale), `${base.id}: known scaling`);
    }
  }
});

test('bases: the basic shortbow is exactly the architecture\'s starting weapon', () => {
  const w = BASE_BY_ID.shortbow.weapon;
  assert.equal(BASE_BY_ID.shortbow.classId, 'fletcher');
  assert.deepEqual(
    { mode: w.mode, path: w.path, damage: w.damage, interval: w.interval, speed: w.speed, life: w.life, count: w.count, pierce: w.pierce, gravity: w.gravity },
    { mode: 'auto', path: 'straight', damage: 10, interval: 0.22, speed: 1100, life: 0.8, count: 1, pierce: 0, gravity: 0 },
  );
});

test('bases: the primaries are in the right families, each a complete weapon', () => {
  const primaries = BASES.filter((b) => b.slot === 'primary');
  const of = (classId, family) => primaries.filter((b) => b.classId === classId && b.family === family);
  for (const classId of CLASS_IDS) {
    assert.equal(CLASSES[classId].families.length, 3, `${classId}: three families`);
    for (const family of CLASSES[classId].families) assert.equal(of(classId, family).length, 2, `two bases of ${family}`);
  }

  const shortbows = of('fletcher', 'shortbow');
  assert.equal(shortbows.length, 2);
  for (const b of shortbows) assert.deepEqual([b.weapon.mode, b.weapon.path], ['auto', 'straight']);
  for (const { weapon: w } of of('fletcher', 'longbow')) {
    assert.equal(w.mode, 'charge');
    assert.ok(w.chargeTime > 0 && w.chargeMult > 1);
  }
  for (const { weapon: w } of of('fletcher', 'crossbow')) {
    assert.deepEqual([w.mode, w.burstCount], ['burst', 3]);
    assert.ok(w.burstGap > 0);
  }

  const handaxes = of('reaver', 'handaxe');
  const greataxes = of('reaver', 'greataxe');
  assert.equal(handaxes.length, 2);
  assert.equal(greataxes.length, 2);
  for (const b of handaxes) assert.deepEqual([b.weapon.mode, b.weapon.path, b.weapon.pierce], ['auto', 'arc', 1]);
  for (const b of greataxes) {
    assert.deepEqual([b.weapon.mode, b.weapon.path, b.weapon.pierce], ['auto', 'arc', 3]);
    for (const hand of handaxes) {
      assert.ok(b.weapon.interval > hand.weapon.interval, 'great axes are slower than hand axes');
      assert.ok(b.weapon.size > hand.weapon.size, 'and bigger');
      assert.ok(b.weapon.damage > hand.weapon.damage, 'and hit harder');
    }
  }

  for (const { weapon: w } of of('reaver', 'hammer')) {
    assert.deepEqual([w.mode, w.path], ['auto', 'lob']);
    assert.ok(w.blastRadius > 0 && weaponReach(w) >= 380 && weaponReach(w) < 600, `${w.id}: lobbed ${weaponReach(w)} px, and bursts on landing`);
  }

  const hexer = (family) => of('hexer', family).map((b) => b.weapon);
  for (const family of CLASSES.hexer.families) assert.equal(hexer(family).length, 2, `two bases of ${family}`);
  for (const w of [...hexer('wand'), ...hexer('staff')]) assert.ok(w.blastRadius > 0 && w.path === 'straight', `${w.id}: a bolt that splashes`);
  for (const w of hexer('wand')) for (const s of hexer('staff')) assert.ok(s.interval > 2 * w.interval && s.blastRadius > 2 * w.blastRadius, 'staves are slow and wide');
  for (const w of hexer('censer')) {
    const reach = w.speed * w.life;
    assert.ok(w.grow > 0 && w.pierce >= 12 && reach < 350, `${w.id}: a short cone that hits everybody in it`);
  }

  const warden = (family) => of('warden', family).map((b) => b.weapon);
  for (const family of CLASSES.warden.families) assert.equal(warden(family).length, 2, `two bases of ${family}`);
  for (const w of warden('javelin')) assert.ok(w.path === 'straight' && w.pierce >= 2 && w.speed * w.life >= 700, `${w.id}: straight, long and piercing`);
  for (const w of warden('dart')) assert.deepEqual([w.count, w.path], [3, 'straight'], `${w.id}: three at once`);
  for (const w of primaries.map((b) => b.weapon)) assert.equal(w.pull > 0, warden('harpoon').includes(w), `${w.id}: harpoons pull, and nothing else does`);

  for (const base of primaries) {
    const w = base.weapon;
    assert.deepEqual(Object.keys(w).sort(), [...WEAPON_FIELDS].sort(), `${base.id} fills every WeaponSpec field`);
    assert.equal(w.id, base.id);
    assert.equal(w.element !== null, base.classId === 'hexer', `${base.id}: elements come from bonuses, but for the Hexer's`);
    assert.equal(w.elementPower > 0, w.element !== null);
    for (const field of WEAPON_FIELDS) {
      if (['id', 'mode', 'path', 'element'].includes(field)) continue;
      assert.ok(Number.isFinite(w[field]) && w[field] >= 0, `${base.id}.${field} is a number`);
    }
    assert.equal(w.gravity > 0, w.path !== 'straight', `${base.id}: only thrown weapons fall`);
    assert.ok(w.damage >= 10, `${base.id}: one hit kills a level-1 common enemy`);
  }
});

test('bases: bows and crossbows carry the Fletcher\'s edge in critical hits', () => {
  for (const base of BASES.filter((b) => b.slot === 'primary')) {
    const expected = base.classId === 'fletcher' ? [{ stat: 'critChance', op: 'add', value: 0.05 }] : [];
    assert.deepEqual(base.mods, expected, `${base.id}: what holding it changes besides the weapon itself`);
  }
});

test('bases: every primary is balanced around the shortbow\'s damage per second', () => {
  const reference = weaponDps(BASE_BY_ID.shortbow.weapon);
  assert.ok(Math.abs(reference - 10 / 0.22) < 1e-9);
  for (const base of BASES.filter((b) => b.slot === 'primary')) {
    const ratio = weaponDps(base.weapon) / reference;
    assert.ok(ratio >= 0.8 && ratio <= 1.2, `${base.id} deals ${(ratio * 100).toFixed(0)}% of the shortbow's damage per second`);
  }
});

test('bases: eight heavies, two of each kind', () => {
  const heavies = BASES.filter((b) => b.slot === 'heavy');
  assert.deepEqual(heavies.map((b) => b.heavy.kind).sort(), ['bolt', 'bolt', 'cone', 'cone', 'lob', 'lob', 'placed', 'placed']);
  const byKind = Object.fromEntries(['firepot', 'ballistabolt', 'thunderhorn', 'powderkeg'].map((id) => [BASE_BY_ID[id].heavy.kind, BASE_BY_ID[id].heavy]));
  for (const base of heavies) {
    const h = base.heavy;
    assert.deepEqual(Object.keys(h).sort(), [...HEAVY_FIELDS].sort(), `${base.id} fills every HeavySpec field`);
    assert.equal(h.id, base.id);
    assert.ok(h.damage > 10 && h.charges >= 1 && h.cooldown > 0, `${base.id} is a big attack with charges`);
  }
  assert.ok(byKind.lob.pool && byKind.lob.pool.dps > 0 && byKind.lob.pool.duration > 0, 'the firepot leaves a pool');
  assert.equal(byKind.lob.element, ELEMENT.FIRE);
  assert.ok(byKind.cone.stun > 0, 'the horn stuns');
  assert.ok(byKind.placed.fuse > 0, 'the keg is placed and goes off after a fuse');
  for (const other of [byKind.lob, byKind.bolt, byKind.cone]) {
    assert.ok(byKind.placed.damage > other.damage, 'the keg is the big blast');
  }
  assert.ok(byKind.placed.blastRadius > byKind.lob.blastRadius);
  for (const kind of ['bolt', 'cone', 'placed']) assert.equal(byKind[kind].pool, null);
  for (const [id, element] of [['jarofjanuary', ELEMENT.FROST], ['lightningrod', ELEMENT.STORM], ['smithsbellows', ELEMENT.FIRE], ['beehive', null]]) {
    assert.equal(BASE_BY_ID[id].heavy.element, element, `${id}: the second of its kind does something else`);
  }
  // a second heavy is no better than the first: over all its charges, against one target
  const worth = (h) => h.charges * (h.damage + (h.pool ? h.pool.dps * h.pool.duration : 0));
  for (const kind of Object.keys(byKind)) {
    const [first, second] = heavies.filter((b) => b.heavy.kind === kind).map((b) => worth(b.heavy));
    assert.ok(second < first * 2.6 && second > first * 0.6, `${kind}: ${second} against ${first}`);
  }
});

test('bases: boots carry the six ground moves and cloaks the six air moves', () => {
  const setOf = (slot, stat) => BASES.filter((b) => b.slot === slot)
    .map((b) => b.mods.find((m) => m.stat === stat && m.op === 'set')?.value).filter(Boolean).sort();
  assert.deepEqual(setOf('boots', 'groundMove'), ['blink', 'dash', 'slam', 'slide', 'sprint', 'stomp']);
  assert.deepEqual(setOf('cloak', 'airMove'), ['airDash', 'dive', 'glide', 'hover', 'updraft']);
  const jumpers = BASES.filter((b) => b.slot === 'cloak' && b.mods.some((m) => m.stat === 'airJumps' && m.op === 'add' && m.value === 1));
  assert.equal(jumpers.length, 1, 'one cloak is a double jump: +1 air jump');
  for (const boots of BASES.filter((b) => b.slot === 'boots')) {
    assert.equal(count(boots.mods, (m) => m.stat === 'groundMove'), 1, `${boots.id} carries one ground move`);
  }
});

test('bases: each trinket has exactly one passive', () => {
  const trinkets = BASES.filter((b) => b.slot === 'trinket');
  for (const base of trinkets) assert.equal(base.mods.length, 1, `${base.id} has one passive`);
  const stats = trinkets.map((b) => b.mods[0].stat);
  assert.equal(new Set(stats).size, 12, 'twelve different passives');
  for (const wanted of ['perks.nthShotBlast', 'healOnKill', 'thorns', 'goldFind']) {
    assert.ok(stats.includes(wanted), `a trinket gives ${wanted}`);
  }
});

// ---------------------------------------------------------------------------------------------- bonuses

test('bonuses: 40 of them, eight in each of the plan\'s five groups', () => {
  assert.equal(AFFIXES.length, 40);
  assert.equal(new Set(AFFIXES.map((a) => a.id)).size, 40);
  assert.deepEqual([...AFFIX_GROUPS], ['offense', 'element', 'defense', 'utility', 'conditional']);
  for (const group of AFFIX_GROUPS) assert.equal(count(AFFIXES, (a) => a.group === group), 8, `eight ${group} bonuses`);
  for (const affix of AFFIXES) assert.equal(AFFIX_BY_ID[affix.id], affix);
});

test('bonuses: each has slots, a level-1 range, name fragments and an effect', () => {
  const fragments = new Set();
  for (const affix of AFFIXES) {
    assert.ok(affix.slots.length > 0, `${affix.id} can appear somewhere`);
    for (const slot of affix.slots) assert.ok(ITEM_SLOTS.includes(slot), `${affix.id}: ${slot} is an item slot`);
    assert.equal(new Set(affix.slots).size, affix.slots.length);
    assert.ok(Number.isFinite(affix.min) && Number.isFinite(affix.max) && affix.min > 0 && affix.min <= affix.max, `${affix.id} has a range`);
    assert.ok(['item', 'pct', 'step', 'fixed'].includes(affix.scale), `${affix.id}: known scaling`);
    assert.ok(affix.step > 0, `${affix.id} rounds to a step`);
    assert.ok(affix.weight > 0);
    assert.ok(/^[A-Z][A-Za-z-]+$/.test(affix.prefix), `${affix.id}: the prefix is one word`);
    assert.ok(/^of [A-Z]/.test(affix.suffix), `${affix.id}: the suffix reads "of ..."`);
    fragments.add(affix.prefix).add(affix.suffix);
    assertMods(affix.mods, affix.id);
    assert.ok(affix.mods.length > 0);
    if (affix.heavyMods) assertMods(affix.heavyMods, `${affix.id} on a heavy`);
    assert.equal(Boolean(affix.heavyMods), affix.slots.includes('heavy') && affix.mods.some((m) => m.stat.startsWith('primary.') || m.stat === 'attackSpeed'),
      `${affix.id}: a weapon bonus on a heavy changes the heavy, not the primary`);
  }
  assert.equal(fragments.size, 80, 'no two bonuses share a name fragment');
});

test('bonuses: the plan\'s examples are all there', () => {
  const ids = AFFIXES.map((a) => a.id);
  for (const id of ['damage', 'attackSpeed', 'critChance', 'extraProjectile', 'pierce',
    'fire', 'frost', 'storm', 'blight', 'radiant',
    'maxHealth', 'damageReduction', 'healOnKill', 'thorns', 'dodgeCooldown',
    'moveSpeed', 'pickupRadius', 'goldFind', 'xpGain', 'heavyCharge',
    'dmgVsSpawner', 'dmgVsElite', 'dmgAirborne', 'dmgFullHealth', 'dmgHighFervor',
    'ricochet', 'jumpHeight', 'elementPower', 'elementLast', 'chill']) {
    assert.ok(ids.includes(id), `${id} exists`);
  }
});

test('bonuses: element bonuses set the primary\'s element and its power', () => {
  const elements = AFFIXES.filter((a) => a.group === 'element' && a.slots.includes('primary'));
  assert.deepEqual(elements.map((a) => a.id).sort(), Object.values(ELEMENT).sort());
  for (const affix of elements) {
    assert.deepEqual(affix.slots, ['primary']);
    assert.deepEqual(affix.mods, [
      { stat: 'primary.element', op: 'set', value: affix.id },
      { stat: 'primary.elementPower', op: 'set' },
    ]);
    assert.ok(affix.min <= 1 && affix.max >= 1, `${affix.id}: 1 is the baseline power`);
  }
});

test('bonuses: every slot has enough different bonuses for an epic', () => {
  for (const slot of ITEM_SLOTS) {
    const pool = AFFIXES.filter((a) => a.slots.includes(slot));
    const distinct = count(pool, (a) => a.group !== 'element') + (pool.some((a) => a.group === 'element') ? 1 : 0);
    assert.ok(distinct >= 4, `${slot} has ${distinct} bonuses to draw three from`);
  }
});

// ---------------------------------------------------------------------------------------------- talents

test('talents: every playable class has three branches of five with the plan\'s themes', () => {
  assert.deepEqual(TALENT_TREES.fletcher.map((b) => b.id), ['volley', 'deadeye', 'skirmisher']);
  assert.deepEqual(TALENT_TREES.reaver.map((b) => b.id), ['butcher', 'berserk', 'juggernaut']);
  assert.deepEqual(TALENT_TREES.fletcher.map((b) => b.name), ['Volley', 'Deadeye', 'Skirmisher']);
  assert.deepEqual(TALENT_TREES.reaver.map((b) => b.name), ['Butcher', 'Berserk', 'Juggernaut']);
  assert.deepEqual(TALENT_TREES.hexer.map((b) => b.id), ['pyre', 'tempest', 'ruin']);
  assert.deepEqual(TALENT_TREES.hexer.map((b) => b.name), ['Pyre', 'Tempest', 'Ruin']);
  assert.deepEqual(TALENT_TREES.warden.map((b) => b.id), ['phalanx', 'lancer', 'banneret']);
  assert.deepEqual(TALENT_TREES.warden.map((b) => b.name), ['Phalanx', 'Lancer', 'Banneret']);
  const names = new Set();
  let total = 0;
  for (const classId of CLASS_IDS) {
    for (const branch of TALENT_TREES[classId]) {
      assert.ok(branch.theme.length > 5, `${branch.id} says what it is about`);
      assert.equal(branch.talents.length, 5);
      branch.talents.forEach((talent, index) => {
        total += 1;
        names.add(talent.name);
        assert.equal(talent.maxRank, index < 4 ? 3 : 1, `${talent.id}: three ranks, or one for the capstone`);
        assert.ok(talent.name.length > 2 && talent.flavor.length > 10);
        assert.ok(sentences(talent.flavor) >= 1 && sentences(talent.flavor) <= 2, `${talent.id}: one or two short sentences`);
        assertMods(talent.mods, talent.id);
        assert.ok(talent.mods.length > 0);
        for (const mod of talent.mods) assert.ok(mod.value !== undefined, `${talent.id}: a value per rank`);
        const entry = TALENT_BY_ID[talent.id];
        assert.equal(entry.talent, talent);
        assert.equal(entry.classId, classId);
        assert.equal(entry.branch, branch.id);
        assert.equal(entry.index, index);
        assert.equal(entry.requires, index === 0 ? null : branch.talents[index - 1].id, `${talent.id} needs the talent before it`);
      });
      const cost = branch.talents.reduce((sum, t) => sum + t.maxRank, 0);
      assert.equal(cost, 13, 'a full branch costs 13 points');
    }
  }
  assert.equal(total, 15 * CLASS_IDS.length);
  assert.equal(Object.keys(TALENT_BY_ID).length, total, 'talent ids are unique');
  assert.equal(names.size, total, 'talent names are unique');
});

test('talents: the capstones change how the class plays', () => {
  const capstone = (classId, branchId) => TALENT_TREES[classId].find((b) => b.id === branchId).talents[4];
  const perk = (talent, key) => talent.mods.find((m) => m.stat === `perks.${key}`)?.value;

  assert.equal(perk(capstone('fletcher', 'volley'), 'splitOnHit'), 2);
  const deadeye = capstone('fletcher', 'deadeye');
  assert.equal(perk(deadeye, 'critPierce'), true);
  const critBonus = deadeye.mods.find((m) => m.stat === 'critMult');
  assert.ok(critBonus && critBonus.op === 'add' && critBonus.value > 0, 'Deadeye also raises critical damage');
  assert.equal(perk(capstone('fletcher', 'skirmisher'), 'dodgeBurst'), 8);

  assert.equal(perk(capstone('reaver', 'butcher'), 'returning'), true);
  assert.deepEqual(perk(capstone('reaver', 'berserk'), 'lowHealthFrenzy'), { below: 0.35, haste: 0.6, healPct: 0.03 });
  assert.equal(perk(capstone('reaver', 'juggernaut'), 'shockwave'), true);

  assert.ok(perk(capstone('hexer', 'pyre'), 'killBlast').radius > 0);
  assert.ok(perk(capstone('hexer', 'tempest'), 'thunderclap').stun > 0);
  assert.equal(perk(capstone('hexer', 'ruin'), 'seeking'), true);
  assert.equal(perk(capstone('warden', 'phalanx'), 'shieldWall'), true);
  assert.ok(perk(capstone('warden', 'lancer'), 'pierceGrowth') > 0);
  assert.ok(perk(capstone('warden', 'banneret'), 'rally').healPct > 0);

  for (const classId of CLASS_IDS) {
    for (const branch of TALENT_TREES[classId]) {
      for (const talent of branch.talents.slice(0, 4)) {
        assert.ok(talent.mods.every((m) => m.op !== 'perk'), `${talent.id}: only capstones grant perks`);
      }
    }
  }
});

test('talents: the Juggernaut\'s first talent strengthens the slam as well as the shove', () => {
  const [first] = TALENT_TREES.reaver.find((b) => b.id === 'juggernaut').talents;
  assert.equal(first.id, 'elbowsOut');
  const slam = first.mods.find((m) => m.stat === 'slamPower');
  assert.ok(slam && slam.op === 'add' && slam.value > 0 && slam.value <= 0.25, 'slam and shockwave damage, a share per rank');
  assert.ok(first.mods.some((m) => m.stat === 'shoveDamage') && first.mods.some((m) => m.stat === 'shoveKnockback'));
  const others = Object.values(TALENT_BY_ID).filter(({ talent }) => talent !== first && talent.mods.some((m) => m.stat === 'slamPower'));
  assert.deepEqual(others, [], 'nothing else touches the slam');
});

test('data tables are frozen, so no caller can change them by accident', () => {
  assert.ok(Object.isFrozen(CLASSES.fletcher.growth));
  assert.ok(Object.isFrozen(BASE_BY_ID.shortbow.weapon));
  assert.ok(Object.isFrozen(AFFIX_BY_ID.damage.mods[0]));
  assert.ok(Object.isFrozen(TALENT_TREES.reaver[0].talents[4].mods[0]));
  assert.throws(() => { BASE_BY_ID.shortbow.weapon.damage = 99; }, TypeError);
});
