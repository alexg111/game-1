// Nobody shoots a hero from outside that hero's screen: judged by the renderer's own camera, over whole missions.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DT, MISSION_STATE, VIEW_H } from '../src/shared/contracts.js';
import { MISSIONS } from '../src/data/missions/index.js';
import { defaultHeroStats } from '../src/game/stats.js';
import { createCamera, SEEN_W, ZOOM } from '../src/render/camera.js';
import { createRng } from '../src/shared/rng.js';
import { surelySeen } from '../src/shared/view.js';
import { botInput } from '../src/sim/bot.js';
import { createSession } from '../src/sim/session.js';

const SEEN_H = VIEW_H / ZOOM;

/** Play a mission with a bot that cannot die; every hostile shot as { kind, out }, `out` px beyond the edge of the view. */
function shotsOf(id, classId, seed, minutes) {
  const stats = { ...defaultHeroStats(classId, 1), maxHealth: 1e6 } // weak, so that the archers live to shoot;
  const session = createSession({ mission: MISSIONS[id], heroes: [{ id: 'h', stats }], seed });
  const side = session.hero('h');
  const camera = createCamera();
  const known = new Set();
  const shots = [];
  let view = side.view();
  for (let i = 0; i < minutes * 3600 && view.hud.state === MISSION_STATE.PLAYING; i++) {
    session.step({ h: botInput(view, stats) }, DT);
    view = side.view();
    camera.follow(view.heroes[0], view.mission, DT);
    for (const s of view.shots) {
      if (known.has(s.id)) continue;
      known.add(s.id);
      if (s.deflected) continue;
      shots.push({ kind: s.kind, t: view.t, out: Math.max(camera.x - s.x, s.x - camera.x - SEEN_W, camera.y - s.y, s.y - camera.y - SEEN_H) });
    }
  }
  return shots;
}

for (const [id, classId, seed, minutes] of [['barrowfields-1', 'fletcher', 2, 6], ['barrowfields-3', 'reaver', 2, 8], ['barrowfields-4', 'warden', 3, 7], ['barrowfields-5', 'hexer', 4, 12]]) {
  test(`${id}: every enemy shot starts on the screen`, () => {
    const shots = shotsOf(id, classId, seed, minutes);
    const off = shots.filter((s) => s.out > 0);
    assert.ok(shots.length > 12, `they still shoot: ${shots.length}`);
    assert.equal(off.length, 0, `${off.length} of ${shots.length} from outside, the first ${JSON.stringify(off[0])}`);
  });
}

test('what a hero is sure to see is on the screen, however they run, turn and climb', () => {
  const rng = createRng(7);
  for (const id of ['barrowfields-1', 'barrowfields-4', 'barrowfields-5']) {
    const mission = MISSIONS[id];
    const camera = createCamera();
    let hero = { x: 400, y: 600, aim: 0, facing: 1 };
    let run = 0;
    for (let i = 0; i < 6000; i++) {
      if (i % 40 === 0) { run = rng.range(-330, 330); hero = { ...hero, aim: rng.range(-Math.PI, Math.PI) }; }
      hero = { ...hero, x: Math.min(mission.width - 20, Math.max(20, hero.x + run * DT)) };
      camera.follow(hero, mission, DT);
      for (let x = camera.x - 200; x < camera.x + SEEN_W + 200; x += 25) {
        if (surelySeen(mission, hero.x, hero.y, x, 560, 50)) assert.ok(x > camera.x && x < camera.x + SEEN_W, `${id}: ${x} from ${camera.x}`);
      }
    }
  }
});
