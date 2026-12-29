// The four props that hold up the roof over the Pit Boss, one of which he fights with: what breaks it, what he does about it, what comes
// down, that it stays down, and that nobody is any the worse off for where it lies.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ENEMY, FX } from '../src/shared/contracts.js';
import { HOLE, ceilingOver } from '../src/shared/view.js';
import { ENEMIES } from '../src/data/enemies.js';
import { TUNING } from '../src/data/tuning.js';
import tower from '../src/data/missions/deepwarren-5.js';
import { arrivalY } from '../src/sim/director.js';
import { heightOn } from '../src/sim/level.js';
import { botInput } from '../src/sim/bot.js';
import { createRig, flatMission, makeInput } from '../src/sim/testkit.js';
import { testHeroStats } from '../src/sim/session.js';

const GROUND = 600;
const ROOF = 480;
const W = 1600;
const T = TUNING.roof;
const def = ENEMIES[ENEMY.PITBOSS];
const PROP = def.breakable.find((p) => !p.stays);
const tank = (over) => ({ ...testHeroStats('fletcher'), maxHealth: 1e9, ...over });
/** The last floor of the tower, on the ground. */
const top = tower.zones.at(-1).floor;
const room = (over = {}) => flatMission({
  faction: 'warren', roof: ROOF, width: W, props: tower.props,
  platforms: tower.platforms.filter((p) => p.y < top).map((p) => ({ ...p, y: p.y - top + GROUND })),
  zones: [{ x0: 0, x1: W, mix: { rusher: 1 }, tollSize: 4, spawners: [], lock: { type: 'slay', enemy: 'pitboss', elite: null, healthMult: 6, scale: 1, name: 'the Pit Boss' }, phases: [{ below: 2 / 3 }, { below: 1 / 3 }] }],
  start: { x: 1100 }, end: undefined, ...over,
});

/** A rig with the Pit Boss up, at `x`, and a hero who is out of harm's way unless a test puts them in it. */
function meet({ x = 1000, stats = tank(), down = [] } = {}) {
  const rig = createRig({ mission: room(), stats });
  rig.boss = () => rig.H.enemies.find((e) => e.type === ENEMY.PITBOSS);
  rig.run(1.2, () => { rig.place(1500, 300); return null; });
  for (const i of down) rig.H.props[i].left = 0.01;
  rig.run(0.1, () => { rig.place(1500, 300); return null; });
  Object.assign(rig.boss(), { x, y: GROUND, stunT: 0, caught: null, state: 'move', cd: 0, hp: rig.boss().maxHp });
  rig.events.length = 0;
  return rig;
}
const stay = (rig, x, y = GROUND) => () => { rig.place(x, y); return null; };
/** What a hero who strikes at the prop, or at him, reports. */
const strike = (rig, share, parts = PROP.bit) => rig.H.reportFrom('h1', { enemyId: rig.boss().id, damage: (rig.boss().maxHp * share) / (1 - def.toughness), parts });
const until = (rig, seconds, hero, done) => { for (let i = 0; i < seconds * 60; i++) { rig.step(typeof hero === 'function' ? hero() : null); if (done()) return i / 60; } return Infinity; };
const caught = (rig) => rig.fx(FX.CAUGHT).map((e) => e.kind);

test('props: hits at the height of the one in his hands break it, at a tenth of his health; lower down they are only for him', () => {
  const rig = meet();
  strike(rig, 0.5, def.breakable.find((p) => p.stays).bit);
  assert.equal(rig.boss().broken, 0, 'he does not break');
  rig.boss().hp = rig.boss().maxHp;
  strike(rig, def.partHealth * 0.9);
  assert.equal(rig.boss().broken, 0);
  const hp = rig.boss().hp;
  strike(rig, def.partHealth * 0.2);
  assert.equal(rig.boss().broken, PROP.bit);
  assert.ok(rig.boss().hp < hp, 'and he feels it all the same');
  rig.run(0.05, stay(rig, 600));
  assert.deepEqual(rig.fx(FX.PART).map((e) => e.kind), ['prop']);
  assert.ok(Math.abs(def.partHealth - 0.1) < 0.03, 'about a tenth');
});

