import test from 'node:test';
import assert from 'node:assert/strict';
import { ENEMIES } from '../src/data/enemies.js';
import { TUNING } from '../src/data/tuning.js';
import { createThumbAim } from '../src/touch/aim.js';

const BOW = { primary: { mode: 'auto', path: 'straight', speed: 1100, life: 0.8, gravity: 0 } };
const enemy = (id, x, more = {}) => ({ id, type: 'rusher', x, y: 600, vx: 0, vy: 0, facing: -1, scale: 1, shield: false, ...more });
const view = (enemies, more = {}) => ({
  t: 0, me: 'h', heroes: [{ id: 'h', x: 1000, y: 600, facing: 1, charge: 0, down: false }],
  enemies, spawners: [], traps: [], shots: [], mission: { groundY: 600, platforms: [] }, ...more,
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

test('it leaves alone who cannot be hit, for as long as they cannot', () => {
  const aim = createThumbAim();
  const near = (state) => view([enemy(1, 900, { type: 'ghost', state }), enemy(2, 1400, { state: 'move' })]);
  assert.equal(aim(near('fade'), BOW, null, 0).aimX, 1400);
  assert.equal(aim(near('windup'), BOW, null, 0).aimX, 900, 'and then no longer');
  assert.equal(aim(view([enemy(1, 900, { type: 'mole', state: 'under' })]), BOW, null, 0).aimX, 1300, 'straight ahead');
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

test('something to swing is turned towards whoever is coming, though they are out of reach yet', () => {
  const axe = { primary: { mode: 'auto', path: 'swing', speed: 445, life: 0.2, size: 16, gravity: 0 } };
  assert.equal(createThumbAim()(view([enemy(1, 760, { vx: 150 })]), axe, null, 1).aimX, 760);
  assert.equal(createThumbAim()(view([enemy(1, 500)]), axe, null, 1).aimX, 1300, 'but not to somebody at the far end of the screen');
});

test('with something to run at people with nobody turns round to whoever is behind, unless they stand still or say so', () => {
  const pole = { primary: { mode: 'auto', path: 'lance', speed: 800, life: 0.2, size: 12, gravity: 0 } };
  const v = view([enemy(1, 900), enemy(2, 1200)]);
  assert.equal(createThumbAim()(v, pole, null, 1).aimX, 1200);
  assert.equal(createThumbAim()(v, pole, null, 0).aimX, 900);
  assert.equal(createThumbAim()(v, pole, Math.PI, 1).aimX, 900);
});

test('what is put down and shoots by itself is thrown towards somebody it cannot quite reach', () => {
  const jar = { primary: { mode: 'auto', path: 'plant', speed: 760, life: 3, size: 11, gravity: 1500, sentry: { life: 14, every: 0.5, range: 400 } } }; // 385 px
  assert.equal(createThumbAim()(view([enemy(1, 1500)]), jar, null, 0).aimX, 1500);
});

test('a ball is booted a little above whoever it is for, since it drops on the way', () => {
  const ball = { primary: { mode: 'auto', path: 'ball', speed: 900, life: 2.5, size: 14, gravity: 1300, boot: { more: 0.2, most: 5 } } };
  const { aimX, aimY } = createThumbAim()(view([enemy(1, 1300)]), ball, null, 0);
  assert.equal(aimX, 1300);
  assert.ok(aimY < 560, `${aimY}`);
});

test('a shield turns to the arrow that will arrive first, while the thumb is off Shoot and only then', () => {
  const DOOR = { ...BOW, shield: { arc: 55 } };
  const arrow = (x, vx, more = {}) => ({ id: 1, kind: 'bonearrow', x, y: 570, vx, vy: 0, deflected: false, ...more });
  const aimAt = (shots, stats = DOOR, resting = true) => createThumbAim()(view([enemy(1, 1200)], { shots }), stats, null, 0, resting).aimX;
  assert.ok(aimAt([arrow(800, 380)]) < 1000, 'from behind, though somebody is in front');
  assert.ok(aimAt([arrow(800, 380), arrow(1100, -380)]) > 1000, 'the nearer of two');
  for (const [why, x] of Object.entries({
    'one going away': aimAt([arrow(800, -380)]),
    'one far off': aimAt([arrow(200, 380)]),
    'one overhead': aimAt([arrow(800, 380, { y: 380 })]),
    'one already batted back': aimAt([arrow(800, 380, { deflected: true })]),
    'a thumb on Shoot': aimAt([arrow(800, 380)], DOOR, false),
    'nobody with a shield': aimAt([arrow(800, 380)], BOW),
  })) assert.ok(x > 1000, `${why} changes nothing`);
});

test('a hammer is thrown at the enemy itself, and only at one it can reach', () => {
  const hammer = { primary: { mode: 'auto', path: 'lob', speed: 880, life: 2, gravity: 1600 } }; // 484 px
  assert.equal(createThumbAim()(view([enemy(1, 1400)]), hammer, null, 0).aimX, 1400);
  assert.equal(createThumbAim()(view([enemy(1, 1600)]), hammer, null, 1).aimX, 1300, 'too far: straight ahead');
});

test('of a boss with parts it takes the one nearest to the height the hero stands at, and none that is gone', () => {
  const at = (y, broken = 0) => {
    const v = view([enemy(1, 1300, { type: 'escapement', champion: true, broken })]);
    v.heroes[0].y = y;
    return 600 - createThumbAim()(v, BOW, null, 0).aimY;
  };
  const [pendulum, weights, key] = ENEMIES.escapement.breakable.map((p) => p.high);
  assert.deepEqual([at(600), at(480), at(400)], [pendulum, weights, key], 'from the floor, from a ledge, and from a jump off one');
  assert.deepEqual([at(600, 1), at(400, 4)], [weights, weights], 'the next nearest');
  assert.equal(at(480, 5), 65, 'with one left, which stays, it is a body like any other');
});

test('from the floor it shoots at the Pit Boss, from a ledge at what he has in his hands for as long as he has it, and never through a heap', () => {
  const at = (y, broken = 0, ramps = []) => {
    const v = view([enemy(1, 1400, { type: 'pitboss', champion: true, broken })], { mission: { groundY: 600, platforms: [], ramps } });
    v.heroes[0].y = y;
    const { aimX, aimY } = createThumbAim()(v, BOW, null, 0);
    return aimX === 1400 ? 600 - aimY : null;
  };
  const [prop, himself] = ENEMIES.pitboss.breakable.map((p) => p.high);
  assert.deepEqual([at(600), at(480), at(480, 1)], [himself, prop, ENEMIES.pitboss.h / 2]);
  const heap = [{ x: 1080, w: 100, y0: 600, y1: 540, oneWay: false, base: 600 }, { x: 1180, w: 100, y0: 540, y1: 600, oneWay: false, base: 600 }];
  assert.deepEqual([at(600, 0, heap), at(540, 0, heap)], [null, himself], 'on top of it he is in plain view');
});

test('it goes for the rope a boss is ringing at, and for no other', () => {
  const middle = 440 - TUNING.traps.rope.h / 2;
  const at = (state, { weapon = BOW, drag = null, feet = 600, me = 1000 } = {}) => {
    const v = view([enemy(1, 1400, { type: 'sexton', champion: true, state: state === 'taut' ? 'pull' : 'move' })], { traps: [{ id: 7, kind: 'rope', x: 1400, y: 440, state }] });
    Object.assign(v.heroes[0], { x: me, y: feet });
    return createThumbAim()(v, weapon, drag, 0);
  };
  assert.deepEqual(at('taut'), { aimX: 1400, aimY: middle });
  assert.ok(at('hang').aimY > 450, 'at him');
  assert.deepEqual(at('taut', { drag: Math.atan2(middle - 566, 400) }), { aimX: 1400, aimY: middle }, 'a drag finds it as well');
  const blade = { primary: { mode: 'auto', path: 'swing', speed: 0, life: 0.1, size: 100, gravity: 0 } };
  assert.ok(at('taut', { weapon: blade, me: 1360 }).aimY > 450, 'a blade stays on him while it cannot reach that high');
  assert.equal(at('taut', { weapon: blade, me: 1360, feet: 500 }).aimY, middle, 'and in a jump it can');
});

test('it goes for one of the small bells while the Bellfounder is under it, and otherwise for whatever is nearest', () => {
  const middle = 300 - TUNING.traps.muster.h / 2;
  const at = (x, { feet = 600, me = 600 } = {}) => {
    const v = view([enemy(1, x, { type: 'bellfounder', champion: true, broken: 3, y: feet })], { traps: [{ id: 7, kind: 'muster', x: 1240, y: 300, state: 'hang' }] });
    v.heroes[0].y = me;
    return createThumbAim()(v, BOW, null, 0);
  };
  assert.deepEqual(at(1240), { aimX: 1240, aimY: middle });
  assert.ok(at(1150).aimY > 450, 'at him, who is nearer and not under it');
  assert.deepEqual(at(1500), { aimX: 1240, aimY: middle }, 'it rings, and nobody is nearer');
  assert.ok(at(1240, { feet: 200, me: 200 }).aimY < middle, 'he has gone up past it, and is nearer');
});
