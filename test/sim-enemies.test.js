// The five Risen behaviours and the bone pile twist.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ENEMY, FX } from '../src/shared/contracts.js';
import { enemyDamageScale } from '../src/shared/scaling.js';
import { ENEMIES } from '../src/data/enemies.js';
import { createRig, flatMission } from '../src/sim/testkit.js';
import { testHeroStats } from '../src/sim/session.js';

const GROUND = 600;
const stats = (over = {}) => ({ ...testHeroStats('fletcher'), maxHealth: 100, damageReduction: 0, critChance: 0, ...over });
const hit = (damage) => damage * enemyDamageScale(1); // what that number in data/enemies.js comes to at level 1

/** Step until `done(rig)` or `seconds` pass. Returns how long it took. */
function until(rig, seconds, done, input = null) {
  const start = rig.ticks;
  while (!done(rig) && rig.ticks - start < seconds * 60) rig.step(input);
  return (rig.ticks - start) / 60;
}
const seenStates = (rig, id, seconds, input = null) => {
  const states = {};
  rig.run(seconds, () => {
    const e = rig.view && rig.view.enemies.find((x) => x.id === id);
    if (e) states[e.state] = (states[e.state] || 0) + 1;
    return typeof input === 'function' ? input() : input;
  });
  return states;
};

test('rusher: runs at the hero at 150 to 190 px/s, winds up briefly and swings', () => {
  const rig = createRig({ stats: stats() });
  const id = rig.spawn(ENEMY.RUSHER, rig.h.x + 500, GROUND);
  rig.run(1);
  const covered = 500 - (rig.enemy(id).x - rig.h.x);
  assert.ok(covered > 125 && covered < 195, `covered ${covered} px in the first second`);
  assert.equal(rig.view.enemies[0].facing, -1, 'facing the hero');
  const states = {};
  until(rig, 5, () => {
    const e = rig.view.enemies.find((x) => x.id === id);
    if (e) states[e.state] = (states[e.state] || 0) + 1;
    return rig.h.hp < 100;
  });
  assert.ok(states.windup >= 12 && states.windup <= 18, `a quarter-second wind-up before the swing: ${states.windup} ticks`);
  assert.ok(states.attack >= 1, 'then the swing');
  assert.equal(rig.h.hp, 100 - hit(ENEMIES[ENEMY.RUSHER].damage));
  assert.equal(rig.fx(FX.HERO_HURT)[0].value, hit(ENEMIES[ENEMY.RUSHER].damage));
});

test('rusher: jumps up to a hero on a platform', () => {
  const mission = flatMission({ platforms: [{ x: 300, y: 470, w: 300, h: 16, oneWay: true }] });
  const rig = createRig({ mission, stats: stats() });
  rig.place(450, 470);
  const id = rig.spawn(ENEMY.RUSHER, 900, GROUND);
  let highest = GROUND;
  const took = until(rig, 8, () => {
    const e = rig.enemy(id);
    if (e) highest = Math.min(highest, e.y);
    return rig.h.hp < 100;
  });
  assert.ok(rig.h.hp < 100, 'it reached the hero');
  assert.ok(highest <= 470, 'by getting up onto the platform');
  assert.ok(took < 7);
});

test('rusher: drops through a one-way platform to reach a hero below', () => {
  const mission = flatMission({ platforms: [{ x: 300, y: 470, w: 300, h: 16, oneWay: true }] });
  const rig = createRig({ mission, stats: stats() });
  rig.place(450, GROUND);
  rig.spawn(ENEMY.RUSHER, 460, 470);
  until(rig, 4, () => rig.h.hp < 100);
  assert.ok(rig.h.hp < 100);
});

test('shooter: comes in until the hero can see it, and keeps its distance', () => {
  const far = createRig({ stats: stats({ maxHealth: 1e6 }) });
  far.place(2000);
  const a = far.spawn(ENEMY.SHOOTER, far.h.x + 950, GROUND);
  let shots = 0;
  far.run(12, () => {
    far.place(2000);
    const fired = far.fx(FX.SHOT).length;
    if (fired > shots) assert.ok(far.enemy(a).x - far.h.x < 400, `shot from ${far.enemy(a).x - far.h.x} px away`);
    shots = fired;
    return null;
  });
  assert.ok(shots > 0, 'it shoots once it is there');

  const near = createRig({ stats: stats({ maxHealth: 1e6 }) });
  near.place(2000);
  const b = near.spawn(ENEMY.SHOOTER, near.h.x + 120, GROUND);
  near.run(4, () => { near.place(2000); return null; });
  const dNear = near.enemy(b).x - near.h.x;
  assert.ok(dNear >= 255 && dNear <= 400, `backed off to ${dNear} px`);
});

