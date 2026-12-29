// The enemies each faction has to itself: two of the Risen's, two of the Warren-folk's, two of the Clockwork Host's and two of the
// Standing Army's; and what is different about the rank and file of each.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ENEMY, FX } from '../src/shared/contracts.js';
import { enemyDamageScale } from '../src/shared/scaling.js';
import { ENEMIES, FACTIONS, isHidden, kindsOf } from '../src/data/enemies.js';
import { createRig, flatMission } from '../src/sim/testkit.js';
import { testHeroStats } from '../src/sim/session.js';

const GROUND = 600;
const tank = (over) => ({ ...testHeroStats('fletcher'), maxHealth: 1e6, damageReduction: 0, critChance: 0, ...over });
const hit = (damage) => damage * enemyDamageScale(1);
const rigOf = (faction, over = {}) => createRig({ mission: flatMission({ faction, ...over }), stats: tank() });
const wall = (x, h, w = 120) => ({ x, y: GROUND - h, w, h, oneWay: false });
/** Stand still at `x` for `seconds`, looking at enemy `id` every tick. */
function watch(rig, id, seconds, look, x = rig.h.x) {
  rig.run(seconds, () => {
    const e = rig.enemy(id);
    if (e) look(e, rig);
    rig.h.x = x;
    return null;
  });
}
const statesOf = (rig, id, seconds) => { const all = []; watch(rig, id, seconds, (e) => { if (all.at(-1) !== e.state) all.push(e.state); }); return all; };
const shoot = (rig, id, damage = 1) => rig.H.reportFrom('h1', { enemyId: id, damage });

test('kinds: every faction has two that nobody else has, with names', () => {
  const own = { risen: [ENEMY.HOUND, ENEMY.GHOST], warren: [ENEMY.MOLE, ENEMY.COAT], clockwork: [ENEMY.TROLLEY, ENEMY.MUSICBOX], army: [ENEMY.BALLOON, ENEMY.BALLISTA] };
  for (const [faction, types] of Object.entries(own)) {
    for (const type of types) {
      assert.ok(FACTIONS[faction].skins[type].length > 3, type);
      for (const other of Object.keys(own)) if (other !== faction) assert.equal(FACTIONS[other].skins[type], undefined, `${type} is not one of ${other}`);
      assert.ok(ENEMIES[type].gold > 0 && ENEMIES[type].xp > 0 && ENEMIES[type].killPoints > 0, type);
    }
  }
});

test('kinds: the rank and file of the four are not alike: gobs are quick, footmen keep in step, a pike is long and only points forwards', () => {
  const file = Object.fromEntries(['risen', 'warren', 'clockwork', 'army'].map((f) => [f, kindsOf(f).rusher]));
  assert.equal(file.risen, ENEMIES.rusher);
  assert.ok(file.warren.speedMin > file.risen.speedMin + 20 && file.warren.speedMax < 330, 'and still nobody outruns a hero');
  assert.equal(file.clockwork.speedMin, file.clockwork.speedMax);
  assert.ok(file.army.reach > file.risen.reach * 1.5 && file.army.windup > file.risen.windup, 'more reach, and more warning');
  // on both sides of the link: the pikeman hits from where nobody else does, and not whoever is behind him
  for (const [faction, dx, facing, hurt] of [['army', 74, -1, true], ['risen', 74, -1, false], ['army', -60, -1, false], ['army', 74, 1, false]]) {
    const rig = rigOf(faction);
    const id = rig.spawn(ENEMY.RUSHER, rig.h.x + dx, GROUND, { inert: true });
    rig.step();
    Object.assign(rig.enemy(id), { facing, atk: 1, state: 'attack' });
    rig.step(null, 3);
    assert.equal(rig.fx(FX.HERO_HURT).length > 0, hurt, `${faction} at ${dx}, facing ${facing}`);
  }
});

