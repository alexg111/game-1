import test from 'node:test';
import assert from 'node:assert/strict';
import { VIEW_H, VIEW_W } from '../src/shared/contracts.js';
import { createCamera, floorsOf, GROUND_SCREEN_Y, SEEN_W, ZOOM } from '../src/render/camera.js';
import { missions } from '../src/data/missions/index.js';

const mission = { width: 9000, groundY: 600 };
const HERO = 72; // px from the feet to the top of the hat
/** The camera once it has settled on a hero standing `up` px above the ground. */
const at = (up, x = 4000) => {
  const cam = createCamera();
  cam.follow({ x, y: 600 - up, aim: 0, facing: 1 }, mission, 1 / 60);
  return cam;
};
const onScreen = (cam, y) => (y - cam.y) * ZOOM;

test('camera: it sits a sixth closer than the view is wide, with the ground on its usual line', () => {
  assert.ok(Math.abs(SEEN_W * ZOOM - VIEW_W) < 1e-9);
  assert.ok(Math.abs(ZOOM - 7 / 6) < 1e-9);
  assert.ok(Math.abs(onScreen(at(0), 600) - GROUND_SCREEN_Y) < 1e-9);
});

test('camera: it never shows anything beyond the ends of the mission', () => {
  assert.equal(at(0, 10).x, 0);
  assert.ok(Math.abs(at(0, 8990).x + SEEN_W - 9000) < 1e-9);
});

test('camera: an ordinary jump does not move it, and it hardly stirs for a high ledge', () => {
  const still = at(0).y;
  assert.equal(at(120 + 161).y, still, 'a jump from the first ledge');
  assert.ok(still - at(360).y < 5, 'standing on the highest ledge');
});

test('camera: however high a hero gets, all of them is on the screen', () => {
  for (let up = 0; up <= 1000; up += 10) {
    const cam = at(up);
    const hat = onScreen(cam, 600 - up - HERO);
    assert.ok(hat > 40 && hat < VIEW_H, `${up} px up: the hat is at ${hat.toFixed(0)}`);
  }
});

test('camera: it rises smoothly', () => {
  let last = at(0).y;
  let step = 0;
  for (let up = 1; up <= 700; up++) {
    const y = at(up).y;
    const now = last - y;
    assert.ok(now >= 0 && now <= 1 + 1e-9 && now - step < 0.05, `at ${up} px it moves ${now} after ${step}`);
    step = now;
    last = y;
  }
});

test('camera: in a tower each floor sits on the ground\'s line in turn, and a climbing hero stays below the middle of the view', () => {
  const tower = missions['barrowfields-5'];
  const settled = (y) => { const cam = createCamera(); cam.follow({ x: 700, y, aim: 0, facing: 1 }, tower, 1 / 60); return cam; };
  for (const floor of floorsOf(tower)) {
    assert.ok(Math.abs(onScreen(settled(floor), floor) - GROUND_SCREEN_Y) < 1e-9, `the floor at ${floor}`);
    for (let up = 0; up < 600; up += 20) assert.ok(onScreen(settled(floor - up), floor - up - HERO) > 200, `${up} px above ${floor}`);
  }
  const cam = settled(600);
  let last = cam.y;
  for (let i = 0; i < 240; i++) { // through the hatch: the view glides up, and gets there
    cam.follow({ x: 700, y: 0, aim: 0, facing: 1 }, tower, 1 / 60);
    assert.ok(cam.y <= last && last - cam.y < 60);
    last = cam.y;
  }
  assert.ok(Math.abs(onScreen(cam, 0) - GROUND_SCREEN_Y) < 1);
});
