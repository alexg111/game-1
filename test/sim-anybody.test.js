// What anybody can hold: the four primaries of no class, each a way of fighting that no class has, the two legendaries among
// them, and what the Hexer's Cataclysm makes of a weapon with no element. Each is tried with its own numbers.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ELEMENT, ELITE_MOD, ENEMY, FX, NO_PERKS } from '../src/shared/contracts.js';
import { TUNING } from '../src/data/tuning.js';
import { CLASS_IDS } from '../src/data/classes.js';
import { BASE_BY_ID } from '../src/data/items.js';
import { LEGENDARY_BY_ID } from '../src/data/legendaries.js';
import { equip, newSave } from '../src/game/save.js';
import { computeHeroStats } from '../src/game/stats.js';
import { createRig, flatMission } from '../src/sim/testkit.js';
import { testHeroStats } from '../src/sim/session.js';

const GROUND = 600;
const BLOW = 10;
/** The stats of a hero whose blow is 10, with one of the four in hand. */
const holding = (id, { classId = 'fletcher', perks = {}, primary = {}, ...over } = {}) => ({
  ...testHeroStats(classId), maxHealth: 100, critChance: 0, critMult: 2, heavy: null, airJumps: 0, closeRangeBonus: 1, elementLast: 1, blow: BLOW,
  perks: { ...NO_PERKS, ...perks }, ...over,
  primary: { ...BASE_BY_ID[id].weapon, damage: BLOW, spread: 0, knockback: 0, ...primary },
});
const armed = (id, { mission, link, ...over } = {}) => createRig({ link, ...(mission && { mission }), stats: holding(id, over) });
/** The power of a legendary, as the perks of whoever has it. */
const powerOf = (id) => { const [{ stat, value }] = LEGENDARY_BY_ID[id].mods; return { [stat.slice('perks.'.length)]: value }; };
const post = (rig, dx, hp = 1000, type = ENEMY.SHOOTER, more = {}, y = GROUND) => rig.spawn(type, rig.h.x + dx, y, { inert: true, hp, ...more });
const lost = (rig, id) => Math.round((rig.enemy(id).maxHp - rig.enemy(id).hp) * 1000) / 1000;
const near = (a, b, slack = 1e-6) => Math.abs(a - b) <= slack;
const settle = (rig) => rig.run(0.1, () => rig.aim());
const hold = (rig, seconds, dx = 300, dy = 0) => rig.run(seconds, () => rig.aim({ fire: true }, dx, dy));
const rest = (rig, seconds, dx = 300) => rig.run(seconds, () => rig.aim({}, dx));
const once = (rig, seconds, dx = 300, dy = 0) => { rig.step(rig.aim({ fire: true }, dx, dy), 1); rest(rig, seconds, dx); };
const out = (rig) => rig.ctx.projectiles.filter((p) => p.kind === rig.ctx.stats.primary.id);
/** Watch the one thing that is out for a while: where it is, tick by tick. */
const follow = (rig, seconds) => { const seen = []; for (let i = 0; i < seconds * 60; i++) { rest(rig, 1 / 60); const [p] = out(rig); if (p) seen.push({ x: p.x, y: p.y, vx: p.vx, size: p.size }); } return seen; };
const hills = (ramps, over = {}) => flatMission({ ramps: ramps.map(([x, w, y0, y1, oneWay = false]) => ({ x, w, y0: GROUND - y0, y1: GROUND - y1, oneWay })), ...over });

test('anybody can hold them: every class can equip each of the four, and one that changes hands leaves the other', () => {
  for (const id of ['wheelofcheese', 'rakeinthegrass', 'stockpot', 'pigsbladder']) {
    let save = newSave({ seed: 1 });
    save.stash = [...save.stash, { uid: 'x', base: id, slot: 'primary', classId: null, rarity: 0, ilvl: 1, affixes: [], legendary: null, name: BASE_BY_ID[id].name }];
    for (const classId of CLASS_IDS) {
      const done = equip(save, 'x', { classId });
      assert.equal(done.error, null, `${classId}, ${id}`);
      save = done.save;
      assert.deepEqual(CLASS_IDS.filter((c) => save.characters[c].equipped.primary === 'x'), [classId]);
      assert.equal(computeHeroStats(save.characters[classId], save).primary.id, id);
    }
  }
});

