// The third lot of boots, cloaks and heavies: two ground moves (barge, dig), an air move (slates), two kinds of heavy (drink,
// rush), a trap that waits, what the other new boots and cloaks do, and the six legendaries on them. One test for each.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ELITE_MOD, ENEMY, FX, NO_PERKS } from '../src/shared/contracts.js';
import { TUNING } from '../src/data/tuning.js';
import { BASE_BY_ID } from '../src/data/items.js';
import { LEGENDARY_BY_ID } from '../src/data/legendaries.js';
import { createRig, flatMission } from '../src/sim/testkit.js';
import { attackHaste } from '../src/sim/hero-attacks.js';
import { hurtHero } from '../src/sim/hero-body.js';
import { testHeroStats } from '../src/sim/session.js';

const GROUND = 600;
/** A hero who throws one plain thing for 10 a time, with one perk switched on. */
const stats = (perks = {}, over = {}, classId = 'reaver') => {
  const { primary, ...rest } = over;
  return {
    ...testHeroStats(classId), maxHealth: 100, moveSpeed: 330, critChance: 0, critMult: 2, heavy: null, airJumps: 0, closeRangeBonus: 1, elementLast: 1, perks: { ...NO_PERKS, ...perks }, ...rest,
    primary: { ...testHeroStats('fletcher').primary, damage: 10, interval: 0.2, spread: 0, knockback: 0, ...primary },
  };
};
const post = (rig, dx, type = ENEMY.SHOOTER, hp = 1000, dy = 0) => rig.spawn(type, rig.h.x + dx, GROUND + dy, { inert: true, hp });
const lost = (rig, id) => Math.round((rig.enemy(id).maxHp - rig.enemy(id).hp) * 1000) / 1000;
const near = (a, b, slack = 1e-6) => Math.abs(a - b) <= slack;
/** A blow of `amount`, however lately there was another, from `dx` px to the right. */
const hurt = (rig, amount = 10, dx = 50) => { rig.h.invulnT = 0; assert.equal(hurtHero(rig.ctx, amount, rig.h.x + dx, 0), true); };
const toTheTop = (rig, input = {}) => rig.step(() => rig.aim({ jump: true, ...input }), 23);
const dodge = (rig, over = {}) => { rig.step(rig.aim(), 1); rig.step(rig.aim({ dodge: true, moveX: 1, ...over }), 1); };
const heavyOf = (id, over = {}) => ({ ...BASE_BY_ID[id].heavy, ...over });
const useHeavy = (rig) => { rig.step(rig.aim(), 1); rig.step(rig.aim({ heavy: true }), 1); };
/** The value the item or the legendary itself carries for a perk. */
const own = (id, perk) => ({ [perk]: (LEGENDARY_BY_ID[id] || BASE_BY_ID[id]).mods.find((m) => m.stat === `perks.${perk}`).value });

// ---------------------------------------------------------------- ground moves

test('barge: dodge runs straight through a crowd, untouched, and each of them takes a blow once and is thrown', () => {
  const rig = createRig({ stats: stats({}, { groundMove: 'barge' }) });
  const ids = [60, 140, 220].map((dx) => post(rig, dx));
  const beyond = post(rig, 420);
  rig.run(0.1);
  const x0 = rig.h.x;
  const at = ids.map((id) => rig.enemy(id).x);
  dodge(rig);
  assert.equal(rig.view.heroes[0].invuln, true);
  rig.run(TUNING.barge.time + 0.1, () => rig.aim());
  assert.ok(near(rig.h.x - x0, TUNING.barge.distance, 40), `${rig.h.x - x0} px`);
  for (const [i, id] of ids.entries()) {
    assert.equal(lost(rig, id), 10 * TUNING.barge.damageMult, 'once');
    assert.ok(rig.enemy(id).x > at[i] + 15, 'and out of the way');
  }
  assert.equal(lost(rig, beyond), 0);
  assert.equal(rig.h.hp, 100);
});

test('barge: a shield is no help, and a dash does nothing of the kind', () => {
  const rig = createRig({ stats: stats({}, { groundMove: 'barge' }) });
  const id = rig.spawn(ENEMY.SHOOTER, rig.h.x + 80, GROUND, { inert: true, hp: 1000, elite: ELITE_MOD.SHIELDED });
  rig.enemy(id).facing = -1;
  rig.run(0.1);
  dodge(rig);
  rig.run(0.3);
  assert.ok(lost(rig, id) > 0);
  const dash = createRig({ stats: stats({}, { groundMove: 'dash' }) });
  const other = post(dash, 80);
  dash.run(0.1);
  dodge(dash);
  dash.run(0.3);
  assert.equal(lost(dash, other), 0);
});

