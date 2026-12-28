// What is used rather than fought: chests, which want a key, and shrines, which bless everybody once.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BLESSING, DT, ENEMY, FX, PICKUP } from '../src/shared/contracts.js';
import { TUNING } from '../src/data/tuning.js';
import { createRig, flatMission } from '../src/sim/testkit.js';
import { createSession, defaultDropRoller, testHeroStats } from '../src/sim/session.js';
import { spawnPickup } from '../src/sim/pickups.js';
import { upClose } from '../src/shared/math.js';
import { BASE_BY_ID } from '../src/data/items.js';
import { newSave } from '../src/game/save.js';
import { computeHeroStats } from '../src/game/stats.js';

const GROUND = 600;
const S = TUNING.shrine;
const item = (n) => ({ uid: `t${n}`, base: 'hedgebow', slot: 'primary', classId: 'fletcher', rarity: 2, ilvl: 1, affixes: [], legendary: null, name: 'Bow' });
const chestMission = flatMission({ chests: [{ x: 500, y: GROUND }] });
const shrineMission = (gives) => flatMission({ shrines: [{ x: 440, y: GROUND, gives }] });
const press = (rig, over = {}) => rig.step(rig.aim(over), 3).step(rig.aim({ interact: true, ...over }), 1).step(rig.aim(over), 1);
const stats = (over = {}) => ({ ...testHeroStats('fletcher'), critChance: 0, heavy: null, ...over });

test('chest: it is there to be used within reach only, and says whether there is a key', () => {
  const rig = createRig({ mission: chestMission });
  rig.run(0.2);
  assert.equal(rig.view.hud.use, null, '100 px away');
  assert.deepEqual(rig.view.chests.map(({ x, y, open }) => ({ x, y, open })), [{ x: 500, y: GROUND, open: false }]);
  rig.place(460).run(0.2);
  assert.deepEqual({ kind: rig.view.hud.use.kind, ready: rig.view.hud.use.ready }, { kind: 'chest', ready: false });
  press(rig);
  assert.equal(rig.view.chests[0].open, false, 'locked');
  assert.equal(rig.fx(FX.CHEST).length, 0);
});

test('chest: a key is picked up, opens one chest, and what was in it is this hero\'s', () => {
  const asked = [];
  const roller = (death) => { asked.push(death); return { gold: 0, xp: 0, food: false, charge: false, items: death.type === 'chest' ? [item(1), item(2)] : [] }; };
  const rig = createRig({ mission: chestMission, dropRoller: roller });
  spawnPickup(rig.ctx, PICKUP.KEY, rig.h.x, GROUND, 0);
  rig.run(0.6);
  assert.equal(rig.view.hud.keys, 1);
  rig.place(460).run(0.2);
  assert.equal(rig.view.hud.use.ready, true);
  press(rig);
  assert.equal(asked.length, 1);
  assert.equal(asked[0].type, 'chest');
  assert.equal(asked[0].level, 1);
  assert.equal(rig.view.hud.keys, 0);
  assert.equal(rig.view.chests[0].open, true);
  assert.equal(rig.view.hud.use, null);
  assert.equal(rig.fx(FX.CHEST).length, 1);
  press(rig);
  assert.equal(asked.length, 1, 'once');
  rig.run(2);
  assert.equal(rig.ctx.totals.items.length, 2);
  assert.equal(rig.view.hud.kills, 0);
});

test('a key comes with the drops that have one, and keys are for this mission', () => {
  const rig = createRig({ dropRoller: (death, ctx) => ({ ...defaultDropRoller(death, ctx), key: true }) });
  const id = rig.spawn(ENEMY.RUSHER, rig.h.x + 60, GROUND, { inert: true });
  rig.run(0.1);
  rig.horde.hurt(id, 1e6, { by: 'h1' });
  rig.run(1.5);
  assert.equal(rig.view.hud.keys, 1);
  assert.equal('keys' in rig.side.abandon(), false);
});

test('using something takes a fresh press, and cannot be done lying down', () => {
  const rig = createRig({ mission: shrineMission(BLESSING.GALE) });
  rig.place(700);
  rig.run(0.2, () => rig.aim({ interact: true }));
  rig.place(440);
  rig.run(0.2, () => rig.aim({ interact: true }));
  assert.equal(rig.view.hud.blessing, null, 'held since before it was in reach');
  rig.h.down = true;
  press(rig);
  rig.run(0.1);
  assert.equal(rig.view.hud.blessing, null);
  assert.equal(rig.view.hud.use, null);
});

