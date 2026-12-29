// The Pit Boss, who guards the bell of Deepwarren: what he does, in which phase, and that it can all be seen coming.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ENEMY, FX } from '../src/shared/contracts.js';
import { ENEMIES } from '../src/data/enemies.js';
import { createRig, flatMission } from '../src/sim/testkit.js';
import { testHeroStats } from '../src/sim/session.js';
import { deflectShot } from '../src/sim/hero-attacks.js';

const GROUND = 600;
const ROOF = 480;
const W = 2000;
const def = ENEMIES[ENEMY.PITBOSS];
const tank = (over) => ({ ...testHeroStats('fletcher'), maxHealth: 1e9, ...over });
const field = () => flatMission({
  faction: 'warren', roof: ROOF, width: W,
  zones: [{
    x0: 0, x1: W, mix: { rusher: 1 }, tollSize: 4,
    spawners: [{ x: 400, y: GROUND, phase: 1 }, { x: 1600, y: GROUND, phase: 1 }, { x: 900, y: GROUND, phase: 2 }],
    lock: { type: 'slay', enemy: 'pitboss', elite: null, healthMult: 1, scale: 1, name: 'the Pit Boss' },
    phases: [{ below: 2 / 3 }, { below: 1 / 3 }],
  }],
  start: { x: 1100 },
  end: undefined,
});
/** A rig with the Pit Boss up, and a hero held at `dx` from him. Records every state he goes through. */
function meet({ stats = tank(), quiet = true, dx = -300 } = {}) {
  const rig = createRig({ mission: field(), stats, quiet });
  rig.boss = () => rig.H.enemies.find((e) => e.type === ENEMY.PITBOSS);
  rig.states = [];
  rig.note = () => { const b = rig.boss(); if (b && rig.states.at(-1) !== b.state) rig.states.push(b.state); return b; };
  rig.stand = (at = dx, lift = 0) => () => {
    const b = rig.note();
    if (b) rig.place(b.x + (Math.abs(at) > 200 && b.x < W / 2 ? -at : at), GROUND - lift); // with room behind
    return null;
  };
  rig.run(1.2, rig.stand());
  return rig;
}
const carts = (rig) => rig.fx(FX.SHOT).filter((e) => e.kind === 'cart');

test('pit boss: he appears as the champion, and in the first phase he sends a cart down, and up close brings a pit prop down', () => {
  const rig = meet();
  assert.equal(rig.view.hud.objective.target, ENEMY.PITBOSS);
  rig.run(14, rig.stand(-320));
  assert.ok(rig.states.includes('cart') && carts(rig).length >= 2, rig.states.join(' '));
  assert.ok(!rig.states.includes('leap') && !rig.states.includes('whistle'), 'the rest he keeps for later');
  rig.run(6, rig.stand(-90));
  assert.ok(rig.states.includes('windup') && rig.states.includes('attack'), rig.states.join(' '));
});

test('pit boss: the prop comes down on whoever is in front of him, jumping or not, and misses whoever is behind him or has stepped back', () => {
  const struck = (at, lift) => {
    const rig = meet({ dx: -90 });
    rig.ctx.totals.hurtBy.pitboss = 0;
    rig.run(8, () => {
      const b = rig.boss();
      b.facing = -1;
      rig.place(b.x + (b.state === 'attack' || b.state === 'windup' ? at : -90), GROUND - lift);
      return null;
    });
    return rig.ctx.totals.hurtBy.pitboss || 0;
  };
  assert.ok(struck(-90, 0) >= 1, 'in front');
  assert.ok(struck(-90, 90) >= 1, 'over it is no better');
  assert.equal(struck(90, 0), 0, 'behind him');
  assert.equal(struck(-240, 0), 0, 'out of reach');
});

