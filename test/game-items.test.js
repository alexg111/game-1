// The item generator: rarity odds, bonus rules, class bias, names, descriptions, power and sale value.
import test from 'node:test';
import assert from 'node:assert/strict';
import { RARITY } from '../src/shared/contracts.js';
import { createRng } from '../src/shared/rng.js';
import { BASES, BASE_BY_ID, ITEM_SLOTS, SLOT_NAMES } from '../src/data/items.js';
import { AFFIXES, AFFIX_BY_ID } from '../src/data/affixes.js';
import { LEGENDARIES, LEGENDARY_BY_ID } from '../src/data/legendaries.js';
import { TALENT_BY_ID } from '../src/data/talents.js';
import { affixRange, describeMod } from '../src/game/modifiers.js';
import { SELL_BASE } from '../src/game/pacing.js';
import {
  AFFIX_COUNT, RARITY_NAMES, RARITY_ODDS, describeItem, generateItem, itemPower, rollRarity, sellValue,
} from '../src/game/items.js';

/** `n` items from one seeded stream. */
function generateMany(n, seed, options = {}) {
  const rng = createRng(seed);
  const items = [];
  for (let i = 0; i < n; i++) items.push(generateItem({ ilvl: 1 + (i % 30), classId: i % 2 ? 'fletcher' : 'reaver', rng, ...options }));
  return items;
}
const share = (items, fn) => items.filter(fn).length / items.length;

test('items: 10,000 generated drops match the rarity table within 1 percentage point', () => {
  assert.deepEqual([...RARITY_ODDS], [0.55, 0.28, 0.12, 0.045, 0.005], 'the plan\'s baseline odds');
  assert.ok(Math.abs(RARITY_ODDS.reduce((a, b) => a + b, 0) - 1) < 1e-12);
  const items = generateMany(10000, 20261225);
  const expected = RARITY_ODDS;
  expected.forEach((want, rarity) => {
    const got = share(items, (item) => item.rarity === rarity);
    assert.ok(Math.abs(got - want) <= 0.01, `${RARITY[rarity]}: ${(got * 100).toFixed(2)}% against ${(want * 100).toFixed(1)}%`);
  });
});

test('items: the rarity odds hold for other seeds and larger samples too', () => {
  const expected = RARITY_ODDS;
  for (const seed of [1, 2, 3]) {
    const rng = createRng(seed);
    const counts = [0, 0, 0, 0, 0];
    const n = 100000;
    for (let i = 0; i < n; i++) counts[rollRarity(rng)] += 1;
    expected.forEach((want, rarity) => {
      assert.ok(Math.abs(counts[rarity] / n - want) <= (rarity === 4 ? 0.001 : 0.005), `seed ${seed}, ${RARITY[rarity]}: ${counts[rarity] / n}`);
    });
  }
});

test('items: a rarity floor lifts the odds without making anything rarer', () => {
  const rng = createRng(5);
  const counts = [0, 0, 0, 0, 0];
  for (let i = 0; i < 20000; i++) counts[rollRarity(rng, 2)] += 1;
  assert.equal(counts[0] + counts[1], 0);
  assert.ok(Math.abs(counts[2] / 20000 - 0.95) < 0.01, 'what would have been common or fine is rare');
  assert.ok(Math.abs(counts[3] / 20000 - 0.045) < 0.01);
  assert.ok(counts[4] > 50 && counts[4] < 150, 'and a legendary is as rare as ever');
  assert.equal(rollRarity(createRng(1), 4), 4);
});

