import test from 'node:test';
import assert from 'node:assert/strict';
import { createThumbAim } from '../src/touch/aim.js';

const BOW = { primary: { mode: 'auto', path: 'straight', speed: 1100, life: 0.8, gravity: 0 } };
const enemy = (id, x, more = {}) => ({ id, type: 'rusher', x, y: 600, vx: 0, vy: 0, facing: -1, scale: 1, shield: false, ...more });
const view = (enemies, more = {}) => ({
  t: 0, me: 'h', heroes: [{ id: 'h', x: 1000, y: 600, facing: 1, charge: 0, down: false }],
  enemies, spawners: [], mission: { groundY: 600, platforms: [] }, ...more,
});
test('with no drag it shoots at the nearest enemy', () => {
  const out = createThumbAim()(view([enemy(1, 1500), enemy(2, 800)]), BOW, null, 0);
  assert.ok(out.aimX < 1000);
});

test('it stays on its target when another is only slightly nearer', () => {
  const aim = createThumbAim();
  aim(view([enemy(1, 1300)]), BOW, null, 0);
  assert.ok(aim(view([enemy(1, 1300), enemy(2, 720)]), BOW, null, 0).aimX > 1000);
});

test('a drag picks the enemy near its direction over a nearer one', () => {
  const out = createThumbAim()(view([enemy(1, 900), enemy(2, 1500)]), BOW, 0.2, 0);
  assert.equal(out.aimX, 1500);
});

test('a drag at nothing shoots where the thumb points', () => {
  const out = createThumbAim()(view([enemy(1, 900)]), BOW, -Math.PI / 2, 0);
  assert.ok(Math.abs(out.aimX - 1000) < 1e-6 && out.aimY < 566);
});

test('with nobody about it faces the way the hero walks', () => {
  const out = createThumbAim()(view([]), BOW, null, -1);
  assert.ok(out.aimX < 1000);
});

test('it ignores bone piles, enemies out of range and enemies behind solid stone', () => {
  const wall = { x: 1100, y: 400, w: 50, h: 200, oneWay: false };
  const v = view([enemy(1, 1200), enemy(2, 950, { type: 'pile' }), enemy(3, -400)], { mission: { groundY: 600, platforms: [wall] } });
  assert.equal(createThumbAim()(v, BOW, null, 0).aimX, 1300); // straight ahead
});

test('it shoots graves when there is nobody else', () => {
  const out = createThumbAim()(view([], { spawners: [{ id: 9, x: 1300, y: 600, dead: false }] }), BOW, null, 0);
  assert.equal(out.aimX, 1300);
});

test('a thrown weapon is aimed above a distant target', () => {
  const axe = { primary: { mode: 'auto', path: 'arc', speed: 820, life: 0.9, gravity: 900 } };
  const flat = createThumbAim()(view([enemy(1, 1400)]), BOW, null, 0).aimY;
  assert.ok(createThumbAim()(view([enemy(1, 1400)]), axe, null, 0).aimY < flat);
});
