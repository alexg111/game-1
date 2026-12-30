// Elites: any behaviour, five times the health, one modifier. Roughly 1 in 80 spawns from the second zone on.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ELITE_MOD, ENEMY, FX } from '../src/shared/contracts.js';
import { TUNING } from '../src/data/tuning.js';
import { ENEMIES } from '../src/data/enemies.js';
import { createRig, flatMission } from '../src/sim/testkit.js';
import { defaultDropRoller, testHeroStats } from '../src/sim/session.js';

const GROUND = 600;
const L = TUNING.elite;
const stats = (over = {}) => ({ ...testHeroStats('fletcher'), critChance: 0, heavy: null, primary: { ...testHeroStats('fletcher').primary, knockback: 0 }, ...over });
const elite = (rig, type, mod, dx, opts = {}) => rig.spawn(type, rig.h.x + dx, GROUND, { elite: mod, ...opts });
const zone = (over) => ({ x0: 0, x1: 3000, spawners: [], mix: { rusher: 60, shooter: 15, flyer: 10, burster: 7, brute: 8 }, tollSize: 10, ...over });
function shoot(rig, n = 1, dx = 300) {
  for (let i = 0; i < n; i++) {
    rig.step(rig.aim({ fire: true }, dx, 0), 1);
    rig.run(0.25, () => rig.aim({}, dx, 0));
  }
  rig.run(0.3, () => rig.aim({}, dx, 0));
}

test('elites: two and a half times the health, one modifier, flagged in views and deaths', () => {
  const seen = [];
  const roller = (death, ctx) => {
    seen.push(death);
    return defaultDropRoller(death, ctx);
  };
  const rig = createRig({ stats: stats(), dropRoller: roller });
  const id = elite(rig, ENEMY.RUSHER, ELITE_MOD.HASTED, 300, { inert: true });
  const plain = rig.spawn(ENEMY.RUSHER, rig.h.x - 900, GROUND, { inert: true });
  rig.run(0.1);
  const e = rig.enemy(id);
  assert.equal(e.maxHp, ENEMIES[ENEMY.RUSHER].health * L.healthMult);
  assert.equal(e.elite, ELITE_MOD.HASTED);
  assert.equal(rig.view.enemies.find((v) => v.id === id).elite, ELITE_MOD.HASTED);
  assert.equal(rig.view.enemies.find((v) => v.id === plain).elite, null);
  shoot(rig, 46);
  assert.ok(rig.enemy(id) && rig.enemy(id).hp === 2.5, 'forty-six hits in: nearly there');
  const xpBefore = rig.view.hud.xp;
  shoot(rig, 1);
  assert.equal(rig.enemy(id), null);
  const death = seen.find((d) => d.enemyId === id);
  assert.equal(death.elite, ELITE_MOD.HASTED, 'the drop roller is told it was an elite');
  assert.equal(death.type, ENEMY.RUSHER);
  assert.equal(rig.view.hud.xp - xpBefore, Math.round(ENEMIES[ENEMY.RUSHER].xp * 3), 'and pays three times as much by default');
});

