// Rules every mission's data keeps, whatever its layout. barrowfields-1 has more of its own in sim-mission.test.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BLESSING, ENEMY, LIGHT } from '../src/shared/contracts.js';
import { TUNING } from '../src/data/tuning.js';
import { ENEMIES, FACTIONS } from '../src/data/enemies.js';
import { MISSIONS, MISSION_ORDER, REALMS } from '../src/data/missions/index.js';

const all = MISSION_ORDER.map((id) => MISSIONS[id]);
const marches = all.filter((m) => m.type === 'march');

test('realms: each has five missions in a row: three Marches, a Vigil and the Belfry, against a faction of its own', () => {
  assert.deepEqual(all.map((m) => m.realm), REALMS.flatMap((r) => Array(5).fill(r.id)));
  for (const { id, name } of REALMS) {
    const its = all.filter((m) => m.realm === id);
    assert.deepEqual(its.map((m) => m.type), ['march', 'march', 'march', 'vigil', 'belfry'], id);
    assert.equal(new Set(its.map((m) => m.faction)).size, 1, id);
    assert.ok(FACTIONS[its[0].faction] && name.length > 3);
  }
  assert.equal(new Set(all.map((m) => m.faction)).size, REALMS.length);
});

test('realms: Deepwarren is played at levels 8 to 15, has more thieves than the Barrowfields, and rock over every gallery', () => {
  const [above, below, works] = REALMS.map((r) => all.filter((m) => m.realm === r.id));
  for (const m of below) assert.ok(m.level > 8 && m.level <= 15, `${m.id}: ${m.level}`);
  const thieves = (ms) => { const mixes = ms.flatMap((m) => m.zones).map((z) => z.mix); return mixes.reduce((n, mix) => n + (mix.thief || 0), 0) / mixes.length; };
  assert.ok(thieves(below) > 1.8 * thieves(above), `${thieves(below)} and ${thieves(above)}`);
  const head = TUNING.hero.h;
  for (const m of below) {
    const seen = 514; // px over the ground that a hero on it can see (shared/view.js)
    assert.ok(m.roof <= seen - 24, `${m.id}: whoever hangs from the roof is on the screen`);
    for (const p of m.platforms.filter((q) => !q.hangs)) {
      const floor = m.type === 'belfry' ? Math.min(...m.zones.map((z) => z.floor).filter((f) => f >= p.y)) : m.groundY;
      assert.ok(floor - p.y + head < m.roof && floor - p.y + ENEMIES.brute.h * 1.2 < m.roof, `${m.id}: there is room to stand on ${p.x},${p.y}`);
    }
  }
  for (const m of [...above, ...works]) assert.equal(m.roof, undefined);
});

test('realms: the Foundry is played at levels 16 to 22, and nobody in it steals more than the dead do', () => {
  const [above, , works] = REALMS.map((r) => all.filter((m) => m.realm === r.id));
  for (const m of works) assert.ok(m.level > 15 && m.level <= 22, `${m.id}: ${m.level}`);
  const most = (ms) => Math.max(...ms.flatMap((m) => m.zones).map((z) => z.mix.thief || 0));
  assert.ok(most(works) <= most(above) + 1);
});

test('missions: every mission has a name, an intro, rising star scores and an hour the renderer knows', () => {
  assert.equal(new Set(all.map((m) => m.name)).size, all.length, 'no two share a name');
  for (const m of all) {
    assert.equal(MISSIONS[m.id], m);
    assert.ok(m.name.length > 3 && m.intro.length > 20 && m.intro.length < 220, `${m.id}: a name and one or two sentences`);
    assert.ok(m.stars.length === 3 && m.stars[0] > 0 && m.stars[0] < m.stars[1] && m.stars[1] < m.stars[2], `${m.id}: ${m.stars}`);
    assert.ok(Object.values(LIGHT).includes(m.decor.light), `${m.id}: ${m.decor.light}`);
  }
  for (let i = 1; i < all.length; i++) assert.ok(all[i].level > all[i - 1].level, 'each is a higher level than the last');
  assert.equal(new Set(all.map((m) => m.decor.seed)).size, all.length, 'and each has scenery of its own');
});

test('missions: mixes are mostly rushers: the rest are for picking out of the crowd', () => {
  for (const m of all) {
    for (const z of m.zones.flatMap((zone) => [zone, ...(zone.phases || [])]).filter((part) => part.mix)) {
      const total = Object.values(z.mix).reduce((a, b) => a + b, 0);
      for (const type of Object.keys(z.mix)) assert.ok(Object.values(ENEMY).includes(type) && type !== ENEMY.PILE, `${m.id}: ${type}`);
      assert.ok(z.mix.rusher / total >= 0.5, `${m.id}: ${z.mix.rusher} of ${total}`);
    }
  }
});

