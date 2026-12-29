// The Sexton, who guards the Barrowfields' bell: what he does, in which phase, and that it can all be seen coming.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ENEMY, FX } from '../src/shared/contracts.js';
import { CLASS_IDS } from '../src/data/classes.js';
import { ENEMIES } from '../src/data/enemies.js';
import { MISSIONS, MISSION_ORDER } from '../src/data/missions/index.js';
import { TUNING } from '../src/data/tuning.js';
import { botInput } from '../src/sim/bot.js';
import { createRig, flatMission, makeInput } from '../src/sim/testkit.js';
import { testHeroStats } from '../src/sim/session.js';

const GROUND = 600;
const def = ENEMIES[ENEMY.SEXTON];
const tank = (over) => ({ ...testHeroStats('fletcher'), maxHealth: 1e9, ...over });
const ROPES = [{ x: 600, y: GROUND - 200 }, { x: 1400, y: GROUND - 200 }];
const field = (more = {}) => flatMission({
  width: 2000,
  ropes: ROPES,
  zones: [{
    x0: 0, x1: 2000, mix: { rusher: 1 }, tollSize: 4,
    spawners: [{ x: 400, y: GROUND, phase: 1 }, { x: 1600, y: GROUND, phase: 1 }, { x: 900, y: GROUND, phase: 2 }],
    lock: { type: 'slay', enemy: 'sexton', elite: null, healthMult: 6, scale: 1, name: 'the Sexton' },
    phases: [{ below: 2 / 3 }, { below: 1 / 3 }],
  }],
  start: { x: 1100 },
  end: undefined,
  ...more,
});
/** A rig with the Sexton up, and a hero held at `dx` from him. Records every state he goes through. */
function meet({ stats = tank(), quiet = true, dx = -300, mission = field(), seed } = {}) {
  const rig = createRig({ mission, stats, quiet, seed });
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
  assert.ok(!rig.states.includes('under') && !rig.states.includes('ring') && !rig.states.includes('pull'), 'the rest he keeps for later');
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
  rig.horde.hurt(b.id, b.maxHp * 0.34);
  rig.run(0.5, rig.stand());
  assert.equal(rig.view.spawners.length, 3);
  rig.run(20, rig.stand(-330));
  assert.ok(rig.states.includes('pull'), `and in the last phase he keeps ringing: ${rig.states.join(' ')}`);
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

// ---- his earth

/** Bring him to `phase`, and have him say what he has to say about it. */
function reach(rig, phase) {
  for (let n = 1; n <= phase; n++) {
    rig.horde.hurt(rig.boss().id, rig.boss().maxHp * 0.34);
    rig.run(3, rig.stand());
  }
}
/** Run until he is in `state`, with the hero held by `stay` meanwhile. */
function until(rig, state, stay = rig.stand(-330), most = 60) {
  for (let i = 0; i < most * 60 && rig.boss().state !== state; i++) rig.step(stay);
  assert.equal(rig.boss().state, state, `in ${most} s`);
}

test('sexton: he leaves fresh earth where he goes in and where he comes up, and it takes hold of whoever stands about on it', () => {
  const rig = meet();
  assert.deepEqual(rig.view.plots, []);
  reach(rig, 1);
  until(rig, 'under');
  const from = rig.boss().x;
  rig.run(def.sink + 0.1, () => { rig.place(1000 + Math.sign(1000 - from) * 300); return null; });
  assert.deepEqual(rig.view.plots.map((p) => [p.x, p.w, p.y]), [[from - 60, 120, GROUND]], 'where he went in');
  until(rig, 'stun', () => { rig.place(1000 + Math.sign(1000 - from) * 300); return null; });
  rig.step(null);
  const up = rig.boss().x;
  assert.ok(Math.abs(up - from) > 200);
  assert.deepEqual(rig.view.plots.map((p) => p.x), [from - 60, up - 60], 'and where he came up');

  rig.boss().x = from < 1000 ? 1900 : 100;
  rig.place(up);
  rig.run(0.7, makeInput());
  assert.equal(rig.ctx.pub.held, 1, 'the hands have the hero');
  rig.run(0.2, makeInput({ moveX: 1 }));
  assert.ok(rig.h.vx < 0.5 * rig.ctx.stats.moveSpeed, `${rig.h.vx} px/s`);
  rig.place(up, GROUND - 120);
  rig.run(0.05, makeInput());
  assert.equal(rig.ctx.pub.held, 0, 'not in the air');
});

test('sexton: his earth is six at most, never half the floor, never a ledge, and gone when he is', () => {
  const tower = MISSIONS['barrowfields-5'];
  const n = tower.zones.findIndex((z) => z.lock.enemy === ENEMY.SEXTON);
  const { floor } = tower.zones[n];
  const mission = { ...tower, groundY: floor, platforms: tower.platforms.filter((p) => p.y < floor), zones: tower.zones.slice(n) };
  for (const seed of [1, 2]) {
    const rig = createRig({ mission, stats: tank(), seed });
    const boss = () => rig.H.enemies.find((e) => e.type === ENEMY.SEXTON);
    let at = 0;
    let most = 0;
    const wander = () => { // all over the place, ledges and ends included
      if (rig.ticks % 150 === 0) at = 30 + ((rig.ticks * 7919 * seed) % 1540);
      rig.place(at, rig.ticks % 300 < 150 ? floor : floor - 120);
      return null;
    };
    rig.run(1.2, wander);
    boss().hp = boss().maxHp * 0.3;
    for (let i = 0; i < 60 * 120; i++) {
      rig.step(wander);
      const { plots } = rig.view;
      most = Math.max(most, plots.length);
      let covered = 0;
      for (let x = 0; x < mission.width; x++) if (plots.some((p) => x >= p.x && x < p.x + p.w)) covered++;
      assert.ok(covered < mission.width / 2, `${covered} px of it`);
      for (const p of plots) assert.ok(p.y === floor && p.x >= 0 && p.x + p.w <= mission.width, `${p.x}, ${p.y}`);
    }
    assert.equal(most, def.earth.most);
    rig.horde.hurt(boss().id, 1e9);
    rig.run(0.1, wander);
    assert.deepEqual(rig.view.plots, [], 'it settles');
  }
});

test('sexton: where there is fresh earth already the hands have him, and he is dazed for it; the hole he has just gone down by does not count', () => {
  const rig = meet();
  reach(rig, 1);
  /** He goes down where he is and comes up at `x`; how long he is dazed, and whether by the ground. */
  const digTo = (x) => {
    until(rig, 'under', () => { rig.place(x); return null; });
    until(rig, 'stun', () => { rig.place(x); return null; });
    rig.step(null);
    const { caught } = rig.view.enemies.find((e) => e.id === rig.boss().id);
    let time = 0;
    while (rig.boss().state === 'stun') { rig.step(() => { rig.place(x); return null; }); time += 1 / 60; }
    return { time, caught };
  };
  const near = (a, b) => assert.ok(Math.abs(a - b) < 0.1, `${a} s, for ${b}`);
  rig.boss().x = 500;
  const first = digTo(1000);
  assert.equal(first.caught, null);
  near(first.time, def.recover);
  assert.equal(rig.fx(FX.CAUGHT).length, 0);
  rig.boss().x = 1500;
  const second = digTo(1030);
  assert.equal(second.caught, 'earth', 'he was here before');
  near(second.time, def.earth.daze);
  assert.deepEqual(rig.fx(FX.CAUGHT).map((e) => e.kind), ['earth'], 'and every hero is told, once');
  assert.equal(rig.view.plots.length, 3, 'he leaves no more of it');
  rig.boss().x = 1800;
  rig.boss().last = null;
  const third = digTo(1800);
  assert.equal(third.caught, null, 'up again by the way he went down');
  near(third.time, def.recover);
});

test('sexton: a hero of any class who waits on his earth for him can be off it in time, by a jump', () => {
  const LATE = 0.3; // seconds before anybody does anything about it
  for (const classId of CLASS_IDS) {
    for (const jumps of [true, false]) {
      const stats = { ...testHeroStats(classId), maxHealth: 1e9 };
      const rig = meet({ stats });
      reach(rig, 1);
      rig.boss().x = 500;
      const wait = () => { if (Math.abs(rig.h.x - 1000) > 1) rig.place(1000); return makeInput(); };
      until(rig, 'under', wait);
      rig.H.plots.push({ id: 9999, x: 940, w: 120, y: GROUND });
      until(rig, 'fuse', wait);
      assert.equal(rig.ctx.pub.held, 1, 'it has hold of the hero');
      rig.run(LATE, wait);
      const hurt = rig.ctx.totals.hurtBy.blast || 0;
      rig.run(def.fuse - LATE + 0.1, () => makeInput({ moveX: 1, jump: jumps }));
      assert.equal(rig.boss().state, 'stun');
      assert.equal(rig.view.enemies.find((e) => e.id === rig.boss().id).caught, 'earth');
      assert.equal((rig.ctx.totals.hurtBy.blast || 0) > hurt, !jumps, `${classId}, ${jumps ? 'jumping' : 'on foot'}`);
    }
  }
});

// ---- his ropes

const ropes = (rig) => rig.view.traps.filter((p) => p.kind === 'rope');
/** Somebody hits the rope at `x`. */
const cut = (rig, x) => rig.H.reportFrom('h1', { enemyId: ropes(rig).find((p) => p.x === x).id, damage: 5 });

test('sexton: he rings at a rope, the nearer one, and walks there to do it', () => {
  const rig = meet();
  assert.deepEqual(ropes(rig).map((p) => [p.x, p.y, p.state]), ROPES.map(({ x, y }) => [x, y, 'hang']));
  reach(rig, 2);
  const b = rig.boss();
  for (const [from, to] of [[300, 600], [900, 600], [1100, 1400], [1900, 1400]]) {
    until(rig, 'move');
    Object.assign(b, { x: from, rings: true }); // it is what he has decided to do next
    const walked = [];
    until(rig, 'pull', () => { walked.push(b.x); return rig.stand(-330)(); }, 8);
    assert.ok(Math.abs(b.x - to) < 12, `from ${from} to ${b.x}`);
    walked.forEach((x, i) => assert.ok(i === 0 || Math.abs(x - walked[i - 1]) < 5, 'on foot'));
    const ripples = rig.fx(FX.SHOT).filter((e) => e.kind === 'ripple').length;
    rig.run(def.pullTime, rig.stand(-330));
    assert.equal(rig.fx(FX.SHOT).filter((e) => e.kind === 'ripple').length, ripples + 2 * def.pulls.length, 'one each way along the floor, at every pull');
  }
});

test('sexton: a hit on the rope he is ringing brings the bell down on him, and that hurts and dazes', () => {
  const rig = meet();
  reach(rig, 2);
  until(rig, 'pull');
  const b = rig.boss();
  const { hp } = b;
  const ripples = rig.fx(FX.SHOT).filter((e) => e.kind === 'ripple').length;
  cut(rig, ROPES.reduce((a, r) => (Math.abs(r.x - b.x) < Math.abs(a.x - b.x) ? r : a)).x);
  let time = 0;
  rig.run(1, rig.stand(-330));
  assert.equal(b.state, 'stun');
  assert.ok(b.hp < hp, 'it hurts');
  assert.equal(rig.view.enemies.find((e) => e.id === b.id).caught, 'bell');
  assert.deepEqual(rig.fx(FX.CAUGHT).map((e) => e.kind), ['bell']);
  assert.equal(rig.fx(FX.SHOT).filter((e) => e.kind === 'ripple').length, ripples, 'and there was nothing left to ring');
  while (b.state === 'stun') { rig.step(rig.stand(-330)); time += 1 / 60; }
  assert.ok(time > TUNING.traps.bell.daze - 1 && time < TUNING.traps.bell.daze, `${time} s of it left after the first`);
  assert.equal(ropes(rig).length, 1);
  assert.ok(!rig.view.traps.some((p) => p.kind === 'bell'), 'each falls once');
});

test('sexton: what is shot at a rope that he is not ringing goes by it, and one that he has just let go of is only gone', () => {
  const rig = meet({ stats: tank({ primary: { ...tank().primary, damage: 1, interval: 0.1 } }) });
  reach(rig, 2);
  const b = rig.boss();
  const shoot = () => { rig.place(ROPES[0].x - 300); return rig.aim({ fire: true }, 300, -290); }; // over his head
  const beyond = rig.spawn('brute', ROPES[0].x + 130, GROUND - 380, { inert: true });
  const from = rig.enemy(beyond).hp;
  rig.run(1, () => { b.x = 1200; b.cd = 1; rig.enemy(beyond).y = GROUND - 380; rig.enemy(beyond).vy = 0; return shoot(); });
  assert.ok(rig.enemy(beyond).hp < from, 'the arrows get to what is behind it');
  assert.equal(ropes(rig).length, 2);
  rig.horde.hurt(beyond, 1e9);

  Object.assign(b, { x: ROPES[0].x, rings: true, cd: 0 });
  until(rig, 'pull', shoot, 5);
  for (let i = 0; i < 60 && ropes(rig).length === 2; i++) rig.step(shoot);
  assert.deepEqual(ropes(rig).map((p) => p.x), [ROPES[1].x], 'now one of them has it');

  until(rig, 'move');
  cut(rig, ROPES[1].x); // news of it was a while on its way
  const { hp } = b;
  const told = rig.fx(FX.CAUGHT).length;
  rig.run(1.5, () => { b.x = ROPES[1].x + 200; return rig.stand()(); });
  assert.equal(rig.view.traps.length, 0);
  assert.equal(b.hp, hp);
  assert.equal(rig.fx(FX.CAUGHT).length, told, 'it lands on nobody');
});

test('sexton: in the last phase the first thing he does is ring, and he hurries to it, as he does for nothing else', () => {
  for (const seed of [1, 2, 3]) {
    const rig = meet({ seed });
    reach(rig, 1);
    until(rig, 'move');
    let fastest = 0;
    rig.run(20, () => { if (rig.boss().state === 'move') fastest = Math.max(fastest, Math.abs(rig.boss().vx)); return rig.stand(-330)(); });
    assert.ok(fastest <= def.speedMax, `${fastest} px/s`);
    until(rig, 'move');
    rig.horde.hurt(rig.boss().id, rig.boss().maxHp);
    rig.states.length = 0;
    until(rig, 'pull', () => { fastest = Math.max(fastest, Math.abs(rig.boss().vx)); return rig.stand(-330)(); }, 12);
    assert.deepEqual(rig.states.filter((s) => s !== 'move'), ['ring'], 'nothing in between');
    assert.ok(fastest > def.speedMax + 10, `${fastest} px/s`);
  }
});

test('sexton: two ropes hang over his floor and no other, in the gaps between the ledges', () => {
  const mission = MISSIONS['barrowfields-5'];
  const { floor } = mission.zones.find((z) => z.lock.enemy === 'sexton');
  assert.equal(mission.ropes.length, 2);
  for (const p of mission.ropes) {
    assert.ok(floor - p.y > ENEMIES.sexton.hitH, 'over his head, or whoever hits him hits it');
    assert.ok(mission.platforms.filter((q) => q.y < floor && q.y > p.y - TUNING.traps.rope.h).every((q) => q.x + q.w <= p.x - TUNING.traps.bell.w / 2 || q.x >= p.x + TUNING.traps.bell.w / 2), `nothing in the way of the bell at ${p.x}`);
  }
  assert.ok(MISSION_ORDER.every((id) => id === mission.id || !MISSIONS[id].ropes));
});

test('sexton: a stand-in told to makes for his earth while he digs, and for the rope while he rings', () => {
  const rig = meet();
  reach(rig, 1);
  until(rig, 'under');
  rig.H.plots.push({ id: 9999, x: 1040, w: 120, y: GROUND });
  rig.boss().x = 1700;
  rig.place(900);
  for (let i = 0; i < 300 && rig.boss().state === 'under'; i++) rig.step(botInput(rig.view, rig.ctx.stats, { earth: true }));
  rig.run(def.fuse + 0.1, () => botInput(rig.view, rig.ctx.stats, { earth: true }));
  assert.equal(rig.view.enemies.find((e) => e.id === rig.boss().id).caught, 'earth');
  assert.equal(rig.ctx.totals.hurtBy.blast || 0, 0, 'and is off it in time');

  until(rig, 'move');
  reach(rig, 1);
  until(rig, 'pull', () => { rig.place(rig.boss().x - 330); return null; });
  for (let i = 0; i < 120 && rig.boss().state === 'pull'; i++) rig.step(botInput(rig.view, rig.ctx.stats, { bells: true }));
  assert.equal(ropes(rig).length, 1);
  assert.equal(rig.boss().caught, 'bell');
});

test('sexton: with one rope gone he goes to the other; with both gone he cannot ring, and digs more often; the ring that opens a phase stays', () => {
  const seen = (gone) => {
    const count = { under: 0, pull: 0, throw: 0 };
    for (const seed of [1, 2, 3]) {
      const rig = meet({ seed, mission: field({ ropes: ROPES.slice(gone) }) });
      reach(rig, 1);
      rig.states.length = 0;
      reach(rig, 1);
      assert.ok(rig.states.includes('ring'), 'he has a handbell for that');
      rig.states.length = 0;
      rig.run(90, rig.stand(-330));
      for (const s of rig.states) if (s in count) count[s] += 1;
    }
    return count;
  };
  const [both, one, none] = [seen(0), seen(1), seen(2)];
  assert.ok(both.pull > 8 && one.pull > 8, `${both.pull}, ${one.pull}`);
  assert.equal(none.pull, 0);
  assert.ok(none.under > 1.25 * both.under, `${none.under} times, for ${both.under}`);
});

test('sexton: on his way to one rope he makes for the other if that one goes, and gives it up if both do', () => {
  const rig = meet();
  reach(rig, 2);
  const b = rig.boss();
  const setOut = () => { b.x = 850; b.last = 'throw'; for (let i = 0; i < 3600 && !(b.rings && b.state === 'move'); i++) { b.x = 850; rig.step(rig.stand(-330)); } };
  setOut();
  assert.ok(b.rings);
  cut(rig, ROPES[0].x);
  until(rig, 'pull', rig.stand(-330), 8);
  assert.ok(Math.abs(b.x - ROPES[1].x) < 12);
  rig.run(def.ringTime, rig.stand(-330));
  setOut();
  cut(rig, ROPES[1].x);
  rig.run(0.2, rig.stand(-330));
  assert.ok(!b.rings);
});
