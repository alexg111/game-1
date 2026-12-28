// No realm is another one repainted: each has ground of its own, enemies of its own, and a shape that can be told from the numbers.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ENEMY } from '../src/shared/contracts.js';
import { ceilingOver, floorUnder, isTower } from '../src/shared/view.js';
import { TUNING } from '../src/data/tuning.js';
import { MISSIONS, MISSION_ORDER, REALMS } from '../src/data/missions/index.js';

const all = MISSION_ORDER.map((id) => MISSIONS[id]);
const of = (realm) => all.filter((m) => m.realm === realm);
const marches = (realm) => of(realm).filter((m) => m.type === 'march');
const mixes = (m) => m.zones.flatMap((z) => [z, ...(z.phases || [])]).map((z) => z.mix).filter(Boolean);
const OWN = { barrowfields: [ENEMY.HOUND, ENEMY.GHOST], deepwarren: [ENEMY.MOLE, ENEMY.COAT], foundry: [ENEMY.TROLLEY, ENEMY.MUSICBOX], siege: [ENEMY.BALLOON, ENEMY.BALLISTA] };
const GROUND = { barrowfields: ['plots'], deepwarren: ['rails'], foundry: ['belts', 'presses'], siege: ['slings'] };
const floorOf = (m, y) => (isTower(m) ? floorUnder(m, y) : m.groundY);
const on = (m, x, y, half) => (y === floorOf(m, y) || m.platforms.some((p) => p.y === y && !p.hangs && x - half >= p.x && x + half <= p.x + p.w))
  && !m.platforms.some((p) => !p.oneWay && p.y < y && p.y + p.h > y - 60 && x + half > p.x && x - half < p.x + p.w)
  && !m.ramps.some((r) => !r.oneWay && x + half > r.x && x - half < r.x + r.w && Math.min(r.y0, r.y1) < y);
const things = (m) => [...m.zones.flatMap((z) => z.spawners), ...(m.shrines || []), ...(m.chests || [])];
const zoneOf = (m, x, y) => m.zones.findIndex((z) => (z.floor === undefined ? x >= z.x0 && x < z.x1 : y <= z.floor && y > (z.hatch ?? z.floor - 480)));

test('variety: every mission has its realm\'s ground in it, and nobody else\'s', () => {
  for (const { id: realm } of REALMS) {
    for (const m of of(realm)) {
      for (const [whose, kinds] of Object.entries(GROUND)) for (const kind of kinds) assert.equal((m[kind] || []).length > 0, whose === realm, `${m.id}: ${kind}`);
      assert.equal(m.platforms.some((p) => p.hangs), realm === 'deepwarren' && m.type !== 'belfry', `${m.id}: rock hanging down`);
      assert.equal(m.zones.some((z) => z.dark), realm === 'deepwarren', `${m.id}: dark`);
      assert.equal(m.zones.some((z) => z.barrage), realm === 'siege' && m.type !== 'belfry', `${m.id}: bombardment`);
    }
  }
});

test('variety: every mission has both of its faction\'s own kinds in it, and nobody else\'s, and they are never the most of it', () => {
  for (const { id: realm } of REALMS) {
    for (const m of of(realm)) {
      for (const [whose, kinds] of Object.entries(OWN)) for (const kind of kinds) assert.equal(mixes(m).some((mix) => mix[kind] > 0), whose === realm, `${m.id}: ${kind}`);
      for (const mix of mixes(m)) {
        const total = Object.values(mix).reduce((a, b) => a + b, 0);
        assert.ok(OWN[realm].reduce((n, kind) => n + (mix[kind] || 0), 0) / total <= 0.25, m.id);
      }
    }
  }
});

test('variety: what the shared kinds are to one realm they are not to the next', () => {
  const share = (realm, kind) => { const list = of(realm).flatMap(mixes); return list.reduce((n, mix) => n + (mix[kind] || 0) / Object.values(mix).reduce((a, b) => a + b, 0), 0) / list.length; };
  const most = (kind) => Object.keys(OWN).sort((a, b) => share(b, kind) - share(a, kind))[0];
  assert.deepEqual([ENEMY.THIEF, ENEMY.BURSTER, ENEMY.BRUTE, ENEMY.SHOOTER, ENEMY.FLYER].map(most), ['deepwarren', 'deepwarren', 'foundry', 'siege', 'barrowfields']);
});

