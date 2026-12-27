// The Great Escapement, which guards the bell of the Foundry: what it does, in which phase, and that it can all be seen coming.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ENEMY, FX } from '../src/shared/contracts.js';
import { ENEMIES } from '../src/data/enemies.js';
import { createRig, flatMission } from '../src/sim/testkit.js';
import { testHeroStats } from '../src/sim/session.js';

const GROUND = 600;
const W = 1600;
const def = ENEMIES[ENEMY.ESCAPEMENT];
const tank = (over) => ({ ...testHeroStats('fletcher'), maxHealth: 1e9, ...over });
const field = (over) => flatMission({
  faction: 'clockwork', width: W,
  zones: [{
    x0: 0, x1: W, mix: { rusher: 1 }, tollSize: 4,
    spawners: [{ x: 300, y: GROUND, phase: 1 }, { x: 1300, y: GROUND, phase: 1 }, { x: 800, y: GROUND, phase: 2 }],
    lock: { type: 'slay', enemy: 'escapement', elite: null, healthMult: 1, scale: 1, name: 'the Great Escapement' },
    phases: [{ below: 2 / 3 }, { below: 1 / 3 }],
  }],
  start: { x: 820 },
  end: undefined,
  ...over,
});
/** A rig with the boss up, and a hero held at `dx` from it. Records every state it goes through. */
function meet({ stats = tank(), dx = -300, over } = {}) {
  const rig = createRig({ mission: field(over), stats });
  rig.boss = () => rig.H.enemies.find((e) => e.type === ENEMY.ESCAPEMENT);
  rig.states = [];
  rig.note = () => { const b = rig.boss(); if (b && rig.states.at(-1) !== b.state) rig.states.push(b.state); return b; };
  rig.stand = (at = dx) => () => {
    const b = rig.note();
    if (b) rig.place(b.x + (Math.abs(at) > 200 && b.x < W / 2 ? -at : at)); // with room behind
    return null;
  };
  rig.marks = () => rig.view.areas.filter((a) => a.kind === 'telegraph');
  rig.bangs = () => rig.fx(FX.EXPLODE).filter((e) => e.kind === ENEMY.ESCAPEMENT);
  /** Down to `share` of its health, and past the striking that begins a phase. */
  rig.wear = (share) => { const b = rig.boss(); rig.horde.hurt(b.id, b.hp - b.maxHp * share); };
  rig.until = (state, seconds = 40, act = rig.stand()) => { const end = rig.ticks + seconds * 60; while (rig.ticks < end && rig.boss().state !== state) rig.step(act); assert.equal(rig.boss().state, state, `${rig.states.join(' ')}`); };
  /** The mark it has just put down of itself, once word of it has got here. */
  rig.lowest = () => { let m; for (let i = 0; i < 6 && !m; i++) { rig.step(rig.stand()); m = rig.marks().find((a) => a.by === 'pendulum'); } return m; };
  rig.run(1.2, rig.stand());
  return rig;
}

test('escapement: it appears as the champion, and in the first phase it strikes the hour, and up close brings its pendulum round', () => {
  const rig = meet();
  assert.equal(rig.view.hud.objective.target, ENEMY.ESCAPEMENT);
  rig.run(16, rig.stand(-300));
  assert.ok(rig.states.includes('strike') && rig.bangs().length >= def.strikes[0] * 2, `${rig.states.join(' ')}; ${rig.bangs().length}`);
  assert.ok(!rig.states.includes('reach') && !rig.states.includes('chime'), 'the rest it keeps for later');
  rig.run(8, rig.stand(-90));
  assert.ok(rig.states.includes('windup') && rig.states.includes('attack'), rig.states.join(' '));
});

test('escapement: the pendulum reaches both sides of it, and misses whoever has stepped back or is up on a ledge', () => {
  const struck = (at, lift) => {
    const rig = meet({ dx: -90 });
    rig.ctx.totals.hurtBy.escapement = 0;
    rig.run(10, () => {
      const b = rig.boss();
      const near = b.state === 'attack' || b.state === 'windup';
      rig.place(b.x + (near ? at : -90), GROUND - (near ? lift : 0));
      return null;
    });
    return rig.ctx.totals.hurtBy.escapement || 0;
  };
  assert.ok(struck(-90, 0) >= 1, 'in front');
  assert.ok(struck(90, 0) >= 1, 'and behind');
  assert.equal(struck(-def.reach - 40, 0), 0, 'out of reach');
  assert.equal(struck(-90, 120), 0, 'over it');
});