test('elites: roughly 1 in 48 spawns from the second zone on, none in the first, and every modifier turns up', () => {
  const tank = { ...testHeroStats('fletcher'), maxHealth: 1e9 };
  const count = (zones, seconds) => {
    const mission = flatMission({ zones, start: { x: 1500 }, end: { x: zones[zones.length - 1].x1 + 300 } });
    const rig = createRig({ mission, stats: tank, quiet: false });
    const mods = {};
    let elites = 0;
    let total = 0;
    const ids = new Set();
    rig.run(seconds, () => {
      for (const e of rig.H.enemies) {
        if (ids.has(e.id) || e.from === 'pile' || e.from === 'split') continue;
        ids.add(e.id);
        total++;
        if (e.elite) {
          elites++;
          mods[e.elite] = (mods[e.elite] || 0) + 1;
          assert.equal(e.maxHp, ENEMIES[e.type].health * L.healthMult);
        }
      }
      if (rig.ticks % 30 === 0) for (const e of [...rig.H.enemies]) rig.horde.hurt(e.id, 1e9, { cause: 'blast' }); // make room for more
      rig.place(1500);
      return null;
    });
    return { elites, total, mods };
  };
  const spawners = [{ x: 600, y: GROUND }, { x: 2400, y: GROUND }, { x: 2700, y: GROUND }];
  const first = count([zone({ spawners })], 600);
  assert.ok(first.total > 300, `plenty of spawns: ${first.total}`);
  assert.equal(first.elites, 0, 'no elites in the first zone');

  assert.equal(L.chance, 1 / 48);
  const second = count([zone({ x1: 100, spawners: [] }), zone({ x0: 100, spawners })], 1900);
  assert.ok(second.total > 1000, `plenty of spawns: ${second.total}`);
  const share = second.elites / second.total;
  assert.ok(share > L.chance * 0.5 && share < L.chance * 1.8, `about 1 in 48: ${second.elites} of ${second.total}`);
  assert.ok(Object.keys(second.mods).every((m) => Object.values(ELITE_MOD).includes(m)));
  assert.ok(Object.keys(second.mods).length >= 4, `the modifiers vary: ${JSON.stringify(second.mods)}`);
});

test('shielded: blocks hits from the front until it has stopped its share of them', () => {
  const rig = createRig({ stats: stats() });
  const id = elite(rig, ENEMY.BRUTE, ELITE_MOD.SHIELDED, 60, { inert: true }); // it faces left, toward the hero
  rig.run(0.1);
  const e = rig.enemy(id);
  shoot(rig, 3, 60);
  assert.equal(e.hp, e.maxHp, 'three arrows from the front do nothing');
  assert.equal(e.shield, true);
  assert.equal(rig.view.enemies.find((v) => v.id === id).shield, true, 'the view shows the shield up');
  assert.ok(rig.fx(FX.DEFLECT).length >= 3, 'the hero side shows them glancing off');
  assert.equal(rig.fx(FX.HIT).length, 0);
  rig.H.reportFrom('h1', { enemyId: id, damage: e.maxHp * TUNING.elite.shieldHolds - e.stopped - 1, cause: 'hit', fromX: rig.h.x });
  assert.equal(e.shield, true, 'not quite yet');
  rig.H.reportFrom('h1', { enemyId: id, damage: 8, cause: 'hit', fromX: rig.h.x });
  assert.equal(e.shield, false, 'that was one too many');
  assert.equal(e.hp, e.maxHp, 'and it is stopped all the same');
  rig.run(0.2, () => rig.aim({}, 60, 0));
  assert.equal(rig.view.enemies.find((v) => v.id === id).shield, false, 'and the view shows it gone');
  const before = e.hp;
  shoot(rig, 1, 60);
  assert.equal(before - e.hp, 8, 'and now arrows bite');
});

test('shielded: a hit from behind gets through and breaks the shield', () => {
  const rig = createRig({ stats: stats() });
  const id = elite(rig, ENEMY.BRUTE, ELITE_MOD.SHIELDED, -200, { inert: true }); // it faces left: the hero is behind it
  rig.run(0.1);
  const e = rig.enemy(id);
  shoot(rig, 1, -200);
  assert.equal(e.maxHp - e.hp, 8, 'hit in the back');
  assert.equal(e.shield, false);

  const fire = createRig({ stats: stats() });
  const burning = elite(fire, ENEMY.BRUTE, ELITE_MOD.SHIELDED, 200, { inert: true });
  fire.run(0.1);
  fire.horde.debug.reportFrom('h1', { enemyId: burning, damage: 10, element: 'fire', elementPower: 1, cause: 'fire', fromX: fire.enemy(burning).x });
  fire.run(0.5);
  assert.ok(fire.enemy(burning).hp < fire.enemy(burning).maxHp, 'fire and other lingering damage ignore the shield');
  assert.equal(fire.enemy(burning).shield, true, 'without breaking it');
});

