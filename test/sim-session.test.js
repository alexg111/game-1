// createSession, the default drop roller, the baseline hero stats, determinism and interpolation.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DT, HORDE_PEER } from '../src/shared/contracts.js';
import { createSession, defaultDropRoller, testHeroStats } from '../src/sim/session.js';
import { botInput } from '../src/sim/bot.js';
import { MISSIONS } from '../src/data/missions/index.js';
import { createRig, flatMission, makeInput } from '../src/sim/testkit.js';

const GROUND = 600;
const root = fileURLToPath(new URL('..', import.meta.url));
const contract = readFileSync(join(root, 'src/shared/contracts.js'), 'utf8');

/** Property names of one `@typedef {Object} Name` in the contract. */
function fieldsOf(name) {
  const block = contract.split('/**').find((b) => new RegExp(`@typedef \\{Object\\} ${name}\\b`).test(b));
  assert.ok(block, `typedef ${name} exists`);
  return [...block.matchAll(/@property \{.+\} (\w+)/g)].map((m) => m[1]);
}

test('session: the API from the architecture doc', () => {
  const mission = flatMission();
  const session = createSession({ mission, heroes: [{ id: 'a', stats: testHeroStats('fletcher') }, { id: 'b', stats: testHeroStats('reaver') }], seed: 3 });
  assert.equal(typeof session.step, 'function');
  assert.equal(typeof session.hub.step, 'function');
  assert.equal(typeof session.horde.step, 'function');
  for (const id of ['a', 'b']) {
    const side = session.hero(id);
    assert.equal(typeof side.step, 'function');
    assert.equal(typeof side.view, 'function');
    assert.equal(side.result(), null);
  }
  assert.equal(session.hero('nobody'), undefined);
  session.step({ a: makeInput({ moveX: 1 }) }, DT); // a missing input means "nothing pressed"
  session.step({}, DT);
  session.step({}); // dt defaults to one tick
  assert.ok(session.hero('a').view().heroes[0].x > mission.start.x);
  assert.equal(session.hero('b').view().heroes[0].x, mission.start.x);
  assert.ok(Math.abs(session.hero('a').view().t - 3 * DT) < 1e-9);
});

test('session: solo play is one hero and the default link, with no added delay', () => {
  const rig = createRig();
  const id = rig.spawn('rusher', rig.h.x + 600, GROUND);
  rig.run(0.5);
  for (let i = 0; i < 30; i++) {
    const before = rig.enemy(id).x; // what the horde side published last tick
    rig.step();
    assert.equal(rig.view.enemies[0].x, before, 'the view shows the newest state the link has delivered');
  }
});

test('session: at 15 states a second, enemies and other heroes are blended between states', () => {
  const heroes = [{ id: 'h1', stats: testHeroStats('fletcher') }, { id: 'h2', stats: { ...testHeroStats('fletcher'), maxHealth: 1e6 } }];
  const rig = createRig({ heroes, link: { rateHz: 15 } });
  const id = rig.spawn('brute', rig.h.x + 1500, GROUND);
  rig.run(1, () => ({ h2: makeInput({ moveX: 1 }) }));
  const enemySteps = [];
  const heroSteps = [];
  let lastEnemy = rig.view.enemies[0].x;
  let lastHero = rig.view.heroes[1].x;
  rig.run(2, () => {
    enemySteps.push(lastEnemy - rig.view.enemies[0].x);
    heroSteps.push(rig.view.heroes[1].x - lastHero);
    lastEnemy = rig.view.enemies[0].x;
    lastHero = rig.view.heroes[1].x;
    return { h2: makeInput({ moveX: 1 }) };
  });
  const walk = rig.enemy(id).speed * DT;
  for (const step of enemySteps.slice(2)) assert.ok(step > walk * 0.5 && step < walk * 1.5, `the brute glides ${step.toFixed(2)} px a tick, not in jumps of ${(walk * 4).toFixed(2)}`);
  const run = 330 * DT;
  for (const step of heroSteps.slice(2)) assert.ok(step > run * 0.5 && step < run * 1.5, `the other hero glides ${step.toFixed(2)} px a tick`);
  const lag = rig.session.hero('h2').debug.hero.x - rig.view.heroes[1].x;
  assert.ok(lag > 0 && lag < 330 * 0.12, `drawn a little in the past: ${lag.toFixed(1)} px behind`);
});