test('dig: planted for a while: most of a blow comes to nothing, nothing moves the hero, and they go on throwing', () => {
  const rig = createRig({ stats: stats({}, { groundMove: 'dig' }) });
  dodge(rig);
  const x0 = rig.h.x;
  hurtHero(rig.ctx, 20, x0 + 50);
  assert.ok(near(rig.h.hp, 100 - 20 * (1 - TUNING.dig.guard)), `${rig.h.hp}`);
  rig.run(TUNING.dig.time - 0.1, () => rig.aim({ moveX: 1, jump: true, fire: true }));
  assert.equal(rig.h.x, x0, 'neither by the blow nor by their own legs');
  assert.equal(rig.h.onGround, true);
  assert.ok(rig.fx(FX.SHOT).length >= 4, 'throwing all the while');
  assert.equal(rig.view.heroes[0].anim, 'dig');
  rig.run(0.3, () => rig.aim({ moveX: 1 }));
  assert.ok(rig.h.x > x0 + 20, 'and out again');
  hurt(rig, 20);
  assert.ok(near(rig.h.hp, 74), 'with all of the next one');
});

test('dig: comes off after the most that one blow may do, and the rest between two starts when it ends', () => {
  const rig = createRig({ stats: stats({}, { groundMove: 'dig', dodgeCooldown: 0.9 }) });
  dodge(rig);
  hurt(rig, 1000);
  assert.ok(near(rig.h.hp, 100 - 45 * (1 - TUNING.dig.guard)), `${rig.h.hp}`);
  rig.run(TUNING.dig.time + 0.7, () => rig.aim());
  dodge(rig);
  assert.equal(rig.fx(FX.DODGE).length, 1, 'still resting');
  rig.run(0.3, () => rig.aim());
  dodge(rig);
  assert.equal(rig.fx(FX.DODGE).length, 2);
});

test('gathersPace: faster the longer the hero keeps on one way, up to a point, and gone on stopping or turning', () => {
  const perk = own('downhillshoes', 'gathersPace');
  const { each, most } = perk.gathersPace;
  const rig = createRig({ stats: stats(perk) });
  rig.run(2, () => rig.aim({ moveX: 1 }));
  assert.ok(near(rig.h.vx, 330 * (1 + each * 2), 330 * each * 0.2), `${rig.h.vx} after two seconds`);
  rig.run(10, () => rig.aim({ moveX: 1 }));
  assert.ok(near(rig.h.vx, 330 * (1 + most), 1), `${rig.h.vx} in the end`);
  rig.run(0.5, () => rig.aim({ moveX: -1 }));
  assert.ok(near(rig.h.vx, -330, 330 * each), 'turned round');
  rig.run(2, () => rig.aim({ moveX: -1 }));
  rig.run(0.3, () => rig.aim());
  rig.run(0.3, () => rig.aim({ moveX: -1 }));
  assert.ok(near(rig.h.vx, -330, 330 * each), 'stopped');
});

test('leavesMud: a slide leaves mud, and whoever walks into it is half as fast for a while, and not hurt', () => {
  const walked = (perks) => {
    const rig = createRig({ stats: stats(perks, { groundMove: 'slide' }) });
    const x0 = rig.h.x;
    dodge(rig);
    rig.run(1);
    const mud = rig.view.areas.filter((a) => a.kind === 'pool');
    rig.place(x0 + 1500);
    const id = rig.spawn(ENEMY.RUSHER, x0 - 60, GROUND, { hp: 1000 });
    rig.run(1.6);
    const { x } = rig.enemy(id);
    rig.run(0.5);
    return { mud, x0, speed: (rig.enemy(id).x - x) / 0.5, hurt: lost(rig, id) };
  };
  const { mud, x0, speed, hurt: took } = walked(own('unwipedboots', 'leavesMud'));
  assert.ok(mud.length > 0 && mud.every((a) => a.by === 'unwipedboots' && a.element === null));
  assert.ok(Math.min(...mud.map((a) => a.x - a.r)) <= x0 + 20 && Math.max(...mud.map((a) => a.x + a.r)) >= x0 + 300, 'all along the slide');
  const plain = walked({});
  assert.equal(plain.mud.length, 0);
  assert.ok(near(speed / plain.speed, TUNING.mud.slow, 0.08), `${speed} against ${plain.speed}`);
  assert.equal(took, 0);
});