test('escapement: each weight comes down where it was marked, long enough after for anybody to have left, and one after another', () => {
  const rig = meet();
  rig.until('move');
  rig.until('strike');
  const from = rig.H.t;
  const warned = new Map(); // where a mark is -> how long it has been there
  const landed = [];
  rig.boss().x = 800;
  let x = 420;
  while (rig.H.t < from + 4) {
    const before = rig.bangs().length;
    rig.step(() => { rig.place(x += 1.5); return null; }); // a stroll of 90 px/s
    for (const m of rig.marks()) { assert.equal(m.by, 'weight'); warned.set(Math.round(m.x), (warned.get(Math.round(m.x)) || 0) + 1); }
    for (const b of rig.bangs().slice(before)) landed.push({ x: Math.round(b.x), t: rig.H.t });
  }
  assert.equal(landed.length, def.strikes[0]);
  assert.equal(warned.size, def.strikes[0]);
  for (const b of landed) assert.ok(warned.get(b.x) / 60 >= def.fuse - 0.05, `${b.x} was marked for ${(warned.get(b.x) / 60).toFixed(2)} s`);
  landed.slice(1).forEach((b, i) => { assert.ok(Math.abs(b.t - landed[i].t - def.beat) < 0.04, 'to the beat'); assert.ok(b.x > landed[i].x, `and after whoever it is after: ${JSON.stringify(landed)}`); });
});

test('escapement: standing still under it is a mistake, and running is not', () => {
  const hits = (speed) => {
    const rig = meet();
    let n = 0;
    for (let round = 0; round < 3; round++) {
      rig.until('move');
      rig.until('strike');
      const was = rig.ctx.totals.hurtBy.blast;
      rig.boss().x = 800;
      let x = 400;
      rig.run(3, () => { rig.place(x += speed / 60); return null; });
      n += rig.ctx.totals.hurtBy.blast - was;
    }
    return n;
  };
  assert.ok(hits(0) >= 3, `${hits(0)}`);
  assert.equal(hits(330), 0);
});

test('escapement: at two thirds and one third of its health it strikes, forges open, and it learns something new', () => {
  const rig = meet();
  assert.equal(rig.view.spawners.length, 0);
  rig.wear(0.66);
  rig.run(0.5, rig.stand());
  assert.equal(rig.view.spawners.length, 2);
  assert.equal(rig.boss().state, 'chime');
  rig.until('reach');
  rig.run(20, rig.stand());
  assert.equal(rig.states.filter((s) => s === 'chime').length, 1, `once, for now: ${rig.states.join(' ')}`);
  rig.wear(0.33);
  rig.run(0.5, rig.stand());
  assert.equal(rig.view.spawners.length, 3);
  rig.run(34, rig.stand());
  assert.ok(rig.states.filter((s) => s === 'chime').length > 2, `and from here on it keeps time: ${rig.states.join(' ')}`);
});

test('escapement: tick, half the floor; tock, the other half; there is room to stand each time; and then it has run down', () => {
  const rig = meet();
  rig.wear(0.66);
  rig.until('chime');
  const from = rig.H.t;
  const beats = [];
  while (rig.H.t < from + 4) {
    const n = rig.bangs().length;
    rig.step(rig.stand());
    const now = rig.bangs().slice(n);
    if (now.length > 1) beats.push({ t: rig.H.t, xs: now.map((b) => b.x).sort((a, b) => a - b) });
  }
  assert.equal(beats.length, 2);
  const [tick, tock] = beats;
  assert.ok(Math.abs(tock.t - tick.t - def.tock) < 0.04 && tock.t - tick.t > 1, 'time to cross from one to the other');
  const all = [...tick.xs, ...tock.xs].sort((a, b) => a - b);
  assert.ok(all[0] <= def.weightRadius && all.at(-1) >= W - def.weightRadius);
  for (let i = 1; i < all.length; i++) assert.ok(all[i] - all[i - 1] <= 2 * def.weightRadius + 1, 'between them they leave nothing out');
  for (const { xs } of beats) for (let i = 1; i < xs.length; i++) assert.ok(xs[i] - xs[i - 1] - 2 * def.weightRadius >= 150, 'room for a hero in between');
  assert.ok(rig.states.includes('stun'), rig.states.join(' '));
  assert.ok(def.runDown >= 1.5, 'and that is the time to hit it');
});

test('escapement: it takes hold of the beam, marks where it will be lowest, and swings through there to the other side', () => {
  const rig = meet();
  const b = rig.boss();
  rig.wear(0.66);
  rig.until('reach');
  const x0 = b.x;
  const hero = rig.h.x;
  const mark = rig.lowest();
  assert.ok(mark && Math.abs(mark.x - x0) <= def.swingFar + 1 && Math.sign(mark.x - x0) === Math.sign(hero - x0), 'towards the hero');
  assert.ok(mark.ttl > 1.2, `with ${mark.ttl.toFixed(2)} s to go`);
  rig.ctx.totals.hurtBy.escapement = 0;
  let low = Infinity;
  let at = null;
  const out = () => { rig.note(); if (GROUND - b.y < low && b.state === 'swing') { low = GROUND - b.y; at = b.x; } rig.place(mark.x > W / 2 ? 60 : W - 60); return null; };
  while (b.state === 'reach' || b.state === 'swing') rig.step(out);
  assert.ok(Math.abs(low - def.swingLow) < 4, `down to ${low.toFixed(0)}`);
  assert.ok(Math.abs(at - mark.x) < 30, `at ${at.toFixed(0)}, not ${mark.x.toFixed(0)}`);
  assert.ok(Math.abs(b.x - (2 * mark.x - x0)) < 30, 'as far the other side of it as it began');
  assert.equal(rig.ctx.totals.hurtBy.escapement, 0);
  rig.run(1, out);
  assert.ok(Math.abs(b.y - GROUND) < 1, 'and on its feet again');
});

