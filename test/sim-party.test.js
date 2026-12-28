// What is different when several play: a hero who is down is raised by another, newcomers turn up beside the others, and
// everybody sees what everybody does.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DT, FX, MISSION_STATE } from '../src/shared/contracts.js';
import { TUNING } from '../src/data/tuning.js';
import { MISSIONS } from '../src/data/missions/index.js';
import { defaultHeroStats } from '../src/game/stats.js';
import { createCrew } from '../src/sim/partykit.js';
import { hurtHero } from '../src/sim/hero-body.js';
import { createSession, testHeroStats } from '../src/sim/session.js';
import { flatMission, makeInput } from '../src/sim/testkit.js';

const LINE = { delayMs: 60, jitterMs: 30 };
const two = (more = {}) => createCrew({ heroes: [{ id: 'h1', stats: testHeroStats('fletcher') }, { id: 'h2', stats: testHeroStats('reaver') }], quiet: true, wire: LINE, ...more });
const fell = (client) => { Object.assign(client.ctx.hero, { hp: 1, invulnT: 0 }); hurtHero(client.ctx, 10, client.ctx.hero.x - 10, 0); };
const hold = makeInput({ interact: true, aimX: 9999 });
const seesDown = (client, id) => client.view.heroes.find((h) => h.id === id).down;

test('party: one who is down stays down until another holds the button beside them for three seconds', () => {
  const crew = two();
  const [one, other] = crew.clients;
  crew.run(0.5);
  fell(other);
  crew.run(TUNING.secondWind.delay + 1);
  assert.equal(other.ctx.hero.down, true, 'no second wind while there is somebody to do it');
  assert.equal(other.ctx.hero.secondWinds, TUNING.secondWind.count);
  assert.deepEqual({ ...one.view.hud.use, x: 0, y: 0 }, { kind: 'ally', id: 'h2', x: 0, y: 0, ready: true, gives: null });

  crew.run(TUNING.raise.time - 0.5, (c) => (c === one ? hold : null));
  assert.equal(other.ctx.hero.down, true);
  const share = one.view.heroes.find((h) => h.id === 'h2').raise;
  assert.ok(share > 0.6 && share < 1, `and both can see how far along it is: ${share}`);
  assert.ok(other.view.heroes[0].raise >= share);
  crew.run(1, (c) => (c === one ? hold : null));
  assert.equal(other.ctx.hero.down, false);
  assert.equal(other.ctx.hero.hp, other.ctx.hero.maxHp * TUNING.secondWind.healthPct);
  assert.equal(seesDown(one, 'h2'), false);
  assert.equal(one.view.hud.use, null);
  for (const c of crew.clients) assert.equal(c.events.filter((e) => e.type === FX.REVIVE && e.hero === 'h2').length, 1, 'both see it happen, once');
  assert.equal(crew.horde.debug.state, MISSION_STATE.PLAYING);
});

test('party: letting go loses ground, and from too far away nothing happens', () => {
  const crew = two();
  const [one, other] = crew.clients;
  crew.run(0.5);
  fell(other);
  crew.run(2, (c) => (c === one ? hold : null));
  const got = other.ctx.hero.raiseT;
  assert.ok(got > 1.5 && got < 2);
  crew.run(1);
  assert.ok(other.ctx.hero.raiseT < got - 0.7);
  one.ctx.hero.x += TUNING.use.x + 40;
  crew.run(4, (c) => (c === one ? hold : null));
  assert.equal(other.ctx.hero.down, true);
  assert.equal(other.ctx.hero.raiseT, 0);
});

test('party: one who is down raises nobody, and when all are down the mission is lost', () => {
  const crew = two();
  const [one, other] = crew.clients;
  crew.run(0.5);
  fell(one);
  crew.run(0.5, () => hold);
  assert.equal(crew.horde.debug.state, MISSION_STATE.PLAYING);
  fell(other);
  crew.run(1, () => hold);
  assert.equal(crew.horde.debug.state, MISSION_STATE.FAILED);
  for (const c of crew.clients) assert.equal(c.side.result().state, MISSION_STATE.FAILED, `${c.id} has been told`);
});

test('party: the last one left has second winds again, as if they had come alone', () => {
  const crew = two();
  const [one, other] = crew.clients;
  crew.run(0.5);
  fell(one);
  crew.run(1);
  assert.equal(one.ctx.hero.down, true);
  crew.leave('h2');
  crew.run(TUNING.secondWind.delay + 0.2);
  assert.equal(one.ctx.hero.down, false);
  assert.equal(one.ctx.hero.secondWinds, TUNING.secondWind.count - 1);
  assert.equal(one.view.hud.secondWinds, TUNING.secondWind.count - 1);
  assert.equal(other.ctx.hero.down, false);
  assert.equal(crew.horde.debug.state, MISSION_STATE.PLAYING, 'and at no moment was it taken for lost');
});

test('party: one who is got up in the moment the other goes down has not lost the mission', () => {
  const crew = two();
  const [one, other] = crew.clients;
  crew.run(0.5);
  fell(other);
  crew.run(0.5);
  let ticks = 0;
  while (other.ctx.hero.raiseT < TUNING.raise.time - DT * 1.5 && ticks++ < 600) crew.step((c) => (c === one ? hold : null));
  fell(one); // what the horde hears of the one and of the other are not of the same moment
  crew.run(1.5, (c) => (c === other ? hold : null));
  assert.equal(other.ctx.hero.down, false);
  assert.equal(crew.horde.debug.state, MISSION_STATE.PLAYING);
});

test('party: second winds are not shown while they do not count', () => {
  const crew = two();
  crew.run(0.5);
  assert.equal(crew.clients[0].view.hud.secondWinds, 0);
});

