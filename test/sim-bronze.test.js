// The bronze that comes up over the last floor of the siege: how high it is and when, that everybody agrees about that, that nobody is ever
// left in it or finished off by it, and that every class gets up out of its way.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ENEMY, FX, MISSION_STATE, PICKUP } from '../src/shared/contracts.js';
import { floorUnder, viewTop } from '../src/shared/view.js';
import { CLASS_IDS } from '../src/data/classes.js';
import { TUNING } from '../src/data/tuning.js';
import tower from '../src/data/missions/siege-5.js';
import { bronzeOn } from '../src/sim/bronze.js';
import { botInput } from '../src/sim/bot.js';
import { hurtHero } from '../src/sim/hero-body.js';
import { partyBot } from '../src/sim/party-bot.js';
import { spawnPickup } from '../src/sim/pickups.js';
import { createCrew } from '../src/sim/partykit.js';
import { handicapBot, createRig, makeInput } from '../src/sim/testkit.js';
import { testHeroStats } from '../src/sim/session.js';

const T = TUNING.bronze;
const TOP = T.steps.at(-1);
const WHEN_UP = T.every * (T.steps.length - 1) + T.warn + T.rise; // seconds until it is as high as it goes
const FLOOR = tower.bronze.floor;
const BELOW = tower.zones.at(-3).floor;
const tank = (over) => ({ ...testHeroStats('fletcher'), maxHealth: 1e9, ...over });
/** The plainest legs there are: one jump, and whatever anybody can run. */
const plain = (over) => ({ ...testHeroStats('reaver'), airJumps: 0, airMove: 'none', ...over });
/** The last two storeys of the tower, with nobody in the way: the lower one is over in a moment, and the upper one a holdout, so that there is only the room. */
const room = (over = {}) => ({
  ...tower, groundY: BELOW, platforms: tower.platforms.filter((p) => p.y < BELOW), ramps: [], barrels: [], chests: [], beds: [], start: { x: 800 },
  zones: [{ ...tower.zones[3], spawners: [], lock: { type: 'holdout', seconds: 1 } }, { ...tower.zones[4], spawners: [], lock: { type: 'holdout', seconds: 600 }, phases: undefined }, tower.zones[5]], ...over,
});
/** A rig with a hero on the last floor at x; the bronze begins `ago` seconds before now. */
function meet({ stats = tank(), x = 800, up = 0, ago = null, quiet = true, mission = room() } = {}) {
  const rig = createRig({ mission, stats, quiet });
  rig.run(1.3);
  rig.place(x, FLOOR - up);
  rig.run(0.1);
  if (ago !== null) { rig.H.bronze = { at: rig.H.t - ago, down: null }; rig.step(() => { rig.place(x, FLOOR - up); return null; }, 2); rig.place(x, FLOOR - up); }
  return rig;
}
const surface = (rig) => rig.view.bronze.y;
const ledges = tower.platforms.filter((p) => p.y < FLOOR);
const onLedge = (h) => h.onGround && ledges.some((p) => p.y === h.y);
/** Towards the nearest ledge that is clear of it, as anybody would, and up if there is a jump to be had. */
const ashore = (rig) => () => {
  const at = ledges.filter((p) => p.y < surface(rig) - 20 && p.y > rig.h.y - 40).map((p) => Math.min(p.x + p.w - 20, Math.max(p.x + 20, rig.h.x))).sort((a, b) => Math.abs(a - rig.h.x) - Math.abs(b - rig.h.x))[0];
  return makeInput({ moveX: at === undefined || Math.abs(at - rig.h.x) < 6 ? 0 : Math.sign(at - rig.h.x), aimX: rig.h.x + 100, aimY: rig.h.y });
};

test('bronze: it comes up in three steps to about 360 px in half a minute, each of them marked first, and runs off again', () => {
  const at = (t, down = null) => bronzeOn({ at: 100, down }, t);
  assert.equal(T.steps.length, 3);
  assert.ok(Math.abs(TOP - 360) <= 20 && Math.abs(WHEN_UP - 32) <= 3, `${TOP} px in ${WHEN_UP} s`);
  let was = at(100);
  let moved = 0;
  let marked = 0;
  for (let t = 100; t < 160; t += 0.1) {
    const now = at(t);
    assert.ok(now.up >= was.up && now.up - was.up < 3, 'slowly');
    if (now.up > was.up && was.warn > 0) { moved += 1; assert.ok(marked >= 4 && was.next > now.up, `${marked} s of warning, and how far it will go`); }
    marked = now.warn > 0 ? marked + 0.1 : 0;
    was = now;
  }
  assert.equal(moved, 3);
  assert.equal(was.up, TOP);
  assert.equal(at(99).up, 0);
  assert.equal(at(300, 120).up < at(120).up, true);
  assert.equal(at(300, 120).up, 0, 'until there is a floor again');
  assert.ok(at(120.5, 120).up > 0, 'which takes a moment');
});