test('props: a shot from the floor is for him, and one from a ledge is for the prop', () => {
  for (const [lift, bit] of [[0, 0], [120, PROP.bit]]) {
    const rig = meet({ x: 800, stats: tank({ primary: { ...testHeroStats('fletcher').primary, damage: 1e4 } }) });
    rig.boss().inert = true;
    const b = rig.boss();
    rig.run(1.5, () => { rig.place(560, GROUND - lift); rig.h.onGround = true; b.hp = b.maxHp; return makeInput({ aimX: b.x, aimY: rig.h.y - 34, fire: true }); });
    assert.equal(b.broken, bit, `from ${lift} up`);
  }
});

test('props: without one he has no blow up close, sends a cart, and goes to the nearest that stands for another', () => {
  const rig = meet({ x: 1000 });
  strike(rig, def.partHealth);
  const states = [];
  const took = until(rig, 6, () => { const b = rig.boss(); if (states.at(-1) !== b.state) states.push(b.state); return stay(rig, b.x - 90)(); }, () => rig.boss().state === 'wrench');
  assert.ok(took < 3, `he is at it after ${took} s`);
  assert.ok(Math.abs(rig.boss().x - 900) < 16, `at the one that was nearest: ${rig.boss().x}`);
  assert.deepEqual(states.filter((s) => s !== 'move'), ['cart'], 'a cart first, and never a blow, with somebody right in front of him');
  rig.step(stay(rig, 1000)(), 3);
  const cart = rig.view.shots.filter((s) => s.kind === 'cart').at(-1); // (he had sent one before the test began)
  assert.ok(Math.abs(cart.x - 900) < 90, `he is at it before the cart is anywhere: ${cart.x}`);
  assert.ok(rig.view.props[2].left > T.falls, 'every hero side is told');
  rig.run(def.wrenchTime + 0.05, stay(rig, 300));
  assert.equal(rig.boss().broken, 0, 'he has one in his hands again');
  strike(rig, def.partHealth * 0.5);
  assert.equal(rig.boss().broken, 0, 'a new one');
});

test('props: a second and a half after it is out that quarter comes down where it is marked, on heroes and on his own people, and he is clear of it', () => {
  const rig = meet({ x: 900 });
  strike(rig, def.partHealth);
  const mob = [860, 1010, 700].map((x) => rig.spawn(ENEMY.RUSHER, x, GROUND, { inert: true }));
  assert.ok(until(rig, 4, stay(rig, 1000), () => rig.boss().state === 'wrench') < 3);
  const out = until(rig, 3, stay(rig, 1000), () => rig.view.areas.some((a) => a.kind === 'telegraph' && a.by === 'roof'));
  assert.ok(Math.abs(out - def.wrenchTime) < 0.1, `marked as soon as it is out: ${out}`);
  const mark = rig.view.areas.find((a) => a.by === 'roof');
  assert.ok(Math.abs(mark.x - 1000) < 1 && mark.r >= 190 && mark.r <= 210, 'that quarter');
  const hp = rig.boss().hp;
  const hits = rig.ctx.totals.hurtBy.blast;
  const down = until(rig, 3, stay(rig, 1000), () => rig.view.props[2].left === 0);
  assert.ok(Math.abs(down - 1.5) < 0.1, `${down} s later`);
  rig.run(0.1, stay(rig, 1000));
  assert.equal(rig.fx(FX.EXPLODE).filter((e) => e.kind === 'roof').length, 1);
  assert.equal(rig.ctx.totals.hurtBy.blast, hits + 1, 'whoever stands there has it on their head');
  assert.deepEqual(mob.map((id) => rig.enemy(id) !== null), [false, false, true], 'and so do they, but for the one next door');
  assert.equal(rig.boss().hp, hp, 'he has walked');
  assert.deepEqual(caught(rig), []);
  assert.deepEqual(rig.view.props.map((p) => p.left), [null, null, 0, null]);
});

