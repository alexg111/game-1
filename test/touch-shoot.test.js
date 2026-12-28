import test from 'node:test';
import assert from 'node:assert/strict';
import { DT, FX } from '../src/shared/contracts.js';
import { MISSIONS } from '../src/data/missions/index.js';
import { createSession } from '../src/sim/session.js';
import { BASES } from '../src/data/items.js';
import { computeHeroStats } from '../src/game/stats.js';
import { createTrigger } from '../src/touch/shoot.js';

const idle = { moveX: 0, down: false, jump: false, aimX: 9999, aimY: 300, heavy: false, dodge: false, shove: false, ability: false, interact: false };
const PRIMARIES = BASES.filter((b) => b.slot === 'primary');
/** Press and let go at the given ticks; returns the ticks at which the weapon went off. */
function shots(baseId, downAt, upAt, ticks = 120) {
  const base = PRIMARIES.find((b) => b.id === baseId);
  const item = { uid: 'i1', base: baseId, slot: 'primary', classId: base.classId, rarity: 0, ilvl: 1, affixes: [], legendary: null, name: base.name };
  const stats = computeHeroStats({ classId: base.classId, level: 1, xp: 0, talents: {}, equipped: { primary: 'i1' } }, { stash: [item] });
  const session = createSession({ mission: MISSIONS['barrowfields-1'], heroes: [{ id: 'h', stats }], seed: 1 });
  session.horde.setSpawning(false); // nobody to run into: a lance goes off at whoever it meets
  const side = session.hero('h');
  const trigger = createTrigger();
  const heard = [];
  for (let i = 0; i < ticks; i++) {
    if (downAt.includes(i)) trigger.press();
    if (upAt.includes(i)) trigger.release();
    const view = side.view();
    const off = view.events.some((e) => e.type === FX.SHOT);
    if (off) heard.push(i);
    session.step({ h: { ...idle, fire: trigger.read(off || view.heroes[0].charge > 0) } }, DT);
  }
  return heard;
}

test('a tap is one shot, of every weapon there is; a burst is a burst', () => {
  for (const { id, weapon } of PRIMARIES) assert.equal(shots(id, [5], [8]).length, weapon.path === 'lance' ? 0 : weapon.burstCount, id); // a lance is only ever held out
});
test('held down, a weapon does what it does: a fast one keeps going, a slow one waits to be let go', () => {
  for (const { id, weapon } of PRIMARIES) {
    const held = shots(id, [5], [], 200).length;
    if (weapon.mode === 'charge' || weapon.path === 'lance') assert.equal(held, 0, id);
    else if (weapon.path === 'held') assert.equal(held, 1, `${id} goes out once, and stays out`);
    else if (weapon.path === 'ball') assert.equal(held, 2, `${id}: nobody goes after it, so in the end there is another`);
    else if (weapon.out > 0 && !weapon.homeward) assert.equal(held, weapon.out, `${id}: as many as there may be, and then they are left to it`);
    else if (weapon.homeward) assert.ok(held >= 3 && held <= 12, `${id}: ${held} in three seconds, each as soon as the last is back`);
    else assert.ok(held >= Math.floor(3 / weapon.interval / 1.4) && held >= 2, `${id}: ${held} in three seconds`);
  }
  assert.ok(shots('shortbow', [5], [], 185).length > 3 * shots('javelin', [5], [], 185).length);
});
test('a tap that comes and goes between two ticks still shoots', () => assert.equal(shots('shortbow', [5], [5]).length, 1));
test('a tap while the weapon recovers is kept for when it is ready', () => assert.equal(shots('longbow', [5, 12], [8, 14]).length, 2));
test('letting go looses what was held back', () => assert.deepEqual(shots('longbow', [5], [70]).length, 1));
