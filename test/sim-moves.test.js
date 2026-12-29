// The second three ground moves (sprint, blink, stomp) and air moves (hover, updraft, dive). The first ones are in
// sim-actions.test.js. Each is worked with the buttons there are: dodge, jump and the stick.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ENEMY, FX } from '../src/shared/contracts.js';
import { TUNING } from '../src/data/tuning.js';
import { createRig, flatMission } from '../src/sim/testkit.js';
import { testHeroStats } from '../src/sim/session.js';

const GROUND = 600;
const base = (over = {}) => ({ ...testHeroStats('reaver'), critChance: 0, airJumps: 0, moveSpeed: 330, closeRangeBonus: 1, ...over });
const lost = (rig, id) => rig.enemy(id).maxHp - rig.enemy(id).hp;
const block = (x, w, over = {}) => ({ x, y: 500, w, h: 100, oneWay: false, ...over });
/** Off the ground with a full jump, and on until the top of it. */
const toTheTop = (rig, input = {}) => rig.step(() => rig.aim({ jump: true, ...input }), 23);

// ---------------------------------------------------------------- sprint

test('sprint: dodge runs faster for a while, and the hero can throw all the way', () => {
  const run = (groundMove) => {
    const rig = createRig({ stats: base({ groundMove }) });
    rig.step(() => rig.aim({ moveX: 1 }), 30);
    const x0 = rig.h.x;
    rig.step(rig.aim({ moveX: 1, dodge: true, fire: true }), 1);
    rig.step(() => rig.aim({ moveX: 1, fire: true }), Math.round(TUNING.sprint.time * 60) - 1);
    return { rig, far: rig.h.x - x0 };
  };
  const { rig, far } = run('sprint');
  const plain = 330 * TUNING.sprint.time;
  assert.ok(far > plain * (TUNING.sprint.speed - 0.15) && far <= plain * TUNING.sprint.speed + 1, `ran ${far.toFixed(0)} px where walking makes ${plain}`);
  assert.equal(rig.view.heroes[0].anim, 'run');
  assert.ok(rig.fx(FX.SHOT).length >= 3, 'throwing as they go');
  rig.step(() => rig.aim({ moveX: 1 }), 20);
  assert.ok(Math.abs(rig.h.vx - 330) < 1, 'and back to a run');
});

test('sprint: untouched only for as long as any dodge, and the rest between two starts when it ends', () => {
  const rig = createRig({ stats: base({ groundMove: 'sprint', dodgeCooldown: 0.9 }) });
  rig.step(rig.aim({ dodge: true, moveX: 1 }), 1);
  assert.equal(rig.view.heroes[0].invuln, true);
  rig.run(TUNING.dodge.immune + 0.05, () => rig.aim());
  assert.equal(rig.view.heroes[0].invuln, false);
  rig.run(TUNING.sprint.time - TUNING.dodge.immune + 0.65, () => rig.aim());
  rig.step(rig.aim({ dodge: true, moveX: 1 }), 1);
  assert.equal(rig.fx(FX.DODGE).length, 1, 'still resting');
  rig.run(0.3, () => rig.aim());
  rig.step(rig.aim({ dodge: true, moveX: 1 }), 1);
  assert.equal(rig.fx(FX.DODGE).length, 2);
});

// ---------------------------------------------------------------- blink

test('blink: dodge puts the hero further on at once, through whatever is between, untouched', () => {
  const mission = flatMission({ platforms: [block(500, 80)] });
  const rig = createRig({ mission, stats: base({ groundMove: 'blink' }) });
  const x0 = rig.h.x;
  rig.step(rig.aim({ dodge: true, moveX: 1 }), 1);
  assert.ok(Math.abs(rig.h.x - (x0 + TUNING.blink.distance)) < 12, `from ${x0} to ${rig.h.x}, past the block`);
  assert.equal(rig.h.y, GROUND);
  assert.equal(rig.view.heroes[0].invuln, true);
  rig.step(rig.aim({ dodge: false }), 2);
  rig.step(rig.aim({ dodge: true, moveX: 1 }), 1);
  assert.equal(rig.fx(FX.DODGE).length, 1, 'on the dodge\'s cooldown');
});