// ---------------------------------------------------------------- cloaks

test('airKillJump: a kill while off the ground gives an air jump back, one at a time, to anybody', () => {
  const perk = own('dandelioncape', 'airKillJump');
  const kill = (rig) => { rig.horde.hurt(rig.spawn(ENEMY.SHOOTER, 3000, GROUND, { inert: true }), 1e9, { by: 'h1' }); rig.step(() => rig.aim(), 3); };
  for (const airJumps of [0, 1]) {
    const rig = createRig({ stats: stats(perk, { airJumps }) });
    rig.run(0.1);
    kill(rig);
    assert.equal(rig.h.airJumpsLeft, airJumps, 'on the ground it is worth nothing');
    toTheTop(rig);
    rig.h.airJumpsLeft = 0;
    kill(rig);
    kill(rig);
    assert.equal(rig.h.airJumpsLeft, 1);
    rig.step(() => rig.aim({ jump: true }), 2);
    assert.ok(rig.h.vy < -300, 'and it works');
  }
});

test('fullOfHoles: on the way up in a jump arrows go through, and on the way down they do not', () => {
  const shotAt = (perks, falling) => {
    const rig = createRig({ stats: stats(perk(perks)) });
    if (falling) rig.place(rig.h.x, GROUND - 300).step(rig.aim(), 6);
    else rig.step(() => rig.aim({ jump: true }), 5);
    rig.horde.spawnShot({ x: rig.h.x + 30, y: rig.h.y - 28, vx: -900, vy: 0, damage: 8, ownerId: 0 });
    rig.step(() => rig.aim({ jump: !falling }), 5);
    return rig.h.hp;
  };
  const perk = (on) => (on ? own('motheatencloak', 'fullOfHoles') : {});
  assert.equal(shotAt(true, false), 100);
  assert.ok(shotAt(true, true) < 100);
  assert.ok(shotAt(false, false) < 100);
});

test('backCover: a blow from behind is that much less, after the most one blow may do; one from in front is not', () => {
  const perk = own('tarpaulin', 'backCover');
  const left = (amount, dx) => {
    const rig = createRig({ stats: stats(perk) });
    rig.step(rig.aim(), 1); // facing right
    hurt(rig, amount, dx);
    return rig.h.hp;
  };
  assert.ok(near(left(10, -50), 100 - 10 * (1 - perk.backCover)));
  assert.equal(left(10, 50), 90);
  assert.ok(near(left(1000, -50), 100 - 45 * (1 - perk.backCover)));
});

test('slates: dodge in the air drops one on whoever is underneath, and the hero goes on as they were', () => {
  const rig = createRig({ stats: stats({}, { airMove: 'slates' }) });
  const id = post(rig, 0);
  const far = post(rig, 200);
  toTheTop(rig);
  const { x } = rig.h;
  dodge(rig, { moveX: 0 });
  assert.deepEqual(rig.fx(FX.DODGE).map((e) => e.kind), ['slates']);
  assert.equal(rig.view.projectiles.filter((p) => p.kind === 'slate').length, 1);
  assert.equal(rig.view.heroes[0].invuln, false, 'nor is it a way out of anything');
  dodge(rig, { moveX: 0 });
  assert.equal(rig.fx(FX.DODGE).length, 1, 'on the dodge\'s cooldown');
  rig.run(0.5);
  assert.equal(lost(rig, id), 10 * TUNING.slates.damageMult);
  assert.equal(lost(rig, far), 0);
  assert.equal(rig.h.x, x);
  rig.run(1);
  dodge(rig);
  assert.equal(rig.fx(FX.DODGE).at(-1).kind, 'dash', 'on the ground the boots have the button');
});

// ---------------------------------------------------------------- heavies

