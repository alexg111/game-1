import test from 'node:test';
import assert from 'node:assert/strict';
import { DT, FX } from '../src/shared/contracts.js';
import { MISSIONS } from '../src/data/missions/index.js';
import { createSession } from '../src/sim/session.js';
import { BASES } from '../src/data/items.js';
import { computeHeroStats, defaultHeroStats } from '../src/game/stats.js';
import { createTrigger, withCharge } from '../src/touch/shoot.js';

const idle = { moveX: 0, down: false, jump: false, aimX: 9999, aimY: 300, heavy: false, dodge: false, shove: false, ability: false, interact: false };
/** Press and let go at the given ticks; returns how many shots left. */
function shots(classId, downAt, upAt, ticks = 120) {
  const stats = withCharge(defaultHeroStats(classId, 1));
  const session = createSession({ mission: MISSIONS['barrowfields-1'], heroes: [{ id: 'h', stats }], seed: 1 });
  const side = session.hero('h');
  const trigger = createTrigger();
  let heard = 0;
  for (let i = 0; i < ticks; i++) {
    if (downAt.includes(i)) trigger.press();
    if (upAt.includes(i)) trigger.release();
    const view = side.view();
    heard += view.events.filter((e) => e.type === FX.SHOT).length;
    session.step({ h: { ...idle, fire: trigger.read(view.heroes[0].charge) } }, DT);
  }
  return heard;
}

test('a tap is one shot, for every class', () => {
  for (const classId of ['fletcher', 'reaver', 'hexer', 'warden']) assert.equal(shots(classId, [5], [9]), 1, classId);
});
test('holding makes a bigger shot of every weapon there is', () => {
  for (const base of BASES.filter((b) => b.slot === 'primary' && b.weapon.mode !== 'burst')) {
    const item = { uid: 'i1', base: base.id, slot: 'primary', classId: base.classId, rarity: 0, ilvl: 1, affixes: [], legendary: null, name: base.name };
    const stats = withCharge(computeHeroStats({ classId: base.classId, level: 1, xp: 0, talents: {}, equipped: { primary: 'i1' } }, { stash: [item] }));
    stats.critChance = 0;
    const loose = (held) => {
      const session = createSession({ mission: MISSIONS['barrowfields-1'], heroes: [{ id: 'h', stats }], seed: 1 });
      const side = session.hero('h');
      for (let i = 0; i < held; i++) session.step({ h: { ...idle, fire: true } }, DT);
      session.step({ h: idle }, DT);
      return side.debug.projectiles.filter((p) => p.kind === base.id);
    };
    const [tapped, full] = [loose(2), loose(60)];
    assert.equal(full.length, base.weapon.count, base.id);
    assert.ok(full[0].damage > tapped[0].damage * 2.5 && full[0].pierce >= tapped[0].pierce + 3, `${base.id} hits harder and goes through more`);
    if (base.weapon.blastRadius) assert.ok(full[0].blastRadius > tapped[0].blastRadius * 1.4, `${base.id} splashes wider`);
    if (base.weapon.grow) assert.ok(full[0].grow > tapped[0].grow * 1.4, `${base.id} makes a bigger cloud`);
  }
});
test('a tap that comes and goes between two ticks still shoots', () => assert.equal(shots('fletcher', [5], [5]), 1));
test('a tap while the weapon recovers is kept for when it is ready', () => assert.equal(shots('fletcher', [5, 12], [8, 14]), 2));
test('holding does not shoot until it is let go', () => {
  assert.equal(shots('fletcher', [5], []), 0);
  assert.equal(shots('fletcher', [5], [70]), 1);
});
test('the weapon in hand decides what a full charge is worth; the stats passed in are untouched', () => {
  const stats = defaultHeroStats('fletcher', 1);
  const before = JSON.stringify(stats);
  const bow = withCharge(stats).primary;
  assert.equal(JSON.stringify(stats), before);
  assert.deepEqual([bow.mode, bow.damage], ['charge', stats.primary.damage]);
  assert.ok(bow.chargeMult > 2 && bow.chargeTime > 0.3);
});
test('a longbow and a crossbow stay as they are', () => {
  for (const mode of ['charge', 'burst']) { const s = { primary: { mode, chargeTime: 0.5, chargeMult: 9 } }; assert.equal(withCharge(s), s); }
});