test('session: the same seed and inputs give the same run; another seed gives another', () => {
  const play = (seed) => {
    const session = createSession({ mission: MISSIONS['barrowfields-1'], heroes: [{ id: 'h1', stats: testHeroStats('fletcher') }], seed });
    const side = session.hero('h1');
    let view = side.view();
    const digest = [];
    for (let tick = 0; tick < 45 * 60; tick++) {
      session.step({ h1: botInput(view) }, DT);
      view = side.view();
      if (tick % 300 === 299) {
        digest.push(JSON.stringify([view.heroes, view.enemies, view.spawners, view.pickups, view.hud]));
      }
    }
    return { digest, deaths: session.horde.debug.counters.deaths };
  };
  const one = play(5);
  const two = play(5);
  const other = play(6);
  assert.ok(one.deaths > 20, `something happened: ${one.deaths} deaths`);
  assert.deepEqual(one, two);
  assert.notDeepEqual(one.digest, other.digest);
});

test('session: the headless core uses no clocks, timers, Math.random or browser objects', () => {
  const banned = [/Math\.random/, /Date\.now/, /new Date\b/, /performance\.now/, /setTimeout|setInterval|requestAnimationFrame/, /\bwindow\./, /\bdocument\./, /localStorage/];
  const files = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (name.endsWith('.js')) files.push(path);
    }
  };
  for (const dir of ['src/sim', 'src/link', 'src/data/missions']) walk(join(root, dir));
  files.push(join(root, 'src/data/enemies.js'), join(root, 'src/data/tuning.js'));
  assert.ok(files.length > 12);
  for (const file of files) {
    const code = readFileSync(file, 'utf8').split('\n').filter((line) => !line.trim().startsWith('//') && !line.trim().startsWith('*')).join('\n');
    for (const pattern of banned) assert.ok(!pattern.test(code), `${file} uses ${pattern}`);
  }
});

test('testHeroStats: fills every HeroStats field for the Fletcher and the Reaver', () => {
  for (const classId of ['fletcher', 'reaver']) {
    const stats = testHeroStats(classId);
    assert.deepEqual(Object.keys(stats).sort(), fieldsOf('HeroStats').sort(), `${classId} stats`);
    assert.deepEqual(Object.keys(stats.primary).sort(), fieldsOf('WeaponSpec').sort());
    assert.deepEqual(Object.keys(stats.heavy).sort(), fieldsOf('HeavySpec').sort());
    assert.deepEqual(Object.keys(stats.ability).sort(), fieldsOf('AbilitySpec').sort());
    assert.deepEqual(Object.keys(stats.perks).sort(), fieldsOf('HeroPerks').sort());
    assert.deepEqual(Object.keys(stats.look).sort(), ['armor', 'boots', 'cloak', 'heavy', 'helm', 'primary']);
    assert.equal(stats.classId, classId);
    assert.equal(stats.level, 1);
  }
  const fletcher = testHeroStats('fletcher');
  assert.equal(fletcher.ability.id, 'volley');
  assert.equal(fletcher.airJumps, 1, 'the Fletcher trait: one extra air jump');
  assert.equal(fletcher.attackWhileDodging, true);
  assert.deepEqual([fletcher.primary.mode, fletcher.primary.path, fletcher.primary.damage, fletcher.primary.interval], ['auto', 'straight', 10, 0.22]);
  const reaver = testHeroStats('reaver');
  assert.equal(reaver.ability.id, 'whirl');
  assert.equal(reaver.closeRangeBonus, 1.3, 'the Reaver trait: 30% more damage up close');
  assert.notEqual(testHeroStats('fletcher'), fletcher, 'a fresh object every call');
  assert.throws(() => testHeroStats('hexer'), /fletcher|reaver/);
});

test('tuning: the climb out of the ground lasts the contract\'s SPAWN_TIME', async () => {
  const { SPAWN_TIME } = await import('../src/shared/contracts.js');
  const { TUNING } = await import('../src/data/tuning.js');
  assert.equal(TUNING.director.spawnTime, SPAWN_TIME);
});