test('drink: mends a share of health over a few seconds, and everything goes faster for a while', () => {
  const heavy = heavyOf('medicinalbrandy');
  const { healPct, over, haste, time } = heavy.drink;
  const rig = createRig({ stats: stats({}, { heavy }) });
  rig.run(0.1);
  rig.h.hp = 20;
  useHeavy(rig);
  assert.equal(rig.h.hp, 20, 'not all at once');
  assert.equal(rig.ctx.heavy.charges, heavy.charges - 1);
  rig.run(over / 2, () => rig.aim({ moveX: 1 }));
  assert.ok(rig.h.hp > 20 && rig.h.hp < 20 + 100 * healPct, `${rig.h.hp}`);
  assert.ok(near(attackHaste(rig.ctx), 1 + haste));
  assert.ok(near(rig.h.vx, 330 * (1 + haste), 1));
  rig.run(over / 2 + 0.1, () => rig.aim({ moveX: 1 }));
  assert.ok(near(rig.h.hp, 20 + 100 * healPct, 1e-3), `${rig.h.hp}`);
  rig.run(time - over, () => rig.aim({ moveX: 1 }));
  assert.equal(attackHaste(rig.ctx), 1);
  assert.ok(near(rig.h.vx, 330, 1));
  assert.ok(near(rig.h.hp, 20 + 100 * healPct, 1e-3), 'and no more than that');
});

test('rush: straight ahead through everybody, untouched, each of them hit hard and thrown; nothing stops it', () => {
  const heavy = heavyOf('churchpew');
  const rig = createRig({ stats: stats({}, { heavy }) });
  const ids = [80, 250, 460].map((dx) => post(rig, dx, ENEMY.SHOOTER, 5000));
  const knight = rig.spawn(ENEMY.BRUTE, rig.h.x + 340, GROUND, { inert: true, hp: 5000 });
  const behind = post(rig, -120);
  rig.run(0.1);
  const x0 = rig.h.x;
  useHeavy(rig);
  assert.equal(rig.ctx.heavy.charges, heavy.charges - 1);
  rig.step(() => rig.aim({ jump: true, moveX: -1 }), 5);
  assert.equal(rig.view.heroes[0].invuln, true);
  assert.equal(hurtHero(rig.ctx, 50, rig.h.x + 20), false);
  rig.run(TUNING.rush.time, () => rig.aim());
  assert.ok(near(rig.h.x - x0, TUNING.rush.distance, 45), `${rig.h.x - x0} px`);
  for (const id of ids) assert.equal(lost(rig, id), heavy.damage);
  assert.ok(lost(rig, knight) > 0, 'whoever they are');
  assert.equal(lost(rig, behind), 0);
  assert.equal(rig.h.y, GROUND);
});

test('chamberpot: bursts where it lands and leaves a pool of blight', () => {
  const heavy = heavyOf('chamberpot');
  assert.deepEqual([heavy.kind, heavy.element], ['lob', 'blight']);
  const rig = createRig({ stats: stats({}, { heavy }) });
  const id = post(rig, 250, ENEMY.SHOOTER, 5000);
  rig.run(0.1);
  useHeavy(rig);
  rig.run(1.2);
  const pool = rig.view.areas.find((a) => a.kind === 'pool');
  assert.ok(pool && pool.element === 'blight' && pool.r === heavy.pool.radius);
  assert.ok(lost(rig, id) >= heavy.damage * TUNING.elements.resist && rig.enemy(id).blightStacks > 0, 'and the dead do not mind blight as much as most');
});

test('snare: lies there until somebody treads on it, then hurts and holds that one and nobody else', () => {
  const heavy = heavyOf('largemousetrap');
  assert.equal(heavy.kind, 'placed');
  const rig = createRig({ stats: stats({}, { heavy }) });
  const beside = post(rig, 70);
  useHeavy(rig);
  const { x } = rig.h;
  rig.run(8);
  assert.equal(rig.view.projectiles.filter((p) => p.kind === 'largemousetrap').length, 1, 'still waiting');
  assert.equal(rig.view.areas.filter((a) => a.kind === 'telegraph').length, 0, 'and not about to go off');
  rig.place(x - 600).step(null, 2);
  const id = rig.spawn(ENEMY.SHOOTER, x, GROUND, { inert: true, hp: 5000 });
  rig.run(0.2);
  assert.equal(lost(rig, id), heavy.damage);
  assert.ok(near(rig.enemy(id).stunT, heavy.snare, 0.3), `held for ${rig.enemy(id).stunT}`);
  assert.equal(lost(rig, beside), 0);
  assert.equal(rig.enemy(beside).stunT, 0);
  assert.equal(rig.view.projectiles.length, 0);
});

