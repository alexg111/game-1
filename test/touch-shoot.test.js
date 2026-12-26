import test from 'node:test';
import assert from 'node:assert/strict';
import { DT, FX } from '../src/shared/contracts.js';
import { MISSIONS } from '../src/data/missions/index.js';
import { createSession } from '../src/sim/session.js';
import { defaultHeroStats } from '../src/game/stats.js';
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

test('a tap is one shot, for either class', () => {
  assert.equal(shots('fletcher', [5], [9]), 1);
  assert.equal(shots('reaver', [5], [9]), 1);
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
