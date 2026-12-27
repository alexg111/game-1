// Boot, main loop and scene switching. With src/render, src/ui and src/input.js, the only code that touches the DOM.
// Flow: title -> camp -> mission -> results -> camp. The save lives here; the camp changes it through host.setSave.
import { DT, MISSION_STATE } from './shared/contracts.js';
import { createSession } from './sim/session.js';
import { botInput } from './sim/bot.js';
import { missions, MISSION_ORDER } from './data/missions/index.js';
import { createRenderer } from './render/renderer.js';
import { SEEN_W } from './render/camera.js';
import { createInput } from './input.js';
import { createTouch, touchMode } from './touch/touch.js';
import { createPad, padMode } from './pad/pad.js';
import { createUi } from './ui/ui.js';
import { createSound } from './audio/player.js';
import { activeCharacter, applyMissionResult, loadSave, soundOf, storeSave, switchClass } from './game/save.js';
import { computeHeroStats } from './game/stats.js';
import { createDropRoller, rollMissionChest } from './game/drops.js';
import { atTier, itemLevelAt } from './game/tiers.js';
import { firstBell } from './game/unlocks.js';

const HERO = 'hero-1';
const END_PAUSE = 2.2; // seconds between the mission ending and the results, so the moment lands

// Query parameters for automated runs: ?bot=1 lets a bot play, &speed=N runs the simulation N times faster,
// &seed=N fixes the mission's seed, &mission=id, &tier=2 and &class=id pick what the bot starts with, &light=blueHour (or
// afternoon) overrides the hour the mission is drawn at.
const params = new URLSearchParams(location.search);
const speed = Math.max(1, Math.min(16, Number(params.get('speed')) || 1));
const useBot = params.has('bot');
const fixedSeed = params.has('seed') ? Number(params.get('seed')) || 1 : null;

const canvas = document.getElementById('game');
const renderer = createRenderer(canvas);
const input = createInput(canvas, (x, y) => renderer.screenToWorld(x, y));

// ---- save ----

let storage = null;
try { storage = window.localStorage; } catch { /* storage is blocked: play without saving, the camp says so */ }
const loaded = loadSave(storage);
let save = loaded.save;

function persist() {
  if (!storeSave(storage, save).ok && loaded.status !== 'no-storage') ui.toast('Could not write the save. Progress may not survive closing this page.');
}

// ---- sound ----

const sound = createSound();
sound.set(soundOf(save));
for (const type of ['pointerup', 'touchend', 'click', 'keydown']) window.addEventListener(type, sound.tap, true);
document.addEventListener('visibilitychange', () => sound.away(document.hidden));

// ---- missions ----

/** @type {null | {mission:any, itemLevel:number, session:any, hero:any, stats:any, seed:number, view:any, ended:boolean, endTimer:number, result:any}} */
let run = null;
let paused = false;
const perf = { step: [], draw: [], frame: [] };

let starting = 0; // counts starts, so that a second one overtakes the first

async function startMission(missionId, tier = 1) {
  if (!missions[missionId]) return;
  const character = activeCharacter(save);
  const def = atTier(missions[missionId], tier, character.level);
  const light = params.get('light');
  const mission = light ? { ...def, decor: { ...def.decor, light } } : def;
  const mine = ++starting;
  run = null;
  ui.showLoading(mission);
  const stats = computeHeroStats(character, save);
  await renderer.prepare(mission, ui.loadingProgress, { classId: stats.classId, look: stats.look, element: stats.primary.element });
  if (mine !== starting) return;
  const seed = fixedSeed ?? ((Date.now() ^ (Math.random() * 0x100000000)) >>> 0);
  const itemLevel = itemLevelAt(mission, character.level);
  const session = createSession({
    mission,
    seed,
    heroes: [{ id: HERO, stats }],
    dropRoller: createDropRoller({ missionLevel: mission.level, classId: character.classId, tier: mission.tier, itemLevel }),
  });
  run = { mission, itemLevel, session, hero: session.hero(HERO), stats, seed, view: null, ended: false, endTimer: 0, result: null };
  run.view = run.hero.view(); // before the first step, so what the first step does never depends on frame timing
  paused = false;
  acc = 0;
  ui.hide();
  input.clear();
  canvas.focus();
}

/** Bank a finished or abandoned mission into the save and show the results. */
function finish(result) {
  run.ended = true;
  run.endTimer = 0;
  run.result = result;
  paused = false;
  const classId = run.stats.classId;
  const boss = result.state === MISSION_STATE.COMPLETE && firstBell(save, run.mission.id, missions, run.mission.tier);
  const chest = result.state === MISSION_STATE.COMPLETE
    ? rollMissionChest({ stars: result.stars, ilvl: run.itemLevel, classId, seed: run.seed, firstBoss: boss, tier: run.mission.tier })
    : [];
  const banked = applyMissionResult(save, result, chest);
  if (banked.ok) { save = banked.save; persist(); }
  ui.showResults({ mission: run.mission, result, chest, banked, clapper: boss });
}

