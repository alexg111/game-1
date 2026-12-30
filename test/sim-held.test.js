// What you hold: the eight legendaries on class weapons that came last, two for each class. Each is tried on its own weapon,
// with its own numbers.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ELITE_MOD, ENEMY, FX, NO_PERKS } from '../src/shared/contracts.js';
import { TUNING } from '../src/data/tuning.js';
import { BASE_BY_ID } from '../src/data/items.js';
import { LEGENDARY_BY_ID } from '../src/data/legendaries.js';
import { arenaMission, createRig } from '../src/sim/testkit.js';
import { testHeroStats } from '../src/sim/session.js';

const GROUND = 600;
const BLOW = 10;
/** A hero whose blow is 10, with the weapon a legendary is one of, and its power or not. */
const armed = (id, on = true, { primary = {}, link, mission, ...over } = {}) => {
  const entry = LEGENDARY_BY_ID[id];
  const base = BASE_BY_ID[entry.base];
  const [{ stat, value }] = entry.mods;
  const plain = { ...testHeroStats('fletcher').primary, pull: 0, pin: 0, chill: 0, chop: 0, barbs: 0, trail: null, seek: 0, again: 0, out: 0, homeward: false, hops: 0, ramp: 0, braces: 0, carry: false, swats: false, sentry: null };
  const rig = createRig({ link, ...(mission && { mission }), stats: {
    ...testHeroStats(base.classId), critChance: 0, critMult: 2, heavy: null, airJumps: 0, closeRangeBonus: 1, elementLast: 1, blow: BLOW,
    perks: { ...NO_PERKS, ...(on && { [stat.slice('perks.'.length)]: value }) }, ...over,
    primary: { ...plain, id: base.id, ...base.weapon, damage: BLOW, spread: base.weapon.count > 1 ? 0 : base.weapon.spread || 0, knockback: 0, ...primary },
  } });
  return Object.assign(rig, { power: value });
};
const post = (rig, dx, hp = 1000, type = ENEMY.SHOOTER, more = {}) => rig.spawn(type, rig.h.x + dx, GROUND, { inert: true, hp, ...more });
const lost = (rig, id) => Math.round((rig.enemy(id).maxHp - rig.enemy(id).hp) * 1000) / 1000;
const near = (a, b, slack = 1e-6) => Math.abs(a - b) <= slack;
const settle = (rig) => rig.run(0.1, () => rig.aim());
const hold = (rig, seconds, dx = 300, more = {}) => rig.run(seconds, () => rig.aim({ fire: true, ...more }, dx));
const rest = (rig, seconds, dx = 300) => rig.run(seconds, () => rig.aim({}, dx));
const out = (rig) => rig.ctx.projectiles.filter((p) => p.kind === rig.ctx.stats.primary.id);

// ---------------------------------------------------------------- Fletcher

test('drawnAgain: a full draw that kills is ready again at once; one that does not is not, nor half a draw that does', () => {
  const second = (on, hp, draw, link) => {
    const rig = armed('amereformality', on, { link });
    post(rig, 300, hp);
    const other = post(rig, -300);
    settle(rig);
    hold(rig, draw);
    rest(rig, 0.4);
    rig.step(rig.aim({ fire: true }, -300), 1);
    rest(rig, 0.4, -300);
    return lost(rig, other);
  };
  const { chargeMult } = BASE_BY_ID.longbow.weapon;
  assert.equal(second(true, 20, 1), BLOW * chargeMult);
  assert.equal(second(true, 20, 1, { hz: 20, delay: 0.1 }), BLOW * chargeMult, 'however late the news of it');
  for (const [on, hp, draw] of [[false, 20, 1], [true, 1000, 1], [true, 5, 0.3]]) assert.ok(second(on, hp, draw) < BLOW * 1.2, `${on}, ${hp}, ${draw}`);
});

test('drawnAgain: it is good for so many more, and a kill with one of them for as many again', () => {
  const rig = armed('amereformality');
  const { chargeMult } = BASE_BY_ID.longbow.weapon;
  for (const dx of [300, -300]) post(rig, dx, 20);
  const last = post(rig, 500);
  settle(rig);
  hold(rig, 1);
  rest(rig, 0.4);
  const blows = [];
  for (const dx of [-300, ...Array(rig.power.n + 1).fill(300)]) {
    const was = lost(rig, last);
    rig.step(rig.aim({ fire: true }, dx), 1);
    rest(rig, 0.4, dx);
    blows.push(lost(rig, last) - was);
  }
  assert.equal(rig.H.enemies.length, 1, 'two arrows, two gone');
  assert.deepEqual(blows.slice(1, -1), Array(rig.power.n).fill(BLOW * chargeMult));
  assert.ok(blows.at(-1) < BLOW * 1.2, `and those killed nobody, so the next has to be drawn: ${blows}`);
});