test('snare: an elite is held for less, a knight not at all, and nobody comes for it in the end', () => {
  const heavy = heavyOf('largemousetrap');
  const caught = (type, elite) => {
    const rig = createRig({ stats: stats({}, { heavy }) });
    useHeavy(rig);
    const id = rig.spawn(type, rig.h.x, GROUND, { inert: true, hp: 9000, elite });
    rig.place(rig.h.x - 600).run(0.2);
    return { stun: rig.enemy(id).stunT, hurt: lost(rig, id) };
  };
  const elite = caught(ENEMY.SHOOTER, ELITE_MOD.SHIELDED);
  assert.ok(elite.stun > 0.5 && elite.stun < heavy.snare * 0.6 && elite.hurt > 0, `${elite.stun}`);
  const knight = caught(ENEMY.BRUTE, null);
  assert.equal(knight.stun, 0);
  assert.ok(knight.hurt > 0);
  const rig = createRig({ stats: stats({}, { heavy }) });
  useHeavy(rig);
  rig.run(TUNING.heavy.trapLies + 0.2);
  assert.equal(rig.view.projectiles.length, 0);
  assert.equal(rig.fx(FX.EXPLODE).length, 0);
});

// ---------------------------------------------------------------- legendaries

test('owes: a blow is paid bit by bit, and a sprint leaves what is still owed unpaid', () => {
  const perk = own('moonlightflit', 'owes');
  const { time, rest } = perk.owes;
  const rig = createRig({ stats: stats(perk, { groundMove: 'sprint', dodgeCooldown: 0.9 }) });
  hurt(rig, 20);
  assert.equal(rig.h.hp, 100, 'nothing at once');
  rig.run(time / 2);
  assert.ok(near(rig.h.hp, 90, 0.5), `${rig.h.hp} half way`);
  assert.ok(near(rig.view.hud.owed, 10, 0.5), 'and the rest is there to be seen');
  dodge(rig);
  rig.run(time);
  assert.ok(near(rig.h.hp, 90, 0.5), 'and that is all anybody ever saw of it');
  assert.equal(rig.view.hud.owed, 0);
  rig.run(TUNING.sprint.time + 0.9 + rest - time - 0.3);
  dodge(rig);
  assert.equal(rig.fx(FX.DODGE).length, 1, 'whoever does that had better keep out of the way for a bit');
  rig.run(0.5);
  dodge(rig);
  assert.equal(rig.fx(FX.DODGE).length, 2);
  rig.run(TUNING.sprint.time + 0.9 + 0.1);
  dodge(rig);
  assert.equal(rig.fx(FX.DODGE).length, 3, 'and whoever owes nothing need not');
});

test('owes: what is owed can put the hero down, and is forgotten then', () => {
  const rig = createRig({ stats: stats(own('moonlightflit', 'owes'), { groundMove: 'sprint' }) });
  rig.step(null, 1);
  rig.h.hp = 10;
  hurt(rig, 40);
  assert.equal(rig.h.down, false);
  rig.run(1.5);
  assert.equal(rig.h.down, true);
  assert.equal(rig.fx(FX.HERO_DOWN).length, 1);
  rig.run(TUNING.secondWind.delay + 0.5);
  assert.equal(rig.h.down, false);
  assert.equal(rig.h.hp, 50);
  rig.run(2);
  assert.equal(rig.h.hp, 50);
});

test('leavesCard: a blink leaves something for the enemies near it to go for; then it goes off', () => {
  const perk = own('backinfiveminutes', 'leavesCard');
  const { time, every, mult } = perk.leavesCard;
  const rig = createRig({ stats: stats(perk, { groundMove: 'blink' }) });
  const id = post(rig, -40);
  const chaser = rig.spawn(ENEMY.RUSHER, rig.h.x - 250, GROUND, { hp: 1000 });
  rig.run(0.2);
  const x0 = rig.h.x;
  dodge(rig);
  const card = () => rig.view.areas.find((a) => a.kind === 'card');
  assert.ok(near(card().x, x0, 1), 'where the hero was');
  rig.run(time - 0.4);
  assert.ok(near(rig.enemy(chaser).x, x0, 60), `gone to read it: ${rig.enemy(chaser).x - x0}`);
  assert.equal(lost(rig, id), 0);
  dodge(rig);
  assert.equal(rig.view.areas.filter((a) => a.kind === 'card').length, 1, 'one at a time');
  assert.ok(near(card().x, x0, 1));
  rig.run(0.5);
  assert.equal(card(), undefined);
  assert.equal(lost(rig, id), 10 * mult);
  assert.equal(lost(rig, chaser), 10 * mult);
  rig.run(Math.max(0, every - time - 0.6));
  dodge(rig);
  assert.equal(card(), undefined, 'not again so soon');
  rig.run(1);
  dodge(rig);
  assert.ok(card());
});