test('hound: crouches, springs over what is in the way, hurts whoever it lands on once, and has to get up again', () => {
  const rig = rigOf('risen', { platforms: [wall(560, 60, 40)] });
  const id = rig.spawn(ENEMY.HOUND, 700);
  let top = GROUND;
  let crouched = 0;
  const all = [];
  watch(rig, id, 2.5, (e) => { top = Math.min(top, e.y); if (e.state === 'windup') crouched += 1 / 60; if (all.at(-1) !== e.state) all.push(e.state); });
  assert.ok(crouched >= ENEMIES.hound.windup - 0.02, `${crouched}`);
  assert.ok(top < GROUND - 45, `it was ${GROUND - top} px up`);
  const at = all.indexOf('windup');
  assert.deepEqual(all.slice(at, at + 3), ['windup', 'attack', 'stun'], `${all}`);
  const [first] = rig.fx(FX.HERO_HURT);
  assert.ok(Math.abs(first.value - hit(ENEMIES.hound.damage)) < 1e-9);
});

test('hound: whoever has moved out of the way is jumped past', () => {
  const rig = rigOf('risen');
  const id = rig.spawn(ENEMY.HOUND, rig.h.x + 200);
  let from = null;
  let landed = null;
  rig.run(3, () => {
    const e = rig.enemy(id);
    if (e.state === 'attack' && from === null) { from = e.x; rig.place(e.x + 150); } // behind it
    if (e.state === 'stun' && landed === null) landed = e.x;
    return null;
  });
  assert.ok(from !== null && landed < from - 90, `${from} to ${landed}`);
});

test('ghost: drifts straight through walls and hills while she can be seen through, and nothing touches her until she is there', () => {
  const rig = rigOf('risen', { platforms: [wall(700, 300, 200)] });
  const id = rig.spawn(ENEMY.GHOST, 1100, GROUND);
  let inside = false;
  let solid = null;
  let hidden = 0;
  watch(rig, id, 9, (e) => {
    if (e.x > 710 && e.x < 890 && e.y > 320) inside = true;
    if (e.state === 'fade') {
      hidden += 1;
      assert.ok(isHidden(e.type, e.state));
      shoot(rig, id, 5);
      assert.equal(e.hp, e.maxHp, 'a shot goes through');
      if (rig.ctx.seen.enemyById.has(id)) assert.ok(!rig.ctx.seen.enemies.some((o) => o.id === id) || rig.ctx.seen.enemyById.get(id).state !== 'fade', 'and the hero has nothing there to aim at');
    } else if (solid === null) { solid = e.state; }
  });
  assert.ok(inside, 'through the wall, not round it');
  assert.ok(hidden > 60);
  assert.equal(solid, 'move', 'she arrives solid, and fades');
  assert.ok(rig.fx(FX.HERO_HURT).length >= 1, 'she has said it');
  rig.run(8, () => { const e = rig.enemy(id); if (e && e.state !== 'fade') shoot(rig, id, 1e6); return null; });
  assert.equal(rig.enemy(id), null, 'and she can be hit while she is upset');
});

test('ghost: is shown while she cannot be hit', () => {
  const rig = rigOf('risen');
  const id = rig.spawn(ENEMY.GHOST, rig.h.x + 600);
  let faded = 0;
  watch(rig, id, 4, () => { const e = rig.view && rig.view.enemies.find((o) => o.id === id); if (e && e.state === 'fade') faded++; });
  assert.ok(faded > 30);
});

test('mole: goes underneath, where nothing touches him, and says where he will come up before he does', () => {
  const rig = rigOf('warren', { platforms: [wall(760, 230)] });
  const id = rig.spawn(ENEMY.MOLE, 1200);
  let marked = 0;
  let past = false;
  const all = [];
  watch(rig, id, 8, (e) => {
    if (all.at(-1) !== e.state) all.push(e.state);
    if (isHidden(e.type, e.state)) {
      shoot(rig, id, 5);
      assert.equal(e.hp, e.maxHp);
      if (e.x < 760) past = true;
    }
    if (e.state === 'fuse' && rig.view.areas.some((a) => a.kind === 'telegraph' && Math.abs(a.x - e.x) < 5)) marked += 1 / 60;
  });
  const down = all.indexOf('under');
  assert.ok(down > 0 && all[down + 1] === 'fuse', `${all}`);
  assert.ok(past, 'under a wall');
  assert.ok(marked > ENEMIES.mole.fuse - 0.1, `marked for ${marked} s`);
  assert.ok(rig.fx(FX.HERO_HURT).some((f) => Math.abs(f.value - hit(ENEMIES.mole.blastHero)) < 1e-9));
  assert.ok(all.slice(down + 2).some((s) => s === 'stun'), 'he is out of breath when he gets there');
});

