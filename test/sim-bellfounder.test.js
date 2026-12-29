// The Bellfounder, who hung every one of them: what he does, in which phase, and that it can all be seen coming.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DT, ENEMY, FX } from '../src/shared/contracts.js';
import { ENEMIES } from '../src/data/enemies.js';
import { TUNING } from '../src/data/tuning.js';
import { createRig, flatMission, makeInput } from '../src/sim/testkit.js';
import { testHeroStats } from '../src/sim/session.js';

const GROUND = 600;
const W = 1600;
const def = ENEMIES[ENEMY.BELLFOUNDER];
const tank = (over) => ({ ...testHeroStats('fletcher'), maxHealth: 1e9, ...over });
const field = () => flatMission({
  faction: 'army', width: W,
  zones: [{
    x0: 0, x1: W, mix: { rusher: 1 }, tollSize: 4,
    spawners: [{ x: 300, y: GROUND, phase: 1 }, { x: 1300, y: GROUND, phase: 1 }, { x: 800, y: GROUND, phase: 2 }],
    lock: { type: 'slay', enemy: 'bellfounder', elite: null, healthMult: 1, scale: 1, name: 'the Bellfounder' },
    phases: [{ below: 2 / 3 }, { below: 1 / 3 }],
  }],
  start: { x: 820 },
  end: { x: W - 5 }, // so that it is not over when he is
});
function meet({ stats = tank(), dx = -300, healthMult = 1 } = {}) {
  const mission = field();
  mission.zones[0].lock.healthMult = healthMult;
  const rig = createRig({ mission, stats });
  rig.boss = () => rig.H.enemies.find((e) => e.type === ENEMY.BELLFOUNDER);
  rig.states = [];
  rig.stand = (at = dx) => () => {
    const b = rig.boss();
    if (b && rig.states.at(-1) !== b.state) rig.states.push(b.state);
    if (b) rig.place(b.x + (Math.abs(at) > 200 && b.x < W / 2 ? -at : at));
    return null;
  };
  rig.wear = (share) => { const b = rig.boss(); rig.horde.hurt(b.id, b.hp - b.maxHp * share); };
  rig.until = (state, seconds = 40, act = rig.stand()) => { const end = rig.ticks + seconds * 60; while (rig.ticks < end && rig.boss().state !== state) rig.step(act); assert.equal(rig.boss().state, state, rig.states.join(' ')); };
  rig.run(1.2, rig.stand());
  return rig;
}

test('bellfounder: he appears as the champion, pours, rings a peal, and swings the ladle at whoever is close', () => {
  const rig = meet();
  assert.equal(rig.view.hud.objective.target, ENEMY.BELLFOUNDER);
  rig.run(20, rig.stand(-300));
  assert.ok(rig.states.includes('pour') && rig.states.includes('peal'), rig.states.join(' '));
  assert.ok(!rig.states.includes('muster'), 'the rest he keeps for later');
  rig.run(8, rig.stand(-90));
  assert.ok(rig.states.includes('windup') && rig.states.includes('attack'), rig.states.join(' '));
});

test('bellfounder: bronze runs along the floor the way he is facing, where it was marked, burns for a while, and misses a ledge', () => {
  const rig = meet();
  rig.until('pour');
  const b = rig.boss();
  const { facing } = b;
  rig.step(null, 4);
  const marks = rig.view.areas.filter((a) => a.by === 'pour').map((a) => a.x);
  assert.ok(marks.length >= 5 && marks.every((x) => (x - b.x) * facing > 0), `${marks}`);
  assert.equal(rig.H.hazards.length, 0, 'none of it yet');
  const pools = new Map(); // where it burnt, and for how long
  const watch = () => { for (const z of rig.H.hazards) pools.set(Math.round(z.x), (pools.get(Math.round(z.x)) || 0) + DT); return null; };
  while (rig.H.hazards.length < 3) { rig.step(null); watch(); }
  const at = rig.H.hazards[2].x;
  const over = (lift) => { rig.h.hp = rig.h.maxHp; rig.ctx.totals.hurtBy.fire = 0; for (let i = 0; i < 8; i++) { rig.place(at, GROUND - lift); rig.step(null); watch(); } return rig.ctx.totals.hurtBy.fire; };
  assert.equal(over(120), 0);
  assert.ok(over(0) > 0);
  rig.run(def.pourEvery * marks.length + def.moltenTime + 0.2, watch);
  assert.deepEqual([...pools.keys()].sort(), marks.map(Math.round).sort(), 'where he said');
  assert.equal(rig.H.hazards.length, 0, 'it sets');
  assert.ok([...pools.values()].every((t) => t < 0.75), 'and soon enough for one jump to clear it');
});

test('bellfounder: after pouring he has to see to his ladle, which is the time to hit him', () => {
  const rig = meet();
  rig.until('pour');
  rig.until('stun', 5);
  const from = rig.H.t;
  while (rig.boss().state === 'stun') rig.step(rig.stand());
  assert.ok(rig.H.t - from > def.empty - 0.1, `${rig.H.t - from}`);
});