test('ghostly: a gliding hero cannot be touched, nor lift a hand; and whoever is near where they come down is dazed', () => {
  const perk = own('ghoststory', 'ghostly');
  const rig = createRig({ stats: stats(perk, { airMove: 'glide', heavy: heavyOf('thunderhorn') }) });
  const id = post(rig, 60);
  const far = post(rig, 400);
  toTheTop(rig);
  rig.run(0.2, () => rig.aim({ jump: true, fire: true }));
  assert.equal(rig.view.heroes[0].anim, 'glide');
  const shots = rig.fx(FX.SHOT).length;
  assert.equal(hurtHero(rig.ctx, 20, rig.h.x + 20), false);
  rig.step(rig.aim({ jump: true, fire: true, heavy: true, shove: true }), 1);
  rig.run(0.4, () => rig.aim({ jump: true, fire: true }));
  assert.equal(rig.fx(FX.SHOT).length, shots);
  assert.equal(rig.fx(FX.HEAVY).length + rig.fx(FX.SHOVE).length, 0);
  assert.equal(rig.enemy(id).stunT, 0);
  while (!rig.h.onGround) rig.step(rig.aim({ jump: true }), 1);
  rig.step(rig.aim(), 3);
  assert.ok(near(rig.enemy(id).stunT, perk.ghostly.time, 0.2));
  assert.equal(rig.enemy(far).stunT, 0);
  assert.equal(lost(rig, id), 0);
  hurt(rig, 20);
  assert.equal(rig.h.hp, 80, 'and on the ground it is only a sheet');
});

test('ghostly: coming down like anybody else frightens nobody', () => {
  const rig = createRig({ stats: stats(own('ghoststory', 'ghostly'), { airMove: 'glide' }) });
  const id = post(rig, 60);
  rig.step(() => rig.aim({ jump: true }), 5);
  rig.run(1);
  assert.equal(rig.h.onGround, true);
  assert.equal(rig.enemy(id).stunT, 0);
});

test('diveAgain: a dive that kills sends the hero back up with the next one ready, and one that does not leaves them there', () => {
  const dive = (hp) => {
    const rig = createRig({ stats: stats(own('seconds', 'diveAgain'), { airMove: 'dive' }) });
    post(rig, 200 * (TUNING.dive.speedX / TUNING.dive.speedY), ENEMY.SHOOTER, hp);
    rig.place(rig.h.x, GROUND - 200).step(rig.aim(), 1);
    dodge(rig, { moveX: 0 });
    for (let i = 0; i < 60 && rig.fx(FX.LAND).length === 0; i++) rig.step(rig.aim(), 1);
    rig.step(rig.aim(), 8);
    return rig;
  };
  const rig = dive(5);
  assert.equal(rig.h.onGround, false);
  assert.ok(rig.h.y < GROUND - 60, `on the way up: ${GROUND - rig.h.y}`);
  dodge(rig);
  assert.equal(rig.fx(FX.DODGE).filter((e) => e.kind === 'dive').length, 2);
  const other = dive(1000);
  assert.equal(other.h.onGround, true);
});

test('diveAgain: and it comes down harder', () => {
  const taken = (perks) => {
    const rig = createRig({ stats: stats(perks, { airMove: 'dive' }) });
    const id = post(rig, 200 * (TUNING.dive.speedX / TUNING.dive.speedY), ENEMY.BRUTE, 9000);
    rig.place(rig.h.x, GROUND - 200).step(rig.aim(), 1);
    dodge(rig, { moveX: 0 });
    rig.run(0.6);
    return 9000 - rig.enemy(id).hp;
  };
  const perk = own('seconds', 'diveAgain');
  assert.ok(taken({}) > 0);
  assert.ok(near(taken(perk), taken({}) * perk.diveAgain.mult, 1), `${taken(perk)} for ${taken({})}`);
});

