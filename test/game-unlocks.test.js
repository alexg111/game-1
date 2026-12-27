// Which missions a save may play: they open in order, and a realm's Belfry also wants stars from the others.
import test from 'node:test';
import assert from 'node:assert/strict';
import { clappers, firstBell, missionBlocker, realmStars } from '../src/game/unlocks.js';
import { MISSIONS, MISSION_ORDER } from '../src/data/missions/index.js';
import { newSave, sanitizeSave } from '../src/game/save.js';

const table = {
  a: { id: 'a', realm: 'r', type: 'march' },
  b: { id: 'b', realm: 'r', type: 'march' },
  c: { id: 'c', realm: 'r', type: 'belfry', needsStars: 4 },
  d: { id: 'd', realm: 's', type: 'march' },
  e: { id: 'e', realm: 's', type: 'belfry', needsStars: 2 },
};
const order = ['a', 'b', 'c', 'd', 'e'];
const withStars = (stars) => ({ ...newSave(), missions: Object.fromEntries(Object.entries(stars).map(([id, n]) => [id, { stars: n, bestScore: 1 }])) });
const blocker = (stars, id) => missionBlocker(withStars(stars), id, table, order);

test('unlocks: the first mission is always open, and each finished one opens the next', () => {
  assert.equal(blocker({}, 'a'), null);
  assert.deepEqual(blocker({}, 'b'), { reason: 'finish', mission: 'a' });
  assert.equal(blocker({ a: 1 }, 'b'), null);
  assert.equal(blocker({ a: 0 }, 'b'), null, 'finished without a star is still finished');
});

test('unlocks: a Belfry needs the mission before it and enough stars from the rest of its realm', () => {
  assert.deepEqual(blocker({ a: 3 }, 'c'), { reason: 'finish', mission: 'b' });
  assert.deepEqual(blocker({ a: 2, b: 1 }, 'c'), { reason: 'stars', have: 3, need: 4, of: 6 });
  assert.equal(blocker({ a: 2, b: 2 }, 'c'), null);
  assert.deepEqual(blocker({ a: 2, b: 1, c: 3 }, 'c'), { reason: 'stars', have: 3, need: 4, of: 6 }, 'its own stars do not count');
});

test('unlocks: the clapper of a realm\'s bell opens the next realm, and nothing else does', () => {
  assert.deepEqual(blocker({}, 'd'), { reason: 'clapper', realm: 'r' });
  assert.deepEqual(blocker({ a: 3, b: 3 }, 'd'), { reason: 'clapper', realm: 'r' });
  assert.equal(blocker({ a: 3, b: 3, c: 0 }, 'd'), null, 'a bell broken without a star is broken');
  assert.deepEqual(blocker({ a: 3, b: 3, c: 3 }, 'e'), { reason: 'finish', mission: 'd' });
  assert.deepEqual(blocker({ a: 3, b: 3, c: 3, d: 1 }, 'e'), { reason: 'stars', have: 1, need: 2, of: 3 }, 'the stars of another realm do not count');
});

test('unlocks: a mission nobody has heard of is not open', () => {
  assert.deepEqual(blocker({}, 'nowhere'), { reason: 'unknown' });
});

test('unlocks: the realms open in order, from a new save and from one made when there was one mission', () => {
  const fresh = newSave();
  assert.equal(missionBlocker(fresh, 'barrowfields-1'), null);
  for (const id of MISSION_ORDER.slice(1)) assert.equal(missionBlocker(fresh, id).reason, ['deepwarren-1', 'foundry-1', 'siege-1'].includes(id) ? 'clapper' : 'finish', id);
  const deep = withStars(Object.fromEntries(MISSION_ORDER.slice(0, 9).map((id) => [id, 3])));
  assert.deepEqual(missionBlocker(deep, 'foundry-1'), { reason: 'clapper', realm: 'deepwarren' });
  assert.equal(missionBlocker(withStars(Object.fromEntries(MISSION_ORDER.slice(0, 10).map((id) => [id, 3]))), 'foundry-1'), null);
  const old = sanitizeSave({ ...fresh, missions: { 'barrowfields-1': { stars: 2, bestScore: 1400 } } });
  assert.deepEqual(old.missions['barrowfields-1'], { stars: 2, bestScore: 1400 }, 'its stars are still there');
  assert.equal(missionBlocker(old, 'barrowfields-2'), null);
  assert.deepEqual(realmStars(old, 'barrowfields-2'), { have: 2, of: 3 * (Object.values(MISSIONS).filter((m) => m.realm === 'barrowfields').length - 1) });
});

test('unlocks: the first broken bell is told apart from the rest, and yields the clapper of its realm', () => {
  const before = withStars({ a: 3, b: 3 });
  assert.equal(firstBell(before, 'c', table), true);
  assert.equal(firstBell(before, 'a', table), false, 'a March has no boss');
  assert.deepEqual(clappers(before, table), []);
  const after = withStars({ a: 3, b: 3, c: 0 });
  assert.equal(firstBell(after, 'c', table), false);
  assert.deepEqual(clappers(after, table), ['r']);
});