// ---------------------------------------------------------------- Wheel of Cheese

test('roll: it rolls along the ground through everybody, each of them once, and under whoever is in the air', () => {
  const rig = armed('wheelofcheese');
  const row = [160, 300, 440, 600].map((dx) => post(rig, dx));
  const crow = post(rig, 400, 1000, ENEMY.FLYER, {}, GROUND - 170);
  settle(rig);
  once(rig, 2.5);
  assert.deepEqual(row.map((id) => lost(rig, id)), [BLOW, BLOW, BLOW, BLOW]);
  assert.equal(lost(rig, crow), 0);
});

test('roll: it stays on the ground whatever that does, quicker on the way down than on the level, and slower up', () => {
  const { size } = BASE_BY_ID.wheelofcheese.weapon;
  const paceOver = (ramps) => {
    const rig = armed('wheelofcheese', { mission: hills(ramps) });
    settle(rig);
    rig.step(rig.aim({ fire: true }), 1);
    const track = follow(rig, 1.6).filter((p) => p.x > 700 && p.x < 1000);
    const [{ x, w, y0, y1 }] = rig.mission.ramps;
    for (const p of track) assert.ok(near(p.y + size, y0 + ((y1 - y0) * (p.x - x)) / w, 1.5), `at ${p.x.toFixed(0)} it is ${(y0 + ((y1 - y0) * (p.x - x)) / w - p.y - size).toFixed(1)} px off the ground`);
    return (track.at(-1).x - track[0].x) / ((track.length - 1) / 60);
  };
  const down = (h) => [[600, 500, h, 0], [0, 600, h, h]];
  const [level, falling, climbing] = [paceOver([[600, 500, 0, 0]]), paceOver(down(200)), paceOver([[600, 500, 0, 120]])];
  assert.ok(falling > 1.25 * level, `${falling.toFixed(0)} px/s down, ${level.toFixed(0)} on the level`);
  assert.ok(climbing < 0.9 * level && climbing > 100, `${climbing.toFixed(0)} up`);
});

test('roll: off a ledge it goes, and carries on below', () => {
  const rig = armed('wheelofcheese', { mission: flatMission({ platforms: [{ x: 300, y: GROUND - 200, w: 360, h: 16, oneWay: true }] }) });
  rig.place(400, GROUND - 200);
  const [above, below] = [post(rig, 150, 1000, ENEMY.SHOOTER, {}, GROUND - 200), post(rig, 700)];
  settle(rig);
  once(rig, 2.5);
  assert.deepEqual([lost(rig, above), lost(rig, below)], [BLOW, BLOW]);
});

test('roll: a wall stops it, and a kerb does not', () => {
  const past = (height) => {
    const rig = armed('wheelofcheese', { mission: flatMission({ platforms: [{ x: 700, y: GROUND - height, w: 80, h: height, oneWay: false }] }) });
    const id = post(rig, 500);
    settle(rig);
    once(rig, 2.2);
    return lost(rig, id);
  };
  assert.deepEqual([past(8), past(90)], [BLOW, 0]);
});

test('roll: thrown up, or straight down, it still goes the way its owner faces once it is on the ground', () => {
  for (const [dx, dy] of [[2, -300], [-2, 300]]) {
    const rig = armed('wheelofcheese');
    const id = post(rig, 200 * dx);
    settle(rig);
    once(rig, 2.6, dx, dy);
    assert.equal(lost(rig, id), BLOW, `aimed ${dx}, ${dy}`);
  }
});