test('bronze: each step of it can be heard coming as well, once, as soon as it is marked', () => {
  const rig = meet({ ago: 0, x: 575, up: 480, stats: tank() });
  const heard = [];
  rig.run(WHEN_UP + 3, () => { for (const e of rig.view.events) if (e.type === FX.MACHINE && e.kind === 'bronze') heard.push(rig.ticks / 60); return null; });
  assert.equal(heard.length, 3);
  heard.forEach((t, n) => assert.ok(Math.abs(t - heard[0] - n * T.every) < 0.1, `${heard}`));
});

test('bronze: a hero who is in it loses 15% of a bar, whatever they wear, and is thrown clear', () => {
  for (const damageReduction of [0, 0.6]) {
    const rig = meet({ stats: tank({ maxHealth: 200, damageReduction }), ago: WHEN_UP, x: 800, up: TOP + 60 });
    let top = Infinity;
    rig.run(0.9, () => { top = Math.min(top, rig.h.y); return null; });
    assert.equal(rig.fx(FX.HERO_HURT).length, 1);
    assert.equal(rig.fx(FX.HERO_HURT)[0].kind, 'bronze');
    assert.ok(Math.abs(rig.h.hp - 200 * 0.85) < 1e-6, `${rig.h.hp}`);
    assert.ok(surface(rig) - top > 200, `${surface(rig) - top} px over it`);
  }
});

test('bronze: it is never the end of anybody by itself', () => {
  const rig = meet({ stats: tank({ maxHealth: 200 }), ago: WHEN_UP, x: 800, up: TOP + 60 });
  rig.run(20);
  assert.ok(rig.fx(FX.HERO_HURT).length > 12, 'who does nothing about it goes on being thrown about');
  assert.equal(rig.fx(FX.HERO_DOWN).length, 0);
  assert.ok(rig.h.hp > 0 && !rig.h.down);
});

test('bronze: from anywhere in the room, at any height of it, the plainest jump gets a hero ashore', () => {
  const late = [];
  for (const ago of [6, 11, 13, 19, 23, 26, 33, 37, 45]) {
    for (let x = 20; x < 1600; x += 60) {
      const rig = meet({ stats: plain({ maxHealth: 1e6 }), ago, x, up: 20 });
      const steer = ashore(rig);
      let falls = 0;
      for (let i = 0; i < 240 && !onLedge(rig.h); i++) { rig.step(steer()); falls = rig.fx(FX.HERO_HURT).length; }
      if (!onLedge(rig.h) || falls > 2) late.push(`${ago} s, x ${x}: ${falls}`);
    }
  }
  assert.deepEqual(late, []);
});

test('bronze: it leaves whoever is on a ledge alone until it gets there', () => {
  const rig = meet({ ago: 0, x: 575, up: 120 });
  rig.run(T.warn + 3);
  assert.equal(rig.fx(FX.HERO_HURT).length, 0);
  assert.equal(rig.h.y, FLOOR - 120);
  rig.run(5);
  assert.ok(rig.fx(FX.HERO_HURT).length > 0, 'and then the ledge has gone under');
});

for (const classId of CLASS_IDS) {
  test(`bronze: ${classId} gets up out of its way, all the way, as the stand-in and as the clumsier one`, () => {
    for (const hands of [(bot) => bot, (bot) => handicapBot(bot), (bot) => handicapBot(bot, { tracks: false, lateTicks: 21, fireShare: 0.45 })]) {
      for (const x of [120, 800, 1400]) {
        const stats = { ...testHeroStats(classId), airMove: 'none', maxHealth: 1e6 };
        const rig = meet({ stats, ago: 0, x });
        const think = hands(botInput);
        rig.run(WHEN_UP + 5, () => think(rig.view, stats));
        assert.ok(rig.h.y < FLOOR - TOP, `from ${x} it got ${FLOOR - rig.h.y} px up`);
        assert.ok(rig.fx(FX.HERO_HURT).length <= 2, `having been in it ${rig.fx(FX.HERO_HURT).length} times`);
      }
    }
  });
}

