// What stands or hangs about to be set off among the horde: barrels, hanging loads. And beds, which are for jumping on.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ENEMY, FX } from '../src/shared/contracts.js';
import { TUNING } from '../src/data/tuning.js';
import { createRig, flatMission, makeInput } from '../src/sim/testkit.js';
import { testHeroStats } from '../src/sim/session.js';
import { createThumbAim } from '../src/touch/aim.js';

const GROUND = 600;
const T = TUNING.traps;
const field = (over) => flatMission({ barrels: [{ x: 900, y: GROUND }], ...over });
const trap = (rig, i = 0) => rig.H.traps[i];
const shoot = (rig, dy = 6) => (tick, r) => r.aim({ fire: tick % 20 < 12 }, 300, dy);

test('barrels: a few hits light one, and it bursts among the horde to the credit of whoever hit it', () => {
  const rig = createRig({ mission: field() });
  rig.place(600);
  rig.run(0.1);
  const near = [rig.spawn('rusher', 960, GROUND, { inert: true }), rig.spawn('shooter', 840, GROUND, { inert: true })];
  const far = rig.spawn('rusher', 900 + T.barrel.blastRadius + 60, GROUND, { inert: true });
  const { hp } = rig.view.traps[0];
  assert.equal(hp, 1);
  rig.horde.debug.reportFrom('h1', { enemyId: trap(rig).id, damage: T.barrel.health * 0.6, fromX: 600 });
  rig.run(1);
  assert.equal(rig.view.traps.length, 1, 'one knock does not do it');
  assert.ok(rig.view.traps[0].hp < 0.5);
  rig.horde.debug.reportFrom('h1', { enemyId: trap(rig).id, damage: T.barrel.health * 0.6, fromX: 600 });
  rig.run(T.barrel.fuse / 4);
  assert.equal(rig.view.traps[0].state, 'fuse', 'there is a moment to see it coming');
  rig.run(T.barrel.fuse);
  assert.equal(rig.view.traps.length, 0);
  for (const id of near) assert.equal(rig.enemy(id), null, 'gone');
  assert.ok(rig.enemy(far));
  assert.equal(rig.view.hud.kills, 2);
  assert.ok(rig.fx(FX.EXPLODE).some((e) => e.kind === 'barrel'));
});

test('barrels: every way of hitting things hits one, and it does the hero no harm', () => {
  const rig = createRig({ mission: field() });
  rig.place(700);
  rig.run(0.1);
  rig.run(4, shoot(rig));
  assert.equal(rig.view.traps.length, 0, 'arrows');
  assert.equal(rig.h.hp, rig.h.maxHp);
  for (const cls of ['reaver', 'warden', 'hexer']) {
    const other = createRig({ mission: field(), stats: testHeroStats(cls) });
    other.place(868);
    other.run(0.1);
    other.run(5, shoot(other));
    assert.equal(other.view.traps.length, 0, cls);
    assert.equal(other.h.hp, other.h.maxHp, `${cls}, standing next to it`);
  }
});

test('barrels: the hit that lights one sends it rolling the way it was hit, and it bursts on whoever it meets', () => {
  const rig = createRig({ mission: field() });
  rig.place(700);
  rig.run(0.1);
  const id = rig.spawn('rusher', 990, GROUND, { inert: true });
  rig.horde.debug.reportFrom('h1', { enemyId: trap(rig).id, damage: 1e6, fromX: 700 });
  rig.run(0.1);
  assert.equal(rig.view.traps[0].state, 'fuse');
  assert.ok(rig.view.traps[0].x > 915, `it is at ${rig.view.traps[0].x}`);
  rig.run(T.barrel.fuse / 2);
  assert.equal(rig.view.traps.length, 0, 'before its time is up');
  assert.equal(rig.enemy(id), null);
  const barged = createRig({ mission: field() });
  barged.horde.debug.reportFrom('h1', { enemyId: trap(barged).id, damage: 0, cause: 'through', knockX: -400 });
  barged.run(0.1);
  assert.ok(barged.view.traps[0].state === 'fuse' && barged.view.traps[0].x < 900, 'whoever barges into one does not have to hit it three times');
});