test('snowballs (A Growing Concern): with everybody it flattens it is larger and hits harder, up to a point, and still rolls on the ground', () => {
  const perks = powerOf('agrowingconcern');
  const { more, wider, most } = perks.snowballs;
  const rig = armed('wheelofcheese', { perks, primary: { pierce: 999 } });
  const row = Array.from({ length: most + 2 }, (_, i) => post(rig, 120 + 40 * i));
  settle(rig);
  rig.step(rig.aim({ fire: true }), 1);
  const track = follow(rig, 2.2);
  row.forEach((id, i) => assert.ok(near(lost(rig, id), BLOW * (1 + more * Math.min(i, most)), 1e-3), `number ${i + 1}: ${lost(rig, id)}`));
  const { size } = BASE_BY_ID.wheelofcheese.weapon;
  const last = track.at(-1);
  assert.ok(near(last.size, size * (1 + wider * most), 0.01), `${last.size}`);
  assert.ok(near(last.y + last.size, GROUND, 1), 'on the ground, not in it');
});

test('snowballs: the next wheel is as large as the last one got, until one has met nobody at all', () => {
  const { more, wider } = powerOf('agrowingconcern').snowballs;
  const { size } = BASE_BY_ID.wheelofcheese.weapon;
  const rig = armed('wheelofcheese', { perks: powerOf('agrowingconcern') });
  const target = post(rig, 200);
  settle(rig);
  const roll = (dx) => { const before = lost(rig, target); rig.step(rig.aim({ fire: true }, dx), 1); rest(rig, 1 / 60, dx); const { size: at } = out(rig).at(-1); rest(rig, 3, dx); assert.equal(out(rig).length, 0); return { hit: lost(rig, target) - before, at }; };
  for (const n of [0, 1, 2]) {
    const { hit, at } = roll(300);
    assert.ok(near(at, size * (1 + wider * n), 0.01), `wheel ${n + 1} sets out at ${at}`);
    assert.ok(near(hit, BLOW * (1 + more * n), 0.01), `and hits for ${hit}`);
  }
  roll(-300);
  assert.ok(near(roll(300).hit, BLOW, 0.01), 'after one the other way, from the beginning');
});

// ---------------------------------------------------------------- Rake in the Grass

test('strew: a rake lies there until somebody treads on it, who has it in the face and stands dazed; and then it is gone', () => {
  const { range } = BASE_BY_ID.rakeinthegrass.weapon.sentry;
  const rig = armed('rakeinthegrass');
  settle(rig);
  once(rig, 1.2, 200, 34);
  const [rake] = out(rig);
  assert.ok(near(rake.x, rig.h.x + 200, 16) && near(rake.y, GROUND, 1), 'where it was thrown');
  const beside = rig.spawn(ENEMY.SHOOTER, rake.x + range + 40, GROUND, { inert: true, hp: 1000 });
  rest(rig, 1);
  assert.equal(lost(rig, beside), 0, 'not on it');
  const id = rig.spawn(ENEMY.SHOOTER, rake.x, GROUND, { inert: true, hp: 1000 });
  rest(rig, 0.3);
  assert.equal(lost(rig, id), BLOW);
  assert.ok(rig.enemy(id).stunT > 0 || rig.enemy(id).pinT > 0, 'dazed');
  rest(rig, 1.5);
  assert.deepEqual([lost(rig, id), out(rig).length], [BLOW, 0], 'once');
});

test('strew: a shield is no help against it, bones do not set it off, and a grave does', () => {
  const rig = armed('rakeinthegrass');
  settle(rig);
  once(rig, 1.2, 200, 34);
  const at = out(rig)[0].x;
  const bones = rig.spawn(ENEMY.RUSHER, at, GROUND, { inert: true });
  rig.horde.hurt(bones, 1e3, { by: 'h1' });
  if (rig.enemy(bones)) { rest(rig, 0.5); assert.equal(rig.enemy(bones).type, ENEMY.PILE); assert.equal(out(rig).length, 1); }
  const guard = rig.spawn(ENEMY.SHOOTER, at, GROUND, { inert: true, hp: 1000, elite: ELITE_MOD.SHIELDED });
  rig.enemy(guard).facing = -1;
  rest(rig, 0.3);
  assert.equal(lost(rig, guard), BLOW);

  const field = armed('rakeinthegrass', { mission: flatMission({ zones: [{ x0: 0, x1: 5600, spawners: [{ x: 600, y: GROUND }], mix: { rusher: 1 }, tollSize: 0 }] }) });
  settle(field);
  const before = field.view.spawners[0].hp;
  once(field, 1.2, 200, 34);
  assert.ok(field.view.spawners[0].hp < before);
  assert.equal(out(field).length, 0);
});

