import test from 'node:test';
import assert from 'node:assert/strict';
import { DT } from '../src/shared/contracts.js';
import { MISSIONS } from '../src/data/missions/index.js';
import { createSession, testHeroStats } from '../src/sim/session.js';
import { createRig } from '../src/sim/testkit.js';
import { defaultHeroStats } from '../src/game/stats.js';
import { createJump, onLedge, stickUp } from '../src/touch/jump.js';

const REACH = 42;
const jumps = (path) => { let on = false; let n = 0; for (const [dx, dy] of path) { const next = stickUp(on, dx, dy, REACH); if (next && !on) n++; on = next; } return n; };
const read = (jump, up, ticks) => Array.from({ length: ticks }, () => jump.read(up));
const presses = (list) => list.filter((on, i) => on && !list[i - 1]).length;

test('up, and up with a run, both jump; a thumb that drifts up while running does not', () => {
  assert.equal(jumps([[0, 0], [0, -40]]), 1);
  assert.equal(jumps([[0, 0], [38, -38]]), 1);
  assert.equal(jumps([[0, 0], [40, -15], [60, -28], [80, -34]]), 0);
});
test('a thumb that trembles at the edge jumps once; a second flick is a second jump', () => {
  assert.equal(jumps([[0, 0], [0, -33], [0, -29], [0, -34], [0, -28], [0, -33]]), 1);
  assert.equal(jumps([[0, 0], [0, -40], [0, -10], [0, -40]]), 2);
});
test('a tap is one press that lets go by itself', () => {
  const jump = createJump();
  jump.tap();
  const list = read(jump, false, 60);
  assert.equal(presses(list), 1);
  assert.equal(list.at(-1), false);
});
test('a second tap, or a flick up, in the middle of a tap is a second press', () => {
  for (const second of ['tap', 'flick']) {
    const jump = createJump();
    jump.tap();
    const list = read(jump, false, 8);
    jump[second]();
    list.push(...read(jump, second === 'flick', 8));
    assert.equal(presses(list), 2, second);
  }
});

/** Play a hero with `jumpAt(tick)` as the jump button and return how high it got. */
function height(jumpAt) {
  const session = createSession({ mission: MISSIONS['barrowfields-1'], heroes: [{ id: 'h', stats: defaultHeroStats('fletcher', 1) }], seed: 1 });
  const idle = { moveX: 0, down: false, aimX: 999, aimY: 500, fire: false, heavy: false, dodge: false, shove: false, ability: false, interact: false };
  let top = Infinity;
  const y0 = session.hero('h').view().heroes[0].y;
  for (let i = 0; i < 70; i++) { session.step({ h: { ...idle, jump: jumpAt(i) } }, DT); top = Math.min(top, session.hero('h').view().heroes[0].y); }
  return y0 - top;
}
test('a tap jumps as high as holding the button', () => {
  const jump = createJump();
  jump.tap();
  const tapped = height(() => jump.read(false));
  const heldFull = height(() => true);
  assert.ok(tapped > heldFull * 0.98, `${tapped} of ${heldFull}`);
  assert.ok(height((i) => i === 0) < heldFull * 0.5, 'a one-tick press is the small hop this avoids');
});
test('it knows a ledge you can drop through from solid stone and from the ground', () => {
  const at = (x, y) => ({ me: 'h', heroes: [{ id: 'h', x, y }], mission: { platforms: [{ x: 100, y: 500, w: 200, h: 20, oneWay: true }, { x: 400, y: 500, w: 100, h: 100, oneWay: false }] } });
  assert.equal(onLedge(at(150, 500)), true);
  assert.equal(onLedge(at(450, 500)), false);
  assert.equal(onLedge(at(150, 600)), false);
});
test('pulling down drops the hero through a ledge, and does nothing on the ground', () => {
  const mission = MISSIONS['barrowfields-1'];
  const ledge = mission.platforms.find((p) => p.oneWay);
  const session = createSession({ mission, heroes: [{ id: 'h', stats: defaultHeroStats('fletcher', 1) }], seed: 1 });
  const side = session.hero('h');
  Object.assign(side.debug.hero, { x: ledge.x + ledge.w / 2, y: ledge.y, vy: 0, invulnT: 99 }); // nobody knocks him about
  const run = (down, ticks) => { let top = Infinity; for (let i = 0; i < ticks; i++) { const v = side.view(); session.step({ h: { moveX: 0, down, jump: down && onLedge(v), aimX: 0, aimY: 0 } }, DT); top = Math.min(top, side.debug.hero.y); } return top; };
  run(false, 5);
  assert.equal(side.debug.hero.y, ledge.y);
  run(true, 60);
  assert.equal(side.debug.hero.y, mission.groundY);
  assert.equal(run(true, 30), mission.groundY);
});
test('every cloak works by thumb: a stick held up glides and hovers, a flick or a tap in the air is an updraft', () => {
  const play = (airMove, thumb) => {
    const jump = createJump();
    const rig = createRig({ stats: { ...testHeroStats('fletcher'), airJumps: 0, airMove } });
    const seen = new Set();
    for (let i = 0; i < 90; i++) { rig.step(rig.aim({ jump: jump.read(thumb(i, jump)) }), 1); seen.add(rig.view.heroes[0].anim); }
    return { seen, moves: rig.fx('jump').map((e) => e.kind) };
  };
  const held = (i, jump) => { if (i === 0) jump.flick(); return true; };
  assert.ok(play('glide', held).seen.has('glide'));
  assert.ok(play('hover', held).seen.has('glide'));
  const twice = { flick: (i, jump) => { if (i === 0 || i === 20) jump.flick(); return i < 10 || (i >= 20 && i < 30); }, tap: (i, jump) => { if (i === 0 || i === 20) jump.tap(); return false; } };
  for (const [how, thumb] of Object.entries(twice)) assert.ok(play('updraft', thumb).moves.includes('updraft'), how);
});
