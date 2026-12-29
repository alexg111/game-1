// The harder tiers in play: more elites, two modifiers on each, tougher enemies, and no more of them than before.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ELITE_MOD, ENEMY, FX } from '../src/shared/contracts.js';
import { bigHealthScale, enemyDamageScale, enemyHealthScale } from '../src/shared/scaling.js';
import { TUNING } from '../src/data/tuning.js';
import { ENEMIES } from '../src/data/enemies.js';
import { TIERS } from '../src/data/tiers.js';
import { hasMod } from '../src/sim/elites.js';
import { createRig, flatMission } from '../src/sim/testkit.js';
import { testHeroStats } from '../src/sim/session.js';

const GROUND = 600;
const L = TUNING.elite;
const MODS = Object.values(ELITE_MOD);
const zone = (over) => ({ x0: 0, x1: 3000, spawners: [], mix: { rusher: 60, shooter: 15, flyer: 10, burster: 7, brute: 8 }, tollSize: 10, ...over });
const calm = (over = {}) => ({ ...testHeroStats('fletcher'), critChance: 0, heavy: null, maxHealth: 1e6, ...over });
const both = (rig, type, dx, one, two, opts = {}) => rig.spawn(type, rig.h.x + dx, GROUND, { elite: one, elite2: two, ...opts });

/** Every enemy a crowd sent out by itself in `seconds`, and the most that were up at once. */
function census(tier, seconds) {
  const spawners = [{ x: 600, y: GROUND }, { x: 2400, y: GROUND }, { x: 2700, y: GROUND }];
  const mission = flatMission({ tier, zones: [zone({ x1: 100 }), zone({ x0: 100, spawners })], start: { x: 1500 }, end: { x: 3300 } });
  const rig = createRig({ mission, stats: { ...testHeroStats('fletcher'), maxHealth: 1e9 }, quiet: false });
  const seen = new Map();
  let most = 0;
  rig.run(seconds, () => {
    most = Math.max(most, rig.H.enemies.length);
    for (const e of rig.H.enemies) if (e.from !== 'pile' && e.from !== 'split') seen.set(e.id, { elite: e.elite, elite2: e.elite2, maxHp: e.maxHp, type: e.type });
    if (rig.ticks % 30 === 0) for (const e of [...rig.H.enemies]) rig.horde.hurt(e.id, 1e9, { cause: 'blast' });
    rig.place(1500);
    return null;
  });
  return { all: [...seen.values()], elites: [...seen.values()].filter((e) => e.elite), most };
}

test('tiers in play: more elites at each, with two different modifiers, and no larger a crowd', () => {
  const [one, two, three] = TIERS.map(({ tier }) => census(tier, 900));
  for (const [i, { all, elites, most }] of [one, two, three].entries()) {
    const want = L.chance * TIERS[i].elites;
    const share = elites.length / all.length;
    assert.ok(share > want * 0.6 && share < want * 1.6, `tier ${i + 1}: ${elites.length} of ${all.length}, where ${(want * all.length).toFixed(0)} are due`);
    assert.ok(most <= TUNING.crowd.base, `never more than the crowd cap: ${most}`);
    for (const e of elites) assert.equal(e.maxHp, ENEMIES[e.type].health * L.healthMult, 'five times the health, not twenty-five');
  }
  assert.ok(one.elites.every((e) => e.elite2 === null), 'one modifier in the first tier, as ever');
  for (const { elites } of [two, three]) {
    assert.ok(elites.every((e) => MODS.includes(e.elite) && MODS.includes(e.elite2) && e.elite !== e.elite2));
    assert.ok(new Set(elites.map((e) => e.elite2)).size >= 4, 'the second one varies as well');
  }
  assert.ok(Math.abs(three.all.length / one.all.length - 1) < 0.1, `as many come: ${one.all.length} and ${three.all.length}`);
});

test('tiers in play: enemies are as tough as their level says, past the level cap too', () => {
  const rig = createRig({ mission: flatMission({ tier: 3, level: 36 }), stats: calm() });
  const id = rig.spawn(ENEMY.RUSHER, rig.h.x + 400, GROUND, { inert: true });
  assert.ok(Math.abs(rig.enemy(id).maxHp - ENEMIES[ENEMY.RUSHER].health * enemyHealthScale(36)) < 1e-9);
  const big = rig.spawn(ENEMY.BRUTE, rig.h.x + 500, GROUND, { inert: true });
  assert.ok(Math.abs(rig.enemy(big).maxHp - ENEMIES[ENEMY.BRUTE].health * bigHealthScale(36)) < 1e-9, 'a brute goes by the gentler of the two');
  assert.ok(enemyHealthScale(36) > enemyHealthScale(30) && enemyDamageScale(36) > enemyDamageScale(30));
});