test('bellfounder: a peal crosses the floor one bell after another, all of them marked, and one is missing', () => {
  const rig = meet();
  rig.until('peal');
  const marks = new Map();
  rig.run(def.peal * 14 + def.fuse + 1, () => { for (const a of rig.view.areas) if (a.by === 'bell' && !marks.has(a.id)) marks.set(a.id, { x: a.x, t: rig.H.t, ttl: a.ttl }); return null; });
  const all = [...marks.values()].sort((a, b) => a.t - b.t);
  const xs = all.map((m) => m.x);
  const dir = Math.sign(xs.at(-1) - xs[0]);
  for (let i = 1; i < xs.length; i++) assert.ok((xs[i] - xs[i - 1]) * dir > 0, 'in order');
  const gaps = xs.slice(1).map((x, i) => Math.abs(x - xs[i]));
  const step = Math.min(...gaps);
  assert.equal(gaps.filter((g) => g > step * 1.5).length, 1, `one gap: ${gaps.map(Math.round)}`);
  assert.ok(all.every((m) => m.ttl > 0.7), 'time to see them');
  assert.ok(rig.fx(FX.EXPLODE).filter((e) => e.kind === ENEMY.BELLFOUNDER).length >= xs.length);
});

test('bellfounder: from two thirds he hangs small bells that ring for more of them, until somebody hits them', () => {
  const rig = meet();
  rig.wear(0.6);
  rig.until('muster', 60);
  rig.run(def.musterTime + 0.2, rig.stand());
  const bells = () => rig.view.traps.filter((p) => p.kind === 'muster');
  assert.equal(bells().length, def.musters[1]);
  for (const e of [...rig.H.enemies]) if (e.type !== ENEMY.BELLFOUNDER) rig.horde.hurt(e.id, 1e9);
  const before = rig.H.counters.spawned;
  rig.run(TUNING.traps.muster.every * 2 + 0.5, rig.stand());
  const came = rig.H.counters.spawned - before;
  assert.ok(came >= 2, `${came} came`);
  const hung = bells().map((p) => p.id);
  for (const id of hung) rig.H.reportFrom('h1', { enemyId: id, damage: 1e6 });
  rig.run(1.5, rig.stand());
  assert.deepEqual(bells().filter((p) => hung.includes(p.id)), []);
});

test('bellfounder: when he goes, so does everything he hung', () => {
  const rig = meet();
  rig.wear(0.6);
  rig.run(2, rig.stand());
  rig.wear(0.2);
  rig.until('muster', 60);
  rig.run(def.musterTime + 0.2, rig.stand());
  assert.equal(rig.view.traps.length, def.musters[2]);
  rig.horde.hurt(rig.boss().id, 1e9);
  rig.run(1.5, () => makeInput());
  assert.equal(rig.view.traps.length, 0);
});

test('bellfounder: every other realm\'s boss has a phase to open tents in, and so has he', () => {
  const rig = meet();
  rig.wear(0.6);
  rig.run(2, rig.stand());
  assert.equal(rig.H.spawners.length, 2);
  rig.wear(0.3);
  rig.run(0.2, rig.stand());
  assert.equal(rig.H.spawners.length, 3);
});

test('bellfounder: a small bell that comes down where he is has him dazed for a moment, and that is told; beside him it does nothing of the kind', () => {
  const caught = (dx) => {
    const rig = meet({ healthMult: 11 }); // as much as he has in the tower
    rig.wear(0.6);
    rig.until('muster');
    rig.until('move');
    const [bell] = rig.H.traps;
    const b = rig.boss();
    Object.assign(b, { x: bell.x + dx, vx: 0 });
    rig.H.reportFrom('h1', { enemyId: bell.id, damage: 1e6 });
    let time = 0;
    let what = null;
    rig.run(4, () => { if (b.state === 'stun' && b.last !== 'pour') { time += DT; what = rig.view.enemies.find((e) => e.id === b.id).caught || what; } b.vx = 0; return rig.stand()(); });
    return { time, what, told: rig.fx(FX.CAUGHT).map((e) => e.kind) };
  };
  const { time, what, told } = caught(0);
  assert.ok(Math.abs(time - TUNING.traps.muster.daze) < 0.1 && Math.abs(time - 1.5) < 0.1, `${time} s`);
  assert.equal(what, 'muster');
  assert.deepEqual(told, ['muster']);
  assert.deepEqual(caught(110).told, []);
});

test('bellfounder: a small bell that comes down on him while he says what comes next does not stop him saying it', () => {
  const rig = meet();
  rig.wear(0.6);
  rig.until('muster');
  rig.until('move');
  const [bell] = rig.H.traps;
  rig.run(0.2, rig.stand());
  rig.wear(0.3);
  rig.until('muster', 3);
  Object.assign(rig.boss(), { x: bell.x });
  rig.H.reportFrom('h1', { enemyId: bell.id, damage: 1e6 });
  rig.run(0.6, rig.stand());
  assert.equal(rig.boss().state, 'muster');
  assert.deepEqual(rig.fx(FX.CAUGHT), []);
});