test('strew: a bell in the air can hardly tread on one, so it is rung on the way past; nobody else is', () => {
  const rig = armed('rakeinthegrass', { mission: flatMission({ zones: [{ x0: 0, x1: 4000, spawners: [{ x: 540, y: GROUND - 100, bell: true }], mix: { [ENEMY.RUSHER]: 1 }, tollSize: 0, lock: { type: 'bell' } }] }) });
  settle(rig);
  const [bell] = rig.ctx.seen.standing;
  const under = post(rig, 60);
  hold(rig, 0.1, bell.x - rig.h.x, bell.y - bell.h / 2 - rig.h.y + 34);
  rest(rig, 1.2);
  assert.ok(bell.hp < bell.max, 'that rang it');
  assert.equal(lost(rig, under), 0);
  assert.equal(out(rig).length, 0, 'and it is used up');
});

test('strew: held down it leaves as many as there may be and lets them lie; another press moves the oldest; and they go in the end', () => {
  const { out: most, sentry } = BASE_BY_ID.rakeinthegrass.weapon;
  const rig = armed('rakeinthegrass');
  settle(rig);
  hold(rig, 4, 200, 34);
  const ids = out(rig).map((p) => p.id);
  assert.equal(ids.length, most);
  rest(rig, 0.1);
  hold(rig, 1, 100, 34);
  assert.deepEqual(out(rig).map((p) => ids.includes(p.id)), [...Array(most - 1).fill(true), false]);
  rest(rig, sentry.life + 1);
  assert.equal(out(rig).length, 0);
});

test('strew: what goes through more goes for more of those standing on it, a critical hit is one, and what stays in stays in', () => {
  const rig = armed('rakeinthegrass', { critChance: 1, primary: { pierce: 1, barbs: 0.5 } });
  settle(rig);
  once(rig, 1.2, 200, 34);
  const at = out(rig)[0].x;
  const ids = [0, 6, 12].map((dx) => rig.spawn(ENEMY.SHOOTER, at + dx, GROUND, { inert: true, hp: 1000 }));
  rest(rig, 0.05);
  assert.deepEqual(ids.map((id) => rig.enemy(id).barbStacks), [1, 1, 0]);
  assert.ok(lost(rig, ids[0]) >= 2 * BLOW && lost(rig, ids[2]) === 0);
});

test('staysPut (Every Single Time): it is not used up, and each time it is trodden on it hits harder, up to a point', () => {
  const perks = powerOf('everysingletime');
  const { more, most } = perks.staysPut;
  const { every } = BASE_BY_ID.rakeinthegrass.weapon.sentry;
  const rig = armed('rakeinthegrass', { perks });
  settle(rig);
  once(rig, 1.2, 200, 34);
  const at = out(rig)[0].x;
  const id = rig.spawn(ENEMY.SHOOTER, at, GROUND, { inert: true, hp: 1e5 });
  const blows = [];
  for (let i = 0; i < (most + 2) * every * 60 + 10; i++) {
    const was = lost(rig, id);
    rest(rig, 1 / 60);
    if (lost(rig, id) > was) blows.push([rig.ticks, (lost(rig, id) - was) / BLOW]);
  }
  assert.ok(blows.length >= most + 2, `${blows.length} times`);
  blows.slice(0, most + 2).forEach(([, by], i) => assert.ok(near(by, 1 + more * Math.min(i, most), 1e-3), `time ${i + 1}: ${by}`));
  assert.ok(blows[1][0] - blows[0][0] >= every * 60 - 2, 'with a rest between');
  assert.equal(out(rig).length, 1, 'and there it lies');
});

test('staysPut: more of them may lie about, by a number', () => {
  const perks = powerOf('everysingletime');
  const rig = armed('rakeinthegrass', { perks });
  settle(rig);
  hold(rig, 8, 200, 34);
  assert.equal(out(rig).length, BASE_BY_ID.rakeinthegrass.weapon.out + perks.staysPut.room);
});

