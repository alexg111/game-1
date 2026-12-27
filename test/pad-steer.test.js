import test from 'node:test';
import assert from 'node:assert/strict';
import { steer } from '../src/pad/steer.js';

const box = (left, top, width = 40, height = 40) => ({ left, top, right: left + width, bottom: top + height });
const grid = [0, 1, 2].flatMap((row) => [0, 1, 2].map((col) => box(col * 50, row * 50)));

test('in a grid it goes to the neighbour, and stops at the edge', () => {
  const from = (at, dir) => steer(grid[at], grid, dir);
  assert.deepEqual(['up', 'down', 'left', 'right'].map((dir) => from(4, dir)), [1, 7, 3, 5]);
  assert.deepEqual([from(0, 'up'), from(0, 'left'), from(8, 'down'), from(8, 'right')], [-1, -1, -1, -1]);
});

test('what lies straight ahead comes before something nearer but off to the side', () => {
  assert.equal(steer(box(0, 0), [box(60, 90), box(200, 0)], 'right'), 1);
});

test('with nothing straight ahead it takes what is nearest to it', () => {
  assert.equal(steer(box(0, 0), [box(300, 400), box(120, 90)], 'right'), 1);
});

test('under a wide button it goes to the one nearest its middle', () => {
  assert.equal(steer(box(0, 0, 300), [box(0, 60), box(130, 60), box(260, 60)], 'down'), 1);
});