test('items: an item has the shape the contract describes', () => {
  for (const item of generateMany(2000, 11)) {
    const base = BASE_BY_ID[item.base];
    assert.ok(base, 'the base exists');
    assert.deepEqual(Object.keys(item).sort(), ['affixes', 'base', 'classId', 'ilvl', 'legendary', 'name', 'rarity', 'slot', 'uid']);
    assert.equal(typeof item.uid, 'string');
    assert.ok(item.uid.length > 0);
    assert.equal(item.slot, base.slot);
    assert.ok(ITEM_SLOTS.includes(item.slot));
    assert.equal(item.classId, base.classId);
    assert.ok(item.classId === null || item.slot === 'primary');
    assert.ok(Number.isInteger(item.rarity) && item.rarity >= 0 && item.rarity <= 4);
    assert.ok(Number.isInteger(item.ilvl) && item.ilvl >= 1 && item.ilvl <= 30);
    assert.equal(item.legendary !== null, item.rarity === 4, 'a legendary has a power, and nothing else does');
    if (item.legendary) assert.equal(LEGENDARY_BY_ID[item.legendary].base, item.base);
    assert.ok(item.name.length > 0);
    assert.doesNotThrow(() => JSON.stringify(item));
    assert.deepEqual(JSON.parse(JSON.stringify(item)), item, 'an item is plain data');
  }
});

test('items: bonus count follows rarity, with no repeats and at most one element', () => {
  assert.deepEqual([...AFFIX_COUNT], [0, 1, 2, 3, 3]);
  const items = generateMany(6000, 12);
  for (const rarity of [0, 1, 2, 3]) assert.ok(items.some((item) => item.rarity === rarity), `saw a ${RARITY[rarity]} item`);
  for (const item of items) {
    assert.equal(item.affixes.length, AFFIX_COUNT[item.rarity], `${item.name}: a ${RARITY[item.rarity]} item`);
    const ids = item.affixes.map((a) => a.id);
    assert.equal(new Set(ids).size, ids.length, `${item.name}: no bonus twice`);
    assert.ok(ids.filter((id) => AFFIX_BY_ID[id].group === 'element').length <= 1, `${item.name}: one element at most`);
  }
});

test('items: bonuses respect their slot rules and roll inside their range', () => {
  const seen = new Set();
  for (const item of generateMany(20000, 13, { rarity: 3 })) {
    for (const { id, value } of item.affixes) {
      const affix = AFFIX_BY_ID[id];
      assert.ok(affix, `${id} is a known bonus`);
      assert.ok(affix.slots.includes(item.slot), `${id} may not appear on a ${item.slot}`);
      const range = affixRange(affix, item.ilvl);
      assert.ok(Number.isFinite(value) && value >= range.min - 1e-9 && value <= range.max + 1e-9,
        `${id} at level ${item.ilvl}: ${value} is within ${range.min} to ${range.max}`);
      seen.add(`${item.slot}:${id}`);
    }
  }
  for (const affix of AFFIXES) {
    for (const slot of affix.slots) assert.ok(seen.has(`${slot}:${affix.id}`), `${affix.id} does turn up on a ${slot}`);
  }
});

test('items: a weapon that bursts on what it hits is never told to bounce', () => {
  const rng = createRng(77);
  const bounces = (base) => Array.from({ length: 400 }, () => generateItem({ ilvl: 5, classId: 'reaver', rng, base, rarity: 3 })).filter((item) => item.affixes.some((a) => a.id === 'ricochet')).length;
  for (const base of ['tentmallet', 'anvilonastick', 'hazelwand', 'weathervane']) assert.equal(bounces(base), 0, base);
  for (const base of ['handaxe', 'boathook', 'chapelcenser']) assert.equal(bounces(base), 0, `${base}: there is nothing to bounce`);
  for (const base of ['shortbow', 'hatchets', 'kippersmoker', 'harpoon']) assert.ok(bounces(base) > 0, base);
});

test('items: what anybody can hold is never told to bounce off the ground, which is a matter of what it is', () => {
  const rng = createRng(78);
  for (const { id } of BASES.filter((b) => b.slot === 'primary' && b.classId === null)) {
    const items = Array.from({ length: 300 }, () => generateItem({ ilvl: 5, classId: 'reaver', rng, base: id, rarity: 3 }));
    assert.ok(items.every((item) => item.classId === null && !item.affixes.some((a) => a.id === 'ricochet')), id);
  }
});