test('pit boss: a cart runs along the floor to the wall and comes back once, can be jumped, and can be sent back to him', () => {
  const rig = meet();
  rig.boss().inert = true;
  const roll = (hero, input = () => null) => {
    const hits = rig.ctx.totals.hurtBy.shot;
    rig.horde.spawnShot({ kind: 'cart', x: 1000, y: GROUND - def.cartSize, vx: -def.cartSpeed, vy: 0, damage: 5, life: def.cartLife, size: def.cartSize, turns: 1 });
    const xs = [];
    rig.run(def.cartLife, (tick) => { const given = hero(rig.view.shots[0]); const s = rig.view.shots[0]; if (s) xs.push(s.x); return given || input(tick); });
    return { hits: rig.ctx.totals.hurtBy.shot - hits, xs };
  };
  const away = roll(() => { rig.place(1900, 200); return null; });
  assert.ok(Math.min(...away.xs) < def.cartSize + 12, 'as far as the wall');
  assert.ok(away.xs.at(-1) > 1000, `and back past where it came from: ${Math.round(away.xs.at(-1))}`);
  assert.equal(away.xs.slice(1).filter((x, i) => i && Math.sign(x - away.xs[i]) !== Math.sign(away.xs[i] - away.xs[i - 1])).length, 1, 'it turns once');
  assert.ok(roll(() => { rig.place(500); return null; }).hits >= 1, 'it is not to be stood in front of');
  assert.equal(roll((cart) => { const near = cart && Math.abs(cart.x - 500) < 110; rig.place(500, near ? GROUND - 100 : GROUND); return null; }).hits, 0, 'a jump clears it');
  const b = rig.boss();
  b.x = 1000;
  b.y = GROUND;
  const hp = b.hp;
  rig.horde.spawnShot({ kind: 'cart', x: 900, y: GROUND - def.cartSize, vx: -def.cartSpeed, vy: 0, damage: 5, life: def.cartLife, size: def.cartSize, turns: 1 });
  rig.run(3, () => { rig.place(300); for (const s of rig.ctx.shots) if (!s.deflected && s.x < 700) deflectShot(rig.ctx, s); return null; });
  assert.ok(b.hp < hp, 'he does not enjoy it');
});

test('pit boss: whoever dodges into his cart sends it back, with a shield up or down and in nearly any boots, and nobody else does', () => {
  const meets = (stats, dodge) => {
    const rig = createRig({ stats: tank(stats) });
    rig.run(0.1);
    rig.horde.spawnShot({ kind: 'cart', x: rig.h.x + 400, y: GROUND - def.cartSize, vx: -def.cartSpeed, vy: 0, damage: 5, life: def.cartLife, size: def.cartSize, turns: 1 });
    rig.horde.spawnShot({ kind: 'arrow', x: rig.h.x + 400, y: GROUND - 30, vx: -def.cartSpeed, vy: 0, damage: 5, life: 3, size: 5 });
    rig.run(1.2, () => rig.aim({ dodge: dodge && rig.view.shots.some((s) => s.kind === 'cart' && s.x < rig.h.x + 70) }));
    const sent = rig.fx(FX.DEFLECT).filter((e) => e.kind === 'cart').length > 0 && rig.view.shots.some((s) => s.kind === 'cart' && s.deflected);
    assert.ok(!rig.view.shots.some((s) => s.kind === 'arrow' && s.deflected), 'an arrow goes by, as ever');
    return { sent, hits: rig.ctx.totals.hurtBy.shot };
  };
  for (const groundMove of ['dash', 'slide', 'sprint', 'barge', 'dig']) assert.equal(meets({ groundMove }, true).sent, true, groundMove);
  assert.equal(meets({ ...testHeroStats('warden') }, true).sent, true, 'and from behind a door');
  assert.deepEqual(meets({ groundMove: 'blink' }, true), { sent: false, hits: 0 }, 'a blink is past it before they meet');
  assert.deepEqual(meets({}, false), { sent: false, hits: 1 }, 'standing there does not do it');
});

test('pit boss: at two thirds and one third of his health he whistles, tunnels open, and he learns something new', () => {
  const rig = meet();
  const b = rig.boss();
  assert.equal(rig.view.spawners.length, 0);
  rig.horde.hurt(b.id, b.maxHp * 0.34);
  rig.run(0.5, rig.stand());
  assert.equal(rig.view.spawners.length, 2);
  assert.equal(rig.boss().state, 'whistle');
  rig.run(18, rig.stand(-330));
  assert.ok(rig.states.includes('leap') && rig.states.includes('cling') && rig.states.includes('hang') && rig.states.includes('drop'), `now he goes up: ${rig.states.join(' ')}`);
  rig.horde.hurt(b.id, b.maxHp * 0.34);
  rig.run(0.5, rig.stand());
  assert.equal(rig.view.spawners.length, 3);
  const before = rig.states.filter((s) => s === 'whistle').length;
  rig.run(24, rig.stand(-330));
  assert.ok(rig.states.filter((s) => s === 'whistle').length > before, `and in the last phase he keeps whistling: ${rig.states.join(' ')}`);
});

