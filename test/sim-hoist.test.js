// The Bellfounder's last third, on the last floor of the siege: he tips the furnace and goes up on a hoist between two chains. One of them can be
// broken, and what hangs on it is gone; the other stays. Whatever anybody fights with, there is a ledge that it reaches him from.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ENEMY, FX, MISSION_STATE } from '../src/shared/contracts.js';
import { BASES, BASE_BY_ID } from '../src/data/items.js';
import { ENEMIES } from '../src/data/enemies.js';
import { TUNING } from '../src/data/tuning.js';
import tower from '../src/data/missions/siege-5.js';
import { computeHeroStats } from '../src/game/stats.js';
import { botInput } from '../src/sim/bot.js';
import { blastAt } from '../src/sim/hero-damage.js';
import { createCrew } from '../src/sim/partykit.js';
import { createRig, makeInput } from '../src/sim/testkit.js';
import { testHeroStats } from '../src/sim/session.js';
import { createThumbAim } from '../src/touch/aim.js';

const def = ENEMIES[ENEMY.BELLFOUNDER];
const PART = Object.fromEntries(def.breakable.map((p) => [p.id, p]));
const FLOOR = tower.bronze.floor;
const TOP = TUNING.bronze.steps.at(-1);
const [below, top, bell] = tower.zones.slice(-3);
const mission = {
  ...tower, groundY: below.floor, platforms: tower.platforms.filter((p) => p.y < below.floor), ramps: [], barrels: [], chests: [], beds: [], shrines: [], start: { x: 800 },
  zones: [{ ...below, spawners: [], lock: { type: 'holdout', seconds: 1 } }, { ...top, spawners: [] }, bell],
};
const tank = (over) => ({ ...testHeroStats('fletcher'), maxHealth: 1e9, ...over });
const bossIn = (view) => view.enemies.find((e) => e.type === ENEMY.BELLFOUNDER);

/** A rig on the last floor with him in it, and the hero kept beside him: on the floor, and then on whichever ledge is the next one clear of the bronze. */
function meet({ stats = tank() } = {}) {
  const rig = createRig({ mission, stats });
  rig.boss = () => rig.H.enemies.find((e) => e.type === ENEMY.BELLFOUNDER);
  rig.states = [];
  /** `off` px from the middle of the room, or from him as long as he is on the floor. */
  rig.beside = (off = -150) => () => {
    const b = rig.boss();
    if (b && rig.states.at(-1) !== b.state) rig.states.push(b.state);
    if (!b || !rig.view.bronze) rig.place(b ? Math.min(1500, Math.max(100, b.x + (b.x < 800 ? 300 : -300))) : 800, FLOOR);
    else rig.place(800 + off, Math.max(...tower.platforms.map((p) => p.y).filter((y) => y < Math.min(rig.view.bronze.y, rig.view.bronze.next ?? Infinity) - 40)));
    return null;
  };
  rig.wear = (share) => { const b = rig.boss(); rig.horde.hurt(b.id, b.hp - b.maxHp * share); };
  rig.until = (state, seconds = 40, act = rig.beside()) => { const end = rig.ticks + seconds * 60; while (rig.ticks < end && rig.boss().state !== state) rig.step(act); assert.equal(rig.boss().state, state, rig.states.join(' ')); };
  /** Up on the hoist and the bronze as high as it goes, or `sec` seconds on. */
  rig.aloft = (sec = 42) => {
    for (const share of [0.6, 0.3]) { rig.wear(share); rig.run(2, rig.beside()); }
    rig.run(sec, rig.beside());
    rig.idle();
    rig.states.length = 0;
    return rig;
  };
  rig.idle = () => { for (let i = 0; i < 900 && rig.boss().state !== 'move'; i++) rig.step(rig.beside()); };
  rig.hit = (over) => rig.H.reportFrom('h1', { enemyId: rig.boss().id, damage: 1, ...over });
  /** As much on one part as it takes. */
  rig.smash = (id) => { rig.hit({ damage: def.partHealth * rig.boss().maxHp / (1 - def.toughness) + 1, parts: PART[id].bit }); rig.run(0.2, rig.beside()); };
  rig.run(1.1, () => { rig.place(800, below.floor - 400); return null; });
  rig.place(800, FLOOR);
  rig.run(1.2, rig.beside());
  return rig;
}