test('shooter: lowers its bow when the hero gets out of sight while it draws', () => {
  const rig = createRig({ stats: stats({ maxHealth: 1e6 }) });
  rig.place(2000);
  const id = rig.spawn(ENEMY.SHOOTER, 2360, GROUND);
  until(rig, 5, () => { rig.place(2000); return rig.enemy(id).state === 'windup'; });
  assert.equal(rig.enemy(id).state, 'windup');
  rig.run(1, () => { rig.place(1500); return null; });
  assert.equal(rig.fx(FX.SHOT).length, 0);
});

test('shooter: at the end of the world the screen shows more to one side, and it may shoot from further', () => {
  const rig = createRig({ stats: stats({ maxHealth: 1e6 }) });
  rig.place(30);
  const id = rig.spawn(ENEMY.SHOOTER, 520, GROUND);
  until(rig, 5, () => { rig.place(30); return rig.fx(FX.SHOT).length > 0; });
  assert.ok(rig.fx(FX.SHOT).length > 0 && rig.enemy(id).x - rig.h.x > 450, `from ${rig.enemy(id).x - rig.h.x} px`);
});

test('shooter: fires a slow, visible shot about every 3.2 s after a 0.4 s tell', () => {
  const rig = createRig({ stats: stats() });
  const id = rig.spawn(ENEMY.SHOOTER, rig.h.x + 420, GROUND);
  const def = ENEMIES[ENEMY.SHOOTER];
  let speed = 0;
  let windup = 0;
  const firedAt = [];
  until(rig, 16, () => {
    const e = rig.view && rig.view.enemies.find((x) => x.id === id);
    if (e && e.state === 'windup') windup++;
    if (rig.view && rig.view.shots.length && !speed) speed = Math.hypot(rig.view.shots[0].vx, rig.view.shots[0].vy);
    if (rig.fx(FX.SHOT).length > firedAt.length) firedAt.push(rig.ticks / 60);
    return firedAt.length === 4;
  });
  assert.equal(firedAt.length, 4, 'four shots inside 16 s');
  for (let i = 1; i < 4; i++) {
    const gap = firedAt[i] - firedAt[i - 1];
    assert.ok(gap > 2.8 && gap < 3.7, `about 3.2 s between shots, got ${gap}`);
  }
  assert.ok(Math.abs(windup / 4 - def.tell * 60) <= 2, `each shot follows a 0.4 s tell: ${windup} ticks for 4 shots`);
  assert.ok(Math.abs(speed - def.shotSpeed) < 1, `shot speed ${speed}`);
  const hurt = rig.fx(FX.HERO_HURT);
  assert.ok(hurt.length >= 2, 'a hero who stands still gets hit');
  assert.equal(hurt[0].value, hit(def.shotDamage));
  assert.ok(Math.abs(rig.h.hp - Math.max(0, 100 - hit(def.shotDamage) * hurt.length)) < 1e-9);
});

test('shooter: a crowd of them takes turns, so more archers do not mean more arrows', () => {
  const rig = createRig({ stats: stats({ maxHealth: 1e6 }) });
  for (let i = 0; i < 6; i++) rig.spawn(ENEMY.SHOOTER, 850 + i * 20, GROUND);
  const def = ENEMIES[ENEMY.SHOOTER];
  const firedAt = [];
  const archers = new Set();
  rig.run(40, () => {
    rig.place(400);
    while (firedAt.length < rig.fx(FX.SHOT).length) firedAt.push(rig.ticks / 60);
    for (const e of rig.H.enemies) if (e.state === 'attack') archers.add(e.id);
    return null;
  });
  for (let i = 1; i < firedAt.length; i++) {
    const gap = firedAt[i] - firedAt[i - 1];
    assert.ok(gap > def.shotGap - 0.05, `never two arrows closer than ${def.shotGap} s, got ${gap}`);
  }
  assert.ok(firedAt.length > 40 / def.shotGap * 0.6, `but the crowd keeps shooting: ${firedAt.length} arrows in 40 s`);
  assert.equal(archers.size, 6, 'and every one of them gets a turn');
});