test('bronze: whoever is still on the storey below comes up through it, and out', () => {
  const stats = plain({ maxHealth: 1e6 });
  const rig = meet({ stats, ago: WHEN_UP });
  rig.place(800, BELOW);
  rig.run(25, () => botInput(rig.view, stats));
  assert.ok(rig.h.y < FLOOR - TOP, `${FLOOR - rig.h.y} px up`);
  assert.ok(rig.fx(FX.HERO_HURT).length <= 3, `${rig.fx(FX.HERO_HURT).length} times in it`);
});

test('bronze: who is down is not left in it, but lies on a ledge where a friend can get to them', () => {
  for (const x of [40, 400, 800, 1200, 1580]) {
    const rig = meet({ stats: tank({ maxHealth: 100 }), ago: 0, x });
    Object.assign(rig.h, { hp: 1, secondWinds: 0 });
    hurtHero(rig.ctx, 1e6, x, 0);
    let under = 0;
    let longest = 0;
    rig.run(WHEN_UP + 5, () => { under = rig.h.onGround ? 0 : under + 1; longest = Math.max(longest, under); return null; });
    assert.ok(rig.h.down && onLedge(rig.h) && rig.h.y < FLOOR - TOP, `from ${x}: ${FLOOR - rig.h.y} px up`);
    assert.ok(longest < 90, 'and is not long about it');
  }
});

test('bronze: with a second wind they are up again on a ledge', () => {
  const rig = meet({ stats: tank({ maxHealth: 100 }), ago: 6, x: 800, up: 60 });
  rig.h.hp = 1;
  hurtHero(rig.ctx, 1e6, 800, 0);
  rig.run(TUNING.secondWind.delay + 0.3);
  assert.ok(!rig.h.down && onLedge(rig.h));
});

test('bronze: what has been dropped floats, and food for a breather is brought to a ledge', () => {
  const rig = meet({ ago: 0, x: 575, up: 480, quiet: false });
  const coin = spawnPickup(rig.ctx, PICKUP.GOLD, 760, FLOOR - 20, 5);
  coin.ttl = 1e6;
  rig.run(WHEN_UP + 2, () => { rig.place(575, FLOOR - 480); return null; });
  assert.ok(Math.abs(coin.y - surface(rig)) < 3, `${surface(rig) - coin.y}`);
  const [food, was] = [[], new Set(rig.ctx.pickups)];
  for (let i = 0; i < 60 * 60 && food.length === 0; i++) { rig.step(() => { rig.place(575, FLOOR - 480); return null; }); food.push(...rig.ctx.pickups.filter((p) => p.kind === PICKUP.FOOD && p.landed && !was.has(p))); }
  assert.ok(food.length > 0 && food[0].y < surface(rig) - 30, 'high and dry');
  rig.H.bronze.down = rig.H.t;
  rig.run(8, () => { rig.place(575, FLOOR - 480); return null; });
  assert.equal(coin.y, FLOOR, 'and lies on the floor again afterwards');
});

test('bronze: his people sink in it, and their tents close, for no reward; whoever comes after that comes on a ledge', () => {
  const rig = meet({ ago: 0, x: 575, up: 480, mission: room({ zones: room().zones.map((z, i) => (i === 1 ? { ...z, spawners: [{ x: 300, y: FLOOR }] } : z)) }) });
  const id = rig.spawn(ENEMY.RUSHER, 300, FLOOR, { inert: true });
  const stay = () => { rig.place(575, FLOOR - 480); return null; };
  rig.run(0.2, stay);
  const [tent] = rig.H.spawners;
  const xp = rig.ctx.totals.xp;
  rig.run(T.warn + 1, stay);
  assert.ok(tent.dead && !rig.enemy(id));
  assert.equal(rig.ctx.totals.xp, xp);
  assert.equal(rig.ctx.pickups.length, 0);
  rig.horde.setSpawning(true);
  const came = new Set();
  rig.run(WHEN_UP, () => { for (const e of rig.H.enemies) if (!came.has(e.id)) { came.add(e.id); if (!e.def.flies) assert.ok(ledges.some((p) => Math.abs(p.y - e.y) < 3 && e.x >= p.x && e.x <= p.x + p.w), `at ${e.x}, ${FLOOR - e.y} up`); } return stay(); });
  assert.ok(came.size > 10, `${came.size} came`);
});