// ---------------------------------------------------------------- Stockpot

test('feeds: what the pot leaves on the ground scalds whoever stands in it, and does the hero in it some good', () => {
  const { feeds, trail } = BASE_BY_ID.stockpot.weapon;
  const rig = armed('stockpot');
  settle(rig);
  const id = post(rig, 40);
  rig.h.hp = 50;
  rig.step(rig.aim({ fire: true }, 20, 34), 1);
  rest(rig, trail.duration + 0.6);
  assert.ok(lost(rig, id) > BLOW, 'splashed, and then scalded');
  const got = rig.h.hp - 50;
  assert.ok(near(got, 100 * feeds * Math.floor(trail.duration), 100 * feeds + 1e-6) && got > 0, `${got} back`);
  const well = rig.h.hp;
  once(rig, trail.duration + 1.5, -330, 34);
  assert.equal(rig.h.hp, well, 'somebody has to be standing in it');
});

test('feeds: two helpings are no better than one', () => {
  const { feeds, trail } = BASE_BY_ID.stockpot.weapon;
  const rig = armed('stockpot', { primary: { interval: 0.1 } });
  settle(rig);
  rig.h.hp = 50;
  hold(rig, 1, 20, 34);
  rest(rig, trail.duration + 1);
  assert.ok(rig.h.hp - 50 <= 100 * feeds * (trail.duration + 2) + 1e-6, `${rig.h.hp - 50}`);
});

test('feeds: everybody gets some: another hero in it is mended as well, over a slow link that loses states; whoever is down is not', () => {
  const heroes = [{ id: 'h1', stats: holding('stockpot') }, { id: 'h2', stats: holding('stockpot', { classId: 'warden' }) }, { id: 'h3', stats: holding('stockpot') }];
  const rig = createRig({ heroes, link: { rateHz: 15, delayMs: 150, loss: 0.2 } });
  const [one, two, three] = heroes.map((h) => rig.session.hero(h.id).debug.hero);
  rest(rig, 1);
  two.hp = 20;
  Object.assign(three, { hp: 0, down: true, out: true });
  two.x = one.x + 200;
  for (let i = 0; i < 4; i++) once(rig, 0.8, 200, 34);
  rest(rig, 2);
  assert.ok(two.hp > 20, `${two.hp}`);
  assert.equal(three.hp, 0);
});

// ---------------------------------------------------------------- Pig's Bladder

test('ball: it bounces off the ground, off walls and off whoever it hits, and hurts each of them', () => {
  const rig = armed('pigsbladder', { primary: { life: 6 } });
  const id = post(rig, 260);
  settle(rig);
  rig.step(rig.aim({ fire: true }), 1);
  const track = follow(rig, 0.8);
  assert.equal(lost(rig, id), BLOW);
  assert.ok(track[2].vx > 0 && track.some((p) => p.vx < 0), 'and it comes back off them');
  assert.ok(track.every((p) => p.y < GROUND));

  const yard = armed('pigsbladder', { primary: { life: 6 }, mission: flatMission({ platforms: [{ x: 700, y: GROUND - 400, w: 80, h: 400, oneWay: false }] }) });
  settle(yard);
  yard.step(yard.aim({ fire: true }), 1);
  assert.ok(follow(yard, 1).at(-1).vx < 0, 'off a wall as well');
});