test('callsMore: whoever a goose kills, another comes for, for so long, and there are only ever so many of them', () => {
  const rig = armed('thewholegaggle');
  const { time, most } = rig.power;
  post(rig, 200, 5);
  settle(rig);
  hold(rig, 0.02);
  rest(rig, 1.2);
  assert.equal(out(rig).length, 2, 'the one that was sent, and the one that came');
  assert.equal(rig.fx(FX.SHOT).length, 2, 'and it said so');
  rest(rig, time - 1.5);
  assert.ok(out(rig).length >= 1);
  rest(rig, 2);
  assert.equal(out(rig).length, 0);
  for (let i = 0; i < 14; i++) post(rig, 160 + 12 * i, 5);
  hold(rig, 0.02);
  let peak = 0;
  for (let i = 0; i < 300; i++) { rest(rig, 1 / 60); peak = Math.max(peak, out(rig).length); }
  assert.equal(peak, 1 + most, `${peak}`);
  const plain = armed('thewholegaggle', false);
  post(plain, 200, 5);
  settle(plain);
  hold(plain, 0.02);
  rest(plain, 1.2);
  assert.equal(out(plain).length, 1);
});

test('callsMore: those that came by themselves do not keep the hero from sending the usual two', () => {
  const rig = armed('thewholegaggle');
  for (let i = 0; i < 4; i++) post(rig, 160 + 30 * i, 5);
  settle(rig);
  hold(rig, 0.02);
  rest(rig, 1.5);
  const before = out(rig).length;
  assert.ok(before > 2);
  hold(rig, 0.02);
  assert.equal(out(rig).length, before + 1);
});

// ---------------------------------------------------------------- Reaver

test('fallsOn: whoever is felled falls on those behind for the same again, so do they, and only so many times', () => {
  const run = (on, n) => {
    const rig = armed('mindyourbacks', on);
    const row = Array.from({ length: n }, (_, i) => post(rig, 100 + 120 * i, 30));
    const [front, last] = [post(rig, -80), post(rig, 100 + 120 * n)];
    settle(rig);
    hold(rig, 1, 100);
    rest(rig, 1, 100);
    return { rig, left: row.filter((id) => rig.enemy(id)).length, front: lost(rig, front), last: lost(rig, last) };
  };
  const full = BLOW * BASE_BY_ID.orchardfeller.weapon.chargeMult;
  const four = run(true, 4);
  assert.deepEqual([four.left, four.front, four.last], [0, 0, full], 'along the whole row, and nothing the other way');
  assert.equal(run(true, four.rig.power.n + 3).left, 2, 'the first, and as many as may fall');
  assert.deepEqual([run(false, 4).left, run(false, 4).last], [3, 0]);
});

test('fallsOn: a shield is no help against somebody coming down on it, and nobody falls who was not felled by the blow', () => {
  const rig = armed('mindyourbacks');
  post(rig, 100, 30);
  const guard = post(rig, 220, 1000, ENEMY.SHOOTER, { elite: ELITE_MOD.SHIELDED });
  rig.enemy(guard).facing = -1;
  settle(rig);
  hold(rig, 1, 100);
  rest(rig, 0.5, 100);
  assert.ok(lost(rig, guard) > 0);
  const other = armed('mindyourbacks');
  const [a, b] = [post(other, 100, 60), post(other, 220)];
  settle(other);
  hold(other, 1, 100);
  other.step(other.aim(), 2);
  other.horde.hurt(a, 100, { by: 'h1', cause: 'fire' });
  rest(other, 0.5, 100);
  assert.equal(other.enemy(a), null);
  assert.equal(lost(other, b), 0);
});