test('tiers in play: everything that hurts a hero hurts as much as its level and its tier say: a blow, an arrow, a blast', () => {
  /** The health the first hit of a kind costs a hero who stands still. */
  const cost = (tier, level, bring) => {
    const rig = createRig({ mission: flatMission({ tier, level }), stats: calm({ damageReduction: 0 }) });
    rig.place(2000);
    bring(rig);
    const { hp } = rig.h;
    for (let i = 0; i < 600 && rig.h.hp === hp; i++) rig.step();
    return hp - rig.h.hp;
  };
  const blow = (rig) => rig.spawn(ENEMY.RUSHER, rig.h.x + 60, GROUND);
  const arrow = (rig) => rig.spawn(ENEMY.SHOOTER, rig.h.x + 350, GROUND);
  const blast = (rig) => rig.spawn(ENEMY.BURSTER, rig.h.x + 90, GROUND);
  for (const [name, bring] of Object.entries({ blow, arrow, blast })) {
    const plain = cost(1, 12, bring);
    assert.ok(plain > 0, name);
    for (const { tier, above, hits } of TIERS) {
      const level = Math.round(12 * (1 + above));
      const more = (hits * enemyDamageScale(level)) / enemyDamageScale(12);
      assert.ok(Math.abs(cost(tier, level, bring) / plain - more) < 1e-6, `${name} at tier ${tier}: ${cost(tier, level, bring)}, where the first tier's costs ${plain}`);
    }
  }
  assert.deepEqual(TIERS.map((t) => t.hits), [1, 1.2, 1.35]);
});

test('two modifiers: both count, whichever comes first, and both cross the link', () => {
  for (const [one, two] of [[ELITE_MOD.HASTED, ELITE_MOD.SHIELDED], [ELITE_MOD.SHIELDED, ELITE_MOD.HASTED]]) {
    const rig = createRig({ stats: calm() });
    const id = both(rig, ENEMY.BRUTE, 300, one, two, { inert: true });
    rig.run(0.1);
    const e = rig.enemy(id);
    assert.equal(e.haste, L.hasteMult);
    assert.equal(e.shield, true);
    assert.equal(e.maxHp, ENEMIES[ENEMY.BRUTE].health * L.healthMult, 'five times the health once');
    assert.ok(hasMod(e, one) && hasMod(e, two) && !hasMod(e, ELITE_MOD.MOLTEN));
    const seen = rig.view.enemies.find((v) => v.id === id);
    assert.deepEqual([seen.elite, seen.elite2, seen.shield], [one, two, true]);
  }
  const plain = createRig({ stats: calm() });
  const id = plain.spawn(ENEMY.RUSHER, plain.h.x + 300, GROUND, { inert: true, elite: ELITE_MOD.HASTED });
  plain.run(0.1);
  assert.equal(plain.view.enemies.find((v) => v.id === id).elite2, null, 'one modifier is one modifier');
});

test('two modifiers: a molten one that splits bursts and splits', () => {
  for (const [one, two] of [[ELITE_MOD.MOLTEN, ELITE_MOD.SPLITTING], [ELITE_MOD.SPLITTING, ELITE_MOD.MOLTEN]]) {
    const rig = createRig({ stats: calm() });
    rig.place(2000);
    const id = both(rig, ENEMY.RUSHER, 700, one, two);
    rig.run(2, () => { rig.place(2000); return null; });
    assert.ok(rig.view.areas.some((a) => a.kind === 'hazard' && a.element === 'fire'), 'it leaves a trail');
    rig.horde.hurt(id, 1e9);
    rig.run(0.2, () => { rig.place(2000); return null; });
    assert.ok(rig.fx(FX.EXPLODE).some((e) => e.element === 'fire'), 'it bursts');
    assert.equal(rig.H.enemies.filter((e) => e.from === 'split').length, L.splitCopies, 'and there are two of it');
    assert.ok(rig.H.enemies.every((e) => !e.elite && !e.elite2), 'who are nothing special');
  }
});