test('shooter: each hero has archers of their own to worry about', () => {
  const rig = createRig({ heroes: [{ id: 'h1', stats: stats({ maxHealth: 1e6 }) }, { id: 'h2', stats: stats({ maxHealth: 1e6 }) }] });
  const other = rig.session.hero('h2').debug.hero;
  for (let i = 0; i < 4; i++) { rig.spawn(ENEMY.SHOOTER, 850 + i * 20, GROUND); rig.spawn(ENEMY.SHOOTER, 2850 + i * 20, GROUND); }
  const at = { h1: 0, h2: 0 };
  const fire = rig.H.fireShot;
  rig.H.fireShot = (e, target) => { at[target.id]++; return fire(e, target); };
  rig.run(20, () => { rig.place(400); other.x = 2400; return null; });
  const least = 20 / ENEMIES[ENEMY.SHOOTER].shotGap * 0.6;
  assert.ok(at.h1 > least && at.h2 > least, `arrows at one hero do not use up the other's: ${at.h1} and ${at.h2}`);
});

test('flyer: stays in the air, ignores platforms, and swoops down to hurt on contact', () => {
  const mission = flatMission({ platforms: [{ x: 100, y: 330, w: 700, h: 50, oneWay: false }] });
  const rig = createRig({ mission, stats: stats() });
  const id = rig.spawn(ENEMY.FLYER, 500, 200);
  let above = false;
  let below = false;
  let lowestWhileCruising = 0;
  const took = until(rig, 12, () => {
    const e = rig.enemy(id);
    if (e.y < 330) above = true;
    if (e.y > 380 + ENEMIES[ENEMY.FLYER].h) below = true;
    assert.ok(e.y <= GROUND + 0.001, 'never below the ground');
    if (e.state === 'move') lowestWhileCruising = Math.max(lowestWhileCruising, e.y);
    return rig.h.hp < 100;
  });
  assert.ok(above && below, 'it flew straight through a solid platform');
  assert.equal(rig.h.hp, 100 - hit(ENEMIES[ENEMY.FLYER].damage), `a swoop does its damage (took ${took} s)`);
  assert.ok(lowestWhileCruising < GROUND - 100, `between swoops it keeps its height, lowest feet at ${lowestWhileCruising}`);
  const states = seenStates(rig, id, 0.1);
  assert.ok(states.attack >= 1, 'it is in its dive when it hits');
});

test('burster: sprints in, burns a half-second fuse and explodes, hurting heroes and enemies', () => {
  const rig = createRig({ stats: stats() });
  const bystander = rig.spawn(ENEMY.RUSHER, rig.h.x - 40, GROUND, { inert: true });
  const brute = rig.spawn(ENEMY.BRUTE, rig.h.x - 70, GROUND, { inert: true });
  const id = rig.spawn(ENEMY.BURSTER, rig.h.x + 520, GROUND);
  rig.run(1);
  const covered = 520 - (rig.enemy(id).x - rig.h.x);
  assert.ok(covered > 180 && covered < 235, `sprinting at about 220 px/s: ${covered} px in a second`);
  let fuseTicks = 0;
  let telegraph = null;
  until(rig, 5, () => {
    const e = rig.view.enemies.find((x) => x.id === id);
    if (e && e.state === 'fuse') {
      fuseTicks++;
      telegraph = rig.view.areas.find((a) => a.kind === 'telegraph') || telegraph;
    }
    return rig.fx(FX.EXPLODE).length > 0;
  });
  assert.ok(fuseTicks >= 27 && fuseTicks <= 32, `half a second of fuse: ${fuseTicks} ticks`);
  assert.ok(telegraph && telegraph.r === 120, 'the blast radius is telegraphed during the fuse');
  rig.run(0.3);
  const boom = rig.fx(FX.EXPLODE)[0];
  assert.equal(boom.r, 120);
  assert.equal(rig.h.hp, 100 - hit(ENEMIES[ENEMY.BURSTER].blastHero));
  assert.equal(rig.enemy(id), null);
  const { blastEnemy } = ENEMIES[ENEMY.BURSTER];
  const lost = (e) => rig.enemy(e).maxHp - rig.enemy(e).hp;
  assert.ok(Math.abs(lost(bystander) - blastEnemy) < 1e-9 && blastEnemy > 0.5 * rig.enemy(bystander).maxHp && blastEnemy < 0.7 * rig.enemy(bystander).maxHp, 'it takes more than half of a rusher, and does not do the hero\'s work for them');
  assert.ok(Math.abs(lost(brute) - blastEnemy * 0.8) < 1e-9, 'a brute shrugs off a fifth of it');
  assert.equal(rig.view.hud.kills, 0, 'nobody is credited when it blows itself up');
});