test('whirlsHard: every pass of what goes round is worth a throw, for as long as it is kept going', () => {
  const beside = (on) => {
    const rig = armed('stillgoing', on);
    const id = post(rig, 95);
    settle(rig);
    hold(rig, 2);
    const early = lost(rig, id);
    hold(rig, 2);
    return { early, late: lost(rig, id) - early, power: rig.power };
  };
  const [on, off] = [beside(true), beside(false)];
  assert.ok(off.early > 0 && near(on.late, on.early, on.early * 0.3), 'no weaker later on');
  const worth = 1 + (BASE_BY_ID.bellclapper.weapon.chargeMult - 1) * on.power.share;
  assert.ok(near(on.early / off.early, worth, 0.01) && near(on.late / off.late, worth, 0.01), `${on.early / off.early} and ${on.late / off.late}, for ${worth}`);
});

// ---------------------------------------------------------------- Hexer

test('finishesFrozen: whoever is frozen takes so many times the blow of the book, and is not done for by that alone; others take an ordinary one', () => {
  const rig = armed('finalnotice');
  const [cold, warm] = [post(rig, 60, 5000), post(rig, 90, 5000)];
  settle(rig);
  rig.horde.freeze(cold);
  rig.step(rig.aim(), 2);
  hold(rig, 0.02);
  rest(rig, 0.1);
  const { mult } = LEGENDARY_BY_ID.finalnotice.mods[0].value;
  assert.ok(near(lost(rig, cold), BLOW * mult * TUNING.elements.shatterBonus));
  assert.ok(near(lost(rig, warm), BLOW));
  const plain = armed('finalnotice', false);
  const id = post(plain, 60, 5000);
  settle(plain);
  plain.horde.freeze(id);
  plain.step(plain.aim(), 2);
  hold(plain, 0.02);
  rest(plain, 0.1);
  assert.ok(near(lost(plain, id), BLOW * TUNING.elements.shatterBonus));
});

test('finishesFrozen: a shield is as good against it as against anything, and an elite or a champion is no different from the rest', () => {
  const struck = (more, champion) => {
    const rig = armed('finalnotice');
    const id = post(rig, 60, 5000, ENEMY.SHOOTER, more);
    if (champion) rig.enemy(id).champion = true;
    if (more.shield) Object.assign(rig.enemy(id), { shield: true, facing: -1 });
    settle(rig);
    rig.horde.freeze(id);
    rig.step(rig.aim(), 2);
    hold(rig, 0.02);
    rest(rig, 0.1);
    return lost(rig, id);
  };
  assert.equal(struck({ shield: true }), 0);
  const { mult } = LEGENDARY_BY_ID.finalnotice.mods[0].value;
  for (const more of [struck({ elite: ELITE_MOD.HASTED }), struck({}, true)]) assert.ok(near(more, BLOW * mult * TUNING.elements.shatterBonus), `${more}`);
});

test('finishesFrozen: a boss is never frozen: as cold as a boss gets it takes so many times the blow', () => {
  const struck = (chill, on = true) => {
    const rig = armed('finalnotice', on);
    const id = post(rig, 60, 5000, ENEMY.SEXTON);
    settle(rig);
    rig.enemy(id).chill = chill;
    rig.step(rig.aim(), 2);
    hold(rig, 0.02);
    rest(rig, 0.1);
    return lost(rig, id);
  };
  const { mult } = LEGENDARY_BY_ID.finalnotice.mods[0].value;
  assert.ok(near(struck(1), struck(1, false) * mult), `${struck(1)}`);
  assert.equal(struck(0.4), struck(0.4, false));
});
test('finishesFrozen: a grave has nothing to freeze', () => {
  const rig = armed('finalnotice', true, { mission: arenaMission({ spawners: [{ x: 700, y: GROUND }] }) });
  rig.h.x = 640;
  settle(rig);
  hold(rig, 0.02);
  rest(rig, 0.1);
  assert.ok(rig.fx(FX.HIT).length > 0);
});

test('keepsHeat: a beam that moves to somebody else is as hot as it was; without it, it starts again', () => {
  const first = (on) => {
    const rig = armed('hosepipeban', on, { primary: { element: null, elementPower: 0 } });
    [200, -200].forEach((dx) => post(rig, dx));
    settle(rig);
    hold(rig, 3);
    const { length } = rig.fx(FX.HIT);
    hold(rig, 0.2, -300);
    const [{ x, value }] = rig.fx(FX.HIT).slice(length + 1); // (the one after the first, which may still be the last of the old one)
    assert.ok(x < rig.h.x);
    return value;
  };
  const { ramp, interval } = BASE_BY_ID.burningglass.weapon;
  assert.ok(near(first(true), BLOW * (1 + ramp * TUNING.beam.hold)), `${first(true)}`);
  assert.ok(first(false) <= BLOW * (1 + ramp * interval), `${first(false)}`);
});