test('variety: hills are what the Barrowfields are made of, galleries Deepwarren, long decks the Foundry, and earthworks the siege', () => {
  const earth = (m) => [...m.platforms.filter((p) => p.earth), ...m.ramps.filter((r) => !r.oneWay)].reduce((n, p) => n + p.w, 0) / m.width;
  const ledges = (realm) => marches(realm).flatMap((m) => m.platforms.filter((p) => p.oneWay));
  const mean = (realm) => ledges(realm).reduce((n, p) => n + p.w, 0) / ledges(realm).length;
  for (const m of marches('barrowfields').slice(1)) assert.ok(earth(m) > 0.4, `${m.id}: ${earth(m)}`);
  for (const m of marches('siege')) assert.ok(earth(m) > 0.4, `${m.id}: ${earth(m)}`);
  for (const realm of ['deepwarren', 'foundry']) for (const m of marches(realm)) assert.equal(earth(m), 0, m.id);
  const level = (realm) => { const tops = marches(realm).flatMap((m) => m.platforms.filter((p) => p.earth)); return tops.reduce((n, p) => n + p.w, 0) / tops.length; };
  assert.ok(level('siege') > 1.3 * level('barrowfields'), `a rampart is long and flat, a barrow is not: ${level('siege')} and ${level('barrowfields')}`);
  assert.ok(mean('foundry') > 1.5 * mean('barrowfields') && mean('foundry') > 1.5 * mean('siege'), `${mean('foundry')}, ${mean('barrowfields')}, ${mean('siege')}`);
  for (const m of marches('deepwarren')) {
    const low = m.platforms.filter((p) => p.hangs).reduce((n, p) => n + p.w, 0) / m.width;
    assert.ok(low > 0.12 && low < 0.5, `${m.id}: ${low} of it is low`);
    assert.ok(m.platforms.some((p) => !p.oneWay && !p.hangs && m.groundY - p.y > 150) || m.id !== 'deepwarren-1', `${m.id}: a wall to climb`);
  }
});

test('plots: on something level, one encounter each, clear of whatever stands about', () => {
  for (const m of of('barrowfields')) {
    for (const p of m.plots) {
      const at = `${m.id}: the plot at ${p.x},${p.y}`;
      assert.ok(p.w >= 90 && p.w <= 460 && on(m, p.x + p.w / 2, p.y, p.w / 2), `${at} lies level`);
      assert.ok(zoneOf(m, p.x, p.y) === zoneOf(m, p.x + p.w, p.y) && zoneOf(m, p.x, p.y) >= 0, `${at} is in one encounter`);
      for (const t of things(m)) assert.ok(t.y !== p.y || t.x + 40 <= p.x || t.x - 40 >= p.x + p.w, `${at} is clear of the thing at ${t.x}`);
    }
  }
});

test('rails: level, within one encounter, nothing standing in the way, somewhere to get up out of it, and time to', () => {
  const { w, h, warn, speed } = TUNING.cart;
  for (const m of of('deepwarren')) {
    for (const r of m.rails) {
      const at = `${m.id}: the rail at ${r.x0}`;
      assert.ok(r.x1 - r.x0 > 500 && r.every > warn + (r.x1 - r.x0) / speed + 1.5, `${at} is empty for a while between two carts`);
      assert.ok(r.y === floorOf(m, r.y) && zoneOf(m, r.x0, r.y) === zoneOf(m, r.x1, r.y), at);
      assert.ok(!m.platforms.some((p) => !p.oneWay && r.x0 - w / 2 < p.x + p.w && r.x1 + w / 2 > p.x && p.y < r.y && p.y + p.h > r.y - h - 20), `${at} runs into nothing`);
      for (const t of [...things(m), ...m.barrels, ...(m.beds || [])]) assert.ok(t.y !== r.y || t.x < r.x0 - w || t.x > r.x1 + w, `${at} is clear of the thing at ${t.x}`);
      for (let x = r.x0 + 100; x < r.x1 - 100; x += 50) assert.ok(m.platforms.some((p) => p.oneWay && r.y - p.y === 120 && x > p.x - 420 && x < p.x + p.w + 420), `${at}: a ledge near ${x}`);
    }
  }
});