test('two modifiers: one that leeches second still leeches', () => {
  const rig = createRig({ stats: calm({ thorns: 0 }) });
  both(rig, ENEMY.RUSHER, 200, ELITE_MOD.HASTED, ELITE_MOD.LEECHING);
  const hurt = rig.spawn(ENEMY.BRUTE, rig.h.x + 100, GROUND, { inert: true });
  rig.run(0.1);
  rig.horde.hurt(hurt, 200);
  const { hp } = rig.enemy(hurt);
  for (let i = 0; i < 400 && rig.fx(FX.HERO_HURT).length === 0; i++) rig.step();
  rig.run(0.2);
  assert.ok(Math.abs(rig.enemy(hurt).hp - hp - rig.enemy(hurt).maxHp * L.leechHealShare) < 1e-6, 'the knight beside it is healed');
});

test('two modifiers: nobody of the Clockwork Host who was hasted, first or second, winds up as well', () => {
  const rig = createRig({ mission: flatMission({ faction: 'clockwork' }), stats: calm() });
  const ids = [both(rig, ENEMY.RUSHER, 600, ELITE_MOD.HASTED, ELITE_MOD.LEECHING), both(rig, ENEMY.RUSHER, 700, ELITE_MOD.LEECHING, ELITE_MOD.HASTED)];
  const slow = rig.spawn(ENEMY.RUSHER, rig.h.x - 700, GROUND, { elite: ELITE_MOD.LEECHING });
  rig.run(12);
  for (const id of ids) assert.equal(rig.enemy(id).wound, 0);
  assert.ok(rig.enemy(slow).wound > 0);
});

test('tiers in play: a champion with a modifier has two at a harder tier, at the health its lock asks for; one without stays as it is', () => {
  for (const [tier, elite, want] of [[1, ELITE_MOD.MOLTEN, 1], [2, ELITE_MOD.MOLTEN, 2], [3, ELITE_MOD.MOLTEN, 2], [3, null, 0]]) {
    const lock = { type: 'slay', enemy: ENEMY.BRUTE, elite, healthMult: 3 };
    const rig = createRig({ mission: flatMission({ tier, zones: [zone({ lock, mix: { rusher: 1 } })], start: { x: 1600 }, end: { x: 3400 } }), stats: calm(), quiet: false });
    rig.run(0.5);
    const c = rig.H.enemies.find((e) => e.champion);
    assert.equal([c.elite, c.elite2].filter(Boolean).length, want, `tier ${tier}`);
    assert.equal(c.elite, elite);
    assert.equal(c.maxHp, ENEMIES[ENEMY.BRUTE].health * 3);
  }
});

test('tiers in play: a result says which tier it was', () => {
  for (const tier of [undefined, 2]) {
    const rig = createRig({ mission: flatMission({ tier }), stats: calm() });
    rig.run(0.2);
    assert.equal(rig.side.abandon().tier, tier || 1);
  }
});

test('tiers in play: a champion is never given leeching as its second modifier: a quarter of its health for every blow it lands would undo the fight', () => {
  const seconds = new Set();
  for (let seed = 1; seed <= 60; seed++) {
    const lock = { type: 'slay', enemy: ENEMY.BRUTE, elite: ELITE_MOD.MOLTEN, healthMult: 3 };
    const rig = createRig({ mission: flatMission({ tier: 2, zones: [zone({ lock, mix: { rusher: 1 } })], start: { x: 1600 }, end: { x: 3400 } }), stats: calm(), quiet: false, seed });
    rig.run(0.1);
    seconds.add(rig.H.enemies.find((e) => e.champion).elite2);
  }
  assert.deepEqual([...seconds].sort(), [ELITE_MOD.HASTED, ELITE_MOD.SHIELDED, ELITE_MOD.SPLITTING].sort());
});

test('two modifiers: a shield that comes second stops a blast from the front, as one that comes first does', () => {
  for (const [one, two] of [[ELITE_MOD.SHIELDED, ELITE_MOD.LEECHING], [ELITE_MOD.LEECHING, ELITE_MOD.SHIELDED]]) {
    const rig = createRig({ stats: calm() });
    const id = both(rig, ENEMY.BRUTE, 300, one, two, { inert: true }); // it faces left, toward the hero
    rig.run(0.1);
    rig.H.reportFrom('h1', { enemyId: id, damage: 50, cause: 'blast', fromX: rig.enemy(id).x - 60 });
    assert.deepEqual([rig.enemy(id).shield, rig.enemy(id).hp], [true, rig.enemy(id).maxHp], `${one}, ${two}`);
  }
});