test('barrels: on the level one does not get far, and down a bank it goes on to the bottom', () => {
  const roll = (ramps) => {
    const rig = createRig({ mission: field({ barrels: [{ x: 1000, y: ramps ? GROUND - 100 : GROUND }], ramps, platforms: ramps ? [{ x: 900, y: GROUND - 100, w: 160, h: 100, oneWay: false }] : [] }) });
    rig.horde.debug.reportFrom('h1', { enemyId: trap(rig).id, damage: 1e6, fromX: 900 });
    rig.run(3);
    const [bang] = rig.fx(FX.EXPLODE);
    return { far: bang.x - 1000, y: bang.y };
  };
  const flat = roll();
  const hill = roll([{ x: 1060, w: 240, y0: GROUND - 100, y1: GROUND, oneWay: false }]);
  assert.ok(flat.far > 60 && flat.far < T.barrel.blastRadius, `${flat.far}`);
  assert.ok(hill.far > 300, `${hill.far} against ${flat.far}`);
  assert.equal(hill.y, flat.y, 'at the bottom');
});

test('barrels: one lights the next, a burster lights one too, and a grave feels it', () => {
  const mission = field({
    barrels: [{ x: 900, y: GROUND }, { x: 1020, y: GROUND }],
    zones: [{ x0: 0, x1: 5600, spawners: [{ x: 1140, y: GROUND }], mix: { rusher: 1 }, tollSize: 0 }],
  });
  const rig = createRig({ mission });
  rig.place(300);
  rig.run(0.1);
  const [grave] = rig.H.spawners;
  rig.spawn('burster', 860, GROUND, { state: 'fuse' });
  rig.run(2);
  assert.equal(rig.view.traps.length, 0);
  assert.ok(grave.hp < grave.maxHp && grave.hp > grave.maxHp * 0.4, `the grave has ${grave.hp} of ${grave.maxHp}`);
});

test('loads: a hit brings one down on whoever is under it', () => {
  const rig = createRig({ mission: flatMission({ loads: [{ x: 900, y: GROUND - 260 }] }) });
  rig.place(700);
  rig.run(1);
  assert.equal(rig.view.traps[0].state, 'hang');
  assert.equal(rig.view.traps[0].y, GROUND - 260, 'it stays up until then');
  const ids = [ENEMY.RUSHER, ENEMY.BURSTER, ENEMY.SHOOTER].map((t, i) => rig.spawn(t, 860 + i * 40, GROUND, { inert: true }));
  rig.run(0.5, makeInput({ fire: true, aimX: 900, aimY: GROUND - 290 }));
  rig.run(1.5);
  assert.equal(rig.view.traps.length, 0);
  for (const id of ids) assert.equal(rig.enemy(id), null);
  assert.equal(rig.h.hp, rig.h.maxHp);
});

test('traps: they cross a slow, lossy link, and both heroes see the same thing happen', () => {
  const heroes = [{ id: 'h1', stats: testHeroStats('fletcher') }, { id: 'h2', stats: testHeroStats('reaver') }];
  const rig = createRig({ mission: field(), heroes, link: { rateHz: 15, delayMs: 150, loss: 0.05 } });
  rig.place(700);
  rig.run(0.6);
  const id = rig.spawn('rusher', 940, GROUND, { inert: true });
  rig.run(5, shoot(rig));
  assert.equal(rig.enemy(id), null);
  for (const h of ['h1', 'h2']) assert.equal(rig.session.hero(h).view().traps.length, 0, h);
});

test('traps: a thumb that is not dragged does not aim at one, and one that is does', () => {
  const rig = createRig({ mission: field() });
  rig.place(700);
  rig.run(0.2);
  const stats = testHeroStats('fletcher');
  const idle = createThumbAim()(rig.view, stats, null, 0);
  assert.equal(idle.aimY, rig.h.y - 34, 'straight ahead');
  const at = createThumbAim()(rig.view, stats, 0.05, 0);
  assert.equal(at.aimX, 900);
});

test('beds: a jump from one goes about twice as high, however briefly the button is held, and walking over one is only walking', () => {
  const mission = flatMission({ beds: [{ x: 900, y: GROUND }] });
  const height = (x, hold) => {
    const rig = createRig({ mission, stats: { ...testHeroStats('fletcher'), airJumps: 0 } });
    rig.place(x);
    rig.run(0.1);
    let top = GROUND;
    const from = rig.ticks;
    rig.step((tick, r) => { top = Math.min(top, r.h.y); return makeInput({ jump: tick - from < hold }); }, 70);
    return { up: GROUND - top, rig };
  };
  const plain = height(600, 40).up;
  const { up, rig } = height(900, 40);
  assert.ok(up > plain * 1.9 && up < plain * 2.4, `${up} against ${plain}`);
  assert.ok(Math.abs(height(900, 2).up - up) < 1, 'a tap goes all the way up');
  assert.equal(rig.fx(FX.JUMP)[0].kind, 'bed');
  const walker = createRig({ mission });
  walker.place(820);
  walker.run(0.1);
  walker.step((tick, r) => { assert.equal(r.h.y, GROUND); return makeInput({ moveX: 1 }); }, 40);
});
