// Fewer enemies, each of whom takes some killing; and in each faction one light kind that comes as a swarm (TUNING.swarm).
import test from 'node:test';
import assert from 'node:assert/strict';
import { ENEMY } from '../src/shared/contracts.js';
import { ENEMIES, FACTIONS, isBoss, kindsOf } from '../src/data/enemies.js';
import { MISSIONS } from '../src/data/missions/index.js';
import { TUNING } from '../src/data/tuning.js';
import { crowdCap, crowdNow } from '../src/sim/director.js';
import { arenaMission, createRig } from '../src/sim/testkit.js';
import { testHeroStats } from '../src/sim/session.js';
import { createDropRoller } from '../src/game/drops.js';

const { pack, counts } = TUNING.swarm;
const SWARM = { risen: ENEMY.HOUND, warren: ENEMY.COAT, clockwork: ENEMY.FLYER, army: ENEMY.FLYER };
const tank = () => ({ ...testHeroStats('fletcher'), maxHealth: 1e9 });
const arena = (faction, mix, over = {}) => createRig({ mission: arenaMission({ faction, mix, tollSize: 12, ...over }), stats: tank(), quiet: false });

test('swarm: one kind in each faction is light, and everybody else ordinary stands at least twice as much', () => {
  for (const faction of Object.keys(FACTIONS)) {
    const kinds = kindsOf(faction);
    const mix = new Set(Object.values(MISSIONS).filter((m) => m.faction === faction).flatMap((m) => m.zones.flatMap((z) => Object.keys(z.mix))));
    const light = [...mix].filter((type) => kinds[type].swarm);
    assert.deepEqual(light, SWARM[faction] === ENEMY.COAT ? [] : [SWARM[faction]], faction);
    const one = light.length > 0 ? kinds[light[0]].health : kinds.rusher.small.health;
    assert.ok(one <= 46, `${faction}: ${one}`);
    for (const type of mix) if (!kinds[type].swarm) assert.ok(kinds[type].health >= 2.3 * one, `${faction} ${type}: ${kinds[type].health}`);
    assert.ok(mix.has(SWARM[faction]), `${faction} has some of them`);
  }
});

test('swarm: they come together, from wherever they come, and there is room for more of them at once', () => {
  const most = (type) => {
    const rig = arena('risen', { [type]: 1 });
    let heads = 0;
    let room = 0;
    rig.run(45, () => { heads = Math.max(heads, rig.H.enemies.length); room = Math.max(room, crowdNow(rig.H)); return null; });
    assert.ok(room < crowdCap(rig.H) + counts, `${type}: ${room}`);
    return heads;
  };
  const [hounds, others] = [most(ENEMY.HOUND), most(ENEMY.RUSHER)];
  assert.ok(others <= 11, `${others} of anybody else`);
  assert.ok(hounds >= 24, `${hounds} hounds`);
});

test('swarm: a grave and an escort bring all of it, not one', () => {
  const rig = arena('risen', { hound: 1 }, { gateX: 5600, width: 6000, spawners: [{ x: 3000, y: 600 }] });
  rig.run(0.5);
  const guards = rig.H.enemies.filter((e) => e.from === 'garrison');
  assert.ok(guards.length >= 2 * pack && guards.every((e) => e.guard), `${guards.length}`);
});

test('swarm: nobody in one is an elite or an old hand', () => {
  const rig = createRig({ mission: arenaMission({ level: 24, spawners: [] }), seed: 3 });
  for (let i = 0; i < 400; i++) {
    const e = rig.H.spawn(ENEMY.HOUND, 400 + i, 600, { from: 'toll', zone: 1 });
    assert.ok(!e.old && !e.elite);
  }
});

test('swarm: one of them is worth so much of anybody else', () => {
  const rig = createRig({ stats: tank() });
  const kill = (type) => { const e = rig.H.spawn(type, rig.h.x + 300, 600); rig.H.hurt(e, 1e9, 'h1', 'hit', true); rig.run(0.1); return rig.H.deaths.list.at(-1); };
  assert.deepEqual([kill(ENEMY.RUSHER).worth, kill(ENEMY.HOUND).worth], [1, counts]);
  const filled = (type) => { const one = createRig({ stats: tank() }); const e = one.H.spawn(type, one.h.x + 300, 600); one.H.hurt(e, 1e9, 'h1', 'hit', true); one.run(0.1); return one.ctx.fervor.points; };
  assert.ok(Math.abs(filled(ENEMY.HOUND) / filled(ENEMY.RUSHER) - counts) < 1e-6);
  const roll = createDropRoller({ missionLevel: 5 });
  const paid = (worth) => { let gold = 0; let food = 0; for (let seed = 1; seed < 8000; seed++) { const d = roll({ type: ENEMY.HOUND, elite: null, worth, level: 5, rewarded: true, champion: false }, { seed, classId: 'fletcher', fervorStep: 0 }); gold += d.gold; food += d.food; } return [gold, food]; };
  const [all, some] = [paid(1), paid(counts)];
  for (let i = 0; i < 2; i++) assert.ok(Math.abs(some[i] / all[i] - counts) < 0.08, `${some[i]} against ${all[i]}`);
});

test('swarm: what is in the coat is small, light and quick', () => {
  const rig = arena('warren', { rusher: 1 }, { spawners: [] });
  rig.H.enemies.length = 0;
  const coat = rig.H.spawn(ENEMY.COAT, rig.h.x + 300, 600, { from: 'toll', zone: 0 });
  rig.H.hurt(coat, 1e9, 'h1', 'hit', true);
  rig.step();
  const gobs = rig.H.enemies.filter((e) => e.from === 'coat');
  const { small, w } = kindsOf('warren').rusher;
  assert.equal(gobs.length, ENEMIES.coat.parts);
  for (const e of gobs) assert.deepEqual([e.maxHp, e.scale, e.w, e.counts], [small.health, small.scale, w * small.scale, counts]);
  assert.ok(kindsOf('warren').rusher.health > 2 * small.health);
  assert.ok(Object.values(ENEMIES).every((def) => !(def.swarm && isBoss({ def }))));
});