test('party: raising somebody comes before the shrine they fell beside', () => {
  const mission = flatMission({ shrines: [{ x: 420, y: 600, gives: 'gale' }] });
  const crew = two({ mission });
  const [one, other] = crew.clients;
  crew.run(0.5);
  assert.equal(one.view.hud.use.kind, 'shrine');
  fell(other);
  crew.run(0.5);
  crew.run(0.5, (c) => (c === one ? hold : null));
  assert.equal(one.view.hud.use.kind, 'ally');
  assert.equal(crew.horde.debug.shrines[0].left, null);
});

test('party: none of this is so in a session with two heroes, which goes by second winds', () => {
  const heroes = ['h1', 'h2'].map((id) => ({ id, stats: testHeroStats('fletcher') }));
  const session = createSession({ mission: flatMission(), heroes, seed: 1 });
  session.horde.setSpawning(false);
  for (let i = 0; i < 30; i++) session.step({}, DT);
  const { debug } = session.hero('h2');
  debug.hero.hp = 1;
  hurtHero(debug, 10, debug.hero.x - 10, 0);
  for (let i = 0; i < 60 * (TUNING.secondWind.delay + 0.1); i++) session.step({ h1: hold }, DT);
  assert.equal(debug.hero.down, false);
  assert.equal(debug.hero.secondWinds, TUNING.secondWind.count - 1);
  assert.equal(session.hero('h1').view().hud.use, null);
});

test('party: a newcomer turns up beside whoever is furthest along, unhurt for a moment, and finds the gates as they are', () => {
  const crew = two();
  const [one, other] = crew.clients;
  crew.run(0.5);
  one.ctx.hero.x = 2600;
  other.ctx.hero.x = 1500;
  crew.run(0.5);
  const third = crew.join({ id: 'h3', stats: testHeroStats('hexer') });
  crew.run(0.3); // still being painted, but listening
  crew.start(third);
  assert.ok(Math.abs(third.ctx.hero.x - 2600) < 80, `beside the first: ${third.ctx.hero.x}`);
  assert.ok(third.ctx.hero.invulnT > 1);
  crew.run(0.5);
  assert.deepEqual(third.view.heroes.map((h) => h.id).sort(), ['h1', 'h2', 'h3']);
  assert.equal(third.view.gates[0].open, one.view.gates[0].open);
  assert.equal(third.events.filter((e) => e.type === FX.GATE_OPEN).length, 0, 'what happened before is not news');
});

test('party: at the start everybody stands at the start', () => {
  const crew = two();
  for (const c of crew.clients) assert.equal(c.ctx.hero.x, crew.mission.start.x);
});

test('party: what one does is seen and heard by the others, once, under their name', () => {
  const crew = createCrew({ heroes: [{ id: 'h1', stats: defaultHeroStats('fletcher', 3) }, { id: 'h2', stats: defaultHeroStats('reaver', 3) }], quiet: true, wire: LINE });
  const [one, other] = crew.clients;
  crew.run(0.5);
  other.events.length = 0;
  one.events.length = 0;
  let tick = 0;
  crew.run(3, (c) => {
    if (c !== one) return null;
    tick += 1;
    const h = c.ctx.hero;
    return makeInput({ aimX: h.x + 300, aimY: h.y - 34, fire: true, heavy: tick === 20, shove: tick === 60, jump: tick > 80 && tick < 90, dodge: tick === 130 });
  });
  crew.run(0.5);
  for (const type of [FX.SHOT, FX.HEAVY, FX.SHOVE, FX.JUMP, FX.LAND, FX.DODGE]) {
    const did = one.events.filter((e) => e.type === type && e.hero === 'h1');
    const saw = other.events.filter((e) => e.type === type && e.hero === 'h1');
    assert.ok(did.length > 0, `${type} happened`);
    assert.equal(saw.length, did.length, `${type}: ${saw.length} seen of ${did.length}`);
    assert.equal(saw[0].kind, did[0].kind);
  }
  assert.equal(one.events.filter((e) => e.hero === 'h2').length, 0, 'and nothing comes back as an echo');
  for (const type of [FX.PICKUP, FX.HIT, FX.CRIT]) assert.equal(other.events.filter((e) => e.type === type && e.hero === 'h1').length, 0, `but ${type} is their own affair`);
});

test('party: the ground one sets on fire burns on every screen', () => {
  const stats = defaultHeroStats('fletcher', 3); // with a firepot
  const crew = createCrew({ heroes: [{ id: 'h1', stats }, { id: 'h2', stats: testHeroStats('reaver') }], quiet: true, wire: LINE });
  const [one, other] = crew.clients;
  crew.run(0.3);
  let pressed = false;
  let most = 0;
  crew.run(2, (c) => {
    most = Math.max(most, other.view.areas.filter((a) => a.kind === 'pool').length);
    if (c !== one || pressed) return null;
    pressed = true;
    return makeInput({ aimX: c.ctx.hero.x + 300, aimY: 590, heavy: true });
  });
  assert.equal(one.view.areas.filter((a) => a.kind === 'pool').length, 1);
  assert.equal(most, 1);
});

test('party: every mission of the game starts with four on the line, and nobody is alone in it', () => {
  for (const mission of Object.values(MISSIONS)) {
    const crew = createCrew({ mission, wire: LINE, heroes: ['fletcher', 'reaver', 'hexer', 'warden'].map((classId, i) => ({ id: `h${i + 1}`, stats: defaultHeroStats(classId, mission.level) })) });
    crew.run(3);
    for (const c of crew.clients) {
      assert.equal(c.view.heroes.length, 4, `${mission.id}: ${c.id} sees the others`);
      assert.ok(c.view.enemies.length > 0 || c.view.spawners.length > 0, `${mission.id}: ${c.id} sees the horde`);
    }
  }
});