test('pit boss: his whistle brings a few of them along the roof, and no more than there is room for', () => {
  const rig = meet();
  const b = rig.boss();
  rig.horde.hurt(b.id, b.maxHp * 0.34);
  rig.run(1.4, rig.stand());
  const above = rig.H.enemies.filter((e) => e.bornState === 'cling');
  assert.equal(above.length, def.whistled);
  assert.ok(above.every((e) => e.type === ENEMY.RUSHER && e.zone === 0));
  const full = meet({ quiet: false });
  for (let i = 0; i < 40; i++) full.spawn(ENEMY.RUSHER, 200, GROUND, { inert: true });
  full.horde.hurt(full.boss().id, full.boss().maxHp * 0.34);
  full.run(1.4, full.stand());
  assert.equal(full.H.enemies.filter((e) => e.bornState === 'cling').length, 0);
});

test('pit boss: he goes along the roof, marks the floor under him for long enough to leave, and comes down there', () => {
  const rig = meet();
  const b = rig.boss();
  rig.horde.hurt(b.id, b.maxHp * 0.34);
  let warned = 0;
  let at = null;
  let up = 0;
  rig.run(30, () => {
    rig.note();
    const landed = rig.fx(FX.EXPLODE).length > 0;
    if (b.state === 'cling') { up = Math.max(up, GROUND - b.y); rig.place(700); }
    else if (b.state === 'hang' && !landed) {
      const mark = rig.view.areas.find((a) => a.kind === 'telegraph');
      if (mark) { warned += 1; at = mark; }
      rig.place(1500); // walks away
    } else if (b.state === 'drop') rig.place(1500);
    else if (!landed) rig.place(b.x < 1000 ? b.x + 330 : b.x - 330);
    else rig.place(1500);
    return null;
  });
  assert.ok(up > ROOF - b.h - 5, `up against the rock: ${Math.round(up)}`);
  assert.ok(warned / 60 >= 0.6, `the floor is marked for ${(warned / 60).toFixed(2)} s`);
  assert.ok(Math.abs(at.x - 700) < 60, `at ${at.x.toFixed(0)}`);
  assert.ok(at.y > GROUND - b.h && at.y <= GROUND, `on the floor, not on the roof: ${at.y}`);
  const [bang] = rig.fx(FX.EXPLODE);
  assert.equal(bang.kind, ENEMY.PITBOSS);
  assert.ok(Math.abs(bang.x - at.x) < 5);
  assert.equal(rig.ctx.totals.hurtBy.blast, 0);
  assert.ok(rig.states.includes('stun'), 'and it takes him a moment to get up');
  assert.ok(Math.abs(b.y - GROUND) < 1, 'on the floor again');
});

test('pit boss: he can be shot on the roof, a knock does not move him, and frost slows him without stopping him', () => {
  const rig = meet();
  const b = rig.boss();
  rig.H.reportFrom('h1', { enemyId: b.id, damage: 1, knockX: 900, cause: 'hit' });
  assert.equal(b.knockT, 0);
  for (let i = 0; i < 12; i++) rig.H.reportFrom('h1', { enemyId: b.id, damage: 1, element: 'frost', elementPower: 1 });
  rig.run(0.1, rig.stand());
  assert.notEqual(b.state, 'frozen');
  assert.ok(b.slow < 0.7);
  rig.horde.hurt(b.id, b.maxHp * 0.34);
  let hit = false;
  rig.run(25, () => { if (b.state === 'cling' && !hit) { const hp = b.hp; rig.H.reportFrom('h1', { enemyId: b.id, damage: 5, knockX: 200 }); hit = b.hp < hp && b.state === 'cling'; } return rig.stand(-330)(); });
  assert.ok(hit);
});

test('pit boss: out of the hero\'s sight he sends nothing and calls nobody, in any phase, but comes closer', () => {
  for (const share of [1, 0.5, 0.2]) {
    const rig = meet();
    const b = rig.boss();
    b.hp = b.maxHp * share;
    b.x = 1500;
    const sent = carts(rig).length;
    rig.states.length = 0;
    rig.run(1.6, () => { rig.note(); rig.place(b.x - 700); return null; });
    assert.equal(carts(rig).length, sent, rig.states.join(' '));
    assert.equal(rig.H.enemies.filter((e) => e.bornState === 'cling').length, 0);
    assert.ok(b.x < 1500, `he comes: ${b.x}`);
  }
});
