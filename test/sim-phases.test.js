// Encounters that change as they go on (a zone's `phases`), graves that open part way through, and a mission with no
// bell to walk to: a Vigil is over when its night is.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BEAT, ENEMY, FX, MISSION_STATE } from '../src/shared/contracts.js';
import { SPAWNER } from '../src/data/enemies.js';
import { createRig, flatMission } from '../src/sim/testkit.js';
import { testHeroStats } from '../src/sim/session.js';

const GROUND = 600;
const tank = () => ({ ...testHeroStats('fletcher'), maxHealth: 1e9 });
const night = (over = {}, more = {}) => flatMission({
  width: 2700,
  zones: [{
    x0: 0, x1: 2600, spawners: [{ x: 500, y: GROUND }, { x: 2100, y: GROUND, phase: 1 }], mix: { rusher: 1 }, tollSize: 4,
    lock: { type: 'holdout', seconds: 30 },
    phases: [{ from: 10, mix: { shooter: 1 }, tollSize: 7 }, { from: 20, mix: { flyer: 1 }, build: 3, breather: 2 }],
    ...over,
  }],
  start: { x: 1300 },
  end: undefined,
  ...more,
});

test('phases: a holdout changes what arrives, how much of it and how fast, at the seconds it says', () => {
  const rig = createRig({ mission: night({ spawners: [] }), stats: tank(), quiet: false });
  const kinds = [new Set(), new Set(), new Set()];
  const seen = new Set();
  const tolls = [];
  rig.run(29.5, () => {
    const t = 30 - rig.H.zones[0].timeLeft;
    if (rig.view) for (const e of rig.H.enemies) if (e.type !== ENEMY.PILE && !seen.has(e.id)) { seen.add(e.id); kinds[t < 10 ? 0 : t < 20 ? 1 : 2].add(e.type); }
    for (const e of rig.H.enemies) if (e.type !== ENEMY.PILE) rig.horde.hurt(e.id, 1e9);
    const d = rig.H.director;
    if (d.beat === BEAT.TOLL && d.beatT < 0.02) tolls.push([Math.round(t), d.waveSize]);
    return null;
  });
  assert.deepEqual(kinds.map((k) => [...k]), [['rusher'], ['shooter'], ['flyer']]);
  assert.equal(tolls[0][1], 4);
  assert.ok(tolls.filter(([t]) => t > 10 && t < 20).every(([, n]) => n === 7) && tolls.some(([t]) => t > 10 && t < 20), JSON.stringify(tolls));
  assert.ok(tolls.filter(([t]) => t > 20).length >= 1, 'the last phase is quicker, so there is time for another Toll');
});

test('phases: a grave with a phase is not there until its phase begins, and then comes with a guard', () => {
  const rig = createRig({ mission: night(), stats: tank(), quiet: false });
  rig.run(9);
  assert.equal(rig.view.spawners.length, 1);
  assert.equal(rig.view.hud.objective.spawnersTotal, 1);
  rig.run(2);
  assert.equal(rig.view.spawners.length, 2);
  const late = rig.view.spawners[1];
  assert.deepEqual([late.x, late.y, late.dead, late.hp], [2100, GROUND, false, 1]);
  assert.ok(rig.H.enemies.some((e) => e.from === 'garrison' && e.spawnerId === late.id), `${SPAWNER.garrison} come up with it`);
  assert.equal(rig.fx(FX.SPAWN).filter((e) => e.kind === 'spawner').length, 1, 'and it is seen to open');
});

test('a mission with no end is complete the moment its last gate opens, and whatever is still up lies down', () => {
  const rig = createRig({ mission: night(), stats: tank(), quiet: false });
  rig.run(29);
  const { gold, xp, kills } = rig.ctx.totals;
  const standing = rig.H.enemies.length;
  assert.ok(standing > 3, `${standing} still up just before`);
  rig.place(1300);
  rig.run(1.2);
  assert.equal(rig.view.hud.state, MISSION_STATE.COMPLETE);
  assert.equal(rig.H.enemies.length, 0);
  assert.ok(rig.fx(FX.KILL).length >= standing);
  assert.ok(rig.ctx.totals.kills - kills <= 3 && rig.ctx.totals.xp - xp < 40 && rig.ctx.totals.gold - gold < 40, 'nobody is paid for the sunrise');
  assert.ok(rig.side.result().time > 29 && rig.side.result().time < 31);
});
