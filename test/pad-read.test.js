import test from 'node:test';
import assert from 'node:assert/strict';
import { createRepeat, menuPush, readPads, toPlay } from '../src/pad/read.js';

const pad = ({ on = [], axes = [0, 0, 0, 0], ...more } = {}) => ({
  connected: true, mapping: 'standard', axes, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: on.includes(i), value: on.includes(i) ? 1 : 0 })), ...more,
});
const play = (what) => toPlay(readPads([pad(what)]));
const ACTIONS = ['jump', 'fire', 'heavy', 'dodge', 'shove', 'ability', 'interact'];

test('every button does one thing', () => {
  const does = { 0: 'jump', 1: 'interact', 2: 'shove', 3: 'ability', 4: 'jump', 5: 'dodge', 6: 'heavy', 7: 'fire' };
  for (const [button, action] of Object.entries(does)) {
    const now = play({ on: [Number(button)] });
    assert.deepEqual(ACTIONS.filter((a) => now[a]), [action], `button ${button}`);
  }
});

test('nothing touched is nothing done, though a worn stick never rests quite in the middle', () => {
  const now = play({ axes: [0.12, -0.1, 0.15, 0.09] });
  assert.equal(now.moveX, 0);
  assert.equal(now.down, false);
  assert.equal(now.drag, null);
  assert.deepEqual(ACTIONS.filter((a) => now[a]), []);
});

test('the left stick walks and runs, at full speed even when it is pushed at a slant', () => {
  assert.equal(play({ axes: [1, 0, 0, 0] }).moveX, 1);
  assert.equal(play({ axes: [-0.71, -0.71, 0, 0] }).moveX, -1);
  const walk = play({ axes: [0.4, 0, 0, 0] }).moveX;
  assert.ok(walk > 0.3 && walk < 0.8, `${walk}`);
});

test('pulled down it is down, but not while it is running', () => {
  assert.equal(play({ axes: [0.2, 0.9, 0, 0] }).down, true);
  assert.equal(play({ axes: [0.9, 0.4, 0, 0] }).down, false);
  assert.equal(play({ axes: [0, -1, 0, 0] }).down, false);
});

test('the right stick is a direction all the way round, and none once it is let go', () => {
  for (const angle of [0, 1, 2, 3, -1, -2, -3]) {
    assert.ok(Math.abs(play({ axes: [0, 0, Math.cos(angle), Math.sin(angle)] }).drag - angle) < 1e-9);
  }
  assert.equal(play({ axes: [0, 0, -0.3, 0.1] }).drag, null, 'springing back past the middle is not aiming');
});

test('two controllers are as good as one; gaps, unplugged ones and ones with an unknown layout are left alone', () => {
  const both = toPlay(readPads([null, pad({ on: [7] }), pad({ axes: [1, 0, 0, 0] })]));
  assert.ok(both.fire && both.moveX === 1);
  const none = readPads([pad({ on: [0], mapping: '' }), pad({ on: [0], connected: false })]);
  assert.equal(none.down.size, 0);
});

test('in a menu the cross and the left stick push the same four ways', () => {
  const push = (what) => menuPush(readPads([pad(what)]));
  assert.deepEqual([12, 13, 14, 15].map((b) => push({ on: [b] })), ['up', 'down', 'left', 'right']);
  assert.deepEqual([[0, -1], [0, 1], [-1, 0], [1, 0.3]].map(([x, y]) => push({ axes: [x, y, 0, 0] })), ['up', 'down', 'left', 'right']);
  assert.equal(push({ axes: [0.3, 0.3, 0, 0] }), null);
});

test('a push counts once, and again and again only when it is held', () => {
  const repeat = createRepeat();
  const steps = (from, to, push) => { let n = 0; for (let t = from; t < to; t += 16) if (repeat(push, t, true)) n++; return n; };
  assert.equal(steps(0, 200, 'down'), 1);
  assert.ok(steps(200, 1200, 'down') >= 5);
  assert.equal(repeat(null, 1200, true), null);
  assert.equal(repeat('down', 1216, true), 'down', 'let go and pushed again, it counts at once');
});

test('a stick still held from the fight does not move through the menu that opens', () => {
  const repeat = createRepeat();
  assert.equal(repeat('right', 0, false), null);
  assert.equal(repeat('right', 16, true), null);
  assert.equal(repeat('right', 5000, true), null);
  assert.equal(repeat('left', 5016, true), 'left');
});