test('molten: leaves fire behind that burns heroes, and bursts when it dies', () => {
  const rig = createRig({ stats: stats({ maxHealth: 1000 }) });
  rig.place(2000);
  const id = elite(rig, ENEMY.RUSHER, ELITE_MOD.MOLTEN, 700);
  const hold = () => { rig.place(2000); return rig.aim(); };
  rig.run(3, hold);
  const fires = rig.view.areas.filter((a) => a.kind === 'hazard' && a.element === 'fire');
  assert.ok(fires.length >= 3, `a trail of fire: ${fires.length} patches`);
  assert.ok(fires.every((f) => f.r === L.moltenFireRadius && f.ttl > 0 && f.ttl <= L.moltenFireTime));
  assert.ok(fires.some((f) => f.x > 2200), 'left where it walked');
  rig.horde.hurt(id, rig.enemy(id).hp - 1);
  rig.run(1.2, hold); // it reaches the hero and stands on them, burning
  const hpBefore = rig.h.hp;
  rig.horde.hurt(id, 1e9);
  rig.run(0.2, hold);
  const boom = rig.fx(FX.EXPLODE).find((e) => e.element === 'fire');
  assert.ok(boom, 'it bursts');
  assert.equal(boom.r, L.moltenBurst.radius);
  assert.ok(rig.h.hp <= hpBefore - L.moltenBurst.heroDamage + 1e-9 || rig.view.heroes[0].invuln, 'and the burst hurts a hero next to it');

  // standing in a patch of its fire hurts
  const walk = createRig({ stats: stats({ maxHealth: 1000 }) });
  walk.place(2000);
  const far = elite(walk, ENEMY.RUSHER, ELITE_MOD.MOLTEN, 500);
  walk.run(1.5, () => { walk.place(2000); return null; });
  const patch = walk.view.areas.find((a) => a.kind === 'hazard' && a.element === 'fire');
  walk.horde.hurt(far, 1e9, { cause: 'other' });
  walk.run(0.6, () => { walk.place(patch.x + 600); return null; }); // out of the burst, let it settle
  const hp = walk.h.hp;
  walk.run(0.4, () => { walk.place(patch.x); return null; });
  assert.ok(walk.h.hp <= hp - L.moltenFireDamage + 1e-9, `a hero standing in the fire is burned: ${hp} to ${walk.h.hp}`);
});

test('splitting: two smaller copies on death', () => {
  const rig = createRig({ stats: stats() });
  const id = elite(rig, ENEMY.SHOOTER, ELITE_MOD.SPLITTING, 300, { inert: true });
  rig.run(0.1);
  rig.horde.hurt(id, 1e9, { by: 'h1', cause: 'hit' });
  rig.run(0.2);
  assert.equal(rig.enemy(id), null);
  const copies = rig.H.enemies;
  assert.equal(copies.length, L.splitCopies);
  for (const c of copies) {
    assert.equal(c.type, ENEMY.SHOOTER);
    assert.equal(c.elite, null, 'the copies are not elites');
    assert.equal(c.maxHp, ENEMIES[ENEMY.SHOOTER].health * L.splitHealth);
    assert.equal(c.scale, L.splitScale);
    assert.ok(Math.abs(c.x - (rig.h.x + 300)) < 80);
  }
  assert.equal(rig.view.enemies.length, 2);
  assert.ok(rig.view.enemies.every((v) => v.scale === L.splitScale), 'the view says how small they are');
  shoot(rig, 26, 300);
  assert.equal(rig.H.enemies.length, 0, 'half health: thirteen hits each, and they do not split again');
});

test('hasted: half as fast again', () => {
  const rig = createRig({ stats: stats({ maxHealth: 1e6 }) });
  rig.place(3000);
  const fast = elite(rig, ENEMY.BRUTE, ELITE_MOD.HASTED, -1500);
  const slow = rig.spawn(ENEMY.BRUTE, rig.h.x + 1500, GROUND);
  rig.run(3, () => { rig.place(3000); return null; });
  const a = rig.enemy(fast);
  const b = rig.enemy(slow);
  const ratio = (Math.abs(a.vx) / a.speed) / (Math.abs(b.vx) / b.speed);
  assert.ok(Math.abs(ratio - L.hasteMult) < 0.05, `the hasted brute walks ${ratio.toFixed(2)} times as fast for its size`);
});