test('burster: explodes when it is killed, and one blast sets off the next', () => {
  const rig = createRig({ stats: stats() });
  const chain = [400, 490, 580].map((dx) => rig.spawn(ENEMY.BURSTER, rig.h.x + dx, GROUND, { inert: true }));
  const last = rig.spawn(ENEMY.RUSHER, rig.h.x + 740, GROUND, { inert: true }); // within reach of the third of them, once the others have shoved it along
  until(rig, 6, () => rig.enemy(chain[0]) === null, () => rig.aim({ fire: true }));
  rig.run(1);
  for (const id of chain) assert.equal(rig.enemy(id), null);
  assert.ok(rig.enemy(last).hp < rig.enemy(last).maxHp);
  assert.equal(rig.fx(FX.EXPLODE).length, 3);
  assert.equal(rig.view.hud.kills, 3, 'the whole chain is credited to whoever started it');
  assert.equal(rig.h.hp, 100, 'killed at range, it hurts nobody on our side');
});

test('brute: winds up for 0.8 s, then charges at 520 px/s and knocks hard', () => {
  const rig = createRig({ stats: stats({ maxHealth: 1000 }) });
  const id = rig.spawn(ENEMY.BRUTE, rig.h.x + 330, GROUND);
  let windup = 0;
  let chargeSpeed = 0;
  until(rig, 6, () => {
    const e = rig.enemy(id);
    if (e.state === 'windup') windup++;
    if (e.state === 'charge') chargeSpeed = Math.max(chargeSpeed, Math.abs(e.vx));
    return rig.h.hp < 1000;
  });
  assert.ok(windup >= 46 && windup <= 50, `0.8 s wind-up: ${windup} ticks`);
  assert.equal(chargeSpeed, ENEMIES[ENEMY.BRUTE].chargeSpeed);
  assert.equal(rig.h.hp, 1000 - hit(ENEMIES[ENEMY.BRUTE].damage));
  assert.ok(Math.abs(rig.h.vx) > 400, `sent flying at ${rig.h.vx} px/s`);
  const before = rig.enemy(id).x;
  rig.run(0.2);
  assert.ok(rig.enemy(id).x < before - 60, 'the charge carries on past the hero');
});

test('brute: walks at about 70 px/s and its charge can be dodged', () => {
  const rig = createRig({ stats: stats() });
  const id = rig.spawn(ENEMY.BRUTE, rig.h.x + 700, GROUND);
  rig.run(2);
  const covered = 700 - (rig.enemy(id).x - rig.h.x);
  assert.ok(covered > 110 && covered < 150, `slow walk: ${covered} px in 2 s`);
  let dodged = false;
  until(rig, 12, () => dodged && rig.enemy(id).state === 'move', () => {
    const e = rig.enemy(id);
    if (!dodged && e.state === 'charge' && Math.abs(e.x - rig.h.x) < 140) {
      dodged = true;
      return rig.aim({ dodge: true, moveX: 1 });
    }
    return rig.aim();
  });
  assert.equal(dodged, true);
  assert.equal(rig.h.hp, 100, 'dashed through the charge');
});