test('hoist: at a third he tips the furnace, and goes up in the middle of the room, always just under the next ledge clear of the bronze', () => {
  const rig = meet();
  assert.equal(rig.view.bronze, null);
  rig.wear(0.6);
  rig.run(3, rig.beside());
  assert.equal(rig.view.bronze, null, 'not before');
  rig.wear(0.3);
  rig.until('tip', 5);
  assert.equal(rig.H.bronze, null, 'he says so first');
  rig.run(def.tipTime + 2.5, rig.beside());
  assert.ok(rig.view.bronze && !rig.view.bronze.sets);
  const ledges = [...new Set(tower.platforms.map((p) => FLOOR - p.y).filter((up) => up > 0))].sort((a, b) => a - b);
  for (let i = 0; i < 45 * 60; i++) {
    rig.step(rig.beside());
    const b = bossIn(rig.view);
    assert.ok(Math.abs(b.x - tower.bronze.x) < 1, `at ${b.x}`);
    const up = FLOOR - b.y;
    const bronze = FLOOR - rig.view.bronze.y;
    assert.ok(up > bronze + 60, `${up} up over ${bronze}`);
    if (rig.view.bronze.warn === 0 && rig.view.bronze.next === null) assert.ok(ledges.some((y) => y - up >= 0 && y - up <= 30), `${up} is nowhere near a ledge`);
  }
  assert.ok(FLOOR - rig.boss().y > TOP + 60);
});

test('hoist: nothing gets him off it: not a daze, not ice, not a hero he cannot see', () => {
  const rig = meet().aloft(20);
  const high = () => FLOOR - rig.boss().y - (FLOOR - rig.H.level.flood.y0);
  const at = high();
  rig.boss().stunT = 2;
  rig.run(1.5, rig.beside());
  assert.equal(rig.boss().state, 'stun');
  assert.ok(Math.abs(high() - at) < 3 && Math.abs(rig.boss().x - 800) < 1);
  rig.run(2, () => { rig.place(30, FLOOR - 480); return null; });
  assert.ok(Math.abs(high() - at) < 3 && Math.abs(rig.boss().x - 800) < 1);
});

test('hoist: up there he pours along the ledges, rings his bells down on them, and brings the ladle round at whoever is close', () => {
  const rig = meet().aloft();
  const y = FLOOR - 480;
  const seen = { pour: new Set(), bell: new Set() };
  rig.run(20, () => { for (const a of rig.view.areas) if (seen[a.by]) seen[a.by].add(Math.round(a.y - y)); return rig.beside(-200)(); });
  assert.ok(seen.pour.size > 0 && seen.bell.size > 0, rig.states.join(' '));
  assert.ok(seen.pour.has(-8) && seen.bell.has(-34), 'on the ledge that the hero is on');
  assert.ok(!rig.states.includes('muster'), 'and has nobody hang anything');
  rig.states.length = 0;
  const swing = () => rig.ctx.totals.hurtBy[ENEMY.BELLFOUNDER] || 0;
  const before = swing();
  rig.run(12, rig.beside(-125));
  assert.ok(rig.states.includes('attack') && swing() > before, rig.states.join(' '));
});

test('hoist: either chain can be broken, which takes what is on it away, dazes him, and is told; the other one stays, and comes sooner', () => {
  const does = { ladle: ['pour', 'windup'], bells: ['peal'] };
  for (const [id, other] of [['ladle', 'bells'], ['bells', 'ladle']]) {
    const rig = meet().aloft(20);
    rig.fx(FX.PART).length = 0;
    rig.hit({ damage: def.partHealth * rig.boss().maxHp * 0.4, parts: PART[id].bit });
    assert.equal(rig.boss().broken, 0, 'not at once');
    rig.smash(id);
    assert.equal(rig.boss().broken, PART[id].bit);
    assert.equal(rig.boss().state, 'stun', 'which does not agree with him');
    assert.deepEqual(rig.fx(FX.PART).map((e) => e.kind).filter((k) => k in PART), [id]);
    rig.run(def.partDaze + 0.5, rig.beside(-130));
    rig.states.length = 0;
    rig.run(25, rig.beside(-130));
    for (const s of does[id]) assert.ok(!rig.states.includes(s), `${id} is gone: ${rig.states.join(' ')}`);
    assert.ok(does[other].some((s) => rig.states.filter((o) => o === s).length >= 3), `${other}: ${rig.states.join(' ')}`);
    rig.boss().maxHp *= 100;
    rig.boss().hp = rig.boss().maxHp * 0.3;
    rig.smash(other);
    assert.equal(rig.boss().broken, PART[id].bit, 'the last of them holds him up');
  }
});