function resume() {
  if (!run || run.ended) return;
  paused = false;
  ui.hide();
  input.clear();
  canvas.focus();
}

const ui = createUi(document.getElementById('ui'), {
  missions,
  missionOrder: MISSION_ORDER,
  saveStatus: loaded.status,
  getSave: () => save,
  setSave(next) { save = next; sound.set(soundOf(save)); persist(); },
  startMission,
  resume,
  restart() { if (run) startMission(run.mission.id, run.mission.tier); },
  quit() { if (run && !run.ended) finish(run.hero.abandon()); },
});

const togglePause = () => {
  if (!run || run.ended) return; // Escape belongs to the camp outside a mission
  if (paused) resume();
  else { paused = true; ui.showPause(); }
};
input.setPauseHandler(togglePause);
const touch = createTouch(document.getElementById('ui'), togglePause);
const pad = createPad(document.getElementById('ui'), sound.tap);

// An iPhone can leave the page shifted after loading, turning or coming back from the background: drawn in one place,
// touched in another. Scrolling to the top puts it right, but does nothing if the page believes it is there already,
// so scroll away first.
function settle() {
  window.scrollTo(0, 1);
  window.scrollTo(0, 0);
  renderer.resize();
}
const settleTwice = () => { settle(); setTimeout(settle, 500); }; // phones can report the change before they have finished it
window.addEventListener('resize', settleTwice);
window.addEventListener('pageshow', settleTwice);
document.addEventListener('visibilitychange', settleTwice);

// ---- loop ----

const push = (arr, v) => { arr.push(v); if (arr.length > 600) arr.shift(); };
let last = performance.now();
let acc = 0;

function frame(now) {
  const frameDt = Math.max(0, Math.min(0.1, (now - last) / 1000));
  last = now;
  pad.poll(now, frameDt, ui.screen !== null);
  // The camp and the title cover the whole view: nothing to simulate or draw behind them.
  if (run && ui.screen !== 'camp' && ui.screen !== 'title') {
    const t0 = performance.now();
    const frozen = paused || run.result !== null;
    if (!frozen) {
      acc += frameDt * speed;
      let steps = 0;
      let events = null;
      while (acc >= DT && steps < 6 * speed) {
        const me = run.view ? run.view.heroes.find((h) => h.id === HERO) : null;
        const inp = useBot && run.view ? botInput(run.view, run.stats) : padMode.on ? pad.read(run.view, run.stats) : touchMode.on ? touch.read(run.view, run.stats) : input.read(me);
        run.session.step({ [HERO]: inp }, DT);
        acc -= DT;
        steps++;
        if (useBot && speed > 1) { // the bot decides every step, so it needs a fresh view; keep the events for the renderer
          run.view = run.hero.view();
          events = events ? events.concat(run.view.events) : run.view.events;
        }
      }
      if (acc > DT * 6) acc = 0; // fell behind (the tab was hidden): drop the backlog
      if (!(useBot && speed > 1) || !run.view) run.view = run.hero.view();
      else if (events) run.view.events = events.slice(-200);
    }
    const t1 = performance.now();
    if (run.view) renderer.draw(run.view, frozen ? 0 : frameDt);
    if (run.view) sound.react(run.view.events, (x) => ((x - renderer.camera.x) / SEEN_W) * 2 - 1, run.view.mission.faction);
    const t2 = performance.now();
    touch.update(run.view, !frozen && touchMode.on);
    push(perf.step, t1 - t0);
    push(perf.draw, t2 - t1);
    push(perf.frame, frameDt * 1000);

    if (run.view && !run.ended && run.view.hud.state !== MISSION_STATE.PLAYING) {
      run.ended = true;
      run.endTimer = END_PAUSE;
    }
    if (run.ended && run.endTimer > 0 && !paused) {
      run.endTimer -= frameDt;
      if (run.endTimer <= 0) finish(run.hero.result());
    }
  }
  requestAnimationFrame(frame);
}

// ---- boot ----

const avg = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0);
window.__bb = { // a handle for the browser tests and for poking around in the console
  get run() { return run; },
  get view() { return run && run.view; },
  get result() { return run && run.result; },
  get save() { return save; },
  get paused() { return paused; },
  ui,
  perf: () => ({
    frames: perf.frame.length,
    avgStepMs: avg(perf.step), avgDrawMs: avg(perf.draw), avgFrameMs: avg(perf.frame),
    maxDrawMs: Math.max(0, ...perf.draw), enemies: run && run.view ? run.view.enemies.length : 0,
  }),
  startMission,
};

renderer.resize();
if (useBot) {
  const wanted = switchClass(save, params.get('class') || save.activeClass);
  if (wanted.ok) save = wanted.save;
  startMission(missions[params.get('mission')] ? params.get('mission') : MISSION_ORDER[0], Number(params.get('tier')) || 1);
} else {
  ui.showTitle();
}
requestAnimationFrame(frame);
