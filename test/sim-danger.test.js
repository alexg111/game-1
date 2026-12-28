// How dangerous the first mission is, held where the owner wants it. Nobody was watching while it slid from "Difficulty better" to
// "too easy now, starting from level 1", a little with every batch (docs/DECISIONS.md, 144).
import test from 'node:test';
import assert from 'node:assert/strict';
import { DT } from '../src/shared/contracts.js';
import { CLASS_IDS } from '../src/data/classes.js';
import { MISSIONS } from '../src/data/missions/index.js';
import { createDropRoller } from '../src/game/drops.js';
import { defaultHeroStats } from '../src/game/stats.js';
import { botInput } from '../src/sim/bot.js';
import { createSession } from '../src/sim/session.js';
import { handicapBot } from '../src/sim/testkit.js';

/** The first mission as a new hero, played by the stand-in for a person: how it ended, and how many full bars of health it cost. */
function firstMission(classId, seed) {
  const mission = MISSIONS['barrowfields-1'];
  const stats = defaultHeroStats(classId, mission.level);
  const session = createSession({ mission, seed, heroes: [{ id: 'h1', stats }], dropRoller: createDropRoller({ missionLevel: mission.level, classId }) });
  const side = session.hero('h1');
  const think = handicapBot(botInput, { tracks: false });
  let view = side.view();
  let hp = 1;
  let lost = 0;
  for (let tick = 0; !side.result() && tick < 12 * 3600; tick++) {
    session.step({ h1: think(view, stats) }, DT);
    view = side.view();
    const now = view.heroes[0].hp / view.heroes[0].maxHp;
    lost += Math.max(0, hp - now);
    hp = now;
  }
  return { won: side.result()?.state === 'complete', downs: side.result()?.downs, lost };
}

test('danger: the first mission is no stroll for a new hero, and no wall', (t) => {
  const runs = CLASS_IDS.flatMap((classId) => [1, 2, 3, 4, 5].map((seed) => firstMission(classId, seed))); // with fewer, luck decides
  const lost = runs.reduce((sum, r) => sum + r.lost, 0) / runs.length;
  const won = runs.filter((r) => r.won).length;
  t.diagnostic(`${won} of ${runs.length} finished, ${lost.toFixed(1)} full bars of health lost a run, ${(runs.reduce((sum, r) => sum + r.downs, 0) / runs.length).toFixed(2)} downs`);
  assert.ok(lost > 2.3, `it was 1.9 when the owner found it too easy: ${lost.toFixed(1)} bars a run`);
  assert.ok(lost < 4, `and 4.5 when it was too hard: ${lost.toFixed(1)}`);
  assert.ok(won >= runs.length * 0.8, `a person gets through it: ${won} of ${runs.length}`);
});