test('rainyDay: every charge still held is more damage, and a bolt of lightning for whoever hits the hero', () => {
  const perk = own('rainyday', 'rainyDay');
  const struck = (charges) => {
    const rig = createRig({ stats: stats(perk, { heavy: heavyOf('lightningrod', { charges: 3 }) }) });
    const id = post(rig, 400, ENEMY.SHOOTER, 9000);
    rig.run(0.2);
    rig.ctx.heavy.charges = charges;
    rig.horde.spawnShot({ x: rig.h.x + 40, y: rig.h.y - 28, vx: -900, vy: 0, damage: 8, ownerId: id });
    rig.run(0.2);
    assert.equal(rig.h.hp, 92);
    assert.equal(rig.ctx.heavy.charges, charges, 'which it does not use up');
    return [lost(rig, id), rig.fx(FX.EXPLODE).filter((e) => e.kind === 'lightning').length];
  };
  const { mult, more } = perk.rainyDay;
  assert.deepEqual(struck(0), [0, 0]);
  for (const n of [1, 3]) {
    const [harm, bolts] = struck(n);
    assert.equal(bolts, n);
    assert.ok(near(harm, 10 * mult * n * (1 + more * n), 1e-6), `${harm} from ${n}`);
  }
});

test('trapDraws: before it snaps the trap draws in everybody near, and holds the lot', () => {
  const heavy = heavyOf('largemousetrap');
  const perk = own('bettermousetrap', 'trapDraws');
  const rig = createRig({ stats: stats(perk, { heavy }) });
  useHeavy(rig);
  const { x } = rig.h;
  rig.place(x - 800).run(0.5);
  const others = [-160, 120, 200].map((dx) => rig.spawn(ENEMY.SHOOTER, x + dx, GROUND, { inert: true, hp: 5000 }));
  const far = rig.spawn(ENEMY.SHOOTER, x + perk.trapDraws.radius + 80, GROUND, { inert: true, hp: 5000 });
  rig.run(0.3);
  assert.equal(rig.view.projectiles.length, 1, 'near is not on it');
  const at = others.map((id) => Math.abs(rig.enemy(id).x - x));
  const id = rig.spawn(ENEMY.SHOOTER, x, GROUND, { inert: true, hp: 5000 });
  rig.run(0.6);
  for (const [i, other] of others.entries()) {
    assert.ok(Math.abs(rig.enemy(other).x - x) < at[i] * 0.7, `drawn in from ${at[i]} to ${Math.abs(rig.enemy(other).x - x)}`);
    assert.ok(rig.enemy(other).stunT > heavy.snare - 1);
    assert.ok(lost(rig, other) > 0);
  }
  assert.equal(lost(rig, id), heavy.damage);
  assert.equal(lost(rig, far), 0);
  assert.equal(rig.enemy(far).stunT, 0);
});

test('trapDraws: and it sets itself again, so many times, with a moment between them', () => {
  const perk = own('bettermousetrap', 'trapDraws');
  const snaps = (perks) => {
    const rig = createRig({ stats: stats(perks, { heavy: heavyOf('largemousetrap') }) });
    useHeavy(rig);
    const { x } = rig.h;
    rig.place(x - 800).run(0.5);
    rig.spawn(ENEMY.SHOOTER, x, GROUND, { inert: true, hp: 90000 });
    const count = () => rig.fx(FX.EXPLODE).filter((e) => e.kind === 'largemousetrap').length;
    rig.run(0.3);
    const first = count();
    rig.run(perk.trapDraws.rest * (perk.trapDraws.times + 2));
    assert.equal(rig.view.projectiles.length, 0);
    return [first, count()];
  };
  assert.deepEqual(snaps({}), [1, 1]);
  assert.deepEqual(snaps(perk), [1, perk.trapDraws.times]);
});

test('the new moves and heavies go through a mission the same way twice', () => {
  const play = () => {
    const rig = createRig({
      mission: flatMission({ zones: [{ x0: 0, x1: 5600, spawners: [{ x: 900, y: GROUND }], mix: { rusher: 1 }, tollSize: 0 }] }), quiet: false,
      stats: stats({ ...own('unwipedboots', 'leavesMud'), ...own('moonlightflit', 'owes') }, { groundMove: 'slide', airMove: 'slates', heavy: heavyOf('largemousetrap') }),
    });
    rig.run(12, (t) => rig.aim({ moveX: t % 200 < 120 ? 1 : -1, dodge: t % 70 === 0, jump: t % 50 < 10, heavy: t % 300 === 0, fire: true }));
    return [rig.h.x, rig.h.hp, rig.view.hud.kills, rig.view.enemies.map((e) => [e.id, e.x])];
  };
  assert.deepEqual(play(), play());
});