test('hoist: there is nothing to break on him before he is on it', () => {
  const rig = meet();
  rig.idle();
  rig.hit({ damage: rig.boss().maxHp * 0.3, parts: PART.ladle.bit });
  rig.run(1, rig.beside());
  assert.equal(rig.fx(FX.PART).length, 0);
  rig.aloft(5);
  assert.equal(bossIn(rig.view).broken, 0, 'and then both are there');
});

test('hoist: a blast that has both chains in it wears both, and one alone when it is close to that', () => {
  const rig = meet().aloft(20);
  const b = () => rig.boss();
  const worn = () => [...b().worn];
  blastAt(rig.ctx, b().x, b().y - PART.bells.high, 30, 5, {});
  rig.run(0.2, rig.beside());
  assert.ok(worn()[1] > 0 && worn()[0] === 0, `${worn()}`);
  blastAt(rig.ctx, b().x, b().y - 100, 60, 5, {});
  rig.run(0.2, rig.beside());
  assert.ok(worn()[0] > 0);
});

const REACH = BASES.filter((b) => b.slot === 'primary').map((b) => [b.id, b.classId || 'reaver']);
test(`hoist: each of the ${REACH.length} weapons reaches him from the ledge beside him, wherever the bronze is, and by thumb without a drag`, () => {
  const missed = [];
  for (const [id, classId] of REACH) {
    const equipped = { primary: 1 };
    const stats = { ...computeHeroStats({ classId, level: 20, xp: 0, equipped, talents: {} }, { stash: [{ uid: 1, base: id, slot: 'primary', ilvl: 20, rarity: 1, affixes: [] }] }), maxHealth: 1e9 };
    assert.equal(stats.primary.id, BASE_BY_ID[id].id, 'it has it in its hands');
    const rig = meet({ stats }).aloft(1);
    for (const sec of [6, 20, 42]) {
      while (FLOOR - (rig.H.level.flood ? rig.H.level.flood.y0 : FLOOR) < (sec > 40 ? TOP : sec > 10 ? TUNING.bronze.steps[1] : 0)) rig.step(rig.beside());
      rig.run(1, rig.beside(-126));
      const aim = createThumbAim();
      const from = rig.boss().hp;
      let struck = false;
      for (let i = 0; i < 60 * 6 && !struck; i++) {
        const at = aim(rig.view, stats, null, 0);
        rig.step(() => { rig.beside(-126)(); return makeInput({ ...at, fire: stats.primary.mode === 'charge' || stats.primary.path === 'flail' ? i % 90 < 80 : stats.primary.path === 'lance' ? i % 40 < 20 : true, moveX: 0 }); });
        struck = rig.boss().hp < from;
      }
      if (!struck) missed.push(`${id} at ${sec} s`);
      rig.boss().hp = rig.boss().maxHp * 0.33;
    }
  }
  assert.deepEqual(missed, []);
});

test('hoist: whoever has something to run at people with runs at him as well, over the gap and on to the ledge on the other side', () => {
  for (const id of ['curtainpole', 'wheelbarrow']) {
    const stats = { ...computeHeroStats({ classId: 'warden', level: 20, xp: 0, equipped: { primary: 1 }, talents: {} }, { stash: [{ uid: 1, base: id, slot: 'primary', ilvl: 20, rarity: 1, affixes: [] }] }), maxHealth: 1e9 };
    const rig = meet({ stats }).aloft(1);
    rig.run(12, rig.beside());
    let over = 0;
    let side = -1;
    rig.run(20, () => { const now = Math.sign(rig.h.x - 800); if (now !== side && rig.h.onGround) { side = now; over += 1; } return botInput(rig.view, stats); });
    assert.ok(over >= 4, `${id}: ${over} times over`);
    assert.ok(!rig.ctx.totals.hurtBy.bronze, `${id}: and not into it`);
  }
});