test('shrine: one blessing, for twenty seconds, and then the shrine is spent', () => {
  const rig = createRig({ mission: shrineMission(BLESSING.GALE) });
  rig.run(0.1);
  assert.deepEqual({ ...rig.view.hud.use, id: 0 }, { kind: 'shrine', id: 0, x: 440, y: GROUND, ready: true, gives: BLESSING.GALE });
  press(rig);
  rig.run(0.1);
  assert.equal(S.time, 20);
  assert.equal(rig.view.hud.blessing.kind, BLESSING.GALE);
  assert.ok(Math.abs(rig.view.hud.blessing.left - S.time) < 0.3);
  assert.deepEqual(rig.fx(FX.SHRINE).map((e) => e.kind), [BLESSING.GALE]);
  assert.equal(rig.view.shrines[0].used, true);
  assert.equal(rig.view.hud.use, null);
  rig.run(S.time);
  assert.equal(rig.view.hud.blessing, null);
  press(rig);
  rig.run(0.1);
  assert.equal(rig.view.hud.blessing, null, 'it does not come twice');
  assert.equal(rig.fx(FX.SHRINE).length, 1);
});

test('blessing splitshot: three projectiles where there was one, a harder blow where nothing flies, and one again afterwards', () => {
  const rig = createRig({ mission: shrineMission(BLESSING.SPLITSHOT), stats: stats() });
  const shots = () => { rig.step(rig.aim({ fire: true }), 1); const n = rig.ctx.projectiles.length; rig.run(1.5, () => rig.aim()); return n; };
  rig.run(0.1);
  assert.equal(shots(), 1);
  press(rig);
  rig.run(0.1);
  assert.equal(shots(), 3);
  rig.run(S.time);
  assert.equal(shots(), 1);
});

test('blessing frenzy: twice as many shots', () => {
  const fired = (gives) => {
    const rig = createRig({ mission: shrineMission(gives), stats: stats() });
    press(rig);
    rig.run(0.5);
    const from = rig.ctx.weapon.shots;
    rig.run(4, () => rig.aim({ fire: true }));
    return rig.ctx.weapon.shots - from;
  };
  const ratio = fired(BLESSING.FRENZY) / fired(BLESSING.MIDAS);
  assert.ok(Math.abs(ratio - 2) < 0.15, `${ratio}`);
});

test('blessing stoneskin: nothing hurts, and nothing costs any Fervor', () => {
  const rig = createRig({ mission: shrineMission(BLESSING.STONESKIN) });
  press(rig);
  rig.run(0.1);
  rig.ctx.fervor.points = 5;
  for (let i = 0; i < 4; i++) rig.spawn(ENEMY.RUSHER, rig.h.x + 60 + i * 20);
  rig.run(2.5);
  assert.equal(rig.h.hp, rig.h.maxHp);
  assert.equal(rig.fx(FX.HERO_HURT).length, 0);
  rig.run(S.time);
  assert.ok(rig.h.hp < rig.h.maxHp, 'and then it does');
});

test('blessing gale: faster on foot and higher off the ground', () => {
  const run = (gives) => {
    const rig = createRig({ mission: shrineMission(gives) });
    press(rig);
    rig.run(0.2);
    const { x } = rig.h;
    rig.run(1, () => rig.aim({ moveX: 1 }));
    const dx = rig.h.x - x;
    let top = GROUND;
    rig.run(0.8, () => { top = Math.min(top, rig.h.y); return rig.aim({ jump: true }); });
    return [dx, GROUND - top];
  };
  const [plain, blessed] = [run(BLESSING.MIDAS), run(BLESSING.GALE)];
  assert.ok(Math.abs(blessed[0] / plain[0] - S.speed) < 0.05, `${blessed[0] / plain[0]}`);
  assert.ok(Math.abs(blessed[1] / plain[1] - S.jump ** 2) < 0.06, `${blessed[1] / plain[1]}`);
});

test('blessing midas: the roller is told of twice the gold', () => {
  const found = [];
  const rig = createRig({ mission: shrineMission(BLESSING.MIDAS), dropRoller: (death, ctx) => { found.push(ctx.goldFind); return defaultDropRoller(death, ctx); } });
  const kill = () => { const id = rig.spawn(ENEMY.RUSHER, rig.h.x + 300, GROUND, { inert: true }); rig.run(0.1); rig.horde.hurt(id, 1e6, { by: 'h1' }); rig.run(0.1); };
  kill();
  press(rig);
  rig.run(0.1);
  kill();
  assert.equal(found[1], found[0] * S.gold);
});

