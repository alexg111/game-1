// Rules for what the ground of a mission is made of and what stands about on it: ramps, barrels, hanging loads and beds.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TUNING } from '../src/data/tuning.js';
import { MISSIONS, MISSION_ORDER } from '../src/data/missions/index.js';
import { floorUnder, isTower } from '../src/shared/view.js';
import { heightOn } from '../src/sim/level.js';

const all = MISSION_ORDER.map((id) => MISSIONS[id]).filter((m) => m.ramps); // a mission that has none is not bound to have any
const floorOf = (m, y) => (isTower(m) ? floorUnder(m, y) : m.groundY);
/** What there is to stand on at (x, y), `half` px to either side: the ground, a floor, or the top of a platform. */
const rests = (m, x, y, half) => (y === floorOf(m, y) || m.platforms.some((p) => p.y === y && x - half >= p.x && x + half <= p.x + p.w))
  && !m.platforms.some((p) => !p.oneWay && p.y < y && p.y + p.h >= y && x + half > p.x && x - half < p.x + p.w)
  && !m.ramps.some((r) => !r.oneWay && x + half > r.x && x - half < r.x + r.w && Math.max(r.y0, r.y1) >= y - 1);
const zoneOf = (m, x, y) => m.zones.findIndex((z) => (z.floor === undefined ? x >= z.x0 && x < z.x1 : y <= z.floor && y > (z.hatch ?? z.floor - 480)));

test('ground: both realms have it, and every encounter of a March has a slope in it and something to set off', () => {
  assert.ok(all.length >= 10, `${all.length} missions`);
  for (const m of all.filter((v) => v.type === 'march')) {
    m.zones.forEach((z, i) => {
      const here = (x) => x >= z.x0 && x < z.x1;
      assert.ok(m.ramps.some((r) => here(r.x)), `${m.id}, encounter ${i + 1}: a ramp`);
      assert.ok([...(m.barrels || []), ...(m.loads || [])].some((t) => here(t.x)), `${m.id}, encounter ${i + 1}: a barrel or a load`);
    });
  }
  for (const m of all) assert.ok(m.ramps.length >= 4 && m.barrels.length >= 2, m.id);
});

test('ground: a ramp is no steeper than anybody can walk, crosses no gate, and leads from something to something', () => {
  for (const m of all) {
    for (const r of m.ramps) {
      const at = `${m.id}: the ramp at ${r.x}`;
      assert.ok(r.w > 0 && Math.abs(r.y1 - r.y0) / r.w <= 0.6 + 1e-9 && r.y0 !== r.y1, `${at}: ${Math.abs(r.y1 - r.y0) / r.w}`);
      if (!isTower(m)) for (const z of m.zones) assert.ok(!(r.x < z.x1 + 30 && r.x + r.w > z.x1 - 30), `${at} is not built across a gate`);
      assert.ok(r.x >= 0 && r.x + r.w <= m.width, `${at} is inside`);
      for (const [x, y] of [[r.x, r.y0], [r.x + r.w, r.y1]]) {
        const base = floorOf(m, Math.max(r.y0, r.y1));
        const onto = m.platforms.some((p) => p.y === y && x >= p.x && x <= p.x + p.w && (r.oneWay || (!p.oneWay && p.y + p.h >= base)));
        const next = m.ramps.some((o) => o !== r && o.oneWay === r.oneWay && ((o.x === x && o.y0 === y) || (o.x + o.w === x && o.y1 === y)));
        assert.ok(y === base || onto || next, `${at}: its end at ${x},${y} meets something${r.oneWay ? '' : ' solid'}`);
      }
      if (r.oneWay) continue;
      for (const s of m.zones.flatMap((z) => z.spawners)) assert.ok(s.y < Math.min(r.y0, r.y1) || s.x + 42 <= r.x || s.x - 42 >= r.x + r.w, `${at}: the grave at ${s.x} is not buried in it`);
    }
  }
});

test('ground: earth has a way up for whoever only walks, or is low enough to jump', () => {
  for (const m of all) {
    for (const p of m.platforms.filter((q) => q.earth)) {
      const up = (x) => m.ramps.some((r) => !r.oneWay && ((r.x === x && r.y0 === p.y) || (r.x + r.w === x && r.y1 === p.y)));
      assert.ok((up(p.x) && up(p.x + p.w)) || m.groundY - p.y <= 130, `${m.id}: the hill at ${p.x}`);
    }
  }
});

test('ground: barrels stand on something level, in an encounter and clear of its gates', () => {
  const half = TUNING.traps.barrel.w / 2;
  for (const m of all) {
    for (const b of m.barrels) {
      const at = `${m.id}: the barrel at ${b.x},${b.y}`;
      assert.ok(rests(m, b.x, b.y, half), `${at} stands on something`);
      assert.ok(zoneOf(m, b.x, b.y) >= 0, `${at} is in an encounter`);
      if (!isTower(m)) for (const z of m.zones) assert.ok(Math.abs(b.x - z.x1) > 60, `${at} is clear of the gate`);
      for (const s of m.zones.flatMap((z) => z.spawners)) assert.ok(s.y !== b.y || Math.abs(s.x - b.x) > 42 + half, `${at} is not in the grave at ${s.x}`);
      for (const t of [...(m.chests || []), ...(m.shrines || [])]) assert.ok(t.y !== b.y || Math.abs(t.x - b.x) > 60, `${at} is not in front of anything`);
    }
  }
});

test('ground: a load has nothing under it but the ground, somewhere to hang from, and room to hang', () => {
  const { w } = TUNING.traps.load;
  for (const m of all) {
    for (const l of m.loads || []) {
      const at = `${m.id}: the load at ${l.x}`;
      assert.ok(!isTower(m), `${at}: a tower has no room for one`);
      assert.ok(m.groundY - l.y >= 200 && m.groundY - l.y <= 300, `${at} hangs ${m.groundY - l.y} up`);
      assert.ok(!m.platforms.some((p) => p.oneWay && l.x + w / 2 > p.x && l.x - w / 2 < p.x + p.w), `${at} does not come down on a ledge`);
      if (m.roof) assert.ok(m.groundY - l.y + 104 < m.roof, `${at} is under the roof`);
      for (const z of m.zones) assert.ok(Math.abs(l.x - z.x1) > 30 + w / 2, `${at} is clear of the gate`);
    }
  }
});

test('ground: a bed stands level, and has nothing solid over it for as high as it throws', () => {
  for (const m of all) {
    for (const b of m.beds || []) {
      const at = `${m.id}: the bed at ${b.x}`;
      assert.ok(rests(m, b.x, b.y, 52), `${at} stands on something`);
      assert.ok(!m.platforms.some((p) => !p.oneWay && p.y < b.y && b.x + 52 > p.x && b.x - 52 < p.x + p.w), `${at} is not under anything solid`);
      for (const o of [...m.barrels, ...(m.shrines || []), ...(m.chests || [])]) assert.ok(o.y !== b.y || Math.abs(o.x - b.x) > 80, `${at} has room round it: ${o.x}`);
      for (const s of m.zones.flatMap((z) => z.spawners)) assert.ok(s.y !== b.y || Math.abs(s.x - b.x) > 92, `${at} is not in the grave at ${s.x}`);
    }
  }
});

test('ground: a shrine or a chest is not buried in a hill', () => {
  for (const m of all) for (const t of [...(m.chests || []), ...(m.shrines || [])]) for (const r of m.ramps) if (!r.oneWay) assert.ok(t.x + 40 <= r.x || t.x - 40 >= r.x + r.w || t.y < heightOn(r, t.x) - 60, `${m.id}: ${t.x}`);
});