test('props: he is clear in time however slowly he goes, and does not walk back in', () => {
  for (const [slow, hero] of [[1, 600], [0.5, 600], [0.5, 1000]]) {
    const rig = meet({ x: 900 });
    strike(rig, def.partHealth);
    const hold = () => { rig.boss().chill = slow < 1 ? 0.95 : 0; return stay(rig, hero, hero === 1000 ? 200 : GROUND)(); };
    until(rig, 8, hold, () => rig.H.props[2].left === 0);
    rig.run(0.1, hold);
    assert.ok(rig.H.props[2].left === 0);
    assert.deepEqual(caught(rig), [], `slowed to ${slow}, with a hero at ${hero}`);
  }
});

test('props: whoever dazes him meanwhile brings it down on him: dazed for two and a half seconds, and it hurts', () => {
  const rig = meet({ x: 900 });
  strike(rig, def.partHealth);
  until(rig, 4, stay(rig, 300), () => rig.boss().state === 'wrench');
  rig.run(def.wrenchTime, stay(rig, 300));
  rig.H.reportFrom('h1', { enemyId: rig.boss().id, damage: 0, stun: 1 });
  const hp = rig.boss().hp;
  until(rig, 3, stay(rig, 300), () => rig.H.props[2].left === 0);
  rig.run(0.05, stay(rig, 300));
  assert.equal(rig.boss().state, 'stun');
  assert.deepEqual(caught(rig), ['roof']);
  assert.ok(rig.boss().hp < hp);
  const dazed = until(rig, 4, stay(rig, 300), () => rig.boss().state !== 'stun');
  assert.ok(Math.abs(dazed - 2.5) < 0.15, `${dazed} s`);
});

test('props: the cart he sends first comes back while he is at it, for a hero who stands off and sends it back, and the roof has him', () => {
  for (const [off, share] of [[120, 0.12], [260, 0.12], [420, 0.12]]) {
    const rig = meet({ x: 900 });
    strike(rig, def.partHealth);
    rig.place(900 - off);
    const send = () => {
      if (!rig.h.move) rig.h.x = 900 - off;
      const cart = rig.view.shots.find((s) => s.kind === 'cart' && !s.deflected);
      return rig.aim({ dodge: cart !== undefined && cart.x < rig.h.x + 80 });
    };
    until(rig, 4, send, () => rig.boss().state === 'wrench');
    const hp = rig.boss().hp;
    until(rig, 4, send, () => rig.H.props[2].left === 0);
    rig.run(0.05, send);
    assert.deepEqual(caught(rig), ['cart', 'roof'], `from ${off} px off`);
    assert.ok(hp - rig.boss().hp > share * rig.boss().maxHp, `it is worth the trouble: ${(hp - rig.boss().hp) / rig.boss().maxHp}`);
  }
});

test('props: when what falls on him ends a phase everybody hears that it did, and he is out from under it to blow his whistle', () => {
  const rig = meet({ x: 900 });
  strike(rig, def.partHealth);
  until(rig, 4, stay(rig, 300), () => rig.boss().state === 'wrench');
  rig.run(def.wrenchTime, stay(rig, 300));
  rig.boss().hp = rig.boss().maxHp * 0.7;
  rig.H.reportFrom('h1', { enemyId: rig.boss().id, damage: 0, stun: 1 });
  until(rig, 3, stay(rig, 300), () => rig.H.props[2].left === 0);
  rig.run(0.1, stay(rig, 300));
  assert.deepEqual(caught(rig), ['roof']);
  assert.ok(until(rig, 3, stay(rig, 300), () => rig.boss().state === 'whistle') < 2);
});