test('mole: a hard knock spoils his hole, and he is never lost under a floor', () => {
  const rig = rigOf('warren');
  const id = rig.spawn(ENEMY.MOLE, rig.h.x + 260);
  let spoiled = false;
  watch(rig, id, 20, (e) => {
    assert.ok(e.y <= GROUND + 1);
    if (e.state === 'dig' && !spoiled) { spoiled = true; rig.H.reportFrom('h1', { enemyId: id, damage: 0, knockX: 400, cause: 'hit' }); assert.equal(e.state, 'move'); }
  });
  assert.ok(spoiled);
});

test('gentleman: is five small gobs in a coat', () => {
  const rig = rigOf('warren');
  const id = rig.spawn(ENEMY.COAT, rig.h.x + 500, GROUND, { inert: true });
  rig.horde.hurt(id, 1e6, { by: 'h1', cause: 'hit' });
  rig.step();
  const left = rig.H.enemies;
  assert.deepEqual(left.map((e) => e.type), Array(ENEMIES.coat.parts).fill(ENEMY.RUSHER));
  for (const e of left) assert.equal(e.maxHp, kindsOf('warren').rusher.small.health);
  assert.ok(new Set(left.map((e) => Math.round(e.x))).size === ENEMIES.coat.parts, 'not all in one place');
  const far = rigOf('warren');
  far.spawn(ENEMY.COAT, far.h.x + 100);
  far.run(2);
  assert.ok(Math.abs(far.fx(FX.HERO_HURT)[0].value - hit(ENEMIES.coat.damage)) < 1e-9, 'and he reaches a long way with that umbrella');
});

test('trolley: goes from wall to wall, chases nobody, and is jumped over', () => {
  const rig = rigOf('clockwork', { platforms: [wall(300, 100), wall(900, 100)] });
  rig.place(600);
  const id = rig.spawn(ENEMY.TROLLEY, 800);
  const turns = [];
  let last = 0;
  watch(rig, id, 8, (e) => { if (e.state === 'charge' && e.facing !== last) { last = e.facing; turns.push(e.x); } }, 600);
  assert.ok(turns.length >= 4, `${turns}`);
  assert.ok(rig.fx(FX.HERO_HURT).length >= 2, 'whoever stands in its way is run into, every time it comes past');
  const over = rigOf('clockwork', { platforms: [wall(300, 100), wall(900, 100)] });
  over.place(600);
  const it = over.spawn(ENEMY.TROLLEY, 800);
  over.run(3, () => {
    const e = over.enemy(it);
    const near = (over.h.x - e.x) * e.facing > 0 && Math.abs(over.h.x - e.x) < 88;
    return over.aim({ jump: near || over.h.vy < 0 });
  });
  assert.equal(over.fx(FX.HERO_HURT).length, 0);
});

test('trolley: with no wall to turn at, it turns some way past the hero', () => {
  const rig = rigOf('clockwork');
  rig.place(3000);
  const id = rig.spawn(ENEMY.TROLLEY, 3400);
  let least = Infinity;
  watch(rig, id, 7, (e) => { least = Math.min(least, e.x); }, 3000);
  assert.ok(least < 3000 - ENEMIES.trolley.past + 60 && least > 3000 - ENEMIES.trolley.past - 160, `${least}`);
});

test('musical box: finds its distance, opens, and plays slow notes a row at a time', () => {
  const def = ENEMIES.musicbox;
  const rig = rigOf('clockwork');
  rig.place(2000);
  const id = rig.spawn(ENEMY.MUSICBOX, 2520);
  const seen = new Set();
  let atOnce = 0;
  let wound = 0;
  watch(rig, id, 6.5, (e) => {
    if (e.state === 'windup') { wound += 1 / 60; assert.ok(Math.abs(e.x - 2000) <= def.holdMax + 5); }
    for (const s of rig.H.shots.list) { seen.add(s.id); assert.equal(s.kind, 'note'); assert.ok(Math.hypot(s.vx, s.vy) < 250, 'slow'); }
    atOnce = Math.max(atOnce, e.vx === 0 ? 1 : 0);
  }, 2000);
  assert.ok(wound >= def.tell - 0.05);
  assert.equal(seen.size, def.bars * def.notes);
});