test('items: a drink is never told to hit harder', () => {
  const rng = createRng(12);
  const bonuses = (base) => new Set(Array.from({ length: 200 }, () => generateItem({ ilvl: 5, classId: 'reaver', rng, base, rarity: 3 })).flatMap((item) => item.affixes.map((a) => a.id)));
  assert.equal(bonuses('medicinalbrandy').has('damage'), false);
  assert.equal(bonuses('churchpew').has('damage'), true);
});

test('items: boots and cloaks say which button their move is on', () => {
  for (const base of BASES.filter((b) => b.slot === 'boots' || b.slot === 'cloak')) {
    const lines = describeItem(generateItem({ ilvl: 1, classId: 'fletcher', rng: createRng(1), base: base.id, rarity: 0 })).lines;
    if (!['grasshoppercape', 'dandelioncape', 'motheatencloak', 'tarpaulin'].includes(base.id)) assert.match(lines[0], /^(Ground|Air) move: [a-z ]+\. .*(Dodge|Down|jump|Jump|Land)/, `${base.id}: ${lines[0]}`);
  }
});

test('items: bonus ranges scale with item level', () => {
  for (const affix of AFFIXES) {
    const low = affixRange(affix, 1);
    const mid = affixRange(affix, 16);
    const high = affixRange(affix, 30);
    assert.ok(Math.abs(low.min - affix.min) < 1e-9 && Math.abs(low.max - affix.max) < 1e-9, `${affix.id}: level 1 is the table's range`);
    assert.ok(low.min <= low.max && high.min <= high.max);
    if (affix.scale === 'fixed') {
      assert.deepEqual(high, low, `${affix.id} never changes`);
    } else {
      assert.ok(high.min > low.min && high.max > low.max, `${affix.id} is worth more at level 30`);
      assert.ok(mid.min >= low.min && mid.max <= high.max);
    }
  }
  assert.deepEqual(AFFIXES.filter((a) => a.scale === 'fixed').map((a) => a.id), ['extraProjectile', 'pierce', 'ricochet', 'heavyCharge'], 'only those that are so many more stay as they are');
  // Flat numbers keep pace with weapons; percentages grow gently and never run away.
  assert.ok(Math.abs(affixRange(AFFIX_BY_ID.maxHealth, 30).max / AFFIX_BY_ID.maxHealth.max - Math.pow(1.08, 29)) < 0.05);
  assert.ok(affixRange(AFFIX_BY_ID.damage, 30).max < 0.36);
  assert.ok(affixRange(AFFIX_BY_ID.critChance, 30).max < 0.12);
});

test('items: of eight primaries five are for the class asked for, one is for anybody, and two are another class\'s', () => {
  const near = (list, wanted, most, fn, what) => assert.ok(Math.abs(share(list, fn) - wanted) < most, `${(share(list, fn) * 100).toFixed(1)}% of primaries are ${what}`);
  for (const classId of ['fletcher', 'reaver', 'hexer', 'warden']) {
    const rng = createRng(classId === 'fletcher' ? 21 : 22);
    const primaries = [];
    for (let i = 0; i < 4000; i++) primaries.push(generateItem({ ilvl: 5, classId, rng, slot: 'primary' }));
    near(primaries, 5 / 8, 0.03, (item) => item.classId === classId, `for the ${classId}`);
    near(primaries, 1 / 8, 0.02, (item) => item.classId === null, 'for anybody');
    for (const item of primaries) assert.equal(item.slot, 'primary');
    const bases = new Set(primaries.map((item) => item.base));
    assert.equal(bases.size, BASES.filter((base) => base.slot === 'primary').length, 'every primary base turns up');
  }
  // The same holds for primaries among ordinary mixed drops.
  const drops = [];
  const rng = createRng(23);
  for (let i = 0; i < 20000; i++) drops.push(generateItem({ ilvl: 5, classId: 'reaver', rng }));
  const primaries = drops.filter((item) => item.slot === 'primary');
  assert.ok(primaries.length > 2000);
  near(primaries, 5 / 8, 0.03, (item) => item.classId === 'reaver', 'for the reaver');
  near(primaries, 1 / 8, 0.02, (item) => item.classId === null, 'for anybody');
});