test('props: a cart that is sent back dazes him for about a second, and nobody else', () => {
  const roll = (x) => {
    const rig = meet({ x });
    rig.boss().inert = true;
    const gob = rig.spawn(ENEMY.BRUTE, 300, GROUND, { inert: true });
    rig.horde.spawnShot({ kind: 'cart', x: 760, y: GROUND - def.cartSize, vx: -def.cartSpeed, vy: 0, damage: 5, life: def.cartLife, size: def.cartSize, turns: 1 });
    const dazed = { boss: 0, gob: 0 };
    rig.place(600);
    rig.run(4, () => {
      if (rig.boss().state === 'stun') dazed.boss += 1 / 60;
      if (rig.enemy(gob).state === 'stun') dazed.gob += 1 / 60;
      if (!rig.h.move) rig.h.x = 600;
      const cart = rig.view.shots.find((s) => !s.deflected);
      return rig.aim({ dodge: cart !== undefined && cart.x < 680 });
    });
    return { ...dazed, caught: caught(rig) };
  };
  const hit = roll(900);
  assert.ok(Math.abs(hit.boss - 1) < 0.2, `${hit.boss} s`);
  assert.deepEqual(hit.caught, ['cart']);
  assert.equal(hit.gob, 0);
});

test('props: what has come down stays down: a heap that stops a cart and can be stood on, and nothing overhead to hang from', () => {
  const rig = meet({ down: [1] });
  rig.boss().inert = true;
  const { heap, hole: [x0, x1] } = tower.props[1];
  const mid = (x0 + x1) / 2;
  for (const side of [rig.H, rig.ctx]) {
    assert.equal(ceilingOver(side.mission, mid, GROUND), GROUND - ROOF - HOLE, 'the hole');
    assert.equal(ceilingOver(side.mission, x1 + 60, GROUND), GROUND - ROOF);
  }
  assert.equal(rig.view.mission, rig.ctx.mission);
  rig.place(heap, GROUND - 100); // (there is a ledge over it)
  rig.run(1, () => rig.aim());
  assert.ok(Math.abs(rig.h.y - (GROUND - T.high)) < 2, `standing on it: ${rig.h.y}`);
  rig.horde.spawnShot({ kind: 'cart', x: heap + 300, y: GROUND - def.cartSize, vx: -def.cartSpeed, vy: 0, damage: 5, life: def.cartLife, size: def.cartSize, turns: 1 });
  let least = Infinity;
  rig.run(3, () => { rig.place(200, 300); for (const s of rig.view.shots) least = Math.min(least, s.x); return null; });
  assert.ok(least > heap, `the cart gets no further than ${least}`);
  // somebody going along the roof comes down where it stops
  const gob = rig.spawn(ENEMY.RUSHER, x1 + 60, GROUND - ROOF + ENEMIES.rusher.h, { state: 'cling' });
  let where = null;
  rig.run(3, () => { rig.place(200); const e = rig.enemy(gob); if (e && where === null && e.state !== 'cling') where = e.x; return null; });
  assert.ok(where !== null && where < x1 && where > x1 - 40, `it lets go at ${where}`);
});