test('blink: stops short of a block with no room behind it, of a closed gate and of the edge of the world', () => {
  const wide = createRig({ mission: flatMission({ platforms: [block(500, 600)] }), stats: base({ groundMove: 'blink' }) });
  wide.step(wide.aim({ dodge: true, moveX: 1 }), 1);
  assert.ok(wide.h.x > 450 && wide.h.x + 14 <= 500, `in front of it, at ${wide.h.x}`);

  const gate = createRig({ mission: flatMission({ zones: [{ x0: 0, x1: 600, spawners: [{ x: 200, y: GROUND }], mix: { rusher: 1 }, tollSize: 0 }] }), stats: base({ groundMove: 'blink' }) });
  gate.step(null, 2);
  gate.place(500).step(null, 1);
  gate.step(gate.aim({ dodge: true, moveX: 1 }), 1);
  assert.ok(gate.h.x < 600 - 30, `this side of the gate, at ${gate.h.x}`);

  const edge = createRig({ stats: base({ groundMove: 'blink' }) });
  edge.place(60).step(null, 1);
  edge.step(edge.aim({ dodge: true, moveX: -1 }), 1);
  assert.ok(edge.h.x >= 14);
});

// ---------------------------------------------------------------- stomp

test('stomp: coming down on a head hurts whoever it is, and sends the hero back up with the air moves restored', () => {
  const rig = createRig({ stats: base({ groundMove: 'stomp', airMove: 'airDash' }) });
  const id = rig.spawn(ENEMY.SHOOTER, rig.h.x, GROUND, { inert: true, hp: 1000 });
  const beside = rig.spawn(ENEMY.SHOOTER, rig.h.x + 90, GROUND, { inert: true, hp: 1000 });
  rig.run(0.1);
  rig.place(rig.h.x, GROUND - 200);
  rig.h.airDashUsed = true;
  rig.step(null, 30);
  assert.equal(lost(rig, id), rig.ctx.stats.primary.damage * TUNING.stomp.damageMult, 'once');
  assert.equal(lost(rig, beside), 0, 'and only the one underneath');
  assert.ok(rig.h.vy < 0 || rig.h.y < GROUND - 60, 'on the way up again');
  assert.equal(rig.h.airDashUsed, false);
  assert.equal(rig.h.hp, rig.h.maxHp);
});

test('stomp: jumping up through a crowd, walking into it, or wearing other boots does nothing of the kind', () => {
  const up = createRig({ stats: base({ groundMove: 'stomp' }) });
  const id = up.spawn(ENEMY.SHOOTER, up.h.x + 10, GROUND, { inert: true, hp: 1000 });
  up.run(0.1);
  up.step(() => up.aim({ jump: true }), 12);
  assert.equal(lost(up, id), 0, 'going up');
  const other = createRig({ stats: base({ groundMove: 'dash' }) });
  const under = other.spawn(ENEMY.SHOOTER, other.h.x, GROUND, { inert: true, hp: 1000 });
  other.run(0.1);
  other.place(other.h.x, GROUND - 200).step(null, 40);
  assert.equal(lost(other, under), 0);
});

test('stomp: gets past a shield, and the dodge button is still a dash', () => {
  const rig = createRig({ stats: base({ groundMove: 'stomp' }) });
  const id = rig.spawn(ENEMY.SHOOTER, rig.h.x - 6, GROUND, { inert: true, hp: 1000, elite: 'shielded' });
  rig.enemy(id).facing = 1;
  rig.run(0.1);
  rig.place(rig.h.x, GROUND - 200).step(null, 24);
  assert.ok(lost(rig, id) > 0, 'nobody holds a shield over their head');
  const dash = createRig({ stats: base({ groundMove: 'stomp' }) });
  dash.step(dash.aim({ dodge: true, moveX: 1 }), 1);
  assert.equal(dash.view.heroes[0].anim, 'dodge');
});

// ---------------------------------------------------------------- hover

test('hover: holding jump at the top of a jump stays there, for so long and no longer', () => {
  const rig = createRig({ stats: base({ airMove: 'hover' }) });
  toTheTop(rig);
  const top = rig.h.y;
  rig.step(() => rig.aim({ jump: true, moveX: 1 }), 40);
  assert.ok(Math.abs(rig.h.y - top) < 6, 'neither up nor down');
  assert.equal(rig.view.heroes[0].anim, 'glide');
  assert.ok(rig.h.vx > 300, 'but free to go sideways');
  rig.step(() => rig.aim({ jump: true }), Math.round(TUNING.hover.time * 60));
  assert.equal(rig.h.onGround, true, 'down again');
});

