// The wire format: whatever a side publishes comes out the other end the same, but for the last digits of its numbers, and small.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pack, unpack } from '../src/link/pack.js';
import { DT, HORDE_PEER } from '../src/shared/contracts.js';
import { MISSIONS } from '../src/data/missions/index.js';
import { createSession } from '../src/sim/session.js';
import { botInput } from '../src/sim/bot.js';
import { defaultHeroStats } from '../src/game/stats.js';

/** The same all the way down: the same keys, the same words, and numbers within a twentieth, or closer where they are small. */
function assertAlike(got, want, path = '') {
  if (typeof want === 'number') {
    assert.equal(typeof got, 'number', path);
    assert.ok(Math.abs(got - want) <= (Math.abs(want) >= 100 ? 0.0501 : Math.abs(want) >= 10 ? 0.00501 : 0.000501), `${path}: ${got} for ${want}`);
  } else if (want === null || typeof want !== 'object') {
    assert.equal(got, want, path);
  } else {
    assert.equal(Array.isArray(got), Array.isArray(want), path);
    assert.deepEqual(Object.keys(got).sort(), Object.keys(want).sort(), path);
    for (const key of Object.keys(want)) assertAlike(got[key], want[key], `${path}.${key}`);
  }
}
const round = (value) => unpack(pack(value));

test('pack: plain values, empty lists and nested things come back as they were', () => {
  for (const value of [null, true, false, 0, -3, 'a "quoted" word', '', [], {}, [[]], [{}], { a: { b: [1, 'two', null, { c: false }] } }]) assert.deepEqual(round(value), value);
});

test('pack: a list of records keeps its order, its keys and every value, however mixed', () => {
  const list = [
    { id: 1, type: 'rusher', x: 10.5, elite: null, shield: false },
    { id: 2, type: 'brute', x: -3, elite: 'molten', shield: true },
    { id: 3, type: 'rusher', x: 10.5, elite: null, shield: false },
    { id: 4, type: 'rusher', x: 0, elite: null, shield: false },
  ];
  assert.deepEqual(round(list), list);
  assert.deepEqual(round({ enemies: list, deaths: [] }), { enemies: list, deaths: [] });
  const odd = [...list, { id: 5, type: 'thief', bag: 0.5 }]; // one of another shape among them
  assert.deepEqual(round(odd), odd);
  const numbered = [7, 8, 9].map((seq) => ({ seq, x: seq * 2 }));
  assert.deepEqual(round(numbered), numbered);
  const deep = [{ id: 1, at: { x: 1, y: 2 }, tags: ['a'] }, { id: 2, at: { x: 1, y: 3 }, tags: [] }, { id: 3, at: null, tags: ['b', 'c'] }];
  assert.deepEqual(round(deep), deep);
});

test('pack: more than ten different words in a column, and a field nobody has heard of, are no trouble', () => {
  const list = Array.from({ length: 30 }, (_, i) => ({ id: i, word: `word ${i % 17}`, invented: i % 2 ? [i] : 'new' }));
  assert.deepEqual(round(list), list);
});

test('pack: a number that cannot be sent arrives as null, as JSON has it', () => {
  assert.deepEqual(round({ a: Infinity, b: [NaN] }), { a: null, b: [null] });
});

test('pack: rubbish is refused, not swallowed', () => {
  for (const text of ['', 'hello', '{"~":1e9,"k":{},"v":{}}', '{"~":3,"k":{},"v":{"x":[1]}}', '{"~":-1,"k":{},"v":{}}']) assert.throws(() => unpack(text), undefined, text);
});

test('pack: what a party of four and their horde publish comes back alike, and fits the plan\'s budget', (t) => {
  const sizes = { horde: [], hero: [] };
  for (const id of ['barrowfields-5', 'deepwarren-3']) {
    const mission = MISSIONS[id];
    const heroes = ['fletcher', 'reaver', 'hexer', 'warden'].map((classId, i) => ({ id: `hero000${i}`, stats: defaultHeroStats(classId, mission.level + 1) }));
    const session = createSession({ mission, heroes, link: { rateHz: 15 }, seed: 3 });
    const sides = heroes.map((h) => session.hero(h.id));
    const views = sides.map((side) => side.view());
    for (let tick = 0; tick < 150 * 60; tick++) {
      session.step(Object.fromEntries(heroes.map((h, i) => [h.id, botInput(views[i], h.stats)])), DT);
      sides.forEach((side, i) => { views[i] = side.view(); });
      if (tick % 20) continue;
      const horde = pack(session.horde.debug.pub);
      sizes.horde.push(horde.length);
      if (tick % 300 === 0) assertAlike(unpack(horde), JSON.parse(JSON.stringify(session.horde.debug.pub)), HORDE_PEER);
      for (const side of sides) {
        const hero = pack(side.debug.pub);
        sizes.hero.push(hero.length);
        if (tick % 300 === 0) assertAlike(unpack(hero), JSON.parse(JSON.stringify(side.debug.pub)), side.debug.heroId);
      }
    }
  }
  const at = (list, share) => [...list].sort((a, b) => a - b)[Math.floor((list.length - 1) * share)];
  t.diagnostic(`bytes packed: horde median ${at(sizes.horde, 0.5)}, 95% ${at(sizes.horde, 0.95)}, most ${at(sizes.horde, 1)}; hero median ${at(sizes.hero, 0.5)}, 95% ${at(sizes.hero, 0.95)}, most ${at(sizes.hero, 1)}`);
  assert.ok(at(sizes.horde, 0.5) + at(sizes.hero, 0.5) <= 3.5 * 1024, 'what a host sends, as a rule: 3.5 KiB');
  assert.ok(at(sizes.horde, 1) + at(sizes.hero, 1) <= 7 * 1024, 'and never more than twice that');
});