test('balloon: keeps over the hero and lets things fall on a spot it has marked; the basket comes down on whoever is below', () => {
  const rig = rigOf('army');
  rig.place(2000);
  const id = rig.spawn(ENEMY.BALLOON, 2300, GROUND - 200);
  let marks = 0;
  watch(rig, id, 7, (e) => { marks = Math.max(marks, rig.H.marks.list.length); for (const s of rig.H.shots.list) assert.equal(s.vx, 0, 'straight down'); assert.ok(e.y < GROUND - 90); }, 2000);
  assert.ok(marks > 0);
  assert.ok(rig.fx(FX.HERO_HURT).length >= 1, 'whoever stays there gets it');
  const e = rig.enemy(id);
  const below = rig.spawn(ENEMY.RUSHER, e.x + 20, GROUND, { inert: true });
  rig.horde.hurt(id, 1e6, { by: 'h1', cause: 'hit' });
  rig.run(1.2);
  assert.equal(rig.enemy(below), null);
  assert.equal(rig.H.traps.length, 0, 'nothing is left hanging');
});

test('ballista: takes aim for a long time, stops following before it looses, and is not to be stood in front of', () => {
  const def = ENEMIES.ballista;
  const rig = rigOf('army');
  rig.place(2000);
  const id = rig.spawn(ENEMY.BALLISTA, 2420);
  let took = 0;
  const lines = [];
  let bolt = null;
  rig.run(7, () => {
    const e = rig.enemy(id);
    if (e.state === 'windup' && bolt === null) {
      took += 1 / 60;
      lines.push(e.aim);
      if (e.stateT > def.tell - def.sets + 0.05) rig.place(2000, 420); // up out of it, once it has settled
    }
    for (const s of rig.H.shots.list) bolt = bolt || s;
    return null;
  });
  assert.ok(took >= def.tell - 0.05, `${took}`);
  assert.ok(bolt && bolt.kind === 'bolt' && Math.abs(Math.atan2(bolt.vy, bolt.vx) - lines.at(-1)) < 1e-9, 'it goes where it was pointing');
  assert.ok(new Set(lines.slice(-25)).size === 1, 'which did not change any more');
  const still = rigOf('army');
  still.place(2000);
  still.spawn(ENEMY.BALLISTA, 2420);
  still.run(4);
  assert.ok(Math.abs(still.fx(FX.HERO_HURT)[0].value - hit(def.boltDamage)) < 1e-9);
});

test('kinds: all eight get by in a small room with everything in it, and nobody ends up in a wall or lost', () => {
  for (const [faction, types] of [['risen', [ENEMY.HOUND, ENEMY.GHOST]], ['warren', [ENEMY.MOLE, ENEMY.COAT]], ['clockwork', [ENEMY.TROLLEY, ENEMY.MUSICBOX]], ['army', [ENEMY.BALLOON, ENEMY.BALLISTA]]]) {
    const rig = rigOf(faction, { width: 1800, zones: [{ x0: 0, x1: 1700, spawners: [], mix: { rusher: 1 }, tollSize: 0 }], end: { x: 1750 }, platforms: [wall(700, 100), { x: 900, y: 480, w: 200, h: 16, oneWay: true }] });
    const ids = types.flatMap((type) => [300, 800, 1400].map((x) => rig.spawn(type, x, x === 800 ? 500 : GROUND)));
    rig.run(25, (tick) => rig.aim({ moveX: Math.sin(tick / 70), jump: tick % 50 < 10 }));
    for (const id of ids) {
      const e = rig.enemy(id);
      assert.ok(e && Number.isFinite(e.x) && Number.isFinite(e.y) && e.x > 0 && e.x < 1800 && e.y <= GROUND + 0.1 && e.y > 0, `${faction} ${e && e.type}: ${e && e.x},${e && e.y}`);
    }
  }
});