test('risen twist: about a fifth of rushers leave a bone pile, which gets back up after 2.5 s for no reward', () => {
  const rig = createRig({ stats: stats({ maxHealth: 1e9 }) });
  rig.place(5000);
  for (let i = 0; i < 200; i++) {
    rig.horde.hurt(rig.spawn(ENEMY.RUSHER, 500 + i * 6, GROUND, { inert: true, pile: true }), 1e9, { by: 'h1', cause: 'hit' });
    if (i % 20 === 19) rig.step();
  }
  rig.run(0.5);
  const piles = rig.H.enemies.filter((e) => e.type === ENEMY.PILE);
  assert.ok(piles.length >= 22 && piles.length <= 60, `about 40 of 200 leave a pile: ${piles.length}`);
  assert.equal(rig.H.enemies.length, piles.length);
  assert.equal(rig.view.hud.kills, 200);
  const xp = rig.view.hud.xp;
  rig.run(1.4);
  assert.equal(rig.H.enemies.filter((e) => e.type === ENEMY.PILE).length, piles.length, 'still piles after 2 s');
  rig.run(1.5);
  assert.equal(rig.H.enemies.filter((e) => e.type === ENEMY.PILE).length, 0, 'all of them reassembled');
  assert.equal(rig.H.enemies.filter((e) => e.type === ENEMY.RUSHER).length, piles.length);
  assert.ok(rig.view.enemies.every((e) => e.type === ENEMY.RUSHER));

  for (const e of [...rig.H.enemies]) rig.horde.hurt(e.id, 1e9, { by: 'h1', cause: 'hit' });
  rig.run(0.5);
  assert.equal(rig.H.enemies.length, 0, 'they only get up once');
  assert.equal(rig.view.hud.kills, 200, 'the second death is not a kill');
  assert.equal(rig.view.hud.xp, xp, 'and gives no reward');
  assert.equal(rig.ctx.totals.deathsSeen, 200 + piles.length, 'though the hero side does see it');
});

test('risen twist: a pile that is hit again is destroyed for good', () => {
  const rig = createRig({ stats: stats() });
  let pile = null;
  for (let i = 0; i < 200 && !pile; i++) {
    rig.horde.hurt(rig.spawn(ENEMY.RUSHER, rig.h.x + 300, GROUND, { inert: true, pile: true }), 1e9, { by: 'h1', cause: 'hit' });
    pile = rig.H.enemies.find((e) => e.type === ENEMY.PILE) || null;
  }
  assert.ok(pile, 'got a pile to shoot at');
  rig.run(0.2);
  const xp = rig.view.hud.xp;
  rig.run(0.8, () => rig.aim({ fire: true }, 300, 34 - 8)); // aim low: a pile is only 16 px tall
  assert.equal(rig.H.enemies.length, 0, 'the pile is gone');
  assert.equal(rig.fx(FX.KILL).filter((e) => e.kind === ENEMY.PILE).length, 1);
  assert.equal(rig.view.hud.xp, xp);
  rig.run(3);
  assert.equal(rig.H.enemies.length, 0, 'and nothing gets up');
});

test('risen twist: a rusher that was burned or blasted leaves nothing', () => {
  const rig = createRig({ stats: stats() });
  rig.place(5000);
  for (const cause of ['fire', 'blast']) {
    for (let i = 0; i < 100; i++) rig.horde.hurt(rig.spawn(ENEMY.RUSHER, 500 + i * 6, GROUND, { inert: true, pile: true }), 1e9, { by: 'h1', cause });
    rig.run(0.2);
    assert.equal(rig.H.enemies.length, 0, `no piles after ${cause}`);
  }
});

test('enemies go for the nearest living hero', () => {
  const heroes = [{ id: 'h1', stats: stats() }, { id: 'h2', stats: stats() }];
  const rig = createRig({ heroes });
  const h2 = rig.session.hero('h2').debug.hero;
  rig.place(1000);
  h2.x = 2000;
  rig.run(0.2);
  const id = rig.spawn(ENEMY.RUSHER, 1450, GROUND);
  rig.run(1.5);
  assert.ok(rig.enemy(id).x < 1300, 'it runs at the hero 450 px away, not the one 550 px away');
  rig.h.hp = 1;
  rig.horde.spawnShot({ x: rig.h.x + 40, y: GROUND - 30, vx: -380, vy: 0, damage: 500 });
  rig.run(0.4);
  assert.equal(rig.h.down, true);
  const turnedAt = rig.enemy(id).x;
  rig.run(1.4);
  assert.ok(rig.enemy(id).x > turnedAt + 100, 'with that hero down it turns to the other one');
});