test('defaultDropRoller: gold, XP and food only, from a seed', () => {
  const death = { seq: 1, enemyId: 9, type: 'brute', elite: null, x: 0, y: 0, killerId: 'h1', cause: 'hit', level: 1, rewarded: true, element: null, power: 0, champion: false };
  const ctx = { heroId: 'h1', classId: 'fletcher', fervorStep: 0, goldFind: 1, xpGain: 1, foodFind: 1, seed: 1234 };
  const drops = defaultDropRoller(death, ctx);
  assert.deepEqual(Object.keys(drops).sort(), ['charge', 'food', 'gold', 'items', 'xp']);
  assert.equal(drops.charge, false);
  assert.deepEqual(drops.items, []);
  assert.ok(drops.gold >= 16 && drops.gold <= 24 && Number.isInteger(drops.gold));
  assert.equal(drops.xp, 20);
  assert.deepEqual(defaultDropRoller(death, ctx), drops, 'same seed, same drops');

  assert.equal(defaultDropRoller(death, { ...ctx, fervorStep: 4 }).xp, 40, '+25% a Fervor step');
  assert.equal(defaultDropRoller(death, { ...ctx, xpGain: 1.5 }).xp, 30);
  assert.equal(defaultDropRoller({ ...death, level: 11 }, ctx).xp, 50, 'rewards scale with the enemy level');
  assert.equal(defaultDropRoller({ ...death, elite: 'hasted' }, ctx).xp, 100, 'an elite is worth five times as much');
  assert.ok(Math.abs(defaultDropRoller(death, { ...ctx, goldFind: 3 }).gold - drops.gold * 3) <= 2, 'goldFind multiplies gold');
  assert.deepEqual(defaultDropRoller({ ...death, rewarded: false }, ctx), { gold: 0, xp: 0, food: false, charge: false, items: [] });

  let food = 0;
  for (let seed = 1; seed <= 4000; seed++) if (defaultDropRoller({ ...death, type: 'rusher' }, { ...ctx, seed }).food) food++;
  assert.ok(food > 80 && food < 160, `about 3% of kills drop food: ${food} of 4000`);
  let more = 0;
  for (let seed = 1; seed <= 4000; seed++) if (defaultDropRoller({ ...death, type: 'rusher' }, { ...ctx, seed, foodFind: 2 }).food) more++;
  assert.ok(more > 190 && more < 290, `foodFind doubles it: ${more} of 4000`);
  assert.ok(defaultDropRoller({ ...death, type: 'spawner' }, ctx).gold >= 40, 'a spawner pays a burst of gold');
});

test('drops: every hero rolls their own, seeded per death and hero', () => {
  const seen = { h1: [], h2: [] };
  const roller = (death, ctx) => {
    seen[ctx.heroId].push({ seq: death.seq, seed: ctx.seed, classId: ctx.classId });
    return defaultDropRoller(death, ctx);
  };
  const heroes = [{ id: 'h1', stats: testHeroStats('fletcher') }, { id: 'h2', stats: testHeroStats('reaver') }];
  const rig = createRig({ heroes, dropRoller: roller });
  rig.place(3000);
  for (let i = 0; i < 5; i++) rig.horde.hurt(rig.spawn('shooter', 1000 + i * 10, GROUND, { inert: true }), 1e9, { by: 'h1' });
  rig.run(0.5);
  assert.equal(seen.h1.length, 5);
  assert.equal(seen.h2.length, 5, 'every hero gets drops from every death, whoever landed the kill');
  assert.deepEqual(seen.h1.map((s) => s.seq), seen.h2.map((s) => s.seq));
  const seeds = [...seen.h1, ...seen.h2].map((s) => s.seed);
  assert.equal(new Set(seeds).size, 10, 'the seed is unique per death and hero');
  assert.equal(seen.h2[0].classId, 'reaver');
  const xp1 = rig.view.hud.xp;
  const xp2 = rig.session.hero('h2').view().hud.xp;
  assert.ok(xp1 > 0 && xp1 === xp2, 'XP is shared: both earn it');
  assert.equal(rig.view.hud.kills, 5);
  assert.equal(rig.session.hero('h2').view().hud.kills, 0, 'but the kills are credited to whoever landed them');
  const late = rig.session.hub.join('late');
  rig.step();
  assert.equal(late.peers().has(HORDE_PEER), true, 'the horde is a peer on the link');
  assert.deepEqual([...late.peers().keys()].sort(), ['h1', 'h2', HORDE_PEER].sort());
});
