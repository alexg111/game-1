// What the HUD says in a hold-out: which wave it is, and how long until the next.
import test from 'node:test';
import assert from 'node:assert/strict';
import { holdoutSigns } from '../src/render/names.js';

const zone = { lock: { type: 'holdout', seconds: 60 }, round: 20 };
const signs = (left, vigil = false) => { const { text, what, next } = holdoutSigns(zone, left, vigil); return [text, what, Math.round(next)]; };

test('hold-out signs: the clock is the time to the next wave, from the moment the last one is due', () => {
  assert.deepEqual(signs(59), ['Hold out: wave 1 of 3', 'Next wave in', 19]);
  assert.deepEqual(signs(41), ['Hold out: wave 1 of 3', 'Next wave in', 1]);
  assert.deepEqual(signs(39), ['Hold out: wave 2 of 3', 'Next wave in', 19]);
});

test('hold-out signs: nothing follows the last wave, so then it is the time until it is over', () => {
  assert.deepEqual(signs(12), ['Hold out: last wave', 'Over in', 12]);
  assert.deepEqual(signs(12, true), ['Until dawn: last wave', 'Dawn in', 12]);
});

test('hold-out signs: before anybody is well inside, there is no clock yet', () => {
  assert.deepEqual(holdoutSigns(zone, 60, false), { text: 'Hold out: 3 waves', what: null, next: null });
});