test('hoist: when he is beaten the bronze runs off, the floor is there again, and the last bell is where it always hung', () => {
  const rig = meet().aloft();
  rig.horde.hurt(rig.boss().id, 1e9);
  rig.run(0.3, () => { rig.place(575, FLOOR - 480); return null; });
  assert.ok(rig.view.bronze.sets);
  rig.run(5, () => { rig.place(575, FLOOR - 480); return null; });
  assert.equal(rig.view.bronze.y, FLOOR);
  const last = rig.view.spawners.find((s) => s.bell);
  assert.ok(last && !last.dead && last.y === FLOOR - 200);
  rig.place(700, FLOOR);
  rig.run(0.5);
  assert.ok(rig.h.onGround && rig.h.y === FLOOR && rig.fx(FX.HERO_HURT).filter((e) => e.kind === 'bronze').length === 0);
  rig.horde.hurt(last.id, 1e9);
  rig.run(1);
  assert.equal(rig.view.hud.state, MISSION_STATE.COMPLETE);
});

test('hoist: another player takes over the horde: he stays up, what is broken stays broken, and the bronze does not begin again', () => {
  const crew = createCrew({ mission, quiet: true, wire: { delayMs: 150, loss: 0.05 }, heroes: ['h1', 'h2', 'h3'].map((id) => ({ id, stats: tank() })) });
  const boss = () => crew.horde.debug.enemies.find((e) => e.type === ENEMY.BELLFOUNDER);
  const stay = () => { for (const c of crew.clients) Object.assign(c.ctx.hero, { x: 640, y: c.view.bronze ? FLOOR - 480 : FLOOR, vy: 0, vx: 0 }); return null; };
  crew.run(1.5);
  crew.run(2, stay);
  const hurt = (share) => crew.horde.debug.reportFrom('h1', { enemyId: boss().id, damage: (boss().hp - boss().maxHp * share) / (1 - def.toughness) });
  for (const share of [0.6, 0.3]) while (boss().hp > boss().maxHp * share + 1) { hurt(share); crew.run(0.5, stay); }
  crew.run(8, stay);
  assert.ok(crew.horde.debug.bronze);
  crew.horde.debug.reportFrom('h1', { enemyId: boss().id, parts: PART.bells.bit, damage: def.partHealth * boss().maxHp * 1.4 });
  crew.run(1.5, stay);
  assert.equal(boss().broken, PART.bells.bit);
  const { at } = crew.horde.debug.bronze;
  const { y } = boss();
  crew.leave('h1', 'h2');
  crew.run(4, stay);
  assert.equal(boss().broken, PART.bells.bit);
  assert.ok(Math.abs(crew.horde.debug.bronze.at - at) < 0.1);
  assert.ok(boss().y <= y + 5 && Math.abs(boss().x - 800) < 2, 'still up there');
  const { hp } = boss();
  crew.horde.debug.reportFrom('h2', { enemyId: boss().id, damage: 10 });
  assert.ok(boss().hp < hp, 'and not out of anybody\'s reach');
  const states = new Set();
  for (let i = 0; i < 20 * 60; i++) { crew.step(stay); states.add(boss().state); }
  assert.ok(states.has('pour') && !states.has('peal'), [...states].join(' '));
});

test('hoist: before all that, the small bells he hangs have nothing under them but the floor, so that they can come down on him', () => {
  const rig = meet();
  rig.wear(0.6);
  rig.until('muster', 5);
  rig.run(def.musterTime, rig.beside());
  const bells = rig.H.traps.filter((p) => p.kind === 'muster');
  assert.equal(bells.length, def.musters[1]);
  for (const p of bells) for (const l of tower.platforms.filter((o) => o.y < FLOOR && o.y > p.y)) assert.ok(p.x + p.w / 2 < l.x || p.x - p.w / 2 > l.x + l.w, `the one at ${p.x} is over the ledge at ${l.x}`);
});