test('props: he does not go up under a hole; if he comes to one on the way he falls, and is dazed', () => {
  const rig = meet({ x: 850, down: [1] });
  const b = rig.boss();
  b.opened = 1; rig.H.zones[0].phase = 1;
  const shift = until(rig, 40, () => { if (b.state === 'move' && b.x < 760) b.x = 850; return stay(rig, 500)(); }, () => rig.fx(FX.CAUGHT).length > 0);
  assert.ok(shift < 40);
  assert.deepEqual(caught(rig), ['hole']);
  assert.equal(rig.fx(FX.EXPLODE).filter((e) => e.kind === ENEMY.PITBOSS).length, 0, 'that was not on purpose');
  assert.equal(b.state, 'stun');
  rig.run(0.2, stay(rig, 500));
  assert.ok(b.y > GROUND - T.high - 1, `on the floor: ${b.y}`);
  // nor does he set out along a roof that stops before it gets him to anybody
  const far = meet({ x: 900, down: [1] });
  const over = far.boss();
  far.run(0.05, stay(far, 300));
  over.opened = 1; far.H.zones[0].phase = 1;
  const seen = new Set();
  far.run(12, () => { seen.add(over.state); over.x = 900; far.place(300); return null; });
  assert.ok(!seen.has('leap'), [...seen].join(' '));
  // right under one there is nothing for him to jump to
  const low = meet({ x: 520, down: [1] });
  const him = low.boss();
  him.opened = 1; low.H.zones[0].phase = 1;
  const states = new Set();
  low.run(12, () => { states.add(him.state); him.x = 520; low.place(700); return null; });
  assert.ok(!states.has('leap'), [...states].join(' '));
});

test('props: the shift he whistles for comes up through the floor where there is no roof left to come along', () => {
  const rig = meet({ x: 600, down: [0, 1, 2] });
  rig.horde.hurt(rig.boss().id, rig.boss().maxHp * 0.34);
  rig.run(1.4, stay(rig, 600));
  const shift = rig.H.enemies.filter((e) => e.from === 'whistle');
  assert.equal(shift.length, def.whistled);
  for (const e of shift) assert.equal(e.bornState, ceilingOver(rig.H.mission, e.bornX, GROUND) < GROUND - ROOF ? 'spawn' : 'cling', `at ${e.bornX}`);
  assert.ok(shift.some((e) => e.bornState === 'spawn'));
});

test('props: three quarters can fall; he leaves the last prop where it is, and does without', () => {
  const rig = meet({ x: 1000, down: [0, 1, 2] });
  assert.equal(rig.boss().broken, 0, 'he has the one he took from there');
  strike(rig, def.partHealth);
  assert.equal(rig.boss().broken, PROP.bit);
  const states = new Set();
  rig.run(20, () => { states.add(rig.boss().state); return stay(rig, rig.boss().x < 800 ? rig.boss().x + 90 : rig.boss().x - 90)(); });
  assert.ok(!states.has('wrench') && !states.has('windup'), [...states].join(' '));
  assert.deepEqual(rig.view.props.map((p) => p.left), [0, 0, 0, null]);
  assert.equal(rig.boss().broken, PROP.bit, 'for good');
});

test('props: with his hands empty he sends the next cart sooner', () => {
  const gap = (broken) => {
    const rig = meet({ x: 1300, down: [0, 1, 2] });
    rig.boss().broken = broken;
    const at = [];
    let n = 0;
    rig.run(20, (tick) => { const sent = rig.fx(FX.SHOT).length; if (sent > n) at.push(tick); n = sent; rig.boss().x = 1300; return stay(rig, 1560, 200)(); });
    return (at.at(-1) - at[0]) / (at.length - 1);
  };
  const [whole, empty] = [gap(0), gap(PROP.bit)];
  assert.ok(empty < whole * 0.93, `${empty} ticks, and ${whole}`);
});