test('ball: whoever gets to it with the attack held boots it on again, harder every time, up to a point; let it go and the next starts afresh', () => {
  const { boot: { more, most }, life } = BASE_BY_ID.pigsbladder.weapon;
  const rig = armed('pigsbladder');
  const id = post(rig, 200, 1e5);
  settle(rig);
  const blows = [];
  for (let i = 0; i < 60 * 14 && blows.length < most + 2; i++) {
    const was = lost(rig, id);
    const [ball] = out(rig);
    if (ball) rig.h.x = Math.max(ball.x < rig.enemy(id).x - 60 ? ball.x : rig.h.x, 200); // always there
    rig.step(rig.aim({ fire: true }, rig.enemy(id).x - rig.h.x, 10), 1);
    if (lost(rig, id) > was) blows.push((lost(rig, id) - was) / BLOW);
  }
  assert.ok(blows.length >= most + 2, `${blows.length} times`);
  assert.equal(blows[0], 1);
  assert.ok(blows.every((b, i) => i === 0 || b >= blows[i - 1] - 1e-6), `${blows}`);
  assert.ok(near(blows.at(-1), 1 + more * most, 1e-3), `${blows.at(-1)}`);
  assert.equal(out(rig).length, 1, 'one ball');

  rest(rig, life + 0.5);
  assert.equal(out(rig).length, 0, 'nobody went after it');
  rig.h.x = rig.enemy(id).x - 200;
  const was = lost(rig, id);
  once(rig, 0.6, 200, 10);
  assert.ok(near(lost(rig, id) - was, BLOW, 1e-3));
});

test('ball: there is one, and out of reach there is nothing to boot; a shield goes up again behind it', () => {
  const rig = armed('pigsbladder', { classId: 'warden' });
  settle(rig);
  const { x } = rig.h;
  hold(rig, 1);
  assert.equal(rig.fx(FX.SHOT).length, 1);
  assert.equal(rig.view.heroes[0].shield, true, 'with the attack held all the while');
  assert.equal(rig.h.x, x);
});

// ---------------------------------------------------------------- in every pair of hands

test('returning: each of them that flies or rolls comes back to its owner, striking again on the way', () => {
  for (const id of ['wheelofcheese', 'pigsbladder']) {
    const rig = armed(id, { classId: 'reaver', perks: { returning: true }, primary: { life: 0.5, pierce: 9 } });
    const target = post(rig, 220); // (where the ball is in the air)
    settle(rig);
    once(rig, 2);
    assert.equal(lost(rig, target), 2 * BLOW, id);
    assert.equal(out(rig).length, 0, id);
  }
});

test('dodgeBurst: nobody throws eight of these; what there is of it goes round the hero as one blow, but for the pot', () => {
  for (const id of ['wheelofcheese', 'rakeinthegrass', 'pigsbladder']) {
    const rig = armed(id, { perks: { dodgeBurst: 8 } });
    const target = post(rig, 80);
    settle(rig);
    rig.step(rig.aim({ dodge: true }), 1);
    rest(rig, 0.2);
    assert.ok(lost(rig, target) > 0, id);
    assert.equal(out(rig).length, 0, id);
  }
});

test('splitOnHit: a rake throws off splinters as well, at whoever is beyond', () => {
  const rig = armed('rakeinthegrass', { perks: { splitOnHit: 2 } });
  settle(rig);
  once(rig, 1.2, 200, 34);
  const at = out(rig)[0].x;
  const [on, beyond] = [0, 90].map((dx) => rig.spawn(ENEMY.SHOOTER, at + dx, GROUND, { inert: true, hp: 1000 }));
  rest(rig, 0.6);
  assert.ok(lost(rig, on) >= BLOW && lost(rig, beyond) > 0);
});

// ---------------------------------------------------------------- Cataclysm

test('cataclysm: with a weapon that has no element of its own it is a thunderstorm, and otherwise it is what the weapon is', () => {
  const falls = (primary) => {
    const rig = armed('wheelofcheese', { classId: 'hexer', ability: { id: 'cataclysm', power: 1, duration: 1, chargeNeeded: 10 }, primary });
    const [a, b] = [post(rig, 60, 1e5), post(rig, 110, 1e5)];
    settle(rig);
    rig.ctx.ability.points = 10;
    rig.step(rig.aim({ ability: true }), 1);
    rest(rig, 1.5);
    assert.ok(lost(rig, a) + lost(rig, b) > 0);
    const [area] = rig.events.length ? [rig.fx(FX.EXPLODE).find((e) => e.kind === 'cataclysm')] : [];
    return area.element;
  };
  assert.equal(falls({}), ELEMENT.STORM);
  assert.equal(falls({ element: ELEMENT.FROST, elementPower: 1 }), ELEMENT.FROST);
});