// ---------------------------------------------------------------- Warden

test('tipsOut: at the end of a run everything it did on the way goes off in front, all at once', () => {
  const run = (on) => {
    const rig = armed('flytipping', on, { primary: { carry: false } });
    const id = post(rig, 260, 1e6);
    settle(rig);
    const far = post(rig, 420, 1e6);
    for (let i = 0; i < 60 && rig.h.x < 400 + 260 - 60; i++) rig.step(rig.aim({ fire: true, moveX: 1 }), 1);
    const carried = lost(rig, id);
    rest(rig, 0.5);
    return { rig, carried, id: lost(rig, id), far: lost(rig, far), booms: rig.fx(FX.EXPLODE) };
  };
  const on = run(true);
  assert.ok(on.carried > 0);
  assert.equal(on.booms.length, 1, 'once');
  assert.ok(near(on.id, on.carried * 2, 0.01), `${on.id} after ${on.carried}`);
  assert.equal(run(false).booms.length, 0);
});

test('tipsOut: nothing in it, nothing to tip; and once it is full it goes by itself, and starts again', () => {
  const rig = armed('flytipping');
  settle(rig);
  hold(rig, 0.4, 300, { moveX: 1 });
  rest(rig, 0.3);
  assert.equal(rig.fx(FX.EXPLODE).length, 0);
  const crowd = armed('flytipping', true, { primary: { carry: false } });
  const ids = Array.from({ length: 10 }, (_, i) => post(crowd, 60 + 2 * i, 1e6));
  settle(crowd);
  const all = () => ids.reduce((sum, id) => sum + lost(crowd, id), 0);
  let before = 0;
  for (let i = 0; i < 600 && crowd.fx(FX.EXPLODE).length === 0; i++) { before = all(); hold(crowd, 1 / 60); }
  hold(crowd, 1 / 60); // the horde has it a tick later
  const full = BLOW * crowd.power.most;
  assert.ok(near((all() - before) / ids.length, full, BLOW), `${(all() - before) / ids.length} each`);
  hold(crowd, 0.1);
  assert.equal(crowd.fx(FX.EXPLODE).length, 1, 'and it is not full again at once');
});

test('dartBurst: the third in the same one goes off, on whoever is near as well, and it starts counting again', () => {
  const rig = armed('onehundredandeighty', true, { primary: { count: 1, barbs: 0 } });
  const { n, radius, mult } = rig.power;
  const [a, beside, far] = [post(rig, 300), post(rig, 300 + radius * 0.6), post(rig, 300 + radius * 3)];
  settle(rig);
  const throwOne = () => { hold(rig, 0.02); rest(rig, 0.5); };
  for (let i = 1; i < n; i++) throwOne();
  assert.deepEqual([lost(rig, a), lost(rig, beside)], [BLOW * (n - 1), 0]);
  throwOne();
  assert.deepEqual([lost(rig, a), lost(rig, beside), lost(rig, far)], [BLOW * n + BLOW * mult, BLOW * mult, 0]);
  for (let i = 0; i < n; i++) throwOne();
  assert.equal(rig.fx(FX.EXPLODE).length, 2);
});

test('dartBurst: one in each of three is not three, and one that has fallen out does not count', () => {
  const rig = armed('onehundredandeighty', true, { primary: { count: 1, barbs: 0 } });
  [300, -300, 300].forEach((dx) => { post(rig, dx, 5); });
  settle(rig);
  for (const dx of [300, -300, 300]) { hold(rig, 0.02, dx); rest(rig, 0.5, dx); }
  assert.equal(rig.H.enemies.length, 0);
  assert.equal(rig.fx(FX.EXPLODE).length, 0);
  post(rig, 300);
  settle(rig);
  hold(rig, 0.02);
  rest(rig, 0.5);
  hold(rig, 0.02);
  rest(rig, TUNING.barbs.time + 0.5);
  hold(rig, 0.02);
  rest(rig, 0.5);
  assert.equal(rig.fx(FX.EXPLODE).length, 0, 'the first two are on the floor');
});