test('props: whichever quarters are down, anybody gets from any place in the room to any other, and up to every ledge', () => {
  for (const down of [[0], [1], [2], [3], [0, 1, 2], [1, 2, 3], [0, 2, 3], [0, 1, 3]]) {
    const rig = createRig({ mission: room(), stats: tank({ jumpSpeed: 880, airJumps: 0 }) });
    const boss = () => rig.H.enemies.find((e) => e.type === ENEMY.PITBOSS);
    rig.step(null, 5);
    if (boss()) boss().inert = true;
    for (const i of down) rig.H.props[i].left = 0.01;
    for (let x = 12; x < W; x += 34) { // standing about when it comes down, or after
      rig.place(x);
      rig.step(null, 2);
      const { ramps } = rig.ctx.mission;
      const surface = Math.min(GROUND, ...ramps.filter((r) => x >= r.x && x <= r.x + r.w).map((r) => heightOn(r, x)));
      assert.ok(Math.abs(rig.h.y - surface) < 3, `${down}: on top of it at ${x}: ${rig.h.y}, ${surface}`);
    }
    for (const [from, to] of [[20, W - 50], [W - 50, 20]]) {
      rig.place(from);
      const took = until(rig, 8, () => rig.aim({ moveX: Math.sign(to - from) }), () => Math.abs(rig.h.x - to) < 12);
      assert.ok(took < 6, `${down}: from ${from} to ${to}, without a jump: ${rig.h.x}`);
    }
    for (const p of rig.mission.platforms) {
      rig.place(p.x + p.w / 2);
      rig.run(1.2, () => rig.aim({ jump: rig.h.vy <= 0 && rig.h.y > p.y }));
      assert.ok(Math.abs(rig.h.y - p.y) < 1, `${down}: up on the ledge at ${p.x}`);
    }
    assert.ok(boss() === undefined || boss().y <= GROUND);
  }
});

test('props: nobody of his is shut in either, nor is a grave under it', () => {
  const rig = meet({ down: [0, 1, 2] });
  rig.boss().inert = true;
  for (const type of [ENEMY.RUSHER, ENEMY.COAT, ENEMY.BURSTER]) {
    for (const [from, to] of [[25, 1500], [1500, 25]]) {
      rig.run(0.05, stay(rig, to));
      const id = rig.spawn(type, from);
      let near = Infinity;
      rig.run(14, () => { rig.place(to, GROUND - 4); const e = rig.enemy(id); if (e) near = Math.min(near, Math.abs(e.x - to)); return null; });
      assert.ok(near < 130, `${type} from ${from} got within ${near} of ${to}`);
      if (rig.enemy(id)) rig.horde.hurt(id, 1e9);
    }
  }
  const heaps = tower.props.map((p) => [p.heap - T.run, p.heap + T.run]);
  for (const s of tower.zones.flatMap((z) => (z.floor === top ? z.spawners : []))) {
    if (s.y === top) assert.ok(heaps.every(([a, b]) => s.x + 42 <= a || s.x - 42 >= b), `the tunnel at ${s.x}`);
  }
});

test('props: whoever arrives where a heap is, arrives on top of it', () => {
  const rig = meet({ down: [0, 1, 2] });
  const zone = { floor: GROUND };
  assert.equal(arrivalY(rig.H, zone, tower.props[1].heap), GROUND - T.high);
  assert.equal(arrivalY(rig.H, zone, tower.props[1].heap + T.run + 20), GROUND);
});

test('props: a stand-in that waits for the cart he sends from the next prop brings the roof down on him, and one that lets carts go by does not', () => {
  const fight = (plan) => {
    const rig = meet({ x: 1000 });
    rig.place(560);
    strike(rig, def.partHealth);
    until(rig, 6, () => botInput(rig.view, rig.ctx.stats, { leave: 'himself', ...plan }), () => rig.H.props.some((p) => p.left === 0));
    rig.run(0.05);
    return caught(rig);
  };
  assert.deepEqual(fight({ roof: true }), ['cart', 'roof']);
  assert.deepEqual(fight({ passes: true }), []);
});

test('props: a room with nothing holding it up is the mission itself, untouched; one with props is each side\'s own', () => {
  const plain = createRig({ mission: room({ props: undefined }) });
  plain.step(null, 2);
  assert.equal(plain.view.mission, plain.mission);
  assert.deepEqual(plain.view.props, []);
  const rig = meet({ down: [1] });
  assert.equal(rig.mission.ramps, undefined, 'nobody has touched what it was built from');
  assert.notEqual(rig.H.mission, rig.ctx.mission);
});