test('items: mixed drops cover every slot and every base', () => {
  const items = generateMany(10000, 14);
  for (const slot of ITEM_SLOTS) {
    const part = share(items, (item) => item.slot === slot);
    assert.ok(part > 0.05 && part < 0.35, `${slot}: ${(part * 100).toFixed(1)}% of drops`);
  }
  const bases = new Set(items.map((item) => item.base));
  for (const base of BASES) assert.ok(bases.has(base.id), `${base.id} drops`);
});

test('items: slot, rarity and base can be asked for', () => {
  const rng = createRng(31);
  for (const slot of ITEM_SLOTS) {
    for (let i = 0; i < 20; i++) assert.equal(generateItem({ ilvl: 3, classId: 'fletcher', rng, slot }).slot, slot);
  }
  assert.equal(generateItem({ ilvl: 3, classId: 'fletcher', rng, slot: 'trinket1' }).slot, 'trinket');
  assert.equal(generateItem({ ilvl: 3, classId: 'fletcher', rng, slot: 'trinket2' }).slot, 'trinket');
  for (const rarity of [0, 1, 2, 3]) {
    for (let i = 0; i < 20; i++) assert.equal(generateItem({ ilvl: 3, classId: 'fletcher', rng, rarity }).rarity, rarity);
  }
  for (const slot of ITEM_SLOTS) for (let i = 0; i < 20; i++) assert.deepEqual([generateItem({ ilvl: 3, classId: 'warden', rng, slot, rarity: 4 })].map((item) => [item.rarity, item.slot])[0], [4, slot], 'a legendary of every kind');
  for (const base of BASES) {
    const item = generateItem({ ilvl: 9, classId: 'fletcher', rng, base: base.id, rarity: 3 });
    assert.equal(item.base, base.id);
    assert.equal(item.ilvl, 9);
    assert.equal(item.affixes.length, 3);
  }
  assert.equal(generateItem({ ilvl: 2, classId: 'fletcher', rng, uid: 'chosen' }).uid, 'chosen');
  assert.throws(() => generateItem({ ilvl: 1, classId: 'fletcher', rng, base: 'excalibur' }), RangeError);
  assert.throws(() => generateItem({ ilvl: 1, classId: 'fletcher', rng, slot: 'pocket' }), RangeError);
});

test('items: item level is a whole number from 1 to 30', () => {
  const rng = createRng(32);
  assert.equal(generateItem({ ilvl: 0, classId: 'fletcher', rng }).ilvl, 1);
  assert.equal(generateItem({ ilvl: -5, classId: 'fletcher', rng }).ilvl, 1);
  assert.equal(generateItem({ ilvl: 99, classId: 'fletcher', rng }).ilvl, 30);
  assert.equal(generateItem({ ilvl: 7.6, classId: 'fletcher', rng }).ilvl, 8);
  assert.equal(generateItem({ ilvl: NaN, classId: 'fletcher', rng }).ilvl, 1);
});

test('items: generation is deterministic from the seed', () => {
  assert.deepEqual(generateMany(300, 99), generateMany(300, 99));
  assert.notDeepEqual(generateMany(300, 99), generateMany(300, 100));
  const again = createRng(7);
  const first = generateItem({ ilvl: 4, classId: 'reaver', rng: again });
  assert.deepEqual(generateItem({ ilvl: 4, classId: 'reaver', rng: createRng(7) }), first);
});