test('escapement: with ledges about it comes down on the floor all the same, and strikes the floor', () => {
  const ledge = (x) => ({ x, y: GROUND - 120, w: 300, h: 16, oneWay: true });
  const rig = meet({ over: { platforms: [0, 330, 660, 990, 1300].map(ledge) } });
  const b = rig.boss();
  rig.wear(0.66);
  for (let i = 0; i < 4; i++) {
    rig.until('reach');
    rig.until('stun');
    rig.run(0.7, rig.stand());
    assert.ok(Math.abs(b.y - GROUND) < 1, `down at ${Math.round(GROUND - b.y)}`);
    rig.run(0.5, rig.stand());
  }
  rig.run(12, rig.stand());
  for (const bang of rig.bangs()) assert.equal(bang.y, GROUND - 60);
});

test('escapement: knocked off the beam on to a ledge, it gets down before it does anything else, the next phase included', () => {
  for (const left of [0.6, 0.3]) {
    const rig = meet({ over: { platforms: [{ x: 0, y: GROUND - 120, w: W, h: 16, oneWay: true }] } });
    const b = rig.boss();
    rig.wear(0.66);
    rig.until('swing');
    rig.H.reportFrom('h1', { enemyId: b.id, damage: 1, stun: 1 });
    rig.run(0.9, rig.stand());
    assert.equal(Math.round(GROUND - b.y), 120, 'it has landed on it');
    rig.wear(left);
    rig.run(3, () => { if (b.state !== 'move' && b.state !== 'stun') assert.ok(b.y >= GROUND - 1, `${b.state} from ${Math.round(GROUND - b.y)} up`); return rig.stand(-150)(); });
    assert.ok(rig.states.at(-1) !== 'move', 'and then it gets on with it');
  }
});

test('escapement: whoever stays on the mark is hit, and whoever goes over it or is up on a ledge is not', () => {
  const hit = (lift) => {
    const rig = meet();
    rig.wear(0.66);
    rig.until('reach');
    const mark = rig.lowest();
    rig.ctx.totals.hurtBy.escapement = 0;
    rig.run(def.grip + def.swingTime, () => { rig.place(mark.x, GROUND - lift); return null; });
    return rig.ctx.totals.hurtBy.escapement;
  };
  assert.equal(hit(0), 1);
  assert.equal(hit(120), 0);
});

test('escapement: a shove does not move it, frost slows it without stopping it, and what it has marked is called off when it falls', () => {
  const rig = meet();
  const b = rig.boss();
  rig.H.reportFrom('h1', { enemyId: b.id, damage: 1, knockX: 900, cause: 'shove' });
  assert.equal(b.knockT, 0);
  for (let i = 0; i < 12; i++) rig.H.reportFrom('h1', { enemyId: b.id, damage: 1, element: 'frost', elementPower: 1 });
  rig.run(0.1, rig.stand());
  assert.notEqual(b.state, 'frozen');
  assert.ok(b.slow < 0.7);
  rig.until('strike');
  rig.run(def.strikeAt + 0.1, rig.stand());
  assert.ok(rig.marks().length > 0);
  const n = rig.bangs().length;
  rig.horde.hurt(b.id, b.maxHp * 2, { by: 'h1' });
  rig.run(2);
  assert.equal(rig.bangs().length, n);
});

test('escapement: out of the hero\'s sight it does nothing but come closer, in any phase', () => {
  for (const share of [1, 0.5, 0.2]) {
    const rig = meet();
    const b = rig.boss();
    b.hp = b.maxHp * share;
    b.x = 1400;
    rig.run(3, rig.stand()); // whatever it was in the middle of
    b.stunT = 0;
    b.state = 'move';
    b.x = 1400;
    b.y = GROUND;
    const n = rig.bangs().length;
    rig.states.length = 0;
    rig.run(1.6, () => { rig.note(); rig.place(b.x - 760); return null; });
    assert.equal(rig.bangs().length, n, rig.states.join(' '));
    assert.ok(b.x < 1400, `it comes: ${b.x}`);
  }
});