test('missions: no two encounters in a row open the same way, and every champion has a name', () => {
  for (const m of all) {
    const locks = m.zones.map((z) => z.lock);
    for (let i = 1; i < locks.length; i++) assert.notEqual(locks[i].type, locks[i - 1].type, `${m.id}, encounter ${i + 1}`);
    for (const lock of locks) if (lock.type === 'slay') assert.ok(lock.name.length > 3, m.id);
  }
});

test('marches: three to five gated encounters, left to right without gaps, with everything inside the level', () => {
  assert.ok(marches.length >= 3);
  for (const m of marches) {
    assert.ok(m.zones.length >= 3 && m.zones.length <= 5, `${m.id}: ${m.zones.length} encounters`);
    assert.equal(m.zones[0].x0, 0);
    for (let i = 1; i < m.zones.length; i++) assert.equal(m.zones[i].x0, m.zones[i - 1].x1, 'each zone starts at the gate before it');
    const lastGate = m.zones[m.zones.length - 1].x1;
    assert.ok(m.end.x > lastGate && m.end.x < m.width, `${m.id}: the end lies past the last gate`);
    for (const p of m.platforms.filter((q) => !q.hangs)) {
      const at = `${m.id}: platform at ${p.x},${p.y}`;
      assert.ok(p.x >= 0 && p.x + p.w <= lastGate && p.w > 0 && p.h > 0, `${at} is inside the level`);
      assert.ok(p.y < m.groundY && p.y >= m.groundY - 360, `${at} is above the ground and clear of the HUD`);
      if (!p.oneWay && !p.earth) assert.ok(p.h <= (FACTIONS[m.faction].climbs ? 230 : 130), `${at} is low enough for the horde to climb`);
      for (const z of m.zones) assert.ok(!(p.x < z.x1 + 30 && p.x + p.w > z.x1 - 30), `${at} is not built across a gate`);
    }
    for (const z of m.zones) {
      assert.ok(m.platforms.filter((p) => p.x >= z.x0 && p.x < z.x1).length >= 4, `${m.id}: every zone has platforms`);
      for (const s of z.spawners) {
        const at = `${m.id}: grave at ${s.x},${s.y}`;
        assert.ok(s.x > z.x0 + 100 && s.x < z.x1 - 100, `${at} is inside its zone`);
        const top = m.platforms.filter((p) => !p.oneWay && !p.hangs && s.x + 42 > p.x && s.x - 42 < p.x + p.w).reduce((y, p) => Math.min(y, p.y), m.groundY);
        const rests = s.y === top || m.platforms.some((p) => p.y === s.y && s.x - 42 >= p.x && s.x + 42 <= p.x + p.w);
        assert.ok(rests, `${at} rests on something, and is not walled in`);
      }
    }
  }
});

test('the Vigils: one arena between two walls, six to eight minutes of it, more graves as the night goes on, and no bell to walk to', () => {
  for (const m of all.filter((v) => v.type === 'vigil')) vigil(m);
});
function vigil(m) {
  assert.equal(m.end, undefined);
  assert.equal(m.zones.length, 1);
  const [z] = m.zones;
  assert.equal(z.lock.type, 'holdout');
  assert.ok(z.lock.seconds >= 6 * 60 && z.lock.seconds <= 8 * 60, `${z.lock.seconds} s`);
  assert.ok(m.start.x > z.x0 + 1000 && m.start.x < z.x1 - 1000, 'it starts in the middle');
  const starts = z.phases.map((p) => p.from);
  assert.deepEqual(starts, [...starts].sort((a, b) => a - b));
  assert.ok(starts[0] > 0 && starts.at(-1) < z.lock.seconds);
  assert.ok(z.phases.every((p, i) => p.tollSize > (i ? z.phases[i - 1] : z).tollSize), 'every watch rings in more of them');
  for (let n = 0; n <= z.phases.length; n++) assert.ok(z.spawners.some((s) => (s.phase || 0) === n), `watch ${n + 1} opens a grave`);
}

test('the Belfries: five floors one above the other, hatches between them, the realm\'s boss at the top and the bell after him', () => {
  belfry(MISSIONS['barrowfields-5'], ENEMY.SEXTON);
  belfry(MISSIONS['deepwarren-5'], ENEMY.PITBOSS);
  belfry(MISSIONS['foundry-5'], ENEMY.ESCAPEMENT);
});
function belfry(m, keeper) {
  assert.equal(m.needsStars, 8);
  assert.equal(m.end, undefined);
  assert.equal(new Set(m.zones.map((z) => z.floor)).size, 5);
  m.zones.forEach((z, i) => {
    const next = m.zones[i + 1];
    if (next) assert.equal(z.hatch, next.floor === z.floor ? undefined : next.floor, `the hatch over encounter ${i + 1} is the floor of the next`);
    if (i) assert.ok(m.platforms.some((p) => p.oneWay && p.x === 0 && p.w === m.width && p.y === z.floor), 'every floor runs from wall to wall');
    for (const s of z.spawners.filter((g) => !g.bell)) assert.ok(s.y === z.floor || m.platforms.some((p) => p.y === s.y && s.x - 42 >= p.x && s.x + 42 <= p.x + p.w), `the grave at ${s.x},${s.y} rests on something`);
  });
  const boss = m.zones.at(-2);
  assert.equal(boss.lock.enemy, keeper);
  assert.equal(boss.phases.length, 2, 'three phases, the first being the zone as it stands');
  for (const n of [1, 2]) assert.ok(boss.spawners.some((s) => s.phase === n), `graves join in phase ${n + 1}`);
  assert.equal(m.zones.at(-1).lock.type, 'bell');
  assert.equal(m.zones.at(-1).spawners.filter((s) => s.bell).length, 1);
}