test('a shrine whose gift is not written down has one from the seed: the same for the same seed, and every one turns up', () => {
  const given = (seed) => createRig({ mission: shrineMission(undefined), seed }).step(null, 5).view.shrines[0].gives;
  assert.equal(given(3), given(3));
  const seen = new Set();
  for (let seed = 1; seed <= 60; seed++) seen.add(given(seed));
  assert.deepEqual([...seen].sort(), Object.values(BLESSING).sort());
});

test('two heroes over a poor link: one asks, both are blessed, and each opens the chest for themselves', () => {
  const mission = flatMission({ shrines: [{ x: 440, y: GROUND, gives: BLESSING.STONESKIN }], chests: [{ x: 380, y: GROUND }] });
  const heroes = ['h1', 'h2'].map((id) => ({ id, stats: testHeroStats('fletcher') }));
  const session = createSession({ mission, heroes, link: { rateHz: 15, delayMs: 150, loss: 0.05 }, seed: 6 });
  session.horde.setSpawning(false);
  const sides = heroes.map((h) => session.hero(h.id));
  const input = (interact) => ({ moveX: 0, down: false, jump: false, aimX: 900, aimY: 560, fire: false, heavy: false, dodge: false, shove: false, ability: false, interact });
  const run = (s, by = {}) => { for (let i = 0; i < s * 60; i++) session.step(by, DT); };
  sides[1].debug.hero.x = 900;
  run(0.6);
  sides[0].debug.keys = 1;
  sides[0].debug.hero.x = 450; // nearer the shrine than the chest
  run(0.05);
  run(0.05, { h1: input(true) });
  run(1);
  const views = sides.map((s) => s.view());
  for (const v of views) assert.equal(v.hud.blessing.kind, BLESSING.STONESKIN);
  assert.ok(Math.abs(views[0].hud.blessing.left - views[1].hud.blessing.left) < 0.2);
  sides[0].debug.hero.x = 380;
  run(0.05);
  run(0.05, { h1: input(true) });
  assert.deepEqual(sides.map((s) => s.view().chests[0].open), [true, false]);
});

test('splitshot is worth having with every primary there is, whichever way it is used', () => {
  const hurt = (stats, gives) => {
    const rig = createRig({ mission: shrineMission(gives), stats });
    const { primary: w } = stats;
    const far = upClose(w) || w.speed * w.life < 260 ? 60 : 180;
    const ids = [];
    for (let i = 0; i < 9; i++) { // three abreast and three high, and nobody gives an inch
      ids.push(rig.spawn(ENEMY.SHOOTER, rig.h.x + far + (i % 3) * 14, GROUND - Math.floor(i / 3) * 62, { inert: true, hp: 1e6 }));
      const e = rig.enemy(ids[i]);
      e.def = { ...e.def, flies: true, toughness: 1e-9 };
    }
    const aim = (over) => rig.aim(over, far, -40);
    press(rig);
    rig.run(4, (t) => aim({ fire: w.mode === 'charge' ? rig.view.heroes[0].charge < 1 : w.path === 'plant' || w.path === 'strew' ? t % 4 < 2 : true }));
    return ids.reduce((n, id) => n + 1e6 - rig.enemy(id).hp, 0);
  };
  for (const base of Object.values(BASE_BY_ID).filter((b) => b.slot === 'primary')) {
    const save = { ...newSave({ seed: 1 }) };
    const who = save.characters[base.classId || 'fletcher'];
    save.stash = [...save.stash, { uid: 'x', base: base.id, slot: 'primary', classId: base.classId, rarity: 0, ilvl: 1, affixes: [], legendary: null, name: base.name }];
    const character = { ...who, equipped: { ...who.equipped, primary: 'x' } };
    const with_ = { ...computeHeroStats(character, save), critChance: 0 };
    assert.equal(with_.primary.id, base.id);
    const more = hurt(with_, BLESSING.SPLITSHOT) / hurt(with_, BLESSING.MIDAS);
    assert.ok(more > 1.1, `${base.id}: ${more.toFixed(2)} times`);
  }
});