test('items: names combine the base with bonus fragments', () => {
  const items = generateMany(4000, 15);
  let prefixed = 0;
  let suffixed = 0;
  for (const item of items) {
    const base = BASE_BY_ID[item.base];
    const [first, second] = item.affixes.map((a) => AFFIX_BY_ID[a.id]);
    if (item.rarity === 0) {
      assert.equal(item.name, base.name, 'a common item is just its base');
    } else if (item.rarity === 1) {
      const options = [`${first.prefix} ${base.name}`, `${base.name} ${first.suffix}`];
      assert.ok(options.includes(item.name), `${item.name} is one of ${options.join(' / ')}`);
      if (item.name === options[0]) prefixed += 1; else suffixed += 1;
    } else if (item.rarity === 4) {
      assert.equal(item.name, LEGENDARY_BY_ID[item.legendary].name, 'a legendary has a name of its own');
    } else {
      assert.equal(item.name, `${first.prefix} ${base.name} ${second.suffix}`);
    }
    assert.ok(item.name.length <= 60, `${item.name} fits on a card`);
  }
  assert.ok(prefixed > 200 && suffixed > 200, 'fine items use either fragment');
  const named = generateItem({ ilvl: 1, classId: 'fletcher', rng: createRng(1), base: 'shortbow', rarity: 0 });
  assert.equal(named.name, 'Shortbow');
});