test('bronze: the view, the shadows and the hero\'s own screen go by where it is by now', () => {
  const rig = meet({ ago: WHEN_UP, x: 575, up: 480 });
  rig.run(0.1);
  const { mission } = rig.view;
  assert.equal(surface(rig), FLOOR - TOP);
  assert.equal(floorUnder(mission, FLOOR - 480), FLOOR - TOP);
  assert.equal(floorUnder(mission, BELOW - 100), BELOW, 'but not on the storey below');
  assert.equal(viewTop(mission, mission.groundY, FLOOR - 480), viewTop(tower, tower.groundY, FLOOR - 110) - TOP);
  assert.equal(tower.flooded, undefined, 'and the tower in the data is as it was');
});

test('bronze: over a slow, lossy line everybody has it at the same height, and so has whoever takes over', () => {
  const crew = createCrew({ mission: room(), quiet: true, wire: { delayMs: 150, loss: 0.05 }, heroes: ['h1', 'h2', 'h3'].map((id) => ({ id, stats: tank() })) });
  crew.run(2);
  for (const c of crew.clients) Object.assign(c.ctx.hero, { x: 575, y: FLOOR - 480, vy: 0 });
  crew.horde.debug.bronze = { at: crew.horde.debug.t, down: null };
  const level = (c) => c.view.bronze.floor - c.view.bronze.y;
  const agree = (what) => { const H = crew.horde.debug; const all = [bronzeOn(H.bronze, H.t).up, ...crew.clients.map(level)]; assert.ok(Math.max(...all) - Math.min(...all) < 6, `${what}: ${all.map(Math.round)}`); return Math.min(...all); };
  crew.run(8);
  const before = agree('while it comes up');
  crew.leave('h1', 'h2');
  crew.run(0.2);
  assert.ok(agree('with somebody else in charge') >= before);
  crew.run(40);
  assert.equal(agree('at the top'), TOP);
  crew.horde.debug.bronze.down = crew.horde.debug.t;
  crew.run(1);
  crew.leave('h2', 'h3');
  crew.run(6);
  assert.equal(level(crew.clients[0]), 0, 'and down again');
});

test('bronze: in a party, one who comes last and one who is down both get up out of it', () => {
  const classes = ['fletcher', 'reaver', 'warden'];
  const crew = createCrew({ mission: room(), quiet: true, wire: { delayMs: 60, jitterMs: 30 }, heroes: classes.map((classId, i) => ({ id: `h${i + 1}`, stats: { ...testHeroStats(classId), airMove: 'none' } })) });
  crew.run(1.5);
  const [first, second, last] = crew.clients;
  Object.assign(first.ctx.hero, { x: 700, y: FLOOR });
  Object.assign(second.ctx.hero, { x: 1100, y: FLOOR });
  crew.run(0.2);
  crew.horde.debug.bronze = { at: crew.horde.debug.t, down: null };
  second.ctx.hero.hp = 1;
  hurtHero(second.ctx, 1e6, 1100, 0);
  let raised = null;
  crew.run(60, (c) => { if (raised === null && !second.ctx.hero.down) raised = crew.ticks / 60; return partyBot(c.view, c.stats); });
  assert.ok(raised !== null, 'somebody got them up');
  for (const c of [first, second, last]) assert.ok(!c.ctx.hero.down && c.ctx.hero.y < FLOOR - TOP, `${c.id} is ${FLOOR - c.ctx.hero.y} px up`);
});

test('bronze: when it is over there is a floor again, and the last bell can be broken where it always hung', () => {
  const zones = room().zones.map((z, i) => (i === 1 ? { ...z, lock: { type: 'holdout', seconds: WHEN_UP + 5 } } : z));
  const stats = tank({ primary: { ...testHeroStats('fletcher').primary, damage: 1e4 } });
  const rig = meet({ ago: 0, x: 575, up: 480, mission: room({ zones }), stats });
  rig.run(WHEN_UP + 1, () => { rig.place(575, FLOOR - 480); return null; });
  rig.H.bronze.down = rig.H.t;
  for (let i = 0; i < 60 * 60 && !rig.side.result(); i++) rig.step(botInput(rig.view, stats));
  assert.equal(rig.view.hud.state, MISSION_STATE.COMPLETE);
  assert.equal(rig.view.bronze.y, FLOOR);
});
