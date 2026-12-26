import test from 'node:test';
import assert from 'node:assert/strict';
import { swipe } from '../src/touch/dodge.js';
import { stickUp } from '../src/touch/jump.js';

const REACH = 42;

test('a quick swipe to a side is a dodge that way', () => {
  assert.equal(swipe(60, 0, 120, REACH), 1);
  assert.equal(swipe(-60, 0, 120, REACH), -1);
  assert.equal(swipe(-90, 30, 90, REACH), -1, 'a thumb swings in an arc');
});
test('running, and a nudge to stand somewhere else, are not', () => {
  assert.equal(swipe(60, 0, 400, REACH), 0, 'too slow: a run that ended');
  assert.equal(swipe(30, 0, 120, REACH), 0, 'too short: a nudge');
  assert.equal(swipe(0, 0, 80, REACH), 0, 'a tap, which jumps');
});
test('a swipe never jumps as well, and a flick up or a pull down never dodges', () => {
  for (let deg = 0; deg < 360; deg += 3) {
    const [dx, dy] = [80 * Math.cos((deg * Math.PI) / 180), 80 * Math.sin((deg * Math.PI) / 180)];
    if (swipe(dx, dy, 100, REACH) !== 0) assert.equal(stickUp(false, dx, dy, REACH), false, `${deg} degrees`);
  }
  assert.equal(swipe(20, -80, 100, REACH), 0);
  assert.equal(swipe(20, 80, 100, REACH), 0);
});