test('items: descriptions are plain, complete and in the item\'s own words', () => {
  const shortbow = generateItem({ ilvl: 1, classId: 'fletcher', rng: createRng(3), base: 'shortbow', rarity: 0 });
  const plain = describeItem(shortbow);
  assert.deepEqual(Object.keys(plain).sort(), ['flavor', 'lines', 'name', 'power', 'rarityName', 'slotName', 'style']);
  assert.equal(plain.style, BASE_BY_ID.shortbow.style);
  assert.equal(plain.power, null);
  assert.equal(plain.name, 'Shortbow');
  assert.equal(plain.rarityName, 'Common');
  assert.equal(plain.slotName, 'Primary');
  assert.equal(plain.flavor, BASE_BY_ID.shortbow.flavor);
  assert.ok(plain.lines.some((line) => /\b40 damage\b/.test(line)), plain.lines.join(' | '));
  assert.deepEqual([...RARITY_NAMES], ['Common', 'Fine', 'Rare', 'Epic', 'Legendary']);

  for (const item of generateMany(3000, 16)) {
    const text = describeItem(item);
    assert.equal(text.name, item.name);
    assert.equal(text.rarityName, RARITY_NAMES[item.rarity]);
    assert.equal(text.slotName, SLOT_NAMES[item.slot]);
    assert.equal(text.flavor, (LEGENDARY_BY_ID[item.legendary] || BASE_BY_ID[item.base]).flavor);
    const unique = item.affixes.filter((a) => AFFIX_BY_ID[a.id].unique).length; // these are with what a legendary does
    assert.equal(text.power !== null, item.rarity === 4 || unique > 0);
    assert.ok(text.lines.length >= 1 + item.affixes.length - unique, `${item.name}: a line for the base and one for each bonus`);
    for (const line of text.lines) {
      assert.equal(typeof line, 'string');
      assert.ok(line.length > 3 && line.length <= 80, `"${line}" is a short plain line`);
      assert.ok(!/undefined|NaN|null|Infinity|\[object/.test(line), `"${line}" has no holes in it`);
    }
  }
  // Level shows: the same base reads stronger at a higher item level.
  const strong = describeItem(generateItem({ ilvl: 30, classId: 'fletcher', rng: createRng(3), base: 'shortbow', rarity: 0 }));
  assert.ok(strong.lines.some((line) => /\b373 damage\b/.test(line)), strong.lines.join(' | '));
  // A bonus is spelled out with its number.
  const keen = { ...shortbow, rarity: 1, affixes: [{ id: 'damage', value: 0.1 }] };
  assert.ok(describeItem(keen).lines.includes('+10% damage'), describeItem(keen).lines.join(' | '));
  const fiery = { ...shortbow, rarity: 1, affixes: [{ id: 'fire', value: 1.1 }] };
  assert.ok(describeItem(fiery).lines.some((line) => /fire/i.test(line)));
  const lines = (base) => describeItem(generateItem({ ilvl: 1, classId: 'warden', rng: createRng(3), base, rarity: 0 })).lines;
  assert.ok(lines('coathanger').includes('Throw it again as soon as it is back'), lines('coathanger').join(' | '));
  assert.ok(lines('dustbinlid').includes('Throw it again once it is back, 1.3 times a second at most'), lines('dustbinlid').join(' | '));
  assert.ok(lines('chapelcenser').includes('Comes down where you aim, 450 px away at most, past walls and shields'), lines('chapelcenser').join(' | '));
  assert.ok(lines('kippersmoker').includes('Leaves a line of ground burning for 3 s: 45% of the damage a second'), lines('kippersmoker').join(' | '));
  const potent = { ...shortbow, base: 'magpiering', slot: 'trinket', classId: null, rarity: 1, affixes: [{ id: 'elementPower', value: 0.2 }] };
  assert.ok(describeItem(potent).lines.includes('+20% element power'), describeItem(potent).lines.join(' | '));
});

test('items: describing something unknown does not throw', () => {
  for (const junk of [null, undefined, 42, {}, { base: 'nope', affixes: 'x' }, { base: 'shortbow', affixes: [{ id: 'nope', value: 1 }, null], ilvl: 'q', rarity: 9 }]) {
    const text = describeItem(junk);
    assert.equal(typeof text.name, 'string');
    assert.ok(Array.isArray(text.lines));
    assert.ok(Number.isFinite(itemPower(junk)));
    assert.ok(Number.isFinite(sellValue(junk)));
  }
});

test('items: power sorts better items higher', () => {
  const make = (over) => ({ ...generateItem({ ilvl: 10, classId: 'fletcher', rng: createRng(4), base: 'shortbow', rarity: 0 }), ...over });
  const common = make({});
  assert.ok(Number.isFinite(itemPower(common)) && itemPower(common) > 0);
  assert.ok(itemPower(make({ ilvl: 11 })) > itemPower(common), 'a level higher is better');
  const range = affixRange(AFFIX_BY_ID.damage, 10);
  const weak = make({ rarity: 1, affixes: [{ id: 'damage', value: range.min }] });
  const good = make({ rarity: 1, affixes: [{ id: 'damage', value: range.max }] });
  assert.ok(itemPower(weak) > itemPower(common), 'a bonus is better than none');
  assert.ok(itemPower(good) > itemPower(weak), 'a better roll is better');
  const two = make({ rarity: 2, affixes: [{ id: 'damage', value: range.min }, { id: 'critChance', value: affixRange(AFFIX_BY_ID.critChance, 10).min }] });
  assert.ok(itemPower(two) > itemPower(good), 'two bonuses beat one');
  for (const item of generateMany(500, 17)) assert.ok(Number.isInteger(itemPower(item)) && itemPower(item) > 0);
});

test('items: sale value grows with level and rarity', () => {
  const make = (ilvl, rarity) => generateItem({ ilvl, classId: 'fletcher', rng: createRng(6), base: 'ringmail', rarity });
  for (const ilvl of [1, 10, 30]) {
    for (const rarity of [0, 1, 2]) {
      assert.ok(sellValue(make(ilvl, rarity + 1)) > sellValue(make(ilvl, rarity)), 'rarer sells for more');
    }
  }
  for (const rarity of [0, 1, 2, 3]) assert.ok(sellValue(make(30, rarity)) > sellValue(make(1, rarity)), 'higher level sells for more');
  for (const item of generateMany(500, 18)) assert.ok(Number.isInteger(sellValue(item)) && sellValue(item) >= 1);
  assert.equal(sellValue(make(1, 0)), SELL_BASE);
});

test('items: every modifier in the data tables can be put into plain words', () => {
  const hidden = new Set(['primary.spread|add', 'primary.grow|pct', 'primary.trail.radius|pct', 'heavy.elementPower|pct']); // details of the line next to them
  const check = (mod, value, where) => {
    const text = describeMod({ ...mod, value });
    if (hidden.has(`${mod.stat}|${mod.op}`)) return assert.equal(text, null, `${where}: ${mod.stat} is folded into its neighbour`);
    assert.equal(typeof text, 'string', `${where}: ${mod.stat} ${mod.op} has wording`);
    assert.ok(text.length > 3 && !/undefined|NaN|\[object/.test(text), `${where}: "${text}"`);
    return text;
  };
  for (const base of BASES) for (const mod of base.mods) check(mod, mod.value, base.id);
  for (const affix of AFFIXES) {
    for (const mod of [...affix.mods, ...(affix.heavyMods || [])]) check(mod, mod.value === undefined ? affix.max : mod.value, affix.id);
  }
  for (const { talent } of Object.values(TALENT_BY_ID)) for (const mod of talent.mods) check(mod, mod.value, talent.id);
  for (const entry of LEGENDARIES) for (const mod of entry.mods) check(mod, mod.value, entry.id);
  assert.equal(check({ stat: 'moveSpeed', op: 'pct' }, 0.05, 'example'), '+5% move speed');
  assert.equal(check({ stat: 'moveSpeed', op: 'pct' }, -0.05, 'example'), '-5% move speed');
  assert.equal(check({ stat: 'attackSpeed', op: 'pct' }, 0.123, 'example'), '+12.3% attack speed');
  assert.equal(check({ stat: 'maxHealth', op: 'add' }, 12, 'example'), '+12 max health');
  const count = { stat: 'primary.count', op: 'add', value: 1 };
  assert.equal(describeMod(count), '+1 projectile and 40% more damage per shot, or swings 40% harder');
  assert.deepEqual(['shortbow', 'handaxe'].map((id) => describeMod(count, BASE_BY_ID[id].weapon)), ['+1 projectile and 40% more damage per shot', 'Swings 40% harder']);
  assert.equal(describeMod({ stat: 'no.such.stat', op: 'add', value: 1 }), null);
});

// -------------------------------------------------------------------------------------------- legendaries

test('legendaries: forty-two of them, four of every kind, four primaries a class and two for anybody, each with a power and a name of its own', () => {
  assert.equal(LEGENDARIES.length, 42);
  const count = (list, key) => list.reduce((n, x) => ({ ...n, [key(x)]: (n[key(x)] || 0) + 1 }), {});
  const bases = LEGENDARIES.map((l) => BASE_BY_ID[l.base]);
  assert.ok(bases.every(Boolean));
  assert.deepEqual(count(bases, (b) => b.slot), { primary: 18, heavy: 4, helm: 4, armor: 4, boots: 4, cloak: 4, trinket: 4 });
  assert.deepEqual(count(bases.filter((b) => b.slot === 'primary'), (b) => b.classId || 'anybody'), { fletcher: 4, reaver: 4, hexer: 4, warden: 4, anybody: 2 });
  assert.equal(new Set(bases).size, 42, 'no base has two');
  const powers = LEGENDARIES.map((l) => describeMod(l.mods[0]));
  assert.equal(new Set(powers).size, 42, 'no two do the same');
  assert.equal(new Set([...LEGENDARIES, ...BASES].map((x) => x.name)).size, 42 + BASES.length);
  for (const [i, l] of LEGENDARIES.entries()) {
    assert.equal(LEGENDARY_BY_ID[l.id], l);
    assert.ok(/^[a-z]+$/.test(l.id) && !BASE_BY_ID[l.id], `${l.id}: a plain word, and not a base's`);
    assert.ok(l.flavor.length > 10 && l.flavor.length <= 90 && (l.flavor.match(/[.!?](\s|$)/g) || []).length <= 2, `${l.id}: one or two short sentences`);
    assert.ok(powers[i] && powers[i].length <= 110 && !/undefined|NaN|\[object/.test(powers[i]), `${l.id}: "${powers[i]}"`);
  }
  // the plan's five
  for (const [id, base] of [['stormcallersstring', 'shortbow'], ['cindercloak', 'grasshoppercape'], ['quarrymansboots', 'millstoneboots']]) assert.equal(LEGENDARY_BY_ID[id].base, base);
  assert.equal(LEGENDARY_BY_ID.stormcallersstring.mods[0].value.n, 5, 'every fifth arrow');
  assert.ok(LEGENDARY_BY_ID.lastloaf && LEGENDARY_BY_ID.misersknuckle);
});

test('legendaries: every one turns up, and primaries for the class being played as often as other primaries are', () => {
  const rng = createRng(404);
  const items = Array.from({ length: 6000 }, () => generateItem({ ilvl: 6, classId: 'hexer', rng, rarity: 4 }));
  assert.equal(new Set(items.map((i) => i.legendary)).size, 42);
  const primaries = items.filter((i) => i.slot === 'primary');
  assert.ok(Math.abs(share(primaries, (i) => i.classId === 'hexer') - 5 / 8) < 0.04);
  for (const item of items) {
    assert.equal(item.affixes.length, 3);
    const text = describeItem(item);
    assert.equal(text.name, LEGENDARY_BY_ID[item.legendary].name);
    assert.equal(text.rarityName, 'Legendary');
    assert.ok(text.power.startsWith(describeMod(LEGENDARY_BY_ID[item.legendary].mods[0]))); // (and then a unique bonus, if it has one)
  }
});

test('legendaries: worth more than an epic of the same rolls, and a base without one makes an epic', () => {
  const rng = createRng(405);
  const legend = generateItem({ ilvl: 8, classId: 'reaver', rng, base: 'greataxe', rarity: 4 });
  assert.equal(legend.legendary, 'revolvingdoor');
  const epic = { ...legend, rarity: 3, legendary: null };
  assert.ok(itemPower(legend) > itemPower(epic) * 1.05);
  assert.ok(sellValue(legend) > sellValue(epic) * 2);
  const plain = generateItem({ ilvl: 8, classId: 'reaver', rng, base: 'handaxe', rarity: 4 });
  assert.deepEqual([plain.rarity, plain.legendary], [3, null]);
});

test('items: names that happen to be object built-ins are not bases or bonuses', () => {
  for (const name of ['constructor', 'toString', '__proto__', 'hasOwnProperty', 'valueOf']) {
    const odd = { uid: 'o', base: name, slot: 'primary', classId: null, rarity: 1, ilvl: 5, affixes: [{ id: name, value: 1 }], legendary: null, name: 'Odd' };
    assert.deepEqual(describeItem(odd), { name: 'Odd', rarityName: 'Common', slotName: '', style: null, lines: [], power: null, flavor: '' });
    assert.equal(itemPower(odd), 0);
    assert.equal(sellValue(odd), 0);
    const bow = { ...odd, base: 'shortbow' };
    assert.deepEqual(describeItem(bow).lines, describeItem({ ...bow, affixes: [] }).lines, 'the odd bonus adds no line');
    assert.equal(itemPower(bow), itemPower({ ...bow, affixes: [] }));
    assert.throws(() => generateItem({ ilvl: 1, classId: 'fletcher', rng: createRng(1), base: name }), RangeError);
    assert.throws(() => generateItem({ ilvl: 1, classId: 'fletcher', rng: createRng(1), slot: name }), RangeError);
    assert.ok(generateItem({ ilvl: 1, classId: name, rng: createRng(1), slot: 'primary' }).classId, 'an odd class still gets a weapon');
  }
});