test('missions: every one has a shrine and, where elites can bring a key, a chest; all of them on something, in the open and out of each other\'s reach', () => {
  for (const m of all) {
    const { chests = [], shrines = [] } = m;
    assert.ok(shrines.length >= 1, m.id);
    assert.equal(chests.length > 0, m.zones.length > TUNING.elite.fromZone, `${m.id}: elites come from encounter ${TUNING.elite.fromZone + 1} on`);
    for (const s of shrines) assert.ok(s.gives === undefined || Object.values(BLESSING).includes(s.gives), `${m.id}: ${s.gives}`);
    const things = [...chests, ...shrines];
    for (const t of things) {
      const at = `${m.id}: the one at ${t.x},${t.y}`;
      assert.ok(m.platforms.some((p) => p.y === t.y && t.x - 40 >= p.x && t.x + 40 <= p.x + p.w), `${at} stands on something`);
      for (const p of m.platforms) assert.ok(p.oneWay || p.y >= t.y || p.y + p.h <= t.y - 90 || t.x + 40 <= p.x || t.x - 40 >= p.x + p.w, `${at} is not inside a wall`);
      const zone = m.zones.findIndex((z) => (z.floor === undefined ? t.x > z.x0 + 60 && t.x < z.x1 - 60 : t.y <= z.floor && t.y > (z.hatch ?? z.floor - 480)));
      assert.ok(zone >= 0, `${at} is in an encounter`);
      if (chests.includes(t)) assert.ok(zone > TUNING.elite.fromZone, `${at} comes after somebody could have had a key`);
      for (const o of [...things, ...m.zones.flatMap((z) => z.spawners)]) if (o !== t) assert.ok(Math.abs(o.x - t.x) > 2 * TUNING.use.x || Math.abs(o.y - t.y) > TUNING.use.y, `${at} has room round it`);
    }
  }
});

test('missions: the newer kinds of trouble come after the first mission has taught the older ones, and a few at a time', () => {
  const [first, ...rest] = all;
  const mixes = (m) => m.zones.flatMap((z) => [z, ...(z.phases || [])]).map((z) => z.mix).filter(Boolean);
  assert.ok(mixes(first).every((mix) => !mix.support), 'nobody looks after them in the first');
  assert.ok(!first.zones[0].mix.thief, 'and its first encounter is as it was');
  assert.ok(first.shrines.every((s) => s.gives), 'its shrines give the same every time');
  for (const m of rest) assert.ok(mixes(m).some((mix) => mix.support > 0) && mixes(m).some((mix) => mix.thief > 0), m.id);
  for (const m of all) for (const mix of mixes(m)) assert.ok((mix.support || 0) <= 4 && (mix.thief || 0) <= (m.faction === 'warren' ? 6 : 3), m.id);
});

test('missions: every ledge can be reached by a hero who jumps once at a time', () => {
  const JUMP = 150; // px: a level-1 hero clears 161
  const ACROSS = 190;
  for (const m of all) {
    const reached = new Set();
    const surfaces = [{ x: 0, y: m.groundY, w: m.width }, ...m.platforms];
    let grew = true;
    reached.add(surfaces[0]);
    while (grew) {
      grew = false;
      for (const to of surfaces) {
        if (reached.has(to)) continue;
        for (const from of reached) {
          const gap = Math.max(0, to.x - (from.x + from.w), from.x - (to.x + to.w));
          const walked = (m.ramps || []).some((r) => [[r.x, r.y0, r.x + r.w, r.y1], [r.x + r.w, r.y1, r.x, r.y0]].some(([ax, ay, bx, by]) => ay === from.y && ax >= from.x && ax <= from.x + from.w && by === to.y && bx >= to.x && bx <= to.x + to.w));
          if (walked || (from.y - to.y <= JUMP && gap <= ACROSS)) { reached.add(to); grew = true; break; }
        }
      }
    }
    for (const p of m.platforms) assert.ok(p.hangs || reached.has(p), `${m.id}: nobody can get up to ${p.x},${p.y}`);
  }
});
