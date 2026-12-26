// The Sexton, who guards the Barrowfields' bell: what he does, in which phase, and that it can all be seen coming.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ENEMY, FX } from '../src/shared/contracts.js';
import { ENEMIES } from '../src/data/enemies.js';
import { createRig, flatMission } from '../src/sim/testkit.js';
import { testHeroStats } from '../src/sim/session.js';

const GROUND = 600;
const def = ENEMIES[ENEMY.SEXTON];
const tank = (over) => ({ ...testHeroStats('fletcher'), maxHealth: 1e9, ...over });
const field = () => flatMission({
  width: 2000,
  zones: [{
    x0: 0, x1: 2000, mix: { rusher: 1 }, tollSize: 4,
    spawners: [{ x: 400, y: GROUND, phase: 1 }, { x: 1600, y: GROUND, phase: 1 }, { x: 900, y: GROUND, phase: 2 }],
    lock: { type: 'slay', enemy: 'sexton', elite: null, healthMult: 1, scale: 1, name: 'the Sexton' },
    phases: [{ below: 2 / 3 }, { below: 1 / 3 }],
  }],
  start: { x: 1100 },
  end: undefined,
});
/** A rig with the Sexton up, and a hero held at `dx` from him. Records every state he goes through. */
function meet({ stats = tank(), quiet = true, dx = -300 } = {}) {
  const rig = createRig({ mission: field(), stats, quiet });
  const states = [];
  rig.boss = () => rig.H.enemies.find((e) => e.type === ENEMY.SEXTON);
  rig.states = states;
  rig.stand = (at = dx, lift = 0) => () => {
    const b = rig.boss();
    if (b) {
      if (states.at(-1) !== b.state) states.push(b.state);
      rig.place(b.x + (Math.abs(at) > 200 && b.x < 1000 ? -at : at), GROUND - lift); // with room behind
    }
    return null;
  };
  rig.run(1.2, rig.stand());
  return rig;
}

test('sexton: he appears as the champion, and fights in the first phase with the spade and with what is on it', () => {
  const rig = meet();
  assert.equal(rig.view.hud.objective.target, ENEMY.SEXTON);
  rig.run(14, rig.stand(-300));
  assert.ok(rig.states.includes('throw'), rig.states.join(' '));
  assert.ok(!rig.states.includes('under') && !rig.states.includes('ring'), 'the rest he keeps for later');
  const clods = rig.fx(FX.SHOT).filter((e) => e.kind === 'clod');
  assert.ok(clods.length >= def.clods * 2, `${clods.length} clods`);
  rig.run(6, rig.stand(-80));
  assert.ok(rig.states.includes('windup') && rig.states.includes('attack'), 'up close he sweeps');
});

test('sexton: the sweep hurts whoever stands in front of him, and not whoever is behind him or jumps it', () => {
  const swings = (at, lift, seconds = 8) => {
    const rig = meet({ dx: at });
    rig.run(seconds, () => {
      const b = rig.boss();
      if (b.state !== 'attack') b.facing = -1;
      rig.place(b.x + at, GROUND - lift);
      return null;
    });
    return rig.ctx.totals.hurtBy.sexton || 0;
  };
  assert.ok(swings(-90, 0) >= 1, 'in front');
  assert.equal(swings(-90, 90), 0, 'over it');
});

test('sexton: at two thirds and one third of his health he rings, graves open, and he learns something new', () => {
  const rig = meet();
  const b = rig.boss();
  assert.equal(rig.view.spawners.length, 0);
  rig.horde.hurt(b.id, b.maxHp * 0.34);
  rig.run(0.5, rig.stand());
  assert.equal(rig.view.spawners.length, 2);
  assert.equal(rig.boss().state, 'ring');
  rig.run(16, rig.stand(-330));
  assert.ok(rig.states.includes('under'), `now he digs: ${rig.states.join(' ')}`);
  rig.horde.hurt(b.id, b.maxHp * 0.33);
  rig.run(0.5, rig.stand());
  assert.equal(rig.view.spawners.length, 3);
  const rings = rig.states.filter((s) => s === 'ring').length;
  rig.run(20, rig.stand(-330));
  assert.ok(rig.states.filter((s) => s === 'ring').length > rings, `and in the last phase he keeps ringing: ${rig.states.join(' ')}`);
  const ripples = rig.fx(FX.SHOT).filter((e) => e.kind === 'ripple');
  assert.ok(ripples.length >= 4 && ripples.length % 2 === 0, 'one each way along the floor');
});

test('sexton: he comes up where the hero was, after a warning long enough to leave', () => {
  const rig = meet();
  const b = rig.boss();
  rig.horde.hurt(b.id, b.maxHp * 0.34);
  let warned = 0;
  let at = null;
  rig.run(25, () => {
    if (b.state === 'under') rig.place(700);
    if (b.state === 'fuse') {
      const mark = rig.view.areas.find((a) => a.kind === 'telegraph');
      if (mark) { warned += 1; at = mark; }
      rig.place(1500); // walks away
    }
    if (rig.fx(FX.EXPLODE).length) return null;
    if (b.state !== 'fuse' && b.state !== 'under') rig.place(b.x < 1000 ? b.x + 330 : b.x - 330);
    return null;
  });
  assert.ok(warned / 60 >= 0.6, `the ground is marked for ${(warned / 60).toFixed(2)} s`);
  assert.ok(Math.abs(at.x - 700) < 60, `at ${at.x.toFixed(0)}`);
  assert.equal(rig.ctx.totals.hurtBy.blast, 0);
});

test('sexton: only his hat shows while he digs, a shove does not move him, and frost slows him without stopping him', () => {
  const rig = meet();
  const b = rig.boss();
  assert.ok(rig.ctx.seen.enemyById.get(b.id).h > 150);
  rig.H.reportFrom('h1', { enemyId: b.id, damage: 1, knockX: 900, cause: 'shove' });
  assert.equal(b.knockT, 0);
  for (let i = 0; i < 12; i++) rig.H.reportFrom('h1', { enemyId: b.id, damage: 1, element: 'frost', elementPower: 1 });
  rig.run(0.1, rig.stand());
  assert.notEqual(b.state, 'frozen');
  assert.ok(b.slow < 0.7);
  rig.horde.hurt(b.id, b.maxHp * 0.34);
  let low = null;
  rig.run(20, () => { if (b.state === 'under' && b.stateT > 0.2 && low === null) low = rig.ctx.seen.enemyById.get(b.id).h; return rig.stand(-330)(); });
  assert.ok(low !== null && low < 50, `${low}`);
});

test('sexton: out of the hero\'s sight he throws and rings nothing, in any phase, but comes closer', () => {
  for (const [share, digs] of [[1, false], [0.5, true], [0.2, true]]) {
    const rig = meet();
    const b = rig.boss();
    b.hp = b.maxHp * share;
    b.x = 1500;
    const shots = rig.fx(FX.SHOT).length;
    rig.states.length = 0;
    const from = b.x;
    rig.run(1.6, () => { rig.place(b.x - 700); if (rig.states.at(-1) !== b.state) rig.states.push(b.state); return null; });
    assert.equal(rig.fx(FX.SHOT).length, shots, rig.states.join(' '));
    assert.ok(b.x < from, `he comes: ${from} to ${b.x}`);
    assert.ok(digs || !rig.states.includes('under'));
  }
});