test('leeching: heals the enemies around it when it lands a hit', () => {
  const rig = createRig({ stats: stats({ maxHealth: 1000 }) });
  const leech = elite(rig, ENEMY.RUSHER, ELITE_MOD.LEECHING, 200);
  const hurt = rig.spawn(ENEMY.BRUTE, rig.h.x + 100, GROUND, { inert: true });
  const farAway = rig.spawn(ENEMY.BRUTE, rig.h.x + 100 + L.leechRadius + 300, GROUND, { inert: true });
  rig.run(0.1);
  rig.horde.hurt(hurt, 200);
  rig.horde.hurt(farAway, 200);
  const hp = rig.enemy(hurt).hp;
  for (let i = 0; i < 400 && rig.fx(FX.HERO_HURT).length === 0; i++) rig.step();
  assert.equal(rig.fx(FX.HERO_HURT).length, 1, 'the leech lands a hit');
  rig.run(0.2);
  const healed = rig.enemy(hurt).hp - hp;
  assert.ok(Math.abs(healed - rig.enemy(hurt).maxHp * L.leechHealShare) < 1e-6, `the brute beside it is healed: ${healed}`);
  assert.equal(rig.enemy(farAway).hp, rig.enemy(farAway).maxHp - 200, 'out of its reach: not healed');
  assert.ok(rig.enemy(leech));
  rig.run(1.5);
  assert.ok(rig.enemy(hurt).hp <= rig.enemy(hurt).maxHp, 'never above full health');
});

test('leeching: a champion gets nothing from the elite beside it, and something only from a blow of its own', () => {
  const healed = (own) => {
    const rig = createRig({ stats: stats({ maxHealth: 1000 }) });
    const champion = rig.enemy(own ? elite(rig, ENEMY.RUSHER, ELITE_MOD.LEECHING, 200) : rig.spawn(ENEMY.BRUTE, rig.h.x + 100, GROUND, { inert: true }));
    champion.champion = true;
    if (!own) elite(rig, ENEMY.RUSHER, ELITE_MOD.LEECHING, 200);
    champion.hp = 1;
    for (let i = 0; i < 400 && rig.fx(FX.HERO_HURT).length === 0; i++) rig.step();
    assert.equal(rig.fx(FX.HERO_HURT).length, 1, 'the leech lands a hit');
    rig.run(0.2);
    return champion.hp > 1;
  };
  assert.deepEqual([healed(false), healed(true)], [false, true]);
});

test('elites: a slay champion can carry a modifier, at the health the lock asks for', () => {
  const lock = { type: 'slay', enemy: ENEMY.BRUTE, elite: ELITE_MOD.SHIELDED, healthMult: 3 };
  const mission = flatMission({ zones: [zone({ lock, mix: { rusher: 1 } })], start: { x: 1600 }, end: { x: 3400 } });
  const rig = createRig({ mission, stats: { ...stats(), maxHealth: 1e9 }, quiet: false });
  rig.run(0.5);
  const c = rig.H.enemies.find((e) => e.champion);
  assert.equal(c.elite, ELITE_MOD.SHIELDED);
  assert.equal(c.shield, true);
  assert.equal(c.maxHp, ENEMIES[ENEMY.BRUTE].health * 3, 'the lock sets its health, not the usual five times');
  const seen = rig.view.enemies.find((e) => e.id === c.id);
  assert.equal(seen.elite, ELITE_MOD.SHIELDED);
  assert.equal(seen.champion, true);
  assert.equal(seen.shield, true);
  assert.equal(rig.view.enemies.filter((e) => e.champion).length, 1, 'only the champion is flagged');
});