test('hanging rock: room to jump under it, and over any ledge under it', () => {
  for (const m of of('deepwarren')) {
    for (const p of m.platforms.filter((q) => q.hangs)) {
      const at = `${m.id}: the rock at ${p.x}`;
      const under = p.y + p.h;
      assert.ok(!p.oneWay && p.y === m.groundY - m.roof, `${at} comes down from the roof`);
      assert.ok(m.groundY - under >= 230 && m.groundY - under <= 330, `${at}: ${m.groundY - under} px of room`);
      for (const q of m.platforms) if (q !== p && !q.hangs && q.x < p.x + p.w && q.x + q.w > p.x) assert.ok(q.y - under >= 110, `${at}: room on the ledge at ${q.x}`);
      for (const s of m.zones.flatMap((z) => z.spawners)) assert.ok(s.x + 42 < p.x || s.x - 42 > p.x + p.w || s.y - under >= 110, `${at}: room for the one at ${s.x}`);
      assert.equal(ceilingOver(m, p.x + p.w / 2, m.groundY), under);
      for (const z of m.zones) assert.ok(!(p.x < z.x1 + 30 && p.x + p.w > z.x1 - 30), `${at} is not across a gate`);
    }
  }
});

test('belts: on the top of something, no faster than anybody walks, and nothing stands on one', () => {
  for (const m of of('foundry')) {
    for (const b of m.belts) {
      const at = `${m.id}: the belt at ${b.x},${b.y}`;
      assert.ok(m.platforms.some((p) => p.y === b.y && b.x >= p.x && b.x + b.w <= p.x + p.w) && b.w >= 240, `${at} is on something`);
      assert.ok(Math.abs(b.v) >= 60 && Math.abs(b.v) <= 150, `${at}: ${b.v}`);
      for (const t of things(m)) assert.ok(t.y !== b.y || t.x + 40 <= b.x || t.x - 40 >= b.x + b.w, `${at} is clear of the thing at ${t.x}`);
    }
  }
});

test('presses: over something level with nothing in between, clear of whatever stands about, and up for longer than they are down', () => {
  const { w, warn, rest, rise } = TUNING.press;
  for (const m of of('foundry')) {
    for (const p of m.presses) {
      const at = `${m.id}: the press at ${p.x},${p.y}`;
      assert.ok(on(m, p.x, p.y, w / 2), `${at} comes down on something level`);
      assert.ok(!m.platforms.some((q) => q.y < p.y && p.y - q.y < (isTower(m) ? 480 : 600) && q.x < p.x + w / 2 && q.x + q.w > p.x - w / 2), `${at}: nothing over it`);
      assert.ok(p.every >= 1.4 * (warn + rest + rise) && p.at > 0, `${at}: every ${p.every} s`);
      for (const t of [...things(m), ...m.barrels, ...(m.beds || [])]) assert.ok(t.y !== p.y || Math.abs(t.x - p.x) >= w / 2 + 40, `${at} is clear of the thing at ${t.x}`);
      for (const z of m.zones) assert.ok(isTower(m) || Math.abs(p.x - z.x1) > w / 2 + 40, `${at} is clear of the gate`);
      assert.ok(isTower(m) || Math.abs(p.x - m.start.x) > 300 || p.at >= 8, `${at} is not what a mission starts with`);
    }
  }
});

test('slings: on something level, and they throw nobody at a wall, a gate or out of the encounter', () => {
  const FLIGHT = 690; // px, as test/sim-realms.test.js has it
  for (const m of of('siege')) {
    for (const s of m.slings) {
      const at = `${m.id}: the sling at ${s.x},${s.y}`;
      assert.ok(Math.abs(s.dir) === 1 && on(m, s.x, s.y, 50), `${at} stands on something`);
      const zone = m.zones[zoneOf(m, s.x, s.y)];
      const to = s.x + s.dir * FLIGHT;
      assert.ok(to > zone.x0 + 40 && to < zone.x1 - 40, `${at} throws as far as ${to}`);
      for (const t of [...things(m), ...m.barrels, ...(m.beds || [])]) assert.ok(t.y !== s.y || Math.abs(t.x - s.x) > 90, `${at} is clear of the thing at ${t.x}`);
      assert.ok(!m.platforms.some((p) => !p.oneWay && p.y < s.y - 20 && p.y + p.h > s.y - 260 && Math.min(s.x, to) < p.x + p.w && Math.max(s.x, to) > p.x && Math.abs((s.dir > 0 ? p.x : p.x + p.w) - s.x) < 120), `${at} has a clear way out`);
    }
  }
});

test('bombardment: there is cover from it in every encounter that has one', () => {
  for (const m of of('siege')) {
    for (const z of m.zones.filter((v) => v.barrage)) {
      assert.ok(z.barrage.every >= 5 && z.barrage.count >= 3 && z.barrage.count <= 6, m.id);
      const cover = m.platforms.filter((p) => p.oneWay && p.x >= z.x0 && p.x < z.x1).reduce((n, p) => n + p.w, 0) / (z.x1 - z.x0);
      assert.ok(cover > 0.2, `${m.id}: ${cover}`);
    }
  }
});

