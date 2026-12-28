// What the four bosses have in common, whatever each of them does: dazed they take more, every phase is seen, and nobody can hold one dazed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ENEMY, FX } from '../src/shared/contracts.js';
import { TUNING } from '../src/data/tuning.js';
import { isBoss, kindsOf } from '../src/data/enemies.js';
import { MISSIONS } from '../src/data/missions/index.js';
import { createHordeSide } from '../src/sim/horde-side.js';
import { createRig, flatMission } from '../src/sim/testkit.js';
import { testHeroStats } from '../src/sim/session.js';

const GROUND = 600;
const BOSSES = { [ENEMY.SEXTON]: 'risen', [ENEMY.PITBOSS]: 'warren', [ENEMY.ESCAPEMENT]: 'clockwork', [ENEMY.BELLFOUNDER]: 'army' };
const tank = { ...testHeroStats('fletcher'), maxHealth: 1e9 };
/** A rig with a boss up and a hero 300 px from it. */
function meet(kind) {
  const rig = createRig({
    stats: tank,
    mission: flatMission({
      faction: BOSSES[kind], width: 1600, start: { x: 820 }, end: undefined, roof: 420,
      zones: [{
        x0: 0, x1: 1600, mix: { rusher: 1 }, tollSize: 4, spawners: [{ x: 300, y: GROUND, phase: 1 }, { x: 1300, y: GROUND, phase: 2 }],
        lock: { type: 'slay', enemy: kind, elite: null, healthMult: 1, scale: 1, name: 'the boss' }, phases: [{ below: 2 / 3 }, { below: 1 / 3 }],
      }],
    }),
  });
  rig.boss = () => rig.H.enemies.find((e) => e.type === kind);
  rig.stand = () => { const b = rig.boss(); if (b) rig.place(b.x < 800 ? b.x + 300 : b.x - 300); return null; };
  rig.hit = (over) => rig.H.reportFrom('h1', { enemyId: rig.boss().id, damage: 10, ...over });
  /** What a blow of 10 takes off it. */
  rig.worth = (over) => { const { hp } = rig.boss(); rig.hit(over); return hp - rig.boss().hp; };
  rig.seen = () => rig.view.enemies.find((e) => e.type === kind);
  /** On its feet and between two things, where a stun is all that can be the matter with it. */
  rig.idle = () => { for (let i = 0; i < 1200 && (rig.boss().state !== 'move' || rig.boss().y < GROUND - 1); i++) rig.step(rig.stand); };
  rig.run(1.2, rig.stand);
  return rig;
}