test('hover: letting go drops the hero, and what is left of the time can still be used', () => {
  const rig = createRig({ stats: base({ airMove: 'hover' }) });
  toTheTop(rig);
  rig.step(() => rig.aim({ jump: true }), 20);
  const y0 = rig.h.y;
  rig.step(() => rig.aim(), 8);
  assert.ok(rig.h.y > y0 + 10, 'falling');
  const y1 = rig.h.y;
  rig.step(() => rig.aim({ jump: true }), 10);
  assert.ok(rig.h.y - y1 < 8, 'caught again');
});

// ---------------------------------------------------------------- updraft

test('updraft: jump in the air goes up higher than from the ground, and blows away who is underneath', () => {
  const rig = createRig({ stats: base({ airMove: 'updraft' }) });
  const id = rig.spawn(ENEMY.SHOOTER, rig.h.x + 40, GROUND, { inert: true, hp: 1000 });
  rig.run(0.1);
  toTheTop(rig);
  const from = rig.h.y;
  rig.step(rig.aim(), 2);
  rig.step(rig.aim({ jump: true }), 1);
  let top = rig.h.y;
  rig.step(() => { top = Math.min(top, rig.h.y); return rig.aim(); }, 40); // a tap is enough
  const plain = (880 * 880) / (2 * TUNING.gravity);
  assert.ok(from - top > plain * 1.3, `${(from - top).toFixed(0)} px up, where a jump makes ${plain.toFixed(0)}`);
  assert.ok(rig.enemy(id).x > 440 + 30, 'pushed away');
  assert.ok(Math.abs(1000 - rig.enemy(id).hp - rig.ctx.stats.primary.damage * TUNING.updraft.damageMult) < 1e-6);
});

test('updraft: rests between two, while an air jump of one\'s own comes first', () => {
  const rig = createRig({ stats: base({ airMove: 'updraft', airJumps: 1 }) });
  const press = () => { rig.step(rig.aim(), 3); rig.step(rig.aim({ jump: true }), 1); };
  const jumps = () => rig.fx(FX.JUMP).map((e) => e.kind || 'jump');
  press(); press(); press(); press();
  assert.deepEqual(jumps(), ['jump', 'jump', 'updraft'], 'ground, air, updraft, and then nothing');
  rig.run(1.6);
  assert.equal(rig.h.onGround, true);
  press(); press(); press();
  assert.deepEqual(jumps().slice(3), ['jump', 'jump'], 'not back yet');
  rig.run(TUNING.updraft.rest);
  press(); press(); press();
  assert.equal(jumps().at(-1), 'updraft');
});

// ---------------------------------------------------------------- dive

test('dive: dodge in the air goes down at a slant, untouched at first, and lands with a blast', () => {
  const rig = createRig({ stats: base({ airMove: 'dive' }) });
  toTheTop(rig);
  const { x, y } = rig.h;
  const id = rig.spawn(ENEMY.SHOOTER, x + (GROUND - y) * (TUNING.dive.speedX / TUNING.dive.speedY), GROUND, { inert: true, hp: 1000 });
  rig.step(rig.aim(), 1);
  rig.step(rig.aim({ dodge: true, moveX: 1 }), 1);
  assert.equal(rig.view.heroes[0].invuln, true);
  rig.step(() => rig.aim(), 5);
  assert.ok(rig.h.x > x + 20 && rig.h.y > y + 40, 'forward and down');
  rig.run(0.5);
  assert.equal(rig.h.onGround, true);
  assert.equal(rig.fx(FX.EXPLODE).filter((e) => e.kind === 'dive').length, 1);
  assert.equal(lost(rig, id), rig.ctx.stats.primary.damage * TUNING.dive.damageMult);
});

test('dive: on the ground the dodge button does what the boots do', () => {
  const rig = createRig({ stats: base({ airMove: 'dive', groundMove: 'slide' }) });
  rig.step(rig.aim({ dodge: true, moveX: 1 }), 1);
  assert.equal(rig.view.heroes[0].anim, 'slide');
});
