// heroSide.view() must match the ViewState typedefs in shared/contracts.js field for field. The expected
// shapes are read from that file, so a contract change shows up here.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FX, PICKUP } from '../src/shared/contracts.js';
import { createRig, arenaMission, makeInput } from '../src/sim/testkit.js';
import { testHeroStats } from '../src/sim/session.js';
import { deflectShot } from '../src/sim/hero-attacks.js';
import { spawnPickup } from '../src/sim/pickups.js';

const GROUND = 600;
const source = readFileSync(new URL('../src/shared/contracts.js', import.meta.url), 'utf8');

/** Every `@typedef {Object} Name` in the contract: name -> [{ name, type, optional }]. */
function parseTypedefs(text) {
  const defs = {};
  for (const block of text.split('/**').slice(1)) {
    const head = block.match(/@typedef \{Object\} (\w+)/);
    if (!head) continue;
    defs[head[1]] = [];
    for (const line of block.split('\n')) {
      const m = line.match(/@property \{(.+)\} (\[?\w+\]?)/);
      if (m) defs[head[1]].push({ type: m[1], name: m[2].replace(/[[\]]/g, ''), optional: m[2].startsWith('[') });
    }
  }
  return defs;
}
const DEFS = parseTypedefs(source);

/** Split "a|b|{c:d|e}" on the separators that are not inside braces or quotes. */
function splitTop(text, separator) {
  const parts = [];
  let depth = 0;
  let quoted = false;
  let current = '';
  for (const ch of text) {
    if (ch === "'") quoted = !quoted;
    if (!quoted && (ch === '{' || ch === '<' || ch === '[')) depth++;
    if (!quoted && (ch === '}' || ch === '>' || ch === ']')) depth--;
    if (ch === separator && depth === 0 && !quoted) {
      parts.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  parts.push(current.trim());
  return parts;
}

const seenArrays = new Set();

function checkType(value, type, path) {
  type = type.trim();
  const union = splitTop(type, '|');
  if (union.length > 1) {
    const errors = [];
    for (const option of union) {
      try {
        checkType(value, option, path);
        return;
      } catch (error) {
        errors.push(error.message);
      }
    }
    assert.fail(`${path}: ${JSON.stringify(value)} fits none of ${type}`);
  }
  if (type.endsWith('[]')) {
    assert.ok(Array.isArray(value), `${path} should be an array`);
    if (value.length) seenArrays.add(path.replace(/\[\d+\]/g, '[]'));
    value.forEach((item, i) => checkType(item, type.slice(0, -2), `${path}[${i}]`));
    return;
  }
  if (type.startsWith('{')) {
    const fields = splitTop(type.slice(1, -1), ',').map((f) => {
      const at = f.indexOf(':');
      return { name: f.slice(0, at).trim().replace('?', ''), type: f.slice(at + 1).trim(), optional: f[at - 1] === '?' };
    });
    return checkFields(value, fields, path);
  }
  if (type.startsWith("'")) return assert.equal(value, type.slice(1, -1), `${path}`);
  if (type === 'null') return assert.equal(value, null, `${path} should be null`);
  if (type === 'number') return assert.ok(typeof value === 'number' && !Number.isNaN(value), `${path} should be a number, got ${value}`);
  if (type === 'string') return assert.equal(typeof value, 'string', `${path} should be a string, got ${value}`);
  if (type === 'boolean') return assert.equal(typeof value, 'boolean', `${path} should be a boolean, got ${value}`);
  if (type === 'MissionDef') return assert.equal(typeof value, 'object');
  if (type === "HeroStats['look']") return checkType(value, DEFS.HeroStats.find((p) => p.name === 'look').type, path);
  assert.ok(DEFS[type], `${path}: unknown contract type ${type}`);
  checkFields(value, DEFS[type], path);
}

function checkFields(object, fields, path) {
  assert.ok(object && typeof object === 'object' && !Array.isArray(object), `${path} should be an object`);
  const allowed = fields.map((f) => f.name);
  for (const key of Object.keys(object)) assert.ok(allowed.includes(key), `${path}.${key} is not in the contract`);
  for (const field of fields) {
    if (!(field.name in object)) {
      assert.ok(field.optional, `${path}.${field.name} is missing`);
      continue;
    }
    if (field.optional && object[field.name] === undefined) continue;
    checkType(object[field.name], field.type, `${path}.${field.name}`);
  }
}

test('contract parser: finds the view typedefs', () => {
  for (const name of ['ViewState', 'HeroView', 'EnemyView', 'SpawnerView', 'FxEvent', 'HudView', 'MissionResult']) {
    assert.ok(DEFS[name] && DEFS[name].length > 3, `${name} parsed`);
  }
  assert.deepEqual(DEFS.ViewState.map((p) => p.name), ['t', 'me', 'mission', 'heroes', 'enemies', 'spawners', 'gates', 'traps', 'shots', 'projectiles', 'pickups', 'areas', 'chests', 'shrines', 'plots', 'props', 'carts', 'presses', 'bronze', 'events', 'hud']);
});

test('view: matches the contract before the first step', () => {
  const rig = createRig();
  const view = rig.side.view();
  checkType(view, 'ViewState', 'view');
  assert.equal(view.me, 'h1');
  assert.equal(view.mission, rig.mission, 'the mission is the same object every frame');
  assert.equal(view.heroes[0].id, 'h1');
  assert.equal(view.hud.state, 'playing');
});

test('view: matches the contract field for field through a busy fight, and every FX type is produced', () => {
  const mission = arenaMission({ spawners: [{ x: 500, y: GROUND }], tollSize: 6, gateX: 2400, start: { x: 1500 }, mix: { rusher: 1 }, chests: [{ x: 1500, y: GROUND }], shrines: [{ x: 1550, y: GROUND, gives: 'midas' }], barrels: [{ x: 200, y: GROUND }], rails: [{ x0: 700, x1: 2300, y: 100, every: 9, at: 2 }], presses: [{ x: 1900, y: 100, every: 5, at: 1 }] }); // the grave is out of bowshot, and the machines are overhead
  const stats = {
    ...testHeroStats('fletcher'),
    maxHealth: 200,
    critChance: 0.5,
    airJumps: 1,
    ability: { id: 'volley', power: 2, duration: 2, chargeNeeded: 6 },
    heavy: { id: 'firepot', kind: 'lob', damage: 40, blastRadius: 100, charges: 2, cooldown: 1, fuse: 0, stun: 0, knockback: 200, pool: { duration: 2, dps: 10, radius: 80 }, element: 'fire', elementPower: 1 },
  };
  const heroes = [{ id: 'h1', stats }, { id: 'h2', stats: { ...testHeroStats('reaver'), maxHealth: 1e6 } }];
  const rig = createRig({ mission, heroes, quiet: false });
  const produced = new Set();
  const check = () => {
    if (!rig.view) return;
    checkType(rig.view, 'ViewState', 'view');
    assert.equal(rig.view.mission, mission);
    for (const e of rig.view.events) {
      assert.ok(Object.values(FX).includes(e.type), `unknown FX type ${e.type}`);
      produced.add(e.type);
    }
  };
  const run = (seconds, input) => rig.run(seconds, (tick) => {
    check();
    const h2x = rig.session.hero('h2').debug.hero.x;
    const mine = typeof input === 'function' ? input(tick) : input || rig.aim();
    return { h1: mine, h2: makeInput({ aimX: h2x + 300, aimY: GROUND - 34, fire: tick % 120 < 60, moveX: tick % 240 < 120 ? 0.3 : -0.3 }) };
  });

  // open the chest, ask the shrine
  rig.ctx.keys = 1;
  run(0.1);
  for (let i = 0; i < 2; i++) { run(0.05, () => rig.aim({ interact: true })); run(0.1); }
  // jump, land, dodge
  run(0.1, () => rig.aim({ jump: true }));
  run(1);
  run(0.05, () => rig.aim({ dodge: true, moveX: -1 }));
  run(1);
  // a shot to send back
  rig.spawn('shooter', rig.h.x + 50, GROUND, { inert: true });
  rig.horde.spawnShot({ x: rig.h.x + 200, y: GROUND - 30, vx: -380, vy: 0, damage: 10 });
  run(0.42);
  deflectShot(rig.ctx, rig.ctx.shots[0]);
  run(0.05);
  // kills: hits and crits, Fervor up, the ability; a burster for a telegraph; the heavy weapon and its pool
  for (let i = 0; i < 12; i++) rig.spawn('rusher', rig.h.x + 250 + i * 14, GROUND, { inert: true, hp: 60 });
  run(4, () => rig.aim({ fire: true }));
  rig.spawn('burster', rig.h.x + 520, GROUND);
  run(0.05, () => rig.aim({ ability: true }));
  run(1, () => makeInput({ heavy: true, aimX: rig.h.x + 300, aimY: GROUND - 4 }));
  run(2.5, () => rig.aim({ fire: true }));
  run(1.2, () => rig.aim({ moveX: 1 })); // over the gold the kills left
  // get hurt, eat, go down, get up
  rig.horde.spawnShot({ x: rig.h.x + 80, y: GROUND - 30, vx: -380, vy: 0, damage: 20 });
  run(0.8);
  spawnPickup(rig.ctx, PICKUP.FOOD, rig.h.x + 20, GROUND - 10, 0);
  run(1.2);
  rig.h.hp = 1;
  rig.horde.spawnShot({ x: rig.h.x + 80, y: GROUND - 30, vx: -380, vy: 0, damage: 20 });
  run(4.5);
  // sit through a Toll, shooting at what comes from the grave's side; then break the spawner in two goes and walk out
  run(24, () => rig.aim({ fire: true, jump: rig.ticks % 90 < 20 }, -300, 0));
  rig.horde.hurt(rig.H.spawners[0].id, rig.H.spawners[0].maxHp * 0.5);
  run(0.5);
  rig.horde.hurt(rig.H.spawners[0].id, 1e9);
  run(0.5);
  for (const e of [...rig.H.enemies]) rig.horde.hurt(e.id, 1e9);
  // somebody gets a good word, and somebody else gets away with a coin
  rig.enemy(rig.spawn('support', rig.h.x - 350, GROUND)).cd = 0;
  rig.enemy(rig.spawn('rusher', rig.h.x - 380, GROUND, { inert: true })).hp = 1;
  spawnPickup(rig.ctx, PICKUP.GOLD, rig.h.x - 300, GROUND, 5);
  rig.spawn('thief', rig.h.x - 400, GROUND);
  run(9);
  // a boss loses the first of his parts
  const boss = rig.enemy(rig.spawn('escapement', rig.h.x + 300, GROUND, { inert: true }));
  run(0.2);
  boss.broken = 1;
  run(0.2);
  // and another is caught by the ground he has dug up
  rig.H.plots.push({ id: 9999, x: rig.h.x + 400, w: 120, y: GROUND });
  const sexton = rig.enemy(rig.spawn('sexton', rig.h.x + 460, GROUND, { inert: true }));
  run(0.2);
  Object.assign(sexton, { stunT: 1, caught: 'earth' });
  run(0.2);
  for (const e of [...rig.H.enemies]) rig.horde.hurt(e.id, 1e9);
  rig.h.hp = rig.h.maxHp; // whatever state the fight left the hero in, stand them up for the walk out
  rig.h.down = false;
  rig.h.out = false;
  spawnPickup(rig.ctx, PICKUP.ITEM, rig.h.x + 60, GROUND - 60, 0, { item: { uid: 't', base: 'shortbow', slot: 'primary', classId: 'fletcher', rarity: 4, ilvl: 1, affixes: [], legendary: 'stormcallersstring', name: 'Test' } });
  run(6, () => rig.aim({ moveX: 1 }));
  check();

  assert.equal(rig.view.hud.state, 'complete');
  assert.deepEqual([...produced].sort(), Object.values(FX).sort(), 'every FX type the contract lists was produced');
  const arrays = ['view.heroes', 'view.enemies', 'view.spawners', 'view.gates', 'view.traps', 'view.shots', 'view.projectiles', 'view.pickups', 'view.areas', 'view.chests', 'view.shrines', 'view.plots', 'view.carts', 'view.presses', 'view.events'];
  for (const name of arrays) assert.ok(seenArrays.has(name), `${name} had entries to check`);
  const kinds = new Set();
  rig.events.forEach((e) => { if (e.type === FX.PICKUP) kinds.add(e.kind); });
  assert.ok(kinds.has(PICKUP.GOLD) && kinds.has(PICKUP.FOOD));
});

test('view: events are handed out once', () => {
  const rig = createRig();
  rig.step(rig.aim({ jump: true }), 1);
  assert.ok(rig.view.events.some((e) => e.type === FX.JUMP));
  assert.equal(rig.side.view().events.length, 0, 'the next view starts empty');
});

test('view: other heroes are listed after me, with their projectiles', () => {
  const heroes = [{ id: 'h1', stats: testHeroStats('fletcher') }, { id: 'h2', stats: testHeroStats('reaver') }];
  const rig = createRig({ heroes });
  rig.run(0.5, () => ({ h1: makeInput(), h2: makeInput({ fire: true, aimX: 3000, aimY: GROUND - 100 }) }));
  assert.deepEqual(rig.view.heroes.map((h) => h.id), ['h1', 'h2']);
  assert.equal(rig.view.heroes[1].classId, 'reaver');
  assert.equal(rig.view.heroes[1].firing, true);
  const theirs = rig.view.projectiles.filter((p) => p.owner === 'h2');
  assert.ok(theirs.length >= 1, 'the other hero\'s axes are in my view');
  const view2 = rig.session.hero('h2').view();
  assert.deepEqual(view2.heroes.map((h) => h.id), ['h2', 'h1']);
  assert.ok(view2.projectiles.filter((p) => p.owner === 'h2').length >= 1);
});

test('view: the HUD shows the hero\'s level, and a shooter shows where it is aiming while it winds up and fires', () => {
  const rig = createRig({ stats: { ...testHeroStats('fletcher'), level: 7, maxHealth: 1e6 } });
  assert.equal(rig.side.view().hud.level, 7);
  rig.place(1000);
  const id = rig.spawn('shooter', 1420, GROUND - 0);
  const other = rig.spawn('rusher', 3000, GROUND, { inert: true });
  let aimed = 0;
  let idle = 0;
  rig.run(4, () => {
    rig.place(1000);
    const shooter = rig.view && rig.view.enemies.find((e) => e.id === id);
    if (!shooter) return null; // not seen yet
    if (shooter.state === 'windup' || shooter.state === 'attack') {
      aimed++;
      assert.equal(typeof shooter.aim, 'number');
      assert.ok(Math.abs(Math.abs(shooter.aim) - Math.PI) < 0.2, `aiming left at the hero, level: ${shooter.aim}`);
    } else {
      idle++;
      assert.equal('aim' in shooter, false, 'no aim outside its wind-up and shot');
    }
    assert.equal('aim' in rig.view.enemies.find((e) => e.id === other), false, 'and never for another kind');
    return null;
  });
  assert.ok(aimed > 20 && idle > 20);
  assert.equal(rig.view.hud.level, 7);
});

test('view: a bone pile counts its time from the moment it fell', () => {
  const rig = createRig();
  rig.place(3000);
  let pile = null;
  for (let i = 0; i < 300 && !pile; i++) {
    rig.horde.hurt(rig.spawn('rusher', 1000, GROUND, { inert: true, pile: true }), 1e9, { by: 'h1', cause: 'hit' });
    pile = rig.H.enemies.find((e) => e.type === 'pile') || null;
  }
  rig.step(null, 2);
  const seen = () => rig.view.enemies.find((e) => e.type === 'pile');
  assert.ok(seen().stateT < 0.1, 'it starts at zero');
  assert.equal(seen().state, 'move');
  rig.run(1.4);
  assert.ok(Math.abs(seen().stateT - 1.43) < 0.06, `1.4 s on: ${seen().stateT}`);
  rig.run(1.2);
  assert.equal(seen(), undefined, 'and it is up again at 2.5 s');
  assert.equal(rig.view.enemies[0].type, 'rusher');
});