for (const [kind, faction] of Object.entries(BOSSES)) {
  const def = kindsOf(faction)[kind];

  test(`${kind}: dazed, whoever brought it about, it takes twice the damage, and the hero is shown it`, () => {
    assert.ok(isBoss({ def }));
    const rig = meet(kind);
    rig.idle();
    const plain = rig.worth();
    rig.hit({ damage: 0, stun: 1 });
    rig.step(rig.stand);
    assert.equal(rig.boss().state, 'stun');
    assert.ok(Math.abs(rig.worth() / plain - TUNING.boss.dazed) < 1e-9 && TUNING.boss.dazed === 2);
    rig.run(1.2, rig.stand);
    rig.idle();
    assert.equal(rig.worth(), plain, 'and as much as ever once it is over');
    const shown = (dazed) => {
      const n = rig.fx(FX.HIT).length;
      for (let i = 0; i < 60 && rig.fx(FX.HIT).length === n; i++) {
        rig.boss().stunT = dazed ? 1 : 0;
        rig.step(() => { rig.stand(); return rig.aim({ fire: true }, rig.boss().x - rig.h.x, -30); });
      }
      return rig.fx(FX.HIT).at(-1);
    };
    const [usual, more] = [shown(false), shown(true)];
    assert.ok(Math.abs(more.value / usual.value - 2) < 1e-9 && more.dazed && !usual.dazed, `${usual.value}, ${more.value}`);
  });

  test(`${kind}: a blow that would take it past a third stops there, and nothing hurts it until it has said what comes next`, () => {
    const rig = meet(kind);
    for (const share of [2 / 3, 1 / 3]) {
      rig.idle();
      const b = rig.boss();
      rig.hit({ damage: b.maxHp * 3 });
      assert.equal(b.hp, b.maxHp * share, 'it stops there');
      assert.equal(rig.worth(), 0, 'and there it stays');
      const from = rig.H.t;
      Object.assign(b, { burnT: 9, burnDps: 100 });
      rig.step(rig.stand, 3);
      assert.equal(rig.H.zones[0].phase, share > 0.5 ? 1 : 2);
      assert.ok(rig.seen().safe, 'which the hero can see');
      const n = rig.fx(FX.HIT).length;
      let until = 0;
      while (rig.worth({ stun: 2 }) === 0 && rig.H.t < from + 6) {
        assert.equal(b.hp, b.maxHp * share, 'burning does nothing either');
        rig.step(rig.stand);
        assert.notEqual(b.state, 'stun', 'nor does a horn');
        until = rig.H.t;
      }
      b.burnT = 0;
      assert.ok(until - from >= 1 && until - from <= 1.8, `${(until - from).toFixed(2)} s`);
      assert.equal(rig.fx(FX.HIT).length, n);
      rig.step(rig.stand, 3);
      assert.ok(!rig.seen().safe);
      b.stunT = 0;
    }
    rig.idle();
    rig.hit({ damage: rig.boss().maxHp * 3 });
    assert.equal(rig.boss(), undefined, 'after the last of them it can be killed');
  });

  test(`${kind}: dazed when it gets to a third, it comes to at once, and is safe no longer for it`, () => {
    const rig = meet(kind);
    rig.idle();
    const b = rig.boss();
    rig.hit({ damage: 0, stun: 2 });
    rig.step(rig.stand, 2);
    rig.hit({ damage: b.maxHp });
    const from = rig.H.t;
    while (rig.worth() === 0 && rig.H.t < from + 6) rig.step(rig.stand);
    assert.ok(rig.H.t - from < 1.8, `${(rig.H.t - from).toFixed(2)} s`);
  });

  test(`${kind}: nobody can hold it dazed, with a horn or with anything else`, () => {
    for (const how of [{ stun: 2 }, { stun: 0.4 }, { pin: 2, element: 'blight', elementPower: 1 }]) {
      const rig = meet(kind);
      rig.idle();
      const b = rig.boss();
      let held = 0;
      rig.run(40, () => {
        const was = b.stunT;
        if (rig.ticks % 6 === 0) rig.hit({ damage: 0, ...how });
        held += b.stunT - was > 0.1 ? b.stunT - Math.max(0, was) : 0; // what the hero brought about: it dazes itself often enough
        return rig.stand();
      });
      assert.ok(held > 3 && held <= 40 / TUNING.boss.again + 2, `${JSON.stringify(how)}: ${held.toFixed(1)} s of 40`);
    }
  });
}

test('bosses: the rules are theirs alone: a champion that is one of the horde made larger falls to one blow', () => {
  const rig = createRig({ mission: MISSIONS['foundry-5'], stats: tank });
  const id = rig.spawn(ENEMY.BRUTE, 600, undefined, { inert: true });
  rig.step(null, 2);
  const e = rig.H.byId.get(id);
  assert.ok(!isBoss(e));
  const { hp } = e;
  e.stunT = 1;
  rig.H.reportFrom('h1', { enemyId: id, damage: 10 });
  assert.ok(Math.abs(hp - e.hp - 10 * (1 - e.def.toughness)) < 1e-9);
});

test('bosses: another player takes over the horde while one is between two phases: no grave opens twice', () => {
  for (const kind of Object.keys(BOSSES)) {
    const rig = meet(kind);
    rig.idle();
    rig.hit({ damage: rig.boss().maxHp });
    rig.step(rig.stand, 3);
    const sent = JSON.parse(JSON.stringify(rig.H.pub));
    for (const e of sent.enemies) e.hp = Math.ceil(e.hp * 10) / 10; // as the link rounds it, at its worst
    assert.equal(sent.spawners.length, 1);
    const next = createHordeSide({ mission: rig.mission, endpoint: { publish() {}, peers: () => new Map() }, seed: 1, from: sent, by: 'h2' });
    for (let i = 0; i < 10; i++) next.step(1 / 60);
    assert.equal(next.debug.spawners.length, 1);
  }
});
